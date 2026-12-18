const CHUNK_SIZE = 16 * 1024;
const HIGH_WATER = 1024 * 1024;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/**
 * Koneksi WebRTC 1:1. Host membuat offer; tamu menjawab.
 * Selain video, ada DataChannel "photos" untuk mengirim foto resolusi penuh ke peer.
 */
export class PeerLink {
  #pc;
  #sendSignal;
  #pendingCandidates = [];
  #incoming = null;
  #retried = false;
  #sendChain = Promise.resolve();
  #onPhoto;
  channel = null;

  constructor({ sendSignal, iceServers, isHost, stream, onRemoteStream, onConnectionState, onPhoto }) {
    this.#sendSignal = sendSignal;
    this.#onPhoto = onPhoto;
    const pc = new RTCPeerConnection({ iceServers });
    this.#pc = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      onRemoteStream(event.streams[0] ?? new MediaStream([event.track]));
    };
    pc.onicecandidate = (event) => {
      if (event.candidate) this.#sendSignal({ candidate: event.candidate });
    };
    const recover = () => {
      if (isHost && !this.#retried && pc.signalingState === 'stable') {
        this.#retried = true;
        onConnectionState('retrying');
        this.start(true).catch(() => onConnectionState('failed'));
      } else {
        onConnectionState('failed');
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') recover();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (pc.iceConnectionState !== 'failed') recover();
        return;
      }
      if (pc.connectionState === 'connected') this.#retried = false;
      onConnectionState(pc.connectionState);
    };

    if (isHost) {
      this.#setupChannel(pc.createDataChannel('photos', { ordered: true }));
    } else {
      pc.ondatachannel = (event) => this.#setupChannel(event.channel);
    }
  }

  /** Dipanggil host setelah tamu bergabung. */
  async start(iceRestart = false) {
    const offer = await this.#pc.createOffer({ iceRestart });
    await this.#pc.setLocalDescription(offer);
    this.#sendSignal({ description: this.#pc.localDescription });
  }

  async handleSignal(data) {
    const pc = this.#pc;
    try {
      if (data.description) {
        await pc.setRemoteDescription(data.description);
        for (const candidate of this.#pendingCandidates.splice(0)) {
          await pc.addIceCandidate(candidate).catch(() => {});
        }
        if (data.description.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          this.#sendSignal({ description: pc.localDescription });
        }
      } else if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate);
        else this.#pendingCandidates.push(data.candidate);
      }
    } catch (err) {
      console.warn('Gagal memproses signal', err);
    }
  }

  async route() {
    const stats = await this.#pc.getStats();
    for (const report of stats.values()) {
      if (report.type !== 'transport' || !report.selectedCandidatePairId) continue;
      const pair = stats.get(report.selectedCandidatePairId);
      if (!pair) continue;
      const local = stats.get(pair.localCandidateId)?.candidateType;
      const remote = stats.get(pair.remoteCandidateId)?.candidateType;
      if (local === 'relay' || remote === 'relay') return 'TURN';
      if (local && remote) return 'Langsung';
    }
    return null;
  }

  get channelOpen() {
    return this.channel?.readyState === 'open';
  }

  /** Antrekan pengiriman foto agar potongan data tidak saling menyela. */
  sendPhoto(index, blob) {
    this.#sendChain = this.#sendChain.then(() => this.#sendPhotoNow(index, blob)).catch(() => {});
    return this.#sendChain;
  }

  close() {
    try {
      this.channel?.close();
    } catch {
      /* diabaikan */
    }
    this.#pc.close();
  }

  #setupChannel(channel) {
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = 256 * 1024;
    channel.onmessage = (event) => this.#handleMessage(event.data);
    this.channel = channel;
  }

  async #sendPhotoNow(index, blob) {
    const channel = this.channel;
    if (!this.channelOpen) return;
    const buffer = await blob.arrayBuffer();
    channel.send(JSON.stringify({ t: 'photo-start', index, mime: blob.type, size: buffer.byteLength }));
    for (let offset = 0; offset < buffer.byteLength; offset += CHUNK_SIZE) {
      if (!this.channelOpen) return;
      if (channel.bufferedAmount > HIGH_WATER) {
        await new Promise((resolve) => {
          const done = () => {
            clearTimeout(timer);
            channel.removeEventListener('bufferedamountlow', done);
            resolve();
          };
          const timer = setTimeout(done, 3000);
          channel.addEventListener('bufferedamountlow', done);
        });
        if (!this.channelOpen) return;
      }
      channel.send(buffer.slice(offset, offset + CHUNK_SIZE));
    }
    channel.send(JSON.stringify({ t: 'photo-end', index }));
  }

  #handleMessage(data) {
    if (typeof data === 'string') {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      if (msg.t === 'photo-start') {
        const valid =
          Number.isInteger(msg.index) &&
          Number.isInteger(msg.size) &&
          msg.size > 0 &&
          msg.size <= MAX_PHOTO_BYTES &&
          typeof msg.mime === 'string' &&
          /^image\/(jpeg|png|webp)$/.test(msg.mime);
        this.#incoming = valid
          ? { index: msg.index, size: msg.size, mime: msg.mime, chunks: [], received: 0 }
          : null;
      } else if (msg.t === 'photo-end') {
        const incoming = this.#incoming;
        this.#incoming = null;
        if (!incoming || incoming.index !== msg.index || incoming.received !== incoming.size) return;
        const blob = new Blob(incoming.chunks, { type: incoming.mime });
        createImageBitmap(blob)
          .then((bitmap) => this.#onPhoto(incoming.index, bitmap))
          .catch(() => {});
      }
    } else if (this.#incoming) {
      this.#incoming.chunks.push(data);
      this.#incoming.received += data.byteLength;
      if (this.#incoming.received > this.#incoming.size) this.#incoming = null;
    }
  }
}

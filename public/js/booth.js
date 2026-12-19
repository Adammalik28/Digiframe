import { canvasToBlob } from './strip.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const REMOTE_WAIT_MS = 8000;
const FLASH_HOLD_MS = 300;

/**
 * Menjalankan satu sesi foto. Semua jadwal dihitung dari `captureAt` (waktu server),
 * sehingga countdown dan jepretan terjadi serempak di kedua device.
 */
export class Booth {
  #aborted = false;
  #running = false;
  #local = [];
  #remote = [];
  #fallback = [];

  #totalPoses = 4;
  #layout = 'strip';
  #theme = 'pastel';

  constructor({ signaling, clock, link, localVideo, remoteVideo, isHost, ui, pipeline }) {
    this.signaling = signaling;
    this.clock = clock;
    this.link = link;
    this.localVideo = localVideo;
    this.remoteVideo = remoteVideo;
    this.isHost = isHost;
    this.ui = ui;
    this.pipeline = pipeline;
  }

  get running() {
    return this.#running;
  }

  receiveRemote(index, bitmap) {
    this.#remote[index] = bitmap;
  }

  abort() {
    this.#aborted = true;
  }

  async run({ captureAt, poses, countdownMs, intervalMs, layout, theme, retake }) {
    if (this.#running) return;
    this.#running = true;
    this.#aborted = false;
    if (layout) this.#layout = layout;
    if (theme) this.#theme = theme;

    const isRetake = Number.isInteger(retake) && retake >= 0;
    if (isRetake) {
      // Jangan anggap foto lama sebagai kiriman untuk pose ulang.
      this.#remote[retake] = null;
      this.ui.onStart({ retake });
    } else {
      this.#totalPoses = poses;
      this.#local = [];
      this.#remote = [];
      this.#fallback = [];
      this.ui.onStart();
    }

    const count = isRetake ? 1 : poses;
    const targets = Array.from({ length: count }, (_, i) => captureAt + i * intervalMs);
    const ticker = setInterval(() => this.#tick(targets, countdownMs, isRetake ? retake : undefined), 80);

    try {
      if (isRetake) {
        await this.#waitUntil(targets[0]);
        if (this.#aborted) return;
        this.#capture(retake);
      } else {
        for (let i = 0; i < poses; i++) {
          await this.#waitUntil(targets[i]);
          if (this.#aborted) return;
          this.#capture(i);
        }
      }
      await sleep(FLASH_HOLD_MS);
      this.ui.onOverlay(null);
      this.ui.onWaiting();

      if (isRetake) {
        await this.#waitForRemoteIndex(retake);
      } else {
        await this.#waitForRemote(poses);
      }
      if (this.#aborted) return;

      const pairs = [];
      for (let i = 0; i < this.#totalPoses; i++) {
        const mine = this.#local[i] ?? null;
        const theirs = this.#remote[i] ?? this.#fallback[i] ?? null;
        pairs.push(this.isHost() ? { left: mine, right: theirs } : { left: theirs, right: mine });
      }
      this.signaling.send('session-done');
      this.ui.onFinished(pairs, { layout: this.#layout, theme: this.#theme, retake: isRetake ? retake : undefined });
    } finally {
      clearInterval(ticker);
      this.ui.onOverlay(null);
      this.#running = false;
    }
  }

  #tick(targets, countdownMs, retakeIndex) {
    const now = this.clock.now();
    const index = targets.findIndex((target) => now <= target + FLASH_HOLD_MS);
    if (index === -1) {
      this.ui.onOverlay(null);
      return;
    }
    if (retakeIndex !== undefined) {
      this.ui.onProgress(retakeIndex + 1, this.#totalPoses, true);
    } else {
      this.ui.onProgress(index + 1, targets.length, false);
    }
    const remaining = targets[index] - now;
    if (remaining > countdownMs) this.ui.onOverlay('Bersiap…');
    else if (remaining > 0) this.ui.onOverlay(String(Math.ceil(remaining / 1000)));
    else this.ui.onOverlay(null);
  }

  async #waitUntil(serverTime) {
    while (!this.#aborted) {
      const remaining = serverTime - this.clock.now();
      if (remaining <= 0) return;
      await sleep(Math.min(remaining, 25));
    }
  }

  #capture(index) {
    // Ambil local snapshot dari pipeline (sudah mirrored + filter).
    // Jika tidak ada pipeline, fallback ke capture localVideo dengan mirror true.
    const local = this.pipeline?.snapshot() || this.#frame(this.localVideo, true);
    // Remote video sudah di-mirror oleh pengirim, jadi tidak di-mirror lagi (mirror = false)
    const remoteFrame = this.#frame(this.remoteVideo, false);
    this.#local[index] = local;
    this.#fallback[index] = remoteFrame;
    this.ui.onFlash();
    if (local && this.link.channelOpen) {
      canvasToBlob(local, 'image/jpeg', 0.92)
        .then((blob) => this.link.sendPhoto(index, blob))
        .catch(() => {});
    }
  }

  /** Salin frame video ke canvas. */
  #frame(video, mirror = false) {
    const width = video.videoWidth ?? video.width;
    const height = video.videoHeight ?? video.height;
    if (!width || !height) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  async #waitForRemote(poses) {
    const deadline = Date.now() + REMOTE_WAIT_MS;
    const complete = () => Array.from({ length: poses }, (_, i) => this.#remote[i]).every(Boolean);
    while (!this.#aborted && !complete() && Date.now() < deadline) {
      await sleep(100);
    }
  }

  async #waitForRemoteIndex(index) {
    const deadline = Date.now() + REMOTE_WAIT_MS;
    while (!this.#aborted && !this.#remote[index] && Date.now() < deadline) {
      await sleep(100);
    }
  }
}

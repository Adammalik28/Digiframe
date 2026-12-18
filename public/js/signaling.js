/** Wrapper WebSocket sederhana untuk signaling dengan event emitter. */
export class Signaling {
  #ws = null;
  #handlers = new Map();

  connect(timeoutMs = 90_000) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/ws`);
      this.#ws = ws;
      let settled = false;
      // Server free-tier bisa butuh ~1 menit untuk bangun (cold start).
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        ws.close();
        reject(new Error('Server tidak merespons. Coba lagi sebentar.'));
      }, timeoutMs);

      ws.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener('error', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error('Tidak bisa terhubung ke server.'));
      });
      ws.addEventListener('message', (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        if (msg && typeof msg.type === 'string') this.#emit(msg.type, msg);
      });
      ws.addEventListener('close', () => this.#emit('close', {}));
    });
  }

  get bufferedAmount() {
    return this.#ws?.bufferedAmount ?? 0;
  }

  get connected() {
    return this.#ws?.readyState === WebSocket.OPEN;
  }

  send(type, payload = {}) {
    if (this.connected) this.#ws.send(JSON.stringify({ type, ...payload }));
  }

  on(type, handler) {
    if (!this.#handlers.has(type)) this.#handlers.set(type, new Set());
    this.#handlers.get(type).add(handler);
    return () => this.#handlers.get(type)?.delete(handler);
  }

  /** Menunggu satu pesan bertipe `type` yang lolos `predicate`. */
  waitFor(type, predicate = () => true, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      const off = this.on(type, (msg) => {
        if (!predicate(msg)) return;
        clearTimeout(timer);
        off();
        resolve(msg);
      });
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Timeout menunggu ${type}`));
      }, timeoutMs);
    });
  }

  close() {
    this.#ws?.close();
  }

  #emit(type, msg) {
    this.#handlers.get(type)?.forEach((fn) => fn(msg));
  }
}

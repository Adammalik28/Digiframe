import { canvasToBlob } from './strip.js';

// Foto dan pratinjau menggunakan koneksi sesi yang sudah aktif. Setiap pesan
// termasuk base64 dan JSON harus lebih kecil dari batas WebSocket 64 KiB.
const CHUNK = 42 * 1024;
const MAX_PARTS = 40;
const PREVIEW = -1;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const encode = (bytes) => btoa(String.fromCharCode(...bytes));
const decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export class PhotoLink {
  #send;
  #privateKey;
  #key;
  #closed = false;
  #parts = [];
  #timer;
  #preview;
  #onPhoto;
  #onPreview;
  #onError;

  constructor({ send, preview, onPhoto, onPreview, onError }) {
    this.#send = send;
    this.#preview = preview;
    this.#onPhoto = onPhoto;
    this.#onPreview = onPreview;
    this.#onError = onError;
  }

  // Hanya dibuat setelah pengguna memilih Mode Foto. Kunci baru tiap pasangan.
  async invite() {
    const pair = await crypto.subtle.generateKey(ECDH, false, ['deriveKey']);
    const bytes = await crypto.subtle.exportKey('raw', pair.publicKey);
    if (this.#closed) return;
    this.#privateKey = pair.privateKey;
    this.#send({ photoKey: encode(new Uint8Array(bytes)) });
  }

  async connect(publicKey) {
    const peer = await crypto.subtle.importKey('raw', decode(publicKey), ECDH, false, []);
    const key = await crypto.subtle.deriveKey(
      { name: 'ECDH', public: peer }, this.#privateKey,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
    if (this.#closed) return;
    this.#key = key;
    this.#privateKey = null;
    this.#schedulePreview();
  }

  get channelOpen() {
    return !this.#closed && !!this.#key;
  }

  #schedulePreview() {
    this.#timer = setTimeout(async () => {
      if (!this.channelOpen) return;
      const canvas = this.#preview();
      if (canvas) {
        try {
          const blob = await canvasToBlob(canvas, 'image/jpeg', 0.58);
          if (blob.size < CHUNK - 32) await this.sendPhoto(PREVIEW, blob);
        } catch {
          // Abaikan satu frame jika tab berpindah ke latar belakang.
        }
      }
      if (this.channelOpen) this.#schedulePreview();
    }, 400);
  }

  async sendPhoto(index, blob) {
    if (!this.channelOpen) return;
    if (blob.size + 16 > MAX_PARTS * CHUNK) {
      this.#onError('Ukuran foto terlalu besar. Gunakan pratinjau atau ulangi pose.');
      return;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const params = { name: 'AES-GCM', iv, additionalData: Uint8Array.of(index + 1) };
    const encrypted = await crypto.subtle.encrypt(params, this.#key, await blob.arrayBuffer());
    if (!this.channelOpen) return;
    const bytes = new Uint8Array(encrypted);
    // Kirim seluruh bagian berurutan agar pratinjau tidak menyela foto.
    for (let offset = 0; offset < bytes.length; offset += CHUNK) {
      this.#send({ photoPart: {
        index, iv: encode(iv), part: offset / CHUNK, last: offset + CHUNK >= bytes.length,
        bytes: encode(bytes.subarray(offset, offset + CHUNK)),
      } });
    }
  }

  async receive({ index, iv, part, last, bytes }) {
    if (!this.channelOpen || !Number.isInteger(index) || index < PREVIEW || index > 5) return;
    if (typeof iv !== 'string' || iv.length !== 16 || typeof bytes !== 'string' || bytes.length > CHUNK * 4 / 3) return;
    if (part === 0) this.#parts = [];
    if (part !== this.#parts.length || part >= MAX_PARTS) return;
    try {
      this.#parts.push(decode(bytes));
      if (!last) return;
      const encrypted = new Blob(this.#parts);
      this.#parts = [];
      const params = { name: 'AES-GCM', iv: decode(iv), additionalData: Uint8Array.of(index + 1) };
      const raw = await crypto.subtle.decrypt(params, this.#key, await encrypted.arrayBuffer());
      if (this.#closed) return;
      const image = await createImageBitmap(new Blob([raw], { type: 'image/jpeg' }));
      if (this.#closed) image.close();
      else if (index === PREVIEW) {
        this.#onPreview(image);
        image.close();
      } else this.#onPhoto(index, image);
    } catch {
      if (!this.#closed && index !== PREVIEW) this.#onError('Foto teman gagal diterima. Coba ulangi pose.');
    }
  }

  close() {
    this.#closed = true;
    clearTimeout(this.#timer);
    this.#key = this.#privateKey = null;
    this.#parts = [];
  }
}

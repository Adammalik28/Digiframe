import { FILTERS, canvasFilterSupported, drawColorLayers } from './filters.js';
import { startPreview } from './camera.js';
import { FaceTracker } from './face.js';

const MAX_WIDTH = 1280;

/**
 * Memproses kamera di canvas: mirror (selfie) + filter + efek wajah. Hasilnya dipakai untuk
 *  - preview lokal,
 *  - dikirim ke teman lewat captureStream(),
 *  - jepretan foto (snapshot),
 * sehingga yang dilihat kedua orang sama persis dengan yang masuk ke hasil.
 */
export class VideoPipeline {
  #source = document.createElement('video');
  #canvas = document.createElement('canvas');
  #ctx = this.#canvas.getContext('2d');
  #filterId = 'none';
  #faceTracker = new FaceTracker();
  #running = false;
  #stream = null;
  #timer = 0;

  constructor() {
    this.#source.className = 'camera-source';
    this.#source.setAttribute('aria-hidden', 'true');
    this.#source.autoplay = true;
    this.#source.defaultMuted = true;
    this.#source.muted = true;
    this.#source.playsInline = true;
  }

  /** Callback status pemuatan efek wajah: 'idle' | 'loading' | 'ready' | 'failed'. */
  set onFaceStatus(fn) {
    this.#faceTracker.onStatus = fn;
  }

  get faceStatus() {
    return this.#faceTracker.status;
  }

  get ready() {
    return this.#canvas.width > 0 && this.#canvas.height > 0;
  }

  async start(cameraStream) {
    document.body.append(this.#source);
    this.#source.srcObject = cameraStream;
    await startPreview(this.#source);
    this.#running = true;
    this.#draw();
    this.#schedule();
  }

  /** Stream hasil olahan (30 fps) untuk preview dan WebRTC. */
  get stream() {
    this.#stream ??= this.#canvas.captureStream(30);
    return this.#stream;
  }

  setFilter(id) {
    this.#filterId = Object.hasOwn(FILTERS, id) ? id : 'none';
  }

  setFaceEffect(id) {
    this.#faceTracker.setEffect(id);
  }

  /** Pratinjau kecil untuk Mode Foto, tanpa menyalin seluruh frame HD. */
  preview(target) {
    if (!this.#running || !this.ready) return null;
    const ratio = Math.min(1, 320 / Math.max(this.#canvas.width, this.#canvas.height));
    target.width = Math.round(this.#canvas.width * ratio);
    target.height = Math.round(this.#canvas.height * ratio);
    target.getContext('2d').drawImage(this.#canvas, 0, 0, target.width, target.height);
    return target;
  }

  /** Salinan frame terakhir sebagai canvas baru (untuk jepretan). */
  snapshot() {
    if (!this.ready) return null;
    const copy = document.createElement('canvas');
    copy.width = this.#canvas.width;
    copy.height = this.#canvas.height;
    copy.getContext('2d').drawImage(this.#canvas, 0, 0);
    return copy;
  }

  stop() {
    this.#running = false;
    clearTimeout(this.#timer);
    this.#faceTracker.setEffect('none');
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#stream = null;
    this.#source.pause();
    this.#source.srcObject = null;
    this.#source.remove();
  }

  #schedule() {
    if (!this.#running) return;
    let done = false;
    const run = () => {
      if (done || !this.#running) return;
      done = true;
      clearTimeout(this.#timer);
      this.#draw();
      this.#schedule();
    };
    if (!document.hidden) {
      if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) this.#source.requestVideoFrameCallback(run);
      else requestAnimationFrame(run);
    }
    // Pengaman: tab di latar belakang menghentikan rAF/rVFC, jadi tetap jalan lewat timer.
    this.#timer = setTimeout(run, document.hidden ? 100 : 250);
  }

  #draw() {
    const video = this.#source;
    if (!video.videoWidth || !video.videoHeight) return;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    const canvas = this.#canvas;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = this.#ctx;
    const filter = FILTERS[this.#filterId];

    ctx.save();
    ctx.setTransform(-1, 0, 0, 1, w, 0); // mirror
    if (canvasFilterSupported()) ctx.filter = filter.css;
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    drawColorLayers(ctx, filter, w, h);

    this.#faceTracker.processAndDraw(ctx, video, w, h);
  }
}

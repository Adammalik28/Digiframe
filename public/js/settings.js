import { THEMES } from './frames.js';
import { FILTERS } from './filters.js';
import { LAYOUTS, MIN_POSES, MAX_POSES } from './layouts.js';

export const DEFAULTS = Object.freeze({
  theme: 'pastel',
  layout: 'strip',
  poses: 4,
  countdownSec: 3,
  filter: 'none',
});

export const COUNTDOWN_OPTIONS = [3, 5, 10];
const KEYS = Object.keys(DEFAULTS);

/** Hanya kunci dan nilai yang dikenal yang lolos. */
export function sanitizePatch(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  if (typeof patch.theme === 'string' && Object.hasOwn(THEMES, patch.theme)) out.theme = patch.theme;
  if (typeof patch.layout === 'string' && Object.hasOwn(LAYOUTS, patch.layout)) out.layout = patch.layout;
  if (typeof patch.filter === 'string' && Object.hasOwn(FILTERS, patch.filter)) out.filter = patch.filter;
  if (Number.isInteger(patch.poses) && patch.poses >= MIN_POSES && patch.poses <= MAX_POSES) out.poses = patch.poses;
  if (COUNTDOWN_OPTIONS.includes(patch.countdownSec)) out.countdownSec = patch.countdownSec;
  return out;
}

/** Menggabungkan patch ke pengaturan saat ini dan menjaga konsistensi layout ↔ jumlah pose. */
export function applyPatch(current, patch) {
  const next = { ...current, ...patch };
  const layout = LAYOUTS[next.layout];
  if (layout.fixedPoses) {
    next.poses = layout.fixedPoses;
  } else {
    const cameFromFixed = Boolean(LAYOUTS[current.layout].fixedPoses);
    if ('layout' in patch && !('poses' in patch) && cameFromFixed) next.poses = layout.defaultPoses;
    next.poses = Math.min(layout.maxPoses, Math.max(layout.minPoses, next.poses));
  }
  return next;
}

/** Pengaturan lengkap dari jaringan; null jika tidak valid. */
export function sanitizeFull(obj) {
  const clean = sanitizePatch(obj);
  if (!KEYS.every((key) => key in clean)) return null;
  return applyPatch(DEFAULTS, clean);
}

function diff(a, b) {
  return KEYS.filter((key) => a[key] !== b[key]);
}

/**
 * Pengaturan bersama dua device dengan **host sebagai sumber kebenaran**:
 * tamu mengirim `request`, host memvalidasi lalu menyiarkan `commit` berisi pengaturan lengkap.
 * Dengan begitu kedua device selalu konvergen walau dua orang mengubah bersamaan.
 */
export class SettingsStore {
  #values = { ...DEFAULTS };
  #isHost;
  #send;
  #listeners = new Set();

  constructor({ isHost, send }) {
    this.#isHost = isHost;
    this.#send = send;
  }

  get values() {
    return this.#values;
  }

  /** Dipanggil listener dengan (values, {by: 'me'|'peer'|'sync', changed: string[]}). */
  subscribe(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  request(patch) {
    const clean = sanitizePatch(patch);
    if (Object.keys(clean).length === 0) return;
    if (this.#isHost()) this.#commit(clean, 'host');
    else this.#send({ kind: 'request', patch: clean });
  }

  /** Host mengirim pengaturan penuh saat tamu baru terhubung (tanpa notifikasi). */
  sendFull() {
    if (!this.#isHost()) return;
    this.#send({ kind: 'commit', settings: this.#values, by: 'host', changed: [], silent: true });
  }

  receive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.kind === 'request' && this.#isHost()) {
      this.#commit(sanitizePatch(msg.patch), 'guest');
    } else if (msg.kind === 'commit' && !this.#isHost()) {
      const next = sanitizeFull(msg.settings);
      if (!next) return;
      const changed = diff(this.#values, next);
      if (changed.length === 0) return;
      this.#values = next;
      const by = msg.silent ? 'sync' : msg.by === 'guest' ? 'me' : 'peer';
      this.#emit({ by, changed });
    }
  }

  #commit(patch, by) {
    const next = applyPatch(this.#values, patch);
    const changed = diff(this.#values, next);
    if (changed.length === 0) return;
    this.#values = next;
    this.#send({ kind: 'commit', settings: next, by, changed });
    this.#emit({ by: by === 'host' ? 'me' : 'peer', changed });
  }

  #emit(info) {
    this.#listeners.forEach((fn) => fn(this.#values, info));
  }
}

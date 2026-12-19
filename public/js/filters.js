/**
 * Filter warna live.
 *  - `css`      : sintaks properti CanvasRenderingContext2D.filter.
 *  - `tint`     : lapisan warna { color, mode (globalCompositeOperation), alpha }.
 *  - `grain`    : intensitas butiran film (0–1).
 *  - `vignette` : (0–1) menggelapkan tepi gambar.
 */
export const FILTERS = {
  none: { label: 'Normal', css: 'none', vignette: 0 },
  manga: { label: 'Tinta Manga', css: 'grayscale(1) contrast(1.7) brightness(1.08)', dots: true },
  chakra: { label: 'Chakra', css: 'contrast(1.21) saturate(1.35)', wash: ['#ffd132ce', '#ff743638', '#bf311190'], vignette: 0.36 },
  lagoon: { label: 'Blue Lagoon', css: 'saturate(1.23) brightness(1.08)', wash: ['#78ffe7ae', '#6cdaff40', '#124cbb9a'] },
  sakura: { label: 'Sakura', css: 'contrast(0.88) brightness(1.12)', wash: ['#fff4d9a8', '#ff9fb97c', '#f45592a6'], grain: 0.08 },
  midnight: { label: 'Midnight', css: 'brightness(0.92) saturate(0.65)', tint: { color: '#202264', mode: 'overlay', alpha: 0.5 }, vignette: 0.58 },
  arcade: { label: 'Arcade', css: 'contrast(1.3) saturate(1.45)', wash: ['#ec008ac0', '#712bfe40', '#00ffd9ca'], scanlines: true },
  cocoa: { label: 'Cocoa', css: 'sepia(0.42) contrast(1.16)', tint: { color: '#874836', mode: 'multiply', alpha: 0.23 }, grain: 0.15 },
  frost: { label: 'Embun', css: 'saturate(0.55) contrast(0.96)', tint: { color: '#bcf3ff', mode: 'screen', alpha: 0.25 } },
  sunset: { label: 'Golden Hour', css: 'brightness(1.06) saturate(1.18)', wash: ['#ffb04f88', '#eb5a4500', '#ae365355'], vignette: 0.2 },
  tide: { label: 'Teal & Orange', css: 'contrast(1.16) saturate(1.1)', wash: ['#009baf92', '#ff914f50', '#075a7699'], vignette: 0.3 },
  digicam: { label: 'Digicam', css: 'brightness(1.13) contrast(1.14)', tint: { color: '#abe2ff', mode: 'soft-light', alpha: 0.34 }, grain: 0.16, vignette: 0.43 },
  matcha: { label: 'Matcha Latte', css: 'brightness(1.04) saturate(0.82)', wash: ['#e8fc9970', '#cad89752', '#5e845c99'] },
  candy: { label: 'Cotton Candy', css: 'brightness(1.08) contrast(0.94)', wash: ['#94d9ff98', '#f3a3dc66', '#ff639599'] },
  vhs: { label: 'Kaset VHS', css: 'contrast(1.2) saturate(0.72)', scanlines: true, wash: ['#65c8d1aa', '#a658bb55', '#5745ac99'], grain: 0.13, vignette: 0.3 },
  lightleak: { label: 'Light Leak', css: 'sepia(0.2) contrast(1.1)', leak: true, grain: 0.09 },
  emerald: { label: 'Doom Green', css: 'contrast(1.25) saturate(0.66)', wash: ['#0aec65aa', '#37684477', '#003d25aa'], vignette: 0.6 },
  bright: { label: 'Cerah', css: 'brightness(1.12) saturate(1.2) contrast(1.04)', vignette: 0 },
  soft: {
    label: 'Lembut',
    css: 'brightness(1.08) contrast(0.92) saturate(1.05)',
    tint: { color: '#ffd6e0', mode: 'soft-light', alpha: 0.4 },
    vignette: 0,
  },
  blush: {
    label: 'Blush',
    css: 'brightness(1.06) saturate(1.12)',
    tint: { color: '#ff6fa8', mode: 'soft-light', alpha: 0.32 },
    vignette: 0.12,
  },
  peach: {
    label: 'Peach',
    css: 'brightness(1.06) saturate(1.1) contrast(0.96)',
    tint: { color: '#ffb38a', mode: 'soft-light', alpha: 0.38 },
    vignette: 0.1,
  },
  warm: {
    label: 'Hangat',
    css: 'sepia(0.18) saturate(1.3) brightness(1.05) hue-rotate(-8deg)',
    tint: { color: '#ff9a3c', mode: 'soft-light', alpha: 0.18 },
    vignette: 0.15,
  },
  cool: {
    label: 'Dingin',
    css: 'saturate(1.05) hue-rotate(10deg) brightness(1.04)',
    tint: { color: '#4da3ff', mode: 'soft-light', alpha: 0.22 },
    vignette: 0.1,
  },
  vivid: { label: 'Vivid', css: 'saturate(1.6) contrast(1.12) brightness(1.02)', vignette: 0.1 },
  dreamy: {
    label: 'Dreamy',
    css: 'brightness(1.1) saturate(1.2) contrast(0.9)',
    tint: { color: '#c9a6ff', mode: 'soft-light', alpha: 0.35 },
    vignette: 0.2,
  },
  matte: {
    label: 'Matte',
    css: 'contrast(0.88) brightness(1.06) saturate(0.82)',
    tint: { color: '#3a3346', mode: 'screen', alpha: 0.45 },
    vignette: 0,
  },
  film: {
    label: 'Film 90an',
    css: 'contrast(1.08) saturate(0.9) sepia(0.15)',
    tint: { color: '#ffcf8a', mode: 'multiply', alpha: 0.14 },
    grain: 0.14,
    vignette: 0.35,
  },
  vintage: {
    label: 'Vintage',
    css: 'sepia(0.35) saturate(1.4) contrast(0.92) brightness(1.08) hue-rotate(-12deg)',
    grain: 0.1,
    vignette: 0.4,
  },
  sepia: { label: 'Sepia', css: 'sepia(0.85) contrast(1.05) brightness(1.03)', grain: 0.06, vignette: 0.25 },
  lomo: { label: 'Lomo', css: 'saturate(1.45) contrast(1.25) brightness(0.98)', vignette: 0.65 },
  neon: {
    label: 'Neon',
    css: 'saturate(1.5) hue-rotate(-20deg) contrast(1.12)',
    tint: { color: '#7a2cff', mode: 'overlay', alpha: 0.22 },
    vignette: 0.3,
  },
  drama: { label: 'Dramatis', css: 'contrast(1.35) saturate(0.85) brightness(0.95)', vignette: 0.5 },
  bw: { label: 'Hitam-Putih', css: 'grayscale(1) contrast(1.12)', vignette: 0.2 },
  noir: { label: 'Noir', css: 'grayscale(1) contrast(1.5) brightness(0.92)', grain: 0.12, vignette: 0.6 },
};

/** Apakah browser mendukung ctx.filter. */
export function canvasFilterSupported() {
  return typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;
}

let halftone;
function mangaPattern(ctx, size) {
  if (halftone?.size === size) return halftone.pattern;
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  const dots = tile.getContext('2d');
  dots.fillStyle = '#0005';
  dots.beginPath();
  dots.arc(size / 2, size / 2, size / 5, 0, Math.PI * 2);
  dots.fill();
  halftone = { size, pattern: ctx.createPattern(tile, 'repeat') };
  return halftone.pattern;
}

let grain;
function grainPattern(ctx) {
  if (grain) return grain;
  const size = 160;
  const noise = document.createElement('canvas');
  noise.width = size;
  noise.height = size;
  const nctx = noise.getContext('2d');
  const img = nctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  nctx.putImageData(img, 0, 0);
  grain = { pattern: ctx.createPattern(noise, 'repeat'), size };
  return grain;
}

// Perkiraan warna pada browser tanpa Canvas filter. Gunakan operasi komposit
// agar video tidak perlu dibaca kembali piksel per piksel pada setiap frame.
function drawFallback(ctx, filter, w, h) {
  ctx.save();
  function layer(mode, color, alpha) {
    ctx.globalCompositeOperation = mode;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
  if (filter.dots || filter === FILTERS.bw || filter === FILTERS.noir) layer('color', '#808080', 1);
  if (filter === FILTERS.sepia) layer('color', '#c69761', 0.85);
  if (filter === FILTERS.vintage) layer('soft-light', '#e69a44', 0.42);
  if (filter === FILTERS.bright || filter === FILTERS.digicam) layer('screen', '#fff', 0.13);
  if (filter === FILTERS.vivid || filter === FILTERS.lomo) layer('saturation', '#f00', 0.26);
  if (filter === FILTERS.drama || filter === FILTERS.noir) layer('soft-light', '#000', 0.48);
  ctx.restore();
}

export function drawColorLayers(ctx, filter, w, h) {
  if (!canvasFilterSupported() && filter !== FILTERS.none) drawFallback(ctx, filter, w, h);
  if (filter.tint) {
    ctx.save();
    ctx.globalCompositeOperation = filter.tint.mode || 'soft-light';
    ctx.globalAlpha = filter.tint.alpha ?? 0.3;
    ctx.fillStyle = filter.tint.color;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (filter.wash || filter.leak) {
    ctx.save();
    ctx.globalCompositeOperation = filter.leak ? 'screen' : 'soft-light';
    const gradient = ctx.createLinearGradient(0, 0, w, filter.leak ? h * 0.12 : h);
    const colors = filter.wash || ['#ffe3aaed', '#ff450086', '#e40a2412', '#ff920000', '#fa42240f'];
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (filter.dots) {
    ctx.save();
    ctx.fillStyle = mangaPattern(ctx, Math.max(4, Math.round(h / 100)));
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if (filter.scanlines) {
    ctx.fillStyle = '#10122a33';
    const step = Math.max(3, Math.round(h / 180));
    for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, step / 3);
  }
  if (filter.grain > 0) {
    const { pattern, size } = grainPattern(ctx);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = filter.grain;
    ctx.translate(-Math.random() * size, -Math.random() * size);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w + size, h + size);
    ctx.restore();
  }

  if (filter.vignette > 0) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, `rgba(0,0,0,${filter.vignette})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }
}

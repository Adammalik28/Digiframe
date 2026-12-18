import { titleWidth, drawCharacters } from './characters.js';
import { computeLayout } from './layouts.js';
import { THEMES, DEFAULT_THEME, roundRectPath } from './frames.js';

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gagal membuat gambar'))), type, quality);
  });
}

/** Gambar `img` memenuhi kotak (x,y,w,h) dengan crop tengah (object-fit: cover). */
export function drawCover(ctx, img, x, y, w, h) {
  const sw = img.width;
  const sh = img.height;
  const targetRatio = w / h;
  let cropW = sw;
  let cropH = sh;
  if (sw / sh > targetRatio) cropW = sh * targetRatio;
  else cropH = sw / targetRatio;
  const sx = (sw - cropW) / 2;
  const sy = (sh - cropH) / 2;
  ctx.drawImage(img, sx, sy, cropW, cropH, x, y, w, h);
}

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const CAPTION_FONT = '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive';

/** Perkecil ukuran font (angka `NNpx`) agar teks muat dalam `maxWidth`. */
function fitFont(ctx, font, text, maxWidth) {
  ctx.font = font;
  const width = ctx.measureText(text).width;
  if (width <= maxWidth) return font;
  const ratio = maxWidth / width;
  return font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${Math.floor(Number(n) * ratio)}px`);
}

function withGroupTransform(ctx, group, fn) {
  ctx.save();
  if (group?.rotate) {
    const cx = group.x + group.w / 2;
    const cy = group.y + group.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(group.rotate);
    ctx.translate(-cx, -cy);
  }
  try {
    fn();
  } finally {
    ctx.restore();
  }
}

function drawPolaroidCard(ctx, g) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fffdf8';
  roundRectPath(ctx, g.x, g.y, g.w, g.h, 8);
  ctx.fill();
  ctx.restore();
}

/**
 * Menyusun hasil foto sesuai layout dan tema.
 * @param {object} options
 * @param {Array<{left: CanvasImageSource|null, right: CanvasImageSource|null}>} options.pairs satu pasangan per pose
 * @param {string} [options.layout] id layout (lihat LAYOUTS)
 * @param {string} [options.theme] id tema frame
 * @param {Date} [options.date]
 * @param {number} [options.scale] skala keluaran (untuk pratinjau kecil)
 * @param {string} [options.title] judul kustom (kosong = judul bawaan tema)
 * @param {boolean} [options.showDate] tampilkan tanggal di bawah
 * @param {Array<object>} [options.overlays] stiker & teks yang ditempel di atas strip
 */
export function composeStrip({
  pairs,
  layout = 'strip',
  theme = DEFAULT_THEME,
  date = new Date(),
  scale = 1,
  animate = false,
  placeholder = 'Foto tidak tersedia',
  title = '',
  artist = '',
  showDate = true,
  overlays = [],
}) {
  const themeDef = Object.hasOwn(THEMES, theme) ? THEMES[theme] : THEMES[DEFAULT_THEME];

  const spec = computeLayout(layout, pairs.length, themeDef.footerHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(spec.width * scale));
  canvas.height = Math.max(1, Math.round(spec.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = 'high';

  themeDef.background(ctx, spec.width, spec.height);

  // Judul
  const titleText = (title || '').trim() || themeDef.title.text;
  const dateText = showDate ? date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  if (themeDef.lettering) {
    themeDef.lettering(ctx, spec, { title: titleText, artist: artist.trim(), date: dateText });
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    if (themeDef.title.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = themeDef.title.spacing;
    ctx.font = fitFont(ctx, themeDef.title.font, titleText, titleWidth(spec.width, theme));
    if (themeDef.title.stroke) {
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = themeDef.title.stroke;
      ctx.strokeText(titleText, spec.width / 2, 105);
    }
    if (themeDef.title.glow) {
      ctx.shadowColor = themeDef.title.glow;
      ctx.shadowBlur = 24;
    }
    ctx.fillStyle = themeDef.title.fill;
    ctx.fillText(titleText, spec.width / 2, 105);
    ctx.restore();
  }

  const groupOf = (cell) => (cell.group !== undefined ? spec.groups[cell.group] : null);
  const radius = spec.frameMode === 'card' ? 4 : spec.frameMode === 'group' ? Math.min(themeDef.radius, 12) : themeDef.radius;

  // Bingkai
  if (spec.frameMode === 'cell') {
    spec.cells.forEach((c) => themeDef.frame(ctx, c.x, c.y, c.w, c.h));
  } else if (spec.frameMode === 'group') {
    spec.groups.forEach((g) => themeDef.frame(ctx, g.x, g.y, g.w, g.h));
  } else {
    spec.groups.forEach((g) => withGroupTransform(ctx, g, () => drawPolaroidCard(ctx, g)));
  }

  // Panel foto
  for (const cell of spec.cells) {
    const img = pairs[cell.pose]?.[cell.side] ?? null;
    withGroupTransform(ctx, groupOf(cell), () => {
      roundRectPath(ctx, cell.x, cell.y, cell.w, cell.h, radius);
      ctx.clip();
      if (img) {
        drawCover(ctx, img, cell.x, cell.y, cell.w, cell.h);
      } else {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
        if (placeholder) {
          ctx.fillStyle = '#6b7280';
          ctx.font = '32px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(placeholder, cell.x + cell.w / 2, cell.y + cell.h / 2);
        }
      }
    });
  }

  // Dekorasi tema di atas foto (selotip, lampu neon, dll.)
  if (themeDef.decorate) {
    if (spec.frameMode === 'cell') spec.cells.forEach((c) => themeDef.decorate(ctx, c.x, c.y, c.w, c.h));
    else if (spec.frameMode === 'group') spec.groups.forEach((g) => themeDef.decorate(ctx, g.x, g.y, g.w, g.h));
  }

  // Keterangan polaroid
  if (spec.frameMode === 'card') {
    const captionDate = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    spec.groups.forEach((g) =>
      withGroupTransform(ctx, g, () => {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#4a3b42';
        ctx.font = `bold 44px ${CAPTION_FONT}`;
        ctx.fillText(`pose ${g.pose + 1} ♥`, g.x + g.w / 2, g.captionY - 6);
        ctx.font = `28px ${CAPTION_FONT}`;
        ctx.fillStyle = '#8a7580';
        if (showDate) ctx.fillText(captionDate, g.x + g.w / 2, g.captionY + 36);
      }),
    );
  }

  // Footer (tanggal)
  if (showDate && !themeDef.lettering) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = themeDef.footer.fill;
    ctx.font = fitFont(ctx, themeDef.footer.font, dateText, spec.width - 100);
    ctx.fillText(dateText, spec.width / 2, spec.height - 60);
    ctx.restore();
  }

  drawCharacters(ctx, theme, spec.width, animate);

  // Overlays (stiker & teks). `size` = persen dari lebar strip.
  if (Array.isArray(overlays) && overlays.length > 0) {
    for (const item of overlays) {
      if (!item) continue;
      ctx.save();
      ctx.translate((item.x ?? 0.5) * spec.width, (item.y ?? 0.5) * spec.height);
      if (item.rotation) ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const size = ((item.size || 8) / 100) * spec.width;

      if (item.type === 'emoji') {
        ctx.font = `${size}px ${EMOJI_FONT}`;
        ctx.fillText(item.value, 0, 0);
      } else if (item.type === 'text') {
        ctx.font = `bold ${size}px ${item.font || 'sans-serif'}`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, Math.round(size / 8));
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.strokeText(item.value, 0, 0);
        ctx.fillStyle = item.color || '#ffffff';
        ctx.fillText(item.value, 0, 0);
      }
      ctx.restore();
    }
  }

  return canvas;
}

/** Gambar mini sepasang foto (untuk tombol "ulangi pose"). */
export function composePairThumb(pair, width = 112, height = 70) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2030';
  ctx.fillRect(0, 0, width, height);
  const half = width / 2;
  if (pair?.left) drawCover(ctx, pair.left, 0, 0, half - 1, height);
  if (pair?.right) drawCover(ctx, pair.right, half + 1, 0, half - 1, height);
  return canvas;
}

import { ANIME, EDITIONS } from './editions.js';

/**
 * Tema frame. Semua digambar prosedural di canvas (tanpa aset gambar).
 * Dekorasi digambar di `background`, sebelum foto, sehingga tidak pernah menutupi wajah.
 */

function rrect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** PRNG deterministik agar dekorasi sama setiap kali digambar. */
function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatter(ctx, w, h, { seed, count, glyphs, colors, minSize, maxSize, alpha }) {
  const rand = rng(seed);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.6 + rand() * 0.4);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.font = `${Math.round(minSize + rand() * (maxSize - minSize))}px sans-serif`;
    ctx.save();
    ctx.translate(rand() * w, rand() * h);
    ctx.rotate((rand() - 0.5) * 0.9);
    ctx.fillText(glyphs[Math.floor(rand() * glyphs.length)], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function gradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([pos, color]) => g.addColorStop(pos, color));
  return g;
}

export const THEMES = {
  ...ANIME,
  ...EDITIONS,
  pastel: {
    label: 'Pastel',
    swatch: 'linear-gradient(135deg, #ffd1e0, #d9ccff)',
    radius: 26,
    title: { text: 'Photobooth Berdua', font: 'bold 76px Georgia, "Times New Roman", serif', fill: '#8b3a62' },
    footer: { font: '40px Georgia, "Times New Roman", serif', fill: '#8b3a62' },
    background(ctx, w, h) {
      ctx.fillStyle = gradient(ctx, 0, 0, w, h, [[0, '#ffe4ec'], [1, '#e4dcff']]);
      ctx.fillRect(0, 0, w, h);
      scatter(ctx, w, h, { seed: 11, count: 90, glyphs: ['♥', '♡', '✿'], colors: ['#ff8fb3', '#c3a6ff', '#ffb3c9'], minSize: 26, maxSize: 64, alpha: 0.45 });
    },
    frame(ctx, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = 'rgba(139, 58, 98, 0.25)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      rrect(ctx, x - 12, y - 12, w + 24, h + 24, 38);
      ctx.fill();
      ctx.restore();
    },
  },

  mono: {
    label: 'Klasik B&W',
    swatch: 'linear-gradient(135deg, #ffffff 50%, #111111 50%)',
    radius: 0,
    title: { text: 'PHOTOBOOTH', font: 'bold 70px Georgia, "Times New Roman", serif', fill: '#111111', spacing: '14px' },
    footer: { font: '38px Georgia, "Times New Roman", serif', fill: '#111111' },
    background(ctx, w, h) {
      ctx.fillStyle = '#fbfbfb';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(26, 26, w - 52, h - 52);
    },
    frame(ctx, x, y, w, h) {
      ctx.fillStyle = '#111111';
      ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
    },
  },

  film: {
    label: 'Retro Film',
    swatch: 'linear-gradient(135deg, #1a1411, #ff9d2e)',
    radius: 6,
    title: { text: 'PHOTOBOOTH 400', font: 'bold 62px "Courier New", Courier, monospace', fill: '#ffb347', spacing: '6px' },
    footer: { font: '38px "Courier New", Courier, monospace', fill: '#ffb347' },
    background(ctx, w, h) {
      ctx.fillStyle = '#15110e';
      ctx.fillRect(0, 0, w, h);
      // Bintik grain
      const rand = rng(7);
      for (let i = 0; i < Math.round((w * h) / 380); i++) {
        ctx.fillStyle = `rgba(255, 240, 220, ${0.03 + rand() * 0.07})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
      // Lubang film di sisi kiri & kanan
      ctx.fillStyle = '#efe3cc';
      for (let y = 22; y < h - 30; y += 56) {
        rrect(ctx, 6, y, 18, 30, 5);
        ctx.fill();
        rrect(ctx, w - 24, y, 18, 30, 5);
        ctx.fill();
      }
    },
    frame(ctx, x, y, w, h) {
      ctx.fillStyle = '#2b231d';
      ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
    },
  },

  y2k: {
    label: 'Y2K',
    swatch: 'linear-gradient(135deg, #ff5fb3, #7ee8ff)',
    radius: 20,
    title: { text: 'photobooth ✦ berdua', font: 'italic bold 74px "Trebuchet MS", Verdana, sans-serif', fill: '#ff2e93', stroke: '#ffffff' },
    footer: { font: 'italic 40px "Trebuchet MS", Verdana, sans-serif', fill: '#6a2a8f' },
    background(ctx, w, h) {
      ctx.fillStyle = gradient(ctx, 0, 0, w, h, [[0, '#c9d6ff'], [0.35, '#ffffff'], [0.7, '#ffc2ec'], [1, '#a5ecff']]);
      ctx.fillRect(0, 0, w, h);
      scatter(ctx, w, h, { seed: 29, count: 70, glyphs: ['✦', '✧', '★', '✶'], colors: ['#ff2e93', '#2fd3ff', '#ffffff', '#9a5cff'], minSize: 30, maxSize: 78, alpha: 0.85 });
    },
    frame(ctx, x, y, w, h) {
      ctx.fillStyle = gradient(ctx, x, y, x + w, y + h, [[0, '#ff5fb3'], [0.5, '#c9a6ff'], [1, '#4fdcff']]);
      rrect(ctx, x - 14, y - 14, w + 28, h + 28, 32);
      ctx.fill();
    },
  },

  plain: {
    label: 'Polos',
    swatch: 'linear-gradient(135deg, #ffffff, #e6e6e6)',
    radius: 0,
    title: { text: 'Photobooth Berdua', font: 'bold 70px system-ui, "Segoe UI", sans-serif', fill: '#222222' },
    footer: { font: '38px system-ui, "Segoe UI", sans-serif', fill: '#555555' },
    background(ctx, w, h) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    },
    frame(ctx, x, y, w, h) {
      ctx.fillStyle = '#e3e3e3';
      ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    },
  },

  night: {
    label: 'Malam Berbintang',
    swatch: 'linear-gradient(135deg, #0f1535, #4b2a7a)',
    radius: 16,
    title: { text: 'Photobooth Berdua', font: 'italic bold 74px Georgia, "Times New Roman", serif', fill: '#ffe08a', glow: 'rgba(255, 224, 138, 0.6)' },
    footer: { font: 'italic 40px Georgia, "Times New Roman", serif', fill: '#e8dcff' },
    background(ctx, w, h) {
      ctx.fillStyle = gradient(ctx, 0, 0, w * 0.4, h, [[0, '#0d1333'], [0.6, '#24174a'], [1, '#3d2266']]);
      ctx.fillRect(0, 0, w, h);
      const rand = rng(41);
      for (let i = 0; i < Math.round((w * h) / 2600); i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.2 + rand() * 0.6})`;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 0.6 + rand() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      scatter(ctx, w, h, { seed: 5, count: 40, glyphs: ['✦', '✧', '★'], colors: ['#ffe08a', '#ffffff', '#c7b3ff'], minSize: 22, maxSize: 56, alpha: 0.8 });
      // bulan sabit (pojok kanan bawah, jauh dari judul)
      ctx.save();
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = 'rgba(255, 233, 168, 0.7)';
      ctx.shadowBlur = 36;
      ctx.beginPath();
      ctx.arc(w - 72, h - 72, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#3a2163';
      ctx.beginPath();
      ctx.arc(w - 58, h - 82, 31, 0, Math.PI * 2);
      ctx.fill();
    },
    frame(ctx, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 224, 138, 0.45)';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#f5efff';
      rrect(ctx, x - 10, y - 10, w + 20, h + 20, 24);
      ctx.fill();
      ctx.restore();
    },
  },

  love: {
    label: 'Valentine',
    swatch: 'linear-gradient(135deg, #ffd6dc, #ff4d6d)',
    radius: 22,
    title: { text: 'Photobooth Berdua', font: 'bold 76px Georgia, "Times New Roman", serif', fill: '#c9184a', stroke: '#ffffff' },
    footer: { font: '40px Georgia, "Times New Roman", serif', fill: '#ffffff' },
    background(ctx, w, h) {
      ctx.fillStyle = gradient(ctx, 0, 0, 0, h, [[0, '#ffe3e8'], [0.5, '#ffb3c1'], [1, '#ff758f']]);
      ctx.fillRect(0, 0, w, h);
      scatter(ctx, w, h, { seed: 3, count: 110, glyphs: ['♥', '❤', '♡'], colors: ['#ff4d6d', '#ffffff', '#c9184a', '#ff8fa3'], minSize: 24, maxSize: 70, alpha: 0.55 });
    },
    frame(ctx, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = 'rgba(201, 24, 74, 0.3)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#ffffff';
      rrect(ctx, x - 14, y - 14, w + 28, h + 28, 34);
      ctx.fill();
      ctx.restore();
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ff758f';
      rrect(ctx, x - 7, y - 7, w + 14, h + 14, 28);
      ctx.stroke();
      ctx.setLineDash([]);
    },
  },

  mint: {
    label: 'Mint Segar',
    swatch: 'linear-gradient(135deg, #d8fff0, #8fe3d0)',
    radius: 20,
    title: { text: 'Photobooth Berdua', font: 'bold 72px "Trebuchet MS", Verdana, sans-serif', fill: '#0f766e' },
    footer: { font: '38px "Trebuchet MS", Verdana, sans-serif', fill: '#0f766e' },
    background(ctx, w, h) {
      ctx.fillStyle = gradient(ctx, 0, 0, w, h, [[0, '#e6fff6'], [1, '#c9f0ff']]);
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(20, 184, 166, 0.12)';
      for (let y = 20; y < h; y += 44) {
        for (let x = (y / 44) % 2 ? 42 : 20; x < w; x += 44) {
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    frame(ctx, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 118, 110, 0.22)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff';
      rrect(ctx, x - 12, y - 12, w + 24, h + 24, 30);
      ctx.fill();
      ctx.restore();
    },
  },

  neon: {
    label: 'Neon Party',
    swatch: 'linear-gradient(135deg, #0b0b14, #ff2bd6 60%, #2bf4ff)',
    radius: 14,
    title: { text: 'PHOTOBOOTH', font: 'bold 78px "Trebuchet MS", Verdana, sans-serif', fill: '#7af8ff', glow: '#2bf4ff', spacing: '10px' },
    footer: { font: '38px "Trebuchet MS", Verdana, sans-serif', fill: '#ff8ae9' },
    background(ctx, w, h) {
      ctx.fillStyle = '#0a0912';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 43, 214, 0.12)';
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      [[0.1, 0.2, '#ff2bd6'], [0.9, 0.55, '#2bf4ff'], [0.3, 0.9, '#8a5bff']].forEach(([px, py, color]) => {
        const g = ctx.createRadialGradient(px * w, py * h, 0, px * w, py * h, Math.max(w, h) * 0.45);
        g.addColorStop(0, `${color}55`);
        g.addColorStop(1, `${color}00`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      });
    },
    frame(ctx, x, y, w, h) {
      ctx.fillStyle = '#000000';
      rrect(ctx, x - 6, y - 6, w + 12, h + 12, 20);
      ctx.fill();
    },
    decorate(ctx, x, y, w, h) {
      ctx.save();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#ff5ce1';
      ctx.shadowColor = '#ff2bd6';
      ctx.shadowBlur = 22;
      rrect(ctx, x - 6, y - 6, w + 12, h + 12, 20);
      ctx.stroke();
      ctx.restore();
    },
  },

  kraft: {
    label: 'Scrapbook',
    swatch: 'linear-gradient(135deg, #e3c99d, #b98e5a)',
    radius: 2,
    title: { text: 'our little moments', font: 'bold 72px "Segoe Print", "Comic Sans MS", "Bradley Hand", cursive', fill: '#5a3e22' },
    footer: { font: '38px "Segoe Print", "Comic Sans MS", "Bradley Hand", cursive', fill: '#5a3e22' },
    background(ctx, w, h) {
      ctx.fillStyle = '#d8bd8f';
      ctx.fillRect(0, 0, w, h);
      const rand = rng(17);
      for (let i = 0; i < Math.round((w * h) / 300); i++) {
        ctx.fillStyle = rand() > 0.5 ? `rgba(90, 62, 34, ${rand() * 0.12})` : `rgba(255, 245, 225, ${rand() * 0.15})`;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 1 + rand() * 2);
      }
      scatter(ctx, w, h, { seed: 23, count: 30, glyphs: ['✿', '❀', '☆', '♡'], colors: ['#8a5a2b', '#b5651d', '#ffffff'], minSize: 26, maxSize: 54, alpha: 0.35 });
    },
    frame(ctx, x, y, w, h) {
      ctx.save();
      ctx.shadowColor = 'rgba(60, 40, 20, 0.35)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(x - 16, y - 16, w + 32, h + 32);
      ctx.restore();
    },
    decorate(ctx, x, y, w, h) {
      const tape = (cx, cy, rot) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = 'rgba(255, 236, 180, 0.72)';
        ctx.fillRect(-60, -18, 120, 36);
        ctx.strokeStyle = 'rgba(160, 120, 60, 0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-60, -18, 120, 36);
        ctx.restore();
      };
      tape(x + 10, y + 4, -0.6);
      tape(x + w - 10, y + 4, 0.6);
    },
  },
};

export const DEFAULT_THEME = 'pastel';

/** Path persegi bulat; dipakai komposer untuk meng-clip foto sesuai radius tema. */
export { rrect as roundRectPath };

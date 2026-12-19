import { THEMES } from './frames.js';
import { LAYOUTS, layoutsFor, computeLayout, posesFor } from './layouts.js';
import { FACE_EFFECTS, drawEffect } from './face.js';
import { FILTERS, drawColorLayers, canvasFilterSupported } from './filters.js';
import { composeStrip } from './strip.js';
import { applyPatch } from './settings.js';

const collections = { theme: THEMES, layout: LAYOUTS, filter: FILTERS, face: FACE_EFFECTS };
const $ = (id) => document.getElementById(id);

// Titik wajah pada foto contoh lokal. Kamera dan model AI tidak dibutuhkan di galeri.
const points = {
  fore: { x: 0, y: -0.69 }, chin: { x: 0, y: 0.95 },
  eyeL: { x: -0.33, y: 0 }, eyeR: { x: 0.33, y: 0 },
  nose: { x: 0, y: 0.35 }, noseBottom: { x: 0, y: 0.44 },
  lipTop: { x: 0, y: 0.56 }, mouthL: { x: -0.26, y: 0.5 }, mouthR: { x: 0.26, y: 0.5 },
  cheekL: { x: -0.39, y: 0.36 }, cheekR: { x: 0.39, y: 0.36 },
  edgeL: { x: -0.68, y: 0.03 }, edgeR: { x: 0.68, y: 0.03 },
};

// Koordinat mata dan sudut kepala dalam lembar foto contoh.
const eyes = [
  [[242, 323, 124, 0], [705, 341, 117, -0.04]],
  [[253, 855, 118, -0.02], [704, 875, 118, -0.14]],
  [[248, 1400, 125, 0.08], [708, 1418, 120, -0.08]],
];

function portrait(image, row, side, { face, filter }) {
  const canvas = document.createElement('canvas');
  canvas.width = 432;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  const [cx, cy, size, angle] = eyes[row][side];
  const x = side ? 485 : 18;
  const y = [18, 574, 1131][row];
  const def = FILTERS[filter];
  ctx.save();
  if (canvasFilterSupported()) ctx.filter = def.css;
  ctx.drawImage(image, x, y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  drawColorLayers(ctx, def, canvas.width, canvas.height);
  ctx.translate(cx - x, cy - y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.lineCap = ctx.lineJoin = 'round';
  drawEffect(ctx, face, points, 700, size);
  return canvas;
}

function samplePairs(image, values, side = 0) {
  const other = { ...values, face: 'none' };
  return eyes.map((_, row) => ({
    left: portrait(image, row, 0, side === 0 ? values : other),
    right: portrait(image, row, 1, side === 1 ? values : other),
  }));
}

function miniature(pairs, values, limit, details = {}) {
  const { theme, layout, poses } = values;
  const spec = computeLayout(layout, poses, THEMES[theme].footerHeight);
  return composeStrip({
    pairs: Array.from({ length: spec.poses }, (_, i) => pairs[i % pairs.length]),
    theme, layout, scale: limit / Math.max(spec.width, spec.height), ...details,
  });
}

export function initGallery() {
  const dialog = $('gallery');
  const preview = $('gallery-preview');
  const list = $('gallery-list');
  const tabs = [...dialog.querySelectorAll('[data-category]')];
  const image = new Image();
  let draft, category, options, samples;
  const thumbs = new Map();

  function refresh() {
    const pairs = options.pairs || samples;
    const canvas = miniature(pairs, draft, 850, { ...options.details, animate: true });
    canvas.setAttribute('aria-label', THEMES[draft.theme].label + ', ' + LAYOUTS[draft.layout].label);
    preview.replaceChildren(canvas);
    $('gallery-selection').textContent = [THEMES[draft.theme].label, LAYOUTS[draft.layout].label, draft.poses + ' pose'].join(' · ');
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.value === draft[category]));
    }
  }

  function renderList(next) {
    category = next === 'anime' ? 'theme' : next;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.category === next));
    list.replaceChildren();
    list.dataset.group = category;
    const entries = collections[category];
    const compatible = options.pairs && category === 'layout' ? layoutsFor(draft.poses) : Object.keys(entries);
    for (const id of compatible) {
      const item = entries[id];
      if (next === 'anime' && !item.anime) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.value = id;
      if (category === 'theme' || category === 'layout') {
        const key = category + '-' + id;
        if (!thumbs.has(key)) {
          const isTheme = category === 'theme';
          const layout = isTheme ? 'single' : id;
          const theme = isTheme ? id : 'plain';
          const poses = isTheme ? 1 : posesFor(layout, options.pairs?.length);
          const canvas = miniature(options.pairs || samples, { theme, layout, poses }, 180);
          canvas.setAttribute('aria-hidden', 'true');
          thumbs.set(key, canvas);
        }
        button.append(thumbs.get(key));
      }
      const label = document.createElement('span');
      label.textContent = (item.emoji ? item.emoji + ' ' : '') + item.label;
      button.append(label);
      if (category === 'layout') {
        const detail = document.createElement('small');
        detail.textContent = item.fixedPoses ? item.fixedPoses + ' pose' : item.minPoses + '–' + item.maxPoses + ' pose';
        button.append(detail);
      }
      button.addEventListener('click', () => {
        draft = applyPatch(draft, { [category]: id, ...(options.pairs && { poses: options.pairs.length }) });
        if (category === 'face' || category === 'filter') {
          samples = samplePairs(image, draft, options.side);
          thumbs.clear();
        }
        refresh();
      });
      list.append(button);
    }
    refresh();
    const selected = list.querySelector('[aria-pressed="true"]');
    list.scrollTop = selected ? selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2 : 0;
  }

  for (const tab of tabs) tab.onclick = () => renderList(tab.dataset.category);
  $('gallery-close').onclick = () => dialog.close();
  $('gallery-apply').onclick = () => {
    options.apply(draft);
    dialog.close();
  };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    list.replaceChildren();
    preview.replaceChildren();
    thumbs.clear();
    samples = options = null;
  });

  return async (settings) => {
    options = settings;
    draft = { ...options.values };
    $('gallery-apply').textContent = options.action;
    $('gallery-note').textContent = options.pairs ? 'Pratinjau sebelum stiker dan teks' : 'Foto contoh · Efekmu di ' + (options.side ? 'kanan' : 'kiri');
    for (const tab of tabs) {
      tab.hidden = !!options.pairs && ['filter', 'face'].includes(tab.dataset.category);
      tab.disabled = true;
    }
    dialog.showModal();
    $('gallery-apply').disabled = true;
    preview.textContent = 'Memuat koleksi…';
    try {
      if (!settings.pairs) {
        if (!image.src) image.src = 'images/gallery.webp';
        await image.decode();
        if (!dialog.open || options !== settings) return;
        samples = samplePairs(image, draft, options.side);
      }
      renderList(settings.category || 'theme');
      for (const tab of tabs) tab.disabled = false;
      $('gallery-apply').disabled = false;
    } catch (error) {
      console.warn('Galeri gagal dimuat', error);
      preview.textContent = 'Koleksi belum bisa dimuat. Tutup lalu coba lagi.';
    }
  };
}

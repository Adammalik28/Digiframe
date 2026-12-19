import { sampleFaces } from './sample-faces.js';
import { THEMES } from './frames.js';
import { LAYOUTS, layoutsFor, computeLayout, posesFor } from './layouts.js';
import { FACE_EFFECTS, drawEffect } from './face.js';
import { FILTERS, drawColorLayers, canvasFilterSupported } from './filters.js';
import { composeStrip } from './strip.js';
import { applyPatch } from './settings.js';

const collections = { theme: THEMES, layout: LAYOUTS, filter: FILTERS, face: FACE_EFFECTS };
const $ = (id) => document.getElementById(id);

function portrait(image, row, side, { face, filter }) {
  const canvas = document.createElement('canvas');
  canvas.width = 432;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  const { cx, cy, s: size, angle, pts } = sampleFaces[row][side];
  const x = side ? 485 : 18;
  const y = [18, 574, 1131][row];
  const def = FILTERS[filter];
  ctx.save();
  if (canvasFilterSupported()) ctx.filter = def.css;
  ctx.drawImage(image, x, y, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  drawColorLayers(ctx, def, canvas.width, canvas.height);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.lineCap = ctx.lineJoin = 'round';
  drawEffect(ctx, face, pts, 700, size);
  return canvas;
}

function samplePairs(image, values, side = 0) {
  const other = { ...values, face: 'none' };
  return sampleFaces.map((_, row) => ({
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
  const search = $('gallery-search');
  const empty = $('gallery-empty');
  const tabs = [...dialog.querySelectorAll('[data-category]')];
  const image = new Image();
  let draft, category, options, samples;
  const thumbs = new Map();

  function refresh() {
    const closeUp = category === 'face' || category === 'filter';
    const canvas = closeUp ? portrait(image, 0, options.side || 0, draft)
      : miniature(options.pairs || samples, draft, 850, { ...options.details, animate: true });
    const label = closeUp ? [FACE_EFFECTS[draft.face].label, FILTERS[draft.filter].label]
      : [THEMES[draft.theme].label, LAYOUTS[draft.layout].label, draft.poses + ' pose'];
    canvas.setAttribute('aria-label', label.join(', '));
    preview.replaceChildren(canvas);
    $('gallery-selection').textContent = label.join(' · ');
    $('gallery-note').textContent = options.pairs ? 'Pratinjau sebelum stiker dan teks'
      : closeUp ? 'Foto contoh · Lihat hasil lengkap di Bingkai'
      : 'Foto contoh · Efekmu di ' + (options.side ? 'kanan' : 'kiri');
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.value === draft[category]));
    }
  }

  function renderList(next) {
    category = next;
    search.hidden = category !== 'theme';
    search.value = '';
    empty.hidden = true;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.category === next));
    list.replaceChildren();
    list.dataset.group = category;
    if (!options.pairs && !samples && (category === 'theme' || category === 'layout')) {
      samples = samplePairs(image, draft, options.side);
    }
    const entries = collections[category];
    const compatible = options.pairs && category === 'layout' ? layoutsFor(draft.poses) : Object.keys(entries);
    for (const id of compatible) {
      const item = entries[id];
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
      } else if (category === 'face') {
        // Gambar wajah berukuran kecil tanpa memuat model atau kamera.
        const key = 'face-' + id;
        if (!thumbs.has(key)) {
          const thumb = document.createElement('canvas');
          thumb.width = thumb.height = 120;
          const ctx = thumb.getContext('2d');
          const side = options.side || 0;
          const { cx, cy } = sampleFaces[0][side];
          const face = portrait(image, 0, side, { face: id, filter: 'none' });
          ctx.drawImage(face, cx-190, cy-235, 380, 380, 0, 0, 120, 120);
          thumb.setAttribute('aria-hidden', 'true');
          thumbs.set(key, thumb);
        }
        button.append(thumbs.get(key));
      }
      const label = document.createElement('span');
      label.textContent = item.label;
      button.append(label);
      if (category === 'layout') {
        const detail = document.createElement('small');
        detail.textContent = item.fixedPoses ? item.fixedPoses + ' pose' : item.minPoses + '–' + item.maxPoses + ' pose';
        button.append(detail);
      }
      button.addEventListener('click', () => {
        draft = applyPatch(draft, { [category]: id, ...(options.pairs && { poses: options.pairs.length }) });
        if (category === 'face' || category === 'filter') {
          samples = null;
          for (const key of thumbs.keys()) if (!key.startsWith('face-')) thumbs.delete(key);
        }
        refresh();
      });
      list.append(button);
    }
    refresh();
    const selected = list.querySelector('[aria-pressed="true"]');
    list.scrollTop = selected ? selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2 : 0;
  }

  search.oninput = () => {
    if (category !== 'theme') return;
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    for (const button of list.children) {
      const item = THEMES[button.dataset.value];
      const words = [item.label, item.title.text, item.anime ? 'anime' : ''].join(' ').toLowerCase();
      button.hidden = !words.includes(query);
      if (!button.hidden) visible++;
    }
    empty.hidden = visible > 0;
    list.scrollTop = 0;
  };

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
    thumbs.clear();
    samples = null;
    options = settings;
    draft = { ...options.values };
    $('gallery-apply').textContent = options.action;
    search.hidden = empty.hidden = true;
    $('gallery-note').textContent = $('gallery-selection').textContent = '';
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

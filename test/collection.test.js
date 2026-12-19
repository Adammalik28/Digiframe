'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('semua bingkai dan layout menampung kedua peserta di setiap pose', async () => {
  const { LAYOUTS, layoutsFor, computeLayout, poseRange } = await import('../public/js/layouts.js');
  const { THEMES } = await import('../public/js/frames.js');
  for (const [id, theme] of Object.entries(THEMES)) {
    for (const layout of Object.keys(LAYOUTS)) {
      const { min, max } = poseRange(layout);
      for (let poses = min; poses <= max; poses++) {
        const spec = computeLayout(layout, poses, theme.footerHeight);
        const context = [id, layout, poses].join('/');
        assert.ok(layoutsFor(poses).includes(layout), context);
        assert.equal(spec.cells.length, 2 * poses, context);
        if (layout === 'story') assert.equal(spec.width * 16, spec.height * 9);
        if (layout === 'square') assert.equal(spec.width, spec.height);
        for (let i = 0; i < poses; i++) {
          const pair = spec.cells.filter(c => c.pose === i);
          assert.deepEqual(pair.map(c => c.side).sort(), ['left', 'right'], context);
        }
        for (const cell of spec.cells) {
          const { x, y, w, h } = cell;
          assert.ok(x >= 0 && x + w <= spec.width, context);
          assert.ok(y >= spec.header && y + h <= spec.height - spec.footer, context);
          assert.ok(Math.abs(w / h - 0.8) < 0.00001, context);
          for (const other of spec.cells) {
            if (cell === other) continue;
            assert.ok(x + w <= other.x || other.x + other.w <= x ||
              y + h <= other.y || other.y + other.h <= y, context);
          }
        }
      }
    }
  }
});

test('pilihan baru ikut tersinkron dan jumlah pose mengikuti layout', async () => {
  const { SettingsStore } = await import('../public/js/settings.js');
  const host = new SettingsStore({ isHost: () => true, send: msg => guest.receive(msg) });
  const guest = new SettingsStore({ isHost: () => false, send: msg => host.receive(msg) });
  guest.request({ theme: 'doomsday', layout: 'cover', face: 'sentinel', filter: 'emerald' });
  assert.deepEqual(guest.values, host.values);
  assert.deepEqual(host.values, { theme: 'doomsday', layout: 'cover', filter: 'emerald', countdownSec: 3, poses: 3 });
  host.request({ theme: 'spotify', layout: 'square', face: 'headphones' });
  assert.deepEqual(guest.values, host.values);
  assert.equal(guest.values.poses, 1);
  assert.equal(guest.values.theme, 'spotify');
});

test('jumlah koleksi di halaman awal sesuai katalog', async () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const html = readFileSync(join(__dirname, '../public/index.html'), 'utf8');
  const { THEMES } = await import('../public/js/frames.js');
  const { FACE_EFFECTS } = await import('../public/js/face.js');
  const { FILTERS } = await import('../public/js/filters.js');
  const { LAYOUTS } = await import('../public/js/layouts.js');
  assert.ok(html.includes(Object.keys(THEMES).length + ' bingkai'));
  assert.ok(html.includes(Object.keys(LAYOUTS).length + ' pilihan layout'));
  assert.ok(html.includes(Object.keys(FILTERS).length + ' filter warna'));
  assert.ok(html.includes((Object.keys(FACE_EFFECTS).length - 1) + ' efek wajah'));
});

test('judul punya ruang di antara kedua karakter pada setiap ukuran strip', async () => {
  const { LAYOUTS, computeLayout, poseRange } = await import('../public/js/layouts.js');
  const { titleWidth } = await import('../public/js/characters.js');
  for (const layout of Object.keys(LAYOUTS)) {
    const { min, max } = poseRange(layout);
    for (let poses = min; poses <= max; poses++) {
      const { width } = computeLayout(layout, poses);
      const available = titleWidth(width);
      assert.ok(available >= width / 2, layout);
      assert.ok(width - available >= 350, layout);
      assert.equal(titleWidth(width, 'plain'), width - 100);
    }
  }
});

test('bingkai anime, layout baru dan filter dapat dipakai bersama di dua perangkat', async () => {
  const { THEMES } = await import('../public/js/frames.js');
  const { SettingsStore } = await import('../public/js/settings.js');
  const host = new SettingsStore({ isHost: () => true, send: msg => guest.receive(msg) });
  const guest = new SettingsStore({ isHost: () => false, send: msg => host.receive(msg) });
  const cases = [
    ['naruto', 'tower', 'chakra', 1],
    ['one_piece', 'panorama', 'lagoon', 2],
    ['demon_slayer', 'finale', 'sakura', 3],
    ['dragon_ball', 'manga', 'manga', 4],
    ['sailor_moon', 'focus', 'frost', 5],
    ['jujutsu', 'duet', 'midnight', 6],
  ];
  for (const [theme, layout, filter, poses] of cases) {
    assert.equal(THEMES[theme].anime, true);
    guest.request({ theme, layout, filter });
    assert.deepEqual(guest.values, host.values);
    assert.deepEqual(host.values, { theme, layout, filter, poses, countdownSec: 3 });
  }
});

test('format unggahan tetap presisi termasuk saat footer Spotify lebih tinggi', async () => {
  const { computeLayout } = await import('../public/js/layouts.js');
  const { THEMES } = await import('../public/js/frames.js');
  for (const theme of Object.values(THEMES)) {
    for (const [id, w, h] of [['feed',1440,1800], ['reel',1080,1920], ['cinema',1920,1080]]) {
      const spec = computeLayout(id, undefined, theme.footerHeight);
      assert.deepEqual([spec.width, spec.height], [w, h]);
    }
  }
});

test('pelacakan menjaga sisi wajah dan skala saat kamera dicerminkan', async () => {
  const { measure } = await import('../public/js/face.js');
  const landmarks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  for (const [id, x] of [[33,0.25],[133,0.37],[263,0.75],[362,0.63],[454,0.9],[234,0.1],[1,0.54]]) {
    landmarks[id].x = x;
  }
  for (const mirror of [false,true]) {
    const { pts, s } = measure(landmarks, 640, 480, mirror);
    assert.equal(s, 320);
    assert.ok(pts.edgeL.x < pts.eyeL.x && pts.eyeL.x < 0);
    assert.ok(pts.edgeR.x > pts.eyeR.x && pts.eyeR.x > 0);
    assert.equal(pts.nose.x < 0, mirror);
  }
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('sanitizePatch menolak kunci/nilai tidak dikenal dan memvalidasi tipe', async () => {
  const { sanitizePatch } = await import('../public/js/settings.js');
  const clean = sanitizePatch({
    theme: 'y2k',
    layout: 'grid',
    filter: 'sepia',
    face: 'crown',
    poses: 4,
    countdownSec: 5,
    unknownKey: 'hack',
    invalidTheme: 'not-exist',
    invalidFace: 'horns',
  });
  assert.deepEqual(clean, {
    theme: 'y2k',
    layout: 'grid',
    filter: 'sepia',
    poses: 4,
    countdownSec: 5,
  });

  assert.deepEqual(sanitizePatch({ poses: 99, countdownSec: 7 }), {});
});

test('applyPatch menyesuaikan pose saat berpindah ke fixed layout', async () => {
  const { applyPatch, DEFAULTS } = await import('../public/js/settings.js');
  // strip (4) -> grid (harus 4)
  const toGrid = applyPatch(DEFAULTS, { layout: 'grid' });
  assert.equal(toGrid.layout, 'grid');
  assert.equal(toGrid.poses, 4);

  // grid (4) -> single (harus 1)
  const toSingle = applyPatch(toGrid, { layout: 'single' });
  assert.equal(toSingle.layout, 'single');
  assert.equal(toSingle.poses, 1);

  // single (1) -> strip (default 4)
  const backToStrip = applyPatch(toSingle, { layout: 'strip' });
  assert.equal(backToStrip.layout, 'strip');
  assert.equal(backToStrip.poses, 4);
});

test('SettingsStore sinkronisasi host-authoritative antara dua peer', async () => {
  const { SettingsStore } = await import('../public/js/settings.js');

  let hostSent = null;
  let guestSent = null;

  const hostStore = new SettingsStore({
    isHost: () => true,
    send: (msg) => {
      hostSent = msg;
      guestStore.receive(msg);
    },
  });

  const guestStore = new SettingsStore({
    isHost: () => false,
    send: (msg) => {
      guestSent = msg;
      hostStore.receive(msg);
    },
  });

  // 1. Host ubah tema -> guest menerima commit
  let guestNotified = null;
  guestStore.subscribe((vals, info) => {
    guestNotified = { vals, info };
  });

  hostStore.request({ theme: 'film' });
  assert.equal(hostStore.values.theme, 'film');
  assert.equal(guestStore.values.theme, 'film');
  assert.equal(guestNotified.info.by, 'peer');
  assert.deepEqual(guestNotified.info.changed, ['theme']);

  // 2. Guest request ubah filter -> host terima request, commit balik -> keduanya terupdate
  guestStore.request({ filter: 'bw' });
  assert.equal(hostStore.values.filter, 'bw');
  assert.equal(guestStore.values.filter, 'bw');
});

test('efek wajah tetap lokal saat sinkronisasi awal dan saat tema berubah', async () => {
  const { SettingsStore } = await import('../public/js/settings.js');
  const messages = [];
  const host = new SettingsStore({ isHost: () => true, send: msg => messages.push(msg) });
  const guest = new SettingsStore({ isHost: () => false, send: msg => messages.push(msg) });
  host.request({ face: 'popstar' });
  guest.request({ face: 'moonlight' });
  assert.equal(messages.length, 0);
  host.request({ theme: 'about_you', face: 'neoncat' });
  host.sendFull();
  assert.equal(messages.length, 2);
  for (const msg of messages) {
    assert.equal('face' in msg.settings, false);
    guest.receive({ ...msg, settings: { ...msg.settings, face: 'popstar' } });
  }
  assert.equal(guest.values.theme, 'about_you');
  assert.equal('face' in guest.values, false);
  host.receive({ kind: 'request', patch: { theme: 'hannah', face: 'moonlight' } });
  assert.equal(host.values.theme, 'hannah');
  assert.equal('face' in host.values, false);
});

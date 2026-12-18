'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const camera = import('../public/js/camera.js');

test('permintaan kamera dimulai langsung, lalu mencoba tanpa mic jika ditolak', async () => {
  const { openCamera } = await camera;
  const attempts = [];
  const devices = {
    async getUserMedia({ audio }) {
      attempts.push(audio);
      if (audio) throw new DOMException('mic', 'NotAllowedError');
      return 'video';
    },
  };
  const result = openCamera(devices, () => attempts.push('fallback'));
  assert.deepEqual(attempts, [true]);
  assert.equal(await result, 'video');
  assert.deepEqual(attempts, [true, 'fallback', false]);
});

test('izin terlambat tidak memicu permintaan kedua dan semua track dilepas', async () => {
  const { openCamera } = await camera;
  let grant;
  const devices = { getUserMedia: () => new Promise((resolve) => { grant = resolve; }) };
  await assert.rejects(openCamera(devices, assert.fail, 10), /belum merespons/);
  let stops = 0;
  const track = { stop: () => stops++ };
  grant({ getTracks: () => [track, track] });
  await Promise.resolve();
  assert.equal(stops, 2);
});

test('penolakan kamera menghasilkan petunjuk izin', async () => {
  const { openCamera } = await camera;
  const devices = { async getUserMedia() { throw new DOMException('', 'NotAllowedError'); } };
  await assert.rejects(openCamera(devices, () => {}), /Izin kamera ditolak/);
});

test('pratinjau tetap mulai jika ukuran video muncul setelah metadata tanpa event baru', async () => {
  const { startPreview } = await camera;
  const video = { paused: false, readyState: 4, videoWidth: 0, videoHeight: 0, async play() {} };
  const ready = startPreview(video, 1000);
  await Promise.resolve();
  Object.assign(video, { videoWidth: 720, videoHeight: 1280 });
  await ready;
});

test('play yang tertunda tidak menghalangi frame yang sudah berjalan', async () => {
  const { startPreview } = await camera;
  await startPreview({
    paused: false, readyState: 2, videoWidth: 640, videoHeight: 480,
    play: () => new Promise(() => {}),
  }, 1000);
});

test('video yang tidak pernah berjalan berhenti menunggu', async () => {
  const { startPreview } = await camera;
  await assert.rejects(startPreview({ paused: true, play: () => new Promise(() => {}) }, 10), /belum muncul/);
});

test('kegagalan play ditampilkan tanpa menunggu batas waktu', async () => {
  const { startPreview } = await camera;
  await assert.rejects(startPreview({ async play() { throw new Error(); } }), /gagal diputar/);
});

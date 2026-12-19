'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('ulangi pose menunggu foto baru teman dan mempertahankan pose lain', async () => {
  const { Booth } = await import('../public/js/booth.js');
  let result;
  let attempt = 0;
  const booth = new Booth({
    clock: { now: () => 1 },
    signaling: { send() {} },
    isHost: () => true,
    link: { channelOpen: false },
    remoteVideo: { videoWidth: 0 },
    pipeline: { snapshot: () => 'lokal' },
    ui: {
      onStart() {}, onOverlay() {}, onFlash() {}, onProgress() {},
      onWaiting() {
        if (++attempt === 1) {
          booth.receiveRemote(0, 'lama');
          booth.receiveRemote(1, 'tetap');
        } else {
          setTimeout(() => booth.receiveRemote(0, 'baru'), 20);
        }
      },
      onFinished(pairs) { result = pairs; },
    },
  });
  const timing = { captureAt: 0, intervalMs: 1, countdownMs: 0 };
  await booth.run({ ...timing, poses: 2 });
  assert.equal(result[0].right, 'lama');
  await booth.run({ ...timing, retake: 0, poses: 1 });
  assert.deepEqual(result.map(pair => pair.right), ['baru', 'tetap']);
});

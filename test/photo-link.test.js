'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const photoLink = import('../public/js/photo-link.js');

test('Mode Foto hanya mengirim setelah kedua kunci tersedia dan menjaga batas server', async (t) => {
  const { PhotoLink } = await photoLink;
  if (!globalThis.crypto) globalThis.crypto = webcrypto;
  globalThis.createImageBitmap = async (blob) => blob;
  t.after(() => { delete globalThis.createImageBitmap; });
  const frames = [];
  const received = [];
  const errors = [];
  const options = {
    preview: () => null,
    send: (message) => frames.push(JSON.parse(JSON.stringify(message))),
    onPhoto: (index, image) => received.push({ index, image }),
    onError: (message) => errors.push(message),
  };
  const a = new PhotoLink(options);
  const b = new PhotoLink(options);
  t.after(() => { a.close(); b.close(); });
  const photo = new Blob(['jpeg-data'.repeat(40000)], { type: 'image/jpeg' });
  await a.invite();
  const { photoKey: keyA } = frames.shift();
  await a.sendPhoto(2, photo);
  assert.equal(frames.length, 0);
  await b.invite();
  const { photoKey: keyB } = frames.shift();
  await Promise.all([a.connect(keyB), b.connect(keyA)]);
  await a.sendPhoto(2, photo);
  assert.ok(frames.length > 1);
  for (const data of frames) {
    assert.ok(Buffer.byteLength(JSON.stringify({ type: 'signal', data })) < 65536);
    await b.receive(data.photoPart);
  }
  assert.equal(received.length, 1);
  assert.equal(received[0].index, 2);
  assert.equal(await received[0].image.text(), await photo.text());
  assert.equal(errors.length, 0);
  // Mengubah nomor pose membuat autentikasi gagal.
  for (const data of frames) await b.receive({ ...data.photoPart, index: 1 });
  assert.equal(received.length, 1);
  assert.equal(errors.length, 1);
  a.close();
  assert.equal(a.channelOpen, false);
  frames.length = 0;
  await a.sendPhoto(1, photo);
  assert.equal(frames.length, 0);
});

test('host mencoba ulang ICE sekali per kegagalan, tamu tidak mengirim offer', async (t) => {
  const { PeerLink } = await import('../public/js/rtc.js');
  const pcs = [];
  const offers = [];
  globalThis.RTCPeerConnection = class {
    constructor() { pcs.push(this); }
    signalingState = 'stable';
    iceConnectionState = 'failed';
    connectionState = 'failed';
    createDataChannel() { return {}; }
    async createOffer(options) { offers.push(options); return {}; }
    async setLocalDescription() {}
  };
  t.after(() => { delete globalThis.RTCPeerConnection; });
  for (const isHost of [true, false]) {
    new PeerLink({ isHost, stream: { getTracks: () => [] }, sendSignal() {}, onConnectionState() {} });
  }
  for (const pc of pcs) {
    pc.oniceconnectionstatechange();
    pc.onconnectionstatechange();
    pc.oniceconnectionstatechange();
  }
  assert.deepEqual(offers, [{ iceRestart: true }]);
});

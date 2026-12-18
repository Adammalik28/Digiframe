'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { createServer } = require('../server');

function client(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const queue = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    const waiter = waiters.findIndex((w) => w.type === msg.type);
    if (waiter !== -1) waiters.splice(waiter, 1)[0].resolve(msg);
    else queue.push(msg);
  });
  return {
    ws,
    open: () => new Promise((resolve) => ws.once('open', resolve)),
    send: (type, payload = {}) => ws.send(JSON.stringify({ type, ...payload })),
    next(type) {
      const found = queue.findIndex((m) => m.type === type);
      if (found !== -1) return Promise.resolve(queue.splice(found, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`timeout menunggu ${type}`)), 2000);
        waiters.push({ type, resolve: (m) => { clearTimeout(timer); resolve(m); } });
      });
    },
  };
}

async function setup(env = {}) {
  const app = createServer({ POSES: '3', LEAD_MS: '1000', ...env });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  return { app, port: app.server.address().port };
}

test('alur lengkap: buat, gabung, signal, ping waktu, start, keluar', async () => {
  const { app, port } = await setup();
  try {
    const a = client(port);
    const b = client(port);
    await Promise.all([a.open(), b.open()]);

    a.send('create-room');
    const { code } = await a.next('room-created');
    assert.match(code, /^[A-Z2-9]{6}$/);

    // start sebelum ada teman ditolak
    a.send('start-session');
    assert.equal((await a.next('error')).code, 'no-partner');

    b.send('join-room', { code });
    await b.next('room-joined');
    await a.next('peer-joined');

    a.send('signal', { data: { description: { type: 'offer', sdp: 'x' } } });
    assert.equal((await b.next('signal')).data.description.type, 'offer');

    b.send('time-ping', { t0: 123, id: 4 });
    const pong = await b.next('time-pong');
    assert.equal(pong.t0, 123);
    assert.equal(pong.id, 4);
    assert.ok(Math.abs(pong.serverTime - Date.now()) < 2000);

    // Relay settings antar peer
    a.send('settings', { data: { kind: 'commit', settings: { theme: 'film' } } });
    const settingsMsg = await b.next('settings');
    assert.equal(settingsMsg.data.settings.theme, 'film');

    // start-session dengan parameter dinamis
    a.send('start-session', { poses: 2, countdownMs: 4000, theme: 'film', layout: 'strip' });
    const [startA, startB] = await Promise.all([a.next('start'), b.next('start')]);
    assert.equal(startA.captureAt, startB.captureAt);
    assert.equal(startA.poses, 2);
    assert.equal(startA.countdownMs, 4000);
    assert.equal(startA.intervalMs, 6500);
    assert.equal(startA.theme, 'film');
    assert.ok(startA.captureAt > Date.now() - 100);

    // sesi sedang berjalan -> start kedua ditolak sampai session-done
    b.send('start-session');
    assert.equal((await b.next('error')).code, 'busy');
    a.send('session-done');

    // retake pose ke-1 -> poses menjadi 1 dan retake disiarkan
    b.send('start-session', { retake: 1 });
    const retakeA = await a.next('start');
    const retakeB = await b.next('start');
    assert.equal(retakeA.poses, 1);
    assert.equal(retakeA.retake, 1);
    assert.equal(retakeB.retake, 1);
    b.send('session-done');

    a.ws.close();
    const left = await b.next('peer-left');
    assert.equal(left.host, true);
    b.ws.close();
  } finally {
    await app.close();
  }
});

test('peserta ketiga ditolak dan kode salah memberi error', async () => {
  const { app, port } = await setup();
  try {
    const a = client(port);
    const b = client(port);
    const c = client(port);
    await Promise.all([a.open(), b.open(), c.open()]);

    a.send('create-room');
    const { code } = await a.next('room-created');
    b.send('join-room', { code });
    await b.next('room-joined');

    c.send('join-room', { code });
    assert.equal((await c.next('error')).code, 'room-full');
    c.send('join-room', { code: 'ZZZZZZ' });
    assert.equal((await c.next('error')).code, 'not-found');
    c.send('join-room', { code: '!!' });
    assert.equal((await c.next('error')).code, 'invalid-code');
  } finally {
    await app.close();
  }
});

test('/api/config dan /healthz', async () => {
  const { app, port } = await setup({ TURN_URL: 'turn:turn.example.com:3478', TURN_USER: 'u', TURN_PASS: 'p' });
  try {
    const health = await fetch(`http://127.0.0.1:${port}/healthz`);
    assert.equal(await health.text(), 'ok');

    const res = await fetch(`http://127.0.0.1:${port}/api/config`);
    const cfg = await res.json();
    assert.equal(cfg.poses, 3);
    assert.equal(cfg.iceServers.length, 2);
    assert.equal(cfg.iceServers[1].username, 'u');
    assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  } finally {
    await app.close();
  }
});

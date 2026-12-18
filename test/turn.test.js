'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { setImmediate: tick } = require('node:timers/promises');
const { createServer } = require('../server');
const { readKey, generateIceServers, createTurnProvider } = require('../lib/turn');

const env = { TURN_KEY_ID: 'test-id', TURN_KEY_API_TOKEN: 'private-server-token' };
const urls = ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'];

function response(name) {
  return {
    ok: true,
    json: async () => ({ iceServers: [
      { urls: ['stun:stun.cloudflare.com:3478'] },
      { username: name, credential: 'short-lived-' + name, urls: [...urls, 'turn:other.invalid:80'], extra: env.TURN_KEY_API_TOKEN },
    ] }),
  };
}

function client(app) {
  const ws = new EventEmitter();
  ws.readyState = 1;
  const messages = [];
  ws.send = (s) => messages.push(JSON.parse(s));
  app.wss.emit('connection', ws);
  return {
    messages,
    send(type, code) { ws.emit('message', Buffer.from(JSON.stringify({ type, code })), false); },
    close() { ws.emit('close'); },
  };
}

test('Cloudflare menerima secret dan TTL. Klien hanya mendapat URL TURN dan kredensial sementara', async () => {
  const servers = await generateIceServers(readKey(env), async (url, init) => {
    assert.equal(url, 'https://rtc.live.cloudflare.com/v1/turn/keys/test-id/credentials/generate-ice-servers');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer ' + env.TURN_KEY_API_TOKEN);
    assert.deepEqual(JSON.parse(init.body), { ttl: 3600 });
    return response('abc');
  });
  assert.deepEqual(servers, [{ username: 'abc', credential: 'short-lived-abc', urls }]);
  assert.throws(() => readKey({ TURN_KEY_ID: 'partial' }));
  await assert.rejects(generateIceServers(readKey(env), async () => ({ ok: false, status: 401 })), /401/);
});

test('server hanya meminta kunci klien setelah kedua peserta bergabung', async (t) => {
  let calls = 0;
  const app = createServer(env, async () => response('client' + ++calls));
  t.after(() => app.close());
  const host = client(app);
  const guest = client(app);
  host.send('create-room');
  guest.send('join-room', 'INVALID');
  assert.equal(calls, 0);
  guest.send('join-room', host.messages[0].code);
  await tick();
  assert.equal(calls, 2);
  assert.equal(host.messages.at(-1).type, 'peer-joined');
  assert.equal(guest.messages.at(-1).type, 'room-joined');
  assert.notEqual(host.messages.at(-1).turn[0].username, guest.messages.at(-1).turn[0].username);
  assert.ok(!JSON.stringify([guest.messages, host.messages]).includes(env.TURN_KEY_API_TOKEN));
});

test('host keluar saat API belum siap, tamu menjadi host tanpa menerima kredensial usang', async (t) => {
  const app = createServer(env, async () => response('client'));
  t.after(() => app.close());
  const host = client(app);
  const guest = client(app);
  host.send('create-room');
  guest.send('join-room', host.messages[0].code);
  host.close();
  await tick();
  assert.deepEqual(guest.messages, [host.messages[0]]);
});

test('kegagalan API tetap mengizinkan koneksi langsung dan penerbitan dibatasi', async () => {
  let calls = 0;
  const issue = createTurnProvider(readKey(env), async () => {
    if (++calls === 1) throw new Error('network');
    return response('client');
  });
  const [first, second] = await issue();
  assert.deepEqual(first, []);
  assert.equal(second.length, 1);
  for (let i = 0; i < 9; i++) await issue();
  assert.deepEqual(await issue(), [[], []]);
  assert.equal(calls, 20);
});

test('indikator hanya membaca pasangan kandidat yang dipilih', async (t) => {
  const { PeerLink } = await import('../public/js/rtc.js');
  const stats = new Map([
    ['transport', { type: 'transport', selectedCandidatePairId: 'active' }],
    ['active', { type: 'candidate-pair', localCandidateId: 'local', remoteCandidateId: 'remote' }],
    ['local', { candidateType: 'host' }],
    ['remote', { candidateType: 'srflx' }],
    ['unused', { candidateType: 'relay' }],
  ]);
  globalThis.RTCPeerConnection = class { async getStats() { return stats; } };
  t.after(() => { delete globalThis.RTCPeerConnection; });
  const link = new PeerLink({ stream: { getTracks: () => [] } });
  assert.equal(await link.route(), 'Langsung');
  stats.get('remote').candidateType = 'relay';
  assert.equal(await link.route(), 'TURN');
  stats.clear();
  assert.equal(await link.route(), null);
});

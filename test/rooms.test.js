'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager, generateCode, normalizeCode, CODE_RE } = require('../lib/rooms');

const peer = () => ({ roomCode: null });

test('generateCode menghasilkan kode 6 karakter yang valid', () => {
  for (let i = 0; i < 200; i++) assert.match(generateCode(), CODE_RE);
});

test('normalizeCode merapikan input', () => {
  assert.equal(normalizeCode('  ab2cde '), 'AB2CDE');
  assert.equal(normalizeCode(null), '');
});

test('create lalu join menghasilkan room berisi 2 peserta', () => {
  const rooms = new RoomManager();
  const host = peer();
  const guest = peer();
  const { code } = rooms.create(host);
  const result = rooms.join(code.toLowerCase(), guest);
  assert.equal(result.ok, true);
  assert.equal(result.partner, host);
  assert.equal(rooms.partner(host), guest);
  assert.equal(rooms.partner(guest), host);
});

test('join ditolak jika kode tidak valid, tidak ada, atau room penuh', () => {
  const rooms = new RoomManager();
  const { code } = rooms.create(peer());
  assert.equal(rooms.join('x', peer()).error, 'invalid-code');
  assert.equal(rooms.join('AAAAAA', peer()).error, 'not-found');
  assert.equal(rooms.join(code, peer()).ok, true);
  assert.equal(rooms.join(code, peer()).error, 'room-full');
});

test('leave menghapus room kosong dan menjadikan sisa peserta sebagai host', () => {
  const rooms = new RoomManager();
  const host = peer();
  const guest = peer();
  const { code } = rooms.create(host);
  rooms.join(code, guest);

  const afterHostLeaves = rooms.leave(host);
  assert.equal(afterHostLeaves.remaining, guest);
  assert.equal(rooms.get(code).members[0], guest);
  assert.equal(host.roomCode, null);

  const afterLast = rooms.leave(guest);
  assert.equal(afterLast.remaining, null);
  assert.equal(rooms.size, 0);
});

test('leave pada peer tanpa room aman', () => {
  assert.equal(new RoomManager().leave(peer()), null);
});

'use strict';

const { randomInt } = require('node:crypto');

// Tanpa karakter yang mirip (0/O, 1/I) agar mudah diketik dari HP.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);
const MAX_MEMBERS = 2;

function generateCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

function normalizeCode(code) {
  return typeof code === 'string' ? code.trim().toUpperCase() : '';
}

/**
 * Mengelola room berisi maksimal 2 peserta.
 * "peer" adalah objek bebas milik pemanggil; yang disentuh hanya properti `roomCode`.
 * Peserta pertama (members[0]) selalu menjadi host.
 */
class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  get size() {
    return this.rooms.size;
  }

  get(code) {
    return this.rooms.get(code) || null;
  }

  create(peer) {
    this.leave(peer);
    let code;
    do {
      code = generateCode();
    } while (this.rooms.has(code));
    const room = { code, members: [peer], busy: false, busyTimer: null };
    this.rooms.set(code, room);
    peer.roomCode = code;
    return { code, room };
  }

  join(rawCode, peer) {
    const code = normalizeCode(rawCode);
    if (!CODE_RE.test(code)) return { ok: false, error: 'invalid-code' };
    const room = this.rooms.get(code);
    if (!room) return { ok: false, error: 'not-found' };
    if (room.members.includes(peer)) return { ok: false, error: 'already-in-room' };
    if (room.members.length >= MAX_MEMBERS) return { ok: false, error: 'room-full' };
    this.leave(peer);
    room.members.push(peer);
    peer.roomCode = code;
    return { ok: true, room, partner: room.members[0] };
  }

  partner(peer) {
    const room = peer.roomCode ? this.rooms.get(peer.roomCode) : null;
    if (!room) return null;
    return room.members.find((m) => m !== peer) || null;
  }

  /**
   * Mengeluarkan peer dari room-nya. Room kosong dihapus.
   * @returns {{room: object, remaining: object|null}|null}
   */
  leave(peer) {
    const room = peer.roomCode ? this.rooms.get(peer.roomCode) : null;
    peer.roomCode = null;
    if (!room) return null;
    room.members = room.members.filter((m) => m !== peer);
    if (room.members.length === 0) {
      this.rooms.delete(room.code);
      return { room, remaining: null };
    }
    return { room, remaining: room.members[0] };
  }
}

module.exports = { RoomManager, generateCode, normalizeCode, CODE_RE, CODE_LENGTH, MAX_MEMBERS };

'use strict';

const http = require('node:http');
const path = require('node:path');
const express = require('express');
const { WebSocketServer } = require('ws');
const { readKey, createTurnProvider } = require('./lib/turn');
const { RoomManager } = require('./lib/rooms');

const PUBLIC_DIR = path.join(__dirname, 'public');
const HEARTBEAT_MS = 25_000;
const RATE_WINDOW_MS = 10_000;
const RATE_MAX_MESSAGES = 200;

function intFrom(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function buildIceServers(env) {
  const servers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  if (env.TURN_URL) {
    servers.push({
      urls: env.TURN_URL.split(',').map((u) => u.trim()).filter(Boolean),
      username: env.TURN_USER || undefined,
      credential: env.TURN_PASS || undefined,
    });
  }
  return servers;
}

function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "style-src 'self'",
      "img-src 'self' blob: data:",
      "media-src 'self' blob: mediastream:",
      "connect-src 'self' ws: wss: blob: data:",
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'none'",
    ].join('; '),
  });
  next();
}

function send(peer, payload) {
  if (peer && peer.ws.readyState === 1) {
    peer.ws.send(JSON.stringify(payload));
  }
}

function createServer(env = process.env, request = fetch) {
  const session = {
    poses: intFrom(env.POSES, 4),
    countdownMs: intFrom(env.COUNTDOWN_MS, 3000),
    intervalMs: intFrom(env.INTERVAL_MS, 5500),
    leadMs: intFrom(env.LEAD_MS, 5000),
  };
  const key = readKey(env);
  const issueTurn = key ? createTurnProvider(key, request) : null;
  const iceServers = buildIceServers(issueTurn ? {} : env);

  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.get('/healthz', (req, res) => res.type('text/plain').send('ok'));
  app.get('/api/config', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ iceServers, poses: session.poses, countdownMs: session.countdownMs });
  });
  app.use(express.static(PUBLIC_DIR));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
  const rooms = new RoomManager();

  function releaseBusy(room) {
    room.busy = false;
    if (room.busyTimer) clearTimeout(room.busyTimer);
    room.busyTimer = null;
  }

  function leaveRoom(peer) {
    const result = rooms.leave(peer);
    if (!result) return;
    releaseBusy(result.room);
    // Jika host keluar saat kredensial diminta, tamu belum menerima kode.
    const pending = result.room.pending;
    result.room.pending = null;
    if (result.remaining && pending?.guest === result.remaining) {
      send(result.remaining, { type: 'room-created', code: result.room.code });
    } else if (result.remaining) {
      send(result.remaining, { type: 'peer-left', host: true });
    }
  }

  async function pair(room, host, guest) {
    // Kunci server tidak pernah disertakan dalam /api/config. Terbitkan
    // kredensial baru hanya saat kedua anggota sudah ada di ruangan.
    const pending = { guest };
    room.pending = pending;
    const [hostTurn, guestTurn] = issueTurn ? await issueTurn() : [[], []];
    if (room.pending !== pending) return;
    room.pending = null;
    send(guest, { type: 'room-joined', code: room.code, turn: guestTurn });
    send(host, { type: 'peer-joined', turn: hostTurn });
  }

  function handle(peer, msg) {
    switch (msg.type) {
      case 'create-room': {
        leaveRoom(peer);
        const { code } = rooms.create(peer);
        send(peer, { type: 'room-created', code });
        break;
      }
      case 'join-room': {
        leaveRoom(peer);
        const result = rooms.join(msg.code, peer);
        if (!result.ok) {
          send(peer, { type: 'error', code: result.error });
          break;
        }
        pair(result.room, result.partner, peer);
        break;
      }
      case 'signal': {
        if (msg.data && typeof msg.data === 'object') {
          send(rooms.partner(peer), { type: 'signal', data: msg.data });
        }
        break;
      }
      case 'time-ping': {
        if (Number.isFinite(msg.t0)) {
          send(peer, { type: 'time-pong', t0: msg.t0, id: msg.id, serverTime: Date.now() });
        }
        break;
      }
      case 'settings': {
        if (msg.data && typeof msg.data === 'object') {
          send(rooms.partner(peer), { type: 'settings', data: msg.data });
        }
        break;
      }
      case 'start-session': {
        const room = rooms.get(peer.roomCode);
        if (!room || room.members.length < 2) {
          send(peer, { type: 'error', code: 'no-partner' });
          break;
        }
        if (room.busy) {
          send(peer, { type: 'error', code: 'busy' });
          break;
        }
        room.busy = true;
        let poses = session.poses;
        let retakeIndex = undefined;
        if (Number.isInteger(msg.retake) && msg.retake >= 0 && msg.retake < 6) {
          poses = 1;
          retakeIndex = msg.retake;
        } else if (Number.isInteger(msg.poses) && msg.poses >= 1 && msg.poses <= 6) {
          poses = msg.poses;
        }
        let countdownMs = session.countdownMs;
        if (Number.isInteger(msg.countdownMs) && msg.countdownMs >= 2000 && msg.countdownMs <= 10000) {
          countdownMs = msg.countdownMs;
        }
        const intervalMs = countdownMs + 2500;
        const total = session.leadMs + poses * intervalMs + 30_000;
        room.busyTimer = setTimeout(() => releaseBusy(room), total);
        room.busyTimer.unref();
        const payload = {
          type: 'start',
          captureAt: Date.now() + session.leadMs,
          poses,
          countdownMs,
          intervalMs,
          retake: retakeIndex,
          layout: typeof msg.layout === 'string' ? msg.layout : undefined,
          theme: typeof msg.theme === 'string' ? msg.theme : undefined,
        };
        room.members.forEach((m) => send(m, payload));
        break;
      }
      case 'session-done': {
        const room = rooms.get(peer.roomCode);
        if (room) releaseBusy(room);
        break;
      }
      case 'leave': {
        leaveRoom(peer);
        break;
      }
      default:
        send(peer, { type: 'error', code: 'unknown-type' });
    }
  }

  wss.on('connection', (ws) => {
    const peer = { ws, roomCode: null, alive: true, windowStart: Date.now(), count: 0 };

    ws.on('pong', () => {
      peer.alive = true;
    });

    ws.on('message', (raw, isBinary) => {
      if (isBinary) return;
      const now = Date.now();
      if (now - peer.windowStart > RATE_WINDOW_MS) {
        peer.windowStart = now;
        peer.count = 0;
      }
      if (++peer.count > RATE_MAX_MESSAGES) {
        ws.close(1008, 'rate limit');
        return;
      }
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        send(peer, { type: 'error', code: 'bad-message' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') {
        send(peer, { type: 'error', code: 'bad-message' });
        return;
      }
      handle(peer, msg);
    });

    ws.on('close', () => leaveRoom(peer));
    ws.on('error', () => {});
    ws.peer = peer;
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.peer.alive) {
        ws.terminate();
        continue;
      }
      ws.peer.alive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  function close() {
    clearInterval(heartbeat);
    for (const ws of wss.clients) ws.terminate();
    return new Promise((resolve) => wss.close(() => server.close(() => resolve())));
  }

  return { app, server, wss, rooms, close, turnMode: key ? 'Cloudflare' : env.TURN_URL ? 'manual' : 'off' };
}

if (require.main === module) {
  const port = intFrom(process.env.PORT, 3000);
  const { server, turnMode } = createServer();
  server.listen(port, () => {
    console.log(turnMode === 'off' ? 'TURN belum dikonfigurasi. Jalankan npm run turn:setup.' : 'Konfigurasi TURN: ' + turnMode);
    console.log(`Photobooth berjalan di http://localhost:${port}`);
  });
}

module.exports = { createServer, buildIceServers };

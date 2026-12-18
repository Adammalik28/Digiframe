'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LOCAL_KEY = path.join(__dirname, '..', '.turn.json');

function readKey(env = process.env) {
  let id = env.TURN_KEY_ID;
  let token = env.TURN_KEY_API_TOKEN;
  if (env === process.env && !id && !token && fs.existsSync(LOCAL_KEY)) {
    try {
      ({ id, token } = JSON.parse(fs.readFileSync(LOCAL_KEY, 'utf8')));
    } catch {
      throw new Error('File .turn.json rusak. Jalankan npm run turn:setup kembali.');
    }
  }
  if (!id && !token) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(id || '') || !token || typeof token !== 'string' || /\s/.test(token)) {
    throw new Error('ID atau secret TURN tidak lengkap. Jalankan npm run turn:setup.');
  }
  return { id, token };
}

// Hanya kredensial klien sementara yang boleh diteruskan ke peserta.
async function generateIceServers({ id, token }, request = fetch) {
  const response = await request(
    'https://rtc.live.cloudflare.com/v1/turn/keys/' + encodeURIComponent(id) + '/credentials/generate-ice-servers',
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 3600 }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    }
  );
  if (!response.ok) throw new Error('Cloudflare menolak permintaan TURN (HTTP ' + response.status + ').');
  const { iceServers } = await response.json();
  const servers = [];
  for (const { urls, username, credential } of iceServers) {
    if (!username || !credential || credential === token || username === token) continue;
    const turnUrls = [urls].flat().filter((url) =>
      /^turns?:turn\.cloudflare\.com:(80|443|3478|5349)(\?transport=(tcp|udp))?$/.test(url));
    if (turnUrls.length) servers.push({ urls: turnUrls, username, credential });
  }
  if (!servers.length) throw new Error('Cloudflare tidak mengembalikan kredensial TURN yang valid.');
  return servers;
}

// Batasi penerbitan kredensial pada server publik. Setiap pasangan mendapat
// dua kredensial terpisah dan dapat melanjutkan lewat STUN saat API gagal.
function createTurnProvider(key, request) {
  let windowStart = Date.now();
  let pairs = 0;
  return async () => {
    if (Date.now() - windowStart >= 60000) {
      windowStart = Date.now();
      pairs = 0;
    }
    if (++pairs > 10) return [[], []];
    const results = await Promise.allSettled([
      generateIceServers(key, request),
      generateIceServers(key, request),
    ]);
    if (results.some((result) => result.status === 'rejected')) {
      console.warn('Kredensial TURN gagal dibuat. Periksa jaringan atau jalankan npm run turn:check.');
    }
    return results.map((result) => result.value || []);
  };
}

module.exports = { LOCAL_KEY, readKey, generateIceServers, createTurnProvider };

'use strict';

const { writeFileSync, renameSync, unlinkSync } = require('node:fs');
const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');
const { LOCAL_KEY, readKey, generateIceServers } = require('../lib/turn');

async function promptKey() {
  if (!process.stdin.isTTY) throw new Error('Jalankan npm run turn:setup di terminal interaktif.');
  console.log('Di https://dash.cloudflare.com buka Realtime → TURN Server dan buat kunci.');
  // Jangan tampilkan secret di terminal atau memasukkannya ke riwayat shell.
  const silent = new Writable({ write(chunk, encoding, done) { done(); } });
  const rl = createInterface({ input: process.stdin, output: silent, terminal: true, historySize: 0 });
  try {
    process.stdout.write('TURN Key ID (input tersembunyi) ');
    const id = (await rl.question('')).trim();
    process.stdout.write('\nTURN Key Secret (input tersembunyi) ');
    const token = (await rl.question('')).trim();
    return readKey({ TURN_KEY_ID: id, TURN_KEY_API_TOKEN: token });
  } finally {
    rl.close();
    console.log();
  }
}

async function main() {
  const setup = process.argv[2] === 'setup';
  if (setup && (process.env.TURN_KEY_ID || process.env.TURN_KEY_API_TOKEN)) {
    throw new Error('Kunci sudah diatur lewat environment. Gunakan npm run turn:check atau hapus variabel tersebut dahulu.');
  }
  const key = setup ? await promptKey() : readKey();
  if (!key) throw new Error('Kunci Cloudflare TURN belum tersedia. Jalankan npm run turn:setup.');
  let servers;
  try {
    servers = await generateIceServers(key);
  } catch (error) {
    if (error.message.startsWith('Cloudflare ')) throw error;
    throw new Error('Tidak bisa memeriksa kunci. Periksa koneksi ke rtc.live.cloudflare.com.');
  }
  console.log('Cloudflare berhasil menerbitkan kredensial sementara. Jalur yang tersedia:');
  for (const server of servers) console.log(server.urls.join('\n'));
  if (setup) {
    const temp = LOCAL_KEY + '.' + process.pid;
    writeFileSync(temp, JSON.stringify(key), { mode: 0o600, flag: 'wx' });
    try {
      renameSync(temp, LOCAL_KEY);
    } catch (error) {
      unlinkSync(temp);
      throw error;
    }
    console.log('Kunci tersimpan. Mulai ulang npm start agar perubahan berlaku.');
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

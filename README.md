# Digiframe

Dua orang bisa berfoto dari perangkat berbeda dengan hitung mundur serempak. Gunakan video dan audio WebRTC atau pilih Mode Foto saat video sulit tersambung. Foto diproses di browser dan tidak disimpan di server aplikasi.

![Galeri Digiframe dengan bingkai Doomsday](docs/koleksi.webp)

[Lihat bingkai Avengers: Doomsday di HP](docs/doomsday.webp)

## Karakter bingkai

Di galeri dan layar hasil, 25 bingkai menampilkan ilustrasi bergerak. Doomsday memakai dua karakter penjaga orisinal dengan zirah dan mahkota. Cari “anime” di [**Bingkai**](docs/anime.png) untuk menemukan sepuluh tema dengan lambang statis. Bingkai Polos tetap tanpa karakter. Jika perangkat mengaktifkan pengurangan gerakan, pratinjau tampil statis. Unduhan PNG menyertakan ilustrasi dalam pose diam.

[Tinjauan teknis dan prioritas perbaikan](docs/tinjauan.md)

## Fitur utama

- **36 bingkai** termasuk Haikyu!!, Spy × Family, Blue Lock, Cardcaptor Sakura, Aurora, Piknik Stroberi, Denim Club, Herbarium, Naruto, One Piece, Demon Slayer, Dragon Ball, Sailor Moon, Jujutsu Kaisen, [About You](docs/about-you.webp), [Hannah Montana](docs/hannah.webp), Spotify, Avengers: Doomsday, Koran Vintage, Coquette, Tiket Bioskop, K-Pop Photocard, Race Club, Matcha Café, Pixel Love, dan Kartu Pos.
- **34 pilihan filter warna** termasuk Tinta Manga, Chakra, Blue Lagoon, Sakura, Normal, Golden Hour, Teal & Orange, Digicam, Kaset VHS, dan Doom Green.
- **36 efek wajah** termasuk Ikat Ninja, Topi Jerami, Garis Rubah, Bajak Laut, Pop Star, Moonlight, Anting Mutiara, Pipi Cinta, Jepit Daisy, dan Kucing Neon. Setiap peserta memilih efek sendiri di tab **Efek**. Kamera menggunakan MediaPipe saat efek dipilih. [Galeri efek](docs/efek.png) memakai titik wajah yang telah diukur dari foto contoh.
- **26 layout** termasuk Feed 4:5, Reel 9:16, Layar 16:9, Triptych, Sorotan Kiri, Jurnal Foto, Mozaik, Buku Foto, Duo Bertumpuk, Panorama, Finale, Panel Manga, Fokus Tengah, Album 2×3, Story 9:16 (1080 × 1920), Album 1:1 (1440 × 1440), Sampul, Kartu Kembar, Zigzag, dan Contact Sheet. Jumlah pose menyesuaikan layout.
- **Pengaturan bersama** untuk tema, filter warna, layout, jumlah pose, dan hitung mundur.
- **Kontrol suara terpisah** untuk mikrofon percakapan dan efek suara hitung mundur serta rana.
- **Foto ulang per pose** tanpa kehilangan pose lain.
- **Editor foto** dengan judul, tanggal, 48 stiker, teks, pilihan font, warna, ukuran, dan rotasi.
- **Unduhan PNG** untuk seluruh strip atau tiap pose.

## Menjalankan lokal

Gunakan Node.js 18 atau lebih baru dan npm.

```bash
npm install
npm start          # http://localhost:3000
```

Untuk pengembangan, gunakan `npm run dev` agar server dimulai ulang saat kode server berubah. Jalankan `npm test` di terminal terpisah untuk tes unit dan integrasi.

Kamera hanya bisa diakses di **HTTPS atau `localhost`**. Untuk mencoba dari HP, buka lewat tunnel HTTPS, misalnya:

```bash
cloudflared tunnel --url http://localhost:3000
# atau: ngrok http 3000
```

Biarkan server dan tunnel berjalan. Buka alamat HTTPS dari tunnel di kedua perangkat agar tautan undangan dapat diakses dari luar laptop.

## Cara pakai

1. Di lobi, pilih **Coba bingkai & efek** untuk menjelajahi koleksi tanpa kamera. Galeri menggunakan foto contoh buatan AI. Pilih kombinasi favorit lalu tekan **Simpan pilihan**.
2. Tekan **Buat sesi baru** dan bagikan tautan atau kode 6 karakter. Teman bisa menekan **Gabung** untuk mengikuti pengaturan pembuat sesi.
3. Di booth, buka **Lihat semua pilihan** untuk mencoba kombinasi lain. Tekan **Terapkan pilihan**. Efek wajah berlaku untuk kameramu saja, termasuk saat bergabung sebagai tamu. Pilih jumlah pose dan durasi hitung mundur sebelum menekan **Mulai foto**.
4. Di layar hasil, pilih **Bandingkan bingkai & layout** untuk melihat foto kalian dengan pilihan lain. Galeri hanya menampilkan layout yang sesuai jumlah pose. Gunakan **Ulangi Pose** jika perlu.
5. Atur judul dan tanggal, lalu tambahkan stiker atau teks. Bingkai Spotify menyediakan kolom **Judul lagu** dan **Nama artis**. Tombol pemutar hanya hiasan pada gambar. Tidak ada akun atau audio Spotify yang digunakan.
6. Pilih **Unduh strip HD** atau **Unduh per foto** sebelum keluar dari sesi.

## Jika video gagal terhubung

Setelah kedua peserta masuk, WebRTC mencoba menghubungkan video dan suara. Jika koneksi gagal atau belum tersambung setelah 12 detik, pilih **Gunakan Mode Foto** di kedua perangkat. Biarkan kedua tab terbuka saat berfoto.

Mode Foto memakai WebSocket sesi untuk meneruskan pratinjau JPEG berkala dan hasil tiap pose tanpa audio. Kedua browser bertukar kunci sementara melalui server dan mengenkripsi gambar dengan AES-GCM. Kunci pasangan tidak diverifikasi secara terpisah. Server tidak menyimpan foto ke disk. Gunakan aplikasi dan server yang dipercaya.

## Mengaktifkan Cloudflare TURN

Tunnel HTTPS dan TURN punya fungsi berbeda. Tunnel membuka akses ke halaman dan WebSocket. TURN meneruskan video, suara, dan data WebRTC jika kedua perangkat tidak bisa terhubung langsung.

1. Di [dashboard Cloudflare](https://dash.cloudflare.com/), buka **Realtime → TURN Server**, buat kunci TURN, lalu salin ID dan secret. Secret hanya ditampilkan sekali. Lihat [panduan resmi Cloudflare](https://developers.cloudflare.com/realtime/turn/generate-credentials/).
2. Dari terminal lokal di folder proyek, jalankan `npm run turn:setup`. Masukkan ID lalu secret saat diminta. Keduanya tidak tampil saat diketik. Proses ini memeriksa akses API sebelum menyimpan kunci ke `.turn.json` di luar folder publik. Jika pemeriksaan gagal, kunci lama tetap dipakai.
3. Mulai ulang server Node dengan `Ctrl+C` lalu `npm start`. Tunnel yang aktif bisa tetap berjalan. Muat ulang kedua browser dan buat sesi baru.
4. Jika browser menyediakan statistik koneksi, label **Teman · TURN** berarti jalur perantara sedang dipakai. **Teman · Langsung** berarti perangkat berhasil terhubung langsung. Keduanya mendukung video dan suara.

Untuk mengecek kembali apakah Cloudflare dapat menerbitkan kredensial, jalankan `npm run turn:check`. Pemeriksaan ini tidak menguji jalur media dari iPhone. Jangan membagikan file `.turn.json` atau memasukkan secret ke kode browser.

Untuk deployment, atur `TURN_KEY_ID` dan `TURN_KEY_API_TOKEN` di lingkungan server. Keduanya mengesampingkan konfigurasi lokal. Setiap pasangan yang bergabung mendapat dua kredensial terpisah dengan masa berlaku satu jam. Server meminta kredensial untuk maksimal 10 pasangan per menit. Jika batas tersebut tercapai atau API gagal, sesi tetap mencoba koneksi langsung dan menawarkan Mode Foto. Karena sesi dapat dibuat oleh pengunjung, pantau penggunaan TURN jika tautan dibagikan secara publik.

Jika memakai penyedia lain, gunakan `TURN_URL`, `TURN_USER`, dan `TURN_PASS` tanpa kunci Cloudflare. Konfigurasi manual ini dikirim ke browser lewat `/api/config`. Gunakan kredensial klien dan jangan gunakan kunci API penyedia.

## Deploy ke Render (free)

1. Push repo ini ke GitHub.
2. Di Render: **New → Blueprint** (memakai [render.yaml](render.yaml)) atau **New → Web Service** dengan build command `npm install` dan start command `npm start`.
3. Render menyediakan HTTPS otomatis, sehingga akses kamera, audio, dan WebSocket langsung berfungsi.

> Free tier tidur setelah 15 menit tanpa trafik. Koneksi pertama setelah itu butuh sekitar 1 menit. Buka halamannya dulu sebelum sesi foto.

> **InfinityFree tidak cocok**: hosting itu hanya PHP/statis dan tidak mendukung Node.js maupun WebSocket server.

## Konfigurasi (environment variable)

| Variabel | Default | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port server |
| `POSES` | `4` | Jumlah pose default per strip |
| `COUNTDOWN_MS` | `3000` | Durasi hitung mundur tiap pose |
| `INTERVAL_MS` | `5500` | Jarak antar jepretan |
| `LEAD_MS` | `5000` | Jeda sebelum jepretan pertama |
| `TURN_KEY_ID` | kosong | ID kunci Cloudflare TURN |
| `TURN_KEY_API_TOKEN` | kosong | Secret kunci Cloudflare TURN, hanya untuk server |
| `TURN_URL` | kosong | URL TURN server (pisahkan dengan koma jika lebih dari satu) |
| `TURN_USER`, `TURN_PASS` | kosong | Kredensial TURN |

## Struktur Berkas

```
server.js                Express + WebSocket (signaling, room, sinkron jam, CSP)
lib/rooms.js             Logika room (maks 2 peserta)
lib/turn.js              Penerbitan kredensial Cloudflare TURN sementara
scripts/turn.js          Pengaturan dan pemeriksaan kunci di terminal
scripts/copy-vendor.js   Penyalin MediaPipe WASM ke public/vendor/
public/
  index.html             UI utama photobooth responsif (Lobby, Waiting, Booth, Result)
  images/                Logo kamera, foto di lobi, dan foto contoh galeri
  fonts/                 Inter (subset Latin, lisensi SIL OFL 1.1)
  css/style.css          Gaya tampilan, kontrol chip, palet warna, overlay editor
  vendor/                Aset MediaPipe WASM & model face_landmarker.task
  js/
    audio.js             Efek suara hitung mundur dan rana
    app.js               Orkestrator aplikasi, kontrol UI & event handlers
    pipeline.js          Video canvas processing, mirroring selfie, filter warna, face effect
    sample-faces.js      Titik wajah foto contoh di galeri
    face.js              Deteksi wajah real-time & rendering perhiasan/efek wajah
    settings.js          Sinkronisasi pengaturan live host-authoritative
    frames.js            Katalog dan 10 tema dasar
    characters.js        Ilustrasi dan animasi di sudut bingkai
    editions.js          26 bingkai tematik dengan dekorasi dan tipografi khusus
    gallery.js           Galeri di lobi, booth, dan editor hasil
    filters.js           Filter warna live canvas
    layouts.js           Perhitungan grid, strip, dan single pose
    strip.js             Komposer foto strip dan ekspor kanvas gambar
    editor.js            Editor interaktif stiker emoji dan teks bebas
    booth.js             Manajemen sesi pemotretan berdua & pose retake
    camera.js            Izin kamera dan kesiapan pratinjau
    rtc.js               WebRTC peer connection (audio & processed video)
    photo-link.js        Pengiriman foto terenkripsi melalui WebSocket sesi
    signaling.js         Klien WebSocket
    clock.js             Sinkronisasi waktu NTP-style
test/                    Rangkaian unit test (layouts, rooms, server, settings)
```

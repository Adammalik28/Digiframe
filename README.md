# Digiframe

**[Buka Digiframe di Railway](https://photobooth-production-d1c3bc5e.up.railway.app/)**

Digiframe adalah photobooth online untuk dua orang di perangkat berbeda. Kalian bisa mengobrol lewat video, berpose dengan hitung mundur yang sama, lalu mengunduh hasilnya sebagai PNG. Browser memproses foto dan server aplikasi tidak menyimpannya ke disk.

[Cara pakai](#cara-pakai) · [Jalankan secara lokal](#jalankan-secara-lokal) · [Mode Foto](#mode-foto) · [Konfigurasi server](#konfigurasi-server) · [Deployment di Railway](#deployment-di-railway)

![Pratinjau galeri bingkai Digiframe](docs/koleksi.webp)

## Cara pakai

Buka [Digiframe](https://photobooth-production-d1c3bc5e.up.railway.app/) di HP atau laptop. Cukup gunakan browser, tanpa instalasi.

1. **Coba tanpa kamera.** Di lobi, pilih **Coba bingkai & efek**. Galeri menggunakan foto contoh buatan AI. Tekan **Simpan pilihan** untuk memakai kombinasi itu saat membuat sesi.
2. **Undang teman.** Tekan **Buat sesi baru** dan bagikan tautan atau kode enam karakter. Teman bisa membuka tautan atau memasukkan kode di lobi lalu menekan **Gabung**. Izinkan akses kamera saat diminta.
3. **Atur pemotretan.** Di ruang foto, buka **Lihat semua pilihan**, lalu tekan **Terapkan pilihan**. Bingkai, layout, filter warna, jumlah pose, dan hitung mundur berlaku untuk kalian berdua. Masing-masing bisa memilih efek wajah sendiri di tab **Efek**.
4. **Ambil foto.** Pilih jumlah pose yang tersedia untuk layout kalian dan hitung mundur 3, 5, atau 10 detik. Tekan **Mulai foto** saat keduanya siap. Biarkan kedua tab tetap terbuka.
5. **Tinjau hasilnya.** Pilih foto di bagian **Ulangi pose** untuk mengganti satu pose tanpa mengubah pose lainnya. Gunakan **Bandingkan bingkai & layout** untuk mencoba desain yang sesuai dengan jumlah foto.
6. **Edit dan simpan.** Tambahkan judul, tanggal, stiker, atau teks. Sebelum keluar dari sesi, pilih **Unduh strip HD** untuk menyimpan seluruh komposisi atau **Unduh per foto** untuk menyimpan tiap pose.

## Koleksi dan editor

| Pilihan | Yang bisa dicoba |
| --- | --- |
| 36 bingkai | [About You](docs/about-you.webp), [Hannah Montana](docs/hannah.webp), [Avengers: Doomsday](docs/doomsday.webp), dan [10 tema anime](docs/anime.png) |
| 26 layout | Strip, Feed 4:5, Story 9:16, Album 1:1, dan Panel Manga |
| 34 filter warna | Golden Hour, Digicam, Tinta Manga, dan Doom Green |
| [36 efek wajah](docs/efek.png) | Ikat Ninja, Topi Jerami, Pipi Cinta, dan Kucing Neon. MediaPipe melacak wajah saat efek dipilih. |
| 48 stiker dan teks | Atur posisi, ukuran, dan rotasi. Untuk teks, pilih juga jenis huruf dan warna. |

Di galeri dan layar hasil, 25 bingkai menampilkan ilustrasi bergerak. Aktifkan pengurangan gerakan di perangkat untuk melihat pratinjau statis. Ilustrasi pada PNG selalu tampil diam.

Pada bingkai Spotify, isi **Judul lagu** dan **Nama artis**. Tombol pemutar hanya hiasan. Digiframe tidak mengakses akun atau memutar audio Spotify.

## Jalankan secara lokal

Siapkan Node.js 18 atau lebih baru dan npm. Dari direktori proyek, jalankan perintah berikut.

```bash
npm install
npm start
```

Buka [localhost:3000](http://localhost:3000). Untuk memeriksa server, buka [localhost:3000/healthz](http://localhost:3000/healthz). Respons yang diharapkan adalah `ok`.

Saat instalasi, skrip `postinstall` menyalin aset MediaPipe ke `public/vendor/` dan mengunduh model wajah jika berkasnya belum ada atau terlalu kecil. Jika unduhan gagal, periksa koneksi internet lalu jalankan `npm run postinstall`.

Untuk menguji kamera di komputer yang menjalankan server, gunakan `localhost`. Untuk mencoba versi lokal dari HP, gunakan alamat HTTPS yang mengarah ke server pengembangan. Jika ingin langsung berfoto berdua, buka [versi online di Railway](https://photobooth-production-d1c3bc5e.up.railway.app/) di kedua perangkat.

## Mode Foto

Jika koneksi video gagal atau belum tersambung setelah 12 detik, pilih **Gunakan Mode Foto** di kedua perangkat.

| | Video WebRTC | Mode Foto |
| --- | --- | --- |
| Pratinjau | Video langsung | Gambar JPEG yang diperbarui berkala |
| Percakapan suara | Tersedia | Tidak tersedia |
| Jalur koneksi | Antarperangkat melalui WebRTC | WebSocket sesi melalui server aplikasi |

Tombol mikrofon mengatur suara percakapan. Tombol suara kamera mengatur bunyi hitung mundur dan rana secara terpisah.

Dalam Mode Foto, kedua browser bertukar kunci sementara melalui server dan mengenkripsi pratinjau serta foto tiap pose dengan AES-GCM. Kunci pasangan tidak diverifikasi secara terpisah. Gunakan server yang kalian percaya.

## Konfigurasi server

Atur variabel lingkungan sebelum menjalankan `npm start`. Misalnya, gunakan `PORT=4000 npm start` untuk mengganti port di macOS atau Linux.

| Variabel | Nilai bawaan | Fungsi |
| --- | --- | --- |
| `PORT` | `3000` | Port HTTP dan WebSocket |
| `LEAD_MS` | `5000` | Jeda dalam milidetik sebelum jepretan pertama |
| `POSES` | `4` | Jumlah pose cadangan jika permintaan sesi tidak menyertakan nilai yang valid |
| `COUNTDOWN_MS` | `3000` | Durasi hitung mundur cadangan dalam milidetik |

Antarmuka memakai nilai awal dari [settings.js](public/js/settings.js) dan mengirim pilihan saat pemotretan dimulai. [Server](server.js) menghitung jarak antarjepretan dari durasi hitung mundur ditambah 2.500 ms. Dengan hitung mundur 3 detik, jaraknya 5,5 detik. Mengubah `INTERVAL_MS` tidak memengaruhi jadwal ini.

## Deployment di Railway

Digiframe berjalan di [photobooth-production-d1c3bc5e.up.railway.app](https://photobooth-production-d1c3bc5e.up.railway.app/). Untuk memeriksa apakah server merespons, buka [/healthz](https://photobooth-production-d1c3bc5e.up.railway.app/healthz). Server akan mengembalikan `ok`.

Untuk menjalankan proyek ini di Railway, hubungkan repositori ke layanan Node.js dan gunakan pengaturan berikut.

| Pengaturan | Nilai |
| --- | --- |
| Perintah mulai | `npm start` |
| Port | Gunakan `PORT` dari Railway |
| Jalur pemeriksaan kesehatan | `/healthz` |
| Jumlah replika | `1` |

Halaman web dan WebSocket (`/ws`) memakai domain dan port server yang sama. [RoomManager](lib/rooms.js) menyimpan sesi di memori proses. Gunakan satu replika agar kedua peserta terhubung ke proses yang sama. Setelah server dimulai ulang, buat sesi baru dan bagikan kembali tautannya.

## Pengembangan dan pengujian

- `npm run dev` menjalankan server dalam mode pantau dan memulai ulang proses saat kode server berubah.
- `npm test` menjalankan [tes unit dan integrasi](test/). Tes integrasi membuka port lokal sendiri.

| Bagian | Berkas utama |
| --- | --- |
| Server dan sesi | [server.js](server.js), [lib/rooms.js](lib/rooms.js) |
| Antarmuka dan galeri | [index.html](public/index.html), [app.js](public/js/app.js), [gallery.js](public/js/gallery.js) |
| Koneksi dan sinkronisasi | [rtc.js](public/js/rtc.js), [photo-link.js](public/js/photo-link.js), [clock.js](public/js/clock.js) |
| Pemotretan dan efek | [booth.js](public/js/booth.js), [pipeline.js](public/js/pipeline.js), [face.js](public/js/face.js) |
| Komposisi dan ekspor | [layouts.js](public/js/layouts.js), [frames.js](public/js/frames.js), [editor.js](public/js/editor.js), [strip.js](public/js/strip.js) |

Baca [tinjauan teknis dan prioritas perbaikan](docs/tinjauan.md) untuk konteks pengembangan.

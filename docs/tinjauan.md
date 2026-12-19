# Tinjauan Digiframe

## Prioritas berikutnya

| Urutan | Temuan dari kode | Dampak dan usulan pengujian |
| --- | --- | --- |
| 1 | Di `server.js`, satu pesan `session-done` langsung membuka sesi berikutnya. Di `booth.js`, perangkat yang masih memotret mengabaikan permintaan baru. | Jika satu perangkat selesai lebih dulu, pose ulang bisa dimulai hanya di satu sisi. Beri setiap sesi ID, tunggu kedua perangkat selesai atau tangani batas waktu, dan sertakan ID di kiriman foto. Uji dengan menunda salah satu perangkat 5 detik dan mengirim foto lama setelah pose ulang dimulai. |
| 2 | `face.js` menjalankan deteksi pada utas antarmuka hingga 20 kali per detik untuk maksimum tiga wajah. Kegagalan deteksi setelah inisialisasi dilewati tanpa pemberitahuan. | Ukur waktu deteksi dan FPS di Android kelas menengah dan Safari iOS. Bandingkan satu dan tiga wajah, gerakan cepat, wajah menyamping, dan cahaya redup. Turunkan frekuensi bila gambar tersendat dan tampilkan petunjuk bila deteksi berulang kali gagal. |
| 3 | `app.js` memulai satu unduhan per pose. Kegagalan pembuatan PNG belum ditampilkan di antarmuka. | Pengguna dapat kehilangan sebagian unduhan bila browser membatasi unduhan berturut-turut. Uji sesi enam pose, tampilkan progres dan pesan gagal, lalu pertimbangkan satu arsip untuk semua pose. |
| 4 | `gallery.js` membuat semua miniatur kategori yang dibuka sekaligus. `strip.js` menggambar dari foto asli saat membandingkan hasil. | Profilkan waktu buka galeri dan penggunaan memori untuk enam pasang foto di ponsel. Bila lambat, buat salinan kecil untuk daftar dan gambar miniatur hanya saat mendekati area yang terlihat. Pertahankan sumber asli untuk ekspor. |

## Yang diperbaiki dalam pembaruan ini

- Bingkai anime dapat dicari bersama semua bingkai lain.
- Galeri memakai pengukuran MediaPipe per foto contoh. Tab Efek dan Filter memperlihatkan satu potret besar.
- Enam aksesori mendapat desain baru. Respons pelacakan mengikuti besarnya perpindahan wajah. Pemilihan ulang efek dapat mencoba memuat ulang model yang gagal.
- Ulangi Pose membersihkan foto lama teman pada indeks terkait dan mempertahankan tema serta layout hasil di masing-masing perangkat.

Pengujian lokal dengan foto contoh tidak mengukur latensi dua ponsel di jaringan berbeda. Temuan prioritas di atas adalah hasil peninjauan kode dan perlu diuji pada perangkat sasaran.

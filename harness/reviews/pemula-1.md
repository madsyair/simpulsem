# Tinjauan Sokratik: PEMULA

Peninjau berperan sebagai mahasiswa S1 yang baru pertama memakai PLS-SEM. Aplikasi dijalankan sungguhan di Chromium, jendela 1366x650 (perkiraan ruang peramban di laptop 1366x768). Data uji: 120 responden buatan, 9 pertanyaan berupa kalimat panjang, kolom Timestamp, nama, dan jenis kelamin. Skrip dan tangkapan layar ada di /tmp/pemula. Peluncur Windows hanya dibaca, tidak dijalankan di Windows.

## Temuan

- [ ] [N1][blocker] inst/app/index.html:35, inst/app/js/main.js:151 — Kode jawaban kosong yang diisi setelah CSV dimuat diabaikan tanpa pemberitahuan, padahal kotaknya berada di bawah tombol Buka CSV sehingga wajar diisi belakangan. Angka -99 ikut dihitung sebagai jawaban. Bukti: muat m99.csv (12 sel -99), isi `-99`, Hitung: tertulis "0 jawaban kosong" dan satu butir dinilai "di bawah 0,40 ... butirnya terbalik". Perbandingan lewat R, tanpa dan dengan kode, ada di bagian Lampiran. Saran: terapkan kode saat diubah (atau saat Hitung) dan tampilkan jumlah sel yang dianggap kosong; peringatkan bila ada nilai janggal seperti -99.
- [ ] [N2][major] inst/app/js/canvas.js:251, inst/app/js/results.js:78 — Gambar model di laporan rusak: hanya kotak kecil 40x40 berisi potongan "alitas L". Tombol Unduh laporan hanya ada di tab Hasil, dan saat itu kanvas tersembunyi sehingga ukurannya terbaca nol. Bukti: laporan.html memuat `<svg width="40" height="40" viewBox="-20 -20 40 40">`; model.svg dari tab model benar (1008x200). Saran: buat gambar sebelum kanvas disembunyikan, lalu uji lebarnya di uji peramban.
- [ ] [N3][major] inst/app/js/canvas.js:91, inst/app/js/model.js:84 — Pada model mediasi biasa (A ke B, B ke C, A ke C), jalur langsung A ke C tertimpa garis lain dan lingkaran B. "Rapikan" menghasilkan susunan yang sama. Setelah dihitung, koefisiennya juga tertutup lingkaran B. Akibatnya saya tidak tahu jalur itu ada atau hilang: pada percobaan pertama Urungkan menghapusnya dan saya menghitung model dua jalur tanpa sadar. Bukti: g1-rapikan.png, g2-angka.png ("0,2" terpotong). Saran: lengkungkan jalur yang melewati konstruk lain, atau geser konstruk perantara; tampilkan daftar jalur di samping Hitung.
- [ ] [N4][major] R/data.R:39 — Jawaban teks ("Setuju"), bentuk lazim Google Form, berakhir buntu dengan "Tidak ada kolom angka di berkas ini." Bantuan dan README tidak menyebut bahwa jawaban harus diubah menjadi angka. Bukti: teks.csv, a2-teks.png. Saran: tawarkan pengodean Sangat Tidak Setuju = 1 sampai Sangat Setuju = 5, atau paling sedikit jelaskan caranya di pesan dan Bantuan.
- [ ] [N5][major] R/data.R:60, inst/app/js/main.js:153 — Satu sel "Setuju" di antara 120 angka membuang seluruh pertanyaan. Pesannya menyamakan kolom itu dengan Timestamp dan nama, tanpa baris atau isi sel, dan hilang setelah 4 detik. Bukti: satu.csv, "8 kolom angka". Saran: sebut baris dan isi sel yang salah, bedakan "hampir semua angka" dari kolom teks, dan simpan keterangannya di panel Data.
- [ ] [N6][major] inst/app/js/main.js:60, inst/app/js/main.js:151 — Pekerjaan hilang tanpa peringatan. Membuka CSV lagi menghapus semua konstruk dan mematikan Urungkan; memuat ulang halaman juga menghapus semuanya. Bukti: setelah CSV yang sama dimuat lagi, konstruk = 0 dan Urungkan mati; tidak ada `beforeunload`. Saran: pertahankan model bila nama kolomnya cocok, minta konfirmasi bila tidak, dan peringatkan sebelum halaman ditutup.
- [ ] [N7][minor] inst/app/js/main.js:217 — Proyek tidak menyimpan pengaturan maupun hasil, dan tidak memberi tahu. Bukti: simpan dengan PLSc dan tanpa bootstrap, buka lagi: kembali ke PLS-SEM dan 5.000; tab Hasil mati. Isi berkas hanya format, data, model. Saran: simpan pengaturan, dan beri tahu bahwa hasil perlu dihitung lagi.
- [ ] [N8][minor] inst/app/js/canvas.js:150 — Klik konstruk lalu tekan Delete tidak berbuat apa-apa, karena fokus kembali ke body setelah klik. Bukti: jumlah konstruk tetap 3. Saran: kembalikan fokus ke konstruk terpilih setelah kanvas digambar ulang.
- [ ] [N9][minor] inst/app/js/main.js:110 — Setelah nama ganda ditolak, kotak Nama tetap menampilkan nama yang ditolak, sedangkan di kanvas masih "Konstruk". Bukti: b2-namaganda. Saran: kembalikan isi kotak ke nama yang berlaku.
- [ ] [N10][minor] R/data.R:19 — Berkas .xlsx (dapat dipilih lewat "semua berkas") menghasilkan "Terjadi galat pada server. Laporkan kepada pengelola aplikasi." Bukti: asli.xlsx; log "input string 2 is invalid". Saran: kenali berkas Excel dan jawab "Simpan dulu sebagai CSV".
- [ ] [N11][minor] inst/app/js/canvas.js:30 — Pertanyaan panjang terpotong menjadi "Saya meras..." yang sama untuk butir berbeda, juga di gambar yang diunduh. "Kualitas Layanan" pun menjadi "Kualitas L...". Gambarnya tidak layak masuk skripsi. Bukti: b4-jalur.png. Saran: beri kode pendek yang bisa diubah (KL1, KL2) beserta tabel keterangannya.
- [ ] [N12][minor] inst/app/js/results.js:5 — Saya tidak bisa mencocokkan istilahnya dengan buku atau permintaan dosen pembimbing: Muatan, rho_C, Galat baku tidak diberi padanan outer loading, composite reliability, standard error. Tidak ada contoh kalimat untuk skripsi, dan laporan HTML menghilangkan penjelasan tabel yang ada di layar. Saran: tambahkan padanan Inggris, bawa penjelasan ke laporan, dan beri satu contoh kalimat pelaporan.
- [ ] [N13][minor] inst/app/js/results.js:34 — CSV hasil memakai koma sebagai pemisah, titik sebagai desimal, dan judul kolom Inggris (from, estimate, p), berbeda dari layar. Bukti: paths.csv. Excel berpengaturan Indonesia lazimnya memakai titik koma; ini tidak saya uji di Excel. Saran: pakai titik koma, desimal koma, dan judul seperti di layar.
- [ ] [N14][minor] README.md:8 — Tidak ada petunjuk tempat mengunduh JalurPLS, keharusan mengekstrak ZIP, lama pemasangan pertama, atau cara menyiapkan data dari Google Form. Bila .bat dijalankan tersendiri di luar foldernya, desktop/luncurkan.R tidak ditemukan. Saran: tambahkan langkah unduh, ekstrak, buka, serta satu bagian "Menyiapkan data".
- [ ] [N15][nit] inst/app/style.css:63 — Pesan melayang menutupi petunjuk langkah berikutnya di bawah kanvas pada layar pendek. Bukti: a4-angka.png, b5-putaran.png. Saran: pindahkan pesan ke atas kanvas.
- [ ] [N16][nit] R/interpret.R:64 — "0 dari 2 jalur ... lebih kecil daripada itu, jadi hasil yang tidak signifikan di jalur tersebut ..." membingungkan bila jumlahnya nol. Saran: hilangkan kalimat kedua bila 0.

## Pertanyaan dan jawaban

1. **Apa yang harus saya lakukan sekarang?** Bertahan sebagian. Petunjuk di bawah kanvas selalu menyebut langkah berikutnya, dan Bantuan menjelaskan empat langkah. Petunjuk itu tertutup pesan (N15).
2. **Data saya dari Google Form. Apakah bisa langsung dipakai?** Tidak bila jawabannya teks (N4, N5). CSV bertitik koma, berisi kalimat panjang dan koma di nama kolom, terbaca benar bila jawabannya angka.
3. **Apa arti kata ini?** Konstruk, reflektif, dan formatif dijelaskan dengan contoh yang saya pahami. Istilah hasil sulit dicocokkan dengan buku (N12).
4. **Bila saya salah langkah, apakah saya diberi tahu?** Putaran dan nama ganda ditolak dengan alasan yang jelas; hapus dan ganti nama bisa diurungkan. Kehilangan model saat membuka CSV lagi tidak bisa diurungkan (N6).
5. **Bagaimana saya tahu gambar saya sama dengan model yang dihitung?** Tidak selalu bisa (N3).
6. **Bagaimana saya tahu hasil saya benar?** Pemeriksaan silang cSEM dan bagian Penilaian membantu. Data acak 40 responden ditandai bermasalah pada muatan, reliabilitas, AVE, dan HTMT, jadi aplikasi tidak memuji data buruk. Pengecualiannya kode kosong (N1): perhitungannya konsisten, tetapi datanya salah, sehingga pemeriksaan silang tetap menyatakan sama.
7. **Apa yang saya tulis di skripsi?** Penilaian memberi kalimat yang hati-hati dan mengingatkan soal sebab-akibat. Gambar laporan rusak (N2) dan contoh kalimat pelaporan belum ada (N12).
8. **Bisakah saya melanjutkan besok?** Data dan model kembali utuh, pengaturan tidak (N7).
9. **Bisakah saya memasangnya di Windows?** Mungkin bisa, bila saya sudah tahu mengunduh dan mengekstrak (N14). Belum terbukti di Windows.

Perhitungan 5.000 bootstrap selesai dalam 15 detik dengan keterangan kemajuan.

## Lampiran: akibat N1

Data dan model sama (m99.csv, X ke Y ke Z, 12 sel -99), tanpa bootstrap:

| | Sel kosong | Muatan tiga butir X | Jalur X ke Y | Jalur Y ke Z |
|---|---|---|---|---|
| Kode diabaikan (yang terjadi di aplikasi bila diisi belakangan) | 0 | 0,872; 0,201; 0,914 | 0,370 | 0,516 |
| Kode -99 diterapkan | 12 | 0,833; 0,914; 0,870 | 0,448 | 0,516 |

Putusan: CHANGES-REQUESTED

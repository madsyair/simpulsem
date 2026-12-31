# Tinjauan putaran 2: PEMULA

Diuji pada salinan beku /home/claude/snap/dist di Chromium, jendela 1366x650 (sebagian 1366x768). Nomor baris merujuk ke salinan beku. Alur: buka (Inggris), ganti ke Indonesia, muat CSV, buat konstruk, hubungkan, salah langkah, hitung 5.000 bootstrap, baca hasil, unduh laporan, simpan dan buka project. Skrip dan tangkapan layar ada di /tmp/pemula2. Versi desktop tidak dijalankan.

## Status temuan putaran 1

| ID | Status | Bukti |
|---|---|---|
| N1 blocker | Tertutup | -99 ditanyakan otomatis; tombol Hitung tidak muncul sebelum dijawab. Setelah "Ya": 12 missing value, dan laporan menyebut 12. |
| N2 major | Tertutup | Laporan memuat gambar model utuh. Tata letaknya masih bermasalah, lihat N17. |
| N3 major | Tertutup | Jalur langsung melengkung; semua jalur ada di daftar kiri; panduan menyebut "3 konstruk dan 3 jalur". |
| N4 major | Sebagian | Skala STS sampai SS dengan "Netral" atau "Ragu-ragu" terkode 1 sampai 5 dan dijelaskan. Kasus lain masih terbuka, lihat N18. |
| N5 major | Sebagian | Baris dan isi sel kini disebut ("baris 51 berisi "Setuju""), tetapi rinciannya tertutup, lihat N19. |
| N6 major | Tertutup | CSV pengganti mempertahankan model dan ada Undo; muat ulang halaman memulihkan data, model, dan bahasa. |
| N7 | Tertutup | PLSc dan 500 bootstrap pulih dari file project. |
| N8 | Terbuka | Lihat di bawah. |
| N9, N10, N11, N13, N14, N15, N16 | Tertutup | Nama ganda ditolak; .xlsx dijawab "Save As, lalu CSV"; ada kode P1; CSV bertitik koma dan berdesimal koma; README lengkap; petunjuk pindah ke atas; kalimat ukuran sampel diganti. |
| N12 | Sebagian besar tertutup | Istilah sama dengan buku, ada contoh kalimat, dan laporan memuat penjelasan. Sisanya di N22. |

## Temuan

- [ ] [N17][major] app/js/main.js:479, app/js/main.js:483 — Tanpa menekan Rapikan, konstruk dari formulir tersusun ke bawah terlalu rapat. Setelah jalur dibuat, indikator konstruk tengah tertimpa konstruk di bawahnya: P5 tertutup sebagian, P6 tidak terbaca, dan koefisien 0,388 menindih panah lain. Gambar yang sama masuk ke halaman Hasil dan laporan. Pemula tidak diberi tahu untuk menekan Rapikan. Bukti: d10-kanvas.png, d13-laporan.png; setelah Rapikan rapi (d7-rapikan.png). Saran: rapikan otomatis setelah jalur ditambah selama pengguna belum menggeser konstruk.
- [ ] [N18][major] R/data.R:39, R/data.R:172 — Satu salah ketik "Setju" pada satu sel menolak seluruh file. Pesannya: `Tidak ada kolom angka di file ini. Kolom "Timestamp" berisi "1/11/2026 08.00.12"`, jadi menunjuk kolom yang memang bukan angka, bukan sel yang salah. Pesan yang sama muncul untuk angka yang tercampur beberapa teks, "STS/TS/N/S/SS", "1 - Sangat Tidak Setuju", "Kurang Setuju", dan skala empat tingkat. Bukti: typo.csv, campur.csv, singkat.csv, campurangka.csv, kurang.csv, empat.csv. Menolak menebak itu tepat; petunjuknya yang salah. Saran: tunjuk kolom yang paling mirip jawaban beserta baris dan isi selnya, dan sediakan tabel kecil untuk memilih angka tiap jawaban.
- [ ] [N19][minor] app/js/main.js:314 — Rincian kolom yang tidak dipakai tertutup bila jumlahnya empat atau lebih. Akibatnya, pertanyaan yang terbuang karena satu sel "Setuju" hanya tampak sebagai "4 kolom tidak dipakai karena berisi teks", sementara panduan berkata "Data siap". Bukti: c-satu.png. Saran: tampilkan terpisah dan terbuka kolom yang hampir semuanya angka.
- [ ] [N20][major] R/tables.R:22 — Gambar memakai kode P1 sampai P9, tetapi tabel hasil dan laporan hanya memuat kalimat pertanyaan. Pembaca laporan tidak dapat mengetahui bahwa P4 adalah pertanyaan yang mana. Bukti: di laporan.html, P1 hanya muncul di dalam SVG. Saran: tambahkan kolom Kode di tabel Outer loadings and weights.
- [ ] [N21][minor] app/js/main.js:440 — Pada model tiga tahap, termasuk data contoh, bilah tindakan menutupi seluruh konstruk tengah yang baru diklik beserta titik oranyenya. Bukti: tiga titik uji pada Satisfaction dan B semuanya "tertutup"; d8-pilih.png. Saran: letakkan bilah di luar kotak konstruk dan indikatornya, atau di tempat tetap di atas kanvas.
- [ ] [N8][minor] app/js/canvas.js:269, app/js/canvas.js:312 — Klik konstruk lalu Delete tetap tidak bekerja; fokus ada di BODY, padahal Bantuan menyebut Delete menghapus. Bukti: konstruk tetap 4 pada contoh dan 3 pada data sendiri. Tombol Hapus dan Delete setelah fokus papan ketik bekerja. Saran: panggil focusTarget setelah klik.
- [ ] [N22][minor] R/tables.R, R/interpret.R — Istilah bukunya familiar, tetapi beberapa tidak diterangkan bagi pemula: "Solusi admissible", "complementary (partial mediation)", "mean replacement", "power 80%". Saran: tambahkan arti singkat di samping istilahnya, misalnya "admissible (nilainya masuk akal, tidak ada loading di atas 1)".
- [ ] [N23][nit] app/js/dom.js:35, app/style.css:50 — Pesan merah lama tetap tampil sampai 9 detik walaupun tindakan berikutnya berhasil (d6-jalur.png, b1-m99.png), dan tombol "Hapus" di daftar jalur patah menjadi "Hapu/s". Saran: tutup pesan saat tindakan berikutnya berhasil, dan beri `white-space: nowrap` serta `flex-shrink: 0`.

## Pertanyaan Sokratik

1. **Saya hanya mengikuti panduan di atas tanpa tahu tombol Rapikan. Apakah laporannya layak dikumpulkan?** Angkanya ya, gambarnya tidak (N17).
2. **Bila jawaban teks saya salah ketik satu, apakah aplikasi menunjukkan tempatnya?** Tidak; ia menunjuk Timestamp (N18).
3. **Bisakah dosen saya mencocokkan gambar dengan kuesioner?** Tidak dari laporan (N20).
4. **Apakah aplikasi akan memuji data buruk?** Tidak. Data acak 40 responden dijawab "Perbaiki model pengukuran dahulu" dan jalurnya "Tahan dulu". PLSc dengan loading 1,020 dijawab "Hasil ini belum dapat dipakai". Bertahan.
5. **Bila data diganti sesudah menghitung, apakah saya bisa salah melaporkan hasil lama?** Kecil kemungkinannya: ada pita "Hasil ini belum mengikuti perubahan terakhir (data)" dan Hitung ulang. Bertahan.
6. **Apakah GUI-nya interaktif dan mudah?** Ya. Selalu ada satu langkah berikutnya beserta tombolnya, waktu tunggu diperkirakan, kesalahan bisa di-Undo, dan perhitungan selesai dalam 11 detik. Hambatan utamanya bilah yang menutupi konstruk (N21) dan tata letak awal (N17).
7. **Apakah bahasanya familiar?** Ya untuk mahasiswa yang membaca buku PLS-SEM: loading, weight, AVE, HTMT, dan bootstrapping sama dengan buku. Kalimat penjelasnya bahasa Indonesia sehari-hari. Untuk yang benar-benar baru masih perlu arti singkat (N22). Mengganti bahasa dari Inggris mudah ditemukan di kanan atas dan diingat.

Putusan: CHANGES-REQUESTED

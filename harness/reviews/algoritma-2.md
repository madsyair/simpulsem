# Tinjauan algoritma dan kode (analisis numerik), putaran 2

Skrip percobaan ada di /tmp/alg2 dan memuat sumber /home/claude/simpulsem. Aplikasi rakitan dist/ tidak saya jalankan di peramban; jalur web diuji dengan memanggil fungsi R-nya dan membaca app/js/engine.js.

## Status temuan putaran 1

- [x] A1 tertutup. Kasus formatif yang sama: SE 0,060, CI [-0,521; -0,283] (semula SE 0,400). Dari 20 data berbobot campuran, 0 CI memuat nol (semula 5).
- [x] A2 tertutup. Dari 95 solusi tidak definit positif, 0 dinilai wajar (semula 17). Perbaikannya menimbulkan B1.
- [x] A3 tertutup. RMSE pada data kosong 10% dan 30% (1,155/1,156 dan 1,071/1,194) sama dengan hitungan acuan putaran 1. Belum dijaga uji, lihat A4.
- [ ] A4 masih terbuka sebagian, lihat di bawah.
- [x] A5 tertutup: R² dan f² ikut dibandingkan, data mentah dan toleransi tersendiri dipakai, pesan menyebut cakupannya. Sisa: B3.
- [x] A6 dan A7 tertutup (skala 1e-9 diterima; batas 500 rute dengan pesan).

## Pertanyaan baru

1. **Apakah jalan pintas satu prediktor dan SRMR model estimasi benar?** Bertahan. 270 model acak semuanya `match` dengan cSEM (selisih terbesar 6e-8); SRMR estimasi dan jenuh sama dengan cSEM < 2e-9, termasuk PLSc, formatif, dan indikator tunggal.
2. **Apakah titik awal hangat mengubah jawaban?** Untuk skema path dan factor tidak, pada semua sampel yang diuji. Untuk centroid kadang ya (B4). Penghematan iterasi hanya 6% (59.338 lawan 62.936), jauh lebih kecil daripada kesan komentar kode.
3. **Apakah potongan dan aliran acak benar?** Bertahan: 1 dan 2 inti identik, potongan 1 dan 2 berbeda, benih berbeda memberi hasil berbeda. Uji tidak menjaganya (A4).
4. **Apa yang terjadi bila banyak sampel PLSc dibuang?** Semua hasil hilang (B1).
5. **Apa yang terjadi pada indikator yang hampir kosong?** Galat program (B2).

## Temuan

- [ ] [A4][major] tests/testthat/test-resampling.R:56, :90, test-estimate.R — 14 dari 31 mutasi masih lolos seluruh uji (46 uji); dari 19 mutasi lama tersisa 7. Lolos: semua potongan bootstrap memakai aliran acak yang sama (5.000 sampel menjadi 100 sampel berulang), resampel berbobot tak sama, imputasi seluruh data sebelum PLSpredict (kebocoran A3 kembali), sampel PLSc tidak sah tidak dibuang (A2 kembali), pemeriksaan rho_A > 1 dan |muatan| > 1 dihapus, SRMR blok formatif, SRMR estimasi di tabel memakai korelasi jenuh, R² terkoreksi salah derajat bebas, Fornell-Larcker tanpa akar, HTMT indikator tunggal, RMSE LM dikali 1,2, muatan tidak ikut diperiksa silang, `orient` dihapus (mungkin setara, karena titik awal sudah searah). Saran: uji `bootstrap_chunk(fit, 1, ...)` tidak sama dengan potongan 2; uji RMSE pada data kosong terhadap hitungan acuan; uji PLSc dengan `inadmissible > 0`; uji nilai tabel R² terkoreksi, Fornell-Larcker, dan SRMR; jadikan mutasi gerbang.
- [ ] [B1][major] R/bootstrap.R:92, app/js/engine.js:146, R/analysis.R:23 — kemunduran akibat perbaikan A2. Bila lebih dari separuh sampel PLSc tidak sah, seluruh analisis berakhir dengan galat, termasuk estimasi titik yang sah. Bukti: model 3 konstruk, muatan 0,65, korelasi 0,85, n = 60: 15 dari 49 model yang sah digagalkan; korelasi 0,8 dan n = 80: 6 dari 56; muatan 0,7 dan n = 100: 0 dari 59. `web_result` membalas `ok: false`, dan `present()` baru dipanggil sesudahnya. Pesannya tidak memberi jalan keluar. Saran: tetap sajikan estimasi tanpa interval, dengan temuan "bad" yang menyebut banyaknya sampel dibuang dan menyarankan PLS baku.
- [ ] [B2][minor] R/data.R:262 — bila sampel bootstrap tidak memuat satu pun nilai suatu indikator, rerata menjadi NaN dan `if` gagal dengan "missing value where TRUE/FALSE needed". Itu bukan galat pengguna, jadi tidak ditangkap `bootstrap_draw` dan menghentikan `run_analysis`. Bukti: indikator dengan 2, 3, atau 5 jawaban dari 60 responden, 200 sampel. Saran: `isTRUE(all(...))`, dan tolak indikator yang hampir kosong di `prepare_data`.
- [ ] [B3][minor] R/crosscheck.R:32 — `na.rm = TRUE` menyembunyikan NaN. Bukti: `fit` dengan bobot, muatan, jalur, R², dan f² semuanya NaN tetap `match`. Tidak saya temukan masukan nyata yang menghasilkannya. Saran: anggap tidak cocok bila pola NA kedua pihak berbeda.
- [ ] [B4][nit] R/algorithm.R:46 — skema centroid punya lebih dari satu titik tetap bila ada korelasi dekat nol; titik awal hangat dan dingin memberi jalur berbeda pada 9 dari 900 sampel, paling besar 0,047. Tidak mengubah kesimpulan umum. Saran: catat di F-01.
- [ ] [B5][minor] harness/02-math/F-06.md:14, F-01.md, F-08.md — spesifikasi tertinggal: F-06 masih menulis tanda "ke mayoritas indikator", F-01 tidak menyebut titik awal, F-08 hanya memuat SRMR jenuh, padahal tabel juga menampilkan SRMR estimasi. Saran: perbarui agar kode dapat diperiksa terhadapnya.

Putusan: CHANGES-REQUESTED

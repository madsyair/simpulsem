# Tinjauan prinsip pemrograman, putaran 2

Skrip percobaan: `/tmp/prinsip2/` (`a2.R`, `b2.R`, `c.mjs`, `d.mjs`). Paket R yang terpasang tertinggal dari sumber (10 fungsi berbeda), jadi percobaan R memuat `R/*.R` langsung. `dist/engine.R` dan `dist/js` sama dengan sumber.

## Status temuan putaran 1

- [x] P1 (major) — tertutup. Konstruk bernama `value`, `p`, `construct`: tajuk Fornell-Larcker tetap nama konstruknya, semua kolom berjenis `number`, dan korelasi −0,374 tetap −0,374. Ada uji di `test-webapp.R:60`.
- [x] P2 (major) — tertutup. Judul, penjelasan, label, urutan, dan jenis kolom hanya ada di `tables.R`. Tabel `ipma` percobaan tampil setelah ditambah di dua tempat dalam satu berkas. Sisa: lihat P11.
- [x] P3 (major) — tertutup untuk kalimat. Sepuluh konstanta diganti sekaligus dan kalimat muatan, reliabilitas, HTMT, serta VIF mengikuti. Sisa kecil: P14.
- [ ] P4 (minor) — sebagian. `inner_weights()` kini berhenti dengan galat. Pemetaan di `crosscheck.R:69` yang terlupa masih dilaporkan sebagai `unavailable: ... subscript out of bounds`, bukan sebagai cacat.
- [ ] P5 (minor) — sebagian. `SCHEMES` dan `check_bootstrap()` sudah satu. Satu pengaturan baru masih perlu ditulis di `analysis.R:49`, `main.js:17,497,501-509`, `engine.js:79-80`, dan `index.html`; nilai bawaan ada di R dan JS.
- [ ] P6 (minor) — sebagian. `removeConstruct` sudah memakai `...model`, tetapi `validModel()` (`model.js:96-99`) dan `structure()` (`model.js:142-145`) membuang unsur asing tanpa pesan. Bukti: `order: 2` dan `interactions` hilang dari keduanya.
- [ ] P7 (minor) — sebagian. Pengaturan sudah tersimpan. Kolom teks (calon variabel grup MGA) tetap dibuang, dan format proyek yang lebih baru masih disebut "bukan project SimpulSEM atau isinya rusak" (`main.js:522`).
- [x] P8 — tidak berlaku lagi (peluncur R dihapus).
- [ ] P9 (minor) — komentar lama diperbaiki, tetapi ada yang baru salah: `utils.R:2` menyebut log server yang sudah tidak ada; `webapp.R:2` menyebut `inst/app/js/engine.js`, padahal berkasnya di `app/js/`.
- [x] P10 — tertutup.

## Temuan baru

- [ ] [P11][major] R/tables.R:6-11 dan :41, R/interpret.R:151-257 — Aturan penilaian ditulis dua kali: sekali untuk tanda di sel (`flag_*`), sekali untuk kalimat (`judge_*`), dan keduanya sudah berbeda. Temuan yang menawarkan "Lihat tabel" membuka tabel tanpa satu pun tanda. Bukti (jumlah tanda di tabel tujuan = 0 pada ketiganya): "Formative indicators overlap" berstatus `bad` → tabel indicators; "Reliability is suspiciously high" (`warn`) → tabel reliability; "Discriminant validity is uncertain" (`warn`, contoh n = 40) → tabel htmt. Daftar isi di layar hasil memakai tanda yang sama, sehingga tabel itu juga tidak disorot. Saran: satu fungsi status per ukuran (`loading_status`, `reliability_status`, `htmt_status(estimate, upper)`, `vif_status`) yang dipakai `judge_*` dan `flag`. Uji: setiap temuan `warn`/`bad` tentang nilai yang punya `table` harus menghasilkan paling sedikit satu tanda di tabel itu.
- [ ] [P12][minor] app/js/main.js:604-616 — Bahasa hasil tertinggal bila bahasa diganti saat menghitung lalu perhitungan dibatalkan. `changeLanguage` berhenti lebih awal karena `state.running`, dan `calculate` yang batal tidak menyajikan ulang. Bukti (Playwright): setelah batal, judul halaman berbahasa Indonesia, tetapi temuan tetap "The solution is admissible". Saran: di `finally` milik `calculate`, sajikan ulang bila bahasa potret berbeda dari `currentLanguage()`; simpan bahasa di potret.
- [ ] [P13][minor] app/js/report.js:113, app/js/results.js:56 — Daftar tahap dihitung dengan dua cara: layar memakai temuan dan tabel, laporan hanya memakai temuan. Bukti: pada PLSc tidak admissible (`example_survey(25, seed = 1)`), layar dan CSV memuat 9 tabel, laporan HTML memuat 0 tabel tanpa keterangan. Tahap baru yang belum ada di `stageText` berjudul `undefined` di layar dan hilang dari laporan. Bila tabel memang sengaja disembunyikan, laporan perlu mengatakannya. Saran: satu fungsi `stagesOf(result)` untuk keduanya, dan kirim judul tahap dari R bersama tabel.
- [ ] [P14][minor] R/interpret.R:248-249, app/js/results.js:22, app/js/main.js:211 — Aturan "antarmuka tidak menyimpan ambang" dan "kalimat selalu dibentuk dari konstanta" belum penuh: `0.50`/`0,50` untuk loading formatif ditulis langsung dalam kalimat, batas 5000 sampel ditulis di JS, dan "interval memuat nol" dihitung ulang di JS. Saran: konstanta `FORMATIVE_LOADING_KEEP`; kirim peringatan sampel dan `code` jalur dari R (`answers` sudah memuatnya).
- [ ] [P15][minor] app/js/main.js (687 baris, sekitar 60 fungsi) — Satu berkas memegang keadaan, data, perhitungan, label hasil, tiga tampilan, bilah alat, pengaturan, proyek, autosave, dan bahasa. `begin()` berjalan saat modul dimuat, sehingga tidak satu pun dapat diuji tanpa peramban; `tests/js` hanya menguji modul lain. Logika yang paling rawan salah (`signature`, `changesSince`, `validSettings`, `restore`) ada di sini, dan P12 juga. Saran, tanpa kerangka kerja baru: pisahkan (1) `project.js`: `serialise`, `restore`, `validSettings`, migrasi, semuanya murni; (2) `calculation.js`: `signature`, `changesSince`, `resultLabels`; (3) `toolbar.js`; (4) `data-view.js`. Sisanya sekitar 350 baris penghubung.
- [ ] [P16][nit] R/tables.R:157,185 — `result_tables()` mengembalikan `formative_items`, yang bukan tabel, sehingga ikut tampil di `result$tables` milik pengguna skrip R. `flags[[3]]` menunjuk kolom loading menurut posisi. Saran: hitung dari kolom `construct` dan mode, lalu tunjuk kolom dengan nama.
- [ ] [P17][nit] R/analysis.R:47 — Nomor versi ditulis di empat berkas (`analysis.R`, `DESCRIPTION`, `package.json`, `CITATION.cff`) tanpa uji kesamaan. Laporan memuat `ENGINE_VERSION`, jadi versi yang lupa dinaikkan akan tercetak salah. Saran: satu uji yang membandingkannya.

## Pertanyaan dan jawaban

1. **Berapa berkas yang berubah untuk menambah satu tabel?** Satu: `tables.R`, dua tempat (`table_definitions` dan `result_tables`). Sebelumnya tiga berkas, lima tempat. Lupa definisi kolom menghasilkan galat; lupa definisi tabel masih hilang tanpa pesan (`tampil: FALSE`). Cukup ditutup dengan satu uji nama. Bertahan.
2. **Berapa berkas untuk menambah satu skema bobot?** Empat: `utils.R`, `algorithm.R`, `crosscheck.R`, `index.html`, ditambah uji. Sebelumnya lima. → P4.
3. **Bila aturan ada satu, mengapa kalimat dan tanda bisa berbeda?** Karena yang disatukan baru angkanya, bukan aturannya. → P11.
4. **Apakah pola dua bahasa berdampingan akan menyimpang?** Diuji: penanda `%s/%d` pada semua pasangan `say()` sama urutannya, dan 34 pasangan templat `t()` memakai ekspresi yang sama. Pola ini lebih mudah dipelihara dosen daripada kamus terpisah. Bertahan. Kelemahannya: teks terlanjur dibentuk dalam satu bahasa. → P12.
5. **Apakah layar dan laporan benar-benar menampilkan hal yang sama?** Selnya ya, daftar tahapnya tidak. → P13.
6. **Apakah ukuran `main.js` menimbulkan akibat nyata atau hanya soal selera?** Ada akibat: logika keadaannya tidak punya uji unit dan P12 lolos dari uji yang ada. → P15.
7. **Apakah jembatan `webapp.R` mencemari inti?** Tidak. Fungsi `web_*` hanya memanggil fungsi inti, dan hasil calon dipisahkan dari hasil akhir. Bertahan.

Putusan: CHANGES-REQUESTED

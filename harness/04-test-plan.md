# 04 — Rencana uji
Label FR/NFR/F ada di nama uji (`tests/testthat`), logika antarmuka di `tests/js`, ujung ke ujung di `e2e`.
Bukti merah: putaran pertama gagal pada f2 (acuan seminr berbeda definisi), panjang kolom, dan galat konsol; uji mutasi ringan pada FR-009.
Keterbatasan proses: uji ditulis setelah kode mesin, bukan sebelumnya.
NFR-001 diukur manual: 1.000 sampel = 5,3 detik di 2 inti, jadi 5.000 ≈ 27 detik.
0.2: F-09, F-10 di `test-advanced.R`; interaksi, higher-order construct, Excel, dan PNG di `tests/js` dan `e2e` (project format 1 dipakai sebagai masukan, jadi kompatibilitasnya ikut teruji).
0.3: F-11 sampai F-14 di `test-groups.R` (pembanding cSEM `testMICOM()` dan `doIPMA()`, simulasi tanpa perbedaan, jembatan web, R script dijalankan ulang); pemilihan kelompok, laporan, dan project format 3 di `e2e`.
0.4: F-15, F-16, dan semua alat persiapan di `tests/js/prepare.test.mjs`; skrip dan hasilnya ditulis ke `tests/testthat/fixtures` lalu dijalankan `test-prepare.R` (JavaScript = R); arsitektur antarmuka di `tests/js/architecture.test.mjs`; editor, format file, dan paket analisis di `e2e`.
0.5.1: F-21 sampai F-24 di `test-extras.R`, `test-advanced.R`, dan `test-published.R`.
0.5.2: F-25 di `test-moderated.R`; F-26 dan CVPAT dua model (F-24) di `test-compare.R`; F-27 di `test-many-groups.R`; F-28 di `test-three-way.R`; F-29 di `test-consistent.R`. Implementasi pembanding yang ditulis terpisah ada di `tests/reference/referensi-052.R` (`test-reference-052.R`), angka terbit di `test-published.R`. Galat tipe I: `laporan/simulasi-plsc.R` dan `laporan/simulasi-kelompok.R`.

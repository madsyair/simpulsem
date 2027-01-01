# 04 — Rencana uji
Label FR/NFR/F ada di nama uji (`tests/testthat`), logika antarmuka di `tests/js`, ujung ke ujung di `e2e`.
Bukti merah: putaran pertama gagal pada f2 (acuan seminr berbeda definisi), panjang kolom, dan galat konsol; uji mutasi ringan pada FR-009.
Keterbatasan proses: uji ditulis setelah kode mesin, bukan sebelumnya.
NFR-001 diukur manual: 1.000 sampel = 5,3 detik di 2 inti, jadi 5.000 ≈ 27 detik.
0.2: F-09, F-10 di `test-advanced.R`; interaksi, higher-order construct, Excel, dan PNG di `tests/js` dan `e2e` (project format 1 dipakai sebagai masukan, jadi kompatibilitasnya ikut teruji).
0.3: F-11 sampai F-14 di `test-groups.R` (pembanding cSEM `testMICOM()` dan `doIPMA()`, simulasi tanpa perbedaan, jembatan web, R script dijalankan ulang); pemilihan kelompok, laporan, dan project format 3 di `e2e`.

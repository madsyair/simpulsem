# 04 — Rencana uji
Label FR/NFR/F ada di nama uji (`tests/testthat`), logika antarmuka di `tests/js`, ujung ke ujung di `e2e`.
Bukti merah: putaran pertama gagal pada f2 (acuan seminr berbeda definisi), panjang kolom, dan galat konsol; uji mutasi ringan pada FR-009.
Keterbatasan proses: uji ditulis setelah kode mesin, bukan sebelumnya.
NFR-001 diukur manual: 1.000 sampel = 5,3 detik di 2 inti, jadi 5.000 ≈ 27 detik.

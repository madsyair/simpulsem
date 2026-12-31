# Tinjauan putaran 3 (terakhir)

Objek: salinan /home/claude/snap3 (nomor baris merujuk ke sana; main.js proyek asli berubah di `placeToolbar()` selama tinjauan). Uji: `npm test` 11/11, `e2e/app.test.mjs` 16/16, ditambah skrip /tmp/p3/*.R dan snap3/p3.mjs sampai p6.mjs. Tidak dijalankan: aplikasi desktop (Electron tidak terpasang), workflow GitHub, uji `testthat`, pemasangan ulang service worker antarversi, jalur gambar yang bertumpuk (G2).

## Pertanyaan Sokratik

1. Apakah "tanpa jawaban" di peramban sama dengan `NULL` di R? Tidak: T1.
2. Apakah skrip R yang diunduh dapat dijalankan? Tidak: T1.
3. Apa yang hilang bila dialog jawaban dipakai dua kali? T2.
4. Apakah file yang diberi angka pasti file yang sedang tampil? Tidak: T3.
5. Apakah perbaikan R15 punya kebalikan? Ya: T4.
6. Apakah fokus bertahan sesudah setiap tindakan? Hanya di kanvas: K7.
7. Apakah batal lalu ganti bahasa masih mencampur hasil? Tidak; koefisien dan interval tetap sama (K1, R14 tertutup).
8. Apakah tanda bootstrap baru menekan galat jenis I? 100 ulangan, 200 sampel: reflektif 9% (muatan 0,5; n = 100), formatif 4% (n = 150). Ulangan sedikit, tetapi jauh di bawah lonjakan lama. PLSc n = 50: 1,3% sampel dibuang (dahulu 45%), 0 dari 62 model kehilangan interval.
9. Apakah setiap temuan warn/bad dengan tabel punya tanda sel? Hampir: T7.

## Temuan

- [ ] [T1][blocker] app/js/engine.js:53-56, R/webapp.R:26 — WebR mengubah `null` menjadi `NA` (panjang 1), bukan `NULL`. Bukti: `paste(class(texts), length(texts), is.null(texts))` = "logical 1 FALSE". Akibat: (a) semua skrip R yang diunduh tanpa jawaban teks memuat `answer_codes = c(NA = NA)`, dan `parse()` gagal: "unexpected '='"; (b) pengenalan Likert otomatis mati di peramban: file baku lima tingkat selalu membuka dialog, dan pada file yang juga berisi kolom angka kolom Likert tidak dipakai. R biasa membaca 4 kolom, peramban 1. Uji e2e hanya mencari teks `crosscheck_csem`. Saran: `answer_codes()` mengembalikan `NULL` bila `!length(texts) || all(is.na(texts))`; uji e2e untuk Likert baku dan `parse()` skrip.
- [ ] [T2][major] app/js/main.js:145,162-163 — Pemakaian dialog kedua membuang jawaban pertama, karena angka baru tidak digabung dengan `project.answers`. Bukti: skala setuju diberi angka, model dibuat, lalu Jarang/Kadang/Sering diberi angka: kolom a1-a3 hilang dan konstruk "a" menjadi 0 indikator. Bila T1 diperbaiki, Likert otomatis hilang dengan cara yang sama (`answer_codes` mengganti LIKERT_CODES; terbukti di R). Kode missing value yang sudah diterapkan (9; 6 sel) juga terhapus tanpa pesan. Saran: gabungkan jawaban lama, hasil otomatis, dan jawaban baru; pertahankan `codes` dan `keptCodes` bila file sama.
- [ ] [T3][major] app/js/main.js:132 — `csvBytes` diganti sebelum impor berhasil. Bukti: file 1 (40 responden) terbuka, pilih file 2, batalkan dialog; layar tetap menampilkan file 1; tekan "Give the answers numbers": data diam-diam menjadi file 2 (25 responden). Berdasarkan kode, Undo sesudah Ganti data bernasib sama. Saran: simpan byte sebagai argumen dan tetapkan `csvBytes` hanya saat commit; kosongkan saat undo.
- [ ] [T4][major] R/data.R:160,167 — Kebalikan R15: file bertab dengan desimal titik tiga angka dibaca sebagai ribuan. Bukti: `3.333`, `4`, `3.667` menjadi 3333, 4, 3667, padahal kolom lain berisi `0.5`. Tidak ada peringatan. Saran: hapus titik hanya bila tidak ada bukti desimal titik di file; bila ragu, beri peringatan.
- [ ] [K7][major] app/js/main.js:436,510 — Temuan putaran 2 masih terbuka sebagian. `document.activeElement` = BODY sesudah Remove di daftar jalur, ganti jenis di bilah, Remove di bilah, lepas indikator, dan "tambahkan ke konstruk". Delete di kanvas sudah benar. Saran: pulihkan fokus sesudah `replaceChildren()`.
- [ ] [T5][minor] app/js/canvas.js:274 — Esc saat menyeret indikator: "Failed to execute 'elementFromPoint' ... non-finite". Seretan tetap batal. Saran: periksa `dragged` lebih dahulu.
- [ ] [T6][minor] R/interpret.R:54 — Alpha di bawah 0,7 ditandai "Review", sedangkan temuannya "Reliability and convergent validity are sufficient" (42 dari 200 simulasi; contoh alpha 0,699). Saran: sebut alpha di temuan, atau jangan tandai.
- [ ] [T7][minor] R/interpret.R:337 — "Some formative weights are uncertain" (warn) membuka tabel tanpa tanda (2 kasus dari 25 model). Saran: tandai kolom weight.

Catatan: S18 (kunci instans) dan S21 (`workflow_run`) tampak benar menurut kode, tetapi tidak dijalankan.

Putusan: CHANGES-REQUESTED

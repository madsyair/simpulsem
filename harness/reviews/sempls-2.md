# Tinjauan Sokratik: ahli SEM-PLS (putaran 2)

Sumber `R/*.R` dimuat langsung, bukan paket terpasang. Skrip: `/tmp/sem2/{a,a2,b,c,d,e,f}.R`; laporan unduhan diambil dari `dist/` lewat peramban (`/tmp/sem2/pw/r.mjs`). Pernyataan tentang SmartPLS berasal dari pengetahuan pemeriksa, bukan dari menjalankan programnya.

## Status temuan putaran 1

| ID | Status | Bukti |
|---|---|---|
| M1 blocker | Tertutup, tetapi perbaikannya menimbulkan N2 | Benih 5: "Solusi tidak admissible", jawaban ditahan. Dari 300 simulasi PLSc, 0 solusi tidak PSD atau ber-VIF < 1 lolos |
| M2 | Tertutup | corp_rep dinilai per konstruk: COMP sedang, LIKE tinggi, CUSA lebih lemah daripada LM, CUSL tinggi |
| M3 | Tertutup | corp_rep: COMP -> CUSA -> CUSL indirect-only, LIKE -> CUSA -> CUSL complementary. Sisa: N4 |
| M4 | Tertutup | Benih 7: "Discriminant validity belum meyakinkan" (batas atas 0,936 dan 0,929) |
| M5 | Tertutup | n = 344: 0,151 = 2,802/sqrt(344); mengikuti `level` |
| M6 | Tertutup untuk solusi dan pengukuran | Tidak konvergen: hanya satu temuan. Reliabilitas rendah: semua jalur "Tahan dulu". Sisa: N3, N4 |
| M7 | Tertutup | SRMR estimasi 0,0607 (model benar) dan 0,1388 (panah salah), sama dengan `cSEM::calculateSRMR()`; penjelasannya benar di laporan |
| M8 | Tertutup | Sampel tidak admissible dibuang dan dilaporkan (138 dari 300 pada benih 2). Tabel jalur menjelaskan beda p dan interval |
| M9 | Tertutup untuk kasusnya (SE 0,60 menjadi 0,037), tetapi saran saya menimbulkan N1 | `d.R` |
| M10-M15 minor | Tertutup | f² berkategori; loading sedang dan lemah dilaporkan terpisah; VIF formatif memakai batas 3; peringatan missing value; catatan satu indikator; pengukuran mendahului struktural. R² sengaja tidak dikategorikan, dengan alasan yang dapat diterima |

M11 sampai M13 diperiksa dari kode; yang lain dijalankan.

## Pertanyaan dan jawaban

1. **Apakah penyelarasan tanda membuat jalur yang sebenarnya nol tampak didukung?** Ya, pada konstruk formatif. -> N1
2. **Apakah pemeriksaan admissible untuk PLSc juga tepat untuk PLS standar?** Tidak untuk rho_A. -> N2
3. **Apakah ringkasan, temuan, dan jawaban selalu sejalan?** Tidak bila satu-satunya masalah berat adalah VIF antarprediktor. -> N3
4. **Apakah gerbang pengukuran mencakup semua kesimpulan struktural?** Belum: mediasi dan PLSpredict lolos. -> N4
5. **Apakah kalimat contoh sah?** Bertahan: memakai "berhubungan", memuat β, interval, dan f², tidak menyatakan sebab-akibat, dan tidak muncul bila jawaban ditahan.
6. **Apakah istilahnya dikenali pengguna SmartPLS?** Sebagian besar ya: Outer loadings, Path coefficients, Specific indirect effects, Total effects, HTMT, Fornell-Larcker, PLSpredict, R-square. Istilah asli di versi Indonesia (loading, weight, discriminant validity, bootstrapping) juga lazim di skripsi. Pengecualian: N6.

## Temuan baru

- [ ] [N1][blocker] R/algorithm.R:75-79 (dipanggil dengan `reference` oleh R/bootstrap.R) — Menyelaraskan tanda bootstrap dengan bobot sampel asli membuat galat tipe I konstruk formatif melonjak. Bobot Mode B mengikuti derau sampel asli, dan setiap sampel ulang dipaksa searah dengannya, sehingga interval menjauh dari nol. Bukti (`c.R`: X tidak berhubungan dengan Y, n = 150, 120 ulangan, 200 bootstrap, interval 95%; seharusnya sekitar 5%):

  | X | Diselaraskan (sekarang) | Orientasi jumlah indikator (putaran 1) | seminr (`f.R`, 40 ulangan, 100 bootstrap) |
  |---|---|---|---|
  | formatif 2 butir | 15,8% | 5,0% | 2,5% |
  | formatif 4 butir | **42,5%** | 2,5% | 2,5% |
  | reflektif 3 butir | 7,5% | 5,0% | tidak diuji |

  Artinya aplikasi dapat menulis "Didukung" dan contoh kalimatnya untuk hubungan yang tidak ada. Hanya model satu prediktor yang diuji. Perubahan ini mengikuti saran saya sendiri pada M9; saran itu keliru karena saya hanya menguji kuasa, bukan galat tipe I. Saran: untuk konstruk formatif, kembalikan orientasi ke jumlah indikator (tanpa acuan sampel asli). Untuk kasus M9, jangan dikoreksi diam-diam: beri "warn" bila tanda konstruk sering berbalik antarsampel, dan minta pengguna menyamakan arah indikator. Tambahkan uji galat tipe I ke tests/testthat.

- [ ] [N2][major] R/estimate.R:78-88 — `rho_A > 1` menggugurkan seluruh hasil PLS standar, padahal rho_A tidak dipakai dalam estimasinya. Komentar di atas fungsi sendiri menyatakan "PLS baku selalu sah". Bukti (`b.R`, benih 10, `consistent = FALSE`): loading, alfa, rho_C, dan AVE baik serta nilai eigen terkecil 0,71, tetapi keluarannya "Hasil ini tidak boleh dilaporkan ... atau laporkan PLS-SEM standar", padahal pengguna sudah memakai PLS standar. Bootstrap dan PLSpredict pun tidak dijalankan. Pada simulasi dengan satu prediktor lemah, 18-72 dari 300 model terblokir (6-24%, n = 50-200); pada `example_survey(50)` 10 dari 200, dan pada n = 100 tidak ada. Saran: masukkan syarat rho_a hanya bila `fit$settings$consistent`. Pada PLS standar, beri "warn" di reliabilitas: rho_A di atas 1 tidak dapat ditafsirkan; gunakan alfa dan rho_C.

- [ ] [N3][major] R/interpret.R:414-415; app/js/report.js:61-63 — Gerbang jawaban memakai semua temuan "bad", termasuk VIF antarprediktor, sedangkan `judge_paths()` hanya melihat pengukuran. Hasilnya bertentangan. Bukti (`e.R`, dua konstruk formatif, VIF 10,1, semua temuan pengukuran "ok"): temuan `[ok] Jalur yang didukung data: "X -> Y", "W -> Y"`, tabel jawaban "Tahan dulu" untuk keduanya, dan tidak ada kalimat contoh. Menurut kode report.js:63, kalimat utamanya menjadi "Perbaiki model pengukuran dahulu", yang salah alamat. Saran: hitung satu status gerbang di R (solution, measurement, collinearity) dan pakai di `judge_paths()`, `path_answers()`, dan `leadSentence()`. Untuk VIF, sarankan menggabungkan atau membuang prediktor.

- [ ] [N4][minor] R/interpret.R:62-63, 335 — `judge_mediation()` dan `judge_prediction()` tidak menerima `sound`. Bukti (`d.R`, reliabilitas ketiga konstruk di bawah 0,60): semua jalur "Tahan dulu", tetapi temuan berikutnya "Mediasi yang didukung data: A -> B -> C: complementary" dan tabel memuat jenisnya. Saran: tahan jenis mediasi bila `sound` FALSE.

- [ ] [N5][minor] R/interpret.R:324-353 — Pada model dengan banyak rute, temuan mediasi menjadi satu paragraf berisi 15 rute, 13 di antaranya mengulang "didukung; jenisnya tidak dapat ditentukan tanpa jalur langsung" (corp_rep). Saran: kelompokkan menurut jenis dan rujuk tabelnya.

- [ ] [N6][nit] R/tables.R:15 — SmartPLS menamai kolom ini "Standard deviation (STDEV)" dan "T statistics (|O/STDEV|)" tanpa tanda. Aplikasi memakai "Standard error" dan t bertanda. Keduanya benar secara statistik; tambahkan padanannya di catatan tabel supaya pengguna yang membandingkan tidak bingung.

- [ ] [N7][minor] README.id.md, "Yang sudah dan belum ada" — Tabel cross loadings tidak tersedia dan tidak tercantum sebagai belum ada, padahal lazim diminta penguji skripsi bersama Fornell-Larcker. Saran: tampilkan (mudah dihitung dari R x W) atau cantumkan di kolom "Belum".

Putusan: CHANGES-REQUESTED

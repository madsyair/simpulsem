# Rencana SimpulSEM sejak 0.5.1

Diperbarui 2027-01-02. Dasar: ADR-010 (metode lain), ADR-012, ADR-013, dan keputusan pemilik proyek.

## Posisi sekarang

- 0.5.1 sudah digabung ke `main` (PR #8) dan dirilis: tag `v0.5.1` beserta aplikasi desktop untuk Windows, macOS, dan Linux.
- 0.5.2 selesai dikerjakan di branch `versi-0.5.2` dan tidak dirilis sendiri; isinya dirilis bersama perbaikan keamanan sebagai 0.5.3 (branch `versi-0.5.3`).
- Belum pernah diuji: Firefox, Safari, ponsel fisik, desktop macOS dan Windows di luar CI, dan mahasiswa sungguhan.

## Peta versi

| Versi | Isi | Status |
|---|---|---|
| **0.5.2** | Index of moderated mediation, membandingkan model dengan BIC dan CVPAT, tiga kelompok atau lebih, interaksi tiga arah, PLSc dengan interaksi dan higher-order construct | selesai; dirilis sebagai 0.5.3 |
| 0.6.0 | GSCA | arsitektur siap (ADR-010) |
| 0.6.1 | CTA-PLS | |
| 0.7.0 | CB-SEM dengan lavaan, dicocokkan dengan keluaran terbit LISREL dan AMOS | |
| 0.8.0 | FIMIX-PLS dan POS | data pembanding FIMIX sudah ada |
| 1.0 | Kontrak file, metode, dan hasil dibekukan; uji dengan mahasiswa | |

## 0.5.2

Urutannya dari yang kecil dan pasti ke yang berisiko. Setiap bagian dapat diselesaikan dan dikomit sendiri.

### A. Index of moderated mediation (F-25, FR-042)

**Untuk apa.** Menguji apakah indirect effect berubah menurut moderator. Saat ini aplikasi hanya memberi tahu bahwa indirect effect itu bergantung pada interaksi dan menahan tafsirnya.

**Rumus.** Untuk X → M → Y dengan moderator W:

| Jalur yang dimoderasi | Conditional indirect effect | Index |
|---|---|---|
| X → M | (p1 + p4·W)·p2 | p4·p2 |
| M → Y | p1·(p2 + p4·W) | p1·p4 |

Index dihitung di **setiap sampel bootstrap**, lalu diberi percentile interval. Tampilkan juga conditional indirect effect pada W = −1 SD, rata-rata, dan +1 SD. Bila kedua ruas dimoderasi oleh W yang sama, pengaruhnya tidak linear terhadap W: tidak ada satu index, jadi tampilkan conditional indirect effect saja dan jelaskan sebabnya. Efek kuadratik juga di luar index ini. Literatur yang perlu dibaca agen 1a: Hayes (2015), *Multivariate Behavioral Research*; Cheah dkk. tentang conditional mediation di PLS-SEM.

**Acuan** (`bahan/moderated-mediation.xlsx`, data reputasi lengkap):

| | Index | SD | t | p |
|---|---|---|---|---|
| Contoh 1: SC memoderasi COMP → CUSA | 0,029 | 0,029 | 0,998 | 0,318 |
| Contoh 2: SC memoderasi CUSA → CUSL | −0,0104 (0,146 × −0,071) | 0,0063 | 1,650 | 0,099 |

Estimasi contoh 1 sudah cocok (`harness/alat/cocokkan-smartpls.R`).

**Letak kode.** Rute dan hasil kalinya di `model.R` dan `parameters.R`; penyajian di `module-mediation.R`. Kalimat penahan tafsir yang ada diganti dengan hasil uji ini.

**Selesai bila.** Estimasi sama dengan kedua contoh, SD bootstrap dalam 10%, interval lewat jembatan web sama dengan `run_analysis()`, dan temuan menyebut arti praktisnya dalam dua bahasa.

### B. Membandingkan model: BIC (F-26, FR-043) dan CVPAT (F-24, FR-047)

**Rumus.** Untuk satu konstruk tujuan dengan *k* prediktor + 1:

`BIC = n·ln(SSE/n) + k·ln(n)`, dengan `SSE = (1 − R²)(n − 1)`.

Akaike weight model *i*: `exp(−Δi/2) / Σ exp(−Δj/2)`, dengan Δ selisihnya dari BIC terkecil.

**Acuan** (studi kasus SmartPLS 4 bab 6, tujuan CUSL). Ketiganya sudah direproduksi:

| Model | BIC | Bobot |
|---|---|---|
| 1: model lengkap | −261,602 | 49,98% |
| 2: ditambah keempat driver → CUSA | −261,603 | 50,01% |
| 3: ditambah keempat driver → CUSA dan → CUSL | −245,038 | 0,01% |

**Rancangan.** BIC setiap konstruk endogen masuk ke tabel R². Untuk membandingkan, pengguna memerlukan cara menyimpan model: tombol "Simpan sebagai pembanding" yang menyimpan salinan model dengan nama, lalu tabel perbandingan berisi BIC dan bobotnya untuk konstruk yang dipilih.

Hanya model dengan data, responden, dan konstruk tujuan yang sama yang boleh dibandingkan; selain itu tolak dengan penjelasan. Interaksi dihitung sebagai satu prediktor. Pada PLSc, BIC belum punya dasar: jangan ditampilkan.

**CVPAT dua model (disetujui pemilik proyek, 2027-01-02).** Model pembanding yang sama dipakai `compare_predictions()`, yang sudah ada di R (F-24). Tampilkan loss kedua model, selisihnya, t, dan p untuk setiap konstruk yang ada di kedua model dan untuk keseluruhan. Lipatannya harus sama untuk kedua model, dan hitungannya masuk daftar pekerjaan paralel supaya layar tidak macet. Model dengan indikator endogen yang berbeda ditolak dengan penjelasan.

Acuannya model reputasi dari kode penulis CVPAT (github.com/ECONshare/CVPAT): loss 0,6700 (model dengan delapan jalur tambahan) dan 0,6719 (model asal), p = 0,69 pada 10 lipatan. Kode penulisnya memberi 0,6065 dan 0,6040 karena memprediksi dari anteseden langsung; kesimpulannya sama (F-24).

**Selesai bila.** Ketiga angka BIC cocok sampai tiga desimal; CVPAT di aplikasi sama dengan `compare_predictions()` di R; pembanding ikut tersimpan di project `.simpul` dan laporan; file project lama tetap terbuka.

### C. Tiga kelompok atau lebih (F-27, FR-044)

Permutasi paralel: satu uji menyeluruh, lalu setiap pasangan dengan koreksi Holm; MICOM untuk tiap pasangan. Pembanding: `cSEM::testMGD()`. Perhatikan: kelompok di bawah ukuran minimum ditolak dengan penjelasan, dan hasil untuk dua kelompok harus tetap sama persis dengan 0.5.1. Antarmukanya: pilih semua kelompok atau sebagian; tabel selisih per pasangan jangan membanjiri layar.

### D. Interaksi tiga arah (F-28, FR-045)

Two-stage yang ada diperluas: X × W × Z beserta ketiga interaksi dua arahnya dan semua pengaruh utamanya, yang wajib ikut. Simple slopes menjadi empat garis. Peringatkan bila sampel kecil. Pembanding: `cSEM::csem()` dan `lm()` atas skor.

### E. PLSc dengan interaksi dan higher-order construct (F-29, FR-046): berisiko

Perlu koreksi momen untuk interaksi (Dijkstra & Schermelleh-Engel, 2014). Pembanding: `cSEM::csem()`.

**Syarat rilis:** galat tipe I dalam simulasi 3 sampai 7%. Bila gagal, bagian ini ditahan, 0.5.2 tetap dirilis dengan A sampai D, dan README menyebut sebabnya.

### Langkah setiap bagian

1. Teori dan algoritma: `harness/theory/T-xx.md` dan `A-xx.md`, lalu `harness/02-math/F-xx.md` dengan status yang jujur.
2. Kebutuhan dan kriteria terima di `harness/01-requirements.md`; ADR bila ada keputusan baru.
3. Uji lebih dahulu, termasuk angka terbit di `tests/testthat/test-published.R`, lalu kode.
4. Antarmuka, bantuan di `app/index.html`, `README`, `NEWS.md`.
5. `node harness/alat/periksa.mjs` dan `identik.R` terhadap `v0.5.1`.
6. Pemeriksa independen: `pemeriksa-kode` dan `pemeriksa-antarmuka`. Catat di `harness/reviews/putaran-v0.5.2.md`.
7. Di akhir versi: manual dan screenshot, laporan, nomor versi, `periksa.mjs --lengkap`, lalu PR.

## Bahan untuk 0.8.0 (FIMIX)

`bahan/fimix-pls.zip` memuat data reputasi 336 responden beserta keanggotaan dua kelompok menurut SmartPLS (192 dan 144). Parameter dan kriteria informasinya tidak ada di sana. Label kelompok dapat tertukar, jadi bandingkan pembagiannya, bukan nomornya.

## Utang yang masih terbuka

- Koefisien Gaussian copula belum dicocokkan dengan angka terbit. Diperlukan `CRP_copula_code.r` dan presentasi tutorialnya dari pls-sem.net.
- Gaussian copula sangat sering memberi tanda palsu pada skor Likert yang menumpuk di ujung skala (F-22). Aplikasi memperingatkannya; cara yang lebih baik belum ada.
- Naskah lengkap 2sCOPE belum dibaca (F-22, langkah 2).
- NCA peka terhadap satu responden ekstrem. Becker dkk. (2026), *Journal of Business Research* 206, 115920, mengusulkan NCA-ESSE untuk itu; belum dikaji.
- Model `.splsm` milik SmartPLS terenkripsi dan tidak dapat dibaca.

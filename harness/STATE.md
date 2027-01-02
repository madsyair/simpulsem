# STATE — simpulsem

- **Bahasa**: r
- **Mode**: full
- **Dibuat**: 2026-12-31
- **Metode**: V-Model berlapis iteratif (ubah bila pengguna meminta metode lain)
- **Anggaran loop**: 6 putaran per loop sejak 0.3 (permintaan pengguna 2027-01-01; sebelumnya 3), lalu PERINGATAN berisi temuan yang belum lolos

## Tafsiran dan keputusan pengguna
- Mengembangkan dari aplikasi yang ada, untuk pemakaian jangka panjang di kampus.
- Berjalan juga di desktop; WebAssembly untuk meringankan server; komputasi paralel; GUI interaktif dan mudah.
- Nama SimpulSEM (disetujui 2026-12-31), diterbitkan di github.com/madsyair/simpulsem dan GitHub Pages.

## Increment
| ID | Cakupan | FR | F-xx | Status |
|---|---|---|---|---|
| INC-01 | Mesin, aplikasi, desktop | semua | F-01 sampai F-08 | rilis 0.1.0 |
| INC-02 | Moderasi, quadratic effect, higher-order construct, Excel, PNG, modularisasi | FR-017 sampai FR-020 | F-09, F-10 | digabung (PR #4) |
| INC-03 | Perbandingan kelompok dan IPMA | FR-021, FR-022 | F-11 sampai F-14 | digabung (PR #5), rilis 0.3.0 |
| INC-04 | Editor data, metadata, dan menu Siapkan data (`rancangan/0.4-data.md`) | FR-023 sampai FR-031 | F-15 sampai F-20 | lolos putaran 6, digabung (PR #6) |
| INC-05 | 0.5.0: kontrak metode, drag and drop, SPSS, gabung file, skala IPMA per kolom | FR-032 sampai FR-036 | tanpa rumus baru | lolos putaran 5, digabung (PR #7) |
| INC-06 | 0.5.1: NCA, cIPMA, Gaussian copula, redundancy analysis, CVPAT (ADR-014) | FR-037 sampai FR-041 | F-21 sampai F-24 | lolos: antarmuka putaran 2, kode putaran 3; digabung (PR #8) |
| INC-07 | 0.5.2: index of moderated mediation, membandingkan model (BIC dan CVPAT), tiga kelompok, interaksi tiga arah, PLSc lanjutan (`RENCANA.md`) | FR-042 sampai FR-047 | F-24 sampai F-29 | ditinjau di branch `versi-0.5.2` (`reviews/putaran-v0.5.2.md`) |
| INC-08 dst. | Lihat RENCANA.md: 0.6.0 sampai 1.0 | menyusul | menyusul | rancangan |

## Log putaran
| Waktu | Increment | Agen | Gerbang | Hasil | Putaran | Langkah berikutnya |
|---|---|---|---|---|---|---|
| 2026-12-31 09:24 | INC-01 | A6 (8 pemeriksa) | G6 | CHANGES-REQUESTED: 6 blocker unik | 1/3 | mesin diperbaiki, server diganti WebAssembly, GUI disusun ulang oleh 3 perancang |
| 2026-12-31 11:45 | INC-01 | A6 (10 pemeriksa: R, JS, algoritma, prinsip, SE, SEM-PLS, statistik, pemula, GUI, bahasa) | G6 | CHANGES-REQUESTED: 5 blocker (R14/K1, K2, K3, N1) | 2/3 | tanda konstruk, calon hasil, jawaban teks, tata letak otomatis, dan bahasa diperbaiki |
| 2026-12-31 12:05 | INC-01 | A6 (verifikator independen) | G6 | CHANGES-REQUESTED: 1 blocker (T1), 4 major | 3/3 | semua diperbaiki disertai uji; anggaran putaran habis, jadi perbaikan putaran 3 hanya dibuktikan oleh uji otomatis, belum ditinjau ulang secara independen |
| 2026-12-31 | INC-02 | A6 (statistik, JavaScript, GUI) | G6 | CHANGES-REQUESTED: 2 blocker | 1/3 | diperbaiki, lihat reviews/putaran-1-v0.2.md |
| 2026-12-31 | INC-02 | A6 (verifikator) | G6 | CHANGES-REQUESTED: 1 major (V-1) | 2/3 | diperbaiki disertai uji |
| 2027-01-01 | INC-03 | 2a sampai 2e | G6 | CHANGES-REQUESTED: blocker dan major teori, output, istilah | 1/6 | diperbaiki, lihat reviews/putaran-v0.3.md |
| 2027-01-01 | INC-03 | pemeriksa putaran 2 | G6 | CHANGES-REQUESTED: 1 major (P2-1), 5 minor | 2/6 | semua diperbaiki disertai uji |
| 2027-01-01 | INC-03 | pemeriksa putaran 3 | G6 | APPROVED: semua temuan tertutup; 2 minor baru (P3-1, P3-2) diperbaiki | 3/6 | verifikasi akhir, PR |
| 2027-01-01 | INC-03 | empat pemeriksa laporan, putaran 1 | G6, G7 | CHANGES-REQUESTED: 1 blocker kode (K1), 13 major naskah | 1/6 | semua diperbaiki, tinjauan ulang |
| 2027-01-01 | INC-03 | pemeriksa laporan, putaran 2 | G6, G7 | kode APPROVED; naskah CHANGES-REQUESTED: 1 blocker tata letak, 2 major | 2/6 | diperbaiki |
| 2027-01-01 | INC-03 | pemeriksa laporan, putaran 3 | G6, G7 | APPROVED; 2 catatan kosmetik | 3/6 | menunggu digabung |

## Bahan untuk versi berikutnya (file pengguna, 2027-01-02)

- FIMIX-PLS (0.8.0): data reputasi 336 responden beserta keanggotaan dua kelompok hasil SmartPLS, dapat dipakai sebagai pembanding. Filenya tidak disertakan di repo karena lisensinya tidak disebut.
- Disetujui masuk 0.5.2 (2027-01-02): index of moderated mediation (F-08 dan F-09; contoh SmartPLS 0,029, p = 0,318) dan BIC beserta Akaike weights untuk membandingkan model (contoh SmartPLS −261,602; −261,603; −245,038).


## Keadaan 0.5.2 (2027-01-02, pagi)

- Data tanpa lisensi terbuka hanya untuk uji coba, evaluasi, dan laporan (keputusan pemilik proyek). Daftarnya di `DATA.md`, dijaga `tests/js/data.test.mjs`.
- Pedoman penggunaan terdiri atas sembilan bagian: instal, analisis pertama (tanpa langkah opsional), simpan dan tata, siapkan data, hasil rinci dan pengaturan, moderasi dan higher-order, analisis tambahan, R, pengelola kampus. Urutannya ada di `parts` (`scripts/manual-text.mjs`); rujukan antarlangkah ditulis `{{nomor gambar}}` supaya nomornya ikut berubah. Tiga gambar alur TikZ ada di `scripts/manual-flows/`, dirakit dengan `sh scripts/manual-flows.sh`. File latihan kedua, `survey-2.csv`, juga simulasi (`scripts/manual-data.mjs`). `tests/js/manual.test.mjs` menolak manual yang melewatkan satu alat atau pengaturan. Sebagian gambar dapat dibuat ulang: `npm run manual -- id data`.
- Instalasi desktop ditulis dari alur rilis dan README; belum dicoba di Windows, macOS, dan Linux.
- Syarat rilis PLSc lanjutan (3 sampai 7%): pada 1000 ulangan dua keadaan melewatinya (7,1% dan 7,4%). Diulang dengan 5000 data baru menurut aturan di ADR-013: 5,6%, 6,3%, 6,1%. Syarat terpenuhi.
- Laporan: awalan kunci algoritma menjadi `algo-`. Awalan `alg-` diambil alih Quarto sehingga semua algoritma bernomor 21; sekarang dijaga `laporan/periksa.py`.

## Keadaan 0.5.3 (2027-01-02, siang)

- Tinjauan keamanan, privasi, manual, dan laporan oleh empat agen; temuannya diperbaiki di branch `versi-0.5.3`. 0.5.2 tidak dirilis sendiri.
- `laporan/data/hasil.rds` 0.5.1 dan branch `versi-0.5.2` memuat galat prediksi per responden. File baru bersih dan dijaga `test-data-terbit.R`. Riwayat git dibiarkan (keputusan pemilik proyek, 2027-01-02).
- Alur GitHub Actions: izin tulis hanya pada pekerjaan tanpa npm, action dipin ke SHA, rilis menyertakan `SHA256SUMS.txt`. Alur rilis desktop baru teruji penuh saat tag berikutnya dibuat.
- Laporan tidak masuk GitHub (keputusan pemilik proyek, 2027-01-02): `laporan/` diabaikan git, cadangannya `../laporan`.
- Perlu dinyalakan pemilik di pengaturan GitHub: perlindungan `main` dan tag `v*`, secret scanning dan push protection, pelaporan kerentanan pribadi.

# Data: sumber, lisensi, dan pemakaiannya

Diperiksa 2 Januari 2027. Ini catatan pemeriksaan, bukan nasihat hukum.

## Aturan (keputusan pemilik proyek, 2 Januari 2027)

1. Data tanpa lisensi terbuka hanya dipakai untuk uji coba dan evaluasi. Laporan boleh memakainya, dengan menyebut sumbernya.
2. Data itu tidak disebarkan ulang: tidak masuk repo, aplikasi, paket R, maupun file unduhan.
3. Manual, bantuan, contoh fungsi, dan data latihan memakai data simulasi.

`tests/js/data.test.mjs` menjaga aturan 2 dan 3.

## Data yang ada di repo

| File | Asal | Lisensi |
|---|---|---|
| `app/manual/survey.csv` | Simulasi: 200 responden buatan, empat konstruk | GPL-3, milik proyek |
| `app/manual/survey-2.csv` | Simulasi: `survey.csv` ditambah kolom acak dan cacat yang disengaja, dibuat `scripts/manual-data.mjs` | GPL-3, milik proyek |
| `example_survey()` di `R/example.R` | Simulasi dengan seed tetap | GPL-3, milik proyek |
| `e2e/survey.xlsx`, `tests/testthat/fixtures/*.csv` | Dibuat untuk uji | GPL-3, milik proyek |
| `tests/js/fixtures/contoh.sav`, `contoh.zsav`, `lebar.sav` | Dibuat untuk uji dengan pyreadstat | GPL-3, milik proyek |
| `tests/js/fixtures/tanpa-sambungan.sav` | ReadStat, `sav_missing_continuations.sav` | MIT, teksnya di `LICENSE-ReadStat.txt` |
| `laporan/data/hasil.rds`, `plsc_simulasi*.csv`, `kelompok_simulasi.csv` | Hasil hitungan. Galat prediksi per responden dibuang sebelum disimpan, karena jawaban dapat dihitung balik darinya; dijaga `tests/testthat/test-data-terbit.R` | GPL-3, milik proyek |

## Data yang dipakai, tetapi tidak disebarkan

| Data | Yang ditemukan | Status |
|---|---|---|
| Reputasi perusahaan, 344 responden (`seminr::corp_rep_data`) | seminr 2.6.0 berlisensi GPL-3, tetapi dokumentasi datanya tidak menyebut izin dari pemilik data. Halaman unduhan pls-sem.net hanya meminta buku Hair dkk. disitasi bila contohnya dipakai di publikasi dan presentasi; penyebaran ulang tidak disebut | tanpa lisensi terbuka yang jelas |
| Reputasi, 347 responden (zip AMJ, `corp_rep_data2`) | seminr tidak menyebut izin; rujukannya Sarstedt dkk. (2019) | tanpa lisensi terbuka yang jelas |
| File Excel, project SmartPLS, FIMIX, dan skor konstruk dari pls-sem.net | Tidak ditemukan pernyataan lisensi | tanpa lisensi |
| Kode dan data CVPAT (github.com/ECONshare/CVPAT) | Repo tanpa file lisensi. Hanya dijalankan sebagai pembanding | tanpa lisensi |
| `data.zip`, `program.zip` (Schlittgen), `OTG.zip` (Henseler) | `readme.txt` hanya menjelaskan nama file | tanpa lisensi |
| Studi kasus SmartPLS 4, buku, dan artikel PDF | Hak cipta penerbit | hanya dibaca; yang diambil hanya angka hasilnya |

Package R yang dipakai sebagai pembanding berlisensi GPL: seminr, cSEM, seminrExtras, dan REndo (GPL-3), serta NCA (GPL-3 atau lebih baru).

## Catatan

- Gambar laporan yang memperlihatkan isi sel (`12-isi-data.png` sampai `16-riwayat.png`) memakai jawaban buatan; hanya nama kolomnya dari data reputasi. `20-nca.png` memplot skor konstruk tiap responden data reputasi, sesuai aturan 1.
- **Kebocoran di 0.5.1, dibetulkan di 0.5.3.** `hasil.rds` versi 0.5.1 menyimpan galat prediksi 344 responden. Dari situ jawaban pada 10 dari 41 kolom data reputasi dapat dihitung balik. Gambar `12-isi-data.png` versi itu juga memperlihatkan jawaban sepuluh responden. File lama masih ada di riwayat git dan di tag `v0.5.1`; pemilik proyek memutuskan riwayatnya dibiarkan (2 Januari 2027).
- Sampai 0.5.1, `test-published.R` memuat skor tiga responden. Sejak 0.5.2 diganti ringkasan seluruh data. Yang lama masih ada di riwayat git.
- Calon pengganti yang dilihat: Sarstedt, Ringle & Iuklanov (2023), *Data in Brief*, doi 10.1016/j.dib.2023.109079, data osf.io/6hdxn, juga tentang reputasi perusahaan. Artikelnya CC BY-NC-ND 4.0, tetapi halaman OSF datanya tidak menyebut lisensi, jadi belum lebih terbuka.

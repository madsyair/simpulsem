# <img src="brand/logo.svg" width="36" alt=""> SimpulSEM

[English](README.md) | **Bahasa Indonesia**

**SIMPUL: Sistem Interaktif Model PLS Untuk variabel Laten.** Aplikasi PLS-SEM gratis dan open source dalam bahasa Inggris dan Indonesia. Gambar model di kanvas, tekan Hitung, lalu baca penilaiannya.

**Jalankan: https://madsyair.github.io/simpulsem/**

Semua perhitungan berlangsung di browser Anda dengan R versi WebAssembly. Data tidak dikirim ke server mana pun, dan aplikasi tetap berjalan offline setelah dibuka sekali.

## Cara memakai

1. Siapkan data kuesioner sebagai file Excel (.xlsx), CSV, atau SPSS (.sav). Baris pertama berisi nama kolom, setiap baris berikutnya satu responden.
2. Buka aplikasinya, pilih file datanya, dan periksa kolom yang terbaca.
3. Kelompokkan indikator menjadi konstruk, lalu hubungkan konstruk sesuai hipotesis.
4. Tekan **Hitung**, lalu baca hasil dari atas ke bawah: pengukuran dahulu, baru hubungan antarkonstruk.

**[Manual langkah demi langkah dengan screenshot, dari instalasi sampai laporan](https://madsyair.github.io/simpulsem/manual/id.html)**

Jawaban teks seperti "Sangat setuju" atau singkatan Anda sendiri dapat diubah menjadi angka di aplikasi.

## Cara memasang

SimpulSEM tersedia dalam tiga bentuk. Pilih yang paling cocok; ketiganya memberi angka yang sama.

### 1. Di browser (tanpa instalasi)

Buka https://madsyair.github.io/simpulsem/ dengan Chrome atau Edge. Kunjungan pertama men-download sekitar 20 MB; setelah itu aplikasi juga berjalan offline.

### 2. Sebagai aplikasi desktop

- **Instal dari browser (paling mudah):** buka alamat di atas dengan Chrome atau Edge, lalu pilih *Instal SimpulSEM* di address bar. Aplikasi mendapat ikon dan jendela sendiri serta berjalan offline.
- **Aplikasi mandiri:** download ZIP untuk sistem Anda dari halaman [Releases](https://github.com/madsyair/simpulsem/releases):
  - Windows: `SimpulSEM-win32-x64.zip`, lalu buka `SimpulSEM.exe`
  - macOS (Apple silicon): `SimpulSEM-darwin-arm64.zip`; macOS (Intel): `SimpulSEM-darwin-x64.zip`, lalu buka `SimpulSEM.app`
  - Linux: `SimpulSEM-linux-x64.zip`, lalu jalankan `SimpulSEM`

  Ekstrak semua isinya sebelum membukanya. Cocokkan dulu kode SHA-256 file ZIP dengan `SHA256SUMS.txt` di halaman rilis (caranya ada di manual); bila berbeda, jangan dibuka. Aplikasi ini belum punya tanda tangan digital (code signing), jadi Windows menampilkan peringatan SmartScreen (pilih *More info* → *Run anyway*) dan macOS meminta izin lewat *System Settings → Privacy & Security*.

### 3. Sebagai paket R

Mesin statistiknya adalah paket R (R 4.1 atau lebih baru). Pasang dari GitHub:

```r
install.packages("remotes")
remotes::install_github("madsyair/simpulsem@v0.5.3")
```

atau, dengan pak, `pak::pak("madsyair/simpulsem")`. Untuk memeriksa silang hasil dengan cSEM dan seminr, pasang juga kedua paket itu: `install.packages(c("cSEM", "seminr"))`.

## Yang sudah dan belum ada

| Sudah | Belum (rencana versinya) |
|---|---|
| PLS dan PLSc, juga dengan interaksi dan higher-order construct; weighting scheme path, factor, centroid | GSCA (0.6.0), CB-SEM (0.7.0) |
| Moderasi dengan simple slopes, quadratic effect, interaksi tiga arah, index of moderated mediation | CTA-PLS (0.6.1) |
| Konstruk reflektif, formatif, dan higher-order | FIMIX, POS (0.8.0) |
| Perbandingan dua sampai lima kelompok: MICOM, permutation test, bootstrap MGA | |
| Cronbach's alpha, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, cross loadings, VIF, redundancy analysis untuk konstruk formatif | |
| R², f², SRMR (saturated dan estimated model), mediasi, importance-performance map (IPMA) dengan skala jawaban per kolom | |
| Necessary condition analysis (NCA), juga digabung dengan IPMA (cIPMA) | |
| Membandingkan model dengan BIC dan CVPAT | |
| PLSpredict dan CVPAT terhadap dua pembanding; Gaussian copula untuk memeriksa endogenitas; percentile bootstrap paralel | |
| Tabel data, keterangan variabel, dan penyiapan data dengan riwayat yang dapat dibatalkan dan diulang di R; menambah responden atau kolom dari file kedua | |
| Membuka Excel, CSV, dan SPSS (.sav, .zsav) beserta label dan kode missing value; laporan HTML, Quarto dan R Markdown, CSV, PNG, SVG, R script; dwibahasa | |
| Model dibuat dengan drag and drop, papan ketik, atau sentuhan | |

## Akurasi

- Path coefficient dan R² model reputasi perusahaan sama dengan yang diterbitkan Hair dkk. (2022) sampai tiga desimal.
- Weight, loading, path, R², f², dan SRMR dibandingkan otomatis dengan package R [cSEM](https://github.com/FloSchuberth/cSEM); reliabilitas dan HTMT dengan [seminr](https://github.com/sem-in-r/seminr).
- PLSc dengan interaksi cocok dengan cSEM, dengan selisih kecil karena pembaginya berbeda. PLSc dengan higher-order construct formatif menghasilkan nilai populasi Van Riel dkk. (2017). Dalam simulasi dengan pengaruh yang sebenarnya nol (masing-masing 5000 set data, 100 atau 200 responden), uji 5%-nya menolak 5,6 sampai 6,3%, hampir sama dengan PLS-SEM standar. Bila respondennya sedikit, berhati-hatilah dengan interval yang hanya sedikit melewati nol.
- MICOM dan IPMA cocok dengan `testMICOM()` dan `doIPMA()` di cSEM.
- Effect size dan bottleneck table NCA sama dengan package R [NCA](https://cran.r-project.org/package=NCA). Redundancy analysis sama dengan hasil SmartPLS yang diterbitkan untuk model reputasi perusahaan sampai tiga desimal.
- CVPAT memberi kesimpulan yang sama dengan kode penulisnya pada contoh reputasi perusahaan. Kode itu memprediksi dari prediktor langsung; loss yang ditampilkan SimpulSEM untuk cara itu berselisih paling banyak 0,01. SimpulSEM juga memprediksi dari konstruk paling awal di model, dan loss-nya sedikit berbeda.
- Gaussian copula diperiksa dengan simulasi. Hasilnya buruk bila skor mendekati normal atau konstruknya hanya punya satu pertanyaan, jadi SimpulSEM melewati jalur seperti itu dan menyebutkan sebabnya.
- Higher-order construct cocok dengan two-stage approach di seminr, dan dengan contoh terbitan Sarstedt dkk. (2019) sampai tiga desimal. Interaksi sama dengan regresi pada skor konstruk; hasil kalinya tidak distandardisasi ulang, jadi koefisiennya adalah perubahan slope per satu simpangan baku moderator.
- Hasil di browser sama dengan hasil di R untuk random seed yang sama, berapa pun banyaknya core CPU.
- File hasil yang diterbitkan pembuat SmartPLS juga cocok: skor konstruk 336 responden (sampai sembilan desimal), moderasi beserta simple slopes, moderated mediation, dan template Excel cIPMA. SmartPLS sendiri belum pernah kami jalankan.

Sebelum melaporkan hasil penting, download R script dari halaman Hasil. Script itu mengulang analisis dan memeriksanya dengan cSEM.

## Memakai engine-nya dari R

Setelah [paket terpasang](#3-sebagai-paket-r):

```r
library(simpulsem)
set_language("id")
contoh <- example_survey()
hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 1000), cores = 2)
hasil$answers
```

## Mengembangkan

| Folder | Isi |
|---|---|
| `R/`, `tests/testthat/` | Engine statistik beserta test-nya (package R tanpa dependensi luar) |
| `app/`, `tests/js/`, `e2e/` | Antarmuka browser beserta test-nya |
| `desktop/`, `scripts/` | Wrapper desktop dan script build |
| `harness/` | Kebutuhan, verifikasi rumus, keputusan rancangan, dan tinjauan |

```sh
npm ci
npm run build && npm run serve          # http://127.0.0.1:8123
Rscript -e 'testthat::test_local(".")'  # engine
npm test && npm run test:browser        # antarmuka
npm run desktop -- win32 x64            # paket desktop
```

Menambah tabel hasil cukup dengan satu `module()` di `R/module-*.R`; layar, laporan, dan CSV mengikutinya. Teks ditulis berdampingan dalam dua bahasa: `say("English", "Indonesia")` di R dan `t('English', 'Indonesia')` di JavaScript.

## Memasang di server kampus

Copy isi `dist/` ke web server apa pun yang memakai HTTPS. Server hanya membagikan file statis (sekitar 29 MB per pengguna baru, 18 MB bila dikompresi), tidak menghitung dan tidak menyimpan data. Project yang tersimpan otomatis berada di browser dan dapat dibaca halaman lain pada alamat yang sama, jadi untuk data rahasia beri aplikasi ini alamat sendiri atau pakai versi desktop.

## Lisensi

GPL-3 atau lebih baru. Algoritma inti dikembangkan dari [PLS Studio](https://github.com/Nicholas-Martin007/R-SEM-PLS) karya Nicholas Martin (GPL-3). Aplikasi menyertakan [WebR](https://docs.r-wasm.org/webr/) dan R. SimpulSEM tidak berafiliasi dengan SmartPLS GmbH.

Data latihan di aplikasi dan manual adalah data simulasi. Data reputasi perusahaan dari Hair dkk. (2022) hanya dipakai untuk menguji dan mengevaluasi engine, lewat package R seminr, dan tidak disebarkan di sini. Satu file uji SPSS berasal dari [ReadStat](https://github.com/WizardMac/ReadStat) (MIT). Sumber dan ketentuannya: [DATA.md](DATA.md).

# <img src="brand/logo.svg" width="36" alt=""> SimpulSEM

**SIMPUL: Sistem Interaktif Model PLS Untuk variabel Laten.** Aplikasi PLS-SEM gratis dan sumber terbuka berbahasa Indonesia. Gambar model di kanvas, tekan Hitung, lalu baca penilaiannya.

**Jalankan: https://madsyair.github.io/simpulsem/**

Semua perhitungan berlangsung di peramban Anda dengan R versi WebAssembly. Data tidak dikirim ke server mana pun, dan aplikasi tetap berjalan tanpa internet setelah dibuka sekali.

## Cara memakai

1. Simpan data kuesioner dari Excel atau Google Sheets sebagai CSV. Baris pertama berisi nama kolom, setiap baris berikutnya satu responden.
2. Buka aplikasinya, pilih berkas CSV, dan periksa kolom yang terbaca.
3. Kelompokkan butir menjadi konstruk, lalu hubungkan konstruk sesuai hipotesis.
4. Tekan **Hitung**, lalu baca hasil dari atas ke bawah: pengukuran dahulu, baru hubungan antarkonstruk.

## Desktop

- **Cara termudah:** buka alamat di atas dengan Chrome atau Edge, lalu pilih *Instal SimpulSEM* di bilah alamat. Aplikasi muncul di menu Start dan berjalan luring.
- **Program mandiri:** unduh ZIP dari halaman [Releases](https://github.com/madsyair/simpulsem/releases), ekstrak seluruh isinya, lalu buka `SimpulSEM.exe` (Windows), `SimpulSEM.app` (macOS), atau `SimpulSEM` (Linux). Program ini belum ditandatangani, jadi Windows menampilkan peringatan SmartScreen dan macOS perlu izin lewat Pengaturan Privasi & Keamanan.

## Yang sudah dan belum ada

| Sudah | Belum |
|---|---|
| PLS dan PLSc; skema path, factor, centroid | Moderasi dan efek kuadratik |
| Konstruk reflektif dan formatif | Konstruk orde tinggi |
| Bootstrap persentil paralel | MGA dan MICOM |
| Alfa, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, VIF | IPMA dan NCA |
| R², f², SRMR jenuh dan estimasi, mediasi | FIMIX, POS, CTA-PLS |
| PLSpredict | CVPAT, analisis redundansi, Gaussian copula |
| Laporan HTML, CSV, skrip R | CB-SEM |

## Ketepatan

- Koefisien dan R² model reputasi perusahaan sama dengan yang diterbitkan Hair dkk. (2022) sampai tiga desimal.
- Bobot, muatan, jalur, R², f², dan SRMR dibandingkan otomatis dengan paket R [cSEM](https://github.com/FloSchuberth/cSEM); reliabilitas dan HTMT dengan [seminr](https://github.com/sem-in-r/seminr).
- Hasil di peramban sama dengan hasil di R untuk benih acak yang sama, berapa pun banyaknya inti prosesor.
- Belum dibandingkan langsung dengan SmartPLS.

Sebelum melaporkan hasil penting, unduh skrip R dari halaman Hasil. Skrip itu mengulang analisis dan memeriksanya dengan cSEM.

## Memakai mesinnya dari R

```r
remotes::install_github("madsyair/simpulsem")
library(simpulsem)
contoh <- example_survey()
hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 1000), cores = 2)
hasil$answers
```

## Mengembangkan

| Folder | Isi |
|---|---|
| `R/`, `tests/testthat/` | Mesin statistik dan ujinya (paket R tanpa dependensi luar) |
| `app/`, `tests/js/`, `e2e/` | Antarmuka peramban dan ujinya |
| `desktop/`, `scripts/` | Pembungkus desktop dan perakitan |
| `harness/` | Kebutuhan, verifikasi rumus, keputusan rancangan, dan tinjauan |

```sh
npm ci
npm run build && npm run serve          # http://127.0.0.1:8123
Rscript -e 'testthat::test_local(".")'  # mesin
npm test && npm run test:browser        # antarmuka
npm run desktop -- win32 x64            # kemasan desktop
```

Menambah tabel hasil cukup di `R/tables.R`; layar, laporan, dan CSV mengikutinya.

## Memasang di server kampus

Salin isi `dist/` ke peladen web apa pun yang memakai HTTPS. Server hanya membagikan berkas statis (sekitar 27 MB per pengguna baru), tidak menghitung dan tidak menyimpan data.

## Lisensi

GPL-3 atau lebih baru. Algoritma inti dikembangkan dari [PLS Studio](https://github.com/Nicholas-Martin007/R-SEM-PLS) karya Nicholas Martin (GPL-3). Aplikasi menyertakan [WebR](https://docs.r-wasm.org/webr/) dan R. SimpulSEM tidak berafiliasi dengan SmartPLS GmbH.

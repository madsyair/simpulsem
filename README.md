# JalurPLS

Aplikasi PLS-SEM sumber terbuka berbahasa Indonesia. Gambar model di kanvas, tekan Hitung, lalu baca penilaiannya. Mesin statistiknya R.

## Desktop

1. Pasang [R](https://cran.r-project.org) 4.1 atau lebih baru.
2. Buka folder `desktop` dan klik dua kali `JalurPLS.bat` (Windows) atau `JalurPLS.command` (macOS). Di Linux jalankan `jalurpls.sh`.

Pemakaian pertama memerlukan internet untuk memasang paket R. Setelah itu aplikasi berjalan luring, dan berhenti sendiri setelah jendelanya ditutup.

## Server kampus

```r
jalurpls::run_app(host = "0.0.0.0", port = 8080, desktop = FALSE)
```

Aplikasi ini **tidak punya login**. Pasang di belakang peladen web (misalnya nginx) yang menyediakan HTTPS dan login kampus, serta meneruskan WebSocket. Jangan membuka portanya langsung ke internet.

## Dari R

```r
library(jalurpls)
contoh <- example_survey()
hasil <- run_analysis(contoh$data, contoh$model, list(bootstrap = 1000))
hasil$tables$paths
```

## Yang sudah dan belum ada

Sudah: PLS dan PLSc, konstruk reflektif dan formatif, bootstrap persentil, alfa, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, VIF, R², f², SRMR, mediasi, PLSpredict, pemeriksaan silang dengan cSEM.

Belum: moderasi, konstruk orde tinggi, MGA/MICOM, IPMA, NCA, FIMIX/POS, CTA-PLS, analisis redundansi.

## Pengembangan

```sh
Rscript -e 'testthat::test_local(".")'     # uji mesin dan server
node --test tests/js/*.mjs                 # uji logika antarmuka
```

Uji peramban ada di `e2e/`. Rancangan dan alasan keputusan ada di `harness/`.

## Lisensi

GPL-3 atau lebih baru. Algoritma inti dikembangkan dari [PLS Studio](https://github.com/Nicholas-Martin007/R-SEM-PLS) karya Nicholas Martin (GPL-3).

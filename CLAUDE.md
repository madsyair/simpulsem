# SimpulSEM: panduan untuk Claude Code

Aplikasi PLS-SEM gratis dan open source sebagai pengganti SmartPLS untuk kampus. Engine R berjalan di browser lewat WebAssembly (WebR), antarmukanya JavaScript tanpa framework, versi desktopnya Electron. Repo: github.com/madsyair/simpulsem, situs: madsyair.github.io/simpulsem.

**Mulai dari sini:** `harness/RENCANA.md` (rencana 0.5.2 sampai 1.0 dan langkah berikutnya), lalu `harness/STATE.md` (riwayat).

## Permintaan tetap pemilik proyek

- Jawab dalam bahasa Indonesia, ringkas, hasil dahulu.
- Aplikasi dwibahasa, bawaannya Inggris. Teks Indonesia memakai kata yang familier; istilah teknis yang padanannya belum populer tetap Inggris. Acuan: `harness/glossary.md`.
- Antarmuka interaktif dan mudah bagi mahasiswa pemula. Semua hitungan di browser dan paralel; tidak ada server.
- Setiap rumus baru: landasan teori, algoritma, kode, lalu pemeriksa independen (kode vs algoritma, kode vs teori, output vs teori, rancangan, istilah). Alurnya di `harness/agents/README.md`.
- Pemeriksa bertanya dengan gaya Socrates, penulis menjelaskan dengan gaya Feynman, rancangan tulisan disusun sebagai pertanyaan Sokratik.
- Tinjauan paling banyak 6 putaran; bila masih ada yang belum lolos, beri peringatan berisi temuannya.
- Setiap versi disertai manual langkah demi langkah dengan screenshot dan pembaruan laporan (Quarto ke PDF dan Word, alur DSRM).
- Kerja di branch `versi-X.Y.Z`, buka PR, pemilik yang menggabung dan membuat tag `vX.Y.Z` di `main`. Jangan push ke `main` dan jangan membuat tag tanpa diminta.

## Perintah

```bash
npm ci                                   # sekali di awal
npm run build && npm run serve           # aplikasi di http://127.0.0.1:8123
node harness/alat/periksa.mjs            # gerbang cepat: lint, uji R, uji JS, rakit, uji browser
node harness/alat/periksa.mjs --lengkap  # ditambah R CMD check dan laporan
node --test --test-name-pattern="NCA" e2e/app.test.mjs   # satu uji browser (rakit dahulu)
npm run manual                           # manual dan screenshot dua bahasa, lalu npm run build
sh scripts/manual-flows.sh                # gambar alur manual dari TikZ
Rscript harness/alat/identik.R ../simpulsem-lama .       # angka versi lama tidak berubah
Rscript harness/alat/cocokkan-smartpls.R ../bahan        # dibandingkan dengan file hasil SmartPLS
```

Satu file uji R: `Rscript -e "pkgload::load_all(quiet=TRUE); testthat::test_dir('tests/testthat', filter='extras', load_package='none')"` dengan `NOT_CRAN=true`.

Chrome sendiri dapat dipakai lewat `SIMPULSEM_CHROME=/path/ke/chrome`. Uji desktop: `npm run desktop`, lalu `SIMPULSEM_DESKTOP=<aplikasi> node --test e2e/desktop.test.mjs`.

## Susunan

| Bagian | Isi |
|---|---|
| `R/` | Engine, R dasar saja (Imports hanya parallel, stats, utils). Lapisannya dijaga `tests/testthat/test-architecture.R` |
| `R/module-*.R` + `registry.R` | Satu analisis = satu modul; layar, laporan, CSV, dan penilaian mengikuti (kontrak di `modules.R`) |
| `R/method-*.R` | Kontrak metode (ADR-010), disiapkan untuk GSCA dan CB-SEM |
| `R/extras.R` | Analisis dengan sampel ulang sendiri: NCA, redundancy analysis (ADR-014) |
| `R/webapp.R` | Jembatan ke browser: `web_estimate`, `web_job`, `web_store`, `web_result`, `web_present` |
| `app/js/` | Antarmuka. `methods/pls.js` daftar pengaturan, `model.js` operasi model, `report.js` penyajian hasil |
| `harness/` | Kebutuhan, rumus F-xx, teori, ADR, tinjauan, rencana, alat |
| `laporan/` | Laporan Quarto, **tidak masuk GitHub** (keputusan pemilik, 2027-01-02): diabaikan git, hanya di komputer pemilik, cadangannya `../laporan`. Baca `laporan/PETUNJUK.md` sebelum mengubahnya, lalu perbarui cadangannya |

## Aturan yang dijaga uji

- Tidak ada panggilan ke lapisan atas dan tidak ada siklus; modul tidak memanggil modul lain.
- Teks yang dilihat pengguna lewat `say("English", "Indonesia")` di R dan `t("English", "Indonesia")` di JavaScript.
- Karakter non-ASCII di string R ditulis `\u....`; baris paling panjang 170 karakter; `lintr` bersih.
- Ambang penilaian hanya di `R/thresholds.R`.
- Analisis opsional bernilai awal mati, supaya angka versi lama tidak berubah.
- Hasil tidak bergantung pada banyaknya inti; setiap potong pekerjaan punya aliran acak sendiri (`with_stream`).
- Angka di laporan berasal dari `laporan/hitung.R`, tidak diketik. Jangan mengklaim cocok dengan SmartPLS tanpa menyebut angka terbitnya; SmartPLS tidak pernah dijalankan di proyek ini.

## Jebakan yang pernah terjadi

- Uji dengan `cores = 2` memuat paket yang **terpasang**. Jalankan `R CMD INSTALL .` dahulu; `periksa.mjs` sudah melakukannya.
- `seminr` punya `estimate_pls()` dan `predict_pls()` juga. Pakai `simpulsem::` bila keduanya dimuat.
- `path_label()` atas vektor kosong menghasilkan satu label, bukan nol.
- Uji browser memakai satu halaman berurutan; jangan mengandalkan keadaan dari uji sebelumnya.
- Nomor versi ada di `CITATION.cff`, `DESCRIPTION`, `R/analysis.R`, `package.json`, `package-lock.json`, dan `app/index.html`. Tag rilis harus sama dengan `package.json`.
- Setelah mengubah contoh roxygen, jalankan `Rscript -e "roxygen2::roxygenise()"`.

## Bahan luar

File SmartPLS milik pengguna ada di folder `bahan/` di sebelah repo. Lisensinya tidak disebut: pakai untuk membandingkan saja, **jangan disalin ke repo**. Angka hasil bacanya boleh menjadi acuan uji.

Aturan pemilik proyek (2027-01-02): data tanpa lisensi terbuka, termasuk data reputasi perusahaan, hanya untuk uji coba dan evaluasi; laporan boleh memakainya. Jangan disebarkan ulang dan jangan dipakai di manual, bantuan, contoh fungsi, atau aplikasi: di sana pakai data simulasi. Daftar sumber dan lisensinya di `DATA.md`; dijaga `tests/js/data.test.mjs`.

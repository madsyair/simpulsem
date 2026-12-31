# Tinjauan ahli software engineering, putaran 2

Lingkungan: Chromium (Playwright) dan Electron Linux lewat xvfb, 2 inti. Peladen tiruan GitHub Pages di porta 8205: subjalur `/simpulsem/`, `max-age=600`, ETag, gzip. Skrip di `/tmp/se2`. Aplikasi desktop disusun dari biner `dist-desktop` lama, `desktop/main.cjs` terbaru, dan `dist/` terbaru. Tidak diuji: Windows, macOS, Firefox, Safari, GitHub Pages dan GitHub Actions sungguhan.

## Status temuan putaran 1

| ID | Status | Bukti |
|---|---|---|
| S1 | tertutup | `-99;-98`, `-99 -98`, dan minus Unicode: 6 missing; `99 dan 98` ditolak dengan pesan |
| S2 | tertutup di peramban | Muat ulang: 2 konstruk tetap ada. Sisa di desktop: S18 |
| S3, S4, S5, S7, S8, S9, S10 | tidak berlaku | `server.R`, `jobs.R`, `desktop.R`, dan peluncur R sudah tidak ada |
| S6 | tertutup | Skrip unduhan memuat `missing_codes = "-99;-98"`; dijalankan di R: koefisien, galat baku, dan interval sama dengan CSV; cSEM "match" |
| S11, S12, S14 | tidak berlaku | Bagian server dan peluncur dihapus |
| S13 | tertutup | 12 konstruk padat ditolak: lebih dari 500 indirect path |
| S15 | tertutup | Berkas proyek memuat `settings` |
| S16 | sebagian | CI dan gerbang e2e ada; lihat S21. `04-test-plan.md:5` masih memakai ekstrapolasi lama |
| S17 | sebagian | Nicholas Martin tercantum; teks lisensi masih kurang, lihat S20 |

## Temuan baru

- [ ] [S18][major] desktop/main.cjs:47 — Membuka aplikasi desktop dua kali dapat menghilangkan pekerjaan. Tidak ada kunci instans tunggal, dan dua proses berebut IndexedDB di profil yang sama. Bukti: instans 1 berisi 4 konstruk tersimpan; instans 2 terbuka kosong, beberapa detik kemudian hanya menulis "Autosave is off", lalu saat ditutup keluar dalam 1,6 detik tanpa bertanya. Peringatan antartab (BroadcastChannel) tidak muncul di instans 1. Saran: `app.requestSingleInstanceLock()` dan fokuskan jendela lama pada `second-instance`; bila autosave gagal, tanyakan dahulu sebelum menutup.
- [ ] [S19][major] scripts/sw.template.js:6, README.md:77, ADR-003 — Unduhan jauh lebih besar daripada yang ditulis. Bukti: kunjungan pertama 48,3 MB tanpa kompresi (32,1 MB dengan gzip), bukan 27 MB, karena halaman dan service worker mengunduh berkas yang sama. Rilis yang mengubah satu berkas mengunduh ulang seluruh 102 berkas: 18,8 MB dengan gzip. Memakai `cache: 'no-cache'` menurunkannya menjadi 11,9 MB, tetapi kunjungan pertama tetap 30,6 MB. Bila satu berkas saja gagal (503), cache kosong dan mode luring tidak aktif tanpa pemberitahuan. Saran: sisipkan hash per berkas, salin berkas yang tidak berubah dari cache lama, pasang service worker setelah mesin siap, tampilkan "siap luring", dan koreksi angkanya.
- [ ] [S20][major] scripts/build.mjs:15-16, app/index.html, .Rbuildignore:14 — Atribusi dan lisensi tidak ikut dibagikan bersama aplikasi. Bukti: `node_modules/webr/LICENSE.md` (GPL untuk R, MIT, BSD, dan lain-lain) tidak ada di `dist/`; pencarian "GPL" dan "github" di `dist/index.html` dan `dist/js/` menghasilkan 0; paket R hasil `R CMD build` tidak memuat teks GPL. Pengguna Pages dan desktop tidak melihat PLS Studio, WebR, atau letak kode sumber. Saran: salin lisensi WebR ke `dist/webr/`, tambah bagian "Tentang" di Bantuan berisi lisensi, PLS Studio, WebR 0.6.1, dan tautan kode sumber; sertakan teks GPL di `inst/`.
- [ ] [S21][major] .github/workflows/terbitkan.yaml:2-17 — Situs diterbitkan walau uji mesin atau uji peramban gagal. Alurnya hanya menjalankan `npm test` (9 uji JavaScript) dan build, terpisah dari `periksa.yaml` yang dipicu push yang sama. Saran: jadikan penerbitan bergantung pada Periksa (`workflow_run` yang sukses, atau `needs` lewat `workflow_call`). Berdasarkan pembacaan; tidak dijalankan di GitHub.
- [ ] [S22][minor] app/index.html:6 — CSP di `<meta>` tidak berlaku bagi pekerja R, padahal NFR-002 bersandar padanya. Bukti: `fetch` ke `127.0.0.1:8206` ditolak di halaman, tetapi terkirim dari `webr-worker.js`. Di desktop permintaan dari pekerja ditolak. Tidak ada kode yang mengirim data; ini lapisan pertahanan yang hilang. Saran: batasi `fetch` dan `XMLHttpRequest` ke asal sendiri di `scripts/bundled-files.js`.
- [ ] [S23][minor] app/js/store.js:2 — Semua proyek GitHub Pages di `madsyair.github.io` berbagi asal, sehingga halaman lain di akun itu dapat membaca data yang tersimpan. Bukti: halaman `/lain/` membaca 12 kolom dari IndexedDB `simpulsem`. Saran: pakai domain sendiri atau akun khusus, atau tulis batas ini di README.
- [ ] [S24][minor] desktop/main.cjs:49 — "Tidak ada akses internet" tidak sepenuhnya benar. Bukti: pada setiap profil baru yang diuji, Electron mencoba `redirector.gvt1.com` (dugaan: kamus pemeriksa ejaan); percobaan itu hilang pada satu kali uji dengan `session.defaultSession.setSpellCheckerEnabled(false)`. Bukan data pengguna. Saran: tambahkan baris itu.
- [ ] [S25][minor] .github/workflows/desktop.yaml:25-33 — Hanya paket Windows yang diuji sebelum dirilis; macOS dan Linux langsung diunggah. Tag juga tidak dicocokkan dengan versi, yang ditulis di empat tempat (DESCRIPTION, package.json, analysis.R:47, CITATION.cff). Saran: jalankan `desktop.test.mjs` di macOS dan Linux (xvfb), dan gagalkan bila tag dan versi berbeda.
- [ ] [S26][minor] R/webapp.R:107 — Skrip R memasang versi terbaru dari GitHub, bukan versi yang menghasilkan laporan. ADR-004 menyatakan perubahan ukuran potongan mengubah hasil. Saran: `install_github("madsyair/simpulsem@v0.2.0")` dari `ENGINE_VERSION`, dan buat tagnya pada setiap rilis.

## Pertanyaan dan jawaban

1. Berapa sebenarnya yang diunduh pengguna baru dan pengguna lama? Lebih dari yang ditulis: S19.
2. Apakah subjalur `/simpulsem/` bekerja? Bertahan: aplikasi, service worker, dan pekerja dimuat dari subjalur; muat ulang hanya 1 permintaan.
3. Apa yang terjadi bila rilis baru aktif saat halaman lama terbuka? Halaman lama mulai menerima `engine.R` baru tanpa pemberitahuan, tetapi sumber mesin sudah tersimpan di memori dan perhitungan selesai. Bertahan untuk perubahan mesin; pergantian versi WebR tidak diuji.
4. Apakah memori pekerja aman? Bertahan: 6 pekerja memakai 791–862 MB dan tidak tumbuh terus pada tiga kali 5.000 sampel berturut-turut; 1 pekerja 321 MB.
5. Apa yang terjadi bila aplikasi desktop dibuka dua kali? Pekerjaan di jendela kedua hilang: S18.
6. Apakah "data tidak keluar" ditegakkan atau hanya kebiasaan kode? Di halaman ditegakkan, di pekerja peramban tidak: S22.
7. Apakah paket yang diterima pengguna memenuhi lisensinya? Belum: S20.

Putusan: CHANGES-REQUESTED

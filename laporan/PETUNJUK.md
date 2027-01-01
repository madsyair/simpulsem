# Petunjuk penulisan laporan SimpulSEM

Pembaca: dosen dan mahasiswa statistika/komputasi yang ingin memahami, memeriksa, atau melanjutkan aplikasi. Alur laporan mengikuti DSRM (Peffers dkk., 2007). Bahasa Indonesia baku (EYD V), istilah teknis yang padanannya belum umum tetap Inggris dan miring pada penyebutan pertama; istilah mengikuti `harness/glossary.md`.

## Aturan isi (diperiksa agen lain)
1. **Angka hasil tidak diketik.** Semua angka hasil hitungan diambil dari `h` (`laporan/data/hasil.rds`, dibuat `hitung.R`) lewat kode inline `` `r ang(...)` `` atau tabel dari chunk. Alat bantu ada di `siapkan.R`: `h`, `t1` (= `h$utama$tables`), `ang()`, `persen()`, `tabel()`, `kode()`. Bila perlu angka yang belum ada di `h`, tulis permintaannya di laporan akhir Anda; jangan mengarang.
2. **Kode tidak diketik ulang.** Pakai chunk `#| results: asis` berisi `kode("R/file.R", "nama_fungsi")` atau dengan `baris = a:b` untuk potongan. Pilih bagian terpenting (paling banyak sekitar 30 baris per potongan); jelaskan baris pentingnya.
3. **Setiap rumus** mendefinisikan semua lambang, diberi label `{#eq-...}`, dan menyebut sumber dengan sitasi `@kunci`. Kunci yang boleh dipakai: peffers2007, hevner2004, lohmoller1989, wold1982, tenenhaus2005, hair2022, hair2021r, hair2019, smartpls4, cronbach1951, dijkstra2015a (MISQ, PLSc), dijkstra2015b (CSDA), fornell1981, henseler2015 (HTMT), henseler2014 (SRMR), hubentler1999, efron1993, efron1987, shmueli2016, shmueli2019, henselerchin2010, becker2018, aiken1991, becker2012, sarstedt2019, henseler2016 (MICOM), chindibbern2010, henseler2009, sarstedt2011, phipson2010, ringle2016 (IPMA), zhao2010, cohen1988, lecuyer2002, seminr, csem, rcore, webr, haas2017, quarto, eberl2005, vmodel, kock2015, ramsey1969, sarstedt2020, joanes1998, rosseel2012, hwang2004. Jangan memakai kunci lain.
4. Tulis apa yang benar-benar dilakukan kode. Baca kodenya; bila naskah harness berbeda dari kode, kode yang benar, dan laporkan perbedaannya.
5. Jujur tentang batas. Jangan menulis "terbukti" untuk hal yang hanya didukung simulasi. SmartPLS tidak pernah dijalankan langsung; pembandingnya angka terbit.

## Bentuk
- Judul bab `# Judul {#sec-kunci}`; subbab `##`, `###`. Rujukan silang: `@sec-`, `@fig-`, `@tbl-`, `@eq-`. Kunci bab: sec-pendahuluan, sec-metode, sec-kebutuhan, sec-teori-dasar, sec-teori-lanjut, sec-perancangan, sec-modularitas, sec-data-editor, sec-pembahasan, sec-evaluasi, sec-penutup, sec-lampiran. Hanya rujuk label yang Anda buat sendiri atau kunci bab di atas.
- Algoritma: `::: {.algoritma #alg-kunci judul="..."}` berisi **Masukan**, **Keluaran**, lalu daftar langkah bernomor. Rujuk dengan `[Algoritma](#alg-kunci)` (nomor otomatis).
- Gambar TikZ tanpa ekstensi, screenshot `layar/` dengan `.png`: `![Judul.](gambar/nama){#fig-nama width=90%}`. Tersedia di `gambar/`: dsrm, arsitektur, arsitektur-rencana, lapisan, riwayat, pipeline, algoritma-pls, bertahap, paralel, micom, agen (sumber TikZ `.tex`). Screenshot di `layar/`: 01-data, 02-model, 03-pengaturan, 04-kanvas-hasil, 05-ringkasan, 06-ipma, 07-kelompok, 08-kanvas-moderasi, 09-slopes, 10-pengukuran, 11-selisih, 12-isi-data, 13-variabel, 14-balik-skor, 15-periksa, 16-riwayat, 17-asumsi.
- Tabel dari chunk: `#| label: tbl-kunci` dan `#| tbl-cap: "..."`, isi `tabel(data, kolom = c(...))`. Paling banyak 7 kolom sempit. Tabel tangan boleh untuk teks: `: Judul {#tbl-kunci}`.
- Jangan memakai HTML, LaTeX mentah, atau lebar kolom tetap: naskah yang sama menjadi PDF dan Word.
- Daftar berbutir hanya bila isinya memang daftar; penjelasan ditulis dalam paragraf.

## Pola per teori (bab 4 dan 5)
Untuk setiap F-xx: (a) untuk apa dan kapan dipakai; (b) rumus dan lambangnya; (c) algoritma; (d) potongan kode dan penjelasannya, termasuk keputusan yang berbeda dari buku; (e) output pada data reputasi perusahaan (seminr `corp_rep_data`, n = `h$n`) dan cara membacanya; (f) bukti kebenaran: uji dan pembandingnya; (g) batas.

## Cara memeriksa sendiri
Render bab Anda saja: buat `laporan/uji-<bab>.qmd` berisi YAML ringkas (`format: {pdf: {pdf-engine: xelatex, latex-auto-install: false, include-in-header: gaya-laporan.tex}, docx: default}`, `lang: id`, `filters: [algoritma.lua]`, `bibliography: pustaka.bib` bila sudah ada isinya), chunk `source("siapkan.R")`, lalu include babnya; `quarto render`. Lihat halaman PDF-nya (pdftoppm) lalu hapus file ujinya. Jalankan pemeriksa EYD: `python3 /root/.claude/skills/synced/6fc7330b-18f7-4abc-91a7-2e04124b2de1_c449fae5-350c-4456-bf50-b15f1d74795b/eyd/scripts/periksa.py <file>`. Jangan mengubah file selain bab Anda.

## Gaya (permintaan pemilik proyek, 2027-01-01)

1. **Menyusun rancangan tulisan: gaya Sokratik.** Sebelum menulis, susun kerangka bab di `laporan/kerangka/<bab>.md` sebagai rangkaian pertanyaan: pertanyaan utama bab, lalu untuk setiap subbab: apa yang ditanyakan pembaca, anggapan apa yang harus diuji, contoh apa yang akan membantahnya, bukti apa yang menjawabnya, dan pertanyaan lanjutan yang mengantar ke subbab berikutnya. Setiap subbab naskah harus menjawab satu pertanyaan kerangka. Pertanyaan tetap tinggal di kerangka; naskah tidak dipenuhi kalimat tanya.
2. **Menulis: gaya menjelaskan Feynman.** Jelaskan kepada pembaca cerdas yang baru pertama kali mendengarnya. Urutannya: gagasan dalam bahasa sehari-hari; contoh kecil dengan angka bulat yang dapat dihitung tangan (boleh diketik karena contoh, sebut "misalnya"); baru rumus; lalu apa arti setiap bagian rumus dan mengapa bentuknya begitu; lalu apa yang terjadi bila syaratnya dilanggar. Bila suatu kalimat hanya mengulang istilah, ganti dengan penjelasan. Akui yang belum diketahui. Analogi secukupnya: satu per konsep, tidak menggantikan rumus, dan batas analoginya disebut bila dapat menyesatkan. Tetap ragam ilmiah, tanpa sapaan "Anda" atau gurauan.
3. **Memeriksa: gaya Sokratik.** Setiap temuan ditulis sebagai pertanyaan, jawaban hasil percobaan, lalu kesimpulan.

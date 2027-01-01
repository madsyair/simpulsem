# Kerangka Sokratik: Perancangan

**Pertanyaan utama bab:** Bagaimana data kuesioner berubah menjadi laporan tanpa pernah meninggalkan komputer pengguna?

## Arsitektur {#sec-arsitektur}

- **Yang ditanyakan pembaca:** Di mana perhitungan terjadi?
- **Anggapan yang diuji:** Aplikasi web pasti memerlukan server hitung.
- **Contoh yang akan membantah:** Perhitungan yang gagal ketika internet diputus.
- **Bukti yang menjawab:** `engine.js`, `webapp.R`, uji luring di `e2e`.
- **Pertanyaan lanjutan:** Mengapa memilih bentuk ini, dan apa biayanya?

## Keputusan rancangan {#sec-keputusan}

- **Yang ditanyakan pembaca:** Apa yang dikorbankan oleh setiap keputusan?
- **Anggapan yang diuji:** R dasar cukup untuk semua rumus.
- **Contoh yang akan membantah:** Rumus yang hanya dapat dihitung package terkompilasi.
- **Bukti yang menjawab:** ADR-001 sampai ADR-008; `DESCRIPTION`.
- **Pertanyaan lanjutan:** Bagaimana bagian-bagian itu bekerja berurutan?

## Pipeline analisis {#sec-pipeline}

- **Yang ditanyakan pembaca:** Fungsi mana mengerjakan apa?
- **Anggapan yang diuji:** Angka yang keluar selalu boleh ditafsirkan.
- **Contoh yang akan membantah:** Korelasi konstruk di atas 1 pada PLSc.
- **Bukti yang menjawab:** `is_usable()`, `is_sound()`, tabel tahap.
- **Pertanyaan lanjutan:** Apakah datanya sendiri terbaca dengan benar?

## Pembacaan data {#sec-baca-data}

- **Yang ditanyakan pembaca:** Berapa arti `1.500`?
- **Anggapan yang diuji:** Arti sebuah sel dapat ditentukan dari sel itu saja.
- **Contoh yang akan membantah:** `1.500` di file yang juga memuat `0.5`.
- **Bukti yang menjawab:** `dots_mark_thousands()`, `test-data.R`.
- **Pertanyaan lanjutan:** Setelah data benar, apakah modelnya sah?

## Pemeriksaan model {#sec-validasi-model}

- **Yang ditanyakan pembaca:** Mengapa jalur tertentu ditolak?
- **Anggapan yang diuji:** Setiap gambar panah adalah model yang dapat dihitung.
- **Contoh yang akan membantah:** A → B → C → A.
- **Bukti yang menjawab:** `causal_order()`, `pathProblem()`, `test-model.R`.
- **Pertanyaan lanjutan:** Bagaimana menghitung ribuan ulangan dengan cepat?

## Komputasi paralel dan reprodusibilitas {#sec-paralel}

- **Yang ditanyakan pembaca:** Apakah hasil berubah bila komputernya berbeda?
- **Anggapan yang diuji:** Hasil tidak bergantung pada banyaknya pekerja.
- **Contoh yang akan membantah:** Interval satu inti dan dua inti yang berbeda.
- **Bukti yang menjawab:** `with_stream()`, `run_job()`, uji identik satu dan dua inti, uji pekerja mati.
- **Pertanyaan lanjutan:** Bagaimana pengguna memerintah semua ini tanpa tersesat?

## Rancangan antarmuka {#sec-antarmuka}

- **Yang ditanyakan pembaca:** Apa yang harus dilakukan sekarang?
- **Anggapan yang diuji:** Selalu ada tepat satu langkah berikutnya.
- **Contoh yang akan membantah:** Keadaan tanpa panduan, atau hasil lama yang tampak baru.
- **Bukti yang menjawab:** `renderGuide()`, `signature()`, `commit()`.
- **Pertanyaan lanjutan:** Apa yang tersimpan ketika aplikasi ditutup?

## Struktur project file {#sec-project}

- **Yang ditanyakan pembaca:** Apa isi file yang disimpan?
- **Anggapan yang diuji:** File project dapat dipercaya.
- **Contoh yang akan membantah:** File yang disunting sehingga jalurnya berputar.
- **Bukti yang menjawab:** `validModel()`, uji proyek rusak.
- **Pertanyaan lanjutan:** Dapatkah aplikasi dipakai tanpa internet?

## Pemakaian luring dan versi desktop {#sec-desktop}

- **Yang ditanyakan pembaca:** Apakah versi desktop memberi angka yang sama?
- **Anggapan yang diuji:** Tidak ada kode statistik khusus desktop.
- **Contoh yang akan membantah:** Fungsi hitung di `desktop/main.cjs`.
- **Bukti yang menjawab:** `main.cjs`, `sw.template.js`.
- **Pertanyaan lanjutan:** Apakah data dapat bocor keluar?

## Keamanan dan privasi {#sec-keamanan}

- **Yang ditanyakan pembaca:** Ke mana data dapat pergi?
- **Anggapan yang diuji:** CSP halaman berlaku juga bagi pekerja.
- **Contoh yang akan membantah:** Temuan S22: permintaan pekerja lolos ke alamat luar.
- **Bukti yang menjawab:** `index.html`, `bundled-files.js`, tinjauan S22.
- **Pertanyaan lanjutan:** Bagaimana kode sebanyak ini tetap dapat diubah? (bab berikutnya)

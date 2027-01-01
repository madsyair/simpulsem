# Kerangka Sokratik: Kebutuhan dan Tujuan Solusi

**Pertanyaan utama bab:** Apa yang harus dipenuhi aplikasi sebelum layak menggantikan SmartPLS untuk pekerjaan dasar?

## Pengguna dan konteks {#sec-pengguna}

- **Yang ditanyakan pembaca:** Siapa yang duduk di depan aplikasi, dan data seperti apa yang dibawanya?
- **Anggapan yang diuji:** Datanya angka dan bersih.
- **Contoh yang akan membantah:** Jawaban "Sangat setuju", kode -99, judul kolom berupa kalimat.
- **Bukti yang menjawab:** reviews/pemula-1.md, reviews/gui-alur.md.
- **Pertanyaan lanjutan:** Kemampuan apa yang dituntut keadaan itu?

## Kebutuhan fungsional {#sec-fr}

- **Yang ditanyakan pembaca:** Apa yang harus dapat dilakukan aplikasi, dan bagaimana mengetahui bahwa itu sudah tercapai?
- **Anggapan yang diuji:** Setiap kebutuhan dapat diuji.
- **Contoh yang akan membantah:** Kebutuhan "mudah dipakai" tanpa kriteria.
- **Bukti yang menjawab:** 01-requirements.md; test-architecture.R untuk FR-020.
- **Pertanyaan lanjutan:** Cukupkah bila semua fitur ada, tetapi lambat atau membocorkan data?

## Kebutuhan nonfungsional {#sec-nfr}

- **Yang ditanyakan pembaca:** Dalam batas apa fitur itu harus bekerja?
- **Anggapan yang diuji:** Menghapus server hitung tidak menimbulkan biaya.
- **Contoh yang akan membantah:** Unduhan pertama yang besar; laptop bermemori kecil.
- **Bukti yang menjawab:** ADR-002, ADR-003; h$waktu_bootstrap; engine.js.
- **Pertanyaan lanjutan:** Data seperti apa yang dapat diterima?

## Kebutuhan data {#sec-data}

- **Yang ditanyakan pembaca:** Apakah data saya dapat dipakai?
- **Anggapan yang diuji:** Data yang dapat dihitung berarti cukup.
- **Contoh yang akan membantah:** Sepuluh responden: dapat dihitung, belum tentu layak disimpulkan.
- **Bukti yang menjawab:** Pemeriksaan di R/data.R dan app/js/data-view.js.
- **Pertanyaan lanjutan:** Perangkat apa yang diperlukan?

## Perangkat {#sec-perangkat}

- **Yang ditanyakan pembaca:** Apa yang harus dipasang pengguna dan pengembang?
- **Anggapan yang diuji:** Versi di dokumen sama dengan versi yang dipakai.
- **Contoh yang akan membantah:** Versi di package.json atau DESCRIPTION yang berbeda.
- **Bukti yang menjawab:** DESCRIPTION, package.json, .github/workflows/.
- **Pertanyaan lanjutan:** Apakah semua kebutuhan menjawab rumusan masalah?

## Pemetaan {#sec-pemetaan}

- **Yang ditanyakan pembaca:** Adakah kebutuhan yang tidak berguna bagi pertanyaan mana pun?
- **Anggapan yang diuji:** Setiap FR dan NFR muncul di tabel.
- **Contoh yang akan membantah:** Nomor yang hilang dari tabel.
- **Bukti yang menjawab:** Tabel pemetaan.
- **Pertanyaan lanjutan:** Teori apa yang mendasari perhitungannya? (bab berikutnya)

# Kerangka Sokratik: Demonstrasi dan Pembahasan

**Pertanyaan utama bab:** Apa yang benar-benar dapat disimpulkan dari satu analisis lengkap, dan apa yang tidak?

## Kasus {#sec-kasus}

- **Yang ditanyakan pembaca:** Mengapa data ini?
- **Anggapan yang diuji:** Contoh terbitan cukup mewakili pekerjaan nyata.
- **Contoh yang akan membantah:** Data tanpa missing value dan tanpa masalah.
- **Bukti yang menjawab:** `corp_rep_data`; kode −99; prediktor berkorelasi.
- **Pertanyaan lanjutan:** Jalur kode mana yang dilewati?

## Alur kode utama {#sec-alur-kode}

- **Yang ditanyakan pembaca:** Apa yang terjadi setelah Hitung ditekan?
- **Anggapan yang diuji:** Browser dan R menjalankan langkah yang sama.
- **Contoh yang akan membantah:** Angka kanvas yang berbeda dari tabel R.
- **Bukti yang menjawab:** `run_analysis()`, `web_*()`, `test-webapp.R`.
- **Pertanyaan lanjutan:** Bagaimana langkahnya bagi pengguna?

## Langkah 1 sampai 4: data, model, pengaturan, ringkasan {#sec-langkah-data}

- **Yang ditanyakan pembaca:** Apa yang dilakukan pengguna, dan apa jawab aplikasi?
- **Anggapan yang diuji:** Aplikasi menemukan kesalahan data sebelum menghitung.
- **Contoh yang akan membantah:** −99 yang lolos sebagai jawaban.
- **Bukti yang menjawab:** Screenshot 01 sampai 05; `h$utama$sample`.
- **Pertanyaan lanjutan:** Apakah konstruknya terukur?

## Langkah 5: pengukuran {#sec-langkah-pengukuran}

- **Yang ditanyakan pembaca:** Apakah pertanyaan kuesioner mengukur konsepnya?
- **Anggapan yang diuji:** Weight yang tidak signifikan berarti indikator buruk.
- **Contoh yang akan membantah:** Indikator dengan weight tidak jelas, tetapi loading di atas 0,50.
- **Bukti yang menjawab:** Tabel reliabilitas, HTMT, dan weight.
- **Pertanyaan lanjutan:** Bagaimana hubungan antarkonstruk?

## Langkah 6 dan 7: struktural dan mediasi {#sec-langkah-struktural}

- **Yang ditanyakan pembaca:** Hubungan mana yang didukung data?
- **Anggapan yang diuji:** Signifikan sama dengan penting.
- **Contoh yang akan membantah:** COMP → CUSA.
- **Bukti yang menjawab:** Interval, f², PLSc.
- **Pertanyaan lanjutan:** Apakah model juga memprediksi?

## Langkah 8 sampai 10: prediksi, kelompok, IPMA {#sec-langkah-prediksi}

- **Yang ditanyakan pembaca:** Apakah hasilnya berlaku bagi orang lain dan bagi setiap kelompok?
- **Anggapan yang diuji:** Label otomatis dapat dibaca tanpa angkanya.
- **Contoh yang akan membantah:** Label CUSA; dua uji kelompok yang tidak sepakat; QUAL yang hilang dari peta.
- **Bukti yang menjawab:** PLSpredict, MICOM, permutation test, MGA, IPMA.
- **Pertanyaan lanjutan:** Bagaimana bila hubungannya bergantung pada keadaan?

## Langkah 11 dan 12: moderasi dan higher-order construct {#sec-langkah-moderasi}

- **Yang ditanyakan pembaca:** Apakah model yang lebih rumit lebih baik?
- **Anggapan yang diuji:** Semua jalur signifikan berarti model lebih baik.
- **Contoh yang akan membantah:** R² CUSL pada model REPU.
- **Bukti yang menjawab:** `h$moderasi`, `h$higher`.
- **Pertanyaan lanjutan:** Dapatkah orang lain mengulangnya?

## Langkah 13 dan pembahasan {#sec-bahas-demo}

- **Yang ditanyakan pembaca:** Apa yang belum ditunjukkan?
- **Anggapan yang diuji:** Demonstrasi pengembang cukup sebagai bukti kemudahan.
- **Contoh yang akan membantah:** Mahasiswa yang gagal menyelesaikannya sendiri.
- **Bukti yang menjawab:** Belum ada; dinyatakan sebagai batas.
- **Pertanyaan lanjutan:** Seberapa benar angkanya? (bab evaluasi)

# Kerangka Sokratik: Metode Pengembangan

**Pertanyaan utama bab:** Bagaimana seseorang dapat percaya pada aplikasi statistik yang dibuat dengan bantuan agen?

## Enam aktivitas DSRM {#sec-dsrm}

- **Yang ditanyakan pembaca:** Mengapa memakai metode penelitian untuk membuat aplikasi?
- **Anggapan yang diuji:** Artefak dapat dinilai seperti hasil penelitian: dari kegunaan dan ketelitiannya.
- **Contoh yang akan membantah:** Aplikasi yang selesai dibuat, tetapi tidak menyelesaikan masalah awalnya.
- **Bukti yang menjawab:** Artefak setiap aktivitas di repositori.
- **Pertanyaan lanjutan:** Apakah alur itu cukup dijalani sekali?

## Tiga iterasi {#sec-iterasi}

- **Yang ditanyakan pembaca:** Apa yang berubah karena evaluasi?
- **Anggapan yang diuji:** Evaluasi berpengaruh nyata pada rancangan.
- **Contoh yang akan membantah:** Tiga versi yang hanya menambah fitur.
- **Bukti yang menjawab:** ADR-003, ADR-006, ADR-007; STATE.md; NEWS.md.
- **Pertanyaan lanjutan:** Bagaimana setiap versi diperiksa?

## V-Model {#sec-vmodel}

- **Yang ditanyakan pembaca:** Uji mana yang memeriksa keputusan mana?
- **Anggapan yang diuji:** Setiap tingkat rancangan punya uji pasangannya.
- **Contoh yang akan membantah:** Kesalahan yang disisipkan dan lolos semua uji.
- **Bukti yang menjawab:** Nama uji; hasil uji mutasi A4 (15 dari 19, lalu 14 dari 31 lolos).
- **Pertanyaan lanjutan:** Siapa yang memutuskan bahwa pekerjaan selesai?

## Harness engineering {#sec-harness}

- **Yang ditanyakan pembaca:** Apa arti "selesai"?
- **Anggapan yang diuji:** Semua gerbang lolos sebelum rilis.
- **Contoh yang akan membantah:** gate-report.md: G2, G4, G6, dan G8 gagal menjelang 0.1.
- **Bukti yang menjawab:** gates.json, gate-report.md, alur kerja GitHub.
- **Pertanyaan lanjutan:** Apa yang terjadi bila gerbang gagal?

## Loop engineering {#sec-loop}

- **Yang ditanyakan pembaca:** Kapan perbaikan berhenti?
- **Anggapan yang diuji:** Putaran selalu berakhir dengan semua temuan tertutup.
- **Contoh yang akan membantah:** Versi 0.1 menghabiskan tiga putaran dan putusannya masih meminta perubahan.
- **Bukti yang menjawab:** 06-review.md; aturan 4 di agents/README.md.
- **Pertanyaan lanjutan:** Siapa yang memeriksa di setiap putaran?

## Agen penulis dan pemeriksa {#sec-agen}

- **Yang ditanyakan pembaca:** Mengapa pemeriksaan oleh agen dapat dipercaya?
- **Anggapan yang diuji:** Agen dengan bahan berbeda membuat kesalahan berbeda.
- **Contoh yang akan membantah:** Dua agen sejenis yang salah dengan cara sama.
- **Bukti yang menjawab:** Pembagian bahan di agents/README.md; VIF negatif (M1); pengakuan sumber yang tidak dibuka di T-11 dan T-12.
- **Pertanyaan lanjutan:** Bila agen tidak cukup, bukti apa yang dipakai?

## Cara keberhasilan diukur {#sec-ukuran}

- **Yang ditanyakan pembaca:** Kapan proyek ini boleh disebut berhasil?
- **Anggapan yang diuji:** Selisih nol adalah ukuran yang tepat untuk semua angka.
- **Contoh yang akan membantah:** Interval bootstrap dari sampel acak yang berbeda, dan angka terbit yang dibulatkan.
- **Bukti yang menjawab:** Toleransi di tests/testthat; hitung.R.
- **Pertanyaan lanjutan:** Apa saja kebutuhan yang diukur itu?

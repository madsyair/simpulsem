# Kerangka Sokratik: Pendahuluan

**Pertanyaan utama bab:** Mengapa perlu aplikasi PLS-SEM baru bila sudah ada SmartPLS dan paket R?

## Latar belakang {#sec-latar}

- **Yang ditanyakan pembaca:** Apa yang sebenarnya sulit: metodenya, alatnya, atau cara membaca hasilnya?
- **Anggapan yang diuji:** Alat yang ada belum memenuhi keempat hal sekaligus: kode terbuka, tanpa skrip, ringan bagi server, hasil dijelaskan.
- **Contoh yang akan membantah:** Satu alat open source bergrafis, tanpa server, dan menjelaskan hasil dalam bahasa Indonesia. PLS Studio paling dekat; di mana kurangnya?
- **Bukti yang menjawab:** ADR-001 sampai ADR-003; temuan S5, S10, dan S14 di reviews/se-1.md; temuan M6 di reviews/sempls-1.md.
- **Pertanyaan lanjutan:** Bila keempat persoalan itu nyata, pertanyaan apa yang harus dijawab proyek ini?

## Rumusan masalah {#sec-rumusan}

- **Yang ditanyakan pembaca:** Apa persisnya yang dijawab laporan ini?
- **Anggapan yang diuji:** Setiap pertanyaan dapat dijawab dengan bukti, bukan pendapat.
- **Contoh yang akan membantah:** Pertanyaan seperti "apakah aplikasinya bagus?", yang tidak punya ukuran.
- **Bukti yang menjawab:** Ukuran di @sec-ukuran; pemetaan di @sec-pemetaan.
- **Pertanyaan lanjutan:** Apa yang harus dihasilkan agar tiap pertanyaan terjawab?

## Tujuan {#sec-tujuan}

- **Yang ditanyakan pembaca:** Hasil apa yang menjawab setiap pertanyaan?
- **Anggapan yang diuji:** Satu tujuan untuk satu pertanyaan.
- **Contoh yang akan membantah:** Tujuan tanpa bab yang mengerjakannya.
- **Bukti yang menjawab:** Rujukan bab pada setiap butir.
- **Pertanyaan lanjutan:** Apa yang tidak dijanjikan?

## Batasan {#sec-batasan}

- **Yang ditanyakan pembaca:** Di mana hasil laporan ini tidak berlaku?
- **Anggapan yang diuji:** Cocok dengan angka terbit berarti cocok dengan SmartPLS; penilaian agen pemula mewakili mahasiswa.
- **Contoh yang akan membantah:** Model yang angkanya belum pernah diterbitkan; mahasiswa yang tetap bingung.
- **Bukti yang menjawab:** Bagian "Di luar cakupan" di 01-requirements.md; tidak ada catatan uji pakai dengan manusia.
- **Pertanyaan lanjutan:** Dengan batas itu, siapa yang masih terbantu?

## Manfaat {#sec-manfaat}

- **Yang ditanyakan pembaca:** Siapa yang terbantu, dan dalam hal apa?
- **Anggapan yang diuji:** Setiap manfaat berasal dari fitur yang ada.
- **Contoh yang akan membantah:** Manfaat yang bergantung pada fitur 0.4.
- **Bukti yang menjawab:** FR-011, FR-012, NFR-003, folder harness/.
- **Pertanyaan lanjutan:** Bagaimana membaca laporan ini?

## Sistematika {#sec-sistematika}

- **Yang ditanyakan pembaca:** Di bab mana jawaban setiap pertanyaan?
- **Anggapan yang diuji:** Urutan DSRM cocok dengan urutan membaca.
- **Contoh yang akan membantah:** Bab yang tidak menjawab pertanyaan mana pun.
- **Bukti yang menjawab:** Daftar bab di laporan.qmd.
- **Pertanyaan lanjutan:** Bagaimana pekerjaannya dilakukan?

# Kerangka Sokratik: Evaluasi

**Pertanyaan utama bab:** Apa yang membuat angka aplikasi ini layak dipercaya, dan sampai di mana kepercayaan itu berlaku?

## Cara menilai {#sec-ev-cara}

- **Yang ditanyakan pembaca:** Mengapa perlu lebih dari satu pembanding?
- **Anggapan yang diuji:** Satu pembanding yang cocok sudah cukup.
- **Contoh yang akan membantah:** Dua program yang menyalin kekeliruan yang sama.
- **Bukti yang menjawab:** Lima jenis bukti dan kelemahan masing-masing.
- **Pertanyaan lanjutan:** Apakah angkanya sama dengan yang sudah terbit?

## Angka terbit {#sec-ev-terbit}

- **Yang ditanyakan pembaca:** Samakah hasilnya dengan SmartPLS 4 dan artikel MICOM?
- **Anggapan yang diuji:** Semua angka harus sama persis.
- **Contoh yang akan membantah:** Interval bootstrap dan RMSE PLSpredict: sama-sama benar, tetapi tidak sama persis.
- **Bukti yang menjawab:** h$banding; test-published.R; percobaan koreksi bias dan sel kosong.
- **Pertanyaan lanjutan:** Bagaimana dengan model yang angkanya tidak pernah terbit?

## Paket dan program lain {#sec-ev-paket}

- **Yang ditanyakan pembaca:** Apa yang terjadi bila model yang sama dihitung program tim lain?
- **Anggapan yang diuji:** cSEM dan seminr memakai definisi yang sama untuk semua ukuran.
- **Contoh yang akan membantah:** f2 yang definisinya berbeda; p value bootstrap MGA di cSEM.
- **Bukti yang menjawab:** h$banding$csem; test-estimate.R; test-reference.R.
- **Pertanyaan lanjutan:** Cocok dengan program lain belum berarti ujinya jujur; seberapa sering uji itu salah menolak?

## Ramalan teori {#sec-ev-taraf}

- **Yang ditanyakan pembaca:** Bila tidak ada perbedaan, seberapa sering aplikasi menemukannya?
- **Anggapan yang diuji:** Taraf nominal 5% berlaku pada semua ukuran kelompok.
- **Contoh yang akan membantah:** Kelompok 160 lawan 40.
- **Bukti yang menjawab:** Simulasi agen 2c di reviews/putaran-v0.3.md.
- **Pertanyaan lanjutan:** Siapa yang menjaga agar semua ini tetap benar setelah kode berubah?

## Pengujian otomatis {#sec-ev-uji}

- **Yang ditanyakan pembaca:** Apa yang dijaga uji, dan apa yang tidak?
- **Anggapan yang diuji:** Banyak uji berarti aman.
- **Contoh yang akan membantah:** Uji mutasi: 14 dari 31 kerusakan lolos.
- **Bukti yang menjawab:** Jumlah uji dari berkas; hasil menjalankannya.
- **Pertanyaan lanjutan:** Benar, tetapi apakah cukup cepat?

## Kinerja {#sec-ev-kinerja}

- **Yang ditanyakan pembaca:** Berapa lama pengguna menunggu?
- **Anggapan yang diuji:** Waktu di R sama dengan waktu di browser.
- **Contoh yang akan membantah:** Browser lambat, kelompok menambah pekerjaan.
- **Bukti yang menjawab:** h$waktu_*, waktu$*.
- **Pertanyaan lanjutan:** Apa yang ditemukan pemeriksa yang berusaha menjatuhkannya?

## Tinjauan agen {#sec-ev-tinjauan}

- **Yang ditanyakan pembaca:** Apa yang gagal, dan apa yang dipelajari?
- **Anggapan yang diuji:** Perbaikan selalu membuat keadaan lebih baik.
- **Contoh yang akan membantah:** Perbaikan tanda konstruk pada putaran 1 menaikkan galat tipe I pada putaran 2.
- **Bukti yang menjawab:** reviews/*.
- **Pertanyaan lanjutan:** Jadi, kebutuhan mana yang terpenuhi?

## Pemenuhan kebutuhan {#sec-ev-kebutuhan}

- **Yang ditanyakan pembaca:** Kebutuhan mana yang belum punya bukti penuh?
- **Anggapan yang diuji:** Uji lulus berarti kebutuhan terpenuhi.
- **Contoh yang akan membantah:** FR-015: mudah dipakai menurut siapa?
- **Bukti yang menjawab:** Nama uji per FR; kriteria penerimaan.
- **Pertanyaan lanjutan:** Apa yang masih dapat membuat kesimpulan ini salah?

## Ancaman {#sec-ev-ancaman}

- **Yang ditanyakan pembaca:** Apa yang belum diuji?
- **Anggapan yang diuji:** Yang tidak disebut berarti aman.
- **Contoh yang akan membantah:** Safari, mahasiswa sungguhan, SmartPLS langsung.
- **Bukti yang menjawab:** Daftar yang belum dikerjakan.
- **Pertanyaan lanjutan:** Apa kesimpulan yang masih boleh ditarik? (@sec-penutup)

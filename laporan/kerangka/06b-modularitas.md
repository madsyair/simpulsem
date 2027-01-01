# Kerangka Sokratik: Arsitektur Keseluruhan dan Modularitas

**Pertanyaan utama bab:** Ketika satu analisis ditambahkan, berapa banyak bagian lain yang harus ikut berubah?

## Apa gunanya modul {#sec-gagasan-modul}

- **Yang ditanyakan pembaca:** Mengapa kode tidak ditulis di satu file saja?
- **Anggapan yang diuji:** Membagi file sama dengan membuat modul.
- **Contoh yang akan membantah:** Tiga puluh file yang semuanya saling memanggil.
- **Bukti yang menjawab:** Hitungan sambungan 8 analisis kali 3 keluaran.
- **Pertanyaan lanjutan:** Siapa boleh memanggil siapa?

## Tujuh lapisan, satu arah {#sec-lapisan}

- **Yang ditanyakan pembaca:** Bagaimana file disusun?
- **Anggapan yang diuji:** Arah ketergantungan dapat dijaga.
- **Contoh yang akan membantah:** Satu file hitung yang memanggil modul penilaian.
- **Bukti yang menjawab:** `h$modular$lapisan`, gambar/lapisan.
- **Pertanyaan lanjutan:** Dengan alat apa lapisan modul disambungkan?

## Kontrak, registri, dan satu sumber {#sec-kontrak-modul}

- **Yang ditanyakan pembaca:** Apa yang harus disediakan sebuah modul?
- **Anggapan yang diuji:** Layar tidak perlu mengenal nama analisis.
- **Contoh yang akan membantah:** `report.js` yang menyebut `ipma` dan `slopes`.
- **Bukti yang menjawab:** `R/modules.R`, `R/registry.R`, `R/thresholds.R`.
- **Pertanyaan lanjutan:** Apakah janji itu terpenuhi pada analisis sungguhan?

## Jejak satu analisis: IPMA {#sec-jejak-ipma}

- **Yang ditanyakan pembaca:** File apa saja yang disentuh untuk menambah IPMA?
- **Anggapan yang diuji:** Cukup satu modul dan satu baris.
- **Contoh yang akan membantah:** File lama yang ikut berubah.
- **Bukti yang menjawab:** Semua file yang menyebut `ipma`.
- **Pertanyaan lanjutan:** Bagaimana dengan keseluruhan kode?

## Modularitas yang diukur {#sec-ukur-modular}

- **Yang ditanyakan pembaca:** Apakah ini kenyataan atau niat?
- **Anggapan yang diuji:** Kode sudah modular sejak kontrak dibuat.
- **Contoh yang akan membantah:** Tujuh pemakaian ke atas dan putaran 18 file (ADR-008).
- **Bukti yang menjawab:** `h$modular`; `test-architecture.R`.
- **Pertanyaan lanjutan:** Apa yang tidak terlihat oleh uji itu?

## Yang belum modular {#sec-belum-modular}

- **Yang ditanyakan pembaca:** Di mana kontraknya masih bocor?
- **Anggapan yang diuji:** Modul tidak saling mengenal.
- **Contoh yang akan membantah:** `interpret.R` yang memanggil modul tertentu dengan namanya.
- **Bukti yang menjawab:** Daftar di `harness/rancangan/arsitektur.md`; penelusuran pemakaian.
- **Pertanyaan lanjutan:** Apa rencana untuk menutupnya?

## Rencana sampai versi 1.0 {#sec-rencana-arsitektur}

- **Yang ditanyakan pembaca:** Seperti apa arsitektur akhirnya?
- **Anggapan yang diuji:** Kontrak yang lebih luas selalu lebih baik.
- **Contoh yang akan membantah:** Analisis baru di 0.5 yang tetap mengubah lebih dari satu file di luar modulnya.
- **Bukti yang menjawab:** Belum ada; ini rencana beserta ukuran kegagalannya.
- **Pertanyaan lanjutan:** Apa langkah pertamanya?

## Langkah pertama: editor data 0.4 {#sec-rancangan-data}

- **Yang ditanyakan pembaca:** Mengapa tidak cukup Excel?
- **Anggapan yang diuji:** Mengubah data di dalam aplikasi aman bagi kejujuran hasil.
- **Contoh yang akan membantah:** Responden dihapus sampai hasil menjadi signifikan, tanpa jejak.
- **Bukti yang menjawab:** Rancangan riwayat langkah; belum ada kode.
- **Pertanyaan lanjutan:** Apakah aplikasi yang ada sudah dapat dipakai? (bab demonstrasi)

# Rencana arsitektur keseluruhan

Status: lapisan dan kontrak modul 1 **sudah ada** (0.3). Selebihnya **rencana**.

## 1. Keadaan sekarang (0.3)

*Pembaruan 0.4: lapisan dataset, kontrak alat persiapan, dan uji arsitektur JavaScript sudah ada.*

Dua program, satu jembatan. Antarmuka JavaScript (25 berkas, tanpa putaran ketergantungan) dan engine R (7 lapisan, tanpa putaran). Modul analisis mendaftarkan tabel, isi, status, dan temuannya; layar, laporan, dan CSV mengikutinya.

Yang belum modular:

| Hal | Sekarang | Akibat saat menambah analisis |
|---|---|---|
| Pengaturan | `settings.js`, `index.html`, dan `settings.R` masing-masing memuat daftarnya | Tiga tempat diubah |
| Pekerjaan paralel | `JOB_KINDS`, `run_job()`, dan `web_result()` mengenal setiap jenis | Tiga fungsi diubah |
| Grafik | `report.js` mengenal grafik setiap analisis | Satu berkas JavaScript baru dan satu pendaftaran |
| Penyiapan data | Membaca, mengodekan, dan memeriksa tercampur di `data.R` dan `data-view.js` | Alat baru menyentuh keduanya |

## 2. Tujuan (1.0)

Empat jenis modul, masing-masing satu kontrak dan satu daftar:

1. **Pembaca data** (`reader`): `key`, `accepts(file)`, `read(file)` menjadi dataset dengan metadata. Sekarang CSV dan Excel; rencana SPSS.
2. **Alat penyiapan data** (`tool`): `key`, `group`, `applies()`, `form()`, `apply()`, `sentence()`, `rcode()`. Rencana 0.4.
3. **Analisis** (`analysis`, kontrak 2): kontrak sekarang ditambah `settings()` (kontrolnya dibuat otomatis di layar), `jobs()` dan `summarise()` untuk perhitungan paralel, `requires` (misalnya perlu solusi yang layak, tidak untuk PLSc), dan `charts()` berupa data grafik yang digambar komponen umum.
4. **Keluaran** (`exporter`): laporan HTML, CSV, R script, codebook; rencana Word.

Inti yang tidak berubah: lapisan hitung (algoritma, estimasi, bootstrap), pembagi pekerjaan, dan keadaan aplikasi.

## 3. Aturan yang dijaga

- Ketergantungan hanya ke bawah; modul tidak saling memanggil. Diuji otomatis (`test-architecture.R`; untuk JavaScript ditambahkan pada 0.4).
- Ambang dan kalimat penilaian hanya di R; antarmuka hanya menampilkan.
- Setiap modul membawa rumus (F-xx), uji pembanding, dan teks dua bahasanya sendiri.
- Modul dimuat dari aplikasi saja, bukan dari internet, supaya data tetap di perangkat. Modul pihak ketiga masuk lewat pull request.

## 4. Tahapan

| Versi | Perubahan arsitektur | Fitur |
|---|---|---|
| 0.4 | Lapisan dataset dan riwayat; kontrak `tool`; uji arsitektur JavaScript | Editor data, metadata, menu Siapkan data |
| 0.5 | Kontrak metode (ADR-010) dan `reader`; PLS menjadi metode pertama; satu modul seretan (ADR-011) | Drag and drop, SPSS, gabung file |
| 0.5.1 | Tidak ada kontrak baru | NCA, Gaussian copula (ADR-012), redundancy analysis, CVPAT (ADR-013) |
| 0.5.2 | Kelompok menjadi daftar, bukan sepasang | Tiga kelompok atau lebih, PLSc dengan interaksi dan higher-order construct, three-way interaction (ADR-013) |
| 0.6 | Metode kedua membuktikan kontraknya; `charts()` umum | GSCA |
| 0.6.1 | Tidak ada kontrak baru | CTA-PLS (ADR-013) |
| 0.7 | Keluarga berbasis faktor; kontrak `exporter` | CB-SEM dengan lavaan |
| 0.8 | Tidak ada kontrak baru | FIMIX, POS (ADR-012, ADR-013) |
| 1.0 | Semua kontrak dibekukan dan didokumentasikan; panduan menulis modul | Perbaikan dari uji pakai di kampus |

Urutan ini dipilih supaya setiap perubahan arsitektur langsung dipakai oleh fitur nyata pada versi yang sama.

## 5. Pertanyaan pemeriksa

1. Apa buktinya kontrak 2 perlu? Hitung berkas yang disentuh ketika menambah IPMA pada 0.3, lalu ulangi pada analisis berikutnya.
2. Kapan modularitas merugikan? Kontrak yang terlalu umum lebih sulit dibaca daripada satu `switch`; `charts()` ditunda sampai ada grafik keempat.
3. Apa yang akan membantah rencana ini? Bila analisis baru pada 0.5 tetap mengubah lebih dari satu berkas di luar modulnya (selain daftar), kontraknya gagal dan ditinjau lagi.

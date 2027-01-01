# Agen verifikasi teori sampai output

Diminta pengguna pada 2027-01-01. Berlaku untuk setiap rumus atau metode baru (F-xx), sebelum rilis.

| Agen | Tugas | Masukan | Keluaran | Tidak boleh melihat |
|---|---|---|---|---|
| 1a Literatur | Landasan teori dari sumber primer, rumus, asumsi, syarat pakai, perbedaan antarsumber | Daftar metode | `harness/theory/T-xx.md` | kode, 02-math |
| 1b Algoritma | Menurunkan algoritma langkah demi langkah dari teori: masukan, keluaran, kasus tepi, invarian | T-xx | `harness/theory/A-xx.md` | kode, 02-math |
| 1c Coder | Menulis implementasi dari algoritma saja | A-xx | `tests/reference/` | kode engine, 02-math |
| 2a Kode vs algoritma | Mencocokkan engine dengan A-xx langkah demi langkah, dan angkanya dengan hasil 1c | A-xx, 1c, `R/` | temuan | percakapan perancang |
| 2b Kode vs teori | Mencocokkan engine dan kalimat tafsirnya dengan T-xx | T-xx, `R/` | temuan | A-xx, percakapan perancang |
| 2c Output vs teori | Mencocokkan keluaran dengan ramalan teori: nilai populasi, sifat batas, taraf uji, contoh terbit | T-xx, aplikasi | temuan | isi `R/` |
| 2d Kode vs rancangan | Mencocokkan kode R dan JavaScript dengan kebutuhan, rancangan, ADR, dan rencana uji; menandai yang dirancang tetapi tidak ada, dan yang ada tetapi tidak dirancang | `harness/01`, `03`, `04`, `adr/`, kode | temuan | percakapan perancang |
| 2e Istilah | Ketepatan dan konsistensi istilah di layar, laporan, manual, dan pesan, dalam dua bahasa; dibandingkan dengan literatur dan SmartPLS | teks aplikasi, T-xx, `harness/glossary.md` | temuan dan pembaruan glosarium | |

Aturan:
1. Setiap agen memakai pertanyaan Sokratik: apa buktinya, apa asumsinya, apa contoh yang akan membantahnya.
2. Perbedaan angka antara engine dan hasil 1c selalu ditelusuri sampai sebabnya jelas; tidak boleh ditutup dengan melonggarkan toleransi.
3. Bila sumber berbeda pendapat, 1a mencatat semuanya dan pilihan akhirnya ditulis di F-xx.
4. Loop: perbaiki lalu ulangi 2a sampai 2e, paling banyak enam putaran (permintaan pengguna, 2027-01-01). Bila setelah putaran keenam masih ada blocker atau major, hasilnya diberi PERINGATAN yang menyebut setiap temuan yang belum lolos, di laporan akhir kepada pengguna dan di berkas tinjauan.

## Agen laporan

| Agen | Tugas | Gaya |
|---|---|---|
| Perancang tulisan | Kerangka setiap bab sebagai rangkaian pertanyaan (`laporan/kerangka/`) | Sokratik |
| Penulis | Menjawab pertanyaan kerangka: gagasan, contoh kecil, rumus, arti, batas | Menjelaskan ala Feynman |
| Pemeriksa tulisan vs kode (juga meninjau kode), vs hasil, vs teori, bahasa | Bekerja tanpa melihat percakapan penulis; aturan putaran sama dengan di atas | Sokratik |

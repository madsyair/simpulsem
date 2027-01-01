# Tinjauan 0.3, putaran 1

Lima agen pemeriksa (2a sampai 2e) bekerja terpisah pada salinan beku. Agen 1c menulis implementasi pembanding dari algoritma saja. Semua temuan blocker dan major diperbaiki disertai uji.

| Agen | Putusan | Temuan | Tindakan |
|---|---|---|---|
| 2e Istilah | perbaiki | IS-1 sampai IS-18 | istilah diseragamkan, `glossary.md` |
| 2d Kode vs rancangan | perbaiki | KR-1 sampai KR-11 | diperbaiki beserta rancangannya |
| 2b Kode vs teori | perbaiki | TE-1 sampai TE-10, antara lain arah konstruk yang tidak stabil dinyatakan setara, angka hilang dari kalimat temuan, prioritas IPMA untuk hubungan negatif | diperbaiki, uji di `test-groups.R` |
| 2a Kode vs algoritma | lolos bersyarat | AL-1 (major) bootstrap kelompok yang gagal atau berbalik arah tidak dilaporkan; AL-2 sampai AL-8 (minor) | AL-1, 3, 4, 5, 6, 8 diperbaiki; AL-2 dan AL-7 dicatat sebagai batas di F-13 dan F-14 |
| 2c Output vs teori | belum lolos | OU-1 (major) selisih jalur ditahan tanpa penjelasan; OU-2, OU-3 (minor) | diperbaiki: jalur dinilai dari pengukuran tiap kelompok, penahanan selalu dijelaskan, uji yang kurang peka diberi peringatan, pesan mengikuti bahasa |

Ditemukan saat menulis laporan: PLSpredict memakai fold yang tidak konvergen; perbedaan yang hanya ditemukan bootstrap MGA tidak disebut; teks kemajuan menyebut permutasi sebagai bootstrapping; ketergantungan antarlapisan engine dua arah (ADR-008). Semuanya diperbaiki.

Angka: taraf uji 4,0% sampai 5,1% untuk MICOM dan permutation test pada nominal 5%; bootstrap MGA 3,6% (100/100) dan 8,5% (160/40). Selisih terhadap implementasi pembanding paling besar 4e-7 untuk statistik dan nol untuk p value permutasi.

# Putaran 2

Pemeriksa independen membandingkan engine sebelum dan sesudah penataan lapisan pada lima model dan dua bahasa: hasil hitung sama, kecuali p value langkah 3 MICOM yang memang diubah (AL-5).

| Temuan | Tingkat | Tindakan |
|---|---|---|
| P2-1 bila hanya data gabungan yang tidak layak, temuan kelompok hilang atau kalimatnya salah | major | kelayakan kelompok dan gabungan dicatat terpisah, temuan kelompok selalu tampil; uji ditambahkan |
| P2-2 p dua ekor tidak pernah mencapai taraf uji bila sampelnya terlalu sedikit | minor | dinyatakan belum diuji beserta jumlah sampel yang diperlukan |
| P2-3 batas c disebut untuk konstruk yang salah | minor | batas ditulis per konstruk |
| P2-4 interval kelompok yang berhasil ikut hilang | minor | dikosongkan hanya pada kelompok yang gagal |
| P2-5, P2-6 uji arsitektur dapat ditipu dan tidak berjalan di CI | minor | nama fungsi dalam teks dan `simpulsem::` ikut diperiksa; langkah CI ditambahkan |

# Putaran 3

Putusan: **LOLOS**. P2-1 sampai P2-6 tertutup dan hasil hitung tidak berubah. Dua temuan minor baru diperbaiki: saran jumlah sampel kini menyebut permutasi yang dibuang (P3-1), dan uji arsitektur memeriksa semua teks di dalam `do.call()` dan sejenisnya (P3-2).

# Laporan pengembangan, putaran 1

Empat pemeriksa memeriksa naskah terhadap kode (sekaligus meninjau kode), hasil, teori, dan bahasa serta tata letak.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| K1 IPMA yang ditahan membuat seluruh hasil gagal tampil di browser (`rows_of(NULL)`) | blocker | diperbaiki, uji jembatan ditambahkan |
| K2 nomor baris di pesan CSV dan Excel meleset bila ada baris kosong; K3 setting tanpa nama diterima diam-diam; K4 komentar usang | minor | diperbaiki, uji ditambahkan |
| Kode: T1, T2 uraian uji arsitektur dan `interpret_pls()` usang | major | ditulis ulang |
| Teori: alasan pencerminan pada bootstrap MGA keliru | major | ditulis ulang: mencerminkan kemencengan, tidak mengoreksi bias |
| Hasil: status putaran 3, klaim sisa selisih interval, jumlah temuan berat | major | diperbaiki |
| Bahasa: kolom tabel Word pecah, tanpa nomor halaman dan daftar isi, screenshot kecil, istilah bercampur, sumber ambang f² | major | diperbaiki; lebar kolom, daftar, dan nomor halaman dibuat `rapikan_docx.py` |

# Laporan pengembangan, putaran 2

Kode **LOLOS**: K1, K3, K4 dan CSV pada K2 tertutup. Naskah belum lolos karena isi satu halaman PDF keluar dari kertas, panah hilang di Tabel 4.7, dan tabel tinjauan belum memuat blocker K1. Ketiganya diperbaiki, begitu pula nomor baris Excel yang melompati baris kosong. Gerbang `laporan/periksa.py` kini memeriksa isi yang keluar dari halaman.

# Laporan pengembangan, putaran 3

Putusan: **LOLOS**, tanpa blocker atau major terbuka. Sisa kosmetik: Tabel 11.2 tercantum dua kali di Daftar Tabel PDF, dan satu nama fungsi menjorok sedikit ke margin (hlm. 66).

# 01 — Kebutuhan SimpulSEM v0.2

Pengguna: mahasiswa dan dosen yang belum tentu bisa R. Tujuan: pengganti SmartPLS untuk pekerjaan PLS-SEM dasar, dipakai jangka panjang di kampus.

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| FR-001 | Membaca CSV Indonesia dan Inggris | AC-FR-001.1 pemisah dan desimal dikenali; kolom teks dilaporkan |
| FR-002 | Menggambar model di kanvas | AC-FR-002.1 konstruk, jalur, putaran ditolak dengan alasan; bisa dengan papan ketik |
| FR-003 | Estimasi PLS (path, factor, centroid; Mode A dan B) (F-01, F-02) | AC-FR-003.1 cocok dengan nilai terbitan sampai 3 desimal |
| FR-004 | PLS konsisten (F-05) | AC-FR-004.1 cocok dengan cSEM < 1e-8 |
| FR-005 | Mutu pengukuran: alfa, rho_A, rho_C, AVE, HTMT, Fornell-Larcker, VIF (F-03, F-04) | AC-FR-005.1 cocok dengan seminr |
| FR-006 | Mutu struktural: R2, f2, VIF, pengaruh total dan tidak langsung, SRMR (F-02, F-08) | AC-FR-006.1 total = langsung + tidak langsung |
| FR-007 | Bootstrap persentil (F-06) | AC-FR-007.1 dapat diulang; galat baku sesuai teori |
| FR-008 | PLSpredict (F-07) | AC-FR-008.1 tanpa kebocoran data uji |
| FR-009 | Pemeriksaan silang dengan cSEM | AC-FR-009.1 otomatis di uji rilis; skrip R unduhan mengulangnya pada data pengguna |
| FR-010 | Penilaian dalam bahasa sehari-hari | AC-FR-010.1 ambang bersumber; tidak menyatakan sebab-akibat |
| FR-011 | Laporan HTML, CSV, dan skrip R | AC-FR-011.1 skrip menghasilkan tabel yang sama |
| FR-012 | Berjalan penuh di peramban lewat WebAssembly, tanpa server hitung (permintaan pengguna) | AC-FR-012.1 hasil sama dengan R; uji peramban lulus; berjalan luring |
| FR-013 | Berjalan di desktop (permintaan pengguna) | AC-FR-013.1 dapat diinstal sebagai PWA dan sebagai program mandiri; pekerjaan tersimpan |
| FR-014 | Komputasi paralel (permintaan pengguna) | AC-FR-014.1 hasil identik berapa pun intinya |
| FR-015 | GUI interaktif dan mudah (permintaan pengguna) | AC-FR-015.1 selalu ada satu langkah berikutnya; semua hapus bisa diurungkan; bisa dengan papan ketik |
| FR-016 | Dwibahasa, bawaan Inggris; istilah teknis yang padanannya belum umum memakai istilah asli (permintaan pengguna) | AC-FR-016.1 kedua bahasa memberi putusan sama dan tidak tercampur; ganti bahasa tanpa menghitung ulang |
| FR-017 | Moderasi dan quadratic effect (F-09) | AC-FR-017.1 sama dengan `lm()` pada skor; dibuat dari jalur di kanvas; simple slopes dalam tabel dan grafik |
| FR-018 | Higher-order construct reflektif dan formatif (F-10) | AC-FR-018.1 cocok dengan seminr two-stage < 1e-5; jalur komponen dipindahkan otomatis |
| FR-019 | Membaca Excel (.xlsx) dan menyimpan diagram sebagai PNG | AC-FR-019.1 sheet pertama terbaca termasuk tanggal dan sel kosong; PNG valid |
| FR-020 | Modular (permintaan pengguna) | AC-FR-020.1 tabel baru cukup satu modul; project format 1 tetap terbuka |
| FR-021 | Membandingkan dua kelompok: MICOM, permutation test, bootstrap MGA (F-11, F-12, F-13) | AC-FR-021.1 statistik MICOM sama dengan cSEM < 1e-4; kolom kelompok berupa teks atau angka; jalur yang tidak setara ditandai dan tidak ditafsirkan |
| FR-022 | IPMA (F-14) | AC-FR-022.1 sama dengan `cSEM::doIPMA()` < 1e-5; peta per konstruk tujuan di layar dan laporan |
| FR-023 | Menampilkan seluruh data, termasuk kolom teks | AC-FR-023.1 10.000 x 200 tergulir < 100 ms per gambar; kolom dan baris sama dengan file |
| FR-024 | Mengetik dan mengubah data | AC-FR-024.1 tabel baru dari kosong; tempel blok; isi yang tidak sesuai tipe ditolak dengan alasan; dapat diurungkan |
| FR-025 | Metadata, tipe, dan struktur | AC-FR-025.1 semua atribut tersimpan dan masuk codebook; ganti nama tidak merusak model |
| FR-026 | Menu Siapkan data | AC-FR-026.1 setiap alat punya pratinjau; hasil JavaScript = R |
| FR-027 | Riwayat yang dapat diulang | AC-FR-027.1 skrip unduhan memberi tabel yang sama |
| FR-028 | Pemeriksaan data (F-15, F-16, F-18) | AC-FR-028.1 menemukan kesalahan yang ditanam; diam pada data bersih |
| FR-029 | Format file sendiri `.simpul` dan `.simpuldata` (permintaan pengguna) | AC-FR-029.1 dibuka kembali utuh; yang rusak ditolak; format 1 sampai 3 tetap terbuka |
| FR-030 | Laporan Quarto dan R Markdown (permintaan pengguna) | AC-FR-030.1 dirender ke HTML, Word, dan PDF dari paket unduhan |
| FR-031 | Pemeriksaan asumsi (permintaan pengguna; F-15, F-19, F-20) | AC-FR-031.1 membedakan yang diuji, yang bukan syarat, dan yang tidak dapat diuji dari data |
| FR-032 | Kontrak metode: menambah metode estimasi tidak mengubah modul analisis (ADR-010) | AC-FR-032.1 metode tiruan kedua berjalan lewat kontrak; AC-FR-032.2 angka PLS identik dengan 0.4.0 |
| FR-033 | IPMA dengan skala jawaban per kolom | AC-FR-033.1 sama dengan perhitungan tangan; kolom tanpa skala disebut namanya |
| FR-034 | Membaca file SPSS (.sav, .zsav) beserta label, kode missing, dan tingkat pengukuran | AC-FR-034.1 sama dengan pyreadstat pada file contoh |
| FR-035 | Menggabung file: menambah responden atau menambah kolom menurut ID | AC-FR-035.1 R = JavaScript; ID ganda dan ID tanpa pasangan disebutkan sebelum diterapkan |
| FR-036 | Drag and drop untuk model, kolom, dan langkah (ADR-011) | AC-FR-036.1 model dari tetikus, papan ketik, dan sentuhan sama persis |
| FR-037 | NCA: effect size, uji permutasi, bottleneck table, dan grafik (F-21) | AC-FR-037.1 sama dengan package NCA; AC-FR-037.2 hasil tidak bergantung pada banyaknya inti |
| FR-038 | cIPMA: IPMA dan NCA dalam satu peta, sasaran dapat diubah | AC-FR-038.1 persentase di bawah tingkat yang diperlukan sama dengan hitungan langsung |
| FR-039 | Gaussian copula untuk setiap jalur yang memenuhi syarat (F-22) | AC-FR-039.1 koefisien asli tidak berubah; AC-FR-039.2 jalur yang dilewati disebut beserta sebabnya |
| FR-040 | Redundancy analysis dari pertanyaan global (F-23) | AC-FR-040.1 sama dengan `lm()` dan cSEM |
| FR-041 | CVPAT terhadap dua pembanding, dan antara dua model di R (F-24) | AC-FR-041.1 sama dengan `t.test()` berpasangan |
| FR-042 | Index of moderated mediation dan efek bersyarat (F-25) | AC-FR-042.1 sama dengan contoh terbit; rute tanpa satu index dijelaskan |
| FR-043 | Membandingkan model dengan BIC dan Akaike weight (F-26) | AC-FR-043.1 sama dengan angka terbit; model yang tidak sebanding ditolak dengan alasan |
| FR-044 | Tiga sampai lima kelompok (F-27) | AC-FR-044.1 p permutation setiap pasangan sama dengan perbandingan dua kelompok; taraf uji menyeluruh diperiksa dengan simulasi |
| FR-045 | Interaksi tiga arah (F-28) | AC-FR-045.1 sama dengan `lm()` atas skor dan implementasi pembanding; suku orde rendah selalu ada |
| FR-046 | PLSc untuk interaksi dan higher-order construct (F-29) | AC-FR-046.1 memulihkan nilai populasi; galat tipe I 3 sampai 7% |
| FR-047 | CVPAT antara model di aplikasi (F-24) | AC-FR-047.1 sama dengan `compare_predictions()`; kedua cara memprediksi ditampilkan bila ada mediator |
| NFR-004 | Kolom identitas tidak ikut ke laporan, skrip, dan data yang dibagikan | AC-NFR-004.1 diuji pada paket unduhan |
| NFR-005 | Tabel dapat dipakai dengan papan ketik | AC-NFR-005.1 diuji di browser |
| NFR-001 | Bootstrap 5.000 model 8 konstruk < 60 detik | AC-NFR-001.1 diukur |
| NFR-002 | Data tidak keluar dari perangkat pengguna | AC-NFR-002.1 kebijakan CSP dan uji luring |
| NFR-003 | Beban server tidak bertambah dengan banyaknya analisis | AC-NFR-003.1 server hanya membagikan berkas statis |

Di luar cakupan v0.5: PLSc untuk interaksi dan higher-order construct, interaksi tiga arah, membandingkan tiga kelompok atau lebih sekaligus, membandingkan dua model dengan CVPAT di aplikasi, FIMIX/POS, CTA, GSCA, CB-SEM, login pengguna.

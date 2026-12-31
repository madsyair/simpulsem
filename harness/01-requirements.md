# 01 — Kebutuhan JalurPLS v0.1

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
| FR-009 | Pemeriksaan silang otomatis dengan cSEM | AC-FR-009.1 perbedaan terdeteksi dan ditampilkan |
| FR-010 | Penilaian dalam bahasa sehari-hari | AC-FR-010.1 ambang bersumber; tidak menyatakan sebab-akibat |
| FR-011 | Laporan HTML, CSV, dan skrip R | AC-FR-011.1 skrip menghasilkan tabel yang sama |
| FR-012 | Aplikasi web lokal/server | AC-FR-012.1 uji peramban lulus |
| FR-013 | Berjalan di desktop (permintaan pengguna 2026-12-31) | AC-FR-013.1 satu klik membuka jendela; proses berhenti setelah jendela ditutup |
| NFR-001 | Bootstrap 5.000 model 8 konstruk < 60 detik | AC-NFR-001.1 diukur |
| NFR-002 | Data tidak ditulis ke cakram server secara menetap; permintaan lintas situs ditolak | AC-NFR-002.1 uji token |
| NFR-003 | Banyak pengguna tidak saling menghambat | AC-NFR-003.1 antrean dan proses terpisah |

Di luar cakupan v0.1: moderasi, konstruk orde tinggi, MGA/MICOM, IPMA, NCA, FIMIX/POS, CTA, CVPAT, analisis redundansi, login pengguna.

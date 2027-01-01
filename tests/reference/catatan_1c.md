# Catatan 1c: bagian algoritma yang kurang jelas dan tafsir yang dipakai

Sumber: hanya A-11 sampai A-14. T-11..T-14 dan acuan_1b tidak dibuka.

## Perubahan dari keputusan pengguna (A-13)
1. "Pasangan seri dihitung setengah" diterapkan pada P_12, P_21, dan p2: P_12 = 1 − G − seri/2, P_21 = G + seri/2. Usul A-13 §Pendapat hanya mengubah p2 dan membiarkan P_12 versi 2009. p2 sama pada kedua tafsir; P_12/P_21 berbeda bila ada seri. Versi 2009 tetap dilaporkan di `P_12_2009`, `P_21_2009`. Akibatnya invarian langkah 7 menjadi P_12 + P_21 = 1, dan contoh tangan menjadi 0,2222; 0,7778; p2 = 0,4444. **A-13 perlu diperbarui.**

## Kontrak pls (A-11)
2. Rumus path weighting scheme tidak ditulis. Dipakai: pendahulu = koefisien regresi berganda, penerus = korelasi. Cocok dengan seminr dan cSEM.
3. Weight awal tidak disebut: semua 1. Batas iterasi tidak disebut: 5000. Kriteria henti 1e-12, lebih ketat daripada syarat < 1e-10.
4. "sd = 0 (relatif 1e-10)" tidak menyebut relatif terhadap apa: sd ≤ 1e-10 · max|x|. Singular: rank QR dengan tol 1e-10.
5. "N_g > banyak prediktor terbesar": blok Mode B ikut dihitung sebagai prediktor; n < 3 atau pelanggaran menjadi `pls_gagal`.
6. Interaksi/higher-order tidak dapat dikenali dari `model`. Yang ditolak hanya indikator yang dipakai di lebih dari satu blok.

## A-11 MICOM
7. "Lolos ⇔ d di dalam CI (tertutup) ⇔ p > alfa" tidak tepat bila d seri dengan batas CI dan berselisih karena pembulatan, sebab p memakai TOL sedangkan CI tidak. Keputusan diambil dari p; ekuivalen dengan CI yang dilebarkan TOL.
8. R ≥ 39 hanya cukup untuk L3 pada alfa ≥ 0,05. Untuk alfa lebih kecil k2 = 0 dan indeks CI tidak ada: hasilnya NA, "tidak dapat diputuskan". Syarat umum: R ≥ 2/alfa − 1.
9. L1 belum dijawab: status tetap dihitung dari L2/L3 dengan peringatan "bersyarat pada L1".
10. Kelompok 1 = level factor pertama atau nilai terkecil menurut sort().

## A-12
11. Daerah penerimaan hanya didefinisikan untuk uji dua sisi; pada uji satu sisi isinya NA.
12. Nomor baris pada `perm` mengacu pada data yang sudah disusun per kelompok. A-12 tidak menyebutnya secara eksplisit.

## A-13
13. Cara membuat substream tidak ditentukan: dua seed turunan dari seed utama. Angka per seed tidak akan sama dengan implementasi lain; bandingkan dengan indeks yang sama.
14. ref_mga hanya menerima draws, sehingga b1, b2, d, F, dan balik berasal dari `ref_bootstrap()`.
15. Tampilan untuk P = 1 tidak diatur; yang ditulis sebagai batas hanya nilai 0.

## A-14
16. Antarmuka ref_ipma(data, model, limits) tidak memuat sasaran. Ditambah `target = NULL`: dipakai satu-satunya konstruk endogen tanpa penerus; bila tidak tunggal, berhenti.
17. Hanya kuadran "prioritas" yang diberi nama; tiga lainnya diberi nama deskriptif.

## Belum diuji
Contoh skrip (contoh 2 di A-11, A-12, A-13 dan contoh 3 di A-14) memerlukan data.csv, perm.csv, boot*.csv di acuan_1b, yang dilarang dibuka. Pihak lain dapat menjalankannya lewat argumen `perm =` dan `indeks =`.

## Tiga pertanyaan Sokratik (percobaan di uji_referensi.R)
1. *Apakah pls() sungguh path weighting scheme, bukan sekadar konsisten dengan dirinya?* Ya pada model uji: beda weight maksimum dengan seminr 2,3e-14 (Mode A) dan 1,5e-13 (Mode B); dengan cSEM 2,2e-16 (Mode A).
2. *Bila H0 benar, apakah uji menolak sekitar 5%?* 400 ulangan, n = 40/20, R = 39: L2 0,050; L3a 0,035; L3b 0,052; jalur 0,032 (galat baku sekitar 0,011). Konsisten dengan 5%, tetapi 400 ulangan tidak dapat menangkap penyimpangan kecil. Taraf bootstrap MGA tidak disimulasikan.
3. *Apakah weight awal atau urutan baris menggeser hasil melebihi TOL?* Tidak: maksimum 4,7e-13 dan 4,4e-16 pada 200 subsampel (weight awal acak positif).

Uji mutasi: 11 kesalahan disisipkan. Semula 9 tertangkap; dua yang lolos (inner weight pendahulu memakai korelasi, orientasi dihapus) ditutup dengan dua uji baru, lalu keduanya tertangkap.

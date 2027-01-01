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

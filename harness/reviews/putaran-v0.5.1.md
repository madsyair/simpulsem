# Tinjauan 0.5.1

Dua pemeriksa independen dengan salinan kode sendiri dan gaya tanya Sokratik. Batasnya enam putaran.

## Kode dan teori, putaran 1 (2027-01-01): CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Bila tidak ada jalur yang layak diperiksa copula, seluruh hasil gagal tampil (85 dari 100 data normal) | blocker | Diperbaiki, dengan uji dengan dan tanpa bootstrap |
| Copula menandai 12 sampai 28% jalur tanpa endogenitas bila skor memuat kesalahan pengukuran, sedangkan aplikasi menyebut koefisien terkoreksi "better guide" | major | Catatan, temuan, dan bantuan ditulis ulang sebagai peringatan; simulasi masuk F-22 dan laporan |
| Artikel asal cIPMA salah dirujuk | major | Dirujuk ke JRCS 78, 103723; tutorial disebut terpisah |
| 8 minor: sasaran yang tersembunyi menahan perhitungan, kalimat CVPAT bertentangan, redundancy tanpa angka, sampel kecil, urutan konstruk, n untuk power, tahun Stephens, sumber 2sCOPE | minor | Diperbaiki; naskah lengkap 2sCOPE belum dibaca dan dinyatakan demikian |

## Antarmuka dan bahasa, putaran 1: CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Satu temuan berkata redundancy analysis belum tersedia, temuan berikutnya menampilkan hasilnya | major | Kalimatnya mengikuti ada tidaknya pertanyaan global |
| cIPMA dan NCA tetap menandai syarat walaupun pengukurannya tidak layak | major | Tabel, grafik, dan catatan menunggu model pengukuran diperbaiki |
| 9 minor: pemberitahuan ganti file, fokus Tab, kalimat copula, tingkat untuk konstruk yang tidak harus ada, desimal persen, kalimat bertumpuk, istilah, gambar manual, grafik di paket Quarto | minor | Diperbaiki |

## Kode, putaran 2: CHANGES-REQUESTED

Kode tertutup semua. Satu major di laporan: simulasi skor tiga butir belum dihitung, dan penjelasannya hanya menyebut kesalahan pengukuran. Jawaban yang menumpuk di ujung skala saja sudah menimbulkan tanda palsu pada 100% ulangan. Simulasi dijalankan, F-22, laporan, bantuan, dan peringatan di aplikasi dilengkapi.

## Putaran akhir: LOLOS

Antarmuka lolos pada putaran 2 dan kode pada putaran 3. Lima minor yang tersisa diperbaiki sesudahnya tanpa tinjauan ulang, tetapi dengan uji otomatis.

Angka 0.5.0 tetap sama pada 80 kombinasi model, pengaturan, kelompok, dan bahasa.

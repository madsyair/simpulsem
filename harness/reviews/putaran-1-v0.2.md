# Tinjauan 0.2, putaran 1

Tiga pemeriksa independen pada salinan beku (ebf261e dan perbaikan titik jalur). Semua memutuskan CHANGES-REQUESTED.

| ID | Tingkat | Masalah | Tindakan |
|---|---|---|---|
| ST-1, ST-2, JS-2 | blocker | Nama komponen sama dengan nama indikator memberi angka salah | Ditolak di R dan di antarmuka dengan pesan |
| JS-1, GUI-1 | blocker | PNG gagal dan SVG tidak sah bila ada interaksi | Kunci JSON, `data-*` dibuang dari gambar |
| ST-3 | major | PLSpredict bias bila anggota istilah nonlinear endogen | Dipusatkan pada skor prediksi data latih |
| ST-4, ST-5 | major | Mediasi dan main effect bersyarat tidak diberi tahu | Tidak diklasifikasikan; kalimat menyebut "pada rerata" |
| ST-6 | major | Toleransi cSEM longgar untuk weight dan loading | Longgar hanya untuk koefisien dan R² |
| JS-3 | major | Komponen bernama panjang diberi kode P0 | Nama asli |
| JS-4, GUI-6, JS-10 | major | Interaksi dan jalur hilang tanpa pesan | Dipindahkan bila sah; yang tidak disebutkan dengan Undo |
| JS-5 | major | Sheet tersembunyi terbaca | Sheet pertama yang terlihat; namanya disebutkan |
| GUI-2 | major | Papan ketik langsung memilih quadratic effect | Daftar tombol |
| GUI-3, GUI-4, GUI-5, GUI-7 | major | Toolbar saat digulir, layar sempit, letak tanda x², gambar manual | Diperbaiki |
| ST-7 sampai ST-11, JS-6 sampai JS-9, JS-11, GUI-8 sampai GUI-12 | minor | | Diperbaiki |
| JS-12 | minor | Impor melingkar; baris panjang | Impor diperbaiki; batas panjang baris JavaScript belum dipasang |

## Putaran 2 (verifikator independen, f53c816)

Klaim blocker terbukti diperbaiki. Temuan baru: V-1 (major: interaksi di jalur langsung membuat indirect effect disebut bersyarat), V-2 (bahasa diagram laporan), V-3 (mode Hubungkan terbawa ke project lain), V-4 (moderator dua nilai dengan sel kosong), V-5 (toleransi cSEM). Semua diperbaiki; V-1, V-4, dan V-5 disertai uji. Perbaikan putaran 2 dibuktikan oleh uji otomatis, belum ditinjau ulang secara independen.

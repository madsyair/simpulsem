# Tinjauan 0.4

Aturan: paling banyak enam putaran; pemeriksa bekerja di salinan terpisah dengan gaya Sokratik.

## Putaran 1 (2027-01-01): CHANGES-REQUESTED

Tiga pemeriksa independen: kode dan rancangan (1.500 urutan langkah acak dijalankan di JavaScript dan R), statistik dan kejujuran laporan, GUI dan bahasa.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Kolom teks atau ganda tertinggal sebagai indikator; `.simpul` lalu ditolak | blocker | `renames()` memisahkan indikator dan kelompok; model diperiksa sebelum disimpan; kegagalan memulihkan project diberitahukan |
| Identitas bocor lewat ganti nama, salinan (recode, split), langkah yatim, kalimat laporan, dan peran yang ditetapkan setelah menghitung | blocker | Dataset untuk dibagikan disusun dari langkah yang berlaku; salinan mewarisi identitas; paket memakai peran yang berlaku sekarang |
| Responden dapat dipilih tanpa terlihat dengan mematikan, menghapus, atau mengurungkan langkah | blocker | Setiap versi data yang dihitung dicatat terpisah dari undo dan jumlahnya ditulis di laporan; langkah yang dinyalakan atau dimatikan setelah hasil diberi tanda |
| Jumlah responden yang dihapus salah pada casewise deletion | blocker | Dihitung dari riwayat; n di tabel disebut "dipakai" |
| R berbeda dari aplikasi pada angka besar, desimal koma, dan pembulatan di batas saringan | major | `as_words()`, `read_number()`, penjumlahan berurutan; 2.499 urutan acak: 0 beda selain angka di atas 15 digit |
| Mematikan langkah tipe memberi hasil kosong tanpa galat | major | `requireColumns()` memeriksa tipe |
| Hasil usang tidak terdeteksi bila dua kolom tertukar | major | Sidik mengikuti urutan indikator |
| Perbandingan dengan dan tanpa penghapusan hilang diam-diam, tidak ada di Quarto, dan tidak menyebut signifikansi | major | Temuan "tidak dapat dihitung"; ditulis di Quarto; catatannya menyebut batasnya |
| Kode missing value tidak tampak di laporan | major | Ditulis di bagian metode |
| Responden "ganda" sering berbunyi pada kuesioner pendek | major | Menjadi catatan tanpa tombol hapus; peringatan hanya bila ID-nya sama |
| Backtick pada alasan menghentikan rendering | major | Ditulis sebagai entitas |
| GUI: data ketikan menolak nama, kolom yang sudah diperbaiki tetap tidak terpakai, umur ikut diberi skala 1 sampai 5, pesan tertutup dialog, kode P bergeser, butir `_r` tertinggal | major | Semua diperbaiki disertai uji |
| 17 temuan kecil | minor | Diperbaiki, kecuali kolom asal yang dihapus setelah balik skor pada F-16 (dicatat sebagai batas) |

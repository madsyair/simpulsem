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

## Putaran 2 (2027-01-01): CHANGES-REQUESTED

Semua temuan putaran 1 tertutup, kecuali butir GUI 4 (layar sempit) dan 6. Temuan baru:

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Tebakan identitas hilang ketika isi kolom berubah | blocker | Peran dikunci sejak kolom pertama kali dikenali (`lockIdentities()`) |
| Angka 16 digit, misalnya NIK, berubah saat menjadi teks | blocker | Bilangan bulat ditulis utuh di JavaScript dan R; isian yang tidak berubah tidak disimpan |
| Versi data dicatat ketika perhitungan selesai, bukan ketika dimulai | major | Sidik dibuat di awal |
| Pesan kesalahan menutupi tombol pada 360 px | major | Ditulis di dalam formulir |
| Paste dengan judul yang berbeda menjadi responden | major | Satu baris teks di atas angka dikenali sebagai judul |
| Satu salah ketik mengubah tipe kolom kosong tanpa pemberitahuan | major | Diberitahukan; Ringkasan menawarkan tipe Angka begitu semua isinya angka |
| 12 temuan kecil | minor | Diperbaiki |

Sesudah putaran 2 ditambahkan pemeriksaan asumsi (F-15, F-19, F-20), yang ikut ditinjau pada putaran 3.

## Putaran 3 (2027-01-01): CHANGES-REQUESTED

Temuan putaran 2 tertutup, kecuali letak teks galat dan judul campuran pada paste. Uji acak dengan seed baru: 2.997 urutan, 1 beda (pecahan di atas 15 digit). VIF dan RESET sama dengan `lm()` dan `anova()`. Temuan baru:

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Paste `4x, 2, 3, 5` menganggap salah ketik sebagai judul dan menggeser jawaban ke responden lain | major | Judul hanya ditebak bila kolom tujuan masih kosong; selain itu ditolak dengan saran |
| Hubungan yang kuat (R-square sekitar 0,70) disebut kemungkinan common method bias | major | Kalimat temuan dan F-19 menyebut kemungkinan itu |
| Temuan asumsi menyatakan tidak ada hubungan melengkung padahal tidak diuji | major | Hanya konstruk yang diuji yang disebut; yang tidak diuji dikatakan tidak dapat diuji |
| Versi data dihitung ganda setelah `.simpuldata` tanpa identitas dibuka | major | Sidik versi dipisah per kolom; kolom yang tidak ikut dibuang dari sidik |
| Teks galat tertutup bilah tombol; tabel asumsi sulit dibaca pada 360 px; p value 0,000; VIF tak hingga pada sampel sangat kecil; tabel baru tetap tergulir; fokus hilang setelah membuat tabel | minor | Diperbaiki |

## Putaran 4 (2027-01-01): CHANGES-REQUESTED

Temuan putaran 3 tertutup. Uji acak: 2.000 urutan, 0 beda.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Kolom kosong di samping data terisi masih menebak judul saat paste (kedua pemeriksa) | major | Judul hanya ditebak bila seluruh tabel kosong; baris yang dilewati disebut isinya |
| Batas n untuk full collinearity VIF terlalu longgar; paste tanpa teks tercatat; isian tertutup bilah tombol setelah galat | minor | Batas menjadi 3 responden per konstruk; diabaikan; isian digulirkan |

## Putaran 5 (2027-01-01): GUI LOLOS, kode CHANGES-REQUESTED

2.500 tempelan acak di browser: tidak ada jawaban yang bergeser.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Paste mengubah angka tanpa pemberitahuan: 1.500 menjadi 1,5; 04071 menjadi 4071; nomor 16 digit dibulatkan | major | Nomor seperti itu menjadi Teks di kolom kosong dan ditolak di kolom berisi; 1.500 diberi peringatan dengan kedua artinya. Berlaku juga saat mengetik satu sel |
| Data ketikan tampak seperti ratusan suntingan di bagian metode | minor | Disebut sebagai pengisian pertama |
| Baris kosong di akhir blok tempelan dibuang | minor | Dibiarkan: kolom yang disalin utuh dari Excel membawa ribuan baris kosong |

## Putaran 6 (2027-01-01): LOLOS

Tidak ada blocker atau major. 3.000 tempelan acak (tabel terurut, identitas tersamar, tanggal, benar/salah) dan 2.000 urutan langkah acak JavaScript lawan R: satu beda, yaitu tabel tanpa responden yang memang ditolak aplikasi. Saran yang tidak relevan untuk nomor panjang dihapus. Belum diuji pemeriksa: desktop dan dua tab bersamaan.

## Laporan 0.4 (2027-01-01)

Putaran 1: BELUM, 8 major (kutipan kode melewati akhir fungsi, jumlah kebutuhan dan rumus lama, tahap penyiapan data tidak ada di pipeline, angka tanpa sumber, modul yang memerlukan skor konstruk). Putaran 2: BELUM, 2 major (simulasi responden ganda tidak memakai aturan aplikasi; F-18 disebut hanya ada di JavaScript). Semuanya diperbaiki; angka yang tidak dapat dilacak diganti simulasi yang tersimpan di `laporan/hitung.R`. Putaran 3: LOLOS, 3 minor diperbaiki.

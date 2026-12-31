# Rancangan GUI: kanvas, desain visual, aksesibilitas

Bukti: kode `inst/app`, `pemula-1.md` (N), `js-1.md` (J), tangkapan `/tmp/shots`, dan prototipe tata letak yang dijalankan di Chromium, papan 1100x600 (`/tmp/kanvas`: `tata.js`, `index.html`, `shot.cjs`, `*-lama.png`, `*-baru.png`). Interaksi (seret, papan ketik, bilah) baru dirancang, belum dibuat prototipenya. Tidak ada uji dengan pengguna sungguhan.

## Pertanyaan Sokratik

1. **Apa yang ingin dicapai mahasiswa di kanvas?** Bukan menggambar, melainkan memastikan "inikah hipotesis saya?" dan mendapat gambar untuk skripsi. Buktinya N3 (menghitung model yang salah tanpa sadar) dan N11 (gambar tidak layak). Putusan: tidak ada jalur yang boleh tersembunyi; ini didahulukan daripada fitur seret.
2. **Asumsi: menyeret itu mudah. Bagaimana bila salah?** Menyeret sulit di tablet dan mustahil dengan papan ketik; titik oranye berjari-jari 8 px di zoom 0,8 hanya selebar ±13 px. Putusan: setiap seretan punya padanan klik/ketuk dan papan ketik dengan perintah yang sama.
3. **Mengapa pengguna harus ke panel kanan untuk mengganti nama?** Tidak ada alasan selain kemudahan membuat kode. Panel itu juga menyita 270 px, sehingga teks butir pada data contoh tampil ±10 px di layar 1360. Putusan: editor pindah ke objeknya, panel kanan dihapus.
4. **Apakah semua butir perlu selalu tampak?** Tidak saat memeriksa hipotesis. Model 6 konstruk x 10 butir hanya muat pada zoom 0,54 (teks 7 px); tanpa butir muat pada 1,3. Putusan: sakelar Tampilkan butir.
5. **Bila semua angka ditampilkan, siapa yang terbantu?** Tidak ada; label saling menimpa. Putusan: satu angka per unsur, pengguna memilih yang mana.
6. **Bila warna tidak terlihat (buta warna, cetak hitam-putih), apa yang hilang?** Beda reflektif dan formatif: kontras kedua warna isi sekarang hanya 1,09. Tanda pilihan dan fokus oranye 2,13 di kanvas, di bawah 3:1. Putusan: bentuk dan garis membawa arti, warna hanya mempertegas.
7. **Perlukah koefisien berubah langsung saat jalur digambar?** Secara teknis murah, tetapi mengajak pemula mencari model yang angkanya bagus. Putusan: tidak; angka muncul hanya setelah Hitung.
8. **Apa yang bisa dihapus?** Panel kanan, isian "Tambah jalur ke" yang bertindak sendiri (J8), titik oranye pada semua konstruk, "Tampilkan semua" sebagai tombol berteks.

## Keputusan

### 1. Tata letak dan jalur (menutup N3, J9, J14)

| Model | Sekarang | Prototipe |
|---|---|---|
| Mediasi A→B→C, A→C | 1 jalur menembus konstruk | 0 |
| Mediasi berantai, 6 jalur | 3 jalur menembus konstruk, 1 pasang kotak bertumpuk | 0 dan 0 |
| 6 konstruk x 10 butir, 8 jalur | 12 pasang kotak bertumpuk | 0 dan 0 |

- Kolom = jarak terjauh dari konstruk eksogen; konstruk akhir selalu di kolom terakhir. Jarak kolom 280. Jarak baris dari tinggi blok (konstruk + butir) + 44, bukan 210 tetap. Urutan dalam kolom memakai rerata letak tetangga, 6 putaran.
- Butir: kiri untuk konstruk eksogen, kanan untuk konstruk akhir, dan **daftar tegak di bawah** dengan satu batang bercabang untuk konstruk tengah. Kotak 84x24, jarak 30.
- Jalur: lurus bila bebas hambatan. Bila menembus konstruk atau butir lain, pakai kurva Bezier kuadratik; coba simpangan 40, 80, ... ke dua sisi dan ambil yang terkecil yang bebas (jarak aman 14 px). Berlaku juga setelah pengguna menggeser konstruk.
- Waktu perutean 15-47 ms. Karena itu, saat menyeret pakai simpangan terakhir; hitung ulang saat dilepas.
- Belum selesai di prototipe: angka menghindari angka lain, tetapi masih dapat menutupi persilangan jalur; tambahkan pemeriksaan terhadap jalur lain. Lewati batang butir bila konstruk tidak menampilkan butir.
- Rapikan berjalan otomatis hanya saat konstruk dibuat otomatis atau data contoh dibuka. Letak yang sudah digeser pengguna tidak pernah diubah tanpa perintah.
- Bila zoom muat < 0,75, butir otomatis diringkas menjadi teks "10 butir" di konstruk, dengan pesan "Butir diringkas agar muat. Tekan Tampilkan butir untuk melihatnya."

### 2. Bentuk, warna, tipografi

- Konstruk elips 132x76, isi terang, teks gelap: nama tampil utuh sampai 2 baris x 15 huruf, hemat tinta. Lebih panjang: elipsis di kanvas, nama lengkap di bilah dan di keterangan gambar.
- Reflektif: satu garis tepi, panah ke butir. Formatif: **garis tepi ganda**, panah ke konstruk.
- Garis putus-putus hanya untuk satu arti: selang kepercayaan memuat nol. Legenda muncul bersama hasil.
- Font system-ui; di kanvas 13 px, angka 12-13 px; UI 15 px, petunjuk minimal 13 px. Teks tidak lebih kecil dari 11 px di layar kecuali pengguna memperkecil sendiri.

| Peran | Warna | Latar | Kontras |
|---|---|---|---|
| Kanvas | #f4f7f8 | | |
| Teks | #17242d | kanvas | 14,70 |
| Teks redup, garis butir | #52636e | kanvas | 5,79 |
| Reflektif: isi / tepi | #e2eef5 / #14506b | teks di isi / tepi di kanvas | 13,40 / 8,16 |
| Formatif: isi / tepi | #fbf1de / #7a4f0c | teks di isi / tepi di kanvas | 14,12 / 6,61 |
| Pilihan, fokus, pegangan | #b04a00 | kanvas / isi reflektif / putih | 5,10 / 4,65 / 5,49 |
| Baris tabel tersorot | #fdeedd | teks | 13,91 |
| Tepi tombol | #73858f | putih | 3,83 (sekarang 1,46) |
| Status ok / tinjau / masalah | #1c6b3c / #8a5200 / #a32424 | putih | 6,53 / 6,39 / 7,41 |

Kontras dihitung dengan rumus WCAG 2. Pilihan: tepi 4 px + #b04a00. Fokus papan ketik: garis luar terpisah 3 px berjarak 4 px, sehingga beda dari pilihan.

### 3. Butir ke kanvas

- Daftar butir di kiri; klik mencentang, Shift+klik memilih rentang. Seret satu butir membawa semua yang dicentang; label di penunjuk "3 butir".
- Pakai Pointer Events, bukan drag-and-drop HTML5, supaya sentuhan bekerja. Pada sentuhan, seret dimulai dari pegangan di kiri baris agar daftar tetap bisa digulir.
- Lepas di ruang kosong: konstruk baru, kotak nama langsung terbuka. Lepas di konstruk: masuk ke konstruk itu. Butir yang sudah dipakai dapat diseret dari kanvas ke konstruk lain, atau ke daftar untuk melepasnya. Seret konstruk ke daftar tidak menghapus.
- Selama menyeret, tujuan bergaris tebal dan tertulis "Lepas untuk memasukkan ke Kepuasan" atau "Lepas untuk membuat konstruk baru". Esc membatalkan.
- Padanan tanpa seret: tombol "Buat konstruk (3)" dan "Masukkan ke..." di bawah daftar.
- Kanvas kosong tidak kosong: "Seret butir ke sini, atau" [Buat otomatis dari awalan nama].
- Kode butir: kolom bernama > 12 huruf mendapat kode P1, P2, ... sesuai urutan kolom, bisa diubah, teks asli tampil di daftar, saat disorot, dan sebagai tabel keterangan di laporan. Pengelompokan otomatis tetap memakai nama asli; bila memakai kode, semua P1..Pn akan menjadi satu konstruk.

### 4. Menarik jalur

- Pegangan panah 24x24 px (ukuran layar, tidak ikut zoom) muncul di sisi kanan elips saat konstruk disorot atau dipilih.
- Satu mode untuk semua masukan: seret pegangan; atau tekan "Tarik jalur" lalu klik tujuan; atau papan ketik J, panah, Enter. Mode bertahan sampai satu jalur jadi, lalu selesai.
- Tujuan yang tidak sah meredup sejak awal; saat ditunjuk alasannya tampil: "Loyalitas sudah memengaruhi Kepuasan. Jalur balik akan membentuk putaran."
- Sasaran klik jalur 24 px. Status: "Kepuasan → Loyalitas ditambahkan." [Urungkan]

### 5. Menyunting di kanvas

- Bilah kecil di atas objek terpilih (HTML di atas SVG, bukan foreignObject; pindah ke bawah bila tidak muat, tidak ikut zoom).
  - Konstruk: Ubah nama | Jenis: Reflektif, Formatif | Tarik jalur | Hapus
  - Jalur: Balik arah | Hapus
  - Butir: Ubah kode | Lepas
- Di bawah pilihan jenis: "Reflektif: butir adalah gejala. Formatif: butir adalah penyusun."
- Klik dua kali atau F2 mengubah nama di tempat; Enter menyimpan, Esc batal. Nama ganda: kotak tetap terbuka, "Nama ini sudah dipakai konstruk lain." di bawahnya (menutup N9).
- Hapus tanpa dialog, dengan "Konstruk Citra dihapus." [Urungkan].

### 6. Hasil di kanvas

- Setelah Hitung, diagram dan tabel berdampingan pada layar >= 1200 px (kanvas kiri 55%); di bawah itu kanvas di atas tabel dan tetap terlihat (sticky, 45vh).
- Tiga pilihan di atas kanvas:
  - Pada jalur: Koefisien (bawaan) | Koefisien dan nilai p | Nilai t | f² | Tanpa angka
  - Pada butir: Muatan atau bobot (bawaan) | Tanpa angka
  - Dalam konstruk: R² (bawaan) | AVE | rho_C | Tanpa angka
- Pilihan yang memerlukan bootstrap mati bila bootstrap tidak dijalankan, dengan keterangan "Perlu bootstrap".
- Angka di tempat tetap: di samping kotak butir dan di tengah jalur dengan latar kanvas. Ekspor memakai pilihan yang sama dan mencantumkan keterangan angka.
- Penyorotan dua arah: satu keadaan `highlight = {type, key}`. Menunjuk atau memfokuskan baris tabel menyorot jalur, konstruk ujungnya, dan sebaliknya; klik menetapkannya. Hanya objek terpilih yang ditonjolkan; objek lain meredup sampai opasitas 0,45 hanya selama sorotan. Baris hanya digulir ke pandangan karena klik, tidak karena sorot. Pengaruh tidak langsung menyorot semua ruas rantainya.
- Mengubah struktur setelah Hitung: angka di kanvas hilang, tabel lama tetap dengan pita "Hasil ini untuk model sebelum diubah. Tekan Hitung untuk memperbarui." Menggeser dan mengurungkan letak tidak menyentuh hasil (J12).

### 7. Papan ketik dan pembaca layar

- Kanvas satu perhentian Tab (roving tabindex). Panah: objek terdekat pada arah itu. Enter: buka bilah. F2: nama. J: tarik jalur. Delete: hapus. Alt+panah: geser 20 px. + dan -: zoom, 0: tampilkan semua. Ctrl+Z dan Ctrl+Y. Esc: mundur satu tingkat. Pintasan huruf hanya saat fokus di kanvas.
- Fokus dipulihkan dengan kunci tetap setelah gambar ulang; setelah hapus, ke objek terdekat (menutup J7, N8). Beri setiap konstruk id tetap, bukan nama.
- Label: "Kepuasan, konstruk reflektif, 3 butir, dipengaruhi Kualitas dan Citra, memengaruhi Loyalitas, R kuadrat 0,279".
- "Daftar model" (HTML biasa, dilipat di panel kiri): semua konstruk dan jalur, dengan Tambah jalur: Dari, Ke, tombol Tambah. Inilah jalan setara bagi pembaca layar dan cara cepat memeriksa hipotesis; bukan cadangan bermutu rendah.
- Satu wilayah aria-live sopan untuk semua status. Pesan tampil di atas kanvas, bukan menutupi petunjuk (N15).
- Roda tetikus menggulir; Ctrl+roda atau cubit memperbesar. Sekarang roda langsung mengubah zoom dan mudah terpicu tanpa sengaja. Hormati prefers-reduced-motion; animasi Rapikan <= 200 ms.

## Tidak dibuat

Koefisien langsung saat menggambar; jalur yang dibengkokkan dengan tangan; pemilih warna dan font; peta mini; kisi dan magnet; menu klik kanan sebagai satu-satunya jalan; pilih kotak banyak objek; mode gelap (gambar ekspor harus terang); tebal jalur sesuai koefisien; hijau-merah pada jalur (signifikan bukan berarti bagus); bintang signifikansi; tur bertahap.

## Uji penerimaan

1. Untuk tiga model di `/tmp/kanvas/models.js` setelah Rapikan: 0 kotak bertumpuk, 0 jalur menembus objek lain.
2. Pada mediasi, titik tengah setiap jalur mengembalikan jalur itu lewat `elementFromPoint`.
3. Dari data contoh kolom kosong sampai Hitung selesai tanpa tetikus.
4. Sesudah setiap perintah papan ketik, `document.activeElement` bukan BODY.
5. Seret butir dan jalur dengan pointerType "touch".
6. Menunjuk baris tabel jalur memberi kelas sorot pada tepat satu jalur, dan sebaliknya.
7. Lebar viewBox gambar laporan > 300 dari tampilan mana pun (N2, J2).

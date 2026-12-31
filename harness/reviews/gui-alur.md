# Rancangan GUI: ALUR pengguna pertama kali

Dasar: kebutuhan, `inst/app/`, `pemula-1.md`, `js-1.md`, tangkapan layar 1366x768 dan 1366x650, serta data uji `/tmp/pemula/*.csv`. Aturan pengenalan data di bagian C sudah saya coba sebagai purwarupa (`/tmp/alur/k.mjs`) pada lima berkas itu. Rancangan layar sendiri belum diuji kepada pengguna.

## Pertanyaan Sokratik

1. **Apa yang ingin dicapai pada layar pertama?** Bukan "membuka CSV", melainkan mengetahui apakah data kuesionernya bisa dipakai. Asumsi sekarang: datanya sudah angka dan bersih. Bukti sebaliknya: teks Likert berakhir buntu (N4), satu sel teks membuang satu pertanyaan (N5), -99 dihitung sebagai jawaban (N1/J3). Putusan: ada langkah Periksa data antara berkas dan kanvas.
2. **Apakah pengguna tahu kode kosong harus diisi sebelum memuat?** Tidak, dan ia tidak perlu tahu. Aplikasi dapat menemukan -99 sendiri. Bila dugaan salah (misalnya umur 99), akibatnya data sah terbuang; karena itu aplikasi mengusulkan dan pengguna yang memutuskan.
3. **Apakah teks Likert boleh diubah menjadi angka tanpa bertanya?** Tidak. Sesudah "Tidak Setuju" bisa datang Netral (skala 5) atau Setuju (skala 4). Pengodean per kolom juga salah: pada teks.csv, dua dari sembilan pertanyaan tidak punya jawaban "Sangat Tidak Setuju", sehingga kolom itu akan bergeser satu angka. Putusan: satu peta untuk semua kolom berskala sama, diperlihatkan, bisa diubah.
4. **Apakah awalan nama cukup untuk membuat konstruk?** Hanya untuk KUA1, KUA2. Judul Google Form berupa kalimat (46 sampai 67 huruf di data uji) dan kesembilannya tampak serupa setelah dipotong (N11). Putusan: jalur utama adalah memilih rentang butir berurutan lalu memberi nama; kode pendek dibuat dari nama konstruk.
5. **Apakah satu kalimat petunjuk sudah cukup?** Isinya benar, tempatnya salah: abu-abu di bawah kanvas dan tertutup pesan (a4, b4, b6). Tombol Hitung yang mati juga jauh dari alasannya. Putusan: satu bilah langkah tetap, berisi alasan dan tombolnya.
6. **Apakah semua salah langkah perlu dialog konfirmasi?** Tidak; orang terbiasa menekan "Ya". Yang bisa diurungkan tidak ditanya. Dialog hanya untuk penggantian data yang membuat sebagian model tidak cocok.
7. **Apakah simpan otomatis selalu menguntungkan?** Tidak di komputer lab bersama: jawaban responden tertinggal bagi pemakai berikutnya. Putusan: beri tahu dan sediakan penghapusan yang jelas.
8. **Apakah simpan otomatis akan bertahan pada versi desktop?** Tidak dengan rancangan sekarang. `run_app()` memakai `httpuv::randomPort()`, sedangkan penyimpanan peramban terikat pada alamat beserta portanya. Porta baru berarti simpanan lama tidak terlihat. Porta harus tetap.
9. **Saat menunggu 30 detik, apa yang dibutuhkan pengguna?** Kepastian bahwa aplikasi berjalan, sisa waktu, dan hasil awal. Koefisien sudah tersedia sebelum bootstrap, jadi bisa ditampilkan lebih dahulu, asalkan belum dinyatakan signifikan.
10. **Apa yang bisa dihapus?** Kotak kode kosong di panel, pesan melayang untuk informasi penting, pilihan 10.000 dari layar utama, panel kanan yang kosong ketika belum ada data.

## A. Kerangka layar

Tinggi 650 piksel harus cukup.

```
JalurPLS | 1 Data  2 Model  3 Hasil |  Tersimpan di peramban ini 10.42 | Simpan ke berkas  Bantuan   (48)
Langkah berikutnya: Hubungkan "Loyalitas" dengan konstruk lain.                 [Hubungkan]           (44)
----------------------------------------------------------------------------------------------------
isi tahap (Data: satu tabel penuh; Model: butir 280 | kanvas | rincian 270; Hasil: satu kolom)
```

- Tiga tahap itu tab, bukan pemandu terkunci. Model terbuka begitu data diterima; Hasil terbuka begitu ada hasil. Tab yang belum bisa dibuka tetap bisa difokus dan menyebut alasannya (`aria-disabled`, bukan `disabled`).
- Bilah langkah selalu di tempat yang sama, `role="status"`, satu kalimat dan paling banyak satu tombol utama. Hitung hidup di sini. Tidak ada tombol mati tanpa alasan.

### Isi bilah langkah (yang pertama cocok menang)

| Keadaan | Kalimat | Tombol |
|---|---|---|
| Belum ada data | Mulai dengan membuka data kuesioner Anda. | (tombol ada di tengah layar) |
| Ada yang perlu diputuskan di Periksa data | Tinggal {n} hal yang perlu Anda putuskan. | Lihat |
| Data beres | Data siap: 120 responden, 9 pertanyaan. | Lanjut ke model |
| 0 konstruk | Pilih pertanyaan yang mengukur konsep yang sama. | Buat konstruk (setelah ada pilihan) |
| 1 konstruk | Bagus. Buat satu konstruk lagi. | Buat konstruk (setelah ada pilihan) |
| Konstruk tanpa butir | "{nama}" belum punya pertanyaan. | Pilih pertanyaan |
| Konstruk terpisah | Hubungkan "{nama}" dengan konstruk lain. | Hubungkan |
| Siap | Model siap: 3 konstruk, 2 jalur. | Hitung |
| Menghitung | lihat bagian F | Batalkan |
| Hasil ada | Perhitungan selesai. | Lihat hasil |
| Model, data, atau pengaturan berubah | Hasil di layar berasal dari model sebelumnya. | Hitung ulang |

Bila butir yang belum dipakai masih ada saat model siap, tambahkan: "2 pertanyaan tidak dipakai." Ini keterangan, bukan penghalang.

## B. Keadaan awal

Tidak ada kanvas dan panel kosong. Di tengah layar:

- Judul: **Buka data kuesioner**
- Area jatuhkan berkas dan tombol utama **Pilih berkas CSV**
- "Baris pertama berisi pertanyaan, setiap baris berikutnya satu responden. Dari Google Form: buka Spreadsheet, lalu File > Download > CSV."
- "Data diolah di komputer ini dan tidak dikirim ke mana pun."
- Tombol kedua: **Coba dengan data contoh**. Tautan: **Buka berkas proyek**.
- Bila ada simpanan, kartu paling atas: **Lanjutkan pekerjaan terakhir** / "angka.csv, 3 konstruk, 31 Desember 10.42" / **Lanjutkan** dan **Hapus**. Tidak dibuka otomatis.

Mesin WebAssembly dimuat di latar sesudah layar tampil; tidak ada layar pemuatan. Data contoh dibuka dengan model lengkap dan bilah "Ini data buatan. Model siap: tekan Hitung.", sehingga hasil pertama hanya dua klik dari awal.

## C. Periksa data

Satu layar: ringkasan di atas, hal yang perlu diputuskan, lalu tabel semua kolom. Baris tabel: [dipakai] Kode | Pertanyaan utuh (membungkus) | Jawaban (1 sampai 5) | Kosong | Keterangan.

1. **Teks Likert.** "9 pertanyaan berisi teks. Ubah menjadi angka?" Peta yang bisa diubah: Sangat Tidak Setuju = 1, Tidak Setuju = 2, Netral = 3, Setuju = 4, Sangat Setuju = 5. Tombol **Pakai angka ini**. Bila Netral tidak muncul sama sekali di semua kolom berskala sama: "Tidak ada jawaban Netral. Skala kuesioner Anda:" dengan pilihan 4 atau 5 tanpa pilihan awal. Pencocokan mengabaikan huruf besar dan spasi; singkatan STS, TS, N, S, SS, juga Ragu-ragu dan Cukup Setuju. Teks lain: pengguna mengurutkan sendiri ("Urutkan dari terendah ke tertinggi").
2. **Campuran teks dan angka.** "Pertanyaan 3, baris 47 berisi 'Setuju', lainnya angka." Pilihan: **Ubah menjadi 4** atau **Kosongkan**. Lebih dari lima sel: kelompokkan per isi ("Setuju: 12 sel").
3. **Kode kosong.** "-99 muncul 12 kali di 1 pertanyaan, padahal jawaban lain 1 sampai 5. Apakah ini tanda tidak menjawab?" **Ya, kosongkan** atau **Bukan, ini jawaban**. Isian **Tanda kosong lain** menerima koma, titik koma, spasi, dan tanda minus dari Word; langsung berlaku dan menyebut jumlah sel.
4. **Bukan butir.** Timestamp, nama, jenis kelamin otomatis tidak dipakai dan dilipat: "3 kolom bukan pertanyaan". Isinya tidak ikut disimpan.
5. **Tidak berhasil dibaca.** .xlsx: "Ini berkas Excel. Di Excel, pilih File > Simpan Sebagai > CSV UTF-8, lalu buka lagi di sini." Jumlah kolom tidak sama: sebut nomor barisnya.

Data asli dipertahankan; semua keputusan adalah lapisan yang dapat diubah kapan saja lewat tab Data tanpa menyentuh model. Bila tidak ada yang perlu diputuskan, tombol Lanjut ke model langsung terfokus.

Aturan pengenalan yang dicoba:
- kolom Likert: semua isi cocok dengan daftar; campuran: angka ditambah isi daftar; bukan butir: selain itu, kecuali paling sedikit 80% angka;
- kode janggal: -1, -9, -98, -99, -999, 9, 98, 99, 999, 9999 yang berjarak lebih dari 1 dari rentang jawaban lain.

Hasil: teks.csv 9 dari 9 kolom Likert dikenali; satu.csv menunjuk 1 sel; m99.csv menemukan 12 sel; campur.csv 9 kolom campuran; Timestamp, nama, dan jenis kelamin tersisih di semua berkas; skala 1 sampai 10 dan umur 17 sampai 66 tidak salah ditandai. Batasnya: kode seperti 0 atau 6 pada skala 1 sampai 5 tidak dikenali; tabel menampilkan rentang agar terlihat.

## D. Dari butir ke konstruk

- Setiap butir punya kode dan pertanyaan. Nama kolom paling panjang 12 huruf dipakai apa adanya; yang panjang memakai P1, P2, ... (urutan di kuesioner). Sesudah masuk konstruk "Kualitas Layanan" menjadi KL1, KL2, KL3. Kode bisa diubah; kode yang diubah tangan tidak ditimpa. Kanvas menampilkan kode; pertanyaan utuh ada di tooltip, panel, dan tabel keterangan laporan.
- Panel kiri hanya memuat butir yang **belum dipakai**, dua baris per butir; yang terpakai dilipat per konstruk.
- Klik memilih, Shift+klik memilih rentang. Begitu ada pilihan, muncul lekat di dasar panel: "3 dipilih", isian **Nama konstruk**, tombol **Buat konstruk**. Enter membuat, fokus kembali ke butir berikutnya. Nama wajib, jadi tidak ada lagi "Konstruk 2".
- Bila ada awalan yang jelas, tawarkan di atas daftar: "Ditemukan 4 kelompok: KUA, CIT, PUAS, LOY." **Buat 4 konstruk**. Bila tidak ada, tawaran tidak muncul (sekarang tombol itu selalu ada dan bisa berakhir galat).
- Seret butir ke lingkaran sebagai jalan pintas, bukan satu-satunya cara.
- Jenis pengukuran tetap Reflektif secara awal, diubah di panel rincian.
- **Hubungkan**: mode dua klik, "Pilih konstruk yang memengaruhi", lalu "Pilih konstruk yang dipengaruhi". Esc membatalkan. Tujuan yang akan membentuk putaran diredupkan sejak awal, dengan alasannya. Panel rincian punya select dan tombol **Tambah** terpisah (J8). Daftar jalur dalam kalimat, "Kualitas Layanan memengaruhi Kepuasan", selalu tampil di panel kanan saat tidak ada pilihan (N3).

## E. Pencegahan dan pemulihan

- Urungkan dan Ulangi mencakup model, keputusan data, dan pemuatan berkas. Bilah sesudah hapus: "Konstruk 'Citra' dan 2 jalurnya dihapus." **Urungkan**. Berada di bawah bilah langkah, tidak menutupi apa pun.
- Berkas baru yang memuat semua kolom model: ganti langsung, model tetap, "Data diganti, model dipertahankan." Tidak cocok: dialog "Data baru tidak memuat 3 pertanyaan yang dipakai model: ..." dengan **Tetap ganti data**, **Mulai proyek baru**, **Batal** (fokus awal).
- Galat isian tampil di bawah isiannya dan isian kembali ke nilai yang berlaku: "Nama 'Kualitas' sudah dipakai konstruk lain."
- Berkas proyek diperiksa utuh sebelum mengganti keadaan (J6).
- Hasil terikat pada data, model, dan pengaturan (J1, J10). Bila salah satunya berubah, hasil tetap dapat dibaca dengan bilah peringatan, bukan dihapus. Mengurungkan sampai sama lagi menghapus peringatan. Ekspor laporan dari hasil lama memakai model lama itu.

## F. Menunggu perhitungan

1. Hitung ditekan: periksa variasi dan jumlah responden terlebih dahulu; bila gagal, sebut butirnya dan jangan mulai.
2. Bila mesin belum siap: "Menyiapkan mesin hitung, sekitar 2 detik."
3. Koefisien, muatan, dan R² tampil di kanvas segera; semua garis tetap utuh dan bilah menulis "Koefisien sudah ada. Menguji ketepatannya: 1.850 dari 5.000, sekitar 20 detik lagi." Sisa waktu ditulis setelah potongan ketiga dari kecepatan terukur, bukan perkiraan tetap.
4. Pengguna boleh menggeser tata letak dan membaca. Mengubah struktur, data, atau pengaturan menghentikan perhitungan: "Perhitungan dihentikan karena model berubah." dengan **Hitung lagi**.
5. **Batalkan**: berhenti pada akhir potongan. Koefisien tetap ada, ditandai "Belum diuji: tanpa nilai p dan interval." Hasil sebagian dari bootstrap tidak dipakai.
6. Selesai: tidak pindah layar sendiri. Bilah menulis "Perhitungan selesai." **Lihat hasil**, dan judul jendela menjadi "Selesai - JalurPLS".

Prasyarat teknis: hitung di Web Worker, potongan sekitar 100 sampel, benih per potongan tetap supaya hasil tidak bergantung pada ukuran potongan atau pembatalan. Pembaca layar hanya diberi kabar pada mulai, 50%, dan selesai.

## G. Simpan otomatis

- IndexedDB, satu detik setelah perubahan terakhir: data yang dipakai, keputusan data, model, kode, pengaturan. Kolom bukan butir tidak disimpan. Ukuran bukan masalah: 1.000 responden x 60 butir sekitar 123 ribu huruf JSON (terukur).
- Status di bilah atas: "Menyimpan..." lalu "Tersimpan di peramban ini 10.42". Klik membuka: "Pekerjaan ini hanya ada di peramban ini. Simpan ke berkas untuk cadangan atau pindah komputer." dengan **Simpan ke berkas** dan **Hapus dari komputer ini**. Pada pekerjaan pertama tampil sekali: "Memakai komputer bersama? Hapus pekerjaan ini setelah selesai."
- Gagal menyimpan (mode privat, penuh): "Belum tersimpan. Simpan ke berkas agar tidak hilang.", dan baru saat itu `beforeunload` dipasang.
- Berkas proyek juga memuat pengaturan (N7, J16).
- Versi desktop: porta tetap (dengan pesan yang jelas bila porta sedang dipakai), karena `randomPort()` membuat simpanan tidak ditemukan lagi pada pembukaan berikutnya.
- Dua tab: tab kedua diberi tahu "Pekerjaan ini terbuka di tab lain" lewat BroadcastChannel dan tidak menyimpan.

## H. Papan ketik, pembaca layar, tablet

Fokus dipulihkan sesudah setiap gambar ulang; hapus memindahkan fokus ke daftar jalur/konstruk. Panel butir berupa daftar kotak centang biasa. Ganti tahap memindahkan fokus ke judul tahap. Di bawah 1000 piksel, panel butir dan rincian menjadi laci di atas kanvas, bilah langkah tetap, sasaran sentuh paling kecil 44 piksel; Shift+klik diganti "Pilih rentang".

## Yang tidak dibuat

Tur sorot atau gelembung panduan; pemandu bertahap yang terkunci; dialog "Apakah Anda yakin?" untuk hal yang bisa diurungkan; hitung ulang langsung setiap model berubah (mendorong mengutak-atik model sampai signifikan); saran otomatis menghapus butir atau menambah jalur; pengelompokan butir dari korelasi (konstruk berasal dari teori); penyunting data ala lembar kerja; pembaca .xlsx buatan sendiri pada tahap ini; riwayat banyak proyek; akun atau simpan awan.

## Ukuran keberhasilan (uji peramban)

1. teks.csv sampai tombol Hitung aktif tanpa membuka Bantuan, dengan nilai sama seperti angka.csv.
2. m99.csv tidak dapat dihitung sebelum pertanyaan -99 dijawab.
3. Muat ulang halaman, dan tutup lalu buka aplikasi desktop: pekerjaan dapat dilanjutkan.
4. Buka lagi CSV yang sama: model tetap.
5. Batalkan bootstrap: tanggapan kurang dari satu detik.
6. Seluruh alur dengan papan ketik saja.
7. Pada 1366x650, bilah langkah dan tombol utamanya terlihat di setiap keadaan dan tidak tertutup pesan.

# Tinjauan 0.5.0

Dua pemeriksa independen bergaya Sokratik: kode, statistik, dan rancangan; GUI dan bahasa. Paling banyak 6 putaran.

## Putaran 1 (2027-01-01): CHANGES-REQUESTED

Angka PLS sama dengan 0.4.0 pada 80 kombinasi; IPMA per kolom sama dengan hitungan tangan; 3.000 urutan acak gabung file dan pemindahan, JavaScript lawan R, 0 beda.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Kolom sesudah teks selebar 253 sampai 255 huruf di file SPSS hilang tanpa pesan | blocker | Teks hanya disambung bila tercatat di record teks panjang; diuji `lebar.sav` |
| Kunci gabung yang diusulkan kolom jawaban, sehingga data menempel ke orang yang salah | major | Kolom identitas didahulukan walau ganda; kolom lain hanya bila unik di kedua file; ID bersama diperingatkan |
| `.sav` terpotong diterima sebagian | major | Banyaknya baris dibandingkan dengan header |
| Label dan kode missing value kolom gabungan dibuang; −99 tidak ditanyakan | major | Keterangan kolom ikut langkahnya; angka janggal ditanyakan di Ringkasan |
| Versi data tidak mencatat kolom gabungan | major | Sidik memuat semua kolom yang dimasukkan |
| Spasi khusus dan huruf İ pada ID berbeda antara JavaScript dan R | major | Aturan tertulis yang sama di kedua bahasa |
| Responden gabungan hilang dari data yang dibagikan bila hanya kolom identitas yang cocok | major | Langkah responden selalu dipertahankan |
| Menurunkan langkah gabung membatalkan suntingan diam-diam | major | Ditolak dengan alasan; perubahan data akibat pemindahan disebut |
| Nomor P berubah ketika kolom dipindahkan | major | Nomor mengikuti urutan di file |
| Kontrak metode masih memerlukan `settings$consistent` | major | `is_corrected()`; metode tiruan kini tanpa pengaturan PLS |
| README.id.md masih 0.4 | major | Disamakan |
| 20 temuan minor (pesan galat SPSS, pengodean huruf, nama kolom yang diganti, fokus, palet di layar sentuh, petunjuk moderasi, label kelompok, skala IPMA yang kosong, istilah) | minor | Diperbaiki; file `cp850` kini diperingatkan |

## Putaran 2 (2027-01-01): CHANGES-REQUESTED

Delapan dari sembilan temuan besar kode dan 13 dari 16 temuan GUI tertutup.

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Satu sampel bootstrap dengan HTMT tak hingga menggagalkan seluruh perhitungan (ada sejak 0.1) | blocker | Dihitung sebagai tak hingga; batas interval memakai urutan, galat baku dikosongkan; diuji |
| Kunci "No" mengalahkan "ID", sehingga data menempel ke orang lain | major | Nama seperti ID Responden didahulukan; nomor urut diturunkan; kolom bernama sama yang isinya berbeda diperingatkan |
| Menukar atau mematikan file responden menghapus kolom milik file lain | major | Setiap langkah membawa kolomnya sendiri |
| Nomor P di tabel hasil dan kanvas berbeda setelah kolom dihapus | major | Kode di tabel hasil mengikuti kolom sekarang |
| Spasi khusus pada pisahkan pilihan ganda berbeda antara JavaScript dan R | major | `trimEdges()` dan `trim_edges()` |
| Pertanyaan skala yang hanya ujungnya berlabel dijadikan kelompok | major | Hanya bila datanya paling banyak dua nilai |
| Metode tanpa pengaturan `ipma` gagal | major | Dianggap tidak meminta IPMA |
| 9 temuan minor | minor | Diperbaiki, kecuali nomor kolom yang dipakai ulang setelah Undo dapat menambah hitungan versi data |

## Putaran 3 (2027-01-01): CHANGES-REQUESTED

Uji acak dengan seed baru: 3.497 dari 3.500 sama; tiga sisanya berakhir tanpa responden, keadaan yang ditolak aplikasi. Bootstrap pada 1.552 model lemah: tidak ada yang berhenti (versi sebelumnya: 97 dari 900).

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Diagram di laporan memakai nomor P lama, tabelnya nomor baru | major | Keduanya digambar ulang bersama; hasil yang usang dibiarkan |
| Bunyi pertanyaan membuat baris indikator setinggi 1.262 piksel | major | Satu baris di bawah nama, selebihnya di tooltip |
| 8 temuan minor: HTMT tak hingga dan interval lebar belum dijelaskan, label kelompok di Hasil, rho_A untuk "NA", nomor urut memicu peringatan kunci, kalimat Inggris | minor | Diperbaiki; saran menggabung ulang file ketika namanya ganda belum ditambahkan |

## Putaran 4 (2027-01-01): GUI LOLOS, kode CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Label kelompok yang diperbaiki sesudah menghitung tidak membuat hasil usang, sehingga nama kelompok di laporan dapat tertukar | major | Label ikut dalam sidik hasil |
| Mengganti bahasa pada hasil yang usang menomori ulang tabel tanpa diagramnya | minor | Nomor yang tampil dipertahankan |
| Bunyi pertanyaan terpotong di daftar indikator | minor | Dua baris |

## Putaran 5 (2027-01-01): LOLOS

Kode: tidak ada blocker atau major. GUI sudah lolos pada putaran 4. Minor yang dibiarkan: memberi label pada kelompok ketiga menandai hasil usang; pesan nama kolom ganda belum menyarankan menggabung ulang filenya.

Sesudahnya dicoba 20 file `.sav` dan `.zsav` dari kumpulan uji haven, pyreadstat, dan ReadStat; 15 di antaranya disimpan oleh IBM SPSS Statistics 21 sampai 27. Isinya dibandingkan dengan pyreadstat. Dua cacat diperbaiki: file tanpa catatan sambungan teks terbaca bergeser, dan huruf terakhir yang terpotong tampil sebagai tanda galat. Perbedaan yang tersisa disengaja: triwulan ditulis sebagai tanggal, dan teks yang dinyatakan missing value menjadi kosong. Satu file (`datetime.sav`) ditolak pyreadstat karena memuat tanggal yang mustahil; nilai lainnya sama dengan yang diharapkan uji haven.

Hasil akhir (R 4.3.3, Linux): R CMD check tanpa catatan, 53 uji JavaScript, 34 uji browser, dan uji desktop lulus.

## Laporan 0.5 (2027-01-01)

Putaran 1: BELUM, 9 major (kalimat lama tentang SPSS dan jumlah kebutuhan, uraian metode tiruan, jumlah file IPMA, unsur `needs`, status ADR, fungsi yang sudah tidak ada, cakupan modul seretan). Semua diperbaiki.

Putaran 2: LOLOS. Skrip dan hasil pembandingan SPSS ada di `harness/reviews/spss`.

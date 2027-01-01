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

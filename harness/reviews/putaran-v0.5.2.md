# Tinjauan 0.5.2

Tiga pemeriksa independen dengan salinan kode sendiri dan gaya tanya Sokratik. Batasnya enam putaran. Laporan lengkapnya ada di `v0.5.2-p1-*.md`.

## Kode dan teori, putaran 1 (2027-01-02): CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Komponen higher-order construct yang mustahil pada PLSc tetap dinyatakan layak | major | Korelasi dan loading komponen ikut diperiksa; diuji |
| Rute mediasi dengan interaksi tiga arah dijelaskan memakai index yang tidak ada | major | Temuan tersendiri |
| Catatan tabel pasangan menyuruh membaca p value mentah, bukan Holm | major | Catatan ditulis ulang |
| Interaksi tiga arah dengan moderator 0/1 hanya memberi slope pada ±1 SD | major | Slope pada kedua nilainya disebutkan |
| Dua moderator di dua ruas: "belum terbukti" padahal index bergantung pada moderator lain | major | Index disebut pada tiga tingkat moderator lain |
| 8 minor: sudut hampir kosong, permutasi terlalu sedikit untuk Holm, keluarga Holm, prediksi PLSc dengan interaksi, R² = 1, model identik, klaim NEWS, rho_C | minor | Diperbaiki; keluarga Holm tetap per jalur (ADR-015), rho_C dicatat di F-29 |

## Keluaran dan rancangan, putaran 1: CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Interaksi tiga arah menggagalkan seluruh hasil bila bootstrap 0 atau solusinya tidak layak | blocker | Diperbaiki (`table[["p"]]`), pola yang sama di modul copula juga; diuji pada kedua keadaan |
| Koreksi Holm dapat membuat uji pasangan mustahil signifikan | major | Peringatan menyebut banyaknya permutasi minimum |
| Dokumen rancangan dan bukti syarat rilis belum ada di repo | major | Dokumen dilengkapi; buktinya `laporan/data/plsc_simulasi.csv` |
| 4 minor: klaim NEWS, model identik, kalimat CVPAT di README, kalimat index | minor | Diperbaiki |

## Antarmuka dan bahasa, putaran 1: CHANGES-REQUESTED

| Temuan | Tingkat | Tindakan |
|---|---|---|
| Mengganti nama konstruk memutus model pembanding | major | Nama ikut berganti di pembanding; bila nama tujuannya tetap berbeda, hanya BIC yang dinyatakan tidak dibandingkan |
| `analysis.R` memberi alarm palsu "Do not report them" pada model dengan interaksi | major | cSEM memakai pembagi n di semua persamaan (rasio tepat 199/200 pada n = 200); toleransinya kini berlaku untuk semua jalur. Uji lama yang memuat anggapan sebaliknya diganti |
| Manual belum memuat fitur baru | major | Naskahnya ditulis, manual dirakit ulang |
| Konstruk tertutup tombol di layar 390 sesudah Hitung | major | Letak ditata ulang bila tinggi baris tombol berubah, kecuali pengguna sudah menggeser sendiri |
| Contoh kalimat interaksi dua arah tidak menyebut syaratnya bila ada interaksi tiga arah | major | Ditambah "pada rata-rata ..." |
| Catatan Holm dan index tiga arah (sama dengan temuan kode) | major | Lihat di atas |
| 12 minor: fokus, pesan penghapusan berantai, teks metode, interval di dekat nol, label kemajuan, istilah | minor | Diperbaiki |

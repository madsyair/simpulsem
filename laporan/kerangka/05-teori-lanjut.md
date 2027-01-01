# Kerangka Sokratik: Bab 5, Analisis Lanjut

**Pertanyaan utama.** Model dasar menganggap satu jalur berlaku bagi semua orang, semua konstruk punya indikator sendiri, dan koefisien sudah cukup untuk bertindak. Apa yang harus dihitung bila anggapan itu dilonggarkan satu per satu?

## F-09 Moderasi
- **Ditanyakan:** apakah kekuatan hubungan X–Y sama pada semua orang?
- **Anggapan diuji:** hasil kali boleh dibakukan seperti skor lain.
- **Contoh pembantah:** y = 0,5x + 0,2m − 0,1xm. Bila xm dibakukan, kemiringan pada m = 1 bukan lagi 0,4.
- **Bukti:** `lm()` pada skor; angka terbit SmartPLS 4; cSEM.
- **Lanjutan:** bagaimana bila X sendiri tersusun dari konstruk lain?

## F-10 Higher-order construct
- **Ditanyakan:** dari mana skor konstruk yang tidak punya indikator sendiri?
- **Anggapan diuji:** semua indikator komponen boleh dipakai ulang sekaligus (repeated indicators).
- **Contoh pembantah:** total belanja = makanan + transpor; setelah keduanya diketahui, pendapatan tidak dapat menjelaskan apa pun lagi.
- **Bukti:** seminr two-stage; weight tahap 1 sama dengan model dasar.
- **Lanjutan:** konstruk dihitung dari weight. Apakah weight-nya sama di setiap kelompok?

## F-11 MICOM
- **Ditanyakan:** apakah nama konstruk yang sama berarti hal yang sama di dua kelompok?
- **Anggapan diuji:** c = 0,95 pasti buruk dan c = 0,99 pasti baik; weight berbeda pasti memberi skor berbeda.
- **Contoh pembantah:** weight (2; 1) dan (1; 2): c = 0,80 bila r = 0, tetapi 1 bila r = 1. Konstruk satu indikator selalu c = 1.
- **Bukti:** angka terbit Henseler dkk. (2016); cSEM; implementasi pembanding.
- **Lanjutan:** konstruknya setara. Apakah jalurnya berbeda?

## F-12 Permutation test
- **Ditanyakan:** seberapa besar selisih yang dapat muncul bila label kelompok tidak berarti?
- **Anggapan diuji:** signifikan di A dan tidak di B berarti berbeda; p value boleh nol.
- **Contoh pembantah:** empat orang, enam pembagian: selisih paling ekstrem pun hanya memberi p = 2/6.
- **Bukti:** implementasi pembanding dengan permutasi yang sama; simulasi tanpa perbedaan.
- **Lanjutan:** apakah cara lain memberi jawaban yang sama?

## F-13 Bootstrap MGA
- **Ditanyakan:** seberapa sering taksiran kelompok 1 melampaui kelompok 2?
- **Anggapan diuji:** pasangan seri boleh diabaikan.
- **Contoh pembantah:** {0,5; 0,6; 0,7} lawan {0,3; 0,4; 0,5}: p = 0,22, tetapi 0 setelah kelompok ditukar.
- **Bukti:** hitungan semua pasangan; implementasi pembanding.
- **Lanjutan:** bila dua uji berselisih, mana yang diikuti?

## Dari uji ke keputusan
- **Ditanyakan:** kapan selisih jalur boleh dibaca, dan kalimat apa yang didukung?
- **Anggapan diuji:** p besar berarti jalurnya sama.
- **Contoh pembantah:** kelompok kecil hampir selalu memberi p besar.
- **Bukti:** aturan `comparable_paths()` dan temuan aplikasi.
- **Lanjutan:** jalur sudah dipahami. Apa yang sebaiknya diperbaiki lebih dulu?

## F-14 IPMA
- **Ditanyakan:** konstruk mana yang penting sekaligus masih rendah capaiannya?
- **Anggapan diuji:** simpangan baku mediator ikut memengaruhi total effect tak baku; skor selalu di antara 0 dan 100.
- **Contoh pembantah:** sd 20, 10, 25: hasil per ruas dan hasil langsung sama-sama 0,25. Weight 1,5 dan −0,5 memberi skor 150.
- **Bukti:** cSEM; implementasi pembanding; regresi langsung antarskor.
- **Lanjutan:** ke bab perancangan: bagaimana semua ini disusun menjadi modul?

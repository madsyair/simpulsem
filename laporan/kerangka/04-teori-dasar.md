# Kerangka Sokratik bab 4: PLS-SEM dasar

**Pertanyaan utama.** Bila konsep seperti kepuasan tidak dapat diukur langsung, bagaimana angka jalur di layar diperoleh dari jawaban kuesioner, dan mengapa angka itu boleh dipercaya?

Setiap subbab menjawab satu pertanyaan. Kolom "Bantahan" memuat contoh yang akan menggugurkan anggapannya.

## Pembuka: notasi, data, dan model
- **Ditanyakan:** Apa yang sebenarnya dilihat komputer dari kuesioner dan gambar model?
- **Anggapan yang diuji:** Mengisi sel kosong dengan rata-rata tidak mengubah apa pun karena rata-ratanya tetap.
- **Bantahan:** Jawaban 2, 4, 6, kosong. Apa yang terjadi pada variansnya? (4 menjadi 2,67)
- **Bukti:** Turunan penyusutan varians; imputasi diulang di setiap sampel pada `fit_matrix()`.
- **Lanjutan:** Bila data sudah menjadi korelasi, dari mana bobot setiap indikator?

## F-01: algoritma PLS
- **Ditanyakan:** Siapa yang menentukan bobot indikator bila konstruknya sendiri tidak teramati?
- **Anggapan yang diuji:** (1) Semua indikator yang berkorelasi dengan tetangga harus mendapat bobot. (2) Skor responden harus dihitung di setiap iterasi.
- **Bantahan:** (1) Korelasi 0,5; 0,6; 0,3 memberi bobot 0 untuk indikator kedua pada Mode B. (2) Varians 2a₁ + a₂ diperoleh dari korelasi saja.
- **Bukti:** Turunan RWE, induksi, uji "F-01: iterasi skor dan iterasi korelasi sama", cSEM, angka terbit.
- **Lanjutan:** Skor sudah ada. Apa arti hubungan antarskor bila prediktornya saling tumpang tindih?

## F-02: loading dan model struktural
- **Ditanyakan:** Berapa bagian pengaruh yang benar-benar milik satu prediktor?
- **Anggapan yang diuji:** Korelasi 0,4 dengan tujuan berarti pengaruhnya 0,4.
- **Bantahan:** Dua prediktor berkorelasi 0,5: korelasi 0,4 menyusut menjadi koefisien 0,133.
- **Bukti:** Turunan OLS, VIF, dan f² dengan contoh yang sama; angka terbit; empat rute QUAL ke CUSL berjumlah sama dengan total effect.
- **Lanjutan:** Regresi ini memakai skor. Bagaimana bila skornya sendiri tidak dapat dipercaya?

## F-03: reliabilitas dan validitas konvergen
- **Ditanyakan:** Bagian mana dari skor yang berasal dari konstruk, dan mana yang kebetulan?
- **Anggapan yang diuji:** Satu angka (alpha) cukup, dan reliabilitas selalu di bawah 1.
- **Bantahan:** Loading 0,8 dan 0,6 dengan bobot 4 : 3: reliabilitas skor 0,68 dapat dihitung tanpa mengetahui loading. Taksiran ρ_A dapat melampaui 1.
- **Bukti:** Turunan keempat ukuran, seminr, hitungan tangan.
- **Lanjutan:** Setiap konstruk konsisten. Apakah dua konstruk memang dua hal?

## F-04: validitas diskriminan
- **Ditanyakan:** Kapan dua nama konstruk menunjuk satu hal yang sama?
- **Anggapan yang diuji:** Korelasi antarkonstruk yang kecil (0,25) sudah cukup sebagai bukti berbeda.
- **Bantahan:** Korelasi di dalam konstruk pun hanya 0,6 dan 0,5, sehingga rasionya 0,46.
- **Bukti:** Turunan HTMT mendekati korelasi sebenarnya; seminr; angka terbit.
- **Lanjutan:** Bila mutu ukur menekan korelasi, apakah jalurnya juga salah?

## F-05: PLSc
- **Ditanyakan:** Dapatkah pelemahan akibat galat ukur dibalik?
- **Anggapan yang diuji:** Galat ukur hanya mengecilkan koefisien.
- **Bantahan:** Jalur yang sebenarnya nol muncul sebagai 0,06.
- **Bukti:** Tiga langkah turunan, cSEM, pemulihan parameter simulasi, tabel PLS dan PLSc dengan interval.
- **Lanjutan:** Semua ini satu angka dari satu sampel. Seberapa berbeda hasilnya pada sampel lain?

## F-06: bootstrapping dan mediasi
- **Ditanyakan:** Bagaimana mengukur ketidakpastian tanpa mengulang survei?
- **Anggapan yang diuji:** (1) p value dan interval selalu sepakat. (2) Tanda skor sebaiknya disamakan dengan sampel asli.
- **Bantahan:** (1) Rute QUAL, COMP, CUSA, CUSL: interval tidak memuat nol walaupun p sedikit di atas 0,05. (2) Penyamaan tanda menaikkan galat tipe I.
- **Bukti:** Rumus asimtotik, angka terbit, simulasi jalur nol.
- **Lanjutan:** Jalur signifikan pada data ini. Berlakukah untuk orang yang belum ditanya?

## F-07: PLSpredict
- **Ditanyakan:** Apakah model dapat menebak responden baru?
- **Anggapan yang diuji:** R² tinggi berarti prediksi baik.
- **Bantahan:** CUSA: Q² positif, tetapi regresi linear biasa sedikit lebih tepat.
- **Bukti:** Uji kebocoran, `lm()`, angka terbit.
- **Lanjutan:** Selain jawaban, dapatkah model menebak pola korelasinya?

## F-08: SRMR
- **Ditanyakan:** Seberapa jauh korelasi menurut model dari korelasi menurut data?
- **Anggapan yang diuji:** SRMR rendah berarti modelnya benar.
- **Bantahan:** Model lain dengan panah berbeda dapat menghasilkan korelasi tersirat yang sama.
- **Bukti:** Hitungan tangan, cSEM untuk blok reflektif.
- **Lanjutan:** Bagaimana bila hubungannya bergantung pada keadaan atau kelompok? (bab teori lanjut)

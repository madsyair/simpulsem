# Rancangan GUI: penyajian hasil

Sudut pandang: dosen pembimbing SEM-PLS. Bukti berasal dari berkas proyek, `/tmp/shots/3-hasil.png`, `/tmp/shots/4-kanvas-hasil.png`, dan percobaan `/tmp/hasil/a.R` (`example_survey()`, 5.000 bootstrap, benih 123; lalu data yang sama dengan KUA3 diacak dan CIT3 dibalik, 1.000 bootstrap). Padanan istilah SmartPLS dan pedoman metodologi ditulis dari pengetahuan perancang; SmartPLS tidak dibuka. Rancangan ini belum diuji pada pengguna.

## Pertanyaan dan jawaban

1. **Apa yang dicari mahasiswa saat membuka Hasil?** "Apakah hipotesis saya didukung?" Saat ini jawabannya temuan ke-7 dari 9, setelah lima kotak "Memadai" yang tampak sama penting (3-hasil.png). Putusan: ringkasan jawaban di layar pertama.
2. **Bagaimana bila jawaban itu dibaca sebelum pengukurannya layak?** Itu terjadi sekarang. Pada kasus rusak, KUA3 bermuatan -0,155, CIT3 -0,845, dan alfa Citra -0,827, tetapi ketiga jalur tetap diberi "Memadai: Jalur yang didukung data". Putusan: ringkasan jawaban tunduk pada gerbang pengukuran (M6).
3. **Apakah "didukung data" sama dengan "hipotesis diterima"?** Tidak. Aplikasi tidak tahu arah yang dihipotesiskan; koefisien negatif yang jelas pun "didukung". Putusan: tulis arahnya dan minta pengguna mencocokkannya.
4. **Dapatkah pengguna menemukan angka penyebab sebuah temuan?** Tidak. Temuan menyebut "KUA3", tetapi tidak ada tautan, dan tabel tidak menandai apa pun. Putusan: temuan membawa sasaran (tabel, baris, kolom).
5. **Apakah satu saran cukup untuk semua muatan rendah?** Tidak. CIT3 (-0,845) hampir pasti berarah terbalik; KUA3 (-0,155) tidak mengukur konstruknya. Pesan sekarang menggabungkan keduanya. Putusan: dua pesan.
6. **Apakah angka di layar milik model di kanvas?** Tidak selalu (J1, J10). Putusan: hasil adalah potret tetap dari data, model, dan pengaturan; perbedaannya diberitahukan.
7. **Apa yang dapat dihapus?** Kolom t dan p pada HTMT: keduanya menguji HTMT = 0, padahal yang ditanyakan adalah jarak dari 0,85 atau 0,90. Begitu pula deretan kotak "Memadai", tombol Unduh CSV yang diulang di sepuluh tabel, dan penjelasan yang ditulis terpisah di JavaScript dan R.
8. **Apakah pembimbing dapat memeriksa tanpa membuka aplikasi?** Belum. Laporan tidak memuat penjelasan tabel (N12), gambarnya rusak (N2), dan nilainya tidak ditandai.

## 1. Tata letak tampilan Hasil (1366x768)

```
+--------------------------------------------------------------------------+
| [bilah usang, hanya bila perlu]                                          |
| PLS-SEM | 250 responden | 5.000 bootstrap | interval 95%   [Unduh laporan] [Lainnya v]
+------------------+-------------------------------------------------------+
| Ringkasan        |  isi satu halaman bergulir                            |
| 1 Pengukuran   2 |                                                       |
|   Indikator    1 |                                                       |
|   Reliabilitas 1 |                                                       |
|   Validitas      |                                                       |
|     diskriminan  |                                                       |
| 2 Struktural     |                                                       |
|   Kolinearitas   |                                                       |
|   Jalur          |                                                       |
|   R2             |                                                       |
|   Mediasi        |                                                       |
|   Prediksi       |                                                       |
| 3 Bahan skripsi  |                                                       |
| Rincian          |                                                       |
+------------------+-------------------------------------------------------+
```

- Daftar isi 220 px, menempel di kiri, berupa `<nav aria-label="Isi hasil">` dengan tautan ke `<section id>`. Angka di kanannya adalah banyaknya hal yang perlu ditinjau, dibacakan sebagai "1 perlu ditinjau". Bagian yang sedang terlihat memakai `aria-current="true"`.
- Di bawah 900 px, daftar itu menjadi `<select>` "Lompat ke bagian" yang menempel di atas.
- Satu halaman bergulir, bukan tab bertingkat, supaya Ctrl+F dan cetak tetap bekerja.
- Bagian yang tidak berlaku tidak ditampilkan (misalnya Mediasi tanpa rute tidak langsung), kecuali ketiadaannya perlu dijelaskan (konstruk satu indikator, konstruk formatif).
- "Lainnya" memuat: Unduh semua tabel, Unduh skrip R, Simpan gambar model.

## 2. Ringkasan

Tiga blok, berurutan, muat dalam satu layar untuk model sampai lima jalur.

**A. Kalimat pembuka.** Tepat satu, menurut keadaan:

| Keadaan | Teks |
|---|---|
| Solusi tidak sah | **Hasil ini belum dapat dipakai.** {sebab}. {tindakan}. |
| Pengukuran bermasalah | **Perbaiki pengukuran dahulu.** {n} hal perlu dibenahi sebelum jalur ditafsirkan. |
| Perlu ditinjau | **Hasil dapat dibaca, dengan {n} catatan.** |
| Tanpa bootstrap | **Kekuatan jalur sudah dihitung, tetapi ketidakpastiannya belum.** Pilih sampel bootstrap 5.000, lalu tekan Hitung. |
| Tanpa masalah | **Tidak ada masalah yang ditemukan pada pemeriksaan yang tersedia.** |

Urutan prioritas dari atas ke bawah. Kalimat terakhir sengaja tidak berbunyi "model Anda baik".

**B. Yang perlu ditinjau.** Hanya temuan `bad`, lalu `warn`, paling banyak lima, sisanya di balik "Tampilkan {n} lainnya". Setiap butir: label status, judul, satu kalimat arti, satu kalimat tindakan, lalu tautan **Lihat di tabel** dan **Lihat di kanvas**. Pemeriksaan yang lolos diringkas dalam `<details>`: "7 pemeriksaan tidak menemukan masalah".

**C. Jawaban per jalur.** Contoh dari data contoh:

| Jalur | Koefisien | Interval 95% | Jawaban |
|---|---|---|---|
| Kualitas → Kepuasan | 0,414 | 0,304 sampai 0,524 | Didukung, arah positif |
| Citra → Kepuasan | 0,205 | 0,088 sampai 0,321 | Didukung, arah positif |
| Kepuasan → Loyalitas | 0,482 | 0,383 sampai 0,581 | Didukung, arah positif |

Di bawahnya: "Cocokkan arahnya dengan hipotesis Anda. Hasil ini menunjukkan kesesuaian dengan model, bukan bukti sebab-akibat."

Kosakata jawaban tertutup: `Didukung, arah positif`, `Didukung, arah negatif`, `Belum didukung`, `Tahan dulu`, `Belum diuji`. Jangan memakai "diterima", "ditolak", "terbukti", atau "tidak berpengaruh".

## 3. Gerbang evaluasi

| Tahap | Syarat berhenti | Akibat |
|---|---|---|
| 0. Kelayakan solusi | `is_admissible()` gagal (M1) | Hanya sebab, tindakan, dan Rincian yang tampil. Jawaban, contoh kalimat, dan angka kanvas disembunyikan. |
| 1. Pengukuran | Ada temuan `bad` | Tabel struktural tetap terbuka, tetapi setiap jawaban menjadi "Tahan dulu". Contoh kalimat struktural disembunyikan. |
| 1. Pengukuran | Hanya `warn` | Jawaban tampil, diawali "Baca bersama {n} catatan pengukuran". |
| 2. Struktural | Tidak ada penghentian | VIF, jalur, R², f², mediasi, prediksi. |

Agar gerbang bekerja pada bukti M6 (rho 0,42 sekarang hanya `warn`), rho_A atau rho_C di bawah 0,60 menjadi `bad`; 0,60 sampai 0,70 tetap `warn` dengan catatan "kadang diterima pada penelitian eksploratif". Alfa negatif juga `bad`: "Ada butir yang arahnya terbalik." Saat ini alfa tidak dinilai sama sekali.

Teks muatan dipisah:
- Muatan ≤ -0,40: "**CIT3 tampaknya berarah terbalik** (muatan -0,845). Periksa bunyi butirnya. Bila memang pernyataan negatif, kodekan ulang di data, lalu hitung lagi."
- Muatan di antara -0,40 dan 0,40: "**KUA3 hampir tidak mengukur Kualitas** (muatan -0,155). Periksa isi butir dan pengodeannya sebelum mempertimbangkan penghapusan."

## 4. Istilah

Padanan Inggris selalu terlihat di kepala tabel sebagai baris kedua yang lebih kecil, bukan di tooltip, karena tooltip tidak ikut tercetak dan sulit dipakai di tablet. Satu daftar istilah dipakai layar, laporan, dan CSV.

| Label layar | Padanan |
|---|---|
| Muatan | Outer loadings |
| Bobot | Outer weights |
| Alfa Cronbach | Cronbach's alpha |
| Reliabilitas rho_A | Composite reliability (rho_a) |
| Reliabilitas komposit | Composite reliability (rho_c) |
| AVE | Average variance extracted |
| HTMT | Heterotrait-monotrait ratio |
| Kriteria Fornell-Larcker | Fornell-Larcker criterion |
| VIF indikator / VIF antarprediktor | Outer VIF / Inner VIF |
| Koefisien jalur | Path coefficients, Original sample (O) |
| Galat baku | Standard deviation (STDEV) |
| Nilai t / Nilai p | T statistics / P values |
| Interval 95% | 2.5% dan 97.5% |
| Besar pengaruh f² | f-square |
| R² / R² terkoreksi | R-square / R-square adjusted |
| Pengaruh tidak langsung | Specific indirect effects |
| Pengaruh total | Total effects |
| Q²predict | Q²predict |
| SRMR model jenuh / model estimasi | Saturated model / Estimated model |

Kepala Interval mengikuti `level`; padanan 2.5% dan 97.5% hanya untuk 95%. Setiap tabel diawali satu kalimat "Untuk apa" dan satu baris "Pedoman", misalnya: "Pedoman: 0,708 atau lebih. Di antara 0,40 dan 0,708, pertimbangkan AVE dan makna konstruk." Sumber pedoman ada di Rincian.

## 5. Tabel

| Urutan | Bagian | Kolom |
|---|---|---|
| 1 | Indikator reflektif | Konstruk, Indikator, Muatan, Interval, Catatan |
| 2 | Indikator formatif | Konstruk, Indikator, Bobot, Interval bobot, Muatan, VIF, Catatan |
| 3 | Reliabilitas dan validitas konvergen | Konstruk, Alfa, rho_A, rho_C, AVE, Catatan |
| 4 | HTMT | Pasangan, HTMT, Batas atas 95% satu sisi, Catatan |
| 5 | Fornell-Larcker | matriks, dilipat dalam `<details>` |
| 6 | VIF antarprediktor | Tujuan, Prediktor, VIF, Catatan |
| 7 | Koefisien jalur | Jalur, Koefisien, Galat baku, t, p, Interval, f², Jawaban |
| 8 | R² | Konstruk, R², R² terkoreksi |
| 9 | Mediasi | Rute, Pengaruh tidak langsung, Interval, Jawaban |
| 10 | Pengaruh total | dilipat |
| 11 | PLSpredict | per konstruk, target akhir dahulu |
| 12 | SRMR | di Rincian, jenuh dan estimasi |

- **Penanda.** Sel bermasalah: latar pucat, angka tebal, garis kiri 3 px. Alasannya selalu tertulis di kolom Catatan ("di bawah 0,40"), jadi tidak bergantung pada warna. Sel yang memenuhi pedoman tidak diwarnai hijau: ambang adalah pedoman, dan tabel yang serbahijau menyembunyikan satu sel merah.
- **Urutan baris** mengikuti model, bukan tingkat masalah, supaya sama dengan kuesioner. Indikator dikelompokkan per konstruk. Bila baris lebih dari 12 dan ada penanda, sediakan kotak centang "Hanya yang perlu ditinjau".
- **Konstruk satu indikator** tetap mendapat baris: "Tidak dapat dinilai dari satu indikator" (M14).
- **f²** diberi kata: di bawah 0,02 sangat kecil; 0,02 kecil; 0,15 sedang; 0,35 besar. R² tidak diberi kata mutu; tulis "Bandingkan dengan penelitian sejenis."
- **p dan interval bertentangan** (M8): "Interval dan nilai p berbeda di dekat batas. Aplikasi memakai interval; laporkan keduanya."
- **Salin tabel** ada di setiap tabel: menaruh HTML dan teks bertab ke papan klip agar dapat ditempel ke Word atau Excel. CSV hanya lewat "Unduh semua tabel", satu berkas per tabel, pemisah titik koma, desimal koma, judul kolom seperti di layar, UTF-8 dengan BOM. Penempelan ke Word dan pembukaan di Excel berpengaturan Indonesia harus diuji sebelum dirilis.

## 6. Kaitan temuan, tabel, dan kanvas

- **Lihat di tabel**: gulir ke baris pertama, fokuskan baris itu (`tabindex="-1"`), sorot semua baris sasaran sampai pengguna memilih yang lain. Lipatan yang menutupinya dibuka.
- **Lihat di kanvas**: pindah ke tab model, pilih dan pusatkan unsurnya. Di atas kanvas muncul tombol **Kembali ke hasil** yang memulihkan posisi gulir dan fokus.
- **Dari kanvas ke hasil**: bila hasil masih berlaku, panel kanan menampilkan ringkasan unsur terpilih. Jalur: koefisien, interval, jawaban. Konstruk: rho_C, AVE, R², muatan terendah. Di bawahnya tautan **Lihat selengkapnya**.
- Kanvas menandai unsur bermasalah dengan garis tepi lebih tebal dan tanda seru, dengan alasan di `aria-label`. Garis putus-putus tetap berarti "belum didukung", dan artinya ditulis di legenda.

Kontrak data yang diperlukan. R menetapkan status dan sasaran; JavaScript tidak boleh menyimpan ambang:

```json
{"id": "loading_reversed", "stage": "measurement", "status": "bad",
 "title": "CIT3 tampaknya berarah terbalik", "text": "...", "action": "...",
 "targets": [{"table": "indicators", "row": "CIT3", "column": "loading",
              "note": "arah terbalik"}]}
```

`stage`: `solution`, `measurement`, `structural`, `prediction`, `note`. Hasil juga memuat `answers` per jalur dan rute. Laporan R memakai `targets` yang sama, sehingga penanda layar dan laporan tidak dapat berbeda. Fungsi `judge_*` tidak boleh berhenti pada temuan pertama (M11).

## 7. Bahan skripsi

Kalimat dibuat dari angka hasil, dengan tombol **Salin** per paragraf. Pengantar: "Contoh ini perlu Anda sesuaikan dengan teori dan konteks penelitian." Templat:

- **Metode.** "Data 250 responden dianalisis dengan PLS-SEM memakai JalurPLS {versi} (skema path). Ketidakpastian dinilai dengan 5.000 sampel bootstrap dan interval kepercayaan persentil 95%."
- **Pengukuran.** "Muatan indikator berkisar antara 0,824 dan 0,869. Nilai rho_A dan rho_C semua konstruk melampaui 0,70, dan AVE berkisar antara 0,700 dan 0,734. Nilai HTMT tertinggi adalah 0,611 (Kualitas dan Kepuasan)."
- **Jalur didukung.** "Kualitas berhubungan positif dengan Kepuasan (β = 0,414; interval 95% [0,304; 0,524]; f² = 0,202). Data ini sesuai dengan arah yang digambarkan dalam model."
- **Jalur belum didukung.** "Data ini belum cukup untuk mendukung hubungan {A} dengan {B} (β = ...; interval 95% [...; ...]). Hasil ini tidak membuktikan bahwa hubungannya tidak ada."
- **R².** "Model menjelaskan 27,9% ragam Kepuasan dan 23,2% ragam Loyalitas."
- **Mediasi.** "Pengaruh tidak langsung Kualitas terhadap Loyalitas melalui Kepuasan sebesar 0,199 (interval 95% [0,136; 0,274])." Bila jalur langsung tidak ada dalam model, tambahkan: "Jenis mediasinya tidak dapat ditentukan karena model tidak memuat jalur langsung."

Aturan: kalimat pengukuran hanya menyebut ambang yang benar-benar dipenuhi; bila ada pengecualian, konstruk atau butirnya disebut. Bila bootstrap kurang dari 5.000, ganti seluruh bagian dengan "Hitung ulang dengan 5.000 sampel sebelum menulis laporan." Bila gerbang pengukuran tertutup, hanya kalimat Metode dan Pengukuran yang tampil.

## 8. Laporan unduhan

Satu berkas HTML mandiri, `laporan-pls-sem.html`, dengan urutan yang sama dengan layar: identitas analisis (tanggal, versi, n, metode, pengaturan, benih), gambar model, ringkasan, pengukuran, struktural, contoh kalimat, Rincian (pedoman dan sumber, daftar istilah, pemeriksaan silang). Penjelasan, Catatan, dan penanda ikut serta. Gaya cetak A4: kepala tabel berulang, baris tidak terpotong, bagian terlipat dibuka. Gambar model diambil saat perhitungan selesai, bukan saat tombol ditekan (N2, J2).

Pemeriksaan silang dipindahkan dari kotak teratas ke Rincian bila cocok. Bila tidak cocok, ia menjadi temuan `bad` tahap 0. Bila cSEM tidak tersedia, termasuk kemungkinan pada versi WebAssembly, tulis "Belum diperiksa silang. Skrip R dapat menjalankan pemeriksaan ini." Jangan menampilkannya sebagai lolos.

## 9. Hasil usang

`state.results` menyimpan `{output, dataVersion, structure, settings, diagram, finishedAt}`. Status usang dihitung dengan membandingkan potret ini dengan keadaan sekarang; tidak disimpan sebagai bendera. Akibatnya, mengurungkan perubahan memulihkan hasil tanpa bootstrap ulang (J12).

| Perubahan | Hasil |
|---|---|
| Letak konstruk | Tetap berlaku |
| Model, kode kosong, atau pengaturan | Usang: tetap dapat dibaca, dengan bilah |
| Membuka data atau proyek lain | Dihapus |
| Perubahan saat menghitung | Hasil ditampilkan sebagai usang, bukan dibuang; bila datanya diganti, perhitungan dibatalkan |

Bilah di atas Hasil: "**Hasil ini belum mengikuti perubahan terakhir.** Yang berubah: metode (PLS-SEM menjadi PLSc). **[Hitung ulang]**". Selama usang: tab bertuliskan "Hasil (lama)", angka di kanvas dan ringkasan di panel kanan disembunyikan, dan laporan yang diunduh diberi nama `laporan-pls-sem-lama.html`. Isinya tetap konsisten karena memakai potretnya sendiri. Ganti nama konstruk juga membuat hasil usang; kerugian ini diterima agar aturannya tunggal.

## 10. Yang tidak dibuat

- Skor mutu gabungan, lampu lalu lintas model, atau gelar "model baik".
- Tombol "hapus indikator bermasalah" atau saran penghapusan otomatis: mendorong pencarian hasil yang signifikan.
- Bintang signifikansi (`***`).
- Tab bertingkat, dasbor kartu, dan grafik batang untuk setiap ukuran.
- Layar terbelah kanvas dan tabel: pada 1366 px keduanya terlalu sempit.
- Pengaturan ambang oleh pengguna.
- Isian arah hipotesis pada versi ini; cukup pengingat untuk mencocokkan arah.
- Ekspor DOCX, XLSX, atau PDF tersendiri; cukup HTML yang dapat dicetak, Salin tabel, dan CSV.
- Penulisan bab otomatis atau kalimat "hipotesis diterima".

## 11. Kriteria penerimaan

1. Kasus rusak (KUA3 diacak, CIT3 dibalik): kalimat pembuka "Perbaiki pengukuran dahulu", ketiga jawaban "Tahan dulu", dan tidak ada contoh kalimat struktural.
2. Pada 1366x768, kalimat pembuka dan ketiga jawaban data contoh terlihat tanpa menggulir.
3. Setiap temuan `bad` dan `warn` yang menyebut indikator, konstruk, atau jalur mempunyai sasaran yang ada di tabel.
4. Ubah PLS-SEM menjadi PLSc: bilah usang muncul; kembalikan: bilah hilang tanpa menghitung ulang.
5. Laporan memuat gambar dengan lebar viewBox lebih dari 100 dan penanda yang sama dengan layar.
6. Seluruh alur temuan, tabel, kanvas, lalu kembali dapat dilakukan dengan papan ketik dan fokus tidak pernah jatuh ke `body`.
7. Kata "terbukti", "diterima", "ditolak", dan "menyebabkan" tidak muncul sebagai putusan di layar maupun di laporan.

Urutan pembangunan: kontrak temuan dan gerbang di R; potret dan bilah usang; Ringkasan; tabel berpenanda dan istilah; kaitan ke kanvas; laporan; bahan skripsi.

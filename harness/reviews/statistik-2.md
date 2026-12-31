# Tinjauan statistik dan pemodelan, putaran 2

Yang diperiksa: salinan beku /home/claude/snap, dimuat langsung dari `R/`. Saat laporan ditulis, `diff -rq` terhadap /home/claude/simpulsem/R tidak menunjukkan perbedaan. Aplikasi rakitan dan tampilan peramban tidak diuji.
Skrip: /tmp/st2/{cek,cek2,sim,sim2,sim3}.R. Simulasi: 200 ulangan, 200 sampel bootstrap, jadi galat Monte Carlo cakupan sekitar ±0,03 sampai ±0,05 (lebih besar pada kelompok kecil). Total simulasi melewati batas 4 menit (sekitar 9 menit) karena satu percobaan pertama terhenti oleh batas waktu dan penyebab U2 perlu dipisahkan.

## Status temuan putaran 1

| ID | Status | Bukti |
|---|---|---|
| T1 | tertutup | Temuan "Bandingkan dengan PLSc" muncul bila ada konstruk endogen dengan lebih dari satu prediktor |
| T2 | tertutup | Skrip dengan kode -99 memberi tabel jalur yang sama (`all.equal` TRUE) |
| T3 | tertutup, satu sisa minor | RMSE PUAS/SAT1 kini 1,216 (dahulu 1,043; pada sel teramati 1,212). Peringatan >5% muncul. Sisa: U4 |
| T4 | sebagian, turun ke minor | "Tinggi" pada data acak: 14 menjadi 3 dari 60. Sisa: U5 |
| T5 | tertutup untuk kasus asal | Estimasi 1,233 kini "tidak admissible" dan jalur ditahan. Perbaikannya menimbulkan U2 |
| T6 | tertutup | Indikator hampir konstan: analisis selesai, PLSpredict dilaporkan tidak tersedia |
| T8 | tertutup | Ambang n = 100: 0,249 / 0,280 / 0,342 untuk 90 / 95 / 99%, dua sisi |
| T9, T10 | masih terbuka (minor) | Tidak ada catatan uji berganda atau data ordinal di keluaran `interpret_pls()` |
| T11, T12 | tertutup | Batas atas HTMT diperiksa; dokumentasi contoh menjelaskan atenuasi |
| T7 | tidak diuji ulang | Dokumentasi `bootstrap_pls()` kini menyebut p dan interval dapat berbeda |
| T13 | sebagian (nit) | -0,0001 kini "0,000"; 0,89996 tetap "0,900" |

## Pertanyaan dan jawaban

1. **Apakah menyamakan tanda dengan sampel asli netral terhadap uji jalur nol?** Tidak bila bobot lemah teridentifikasi. Lihat U1. Pada muatan 0,8 tidak ada beda (tolak 8,5% dengan kedua cara).
2. **Apakah membuang sampel tidak sah memperbaiki interval?** Tidak; pada n kecil justru merusaknya. Lihat U2. Pada koefisien 0,9 (muatan 0,7) aman: cakupan 0,978 (n = 100) dan 0,944 (n = 250), hampir sama dengan bila semua disimpan.
3. **Apakah PLS standar memang "selalu sah" seperti komentar kode?** Komentarnya benar, kodenya tidak mengikuti. Lihat U3.
4. **Apakah imputasi sudah per sampel dan per lipatan?** Ya. `bootstrap_draw()` mengirim data mentah dengan NA ke `fit_matrix()`, dan `predict_fold()` memakai rerata data latih; sel uji kosong tidak dinilai. Bertahan. Cakupan bootstrap dengan data kosong tidak disimulasikan ulang.
5. **Apakah kalimat kedua bahasa benar dan setara?** Isi Inggris dan Indonesia setara pada semua temuan yang muncul di data contoh. Yang keliru: U3 (saran berputar), U4 (casewise), U5, U6.

## Temuan baru

- [ ] [U1][major] R/algorithm.R:70,75 dan R/bootstrap.R:77 — Tanda setiap sampel bootstrap diarahkan ke skor sampel asli, padahal sampel asli dipilih searah hubungan yang kebetulan terlihat. Akibatnya koefisien bootstrap terdorong menjauhi nol dan galat jenis I naik. Bukti pada sampel bootstrap yang sama, hanya aturan tanda yang diganti (dua konstruk, 3 indikator bermuatan 0,5, n = 100): hubungan nol ditolak 12,4% (aplikasi) melawan 2,8% (mayoritas indikator, aturan putaran 1); tandanya berbeda pada 21% sampel. Koefisien 0,2: cakupan nilai limit 0,789 melawan 0,892. Saran: kembalikan `orient()` ke jumlah indikator pada bootstrap (`model$outer`); bobot asli tetap boleh menjadi titik awal iterasi. Bila penyelarasan dipertahankan untuk konstruk formatif atau indikator terbalik, batasi pada konstruk itu.
- [ ] [U2][major] R/bootstrap.R:81, R/estimate.R:85 — Pada PLSc, sampel dengan rho_A > 1 dibuang walau korelasi konstruknya wajar. Pembuangan ini tidak acak: jalur pada sampel yang dibuang lebih kecil. Bukti (koefisien 0,5; muatan 0,8; n = 50): 45% sampel dibuang, padahal hanya 0,4% yang korelasinya > 1; rerata jalur 0,615 pada yang dipertahankan dan 0,527 pada yang dibuang. Dari 121 estimasi yang sah, 51 tidak mendapat interval ("lebih dari separuh"). Pada 70 sisanya cakupan 0,686, melawan 0,829 bila semua disimpan; pada semua 121, cakupan simpan-semua 0,901. Pada n = 100: 31% dibuang, cakupan 0,946 melawan 0,959. Saran: buang hanya bila korelasi, R², atau kepositifan matriks yang mustahil; sampel dengan hanya rho_A atau loading > 1 dipakai tetapi dihitung dan dilaporkan.
- [ ] [U3][major] R/estimate.R:85, R/analysis.R:28, R/interpret.R:81-90 — PLS standar ditolak seluruhnya bila rho_A > 1, padahal jalur PLS standar tidak memakai rho_A. Bootstrap dan jawaban ditahan. Bukti, bagian data yang ditolak dari 200: 47% (koefisien 0, muatan 0,8, n = 100), 18,5% (0,2; 0,7; n = 100), 16% (0,3; 0,7; n = 60), 3,5% (0,3; 0,7; n = 200). Satu-satunya alasan ialah rho_A. Hasil lemah lebih sering disembunyikan, sehingga yang terlapor cenderung signifikan. Pesannya menyuruh pengguna PLS standar untuk "laporkan PLS-SEM standar". Saran: jangan jadikan rho_A > 1 syarat sah bila `consistent = FALSE`; jadikan temuan `warn` di tahap pengukuran, dan bedakan kalimat untuk PLS standar dan PLSc.
- [ ] [U4][minor] R/data.R:229-233, R/interpret.R:96-104 — (a) Pengguna casewise tetap diberi tahu "Mean replacement mengecilkan varians… Bandingkan dengan casewise deletion". Bukti: `missing = "casewise"`, 122 dari 150 dipakai, kalimat itu muncul. (b) Responden tanpa satu pun jawaban tetap dihitung: 30 dari 100 baris kosong, `n_used = 100`. Ini memperbesar n pada bootstrap dan perkiraan power. Saran: buat kalimat sendiri untuk casewise (berapa responden dibuang, risiko bias bila kosongnya tidak acak), dan buang baris yang seluruhnya kosong.
- [ ] [U5][minor] R/interpret.R:398-408 — Predictive power "tinggi" tetap muncul tanpa besarnya Q²predict. Bukti: data acak n = 60 dengan Q²predict 0,02 / 0,04 / 0,09 dinilai "tinggi". Saran: tulis rentang Q²predict di kalimatnya dan jelaskan bahwa kata itu relatif terhadap linear regression.
- [ ] [U6][minor] R/interpret.R:319,328 — "Indirect-only (full mediation)" disimpulkan dari jalur langsung yang tidak signifikan, bertentangan dengan kalimat aplikasi sendiri bahwa hal itu bukan bukti hubungan nol. Bukti: pengaruh langsung sebenarnya 0,2, n = 150: 21 dari 80 ulangan diberi label full mediation. Saran: tulis "jalur langsung belum didukung data (sering disebut full mediation)" dan ingatkan bahwa power dapat menjadi sebabnya.

Putusan: CHANGES-REQUESTED

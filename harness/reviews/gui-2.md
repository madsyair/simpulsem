# Tinjauan GUI putaran 2: kanvas, tata letak, papan ketik, sentuh, kontras

Diuji pada salinan beku /home/claude/snap/dist di Chromium (playwright), layar 1366x650 (ruang halaman laptop 1366x768) dan 1024x700 dengan sentuhan CDP, serta 768x1024. Model: mediasi, mediasi berantai (6 jalur), dan 6 konstruk x 10 indikator (8 jalur) dengan data buatan. Skrip dan gambar: /tmp/g2 (`a.mjs` tata letak, `b.mjs` papan ketik, `t.mjs` sentuh, `c.mjs` kontras dan sorotan, `d.mjs`, `e.mjs`, `f.mjs`). Semua baris merujuk ke salinan beku. Tidak diuji: pembaca layar sungguhan, tablet fisik, Safari, Firefox.

Tidak diulang karena sudah diketahui: konstruk baru bertumpuk, bilah menutupi konstruk tengah, klik lalu Delete.

## Tujuh uji penerimaan

| # | Uji | Hasil |
|---|---|---|
| 1 | Tanpa tumpukan, jalur tidak menembus objek | Lulus: 0 kotak bertumpuk di layar dan 0 jalur menembus (`collisions()`, e.mjs) pada ketiga model |
| 2 | Titik tengah jalur mengembalikan jalur itu | Lulus pada ketiga model dengan indikator; 2 dari 8 gagal pada model 6 konstruk saat indikator disembunyikan (G2) |
| 3 | Seluruh alur tanpa tetikus | Sebagian: membuat 3 konstruk, menarik 2 jalur, dan (uji terpisah, e.mjs) menekan Calculate berhasil; mengubah isi konstruk tidak bisa (G3). |
| 4 | Fokus tidak jatuh ke BODY | Lulus untuk J, Enter, F2, Alt+panah, Delete di kanvas; gagal pada tombol panduan (G9) |
| 5 | Seret dengan sentuhan | Lulus: indikator, konstruk, jalur; tetapi daftar tidak bisa digulir (G1) |
| 6 | Sorotan dua arah | Lulus: 1 jalur dan 1 baris, dari kedua arah |
| 7 | Gambar laporan lebih lebar dari 300 | Lulus: 1382, diunduh dari tahap Results |

## Temuan

- [ ] [G1][major] app/style.css:47 — Di tablet, daftar indikator tidak bisa digulir dengan jari, karena seluruh label memakai `touch-action: none`. Bukti: 60 indikator, tinggi isi 1746 px dalam kotak 238 px; usapan ke atas pada label menghasilkan `scrollTop` 0. Sebagian besar indikator tidak terjangkau. Saran: `touch-action: pan-y` pada label dan pegangan seret tersendiri (`touch-action: none`) di kirinya.
- [ ] [G2][major] app/js/canvas.js:78-81,107 — Angka koefisien dicoret jalur lain, karena setiap angka digambar bersama jalurnya dan jalur berikutnya digambar di atasnya. Bukti: model 6 konstruk, indikator disembunyikan, Rapikan: 0,263 dan 0,360 tercoret sehingga angkanya sulit dibaca (z.png). Kode gambar ini juga dipakai untuk unduhan dan laporan. Saran: gambar semua angka di lapisan terakhir, dan `labelPoint()` (layout.js:137) ikut menghindari jalur lain, bukan hanya angka lain.
- [ ] [G3][major] app/js/canvas.js:287-290, app/js/main.js:87 — Mengubah isi konstruk hanya bisa dengan menyeret. Indikator bebas tidak dapat dimasukkan ke konstruk yang sudah ada lewat tombol, dan indikator di kanvas tidak dapat difokuskan (0 dari 6), sehingga tidak bisa dilepas dengan papan ketik. Panduannya pun hanya menyebut "Drag indicators onto it". Ini melanggar AC-FR-002.1 dan WCAG 2.1.1 serta 2.5.7. Bukti: daftar semua tombol di b.mjs. Saran: tombol "Tambahkan ke [konstruk]" di samping Buat konstruk saat ada yang dicentang, dan daftar indikator dengan tombol lepas di bilah konstruk.
- [ ] [G4][major] app/js/canvas.js:370-377 — Teks kanvas terlalu kecil pada layar sasaran, tanpa saran jalan keluar. Bukti sesudah Rapikan, teks indikator: 6 konstruk x 10 indikator di 1366x650 = 4,8 px (zoom 0,40); mediasi 3 konstruk di 1024x700 = 7,7 px; mediasi berantai di 1024x700 = 6 px. Pegangan jalur ikut mengecil menjadi 9 sampai 14 px, di bawah 24 px. Model 6 konstruk itu muat pada zoom 1,25 bila indikator disembunyikan. Saran: bila zoom muat < 0,75, sembunyikan indikator otomatis dan beri tahu; pegangan berukuran tetap di layar; kecilkan panel kiri atau buat bisa dilipat di bawah 1100 px.
- [ ] [G5][minor] app/js/main.js:372-377 — Isian Tambah jalur memilih konstruk yang sama untuk Dari dan Ke. Bukti: buat Satu, Dua, Tiga lewat formulir, tekan Add path: "A construct cannot point to itself." Penyebabnya, pilihan Ke sudah terisi ketika baru ada satu konstruk. Saran: isi Ke dengan tujuan sah pertama bagi Dari, dan matikan tujuan yang tidak sah.
- [ ] [G6][minor] app/js/canvas.js:18 — Garis putus-putus (interval memuat nol) tidak dijelaskan di mana pun. Bukti: pencarian "dashed" dan "putus" di js, index.html, dan R kosong; label pembaca layar jalur dibuat hanya dari nama dan angka (canvas.js:105). Saran: legenda singkat di kanvas, gambar, dan laporan bila ada jalur putus-putus; tambahkan "interval memuat nol" ke aria-label.
- [ ] [G7][minor] app/style.css:66 — Teks Indonesia muncul dalam mode Inggris: "Outer loadings and weights · perlu ditinjau" pada `lang="en"`. Saran: tulis lewat `t()` di results.js, bukan di CSS.
- [ ] [G8][minor] app/js/results.js:58-61 — Baris "Answer for each path" dapat difokuskan, tetapi Enter tidak berbuat apa-apa; klik membuka kanvas. Bukti: f.mjs. Saran: tangani Enter, atau jadikan nama jalur sebuah tombol.
- [ ] [G9][minor] app/js/main.js:245-257 — Menekan Continue to model lewat papan ketik memindahkan fokus ke BODY, karena tombolnya disembunyikan. Saran: `showView()` memindahkan fokus ke judul atau wilayah tahap baru.
- [ ] [G10][minor] app/js/canvas.js:327-334 — Fokus papan ketik dapat berpindah ke konstruk di luar layar. Bukti: perbesar 5 kali, tekan panah: 2 dari 3 konstruk terfokus tidak tampak. Saran: geser pandangan seperlunya di `focusNext()` dan `focusTarget()`.
- [ ] [G11][minor] app/js/canvas.js:190-205,243 — Esc tidak membatalkan seretan. Bukti: Esc di tengah seretan konstruk, lalu lepas: tetap bergeser 80 px. Saran: Esc mengembalikan letak asal dan membatalkan seretan indikator.
- [ ] [G12][minor] app/js/canvas.js:259-266 — Mencubit dengan dua jari menggeser kanvas, bukan memperbesar. Bukti: skala tetap 0,70, kanvas bergeser 220 px. Tombol + dan − tetap berfungsi. Saran: lacak dua penunjuk dan pakai `zoomAt()`.
- [ ] [G13][nit] app/style.css:49-50 — Tombol di daftar jalur patah menjadi "Remov/e" dan "Hapu/s" (sudah disebut N23); di 1024 px berbahasa Indonesia tombol kepala halaman juga patah dua baris. Saran: `white-space: nowrap; flex: none` pada tombol.

## Pertanyaan Sokratik

1. **Apakah angka yang digeser agar tidak bertabrakan memang terbaca?** Tidak selalu. Algoritmanya hanya membandingkan angka dengan angka, padahal penghalangnya jalur (G2).
2. **"Bisa dengan papan ketik": untuk tugas apa?** Membuat dan menghubungkan, ya. Memperbaiki konstruk yang salah isi, tidak (G3). Pemula justru sering memerlukan yang kedua.
3. **Apakah `touch-action: none` yang membuat seretan bekerja merusak hal lain?** Ya, guliran daftar (G1).
4. **Rapikan tidak menumpuk; apakah hasilnya juga terbaca?** Tidak pada layar sasaran (G4). Uji tata letak perlu memeriksa ukuran teks di layar, bukan hanya tumpukan.
5. **Apakah warna memenuhi AA setelah diganti?** Ya. Pemindaian semua teks HTML di tahap Model dan Results hanya menemukan tombol mati "Create construct" 4,01, yang dikecualikan WCAG. Bertahan.
6. **Apakah menggeser konstruk membuat hasil dianggap usang?** Tidak; panduan tetap "Calculation finished". Bertahan.

Putusan: CHANGES-REQUESTED

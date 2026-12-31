# Tinjauan JavaScript, HTML, CSS, dan peluncur — putaran 2

Cara uji: Chromium (playwright) terhadap `dist/` di port 8202 (`app/js` dan `dist/js` identik); aplikasi desktop Linux lewat xvfb. Skrip: `/tmp/js2/{a..i}.cjs`. Hanya Chromium; versi Windows dan macOS tidak diuji.

## Status temuan putaran 1

| ID | Status | Bukti |
|---|---|---|
| J1 | tertutup | Data diganti saat menghitung: hasil lama tampil dengan peringatan "older than your latest changes (data)" |
| J2 | tertutup | SVG di laporan 812x116 dan berisi model; tetapi lihat K4 |
| J3 | sebagian | Kode tersimpan dan divalidasi setelah Apply; tanpa Apply masih diabaikan, lihat K6 |
| J4 | tertutup | Data yang cocok mempertahankan model; data lain dapat di-undo (0 lalu 2 konstruk) |
| J5 | tertutup di web | Simpan otomatis dan `beforeunload`; desktop lihat K8, dua tab lihat K5 |
| J6 | tertutup | JSON rusak, tanpa `paths`, jalur ke konstruk yang tidak ada: ditolak, pekerjaan tetap ada; sisa kecil di K9 |
| J7 | sebagian | Enter dan Alt+panah mempertahankan fokus; hapus dan ganti jenis tidak, lihat K7 |
| J8 | tertutup | Panah pada select tidak menambah jalur; ada tombol Add path |
| J9 | tertutup | Jalur langsung melengkung di atas mediator (/tmp/js2/j9.png) |
| J10 | tertutup | Bagian Method dan peringatan hasil lama; tetapi lihat K1 |
| J11 | tidak berlaku | Tidak ada pekerjaan di server; pembatalan selesai dalam 0,4 detik |
| J12, J14 | tertutup | Undo geseran mempertahankan hasil; 6x10 indikator: 0 kotak bertumpuk |

## Temuan baru

- [ ] [K1][blocker] app/js/engine.js:93-97,112; main.js:590-602; R/webapp.R:39-49,76 — Ganti bahasa sesudah pembatalan mencampur dua analisis. `web_estimate()` langsung menimpa `web_state$fit` dan `settings`, sedangkan `web_present()` menyusun hasil dari keadaan itu bersama bootstrap lama. Bukti: PLS 500 sampel memberi 0,414 [0,317; 0,525]; hitung PLSc 10.000 lalu batalkan; ganti bahasa: layar menampilkan 0,518 [0,317; 0,525], "PLSc", "10.000 sampel". Interval itu berasal dari PLS 500 sampel. Setelah pengaturan dikembalikan, hasil palsu tampil tanpa peringatan dan tombol yang ditawarkan hanya "See results". Saran: simpan keadaan sementara di `web_estimate()`, pindahkan menjadi hasil hanya di `web_result()`; `web_present()` membaca hasil yang sudah lengkap. Tambahkan uji batal lalu ganti bahasa.
- [ ] [K2][blocker] app/js/main.js:417-425 (`rename`), canvas.js:337; model.js:50 — Ganti nama lalu Draw path merusak proyek yang tersimpan. `rename` ditunda sampai tombol tetikus dilepas, sehingga `connecting` memegang nama lama, dan `pathProblem()` tidak memeriksa apakah konstruknya ada. Bukti: ganti Image menjadi Brand, klik Draw path, klik Loyalty: "Cannot read properties of undefined (reading 'x')", tetapi statusnya "Saved in this browser"; muat ulang: 0 konstruk dan data hilang tanpa pesan, karena `restore()` menolaknya diam-diam (main.js:665). Jalan lain: J pada konstruk, Ctrl+Z yang membatalkan namanya, klik tujuan. Saran: `pathProblem()` menolak nama yang tidak ada; `connecting` diperbarui saat ganti nama dan dikosongkan saat undo atau hapus; jangan simpan model yang gagal `validModel()`; beri tahu bila simpanan tidak dapat dibuka dan tawarkan berkasnya.
- [ ] [K3][blocker] app/js/main.js:460 (`recalculate`), 162; engine.js:108; R/webapp.R:39-49 — Dua perhitungan dapat berjalan bersamaan pada keadaan R yang sama dan menghasilkan interval yang salah. Tombol Recalculate di peringatan Hasil tidak memeriksa `state.running`. Bukti (`a.cjs`): hitung PLS 5.000, ganti ke PLSc saat berjalan, buka Results, klik Recalculate: tampil PLSc 0,518 [0,345; 0,667], sedangkan PLSc 5.000 yang dihitung sendiri memberi [0,364; 0,672] (`k.cjs`); muncul juga "Cannot set properties of null (setting 'share')". Hasil bergantung pada waktu: dua ulangan dengan jeda lain (`k.cjs`) berakhir pada angka yang benar. Saran: `if (state.running) return` di `calculate()`, sembunyikan tombol selama berjalan, dan simpan objek `running` milik sendiri di callback.
- [ ] [K4][major] app/js/canvas.js:387 — `replaceAll('arrow', 'picture-arrow')` mengubah nama konstruk dan indikator di gambar serta laporan. Bukti: konstruk "Narrow focus" tampil sebagai "Npicture-arrow focus". Saran: ganti hanya id marker dan atribut `marker-end` lewat DOM sebelum diserialkan.
- [ ] [K5][major] app/js/store.js:4 — Dua tab saling menimpa simpanan. Bukti: tab 1 berisi model dengan 2 konstruk dan "Saved in this browser"; buka CSV lain di tab 2; muat ulang tab 1: modelnya hilang, berisi data tab 2, tanpa peringatan. Saran: kunci per proyek dengan daftar, atau `navigator.locks`/`BroadcastChannel` untuk memperingatkan tab kedua.
- [ ] [K6][major] app/index.html:52, app/js/main.js:300 — Kode yang diketik tanpa menekan Apply dibuang diam-diam. Bukti: data skala 1–5 dengan 9 sebagai kosong (tidak dideteksi otomatis), ketik `9`, klik Continue to model: `codes` tersimpan kosong dan isian dikosongkan; 9 dihitung sebagai jawaban. Saran: terapkan juga pada `change`, atau tahan langkah berikutnya selama isian belum diterapkan.
- [ ] [K7][major] app/js/canvas.js:75-85, main.js:369,408-432 — Fokus masih hilang ke BODY sesudah Delete pada konstruk atau jalur, Remove di daftar jalur, dan ganti jenis di bilah. Bukti: `c.cjs`, `document.activeElement` = BODY pada keempatnya. Saran: fokus ke objek berikutnya sesudah hapus; pulihkan fokus ke tombol yang sama di bilah.
- [ ] [K8][major] scripts/sw.template.js:6 — Versi baru dapat menyimpan berkas lama. `cache.addAll()` mengambil dari cache HTTP. Bukti: peladen dengan `max-age=600`, buka v1, terbitkan v2, muat ulang dua kali: cache bernama versi 2 berisi `index.html` dan `main.js` versi 1, dan bertahan sampai rilis berikutnya. Terjadi bila rilis terbit dalam masa simpan cache HTTP sejak berkas terakhir diambil. Saran: `cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))`.
- [ ] [K9][minor] app/js/main.js:519,529 — Catatan impor di berkas proyek tidak diperiksa isinya. Bukti: `import.ignored: [null]` memberi "Cannot read properties of null (reading 'column')" sesudah proyek lama diganti. Saran: periksa bentuk setiap unsur sebelum mengubah keadaan.
- [ ] [K10][minor] desktop/main.cjs:37-38 — Menutup jendela desktop membuang perubahan pada detik terakhir. Bukti: hapus konstruk (sisa 3), tutup, buka lagi: 4 konstruk. Bila penyimpanan otomatis gagal, seluruh pekerjaan hilang tanpa pertanyaan. Saran: simpan segera pada `pagehide`/`visibilitychange`, dan tampilkan dialog bila `unsaved`.
- [ ] [K11][minor] app/js/main.js:417-425 — Ganti nama lalu langsung Calculate atau Save project memakai nama lama. Bukti: ketik "Mutu", klik Calculate: selesai dengan "Something changed since the last calculation" dan nama lama; "Brand" lalu Save project: berkas berisi "Image". Saran: terapkan nama pada `change` secara langsung dan tunda hanya penggantian isi bilah.

## Pertanyaan Sokratik

1. Dari mana asal angka setelah bahasa diganti? Dari keadaan R yang mungkin sudah milik analisis lain: K1, K3.
2. Apakah hasil bergantung pada banyaknya pekerja? Tidak. Tabel struktural 5.000 sampel identik untuk 1, 2, dan 4 pekerja. Di mesin 2 inti: 18,0 detik (1 pekerja) dan 11,5 detik (2 pekerja). Bertahan.
3. Apa yang terjadi bila satu pekerja tidak dapat dimuat? Perhitungan tetap selesai. Bertahan.
4. Apakah "Saved" berarti dapat dibuka lagi? Tidak selalu: K2, K5, K10.
5. Apakah pengguna menerima versi yang diterbitkan? Tidak selalu: K8.
6. Apakah `innerHTML` untuk diagram membuka XSS? Tidak. Nama dengan `"><img onerror>`, `</title>`, dan `<script>` tidak membentuk elemen, baik di aplikasi maupun di laporan. Bertahan; penggantian teksnya yang bermasalah (K4).
7. Apakah menyeret tetap lancar pada 60 indikator? Ya, 3,3 ms per gerakan. Bertahan.

Putusan: CHANGES-REQUESTED

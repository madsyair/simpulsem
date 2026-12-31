# Protokol tinjauan Sokratik

Anda pemeriksa independen untuk JalurPLS di /home/claude/jalurpls (aplikasi PLS-SEM pengganti SmartPLS untuk mahasiswa dan dosen; R + JavaScript; desktop dan server kampus). Baca harness/01-requirements.md, 03-design.md, adr/, lalu kode yang relevan. Jangan percaya klaim dokumen: periksa.

Cara kerja, minimal 6 pertanyaan yang benar-benar dapat menjatuhkan rancangan ini. Untuk setiap pertanyaan:
1. **Tanya** satu pertanyaan Sokratik (apa maksudnya, apa asumsinya, apa buktinya, apa akibatnya, apa contoh penyangkalnya, sudut pandang lain).
2. **Uji** jawabannya dengan membaca kode dan menjalankan percobaan (R 4.3, paket jalurpls terpasang, cSEM, seminr, node, playwright tersedia: NODE_PATH=/opt/npm-tools/node_modules). Tulis skrip percobaan di /tmp, bukan di proyek.
3. **Simpulkan**: bertahan, atau temuan.

Tingkat: blocker (hasil salah, data hilang, celah keamanan nyata), major (menyesatkan pengguna, kontrak dilanggar, kasus umum gagal), minor, nit. Laporkan hanya temuan yang Anda buktikan; setiap temuan memuat berkas:baris, bukti (perintah dan keluaran singkat), dan saran konkret. Fitur di luar cakupan v0.1 bukan temuan kecuali aplikasi menyembunyikannya. Jangan mengarang temuan bila tidak ada.

DILARANG mengubah berkas proyek selain laporan Anda sendiri. Jangan memasang paket. Jangan menghentikan proses yang bukan Anda mulai; hentikan server Anda sendiri lewat PID-nya. Mesin hanya punya 2 inti dan dipakai bersama: percobaan pendek saja.

Tulis laporan ke harness/reviews/<nama>-1.md dengan format:
`- [ ] [ID][tingkat] berkas:baris — uraian. Bukti: ... Saran: ...`
serta daftar pertanyaan dan jawabannya. Akhiri dengan `Putusan: APPROVE` atau `Putusan: CHANGES-REQUESTED`. Jawaban akhir Anda: daftar temuan ringkas saja (ID, tingkat, berkas:baris, inti masalah, saran), paling banyak 350 kata.

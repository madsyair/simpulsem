# Penyusunan GUI JalurPLS

Anda satu dari tiga perancang GUI independen untuk JalurPLS, aplikasi PLS-SEM berbahasa Indonesia untuk mahasiswa pemula dan dosen, pengganti SmartPLS. Proyek: /home/claude/jalurpls (hanya baca). Arah pengguna: GUI harus INTERAKTIF dan MUDAH.

Baca: harness/01-requirements.md, inst/app/ (index.html, style.css, js/), harness/reviews/pemula-1.md dan js-1.md. Tangkapan layar versi sekarang ada di /tmp/shots/*.png (lihat dengan Read).

Kendala tetap: seluruh perhitungan pindah ke WebAssembly di peramban (tidak ada server hitung; mulai pertama ±2 detik, 5.000 bootstrap ±30 detik, kemajuan dapat ditampilkan per potongan, bisa dibatalkan). HTML/CSS/JS polos tanpa pustaka atau kerangka. SVG untuk kanvas. Layar utama 1366x768; tetap terpakai di tablet. Bahasa Indonesia baku yang sederhana, tanpa emoji. Papan ketik dan pembaca layar harus bisa.

Cara kerja Sokratik: ajukan minimal 5 pertanyaan tajam tentang pengguna dan tugasnya (apa yang ingin ia capai di layar ini? apa asumsi saya? bagaimana bila asumsi itu salah? apa yang bisa dihapus?), jawab dengan bukti dari berkas di atas, lalu putuskan.

Jangan mengubah berkas proyek selain laporan Anda. Laporan: harness/reviews/gui-<nama>.md. Jawaban akhir: maksimal 600 kata, berisi keputusan konkret yang bisa langsung dibangun (tata letak, urutan, perilaku, teks tombol dan pesan), terurut menurut dampak, dan apa yang sebaiknya TIDAK dibuat.

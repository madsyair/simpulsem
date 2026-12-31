# Putaran 2: verifikasi

Proyek pindah ke /home/claude/simpulsem dan berganti nama menjadi SimpulSEM. Server R diganti WebAssembly di peramban (lihat harness/adr/ADR-003.md dan 03-design.md), GUI disusun ulang (app/), mesin diperbaiki. Paket R `simpulsem` sudah terpasang; aplikasi rakitan ada di dist/ (jalankan dengan `PORT=<porta Anda> node scripts/serve.mjs dist &`, playwright: createRequire('/opt/npm-tools/node_modules/')('playwright')).

1. Periksa setiap temuan blocker dan major Anda dari putaran 1: tertutup, tidak berlaku lagi, atau masih terbuka. Buktikan dengan menjalankan, bukan membaca saja.
2. Ajukan minimal 4 pertanyaan Sokratik baru tentang bagian yang berubah di bidang Anda dan uji jawabannya. Cari terutama kemunduran akibat perbaikan.
3. Aturan lama tetap berlaku (hanya temuan yang terbukti, jangan ubah berkas proyek, skrip di /tmp, 2 inti dipakai bersama, hentikan hanya proses Anda).

Laporan: harness/reviews/<nama>-2.md, format sama, diakhiri `Putusan:`. Jawaban akhir maksimal 300 kata: status temuan lama yang masih terbuka, lalu temuan baru (ID, tingkat, berkas:baris, bukti singkat, saran).

Aplikasi dwibahasa (bawaan Inggris, `say()` di R dan `t()` di JS). Aplikasi rakitan dist/ adalah versi terbaru.

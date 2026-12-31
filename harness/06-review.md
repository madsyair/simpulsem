# 06 — Review

- Increment: INC-01 (rilis 0.1.0)
- Reviewer: A6, konteks bersih; laporan lengkap di `reviews/`
- Putaran: 3 dari 3

## Temuan putaran 3
- [x] [T1][blocker] webapp.R — null dari JavaScript menjadi NA. Uji: test-webapp T1, e2e Likert otomatis.
- [x] [T2][major] main.js — dialog jawaban membuang jawaban sebelumnya dan kode kosong. Uji: test-data T1 T2 T4, e2e.
- [x] [T3][major] main.js — batal memilih file mengganti data. Uji: e2e.
- [x] [T4][major] data.R — desimal titik dikira ribuan. Uji: test-data; kasus yang tetap ambigu diberi peringatan di layar.
- [x] [K7][major] main.js — fokus hilang. Uji: e2e.
- [x] [T5][minor] canvas.js — Esc saat menyeret indikator.
- [x] [T6][minor] [T7][minor] interpret.R — tanda tabel tidak sejalan dengan temuan.

Perbaikan putaran 3 dibuktikan dengan uji otomatis, tetapi belum diverifikasi ulang oleh pemeriksa independen karena anggaran putaran habis.

## Terbuka (minor, untuk rilis berikutnya)
- P5: satu pengaturan baru menyentuh empat berkas.
- P15: main.js perlu dipecah.
- S22: kebijakan keamanan pekerja ditegakkan oleh kode, bukan oleh header.

## Putusan
Putusan: CHANGES-REQUESTED

Itu putusan terakhir pemeriksa independen (putaran 3). Temuannya sudah diperbaiki dan diuji otomatis oleh pengembang, tetapi pengembang tidak menilai pekerjaannya sendiri; G6 baru lolos setelah verifikasi independen berikutnya.

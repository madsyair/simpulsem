# Gate report — 2026-12-31T12:15:00

| Gerbang | Hasil | Gagal |
|---|---|---|
| G1 Kebutuhan | LOLOS | 0 |
| G2 Verifikasi matematis | GAGAL | 8 |
| G3 Desain | LOLOS | 0 |
| G4 Uji-dulu | GAGAL | 1 |
| G5 Build & uji | LEWATI | 0 |
| G6 Review | GAGAL | 1 |
| G7 Dokumentasi | LEWATI | 0 |
| G8 Rilis | GAGAL | 1 |

## G1 Kebutuhan
- [x] Ada kebutuhan FR/NFR — 19 ID
- [x] Setiap FR/NFR punya kriteria penerimaan — lengkap
- [x] Tidak ada TODO
- [x] Bagian 'Di luar cakupan' ada

## G2 Verifikasi matematis
- [x] F-01: status kelas A — CITED-VERIFIED
- [ ] F-01: skrip verifikasi tersimpan — tidak ada scripts/F-01_*
- [x] F-01: uji yang diturunkan — 1 butir
- [x] F-02: status kelas A — CITED-VERIFIED
- [ ] F-02: skrip verifikasi tersimpan — tidak ada scripts/F-02_*
- [x] F-02: uji yang diturunkan — 1 butir
- [x] F-05: status kelas A — CITED-VERIFIED
- [ ] F-05: skrip verifikasi tersimpan — tidak ada scripts/F-05_*
- [x] F-05: uji yang diturunkan — 1 butir
- [x] F-03: status kelas A — CITED-VERIFIED
- [ ] F-03: skrip verifikasi tersimpan — tidak ada scripts/F-03_*
- [x] F-03: uji yang diturunkan — 1 butir
- [x] F-04: status kelas A — CITED-VERIFIED
- [ ] F-04: skrip verifikasi tersimpan — tidak ada scripts/F-04_*
- [x] F-04: uji yang diturunkan — 1 butir
- [x] F-08: status kelas A — CITED-VERIFIED
- [ ] F-08: skrip verifikasi tersimpan — tidak ada scripts/F-08_*
- [x] F-08: uji yang diturunkan — 1 butir
- [x] F-06: status kelas A — CITED-VERIFIED
- [ ] F-06: skrip verifikasi tersimpan — tidak ada scripts/F-06_*
- [x] F-06: uji yang diturunkan — 1 butir
- [x] F-07: status kelas A — CITED-VERIFIED
- [ ] F-07: skrip verifikasi tersimpan — tidak ada scripts/F-07_*
- [x] F-07: uji yang diturunkan — 1 butir

## G3 Desain
- [x] Setiap FR terpetakan di desain — 16 FR
- [x] Ada ADR — 4 ADR
- [x] Tidak ada TODO

## G4 Uji-dulu
- [x] Ada berkas uji
- [ ] Setiap FR/NFR dilacak ke uji — belum ada uji: FR-013, FR-014, FR-015, NFR-001, NFR-002, NFR-003
- [x] Setiap F-xx dilacak ke uji — 8 formula
- [x] Bukti merah tercatat — putaran pertama gagal pada f2 (acuan seminr berbeda definisi), panjang kolom, da

## G5 Build & uji
- [x] Perintah dilewati — --skip-commands

## G6 Review
- [x] Tidak ada temuan blocker/major terbuka
- [ ] Putusan APPROVE — belum ada putusan

## G7 Dokumentasi
- [x] Perintah dilewati — --skip-commands

## G8 Rilis
- [ ] Gerbang G1–G7 lolos — gagal: G2, G4, G6
- [x] Perintah dilewati — --skip-commands

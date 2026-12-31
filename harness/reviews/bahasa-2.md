# Tinjauan bahasa, putaran 2

Objek: salinan beku `/home/claude/snap`. Cakupan: `app/index.html`, `app/style.css` (teks `content:`), pasangan `t()` di `app/js`, pasangan `say()` di `R/`, `README.md`, `README.id.md`, `app/manifest.webmanifest`. Butir 1 PUTARAN-2 diabaikan sesuai perintah.

Cara uji: semua pasangan teks dibaca; keluaran `run_analysis()` dicetak dalam kedua bahasa (data contoh, data dengan indikator terbalik, model formatif + satu indikator); aplikasi `dist/` dijalankan di Chromium dengan model berisi satu jalur.
Penilaian "dikenal mahasiswa" dan "istilah SmartPLS" adalah pertimbangan pemeriksa, bukan hasil survei atau pembandingan dengan layar SmartPLS.

## Major

- [ ] [L1][major] app/style.css:66 — penanda daftar isi hasil ditulis langsung dalam CSS, jadi tampil berbahasa Indonesia juga pada mode Inggris (bawaan). Bukti: `content: " · perlu ditinjau"`; tidak ada varian Inggris; sama di dist/style.css:66. Saran: `.contents a.flagged::after { content: " · review"; }` dan `:lang(id) .contents a.flagged::after { content: " · perlu ditinjau"; }`.

- [ ] [L2][major] tunggal/jamak bahasa Inggris. Bukti (Chromium, model satu jalur): "Create construct (1 indicators)", "Model ready: 2 constructs and 1 paths.", "1 of 1 paths are supported by the data."; dari R: `"S" have one indicator`, `"QUA2" have negative loadings`. Saran: helper kecil di language.js, `` export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}` ``, untuk JS; untuk R, susun ulang agar tidak bergantung jumlah.
  | Tempat | Lama | Baru |
  |---|---|---|
  | main.js:365 | `(${count} indicators)` | `(${plural(count, 'indicator')})` |
  | canvas.js:120, 247 | `${n} indicators` | `${plural(n, 'indicator')}` |
  | main.js:290 | `${n} constructs and ${m} paths` | `plural(...)` untuk keduanya |
  | main.js:277, 301 | `respondents`, `numeric columns`, `missing values` | `plural(...)` |
  | main.js:177 | `about ${s} seconds left (${w} parallel workers)` | `about ${plural(s, 'second')} left (${plural(w, 'parallel worker')})` |
  | main.js:307 | `appears ${n} times` | `appears ${plural(n, 'time')}` |
  | main.js:116 | `${n} indicators are not in the new file and were removed from the model.` | `Removed from the model because they are not in the new file: ${plural(n, 'indicator')}.` |
  | main.js:311 | `${n} columns with text answers were turned into numbers: ...` | `Text answers converted to numbers in ${plural(n, 'column')}: ...` |
  | main.js:315 | `${n} columns are not used because they contain text` | `Not used because of text values: ${plural(n, 'column')}` |
  | report.js:66 | `${s} of ${n} paths are supported by the data.` | `Paths supported by the data: ${s} of ${n}.` (atau lihat L3) |
  | report.js:86 | `${n} missing values, handled by` | `${plural(n, 'missing value')}, handled by` |
  | interpret.R:131 | `%s have negative loadings.` | `Negative loadings: %s.` |
  | interpret.R:136 | `%s have loadings below %s.` | `Loadings below %2$s: %1$s.` |
  | interpret.R:140 | `%s lie between %s and %s.` | `Loadings between %2$s and %3$s: %1$s.` |
  | interpret.R:167 | `%s lie between %s and %s, which is acceptable only in exploratory research.` | `rho_A or rho_C between %2$s and %3$s: %1$s. This is acceptable only in exploratory research.` |
  | interpret.R:172 | `%s exceed %s.` | `rho_C above %2$s: %1$s.` |
  | interpret.R:239 | `%s have a VIF of %d or more, so their weights may change sign or become inflated.` | `VIF of %2$d or more: %1$s. Weights may change sign or become inflated.` |
  | interpret.R:263 | `%s have one indicator. Their reliability and validity cannot be tested` | `Constructs with one indicator: %s. Reliability and validity cannot be tested` |
  | interpret.R:383 | `%d path(s) in this model are smaller and easy to miss.` | `Paths in this model below that size, and so easy to miss: %d.` |

- [ ] [L3][major] interpret.R:297-305, 426-429, report.js:65-66 — kata "signifikan"/"significant" tidak muncul sama sekali (grep pada R/, app/js, README: nihil), padahal itulah kata yang dicari mahasiswa dan diminta pembimbing. Selain itu "Supported, negative" dapat dibaca sebagai "hipotesis diterima" padahal hipotesisnya mungkin positif, dan "Not supported" tidak sama dengan "Belum didukung data" (kata "belum" menyiratkan nanti akan didukung).
  | Tempat | Lama | Baru |
  |---|---|---|
  | interpret.R:428 | Supported, positive / Didukung, arah positif | Significant, positive / Signifikan, positif |
  | interpret.R:428 | Supported, negative / Didukung, arah negatif | Significant, negative / Signifikan, negatif |
  | interpret.R:427 | Not supported / Belum didukung data | Not significant / Tidak signifikan |
  | interpret.R:297 | Paths supported by the data / Jalur yang didukung data | Significant paths / Jalur yang signifikan |
  | interpret.R:301 | Paths not supported by the data / Jalur yang belum didukung data | Paths that are not significant / Jalur yang tidak signifikan |
  | interpret.R:326-327 | not supported / belum didukung data; supported; type unknown... / didukung; jenisnya... | not significant / tidak signifikan; significant; type unknown... / signifikan; jenisnya... |
  | interpret.R:340, 345 | Mediation is not supported, Mediation supported by the data / Mediasi belum didukung data, Mediasi yang didukung data | No significant mediation, Significant mediation / Tidak ada mediasi yang signifikan, Mediasi yang signifikan |
  | interpret.R:355-356 | A path supported by the data / Jalur yang didukung data | A significant path / Jalur yang signifikan |
  | interpret.R:367-369 | can look supported / dapat tampak didukung data | can look significant / dapat tampak signifikan |
  | tables.R:74-76 | the data support the relationship / hubungan itu didukung data | the relationship is significant / hubungan itu signifikan |
  | report.js:66 | `x dari n jalur didukung data.` | `Significant paths: x of n.` / `Jalur yang signifikan: x dari n.` |
  | results.js:24 | unsupported paths / jalur yang belum didukung data | paths that are not significant / jalur yang tidak signifikan |
  | interpret.R:288 | Precision has not been tested / Ketepatan belum diuji | Significance has not been tested / Signifikansi belum diuji |
  | report.js:65 | their precision has not been tested / ketepatannya belum diuji | their significance has not been tested / signifikansinya belum diuji |

- [ ] [L4][major] istilah Indonesia yang sudah populer malah dibiarkan Inggris, atau diserap dalam bentuk yang tidak lazim.
  | Tempat | Lama (id) | Baru (id) |
  |---|---|---|
  | interpret.R:234 | Indikator formatif tidak collinear | Tidak ada multikolinearitas antarindikator formatif |
  | interpret.R:238 | Indikator formatif saling tumpang tindih | Ada multikolinearitas antarindikator formatif |
  | interpret.R:272 | Prediktor tidak collinear | Tidak ada multikolinearitas antarprediktor |
  | interpret.R:276 | Prediktor saling berkorelasi tinggi | Ada multikolinearitas antarprediktor |
  | algorithm.R:30, quality.R:45 | Prediktor konstruk "%s" mengalami perfect collinearity. | Ada multikolinearitas sempurna antarprediktor konstruk "%s". |
  | algorithm.R:60 | Indikator konstruk "%s" mengalami perfect collinearity. | Ada multikolinearitas sempurna antarindikator konstruk "%s". |
  | interpret.R:176, 183, 254 | convergent validity | validitas konvergen |
  | interpret.R:205, 212 | discriminant validity | validitas diskriminan |
  | interpret.R:379, 384 | Sample size | Ukuran sampel |
  | interpret.R:168 | exploratory research | penelitian eksploratori |
  | interpret.R:403, tables.R:102 | linear regression | regresi linear |
  | predict.R:21 | Jumlah repetition | Jumlah pengulangan |
  | model.R:41 | indirect path | jalur tidak langsung |

## Minor

- [ ] [L5][minor] bootstrap.R:53 lewat utils.R:30 — batas benih tampil sebagai notasi ilmiah. Bukti: seed 2e9 memberi "The random seed must be a whole number between 0 and 1e+09." Saran: `format(upper, scientific = FALSE, big.mark = ...)`. Pesan main.js:165 juga muncul untuk -5, yang adalah bilangan bulat: "must be a whole number, e.g. 123" -> "must be a whole number of 0 or more, e.g. 123" / "harus bilangan bulat 0 atau lebih, misalnya 123".

- [ ] [L6][minor] satu kata untuk dua konsep: "answer/jawaban" dipakai untuk jawaban responden (main.js:307-311) dan untuk kesimpulan jalur. results.js:79 "Answer for each path"/"Jawaban setiap jalur" -> "Result for each path"/"Hasil setiap jalur"; report.js:72 "Answer"/"Jawaban" -> "Conclusion"/"Kesimpulan".

- [ ] [L7][minor] "admissible" tidak dikenal tanpa penjelasan, dan estimate.R:103 menerjemahkannya "tidak wajar" sehingga satu konsep punya dua istilah.
  - interpret.R:91 "Solusi admissible" -> "Solusi layak (admissible)"; :83 "Solusi tidak admissible" -> "Solusi tidak layak (inadmissible)"; :113 dan bootstrap.R:93 menyesuaikan.
  - estimate.R:103 "nilai rho_A tidak wajar pada" -> "nilai rho_A tidak layak (inadmissible) pada".
  - interpret.R:83 bahasa Inggris "Inadmissible solution" -> "The solution is inadmissible", sejajar dengan pasangannya.

- [ ] [L8][minor] satu konsep, beberapa istilah.
  | Konsep | Sekarang | Pakai |
  |---|---|---|
  | path coefficient (id) | "path coefficient" (interpret.R:278, 290) dan "Koefisien" (tables.R:80, report.js:72) | "koefisien jalur"; kolom sempit tetap "Koefisien" |
  | kolom nilai parameter | "Estimate/Estimasi" (tables.R:23) dan "Coefficient/Koefisien" (tables.R:80) | "Coefficient/Koefisien" untuk jalur, indirect, dan total |
  | sel (id) | "cell" (main.js:317) dan "sel" (data.R:129) | "sel" |
  | paket R (id) | "package" (report.js:95, crosscheck.R) dan "paket" (README.id) | "package" |
  | inti prosesor (id) | "core" (bootstrap.R:35) dan "inti prosesor" (README.id) | "core CPU" |
  | bootstrap sample (id) | "sampel" (main.js:178, report.js:92, interpret.R:113) dan "bootstrap sample" | "bootstrap sample" |
  | muat ulang (id) | "muat ulang" (interpret.R:132) dan "Reload" (main.js:680) | lihat L10 untuk berkas; "Reload" hanya untuk halaman |
  | blokir pengukuran (id) | "Benahi" (interpret.R:53) dan "Perbaiki" (report.js:63) | "Perbaiki" |
  | jalur | "arrows/panah" (tables.R:112, 114) | "paths/jalur" |
  | full mediation | en "indirect-only (full)", id "indirect-only (full mediation)" (interpret.R:328-330) | "(full mediation)", "(partial mediation)" di keduanya |

- [ ] [L9][minor] kedua bahasa tidak bermakna sama.
  - tables.R:112 "The guideline of %s" / "Pedoman di bawah %s" -> Inggris "The guideline of below %s".
  - interpret.R:206 "at least %s or its upper bound exceeds %s" / "paling sedikit %s ... melewati %s"; kode memakai `>=`. -> "is %s or higher, or its upper bound reaches %s" / "HTMT %s atau lebih, atau batas atas intervalnya mencapai %s".
  - interpret.R:248 "The intervals of %s include zero" / "Interval weight %s memuat nol" -> Inggris "The weight intervals of %s include zero".
  - tables.R:92 "Effects that run through a mediator." / "Pengaruh yang melewati mediator." sedangkan baris 97 memakai "indirect effect" -> "Indirect effect yang melewati mediator tertentu."
  - tables.R:101 id "LM adalah linear regression sebagai benchmark" -> "LM adalah regresi linear sebagai pembanding (benchmark)."

- [ ] [L10][minor] kata yang kaku atau tidak jelas.
  | Tempat | Lama | Baru |
  |---|---|---|
  | interpret.R:426 | On hold / Tahan dulu | No conclusion yet / Belum dapat disimpulkan |
  | interpret.R:130 | Indikator yang tampaknya reverse-worded | Indikator yang tampaknya berupa pernyataan negatif (reverse-coded) |
  | interpret.R:131-132 | load it again / muat ulang | open the file again / buka lagi file itu |
  | interpret.R:137 | Periksa isi dan coding-nya | Periksa isi pernyataan dan pengodean angkanya |
  | interpret.R:240, 278 | membesar secara semu | menjadi terlalu besar |
  | estimate.R:94 | an R-square is outside 0 to 1 | an R² value is outside the range 0 to 1 |
  | estimate.R:93 | a rho_A exceeds 1 | a rho_A value exceeds 1 |
  | main.js:572 | Your work was removed from this computer. / dari komputer ini | Your project was removed from this browser. / Project dihapus dari browser ini. |
  | main.js:683 | Continuing your last work. | Your last project was restored. / Project terakhir dibuka kembali. |
  | tables.R:39-41 | Loading: lower, upper / bawah, atas | Loading: lower bound, upper bound / batas bawah, batas atas |
  | report.js:72 | Interval | Confidence interval |
  | index.html:26 | Indonesia (pilihan bahasa) | Bahasa Indonesia |

- [ ] [L11][minor] app/manifest.webmanifest — `lang: "id"` dan deskripsi hanya Indonesia, padahal bawaan aplikasi Inggris. Saran: `lang: "en"`, deskripsi "Free, open-source PLS-SEM in your browser".

- [ ] [L12][minor] README.id.md
  - "SRMR jenuh dan estimasi" -> "SRMR (saturated dan estimated model)"; layar memakai istilah Inggris.
  - "skema path, factor, centroid" -> "weighting scheme path, factor, centroid".
  - "Ketepatan" (judul) -> "Akurasi".
  - "Koefisien dan R²" -> "Koefisien jalur dan R²".
  - "bilah alamat" -> "address bar".
  - "Program ini belum ditandatangani" -> "Aplikasi ini belum punya tanda tangan digital (code signing)".
  - "Pembungkus desktop dan perakitan" -> "Wrapper desktop dan script build"; "dan ujinya" -> "beserta test-nya".
  - Komentar perintah "# mesin", "# kemasan desktop" -> "# engine", "# paket desktop".
  - Tidak ada padanan untuk "Text is written side by side in both languages: `say(...)`, `t(...)`"; tambahkan. "Aplikasi muncul di menu Start" hanya ada di versi Indonesia dan hanya benar di Windows; hapus.

## Nit

- [ ] [L13][nit] README.md "Path coefficients and R² ... match" sudah baik; "read an assessment in plain language" -> "read the results explained in plain language".
- [ ] [L14][nit] index.html (Help/Bantuan) daftar "Not available yet" lebih pendek daripada README: quadratic effect, CVPAT, Gaussian copula, dan CB-SEM tidak disebut. Samakan.

## Pertanyaan Sokratik

1. Apakah bawaan Inggris benar-benar seluruhnya Inggris? Tidak: L1, L11.
2. Apakah Inggrisnya benar ketika jumlahnya satu? Tidak: L2, terbukti di peramban dan R.
3. Kata apa yang dicari mahasiswa saat membaca hasil bootstrapping? "Signifikan"; tidak ada di aplikasi: L3.
4. Apakah istilah Inggris yang dipertahankan memang belum punya padanan populer? Sebagian tidak: L4. Yang tepat dipertahankan: loading, weight, bootstrapping, effect size, mean replacement, casewise deletion, random seed, higher-order construct, redundancy analysis, saturated/estimated model.
5. Apakah satu istilah selalu berarti satu konsep? Tidak: L6, L7, L8.
6. Apakah kedua bahasa menyebut ambang yang sama? Tidak selalu: L9.
7. Apakah judul tabel mengikuti istilah SmartPLS? Bertahan menurut pengetahuan pemeriksa: Outer loadings, Construct reliability and validity, HTMT, Fornell-Larcker criterion, Path coefficients, Specific indirect effects, Total effects, R-square, Saturated/Estimated model.

Putusan: CHANGES-REQUESTED

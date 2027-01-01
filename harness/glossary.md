# Glosarium SimpulSEM 0.3

Kolom kedua mencatat teks yang sekarang tampil di aplikasi. Usulan dan ketidakseragaman ada di kolom catatan; kode IS merujuk ke laporan agen 2e.

| Istilah Inggris | Istilah Indonesia yang dipakai aplikasi | Arti singkat | Catatan |
|---|---|---|---|
| construct | konstruk | Konsep yang tidak diukur langsung | Dikenal luas |
| indicator | indikator | Pertanyaan yang mengukur konstruk | |
| reflective | reflektif | Indikator adalah gejala konsep | |
| formative | formatif | Indikator menyusun konsep | |
| measurement model | model pengukuran | Hubungan konstruk dengan indikatornya | |
| structural model | model struktural | Hubungan antarkonstruk | |
| path | jalur | Panah antarkonstruk, satu hipotesis | crosscheck.R dan README.id memakai "path" |
| path coefficient | koefisien jalur / Path coefficients | Kekuatan dan arah hubungan (baku) | Tidak seragam; kebijakan meminta "path coefficient" (IS-4) |
| outer loading | loading / Outer loadings | Korelasi indikator dengan konstruknya | |
| outer weight | weight | Bobot indikator dalam skor konstruk | |
| weighting scheme | weighting scheme | Cara bobot dihitung: path, factor, centroid | |
| PLS-SEM | PLS-SEM | SEM berbasis komposit | |
| consistent PLS | consistent PLS (PLSc) | PLS dengan koreksi measurement error | |
| measurement error | measurement error | Kesalahan dalam pengukuran | |
| bootstrapping | bootstrapping | Menghitung ulang model pada sampel acak dari data sendiri | |
| bootstrap sample | bootstrap sample / sampel | Satu sampel acak dari bootstrapping | |
| confidence interval | confidence interval / interval | Rentang nilai yang masuk akal | |
| lower / upper bound | batas bawah / batas atas | Ujung interval | Pada tabel selisih artinya batas permutasi (IS-6) |
| standard error | standard error (STDEV) | Simpangan baku hasil bootstrapping | |
| p value | p value | Peluang hasil seekstrem ini bila hipotesis nol benar | |
| significant | signifikan | Interval tidak memuat nol | |
| missing value | missing value | Jawaban kosong | |
| mean replacement | mean replacement | Mengisi yang kosong dengan rerata | |
| casewise deletion | casewise deletion | Membuang responden yang jawabannya tidak lengkap | |
| random seed | random seed | Angka awal supaya hasil dapat diulang | |
| mean | mean, rerata, rata-rata | Nilai rata-rata | Tiga istilah; usul "rata-rata" (IS-8) |
| variance | varians, variance | Ukuran keragaman | Dua istilah; usul "varians" (IS-8) |
| standard deviation (SD) | simpangan baku (SD) | Akar varians | |
| Cronbach's alpha | Cronbach's alpha | Konsistensi indikator | |
| rho_A | rho_A | Reliabilitas menurut Dijkstra dan Henseler | SmartPLS 4 menulis rho_a |
| composite reliability | rho_C (CR), rho_c (composite reliability) | Reliabilitas berbasis loading | Seragamkan "rho_C (CR)" (IS-7) |
| AVE | AVE | Rata-rata varians indikator yang dijelaskan konstruk | |
| convergent validity | validitas konvergen | Indikator mengukur hal yang sama | |
| discriminant validity | validitas diskriminan | Konstruk berbeda satu sama lain | |
| HTMT | heterotrait-monotrait ratio (HTMT) | Rasio korelasi untuk validitas diskriminan | |
| Fornell-Larcker criterion | Fornell-Larcker criterion | Akar AVE dibandingkan dengan korelasi | |
| cross loadings | cross loadings | Korelasi indikator dengan semua konstruk | |
| collinearity, VIF | multikolinearitas, VIF | Prediktor saling tumpang tindih | |
| R-square | R², R-square | Bagian varians yang dijelaskan prediktor | |
| effect size (f²) | effect size, efek | Besar sumbangan satu prediktor pada R² | Manual memakai "efek sedang" |
| SRMR | SRMR | Selisih korelasi data dan model | Saturated model dan estimated model |
| direct effect | direct effect, jalur langsung | Hubungan tanpa perantara | |
| specific indirect effect | indirect effect, Specific indirect effects | Hubungan lewat satu rangkaian mediator | |
| total effect | total effect | Direct ditambah semua indirect effect | Tabel Total effects baku, IPMA tak baku (IS-3) |
| mediation | mediasi | Hubungan lewat konstruk perantara | |
| complementary / competitive | complementary / competitive | Direct dan indirect effect searah / berlawanan | Zhao dkk. (2010) |
| indirect-only | indirect-only | Direct effect tidak signifikan | Sering disebut full mediation |
| moderation | moderasi | Kekuatan hubungan bergantung pada konstruk lain | |
| moderator | moderator | Konstruk yang mengubah kekuatan hubungan | |
| interaction | interaksi | Hasil kali prediktor dan moderator | |
| simple slope | simple slope | Hubungan pada satu tingkat moderator | |
| quadratic effect | quadratic effect | Hubungan melengkung | |
| higher-order construct | higher-order construct | Konsep luas dengan konstruk sebagai komponen | |
| disjoint two-stage approach | disjoint two-stage approach | Skor komponen menjadi indikator di tahap kedua | |
| PLSpredict | PLSpredict | Prediksi untuk responden di luar data latih | |
| Q²predict | Q²predict | Di atas nol: lebih baik daripada menebak rata-rata | |
| multigroup analysis (MGA) | bootstrap MGA | Perbandingan jalur antarkelompok | Kepanjangan belum ditulis (IS-5) |
| measurement invariance | measurement invariance | Konstruk diukur setara di kedua kelompok | |
| MICOM | MICOM | Measurement invariance of composite models, tiga langkah | Kepanjangan belum ditulis (IS-5) |
| configural invariance | (belum ada) | Langkah 1: indikator, kode, dan perlakuan data sama | Perlu ditambahkan (IS-2) |
| compositional invariance | compositional invariance | Langkah 2: skor terbentuk dengan cara serupa | |
| partial invariance | parsial | Langkah 1 dan 2 terpenuhi | Jalur boleh dibandingkan |
| full invariance | penuh | Langkah 1 sampai 3 terpenuhi | Kelompok boleh digabung |
| permutation test | permutation test, permutasi | Menguji selisih dengan mengacak anggota kelompok | Belum dijelaskan (IS-5) |
| importance-performance map (IPMA) | importance-performance map (IPMA) | Peta prioritas untuk satu konstruk tujuan | |
| importance | importance | Total effect tak baku terhadap konstruk tujuan | IS-3 |
| performance | performance | Rata-rata skor konstruk, skala 0 sampai 100 | |
| target construct | konstruk tujuan, Tujuan | Konstruk yang dijelaskan | Judul kolom sebaiknya "Konstruk tujuan" |
| inadmissible solution | solusi tidak layak (inadmissible) | Estimasi di luar rentang yang mungkin | |
| necessary condition | syarat, harus ada | Tanpa tingkat tertentu, tujuan yang tinggi tidak muncul | "Harus ada" bukan "cukup" |
| ceiling line | garis batas (ceiling line) | Garis di atas semua titik pada grafik NCA | |
| bottleneck table | bottleneck table | Tingkat syarat yang diperlukan untuk setiap tingkat tujuan | |
| combined importance-performance map (cIPMA) | cIPMA | IPMA ditambah hasil NCA | |
| endogeneity | endogenitas | Prediktor berkaitan dengan penyebab di luar model | |
| redundancy analysis | redundancy analysis | Kaitan indikator formatif dengan satu pertanyaan global | |
| overall question | pertanyaan global | Satu pertanyaan tentang konsep secara keseluruhan | |
| loss | loss | Rata-rata kuadrat error prediksi setiap responden | |

## Tambahan 0.5.2

| Istilah Inggris | Istilah Indonesia yang dipakai aplikasi | Arti singkat | Catatan |
|---|---|---|---|
| index of moderated mediation | index of moderated mediation | Perubahan indirect effect per 1 SD moderator | |
| conditional indirect effect | conditional indirect effect | Indirect effect pada satu tingkat moderator | |
| three-way interaction | interaksi tiga arah | Moderasi yang besarnya bergantung pada konstruk lain | |
| slope difference | selisih slope | Selisih dua dari empat slope | |
| Holm correction | koreksi Holm | Koreksi p value untuk beberapa uji | |
| test across all groups | uji semua kelompok sekaligus | Satu uji per jalur untuk semua kelompok | |
| comparison model | model pembanding | Model lain yang dibandingkan dengan model sekarang | |
| Akaike weight | Akaike weight | Dukungan relatif di antara model yang dibandingkan | |

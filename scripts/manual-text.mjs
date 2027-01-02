// Naskah manual. Setiap langkah: judul, isi HTML, nomor gambar, keterangan
// gambar, dan arti setiap tanda bernomor pada gambar itu (lihat manual.mjs).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { installSteps, rSteps } from './manual-install.mjs';
import { moreSteps } from './manual-more.mjs';

const pictured = [
  {
    title: ['Open SimpulSEM', 'Buka SimpulSEM'],
    body: [
      `<p>Open <a href="https://madsyair.github.io/simpulsem/">madsyair.github.io/simpulsem</a> in Chrome or Edge. There is nothing to install and no account to create. The first visit downloads about 20 MB. After that the app also works without internet.</p>
       <p>To follow this manual, download the practice file <a href="survey.csv" download>survey.csv</a>. It has 200 made-up respondents and four topics: quality (QUA), image (IMA), satisfaction (SAT), and loyalty (LOY).</p>
       <p>Already tried the example data? Go to the <b>Data</b> step and press <b>Start over</b>, so the example model does not carry over.</p>`,
      `<p>Buka <a href="https://madsyair.github.io/simpulsem/">madsyair.github.io/simpulsem</a> di Chrome atau Edge. Tidak perlu instalasi dan tidak perlu akun. Kunjungan pertama men-download sekitar 20 MB. Setelah itu aplikasi juga berjalan tanpa internet.</p>
       <p>Untuk mengikuti manual ini, download file latihan <a href="survey.csv" download>survey.csv</a>. Isinya 200 responden buatan dengan empat topik: kualitas (QUA), citra (IMA), kepuasan (SAT), dan loyalitas (LOY).</p>
       <p>Sudah mencoba data contoh? Buka tahap <b>Data</b>, lalu tekan <b>Mulai baru</b>, supaya model contohnya tidak ikut terbawa.</p>`,
    ],
    image: '01', alt: ['Start screen', 'Tampilan awal'],
    marks: [
      ['Choose your own Excel, CSV, or SPSS file, or the practice file.', 'Pilih file Excel, CSV, atau SPSS Anda sendiri atau file latihan.'],
      ['Or start with a finished example.', 'Atau mulai dari contoh yang sudah jadi.'],
      ['Switch between English and Bahasa Indonesia at any time.', 'Ganti bahasa kapan saja.'],
    ],
  },
  {
    title: ['Prepare and check the data', 'Siapkan dan periksa data'],
    body: [
      `<p>Excel files (.xlsx) and CSV files open directly. From Google Sheets, choose <b>File → Download → Microsoft Excel</b>. Put the data on the first sheet. The first row holds the column names, and each following row is one respondent. SPSS files (.sav, .zsav) also bring their labels and missing value codes.</p>
       <p>After you open the file, SimpulSEM shows what it read. In the practice file, −99 means "no answer". Press <b>Yes, treat as missing</b>.</p>
       <p>Answers in words instead of numbers? See {{12}}.</p>`,
      `<p>File Excel (.xlsx) dan CSV dapat langsung dibuka. Dari Google Sheets, pilih <b>File → Download → Microsoft Excel</b>. Letakkan data di sheet pertama. Baris pertama berisi nama kolom, dan setiap baris berikutnya satu responden. File SPSS (.sav, .zsav) juga membawa label dan kode missing value-nya.</p>
       <p>Setelah file dibuka, SimpulSEM menampilkan apa yang terbaca. Pada file latihan, −99 berarti "tidak menjawab". Tekan <b>Ya, jadikan missing value</b>.</p>
       <p>Jawabannya berupa kata? Lihat {{12}}.</p>`,
    ],
    image: '02', alt: ['Data check', 'Pemeriksaan data'],
    marks: [
      ['Check the number of respondents and columns.', 'Cocokkan jumlah responden dan kolom.'],
      ['Decide whether an unusual number means "no answer".', 'Tentukan apakah angka yang janggal berarti "tidak menjawab".'],
      ['Columns with text, such as a timestamp, are not used.', 'Kolom berisi teks, misalnya timestamp, tidak dipakai.'],
      ['Check that Min and Max fit your scale, e.g. 1 to 7.', 'Pastikan Min dan Max sesuai skala Anda, misalnya 1 sampai 7.'],
    ],
  },
  {
    title: ['Turn text answers into numbers (only if needed)', 'Ubah jawaban teks menjadi angka (bila perlu)'],
    body: [
      `<p>You only need this when your file contains answers in words. "Strongly disagree" to "Strongly agree" are converted automatically. For other wording or abbreviations, SimpulSEM asks you for the numbers.</p>`,
      `<p>Langkah ini hanya diperlukan bila jawaban di file Anda berupa kata. "Sangat tidak setuju" sampai "Sangat setuju" diubah otomatis. Untuk kata lain atau singkatan, SimpulSEM meminta angkanya kepada Anda.</p>`,
    ],
    image: '12', alt: ['Numbers for text answers', 'Angka untuk jawaban teks'],
    marks: [
      ['Enter one number per answer. Give misspellings such as "Setju" the number they should have.', 'Isi satu angka untuk setiap jawaban. Salah ketik seperti "Setju" diberi angka yang seharusnya.'],
      ['Press Apply. The file itself is not changed.', 'Tekan Terapkan. File aslinya tidak berubah.'],
    ],
  },
  {
    title: ['Create the constructs', 'Buat konstruk'],
    body: [
      `<p>A construct is a concept you cannot measure directly, such as satisfaction. Its indicators are the questions that measure it. Press <b>Continue to model</b>, then create the constructs in one of two ways. You can also drag them onto the canvas ({{25}}).</p>`,
      `<p>Konstruk adalah konsep yang tidak dapat diukur langsung, misalnya kepuasan. Indikator adalah pertanyaan yang mengukurnya. Tekan <b>Lanjut ke model</b>, lalu buat konstruk dengan salah satu dari dua cara. Konstruk juga dapat dibuat dengan drag and drop ({{25}}).</p>`,
    ],
    image: '03', alt: ['Creating constructs', 'Membuat konstruk'],
    marks: [
      ['Quick way: columns with the same prefix (QUA1, QUA2, QUA3) become one construct.', 'Cara cepat: kolom dengan awalan sama (QUA1, QUA2, QUA3) menjadi satu konstruk.'],
      ['Manual way: tick the indicators of one concept, or drag them onto the canvas.', 'Cara manual: centang indikator untuk satu konsep, atau drag ke kanvas.'],
      ['Type a name, then press Create construct.', 'Isi namanya, lalu tekan Buat konstruk.'],
    ],
  },
  {
    title: ['Name each construct and choose its type', 'Beri nama dan pilih jenis konstruk'],
    body: [
      `<p>Click a construct to open its small toolbar. In the practice file, rename the four constructs to Quality, Image, Satisfaction, and Loyalty.</p>
       <p><b>Reflective:</b> the indicators are symptoms of the concept and rise together. <b>Formative:</b> the indicators build the concept, as education and income build socioeconomic status. The choice comes from theory, not from the data. When in doubt, look at how earlier studies treated the scale. A formative construct needs an extra check ({{28}}).</p>`,
      `<p>Klik konstruk untuk membuka toolbar kecilnya. Pada file latihan, ganti nama keempat konstruk menjadi Kualitas, Citra, Kepuasan, dan Loyalitas.</p>
       <p><b>Reflektif:</b> indikator adalah gejala konsep dan naik bersama-sama. <b>Formatif:</b> indikator menyusun konsep, seperti pendidikan dan pendapatan menyusun status sosial ekonomi. Pilihan ini berasal dari teori, bukan dari data. Bila ragu, lihat bagaimana penelitian sebelumnya memperlakukan skala itu. Konstruk formatif memerlukan satu pemeriksaan tambahan ({{28}}).</p>`,
    ],
    image: '04', alt: ['Construct toolbar', 'Toolbar konstruk'],
    marks: [
      ['Type the name and press Enter.', 'Ketik nama, lalu tekan Enter.'],
      ['Reflective or formative.', 'Reflektif atau formatif.'],
      ['The orange dot starts a path (next step).', 'Titik oranye untuk memulai jalur (langkah berikutnya).'],
    ],
  },
  {
    title: ['Build a model by dragging', 'Buat model dengan drag and drop'],
    body: [
      `<p>Drag <b>Reflective</b> or <b>Formative</b> from the palette onto the canvas and type a name. Then drag indicators onto the construct. Drag an indicator back to the list to take it out. On a touch screen, press and hold for a moment before you move. Press Esc to cancel a drag.</p>`,
      `<p>Drag <b>Reflektif</b> atau <b>Formatif</b> dari palet ke kanvas, lalu ketik namanya. Setelah itu drag indikator ke konstruknya. Untuk mengeluarkan indikator, drag kembali ke daftar. Di layar sentuh, tekan dan tahan sebentar sebelum menggeser. Tekan Esc untuk membatalkan.</p>`,
    ],
    image: '25', alt: ['Dragging an indicator onto a construct', 'Drag indikator ke konstruk'],
    marks: [
      ['The palette. Drag an item, or press it.', 'Palet. Drag salah satu, atau tekan.'],
      ['The indicators that are not used yet.', 'Indikator yang belum dipakai.'],
      ['A dashed outline shows where you can drop.', 'Garis putus-putus menunjukkan tempat melepaskannya.'],
    ],
  },
  {
    title: ['Draw the paths', 'Tarik jalur'],
    body: [
      `<p>Each path is one hypothesis: "Quality is positively related to Satisfaction". In the practice file, draw Quality → Satisfaction, Image → Satisfaction, and Satisfaction → Loyalty. The diagram arranges itself. Made a mistake? Press <b>Undo</b>.</p>`,
      `<p>Setiap jalur adalah satu hipotesis: "Kualitas berhubungan positif dengan Kepuasan". Pada file latihan, tarik Kualitas → Kepuasan, Citra → Kepuasan, dan Kepuasan → Loyalitas. Diagram tertata otomatis. Salah langkah? Tekan <b>Undo</b>.</p>`,
    ],
    image: '05', alt: ['Drawing a path', 'Menarik jalur'],
    marks: [
      ['Drag the orange dot of the first construct …', 'Drag titik oranye konstruk asal …'],
      ['… and drop it on the second construct.', '… lalu lepaskan di konstruk tujuan.'],
      ['Or choose From and To, then press Add path.', 'Atau pilih Dari dan Ke, lalu tekan Tambah jalur.'],
    ],
  },
  {
    title: ['Check the settings and calculate', 'Periksa pengaturan, lalu hitung'],
    body: [
      `<p>The defaults suit most studies. Choose <b>Consistent PLS (PLSc)</b> if all constructs are reflective and you want to correct for measurement error. Use 5000 bootstrap samples for your report.</p>`,
      `<p>Pengaturan bawaan cocok untuk kebanyakan penelitian. Pilih <b>Consistent PLS (PLSc)</b> bila semua konstruk reflektif dan Anda ingin mengoreksi measurement error. Pakai 5000 bootstrap sample untuk laporan.</p>`,
    ],
    image: '06', alt: ['Settings', 'Pengaturan'],
    marks: [
      ['Method: PLS-SEM or PLSc.', 'Metode: PLS-SEM atau PLSc.'],
      ['Number of bootstrap samples.', 'Jumlah bootstrap sample.'],
      ['Press Calculate. This usually takes seconds to a minute.', 'Tekan Hitung. Biasanya selesai dalam hitungan detik sampai satu menit.'],
    ],
  },
  {
    title: ['See the numbers on the diagram', 'Lihat angka di diagram'],
    body: [
      `<p>Numbers on the arrows are path coefficients, numbers next to the indicators are loadings (weights for formative constructs), and R² is inside the construct. A dashed line is a path that is not significant.</p>`,
      `<p>Angka di panah adalah path coefficient, angka di samping indikator adalah loading (weight untuk konstruk formatif), dan R² ada di dalam konstruk. Garis putus-putus adalah jalur yang tidak signifikan.</p>`,
    ],
    image: '07', alt: ['Diagram with results', 'Diagram dengan hasil'],
    marks: [
      ['Open the full results.', 'Buka hasil lengkap.'],
      ['Choose which numbers to show.', 'Pilih angka yang ditampilkan.'],
      ['Save the diagram as an image (PNG or SVG).', 'Simpan diagram sebagai gambar (PNG atau SVG).'],
    ],
  },
  {
    title: ['Read the summary', 'Baca ringkasan'],
    body: [
      `<p>The first line gives the overall outcome. In the practice file all three paths are significant. If it says "Fix the measurement model first", do that before you read the paths.</p>`,
      `<p>Baris pertama memberi hasil keseluruhan. Pada file latihan, ketiga jalur signifikan. Bila tertulis "Perbaiki model pengukuran dahulu", lakukan itu sebelum membaca jalurnya.</p>`,
    ],
    image: '08', alt: ['Results summary', 'Ringkasan hasil'],
    marks: [
      ['The overall outcome.', 'Hasil keseluruhan.'],
      ['Contents. Tables marked "review" need attention.', 'Daftar isi. Tabel bertanda "perlu ditinjau" memerlukan perhatian.'],
      ['The result for each path. The path is significant if its confidence interval does not contain zero.', 'Hasil setiap jalur. Jalur signifikan bila confidence interval-nya tidak memuat nol.'],
    ],
  },
  {
    title: ['Check the measurement first', 'Periksa pengukuran lebih dahulu'],
    body: [
      `<p>Each finding is marked <b>Good</b>, <b>Review</b>, <b>Fix</b>, or <b>Note</b>, with the reason and a link to the table. Common guidelines for reflective constructs:</p>
       <table><tr><th>Measure</th><th>Guideline</th></tr><tr><td>Loading</td><td>0.708 or higher</td></tr><tr><td>rho_A and rho_C (CR)</td><td>0.70 or higher; above 0.95 is suspicious</td></tr><tr><td>AVE</td><td>0.50 or higher</td></tr><tr><td>HTMT</td><td>below 0.85, or below 0.90 for similar concepts</td></tr></table>
       <p>For formative constructs, look at VIF (below 3 is ideal, 5 or more is a problem) and at the weights.</p>`,
      `<p>Setiap temuan diberi tanda <b>Memadai</b>, <b>Tinjau</b>, <b>Perbaiki</b>, atau <b>Catatan</b>, lengkap dengan alasan dan tautan ke tabelnya. Pedoman umum untuk konstruk reflektif:</p>
       <table><tr><th>Ukuran</th><th>Pedoman</th></tr><tr><td>Loading</td><td>0,708 atau lebih</td></tr><tr><td>rho_A dan rho_C (CR)</td><td>0,70 atau lebih; di atas 0,95 perlu dicurigai</td></tr><tr><td>AVE</td><td>0,50 atau lebih</td></tr><tr><td>HTMT</td><td>di bawah 0,85, atau di bawah 0,90 untuk konsep yang mirip</td></tr></table>
       <p>Untuk konstruk formatif, lihat VIF (idealnya di bawah 3; 5 atau lebih bermasalah) dan weight-nya.</p>`,
    ],
    image: '09', alt: ['Measurement model', 'Model pengukuran'],
    marks: [['Findings about the measurement, each with a See table button.', 'Temuan tentang pengukuran, masing-masing dengan tombol Lihat tabel.']],
  },
  {
    title: ['Then read the structural model', 'Lalu baca model struktural'],
    body: [
      `<p>In the practice file, Quality → Satisfaction has a coefficient of 0.428 with a 95% confidence interval from 0.309 to 0.542. The interval does not contain zero, so the path is significant and positive. Its f² of 0.242 is a medium effect.</p>
       <p>Further down you will find R², indirect effects (mediation), PLSpredict, and SRMR. The <strong>Assumption checks</strong> table, near the top of the page, separates what the data can show, what PLS-SEM does not require, and what only your study design can answer.</p>`,
      `<p>Pada file latihan, Kualitas → Kepuasan punya koefisien 0,428 dengan confidence interval 95% dari 0,309 sampai 0,542. Interval itu tidak memuat nol, jadi jalurnya signifikan dan positif. f² sebesar 0,242 termasuk effect size sedang.</p>
       <p>Di bawahnya ada R², indirect effect (mediasi), PLSpredict, dan SRMR. Tabel <strong>Pemeriksaan asumsi</strong>, di bagian atas halaman, memisahkan yang dapat ditunjukkan data, yang bukan syarat PLS-SEM, dan yang hanya dapat dijawab desain penelitian Anda.</p>`,
    ],
    image: '10', alt: ['Path coefficients', 'Path coefficients'],
    marks: [
      ['Coefficient, standard error, p value, interval, f², and VIF.', 'Koefisien, standard error, p value, interval, f², dan VIF.'],
      ['Copy the table and paste it into Excel or Word.', 'Copy tabel, lalu paste di Excel atau Word.'],
    ],
  },
  {
    title: ['Write and save your results', 'Tulis dan simpan hasil'],
    body: [
      `<p>Your work is saved automatically in this browser, on this computer only. To continue on another computer or to keep a backup, press <b>Save project</b> at the top. You get a .simpul file with the data, the preparation steps, and the model. Open that file later with <b>Open project</b>.</p>
       <p><b>Download R and Quarto</b> gives you a ZIP file with the R script, the data without identity columns, and the report as Quarto (.qmd) and R Markdown (.Rmd). Rendering the report recalculates everything and gives you HTML, Word, or PDF. Run the script before you publish: it also cross-checks the results with the cSEM package.</p>`,
      `<p>Pekerjaan tersimpan otomatis di browser ini, hanya di komputer ini. Untuk melanjutkan di komputer lain atau membuat cadangan, tekan <b>Simpan project</b> di bagian atas. Hasilnya file .simpul berisi data, langkah persiapan, dan model. Buka lagi file itu dengan <b>Buka project</b>.</p>
       <p><b>Download R dan Quarto</b> memberi file ZIP berisi R script, data tanpa kolom identitas, dan laporan dalam bentuk Quarto (.qmd) dan R Markdown (.Rmd). Saat dirender, laporan menghitung ulang semuanya dan menghasilkan HTML, Word, atau PDF. Jalankan script-nya sebelum publikasi: hasilnya juga diperiksa dengan package cSEM.</p>`,
    ],
    image: '11', alt: ['Example sentences and downloads', 'Contoh kalimat dan download'],
    marks: [
      ['Example sentences. Adapt them to your hypotheses and theory.', 'Contoh kalimat. Sesuaikan dengan hipotesis dan teori Anda.'],
      ['Download the report (HTML), all tables (CSV), or the package with R and Quarto files.', 'Download laporan (HTML), semua tabel (CSV), atau paket berisi file R dan Quarto.'],
    ],
  },
  {
    title: ['Add moderation', 'Tambah moderasi'],
    body: [
      `<p>Moderation means that the strength of a relationship depends on another construct. Click the path, then open <b>Add moderation or quadratic effect</b> and choose the moderator. SimpulSEM adds the path from the moderator to the outcome too, because both are needed. Press <b>Recalculate</b>; the Calculate button changes its name once there are results.</p>
       <p>For a curved relationship, choose <b>Quadratic effect</b> from the same list.</p>`,
      `<p>Moderasi berarti kuat-lemahnya suatu hubungan bergantung pada konstruk lain. Klik jalurnya, buka <b>Tambah moderasi atau quadratic effect</b>, dan pilih moderatornya. SimpulSEM juga menambahkan jalur dari moderator ke konstruk tujuan karena keduanya diperlukan. Tekan <b>Hitung ulang</b>; tombol Hitung berganti nama setelah ada hasil.</p>
       <p>Untuk hubungan yang melengkung, pilih <b>Quadratic effect</b> di daftar yang sama.</p>`,
    ],
    image: '13', alt: ['A selected path with the moderation list', 'Jalur terpilih dengan daftar moderasi'],
    marks: [
      ['Click the path whose strength may change.', 'Klik jalur yang kekuatannya mungkin berubah.'],
      ['Choose the moderator.', 'Pilih moderatornya.'],
    ],
  },
  {
    title: ['Read the simple slopes', 'Baca simple slopes'],
    body: [
      `<p>The interaction coefficient tells how much the relationship changes when the moderator rises by one standard deviation (SD). The Simple slopes table and chart show the relationship when the moderator is low (−1 SD), average, and high (+1 SD). If the interval of the interaction contains zero, as in the practice file, do not claim moderation, even if the lines look different.</p>`,
      `<p>Koefisien interaksi menunjukkan seberapa besar hubungan itu berubah bila moderator naik satu simpangan baku (SD). Tabel dan grafik Simple slopes memperlihatkan hubungan itu saat moderator rendah (−1 SD), rata-rata, dan tinggi (+1 SD). Bila interval interaksinya memuat nol, seperti pada file latihan, jangan menyatakan ada moderasi walaupun garisnya tampak berbeda.</p>`,
    ],
    image: '14', alt: ['Simple slopes table and chart', 'Tabel dan grafik simple slopes'],
    marks: [
      ['The relationship at three levels of the moderator.', 'Hubungan pada tiga tingkat moderator.'],
      ['The same numbers as lines. Lines that are almost parallel mean little moderation.', 'Angka yang sama dalam bentuk garis. Garis yang hampir sejajar berarti moderasinya kecil.'],
    ],
  },
  {
    title: ['Does the indirect effect depend on the moderator?', 'Apakah indirect effect bergantung pada moderator?'],
    body: [
      `<p>In this model Quality affects Loyalty through Satisfaction, and Image changes the first leg. The indirect effect therefore has no single value. <b>Conditional indirect effects</b> shows it when the moderator is low, average, and high. The <b>index of moderated mediation</b> is the change in the indirect effect when the moderator rises by one SD.</p>
       <p>Decide from the index: if its interval contains zero, you cannot claim that the indirect effect depends on the moderator. One row being significant and another not is not enough.</p>`,
      `<p>Di model ini Kualitas memengaruhi Loyalitas lewat Kepuasan, dan Citra mengubah ruas pertamanya. Karena itu indirect effect-nya tidak hanya satu nilai. <b>Conditional indirect effects</b> menampilkannya saat moderator rendah, rata-rata, dan tinggi. <b>Index of moderated mediation</b> adalah perubahan indirect effect bila moderator naik satu SD.</p>
       <p>Putuskan dari index itu: bila intervalnya memuat nol, Anda belum dapat menyatakan bahwa indirect effect bergantung pada moderator. Satu baris signifikan dan baris lain tidak, itu belum cukup.</p>`,
    ],
    image: '29', alt: ['Index of moderated mediation', 'Index of moderated mediation'],
    marks: [
      ['The index and its interval. Read this first.', 'Index dan intervalnya. Baca ini lebih dulu.'],
      ['The indirect effect at three levels of the moderator.', 'Indirect effect pada tiga tingkat moderator.'],
    ],
  },
  {
    title: ['Add a second moderator', 'Tambah moderator kedua'],
    body: [
      `<p>A three-way interaction asks whether a moderation itself depends on another construct. Add a moderation first. In the practice file, click the path Satisfaction → Loyalty and choose <b>Moderated by Quality</b>. Then click the new purple arrow, open <b>Add a second moderator</b>, and choose Image. SimpulSEM adds the paths and two-way interactions that are needed. If the option does not appear, no other construct can moderate that path.</p>
       <p>Use this only when your theory predicts it. These effects are usually small, so you need many respondents; the results warn you when the sample is too small.</p>`,
      `<p>Interaksi tiga arah menanyakan apakah suatu moderasi juga bergantung pada konstruk lain. Tambahkan dulu moderasinya. Pada file latihan, klik jalur Kepuasan → Loyalitas dan pilih <b>Dimoderasi oleh Kualitas</b>. Lalu klik panah ungu yang baru, buka <b>Tambah moderator kedua</b>, dan pilih Citra. SimpulSEM ikut menambahkan jalur dan interaksi dua arah yang diperlukan. Bila pilihan itu tidak muncul, tidak ada konstruk lain yang dapat menjadi moderator di jalur tersebut.</p>
       <p>Pakai hanya bila teori Anda memperkirakannya. Pengaruh seperti ini biasanya kecil, jadi respondennya harus banyak; hasil perhitungan memberi peringatan bila sampelnya terlalu kecil.</p>`,
    ],
    image: '30', alt: ['A selected moderation', 'Moderasi yang dipilih'],
    marks: [
      ['Click the arrow of the moderation.', 'Klik panah moderasinya.'],
      ['Choose the second moderator.', 'Pilih moderator kedua.'],
    ],
  },
  {
    title: ['Read the four lines', 'Baca keempat garisnya'],
    body: [
      `<p>Each line is the relationship at one combination of the two moderators, low (−1 SD) or high (+1 SD). Colour shows the first moderator; solid or dashed shows the second. Look at the three-way coefficient first. Only if its interval excludes zero, go on to <b>Slope differences</b>, and read the p value with the Holm correction, because six pairs are tested at once.</p>`,
      `<p>Setiap garis adalah hubungan pada satu kombinasi kedua moderator, rendah (−1 SD) atau tinggi (+1 SD). Warnanya menunjukkan moderator pertama; garis utuh atau putus-putus menunjukkan moderator kedua. Lihat dulu koefisien interaksi tiga arahnya. Hanya bila intervalnya tidak memuat nol, lanjutkan ke <b>Selisih slope</b>, dan baca p value dengan koreksi Holm karena enam pasangan diuji sekaligus.</p>`,
    ],
    image: '31', alt: ['Four simple slopes', 'Empat simple slopes'],
    marks: [
      ['Four lines, one for each combination.', 'Empat garis, satu untuk setiap kombinasi.'],
      ['Tests of the differences between two lines.', 'Uji selisih antara dua garis.'],
    ],
  },
  {
    title: ['Build a higher-order construct', 'Buat higher-order construct'],
    body: [
      `<p>A higher-order construct is a broad concept made up of several constructs. Create the components first. Then open <b>Higher-order construct</b> under Paths, tick the components, and type a name. Press <b>Combine</b>. Their paths move to the new construct. A moderation between two components is not moved; add a new one if you still need it.</p>`,
      `<p>Higher-order construct adalah konsep luas yang terdiri atas beberapa konstruk. Buat dulu komponennya. Kemudian buka <b>Higher-order construct</b> di bagian Jalur, centang komponennya, dan isi namanya. Tekan <b>Gabungkan</b>. Jalur komponen dipindahkan ke konstruk baru itu. Moderasi yang memakai dua komponen sekaligus tidak ikut, jadi buat lagi bila masih diperlukan.</p>`,
    ],
    image: '15', alt: ['Form for a higher-order construct', 'Formulir higher-order construct'],
    marks: [
      ['Tick at least two components.', 'Centang paling sedikit dua komponen.'],
      ['Type a name for the broad concept.', 'Isi nama konsep luasnya.'],
      ['Press Combine.', 'Tekan Gabungkan.'],
    ],
  },
  {
    title: ['Choose its measurement type', 'Pilih jenis pengukurannya'],
    body: [
      `<p>Choose <b>Formative</b> if the components together make up the concept, or <b>Reflective</b> if they are manifestations of it. Then press <b>Calculate</b>. SimpulSEM uses the disjoint two-stage approach: the scores of the components become the indicators of the higher-order construct.</p>`,
      `<p>Pilih <b>Formatif</b> bila komponen bersama-sama membentuk konsep itu, atau <b>Reflektif</b> bila komponen adalah cerminannya. Lalu tekan <b>Hitung</b>. SimpulSEM memakai disjoint two-stage approach: skor komponen menjadi indikator higher-order construct.</p>`,
    ],
    image: '16', alt: ['Higher-order construct on the canvas', 'Higher-order construct di kanvas'],
    marks: [
      ['The new construct, linked to its components.', 'Konstruk baru, terhubung ke komponennya.'],
      ['Choose Reflective or Formative.', 'Pilih Reflektif atau Formatif.'],
      ['See the components, or release one.', 'Lihat komponennya, atau lepas salah satunya.'],
    ],
  },
  {
    title: ['Compare two groups', 'Bandingkan dua kelompok'],
    body: [
      `<p>Use this to ask whether the paths differ between, for example, two classes. Your file needs a column with the group of each respondent; words such as A and B are fine. Under <b>Extra analyses</b>, choose the column and the two groups.</p>
       <p>In the same place you can switch on the <b>importance-performance map (IPMA)</b>. Choose the answer scale of your questionnaire; the practice file uses 1 to 7. If your questions use different scales, choose <b>Own scale per column</b> and fill in the scales under Variables. Then press <b>Calculate</b>. Comparing groups takes about five times as long.</p>`,
      `<p>Gunakan ini untuk mengetahui apakah jalurnya berbeda, misalnya antara dua kelas. File Anda memerlukan satu kolom berisi kelompok setiap responden; boleh berupa kata seperti A dan B. Di <b>Analisis tambahan</b>, pilih kolomnya dan dua kelompoknya.</p>
       <p>Di tempat yang sama Anda bisa menampilkan <b>importance-performance map (IPMA)</b>. Pilih skala jawaban kuesioner; file latihan memakai 1 sampai 7. Bila skala pertanyaannya berbeda-beda, pilih <b>Skala setiap kolom</b> dan isi skalanya di tabel Variabel. Lalu tekan <b>Hitung</b>. Membandingkan kelompok memerlukan waktu sekitar lima kali lipat.</p>`,
    ],
    image: '17', alt: ['Extra analyses settings', 'Pengaturan analisis tambahan'],
    marks: [
      ['Choose the group column.', 'Pilih kolom kelompok.'],
      ['Choose the two groups. The number of respondents is in brackets.', 'Pilih dua kelompoknya. Banyaknya responden ada di dalam kurung.'],
      ['Choose the answer scale to show the IPMA.', 'Pilih skala jawaban untuk menampilkan IPMA.'],
    ],
  },
  {
    title: ['Read the comparison', 'Baca perbandingannya'],
    body: [
      `<p>Read in this order. First, make sure both groups answered the same questions. Then <b>measurement invariance (MICOM)</b>: are the constructs formed the same way in both groups? If a construct is not, do not compare its paths. Then <b>Path differences</b>: the difference is significant when its p value (permutation) is at most 0.05 (for a 95% confidence level).</p>
       <p>Do not decide from one path being significant in group A and not in group B. Only the test of the difference answers the question. In the practice file, the difference for the path from Quality to Satisfaction is significant.</p>`,
      `<p>Baca dengan urutan ini. Pertama, pastikan kedua kelompok menjawab pertanyaan yang sama. Lalu <b>measurement invariance (MICOM)</b>: apakah konstruk terbentuk dengan cara yang sama di kedua kelompok? Bila tidak, jangan membandingkan jalur konstruk itu. Kemudian <b>Selisih jalur</b>: selisihnya signifikan bila p value (permutation) paling besar 0,05 (untuk confidence level 95%).</p>
       <p>Jangan menyimpulkan dari satu jalur yang signifikan di kelompok A tetapi tidak di kelompok B. Hanya uji selisihnya yang menjawab pertanyaan itu. Di file latihan, selisih jalur Kualitas ke Kepuasan signifikan.</p>`,
    ],
    image: '18', alt: ['MICOM and path difference tables', 'Tabel MICOM dan selisih jalur'],
    marks: [
      ['Start here: invariance of each construct.', 'Mulai dari sini: invariance setiap konstruk.'],
      ['Then the path differences and their p values.', 'Lalu selisih jalur dan p value-nya.'],
    ],
  },
  {
    title: ['Compare three to five groups', 'Bandingkan tiga sampai lima kelompok'],
    body: [
      `<p>If your column has more than two groups, tick the others under the first two, or press <b>Choose all groups</b>. To try it, use the second practice file, <a href="survey-2.csv" download>survey-2.csv</a>, which has three classes. The picture uses a copy of the first file with some respondents moved to a class C, so your numbers will differ.</p>`,
      `<p>Bila kolom Anda memuat lebih dari dua kelompok, centang kelompok lainnya di bawah dua yang pertama, atau tekan <b>Pilih semua kelompok</b>. Untuk mencobanya, pakai file latihan kedua, <a href="survey-2.csv" download>survey-2.csv</a>, yang punya tiga kelas. Gambar ini memakai salinan file pertama dengan sebagian responden dipindahkan ke kelas C, jadi angka Anda akan berbeda.</p>`,
    ],
    image: '34', alt: ['Choosing three groups', 'Memilih tiga kelompok'],
    marks: [
      ['The first two groups.', 'Dua kelompok pertama.'],
      ['The other groups.', 'Kelompok lainnya.'],
    ],
  },
  {
    title: ['Read the test across all groups', 'Baca uji semua kelompok'],
    body: [
      `<p>Start with <b>Test across all groups</b>: is there any difference at all? If so, the next tables show which pairs differ. Use the p value with the Holm correction, because testing many pairs raises the chance of a false finding. MICOM is checked for every pair; compare only paths marked "yes" under Comparable. MICOM tests every construct in every pair, so with many constructs a few failures can arise by chance; check whether the same construct fails in several pairs.</p>`,
      `<p>Mulai dari <b>Uji semua kelompok sekaligus</b>: adakah perbedaan sama sekali? Bila ada, tabel berikutnya menunjukkan pasangan mana yang berbeda. Pakai p value dengan koreksi Holm, karena menguji banyak pasangan memperbesar peluang temuan keliru. MICOM diperiksa untuk setiap pasangan; bandingkan hanya jalur yang bertanda "ya" di kolom Dapat dibandingkan. MICOM menguji setiap konstruk di setiap pasangan, jadi bila konstruknya banyak, beberapa kegagalan dapat muncul karena kebetulan; periksa apakah konstruk yang sama gagal di beberapa pasangan.</p>`,
    ],
    image: '35', alt: ['Test across all groups', 'Uji semua kelompok'],
    marks: [
      ['One test per path, across all groups.', 'Satu uji per jalur, untuk semua kelompok.'],
    ],
  },
  {
    title: ['Read the IPMA', 'Baca IPMA'],
    body: [
      `<p>First switch on the IPMA under <b>Extra analyses</b> by choosing the answer scale ({{17}}).</p>
       <p>Each dot is a construct that leads to the target. Further right means more important, higher means better performance. Constructs in the shaded corner matter more than average but perform below average, so discuss them first. The map shows associations in your data; it does not promise what an action will achieve.</p>`,
      `<p>Nyalakan dulu IPMA di <b>Analisis tambahan</b> dengan memilih skala jawaban ({{17}}).</p>
       <p>Setiap titik adalah konstruk yang menuju konstruk tujuan. Makin ke kanan makin penting, makin ke atas makin baik performance-nya. Konstruk di sudut berwarna lebih penting dari rata-rata tetapi performance-nya di bawah rata-rata, jadi bahaslah lebih dulu. Peta ini menunjukkan hubungan di data Anda, bukan jaminan hasil suatu tindakan.</p>`,
    ],
    image: '19', alt: ['Importance-performance map', 'Importance-performance map'],
    marks: [['The map for one target construct.', 'Peta untuk satu konstruk tujuan.']],
  },
  {
    title: ['Save a competing model', 'Simpan model pembanding'],
    body: [
      `<p>Two theories may lead to two models. Draw the first, press <b>Save for comparison</b>, and then change the paths on the canvas. The saved model keeps its own name, which you can change. Press <b>Calculate</b> to compare them.</p>`,
      `<p>Dua teori dapat menghasilkan dua model. Gambar yang pertama, tekan <b>Simpan sebagai pembanding</b>, lalu ubah jalurnya di kanvas. Model yang disimpan punya nama sendiri dan dapat Anda ganti. Tekan <b>Hitung</b> untuk membandingkannya.</p>`,
    ],
    image: '32', alt: ['A saved model', 'Model yang disimpan'],
    marks: [
      ['The saved model. Open or remove it here.', 'Model yang disimpan. Buka atau hapus di sini.'],
      ['Save the model that is on the canvas now.', 'Simpan model yang ada di kanvas sekarang.'],
    ],
  },
  {
    title: ['Read the model comparison', 'Baca perbandingan modelnya'],
    body: [
      `<p><b>BIC</b> weighs how much is explained against the number of predictors; lower is better. A difference below 2 is too small to choose by. The <b>Akaike weight</b> column tells how much the data favour each model among those compared. <b>CVPAT</b> tests which model predicts new respondents better. Neither can tell you which model is true, so choose the models from theory before you look.</p>`,
      `<p><b>BIC</b> menimbang besarnya varians yang dijelaskan dengan banyaknya prediktor; makin kecil makin baik. Selisih di bawah 2 terlalu kecil untuk memilih. Kolom <b>Akaike weight</b> menunjukkan seberapa kuat data mendukung setiap model di antara yang dibandingkan. <b>CVPAT</b> menguji model mana yang lebih baik memprediksi responden baru. Keduanya tidak dapat menunjukkan model mana yang benar, jadi pilih modelnya dari teori sebelum melihat hasil.</p>`,
    ],
    image: '33', alt: ['Model comparison', 'Perbandingan model'],
    marks: [
      ['BIC and weight of each model.', 'BIC dan bobot setiap model.'],
    ],
  },
  {
    title: ['Find what must be in place first (NCA)', 'Cari yang harus ada lebih dulu (NCA)'],
    body: [
      `<p>A path coefficient tells how much the target rises on average. <b>Necessary condition analysis (NCA)</b> asks something else: what must be there before the target can be high at all? Under Extra analyses, choose <b>CE-FDH line</b>, then calculate. Each dot is a respondent. An empty corner at the top left means nobody in your data has a high target with a low condition.</p>
       <p>If the IPMA is on as well, you also get the <b>combined map (cIPMA)</b>. White circles are necessary constructs. The larger the circle, the more respondents are still below the level needed, so start there.</p>`,
      `<p>Koefisien jalur menunjukkan seberapa besar tujuan naik secara rata-rata. <b>Necessary condition analysis (NCA)</b> menanyakan hal lain: apa yang harus ada supaya tujuan itu bisa tinggi? Di Analisis tambahan, pilih <b>Garis CE-FDH</b>, lalu hitung. Setiap titik adalah responden. Sudut kiri atas yang kosong berarti tidak ada responden di data Anda yang tujuannya tinggi sementara syaratnya rendah.</p>
       <p>Bila IPMA juga aktif, Anda mendapat <b>peta gabungan (cIPMA)</b>. Lingkaran putih adalah konstruk yang harus ada. Makin besar lingkarannya, makin banyak responden yang belum mencapai tingkat yang diperlukan, jadi mulailah dari sana.</p>`,
    ],
    image: '27', alt: ['NCA plots', 'Grafik NCA'],
    marks: [['The ceiling line and the empty corner above it.', 'Garis batas (ceiling line) dan sudut kosong di atasnya.']],
  },
  {
    title: ['Check a formative construct', 'Periksa konstruk formatif'],
    body: [
      `<p>Do your formative indicators cover the whole concept? To find out, your questionnaire needs one question about the concept as a whole, such as "Overall, the service is good". Click the construct, choose <b>Formative</b>, and pick that question under <b>Overall question</b>. The result appears as <b>Redundancy analysis</b>; 0.708 or higher is good. The practice file has no such question, so the picture uses QUA3 only to show where to click.</p>
       <p>The second practice file does have such a question; see {{61}}.</p>`,
      `<p>Apakah indikator formatif Anda mencakup seluruh konsepnya? Untuk mengetahuinya, kuesioner perlu satu pertanyaan tentang konsep itu secara keseluruhan, misalnya "Secara keseluruhan, pelayanannya baik". Klik konstruknya, pilih <b>Formatif</b>, lalu pilih pertanyaan itu di <b>Pertanyaan global</b>. Hasilnya muncul sebagai <b>Redundancy analysis</b>; nilai 0,708 atau lebih berarti baik. File latihan tidak punya pertanyaan seperti itu, jadi gambar ini memakai QUA3 hanya untuk menunjukkan letaknya.</p>
       <p>File latihan kedua punya pertanyaan itu; lihat {{61}}.</p>`,
    ],
    image: '28', alt: ['Choosing the overall question', 'Memilih pertanyaan global'],
    marks: [
      ['Measured by formative indicators.', 'Diukur dengan indikator formatif.'],
      ['Choose the question about the whole concept.', 'Pilih pertanyaan tentang konsep secara keseluruhan.'],
    ],
  },
  {
    title: ['See and edit the data', 'Lihat dan sunting data'],
    body: [
      `<p>In the Data step, open <b>Data table</b> to see every answer. Click a cell and type to replace it. Press Enter or Tab to save, and Undo if you change your mind. You can paste blocks of cells from Excel. Your original file is never changed.</p>
       <p>No file yet? On the start screen choose <b>Type in new data</b>, enter the column names, and fill in the table.</p>`,
      `<p>Di tahap Data, buka <b>Isi data</b> untuk melihat semua jawaban. Klik satu sel, lalu ketik untuk menggantinya. Tekan Enter atau Tab untuk menyimpan, dan Undo bila berubah pikiran. Blok sel dari Excel dapat langsung di-paste. File asli Anda tidak pernah diubah.</p>
       <p>Belum punya file? Di tampilan awal pilih <b>Ketik data baru</b>, isi nama kolomnya, lalu isi tabelnya.</p>`,
    ],
    image: '20', alt: ['Data table', 'Isi data'],
    marks: [
      ['Open the table.', 'Buka tabelnya.'],
      ['The chosen cell and its contents. On a phone, type here.', 'Sel yang dipilih dan isinya. Di ponsel, ketik di sini.'],
      ['Click a cell, then type. A cream cell is empty.', 'Klik sel, lalu ketik. Sel berwarna krem berarti kosong.'],
      ['Add or remove respondents and columns. Removing respondents asks for a reason.', 'Tambah atau hapus responden dan kolom. Penghapusan responden meminta alasan.'],
    ],
  },
  {
    title: ['Describe the columns', 'Beri keterangan kolom'],
    body: [
      `<p><b>Variables</b> shows one row per column: its name, the wording of the question, type, role, answer scale, labels of the values, and missing value codes. A question mark means SimpulSEM guessed it from the contents; choose the right value to confirm it.</p>
       <p>Columns that look like names, e-mail addresses, or phone numbers get the role <b>Identity</b>. They are hidden on screen and left out of reports, R scripts, and shared data. Check this yourself, because the guess can miss a column.</p>`,
      `<p><b>Variabel</b> menampilkan satu baris per kolom: nama, bunyi pertanyaan, tipe, peran, skala jawaban, label nilai, dan kode missing value. Tanda tanya berarti SimpulSEM menebaknya dari isi kolom; pilih nilai yang benar untuk menetapkannya.</p>
       <p>Kolom yang mirip nama, alamat e-mail, atau nomor telepon diberi peran <b>Identitas</b>. Kolom itu disamarkan di layar dan tidak ikut ke laporan, R script, dan data yang dibagikan. Periksa sendiri, karena tebakan ini bisa terlewat.</p>`,
    ],
    image: '21', alt: ['Table of variables', 'Tabel variabel'],
    marks: [
      ['Type the wording of the question.', 'Ketik bunyi pertanyaannya.'],
      ['Choose what the column is for: indicator, group, identity, or not used.', 'Pilih kegunaan kolom: indikator, kelompok, identitas, atau tidak dipakai.'],
      ['Change several columns at once, for example the scale 1 to 5.', 'Ubah beberapa kolom sekaligus, misalnya skala 1 sampai 5.'],
    ],
  },
  {
    title: ['Prepare the data', 'Siapkan data'],
    body: [
      `<p>Open <b>Prepare data</b>. Start with <b>Check everything</b>: it looks for values outside the scale, missing values, duplicate respondents, one answer to every question, and very uneven answers. SimpulSEM shows what it finds; you decide what to do.</p>`,
      `<p>Buka <b>Siapkan data</b>. Mulai dari <b>Periksa semuanya</b>: nilai di luar skala, missing value, responden ganda, jawaban yang seragam, dan sebaran yang sangat timpang dicari sekaligus. SimpulSEM menunjukkan temuannya; keputusannya tetap pada Anda.</p>`,
    ],
    image: '22', alt: ['Prepare data menu', 'Menu Siapkan data'],
    marks: [
      ['Open the menu.', 'Buka menunya.'],
      ['Tools for columns and respondents, and downloads to Excel, CSV, or a data file for SimpulSEM.', 'Alat untuk kolom dan responden, serta unduhan ke Excel, CSV, atau file data SimpulSEM.'],
    ],
  },
  {
    title: ['Reverse a negative question', 'Balik skor pertanyaan negatif'],
    body: [
      `<p>A question such as "I am often disappointed" points the other way from the rest. Choose <b>Reverse scores</b>, tick the question, and check the scale. In the second practice file, that is SAT4. The result is a new column, which replaces the original in your model. Every tool works like this: choose, look at the preview, then apply.</p>`,
      `<p>Pertanyaan seperti "Saya sering kecewa" berlawanan arah dengan pertanyaan lainnya. Pilih <b>Balik skor</b>, centang pertanyaannya, dan periksa skalanya. Di file latihan kedua, pertanyaan itu SAT4. Hasilnya kolom baru yang menggantikan kolom asal di model Anda. Semua alat bekerja seperti ini: pilih, lihat pratinjaunya, lalu terapkan.</p>`,
    ],
    image: '23', alt: ['Reversing scores', 'Membalik skor'],
    marks: [
      ['Tick the negatively worded questions.', 'Centang pertanyaan yang bernada negatif.'],
      ['Enter the lowest and highest answer printed in the questionnaire.', 'Isi jawaban terendah dan tertinggi yang tertulis di kuesioner.'],
      ['Compare before and after.', 'Bandingkan sebelum dan sesudahnya.'],
      ['Apply when it looks right.', 'Terapkan bila sudah benar.'],
    ],
  },
  {
    title: ['Add a second file', 'Tambahkan file kedua'],
    body: [
      `<p>Under <b>Prepare data</b>, look under <b>Merge files</b>. Choose <b>Add respondents from a file</b> when the second file asks the same questions to other people. Choose <b>Add columns from a file</b> when it holds other facts about the same people, and both files have a respondent ID. Read the preview before you apply it: it tells you how many respondents match.</p>`,
      `<p>Di <b>Siapkan data</b>, lihat bagian <b>Gabung file</b>. Pilih <b>Tambah responden dari file</b> bila file kedua berisi pertanyaan yang sama untuk orang lain. Pilih <b>Tambah kolom dari file</b> bila isinya keterangan lain tentang orang yang sama dan kedua file memuat ID responden. Baca pratinjaunya sebelum menerapkan: di situ tertulis berapa responden yang cocok.</p>`,
    ],
    image: '26', alt: ['Adding a second file', 'Menambahkan file kedua'],
    marks: [
      ['What the second file is for.', 'Kegunaan file kedua.'],
      ['What will change.', 'Apa yang akan berubah.'],
      ['Apply. You can undo it or switch it off in the history.', 'Terapkan. Anda bisa membatalkannya atau mematikannya di riwayat.'],
    ],
  },
  {
    title: ['Review the history', 'Tinjau riwayatnya'],
    body: [
      `<p>Every change is a step. Switch a step off to see what it does, or remove it. Removing respondents needs a reason, and steps made after you saw results are marked. Your report lists all steps and compares the path coefficients with and without the removed respondents.</p>`,
      `<p>Setiap perubahan dicatat sebagai langkah. Matikan satu langkah untuk melihat pengaruhnya, atau hapus. Penghapusan responden memerlukan alasan, dan langkah yang dibuat setelah Anda melihat hasil diberi tanda. Laporan memuat semua langkah dan membandingkan koefisien jalur dengan dan tanpa responden yang dihapus.</p>`,
    ],
    image: '24', alt: ['Structure and history', 'Struktur dan riwayat'],
    marks: [
      ['Size of the data and the number of columns per type and role.', 'Ukuran data serta banyaknya kolom per tipe dan peran.'],
      ['All steps, in order.', 'Semua langkah, berurutan.'],
      ['Switch a step on or off.', 'Nyalakan atau matikan satu langkah.'],
    ],
  },
];

const byImage = new Map([...pictured, ...moreSteps].map((step) => [step.image, step]));
const take = (...images) => images.map((image) => byImage.get(image));
const [choose, browser, install, windows, macos, linux, update, rPackage, campus] = installSteps;
choose.flow = {
  file: 'flow-install', alt: ['Flow chart: choose the R package, the desktop app, or the browser', 'Gambar alur: memilih paket R, aplikasi desktop, atau browser'],
  steps: [browser, install, windows, macos, linux, rPackage],
};
// Urutannya mengikuti kebutuhan pemula: satu analisis utuh dahulu, yang opsional sesudahnya.
const parts = [
  { title: ['Download and install', 'Unduh dan instal'], steps: [choose, browser, install, windows, macos, linux, update] },
  {
    title: ['Your first analysis', 'Analisis pertama Anda'], steps: take('01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'),
    body: [
      '<p>An analysis has three steps, the same three as the buttons at the top of the app. Dashed arrows are ways back: you will use them often, and that is normal.</p>',
      '<p>Satu analisis terdiri atas tiga tahap, sama dengan tiga tombol di bagian atas aplikasi. Panah putus-putus adalah jalan kembali. Anda akan sering memakainya, dan itu wajar.</p>',
    ],
    flow: { file: 'flow-work', alt: ['Flow chart: from opening a file to writing the report', 'Gambar alur: dari membuka file sampai menulis laporan'] },
  },
  { title: ['Save your work and arrange the model', 'Simpan pekerjaan dan tata model'], steps: take('48', '25', '50') },
  { title: ['Prepare the data', 'Siapkan data'], steps: take('46', '12', '20', '21', '22', '36', '44', '23', '37', '38', '39', '40', '45', '41', '42', '43', '26', '24', '47') },
  { title: ['A closer reading of the results, and settings', 'Hasil lebih rinci dan pengaturan'], steps: take('55', '28', '61', '53', '54', '49', '52'),
    body: [
      '<p>Unless stated otherwise, the steps from here on use the project from your first analysis. Open it again with <b>Open project</b>.</p>',
      '<p>Kecuali disebut lain, mulai dari sini semua langkah memakai project dari analisis pertama. Buka lagi dengan <b>Buka project</b>.</p>',
    ] },
  {
    title: ['Moderation, curves, and higher-order constructs', 'Moderasi, kurva, dan higher-order construct'], steps: take('13', '14', '29', '57', '30', '31', '15', '16'),
    body: [
      '<p>The steps from here on are optional. Choose by your research question, not by what the menu offers. If the theory does not ask the question, leave the analysis out.</p>',
      '<p>Mulai dari sini semua langkah bersifat opsional. Pilih menurut pertanyaan penelitian, bukan menurut yang tersedia di menu. Bila teorinya tidak menanyakannya, analisis itu tidak perlu dijalankan.</p>',
    ],
    flow: {
      file: 'flow-analyses', alt: ['Chart: eight research questions and the analysis that answers each', 'Gambar: delapan pertanyaan penelitian dan analisis yang menjawabnya'],
      steps: take('53', '13', '57', '15', '17', '19', '27', '32'),
    },
  },
  { title: ['Extra analyses', 'Analisis tambahan'], steps: take('17', '18', '34', '35', '19', '27', '59', '60', '32', '33', '58') },
  { title: ['Continue in R', 'Lanjutkan di R'], steps: [rPackage, ...rSteps] },
  { title: ['For campus administrators', 'Untuk pengelola kampus'], steps: [campus] },
];
const steps = parts.flatMap((part) => part.steps);
if (steps.includes(undefined) || new Set(steps).size !== steps.length || steps.length !== installSteps.length + byImage.size + rSteps.length) throw new Error('Ada langkah manual yang hilang atau ganda.');
const number = (step) => steps.indexOf(step) + 1;
// Rujukan antarlangkah ditulis {{nomor gambar}} atau {{install}}, supaya ikut berubah bila urutannya diubah.
const target = { install, rPackage };
const linked = (html, word) => html.replace(/\{\{(\w+)\}\}/g, (all, key) => {
  const step = target[key] ?? byImage.get(key);
  if (!step) throw new Error(`Rujukan manual tidak dikenal: ${all}`);
  return `<a href="#step-${number(step)}">${word} ${number(step)}</a>`;
});

const problems = [
  [['"This is an old Excel file (.xls)"', '"Ini file Excel lama (.xls)"'], ['In Excel choose Save As, then Excel Workbook (.xlsx).', 'Di Excel pilih Save As, lalu Excel Workbook (.xlsx).']],
  [['A question is missing from the list', 'Ada pertanyaan yang tidak muncul di daftar'], ['It contains text. The Data step shows the row and the text. Fix that cell under Data table, then set the type to Number under Variables.', 'Kolom itu berisi teks. Tahap Data menunjukkan baris dan isinya. Perbaiki sel itu di Isi data, lalu ubah tipenya menjadi Angka di Variabel.']],
  [['Negative loading', 'Loading negatif'], ['The question is probably negatively worded. Use Prepare data, then Reverse scores.', 'Pernyataannya mungkin bernada negatif. Pakai Siapkan data, lalu Balik skor.']],
  [['"The solution is inadmissible"', '"Solusi tidak layak (inadmissible)"'], ['This mostly happens with PLSc when two constructs are nearly the same or the sample is small. Check the indicators, or use standard PLS-SEM and explain why.', 'Biasanya terjadi pada PLSc bila dua konstruk hampir sama atau sampelnya kecil. Periksa indikatornya, atau pakai PLS-SEM standar dengan alasannya.']],
  [['A path is not significant', 'Jalur tidak signifikan'], ['That is a legitimate result. Report it. Do not remove paths or respondents just to get significance.', 'Itu hasil yang sah. Laporkan apa adanya. Jangan menghapus jalur atau responden hanya supaya signifikan.']],
  [['Calculation is slow', 'Perhitungan lambat'], ['Use 500 samples while you explore, and 5000 for the final result.', 'Pakai 500 sampel saat mencoba-coba, dan 5000 untuk hasil akhir.']],
];

const STYLE = `:root{color:#17242d;font:17px/1.6 system-ui,"Segoe UI",sans-serif}*{box-sizing:border-box}body{margin:0;background:#f4f7f8}
main{overflow-wrap:anywhere;max-width:900px;margin:0 auto;padding:1.5rem 1.25rem 4rem;background:#fff}header{display:flex;align-items:center;gap:.8rem;flex-wrap:wrap}header img{width:52px}header a{margin-left:auto}
h1{font-size:1.8rem;line-height:1.2;margin:0;color:#14506b}h2{margin:3rem 0 .6rem;font-size:1.5rem;color:#14506b;line-height:1.3}h2.part{padding-top:1rem;border-top:3px solid #14506b}h3{margin:2.2rem 0 .6rem;font-size:1.2rem;color:#14506b;line-height:1.3}nav h2{font-size:1.05rem;margin:1rem 0 .2rem}nav ol{margin:0}pre{overflow-x:auto;padding:.7rem .9rem;background:#f0f4f6;border-radius:8px;font-size:.85rem;line-height:1.45}h3 span{display:inline-block;min-width:2.1rem;margin-right:.5rem;padding:0 .4rem;border-radius:8px;background:#14506b;color:#fff;text-align:center}
a{color:#14506b}figure{margin:1rem 0}figure img{display:block;width:100%;height:auto;border:1px solid #cdd7dd;border-radius:8px}
figure.flow img{width:auto;max-width:100%;margin:0 auto;border:0}figure.flow figcaption{margin-top:.6rem;font-size:.92rem}ol.marks{list-style:none;margin:.8rem 0 0;padding:0}ol.marks li{display:flex;gap:.6rem;margin:.35rem 0}ol.marks b{flex:none;width:1.6rem;height:1.6rem;border-radius:50%;background:#c2185b;color:#fff;text-align:center;line-height:1.6rem;font-size:.9rem}
table{border-collapse:collapse;margin:.8rem 0}th,td{padding:.35rem .9rem .35rem 0;border-bottom:1px solid #cdd7dd;text-align:left}dt{font-weight:700;margin-top:1rem}dd{margin:.15rem 0 0}
nav ol{columns:2;column-gap:2rem;padding-left:0}nav li{margin-left:2.1rem}@media screen and (max-width:800px){nav ol{columns:1}figure.flow div{overflow-x:auto}figure.flow img{max-width:none}}@media print{@page{size:A4;margin:16mm}:root{font-size:11pt}figure img{width:74%}figure.flow img{width:auto;max-width:100%;max-height:118mm}h1{font-size:1.5rem}nav ol{margin:.4rem 0}body,main{background:#fff;padding:0;max-width:none}section{break-inside:avoid}h2,h3{break-after:avoid;margin-top:1.1rem}h2.part{break-before:page;border:0}pre{white-space:pre-wrap}header a{display:none}}`;

export function manualPage(language) {
  const pick = ([en, id]) => (language === 'id' ? id : en);
  const other = language === 'id' ? ['en', 'English'] : ['id', 'Bahasa Indonesia'];
  const first = (part) => steps.indexOf(part.steps[0]) + 1;
  const section = (step, k) => `<section id="step-${k + 1}">
<h3><span>${k + 1}</span>${pick(step.title)}</h3>
${text(step.body)}
${step.flow ? flow(step.flow) : ''}${step.image ? figure(step) : ''}
</section>`;
  const text = (pair) => linked(pick(pair), pick(['step', 'langkah']));
  // Gambar alur dibuat dari TikZ oleh scripts/manual-flows.sh.
  const flow = ({ file, alt, steps: related }) => {
    const [, width, height] = readFileSync(path.join(import.meta.dirname, `../app/manual/${language}/${file}.svg`), 'utf8').match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const links = (related ?? []).map((step) => `<a href="#step-${number(step)}">${number(step)}. ${pick(step.title)}</a>`).join(' · ');
    return `<figure class="flow"><div><img src="${language}/${file}.svg" width="${Math.round(width * 4 / 3)}" height="${Math.round(height * 4 / 3)}" alt="${pick(alt)}"></div>${links ? `<figcaption>${pick(['Go to', 'Langsung ke'])}: ${links}</figcaption>` : ''}</figure>`;
  };
  const figure = (step) => `<figure><img src="${language}/${step.image}.jpg" width="1280" height="720" loading="lazy" alt="${pick(step.alt)}">
<ol class="marks">${step.marks.map((mark, m) => `<li><b>${m + 1}</b><span>${pick(mark)}</span></li>`).join('')}</ol></figure>`;
  return `<!DOCTYPE html>
<html lang="${language}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${pick(['SimpulSEM manual', 'Manual SimpulSEM'])}</title><link rel="icon" href="../icon.svg"><style>${STYLE}</style></head>
<body><main>
<header><img src="../icon.svg" alt=""><h1>${pick(['SimpulSEM step by step', 'Memakai SimpulSEM langkah demi langkah'])}</h1><a href="${other[0]}.html">${other[1]}</a></header>
<p>${pick(['This manual takes you from installing SimpulSEM and opening a survey file to a PLS-SEM report. For a first analysis, the first two parts are enough; look up the others when you need them. All practice data are made up. The pictures come from the app itself; the pink numbers match the notes under each picture.', 'Manual ini memandu Anda dari memasang SimpulSEM dan membuka file kuesioner sampai laporan PLS-SEM. Untuk analisis pertama, dua bagian awal sudah cukup; buka bagian lain saat diperlukan. Semua data latihannya buatan. Gambarnya diambil dari aplikasinya langsung; nomor merah muda sesuai dengan keterangan di bawah setiap gambar.'])}</p>
<nav aria-label="${pick(['Steps', 'Langkah'])}">${parts.map((part, p) => `<h2><a href="#part-${p + 1}">${pick(part.title)}</a></h2><ol start="${first(part)}">${part.steps.map((step, k) => `<li><a href="#step-${first(part) + k}">${pick(step.title)}</a></li>`).join('')}</ol>`).join('')}<h2><a href="#problems">${pick(['When something goes wrong', 'Bila ada masalah'])}</a></h2></nav>
${parts.map((part, p) => `<h2 id="part-${p + 1}" class="part">${pick(part.title)}</h2>\n${part.body ? text(part.body) : ''}${part.flow ? flow(part.flow) : ''}\n${part.steps.map((step, k) => section(step, first(part) + k - 1)).join('\n')}`).join('\n')}
<h2 id="problems" class="part">${pick(['When something goes wrong', 'Bila ada masalah'])}</h2>
<dl>${problems.map(([problem, answer]) => `<dt>${pick(problem)}</dt><dd>${pick(answer)}</dd>`).join('')}</dl>
<h2>${pick(['What SimpulSEM cannot do yet', 'Yang belum tersedia'])}</h2>
<p>${pick(['FIMIX and POS, CTA-PLS, GSCA, and CB-SEM.', 'FIMIX dan POS, CTA-PLS, GSCA, dan CB-SEM.'])}</p>
</main></body></html>
`;
}

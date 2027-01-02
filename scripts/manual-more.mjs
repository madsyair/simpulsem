// Langkah manual untuk alat dan analisis satu per satu. Susunan dan bentuknya
// sama dengan manual-text.mjs; gambarnya dibuat shootMore di manual-shots.mjs.
export const moreSteps = [
  {
    title: ['Type in data without a file', 'Ketik data tanpa file'],
    body: [
      `<ol><li>On the start screen press <b>Type in new data</b>.</li><li>Enter the column names, separated by commas, and the number of respondents.</li><li>Press <b>Create table</b>. An empty table opens under Data table.</li><li>Type the answers, or copy a block of cells from Excel and paste it into the first cell.</li></ol>`,
      `<ol><li>Di tampilan awal tekan <b>Ketik data baru</b>.</li><li>Isi nama kolom, dipisahkan koma, dan banyaknya responden.</li><li>Tekan <b>Buat tabel</b>. Tabel kosong terbuka di Isi data.</li><li>Ketik jawabannya, atau copy satu blok sel dari Excel dan paste di sel pertama.</li></ol>`,
    ],
    image: '46', alt: ['Typing in new data', 'Mengetik data baru'],
    marks: [['Give the questions of one concept the same prefix, such as KP1, KP2, KP3.', 'Beri awalan yang sama untuk pertanyaan dari satu konsep, misalnya KP1, KP2, KP3.'], ['You can add respondents later.', 'Responden dapat ditambah belakangan.'], ['Create the table.', 'Buat tabelnya.']],
  },
  {
    title: ['Check everything at once', 'Periksa semuanya sekaligus'],
    body: [
      `<p>The next steps use a second practice file, <a href="survey-2.csv" download>survey-2.csv</a>. It is also made up, and contains mistakes on purpose: a typing error, a respondent who stopped halfway, and two people who sent the form twice.</p>
       <ol><li>Save your first project ({{48}}), then press <b>Start over</b>.</li><li>Open the new file and press <b>Yes, treat as missing</b> for −99.</li><li>Choose <b>Prepare data → Check everything</b>.</li><li>Read each finding. The buttons below it take you to the cell or open the right tool.</li></ol>
       <p>A finding is a question, not a verdict. Look at the original questionnaire before you change an answer.</p>`,
      `<p>Langkah-langkah berikut memakai file latihan kedua, <a href="survey-2.csv" download>survey-2.csv</a>. Isinya juga buatan dan sengaja memuat kesalahan: satu salah ketik, satu responden yang berhenti di tengah jalan, dan dua orang yang mengirim formulir dua kali.</p>
       <ol><li>Simpan dulu project pertama Anda ({{48}}), lalu tekan <b>Mulai baru</b>.</li><li>Buka file yang baru, lalu tekan <b>Ya, jadikan missing value</b> untuk −99.</li><li>Pilih <b>Siapkan data → Periksa semuanya</b>.</li><li>Baca setiap temuan. Tombol di bawahnya membawa Anda ke selnya atau membuka alat yang sesuai.</li></ol>
       <p>Temuan itu pertanyaan, belum keputusan. Lihat kuesioner aslinya sebelum mengubah jawaban.</p>`,
    ],
    image: '36', alt: ['Findings of the data check', 'Temuan pemeriksaan data'],
    marks: [['What was found and for which respondents.', 'Yang ditemukan dan pada responden mana.']],
  },
  {
    title: ['Record the answer scale of several columns', 'Catat skala jawaban beberapa kolom'],
    body: [
      `<ol><li>Choose <b>Prepare data → Describe several columns at once</b>.</li><li>Tick the questions that share one scale.</li><li>Enter the lowest and highest answer printed in the questionnaire, here 1 and 7.</li><li>Press <b>Apply</b>, then run the check again. Values outside the scale are now found with certainty.</li></ol>`,
      `<ol><li>Pilih <b>Siapkan data → Beri keterangan beberapa kolom</b>.</li><li>Centang pertanyaan yang skalanya sama.</li><li>Isi jawaban terendah dan tertinggi yang tertulis di kuesioner, di sini 1 dan 7.</li><li>Tekan <b>Terapkan</b>, lalu jalankan pemeriksaannya lagi. Nilai di luar skala kini ditemukan dengan pasti.</li></ol>`,
    ],
    image: '44', alt: ['Describing several columns', 'Memberi keterangan beberapa kolom'],
    marks: [['Tick the columns.', 'Centang kolomnya.'], ['Enter the scale.', 'Isi skalanya.'], ['Apply.', 'Terapkan.']],
  },
  {
    title: ['Change or combine codes', 'Ubah atau gabungkan kode'],
    body: [
      `<p>Example: you want to combine class C with class B.</p>
       <ol><li>Choose <b>Prepare data → Change codes (recode)</b>.</li><li>Choose the column <b>Class</b>.</li><li>Type B as the new value of C. Leave the others as they are.</li><li>Look at the preview, then press <b>Apply</b>. The original column is kept.</li></ol>
       <p>Type NA to turn a value into a missing value.</p>`,
      `<p>Contoh: Anda ingin menggabungkan kelas C dengan kelas B.</p>
       <ol><li>Pilih <b>Siapkan data → Ubah kode (recode)</b>.</li><li>Pilih kolom <b>Class</b>.</li><li>Ketik B sebagai nilai baru untuk C. Biarkan yang lain.</li><li>Lihat pratinjaunya, lalu tekan <b>Terapkan</b>. Kolom asalnya tetap ada.</li></ol>
       <p>Ketik NA untuk mengubah suatu nilai menjadi missing value.</p>`,
    ],
    image: '37', alt: ['Changing codes', 'Mengubah kode'],
    marks: [['The column.', 'Kolomnya.'], ['The new value of each old value.', 'Nilai baru untuk setiap nilai lama.'], ['The name of the new column.', 'Nama kolom barunya.'], ['Before and after.', 'Sebelum dan sesudah.']],
  },
  {
    title: ['Make groups from numbers', 'Buat kelompok dari angka'],
    body: [
      `<p>Groups can only be compared if there is a column with group names. Ages must be turned into groups first.</p>
       <ol><li>Choose <b>Prepare data → Make groups from numbers</b> and the column <b>Age</b>.</li><li>Enter the limits: 25; 40.</li><li>Enter one name more than the limits: Young; Middle; Older.</li><li>Press <b>Apply</b>. Someone aged exactly 25 falls in Young.</li></ol>
       <p>Take the limits from theory or earlier studies. Trying limits until the groups differ makes the p values meaningless.</p>`,
      `<p>Kelompok baru dapat dibandingkan bila ada kolom berisi nama kelompok. Umur harus dikelompokkan lebih dulu.</p>
       <ol><li>Pilih <b>Siapkan data → Buat kelompok dari angka</b>, lalu kolom <b>Age</b>.</li><li>Isi batasnya: 25; 40.</li><li>Isi nama kelompok, satu lebih banyak daripada batas: Muda; Madya; Lanjut.</li><li>Tekan <b>Terapkan</b>. Orang yang berumur tepat 25 masuk ke Muda.</li></ol>
       <p>Ambil batasnya dari teori atau penelitian terdahulu. Mencoba-coba batas sampai kelompoknya berbeda membuat p value tidak berarti lagi.</p>`,
    ],
    image: '38', alt: ['Making age groups', 'Membuat kelompok umur'],
    marks: [['The number column.', 'Kolom angkanya.'], ['The limits.', 'Batasnya.'], ['The group names.', 'Nama kelompoknya.'], ['Before and after.', 'Sebelum dan sesudah.']],
  },
  {
    title: ['Calculate a new column', 'Hitung kolom baru'],
    body: [
      `<ol><li>Choose <b>Prepare data → Calculate a new column</b>.</li><li>Choose the mean, the sum, the first column minus the others, or the natural logarithm.</li><li>Tick the columns, give the result a name, and press <b>Apply</b>.</li></ol>
       <p>Do not average the indicators of a construct for PLS-SEM. The method makes its own construct scores, and averaging hides which question measures poorly.</p>`,
      `<ol><li>Pilih <b>Siapkan data → Hitung kolom baru</b>.</li><li>Pilih rata-rata, jumlah, kolom pertama dikurangi yang lain, atau logaritma natural.</li><li>Centang kolomnya, beri nama hasilnya, lalu tekan <b>Terapkan</b>.</li></ol>
       <p>Jangan merata-ratakan indikator suatu konstruk untuk PLS-SEM. Metode ini membuat skor konstruknya sendiri, dan rata-rata justru menyembunyikan pertanyaan yang kurang baik mengukurnya.</p>`,
    ],
    image: '39', alt: ['Calculating a column', 'Menghitung kolom'],
    marks: [['The calculation.', 'Perhitungannya.'], ['The columns used.', 'Kolom yang dipakai.'], ['The result for the first respondents.', 'Hasil untuk beberapa responden.']],
  },
  {
    title: ['Split a question with several answers', 'Pisahkan pertanyaan dengan beberapa jawaban'],
    body: [
      `<p>Google Forms puts all ticked boxes in one cell, such as "WhatsApp; Instagram".</p>
       <ol><li>Choose <b>Prepare data → Split multiple-choice answers</b> and the column <b>Channel</b>.</li><li>Enter the separator. This file uses a semicolon (;), Google Forms a comma.</li><li>Press <b>Apply</b>. Each choice becomes a column: 1 if ticked, 0 if not.</li></ol>`,
      `<p>Google Forms menaruh semua pilihan yang dicentang di satu sel, misalnya "WhatsApp; Instagram".</p>
       <ol><li>Pilih <b>Siapkan data → Pisahkan jawaban pilihan ganda</b>, lalu kolom <b>Channel</b>.</li><li>Isi pemisahnya. File ini memakai titik koma (;), Google Forms memakai koma.</li><li>Tekan <b>Terapkan</b>. Setiap pilihan menjadi satu kolom: 1 bila dicentang, 0 bila tidak.</li></ol>`,
    ],
    image: '40', alt: ['Splitting answers', 'Memisahkan jawaban'],
    marks: [['The separator.', 'Pemisahnya.'], ['One new column per choice.', 'Satu kolom baru untuk setiap pilihan.']],
  },
  {
    title: ['Move a column', 'Pindahkan kolom'],
    body: [
      `<ol><li>Choose <b>Prepare data → Move a column</b>.</li><li>Choose the column and its new place, then press <b>Apply</b>.</li></ol><p>You can also drag a column by its name in the Data table. Dropping it on <b>Prepare data</b> opens the list of tools for that column. The order does not change any result.</p>`,
      `<ol><li>Pilih <b>Siapkan data → Pindahkan kolom</b>.</li><li>Pilih kolom dan tempat barunya, lalu tekan <b>Terapkan</b>.</li></ol><p>Kolom juga dapat di-drag dari namanya di Isi data. Bila dilepas di atas <b>Siapkan data</b>, terbuka daftar alat untuk kolom itu. Urutan kolom tidak mengubah hasil apa pun.</p>`,
    ],
    image: '45', alt: ['Moving a column', 'Memindahkan kolom'],
    marks: [['The column to move.', 'Kolom yang dipindahkan.'], ['Its new place.', 'Tempat barunya.']],
  },
  {
    title: ['Keep only some respondents', 'Saring responden'],
    body: [
      `<ol><li>Choose <b>Prepare data → Keep only some respondents</b>.</li><li>Choose the column and the condition. In the picture: Age is at least 20.</li><li>Check who would be removed.</li><li>Scroll down in the dialog, write the reason, then press <b>Apply</b>. The reason appears in your report.</li></ol>
       <p>Respondents who left the column blank are removed too.</p>`,
      `<ol><li>Pilih <b>Siapkan data → Saring responden</b>.</li><li>Pilih kolom dan syaratnya. Di gambar: Age paling sedikit 20.</li><li>Periksa siapa yang akan dihapus.</li><li>Gulir ke bawah di kotak dialog, tulis alasannya, lalu tekan <b>Terapkan</b>. Alasan itu masuk ke laporan Anda.</li></ol>
       <p>Responden yang mengosongkan kolom itu juga dihapus.</p>`,
    ],
    image: '41', alt: ['Keeping some respondents', 'Menyaring responden'],
    marks: [['The condition.', 'Syaratnya.'], ['Who will be removed.', 'Siapa yang akan dihapus.']],
  },
  {
    title: ['Remove respondents who left much blank', 'Hapus responden yang banyak kosong'],
    body: [
      `<ol><li>Choose <b>Prepare data → Remove respondents with many missing values</b>.</li><li>Tick the questions that count, usually only those in your model.</li><li>Enter the limit in percent, check the list, and write the reason.</li><li>Press <b>Apply</b>.</li></ol>
       <p>Set the limit before you see results. Scattered blanks need no removal: SimpulSEM fills them with the mean by default ({{49}}).</p>`,
      `<ol><li>Pilih <b>Siapkan data → Hapus responden yang banyak kosong</b>.</li><li>Centang pertanyaan yang diperhitungkan, biasanya hanya yang ada di model.</li><li>Isi batasnya dalam persen, periksa daftarnya, dan tulis alasannya.</li><li>Tekan <b>Terapkan</b>.</li></ol>
       <p>Tetapkan batas itu sebelum melihat hasil. Sel kosong yang tersebar tidak perlu dihapus: secara bawaan SimpulSEM mengisinya dengan rata-rata ({{49}}).</p>`,
    ],
    image: '42', alt: ['Removing sparse respondents', 'Menghapus responden yang banyak kosong'],
    marks: [['The questions that count.', 'Pertanyaan yang diperhitungkan.'], ['The limit in percent.', 'Batas dalam persen.'], ['Who will be removed.', 'Siapa yang akan dihapus.']],
  },
  {
    title: ['Remove duplicate respondents', 'Hapus responden ganda'],
    body: [
      `<ol><li>Choose <b>Prepare data → Remove duplicate respondents</b>.</li><li>Tick the columns that must all be equal. An e-mail address or respondent ID is best.</li><li>Check the list, write the reason, and press <b>Apply</b>. The first entry is kept.</li></ol>
       <p>Without an ID, be careful: on a short questionnaire two different people can give exactly the same answers.</p>`,
      `<ol><li>Pilih <b>Siapkan data → Hapus responden ganda</b>.</li><li>Centang kolom yang semuanya harus sama. Paling baik alamat e-mail atau ID responden.</li><li>Periksa daftarnya, tulis alasannya, lalu tekan <b>Terapkan</b>. Isian pertama dipertahankan.</li></ol>
       <p>Tanpa ID, berhati-hatilah: pada kuesioner pendek, dua orang berbeda bisa memberi jawaban yang persis sama.</p>`,
    ],
    image: '43', alt: ['Removing duplicates', 'Menghapus responden ganda'],
    marks: [['Columns that must be equal.', 'Kolom yang harus sama.'], ['Who will be removed.', 'Siapa yang akan dihapus.']],
  },
  {
    title: ['Save the prepared data', 'Simpan data yang sudah siap'],
    body: [
      `<p>Under <b>Prepare data → Save</b> you can download:</p>
       <ul><li><b>Data for SimpulSEM (.simpuldata)</b>: the data with their preparation steps, for a colleague who will draw their own model;</li><li><b>Excel with codebook</b>: the data, and a second sheet that explains every column;</li><li><b>CSV</b>: the data only, for other programs;</li><li><b>R script of the preparation</b>: the original data and a script that repeats every step.</li></ul>
       <p>Identity columns are left out. For .simpuldata there is a separate choice that includes them; use it only for yourself.</p>`,
      `<p>Di <b>Siapkan data → Simpan</b> Anda dapat men-download:</p>
       <ul><li><b>Data untuk SimpulSEM (.simpuldata)</b>: data beserta langkah persiapannya, untuk rekan yang akan menggambar modelnya sendiri;</li><li><b>Excel beserta codebook</b>: datanya, ditambah sheet kedua yang menjelaskan setiap kolom;</li><li><b>CSV</b>: datanya saja, untuk program lain;</li><li><b>R script persiapan data</b>: data asli dan script yang mengulang setiap langkah.</li></ul>
       <p>Kolom identitas tidak ikut. Untuk .simpuldata ada pilihan terpisah yang menyertakannya; pakai hanya untuk diri sendiri.</p>`,
    ],
    image: '47', alt: ['Downloads in the menu', 'Unduhan di menu'],
    marks: [['The downloads.', 'Daftar unduhannya.']],
  },
  {
    title: ['Change, remove, and arrange on the canvas', 'Ubah, hapus, dan tata di kanvas'],
    body: [
      `<p>Click something to get its own toolbar.</p>
       <ul><li><b>A path:</b> reverse its direction or remove it.</li><li><b>A construct:</b> rename it, change its type, draw a path, remove it, or take out an indicator.</li><li><b>An indicator:</b> take it out of the construct. The column stays in your data.</li></ul>
       <p>Drag a construct to move it. <b>Tidy up</b> arranges the diagram again, <b>Show all</b> fits it to the screen, and − and + zoom. Clear <b>Indicators</b> for a simpler picture. <b>Undo</b> takes back every change.</p>
       <p>With the keyboard: arrow keys move between objects, Enter selects, F2 renames, J draws a path, Delete removes, Alt+arrow moves, Ctrl+Z undoes.</p>`,
      `<p>Klik sesuatu untuk memunculkan toolbar-nya.</p>
       <ul><li><b>Jalur:</b> balik arahnya atau hapus.</li><li><b>Konstruk:</b> ganti nama, ubah jenisnya, tarik jalur, hapus, atau lepas indikatornya.</li><li><b>Indikator:</b> lepas dari konstruk. Kolomnya tetap ada di data.</li></ul>
       <p>Drag konstruk untuk menggesernya. <b>Rapikan</b> menata ulang diagram, <b>Tampilkan semua</b> menyesuaikannya dengan layar, dan − serta + untuk zoom. Hilangkan centang <b>Indikator</b> untuk gambar yang lebih sederhana. <b>Undo</b> membatalkan setiap perubahan.</p>
       <p>Dengan keyboard: tombol panah berpindah antarobjek, Enter memilih, F2 mengganti nama, J menarik jalur, Delete menghapus, Alt+panah menggeser, Ctrl+Z untuk undo.</p>`,
    ],
    image: '50', alt: ['A selected path and the canvas tools', 'Jalur terpilih dan alat kanvas'],
    marks: [['Undo, arrange, and zoom.', 'Undo, tata, dan zoom.'], ['The toolbar of the selected path.', 'Toolbar jalur yang dipilih.']],
  },
  {
    title: ['Save, open, and continue a project', 'Simpan, buka, dan lanjutkan project'],
    body: [
      `<ol><li>Press <b>Save project</b>. You get one .simpul file with the data, the preparation steps, the model, and the settings.</li><li>To continue, press <b>Open project</b> and choose the file. You can also drop it on the page.</li><li>To begin something new, press <b>Start over</b> in the Data step. Save first.</li></ol>
       <p>The .simpul file contains all your data, identity columns included. Do not send it to others; give them a .simpuldata file instead.</p>`,
      `<ol><li>Tekan <b>Simpan project</b>. Anda mendapat satu file .simpul berisi data, langkah persiapan, model, dan pengaturan.</li><li>Untuk melanjutkan, tekan <b>Buka project</b> dan pilih file itu. File-nya juga bisa dilepas di halaman.</li><li>Untuk memulai yang baru, tekan <b>Mulai baru</b> di tahap Data. Simpan dulu.</li></ol>
       <p>File .simpul memuat semua data Anda, termasuk kolom identitas. Jangan dikirim ke orang lain; beri mereka file .simpuldata.</p>`,
    ],
    image: '48', alt: ['Project buttons', 'Tombol project'],
    marks: [['Open a saved project.', 'Buka project yang tersimpan.'], ['Save the project as a file.', 'Simpan project sebagai file.']],
  },
  {
    title: ['Advanced settings', 'Pengaturan lanjutan'],
    body: [
      `<p>Open <b>Advanced</b> under Analysis settings. Change something only if you can give the reason in your report.</p>
       <table><tr><th>Setting</th><th>Meaning</th></tr>
       <tr><td>Weighting scheme</td><td>How neighbouring constructs are weighed while the scores are calculated. Path is recommended; the differences are usually small.</td></tr>
       <tr><td>Missing values</td><td>Mean replacement keeps every respondent. Casewise deletion drops anyone with a blank answer in the model.</td></tr>
       <tr><td>Confidence level</td><td>95% is usual: a path is significant when its 95% interval excludes zero. The p value usually agrees but can differ slightly; follow the interval.</td></tr>
       <tr><td>Random seed</td><td>The starting number of the random draws. The same seed gives the same result; report it.</td></tr></table>`,
      `<p>Buka <b>Lanjutan</b> di bagian Pengaturan analisis. Ubah hanya bila alasannya dapat Anda tulis di laporan.</p>
       <table><tr><th>Pengaturan</th><th>Arti</th></tr>
       <tr><td>Weighting scheme</td><td>Cara menimbang konstruk yang bertetangga saat skor dihitung. Path disarankan; perbedaannya biasanya kecil.</td></tr>
       <tr><td>Missing values</td><td>Mean replacement mempertahankan semua responden. Casewise deletion membuang siapa pun yang punya jawaban kosong di model.</td></tr>
       <tr><td>Confidence level</td><td>95% adalah yang lazim: jalur signifikan bila interval 95%-nya tidak memuat nol. p value biasanya sejalan, tetapi dapat sedikit berbeda; ikuti intervalnya.</td></tr>
       <tr><td>Random seed</td><td>Angka awal pengacakan. Seed yang sama memberi hasil yang sama; tulis di laporan.</td></tr></table>`,
    ],
    image: '49', alt: ['Advanced settings', 'Pengaturan lanjutan'],
    marks: [['The advanced settings.', 'Pengaturan lanjutannya.']],
  },
  {
    title: ['Use consistent PLS (PLSc)', 'Pakai consistent PLS (PLSc)'],
    body: [
      `<p>Questionnaire answers contain measurement error, which usually makes paths look weaker than they are. PLSc corrects for this. Use it when your constructs are reflective and you see each as one common factor behind its indicators.</p>
       <ol><li>Under <b>Method</b>, choose <b>Consistent PLS (PLSc)</b>.</li><li>Press <b>Calculate</b>.</li><li>Compare the loadings and paths with the standard result, and report which method you used.</li></ol>
       <p>Choose the method from theory, not because one of them makes a path significant. If SimpulSEM reports an inadmissible solution, see "When something goes wrong". The IPMA, NCA, and Gaussian copula need standard PLS-SEM.</p>`,
      `<p>Jawaban kuesioner mengandung measurement error, yang biasanya membuat jalur tampak lebih lemah daripada sebenarnya. PLSc mengoreksinya. Pakai bila konstruk Anda reflektif dan Anda memandang setiap konstruk sebagai satu faktor bersama di balik indikatornya.</p>
       <ol><li>Di <b>Metode</b>, pilih <b>Consistent PLS (PLSc)</b>.</li><li>Tekan <b>Hitung</b>.</li><li>Bandingkan loading dan jalurnya dengan hasil standar, lalu tulis di laporan metode mana yang dipakai.</li></ol>
       <p>Pilih metode dari teori, jangan karena salah satunya membuat jalur signifikan. Bila SimpulSEM menyebut solusi tidak layak, lihat "Bila ada masalah". IPMA, NCA, dan Gaussian copula memerlukan PLS-SEM standar.</p>`,
    ],
    image: '52', alt: ['Choosing PLSc', 'Memilih PLSc'],
    marks: [['Choose PLSc here.', 'Pilih PLSc di sini.'], ['Calculate again.', 'Hitung lagi.']],
  },
  {
    title: ['Read the assumption checks', 'Baca pemeriksaan asumsi'],
    body: [
      `<p>Supervisors and reviewers often ask about normality and other assumptions. Open <b>Assumption checks</b> in the contents and read the table row by row. Not every row is a requirement: PLS-SEM does not need normally distributed data, for example, while independent respondents are a matter of your sampling and cannot be tested here.</p>`,
      `<p>Pembimbing dan reviewer sering menanyakan normalitas dan asumsi lain. Buka <b>Pemeriksaan asumsi</b> di daftar isi dan baca tabelnya baris demi baris. Tidak semua baris adalah syarat: PLS-SEM, misalnya, tidak memerlukan data berdistribusi normal, sedangkan kebebasan antarresponden ditentukan cara Anda mengambil sampel dan tidak dapat diuji di sini.</p>`,
    ],
    image: '55', alt: ['Assumption checks', 'Pemeriksaan asumsi'],
    marks: [['One row per assumption.', 'Satu baris untuk setiap asumsi.']],
  },
  {
    title: ['Read a mediation', 'Baca mediasi'],
    body: [
      `<p>Mediation means that one construct affects another through a third. You need not switch anything on: every route in your model is calculated. To judge the type of mediation, also draw the direct path; the picture adds Quality → Loyalty.</p>
       <ol><li>Open <b>Specific indirect effects</b>. If the interval of a route does not contain zero, there is an indirect effect.</li><li>Look at the direct path in <b>Path coefficients</b>.</li><li>Combine the two:<table><tr><th>Indirect effect</th><th>Direct path</th><th>Name</th></tr><tr><td>significant</td><td>not significant</td><td>indirect-only mediation</td></tr><tr><td>significant</td><td>significant, same sign</td><td>complementary mediation</td></tr><tr><td>significant</td><td>significant, opposite sign</td><td>competitive mediation</td></tr><tr><td>not significant</td><td>either</td><td>no mediation shown</td></tr></table>The last column of the table already gives this name. Without a direct path, the app says the type is unknown.</li></ol>
       <p><b>Total effects</b> adds the direct and all indirect effects.</p>`,
      `<p>Mediasi berarti suatu konstruk memengaruhi konstruk lain lewat konstruk ketiga. Tidak ada yang perlu diaktifkan: semua rute di model dihitung. Untuk menilai jenis mediasinya, tarik juga jalur langsungnya; gambar ini menambahkan Kualitas → Loyalitas.</p>
       <ol><li>Buka tabel <b>Specific indirect effects</b>. Bila interval suatu rute tidak memuat nol, ada indirect effect.</li><li>Lihat jalur langsungnya di <b>Path coefficients</b>.</li><li>Gabungkan keduanya:<table><tr><th>Indirect effect</th><th>Jalur langsung</th><th>Sebutannya</th></tr><tr><td>signifikan</td><td>tidak signifikan</td><td>indirect-only mediation</td></tr><tr><td>signifikan</td><td>signifikan, searah</td><td>complementary mediation</td></tr><tr><td>signifikan</td><td>signifikan, berlawanan arah</td><td>competitive mediation</td></tr><tr><td>tidak signifikan</td><td>apa pun</td><td>mediasi tidak terlihat</td></tr></table>Kolom terakhir tabel sudah menuliskan sebutannya. Tanpa jalur langsung, aplikasi menulis bahwa jenisnya tidak dapat ditentukan.</li></ol>
       <p><b>Total effects</b> menjumlahkan direct effect dan semua indirect effect.</p>`,
    ],
    image: '53', alt: ['Specific indirect effects', 'Specific indirect effects'],
    marks: [['One row per route, with its interval.', 'Satu baris untuk setiap rute, dengan intervalnya.']],
  },
  {
    title: ['Can the model predict new respondents?', 'Dapatkah model memprediksi responden baru?'],
    body: [
      `<p>R² describes the respondents you already have. <b>PLSpredict</b> and <b>CVPAT</b> build the model on part of the respondents and predict the others. Both are always calculated.</p>
       <ol><li>In PLSpredict, check <b>Q²predict</b>. Above zero means better than guessing the average.</li><li>Compare <b>RMSE PLS</b> with <b>RMSE LM</b> for each indicator of your main outcome. Count only indicators with Q²predict above zero. Lower for all indicators: high predictive power. For half or more: medium. For fewer than half: low. For none: weaker than linear regression.</li><li>In CVPAT, a negative difference with a p value of at most 0.05 means your model predicts better than the benchmark. Beating the indicator average is the minimum; beating the linear model is stronger.</li></ol>`,
      `<p>R² menggambarkan responden yang sudah Anda punya. <b>PLSpredict</b> dan <b>CVPAT</b> menyusun model dari sebagian responden, lalu memprediksi sisanya. Keduanya selalu dihitung.</p>
       <ol><li>Di PLSpredict, periksa <b>Q²predict</b>. Di atas nol berarti lebih baik daripada menebak rata-rata.</li><li>Bandingkan <b>RMSE PLS</b> dengan <b>RMSE LM</b> untuk setiap indikator konstruk tujuan utama. Hitung hanya indikator dengan Q²predict di atas nol. Lebih kecil di semua indikator: daya prediksi tinggi. Di separuh atau lebih: sedang. Di kurang dari separuh: rendah. Tidak satu pun: lebih lemah daripada regresi linear.</li><li>Di CVPAT, selisih negatif dengan p value paling besar 0,05 berarti model Anda memprediksi lebih baik daripada pembandingnya. Mengungguli rata-rata indikator adalah syarat minimum; mengungguli model linear lebih kuat.</li></ol>`,
    ],
    image: '54', alt: ['PLSpredict and CVPAT', 'PLSpredict dan CVPAT'],
    marks: [['Prediction error for each indicator.', 'Error prediksi untuk setiap indikator.'], ['The test against the benchmarks.', 'Uji terhadap pembandingnya.']],
  },
  {
    title: ['Add and read a quadratic effect', 'Tambah dan baca quadratic effect'],
    body: [
      `<p>Does an extra point of quality matter as much to a satisfied customer as to a dissatisfied one? A quadratic effect tests whether the line bends.</p>
       <ol><li>Click the path, open <b>Add moderation or quadratic effect</b>, and choose <b>Quadratic effect</b>.</li><li>Press <b>Calculate</b>.</li><li>Look first at the quadratic term in Path coefficients. If its interval contains zero, treat the relationship as straight.</li><li>If not, a negative coefficient means the effect weakens as the construct rises; a positive one means it grows. The chart shows the curve.</li></ol>`,
      `<p>Apakah tambahan satu poin kualitas sama artinya bagi pelanggan yang sudah puas dan yang belum? Quadratic effect menguji apakah garisnya melengkung.</p>
       <ol><li>Klik jalurnya, buka <b>Tambah moderasi atau quadratic effect</b>, lalu pilih <b>Quadratic effect</b>.</li><li>Tekan <b>Hitung</b>.</li><li>Lihat dulu suku kuadratnya di Path coefficients. Bila intervalnya memuat nol, anggap hubungannya lurus.</li><li>Bila tidak, koefisien negatif berarti pengaruhnya melemah saat konstruk itu naik; koefisien positif berarti menguat. Grafiknya memperlihatkan lengkungannya.</li></ol>`,
    ],
    image: '57', alt: ['Quadratic effect', 'Quadratic effect'],
    marks: [['The relationship at three levels.', 'Hubungannya pada tiga tingkat.'], ['The curve.', 'Kurvanya.']],
  },
  {
    title: ['Read the redundancy analysis', 'Baca redundancy analysis'],
    body: [
      `<p>The second practice file has an overall question, <code>OVERALL</code>, so you can try the whole check.</p>
       <ol><li>Open <code>survey-2.csv</code>. Reverse SAT4 first, because it is negatively worded, then create the constructs.</li><li>Click the construct QUA, choose <b>Formative</b>, and pick OVERALL under <b>Overall question</b>.</li><li>Draw the paths and press <b>Calculate</b>.</li><li>Open <b>Redundancy analysis</b>. A coefficient of 0.708 or higher means the formative indicators cover at least half of the variance of the overall question.</li></ol>`,
      `<p>File latihan kedua punya pertanyaan global, <code>OVERALL</code>, jadi seluruh pemeriksaannya dapat dicoba.</p>
       <ol><li>Buka <code>survey-2.csv</code>. Balik dulu skor SAT4 karena bernada negatif, lalu buat konstruknya.</li><li>Klik konstruk QUA, pilih <b>Formatif</b>, lalu pilih OVERALL di <b>Pertanyaan global</b>.</li><li>Tarik jalurnya dan tekan <b>Hitung</b>.</li><li>Buka <b>Redundancy analysis</b>. Koefisien 0,708 atau lebih berarti indikator formatifnya mencakup paling sedikit separuh varians pertanyaan global itu.</li></ol>`,
    ],
    image: '61', alt: ['Redundancy analysis', 'Redundancy analysis'],
    marks: [['The coefficient and its interval.', 'Koefisien dan intervalnya.']],
  },
  {
    title: ['Read the bottleneck table (NCA)', 'Baca bottleneck table (NCA)'],
    body: [
      `<p>The NCA charts show whether a condition is necessary. The bottleneck table shows how much of it is needed.</p>
       <ol><li>First look at the effect size and p value in the NCA table. A common guideline calls a condition necessary when the effect size is at least 0.10 and p is below 0.05, and when theory supports it.</li><li>In <b>level needed</b>, each column is a target, from 0% to 100% of the range in your data. Choose a column and read downwards: each row shows the level that condition must reach. A dash means no minimum.</li><li>The second table shows the percentage of respondents who are still below that level.</li></ol>`,
      `<p>Grafik NCA menunjukkan apakah suatu syarat harus ada. Bottleneck table menunjukkan seberapa banyak yang diperlukan.</p>
       <ol><li>Lihat dulu effect size dan p value di tabel NCA. Pedoman yang lazim: suatu kondisi harus ada bila effect size-nya paling sedikit 0,10, p di bawah 0,05, dan teori mendukungnya.</li><li>Di tabel <b>tingkat yang diperlukan</b>, setiap kolom adalah sasaran, dari 0% sampai 100% rentang di data Anda. Pilih satu kolom, lalu baca ke bawah: setiap baris menunjukkan tingkat yang harus dicapai kondisi itu. Tanda strip berarti tidak ada batas minimum.</li><li>Tabel kedua menunjukkan persentase responden yang masih di bawah tingkat itu.</li></ol>`,
    ],
    image: '59', alt: ['Bottleneck tables', 'Bottleneck table'],
    marks: [['The level needed for each target.', 'Tingkat yang diperlukan untuk setiap sasaran.'], ['Respondents still below it.', 'Responden yang masih di bawahnya.']],
  },
  {
    title: ['Combine IPMA and NCA in one map', 'Gabungkan IPMA dan NCA dalam satu peta'],
    body: [
      `<ol><li>Under Extra analyses switch on both the <b>IPMA</b> and the <b>NCA</b>.</li><li>Enter the <b>target level</b>, from 1 to 100. The default is 85.</li><li>Press <b>Calculate</b> and open the <b>combined map (cIPMA)</b>.</li><li>White circles are necessary constructs, and a larger circle means more respondents are still below the level needed. A large white circle far to the right deserves attention first.</li></ol>`,
      `<ol><li>Di Analisis tambahan, aktifkan <b>IPMA</b> dan <b>NCA</b>.</li><li>Isi <b>sasarannya</b>, dari 1 sampai 100. Bawaannya 85.</li><li>Tekan <b>Hitung</b>, lalu buka <b>peta gabungan (cIPMA)</b>.</li><li>Lingkaran putih adalah konstruk yang harus ada, dan makin besar lingkarannya, makin banyak responden yang belum mencapai tingkat yang diperlukan. Lingkaran putih besar di sebelah kanan perlu diperhatikan lebih dulu.</li></ol>`,
    ],
    image: '60', alt: ['Combined map', 'Peta gabungan'],
    marks: [['The combined map for one target.', 'Peta gabungan untuk satu konstruk tujuan.']],
  },
  {
    title: ['Check for endogeneity with a Gaussian copula', 'Periksa endogenitas dengan Gaussian copula'],
    body: [
      `<p>Perhaps something you did not measure, such as income, drives both satisfaction and loyalty. The path between them is then distorted. This check looks for signs of that. It works with standard PLS-SEM only.</p>
       <ol><li>Under Extra analyses, set <b>Gaussian copula</b> to <b>Check for endogeneity</b> and press <b>Calculate</b>.</li><li>In the table, look at the interval of the <b>copula term</b>. If it contains zero, no sign was found.</li><li>If it does not, compare the coefficient with the corrected one and report both.</li><li>Scroll the table to the right and look at <b>Power</b>. When it is low, "no sign found" says little.</li></ol>
       <p>Paths are skipped when the scores are close to normal or the construct has a single question. SimpulSEM tells you why.</p>`,
      `<p>Mungkin ada hal yang tidak Anda ukur, misalnya pendapatan, yang mendorong kepuasan sekaligus loyalitas. Jalur di antara keduanya menjadi menyimpang. Pemeriksaan ini mencari tandanya. Hanya tersedia untuk PLS-SEM standar.</p>
       <ol><li>Di Analisis tambahan, ubah <b>Gaussian copula</b> menjadi <b>Periksa endogenitas</b>, lalu tekan <b>Hitung</b>.</li><li>Di tabelnya, lihat interval <b>suku copula</b>. Bila memuat nol, tandanya tidak ditemukan.</li><li>Bila tidak memuat nol, bandingkan koefisien asal dengan koefisien terkoreksi dan laporkan keduanya.</li><li>Geser tabel ke kanan dan lihat kolom <b>Power</b>. Bila rendah, "tidak ditemukan tanda" belum banyak artinya.</li></ol>
       <p>Jalur dilewati bila skornya mendekati normal atau konstruknya hanya punya satu pertanyaan. SimpulSEM menyebutkan sebabnya.</p>`,
    ],
    image: '58', alt: ['Gaussian copula table', 'Tabel Gaussian copula'],
    marks: [['One row per tested path.', 'Satu baris untuk setiap jalur yang diuji.']],
  },
];

// Bab unduh dan instalasi di manual. Langkah tanpa gambar: isinya terjadi di
// luar aplikasi, jadi tidak dapat dipotret dari aplikasinya.
import { readFileSync } from 'node:fs';

const { version: VERSION } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const RELEASES = 'https://github.com/madsyair/simpulsem/releases/latest';
const SITE = 'https://madsyair.github.io/simpulsem/';

export const installSteps = [
  {
    title: ['Choose how you want to use it', 'Pilih cara memakainya'],
    body: [
      `<p>There are four ways. They use the same engine and give the same numbers, so choose the one that is easiest for you. Your data stay on your computer in all of them.</p>
       <table><tr><th>Way</th><th>Suits you when</th><th>Internet</th></tr>
       <tr><td>In the browser</td><td>you want to start now, or cannot install software</td><td>first visit only</td></tr>
       <tr><td>Installed from the browser</td><td>you want an icon and a window of its own</td><td>when installing</td></tr>
       <tr><td>Desktop app (ZIP)</td><td>the computer has no internet, or the data are confidential</td><td>to download the ZIP</td></tr>
       <tr><td>R package</td><td>you work in R and want everything in a script</td><td>when installing</td></tr></table>
       <p>New to PLS-SEM? Take the first one and go straight to the part "Your first analysis".</p>`,
      `<p>Ada empat cara. Engine-nya sama dan angkanya sama, jadi pilih yang paling mudah bagi Anda. Pada semua cara itu, data tetap berada di komputer Anda.</p>
       <table><tr><th>Cara</th><th>Cocok bila</th><th>Internet</th></tr>
       <tr><td>Di browser</td><td>ingin langsung mulai, atau tidak boleh memasang program</td><td>hanya kunjungan pertama</td></tr>
       <tr><td>Diinstal dari browser</td><td>ingin punya ikon dan jendela sendiri</td><td>saat memasang</td></tr>
       <tr><td>Aplikasi desktop (ZIP)</td><td>komputernya tanpa internet, atau datanya rahasia</td><td>untuk men-download ZIP</td></tr>
       <tr><td>Paket R</td><td>terbiasa dengan R dan ingin semuanya tertulis di script</td><td>saat memasang</td></tr></table>
       <p>Baru mengenal PLS-SEM? Ambil cara pertama, lalu langsung ke bagian "Analisis pertama Anda".</p>`,
    ],
  },
  {
    title: ['In the browser, nothing to install', 'Di browser, tanpa instalasi'],
    body: [
      `<ol><li>Open <a href="${SITE}">madsyair.github.io/simpulsem</a> in Chrome or Edge.</li>
       <li>Wait until the first download is complete, about 20 MB.</li>
       <li>Press <b>Try the example data</b>, then <b>Calculate</b>. If results appear, your browser is ready.</li></ol>
       <p>After that the same address also opens without internet. A new version is fetched when you are online and reload the page.</p>
       <p>Your work is saved in this browser only. Clearing the browsing data deletes it, and so does closing a private window. Use <b>Save project</b> to keep a file.</p>
       <p>On a shared computer, such as in a lab, the next person can open your work. Save your file, then press <b>Start over</b> on the Data page before you leave.</p>`,
      `<ol><li>Buka <a href="${SITE}">madsyair.github.io/simpulsem</a> di Chrome atau Edge.</li>
       <li>Tunggu sampai download pertama selesai, sekitar 20 MB.</li>
       <li>Tekan <b>Coba dengan data contoh</b>, lalu <b>Hitung</b>. Bila hasilnya muncul, browser Anda siap dipakai.</li></ol>
       <p>Setelah itu alamat yang sama juga terbuka tanpa internet. Versi baru diambil saat Anda online dan me-reload halaman.</p>
       <p>Pekerjaan Anda hanya tersimpan di browser ini. Menghapus data browser akan menghapusnya, begitu pula menutup jendela privat. Pakai <b>Simpan project</b> untuk menyimpannya sebagai file.</p>
       <p>Di komputer bersama, misalnya di lab, orang berikutnya dapat membuka pekerjaan Anda. Simpan file-nya, lalu tekan <b>Mulai baru</b> di halaman Data sebelum pergi.</p>`,
    ],
  },
  {
    title: ['Install it from the browser', 'Instal dari browser'],
    body: [
      `<ol><li>Open the same address in Chrome or Edge.</li>
       <li>Click the install icon at the right end of the address bar. If you do not see it, open the browser menu: in Chrome choose <b>Cast, save, and share → Install page as app</b>, in Edge <b>Apps → Install this site as an app</b>. The wording can differ between browser versions.</li>
       <li>Press <b>Install</b>. SimpulSEM opens in its own window and appears among your apps.</li></ol>
       <p>To remove it, open the app, click the three dots in its title bar, and choose <b>Uninstall</b>. Save your projects as files first.</p>`,
      `<ol><li>Buka alamat yang sama di Chrome atau Edge.</li>
       <li>Klik ikon instal di ujung kanan address bar. Bila tidak ada, buka menu browser: di Chrome pilih <b>Transmisikan, simpan, dan bagikan → Instal halaman sebagai aplikasi</b>, di Edge <b>Aplikasi → Instal situs ini sebagai aplikasi</b>. Bunyinya bisa berbeda menurut versi browser.</li>
       <li>Tekan <b>Instal</b>. SimpulSEM terbuka di jendela sendiri dan muncul di daftar aplikasi.</li></ol>
       <p>Untuk menghapusnya, buka aplikasinya, klik tiga titik di title bar, lalu pilih <b>Uninstal</b>. Simpan dulu project Anda sebagai file.</p>`,
    ],
  },
  {
    title: ['Desktop app on Windows', 'Aplikasi desktop di Windows'],
    body: [
      `<ol><li>Open the <a href="${RELEASES}">latest release</a> and scroll to <b>Assets</b>.</li>
       <li>Download <code>SimpulSEM-win32-x64.zip</code>, about 200 MB.</li>
       <li>Right-click the ZIP and choose <b>Extract All</b>. Do not open the app from inside the ZIP: it needs the other files in the folder.</li>
       <li>Open the folder <code>SimpulSEM-win32-x64</code>. If it contains a folder with the same name, open that one. Double-click <code>SimpulSEM.exe</code>.</li>
       <li>Windows may show "Windows protected your PC", because the app has no digital signature yet. Check the file first (see below). Only when the codes match, press <b>More info → Run anyway</b>.</li></ol>
       <p><b>Check the file.</b> In the folder with the ZIP, open PowerShell and run:<pre>Get-FileHash SimpulSEM-win32-x64.zip</pre>Compare the code with the line for that file in <code>SHA256SUMS.txt</code> on the release page; capital letters make no difference. If the codes differ, do not open the app. Delete the ZIP and download it again.</p>
       <p>For a shortcut, right-click <code>SimpulSEM.exe</code> and send it to the desktop. To remove the app, delete the folder.</p>`,
      `<ol><li>Buka <a href="${RELEASES}">rilis terbaru</a>, lalu gulir ke <b>Assets</b>.</li>
       <li>Download <code>SimpulSEM-win32-x64.zip</code>, sekitar 200 MB.</li>
       <li>Klik kanan file ZIP itu, lalu pilih <b>Extract All</b>. Jangan membuka aplikasinya dari dalam ZIP karena file lain di folder itu juga diperlukan.</li>
       <li>Buka folder <code>SimpulSEM-win32-x64</code>. Bila di dalamnya ada folder dengan nama yang sama, buka folder itu. Klik dua kali <code>SimpulSEM.exe</code>.</li>
       <li>Windows mungkin menampilkan "Windows protected your PC" karena aplikasi ini belum punya tanda tangan digital. Periksa dulu file-nya (lihat di bawah). Hanya bila kodenya sama, tekan <b>More info → Run anyway</b>.</li></ol>
       <p><b>Periksa file-nya.</b> Di folder tempat ZIP itu, buka PowerShell, lalu jalankan:<pre>Get-FileHash SimpulSEM-win32-x64.zip</pre>Cocokkan kodenya dengan baris file itu di <code>SHA256SUMS.txt</code> di halaman rilis; huruf besar dan kecil tidak berpengaruh. Bila kodenya berbeda, jangan buka aplikasinya. Hapus ZIP itu, lalu download ulang.</p>
       <p>Untuk membuat shortcut, klik kanan <code>SimpulSEM.exe</code> dan kirim ke desktop. Untuk menghapus aplikasinya, hapus foldernya.</p>`,
    ],
  },
  {
    title: ['Desktop app on macOS', 'Aplikasi desktop di macOS'],
    body: [
      `<ol><li>Open the Apple menu and choose <b>About This Mac</b>. "Chip: Apple M…" means Apple silicon; "Processor: Intel" means Intel.</li>
       <li>From the <a href="${RELEASES}">latest release</a>, download <code>SimpulSEM-darwin-arm64.zip</code> for Apple silicon or <code>SimpulSEM-darwin-x64.zip</code> for Intel, about 150 MB.</li>
       <li>Check the file. In Terminal, type <code>shasum -a 256 </code>, drag the ZIP into the window, and press Enter. Compare the code with <code>SHA256SUMS.txt</code> on the release page. If the codes differ, do not open the app; download it again.</li>
       <li>Double-click the ZIP, open the folder that appears, then drag <code>SimpulSEM.app</code> to <b>Applications</b>.</li>
       <li>Open it. macOS blocks it the first time, because the app has no digital signature yet.</li>
       <li>Go to <b>System Settings → Privacy &amp; Security</b>, scroll down to the message about SimpulSEM, and press <b>Open Anyway</b>.</li></ol>
       <p>To remove the app, move it from Applications to the Trash.</p>`,
      `<ol><li>Buka menu Apple, lalu pilih <b>About This Mac</b>. "Chip: Apple M…" berarti Apple silicon; "Processor: Intel" berarti Intel.</li>
       <li>Dari <a href="${RELEASES}">rilis terbaru</a>, download <code>SimpulSEM-darwin-arm64.zip</code> untuk Apple silicon atau <code>SimpulSEM-darwin-x64.zip</code> untuk Intel, sekitar 150 MB.</li>
       <li>Periksa file-nya. Di Terminal, ketik <code>shasum -a 256 </code>, drag file ZIP ke jendela itu, lalu tekan Enter. Cocokkan kodenya dengan <code>SHA256SUMS.txt</code> di halaman rilis. Bila berbeda, jangan buka aplikasinya; download ulang.</li>
       <li>Klik dua kali file ZIP itu, buka folder yang muncul, lalu drag <code>SimpulSEM.app</code> ke <b>Applications</b>.</li>
       <li>Buka aplikasinya. Pada kali pertama macOS menahannya karena aplikasi ini belum punya tanda tangan digital.</li>
       <li>Buka <b>System Settings → Privacy &amp; Security</b>, gulir ke pesan tentang SimpulSEM, lalu tekan <b>Open Anyway</b>.</li></ol>
       <p>Untuk menghapus aplikasinya, pindahkan dari Applications ke Trash.</p>`,
    ],
  },
  {
    title: ['Desktop app on Linux', 'Aplikasi desktop di Linux'],
    body: [
      `<ol><li>Download <code>SimpulSEM-linux-x64.zip</code> from the <a href="${RELEASES}">latest release</a>, about 150 MB.</li>
       <li>In a terminal, go to the download folder. Run the first line and compare the code with <code>SHA256SUMS.txt</code> on the release page; continue only when they match:<pre>sha256sum SimpulSEM-linux-x64.zip
unzip SimpulSEM-linux-x64.zip
cd SimpulSEM-linux-x64
./SimpulSEM</pre></li></ol>
       <p>Recent Ubuntu versions restrict the sandbox that this kind of app needs. If the app does not start and the terminal mentions <code>chrome-sandbox</code>, install SimpulSEM from the browser instead ({{install}}). It also works offline.</p>`,
      `<ol><li>Download <code>SimpulSEM-linux-x64.zip</code> dari <a href="${RELEASES}">rilis terbaru</a>, sekitar 150 MB.</li>
       <li>Di terminal, masuk ke folder download. Jalankan baris pertama dan cocokkan kodenya dengan <code>SHA256SUMS.txt</code> di halaman rilis; lanjutkan hanya bila sama:<pre>sha256sum SimpulSEM-linux-x64.zip
unzip SimpulSEM-linux-x64.zip
cd SimpulSEM-linux-x64
./SimpulSEM</pre></li></ol>
       <p>Ubuntu versi baru membatasi sandbox yang diperlukan aplikasi semacam ini. Bila aplikasinya tidak terbuka dan terminal menyebut <code>chrome-sandbox</code>, instal SimpulSEM dari browser saja ({{install}}). Cara itu juga berjalan offline.</p>`,
    ],
  },
  {
    title: ['Update the desktop app', 'Perbarui aplikasi desktop'],
    body: [
      `<p>The desktop app never connects to the internet, so it cannot update itself.</p>
       <ol><li>Press <b>About</b> to see your version and compare it with the latest release.</li>
       <li>Save your work with <b>Save project</b>.</li>
       <li>Download the new ZIP, extract it, and replace the old folder.</li>
       <li>Open your .simpul file with <b>Open project</b>. Newer versions can read older files, but not the other way round.</li></ol>`,
      `<p>Aplikasi desktop tidak pernah terhubung ke internet, jadi tidak dapat memperbarui dirinya sendiri.</p>
       <ol><li>Tekan <b>Tentang</b> untuk melihat versi Anda, lalu bandingkan dengan rilis terbaru.</li>
       <li>Simpan pekerjaan dengan <b>Simpan project</b>.</li>
       <li>Download ZIP yang baru, ekstrak, lalu ganti folder yang lama.</li>
       <li>Buka file .simpul Anda dengan <b>Buka project</b>. Versi baru dapat membaca file lama, tetapi tidak sebaliknya.</li></ol>`,
    ],
  },
  {
    title: ['Install the R package', 'Pasang paket R'],
    body: [
      `<p>You need this if you work in R, or if you want to run the R script and the Quarto report that the app gives you.</p>
       <ol><li>Install <a href="https://cran.r-project.org/">R</a> 4.1 or newer. RStudio is convenient but not required.</li>
       <li>In R, run:<pre>install.packages("remotes")
remotes::install_github("madsyair/simpulsem@v${VERSION}")</pre></li>
       <li>To cross-check your results with other packages, also run:<pre>install.packages(c("cSEM", "seminr"))</pre></li>
       <li>Check the installation. A table with one row per path should appear:<pre>library(simpulsem)
example &lt;- example_survey()
result &lt;- run_analysis(example$data, example$model, list(bootstrap = 500))
result$answers</pre></li></ol>`,
      `<p>Paket ini diperlukan bila Anda bekerja dengan R, atau ingin menjalankan R script dan laporan Quarto yang diberikan aplikasi.</p>
       <ol><li>Pasang <a href="https://cran.r-project.org/">R</a> 4.1 atau lebih baru. RStudio memudahkan, tetapi tidak wajib.</li>
       <li>Di R, jalankan:<pre>install.packages("remotes")
remotes::install_github("madsyair/simpulsem@v${VERSION}")</pre></li>
       <li>Untuk memeriksa hasil dengan paket lain, jalankan juga:<pre>install.packages(c("cSEM", "seminr"))</pre></li>
       <li>Uji pemasangannya. Seharusnya muncul tabel dengan satu baris per jalur:<pre>library(simpulsem)
set_language("id")
contoh &lt;- example_survey()
hasil &lt;- run_analysis(contoh$data, contoh$model, list(bootstrap = 500))
hasil$answers</pre></li></ol>`,
    ],
  },
  {
    title: ['For lecturers and IT staff: host it on campus', 'Untuk dosen dan staf TI: pasang di server kampus'],
    body: [
      `<p>A campus address helps when a whole class opens the app at once.</p>
       <ol><li>On a computer with Git and Node.js 22 or newer, run:<pre>git clone --branch v${VERSION} https://github.com/madsyair/simpulsem
cd simpulsem
npm ci
npm run build</pre></li>
       <li>Copy the contents of the <code>dist</code> folder to a web server with HTTPS. Without HTTPS the app cannot work offline.</li>
       <li>Open the address, load the example data, and press <b>Calculate</b>.</li></ol>
       <p>The server only hands out files. It computes nothing and receives no data. Saved projects can be read by other pages on the same address, so give the app an address of its own if the data are confidential.</p>`,
      `<p>Alamat kampus membantu bila satu kelas membuka aplikasi bersamaan.</p>
       <ol><li>Di komputer yang punya Git dan Node.js 22 atau lebih baru, jalankan:<pre>git clone --branch v${VERSION} https://github.com/madsyair/simpulsem
cd simpulsem
npm ci
npm run build</pre></li>
       <li>Salin isi folder <code>dist</code> ke web server yang memakai HTTPS. Tanpa HTTPS, aplikasi tidak dapat berjalan offline.</li>
       <li>Buka alamatnya, muat data contoh, lalu tekan <b>Hitung</b>.</li></ol>
       <p>Server hanya membagikan file. Tidak ada perhitungan di sana dan tidak ada data yang diterimanya. Project yang tersimpan dapat dibaca halaman lain pada alamat yang sama, jadi beri aplikasi ini alamat sendiri bila datanya rahasia.</p>`,
    ],
  },
];

export const rSteps = [
  {
    title: ['Run the R script from the app', 'Jalankan R script dari aplikasi'],
    body: [
      `<ol><li>On the Results page press <b>Download R and Quarto</b> and extract <code>analysis.zip</code>.</li>
       <li>Open <code>analysis.R</code> in RStudio, and set the working directory to its folder (<b>Session → Set Working Directory → To Source File Location</b>).</li>
       <li>Run the script from top to bottom. It repeats the data preparation, the model, and the analysis with the same random seed, so the numbers should equal those on the screen.</li>
       <li>The last part compares the result with the cSEM package.</li></ol>
       <p><code>data.csv</code> in that folder is meant for R and keeps every answer as it was written. If the project came from someone else, do not open it in Excel: an answer that starts with = would run as a formula. To look at the data, save the prepared data from the app.</p>`,
      `<ol><li>Di halaman Hasil, tekan <b>Download R dan Quarto</b>, lalu ekstrak <code>analisis.zip</code>.</li>
       <li>Buka <code>analysis.R</code> di RStudio, lalu arahkan working directory ke foldernya (<b>Session → Set Working Directory → To Source File Location</b>).</li>
       <li>Jalankan script dari atas ke bawah. Persiapan data, model, dan analisis diulang dengan random seed yang sama, jadi angkanya seharusnya sama dengan di layar.</li>
       <li>Bagian terakhir membandingkan hasilnya dengan paket cSEM.</li></ol>
       <p><code>data.csv</code> di folder itu dibuat untuk R dan menyimpan setiap jawaban persis seperti aslinya. Bila project-nya berasal dari orang lain, jangan membukanya di Excel: jawaban yang diawali = akan dijalankan sebagai formula. Untuk melihat datanya, simpan data yang sudah siap dari aplikasi.</p>`,
    ],
  },
  {
    title: ['Turn the Quarto report into Word or PDF', 'Ubah laporan Quarto menjadi Word atau PDF'],
    body: [
      `<ol><li>Install <a href="https://quarto.org/docs/get-started/">Quarto</a>. Recent RStudio versions already include it.</li>
       <li>For PDF, also run this once in a terminal:<pre>quarto install tinytex</pre></li>
       <li>In the extracted folder, run one of these:<pre>quarto render report.qmd --to docx
quarto render report.qmd --to pdf
quarto render report.qmd --to html</pre></li></ol>
       <p>Rendering calculates everything again and may take a few minutes. Prefer R Markdown? Open <code>report.Rmd</code> and press <b>Knit</b>.</p>`,
      `<ol><li>Pasang <a href="https://quarto.org/docs/get-started/">Quarto</a>. RStudio versi baru sudah menyertakannya.</li>
       <li>Untuk PDF, jalankan juga perintah ini sekali di terminal:<pre>quarto install tinytex</pre></li>
       <li>Di folder hasil ekstrak, jalankan salah satu:<pre>quarto render laporan.qmd --to docx
quarto render laporan.qmd --to pdf
quarto render laporan.qmd --to html</pre></li></ol>
       <p>Saat dirender, semuanya dihitung ulang dan prosesnya bisa beberapa menit. Lebih suka R Markdown? Buka <code>laporan.Rmd</code>, lalu tekan <b>Knit</b>.</p>`,
    ],
  },
  {
    title: ['Write the analysis in R yourself', 'Tulis sendiri analisisnya di R'],
    body: [
      `<p>This repeats the first analysis of this manual. Save <a href="survey.csv" download>survey.csv</a> in your working directory first.</p>
       <pre>library(simpulsem)
survey &lt;- read_survey("survey.csv", missing_codes = -99)
block &lt;- function(name, code) list(name = name, mode = "reflective", indicators = paste0(code, 1:3))
model &lt;- pls_model(
  constructs = list(block("Quality", "QUA"), block("Image", "IMA"),
                    block("Satisfaction", "SAT"), block("Loyalty", "LOY")),
  paths = list(c("Quality", "Satisfaction"), c("Image", "Satisfaction"), c("Satisfaction", "Loyalty"))
)
result &lt;- run_analysis(survey$data, model, list(bootstrap = 5000), cores = 2)
result$tables$paths</pre>
       <p>See <code>?run_analysis</code> for the other settings: PLSc, IPMA, NCA, Gaussian copula, groups, and competing models.</p>`,
      `<p>Contoh ini mengulang analisis pertama di manual. Simpan dulu <a href="survey.csv" download>survey.csv</a> di working directory Anda.</p>
       <pre>library(simpulsem)
set_language("id")
survei &lt;- read_survey("survey.csv", missing_codes = -99)
blok &lt;- function(nama, kode) list(name = nama, mode = "reflective", indicators = paste0(kode, 1:3))
model &lt;- pls_model(
  constructs = list(blok("Kualitas", "QUA"), blok("Citra", "IMA"),
                    blok("Kepuasan", "SAT"), blok("Loyalitas", "LOY")),
  paths = list(c("Kualitas", "Kepuasan"), c("Citra", "Kepuasan"), c("Kepuasan", "Loyalitas"))
)
hasil &lt;- run_analysis(survei$data, model, list(bootstrap = 5000), cores = 2)
hasil$tables$paths</pre>
       <p>Pengaturan lainnya ada di <code>?run_analysis</code>: PLSc, IPMA, NCA, Gaussian copula, kelompok, dan model pembanding.</p>`,
    ],
  },
];

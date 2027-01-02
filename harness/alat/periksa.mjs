// Menjalankan gerbang mutu berurutan dan berhenti di kegagalan pertama.
// node harness/alat/periksa.mjs            cepat: lint, paket, uji R, uji JavaScript, rakit, uji browser
// node harness/alat/periksa.mjs --tanpa-browser
// node harness/alat/periksa.mjs --lengkap  ditambah R CMD check dan pemeriksaan laporan (perlu xelatex dan quarto)
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const pilihan = new Set(process.argv.slice(2));
const R = (kode) => ['Rscript', ['-e', kode]];
const python = process.platform === 'win32' ? 'python' : 'python3';
const langkah = [
  ['lint R', ...R('l <- lintr::lint_package(); print(l); quit(status = as.integer(length(l) > 0))')],
  // Komputasi paralel memuat paket yang terpasang, jadi paket dipasang sebelum diuji.
  ['pasang paket', 'R', ['CMD', 'INSTALL', '--no-docs', '.']],
  ['uji R', ...R("pkgload::load_all(quiet = TRUE); testthat::test_dir('tests/testthat', load_package = 'none', reporter = 'check', stop_on_failure = TRUE)")],
  ['uji JavaScript', 'npm', ['test']],
  ['rakit aplikasi', 'npm', ['run', '-s', 'build']],
  ...(pilihan.has('--tanpa-browser') ? [] : [['uji browser', 'node', ['--test', '--test-force-exit', 'e2e/app.test.mjs']]]),
];
const folder = mkdtempSync(path.join(tmpdir(), 'simpulsem-cek-'));
if (pilihan.has('--lengkap')) {
  langkah.push(['R CMD check', ...R(`rcmdcheck::rcmdcheck(args = '--no-manual', check_dir = '${folder.replaceAll('\\', '/')}', error_on = 'warning')`)]);
  if (existsSync('laporan/periksa.py')) langkah.push(['laporan', python, ['laporan/periksa.py', '--render']]);
}
let gagal = '';
for (const [nama, perintah, isi] of langkah) {
  console.log(`\n=== ${nama}`);
  // Di Windows, npm dan R berupa .cmd/.bat sehingga memerlukan shell; argumennya diberi tanda kutip.
  const jendela = process.platform === 'win32';
  const { status } = spawnSync(perintah, jendela ? isi.map((a) => `"${a}"`) : isi, { stdio: 'inherit', shell: jendela, env: { ...process.env, NOT_CRAN: 'true' } });
  if (status !== 0) { gagal = nama; break; }
}
rmSync(folder, { recursive: true, force: true });
console.log(gagal ? `\nGAGAL: ${gagal}` : '\nSEMUA LOLOS');
process.exit(gagal ? 1 : 0);

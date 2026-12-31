// Menampilkan hasil analisis.
import { download, element } from './dom.js';
import { formatNumber, formatP } from './format.js';

const LABELS = {
  from: 'Dari', to: 'Ke', estimate: 'Estimasi', f2: 'f²', vif: 'VIF', se: 'Galat baku', t: 't', p: 'Nilai p',
  lower: 'Batas bawah', upper: 'Batas atas', indicator: 'Indikator', construct: 'Konstruk', loading: 'Muatan',
  weight: 'Bobot', loading_lower: 'Muatan: bawah', loading_upper: 'Muatan: atas', weight_lower: 'Bobot: bawah',
  weight_upper: 'Bobot: atas', parameter: 'Parameter', r2: 'R²', r2_adjusted: 'R² terkoreksi', alpha: 'Alfa Cronbach',
  rho_a: 'rho_A', rho_c: 'rho_C', ave: 'AVE', q2_predict: 'Q²predict', rmse_pls: 'RMSE PLS', rmse_lm: 'RMSE LM',
  mae_pls: 'MAE PLS', mae_lm: 'MAE LM', measure: 'Ukuran', value: 'Nilai',
};

const TABLES = [
  ['paths', 'Koefisien jalur', 'Kekuatan pengaruh setiap panah. Bila batas bawah dan atas berada di sisi yang sama dari nol, arah pengaruhnya didukung data.'],
  ['r2', 'R²', 'Bagian ragam konstruk yang dijelaskan oleh prediktornya, dari 0 sampai 1.'],
  ['indirect', 'Pengaruh tidak langsung', 'Pengaruh yang melewati konstruk perantara (mediasi).'],
  ['total', 'Pengaruh total', 'Pengaruh langsung ditambah semua pengaruh tidak langsung.'],
  ['indicators', 'Indikator', 'Muatan dibaca untuk konstruk reflektif, bobot untuk konstruk formatif.'],
  ['reliability', 'Reliabilitas dan AVE', 'Konsistensi butir dalam mengukur konstruknya. Hanya untuk konstruk reflektif dengan dua butir atau lebih.'],
  ['htmt', 'HTMT', 'Apakah dua konstruk benar-benar berbeda. Makin mendekati 1, makin sulit dibedakan.'],
  ['fornell_larcker', 'Fornell-Larcker', 'Akar AVE di diagonal, korelasi antarkonstruk di bawahnya.'],
  ['prediction', 'PLSpredict', 'Galat saat menebak jawaban responden yang tidak ikut dipakai membangun model.'],
  ['fit', 'Kecocokan model', 'SRMR adalah selisih rata-rata korelasi data dan korelasi menurut model. Nilai di bawah 0,08 sering dipakai sebagai pedoman.'],
];

const STATUS = { ok: 'Memadai', warn: 'Perlu ditinjau', bad: 'Bermasalah', info: 'Catatan' };

const isNumeric = (rows, column) => rows.some((row) => typeof row[column] === 'number');

// Kolom bisa kosong (tidak dikirim) pada sebagian baris, jadi kumpulkan dari semua baris.
const columnsOf = (rows) => [...new Set(rows.flatMap((row) => Object.keys(row)))];

export function toCsv(rows) {
  const columns = columnsOf(rows);
  const cell = (value) => {
    if (value === null || value === undefined) return '';
    // Tanda kutip di depan mencegah lembar kerja menjalankan teks sebagai rumus.
    const text = typeof value === 'string' && /^[=+@-]/.test(value) ? `'${value}` : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [columns, ...rows.map((row) => columns.map((c) => row[c]))].map((line) => line.map(cell).join(',')).join('\r\n');
}

function table(rows) {
  const columns = columnsOf(rows);
  const numeric = Object.fromEntries(columns.map((c) => [c, isNumeric(rows, c)]));
  const className = (column) => (numeric[column] ? 'number' : '');
  const text = (row, column) => {
    if (!numeric[column]) return row[column] ?? '–';
    return column === 'p' ? formatP(row[column]) : formatNumber(row[column]);
  };
  return element('div', { className: 'table-wrap', tabIndex: 0 }, element('table', {},
    element('thead', {}, element('tr', {}, ...columns.map((c) => element('th', { className: className(c), scope: 'col' }, LABELS[c] ?? c)))),
    element('tbody', {}, ...rows.map((row) => element('tr', {}, ...columns.map((c) => element('td', { className: className(c) }, text(row, c))))))));
}

function tableSection(result, [key, title, explanation]) {
  const rows = result.tables[key];
  if (!rows?.length) return [];
  const save = () => download(`${key}.csv`, `\ufeff${toCsv(rows)}`, 'text/csv');
  return [
    element('div', { className: 'table-head' }, element('h2', {}, title), element('button', { type: 'button', onclick: save }, 'Unduh CSV')),
    element('p', { className: 'hint' }, explanation), table(rows),
  ];
}

const findingItem = ({ status, title, text }) => element('li', {},
  element('span', { className: `status ${status}` }, STATUS[status]),
  element('div', {}, element('b', {}, title), element('div', {}, text)));

/**
 * @param {HTMLElement} container
 * @param {object} result keluaran run_analysis() di R
 * @param {() => string} diagram pembuat gambar SVG model
 */
export function showResults(container, result, diagram) {
  const report = () => download('laporan-pls-sem.html', result.report.replace('<!--MODEL_DIAGRAM-->', () => diagram()), 'text/html');
  const script = () => download('analisis.R', result.script, 'text/plain');
  const { sample, crosscheck } = result;
  container.replaceChildren(
    element('div', { className: 'row' },
      element('button', { type: 'button', className: 'primary', onclick: report }, 'Unduh laporan'),
      element('button', { type: 'button', onclick: script }, 'Unduh skrip R')),
    element('p', {}, `${sample.n_used} dari ${sample.n_total} responden dipakai; ${sample.n_missing} jawaban kosong.`),
    element('p', { className: `crosscheck ${crosscheck.status}` }, element('b', {}, 'Pemeriksaan silang: '), crosscheck.message),
    element('h2', {}, 'Penilaian'),
    element('ul', { className: 'findings' }, ...result.findings.map(findingItem)),
    ...TABLES.flatMap((definition) => tableSection(result, definition)));
}

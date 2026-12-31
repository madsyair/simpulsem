// Menyajikan hasil: dipakai bersama oleh layar, CSV, dan laporan unduhan.
import { element } from './dom.js';
import { formatNumber, formatP } from './format.js';

export const STATUS = { bad: 'Perbaiki', warn: 'Tinjau', ok: 'Memadai', info: 'Catatan' };

const asList = (value) => [value].flat();

export function cellText(value, type) {
  if (value === null || value === undefined || value === '') return '–';
  if (type === 'number') return formatNumber(value);
  return type === 'p' ? formatP(value) : String(value);
}

/** Tabel dari R berbentuk kolom; layar membutuhkannya per baris. */
export function tableRows(table) {
  const columns = table.values.map(asList);
  const flags = table.flags.map(asList);
  return columns[0].map((_, row) => columns.map((column, k) => ({ value: column[row], flag: flags[k][row], type: table.types[k] })));
}

export function tableElement(table) {
  const head = asList(table.labels).map((label, k) => element('th', { scope: 'col', className: table.types[k] === 'text' ? '' : 'number' }, label));
  const body = tableRows(table).map((row) => element('tr', {}, ...row.map(({ value, flag, type }) => {
    const cell = element('td', { className: [type === 'text' ? '' : 'number', flag].filter(Boolean).join(' ') }, cellText(value, type));
    if (flag) cell.append(element('span', { className: 'flag' }, flag === 'bad' ? ' (perbaiki)' : ' (tinjau)'));
    return cell;
  })));
  return element('div', { className: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': table.title },
    element('table', {}, element('thead', {}, element('tr', {}, ...head)), element('tbody', {}, ...body)));
}

// Excel berpengaturan Indonesia memakai titik koma dan desimal koma.
export function toCsv(table) {
  const cell = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') return String(value).replace('.', ',');
    // Kutip tunggal mencegah lembar kerja menjalankan teks sebagai rumus.
    const text = /^[=+@\-\t]/.test(value) ? `'${value}` : value;
    return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = tableRows(table).map((row) => row.map(({ value }) => value));
  return [asList(table.labels), ...rows].map((row) => row.map(cell).join(';')).join('\r\n');
}

export const allTablesCsv = (result) => result.tables.map((table) => `${table.title}\r\n${toCsv(table)}`).join('\r\n\r\n');

export function findingElement({ status, title, text, table }, onOpen) {
  const link = table && onOpen ? [element('button', { type: 'button', onclick: () => onOpen(table) }, 'Lihat tabel')] : [];
  return element('li', {}, element('span', { className: `status ${status}` }, STATUS[status]),
    element('div', {}, element('b', {}, title), element('p', {}, text), ...link));
}

export function leadSentence(result) {
  const worst = result.findings.find((f) => f.status === 'bad');
  if (worst?.stage === 'Perhitungan') return 'Hasil ini belum dapat dipakai.';
  if (worst) return 'Perbaiki pengukuran dahulu, baru baca hubungan antarkonstruk.';
  const supported = result.answers.filter((a) => a.verdict.startsWith('Didukung')).length;
  if (result.answers.every((a) => a.verdict === 'Belum diuji')) return 'Koefisien sudah ada, tetapi ketepatannya belum diuji.';
  return `${supported} dari ${result.answers.length} jalur didukung data.`;
}

export function answersElement(result) {
  const interval = ({ lower, upper }) => (typeof lower === 'number' ? `${formatNumber(lower)} sampai ${formatNumber(upper)}` : '–');
  return element('div', { className: 'table-wrap' }, element('table', {},
    element('thead', {}, element('tr', {}, ...['Jalur', 'Koefisien', 'Interval', 'Jawaban'].map((t, k) => element('th', { scope: 'col', className: k === 1 || k === 2 ? 'number' : '' }, t)))),
    element('tbody', {}, ...result.answers.map((answer) => {
      const [from, to] = answer.edge;
      return element('tr', { 'data-from': from, 'data-to': to, tabIndex: 0 },
        element('td', {}, `${from} → ${to}`), element('td', { className: 'number' }, formatNumber(answer.estimate)),
        element('td', { className: 'number' }, interval(answer)), element('td', {}, answer.verdict));
    }))));
}

export function methodLines({ settings, sample, version }) {
  const lines = [
    `${settings.consistent ? 'PLS konsisten (PLSc)' : 'PLS-SEM'}, skema bobot ${settings.scheme}, indikator dibakukan.`,
    `${sample.n_used} dari ${sample.n_total} responden dipakai; ${sample.n_missing} jawaban kosong, ${settings.missing === 'mean' ? 'diganti dengan rerata indikator' : 'respondennya dibuang'}.`,
  ];
  if (settings.bootstrap) {
    lines.push(`Bootstrap ${settings.bootstrap.toLocaleString('id-ID')} sampel, interval persentil ${formatNumber(settings.level * 100, 0)}%, tanda konstruk diselaraskan dengan sampel asli, benih acak ${settings.seed}.`);
  }
  lines.push(`Dihitung dengan SimpulSEM ${version}. Mesin versi ini diuji terhadap paket R cSEM dan seminr; skrip R yang diunduh dapat mengulang pemeriksaan itu pada data Anda.`);
  return lines;
}

const REPORT_STYLE = `body{font:15px/1.55 system-ui,"Segoe UI",sans-serif;color:#17242d;max-width:960px;margin:2rem auto;padding:0 1rem}
h1{color:#14506b}h2{margin-top:2rem}table{border-collapse:collapse;width:100%;font-size:.9rem;margin:.5rem 0 1.2rem}th,td{padding:.35rem .6rem;border-bottom:1px solid #cdd7dd;text-align:left}
.number{text-align:right;font-variant-numeric:tabular-nums}.english{font-style:italic;font-weight:400;color:#4c5d68}td.warn{background:#fbf1de}td.bad{background:#fae6e6}
svg{max-width:100%;height:auto}.findings{padding-left:0;list-style:none}.findings li{margin:.6rem 0}.status{font-weight:700;margin-right:.6rem}.findings p{margin:.1rem 0}
@media print{body{margin:0;max-width:none}h2,h3{break-after:avoid}tr,svg{break-inside:avoid}}`;

/** Laporan mandiri dalam satu berkas HTML. */
export function reportHtml(result, diagram) {
  const page = document.implementation.createHTMLDocument('Laporan PLS-SEM');
  page.documentElement.lang = 'id';
  page.head.append(element('meta', { charset: 'utf-8' }), element('style', {}, REPORT_STYLE));
  const picture = element('div');
  picture.innerHTML = diagram; // SVG buatan kanvas sendiri; semua teksnya sudah diloloskan
  const heading = (tag, text) => element(tag, {}, text);
  const stages = [...new Set(result.findings.map((f) => f.stage))];
  page.body.append(
    heading('h1', 'Laporan PLS-SEM'), element('p', {}, element('b', {}, leadSentence(result))), picture, answersElement(result),
    heading('h2', 'Metode'), element('ul', {}, ...methodLines(result).map((line) => element('li', {}, line))),
    ...stages.flatMap((stage) => [
      heading('h2', stage),
      element('ul', { className: 'findings' }, ...result.findings.filter((f) => f.stage === stage).map((f) => findingElement(f))),
      ...result.tables.filter((t) => t.stage === stage).flatMap((t) => [
        element('h3', {}, `${t.title} `, element('span', { className: 'english' }, `(${t.english})`)), element('p', {}, t.note), tableElement(t),
      ]),
    ]),
  );
  return `<!DOCTYPE html>\n${page.documentElement.outerHTML}`;
}

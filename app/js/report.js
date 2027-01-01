// Menyajikan hasil: dipakai bersama oleh layar, CSV, dan laporan unduhan.
import { element } from './dom.js';
import { formatCount, formatNumber, formatP } from './format.js';
import { ipmaChart, ipmaGroups, ipmaNote } from './ipma.js';
import { currentLanguage, plural, t } from './language.js';
import { slopeChart, slopeNote } from './slopes.js';

const statusText = (status) => ({ bad: t('Fix', 'Perbaiki'), warn: t('Review', 'Tinjau'), ok: t('Good', 'Memadai'), info: t('Note', 'Catatan') })[status];
const stageText = (stage) => ({
  solution: t('Solution', 'Solusi'), measurement: t('Measurement model', 'Model pengukuran'), structural: t('Structural model', 'Model struktural'), groups: t('Comparison of groups', 'Perbandingan kelompok'), limits: t('Limits of the conclusions', 'Batas kesimpulan'),
})[stage];
export { stageText };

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
  const titles = asList(table.labels);
  const wordy = table.types.length > 3 && table.types.every((type) => type === 'text');
  const head = titles.map((label, k) => element('th', { scope: 'col', className: table.types[k] === 'text' ? '' : 'number' }, label));
  const body = tableRows(table).map((row) => element('tr', {}, ...row.map(({ value, flag, type }, k) => {
    const cell = element('td', { className: [type === 'text' ? '' : 'number', flag].filter(Boolean).join(' '), ...(wordy && { 'data-title': titles[k] }) }, cellText(value, type));
    if (flag) cell.append(element('span', { className: 'flag' }, ` (${statusText(flag).toLowerCase()})`));
    return cell;
  })));
  return element('div', { className: 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': table.title },
    element('table', { className: wordy ? 'wordy' : '' }, element('thead', {}, element('tr', {}, ...head)), element('tbody', {}, ...body)));
}

/** @param {Array<Array>} rows baris-baris berisi teks, angka, atau null */
export function csvText(rows, separator = t(',', ';')) {
  // Excel berpengaturan Indonesia memakai titik koma dan desimal koma; berpengaturan
  // Inggris memakai koma dan desimal titik.
  const cell = (value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') return currentLanguage() === 'id' ? String(value).replace('.', ',') : String(value);
    // Kutip tunggal mencegah lembar kerja menjalankan teks sebagai rumus.
    const text = /^[=+@\-\t]/.test(value) ? `'${value}` : value;
    return /[",;\t\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rows.map((row) => row.map(cell).join(separator)).join('\r\n');
}
export const toCsv = (table, separator) => csvText([asList(table.labels), ...tableRows(table).map((row) => row.map(({ value }) => value))], separator);

/** Tahap yang punya temuan atau tabel, dengan batas kesimpulan di akhir. */
export function stagesOf({ findings, tables }) {
  const present = new Set([...findings, ...tables].map((part) => part.stage));
  return ['solution', 'measurement', 'structural', 'groups', 'limits'].filter((stage) => present.has(stage));
}

export const dashedNote = (result) => (result.answers.some((a) => a.code === 'unsupported')
  ? t('Dashed lines: paths that are not significant.', 'Garis putus-putus: jalur yang tidak signifikan.') : '');

/** Grafik di bawah tabel tertentu, dipakai layar dan laporan. */
export function chartsFor(table, result) {
  const makers = {
    slopes: () => [result.interactions.map(slopeChart), slopeNote()],
    ipma: () => [ipmaGroups(table).map((group) => ipmaChart(group, result.ipma)), ipmaNote()],
  };
  const [pictures, note] = makers[table.key]?.() ?? [[], ''];
  if (!pictures.length) return [];
  const holder = element('div', { className: 'slopes' });
  holder.innerHTML = pictures.join(''); // SVG buatan sendiri, namanya sudah di-escape
  return [holder, element('p', { className: 'muted' }, note)];
}

export const allTablesCsv = (result) => result.tables.map((table) => `${table.title}\r\n${toCsv(table)}`).join('\r\n\r\n');

export function findingElement({ status, title, text, table }, onOpen) {
  const link = table && onOpen ? [element('button', { type: 'button', onclick: () => onOpen(table) }, t('See table', 'Lihat tabel'))] : [];
  return element('li', {}, element('span', { className: `status ${status}` }, statusText(status)),
    element('div', {}, element('b', {}, title), element('p', {}, text), ...link));
}

export function leadSentence(result) {
  const worst = result.findings.find((f) => f.status === 'bad');
  if (worst?.stage === 'solution') return t('These results cannot be used yet.', 'Hasil ini belum dapat dipakai.');
  if (worst?.stage === 'structural') return t('Some predictors overlap too much, so the paths cannot be read yet.', 'Sebagian prediktor terlalu tumpang tindih, jadi jalurnya belum dapat dibaca.');
  if (worst) return t('Fix the measurement model first, then read the relationships.', 'Perbaiki model pengukuran dahulu, baru baca hubungan antarkonstruk.');
  const supported = result.answers.filter((a) => a.code === 'positive' || a.code === 'negative').length;
  if (result.answers.every((a) => a.code === 'untested')) return t('The coefficients are ready, but their significance has not been tested.', 'Koefisien sudah ada, tetapi signifikansinya belum diuji.');
  return t(`Significant paths: ${supported} of ${result.answers.length}.`, `Jalur yang signifikan: ${supported} dari ${result.answers.length}.`);
}

export function answersElement(result) {
  const interval = ({ lower, upper }) => (typeof lower === 'number' ? `${formatNumber(lower)} ${t('to', 'sampai')} ${formatNumber(upper)}` : '–');
  return element('div', { className: 'table-wrap' }, element('table', {},
    element('thead', {}, element('tr', {}, ...[t('Path', 'Jalur'), t('Coefficient', 'Koefisien'), 'Confidence interval', t('Conclusion', 'Kesimpulan')].map((text, k) => element('th', { scope: 'col', className: k === 1 || k === 2 ? 'number' : '' }, text)))),
    element('tbody', {}, ...result.answers.map((answer) => {
      const [from, to] = answer.edge;
      return element('tr', { 'data-from': from, 'data-to': to, tabIndex: 0 },
        element('td', {}, `${from} → ${to}`), element('td', { className: 'number' }, formatNumber(answer.estimate)),
        element('td', { className: 'number' }, interval(answer)), element('td', {}, answer.verdict));
    }))));
}

export function methodLines({ settings, sample, version, interactions, higher, groups, preparation }) {
  const method = settings.consistent ? 'Consistent PLS (PLSc)' : 'PLS-SEM';
  const treatment = settings.missing === 'mean' ? 'mean replacement' : 'casewise deletion';
  const lines = [
    ...preparation,
    t(`${method}, ${settings.scheme} weighting scheme, standardized indicators.`, `${method}, weighting scheme ${settings.scheme}, indikator distandardisasi.`),
    t(`${sample.n_used} of ${sample.n_total} respondents used; ${plural(sample.n_missing, 'missing value')}, handled by ${treatment}.`,
      `${sample.n_used} dari ${sample.n_total} responden dipakai; ${sample.n_missing} missing value, ditangani dengan ${treatment}.`),
  ];
  if (higher) lines.push(t('Higher-order constructs estimated with the disjoint two-stage approach.', 'Higher-order construct diestimasi dengan disjoint two-stage approach.'));
  if (interactions.length) lines.push(t('Interactions and quadratic effects estimated with the two-stage approach: products of standardized construct scores, not standardized again.',
    'Interaksi dan quadratic effect diestimasi dengan two-stage approach: hasil kali skor konstruk baku, tanpa distandardisasi ulang.'));
  if (settings.bootstrap) {
    const [samples, level] = [formatCount(settings.bootstrap), formatNumber(settings.level * 100, 0)];
    lines.push(t(`Bootstrapping with ${samples} samples, ${level}% percentile intervals, construct signs set by the sum of their indicators in every sample, random seed ${settings.seed}.`,
      `Bootstrapping ${samples} sampel, percentile interval ${level}%, tanda konstruk ditentukan oleh jumlah indikatornya di setiap sampel, random seed ${settings.seed}.`));
  }
  if (groups?.name) {
    const [a, b] = groups.labels.map((name, k) => `${name} (n = ${groups.size[k]})`);
    lines.push(t(`Groups compared by ${groups.name}: ${a} and ${b}. All other results use the whole sample.`, `Kelompok dibandingkan menurut ${groups.name}: ${a} dan ${b}. Hasil lainnya memakai seluruh sampel.`));
    if (groups.tested) {
      lines.push(t(`MICOM and path differences tested with ${formatCount(groups.samples)} permutations; bootstrap MGA follows Henseler et al. (2009).`,
        `MICOM dan selisih jalur diuji dengan ${formatCount(groups.samples)} permutasi; bootstrap MGA mengikuti Henseler dkk. (2009).`));
    }
  }
  lines.push(t(`Computed with SimpulSEM ${version}. This engine is tested against the R packages cSEM and seminr; the R script you can download repeats that check on your own data.`,
    `Dihitung dengan SimpulSEM ${version}. Engine ini diuji terhadap package R cSEM dan seminr; R script yang dapat di-download mengulang pemeriksaan itu pada data Anda.`));
  return lines;
}

const REPORT_STYLE = `body{font:15px/1.55 system-ui,"Segoe UI",sans-serif;color:#17242d;max-width:960px;margin:2rem auto;padding:0 1rem}
h1{color:#14506b}h2{margin-top:2rem}table{border-collapse:collapse;width:100%;font-size:.9rem;margin:.5rem 0 1.2rem}th,td{padding:.35rem .6rem;border-bottom:1px solid #cdd7dd;text-align:left}
.number{text-align:right;font-variant-numeric:tabular-nums}td.warn{background:#fbf1de}td.bad{background:#fae6e6}
svg{max-width:100%;height:auto}.findings{padding-left:0;list-style:none}.findings li{margin:.6rem 0}.status{font-weight:700;margin-right:.6rem}.findings p{margin:.1rem 0}
@media print{body{margin:0;max-width:none}h2,h3{break-after:avoid}tr,svg{break-inside:avoid}}`;

/** Laporan mandiri dalam satu berkas HTML. */
export function reportHtml(result, diagram) {
  const page = document.implementation.createHTMLDocument(t('PLS-SEM report', 'Laporan PLS-SEM'));
  page.documentElement.lang = currentLanguage();
  page.head.append(element('meta', { charset: 'utf-8' }), element('style', {}, REPORT_STYLE));
  const picture = element('div');
  picture.innerHTML = diagram; // SVG buatan kanvas sendiri; semua teksnya sudah diloloskan
  const heading = (tag, text) => element(tag, {}, text);
  page.body.append(
    heading('h1', t('PLS-SEM report', 'Laporan PLS-SEM')), element('p', {}, element('b', {}, leadSentence(result))), picture, element('p', {}, dashedNote(result)), answersElement(result),
    heading('h2', t('Method', 'Metode')), element('ul', {}, ...methodLines(result).map((line) => element('li', {}, line))),
    ...stagesOf(result).flatMap((stage) => [
      heading('h2', stageText(stage)),
      element('ul', { className: 'findings' }, ...result.findings.filter((f) => f.stage === stage).map((f) => findingElement(f))),
      ...result.tables.filter((table) => table.stage === stage).flatMap((table) => [
        element('h3', {}, table.title), element('p', {}, table.note), tableElement(table),
        ...chartsFor(table, result),
      ]),
    ]),
  );
  return `<!DOCTYPE html>\n${page.documentElement.outerHTML}`;
}

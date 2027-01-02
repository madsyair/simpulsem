// Menyajikan hasil: dipakai bersama oleh layar, CSV, dan laporan unduhan.
import { element } from './dom.js';
import { formatCount, formatNumber, formatP } from './format.js';
import { ipmaChart, ipmaGroups, ipmaNote } from './ipma.js';
import { currentLanguage, t } from './language.js';
import { methodOf } from './methods/registry.js';
import { cipmaNote, ncaCharts, ncaNote } from './nca.js';
import { slopeChart, slopeNote } from './slopes.js';

const statusText = (status) => ({ bad: t('Fix', 'Perbaiki'), warn: t('Review', 'Tinjau'), ok: t('Good', 'Memadai'), info: t('Note', 'Catatan') })[status];
const stageText = (stage) => ({
  solution: t('Solution', 'Solusi'), measurement: t('Measurement model', 'Model pengukuran'), structural: t('Structural model', 'Model struktural'), groups: t('Comparison of groups', 'Perbandingan kelompok'), models: t('Comparison of models', 'Perbandingan model'), limits: t('Limits of the conclusions', 'Batas kesimpulan'),
})[stage];
export { stageText };

const asList = (value) => [value].flat();

export function cellText(value, type) {
  if (value === null || value === undefined || value === '') return '–';
  if (type === 'number') return formatNumber(value);
  if (type === 'count') return formatCount(value);
  if (type === 'percent') return formatNumber(value, 1);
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
  return element('div', { className: table.key.startsWith('group_') && body.length > 20 ? 'table-wrap long' : 'table-wrap', tabIndex: 0, role: 'region', 'aria-label': table.title },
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
  return ['solution', 'measurement', 'structural', 'groups', 'models', 'limits'].filter((stage) => present.has(stage));
}

export const dashedNote = (result) => (result.answers.some((a) => a.code === 'unsupported')
  ? t('Dashed lines: paths that are not significant.', 'Garis putus-putus: jalur yang tidak signifikan.') : '');

/** Grafik di bawah tabel tertentu: [daftar SVG, keterangannya]. */
export function picturesFor(table, result) {
  const makers = {
    slopes: () => [result.interactions.map(slopeChart), slopeNote()],
    ipma: () => [ipmaGroups(table).map((group) => ipmaChart(group, result.ipma)), ipmaNote()],
    nca: () => [ncaCharts(result.nca), ncaNote(result.nca)],
    cipma: () => [ipmaGroups(table).map((group) => ipmaChart(group, result.ipma, result.nca.map.filter((row) => row.target === group[0]))), cipmaNote(result.nca)],
  };
  return makers[table.key]?.() ?? [[], ''];
}

/** Grafik dan keterangannya untuk layar dan laporan HTML. */
export function chartsFor(table, result) {
  const [pictures, note] = picturesFor(table, result);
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

export function methodLines(output) {
  const { settings, version, groups, preparation } = output;
  const lines = [...preparation, ...methodOf(settings.method).lines(output)];
  if (groups?.name) {
    const names = groups.labels.map((name, k) => `${name} (n = ${groups.size[k]})`);
    const last = names.pop();
    lines.push(t(`Groups compared by ${groups.name}: ${names.join(', ')} and ${last}. All other results use the whole sample.`, `Kelompok dibandingkan menurut ${groups.name}: ${names.join(', ')} dan ${last}. Hasil lainnya memakai seluruh sampel.`));
    if (groups.tested) {
      lines.push(t(`MICOM and path differences tested with ${formatCount(groups.samples)} permutations; bootstrap MGA follows Henseler et al. (2009).`,
        `MICOM dan selisih jalur diuji dengan ${formatCount(groups.samples)} permutasi; bootstrap MGA mengikuti Henseler dkk. (2009).`));
      if (names.length > 1) lines.push(t('Each path is first tested across all groups at once; the pairs of groups are then tested with the Holm correction per path.', 'Setiap jalur lebih dahulu diuji di semua kelompok sekaligus; pasangan kelompok lalu diuji dengan koreksi Holm per jalur.'));
    }
  }
  const others = asList(output.models);
  if (others.length) {
    const bic = settings.consistent ? ['', ''] : ['BIC for every shared target construct (Sharma et al., 2021), and ', 'BIC untuk setiap konstruk tujuan yang sama (Sharma dkk., 2021), dan '];
    lines.push(t(`This model was compared with ${others.join(', ')}, using the same data and settings: ${bic[0]}CVPAT with 10 repetitions of 10-fold cross-validation (Liengaard et al., 2021), predicting from exogenous constructs and, when there are mediators, also from direct predictors.`,
      `Model ini dibandingkan dengan ${others.join(', ')} memakai data dan pengaturan yang sama: ${bic[1]}CVPAT dengan 10 ulangan 10-fold cross-validation (Liengaard dkk., 2021), dengan prediksi dari konstruk eksogen dan, bila ada mediator, juga dari prediktor langsung.`));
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

const reportTitle = ({ settings }) => t(`${methodOf(settings.method).title} report`, `Laporan ${methodOf(settings.method).title}`);

/** Laporan mandiri dalam satu berkas HTML. */
export function reportHtml(result, diagram) {
  const page = document.implementation.createHTMLDocument(reportTitle(result));
  page.documentElement.lang = currentLanguage();
  const policy = element('meta', { content: "default-src 'none'; style-src 'unsafe-inline'; img-src data:" });
  policy.httpEquiv = 'Content-Security-Policy'; // laporan tidak memerlukan skrip maupun internet
  page.head.append(element('meta', { charset: 'utf-8' }), policy, element('style', {}, REPORT_STYLE));
  const picture = element('div');
  picture.innerHTML = diagram; // SVG buatan kanvas sendiri; semua teksnya sudah diloloskan
  const heading = (tag, text) => element(tag, {}, text);
  page.body.append(
    heading('h1', reportTitle(result)), element('p', {}, element('b', {}, leadSentence(result))), picture, element('p', {}, dashedNote(result)), answersElement(result),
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

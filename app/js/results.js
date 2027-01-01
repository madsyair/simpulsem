// Layar hasil. Hasil adalah potret: tetap tampil, dengan peringatan, setelah
// model atau pengaturannya berubah.
import { analysisPackage } from './analysis-package.js';
import { download, element, guarded, toast } from './dom.js';
import { t } from './language.js';
import * as report from './report.js';

function tableSection(table, charts = []) {
  const copy = async () => {
    await navigator.clipboard.writeText(report.toCsv(table, '\t'));
    toast(t('Table copied. Paste it into Excel or Word.', 'Tabel sudah di-copy. Paste di Excel atau Word.'));
  };
  return element('section', { id: `table-${table.key}` },
    element('div', { className: 'heading' },
      element('h3', {}, table.title),
      element('button', { type: 'button', onclick: copy }, t('Copy table', 'Copy tabel'))),
    element('p', { className: 'muted' }, table.note), report.tableElement(table), ...charts);
}

function writingSection(result) {
  if (!result.sentences.length) return [];
  const copy = async (text) => { await navigator.clipboard.writeText(text); toast(t('Sentence copied.', 'Kalimat sudah di-copy.')); };
  const early = result.early ? [element('p', { className: 'notice warn' }, t('Recalculate with 5000 bootstrap samples before you write your report.', 'Hitung ulang dengan 5000 bootstrap sample sebelum menulis laporan.'))] : [];
  return [element('section', { id: 'writing' }, element('h2', {}, t('Example sentences for your report', 'Contoh kalimat untuk laporan')), ...early,
    element('p', { className: 'muted' }, t('Adapt them to your hypotheses and theory. Report the paths that are not significant too.', 'Sesuaikan dengan hipotesis dan teori Anda. Laporkan juga jalur yang tidak signifikan.')),
    ...result.sentences.map((text) => element('div', { className: 'heading' }, element('p', {}, text), element('button', { type: 'button', onclick: () => copy(text) }, 'Copy'))))];
}

/** Menyorot jalur di diagram dan tabel secara bersamaan. */
function linkHighlights(root) {
  const mark = (from, to, on) => root.querySelectorAll('[data-from]').forEach((node) => {
    if (node.dataset.from === from && node.dataset.to === to) node.classList.toggle('highlight', on);
  });
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) {
    root.addEventListener(type, (event) => {
      const source = event.target.closest('[data-from]');
      if (source) mark(source.dataset.from, source.dataset.to, type === 'pointerover' || type === 'focusin');
    });
  }
}

/**
 * @param {HTMLElement} container
 * @param {{output: object, diagram: string, changes: string[]}} snapshot changes berisi yang berubah sejak dihitung
 * @param {{recalculate: Function, showPath: Function}} actions
 */
export function showResults(container, { output, diagram, changes, preparation }, actions) {
  const { findings, tables } = output;
  const openTable = (key) => {
    const section = container.querySelector(`#table-${key}`);
    section.scrollIntoView({ behavior: 'smooth' });
    section.querySelector('.table-wrap').focus({ preventScroll: true });
  };
  const picture = element('div', { className: 'diagram' });
  picture.innerHTML = diagram; // SVG buatan kanvas sendiri
  const attention = findings.filter((f) => f.status === 'bad' || f.status === 'warn');
  const stages = report.stagesOf(output).filter((stage) => stage !== 'limits');
  const flagged = (table) => table.flags.flat().some(Boolean);
  const link = (id, text, isFlagged) => element('a', { href: `#${id}`, className: isFlagged ? 'flagged' : '' }, text);
  const answers = report.answersElement(output);
  const openPath = (event) => {
    const row = event.target.closest('tr[data-from]');
    if (row) actions.showPath(row.dataset.from, row.dataset.to);
  };
  answers.addEventListener('click', openPath);
  answers.addEventListener('keydown', (event) => { if (event.key === 'Enter') openPath(event); });
  const stale = changes.length ? [element('div', { className: 'stale', role: 'status' },
    element('span', {}, t(`These results are older than your latest changes (${changes.join(', ')}).`, `Hasil ini belum mengikuti perubahan terakhir (${changes.join(', ')}).`)),
    element('button', { type: 'button', className: 'primary', onclick: actions.recalculate }, t('Recalculate', 'Hitung ulang')))] : [];

  container.replaceChildren(...stale, element('div', { className: 'results' },
    element('nav', { className: 'contents', 'aria-label': t('Contents', 'Daftar isi') },
      link('summary', t('Summary', 'Ringkasan')), ...tables.map((table) => link(`table-${table.key}`, table.title, flagged(table))),
      ...(output.sentences.length ? [link('writing', t('Example sentences', 'Contoh kalimat'))] : []), link('method', t('Method', 'Metode')),
      element('div', { className: 'row' },
        element('button', { type: 'button', className: 'primary', onclick: () => download(t('pls-sem-report.html', 'laporan-pls-sem.html'), report.reportHtml(output, diagram), 'text/html') }, t('Download report', 'Download laporan')),
        element('button', { type: 'button', onclick: () => download(t('pls-sem-tables.csv', 'tabel-pls-sem.csv'), `\ufeff${report.allTablesCsv(output)}`, 'text/csv') }, t('Download all tables', 'Download semua tabel')),
        element('button', { type: 'button', title: t('R script, data without identity columns, and the report as Quarto and R Markdown', 'R script, data tanpa kolom identitas, dan laporan dalam Quarto dan R Markdown'), onclick: guarded(async () => download(t('analysis.zip', 'analisis.zip'), await analysisPackage(output, diagram, preparation))) }, t('Download R and Quarto', 'Download R dan Quarto')))),
    element('div', {},
      element('section', { id: 'summary' }, element('p', { className: 'lead' }, report.leadSentence(output)),
        ...(attention.length ? [element('h2', {}, t('Needs your attention', 'Yang perlu ditinjau')), element('ul', { className: 'findings' }, ...attention.slice(0, 5).map((f) => report.findingElement(f, openTable)))] : []),
        element('h2', {}, t('Result for each path', 'Hasil setiap jalur')), answers,
        element('p', { className: 'muted' }, t('Compare the direction with your hypothesis. Click a row to see the path on the canvas.', 'Cocokkan arahnya dengan hipotesis Anda. Klik baris untuk melihat jalurnya di kanvas.')), picture, element('p', { className: 'muted' }, report.dashedNote(output))),
      ...stages.map((stage) => element('section', { id: `stage-${stage}` }, element('h2', {}, report.stageText(stage)),
        element('ul', { className: 'findings' }, ...findings.filter((f) => f.stage === stage).map((f) => report.findingElement(f, openTable))),
        ...tables.filter((table) => table.stage === stage).map((table) => tableSection(table, report.chartsFor(table, output))))),
      ...writingSection(output),
      element('section', { id: 'method' }, element('h2', {}, t('Method', 'Metode')), element('ul', {}, ...report.methodLines(output).map((line) => element('li', {}, line))),
        element('ul', { className: 'findings' }, ...findings.filter((f) => f.stage === 'limits').map((f) => report.findingElement(f)))))));
  linkHighlights(container.querySelector('.results'));
}

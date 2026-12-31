// Layar hasil. Hasil adalah potret: tetap tampil, dengan peringatan, setelah
// model atau pengaturannya berubah.
import { download, element, toast } from './dom.js';
import * as report from './report.js';

const slug = (text) => text.toLowerCase().replace(/[^a-z]+/g, '-');

function tableSection(table) {
  const copy = async () => {
    await navigator.clipboard.writeText(report.toCsv(table).replaceAll(';', '\t'));
    toast('Tabel disalin. Tempelkan di Excel atau Word.');
  };
  return element('section', { id: `table-${table.key}` },
    element('div', { className: 'heading' },
      element('h3', {}, `${table.title} `, element('span', { className: 'english' }, `(${table.english})`)),
      element('button', { type: 'button', onclick: copy }, 'Salin tabel')),
    element('p', { className: 'muted' }, table.note), report.tableElement(table));
}

function writingSection(result) {
  if (!result.sentences.length) return [];
  const copy = async (text) => { await navigator.clipboard.writeText(text); toast('Kalimat disalin.'); };
  const early = result.settings.bootstrap < 5000 ? [element('p', { className: 'notice warn' }, 'Hitung ulang dengan 5.000 sampel bootstrap sebelum menulis laporan.')] : [];
  return [element('section', { id: 'writing' }, element('h2', {}, 'Contoh kalimat untuk laporan'), ...early,
    element('p', { className: 'muted' }, 'Sesuaikan dengan hipotesis dan teori Anda. Laporkan juga jalur yang belum didukung data.'),
    ...result.sentences.map((text) => element('div', { className: 'heading' }, element('p', {}, text), element('button', { type: 'button', onclick: () => copy(text) }, 'Salin'))))];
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
export function showResults(container, { output, diagram, changes }, actions) {
  const { findings, tables } = output;
  const openTable = (key) => {
    const section = container.querySelector(`#table-${key}`);
    section.scrollIntoView({ behavior: 'smooth' });
    section.querySelector('.table-wrap').focus({ preventScroll: true });
  };
  const picture = element('div', { className: 'diagram' });
  picture.innerHTML = diagram; // SVG buatan kanvas sendiri
  const attention = findings.filter((f) => f.status === 'bad' || f.status === 'warn');
  const stages = [...new Set([...findings, ...tables].map((x) => x.stage))].filter((s) => s !== 'Batas kesimpulan');
  const flagged = (table) => table.flags.flat().some(Boolean);
  const link = (id, text, isFlagged) => element('a', { href: `#${id}`, className: isFlagged ? 'flagged' : '' }, text);
  const answers = report.answersElement(output);
  answers.addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-from]');
    if (row) actions.showPath(row.dataset.from, row.dataset.to);
  });
  const stale = changes.length ? [element('div', { className: 'stale', role: 'status' },
    element('span', {}, `Hasil ini belum mengikuti perubahan terakhir: ${changes.join(', ')}.`),
    element('button', { type: 'button', className: 'primary', onclick: actions.recalculate }, 'Hitung ulang'))] : [];

  container.replaceChildren(...stale, element('div', { className: 'results' },
    element('nav', { className: 'contents', 'aria-label': 'Isi hasil' },
      link('summary', 'Ringkasan'), ...tables.map((t) => link(`table-${t.key}`, t.title, flagged(t))),
      ...(output.sentences.length ? [link('writing', 'Contoh kalimat')] : []), link('method', 'Metode'),
      element('div', { className: 'row' },
        element('button', { type: 'button', className: 'primary', onclick: () => download('laporan-pls-sem.html', report.reportHtml(output, diagram), 'text/html') }, 'Unduh laporan'),
        element('button', { type: 'button', onclick: () => download('hasil-pls-sem.csv', `\ufeff${report.allTablesCsv(output)}`, 'text/csv') }, 'Unduh semua tabel'),
        element('button', { type: 'button', onclick: () => download('analisis.R', output.script, 'text/plain') }, 'Unduh skrip R'))),
    element('div', {},
      element('section', { id: 'summary' }, element('p', { className: 'lead' }, report.leadSentence(output)),
        ...(attention.length ? [element('h2', {}, 'Yang perlu ditinjau'), element('ul', { className: 'findings' }, ...attention.slice(0, 5).map((f) => report.findingElement(f, openTable)))] : []),
        element('h2', {}, 'Jawaban setiap jalur'), answers,
        element('p', { className: 'muted' }, 'Cocokkan arahnya dengan hipotesis Anda. Klik baris untuk melihat jalurnya di kanvas.'), picture),
      ...stages.map((stage) => element('section', { id: `stage-${slug(stage)}` }, element('h2', {}, stage),
        element('ul', { className: 'findings' }, ...findings.filter((f) => f.stage === stage).map((f) => report.findingElement(f, openTable))),
        ...tables.filter((t) => t.stage === stage).map(tableSection))),
      ...writingSection(output),
      element('section', { id: 'method' }, element('h2', {}, 'Metode'), element('ul', {}, ...report.methodLines(output).map((line) => element('li', {}, line))),
        element('ul', { className: 'findings' }, ...findings.filter((f) => f.stage === 'Batas kesimpulan').map((f) => report.findingElement(f)))))));
  linkHighlights(container.querySelector('.results'));
}

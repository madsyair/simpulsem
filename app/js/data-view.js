// Tahap Data: membuka file, jawaban teks, kode missing value, dan ringkasan.
import { countCode, parseCodes, summarise } from './data.js';
import { addDataStep, changeDataset } from './data-edit.js';
import { datasetFromColumns, datasetFromFile, derive, emptyDataset, withAnswers } from './dataset.js';
import { byId, element, guarded, toast } from './dom.js';
import * as engine from './engine.js';
import * as files from './files.js';
import { formatNumber } from './format.js';
import { validComparison } from './groups.js';
import { renderHistory } from './history.js';
import { plural, t } from './language.js';
import { arrange } from './layout.js';
import { askMerge } from './merge-view.js';
import * as edit from './model.js';
import { parseCell, roleOf } from './prepare/table.js';
import { checkedDataset, checkedVersions, openProject } from './project.js';
import { isFalseSpss, readTable } from './readers/registry.js';
import { renderSheet, showCell } from './sheet.js';
import { app, blankProject, commit, currentData, label, model, prepared, restoreVersions, state, undoAction } from './state.js';
import { renderVariables } from './variables.js';

const MAX_SIZE = 30 * 1024 ** 2;

/**
 * Membuka file apa pun yang dikenal: Excel, CSV, SPSS, project, atau data SimpulSEM.
 * @param {{purpose?: 'rows'|'columns'}|null} merge bila sudah ada data, tanyakan dahulu cara memakai file ini
 */
export async function openFile(file, merge = null) {
  if (file.size > MAX_SIZE) throw new Error(t('The file is larger than 30 MB. Keep only the columns you need.', 'File lebih dari 30 MB. Simpan hanya kolom yang diperlukan.'));
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (files.isPacked(bytes)) {
    const { kind, project } = await files.open(bytes);
    if (kind === 'project') return openProject(project);
    const dataset = checkedDataset(project);
    const replace = () => { restoreVersions(dataset.cells, checkedVersions(project)); replaceData(dataset, { codes: project.codes }); };
    if (!merge || !state.project.dataset) return replace();
    const { table } = derive({ dataset, codes: project.codes });
    return askMerge({ file: file.name, read: { columns: table.columns.map((c) => ({ ...c, labels: c.values, values: table.cells[c.id] })), coded: [] }, replace }, merge.purpose);
  }
  if (/\.(simpul|simpuldata)$/i.test(file.name)) throw files.damagedFile();
  if (/\.json$/i.test(file.name)) {
    let project;
    try { project = JSON.parse(new TextDecoder().decode(bytes)); } catch { project = null; }
    return openProject(project);
  }
  if (isFalseSpss(file.name, bytes)) throw new Error(t('The name ends in .sav, but this is not an SPSS file. Open it in the program that made it and save it as .sav, .xlsx, or .csv.', 'Namanya berakhiran .sav, tetapi isinya bukan file SPSS. Buka di program pembuatnya, lalu simpan sebagai .sav, .xlsx, atau .csv.'));
  app.setGuide(t('Reading the file…', 'Membaca file…'));
  try {
    const read = await readTable(bytes, { textOnly: Boolean(merge && state.project.dataset) });
    const replace = () => { useTable(read, { file: file.name, ...(read.sheet && { sheet: read.sheet }) }); if (read.message) toast(read.message.text, read.message); };
    return merge && state.project.dataset ? askMerge({ file: file.name, read, replace }, merge.purpose) : replace();
  } finally {
    app.render();
  }
}

function useTable({ notes, ...read }, source) {
  const dataset = datasetFromFile(read, source);
  const extras = { import: notes };
  if (!Object.keys(derive({ dataset, codes: '' }).raw).length && notes.open.length) return askAnswers(dataset, notes.open, extras);
  return replaceData(dataset, extras);
}

/** Data baru menggantikan yang lama. Model dan kelompok dipertahankan bila kolomnya masih ada. */
function replaceData(dataset, extras = {}) {
  const codes = extras.codes ?? '';
  const data = derive({ dataset, codes });
  const had = edit.usedColumns(model()).size;
  const kept = edit.keepIndicators(model(), new Set(Object.keys(data.raw)));
  const matches = edit.usedIndicators(kept).size && edit.usedColumns(kept).size;
  const gone = [...edit.usedColumns(model())].filter((name) => !edit.usedColumns(kept).has(name));
  const nextModel = matches ? kept : edit.emptyModel();
  const { comparison, manual } = state.project;
  const keptComparison = validComparison(comparison, { data: data.raw, categories: data.categories, model: nextModel });
  const lostGroups = comparison && !keptComparison ? t(' The group comparison was switched off because its column or groups are not in the new data.', ' Perbandingan kelompok dimatikan karena kolom atau kelompoknya tidak ada di data baru.') : '';
  const keptRivals = state.project.rivals.map((rival) => ({ ...rival, model: edit.keepIndicators(rival.model, new Set(Object.keys(data.raw))) })).filter((rival) => edit.usedIndicators(rival.model).size);
  state.checked.clear();
  commit({ ...blankProject(), dataset, codes, ...extras, comparison: keptComparison, rivals: keptRivals, model: nextModel, manual: matches ? manual : false });
  if (had) {
    toast((matches === had ? t('Data replaced; your model is kept.', 'Data diganti dan model dipertahankan.')
      : matches ? t(`Data replaced. Removed from the model because they are not in the new file: ${gone.join(', ')}.`, `Data diganti. Tidak ada di file baru, jadi dilepas dari model: ${gone.join(', ')}.`)
        : t('Data replaced. No indicators match, so the model was cleared.', 'Data diganti. Tidak ada indikator yang cocok, jadi model dikosongkan.')) + lostGroups, { action: undoAction });
  }
  showPanel('overview');
  app.showView('data');
}

/** Menanyakan angka untuk setiap jawaban teks. `extras` diisi bila datanya belum dipakai. */
function askAnswers(dataset, open, extras) {
  const inputs = open.map(({ text, code }) => element('input', { type: 'number', step: 'any', value: code ?? '', 'aria-label': text }));
  byId('answers-list').replaceChildren(...open.map(({ text }, k) => element('label', {}, element('span', {}, text), inputs[k])));
  byId('answers-form').onsubmit = guarded(() => {
    const codes = Object.fromEntries(open.map(({ text }, k) => [text, inputs[k].value]).filter(([, value]) => value !== '').map(([text, value]) => [text, Number(value)]));
    if (!Object.keys(codes).length) return;
    const next = withAnswers(dataset, codes, extras ? [] : parseCodes(state.project.codes));
    if (next === dataset) throw new Error(t('No column could be converted yet: give every answer in a column a number.', 'Belum ada kolom yang dapat diubah: beri angka pada semua jawaban di satu kolom.'));
    if (extras) replaceData(next, extras); else changeDataset(next);
  });
  byId('answers-dialog').showModal();
}

export async function openExample() {
  app.setGuide(t('Preparing the example data…', 'Menyiapkan data contoh…'));
  const { data, model: example } = await engine.loadExample();
  state.undo = [];
  commit({ ...blankProject(), dataset: datasetFromColumns(data, {}, {}), model: arrange(example) });
  app.showView('model');
}

const MOST_NEW_ROWS = 10000;
/** Tabel kosong untuk data yang diketik sendiri, misalnya dari kuesioner kertas. */
export function createBlank(event) {
  event.preventDefault();
  const names = byId('blank-names').value.split(/[;,\n]/).map((name) => name.trim()).filter(Boolean);
  const count = Number(byId('blank-rows').value);
  if (!names.length || new Set(names).size !== names.length) throw new Error(t('Enter different column names, separated by commas.', 'Isi nama kolom yang berbeda-beda, dipisahkan koma.'));
  if (!Number.isInteger(count) || count < 1 || count > MOST_NEW_ROWS) throw new Error(t('Enter 1 to 10000 respondents.', 'Isi 1 sampai 10000 responden.'));
  byId('blank-dialog').close();
  replaceData(emptyDataset(names, count));
  showPanel('sheet');
  byId('sheet-grid').focus();
}

export function applyCodesText(text) {
  parseCodes(text); // memastikan kodenya sah sebelum disimpan
  changeDataset(state.project.dataset, { codes: text.trim() });
}

/** Kolom angka dari file pertama dan file yang digabung, sebelum kode missing value dikosongkan. */
const originals = () => {
  const { columns, cells, steps } = state.project.dataset;
  return Object.fromEntries([{ columns, cells }, ...steps.filter((s) => s.options.part).map(({ options }) => ({ cells: options.cells, columns: Object.keys(options.cells).map((id) => ({ id })) }))]
    .flatMap((file, k) => file.columns.filter((c) => file.cells[c.id].some((v) => typeof v === 'number')).map((c) => [`${k} ${c.id}`, file.cells[c.id]])));
};
export const openSuspects = () => {
  const { dataset, codes, keptCodes, import: { suspects } } = state.project;
  if (!dataset) return [];
  const settled = [...parseCodes(codes), ...keptCodes];
  return suspects.filter((code) => !settled.includes(code));
};

// ---- Empat tampilan di tahap Data ----
const PANELS = { overview: renderOverview, sheet: renderSheet, variables: renderVariables, history: renderHistory };
let panel = 'overview';
export function showPanel(name) {
  panel = name;
  if (state.project.dataset) renderDataView();
}
/** Membuka tabel tepat di satu sel, misalnya dari hasil pemeriksaan. */
export function goToCell(cell) {
  showPanel('sheet');
  showCell(cell);
}

export function renderDataView() {
  const { dataset } = state.project;
  byId('welcome').hidden = Boolean(dataset);
  byId('data-check').hidden = !dataset;
  if (!dataset || state.view !== 'data') return;
  for (const name of Object.keys(PANELS)) {
    byId(`panel-${name}`).hidden = name !== panel;
    byId(`tab-${name}`).setAttribute('aria-selected', name === panel);
    byId(`tab-${name}`).tabIndex = name === panel ? 0 : -1;
  }
  byId('undo-data').disabled = !state.undo.length;
  PANELS[panel]();
}

function renderOverview() {
  const { codes, import: notes } = state.project;
  const { table, categories, trail } = prepared();
  const data = currentData();
  const rows = summarise(data);
  const missing = rows.reduce((sum, r) => sum + r.missing, 0);
  byId('data-summary').textContent = t(`${plural(table.rows.length, 'respondent')}, ${plural(rows.length, 'numeric column')}, ${plural(missing, 'missing value')}.`, `${table.rows.length} responden, ${rows.length} kolom angka, ${missing} missing value.`);
  if (document.activeElement !== byId('missing-codes')) byId('missing-codes').value = codes;

  const named = new Map(table.columns.map((c) => [c.name, c]));
  const isWaiting = (name) => named.has(name) && named.get(name).type === 'text' && roleOf(table, named.get(name)) === 'unused';
  const groupNames = Object.keys(categories);
  // Kolom yang tadinya teks karena beberapa sel: yang sudah diperbaiki tinggal diubah tipenya.
  const waitingColumns = notes.ignored.filter((c) => isWaiting(c.column) && !groupNames.includes(c.column)).map((c) => {
    const values = table.cells[named.get(c.column).id];
    const wrong = values.findIndex((v) => v !== null && !parseCell(v, 'number'));
    return { column: c.column, respondent: table.rows[wrong], example: values[wrong] };
  });
  // Juga kolom yang diketik sendiri. Angka berawalan nol, misalnya nomor telepon, memang teks.
  const isPlainNumber = (v) => v === null || (parseCell(v, 'number') && !/^\s*0\d/.test(v));
  const ready = table.columns.filter((c) => isWaiting(c.name) && table.cells[c.id].some((v) => v !== null) && table.cells[c.id].every(isPlainNumber)).map((c) => ({ column: c.name, id: c.id }));
  const unused = waitingColumns.filter((c) => c.respondent !== undefined);
  const fileRow = (row) => state.project.dataset.line?.[row - 1] ?? row;
  const identity = table.columns.filter((c) => roleOf(table, c) === 'identifier');
  const waiting = table.columns.filter((c) => isWaiting(c.name)).flatMap((c) => table.cells[c.id]);
  const still = new Set(waiting.map((v) => String(v).toLowerCase()));
  const open = notes.open.filter(({ text }) => still.has(text.toLowerCase()));
  const coded = trail.filter(({ step }) => step.tool === 'answers').map(({ step }) => step.options);
  const notice = (kind, text, ...buttons) => element('div', { className: `notice ${kind}` }, element('p', {}, text), ...(buttons.length ? [element('div', { className: 'row' }, ...buttons)] : []));
  const button = (text, run) => element('button', { type: 'button', onclick: guarded(run) }, text);
  const numbers = openSuspects().length ? originals() : {};
  byId('data-notices').replaceChildren(
    ...openSuspects().map((code) => notice('warn', t(`${code} appears ${plural(countCode(numbers, code), 'time')}, far outside the other answers. Does it mean "no answer"?`, `${code} muncul ${countCode(numbers, code)} kali, jauh di luar jawaban lain. Apakah ini berarti "tidak menjawab"?`),
      button(t('Yes, treat as missing', 'Ya, jadikan missing value'), () => applyCodesText([codes, code].filter((c) => c !== '').join('; '))),
      button(t('No, it is an answer', 'Bukan, ini jawaban'), () => commit({ keptCodes: [...state.project.keptCodes, code] })))),
    ...(notes.thousands.length ? [notice('warn', t(`Dots were read as thousands separators, so 1.500 means 1500, in: ${notes.thousands.join(', ')}. If they are decimals, save the file with decimal commas.`,
      `Titik dibaca sebagai pemisah ribuan, jadi 1.500 berarti 1500, pada: ${notes.thousands.join(', ')}. Bila itu desimal, simpan ulang file dengan desimal koma.`))] : []),
    ...(open.length ? [notice('warn', t('Some questions are not used because their text answers have no numbers yet.', 'Sebagian pertanyaan belum dipakai karena jawaban teksnya belum punya angka.'),
      button(t('Give the answers numbers', 'Beri angka pada jawaban'), () => askAnswers(state.project.dataset, open)))] : []),
    ...ready.map((c) => notice('warn', t(`${c.column} now contains only numbers, but is still text.`, `${c.column} sekarang hanya berisi angka, tetapi masih bertipe teks.`),
      button(t(`Change ${c.column} to Number`, `Ubah ${c.column} menjadi Angka`), () => addDataStep('variable', { columns: [c.id], changes: { type: 'number' } })))),
    ...coded.map(({ columns, codes: numbersOf }) => notice('', t(`Text answers converted to numbers in ${plural(columns.length, 'column')}: `, `Jawaban teks diubah menjadi angka di ${columns.length} kolom: `)
      + `${Object.entries(numbersOf).sort((a, b) => a[1] - b[1]).map(([text, value]) => `${text} = ${value}`).join(', ')}.`)),
    ...(groupNames.length ? [notice('', t(`Can be used to compare groups: ${groupNames.join(', ')}. Choose the groups in the Model step.`, `Dapat dipakai untuk membandingkan kelompok: ${groupNames.join(', ')}. Pilih kelompoknya di tahap Model.`))] : []),
    ...(identity.length ? [notice('', t(`Looks like personal identity, so it is hidden on screen and left out of reports and R scripts: ${identity.map((c) => c.name).join(', ')}. Change the role under Variables if this is wrong.`,
      `Tampak seperti identitas pribadi, jadi disamarkan di layar dan tidak ikut ke laporan dan R script: ${identity.map((c) => c.name).join(', ')}. Ubah perannya di Variabel bila keliru.`))] : []),
    ...(unused.length ? [element('details', { className: 'notice', open: unused.length < 12 },
      element('summary', {}, t(`Not used because of text values: ${plural(unused.length, 'column')}`, `${unused.length} kolom tidak dipakai karena berisi teks`)),
      element('ul', {}, ...unused.map((c) => element('li', {}, t(`${c.column}: row ${fileRow(c.respondent)} contains "${c.example}"`, `${c.column}: baris ${fileRow(c.respondent)} berisi "${c.example}"`)))),
      element('p', { className: 'muted' }, t('If a column should be numeric, fix that cell under Data table, then change its type under Variables.', 'Bila seharusnya angka, perbaiki sel itu di Isi data, lalu ubah tipenya di Variabel.')))] : []),
  );
  const cell = (value, isNumber) => element('td', { className: isNumber ? 'number' : '' }, value);
  const number = (value) => formatNumber(value, Number.isInteger(value) ? 0 : 2);
  byId('data-table').replaceChildren(element('table', {},
    element('thead', {}, element('tr', {}, ...[t('Code', 'Kode'), t('Column', 'Kolom'), 'Mean', 'Min', 'Max', 'Missing'].map((text, k) => element('th', { scope: 'col', className: k > 1 ? 'number' : '' }, text)))),
    element('tbody', {}, ...rows.map((r) => element('tr', {}, cell(label(r.name)), cell(r.name), cell(formatNumber(r.mean, 2), true),
      cell(number(r.min), true), cell(number(r.max), true), cell(String(r.missing), true))))));
}

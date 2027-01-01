// Tahap Data: membuka berkas, jawaban teks, kode kosong, dan pemeriksaan kolom.
import { applyCodes, countCode, parseCodes, respondents, summarise } from './data.js';
import { byId, element, guarded, toast } from './dom.js';
import * as engine from './engine.js';
import { isWorkbook, workbookToCsv } from './excel.js';
import { formatNumber } from './format.js';
import { validComparison } from './groups.js';
import { plural, t } from './language.js';
import { arrange } from './layout.js';
import * as edit from './model.js';
import { app, blankProject, commit, currentData, label, model, state, undoAction } from './state.js';

let csvBytes = null; // untuk membaca ulang setelah jawaban teks diberi angka

export const forgetFile = () => { csvBytes = null; };

export async function openCsv(file) {
  if (file.size > 30 * 1024 ** 2) throw new Error(t('The file is larger than 30 MB. Keep only the columns you need.', 'File lebih dari 30 MB. Simpan hanya kolom yang diperlukan.'));
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isWorkbook(bytes)) return importData(bytes, {});
  const { csv, sheet, sheets, uncomputed } = await workbookToCsv(bytes);
  await importData(csv, {});
  if (uncomputed) {
    toast(t(`${plural(uncomputed, 'formula')} in this file have no saved result and were read as missing. Open the file in Excel, save it, and choose it again.`,
      `${uncomputed} formula di file ini belum punya hasil tersimpan dan dibaca sebagai missing value. Buka file itu di Excel, simpan, lalu pilih lagi.`), { isError: true });
  } else if (sheets > 1) toast(t(`Data taken from sheet "${sheet}".`, `Data diambil dari sheet "${sheet}".`));
  return undefined;
}

async function importData(bytes, answers) {
  const again = bytes === csvBytes; // file yang sama, hanya angka jawabannya yang berubah
  app.setGuide(t('Reading the file…', 'Membaca file…'));
  try {
    const { data, answers: open, categories, ...notes } = await engine.importCsv(bytes, answers);
    if (!Object.keys(data).length) return askAnswers(open, bytes, answers);
    const had = edit.usedIndicators(model()).size;
    const kept = edit.keepIndicators(model(), new Set(Object.keys(data)));
    const matches = edit.usedIndicators(kept).size;
    state.checked.clear();
    csvBytes = bytes;
    const { codes, keptCodes } = again ? state.project : blankProject();
    // Pilihan kelompok dipertahankan bila kolom dan kelompoknya masih ada.
    const { comparison } = state.project;
    const nextModel = matches ? kept : edit.emptyModel();
    const keptComparison = validComparison(comparison, { data: applyCodes(data, parseCodes(codes)), categories, model: nextModel });
    const lostGroups = comparison && !keptComparison ? t(' The group comparison was switched off because its column or groups are not in the new data.', ' Perbandingan kelompok dimatikan karena kolom atau kelompoknya tidak ada di data baru.') : '';
    commit({ raw: data, categories, comparison: keptComparison, codes, keptCodes, answers, import: { ...notes, open }, model: nextModel, ...(matches ? {} : { manual: false }) });
    if (had) {
      toast((matches === had ? t('Data replaced; your model is kept.', 'Data diganti dan model dipertahankan.')
        : matches ? t(`Data replaced. Removed from the model because they are not in the new file: ${plural(had - matches, 'indicator')}.`, `Data diganti. ${had - matches} indikator tidak ada di file baru dan dilepas dari model.`)
          : t('Data replaced. No indicators match, so the model was cleared.', 'Data diganti. Tidak ada indikator yang cocok, jadi model dikosongkan.')) + lostGroups, { action: undoAction });
    }
    return app.showView('data');
  } finally {
    app.render();
  }
}

/** Menanyakan angka untuk setiap jawaban teks, lalu membaca ulang file. */
function askAnswers(open, bytes, known) {
  const inputs = open.map(({ text, code }) => element('input', { type: 'number', step: 'any', value: code ?? '', 'aria-label': text }));
  byId('answers-list').replaceChildren(...open.map(({ text }, k) => element('label', {}, element('span', {}, text), inputs[k])));
  byId('answers-form').onsubmit = guarded(async () => {
    const chosen = open.map(({ text }, k) => [text, inputs[k].value]).filter(([, value]) => value !== '');
    if (chosen.length) await importData(bytes, { ...known, ...Object.fromEntries(chosen.map(([text, value]) => [text, Number(value)])) });
  });
  byId('answers-dialog').showModal();
}

export async function openExample() {
  app.setGuide(t('Preparing the example data…', 'Menyiapkan data contoh…'));
  const { data, model: example } = await engine.loadExample();
  state.undo = [];
  commit({ ...blankProject(), raw: data, model: arrange(example) });
  csvBytes = null;
  app.showView('model');
}

export function applyCodesText(text) {
  parseCodes(text); // memastikan kodenya sah sebelum disimpan
  commit({ codes: text.trim() });
}

export const openSuspects = () => {
  const { raw, codes, keptCodes, import: { suspects } } = state.project;
  if (!raw) return [];
  const settled = [...parseCodes(codes), ...keptCodes];
  return suspects.filter((code) => !settled.includes(code));
};

const answerText = () => Object.entries(state.project.answers).map(([text, value]) => `${text} = ${value}`).join(', ');

export function renderDataView() {
  const { raw, codes, categories, import: notes } = state.project;
  byId('welcome').hidden = Boolean(raw);
  byId('data-check').hidden = !raw;
  if (!raw || state.view !== 'data') return;
  const rows = summarise(currentData());
  const missing = rows.reduce((sum, r) => sum + r.missing, 0);
  byId('data-summary').textContent = t(`${plural(respondents(raw), 'respondent')}, ${plural(rows.length, 'numeric column')}, ${plural(missing, 'missing value')}.`, `${respondents(raw)} responden, ${rows.length} kolom angka, ${missing} missing value.`);
  if (document.activeElement !== byId('missing-codes')) byId('missing-codes').value = codes;

  const groupNames = Object.keys(categories);
  const unused = notes.ignored.filter((c) => !groupNames.includes(c.column));
  const notice = (kind, text, ...buttons) => element('div', { className: `notice ${kind}` }, element('p', {}, text), ...(buttons.length ? [element('div', { className: 'row' }, ...buttons)] : []));
  const button = (text, run) => element('button', { type: 'button', onclick: guarded(run) }, text);
  byId('data-notices').replaceChildren(
    ...openSuspects().map((code) => notice('warn', t(`${code} appears ${plural(countCode(raw, code), 'time')}, far outside the other answers. Does it mean "no answer"?`, `${code} muncul ${countCode(raw, code)} kali, jauh di luar jawaban lain. Apakah ini berarti "tidak menjawab"?`),
      button(t('Yes, treat as missing', 'Ya, jadikan missing value'), () => applyCodesText([codes, code].filter((c) => c !== '').join('; '))),
      button(t('No, it is an answer', 'Bukan, ini jawaban'), () => commit({ keptCodes: [...state.project.keptCodes, code] })))),
    ...(notes.thousands.length ? [notice('warn', t(`Dots were read as thousands separators, so 1.500 means 1500, in: ${notes.thousands.join(', ')}. If they are decimals, save the file with decimal commas.`,
      `Titik dibaca sebagai pemisah ribuan, jadi 1.500 berarti 1500, pada: ${notes.thousands.join(', ')}. Bila itu desimal, simpan ulang file dengan desimal koma.`))] : []),
    ...(notes.open.length ? [notice('warn', t('Some questions are not used because their text answers have no numbers yet.', 'Sebagian pertanyaan belum dipakai karena jawaban teksnya belum punya angka.'),
      ...(csvBytes ? [button(t('Give the answers numbers', 'Beri angka pada jawaban'), () => askAnswers(notes.open, csvBytes, state.project.answers))] : []))] : []),
    ...(notes.coded.length && Object.keys(state.project.answers).length ? [notice('', t(
      `Text answers converted to numbers in ${plural(notes.coded.length, 'column')}: ${answerText()}.`, `Jawaban teks diubah menjadi angka di ${notes.coded.length} kolom: ${answerText()}.`))] : []),
    ...(notes.coded.length && !Object.keys(state.project.answers).length ? [notice('', t(
      `Text answers converted to numbers in ${plural(notes.coded.length, 'column')}: Strongly disagree = 1, Disagree = 2, Neutral = 3, Agree = 4, Strongly agree = 5.`,
      `Jawaban teks diubah menjadi angka di ${notes.coded.length} kolom: Sangat tidak setuju = 1, Tidak setuju = 2, Netral atau Ragu-ragu = 3, Setuju = 4, Sangat setuju = 5.`,
    ))] : []),
    ...(groupNames.length ? [notice('', t(`Can be used to compare groups: ${groupNames.join(', ')}. Choose the groups in the Model step.`, `Dapat dipakai untuk membandingkan kelompok: ${groupNames.join(', ')}. Pilih kelompoknya di tahap Model.`))] : []),
    ...(unused.length ? [element('details', { className: 'notice', open: unused.length < 12 },
      element('summary', {}, t(`Not used because of text values: ${plural(unused.length, 'column')}`, `${unused.length} kolom tidak dipakai karena berisi teks`)),
      element('ul', {}, ...unused.map((c) => element('li', {}, t(`${c.column}: row ${c.row} contains "${c.example}"`, `${c.column}: baris ${c.row} berisi "${c.example}"`)))),
      element('p', { className: 'muted' }, t('If a column should be numeric, fix that cell in the original file and choose Replace data.', 'Bila seharusnya angka, perbaiki sel itu di file asal, lalu pilih Ganti data.')))] : []),
  );
  const cell = (value, isNumber) => element('td', { className: isNumber ? 'number' : '' }, value);
  byId('data-table').replaceChildren(element('table', {},
    element('thead', {}, element('tr', {}, ...[t('Code', 'Kode'), t('Column', 'Kolom'), 'Mean', 'Min', 'Max', 'Missing'].map((text, k) => element('th', { scope: 'col', className: k > 1 ? 'number' : '' }, text)))),
    element('tbody', {}, ...rows.map((r) => element('tr', {}, cell(label(r.name)), cell(r.name), cell(formatNumber(r.mean, 2), true),
      cell(formatNumber(r.min, Number.isInteger(r.min) ? 0 : 2), true), cell(formatNumber(r.max, Number.isInteger(r.max) ? 0 : 2), true), cell(String(r.missing), true))))));
}

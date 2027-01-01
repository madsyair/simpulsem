// Menu Siapkan data: daftar alat, dialog dengan pratinjau sebelum dan sesudah,
// hasil pemeriksaan, dan unduhan. Alatnya sendiri ada di prepare/.
import { checkData } from './checks.js';
import { addDataStep, rowsChanged } from './data-edit.js';
import { addStep, codebook, tableRows } from './dataset.js';
import { goToCell } from './data-view.js';
import { byId, download, element, guarded } from './dom.js';
import { addZone } from './drag.js';
import { workbook } from './readers/excel.js';
import { dataFiles } from './files.js';
import { decimal, plural, t } from './language.js';
import { parseCodes } from './data.js';
import { quote, vector } from './prepare/rcode.js';
import { menuTools, toolOf } from './prepare/registry.js';
import { idMaker, identityColumns, preparationCode, replay } from './prepare/replay.js';
import { parseCell, roleOf, textOf } from './prepare/table.js';
import { fileName, saveData, sharedDataset } from './project.js';
import { csvText, findingElement } from './report.js';
import { hasSeenResults, prepared, state } from './state.js';
import { zip } from './zip.js';

const PREVIEW_ROWS = 6;
const shown = (value) => (typeof value === 'number' ? decimal(textOf(value)) : value);
let form = null; // { tool, fields, values, touched }

// ---- Menu ----
let chooseMerge = () => {}; // diisi main.js: membuka pemilih file
export const connectMerge = (choose) => { chooseMerge = choose; };
const groupText = (group) => ({ columns: t('Columns', 'Kolom'), rows: t('Respondents', 'Responden') })[group];
const lacksColumns = (tool, table) => tool.fields(table).some((f) => f.columns && !f.columns.length);

export function renderMenu() {
  if (!state.project.dataset) return;
  const { table } = prepared();
  const item = (text, run, isOff, key = '') => element('button', { type: 'button', 'data-tool': key, disabled: Boolean(isOff), title: isOff ? t('This data has no column for this tool.', 'Data ini tidak punya kolom untuk alat ini.') : '', onclick: guarded(() => { byId('prepare-menu').open = false; return run(); }) }, text);
  const section = (title, ...items) => element('div', {}, element('h3', {}, title), ...items);
  const identity = identityColumns(state.project.dataset, parseCodes(state.project.codes)).size > 0;
  byId('prepare-list').replaceChildren(
    section(t('Check', 'Periksa'), item(t('Check everything', 'Periksa semuanya'), showChecks)),
    ...['columns', 'rows'].map((group) => section(groupText(group), ...menuTools.filter((tool) => tool.group === group).map((tool) => item(tool.title(), () => openTool(tool.key), lacksColumns(tool, table), tool.key)))),
    section(t('Merge files', 'Gabung file'), item(t('Add respondents from a file', 'Tambah responden dari file'), () => chooseMerge('rows')), item(t('Add columns from a file', 'Tambah kolom dari file'), () => chooseMerge('columns'))),
    section(t('Save', 'Simpan'),
      item(t('Data for SimpulSEM (.simpuldata)', 'Data untuk SimpulSEM (.simpuldata)'), () => saveData(false)),
      ...(identity ? [item(t('… including identity columns', '… beserta kolom identitas'), () => saveData(true))] : []),
      item(t('Excel with codebook', 'Excel beserta codebook'), saveExcel), item('CSV', saveCsv), item(t('R script of the preparation', 'R script persiapan data'), saveScript)),
  );
}

// ---- Kolom dari Isi data dapat dilepas di atas sebuah alat ----
const fieldFor = (key, id) => toolOf(key).fields(prepared().table).find((f) => ['column', 'columns'].includes(f.type) && f.columns.some((c) => c.id === id));
addZone({ // menunjuk menunya membuka daftar alat
  nodes: ({ kind }) => (kind === 'column' ? [byId('prepare-menu').firstElementChild] : []),
  accepts: () => t('Choose a tool in the list', 'Pilih alat di daftar'),
  over: () => { if (!byId('prepare-menu').open) { byId('prepare-menu').open = true; renderMenu(); } },
  drop: () => {},
});
addZone({
  nodes: ({ kind }) => (kind === 'column' && byId('prepare-menu').open ? [...byId('prepare-list').querySelectorAll('[data-tool]:not([data-tool=""], :disabled)')] : []),
  accepts: ({ id }, node) => (fieldFor(node.dataset.tool, id) ? true : t('This tool cannot use this column.', 'Alat ini tidak dapat memakai kolom ini.')),
  drop: guarded(({ id }, node) => {
    const field = fieldFor(node.dataset.tool, id);
    byId('prepare-menu').open = false;
    openTool(node.dataset.tool, { [field.key]: field.type === 'column' ? id : [id] });
  }),
});

// ---- Unduhan: selalu tanpa kolom identitas ----
const sharedTable = () => replay(sharedDataset(false), parseCodes(state.project.codes)).table;
async function saveExcel() {
  const table = sharedTable();
  download(fileName('xlsx', t('-prepared', '-siap')), await workbook({ Data: tableRows(table), Codebook: codebook(table) }));
}
const saveCsv = () => download(fileName('csv', t('-prepared', '-siap')), `\ufeff${csvText(tableRows(sharedTable()))}`, 'text/csv');
async function saveScript() {
  const shared = sharedDataset(false);
  const code = preparationCode(shared, parseCodes(state.project.codes), quote, vector);
  download(fileName('zip', t('-preparation', '-persiapan')), await zip({ ...dataFiles(shared, parseCodes(state.project.codes)), 'preparation.R': `${t('# Repeats the data preparation from the original data in data.csv.', '# Mengulang persiapan data dari data asli di data.csv.')}\nlibrary(simpulsem)\n\n${code}\n` }));
}

// ---- Pemeriksaan ----
export function showChecks() {
  const findings = checkData(prepared().table);
  const close = () => byId('checks-dialog').close();
  const toNumber = (id) => { close(); addDataStep('variable', { columns: [id], changes: { type: 'number' } }, { message: t('Changed to Number.', 'Diubah menjadi Angka.') }); };
  const act = (finding) => [
    ...(finding.cell ? [element('button', { type: 'button', onclick: guarded(() => { close(); goToCell(finding.cell); }) }, t('Go to the cell', 'Buka selnya'))] : []),
    ...(finding.number ? [element('button', { type: 'button', onclick: guarded(() => toNumber(finding.number)) }, t('Change to Number', 'Ubah menjadi Angka'))] : []),
    ...(finding.tool ? [element('button', { type: 'button', onclick: guarded(() => { close(); openTool(finding.tool, finding.values); }) }, toolOf(finding.tool).title())] : []),
  ];
  byId('checks-list').replaceChildren(...findings.map((finding) => {
    const node = findingElement({ ...finding, table: null });
    node.lastChild.append(element('div', { className: 'row' }, ...act(finding)));
    return node;
  }));
  byId('checks-none').hidden = findings.length > 0;
  byId('checks-dialog').showModal();
}

// ---- Dialog alat ----
const valueOf = (field, values) => (typeof field.initial === 'function' ? field.initial(values) : field.initial);

/** Nilai awal; yang belum disentuh pengguna mengikuti pilihan lain, misalnya nama kolom baru. */
function settle() {
  const { fields, values, touched } = form;
  for (const f of fields) {
    if (!touched.has(f.key)) {
      if (f.type === 'column') values[f.key] ??= f.columns[0].id;
      else if (f.type === 'choice') values[f.key] ??= Object.keys(f.options)[0];
      else if (f.type === 'map') values[f.key] = f.values(values[f.of]).map((v) => [v, String(v)]);
      else if (f.type === 'columns') values[f.key] ??= valueOf(f, values) ?? [];
      else values[f.key] = valueOf(f, values) ?? '';
    }
  }
}

function input(f) {
  const { values, touched } = form;
  const change = (value, redraw) => { values[f.key] = value; touched.add(f.key); settle(); if (redraw) drawFields(f.key); else refresh(f.key); drawPreview(); };
  const id = `tool-${f.key}`;
  const title = element('label', { className: 'field', htmlFor: id }, f.label);
  const option = (value, text) => element('option', { value, selected: value === values[f.key] }, text);
  if (f.type === 'column') return [title, element('select', { id, onchange: (e) => { if (fieldDepends(f.key)) form.touched.delete('map'); change(e.target.value, true); } }, ...f.columns.map((c) => option(c.id, c.name)))];
  if (f.type === 'choice') return [title, element('select', { id, onchange: (e) => change(e.target.value, true) }, ...Object.entries(f.options).map(([value, text]) => option(value, text)))];
  if (f.type === 'columns') {
    const boxes = f.columns.map((c) => element('label', {}, element('input', { type: 'checkbox', value: c.id, checked: values[f.key].includes(c.id), onchange: () => change(chosen()) }), c.name));
    const list = element('div', { className: 'ticks', role: 'group', 'aria-label': f.label, id, tabIndex: -1 }, ...boxes);
    const chosen = () => [...list.querySelectorAll('input:checked')].map((box) => box.value);
    const all = (on) => element('button', { type: 'button', onclick: () => { list.querySelectorAll('input').forEach((box) => { box.checked = on; }); change(chosen()); } }, on ? t('All', 'Semua') : t('None', 'Kosongkan'));
    return [element('div', { className: 'row' }, element('span', { className: 'field' }, f.label), all(true), all(false)), list];
  }
  if (f.type === 'map') {
    return [element('span', { className: 'field' }, f.label), element('div', { className: 'ticks map', id }, ...values[f.key].map(([from, to], k) => element('label', {}, element('span', {}, String(from)),
      element('input', { value: to, 'aria-label': `${f.label}: ${from}`, oninput: (e) => change(values[f.key].map((pair, j) => (j === k ? [from, e.target.value] : pair))) }))))];
  }
  return [title, element('input', { id, value: values[f.key], autocomplete: 'off', inputMode: f.type === 'number' ? 'decimal' : 'text', oninput: (e) => change(e.target.value) })];
}
const fieldDepends = (key) => form.fields.some((f) => f.of === key);

function drawFields(focus) {
  byId('tool-fields').replaceChildren(...form.fields.filter((f) => !f.when || f.when(form.values)).flatMap(input));
  if (focus) byId(`tool-${focus}`)?.focus();
}
/** Memperbarui isian yang mengikuti pilihan lain, tanpa mengganggu yang sedang diketik. */
function refresh(except) {
  for (const f of form.fields) {
    const field = (f.type === 'text' || f.type === 'number') && f.key !== except && byId(`tool-${f.key}`);
    if (field) field.value = form.values[f.key];
  }
}

/** Pilihan yang siap diberikan ke alat; melempar penjelasan bila belum lengkap. */
function options() {
  const { tool, fields, values } = form;
  const ready = {};
  for (const f of fields) {
    let value = values[f.key];
    if (f.type === 'number') {
      value = parseCell(value, 'number')?.value ?? null;
      if (value === null && !(f.optional && String(values[f.key]).trim() === '')) throw new Error(t(`Enter a number: ${f.label}.`, `Isi angka: ${f.label}.`));
    }
    if (f.type === 'columns' && !value.length) throw new Error(t('Tick at least one column.', 'Centang paling sedikit satu kolom.'));
    ready[f.key] = value;
  }
  return tool.build(ready, prepared().table, idMaker(state.project.dataset));
}

const stepKey = (tool) => tool.alias ?? tool.key;

function previewTable(before, after, tool, built) {
  const uses = (toolOf(stepKey(tool)).uses(built) ?? []).slice(0, 4);
  const text = (table, c, k) => { const v = table.cells[c.id][k]; return v === null ? '–' : roleOf(table, c) === 'identifier' ? '•••' : shown(v); };
  const sources = uses.map((id) => before.columns.find((c) => c.id === id)).filter(Boolean);
  const old = new Set(before.columns.map((c) => c.id));
  const added = after.columns.filter((c) => !old.has(c.id)).slice(0, 4);
  const number = element('th', { scope: 'col' }, t('Respondent', 'Responden'));
  const headOf = (list) => element('thead', {}, element('tr', {}, number, ...list.map((c) => element('th', { scope: 'col' }, c.name))));
  if (tool.effect === 'rows') {
    const kept = new Set(after.rows);
    const gone = before.rows.flatMap((row, k) => (kept.has(row) ? [] : [k])).slice(0, PREVIEW_ROWS);
    if (!gone.length) return [];
    return [element('p', { className: 'muted' }, t('First respondents to be removed:', 'Responden pertama yang akan dihapus:')), element('table', {}, headOf(sources), element('tbody', {}, ...gone.map((k) => element('tr', {}, element('td', {}, String(before.rows[k])), ...sources.map((c) => element('td', {}, text(before, c, k)))))))];
  }
  if (!added.length) return [];
  // Contoh baris yang isinya berbeda-beda, supaya setiap perubahan kode terlihat.
  const seen = new Set();
  const picks = before.rows.flatMap((_, k) => { const key = sources.map((c) => text(before, c, k)).join('\t'); if (seen.has(key) || seen.size >= PREVIEW_ROWS) return []; seen.add(key); return [k]; });
  return [element('table', {}, headOf([...sources, ...added]), element('tbody', {}, ...picks.map((k) => element('tr', {}, element('td', {}, String(before.rows[k])), ...sources.map((c) => element('td', {}, text(before, c, k))), ...added.map((c) => element('td', {}, element('b', {}, text(after, c, k))))))))];
}

/** Sebelum dan sesudah, dihitung dari data yang sebenarnya tetapi belum disimpan. */
function drawPreview() {
  const holder = byId('tool-preview');
  const apply = byId('tool-apply');
  try {
    const { tool } = form;
    const built = options();
    const { dataset, codes } = state.project;
    const before = prepared().table;
    const trial = replay(addStep(dataset, stepKey(tool), built, { late: 'trial' }), parseCodes(codes));
    if (trial.failed) throw new Error(trial.failed.message);
    const after = trial.table;
    const columns = after.columns.length - before.columns.length;
    const summary = tool.effect === 'rows' ? rowsChanged(before, after)
      : columns ? t(`${plural(columns, 'new column')} will be added at the end. The original is kept.`, `${columns} kolom baru ditambahkan di paling belakang. Kolom asalnya tetap ada.`) : toolOf(stepKey(tool)).sentence(built, before, () => false);
    if (tool.effect === 'rows' && !after.rows.length) throw new Error(t('No respondents would remain.', 'Tidak ada responden yang tersisa.'));
    holder.replaceChildren(element('p', {}, element('b', {}, summary)), ...previewTable(before, after, tool, built));
    apply.disabled = tool.effect === 'rows' && after.rows.length === before.rows.length;
  } catch (error) {
    holder.replaceChildren(element('p', { className: 'muted' }, error.message));
    apply.disabled = true;
  }
}

export function openTool(key, values = {}) {
  const tool = toolOf(key);
  const fields = tool.fields(prepared().table);
  form = { tool, fields, values: { ...values }, touched: new Set(Object.keys(values)) };
  settle();
  byId('tool-title').textContent = tool.title();
  byId('tool-hint').textContent = tool.hint();
  byId('tool-reason-field').hidden = !tool.removes;
  byId('tool-late').hidden = !(tool.removes && hasSeenResults());
  byId('tool-reason').value = '';
  drawFields();
  drawPreview();
  byId('tool-dialog').showModal();
}

function applyTool(event) {
  event.preventDefault();
  const { tool } = form;
  const reason = byId('tool-reason').value.trim();
  if (tool.removes && !reason) {
    byId('tool-reason').focus();
    throw new Error(t('Write the reason; it will appear in your report.', 'Tulis alasannya; alasan ini masuk ke laporan.'));
  }
  const built = options();
  byId('tool-dialog').close();
  addDataStep(stepKey(tool), built, { reason, message: t(`Done: ${tool.title()}.`, `Selesai: ${tool.title()}.`) });
}

export function installPrepare() {
  byId('prepare-menu').addEventListener('toggle', () => { if (byId('prepare-menu').open) renderMenu(); });
  addEventListener('pointerdown', (event) => { if (!event.target.closest?.('#prepare-menu')) byId('prepare-menu').open = false; });
  byId('prepare-menu').addEventListener('keydown', (event) => { if (event.key === 'Escape') { byId('prepare-menu').open = false; byId('prepare-menu').firstElementChild.focus(); } });
  byId('tool-form').addEventListener('submit', guarded(applyTool));
  byId('tool-cancel').addEventListener('click', () => byId('tool-dialog').close());
  // Setelah dialog ditutup fokus kembali ke menunya, bukan ke awal halaman.
  for (const id of ['tool-dialog', 'checks-dialog']) byId(id).addEventListener('close', () => { if (!document.activeElement || document.activeElement === document.body || !document.activeElement.offsetParent) byId('prepare-menu').firstElementChild.focus(); });
  byId('checks-close').addEventListener('click', () => byId('checks-dialog').close());
}

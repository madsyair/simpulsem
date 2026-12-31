// Menghubungkan data, kanvas, dan server. Semua perubahan model lewat change().
import { importCsv, keepAlive, loadExample, runAnalysis } from './api.js';
import { Canvas } from './canvas.js';
import { byId, download, element, guarded, toast } from './dom.js';
import * as edit from './model.js';
import { showResults } from './results.js';

const UNDO_LIMIT = 100;
const PROJECT_FORMAT = 1;

const state = { data: null, model: edit.emptyModel(), selection: null, results: null, undo: [], running: null };

const canvas = new Canvas(byId('board'), {
  select: (selection) => { state.selection = selection; render(); },
  connect: guarded((from, to) => change(edit.addPath(state.model, from, to))),
  remove: removeSelection,
  move: moveConstruct,
});

// ---- Perubahan keadaan ----
function change(model, previous = state.model) {
  const sameStructure = JSON.stringify(edit.structure(model)) === JSON.stringify(edit.structure(previous));
  state.undo = [...state.undo, previous].slice(-UNDO_LIMIT);
  state.model = model;
  if (!sameStructure) clearResults();
  render();
}

function clearResults() {
  state.results = null;
  byId('tab-results').disabled = true;
}

function undo() {
  const previous = state.undo.pop();
  if (!previous) return;
  state.model = previous;
  state.selection = null;
  clearResults();
  render();
}

function moveConstruct(name, position, finished, origin) {
  const moved = edit.updateConstruct(state.model, name, position);
  if (finished) {
    change(moved, edit.updateConstruct(state.model, name, origin));
  } else {
    state.model = moved;
    render();
  }
}

function removeSelection(selection) {
  state.selection = null;
  change(selection.type === 'path'
    ? edit.removePath(state.model, selection.from, selection.to)
    : edit.removeConstruct(state.model, selection.name));
}

function setData(data, model = edit.emptyModel()) {
  Object.assign(state, { data, model, selection: null, undo: [] });
  clearResults();
  render();
  canvas.fit();
}

// ---- Tampilan ----
function render() {
  canvas.render(state.model, state.selection, state.results);
  renderData();
  renderEditor();
  byId('undo').disabled = !state.undo.length;
  const problem = state.data ? edit.problem(state.model) : 'Buka data CSV atau pakai data contoh untuk mulai.';
  byId('canvas-hint').textContent = problem ?? (state.results ? '' : 'Model siap dihitung.');
  byId('run').disabled = Boolean(problem || state.running);
}

function renderData() {
  byId('indicator-section').hidden = !state.data;
  if (!state.data) return;
  const columns = Object.keys(state.data);
  byId('data-summary').textContent = `${state.data[columns[0]].length} responden, ${columns.length} kolom angka.`;
  const checked = new Set(checkedIndicators());
  const owner = new Map(state.model.constructs.flatMap((c) => c.indicators.map((i) => [i, c.name])));
  byId('indicator-list').replaceChildren(...columns.map((name) => (owner.has(name)
    ? element('label', { className: 'used' }, `${name} · ${owner.get(name)}`)
    : element('label', {}, element('input', { type: 'checkbox', value: name, checked: checked.has(name), onchange: updateCreateButton }), name))));
  updateCreateButton();
}

const checkedIndicators = () => [...byId('indicator-list').querySelectorAll('input:checked')].map((box) => box.value);

function updateCreateButton() {
  byId('create-construct').disabled = !checkedIndicators().length;
}

function renderEditor() {
  const box = byId('editor');
  const { selection } = state;
  if (selection?.type === 'construct') return box.replaceChildren(...constructEditor(edit.findConstruct(state.model, selection.name)));
  if (selection?.type === 'path') {
    return box.replaceChildren(element('h2', {}, 'Jalur'), element('p', {}, `${selection.from} → ${selection.to}`),
      element('button', { type: 'button', className: 'danger', onclick: () => removeSelection(selection) }, 'Hapus jalur'));
  }
  return box.replaceChildren(element('h2', {}, 'Konstruk'), element('p', { className: 'hint' }, 'Klik konstruk atau panah di kanvas untuk mengubahnya.'));
}

function constructEditor(construct) {
  const { name } = construct;
  const rename = guarded((event) => {
    const newName = event.target.value.trim();
    if (newName === name) return;
    const model = edit.renameConstruct(state.model, name, newName);
    state.selection = { type: 'construct', name: newName };
    change(model);
  });
  const option = (value, label, selected) => element('option', { value, selected }, label);
  const targets = state.model.constructs.filter((c) => c.name !== name).map((c) => c.name);
  const connect = guarded((event) => change(edit.addPath(state.model, name, event.target.value)));
  const removeIndicator = (indicator) => change(edit.updateConstruct(state.model, name, { indicators: construct.indicators.filter((i) => i !== indicator) }));
  const free = Object.keys(state.data).filter((i) => !edit.usedIndicators(state.model).has(i));
  const addIndicator = (event) => change(edit.updateConstruct(state.model, name, { indicators: [...construct.indicators, event.target.value] }));
  return [
    element('h2', {}, 'Konstruk'),
    element('label', { className: 'field' }, 'Nama', element('input', { value: name, onchange: rename })),
    element('label', { className: 'field' }, 'Jenis pengukuran', element('select', {
      onchange: (event) => change(edit.updateConstruct(state.model, name, { mode: event.target.value })),
    }, option('reflective', 'Reflektif: butir adalah gejala', construct.mode === 'reflective'),
    option('formative', 'Formatif: butir adalah penyusun', construct.mode === 'formative'))),
    targets.length ? element('label', { className: 'field' }, 'Tambah jalur ke', element('select', { onchange: connect },
      option('', 'Pilih konstruk tujuan', true), ...targets.map((t) => option(t, t, false)))) : '',
    element('p', { className: 'field' }, 'Indikator'),
    ...construct.indicators.map((i) => element('div', { className: 'row' }, element('span', {}, i),
      element('button', { type: 'button', 'aria-label': `Lepas ${i}`, onclick: () => removeIndicator(i) }, 'Lepas'))),
    free.length ? element('label', { className: 'field' }, 'Tambah indikator', element('select', { onchange: addIndicator },
      option('', 'Pilih indikator', true), ...free.map((i) => option(i, i, false)))) : '',
    element('button', { type: 'button', className: 'danger', onclick: () => removeSelection({ type: 'construct', name }) }, 'Hapus konstruk'),
  ];
}

function showView(view) {
  const results = view === 'results';
  byId('view-model').hidden = results;
  byId('view-results').hidden = !results;
  byId('tab-model').setAttribute('aria-pressed', String(!results));
  byId('tab-results').setAttribute('aria-pressed', String(results));
}

// ---- Tindakan ----
async function openCsv(file) {
  const { data, ignored } = await importCsv(file, byId('missing-codes').value);
  setData(data);
  if (ignored.length) toast(`Kolom bukan angka tidak dimuat: ${ignored.join(', ')}.`);
}

function createConstruct() {
  const count = state.model.constructs.length;
  const position = { x: (count % 3) * 300, y: Math.floor(count / 3) * 210 };
  const model = edit.addConstruct(state.model, checkedIndicators(), position);
  state.selection = { type: 'construct', name: model.constructs.at(-1).name };
  change(model);
  canvas.fit();
  const nameField = byId('editor').querySelector('input');
  nameField.focus();
  nameField.select();
}

function createAutomatically() {
  const used = edit.usedIndicators(state.model);
  const model = edit.constructsFromPrefixes(state.model, Object.keys(state.data).filter((i) => !used.has(i)));
  if (model === state.model) throw new Error('Tidak ada kelompok nama seperti KUA1, KUA2. Buat konstruk dengan mencentang indikator.');
  change(edit.arrange(model));
  canvas.fit();
}

const readSettings = () => ({
  scheme: byId('scheme').value,
  consistent: byId('consistent').value === 'true',
  missing: byId('missing').value,
  bootstrap: Number(byId('bootstrap').value),
  level: Number(byId('level').value),
  seed: Number(byId('seed').value),
});

async function run() {
  const controller = new AbortController();
  state.running = controller;
  byId('progress').hidden = false;
  render();
  const { model } = state;
  try {
    const columns = [...edit.usedIndicators(model)];
    const data = Object.fromEntries(columns.map((c) => [c, state.data[c]]));
    const result = await runAnalysis({ data, model: edit.structure(model), settings: readSettings() }, showProgress, controller.signal);
    if (!result) return;
    if (JSON.stringify(edit.structure(model)) !== JSON.stringify(edit.structure(state.model))) {
      toast('Model berubah selama perhitungan, jadi hasilnya tidak ditampilkan. Tekan Hitung lagi.');
      return;
    }
    state.results = result;
    byId('tab-results').disabled = false;
    showResults(byId('view-results'), result, () => canvas.toSvgText());
    render();
    showView('results');
  } finally {
    state.running = null;
    byId('progress').hidden = true;
    render();
  }
}

function showProgress({ status, progress, ahead }) {
  byId('progress').querySelector('progress').value = progress?.share ?? 0;
  byId('progress-text').textContent = status === 'waiting' ? `Menunggu giliran; ${ahead} analisis di depan Anda.` : `${progress.stage}…`;
}

function saveProject() {
  if (!state.data) throw new Error('Belum ada data untuk disimpan.');
  download('proyek.jalurpls.json', JSON.stringify({ format: PROJECT_FORMAT, data: state.data, model: state.model }), 'application/json');
}

async function openProject(file) {
  let project;
  try { project = JSON.parse(await file.text()); } catch { project = null; }
  if (project?.format !== PROJECT_FORMAT || !project.data || !Array.isArray(project.model?.constructs)) {
    throw new Error('Berkas ini bukan proyek JalurPLS.');
  }
  setData(project.data, project.model);
}

const fileInput = (id, handler) => byId(id).addEventListener('change', guarded(async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) await handler(file);
}));

const onClick = (id, action) => byId(id).addEventListener('click', guarded(action));

onClick('load-csv', () => byId('csv-input').click());
onClick('open-project', () => byId('project-input').click());
onClick('load-example', async () => { const example = await loadExample(); setData(example.data, edit.arrange(example.model)); });
onClick('save-project', saveProject);
onClick('create-construct', createConstruct);
onClick('create-auto', createAutomatically);
onClick('undo', undo);
onClick('arrange', () => { change(edit.arrange(state.model)); canvas.fit(); });
onClick('fit', () => canvas.fit());
onClick('save-image', () => download('model.svg', canvas.toSvgText(), 'image/svg+xml'));
onClick('run', run);
onClick('cancel', () => state.running?.abort());
onClick('tab-model', () => showView('model'));
onClick('tab-results', () => showView('results'));
onClick('help', () => byId('help-dialog').showModal());
onClick('help-close', () => byId('help-dialog').close());
fileInput('csv-input', openCsv);
fileInput('project-input', openProject);
addEventListener('keydown', (event) => {
  const typing = event.target.closest?.('input, select');
  if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !typing) { event.preventDefault(); undo(); }
});

keepAlive();
render();

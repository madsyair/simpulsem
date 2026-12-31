// Menghubungkan data, model, kanvas, mesin, dan hasil. Semua perubahan yang
// bisa diurungkan lewat commit().
import { Canvas, sameTarget } from './canvas.js';
import { applyCodes, countCode, isData, parseCodes, respondents, shortName, summarise } from './data.js';
import { byId, download, element, guarded, toast } from './dom.js';
import * as engine from './engine.js';
import { formatNumber, formatP } from './format.js';
import { arrange } from './layout.js';
import * as edit from './model.js';
import { showResults } from './results.js';
import * as store from './store.js';

const UNDO_LIMIT = 100;
const PROJECT_FORMAT = 1;
const AUTOSAVE_DELAY = 1000;
const DEFAULT_SETTINGS = { scheme: 'path', consistent: false, missing: 'mean', bootstrap: 5000, level: 0.95, seed: 123 };
const PATH_LABELS = { estimate: 'Koefisien', both: 'Koefisien (nilai p)', t: 't', f2: 'f²', none: 'Tanpa angka' };
const CONSTRUCT_LABELS = { r2: 'R²', ave: 'AVE', rho_c: 'rho_C', none: 'Tanpa angka' };

// raw: data asli dari berkas; import: catatan pembacaan berkas.
const blankProject = () => ({ raw: null, codes: '', keptCodes: [], import: { ignored: [], coded: [], suspects: [] }, model: edit.emptyModel() });
const state = {
  project: blankProject(), settings: { ...DEFAULT_SETTINGS }, view: 'data', selection: null, highlight: null, undo: [],
  snapshot: null, running: null, checked: new Set(), pathLabel: 'estimate', constructLabel: 'r2', unsaved: false,
};

let dataCache = {};
/** Data setelah kode kosong diterapkan. */
function currentData() {
  const { raw, codes } = state.project;
  if (!raw) return null;
  if (dataCache.raw !== raw || dataCache.codes !== codes) dataCache = { raw, codes, data: applyCodes(raw, parseCodes(codes)) };
  return dataCache.data;
}
const label = (name) => (state.project.raw ? shortName(state.project.raw, name) : name);
const model = () => state.project.model;

const canvas = new Canvas(byId('board'), {
  select: (selection) => { state.selection = selection; render(); },
  preview: (name, position) => { state.project = { ...state.project, model: edit.updateConstruct(model(), name, position) }; renderCanvas(); },
  move: (name, position, origin) => {
    const before = { ...state.project, model: edit.updateConstruct(model(), name, origin) };
    commit({ model: edit.updateConstruct(model(), name, position) }, before);
  },
  connect: guarded((from, to) => changeModel(edit.addPath(model(), from, to))),
  connecting: () => renderHint(),
  reason: (from, to) => edit.pathProblem(model(), from, to),
  open: (target) => { state.selection = target; render(); byId('toolbar').querySelector('input')?.select(); },
  remove: removeTarget,
  dropIndicators,
  viewChanged: placeToolbar,
});

// ---- Perubahan ----
function commit(changes, before = state.project) {
  state.undo = [...state.undo, before].slice(-UNDO_LIMIT);
  state.project = { ...state.project, ...changes };
  scheduleSave();
  render();
}

const changeModel = (next) => commit({ model: next });

function undo() {
  const previous = state.undo.pop();
  if (!previous) return;
  state.project = previous;
  state.selection = null;
  scheduleSave();
  render();
}

const undoAction = { label: 'Urungkan', run: undo };

function removeTarget(target) {
  state.selection = null;
  if (target.type === 'path') {
    changeModel(edit.removePath(model(), target.from, target.to));
    toast(`Jalur ${target.from} → ${target.to} dihapus.`, { action: undoAction });
  } else if (target.type === 'construct') {
    changeModel(edit.removeConstruct(model(), target.name));
    toast(`Konstruk ${target.name} dihapus.`, { action: undoAction });
  } else changeModel(edit.releaseIndicator(model(), target.name));
}

function dropIndicators(names, construct, position) {
  names.forEach((name) => state.checked.delete(name));
  if (construct) return changeModel(edit.assignIndicators(model(), construct, names));
  return createConstruct(names, position, 'Konstruk');
}

function createConstruct(names, position, name) {
  const next = edit.addConstruct(edit.assignIndicators(model(), null, names), names, position, name);
  state.selection = { type: 'construct', name: next.constructs.at(-1).name };
  state.checked.clear();
  changeModel(next);
  const input = byId('toolbar').querySelector('input');
  if (name === 'Konstruk') input?.select();
}

// ---- Data ----
async function openCsv(file) {
  if (file.size > 30 * 1024 ** 2) throw new Error('Berkas lebih dari 30 MB. Simpan hanya kolom yang diperlukan.');
  setGuide('Membaca berkas…');
  try {
    const { data, ignored, coded, suspects } = await engine.importCsv(new Uint8Array(await file.arrayBuffer()));
    const had = edit.usedIndicators(model()).size;
    const kept = edit.keepIndicators(model(), new Set(Object.keys(data)));
    const matches = edit.usedIndicators(kept).size;
    state.checked.clear();
    commit({ raw: data, codes: '', keptCodes: [], import: { ignored, coded, suspects }, model: matches ? kept : edit.emptyModel() });
    if (had) {
      toast(matches === had ? 'Data diganti dan model dipertahankan.'
        : matches ? `Data diganti. ${had - matches} butir tidak ada di berkas baru dan dilepas dari model.`
          : 'Data diganti. Tidak ada butir yang cocok, jadi model dikosongkan.', { action: undoAction });
    }
    showView('data');
  } finally {
    render();
  }
}

async function openExample() {
  setGuide('Menyiapkan data contoh…');
  const { data, model: example } = await engine.loadExample();
  state.undo = [];
  commit({ ...blankProject(), raw: data, model: arrange(example) });
  showView('model');
}

function applyCodesText(text) {
  parseCodes(text); // memastikan kodenya sah sebelum disimpan
  commit({ codes: text.trim() });
}

const openSuspects = () => {
  const { raw, codes, keptCodes, import: { suspects } } = state.project;
  if (!raw) return [];
  const settled = [...parseCodes(codes), ...keptCodes];
  return suspects.filter((code) => !settled.includes(code));
};

// ---- Perhitungan ----
const signature = () => ({
  data: JSON.stringify([state.project.codes, edit.usedIndicators(model()).size]) + dataId(state.project.raw),
  model: JSON.stringify(edit.structure(model())),
  pengaturan: JSON.stringify(state.settings),
});
const dataIds = new WeakMap();
const dataId = (raw) => { if (!dataIds.has(raw)) dataIds.set(raw, crypto.randomUUID()); return dataIds.get(raw); };

/** Yang berubah sejak hasil dihitung. */
function changesSince(snapshot) {
  if (!snapshot || !state.project.raw) return [];
  const now = signature();
  return Object.keys(now).filter((part) => now[part] !== snapshot.signature[part]);
}

async function calculate() {
  if (!Number.isInteger(state.settings.seed) || state.settings.seed < 0) throw new Error('Benih acak harus bilangan bulat, misalnya 123.');
  const controller = new AbortController();
  const signed = signature();
  const request = { data: currentData(), model: edit.structure(model()), settings: { ...state.settings }, codes: state.project.codes };
  state.running = { controller, text: 'Menghitung koefisien…', share: 0 };
  render();
  try {
    const started = performance.now();
    const output = await engine.analyse(request, (done, total, workers) => {
      const left = ((performance.now() - started) / 1000 / done) * (total - done);
      state.running.share = done / total;
      state.running.text = `Menguji ketepatan: ${done.toLocaleString('id-ID')} dari ${total.toLocaleString('id-ID')} sampel, sekitar ${Math.ceil(left)} detik lagi (${workers} inti).`;
      renderGuide();
    }, controller.signal);
    if (!output) return;
    state.snapshot = { output, signature: signed, labels: resultLabels(output) };
    if (!changesSince(state.snapshot).includes('model')) state.snapshot.diagram = pictureOfModel();
    state.snapshot.diagram ??= '';
  } finally {
    state.running = null;
    render();
  }
}

/** Tabel hasil sebagai peta agar kanvas mudah mengambil angkanya. */
function resultLabels(output) {
  const lookup = (key, by) => {
    const table = output.tables.find((t) => t.key === key);
    if (!table) return new Map();
    const columns = Object.fromEntries(table.keys.map((k, i) => [k, [table.values[i]].flat()]));
    return new Map([...columns[by[0]].keys()].map((row) => [by.map((k) => columns[k][row]).join('\n'),
      Object.fromEntries(table.keys.map((k) => [k, columns[k][row]]))]));
  };
  const paths = lookup('paths', ['from', 'to']);
  const r2 = lookup('r2', ['construct']);
  const reliability = lookup('reliability', ['construct']);
  const indicators = lookup('indicators', ['indicator']);
  const shown = (value) => (typeof value === 'number' ? formatNumber(value) : null);
  return {
    path(from, to) {
      const row = paths.get(`${from}\n${to}`);
      if (!row) return null;
      const text = state.pathLabel === 'both' ? `${formatNumber(row.estimate)} (${formatP(row.p)})` : shown(row[state.pathLabel]);
      return { text, uncertain: row.lower <= 0 && row.upper >= 0 };
    },
    construct(name) {
      const value = shown((state.constructLabel === 'r2' ? r2 : reliability).get(name)?.[state.constructLabel]);
      return value && `${CONSTRUCT_LABELS[state.constructLabel]} ${value}`;
    },
    indicator(name, mode) {
      const row = indicators.get(name);
      return row && formatNumber(mode === 'formative' ? row.weight : row.loading, 2);
    },
  };
}

// Ukuran SVG hanya bisa dibaca saat kanvas terlihat.
function pictureOfModel() {
  const view = byId('view-model');
  const wasHidden = view.hidden;
  if (wasHidden) Object.assign(view.style, { visibility: 'hidden', position: 'absolute' });
  view.hidden = false;
  renderCanvas();
  const picture = canvas.toSvg();
  view.hidden = wasHidden;
  view.removeAttribute('style');
  return picture;
}

// ---- Tampilan ----
function render() {
  renderDataView();
  renderModelView();
  renderGuide();
  if (state.view === 'results') renderResults();
}

function showView(view) {
  if (view !== 'data' && !state.project.raw) return toast('Buka data lebih dahulu.');
  if (view === 'results' && !state.snapshot) return toast('Belum ada hasil. Lengkapi model, lalu tekan Hitung.');
  state.view = view;
  for (const name of ['data', 'model', 'results']) byId(`view-${name}`).hidden = name !== view;
  document.querySelectorAll('.top nav button').forEach((button) => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  render();
  if (view === 'model') canvas.fit();
  return undefined;
}

function setGuide(text, action, share) {
  byId('guide-text').textContent = text;
  const button = byId('guide-action');
  button.hidden = !action;
  if (action) { button.textContent = action.label; button.onclick = guarded(action.run); }
  byId('guide-progress').hidden = share === undefined;
  byId('guide-progress').value = share ?? 0;
  byId('cancel').hidden = !state.running;
}

/** Selalu menyebut satu langkah berikutnya. */
function renderGuide() {
  if (state.running) return setGuide(state.running.text, null, state.running.share);
  if (!state.project.raw) return setGuide('Pilih berkas CSV untuk mulai, atau coba dulu dengan data contoh.');
  const [suspect] = openSuspects();
  if (suspect !== undefined) {
    return setGuide(`Apakah ${suspect} berarti "tidak menjawab"? Jawab dulu di tahap Data.`, state.view === 'data' ? null : { label: 'Buka tahap Data', run: () => showView('data') });
  }
  if (state.view === 'data') return setGuide(`Data siap: ${respondents(state.project.raw)} responden dan ${Object.keys(state.project.raw).length} butir.`, { label: 'Lanjut ke model', run: () => showView('model') });
  const problem = edit.problem(model());
  const toModel = { label: 'Buka model', run: () => showView('model') };
  if (problem) {
    if (state.view !== 'model') return setGuide(problem.message, toModel);
    return setGuide(problem.message, problem.kind === 'isolated' ? { label: 'Hubungkan', run: () => canvas.connect(problem.construct) } : null);
  }
  const changes = changesSince(state.snapshot);
  if (state.snapshot && !changes.length) {
    return state.view === 'results' ? setGuide('Baca dari atas ke bawah: pengukuran dahulu, baru hubungan antarkonstruk.', { label: 'Lihat di kanvas', run: () => showView('model') })
      : setGuide('Perhitungan selesai.', { label: 'Lihat hasil', run: () => showView('results') });
  }
  const text = state.snapshot ? 'Ada perubahan sejak perhitungan terakhir.' : `Model siap: ${model().constructs.length} konstruk dan ${model().paths.length} jalur.`;
  return setGuide(text, { label: state.snapshot ? 'Hitung ulang' : 'Hitung', run: calculate });
}

function renderDataView() {
  const { raw, codes, import: notes } = state.project;
  byId('welcome').hidden = Boolean(raw);
  byId('data-check').hidden = !raw;
  if (!raw || state.view !== 'data') return;
  const rows = summarise(currentData());
  const missing = rows.reduce((sum, r) => sum + r.missing, 0);
  byId('data-summary').textContent = `${respondents(raw)} responden, ${rows.length} butir berupa angka, ${missing} jawaban kosong.`;
  if (document.activeElement !== byId('missing-codes')) byId('missing-codes').value = codes;

  const notice = (kind, text, ...buttons) => element('div', { className: `notice ${kind}` }, element('p', {}, text), ...(buttons.length ? [element('div', { className: 'row' }, ...buttons)] : []));
  const button = (text, run) => element('button', { type: 'button', onclick: guarded(run) }, text);
  byId('data-notices').replaceChildren(
    ...openSuspects().map((code) => notice('warn', `${code} muncul ${countCode(raw, code)} kali, jauh di luar jawaban lain. Apakah ini tanda tidak menjawab?`,
      button('Ya, anggap kosong', () => applyCodesText([codes, code].filter((c) => c !== '').join('; '))),
      button('Bukan, ini jawaban', () => commit({ keptCodes: [...state.project.keptCodes, code] })))),
    ...(notes.coded.length ? [notice('', `${notes.coded.length} kolom berisi jawaban teks diubah menjadi angka: Sangat tidak setuju = 1, Tidak setuju = 2, Netral atau Ragu-ragu = 3, Setuju = 4, Sangat setuju = 5.`)] : []),
    ...(notes.ignored.length ? [element('details', { className: 'notice', open: notes.ignored.length < 4 },
      element('summary', {}, `${notes.ignored.length} kolom tidak dipakai karena berisi teks`),
      element('ul', {}, ...notes.ignored.map((c) => element('li', {}, `${c.column}: baris ${c.row} berisi "${c.example}"`))),
      element('p', { className: 'muted' }, 'Bila seharusnya angka, perbaiki sel itu di berkas asal lalu pilih Ganti data.'))] : []),
  );
  const cell = (value, isNumber) => element('td', { className: isNumber ? 'number' : '' }, value);
  byId('data-table').replaceChildren(element('table', {},
    element('thead', {}, element('tr', {}, ...['Kode', 'Butir', 'Rerata', 'Terkecil', 'Terbesar', 'Kosong'].map((t, k) => element('th', { scope: 'col', className: k > 1 ? 'number' : '' }, t)))),
    element('tbody', {}, ...rows.map((r) => element('tr', {}, cell(label(r.name)), cell(r.name), cell(formatNumber(r.mean, 2), true),
      cell(formatNumber(r.min, Number.isInteger(r.min) ? 0 : 2), true), cell(formatNumber(r.max, Number.isInteger(r.max) ? 0 : 2), true), cell(String(r.missing), true))))));
}

function renderModelView() {
  renderCanvas();
  if (!state.project.raw) return;
  const used = edit.usedIndicators(model());
  const free = Object.keys(state.project.raw).filter((name) => !used.has(name));
  state.checked = new Set([...state.checked].filter((name) => free.includes(name)));
  const list = byId('indicator-list');
  const scroll = list.scrollTop;
  const focused = document.activeElement?.closest?.('#indicator-list') ? document.activeElement.value : null;
  list.replaceChildren(...free.map((name) => indicatorItem(name)), ...(free.length ? [] : [element('p', { className: 'muted' }, 'Semua butir sudah dipakai.')]));
  list.scrollTop = scroll;
  if (focused) list.querySelector(`input[value="${CSS.escape(focused)}"]`)?.focus();
  const groups = edit.prefixGroups(free);
  byId('group-offer').replaceChildren(...(groups.size > 1 ? [element('p', { className: 'muted' }, `Ditemukan ${groups.size} kelompok nama: ${[...groups.keys()].join(', ')}.`),
    element('button', { type: 'button', id: 'create-auto', onclick: createFromGroups }, `Buat ${groups.size} konstruk`)] : []));
  renderCreateButton();
  renderPathForm();
  byId('undo').disabled = !state.undo.length;
  const stale = changesSince(state.snapshot).includes('model');
  byId('result-labels').hidden = !state.snapshot || stale;
  renderHint();
}

function indicatorItem(name) {
  const short = label(name);
  const box = element('input', { type: 'checkbox', value: name, checked: state.checked.has(name), onchange: (event) => {
    if (event.target.checked) state.checked.add(name); else state.checked.delete(name);
    renderCreateButton();
  } });
  const item = element('label', {}, box, ...(short === name ? [name] : [element('b', {}, short), name]));
  item.addEventListener('pointerdown', (event) => {
    if (event.button === 0) canvas.carry(event, state.checked.has(name) ? [...state.checked] : [name]);
  });
  return item;
}

function renderCreateButton() {
  const count = state.checked.size;
  byId('create-construct').disabled = !count;
  byId('create-construct').textContent = count ? `Buat konstruk (${count} butir)` : 'Buat konstruk';
}

function renderPathForm() {
  const { constructs, paths } = model();
  byId('path-list').replaceChildren(...paths.map(([from, to]) => element('li', {}, `${from} → ${to}`,
    element('button', { type: 'button', 'aria-label': `Hapus jalur ${from} ke ${to}`, onclick: () => removeTarget({ type: 'path', from, to }) }, 'Hapus'))));
  for (const id of ['path-from', 'path-to']) {
    const select = byId(id);
    const chosen = select.value;
    select.replaceChildren(...constructs.map((c) => element('option', { value: c.name, selected: c.name === chosen }, c.name)));
    if (id === 'path-to' && !chosen && constructs.length > 1) select.value = constructs[1].name;
  }
  byId('path-form').hidden = constructs.length < 2;
}

function renderCanvas() {
  if (byId('view-model').hidden) return;
  const fresh = state.snapshot && !changesSince(state.snapshot).includes('model');
  canvas.render({
    model: model(), selection: state.selection, highlight: state.highlight, label, editable: true,
    showIndicators: byId('show-indicators').checked, labels: fresh ? state.snapshot.labels : null,
  });
  renderToolbar();
}

function renderHint() {
  byId('canvas-hint').textContent = canvas.connecting ? `Klik konstruk tujuan untuk jalur dari ${canvas.connecting}. Esc membatalkan.`
    : model().constructs.length ? '' : 'Seret butir dari daftar di kiri ke sini untuk membuat konstruk.';
}

// ---- Bilah kecil di atas objek terpilih ----
let toolbarFor = null;
function renderToolbar() {
  const bar = byId('toolbar');
  const { selection } = state;
  const exists = selection && (selection.type === 'path' ? model().paths.some((p) => p[0] === selection.from && p[1] === selection.to)
    : selection.type === 'construct' ? edit.findConstruct(model(), selection.name) : edit.usedIndicators(model()).has(selection.name));
  bar.hidden = !exists;
  if (!exists) { toolbarFor = null; return; }
  const key = JSON.stringify([selection, selection.type === 'construct' && exists.mode]);
  if (key !== toolbarFor) { bar.replaceChildren(...toolbarContent(selection, exists)); toolbarFor = key; }
  placeToolbar();
}

function toolbarContent(selection, construct) {
  const button = (text, run, extra = {}) => element('button', { type: 'button', onclick: guarded(run), ...extra }, text);
  const remove = button(selection.type === 'indicator' ? 'Lepas dari konstruk' : 'Hapus', () => removeTarget(selection));
  if (selection.type === 'path') {
    const reverse = () => { changeModel(edit.reversePath(model(), selection.from, selection.to)); state.selection = { type: 'path', from: selection.to, to: selection.from }; render(); };
    return [button('Balik arah', reverse), remove];
  }
  if (selection.type === 'indicator') return [element('span', {}, selection.name), remove];
  const input = element('input', { value: construct.name, maxLength: 60, 'aria-label': 'Nama konstruk' });
  const rename = guarded(async () => {
    await pointerReleased();
    if (input.value.trim() === construct.name || !edit.findConstruct(model(), construct.name)) return;
    try {
      const next = edit.renameConstruct(model(), construct.name, input.value);
      if (sameTarget(state.selection, selection)) state.selection = { type: 'construct', name: input.value.trim() };
      changeModel(next);
    } catch (error) { input.value = construct.name; throw error; }
  });
  input.addEventListener('change', rename);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { input.blur(); canvas.focusTarget(state.selection); }
    if (event.key === 'Escape') { input.value = construct.name; input.blur(); }
  });
  const mode = (value, text) => button(text, () => changeModel(edit.updateConstruct(model(), construct.name, { mode: value })), { 'aria-pressed': String(construct.mode === value) });
  return [input, mode('reflective', 'Reflektif'), mode('formative', 'Formatif'), button('Tarik jalur', () => canvas.connect(construct.name)), remove];
}

function placeToolbar() {
  const bar = byId('toolbar');
  if (bar.hidden || !state.selection || byId('view-model').hidden) return;
  const box = canvas.screenBox(state.selection);
  const area = byId('board').getBoundingClientRect();
  if (!box) return;
  const above = box.top - bar.offsetHeight - 14;
  bar.style.left = `${Math.max(area.left + 6, Math.min((box.left + box.right - bar.offsetWidth) / 2, innerWidth - bar.offsetWidth - 6))}px`;
  bar.style.top = `${above > area.top + 48 ? above : Math.min(box.bottom + 14, innerHeight - bar.offsetHeight - 6)}px`;
}

// Mengganti isi bilah saat tetikus masih ditekan akan membatalkan kliknya.
let pointerDown = false;
addEventListener('pointerdown', () => { pointerDown = true; }, true);
addEventListener('pointerup', () => { pointerDown = false; }, true);
const pointerReleased = () => (pointerDown
  ? new Promise((resolve) => { addEventListener('pointerup', () => setTimeout(resolve), { once: true }); }) : Promise.resolve());

let renderedResults = null;
function renderResults() {
  const changes = changesSince(state.snapshot);
  const key = `${changes}`;
  if (renderedResults?.snapshot === state.snapshot && renderedResults.key === key) return;
  renderedResults = { snapshot: state.snapshot, key };
  showResults(byId('view-results'), { ...state.snapshot, changes }, {
    recalculate: guarded(calculate),
    showPath: (from, to) => { state.selection = { type: 'path', from, to }; showView('model'); canvas.focusTarget(state.selection); },
  });
}

// ---- Model: tindakan ----
function nextPosition() {
  const bottom = Math.max(-140, ...model().constructs.map((c) => c.y));
  return { x: 0, y: bottom + 140 };
}

function createFromForm(event) {
  event.preventDefault();
  const name = byId('construct-name').value.trim();
  if (!name) { byId('construct-name').focus(); throw new Error('Isi nama konstruk, misalnya Kepuasan.'); }
  if (edit.findConstruct(model(), name)) throw new Error(`Nama "${name}" sudah dipakai.`);
  createConstruct([...state.checked], nextPosition(), name);
  byId('construct-name').value = '';
  canvas.fit();
}

function createFromGroups() {
  const used = edit.usedIndicators(model());
  changeModel(arrange(edit.constructsFromPrefixes(model(), Object.keys(state.project.raw).filter((i) => !used.has(i)))));
  canvas.fit();
}

function tidy() {
  changeModel(arrange(model(), byId('show-indicators').checked));
  canvas.fit();
}

// ---- Pengaturan ----
const settingControls = ['scheme', 'consistent', 'missing', 'bootstrap', 'level', 'seed'];
function writeSettings() {
  for (const id of settingControls) byId(id).value = String(state.settings[id]);
}
function readSettings() {
  const number = (id) => (byId(id).value === '' ? NaN : Number(byId(id).value));
  state.settings = {
    scheme: byId('scheme').value, consistent: byId('consistent').value === 'true', missing: byId('missing').value,
    bootstrap: number('bootstrap'), level: number('level'), seed: number('seed'),
  };
  scheduleSave();
  render();
}

function validSettings(settings) {
  const allowed = (id) => id === 'seed' || [...byId(id).options].some((o) => o.value === String(settings?.[id]));
  const seedOk = Number.isInteger(settings?.seed) && settings.seed >= 0;
  return seedOk && settingControls.every(allowed) ? Object.fromEntries(settingControls.map((id) => [id, settings[id]])) : { ...DEFAULT_SETTINGS };
}

// ---- Proyek ----
const serialise = () => ({ format: PROJECT_FORMAT, ...state.project, settings: state.settings });

function restore(project) {
  const cleanModel = isData(project?.raw) && edit.validModel(project.model, project.raw);
  if (project?.format !== PROJECT_FORMAT || !cleanModel) throw new Error('Berkas ini bukan proyek SimpulSEM atau isinya rusak.');
  const list = (value) => (Array.isArray(value) ? value : []);
  const codes = typeof project.codes === 'string' ? project.codes : '';
  parseCodes(codes);
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  state.settings = validSettings(project.settings);
  writeSettings();
  state.project = {
    raw: project.raw, codes, keptCodes: list(project.keptCodes), model: cleanModel,
    import: { ignored: list(project.import?.ignored), coded: list(project.import?.coded), suspects: list(project.import?.suspects) },
  };
  showView(cleanModel.constructs.length ? 'model' : 'data');
}

let saveTimer;
function scheduleSave() {
  state.unsaved = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      if (state.project.raw) await store.saveProject(serialise()); else await store.deleteProject();
      state.unsaved = false;
      byId('saved').textContent = state.project.raw ? 'Tersimpan di peramban ini' : '';
    } catch (error) {
      console.warn(error);
      byId('saved').textContent = 'Tidak tersimpan otomatis';
    }
  }, AUTOSAVE_DELAY);
}

function newProject() {
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  const before = state.project;
  commit(blankProject());
  state.undo = [];
  showView('data');
  toast('Pekerjaan dihapus dari komputer ini.', { action: { label: 'Urungkan', run: () => { state.project = before; scheduleSave(); render(); } } });
}

function saveToFile() {
  if (!state.project.raw) throw new Error('Belum ada yang disimpan.');
  download('proyek.simpulsem.json', JSON.stringify(serialise()), 'application/json');
}

async function openProjectFile(file) {
  let project;
  try { project = JSON.parse(await file.text()); } catch { project = null; }
  restore(project);
  scheduleSave();
}

// ---- Pemasangan ----
const onClick = (id, action) => byId(id).addEventListener('click', guarded(action));
const onFile = (id, action) => byId(id).addEventListener('change', guarded(async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) await action(file);
}));

function fillOptions(id, options, key) {
  byId(id).replaceChildren(...Object.entries(options).map(([value, text]) => element('option', { value }, text)));
  byId(id).addEventListener('change', (event) => { state[key] = event.target.value; renderCanvas(); });
}

function install() {
  document.querySelectorAll('.top nav button').forEach((button) => button.addEventListener('click', () => showView(button.dataset.view)));
  document.querySelectorAll('.choose-csv').forEach((button) => button.addEventListener('click', () => byId('csv-input').click()));
  onFile('csv-input', openCsv);
  onFile('project-input', openProjectFile);
  onClick('load-example', openExample);
  onClick('new-project', newProject);
  onClick('open-project', () => byId('project-input').click());
  onClick('save-project', saveToFile);
  onClick('undo', undo);
  onClick('arrange', tidy);
  onClick('fit', () => canvas.fit());
  onClick('zoom-in', () => canvas.zoomAt(1.25));
  onClick('zoom-out', () => canvas.zoomAt(0.8));
  onClick('save-image', () => download('model.svg', canvas.toSvg(), 'image/svg+xml'));
  onClick('cancel', () => { state.running?.controller.abort(); state.running.text = 'Membatalkan…'; renderGuide(); });
  onClick('help', () => byId('help-dialog').showModal());
  onClick('help-close', () => byId('help-dialog').close());
  byId('show-indicators').addEventListener('change', () => { renderCanvas(); canvas.fit(); });
  byId('construct-form').addEventListener('submit', guarded(createFromForm));
  byId('path-form').addEventListener('submit', guarded((event) => { event.preventDefault(); changeModel(edit.addPath(model(), byId('path-from').value, byId('path-to').value)); }));
  byId('codes-form').addEventListener('submit', (event) => {
    event.preventDefault();
    byId('codes-error').textContent = '';
    try { applyCodesText(byId('missing-codes').value); } catch (error) { byId('codes-error').textContent = error.message; }
  });
  settingControls.forEach((id) => byId(id).addEventListener('change', readSettings));
  fillOptions('label-path', PATH_LABELS, 'pathLabel');
  fillOptions('label-construct', CONSTRUCT_LABELS, 'constructLabel');

  addEventListener('resize', placeToolbar);
  addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.target.closest?.('input, select')) { event.preventDefault(); undo(); }
    if (event.key === 'Escape' && canvas.connecting) canvas.connect(null);
  });
  addEventListener('dragover', (event) => { event.preventDefault(); document.body.classList.add('dropping'); });
  addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', guarded(async (event) => {
    event.preventDefault();
    document.body.classList.remove('dropping');
    const [file] = event.dataTransfer.files;
    if (file) await (file.name.endsWith('.json') ? openProjectFile(file) : openCsv(file));
  }));
  // Hanya mengingatkan bila perubahan terakhir belum sempat disimpan.
  addEventListener('beforeunload', (event) => { if (state.unsaved && state.project.raw) event.preventDefault(); });
}

async function begin() {
  install();
  writeSettings();
  render();
  engine.start().catch((error) => { console.warn(error); toast('Mesin R gagal dimuat. Muat ulang halaman; peramban harus mendukung WebAssembly.', { isError: true }); });
  const saved = await store.loadProject().catch(() => null);
  if (saved && !state.project.raw) {
    try { restore(saved); toast('Melanjutkan pekerjaan terakhir.', { action: { label: 'Mulai baru', run: newProject } }); } catch (error) { console.warn(error); }
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.warn);
}
begin();

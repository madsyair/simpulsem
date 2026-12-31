// Menghubungkan data, model, kanvas, mesin, dan hasil. Semua perubahan yang
// bisa diurungkan lewat commit().
import { Canvas, sameTarget } from './canvas.js';
import { applyCodes, countCode, isData, parseCodes, respondents, shortName, summarise } from './data.js';
import { byId, clearError, download, element, guarded, toast } from './dom.js';
import * as engine from './engine.js';
import { formatCount, formatNumber, formatP } from './format.js';
import { currentLanguage, plural, setLanguage, t, translatePage } from './language.js';
import { arrange, bottomOf } from './layout.js';
import * as edit from './model.js';
import { dashedNote } from './report.js';
import { showResults } from './results.js';
import * as store from './store.js';

const UNDO_LIMIT = 100;
const PROJECT_FORMAT = 1;
// Di bawah perbesaran ini tulisan indikator terlalu kecil untuk dibaca.
const READABLE_ZOOM = 0.72;
const AUTOSAVE_DELAY = 1000;
const DEFAULT_SETTINGS = { scheme: 'path', consistent: false, missing: 'mean', bootstrap: 5000, level: 0.95, seed: 123 };
const pathLabels = () => ({ estimate: t('Coefficient', 'Koefisien'), both: t('Coefficient (p value)', 'Koefisien (p value)'), t: 't', f2: 'f²', none: t('None', 'Tanpa angka') });
const constructLabels = () => ({ r2: 'R²', ave: 'AVE', rho_c: 'rho_C', none: t('None', 'Tanpa angka') });

// raw: data asli dari berkas; import: catatan pembacaan berkas; answers: angka
// untuk jawaban teks; manual: pengguna sudah menata sendiri letak konstruk.
const blankImport = () => ({ ignored: [], coded: [], suspects: [], open: [], thousands: [] });
const blankProject = () => ({ raw: null, codes: '', keptCodes: [], answers: {}, import: blankImport(), model: edit.emptyModel(), manual: false });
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
    commit({ model: edit.updateConstruct(model(), name, position), manual: true }, before);
  },
  connect: guarded((from, to) => changeStructure(edit.addPath(model(), from, to))),
  connecting: () => renderHint(),
  reason: (from, to) => edit.pathProblem(model(), from, to),
  open: (target) => { state.selection = target; render(); byId('toolbar').querySelector('input')?.select(); },
  remove: removeTarget,
  dropIndicators,
  viewChanged: placeToolbar,
});

// ---- Perubahan ----
function commit(changes, before = state.project) {
  clearError();
  const held = document.activeElement;
  const area = held?.closest('#toolbar, #path-list, #construct-form')?.id;
  state.undo = [...state.undo, before].slice(-UNDO_LIMIT);
  state.project = { ...state.project, ...changes };
  scheduleSave();
  render();
  if (area) keepFocus(held, area);
}

/** Bila tombol yang dipakai hilang saat digambar ulang, fokus pindah ke padanannya. */
function keepFocus(held, area) {
  if (held.isConnected && held.offsetParent) return;
  const usable = (id) => [...byId(id).querySelectorAll('button, input, select')].filter((node) => node.offsetParent && !node.disabled);
  const fallback = area === 'path-list' ? usable('path-form') : usable('construct-form');
  const next = usable(area).find((node) => node.textContent === held.textContent) ?? usable(area)[0] ?? fallback[0];
  next?.focus();
}

const changeModel = (next) => commit({ model: next });

/** Perubahan yang menambah atau mengurangi objek; ditata otomatis selama pengguna belum menata sendiri. */
function changeStructure(next) {
  if (state.project.manual) return changeModel(next);
  changeModel(arrange(next, byId('show-indicators').checked));
  return fitCanvas();
}

let choseIndicators = false; // pengguna sudah memilih sendiri tampilan indikator
function fitCanvas() {
  const box = byId('show-indicators');
  if (canvas.fit() >= READABLE_ZOOM || !box.checked || choseIndicators) return;
  box.checked = false;
  if (state.project.manual) renderCanvas();
  else { state.project = { ...state.project, model: arrange(model(), false) }; renderCanvas(); }
  canvas.fit();
  toast(t('Indicators are hidden to keep the diagram readable. Tick Indicators to show them.', 'Indikator disembunyikan agar diagram terbaca. Centang Indikator untuk menampilkannya.'));
}

function undo() {
  const previous = state.undo.pop();
  if (!previous) return;
  state.project = previous;
  state.selection = null;
  scheduleSave();
  render();
}

const undoAction = { label: 'Undo', run: undo };

function removeTarget(target) {
  state.selection = null;
  if (target.type === 'path') {
    changeStructure(edit.removePath(model(), target.from, target.to));
    toast(t(`Path ${target.from} → ${target.to} removed.`, `Jalur ${target.from} → ${target.to} dihapus.`), { action: undoAction });
  } else if (target.type === 'construct') {
    changeStructure(edit.removeConstruct(model(), target.name));
    toast(t(`Construct ${target.name} removed.`, `Konstruk ${target.name} dihapus.`), { action: undoAction });
  } else changeModel(edit.releaseIndicator(model(), target.name));
}

function dropIndicators(names, construct, position) {
  names.forEach((name) => state.checked.delete(name));
  if (construct) return changeModel(edit.assignIndicators(model(), construct, names));
  return createConstruct(names, position);
}

function createConstruct(names, position, name) {
  const chosen = name ?? t('Construct', 'Konstruk');
  const next = edit.addConstruct(edit.assignIndicators(model(), null, names), names, position, chosen);
  state.selection = { type: 'construct', name: next.constructs.at(-1).name };
  state.checked.clear();
  if (name) changeStructure(next); else changeModel(next);
  const input = byId('toolbar').querySelector('input');
  if (!name) input?.select();
}

// ---- Data ----
let csvBytes = null; // untuk membaca ulang setelah jawaban teks diberi angka

async function openCsv(file) {
  if (file.size > 30 * 1024 ** 2) throw new Error(t('The file is larger than 30 MB. Keep only the columns you need.', 'File lebih dari 30 MB. Simpan hanya kolom yang diperlukan.'));
  await importData(new Uint8Array(await file.arrayBuffer()), {});
}

async function importData(bytes, answers) {
  const again = bytes === csvBytes; // file yang sama, hanya angka jawabannya yang berubah
  setGuide(t('Reading the file…', 'Membaca file…'));
  try {
    const { data, answers: open, ...notes } = await engine.importCsv(bytes, answers);
    if (!Object.keys(data).length) return askAnswers(open, bytes, answers);
    const had = edit.usedIndicators(model()).size;
    const kept = edit.keepIndicators(model(), new Set(Object.keys(data)));
    const matches = edit.usedIndicators(kept).size;
    state.checked.clear();
    csvBytes = bytes;
    const { codes, keptCodes } = again ? state.project : blankProject();
    commit({ raw: data, codes, keptCodes, answers, import: { ...notes, open }, ...(matches ? { model: kept } : { model: edit.emptyModel(), manual: false }) });
    if (had) {
      toast(matches === had ? t('Data replaced; your model is kept.', 'Data diganti dan model dipertahankan.')
        : matches ? t(`Data replaced. Removed from the model because they are not in the new file: ${plural(had - matches, 'indicator')}.`, `Data diganti. ${had - matches} indikator tidak ada di file baru dan dilepas dari model.`)
          : t('Data replaced. No indicators match, so the model was cleared.', 'Data diganti. Tidak ada indikator yang cocok, jadi model dikosongkan.'), { action: undoAction });
    }
    return showView('data');
  } finally {
    render();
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

async function openExample() {
  setGuide(t('Preparing the example data…', 'Menyiapkan data contoh…'));
  const { data, model: example } = await engine.loadExample();
  state.undo = [];
  commit({ ...blankProject(), raw: data, model: arrange(example) });
  csvBytes = null;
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
  settings: JSON.stringify(state.settings),
});
const dataIds = new WeakMap();
const dataId = (raw) => { if (!dataIds.has(raw)) dataIds.set(raw, crypto.randomUUID()); return dataIds.get(raw); };

/** Yang berubah sejak hasil dihitung. */
function changesSince(snapshot) {
  if (!snapshot || !state.project.raw) return [];
  const now = signature();
  return Object.keys(now).filter((part) => now[part] !== snapshot.signature[part]);
}
const partText = (part) => ({ data: 'data', model: 'model', settings: t('settings', 'pengaturan') })[part];

async function calculate() {
  if (state.running) return;
  await pendingRename;
  if (!Number.isInteger(state.settings.seed) || state.settings.seed < 0) throw new Error(t('The random seed must be a whole number of 0 or more, e.g. 123.', 'Random seed harus bilangan bulat 0 atau lebih, misalnya 123.'));
  const controller = new AbortController();
  const signed = signature();
  const request = { data: currentData(), model: edit.structure(model()), settings: { ...state.settings }, codes: state.project.codes, answers: state.project.answers };
  state.running = { controller, text: t('Estimating the coefficients…', 'Menghitung koefisien…'), share: 0 };
  render();
  try {
    const started = performance.now();
    const output = withCodes(await engine.analyse(request, (done, total, workers) => {
      const left = ((performance.now() - started) / 1000 / done) * (total - done);
      state.running.share = done / total;
      state.running.text = t(
        `Bootstrapping: ${formatCount(done)} of ${formatCount(total)} samples, about ${plural(Math.ceil(left), 'second')} left (${plural(workers, 'parallel worker')}).`,
        `Bootstrapping: ${formatCount(done)} dari ${formatCount(total)} sampel, sekitar ${Math.ceil(left)} detik lagi (${workers} parallel worker).`,
      );
      renderGuide();
    }, controller.signal));
    if (!output) return;
    state.snapshot = { output, signature: signed, labels: resultLabels(output), source: { codes: request.codes, answers: request.answers }, language: currentLanguage() };
    if (!changesSince(state.snapshot).includes('model')) state.snapshot.diagram = pictureOfModel();
    state.snapshot.diagram ??= '';
  } finally {
    state.running = null;
    render();
  }
  if (state.snapshot?.language !== currentLanguage()) await presentAgain();
}

/** Menambah kolom kode bila gambar memakai kode, misalnya P1 untuk pertanyaan panjang. */
function withCodes(output) {
  if (!output) return output;
  const tables = output.tables.map((table) => {
    if (table.keys[0] !== 'indicator') return table;
    const codes = [table.values[0]].flat().map(label);
    if (codes.every((code, k) => code === [table.values[0]].flat()[k])) return table;
    return { ...table, keys: ['code', ...table.keys], labels: [t('Code', 'Kode'), ...table.labels], types: ['text', ...table.types], values: [codes, ...table.values], flags: [codes.map(() => ''), ...table.flags] };
  });
  return { ...output, tables };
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
  const uncertain = new Set(output.answers.filter((a) => a.code === 'unsupported').map((a) => a.edge.join('\n')));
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
      return { text, uncertain: uncertain.has(`${from}\n${to}`) };
    },
    construct(name) {
      const value = shown((state.constructLabel === 'r2' ? r2 : reliability).get(name)?.[state.constructLabel]);
      return value && `${constructLabels()[state.constructLabel]} ${value}`;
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
  if (view !== 'data' && !state.project.raw) return toast(t('Open your data first.', 'Buka data lebih dahulu.'));
  if (view === 'results' && !state.snapshot) return toast(t('No results yet. Complete the model, then press Calculate.', 'Belum ada hasil. Lengkapi model, lalu tekan Hitung.'));
  state.view = view;
  for (const name of ['data', 'model', 'results']) byId(`view-${name}`).hidden = name !== view;
  document.querySelectorAll('.top nav button').forEach((button) => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  render();
  if (view === 'model') fitCanvas();
  // Tombol yang baru ditekan bisa hilang; fokus jangan jatuh ke awal halaman.
  if (document.activeElement === document.body || document.activeElement?.hidden) document.querySelector('.top nav [aria-current]').focus();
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
  if (!state.project.raw) return setGuide(t('Choose a CSV file to start, or try the example data first.', 'Pilih file CSV untuk mulai, atau coba dulu dengan data contoh.'));
  const [suspect] = openSuspects();
  if (suspect !== undefined) {
    return setGuide(t(`Does ${suspect} mean "no answer"? Please decide in the Data step.`, `Apakah ${suspect} berarti "tidak menjawab"? Jawab dulu di tahap Data.`), state.view === 'data' ? null : { label: t('Open Data', 'Buka tahap Data'), run: () => showView('data') });
  }
  if (state.view === 'data') return setGuide(t(`Data ready: ${plural(respondents(state.project.raw), 'respondent')} and ${plural(Object.keys(state.project.raw).length, 'numeric column')}.`, `Data siap: ${respondents(state.project.raw)} responden dan ${Object.keys(state.project.raw).length} kolom angka.`), { label: t('Continue to model', 'Lanjut ke model'), run: () => showView('model') });
  const problem = edit.problem(model());
  const toModel = { label: t('Open model', 'Buka model'), run: () => showView('model') };
  if (problem) {
    if (state.view !== 'model') return setGuide(problem.message, toModel);
    return setGuide(problem.message, problem.kind === 'isolated' ? { label: t('Connect', 'Hubungkan'), run: () => canvas.connect(problem.construct) } : null);
  }
  const changes = changesSince(state.snapshot);
  if (state.snapshot && !changes.length) {
    return state.view === 'results' ? setGuide(t('Read from top to bottom: measurement first, then the relationships.', 'Baca dari atas ke bawah: pengukuran dahulu, baru hubungan antarkonstruk.'), { label: t('See on canvas', 'Lihat di kanvas'), run: () => showView('model') })
      : setGuide(t('Calculation finished.', 'Perhitungan selesai.'), { label: t('See results', 'Lihat hasil'), run: () => showView('results') });
  }
  const text = state.snapshot ? t('Something changed since the last calculation.', 'Ada perubahan sejak perhitungan terakhir.')
    : t(`Model ready: ${plural(model().constructs.length, 'construct')} and ${plural(model().paths.length, 'path')}.`, `Model siap: ${model().constructs.length} konstruk dan ${model().paths.length} jalur.`);
  return setGuide(text, { label: state.snapshot ? t('Recalculate', 'Hitung ulang') : t('Calculate', 'Hitung'), run: calculate });
}

function renderDataView() {
  const { raw, codes, import: notes } = state.project;
  byId('welcome').hidden = Boolean(raw);
  byId('data-check').hidden = !raw;
  if (!raw || state.view !== 'data') return;
  const rows = summarise(currentData());
  const missing = rows.reduce((sum, r) => sum + r.missing, 0);
  byId('data-summary').textContent = t(`${plural(respondents(raw), 'respondent')}, ${plural(rows.length, 'numeric column')}, ${plural(missing, 'missing value')}.`, `${respondents(raw)} responden, ${rows.length} kolom angka, ${missing} missing value.`);
  if (document.activeElement !== byId('missing-codes')) byId('missing-codes').value = codes;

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
    ...(notes.ignored.length ? [element('details', { className: 'notice', open: notes.ignored.length < 12 },
      element('summary', {}, t(`Not used because of text values: ${plural(notes.ignored.length, 'column')}`, `${notes.ignored.length} kolom tidak dipakai karena berisi teks`)),
      element('ul', {}, ...notes.ignored.map((c) => element('li', {}, t(`${c.column}: row ${c.row} contains "${c.example}"`, `${c.column}: baris ${c.row} berisi "${c.example}"`)))),
      element('p', { className: 'muted' }, t('If a column should be numeric, fix that cell in the original file and choose Replace data.', 'Bila seharusnya angka, perbaiki sel itu di file asal, lalu pilih Ganti data.')))] : []),
  );
  const cell = (value, isNumber) => element('td', { className: isNumber ? 'number' : '' }, value);
  byId('data-table').replaceChildren(element('table', {},
    element('thead', {}, element('tr', {}, ...[t('Code', 'Kode'), t('Column', 'Kolom'), 'Mean', 'Min', 'Max', 'Missing'].map((text, k) => element('th', { scope: 'col', className: k > 1 ? 'number' : '' }, text)))),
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
  list.replaceChildren(...free.map((name) => indicatorItem(name)), ...(free.length ? [] : [element('p', { className: 'muted' }, t('All indicators are in use.', 'Semua indikator sudah dipakai.'))]));
  list.scrollTop = scroll;
  if (focused) list.querySelector(`input[value="${CSS.escape(focused)}"]`)?.focus();
  const groups = edit.prefixGroups(free);
  byId('group-offer').replaceChildren(...(groups.size > 1 ? [element('p', { className: 'muted' }, t(`Found ${plural(groups.size, 'name group')}: ${[...groups.keys()].join(', ')}.`, `Ditemukan ${groups.size} kelompok nama: ${[...groups.keys()].join(', ')}.`)),
    element('button', { type: 'button', id: 'create-auto', onclick: createFromGroups }, t(`Create ${plural(groups.size, 'construct')}`, `Buat ${groups.size} konstruk`))] : []));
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
  byId('add-to').hidden = !count || !model().constructs.length;
  byId('add-to').replaceChildren(element('option', { value: '' }, t('…or add to a construct', '…atau tambahkan ke konstruk')), ...model().constructs.map((c) => element('option', { value: c.name }, c.name)));
  byId('create-construct').textContent = count ? t(`Create construct (${plural(count, 'indicator')})`, `Buat konstruk (${count} indikator)`) : t('Create construct', 'Buat konstruk');
}

function renderPathForm() {
  const { constructs, paths } = model();
  byId('path-list').replaceChildren(...paths.map(([from, to]) => element('li', {}, `${from} → ${to}`,
    element('button', { type: 'button', 'aria-label': t(`Remove path ${from} to ${to}`, `Hapus jalur ${from} ke ${to}`), onclick: () => removeTarget({ type: 'path', from, to }) }, t('Remove', 'Hapus')))));
  for (const id of ['path-from', 'path-to']) {
    const select = byId(id);
    const chosen = select.value;
    select.replaceChildren(...constructs.map((c) => element('option', { value: c.name, selected: c.name === chosen }, c.name)));
  }
  separatePathEnds('path-to');
  byId('path-form').hidden = constructs.length < 2;
}

/** Awal dan tujuan jalur tidak boleh sama; yang disesuaikan adalah `id`. */
function separatePathEnds(id) {
  const [from, to] = [byId('path-from'), byId('path-to')];
  const other = model().constructs.find((c) => c.name !== byId(id).value);
  if (from.value === to.value && other) byId(id).value = other.name;
}

const answerText = () => Object.entries(state.project.answers).map(([text, value]) => `${text} = ${value}`).join(', ');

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
  byId('canvas-hint').textContent = canvas.connecting ? t(`Click the target construct for the path from ${canvas.connecting}. Esc cancels.`, `Klik konstruk tujuan untuk jalur dari ${canvas.connecting}. Esc untuk batal.`)
    : model().constructs.length ? (byId('result-labels').hidden || !state.snapshot ? '' : dashedNote(state.snapshot.output)) : t('Drag indicators from the list here to create a construct.', 'Drag indikator dari daftar ke sini untuk membuat konstruk.');
}

// ---- Bilah kecil di atas objek terpilih ----
let toolbarFor = null;
// Perhitungan dan penyimpanan menunggu nama yang baru diketik diterapkan.
let pendingRename = Promise.resolve();
function renderToolbar() {
  const bar = byId('toolbar');
  const { selection } = state;
  const exists = selection && (selection.type === 'path' ? model().paths.some((p) => p[0] === selection.from && p[1] === selection.to)
    : selection.type === 'construct' ? edit.findConstruct(model(), selection.name) : edit.usedIndicators(model()).has(selection.name));
  bar.hidden = !exists;
  if (!exists) { toolbarFor = null; return; }
  const key = JSON.stringify([currentLanguage(), selection, selection.type === 'construct' && [exists.mode, exists.indicators]]);
  if (key !== toolbarFor) { bar.replaceChildren(...toolbarContent(selection, exists)); toolbarFor = key; }
  placeToolbar();
}

function toolbarContent(selection, construct) {
  const button = (text, run, extra = {}) => element('button', { type: 'button', onclick: guarded(run), ...extra }, text);
  const remove = button(selection.type === 'indicator' ? t('Remove from construct', 'Lepas dari konstruk') : t('Remove', 'Hapus'), () => removeTarget(selection));
  if (selection.type === 'path') {
    const reverse = () => { changeStructure(edit.reversePath(model(), selection.from, selection.to)); state.selection = { type: 'path', from: selection.to, to: selection.from }; render(); };
    return [button(t('Reverse', 'Balik arah'), reverse), remove];
  }
  if (selection.type === 'indicator') return [element('span', {}, selection.name), remove];
  const input = element('input', { value: construct.name, maxLength: 60, 'aria-label': t('Construct name', 'Nama konstruk') });
  const rename = guarded(async () => {
    await pointerReleased();
    if (input.value.trim() === construct.name || !edit.findConstruct(model(), construct.name)) return;
    try {
      const next = edit.renameConstruct(model(), construct.name, input.value);
      if (sameTarget(state.selection, selection)) state.selection = { type: 'construct', name: input.value.trim() };
      changeModel(next);
    } catch (error) { input.value = construct.name; throw error; }
  });
  input.addEventListener('change', () => { pendingRename = rename(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { input.blur(); canvas.focusTarget(state.selection); }
    if (event.key === 'Escape') { input.value = construct.name; input.blur(); }
  });
  const mode = (value, text) => button(text, () => changeModel(edit.updateConstruct(model(), construct.name, { mode: value })), { 'aria-pressed': String(construct.mode === value) });
  return [input, mode('reflective', t('Reflective', 'Reflektif')), mode('formative', t('Formative', 'Formatif')), button(t('Draw path', 'Tarik jalur'), async () => { await pendingRename; canvas.connect(state.selection.name); }), remove,
    element('details', {}, element('summary', {}, t(plural(construct.indicators.length, 'indicator'), `${construct.indicators.length} indikator`)),
      element('ul', { className: 'plain' }, ...construct.indicators.map((name) => element('li', {}, element('span', { title: name }, label(name)),
        button(t('Remove', 'Lepas'), () => changeModel(edit.releaseIndicator(model(), name)), { 'aria-label': t(`Remove ${name} from ${construct.name}`, `Lepas ${name} dari ${construct.name}`) })))))];
}

function placeToolbar() {
  const bar = byId('toolbar');
  if (bar.hidden || !state.selection || byId('view-model').hidden) return;
  const box = canvas.screenBox(state.selection);
  const area = byId('board').getBoundingClientRect();
  if (!box) return;
  const { offsetWidth: width, offsetHeight: height } = bar;
  const middle = { left: (box.left + box.right - width) / 2, top: (box.top + box.bottom - height) / 2 };
  const places = [
    { left: middle.left, top: box.top - height - 14 }, { left: box.right + 18, top: middle.top },
    { left: box.left - width - 14, top: middle.top }, { left: middle.left, top: box.bottom + 14 },
  ].map(({ left, top }) => ({
    left: Math.max(area.left + 6, Math.min(left, innerWidth - width - 6)), top: Math.max(area.top + 48, Math.min(top, innerHeight - height - 6)),
  }));
  // Dipilih letak pertama yang menutupi paling sedikit konstruk.
  const ovals = canvas.constructBoxes();
  const covered = ({ left, top }) => ovals.filter((o) => left < o.right && left + width > o.left && top < o.bottom && top + height > o.top).length;
  const best = places.reduce((a, b) => (covered(b) < covered(a) ? b : a));
  bar.style.left = `${best.left}px`;
  bar.style.top = `${best.top}px`;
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
  const key = `${currentLanguage()} ${changes}`;
  if (renderedResults?.snapshot === state.snapshot && renderedResults.key === key) return;
  renderedResults = { snapshot: state.snapshot, key };
  showResults(byId('view-results'), { ...state.snapshot, changes: changes.map(partText) }, {
    recalculate: guarded(calculate),
    showPath: (from, to) => { state.selection = { type: 'path', from, to }; showView('model'); canvas.focusTarget(state.selection); },
  });
}

// ---- Model: tindakan ----
function nextPosition() {
  return { x: 0, y: bottomOf(model(), byId('show-indicators').checked) + 100 };
}

function createFromForm(event) {
  event.preventDefault();
  const name = byId('construct-name').value.trim();
  if (!name) { byId('construct-name').focus(); throw new Error(t('Type a construct name, e.g. Satisfaction.', 'Isi nama konstruk, misalnya Kepuasan.')); }
  if (edit.findConstruct(model(), name)) throw new Error(t(`The name "${name}" is already used.`, `Nama "${name}" sudah dipakai.`));
  createConstruct([...state.checked], nextPosition(), name);
  byId('construct-name').value = '';
  fitCanvas();
}

function createFromGroups() {
  const used = edit.usedIndicators(model());
  changeModel(arrange(edit.constructsFromPrefixes(model(), Object.keys(state.project.raw).filter((i) => !used.has(i)))));
  fitCanvas();
}

function tidy() {
  commit({ model: arrange(model(), byId('show-indicators').checked), manual: false });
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
  if (project?.format > PROJECT_FORMAT) throw new Error(t('This project was made with a newer version of SimpulSEM. Reload the page to update.', 'Project ini dibuat dengan SimpulSEM versi lebih baru. Reload halaman untuk memperbarui.'));
  const cleanModel = isData(project?.raw) && edit.validModel(project.model, project.raw);
  if (project?.format !== PROJECT_FORMAT || !cleanModel) throw new Error(t('This is not a SimpulSEM project, or the file is damaged.', 'File ini bukan project SimpulSEM atau isinya rusak.'));
  const list = (value) => (Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined) : []);
  const codes = typeof project.codes === 'string' ? project.codes : '';
  parseCodes(codes);
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  state.settings = validSettings(project.settings);
  writeSettings();
  state.project = {
    raw: project.raw, codes, keptCodes: list(project.keptCodes), model: cleanModel,
    answers: Object.fromEntries(Object.entries(project.answers ?? {}).filter(([, value]) => Number.isFinite(value))), manual: project.manual !== false,
    import: Object.fromEntries(Object.keys(blankImport()).map((key) => [key, list(project.import?.[key])])),
  };
  csvBytes = null;
  showView(cleanModel.constructs.length ? 'model' : 'data');
}

// Dua tab memakai tempat simpan yang sama. Tab yang terakhir dibuka memegang
// autosave; tab lain memberi tahu pengguna alih-alih menimpa.
const tabs = new BroadcastChannel('simpulsem');
let ownsAutosave = true;
tabs.addEventListener('message', () => { ownsAutosave = false; state.saveNote = 'elsewhere'; renderSaveNote(); });

let saveTimer;
function scheduleSave() {
  state.unsaved = true;
  clearTimeout(saveTimer);
  if (ownsAutosave) saveTimer = setTimeout(saveNow, AUTOSAVE_DELAY);
}

async function saveNow() {
  clearTimeout(saveTimer);
  try {
    if (state.project.raw) await store.saveProject(serialise()); else await store.deleteProject();
    state.unsaved = false;
    state.saveNote = state.project.raw ? 'saved' : '';
  } catch (error) {
    console.warn(error);
    state.saveNote = 'failed';
  }
  renderSaveNote();
}

function newProject() {
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  const before = state.project;
  commit(blankProject());
  state.undo = [];
  showView('data');
  toast(t('Your project was removed from this browser.', 'Project dihapus dari browser ini.'), { action: { label: 'Undo', run: () => { state.project = before; scheduleSave(); render(); } } });
}

async function saveToFile() {
  await pendingRename;
  if (!state.project.raw) throw new Error(t('There is nothing to save yet.', 'Belum ada yang bisa disimpan.'));
  download('project.simpulsem.json', JSON.stringify(serialise()), 'application/json');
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

const LABEL_SELECTS = [['label-path', 'pathLabel', pathLabels], ['label-construct', 'constructLabel', constructLabels]];
function fillLabelOptions() {
  for (const [id, key, options] of LABEL_SELECTS) {
    byId(id).replaceChildren(...Object.entries(options()).map(([value, text]) => element('option', { value, selected: value === state[key] }, text)));
  }
}

/** Hasil disajikan ulang oleh R dalam bahasa baru tanpa dihitung lagi. */
async function changeLanguage(next) {
  setLanguage(next);
  fillLabelOptions();
  renderSaveNote();
  render();
  await presentAgain();
}

async function presentAgain() {
  const { snapshot } = state;
  if (!snapshot || state.running) return;
  const language = currentLanguage();
  const output = withCodes(await engine.present(snapshot.source));
  if (state.snapshot !== snapshot) return;
  state.snapshot = { ...snapshot, output, labels: resultLabels(output), language };
  if (!changesSince(state.snapshot).includes('model')) state.snapshot.diagram = pictureOfModel();
  render();
}

function renderSaveNote() {
  byId('saved').textContent = { saved: t('Saved in this browser', 'Tersimpan di browser ini'), failed: t('Autosave is off', 'Autosave tidak aktif'), elsewhere: t('Open in another tab: autosave is off here', 'Terbuka di tab lain: autosave di sini tidak aktif') }[state.saveNote] ?? '';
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
  onClick('fit', fitCanvas);
  onClick('answers-cancel', () => byId('answers-dialog').close());
  onClick('zoom-in', () => canvas.zoomAt(1.25));
  onClick('zoom-out', () => canvas.zoomAt(0.8));
  onClick('save-image', () => download('model.svg', canvas.toSvg(), 'image/svg+xml'));
  onClick('cancel', () => { state.running?.controller.abort(); state.running.text = t('Cancelling…', 'Membatalkan…'); renderGuide(); });
  onClick('help', () => byId('help-dialog').showModal());
  onClick('help-close', () => byId('help-dialog').close());
  onClick('about', () => byId('about-dialog').showModal());
  onClick('about-close', () => byId('about-dialog').close());
  byId('show-indicators').addEventListener('change', () => {
    choseIndicators = true;
    if (!state.project.manual) state.project = { ...state.project, model: arrange(model(), byId('show-indicators').checked) };
    renderCanvas();
    canvas.fit();
  });
  byId('add-to').addEventListener('change', guarded((event) => {
    const names = [...state.checked];
    state.checked.clear();
    changeStructure(edit.assignIndicators(model(), event.target.value, names));
  }));
  for (const id of ['path-from', 'path-to']) byId(id).addEventListener('change', () => separatePathEnds(id === 'path-from' ? 'path-to' : 'path-from'));
  byId('construct-form').addEventListener('submit', guarded(createFromForm));
  byId('path-form').addEventListener('submit', guarded((event) => { event.preventDefault(); changeStructure(edit.addPath(model(), byId('path-from').value, byId('path-to').value)); }));
  byId('missing-codes').addEventListener('change', () => byId('codes-form').requestSubmit());
  byId('codes-form').addEventListener('submit', (event) => {
    event.preventDefault();
    byId('codes-error').textContent = '';
    if (byId('missing-codes').value.trim() === state.project.codes) return;
    try { applyCodesText(byId('missing-codes').value); } catch (error) { byId('codes-error').textContent = error.message; }
  });
  settingControls.forEach((id) => byId(id).addEventListener('change', readSettings));
  fillLabelOptions();
  for (const [id, key] of LABEL_SELECTS) byId(id).addEventListener('change', (event) => { state[key] = event.target.value; renderCanvas(); });
  byId('language').value = currentLanguage();
  byId('language').addEventListener('change', guarded((event) => changeLanguage(event.target.value)));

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
  addEventListener('visibilitychange', () => { if (document.hidden && state.unsaved && ownsAutosave) saveNow(); });
  addEventListener('beforeunload', (event) => { if (state.unsaved && state.project.raw) event.preventDefault(); });
}

async function begin() {
  translatePage();
  install();
  writeSettings();
  render();
  tabs.postMessage('opened');
  // Service worker dipasang setelah mesin siap supaya kunjungan pertama tidak
  // mengunduh berkas yang sama dua kali.
  engine.start().then(keepOffline).catch((error) => { console.warn(error); toast(t('The R engine did not load. Reload the page; the browser must support WebAssembly.', 'Engine R gagal dimuat. Reload halaman; browser harus mendukung WebAssembly.'), { isError: true }); });
  const saved = await store.loadProject().catch(() => null);
  if (saved && !state.project.raw) {
    try { restore(saved); toast(t('Your last project was restored.', 'Project terakhir dibuka kembali.'), { action: { label: t('Start over', 'Mulai baru'), run: newProject } }); } catch (error) { console.warn(error); }
  }
}

function keepOffline() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.warn);
}
begin();

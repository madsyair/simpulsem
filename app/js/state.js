// Keadaan aplikasi dan satu-satunya cara mengubah proyek yang bisa diurungkan.
import { shortName } from './data.js';
import { derive } from './dataset.js';
import { enteredColumns } from './prepare/replay.js';
import { byId, clearError } from './dom.js';
import * as edit from './model.js';
import { defaultSettings, methodOf } from './methods/registry.js';

const UNDO_LIMIT = 100;
const FOCUS_AREAS = '#toolbar, #path-list, #construct-form, #higher-form, #rival-list, #group-more';

/** Diisi main.js: menggambar ulang, pindah tahap, menandai perubahan yang perlu disimpan, dan membatalkan mode Hubungkan. */
export const app = { render: () => {}, renderGuide: () => {}, setGuide: () => {}, showView: () => {}, changed: () => {}, cancel: () => {} };

// dataset: isi asli file dan langkah persiapannya (dataset.js); codes: kode
// missing value untuk semua kolom; import: catatan pembacaan file;
// comparison: { column, first, second } atau null; rivals: [{ name, model }],
// model pembanding (rivals.js); manual: pengguna sudah menata sendiri letak konstruk.
export const blankImport = () => ({ ignored: [], suspects: [], open: [], thousands: [] });
export const blankProject = () => ({ dataset: null, codes: '', keptCodes: [], import: blankImport(), model: edit.emptyModel(), comparison: null, rivals: [], manual: false });
export const state = {
  project: blankProject(), settings: defaultSettings(), view: 'data', selection: null, highlight: null, undo: [],
  snapshot: null, running: null, checked: new Set(), pathLabel: 'estimate', constructLabel: 'r2', unsaved: false,
};

/** Data setelah semua langkah persiapan, atau null bila belum ada data. */
export const prepared = () => (state.project.dataset ? derive(state.project) : null);
/** Kolom angka yang dapat dipakai model. */
export const currentData = () => prepared()?.raw ?? null;
export const label = (name) => (state.project.dataset ? shortName(prepared().table, name) : name);
export const model = () => state.project.model;

// ---- Jejak hasil ----
// Untuk setiap file data: versi datanya yang pernah dihitung. Terpisah dari
// undo, supaya percobaan yang diurungkan tetap tercatat di laporan.
const calculated = new WeakMap();
export const versions = () => calculated.get(state.project.dataset?.cells) ?? [];
/** Versi untuk data yang dibagikan: kolom yang tidak ikut dibuang dari sidiknya, supaya data yang sama tetap dikenali. */
export const versionsFor = (dataset) => {
  const kept = enteredColumns(dataset);
  return [...new Set(versions().map((text) => text.split(' ').filter((part, k) => k === 0 || kept.has(part.split('=')[0])).join(' ')))];
};
export const restoreVersions = (cells, list) => calculated.set(cells, list);
/** Hasil pernah dilihat untuk data ini; langkah data sesudahnya ditandai. */
export const hasSeenResults = () => versions().length > 0;
/** Sidik responden yang dipakai dan isi kolom yang dimasukkan, tanpa kolom turunan dan nama. */
export function dataVersion() {
  const { table } = prepared();
  const { dataset } = state.project;
  return { cells: dataset.cells, mark: [mark(table.rows), ...[...enteredColumns(dataset)].filter((id) => table.cells[id]).map((id) => `${id}=${mark(table.cells[id])}`)].join(' ') };
}
const partsOf = (text) => { const [rows, ...rest] = text.split(' '); return new Map([['rows', rows], ...rest.map((part) => [part.slice(0, part.indexOf('=')), part])]); };
/** Dua sidik dari data yang sama: isi semua kolom yang ada di keduanya tidak berbeda, misalnya sebelum dan sesudah kolom ditambahkan. */
const isSameVersion = (one, other) => { const known = partsOf(other); return [...partsOf(one)].every(([id, part]) => !known.has(id) || known.get(id) === part); };
/** Mencatat versi yang selesai dihitung; mengembalikan banyaknya versi. */
export function recordVersion({ cells, mark: now }) {
  const known = calculated.get(cells) ?? [];
  const same = known.findIndex((text) => isSameVersion(now, text));
  // Kolom yang baru ditambahkan melengkapi sidik versi yang sama.
  const merged = same < 0 ? [...known, now] : known.map((text, k) => (k === same ? [...new Map([...partsOf(text), ...partsOf(now)]).values()].join(' ') : text));
  calculated.set(cells, merged);
  return calculated.get(cells).length;
}

export function commit(changes, before = state.project) {
  clearError();
  const held = document.activeElement;
  const area = held?.closest(FOCUS_AREAS)?.id;
  state.undo = [...state.undo, before].slice(-UNDO_LIMIT);
  state.project = { ...state.project, ...changes };
  app.changed();
  app.render();
  if (area) keepFocus(held, area);
  // Tombol yang hilang setelah ditekan, misalnya di Ringkasan atau Riwayat, menyerahkan fokus ke tabnya.
  else if (held && held !== document.body && document.activeElement === document.body && !document.querySelector('dialog[open]')) document.querySelector('main:not([hidden]) [role=tab][aria-selected=true]')?.focus();
}

/** Bila tombol yang dipakai hilang saat digambar ulang, fokus pindah ke padanannya. */
function keepFocus(held, area) {
  if (held.isConnected && held.offsetParent) return;
  const usable = (id) => [...byId(id).querySelectorAll('button, input, select')].filter((node) => node.offsetParent && !node.disabled);
  const fallback = { 'path-list': () => usable('path-form'), 'rival-list': () => [byId('save-rival')] }[area]?.() ?? usable('construct-form');
  const same = held.type === 'checkbox' && usable(area).find((node) => node.type === 'checkbox' && node.value === held.value);
  const next = (same || usable(area).find((node) => node.textContent === held.textContent)) ?? usable(area)[0] ?? fallback[0];
  next?.focus();
}

export const changeModel = (next) => commit({ model: next });

export function undo() {
  const previous = state.undo.pop();
  if (!previous) return;
  state.project = previous;
  state.selection = null;
  app.changed();
  app.render();
}

export const undoAction = { label: 'Undo', run: undo };

/** Batas jawaban dari tabel Variabel: { nama: [terendah, tertinggi] }; hanya bila IPMA memakainya. */
export const answerScales = () => (state.settings.ipma === 'columns'
  ? Object.fromEntries(prepared().table.columns.filter((c) => Number.isFinite(c.low) && Number.isFinite(c.high) && edit.usedIndicators(model()).has(c.name)).map((c) => [c.name, [c.low, c.high]])) : {});

// ---- Kesegaran hasil ----
const marks = new WeakMap();
/** Sidik isi satu kolom, sehingga hanya perubahan pada kolom yang dipakai yang membuat hasil usang. */
function mark(values = []) {
  if (!marks.has(values)) {
    let hash = 0x811c9dc5;
    for (const letter of JSON.stringify(values)) hash = Math.imul(hash ^ letter.charCodeAt(0), 0x01000193);
    marks.set(values, `${values.length}:${hash >>> 0}`);
  }
  return marks.get(values);
}
const shape = (one) => JSON.stringify(edit.structure(one));
export const isOnCanvas = (rival) => shape(rival.model) === shape(model());
export const rivalProblem = (rival) => edit.problem(rival.model, methodOf(state.settings.method));
/** Pembanding yang benar-benar dihitung: lengkap, dan berbeda dari model di kanvas. */
export const rivalsToCompare = () => state.project.rivals.filter((rival) => !isOnCanvas(rival) && !rivalProblem(rival)).map(({ name, model: other }) => ({ name, model: edit.structure(other) }));
export function signature() {
  const { raw, categories } = prepared();
  const { comparison } = state.project;
  const rivals = rivalsToCompare();
  return {
    data: [...edit.usedColumns(model())].map((name) => mark(raw[name])).join(' '),
    model: JSON.stringify(edit.structure(model())),
    settings: JSON.stringify([state.settings, answerScales()]),
    groups: comparison ? JSON.stringify([comparison, prepared().table.columns.find((c) => c.name === comparison.column)?.values ?? []]) + mark(raw[comparison.column] ?? categories[comparison.column]) : '',
    rivals: rivals.length ? JSON.stringify(rivals) + rivals.flatMap((rival) => [...edit.usedColumns(rival.model)]).map((name) => mark(raw[name])).join(' ') : '',
  };
}

/** Yang berubah sejak hasil dihitung. */
export function changesSince(snapshot) {
  if (!snapshot || !state.project.dataset) return [];
  const now = signature();
  return Object.keys(now).filter((part) => now[part] !== snapshot.signature[part]);
}
export const modelIsFresh = () => Boolean(state.snapshot) && !changesSince(state.snapshot).includes('model');

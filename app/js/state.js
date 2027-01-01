// Keadaan aplikasi dan satu-satunya cara mengubah proyek yang bisa diurungkan.
import { applyCodes, parseCodes, shortName } from './data.js';
import { byId, clearError } from './dom.js';
import * as edit from './model.js';
import { DEFAULT_SETTINGS } from './settings.js';

const UNDO_LIMIT = 100;
const FOCUS_AREAS = '#toolbar, #path-list, #construct-form, #higher-form';

/** Diisi main.js: menggambar ulang, pindah tahap, menandai perubahan yang perlu disimpan, dan membatalkan mode Hubungkan. */
export const app = { render: () => {}, renderGuide: () => {}, setGuide: () => {}, showView: () => {}, changed: () => {}, cancel: () => {} };

// raw: data asli dari berkas; import: catatan pembacaan berkas; answers: angka
// untuk jawaban teks; categories: kolom teks yang bisa menjadi kelompok;
// comparison: { column, first, second } atau null; manual: pengguna sudah menata sendiri letak konstruk.
export const blankImport = () => ({ ignored: [], coded: [], suspects: [], open: [], thousands: [] });
export const blankProject = () => ({ raw: null, codes: '', keptCodes: [], answers: {}, categories: {}, import: blankImport(), model: edit.emptyModel(), comparison: null, manual: false });
export const state = {
  project: blankProject(), settings: { ...DEFAULT_SETTINGS }, view: 'data', selection: null, highlight: null, undo: [],
  snapshot: null, running: null, checked: new Set(), pathLabel: 'estimate', constructLabel: 'r2', unsaved: false,
};

let dataCache = {};
/** Data setelah kode kosong diterapkan. */
export function currentData() {
  const { raw, codes } = state.project;
  if (!raw) return null;
  if (dataCache.raw !== raw || dataCache.codes !== codes) dataCache = { raw, codes, data: applyCodes(raw, parseCodes(codes)) };
  return dataCache.data;
}
export const label = (name) => (state.project.raw ? shortName(state.project.raw, name) : name);
export const model = () => state.project.model;

export function commit(changes, before = state.project) {
  clearError();
  const held = document.activeElement;
  const area = held?.closest(FOCUS_AREAS)?.id;
  state.undo = [...state.undo, before].slice(-UNDO_LIMIT);
  state.project = { ...state.project, ...changes };
  app.changed();
  app.render();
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

// ---- Kesegaran hasil ----
const dataIds = new WeakMap();
const dataId = (raw) => { if (!dataIds.has(raw)) dataIds.set(raw, crypto.randomUUID()); return dataIds.get(raw); };
export const signature = () => ({
  data: JSON.stringify([state.project.codes, edit.usedIndicators(model()).size]) + dataId(state.project.raw),
  model: JSON.stringify(edit.structure(model())),
  settings: JSON.stringify(state.settings),
  groups: JSON.stringify(state.project.comparison),
});

/** Yang berubah sejak hasil dihitung. */
export function changesSince(snapshot) {
  if (!snapshot || !state.project.raw) return [];
  const now = signature();
  return Object.keys(now).filter((part) => now[part] !== snapshot.signature[part]);
}
export const modelIsFresh = () => Boolean(state.snapshot) && !changesSince(state.snapshot).includes('model');

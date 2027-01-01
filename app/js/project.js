// Project: simpan otomatis, file project, dan memulihkan pekerjaan.
import { isData, parseCodes } from './data.js';
import { datasetFromColumns, derive, addStep, validDataset } from './dataset.js';
import { byId, download, toast } from './dom.js';
import { damagedFile, pack, PROJECT_FORMAT } from './files.js';
import { validComparison } from './groups.js';
import { t } from './language.js';
import { DEFAULT_METHOD, isMethod, validSettings } from './methods/registry.js';
import * as edit from './model.js';
import { withoutIdentities } from './prepare/replay.js';
import { app, blankImport, blankProject, commit, restoreVersions, state, versions, versionsFor } from './state.js';
import { validRivals } from './rivals.js';
import * as store from './store.js';
import { renameFinished } from './toolbar.js';

const AUTOSAVE_DELAY = 1000;

// Metode analisis dicatat sejak format 4, supaya file dari versi yang punya
// metode lain, misalnya CB-SEM, dikenali dan tidak dihitung sebagai PLS (ADR-010).
const serialise = () => ({ format: PROJECT_FORMAT, method: state.settings.method, ...state.project, settings: state.settings, versions: versions() });

/** Kolom teks dari project format 3: teks atau null sepanjang datanya. */
function oldCategories({ categories, raw }) {
  const size = Object.values(raw)[0].length;
  return Object.fromEntries(Object.entries(categories ?? {}).filter(([name, values]) => !Object.hasOwn(raw, name) && Array.isArray(values)
    && values.length === size && values.every((v) => v === null || typeof v === 'string')));
}

/** Project format 1 sampai 3 hanya menyimpan kolom yang terpakai, tanpa riwayat. */
function migrate(project) {
  if (!isData(project.raw)) throw damagedFile();
  const dataset = datasetFromColumns(project.raw, oldCategories(project));
  // Indikator yang namanya mirip identitas tetap indikator, dan kolom kelompok tetap kelompok.
  const used = new Set((project.model?.constructs ?? []).flatMap((c) => c?.indicators ?? []));
  const give = (list, role, data) => (list.length ? addStep(data, 'variable', { columns: list.map((c) => c.id), changes: { role } }) : data);
  const hidden = dataset.columns.filter((c) => used.has(c.name) && !Object.hasOwn(derive({ dataset, codes: '' }).raw, c.name));
  const isOpen = (c) => { const { raw, categories } = derive({ dataset, codes: '' }); return Object.hasOwn(c.type === 'text' ? categories : raw, c.name); };
  const groups = dataset.columns.filter((c) => !used.has(c.name) && (c.type === 'text' || c.name === project.comparison?.column) && !isOpen(c));
  return give(groups, 'group', give(hidden, 'indicator', dataset));
}

const newer = () => new Error(t('This file was made with a newer version of SimpulSEM. Reload the page to update.', 'File ini dibuat dengan SimpulSEM versi lebih baru. Reload halaman untuk memperbarui.'));

/** Dataset yang sudah diperiksa dari file project atau data. */
export function checkedDataset(project) {
  if (project?.format > PROJECT_FORMAT || !isMethod(project?.method ?? DEFAULT_METHOD)) throw newer();
  if (!(project?.format >= 1)) throw damagedFile();
  const dataset = project.format < 4 ? migrate(project) : validDataset(project.dataset);
  if (!dataset) throw damagedFile();
  return dataset;
}

/** Versi data yang pernah dihitung, dari file project atau data. */
export const checkedVersions = ({ versions: stored }) => (Array.isArray(stored) ? stored.filter((v) => typeof v === 'string') : []);

export function restore(project) {
  const dataset = checkedDataset(project);
  const list = (value) => (Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined) : []);
  const codes = typeof project.codes === 'string' ? project.codes : '';
  parseCodes(codes);
  const data = derive({ dataset, codes });
  const cleanModel = edit.validModel(project.model, data.raw);
  if (!cleanModel || data.failed) throw damagedFile();
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  restoreVersions(dataset.cells, checkedVersions(project));
  state.settings = validSettings(project.settings, project.method);
  state.project = {
    dataset, codes, keptCodes: list(project.keptCodes), model: cleanModel, comparison: null, rivals: validRivals(project.rivals, data.raw), manual: project.manual !== false,
    import: Object.fromEntries(Object.keys(blankImport()).map((key) => [key, list(project.import?.[key])])),
  };
  state.project.comparison = validComparison(project.comparison);
  app.cancel();
  byId('toast').hidden = true; // pesan untuk project sebelumnya
  app.showView(cleanModel.constructs.length ? 'model' : 'data');
}

// Dua tab memakai tempat simpan yang sama. Tab yang terakhir dibuka memegang
// autosave; tab lain memberi tahu pengguna alih-alih menimpa.
const tabs = new BroadcastChannel('simpulsem');
let ownsAutosave = true;
tabs.addEventListener('message', () => { ownsAutosave = false; state.saveNote = 'elsewhere'; renderSaveNote(); });
export const announceTab = () => tabs.postMessage('opened');

let saveTimer;
export function scheduleSave() {
  state.unsaved = true;
  clearTimeout(saveTimer);
  if (ownsAutosave) saveTimer = setTimeout(saveNow, AUTOSAVE_DELAY);
}

export async function saveNow() {
  clearTimeout(saveTimer);
  try {
    if (state.project.dataset) await store.saveProject(serialise()); else await store.deleteProject();
    state.unsaved = false;
    state.saveNote = state.project.dataset ? 'saved' : '';
  } catch (error) {
    console.warn(error);
    state.saveNote = 'failed';
  }
  renderSaveNote();
}

export function newProject() {
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  const before = state.project;
  commit(blankProject());
  state.undo = [];
  app.showView('data');
  toast(t('Your project was removed from this browser.', 'Project dihapus dari browser ini.'), { action: { label: 'Undo', run: () => { state.project = before; scheduleSave(); app.render(); } } });
}

export async function saveToFile() {
  await renameFinished();
  if (!state.project.dataset) throw new Error(t('There is nothing to save yet.', 'Belum ada yang bisa disimpan.'));
  const { dataset, ...project } = serialise();
  download(fileName('simpul'), await pack(dataset, project));
}

/** Nama file unduhan mengikuti nama file datanya. */
export function fileName(extension, suffix = '') {
  const base = (state.project.dataset.source.file ?? '').replace(/\.[^.]+$/, '').replace(/[^\p{L}\d._ -]/gu, '').trim();
  return `${base || 'simpulsem'}${suffix}.${extension}`;
}

/** Dataset untuk dibagikan; kolom identitas dibuang bila diminta. */
export const sharedDataset = (withIdentity) => (withIdentity ? state.project.dataset : withoutIdentities(state.project.dataset, parseCodes(state.project.codes)));

export async function saveData(withIdentity) {
  const { codes } = state.project;
  const shared = sharedDataset(withIdentity);
  download(fileName('simpuldata'), await pack(shared, null, { codes, versions: versionsFor(shared) }));
}

export function openProject(project) {
  restore(project);
  scheduleSave();
}

export function renderSaveNote() {
  byId('saved').textContent = { saved: t('Saved in this browser', 'Tersimpan di browser ini'), failed: t('Autosave is off', 'Autosave tidak aktif'), elsewhere: t('Open in another tab: autosave is off here', 'Terbuka di tab lain: autosave di sini tidak aktif') }[state.saveNote] ?? '';
}

/** Mengingatkan hanya bila perubahan terakhir belum sempat disimpan. */
export function guardUnsaved() {
  addEventListener('visibilitychange', () => { if (document.hidden && state.unsaved && ownsAutosave) saveNow(); });
  addEventListener('beforeunload', (event) => { if (state.unsaved && state.project.dataset) event.preventDefault(); });
}

export async function restoreLast() {
  const saved = await store.loadProject().catch(() => null);
  if (!saved || state.project.dataset) return;
  try {
    restore(saved);
    toast(t('Your last project was restored.', 'Project terakhir dibuka kembali.'), { action: { label: t('Start over', 'Mulai baru'), run: newProject } });
  } catch (error) {
    console.warn(error);
    toast(t(`Your last project could not be restored. ${error.message}`, `Project terakhir tidak dapat dibuka kembali. ${error.message}`), { isError: true });
  }
}

// Proyek: simpan otomatis, berkas proyek, dan memulihkan pekerjaan.
import { isData, parseCodes, respondents } from './data.js';
import { forgetFile } from './data-view.js';
import { byId, download, toast } from './dom.js';
import { countGroups, isGroupCount, validComparison } from './groups.js';
import { t } from './language.js';
import * as edit from './model.js';
import { validSettings, writeSettings } from './settings.js';
import { app, blankImport, blankProject, commit, state } from './state.js';
import * as store from './store.js';
import { renameFinished } from './toolbar.js';

// Format 2 menambah interaksi dan higher-order construct, format 3 menambah
// perbandingan kelompok; format lama tetap terbaca.
const PROJECT_FORMAT = 3;
const AUTOSAVE_DELAY = 1000;

const serialise = () => ({ format: PROJECT_FORMAT, ...state.project, settings: state.settings });

/** Kolom kelompok dari berkas proyek: teks atau null sepanjang datanya, 2 sampai 12 kelompok, dan namanya tidak bentrok. */
function validCategories({ categories, raw }) {
  const size = respondents(raw);
  const usable = ([name, values]) => !Object.hasOwn(raw, name) && Array.isArray(values) && values.length === size
    && values.every((v) => v === null || typeof v === 'string') && isGroupCount(countGroups(values).length);
  return Object.fromEntries(Object.entries(categories ?? {}).filter(usable));
}

export function restore(project) {
  if (project?.format > PROJECT_FORMAT) throw new Error(t('This project was made with a newer version of SimpulSEM. Reload the page to update.', 'Project ini dibuat dengan SimpulSEM versi lebih baru. Reload halaman untuk memperbarui.'));
  const cleanModel = isData(project?.raw) && edit.validModel(project.model, project.raw);
  if (!(project?.format >= 1) || !cleanModel) throw new Error(t('This is not a SimpulSEM project, or the file is damaged.', 'File ini bukan project SimpulSEM atau isinya rusak.'));
  const list = (value) => (Array.isArray(value) ? value.filter((item) => item !== null && item !== undefined) : []);
  const codes = typeof project.codes === 'string' ? project.codes : '';
  parseCodes(codes);
  state.undo = [];
  state.snapshot = null;
  state.selection = null;
  state.settings = validSettings(project.settings);
  writeSettings(state.settings);
  state.project = {
    raw: project.raw, codes, keptCodes: list(project.keptCodes), model: cleanModel, comparison: null, categories: validCategories(project),
    answers: Object.fromEntries(Object.entries(project.answers ?? {}).filter(([, value]) => Number.isFinite(value))), manual: project.manual !== false,
    import: Object.fromEntries(Object.keys(blankImport()).map((key) => [key, list(project.import?.[key])])),
  };
  state.project.comparison = validComparison(project.comparison);
  forgetFile();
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
    if (state.project.raw) await store.saveProject(serialise()); else await store.deleteProject();
    state.unsaved = false;
    state.saveNote = state.project.raw ? 'saved' : '';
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
  if (!state.project.raw) throw new Error(t('There is nothing to save yet.', 'Belum ada yang bisa disimpan.'));
  download('project.simpulsem.json', JSON.stringify(serialise()), 'application/json');
}

export async function openProjectFile(file) {
  let project;
  try { project = JSON.parse(await file.text()); } catch { project = null; }
  restore(project);
  scheduleSave();
}

export function renderSaveNote() {
  byId('saved').textContent = { saved: t('Saved in this browser', 'Tersimpan di browser ini'), failed: t('Autosave is off', 'Autosave tidak aktif'), elsewhere: t('Open in another tab: autosave is off here', 'Terbuka di tab lain: autosave di sini tidak aktif') }[state.saveNote] ?? '';
}

/** Mengingatkan hanya bila perubahan terakhir belum sempat disimpan. */
export function guardUnsaved() {
  addEventListener('visibilitychange', () => { if (document.hidden && state.unsaved && ownsAutosave) saveNow(); });
  addEventListener('beforeunload', (event) => { if (state.unsaved && state.project.raw) event.preventDefault(); });
}

export async function restoreLast() {
  const saved = await store.loadProject().catch(() => null);
  if (!saved || state.project.raw) return;
  try {
    restore(saved);
    toast(t('Your last project was restored.', 'Project terakhir dibuka kembali.'), { action: { label: t('Start over', 'Mulai baru'), run: newProject } });
  } catch (error) { console.warn(error); }
}

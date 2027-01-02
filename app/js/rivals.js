// Model pembanding: salinan model bernama yang dibandingkan dengan model di
// kanvas (F-24, F-26). Disimpan di project dan ikut undo.
import { byId, element, guarded, toast } from './dom.js';
import { t } from './language.js';
import { methodOf } from './methods/registry.js';
import * as edit from './model.js';
import { commit, isOnCanvas, model, rivalProblem, state, undoAction } from './state.js';

const MAX_RIVALS = 5; // sama dengan MAX_RIVALS di R/compare.R
const LONGEST_NAME = 60;

/** Pembanding dari file project; yang rusak atau bernama ganda dilewati. */
export function validRivals(stored, data) {
  const kept = [];
  for (const { name, model: other } of Array.isArray(stored) ? stored.filter(Boolean) : []) {
    const clean = typeof name === 'string' && name.trim() && !kept.some((rival) => rival.name === name) ? edit.validModel(other, data) : null;
    if (clean && kept.length < MAX_RIVALS) kept.push({ name, model: clean });
  }
  return kept;
}

function freeName() {
  const taken = new Set(state.project.rivals.map(({ name }) => name));
  let k = state.project.rivals.length + 1;
  while (taken.has(`Model ${k}`)) k += 1;
  return `Model ${k}`;
}

export function saveRival() {
  const { rivals } = state.project;
  const problem = edit.problem(model(), methodOf(state.settings.method));
  if (problem) throw new Error(problem.message);
  const same = rivals.find(isOnCanvas);
  if (same) throw new Error(t(`This model is already saved as "${same.name}". Change the model on the canvas to compare the two.`, `Model ini sudah disimpan sebagai "${same.name}". Ubah model di kanvas untuk membandingkan keduanya.`));
  if (rivals.length >= MAX_RIVALS) throw new Error(t(`At most ${MAX_RIVALS} models can be saved. Remove one first.`, `Paling banyak ${MAX_RIVALS} model dapat disimpan. Hapus salah satunya dahulu.`));
  const name = freeName();
  commit({ rivals: [...rivals, { name, model: model() }] });
  toast(t(`Saved as "${name}". Now change the model on the canvas, then press Calculate to compare the two.`, `Disimpan sebagai "${name}". Sekarang ubah model di kanvas, lalu tekan Hitung untuk membandingkan keduanya.`), { action: undoAction });
}

/** Model di kanvas yang belum tersimpan ikut disimpan, supaya tidak hilang. */
function openRival({ name, model: other }) {
  const { rivals } = state.project;
  const isSafe = rivals.some(isOnCanvas) || !model().constructs.length;
  const kept = isSafe || rivals.length >= MAX_RIVALS ? null : freeName();
  state.selection = null;
  commit({ model: other, manual: true, ...(kept && { rivals: [...rivals, { name: kept, model: model() }] }) });
  toast(t(`"${name}" is now on the canvas.`, `"${name}" sekarang ada di kanvas.`)
    + (kept ? t(` The previous model was saved as "${kept}".`, ` Model sebelumnya disimpan sebagai "${kept}".`) : ''), { action: undoAction });
}

function renameRival(rival, input) {
  const name = input.value.trim();
  if (name === rival.name) { input.value = name; return; }
  const { rivals } = state.project;
  if (!name || rivals.some((other) => other.name === name)) {
    input.value = rival.name;
    throw new Error(name ? t(`The name "${name}" is already used.`, `Nama "${name}" sudah dipakai.`) : t('The model needs a name.', 'Nama model tidak boleh kosong.'));
  }
  commit({ rivals: rivals.map((other) => (other === rival ? { ...rival, name } : other)) });
}

function removeRival(rival) {
  commit({ rivals: state.project.rivals.filter((other) => other !== rival) });
  toast(t(`"${rival.name}" removed.`, `"${rival.name}" dihapus.`), { action: undoAction });
}

/** Mengapa pembanding ini tidak ikut dihitung sekarang; kosong bila ikut. */
function idleNote(rival) {
  if (isOnCanvas(rival)) return t('Same as the model on the canvas, so there is nothing to compare yet.', 'Sama dengan model di kanvas, jadi belum ada yang dibandingkan.');
  const problem = rivalProblem(rival);
  return problem ? t(`Not compared. ${problem.message}`, `Tidak dibandingkan. ${problem.message}`) : '';
}

export function renderRivals() {
  const { rivals } = state.project;
  byId('save-rival').disabled = !model().constructs.length;
  byId('rival-list').replaceChildren(...rivals.map((rival) => {
    const note = idleNote(rival);
    return element('li', {},
      element('input', { value: rival.name, maxLength: LONGEST_NAME, autocomplete: 'off', 'aria-label': t('Name of the saved model', 'Nama model yang disimpan'), onchange: guarded((event) => renameRival(rival, event.target)) }),
      element('button', { type: 'button', 'aria-label': t(`Open ${rival.name} on the canvas`, `Buka ${rival.name} di kanvas`), onclick: () => openRival(rival) }, t('Open', 'Buka')),
      element('button', { type: 'button', 'aria-label': t(`Remove ${rival.name}`, `Hapus ${rival.name}`), onclick: () => removeRival(rival) }, t('Remove', 'Hapus')),
      ...(note ? [element('p', { className: 'muted' }, note)] : []));
  }));
}

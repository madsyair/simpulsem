// Satu-satunya jalan mengubah data yang sudah dibuka: menambah, mematikan, atau
// menghapus langkah. Model dan pilihan kelompok mengikuti dalam satu perubahan.
import { addStep, derive, renames } from './dataset.js';
import { toast } from './dom.js';
import { groupColumns } from './groups.js';
import { plural, t } from './language.js';
import { commit, model, prepared, state, undoAction } from './state.js';

const failure = ({ index, message }) => t(`Step ${index + 1} would no longer work. ${message}`, `Langkah ${index + 1} tidak dapat dijalankan lagi. ${message}`);

/** Model dengan nama indikator yang baru; indikator yang hilang dilepas. */
function follow(current, names) {
  const lost = [];
  const constructs = current.constructs.map((c) => ({ ...c, indicators: c.indicators.flatMap((name) => {
    const next = Object.hasOwn(names, name) ? names[name] : null;
    if (next === null) lost.push(name);
    return next === null ? [] : [next];
  }) }));
  return { next: { ...current, constructs }, lost };
}

/** Memakai dataset baru. Perubahan yang membuat langkah lain gagal ditolak dengan alasannya. */
export function changeDataset(dataset, { codes = state.project.codes, message } = {}) {
  const before = prepared();
  const after = derive({ dataset, codes });
  if (after.failed) throw new Error(failure(after.failed));
  const names = renames(before, after);
  const { next, lost } = follow(model(), names);
  const { comparison } = state.project;
  // Kelompok yang hilang tetap terlihat di tahap Model supaya dapat dipilih ulang.
  const moved = comparison && { ...comparison, column: names[comparison.column] ?? comparison.column };
  const kept = moved && groupColumns({ data: after.raw, categories: after.categories, model: next }).includes(moved.column) ? moved : null;
  commit({ dataset, codes, model: next, comparison: kept });
  const notes = [
    message,
    lost.length && t(`Removed from the model: ${lost.join(', ')}.`, `Dilepas dari model: ${lost.join(', ')}.`),
    comparison && !kept && t('The group comparison was switched off because its column cannot be used any more.', 'Perbandingan kelompok dimatikan karena kolomnya tidak dapat dipakai lagi.'),
  ].filter(Boolean);
  if (notes.length) toast(notes.join(' '), { action: undoAction });
}

/** Menambah beberapa langkah [alat, pilihan] sebagai satu perubahan. Langkah setelah hasil dilihat diberi tanda. */
export function addDataSteps(list, { reason, message } = {}) {
  const extra = { ...(reason && { reason }), ...(state.seen && { late: true }) };
  changeDataset(list.reduce((dataset, [tool, options]) => addStep(dataset, tool, options, extra), state.project.dataset), { message });
}
export const addDataStep = (tool, options, notes) => addDataSteps([[tool, options]], notes);

export const switchStep = (id, on) => changeDataset({ ...state.project.dataset, steps: state.project.dataset.steps.map((s) => (s.id === id ? { ...s, on } : s)) });
export const removeStep = (id) => changeDataset({ ...state.project.dataset, steps: state.project.dataset.steps.filter((s) => s.id !== id) }, { message: t('Step removed.', 'Langkah dihapus.') });

/** Banyak responden yang berbeda antara dua tabel, sebagai kalimat. */
export function rowsChanged(before, after) {
  const gone = before.rows.length - after.rows.length;
  return t(`${plural(gone, 'respondent')} removed; ${after.rows.length} remain.`, `${gone} responden dihapus; tersisa ${after.rows.length}.`);
}

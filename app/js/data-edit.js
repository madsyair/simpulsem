// Satu-satunya jalan mengubah data yang sudah dibuka: menambah, mematikan, atau
// menghapus langkah. Model dan pilihan kelompok mengikuti dalam satu perubahan.
import { addStep, derive, renames } from './dataset.js';
import { toast } from './dom.js';
import { groupColumns } from './groups.js';
import { plural, t } from './language.js';
import * as edit from './model.js';
import { toolOf } from './prepare/registry.js';
import { commit, hasSeenResults, model, prepared, state, undoAction } from './state.js';

/** Penjelasan kegagalan. Langkah yang sudah ada disebut nomornya seperti terlihat di riwayat. */
function failure({ index, message }, dataset) {
  const place = state.project.dataset.steps.findIndex((s) => s.id === dataset.steps[index].id);
  if (place < 0) return message;
  return t(`Switch off or remove step ${place + 1} first. ${message}`, `Matikan atau hapus dahulu langkah ${place + 1}. ${message}`);
}

/** Model dengan nama indikator yang baru; indikator yang hilang dilepas. */
function follow(current, names) {
  const lost = [];
  const taken = new Set(); // dua kolom lama dapat menuju kolom baru yang sama
  const constructs = current.constructs.map((c) => ({ ...c, indicators: c.indicators.flatMap((name) => {
    const next = Object.hasOwn(names, name) ? names[name] : null;
    if (next === null) lost.push(name);
    if (next === null || taken.has(next)) return [];
    taken.add(next);
    return [next];
  }) })).map((c) => {
    if (!c.global) return c;
    const next = names[c.global];
    if (!next) lost.push(c.global);
    return { ...c, global: next && !taken.has(next) ? next : undefined };
  });
  return { next: { ...current, constructs }, lost };
}

/** Memakai dataset baru. Perubahan yang membuat langkah lain gagal ditolak dengan alasannya. */
export function changeDataset(dataset, { codes = state.project.codes, message, extras = {} } = {}) {
  const before = prepared();
  const after = derive({ dataset, codes });
  if (after.failed) throw new Error(failure(after.failed, dataset));
  if (!after.table.rows.length) throw new Error(t('No respondents would remain.', 'Tidak ada responden yang tersisa.'));
  const names = renames(before, after);
  const { next, lost } = follow(model(), names.indicators);
  if (!edit.validModel(next, after.raw)) throw new Error(t('The model cannot follow this change.', 'Model tidak dapat mengikuti perubahan ini.'));
  const { comparison } = state.project;
  const rivals = state.project.rivals.map((rival) => ({ ...rival, model: follow(rival.model, names.indicators).next })).filter((rival) => edit.validModel(rival.model, after.raw));
  // Kelompok yang hilang tetap terlihat di tahap Model supaya dapat dipilih ulang.
  const moved = comparison && { ...comparison, column: names.groups[comparison.column] ?? comparison.column };
  const kept = moved && groupColumns({ data: after.raw, categories: after.categories, model: next }).includes(moved.column) ? moved : null;
  commit({ ...extras, dataset, codes, model: next, comparison: kept, rivals });
  const notes = [
    message,
    lost.length && t(`Removed from the model: ${lost.join(', ')}.`, `Dilepas dari model: ${lost.join(', ')}.`),
    comparison && !kept && t('The group comparison was switched off because its column cannot be used any more.', 'Perbandingan kelompok dimatikan karena kolomnya tidak dapat dipakai lagi.'),
  ].filter(Boolean);
  if (notes.length) toast(notes.join(' '), { action: undoAction });
}

/** Menambah beberapa langkah [alat, pilihan] sebagai satu perubahan. Langkah setelah hasil dilihat diberi tanda. */
export function addDataSteps(list, { reason, message } = {}) {
  const extra = { ...(reason && { reason }), ...(hasSeenResults() && { late: true }) };
  changeDataset(list.reduce((dataset, [tool, options]) => addStep(dataset, tool, options, extra), state.project.dataset), { message });
}
export const addDataStep = (tool, options, notes) => addDataSteps([[tool, options]], notes);

export const switchStep = (id, on) => changeDataset({ ...state.project.dataset, steps: state.project.dataset.steps.map((s) => (s.id === id ? { ...s, on, ...(hasSeenResults() && { late: true }) } : s)) });
/** Akibat urutan baru pada data, sebagai kalimat. */
function difference(before, after) {
  const same = (a, b) => a === b || (a.length === b.length && a.every((v, k) => v === b[k]));
  if (!same(before.rows, after.rows)) return [t(`The data change: ${before.rows.length} respondents before, ${after.rows.length} now.`, `Datanya berubah: tadinya ${before.rows.length} responden, sekarang ${after.rows.length}.`)];
  const changed = after.columns.filter((c) => before.cells[c.id] && !same(before.cells[c.id], after.cells[c.id])).map((c) => c.name);
  return changed.length ? [t(`The answers change in: ${changed.join(', ')}.`, `Jawabannya berubah di: ${changed.join(', ')}.`)] : [];
}

/** Memindahkan langkah. Urutan yang membuat langkah lain gagal ditolak dengan alasannya. */
export function moveStep(id, place) {
  const { dataset } = state.project;
  const from = dataset.steps.findIndex((s) => s.id === id);
  const rest = dataset.steps.filter((s) => s.id !== id);
  const at = Math.max(0, Math.min(place, rest.length));
  if (at === from) return;
  const steps = [...rest.slice(0, at), { ...dataset.steps[from], ...(hasSeenResults() && { late: true }) }, ...rest.slice(at)];
  const trial = derive({ dataset: { ...dataset, steps }, codes: state.project.codes });
  if (trial.failed) {
    throw new Error(t(`The steps do not work in this order: step ${trial.failed.index + 1} would fail. ${trial.failed.message}`, `Langkahnya tidak dapat dijalankan dengan urutan ini: langkah ${trial.failed.index + 1} akan gagal. ${trial.failed.message}`));
  }
  // Langkah yang tadinya berlaku tetapi kini dilewati, misalnya ganti nama sebelum kolomnya dibuat.
  const works = new Set(trial.trail.map(({ step }) => step.id));
  const idle = prepared().trail.find(({ step }) => !works.has(step.id));
  if (idle) {
    const place = dataset.steps.findIndex((s) => s.id === idle.step.id) + 1;
    throw new Error(t(`The steps do not work in this order: step ${place} uses a column that does not exist yet at that point.`, `Langkahnya tidak dapat dijalankan dengan urutan ini: langkah ${place} memakai kolom yang pada saat itu belum ada.`));
  }
  const earlier = new Map(prepared().trail.map(({ step, before }) => [step.id, new Set(before.rows)]));
  const lost = trial.trail.find(({ step, options, before }) => { const now = new Set(before.rows); return toolOf(step.tool).rows?.(options).some((row) => earlier.get(step.id).has(row) && !now.has(row)); });
  if (lost) {
    const number = dataset.steps.findIndex((s) => s.id === lost.step.id) + 1;
    throw new Error(t(`The steps do not work in this order: step ${number} changes respondents who are not in the data yet, or already removed, at that point.`, `Langkahnya tidak dapat dijalankan dengan urutan ini: langkah ${number} mengubah responden yang pada saat itu belum ada atau sudah dihapus.`));
  }
  changeDataset({ ...dataset, steps }, { message: [t(`Step ${from + 1} is now step ${at + 1}.`, `Langkah ${from + 1} menjadi langkah ${at + 1}.`), ...difference(prepared().table, trial.table)].join(' ') });
}
export const removeStep = (id) => changeDataset({ ...state.project.dataset, steps: state.project.dataset.steps.filter((s) => s.id !== id) }, { message: t('Step removed.', 'Langkah dihapus.') });

/** Banyak responden yang berbeda antara dua tabel, sebagai kalimat. */
export function rowsChanged(before, after) {
  const gone = before.rows.length - after.rows.length;
  return t(`${plural(gone, 'respondent')} removed; ${after.rows.length} ${after.rows.length === 1 ? 'remains' : 'remain'}.`, `${gone} responden dihapus; tersisa ${after.rows.length}.`);
}

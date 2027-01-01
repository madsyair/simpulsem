// Pilihan kelompok yang dibandingkan: kolom data dengan sedikit nilai berbeda.
import { byId, element } from './dom.js';
import { t } from './language.js';
import * as edit from './model.js';
import { commit, model, prepared, state } from './state.js';

const MAX_GROUPS = 12;
export const isGroupCount = (count) => count >= 2 && count <= MAX_GROUPS;

/** Keadaan yang menentukan kolom kelompok; bisa diisi keadaan lain sebelum disimpan. */
const currentSource = () => ({ data: prepared()?.raw ?? {}, categories: prepared()?.categories ?? {}, model: model() });

/** Isi satu kolom kelompok sebagai teks; kosong menjadi null, kolom yang tidak ada menjadi daftar kosong. */
function groupValues(column, { data, categories } = currentSource()) {
  const holder = [data, categories].find((table) => Object.hasOwn(table, column));
  return (holder?.[column] ?? []).map((v) => (v === null || v === undefined ? null : String(v)));
}

/** Kelompok dan banyak anggotanya, dari yang terbanyak. */
export function countGroups(values) {
  const counts = new Map();
  for (const v of values) if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true }));
}

/** Kolom yang dapat menjadi kelompok: teks yang berulang, atau angka yang sedikit nilainya dan bukan indikator. */
export function groupColumns({ data, categories, model: current } = currentSource()) {
  const used = edit.usedIndicators(current);
  const numeric = Object.entries(data).filter(([name, values]) => {
    const distinct = new Set(values.filter((v) => v !== null)).size;
    return !used.has(name) && isGroupCount(distinct);
  }).map(([name]) => name);
  return [...Object.keys(categories), ...numeric];
}

/** Pilihan yang masih cocok dengan data dan modelnya; selain itu null. */
export function validComparison(comparison, source = currentSource()) {
  if (!comparison || !groupColumns(source).includes(comparison.column)) return null;
  const names = countGroups(groupValues(comparison.column, source)).map(([name]) => name);
  const { column, first, second } = comparison;
  return first !== second && names.includes(first) && names.includes(second) ? { column, first, second } : null;
}

/** Label nilai kolom, misalnya "1" menjadi "Laki-laki". */
const valueLabels = (column) => new Map(prepared().table.columns.find((c) => c.name === column)?.values?.map(([value, text]) => [String(value), text]));

/** Bentuk yang dikirim ke engine, atau null bila tidak membandingkan kelompok. */
export function comparisonRequest() {
  const { comparison } = state.project;
  if (!comparison) return null;
  if (!validComparison(comparison)) {
    throw new Error(t(`The groups in "${comparison.column}" can no longer be used, for example because this column is now an indicator. Choose the groups again.`,
      `Kelompok di "${comparison.column}" tidak dapat dipakai lagi, misalnya karena kolom ini sekarang menjadi indikator. Pilih ulang kelompoknya.`));
  }
  const labels = valueLabels(comparison.column);
  const titles = [comparison.first, comparison.second].map((name) => labels.get(name) ?? name);
  return { ...comparison, ...(titles[0] !== titles[1] && { titles }), member: groupValues(comparison.column).map((v) => (v === comparison.first ? 1 : v === comparison.second ? 2 : null)) };
}

export function chooseColumn(column) {
  if (!column) return commit({ comparison: null });
  const [[first], [second]] = countGroups(groupValues(column));
  return commit({ comparison: { column, first, second } });
}

/** Memilih satu kelompok; bila sama dengan pasangannya, keduanya bertukar. */
export function chooseGroup(side, value) {
  const { comparison } = state.project;
  const other = side === 'first' ? 'second' : 'first';
  const next = { ...comparison, [side]: value };
  if (comparison[other] === value) {
    // Nilai lama bisa sudah hilang, misalnya karena menjadi missing value.
    const names = countGroups(groupValues(comparison.column)).map(([name]) => name);
    next[other] = names.includes(comparison[side]) ? comparison[side] : names.find((name) => name !== value);
  }
  commit({ comparison: next });
}

export function renderGroups() {
  const { comparison } = state.project;
  const columns = groupColumns();
  // Pilihan yang tidak berlaku lagi tetap terlihat supaya dapat diganti.
  const shown = comparison && !columns.includes(comparison.column) ? [...columns, comparison.column] : columns;
  byId('group-column').replaceChildren(element('option', { value: '' }, t('Do not compare', 'Tidak dibandingkan')),
    ...shown.map((name) => element('option', { value: name, selected: name === comparison?.column }, name)));
  byId('group-column').disabled = !shown.length;
  byId('group-none').hidden = shown.length > 0;
  const counts = comparison ? countGroups(groupValues(comparison.column)) : [];
  byId('group-pair').hidden = counts.length < 2;
  if (counts.length < 2) return;
  const labels = valueLabels(comparison.column);
  const titleOf = (name) => (labels.has(name) ? `${name} = ${labels.get(name)}` : name);
  for (const side of ['first', 'second']) {
    const gone = counts.every(([name]) => name !== comparison[side]);
    byId(`group-${side}`).replaceChildren(...(gone ? [element('option', { value: '', selected: true, disabled: true }, t('Choose a group', 'Pilih kelompok'))] : []), ...counts.map(([name, count]) => element('option', { value: name, selected: name === comparison[side] }, `${titleOf(name)} (${count})`)));
  }
}

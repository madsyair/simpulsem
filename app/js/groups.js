// Pilihan kelompok yang dibandingkan: kolom data dengan sedikit nilai berbeda.
import { byId, element } from './dom.js';
import { t } from './language.js';
import * as edit from './model.js';
import { commit, currentData, model, state } from './state.js';

const MAX_GROUPS = 12;

/** Isi satu kolom kelompok sebagai teks; kosong menjadi null. */
function groupValues(column) {
  const values = currentData()?.[column] ?? state.project.categories[column];
  return values?.map((v) => (v === null || v === undefined ? null : String(v))) ?? null;
}

/** Kelompok dan banyak anggotanya, dari yang terbanyak. */
export function countGroups(values) {
  const counts = new Map();
  for (const v of values) if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true }));
}

/** Kolom yang dapat menjadi kelompok: teks yang berulang, atau angka yang sedikit nilainya dan bukan indikator. */
export function groupColumns() {
  const used = edit.usedIndicators(model());
  const numeric = Object.entries(currentData() ?? {}).filter(([name, values]) => {
    const distinct = new Set(values.filter((v) => v !== null)).size;
    return !used.has(name) && distinct >= 2 && distinct <= MAX_GROUPS;
  }).map(([name]) => name);
  return [...Object.keys(state.project.categories), ...numeric];
}

/** Pilihan yang masih cocok dengan data dan modelnya; selain itu null. */
export function validComparison(comparison) {
  if (!comparison || !groupColumns().includes(comparison.column)) return null;
  const names = countGroups(groupValues(comparison.column)).map(([name]) => name);
  const { column, first, second } = comparison;
  return first !== second && names.includes(first) && names.includes(second) ? { column, first, second } : null;
}

/** Bentuk yang dikirim ke engine, atau null bila tidak membandingkan kelompok. */
export function comparisonRequest() {
  const { comparison } = state.project;
  if (!comparison) return null;
  if (!validComparison(comparison)) {
    throw new Error(t(`The groups in "${comparison.column}" can no longer be used, for example because this column is now an indicator. Choose the groups again.`,
      `Kelompok di "${comparison.column}" tidak dapat dipakai lagi, misalnya karena kolom ini sekarang menjadi indikator. Pilih ulang kelompoknya.`));
  }
  return { ...comparison, member: groupValues(comparison.column).map((v) => (v === comparison.first ? 1 : v === comparison.second ? 2 : null)) };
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
  if (comparison[other] === value) next[other] = comparison[side];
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
  const counts = comparison ? countGroups(groupValues(comparison.column) ?? []) : [];
  byId('group-pair').hidden = counts.length < 2;
  if (counts.length < 2) return;
  for (const side of ['first', 'second']) {
    byId(`group-${side}`).replaceChildren(...counts.map(([name, count]) => element('option', { value: name, selected: name === comparison[side] }, `${name} (${count})`)));
  }
}

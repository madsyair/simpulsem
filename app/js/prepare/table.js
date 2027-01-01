// Tabel data dan keterangan kolomnya. Semua fungsi murni: tabel lama tidak
// pernah diubah. Kolom yang tidak berubah dipakai bersama, tidak disalin.
//
// Tabel: { columns: [{ id, name, type, ...keterangan }], cells: { id: [nilai] },
// rows: [nomor responden] }. Nomor responden dan id kolom tetap seumur data.
// Nilai kosong selalu null; kolom number berisi angka, selain itu teks.
import { t } from '../language.js';

export const TYPES = ['number', 'text', 'date', 'logical'];
export const ROLES = ['indicator', 'group', 'identifier', 'unused'];
export const MEASURES = ['interval', 'ordinal', 'nominal'];

export const typeText = (type) => ({ number: t('Number', 'Angka'), text: t('Text', 'Teks'), date: t('Date', 'Tanggal'), logical: t('True/false', 'Benar/salah') })[type];
export const roleText = (role) => ({ indicator: t('Indicator', 'Indikator'), group: t('Group', 'Kelompok'), identifier: t('Identity', 'Identitas'), unused: t('Not used', 'Tidak dipakai') })[role];
export const measureText = (measure) => ({ interval: 'Interval', ordinal: 'Ordinal', nominal: 'Nominal' })[measure];

export const columnOf = (table, id) => table.columns.find((c) => c.id === id);
export const names = (table, ids) => ids.map((id) => columnOf(table, id)?.name ?? '?').join(', ');

/** Kolom yang dipakai langkah ini harus masih ada. */
export function requireColumns(table, ids) {
  for (const id of ids) if (!columnOf(table, id)) throw new Error(t('A column used by this step no longer exists.', 'Kolom yang dipakai langkah ini sudah tidak ada.'));
}

export const withCells = (table, changes) => ({ ...table, cells: { ...table.cells, ...changes } });
export const withColumns = (table, change) => ({ ...table, columns: table.columns.map(change) });

export function checkName(table, name, except) {
  const clean = String(name ?? '').trim();
  if (!clean) throw new Error(t('A column needs a name.', 'Nama kolom tidak boleh kosong.'));
  if (table.columns.some((c) => c.name === clean && c.id !== except)) throw new Error(t(`There is already a column named "${clean}".`, `Sudah ada kolom bernama "${clean}".`));
  return clean;
}

/** Nama yang belum dipakai: "KP1_r", lalu "KP1_r2", dan seterusnya. */
export function freeName(table, base) {
  const used = new Set(table.columns.map((c) => c.name));
  let name = base;
  for (let k = 2; used.has(name); k += 1) name = `${base}${k}`;
  return name;
}

export function appendColumns(table, added) {
  const taken = new Set(table.columns.map((c) => c.name));
  for (const { column } of added) {
    if (taken.has(column.name)) checkName(table, column.name);
    taken.add(column.name);
  }
  return { ...table, columns: [...table.columns, ...added.map(({ column }) => column)], cells: { ...table.cells, ...Object.fromEntries(added.map(({ column, values }) => [column.id, values])) } };
}

export function keepRows(table, keeps) {
  const kept = table.rows.map((_, k) => keeps(k));
  const pick = (values) => values.filter((_, k) => kept[k]);
  return { ...table, rows: pick(table.rows), cells: Object.fromEntries(Object.entries(table.cells).map(([id, values]) => [id, pick(values)])) };
}

const MISSING_TEXT = new Set(['', 'NA', 'N/A', '.', '-']);
const YES = new Set(['true', 'yes', 'ya', 'benar', '1']);
const NO = new Set(['false', 'no', 'tidak', 'salah', '0']);

/** Tanggal yang urutannya tidak meragukan: tahun lebih dahulu. Jam setelah tanggal dipertahankan. */
function dateText(text) {
  const [, year, month, day, rest] = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})([ T].*)?$/.exec(text) ?? [];
  if (!year) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== Number(day)) return null;
  return date.toISOString().slice(0, 10) + (rest ? ` ${rest.trim()}` : '');
}

/**
 * Mengubah isian menjadi nilai menurut tipe kolomnya; kosong menjadi null.
 * Desimal boleh ditulis dengan titik atau koma.
 * @returns {{value: number|string|null}|null} null bila isiannya tidak sesuai tipe
 */
export function parseCell(input, type) {
  const text = input === null || input === undefined ? '' : String(input).trim();
  if (MISSING_TEXT.has(text)) return { value: null };
  if (type === 'number') {
    const plain = text.replace(/^\u2212/, '-').replace(/^([-+]?\d*),(\d+)$/, '$1.$2');
    const value = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(plain) ? Number(plain) : NaN;
    return Number.isFinite(value) ? { value } : null;
  }
  if (type === 'logical') {
    const word = text.toLowerCase();
    return YES.has(word) ? { value: 'TRUE' } : NO.has(word) ? { value: 'FALSE' } : null;
  }
  if (type === 'date') { const value = dateText(text); return value === null ? null : { value }; }
  return { value: text };
}

export const typeHint = (type) => ({
  number: t('a number, e.g. 4 or 3.5', 'angka, misalnya 4 atau 3,5'), date: t('a date with the year first, e.g. 2027-01-31', 'tanggal dengan tahun di depan, misalnya 2027-01-31'),
  logical: t('yes or no', 'ya atau tidak'), text: t('text', 'teks'),
})[type];

// ---- Peran kolom ----
// Kolom yang mirip identitas orang disamarkan sampai pengguna memberinya peran lain.
const IDENTITY_NAME = /^(nama|name|full ?name|nama lengkap|e-?mail|alamat e-?mail|email address|(no\.?|nomor) ?(hp|telp|telepon|wa|whatsapp|ktp)\b.*|telepon|phone.*|whatsapp|hp|nik|nim|nip|npm|nisn|alamat|address)$/i;
const EMAIL = /^\S+@\S+\.\S+$/;
const PHONE = /^(\+?62|0)[\s-]?8[\d\s-]{7,13}$/;

const looksPersonal = (column, values) => {
  if (IDENTITY_NAME.test(column.name.trim())) return true;
  if (column.type !== 'text') return false;
  const known = values.filter((v) => v !== null);
  return known.length > 0 && known.filter((v) => EMAIL.test(v) || PHONE.test(v)).length > known.length / 2;
};

const guesses = new WeakMap();
/** Peran pilihan pengguna, atau usulan menurut nama dan isi kolom. */
export function roleOf(table, column) {
  if (column.role) return column.role;
  const values = table.cells[column.id];
  let guess = guesses.get(values);
  if (guess?.name !== column.name || guess.type !== column.type) {
    guess = { name: column.name, type: column.type, role: looksPersonal(column, values) ? 'identifier' : column.type === 'number' ? 'indicator' : 'unused' };
    guesses.set(values, guess);
  }
  return guess.role;
}

/** Skala pengukuran pilihan pengguna, atau usulannya: teks nominal; jawaban bulat 0 sampai 10 ordinal. */
export function measureOf(table, column) {
  if (column.measure) return column.measure;
  if (column.type !== 'number') return 'nominal';
  return table.cells[column.id].every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 10)) ? 'ordinal' : 'interval';
}

export const indicatorsOf = (table) => table.columns.filter((c) => c.type === 'number' && roleOf(table, c) === 'indicator');

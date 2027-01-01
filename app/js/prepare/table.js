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

/** Kolom yang dipakai langkah ini harus masih ada dan bertipe yang diharapkan, misalnya setelah langkah sebelumnya dimatikan. */
export function requireColumns(table, ids, accepts = () => true) {
  for (const id of ids) {
    const column = columnOf(table, id);
    if (!column) throw new Error(t('A column used by this step no longer exists.', 'Kolom yang dipakai langkah ini sudah tidak ada.'));
    if (!accepts(column.type)) throw new Error(t(`"${column.name}" now has the type ${typeText(column.type).toLowerCase()}, which does not fit this step.`, `"${column.name}" sekarang bertipe ${typeText(column.type).toLowerCase()}, yang tidak cocok untuk langkah ini.`));
  }
}
export const isNumber = (type) => type === 'number';

/** Angka sebagai teks, sama dengan as_words() di R: bilangan bulat utuh, misalnya NIK 16 angka; pecahan paling banyak 15 angka bermakna. */
export const textOf = (value) => (typeof value !== 'number' ? value : String(Number.isSafeInteger(value) ? value : Number(value.toPrecision(15))));

/** Keterangan yang dibawa kolom dari file lain; kolom pembaca menyimpan label nilainya di `labels`. */
export const aboutOf = (c) => Object.fromEntries([['label', c.label], ['values', c.labels], ['missing', c.missing], ['measure', c.measure], ['low', c.low], ['high', c.high]].filter(([, v]) => v !== undefined && v !== null));
const ABOUT = {
  label: (v) => typeof v === 'string', measure: (v) => MEASURES.includes(v), low: Number.isFinite, high: Number.isFinite, missing: (v) => Array.isArray(v) && v.every(Number.isFinite),
  values: (v) => Array.isArray(v) && v.every((pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[1] === 'string'),
};
/** Bentuk daftar keterangan kolom dari file yang dibuka. */
export const aboutIs = (list) => Array.isArray(list) && list.every((about) => about && typeof about === 'object' && Object.entries(about).every(([key, v]) => Object.hasOwn(ABOUT, key) && ABOUT[key](v)));

// Spasi jenis apa pun di tepi, sama dengan trim_edges() di R; trim() bawaan kedua bahasa berbeda.
const SPACES = '[\\t-\\r \\u0085\\u00a0\\u1680\\u180e\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+';
const EDGES = new RegExp(`^${SPACES}|${SPACES}$`, 'g');
export const trimEdges = (text) => text.replace(EDGES, '');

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
  return date.toISOString().slice(0, 10) + (rest ? ` ${rest.slice(1).trim()}` : '');
}

/**
 * Mengubah isian menjadi nilai menurut tipe kolomnya; kosong menjadi null.
 * Desimal boleh ditulis dengan titik atau koma.
 * @returns {{value: number|string|null}|null} null bila isiannya tidak sesuai tipe
 */
export function parseCell(input, type) {
  if (type === 'number' && Number.isFinite(input)) return { value: input };
  const text = input === null || input === undefined ? '' : String(textOf(input)).trim();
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

/** Nomor yang berubah bila disimpan sebagai angka: nol di depan, nomor telepon berawalan +, atau lebih dari 15 digit. */
export const isCode = (text) => /^\s*(0\d+|\+\d{6,}|[-+]?\d{16,})\s*$/.test(text);
/** 1.500 dapat berarti satu setengah atau seribu lima ratus. */
export const isUnclear = (text) => /^\s*[-+]?[1-9]\d{0,2}[.,]\d{3}\s*$/.test(text);

export const typeHint = (type) => ({
  number: t('a number, e.g. 4 or 3.5', 'angka, misalnya 4 atau 3,5'), date: t('a date with the year first, e.g. 2027-01-31', 'tanggal dengan tahun di depan, misalnya 2027-01-31'),
  logical: t('yes or no', 'ya atau tidak'), text: t('text', 'teks'),
})[type];

// ---- Peran kolom ----
// Kolom yang mirip identitas orang disamarkan sampai pengguna memberinya peran lain.
const IDENTITY_NAME = /^(nama|name|full ?name|nama (lengkap|anda|responden|mahasiswa|siswa|peserta|pegawai|karyawan)|(respondent|student|participant|your|first|last)('s)? ?name|e-?mail|alamat( .*)?|e-?mail address|(no\.?|nomor) ?(hp|telp|telepon|wa|whatsapp|ktp|induk)\b.*|telepon|phone.*|whatsapp|hp|nik|nim|nip|npm|nisn|address)$/i;
// "Nama ..." lainnya, misalnya "Nama (boleh inisial)", kecuali isinya sedikit dan berulang seperti nama kelas.
const PERHAPS_NAME = /^(nama|name)\b|\bname$/i;
const FEW = 12;
const EMAIL = /^\S+@\S+\.\S+$/;
const PHONE = /^(\+?62|0)[\s-]?8[\d\s-]{7,13}$/;

const looksPersonal = (column, values) => {
  if (IDENTITY_NAME.test(column.name.trim())) return true;
  if (column.type !== 'text') return false;
  const known = values.filter((v) => v !== null);
  if (PERHAPS_NAME.test(column.name.trim()) && known.length && (new Set(known).size > FEW || new Set(known).size === known.length)) return true;
  return known.length > 0 && known.filter((v) => EMAIL.test(v) || PHONE.test(v)).length > known.length / 2;
};

const guesses = new WeakMap();
/** Peran pilihan pengguna, atau usulan menurut nama dan isi kolom. */
export function roleOf(table, column) {
  if (column.role) return column.role;
  // Salinan isi kolom identitas juga identitas.
  const source = column.copies && columnOf(table, column.copies);
  if (source && roleOf(table, source) === 'identifier') return 'identifier';
  const values = table.cells[column.id];
  let guess = guesses.get(values);
  const isPair = column.measure === 'nominal' && column.values?.length === 2 && new Set(values.filter((v) => v !== null)).size <= 2; // misalnya 1 = Laki-laki, 2 = Perempuan dari file SPSS
  if (guess?.name !== column.name || guess.type !== column.type || guess.isPair !== isPair) {
    guess = { name: column.name, type: column.type, isPair, role: looksPersonal(column, values) ? 'identifier' : column.type === 'number' ? (isPair ? 'group' : 'indicator') : 'unused' };
    guesses.set(values, guess);
  }
  return guess.role;
}

/**
 * Menetapkan kolom yang tampak seperti identitas, sehingga tetap tertutup walau
 * isinya kemudian berubah. `guessed` berarti belum ditetapkan pengguna.
 */
export const lockIdentities = (table) => withColumns(table, (c) => (!c.role && roleOf(table, c) === 'identifier' ? { ...c, role: 'identifier', guessed: true } : c));

/** Skala pengukuran pilihan pengguna, atau usulannya: teks nominal; jawaban bulat 0 sampai 10 ordinal. */
export function measureOf(table, column) {
  if (column.measure) return column.measure;
  if (column.type !== 'number') return 'nominal';
  return table.cells[column.id].every((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 10)) ? 'ordinal' : 'interval';
}

export const indicatorsOf = (table) => table.columns.filter((c) => c.type === 'number' && roleOf(table, c) === 'indicator');

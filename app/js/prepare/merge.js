// Menggabung file kedua: responden baru (append) atau kolom baru yang dicocokkan
// lewat kolom kunci (join). Isi file kedua disimpan di langkahnya, sehingga
// dapat dimatikan dan diulang seperti langkah lain.
import { plural, t } from '../language.js';
import { quote, vector } from './rcode.js';
import { aboutIs, aboutOf, appendColumns, columnOf, freeName, parseCell, requireColumns, textOf, trimEdges, TYPES, typeHint } from './table.js';

const isText = (v) => typeof v === 'string';
const validCells = (cells, size) => Object.values(cells).every((values) => Array.isArray(values) && values.length === size && values.every((v) => v === null || isText(v) || Number.isFinite(v)));
const validColumns = ({ ids, names, types, cells, part, about = [] }) => aboutIs(about) && [ids, names, types].every((list) => Array.isArray(list) && list.length === ids.length) && ids.every((id) => cells[id]) && names.every(isText)
  && types.every((type) => TYPES.includes(type)) && Number.isInteger(part);

const fileOf = ({ part }) => `data-${part}.csv`;
const readCode = (options, types) => `other <- utils::read.csv(${quote(fileOf(options))}, check.names = FALSE, na.strings = "", encoding = "UTF-8",\n  blank.lines.skip = FALSE, colClasses = ${vector(types.map((type) => (type === 'number' ? 'numeric' : 'character')))})`;

export const append = {
  key: 'append', effect: 'cells', enters: true, adds: true,
  uses: ({ cells, ids }) => Object.keys(cells).filter((id) => !ids.includes(id)),
  creates: ({ ids }) => ids,
  only(options, keep) {
    const kept = options.ids.map(keep);
    const pick = (list) => list.filter((_, k) => kept[k]);
    // Kolom yang dibuat langkah ini belum ada di tabel, jadi hanya disaring bila memang disembunyikan.
    return { ...options, ids: pick(options.ids), names: pick(options.names), types: pick(options.types), ...(options.about && { about: pick(options.about) }), cells: Object.fromEntries(Object.entries(options.cells).filter(([id]) => keep(id))) };
  },
  valid: (options) => Array.isArray(options.rows) && options.rows.every(Number.isInteger) && validCells(options.cells, options.rows.length) && validColumns(options),
  apply(table, { rows, ids, names: titles, types, about, cells }) {
    // Isinya dibaca menurut tipe asli kolomnya, jadi langkah ini harus mendahului langkah yang mengubah tipe.
    // Kolom yang juga dibawa file lain hanya dibuat bila belum ada, sehingga langkah itu boleh dimatikan atau ditukar.
    const fresh = ids.flatMap((id, k) => (columnOf(table, id) ? [] : [{ column: { id, name: titles[k], type: types[k], ...about?.[k] }, values: table.rows.map(() => null) }]));
    for (const [id, values] of Object.entries(cells)) if (!fresh.some(({ column }) => column.id === id)) requireColumns(table, [id], (type) => values.every((v) => v === null || (typeof v === 'number') === (type === 'number')));
    const wide = appendColumns(table, fresh);
    return { ...wide, rows: [...table.rows, ...rows], cells: Object.fromEntries(Object.entries(wide.cells).map(([id, values]) => [id, [...values, ...(cells[id] ?? rows.map(() => null))]])) };
  },
  sentence({ rows, file, ids, names: all }, table) {
    const titles = all.filter((_, k) => !columnOf(table, ids[k]));
    return t(`${plural(rows.length, 'respondent')} added from ${file}${titles.length ? `, with new columns: ${titles.join(', ')}` : ''}`,
      `${rows.length} responden ditambahkan dari ${file}${titles.length ? `, dengan kolom baru: ${titles.join(', ')}` : ''}`);
  },
  files(options, table) {
    if (!Object.keys(options.cells).length) return {};
    const wide = append.apply(table, options);
    const columns = wide.columns.filter((c) => options.cells[c.id]);
    return { [fileOf(options)]: { columns, cells: options.cells, rows: options.rows } };
  },
  rcode(options, table) {
    if (!Object.keys(options.cells).length) return `data <- add_rows(data, ${vector(options.rows)})`; // semua kolomnya disembunyikan
    const columns = append.apply(table, options).columns.filter((c) => options.cells[c.id]);
    return `${readCode(options, columns.map((c) => c.type))}\ndata <- append_rows(data, other, ${vector(options.rows)})`;
  },
};

// Sama dengan join_columns() di R: hanya huruf A sampai Z yang disamakan, karena
// huruf lain diubah berbeda-beda oleh setiap sistem.
export const keyText = (value) => (value === null ? null : trimEdges(textOf(value)).replace(/[A-Z]/g, (letter) => letter.toLowerCase()));

export const join = {
  key: 'join', effect: 'columns', enters: true,
  uses: ({ key }) => [key], creates: ({ ids }) => ids,
  valid: (options) => isText(options.key) && Array.isArray(options.keys) && options.keys.every(isText) && validCells(options.cells, options.keys.length) && validColumns(options),
  apply(table, { key, keys, ids, names: titles, types, about, cells }) {
    requireColumns(table, [key]);
    const place = new Map(keys.map((text, k) => [text, k]));
    const at = table.cells[key].map((value) => place.get(keyText(value)));
    return appendColumns(table, ids.map((id, k) => ({ column: { id, name: titles[k], type: types[k], ...about?.[k] }, values: at.map((p) => (p === undefined ? null : cells[id][p])) })));
  },
  sentence: ({ key, file, names: titles }, table) => t(`Columns added from ${file}, matched by ${columnOf(table, key)?.name ?? '?'}: ${titles.join(', ')}`, `Kolom ditambahkan dari ${file}, dicocokkan lewat ${columnOf(table, key)?.name ?? '?'}: ${titles.join(', ')}`),
  files: (options, table) => ({ [fileOf(options)]: {
    columns: [{ id: '', name: columnOf(table, options.key).name, type: 'text' }, ...options.ids.map((id, k) => ({ id, name: options.names[k], type: options.types[k] }))],
    cells: { '': options.keys, ...options.cells }, rows: options.keys } }),
  rcode: (options, table) => `${readCode(options, ['text', ...options.types])}\ndata <- join_columns(data, other, ${quote(columnOf(table, options.key).name)})`,
};

/** Nomor file berikutnya: data-2.csv, data-3.csv, dan seterusnya. */
export const nextPart = (dataset) => dataset.steps.reduce((most, { options }) => Math.max(most, options.part ?? 1), 1) + 1;

/** Kolom file kedua yang namanya sama: [kolom file kedua, kolom data] tanpa membedakan huruf besar dan kecil. */
export function matches(columns, known) {
  const plain = (name) => name.trim().toLowerCase();
  const exact = new Map(known.map((c) => [c.name, c]));
  const loose = new Map(known.map((c) => [plain(c.name), c]));
  const taken = new Set();
  return columns.flatMap((c) => {
    const own = exact.get(c.name) ?? loose.get(plain(c.name));
    if (!own || taken.has(own.id)) return [];
    taken.add(own.id);
    return [[c, own]];
  });
}

/** Nama kolom baru; yang sudah dipakai mendapat nomor. */
function freeNames(added, columns) {
  const names = [];
  for (const c of added) names.push(freeName({ columns: [...columns, ...names.map((name) => ({ name }))] }, c.name));
  return names;
}

/**
 * Pilihan langkah append. `table` berisi kolom data sebelum langkah lain; yang
 * bertanda `added` berasal dari file responden sebelumnya dan ikut dicatat.
 * `used` adalah nama kolom yang sudah dipakai sesudah semua langkah.
 */
export function buildAppend(columns, table, { file, part, newId, firstRow, used = [] }) {
  const pairs = matches(columns, table.columns);
  if (!pairs.length) throw new Error(t('None of the columns in this file have the same name as your data.', 'Tidak ada kolom di file ini yang namanya sama dengan data Anda.'));
  const size = columns[0].values.length;
  const cells = {};
  for (const [c, own] of pairs) {
    cells[own.id] = c.values.map((value, k) => {
      const parsed = parseCell(value, own.type);
      if (!parsed) {
        throw new Error(t(`${c.name}, row ${k + 1} of the new file: "${value}" does not fit this column. Expected ${typeHint(own.type)}.`,
          `${c.name}, baris ke-${k + 1} di file baru: "${value}" tidak sesuai dengan kolom ini. Seharusnya ${typeHint(own.type)}.`));
      }
      // Kode missing value file kedua belum tentu sama dengan milik data ini.
      return c.missing?.includes(parsed.value) ? null : parsed.value;
    });
  }
  const added = columns.filter((c) => !pairs.some(([own]) => own === c));
  const ids = added.map(() => newId());
  added.forEach((c, k) => { cells[ids[k]] = c.values; });
  const others = pairs.map(([, own]) => own).filter((own) => own.added);
  return {
    file, part, rows: Array.from({ length: size }, (_, k) => firstRow + k), cells,
    ids: [...ids, ...others.map((own) => own.id)], names: [...freeNames(added, used.map((name) => ({ name }))), ...others.map((own) => own.added)],
    types: [...added, ...others].map((c) => c.type), about: [...added.map(aboutOf), ...others.map((own) => own.about ?? {})],
  };
}

/**
 * Pilihan langkah join beserta hitungan kecocokannya.
 * @returns {{options, differs: string[], matched: number, shared: number, unmatched: number, extra: number}} shared: responden yang ID-nya sudah dipakai responden lain; unmatched: responden tanpa pasangan; extra: baris file kedua tanpa pasangan
 */
export function buildJoin(columns, table, { key, otherKey, file, part, newId }) {
  const mine = columnOf(table, key);
  const other = columns.find((c) => c.name === otherKey);
  const written = other.values.map(keyText);
  const filled = written.flatMap((text, k) => (text ? [k] : []));
  const keys = filled.map((k) => written[k]);
  const twice = keys.find((text, k) => keys.indexOf(text) !== k);
  if (twice !== undefined) throw new Error(t(`"${otherKey}" is not unique in the new file, so it is unclear which row to use. Choose another column or remove the duplicates.`, `Isi "${otherKey}" di file baru ada yang ganda, jadi tidak jelas baris mana yang dipakai. Pilih kolom lain atau hapus yang ganda.`));
  const known = new Set(keys);
  const present = new Set(table.cells[key].map(keyText).filter(Boolean));
  const matched = table.cells[key].filter((value) => known.has(keyText(value))).length;
  if (!matched) throw new Error(t(`No respondent has the same value in "${mine.name}" and "${otherKey}".`, `Tidak ada responden yang isinya sama di "${mine.name}" dan "${otherKey}".`));
  const added = columns.filter((c) => c !== other);
  if (!added.length) throw new Error(t('The new file has no other columns.', 'File baru tidak punya kolom lain.'));
  const ids = added.map(() => newId());
  // Kolom bernama sama yang isinya kebanyakan berbeda setelah dicocokkan: tanda kuncinya keliru.
  const place = new Map(keys.map((text, k) => [text, filled[k]]));
  const differs = matches(added, table.columns.filter((c) => c.id !== key)).filter(([c, own]) => {
    const both = table.cells[own.id].map((value, k) => [value, c.values[place.get(keyText(table.cells[key][k]))] ?? null]).filter(([a, b]) => a !== null && b !== null);
    const counts = (values) => values.every((v, k) => Number(v) === k + 1); // nomor urut wajar berbeda
    return !counts(c.values) && !counts(table.cells[own.id]) && both.filter(([a, b]) => keyText(a) !== keyText(b)).length > both.length / 2;
  }).map(([c]) => c.name);
  const shares = table.cells[key].map(keyText).filter((text) => known.has(text));
  return {
    options: { file, part, key, keys, ids, names: freeNames(added, table.columns), types: added.map((c) => c.type), about: added.map(aboutOf), cells: Object.fromEntries(added.map((c, k) => [ids[k], filled.map((row) => c.values[row])])) },
    differs, matched, shared: matched - new Set(shares).size, unmatched: table.rows.length - matched, extra: keys.filter((text) => !present.has(text)).length,
  };
}

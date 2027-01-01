// Daftar semua alat. Alat baru: satu objek dengan kontrak yang sama, lalu
// didaftarkan di sini. Kontraknya:
//   key, effect ('cells' | 'rows' | 'columns' | 'meta'), removes (membuang responden, jadi meminta alasan)
//   apply(table, options)        tabel baru; melempar Error yang menjelaskan bila tidak bisa
//   uses(options), creates(options)   id kolom yang dipakai dan yang dibuat
//   sentence(options, table, isPrivate)   penjelasan untuk riwayat dan laporan
//   rcode(options, table)        padanannya di R/prepare.R
// Alat di menu juga punya group, title(), hint(), fields(table), dan build(values, table, newId).
import * as cells from './cells.js';
import * as columns from './columns.js';
import * as rows from './rows.js';

const ALL = [cells.answers, cells.edit, cells.addRows, cells.dropRows, cells.addColumns, cells.dropColumns, cells.variable,
  columns.properties, columns.reverse, columns.recode, columns.cut, columns.compute, columns.split, rows.filter, rows.sparse, rows.duplicates];
const byKey = new Map(ALL.map((tool) => [tool.key, tool]));

/** Alat untuk satu langkah; undefined bila tidak dikenal. */
export const toolOf = (key) => byKey.get(key);
export const menuTools = ALL.filter((tool) => tool.group);

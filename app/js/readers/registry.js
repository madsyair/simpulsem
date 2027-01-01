// Pembaca data. Format baru: satu objek dengan kontrak yang sama, lalu
// didaftarkan di sini. Kontraknya:
//   key, extensions   untuk pemilih file
//   accepts(bytes)    mengenali isi, bukan nama file
//   read(bytes, { textOnly })   textOnly: file tanpa kolom angka diterima
//                     { columns: [{ name, type, values, label?, labels?, missing?, measure? }], line, coded,
//                     notes: { ignored, open, suspects, thousands }, sheet?, message?: { text, isError } }
import { plainCsv, tableRows } from '../dataset.js';
import * as engine from '../engine.js';
import { plural, t } from '../language.js';
import { isWorkbook, workbookToCsv } from './excel.js';
import { isSpss, readSpss } from './spss.js';

const csv = {
  key: 'csv', extensions: ['.csv', '.txt', '.tsv'], accepts: () => true,
  async read(bytes, options) {
    const { ignored, answers: open, suspects, thousands, columns, line, coded } = await engine.importCsv(bytes, options);
    return { columns, line, coded, notes: { ignored, open, suspects, thousands } };
  },
};

const excel = {
  key: 'excel', extensions: ['.xlsx', '.xls'], accepts: isWorkbook,
  async read(bytes, options) {
    const { csv: text, sheet, sheets, uncomputed } = await workbookToCsv(bytes);
    const message = uncomputed ? { isError: true, text: t(`${plural(uncomputed, 'formula')} in this file have no saved result and were read as missing. Open the file in Excel, save it, and choose it again.`,
      `${uncomputed} formula di file ini belum punya hasil tersimpan dan dibaca sebagai missing value. Buka file itu di Excel, simpan, lalu pilih lagi.`) }
      : sheets > 1 ? { text: t(`Data taken from sheet "${sheet}".`, `Data diambil dari sheet "${sheet}".`) } : undefined;
    return { ...await csv.read(text, options), sheet, message };
  },
};

const spss = {
  key: 'spss', extensions: ['.sav', '.zsav'], accepts: isSpss,
  async read(bytes) {
    const { columns, unknownPage, oddDates } = await readSpss(bytes);
    // Angka janggal yang tidak dinyatakan sebagai missing value di SPSS dicari dengan aturan yang sama seperti CSV.
    const numbers = columns.filter((c) => c.type === 'number').map((c) => ({ ...c, id: c.name, values: c.values.map((v) => (c.missing?.includes(v) ? null : v)) }));
    const plain = numbers.length ? new TextEncoder().encode(plainCsv(tableRows({ columns: numbers, cells: Object.fromEntries(numbers.map((c) => [c.id, c.values])), rows: numbers[0].values }))) : null;
    const suspects = plain ? (await engine.importCsv(plain)).suspects : [];
    const warnings = [
      unknownPage && t(`The text encoding ${unknownPage} is not supported, so letters such as é may be wrong. Save the file again in SPSS with Unicode encoding.`, `Pengodean huruf ${unknownPage} tidak didukung, jadi huruf seperti é mungkin salah. Simpan ulang file di SPSS dengan pengodean Unicode.`),
      oddDates && t(`${plural(oddDates, 'impossible date')} became blank.`, `${oddDates} tanggal yang tidak masuk akal dikosongkan.`),
    ].filter(Boolean);
    return { columns, line: null, coded: [], notes: { ignored: [], open: [], suspects, thousands: [] }, ...(warnings.length && { message: { isError: true, text: warnings.join(' ') } }) };
  },
};

const READERS = [spss, excel, csv]; // csv terakhir karena menerima apa pun
export const DATA_EXTENSIONS = READERS.flatMap((reader) => reader.extensions);
/** File yang akhirannya SPSS tetapi isinya bukan. */
export const isFalseSpss = (name, bytes) => spss.extensions.some((end) => name.toLowerCase().endsWith(end)) && !isSpss(bytes);
/** Penanda awal file yang tersalin ke dalam sel tidak terlihat, dan hilang ketika data dibaca R. */
const clean = (column) => (column.type === 'number' ? column : { ...column, values: column.values.map((v) => (v === null ? null : v.replaceAll('\ufeff', '') || null)) });
export async function readTable(bytes, options) {
  const read = await READERS.find((reader) => reader.accepts(bytes)).read(bytes, options);
  return { ...read, columns: read.columns.map(clean) };
}

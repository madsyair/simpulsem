// Membaca lembar pertama berkas .xlsx menjadi CSV, tanpa pustaka luar. Berkas
// .xlsx adalah arsip ZIP berisi XML; browser sudah bisa membuka keduanya.
import { t } from './language.js';

const MAX_UNZIPPED = 300 * 1024 ** 2;
const END_OF_DIRECTORY = 0x06054b50;
const DAY = 86400000;

// Di atas ini satu sel yang tersesat jauh di bawah akan membuat jutaan baris kosong.
const MOST_ROWS = 200000;

export const isWorkbook = (bytes) => bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;

const damaged = () => new Error(t('This Excel file cannot be read. Open it in Excel, choose Save As CSV, then open the CSV here.', 'File Excel ini tidak dapat dibaca. Buka di Excel, pilih Save As CSV, lalu buka CSV-nya di sini.'));

/** Daftar isi ZIP: nama berkas ke fungsi yang membuka isinya. */
function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) throw damaged();
  const entries = new Map();
  let at = view.getUint32(end + 16, true);
  for (let k = view.getUint16(end + 10, true); k > 0; k -= 1) {
    const [method, packed, size] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true)];
    const [nameLength, extra, comment, local] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.set(name, { method, size, body: bytes.subarray(start, start + packed) });
    at += 46 + nameLength + extra + comment;
  }
  return entries;
}

async function unpack({ method, size, body }) {
  if (size > MAX_UNZIPPED) throw damaged();
  if (method === 0) return new TextDecoder().decode(body);
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];

/** "AB12" menjadi nomor kolom 27 (dimulai dari 0). */
const columnOf = (reference) => [...reference.replace(/\d+$/, '')].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** Nomor gaya sel yang menampilkan tanggal atau jam. */
function dateStyles(styles) {
  if (!styles) return new Set();
  const custom = new Map(all(styles, 'numFmt').map((node) => [node.getAttribute('numFmtId'), node.getAttribute('formatCode').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')]));
  const isDate = (id) => (Number(id) >= 14 && Number(id) <= 22) || (Number(id) >= 45 && Number(id) <= 47) || /[dmyhs]/i.test(custom.get(id) ?? '');
  const [formats] = all(styles, 'cellXfs');
  return new Set((formats ? all(formats, 'xf') : []).flatMap((node, k) => (isDate(node.getAttribute('numFmtId')) ? [String(k)] : [])));
}

// Angka di luar rentang tanggal Excel, misalnya nomor telepon yang selnya
// berformat tanggal, dibiarkan apa adanya.
const LAST_DAY = 2958465;
const dateText = (value, shift) => {
  const serial = Number(value) + shift;
  return serial >= 0 && serial <= LAST_DAY ? new Date(Math.round((serial - 25569) * DAY)).toISOString().slice(0, 16).replace('T', ' ') : value;
};

/** @returns {{csv, sheet, sheets, uncomputed}} isi sheet pertama yang terlihat, namanya, banyaknya sheet, dan banyaknya formula tanpa hasil */
export async function workbookToCsv(bytes) {
  let rows;
  let info;
  try {
    const entries = zipEntries(bytes);
    const read = async (name) => (entries.has(name) ? new DOMParser().parseFromString(await unpack(entries.get(name)), 'application/xml') : null);
    const book = await read('xl/workbook.xml');
    const relations = new Map(all(await read('xl/_rels/workbook.xml.rels'), 'Relationship').map((node) => [node.getAttribute('Id'), node]));
    const relationOf = (node) => relations.get(node.getAttribute('r:id') ?? [...node.attributes].find((a) => a.localName === 'id').value);
    // Lembar grafik dan lembar tersembunyi dilewati.
    const sheets = all(book, 'sheet').filter((node) => relationOf(node).getAttribute('Type').endsWith('/worksheet') && !/hidden/i.test(node.getAttribute('state') ?? ''));
    const link = relationOf(sheets[0]).getAttribute('Target');
    const shift = /^(1|true)$/.test(all(book, 'workbookPr')[0]?.getAttribute('date1904') ?? '') ? 1462 : 0;
    const sheet = await read(link.startsWith('/') ? link.slice(1) : `xl/${link}`);
    const strings = await read('xl/sharedStrings.xml');
    // Teks fonetik (rPh) bukan bagian isi sel.
    const plain = (node) => all(node, 't').filter((part) => part.parentNode.localName !== 'rPh').map((part) => part.textContent).join('');
    const shared = strings ? all(strings, 'si').map(plain) : [];
    const uncomputed = all(sheet, 'c').filter((cell) => cell.getAttribute('t') !== 'str' && all(cell, 'f').length && !all(cell, 'v')[0]?.textContent).length;
    info = { sheet: sheets[0].getAttribute('name'), sheets: sheets.length, uncomputed };
    const dates = dateStyles(await read('xl/styles.xml'));
    const found = all(sheet, 'row').map((row) => {
      const cells = [];
      all(row, 'c').forEach((cell, k) => {
        const type = cell.getAttribute('t');
        const value = all(cell, 'v')[0]?.textContent ?? '';
        const text = { s: () => shared[Number(value)], inlineStr: () => plain(cell), str: () => value, b: () => (value === '1' ? 'TRUE' : 'FALSE'), e: () => '', d: () => value.slice(0, 16).replace('T', ' ') }[type]
          ?? (() => (value !== '' && dates.has(cell.getAttribute('s')) ? dateText(value, shift) : value));
        cells[cell.hasAttribute('r') ? columnOf(cell.getAttribute('r')) : k] = text() ?? '';
      });
      return Array.from(cells, (value) => value ?? '');
    });
    // Excel tidak menulis baris kosong; tempatnya dikembalikan supaya nomor
    // baris di pesan sama dengan di Excel.
    const numbers = all(sheet, 'row').map((row, k) => Number(row.getAttribute('r') ?? k + 1));
    const last = numbers.reduce((most, number, k) => (found[k].some((value) => value.trim() !== '') ? Math.max(most, number) : most), 0);
    if (last > MOST_ROWS) rows = found;
    else {
      rows = Array.from({ length: last }, () => []);
      found.forEach((row, k) => { if (numbers[k] <= last) rows[numbers[k] - 1] = row; });
    }
  } catch (error) {
    console.warn(error);
    throw damaged();
  }
  const filled = rows.filter((row) => row.some((value) => value.trim() !== ''));
  if (filled.length < 2) throw new Error(t(`Sheet "${info.sheet}" is empty. Move your data to the first sheet.`, `Sheet "${info.sheet}" kosong. Pindahkan data ke sheet pertama.`));
  const width = filled.reduce((most, row) => Math.max(most, row.length), 0);
  const quote = (value) => `"${value.replaceAll('"', '""').replace(/\s*[\r\n]+\s*/g, ' ')}"`;
  // Tanda kutip hanya untuk teks, supaya angka tetap dibaca sebagai angka.
  const csv = rows.map((row) => Array.from({ length: width }, (_, k) => row[k] ?? '').map((value) => (/^-?[\d.]*(E[-+]?\d+)?$/i.test(value) ? value : quote(value))).join(',')).join('\n');
  return { csv: new TextEncoder().encode(csv), ...info };
}

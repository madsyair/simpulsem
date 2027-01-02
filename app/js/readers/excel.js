// Membaca lembar pertama berkas .xlsx menjadi CSV, tanpa pustaka luar. Berkas
// .xlsx adalah arsip ZIP berisi XML; browser sudah bisa membuka keduanya.
import { t } from '../language.js';
import { isZip, MAX_UNZIPPED, unpack, zip, zipEntries } from '../zip.js';

export const isWorkbook = isZip;

const DAY = 86400000;

// Di atas ini satu sel yang tersesat jauh di bawah akan membuat jutaan baris kosong.
const MOST_ROWS = 200000;
const MOST_COLUMNS = 16384; // batas Excel; alamat sel di luar itu hanya ada di file rusak

const damaged = () => new Error(t('This Excel file cannot be read. Open it in Excel, choose Save As CSV, then open the CSV here.', 'File Excel ini tidak dapat dibaca. Buka di Excel, pilih Save As CSV, lalu buka CSV-nya di sini.'));

const all = (node, tag) => [...node.getElementsByTagNameNS('*', tag)];

/** "AB12" menjadi nomor kolom 27 (dimulai dari 0). */
const columnOf = (reference) => [...reference.replace(/\d+$/, '')].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const placeOf = (reference) => {
  const column = columnOf(reference);
  if (!(column >= 0 && column < MOST_COLUMNS)) throw damaged();
  return column;
};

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
    if (!entries) throw damaged();
    if ([...entries].reduce((sum, [name, { size }]) => sum + (name.endsWith('.xml') ? size : 0), 0) > MAX_UNZIPPED) throw damaged();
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
        cells[cell.hasAttribute('r') ? placeOf(cell.getAttribute('r')) : k] = text() ?? '';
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

const xml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ');
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

/** Membuat file .xlsx. @param {Object<string, Array<Array>>} sheets nama sheet ke baris-barisnya */
export function workbook(sheets) {
  const names = Object.keys(sheets);
  const cell = (value) => (value === null || value === undefined ? '<c/>'
    : typeof value === 'number' ? `<c><v>${value}</v></c>` : `<c t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`);
  const relation = (id, type, target) => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  return zip({
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_, k) => `<Override PartName="/xl/worksheets/sheet${k + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${relation('r1', 'officeDocument', 'xl/workbook.xml')}</Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets>${names.map((name, k) => `<sheet name="${xml(name)}" sheetId="${k + 1}" r:id="r${k + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${names.map((_, k) => relation(`r${k + 1}`, 'worksheet', `worksheets/sheet${k + 1}.xml`)).join('')}</Relationships>`,
    ...Object.fromEntries(names.map((name, k) => [`xl/worksheets/sheet${k + 1}.xml`, `${HEAD}<worksheet xmlns="${MAIN}"><sheetData>${sheets[name].map((row) => `<row>${row.map(cell).join('')}</row>`).join('')}</sheetData></worksheet>`])),
  });
}

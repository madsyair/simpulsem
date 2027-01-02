// Membaca file SPSS .sav dan .zsav (System File Format, menurut uraian format di
// dokumentasi GNU PSPP). Tidak memakai pustaka luar dan tidak mengenal layar.
import { t } from '../language.js';
import { inflate, MAX_UNZIPPED } from '../zip.js';

const clearly = (message) => Object.assign(new Error(message), { isClear: true });
const damaged = () => clearly(t('This SPSS file cannot be read or is incomplete. Copy it again, or open it in SPSS or PSPP and save it again as .sav.', 'File SPSS ini tidak dapat dibaca atau tidak lengkap. Salin ulang filenya, atau buka di SPSS atau PSPP lalu simpan ulang sebagai .sav.'));
const MAGIC = ['$FL2', '$FL3'];
const latin = new TextDecoder('windows-1252');
export const isSpss = (bytes) => bytes.length > 176 && MAGIC.includes(latin.decode(bytes.subarray(0, 4)));

const DAY = 86400;
const EPOCH = Date.UTC(1582, 9, 14) / 1000; // awal penanggalan SPSS
// Kode format SPSS yang berupa tanggal, tanggal dengan jam, dan jam saja.
const DATES = new Set([20, 23, 24, 28, 29, 30, 38, 39]); // DATE, ADATE, JDATE, MOYR, QYR, WKYR, EDATE, SDATE
const DATE_TIMES = new Set([22, 41]); // DATETIME, YMDHMS
const TIMES = new Set([21, 25, 40]); // TIME, DTIME, MTIME
const MEASURES = { 1: 'nominal', 2: 'ordinal', 3: 'interval' };
const PAGES = { 2: 'windows-1252', 3: 'windows-1252', 4: 'windows-1252', 65001: 'utf-8', 20127: 'utf-8', 28591: 'windows-1252' };

const MOST_WIDTH = 255; // teks yang lebih panjang dipecah menjadi beberapa variabel

const two = (n) => String(Math.trunc(n)).padStart(2, '0');
const clock = (seconds) => `${two(seconds / 3600)}:${two((seconds / 60) % 60)}:${two(seconds % 60)}`;
/** Tanggal menurut ISO, atau null bila di luar tahun 1 sampai 9999. */
const dateOf = (seconds) => { const at = new Date((EPOCH + seconds) * 1000); return at.getUTCFullYear() >= 1 && at.getUTCFullYear() <= 9999 ? at.toISOString() : null; };

/** Membaca berurutan dengan urutan byte menurut headernya. */
class Reader {
  constructor(bytes, little = true) { this.bytes = bytes; this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length); this.at = 0; this.little = little; }

  int() { this.at += 4; return this.view.getInt32(this.at - 4, this.little); }

  long() { this.at += 8; return Number(this.view.getBigInt64(this.at - 8, this.little)); }

  double() { this.at += 8; return this.view.getFloat64(this.at - 8, this.little); }

  raw(size) { if (size < 0 || this.at + size > this.bytes.length) throw damaged(); this.at += size; return this.bytes.subarray(this.at - size, this.at); }

  skip(size) { this.raw(size); }
}

function readHeader(bytes) {
  const reader = new Reader(bytes);
  reader.skip(64);
  const layout = reader.int();
  if (![2, 3].includes(layout)) { reader.little = false; reader.at -= 4; if (![2, 3].includes(reader.int())) throw damaged(); }
  reader.skip(4);
  const compression = reader.int();
  reader.skip(4);
  const cases = reader.int();
  const bias = reader.double();
  reader.skip(84);
  return { reader, compression, cases, bias };
}

/** Kamus: satu entri per variabel, ditambah nomor elemen 8 byte tempatnya dimulai. */
function readDictionary(reader) {
  const slots = []; // satu entri per elemen; null untuk sambungan teks panjang
  const labels = [];
  const more = {};
  let rest = 0; // sambungan teks yang belum ditulis; sebagian program lupa menulisnya
  const fill = () => { while (rest > 0) { slots.push(null); rest -= 1; } };
  for (;;) {
    const kind = reader.int();
    if (kind !== 2) fill();
    if (kind === 999) { reader.skip(4); break; }
    if (kind === 2) {
      const width = reader.int();
      const hasLabel = reader.int();
      const missing = reader.int();
      const format = reader.int();
      // Angka di luar batas format berarti file rusak; tanpa ini lebar palsu memakan seluruh memori.
      if (width < -1 || width > MOST_WIDTH || Math.abs(missing) > 3) throw damaged();
      reader.skip(4);
      const name = reader.raw(8);
      let label = null;
      if (hasLabel) { const size = reader.int(); label = reader.raw(size); reader.skip((4 - (size % 4)) % 4); }
      const codes = Array.from({ length: Math.abs(missing) }, () => (width ? reader.raw(8) : reader.double()));
      if (width >= 0) fill();
      if (width >= 0) slots.push({ width, name, label, format: (format >> 16) & 0xff, missing, codes, values: [], slot: slots.length });
      else { slots.push(null); rest = Math.max(0, rest - 1); }
      if (width > 0) rest = Math.ceil(width / 8) - 1;
    } else if (kind === 3) {
      const list = Array.from({ length: reader.int() }, () => {
        const value = reader.raw(8);
        const [size] = reader.raw(1);
        const text = reader.raw(size);
        reader.skip((8 - ((size + 1) % 8)) % 8);
        return [value, text];
      });
      if (reader.int() !== 4) throw damaged();
      labels.push({ list, slots: Array.from({ length: reader.int() }, () => reader.int() - 1) });
    } else if (kind === 6) reader.skip(80 * reader.int());
    else if (kind === 7) {
      const subtype = reader.int();
      const size = reader.int();
      more[subtype] = { data: reader.raw(size * reader.int()), size };
    } else throw damaged();
  }
  return { slots, labels, more };
}

function decoderOf(more, little) {
  let page = 'windows-1252';
  if (more[20]) page = latin.decode(more[20].data).trim();
  else if (more[3]) { const code = new Reader(more[3].data, little); code.skip(28); const number = code.int(); page = PAGES[number] ?? `windows-${number}`; }
  let decoder;
  let unknownPage = null;
  try { decoder = new TextDecoder(page); } catch { decoder = latin; unknownPage = page; }
  return { text: (bytes) => decoder.decode(bytes).replace(/\0/g, '').trimEnd(), unknownPage };
}

/** Deretan elemen 8 byte setelah pemampatan dibuka: angka, byte teks, null (kosong), atau undefined (habis). */
function* elements(reader, bias, isPacked) {
  if (!isPacked) { while (reader.at + 8 <= reader.bytes.length) yield { raw: reader.raw(8) }; return; }
  const blank = new Uint8Array(8).fill(32);
  while (reader.at + 8 <= reader.bytes.length) {
    for (const code of reader.raw(8)) {
      if (code === 252) return;
      if (code === 253) yield { raw: reader.raw(8) };
      else if (code === 254) yield { raw: blank };
      else if (code === 255) yield { value: null };
      else if (code !== 0) yield { value: code - bias };
    }
  }
}

/** Data .zsav: blok zlib yang didaftar di bagian akhirnya. */
async function unpackBlocks(reader) {
  reader.skip(8);
  const trailer = reader.long();
  reader.long();
  const list = new Reader(reader.bytes, reader.little);
  list.at = trailer + 20;
  const blocks = Array.from({ length: list.int() }, () => { list.long(); const start = list.long(); list.int(); return { start, size: list.int() }; });
  const parts = [];
  let left = MAX_UNZIPPED;
  for (const { start, size } of blocks) {
    list.at = start;
    const part = await inflate(list.raw(size), left, 'deflate');
    left -= part.length;
    parts.push(part);
  }
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return new Reader(all, reader.little);
}

/** Pasangan "nama=isi" yang dipisahkan tab, dengan isi teks. */
const pairs = (text) => new Map(text.split('\t').filter((part) => part.includes('=')).map((part) => [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)]));

function missingCodes({ missing, codes }, values) {
  if (!codes.length) return [];
  const single = missing > 0 ? codes : codes.slice(2);
  if (missing > 0) return single;
  // Rentang ditulis sebagai kode yang benar-benar muncul di data.
  const inside = new Set(values.filter((v) => v !== null && v >= codes[0] && v <= codes[1]));
  return [...inside, ...single.filter((v) => !inside.has(v))].sort((a, b) => a - b);
}

/** Teks yang sama dengan kode missing value menjadi kosong; tabel Variabel hanya mengenal kode angka. */
const blankText = (value, codes) => (value === '' || codes.includes(value) ? null : value);

/**
 * @param {Uint8Array} bytes
 * @returns {Promise<{columns: Array<{name, type, values, label?, labels?, missing?, measure?}>, unknownPage: string|null, oddDates: number}>}
 *   unknownPage: pengodean huruf yang tidak dikenal browser; oddDates: tanggal yang tidak masuk akal dan dikosongkan
 */
export async function readSpss(bytes) {
  try {
    const { reader, compression, cases, bias } = readHeader(bytes);
    const { slots, labels, more } = readDictionary(reader);
    const { text, unknownPage } = decoderOf(more, reader.little);
    const variables = slots.filter(Boolean);
    if (!variables.length) throw damaged();
    const longNames = more[13] ? pairs(text(more[13].data)) : new Map();
    const longWidths = more[14] ? pairs(text(more[14].data)) : new Map();
    for (const { list, slots: places } of labels) for (const place of places) if (slots[place]) slots[place].values.push(...list);
    if (more[11]) {
      const info = new Reader(more[11].data, reader.little);
      const each = more[11].data.length / 4 / variables.length; // 2 atau 3 angka per variabel
      for (const v of variables) { v.measure = MEASURES[info.int()]; info.skip(4 * (each - 1)); }
    }
    const data = compression === 2 ? await unpackBlocks(reader) : reader;
    const rows = [];
    const stream = elements(data, bias, compression !== 0);
    for (;;) {
      const row = [];
      for (let k = 0; k < slots.length; k += 1) { const next = stream.next(); if (next.done) break; row.push(next.value); }
      if (row.length < slots.length) break;
      rows.push(row);
    }
    if (rows.length < cases) throw damaged(); // file terpotong; -1 berarti banyaknya tidak dicatat
    let oddDates = 0;
    const number = ({ raw, value }) => {
      if (raw === undefined) return value;
      const v = new DataView(raw.buffer, raw.byteOffset, 8).getFloat64(0, reader.little);
      return Math.abs(v) < Number.MAX_VALUE && Number.isFinite(v) ? v : null;
    };
    const join = (v, row) => {
      const size = Math.ceil(v.width / 8);
      const out = new Uint8Array(size * 8).fill(32);
      for (let k = 0; k < size; k += 1) if (row[v.slot + k].raw) out.set(row[v.slot + k].raw, k * 8);
      return out.subarray(0, v.width);
    };
    const columns = [];
    for (let k = 0; k < variables.length; k += 1) {
      const v = variables[k];
      const short = text(v.name);
      const name = longNames.get(short) ?? short;
      const label = v.label ? text(v.label) : '';
      const about = { name, ...(label && { label }), ...(v.measure && { measure: v.measure }) };
      if (v.width === 0) {
        const values = rows.map((row) => number(row[v.slot]));
        const isDate = DATES.has(v.format);
        if (isDate || DATE_TIMES.has(v.format)) {
          const written = (s) => { const at = dateOf(s); if (at === null) { oddDates += 1; return null; } return isDate ? at.slice(0, 10) : `${at.slice(0, 10)} ${at.slice(11, 19)}`; };
          columns.push({ ...about, type: 'date', values: values.map((s) => (s === null ? null : written(s))) });
        } else if (TIMES.has(v.format)) columns.push({ ...about, type: 'text', values: values.map((s) => (s === null ? null : s < DAY ? clock(s) : `${Math.floor(s / DAY)} ${clock(s % DAY)}`)) });
        else {
          const missing = missingCodes(v, values);
          const own = v.values.map(([raw, title]) => [number({ raw }), text(title)]).filter(([value, title]) => value !== null && title);
          columns.push({ ...about, type: 'number', values, ...(own.length && { labels: own }), ...(missing.length && { missing }) });
        }
      } else {
        // Teks lebih dari 255 byte disimpan sebagai beberapa variabel berturut-turut, masing-masing 252 byte.
        const width = Number(longWidths.get(short)?.replace(/\0/g, '')) || 0;
        const parts = variables.slice(k, k + Math.max(1, Math.ceil(width / 252)));
        const codes = v.codes.map((raw) => text(raw));
        columns.push({ ...about, type: 'text',
          values: rows.map((row) => {
            const pieces = parts.map((part) => join(part, row));
            const whole = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
            let at = 0;
            for (const piece of pieces) { whole.set(piece, at); at += piece.length; }
            // Huruf terakhir bisa terpotong di tengah bila teksnya lebih panjang daripada lebar variabel.
            return blankText(text(whole).replace(/\ufffd+$/, ''), codes);
          }) });
        k += parts.length - 1;
      }
    }
    if (!columns.length) throw damaged();
    if (!rows.length) throw clearly(t('This SPSS file contains variables but no respondents.', 'File SPSS ini memuat variabel, tetapi tidak ada respondennya.'));
    return { columns, unknownPage, oddDates };
  } catch (error) {
    if (error.isClear) throw error;
    console.warn(error);
    throw damaged();
  }
}

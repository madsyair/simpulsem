// Arsip ZIP tanpa pustaka luar: dipakai file Excel, project (.simpul), dan
// data (.simpuldata). Browser sudah bisa memampatkan dan membukanya.
const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
const DEFLATED = 8;
const UTF8_NAMES = 0x0800;
const EARLIEST_DATE = 0x21; // 1 Januari 1980: isi yang sama selalu menjadi file yang sama
export const MAX_UNZIPPED = 300 * 1024 ** 2;

export const isZip = (bytes) => bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Daftar isi arsip: nama file ke { method, size, crc, body }. null bila arsipnya rusak. */
export function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) return null;
  const entries = new Map();
  let at = view.getUint32(end + 16, true);
  for (let k = view.getUint16(end + 10, true); k > 0; k -= 1) {
    const [method, crc, packed, size] = [view.getUint16(at + 10, true), view.getUint32(at + 16, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true)];
    const [nameLength, extra, comment, local] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)];
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.set(name, { method, size, crc, body: bytes.subarray(start, start + packed) });
    at += 46 + nameLength + extra + comment;
  }
  return entries;
}

/** Membuka isi yang dimampatkan; berhenti begitu ukurannya melebihi batas, sebelum memori terpakai. */
export async function inflate(body, limit, format = 'deflate-raw') {
  const reader = new Blob([body]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const parts = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) { await reader.cancel(); throw new Error('Isi arsip lebih besar daripada yang tertulis'); }
    parts.push(value);
  }
  const content = new Uint8Array(length);
  let at = 0;
  for (const part of parts) { content.set(part, at); at += part.length; }
  return content;
}

/** Isi satu file sebagai teks. Isi yang berubah dari aslinya ditolak. */
export async function unpack({ method, size, crc, body }) {
  if (size > MAX_UNZIPPED) throw new Error('File di dalam arsip terlalu besar');
  const content = method === 0 ? body : await inflate(body, size);
  if (crc32(content) !== crc) throw new Error('Isi arsip berubah');
  return new TextDecoder().decode(content);
}

/** @param {Object<string, string|Uint8Array>} files nama file ke isinya */
export async function zip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = new TextEncoder().encode(path);
    const content = typeof text === 'string' ? new TextEncoder().encode(text) : text;
    const packed = await through(content, new CompressionStream('deflate-raw'));
    // Kepala file dan daftar isi memuat keterangan yang sama, hanya letaknya bergeser.
    const describe = (header, shift) => {
      const view = new DataView(header.buffer);
      view.setUint16(shift, UTF8_NAMES, true);
      view.setUint16(shift + 2, DEFLATED, true);
      view.setUint16(shift + 6, EARLIEST_DATE, true);
      view.setUint32(shift + 8, crc32(content), true);
      view.setUint32(shift + 12, packed.length, true);
      view.setUint32(shift + 16, content.length, true);
      view.setUint16(shift + 20, name.length, true);
      return view;
    };
    const local = new Uint8Array(30);
    const localView = describe(local, 6);
    localView.setUint32(0, LOCAL, true);
    localView.setUint16(4, 20, true);
    const central = new Uint8Array(46);
    const centralView = describe(central, 8);
    centralView.setUint32(0, CENTRAL, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint32(42, offset, true);
    parts.push(local, name, packed);
    directory.push(central, name);
    offset += 30 + name.length + packed.length;
  }
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  const count = Object.keys(files).length;
  view.setUint32(0, END_OF_DIRECTORY, true);
  view.setUint16(8, count, true);
  view.setUint16(10, count, true);
  view.setUint32(12, directory.reduce((sum, part) => sum + part.length, 0), true);
  view.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}

// Pembaca SPSS. File contohnya ditulis pyreadstat (ReadStat), bukan oleh SimpulSEM.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isSpss, readSpss } from '../../app/js/readers/spss.js';

const load = (name) => new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url)));
const read = async (name) => Object.fromEntries((await readSpss(load(name))).columns.map((c) => [c.name, c]));

test('FR-034: isi, label, kode missing value, dan tipe dibaca dari .sav dan .zsav', async () => {
  for (const name of ['contoh.sav', 'contoh.zsav']) {
    assert.ok(isSpss(load(name)));
    const c = await read(name);
    assert.deepEqual(c.Kepuasan_Pelanggan_1.values.slice(0, 4), [99, 4, 2, 5], 'nama lebih dari 8 huruf');
    assert.deepEqual([c.Kepuasan_Pelanggan_1.label, c.Kepuasan_Pelanggan_1.measure, c.Kepuasan_Pelanggan_1.missing], ['Saya puas dengan pelayanan', 'ordinal', [99]]);
    assert.deepEqual(c.akhir.labels, [[1, 'Laki-laki'], [2, 'Perempuan']]);
    assert.equal(c.KP2.values[4], null);
    assert.equal(c.pecahan.values[1], 1 / 3);
    assert.deepEqual([c.nama.values[3], c.kota.values[0]], ['Siti Nurhaliza é 3', null]);
    assert.equal(c.alasan.values[1].length, 601, 'teks lebih dari 255 byte tersambung utuh');
    assert.deepEqual([c.tgl.type, c.tgl.values[1], c.waktu.values[7]], ['date', '2026-01-18', '2026-01-01 08:05:07']);
    assert.deepEqual(c.kode.missing, [-5, 200], 'rentang missing value menjadi kode yang muncul');
  }
});

test('FR-034: file SPSS yang terpotong ditolak dengan penjelasan', async () => {
  const whole = load('contoh.sav');
  await assert.rejects(readSpss(whole.slice(0, 700)), /cannot be read/);
  const last = new Uint8Array(whole.slice(0, whole.length - 2000));
  await assert.rejects(readSpss(last), /incomplete/, 'baris terakhir yang hilang tidak diterima diam-diam');
  const packed = load('contoh.zsav');
  packed.fill(7, packed.length - 400, packed.length - 200);
  await assert.rejects(readSpss(packed), /cannot be read/);
  assert.equal(isSpss(new TextEncoder().encode('a,b\n1,2\n'.repeat(50))), false);
});

test('FR-034: kolom sesudah teks selebar 253 sampai 255 huruf tidak hilang', async () => {
  const c = await read('lebar.sav');
  assert.deepEqual(Object.keys(c), ['t253', 'u1', 't255', 't254', 't300', 'u2']);
  assert.deepEqual(['t253', 't255', 't254', 't300'].map((name) => c[name].values[5].length), [253, 255, 254, 300]);
  assert.deepEqual([c.u1.values[5], c.u2.values[5]], [5, 15]);
});

test('FR-034: file tanpa catatan sambungan teks tetap terbaca benar', async () => {
  const c = await read('tanpa-sambungan.sav'); // dari ReadStat (lisensi MIT), resources/sav_missing_continuations.sav
  assert.deepEqual([c.num1.values, c.num2.values], [[12, 213], [34, 12]]);
});

test('file SPSS dengan ukuran palsu ditolak cepat, tanpa menghabiskan memori', async () => {
  const changed = (changes) => { const bytes = new Uint8Array(load('lebar.sav')); const view = new DataView(bytes.buffer); for (const [at, value] of changes) view.setInt32(at, value, true); return bytes; };
  // Catatan variabel pertama mulai di byte 176: jenis, lebar, label, missing value.
  const empty = load('lebar.sav').slice(0, 184);
  new DataView(empty.buffer).setInt32(176, 999, true);
  const start = performance.now();
  for (const bytes of [changed([[180, 0x7fffffff]]), changed([[180, -9]]), changed([[188, 0x7fffffff]]), new Uint8Array([...empty, ...new Uint8Array(64)])]) await assert.rejects(readSpss(bytes), /cannot be read/);
  assert.ok(performance.now() - start < 2000);
});

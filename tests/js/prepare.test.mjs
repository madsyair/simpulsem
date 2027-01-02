// Langkah persiapan: hasilnya, riwayatnya, dan kesamaannya dengan R. Uji R
// (test-prepare.R) menjalankan skrip yang ditulis di sini pada data yang sama.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { checkData, outOfScale, shape, straightLiners } from '../../app/js/checks.js';
import * as set from '../../app/js/dataset.js';
import { toolOf } from '../../app/js/prepare/registry.js';
import { buildAppend, buildJoin, nextPart } from '../../app/js/prepare/merge.js';
import { quote, vector } from '../../app/js/prepare/rcode.js';
import { idMaker, mergedFiles, nextRow, preparationCode, replay, withoutIdentities } from '../../app/js/prepare/replay.js';
import { columnOf, parseCell, roleOf } from '../../app/js/prepare/table.js';

const column = (name, type, values) => ({ name, type, values });
const wave = (i, k) => Math.round(2 + 2 * Math.sin(i * k)) + 1;
const SIZE = 24;
const list = (make) => Array.from({ length: SIZE }, (_, i) => make(i));
const sample = () => set.datasetFromFile({
  columns: [
    column('Nama', 'text', list((i) => `Orang ${i % 20}`)), column('KP1', 'number', list((i) => (i === 3 ? -99 : wave(i, 1.3)))), column('KP2', 'number', list((i) => (i === 5 ? null : wave(i, 2.1)))),
    column('Puas', 'text', list((i) => ['Sangat setuju', 'Netral', 'Tidak setuju', null][i % 4])), column('Umur', 'number', list((i) => 17 + i * 1.5)),
    column('Alasan "utama"', 'text', list((i) => [' Harga , Lokasi', 'Lokasi', null, 'Harga,Rasa é'][i % 4])), column('Kota', 'text', list((i) => ['Solo', 'Jogja', 'Bali'][i % 3])),
    column('Tanggal', 'text', list((i) => `2027/1/${i + 1}`)),
  ],
  line: list((i) => i + 2), coded: ['Puas'],
}, { file: 'contoh.csv' });
const id = (dataset, name, codes = [-99]) => replay(dataset, codes).table.columns.find((c) => c.name === name).id;
/** Menambah langkah dari alat menu, seperti yang dilakukan dialognya. */
const use = (dataset, key, values, codes = [-99]) => {
  const tool = toolOf(key);
  return set.addStep(dataset, tool.alias ?? key, tool.build(values, replay(dataset, codes).table, idMaker(dataset)));
};
const result = (dataset, codes = [-99]) => { const played = replay(dataset, codes); assert.equal(played.failed, null, played.failed?.message); return played.table; };
const cells = (table, name) => table.cells[table.columns.find((c) => c.name === name).id];

/** Semua alat dipakai sekali, dalam urutan yang mungkin terjadi. */
function everything() {
  let d = sample();
  const at = (name) => id(d, name);
  d = set.addRespondents(d, buildAppend(
    [column('kp1', 'number', [3, -99]), column('Puas', 'text', ['setuju', null]), column('Umur', 'text', ['21,5', '33']), column('Kota', 'text', ['Solo', 'Medan']), column('Kelas', 'text', ['A "pagi"', null]), column('Nilai', 'number', [-99, 80.5])],
    d, { file: 'kelas-b.csv', part: nextPart(d), newId: idMaker(d), firstRow: nextRow(d) },
  ));
  d = set.addStep(d, 'join', buildJoin([column('KOTA', 'text', ['solo\u00a0', '\u2003Bali', 'Aceh', null]), column('UMR', 'number', [2.2, -99, 3.5, 1]), column('Pulau asal', 'text', ['Jawa', 'Bali', null, 'x'])], result(d),
    { key: at('Kota'), otherKey: 'KOTA', file: 'kota.xlsx', part: nextPart(d), newId: idMaker(d) }).options);
  d = set.addStep(d, 'edit', { cells: [[1, at('KP1'), 2], [2, at('KP1'), -99], [4, at('Kota'), 'Solo'], [6, at('KP2'), 1.25]] });
  d = set.addStep(d, 'addRows', { rows: [nextRow(d), nextRow(d) + 1] });
  d = set.addStep(d, 'addColumns', { ids: [idMaker(d)()], names: ['Catatan'], types: ['text'] });
  d = set.addStep(d, 'edit', { cells: [[27, at('KP1'), 4], [27, at('KP2'), 2], [27, at('Catatan'), 'kata "baru"'], [27, at('Umur'), 40]] });
  d = use(d, 'reverse', { columns: [at('KP1')], low: 1, high: 5 });
  d = set.addStep(d, 'variable', { columns: [at('Tanggal')], changes: { type: 'date' } });
  d = set.addStep(d, 'variable', { columns: [at('KP1_r')], changes: { name: 'KP1 balik', label: 'Pelayanan buruk' } });
  d = set.addStep(d, 'variable', { columns: [at('KP2')], changes: { missing: [1] } });
  d = use(d, 'recode', { column: at('Kota'), map: [['Solo', 'Jawa'], ['Jogja', 'Jawa'], ['Bali', 'Bali']], name: 'Pulau' });
  d = use(d, 'recode', { column: at('KP2'), map: [[2, '10'], [3, 'NA']], name: 'KP2_new' });
  d = use(d, 'cut', { column: at('Umur'), breaks: '20; 32,5', labels: 'Muda; Madya; Lanjut', name: 'Kelompok umur' });
  d = use(d, 'compute', { kind: 'mean', columns: [at('KP1'), at('KP2')], name: 'Rerata' });
  d = use(d, 'compute', { kind: 'sum', columns: [at('KP1'), at('KP2')], name: 'Jumlah' });
  d = use(d, 'compute', { kind: 'difference', columns: [at('KP1'), at('KP2'), at('Umur')], name: 'Selisih' });
  d = use(d, 'compute', { kind: 'log', columns: [at('Selisih')], name: 'Log selisih' });
  d = use(d, 'compute', { kind: 'log', columns: [at('Umur')], name: 'Log umur' });
  d = use(d, 'split', { column: at('Alasan "utama"'), separator: ',' });
  d = use(d, 'duplicates', { columns: [at('Nama')] });
  d = use(d, 'sparse', { columns: [at('KP1'), at('KP2'), at('Puas')], limit: 50 });
  d = use(d, 'filter', { column: at('Umur'), operator: '<=', values: '48,5' });
  d = use(d, 'filter', { column: at('Kota'), operator: 'in', values: 'Solo; Bali' });
  d = set.addStep(d, 'dropRows', { rows: [1] });
  d = use(d, 'move', { column: at('Umur'), place: 'first' });
  d = use(d, 'move', { column: at('KP2'), place: at('Kelompok umur') });
  d = set.addStep(d, 'dropColumns', { columns: [at('Jumlah')] });
  return d;
}

const folder = new URL('../testthat/fixtures/', import.meta.url);
test('semua alat: hasilnya ditulis bersama skrip R untuk diuji di R', () => {
  const safe = withoutIdentities(everything(), [-99]);
  const table = result(safe);
  const files = {
    'prepare-data.csv': set.plainCsv(set.tableRows({ ...safe, rows: safe.cells[safe.columns[0].id] })),
    ...Object.fromEntries(Object.entries(mergedFiles(safe, [-99])).map(([name, other]) => [`prepare-${name}`, set.plainCsv(set.tableRows(other))])),
    'prepare-script.R': `${preparationCode(safe, [-99], quote, vector)}\n`,
    'prepare-result.csv': set.plainCsv([['responden', ...table.columns.map((c) => c.name)], ...set.tableRows(table).slice(1).map((row, k) => [table.rows[k], ...row])]),
  };
  for (const [name, text] of Object.entries(files)) {
    const file = new URL(name, folder);
    if (process.env.SIMPULSEM_UPDATE || !existsSync(file)) writeFileSync(file, text);
    assert.equal(readFileSync(file, 'utf8'), text, `${name} berubah; jalankan SIMPULSEM_UPDATE=1 npm test, lalu uji R`);
  }
});

test('tanpa kolom identitas hasilnya tetap sama', () => {
  const full = result(everything());
  const safeDataset = withoutIdentities(everything(), [-99]);
  const safe = result(safeDataset);
  assert.ok(full.columns.some((c) => c.name === 'Nama'));
  assert.ok(!JSON.stringify(safeDataset).includes('Orang'));
  assert.deepEqual(safe.rows, full.rows);
  for (const c of safe.columns) assert.deepEqual(safe.cells[c.id], cells(full, c.name), c.name);
});

test('kolom turunan dari identitas tetap ada setelah identitasnya dibuang', () => {
  let d = set.datasetFromColumns({ NIM: [51, 52, 61], X: [1, 2, 3] });
  d = set.addStep(d, 'cut', { column: 'c1', breaks: [60], labels: ['lama', 'baru'], ids: ['c3'], names: ['Angkatan'] });
  const safe = withoutIdentities(d, []);
  assert.deepEqual(result(safe, []).columns.map((c) => c.name), ['X', 'Angkatan']);
  assert.deepEqual(cells(result(safe, []), 'Angkatan'), ['lama', 'lama', 'baru']);
});

test('setiap langkah hanya mengubah yang seharusnya, dan dapat dimatikan', () => {
  const before = sample();
  const d = set.addStep(before, 'edit', { cells: [[2, 'c2', 5]] });
  assert.equal(cells(result(d), 'KP1')[1], 5);
  assert.deepEqual(cells(result(before), 'KP1')[1], before.cells.c2[1]);
  const off = { ...d, steps: d.steps.map((s) => (s.tool === 'edit' ? { ...s, on: false } : s)) };
  assert.deepEqual(result(off).cells, result(before).cells);
  assert.equal(result(d).cells.c3, result(before).cells.c3, 'kolom yang tidak berubah dipakai bersama');
});

test('suntingan berurutan digabung; yang terakhir berlaku', () => {
  let d = set.addStep(sample(), 'edit', { cells: [[2, 'c2', 5]] });
  d = set.addStep(d, 'edit', { cells: [[2, 'c2', 4], [3, 'c2', 1]] });
  assert.equal(d.steps.length, 2);
  assert.deepEqual(d.steps[1].options.cells, [[2, 'c2', 4], [3, 'c2', 1]]);
  assert.equal(set.addStep(d, 'edit', { cells: [[4, 'c2', 1]] }, { late: true }).steps.length, 3, 'suntingan setelah melihat hasil dicatat terpisah');
});

test('kode missing value dikenali lebih dahulu, juga pada sel yang baru diketik', () => {
  const d = set.addStep(sample(), 'edit', { cells: [[1, 'c2', -99]] });
  assert.equal(cells(result(d), 'KP1')[0], null);
  assert.equal(cells(result(d), 'KP1')[3], null);
  assert.equal(cells(result(d, []), 'KP1')[3], -99);
  assert.doesNotThrow(() => use(d, 'reverse', { columns: ['c2'], low: 1, high: 5 }));
  assert.match(replay(use(d, 'reverse', { columns: ['c2'], low: 1, high: 5 }), []).failed.message, /outside the scale/);
});

test('balik skor: nilainya benar, tidak dapat dua kali, dan menggantikan kolom asal di model', () => {
  const d = set.addStep(sample(), 'variable', { columns: ['c2'], changes: { values: [[1, 'Buruk'], [5, 'Baik']] } });
  const turned = use(d, 'reverse', { columns: ['c2'], low: 1, high: 5 });
  const table = result(turned);
  assert.deepEqual(cells(table, 'KP1_r'), cells(table, 'KP1').map((v) => (v === null ? null : 6 - v)));
  assert.deepEqual(table.columns.at(-1).values, [[5, 'Buruk'], [1, 'Baik']]);
  assert.throws(() => use(turned, 'reverse', { columns: [table.columns.at(-1).id], low: 1, high: 5 }), /already a reversed column/);
  const view = (dataset) => set.derive({ dataset, codes: '-99' });
  assert.equal(set.renames(view(d), view(turned)).indicators.KP1, 'KP1_r');
  assert.equal(set.renames(view(turned), view(d)).indicators.KP1_r, 'KP1');
});

test('langkah yang gagal menghentikan riwayat dengan alasan', () => {
  let d = set.addStep(sample(), 'addColumns', { ids: ['c9'], names: ['Baru'], types: ['number'] });
  d = set.addStep(d, 'edit', { cells: [[1, 'c9', 7]] }); // suntingan pada kolom yang hilang dilewati
  d = set.addStep(d, 'compute', { kind: 'sum', columns: ['c2', 'c9'], ids: ['c10'], names: ['Jumlah'] });
  d = { ...d, steps: d.steps.map((s) => (s.tool === 'addColumns' ? { ...s, on: false } : s)) };
  const played = replay(d, []);
  assert.equal(played.failed.index, 3);
  assert.match(played.failed.message, /no longer exists/);
  assert.equal(idMaker(d)(), 'c11', 'id kolom pada langkah yang dimatikan tidak dipakai ulang');
});

test('isian dibaca menurut tipenya', () => {
  const read = (text, type) => parseCell(text, type)?.value;
  assert.equal(read('3,5', 'number'), 3.5);
  assert.equal(read(' \u22122 ', 'number'), -2);
  assert.equal(read('1.500,5', 'number'), undefined);
  assert.equal(read('NA', 'number'), null);
  assert.equal(read('2027/2/3 10:15', 'date'), '2027-02-03 10:15');
  assert.equal(read('2027-02-30', 'date'), undefined);
  assert.equal(read('31/01/2027', 'date'), undefined);
  assert.equal(read('Ya', 'logical'), 'TRUE');
  assert.equal(read('mungkin', 'logical'), undefined);
});

test('peran diusulkan dari nama dan isi, dan pilihan pengguna menang', () => {
  const d = set.datasetFromFile({ columns: [column('Email', 'text', ['a@b.id', null]), column('Kontak', 'text', ['08123456789', '+62 812-3456-789']), column('No HP', 'number', [1, 2]), column('Hp1', 'number', [1, 2])], coded: [] }, {});
  const role = (table, k) => roleOf(table, table.columns[k]);
  assert.deepEqual([0, 1, 2, 3].map((k) => role(result(d, []), k)), ['identifier', 'identifier', 'identifier', 'indicator']);
  assert.equal(role(result(set.addStep(d, 'variable', { columns: ['c3'], changes: { role: 'indicator' } }), []), 2), 'indicator');
});

test('data untuk model: kelompok teks, peran, dan jawaban Likert', () => {
  const view = set.derive({ dataset: sample(), codes: '-99' });
  assert.deepEqual(Object.keys(view.raw), ['KP1', 'KP2', 'Puas', 'Umur']);
  assert.deepEqual(view.raw.Puas.slice(0, 4), [5, 3, 2, null]);
  assert.deepEqual(Object.keys(view.categories), ['Alasan "utama"', 'Kota']);
  const grouped = set.derive({ dataset: set.addStep(sample(), 'variable', { columns: ['c5'], changes: { role: 'group' } }), codes: '' });
  assert.ok(grouped.closed.has('Umur'));
  const source = readFileSync(new URL('../../R/data.R', import.meta.url), 'utf8');
  const inR = Object.fromEntries([.../LIKERT_CODES <- c\(([\s\S]*?)\n\)/.exec(source)[1].matchAll(/"([^"]+)" = (\d)/g)].map(([, text, code]) => [text, Number(code)]));
  assert.deepEqual(set.LIKERT, inR);
});

test('file project: bentuk yang salah ditolak, yang benar utuh', () => {
  const d = everything();
  const copy = set.validDataset(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(result(copy).cells, result(d).cells);
  const broken = (change) => { const c = JSON.parse(JSON.stringify(d)); change(c); return set.validDataset(c); };
  assert.equal(broken((c) => { c.cells.c2.pop(); }), null);
  assert.equal(broken((c) => { c.cells.c2[0] = '<b>'; }), null);
  assert.equal(broken((c) => { c.steps.push({ tool: 'hapus-semua', options: {} }); }), null);
  assert.equal(broken((c) => { delete c.steps[1].options; }), null);
  assert.equal(set.validDataset(null), null);
});

test('isi file tidak dapat menyisipkan kode R', () => {
  const d = set.addStep(sample(), 'reverse', { columns: ['c2'], low: 'system("x")', high: 5, ids: ['c9'], names: ['a"); system("x'] });
  assert.ok(!/(?<!["\\])system\("x"\)/.test(toolOf('reverse').rcode(d.steps.at(-1).options, result(sample()))));
});

test('CSV baku dapat dibaca kembali tanpa perubahan', () => {
  const rows = [['a', 'b "x"'], [1.5, null], [null, 'satu, "dua"\nbaris']];
  assert.deepEqual(set.readPlainCsv(set.plainCsv(rows)), [['a', 'b "x"'], ['1.5', null], [null, 'satu, "dua"\nbaris']]);
});

test('F-15: skewness dan excess kurtosis sama dengan nilai acuan', () => {
  // Nilai acuan dihitung terpisah di R dari rumus F-15.
  const s = shape([1, 2, 2, 3, 3, 3, 4, 9, null]);
  assert.ok(Math.abs(s.skewness - REFERENCE.skewness) < 1e-12 && Math.abs(s.kurtosis - REFERENCE.kurtosis) < 1e-12);
  assert.equal(shape([2, 2, 2, 2]), null);
  assert.equal(shape([1, 2, 3]), null);
});
const REFERENCE = { skewness: 2.076018008801386, kurtosis: 5.066920917799065 };

test('pemeriksaan menemukan kesalahan yang ditanam dan diam pada data bersih', () => {
  const answers = (k) => Array.from({ length: 60 }, (_, i) => wave(i, k));
  const clean = { A1: answers(1.1), A2: answers(2.3), A3: answers(3.7) };
  for (let i = 0; i < 60; i += 1) if (clean.A1[i] === clean.A2[i] && clean.A2[i] === clean.A3[i]) clean.A3[i] = (clean.A3[i] % 5) + 1;
  const scaled = (d) => set.addStep(d, 'variable', { columns: ['c1', 'c2', 'c3'], changes: { low: 1, high: 5 } });
  const keys = (data) => checkData(result(scaled(set.datasetFromColumns(data)), [])).map((f) => f.key);
  const unique = { ...clean, ID: Array.from({ length: 60 }, (_, i) => i) };
  const quiet = checkData(result(set.addStep(scaled(set.datasetFromColumns(unique)), 'variable', { columns: ['c4'], changes: { role: 'indicator', low: 0, high: 60 } }), [])).map((f) => f.key);
  assert.deepEqual(quiet, []);
  const plant = (change) => { const copy = structuredClone(clean); change(copy); return keys(copy); };
  assert.ok(plant((c) => { c.A1[7] = 55; }).includes('range'));
  assert.ok(plant((c) => { c.A1[7] = null; }).includes('missing'));
  assert.ok(plant((c) => { for (const k of ['A1', 'A2', 'A3']) c[k][9] = c[k][2]; }).includes('same'));
  const twice = set.datasetFromFile({ columns: [column('Email', 'text', ['a@b.id', 'c@d.id', 'a@b.id', null, null]), column('X', 'number', [1, 2, 3, 4, 5])], coded: [] }, {});
  assert.ok(checkData(result(twice, [])).some((f) => f.key === 'duplicates' && /3 = 1/.test(f.text)));
  const mixed = set.datasetFromFile({ columns: [column('Gender', 'text', ['Laki-laki', 'laki-laki', 'Perempuan']), column('X', 'number', [1, 2, 3])], coded: [] }, {});
  assert.ok(checkData(result(mixed, [])).some((f) => f.key === 'spelling'));
  assert.ok(plant((c) => { for (const k of ['A1', 'A2', 'A3']) c[k][9] = 4; }).includes('straight'));
  assert.ok(plant((c) => { c.A2.fill(3); }).includes('constant'));
  assert.ok(plant((c) => { c.A2.fill(1); c.A2[0] = 5; }).includes('shape'));
  const typo = set.datasetFromFile({ columns: [column('A1', 'text', [...clean.A1.slice(1).map(String), '4x']), column('A2', 'number', clean.A2)], coded: [] }, {});
  assert.ok(checkData(result(typo, [])).some((f) => f.key === 'type' && /60 \("4x"\)/.test(f.text)));
  const table = result(set.datasetFromColumns({ A: [1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 55] }), []);
  assert.deepEqual(outOfScale(table, table.columns[0]), [{ row: 21, column: 'c1', value: 55 }]);
});

test('F-16: jawaban seragam dinilai dari skor sebelum dibalik', () => {
  const d = use(set.datasetFromColumns({ A: [4, 2], B: [4, 4] }), 'reverse', { columns: ['c2'], low: 1, high: 5 }, []);
  const table = result(d, []);
  assert.deepEqual(straightLiners(table, table.columns.filter((c) => roleOf(table, c) === 'indicator')), [1]);
  assert.equal(columnOf(table, 'c2').role, 'unused');
});

// ---- Temuan tinjauan 0.4, putaran 1 ----
const person = (name = 'Nama') => set.datasetFromFile({ columns: [column(name, 'text', ['Ani Rahasia', 'Budi Rahasia', 'Citra Rahasia']), column('X', 'number', [1, 2, 3])], coded: [] }, {});
const leaks = (dataset, codes = []) => /Rahasia/.test(JSON.stringify(withoutIdentities(dataset, codes)) + preparationCode(withoutIdentities(dataset, codes), codes, quote, vector));

test('B2: identitas tetap tertutup setelah diganti nama, disalin, dihapus, atau langkahnya dibuang', () => {
  const renamed = set.addStep(person(), 'variable', { columns: ['c1'], changes: { name: 'Responden' } });
  assert.ok(!leaks(renamed));
  assert.ok(!leaks(set.addStep(renamed, 'dropColumns', { columns: ['c1'] })));
  assert.ok(!leaks(person('Nama Mahasiswa')));
  assert.ok(!leaks(person('Nama (boleh inisial)')));
  const many = set.datasetFromFile({ columns: [column('Nama pembimbing', 'text', list((i) => `Rahasia ${i}`)), column('Kontak', 'text', list((i) => `0812345678${10 + i}`)), column('Akun', 'text', list((i) => `rahasia${i}@a.id`)), column('X', 'number', list((i) => i))], coded: [] }, {});
  const narrowed = set.addStep(many, 'dropRows', { rows: list((i) => i + 1).slice(5) });
  assert.ok(!/ahasia/.test(JSON.stringify(withoutIdentities(narrowed, []))));
  assert.ok(!/08123/.test(JSON.stringify(withoutIdentities(set.addStep(many, 'variable', { columns: ['c2'], changes: { type: 'number' } }), []))));
  assert.ok(!/ahasia/.test(JSON.stringify(withoutIdentities(set.addStep(many, 'edit', { cells: list((i) => [i + 1, 'c3', null]) }), []))));
  let copied = set.addStep(person('Kode'), 'recode', { column: 'c1', from: ['Ani Rahasia'], to: ['Ani R Rahasia'], type: 'text', ids: ['c3'], names: ['Salinan'] });
  copied = set.addStep(copied, 'variable', { columns: ['c1'], changes: { role: 'identifier' } });
  assert.ok(!leaks(copied));
  assert.ok(!leaks(set.addStep(copied, 'dropColumns', { columns: ['c1'] })));
  let orphan = set.addStep(person(), 'addColumns', { ids: ['c3'], names: ['Panggilan'], types: ['text'] });
  orphan = set.addStep(orphan, 'edit', { cells: [[1, 'c3', 'Ani Rahasia']] });
  assert.ok(!leaks({ ...orphan, steps: orphan.steps.slice(1) }));
  assert.ok(!/Rahasia/.test(toolOf('recode').sentence(copied.steps[0].options, result(person('Kode'), []), () => true)));
});

test('B1: kolom teks tidak dapat tertinggal sebagai indikator', () => {
  const d = sample();
  const off = { ...d, steps: d.steps.map((s) => ({ ...s, on: false })) };
  const view = (dataset) => set.derive({ dataset, codes: '-99' });
  const names = set.renames(view(d), view(off));
  assert.equal(names.indicators.Puas, null);
  assert.equal(names.groups.Puas, 'Puas');
});

test('M3: langkah yang tipe kolomnya tidak cocok lagi gagal dengan alasan, bukan memberi hasil kosong', () => {
  for (const [key, values] of [['filter', { column: 'c4', operator: '>=', values: '3' }], ['cut', { column: 'c4', breaks: '3', labels: 'a;b', name: 'k' }], ['compute', { kind: 'mean', columns: ['c4', 'c3'], name: 'm' }]]) {
    const d = use(sample(), key, values);
    assert.match(replay({ ...d, steps: [{ ...d.steps[0], on: false }, d.steps[1]] }, []).failed.message, /now has the type text/, key);
  }
});

test('saringan teks memakai tulisan di data, dan menolak yang tidak ada', () => {
  assert.equal(result(use(sample(), 'filter', { column: 'c7', operator: '==', values: 'solo' })).rows.length, SIZE / 3);
  assert.throws(() => use(sample(), 'filter', { column: 'c7', operator: '==', values: 'Medan' }), /No respondent has "Medan"/);
});

test('arsip yang mengembang melebihi ukuran tertulisnya ditolak', async () => {
  const { unpack, zip, zipEntries } = await import('../../app/js/zip.js');
  const entries = zipEntries(new Uint8Array(await (await zip({ a: 'x'.repeat(5000) })).arrayBuffer()));
  assert.equal(await unpack(entries.get('a')), 'x'.repeat(5000));
  await assert.rejects(unpack({ ...entries.get('a'), size: 100 }), /lebih besar/);
});

test('angka jawaban yang rusak di file project ditolak', async () => {
  const { answers } = await import('../../app/js/prepare/cells.js');
  assert.equal(answers.valid({ codes: { Setuju: 4 } }), true);
  for (const codes of [null, 'x', { Setuju: '4); system("x"); c(1' }, { Setuju: null }]) assert.equal(answers.valid({ codes }), false);
});

test('keterangan kolom yang bentuknya salah ditolak', () => {
  const broken = (changes) => set.validDataset({ ...sample(), steps: [{ tool: 'variable', options: { columns: ['c2'], changes } }] });
  assert.ok(broken({ missing: [9] }));
  for (const changes of [{ missing: 'abc' }, { values: [1] }, { role: 'x' }, { lain: 1 }]) assert.equal(broken(changes), null);
});

test('N2: nomor 16 angka tidak berubah saat menjadi teks', () => {
  const numbers = [3201234567890121, 3201234567890122, 3201234567890126];
  const d = set.addStep(set.datasetFromColumns({ Nomor: numbers }), 'variable', { columns: ['c1'], changes: { type: 'text' } });
  assert.deepEqual(cells(result(d, []), 'Nomor'), numbers.map(String));
});

test('FR-035: gabung file menolak yang tidak jelas dan menghitung yang cocok', () => {
  const d = sample();
  const base = { file: 'b.csv', part: 2, newId: idMaker(d) };
  const table = result(d);
  assert.throws(() => buildAppend([column('Lain', 'number', [1])], table, { ...base, firstRow: 25 }), /same name/);
  assert.throws(() => buildAppend([column('KP1', 'text', ['4', 'empat'])], table, { ...base, firstRow: 25 }), /row 2 of the new file: "empat"/);
  const other = [column('Kota', 'text', ['Solo', 'SOLO']), column('X', 'number', [1, 2])];
  assert.throws(() => buildJoin(other, table, { ...base, key: id(d, 'Kota'), otherKey: 'Kota' }), /not unique/);
  const good = buildJoin([column('Kota', 'text', ['Solo', 'Ambon']), column('KP1', 'number', [1, 2])], table, { ...base, key: id(d, 'Kota'), otherKey: 'Kota' });
  assert.deepEqual([good.matched, good.unmatched, good.extra], [8, 16, 1]);
  assert.deepEqual(good.options.names, ['KP12'], 'nama yang sudah ada tidak ditimpa');
});

test('FR-035: identitas dari file kedua tidak ikut dibagikan', () => {
  let d = set.datasetFromColumns({ KP1: [1, 2, 3] }, { Kelas: ['a', 'b', 'a'] });
  d = set.addRespondents(d, buildAppend([column('KP1', 'number', [4]), column('Email', 'text', ['rahasia@x.id'])], result(d, []), { file: 'b.csv', part: 2, newId: idMaker(d), firstRow: nextRow(d) }));
  d = set.addStep(d, 'join', buildJoin([column('Kelas', 'text', ['a']), column('Nama dosen', 'text', ['Bu Rahasia'])], result(d, []), { key: 'c2', otherKey: 'Kelas', file: 'c.csv', part: 3, newId: idMaker(d) }).options);
  d = set.addStep(d, 'variable', { columns: [id(d, 'Nama dosen', [])], changes: { role: 'identifier' } });
  const safe = withoutIdentities(d, []);
  assert.ok(!/rahasia/i.test(JSON.stringify(safe) + preparationCode(safe, [], quote, vector)));
  assert.deepEqual(result(safe, []).rows, [1, 2, 3, 4]);
  assert.ok(set.validDataset(JSON.parse(JSON.stringify(d))));
});

test('FR-035: keterangan dan kode missing value kolom gabungan ikut; responden tetap ada walau kolomnya disembunyikan', () => {
  const base = (d) => ({ file: 'b.sav', part: nextPart(d), newId: idMaker(d) });
  let d = set.datasetFromColumns({ KP1: [1, 2, 3] }, { Nama: ['Ani', 'Budi', 'Cici'] });
  const fresh = { ...column('B3', 'number', [99, 4, 5]), label: 'Saya puas', missing: [99], labels: [[1, 'Tidak'], [5, 'Ya']], measure: 'ordinal' };
  d = set.addStep(d, 'join', buildJoin([column('Nama', 'text', ['Ani', 'Budi', 'Cici']), fresh], result(d, []), { ...base(d), key: 'c2', otherKey: 'Nama' }).options);
  const made = result(d, []);
  assert.deepEqual(cells(made, 'B3'), [null, 4, 5], '99 bukan jawaban');
  assert.deepEqual([made.columns.at(-1).label, made.columns.at(-1).values], ['Saya puas', [[1, 'Tidak'], [5, 'Ya']]]);
  assert.match(preparationCode(d, [], quote, vector), /set_missing\(data, 99, "B3"\)/);
  assert.equal(result(withoutIdentities(d, []), []).columns.at(-1).label, 'Saya puas');
  // Kode 9 milik file kedua tidak berlaku di file pertama.
  const ninth = buildAppend([{ ...column('KP1', 'number', [9, 5]), missing: [9] }], result(d, []), { ...base(d), firstRow: nextRow(d) });
  assert.deepEqual(ninth.cells.c1, [null, 5]);
  // Hanya kolom identitas yang cocok.
  d = set.addRespondents(d, buildAppend([column('Nama', 'text', ['Dedi', 'Evi'])], { columns: d.columns }, { ...base(d), firstRow: nextRow(d) }));
  const safe = withoutIdentities(d, []);
  assert.deepEqual(result(safe, []).rows, [1, 2, 3, 4, 5]);
  assert.match(preparationCode(safe, [], quote, vector), /add_rows\(data, 4:5\)|add_rows\(data, c\(4, 5\)\)/);
  assert.equal(set.validDataset({ ...d, steps: d.steps.map((s) => ({ ...s, options: { ...s.options, about: [{ label: 1 }] } })) }), null);
});

test('FR-035: kolom yang dibawa dua file responden tidak bergantung pada urutan atau salah satunya', () => {
  let d = set.datasetFromColumns({ KP1: [1, 2] });
  const grow = (known, rows, towns) => buildAppend([column('KP1', 'number', rows), column('Kota', 'text', towns)], { columns: known }, { file: 'x.csv', part: nextPart(d), newId: idMaker(d), firstRow: nextRow(d) });
  d = set.addRespondents(d, grow(d.columns, [3], ['Solo']));
  d = set.addRespondents(d, grow([...d.columns, { id: 'c2', name: 'Kota', added: 'Kota', type: 'text' }], [4, 5], ['Bali', 'Aceh']));
  assert.deepEqual(cells(result(d, []), 'Kota'), [null, null, 'Solo', 'Bali', 'Aceh']);
  assert.deepEqual(cells(result({ ...d, steps: [...d.steps].reverse() }, []), 'Kota'), [null, null, 'Bali', 'Aceh', 'Solo']);
  assert.deepEqual(cells(result({ ...d, steps: [{ ...d.steps[0], on: false }, d.steps[1]] }, []), 'Kota'), [null, null, 'Bali', 'Aceh']);
});

test('FR-034: pertanyaan skala yang hanya ujungnya berlabel tetap indikator', () => {
  const about = { type: 'number', measure: 'nominal', labels: [[1, 'Tidak'], [5, 'Ya']] };
  const d = set.datasetFromFile({ coded: [], columns: [{ name: 'KP1', values: [1, 3, 5, 2], ...about }, { name: 'JK', values: [1, 5, 5, 1], ...about }] }, {});
  const { table } = replay(d);
  assert.deepEqual(table.columns.map((c) => roleOf(table, c)), ['indicator', 'group']);
});

test('FR-035: kunci yang keliru dikenali dari kolom lain yang isinya berbeda', () => {
  const d = set.datasetFromColumns({ No: [1, 2, 3, 4] }, { ID: ['a', 'b', 'c', 'd'] });
  const other = [column('No', 'number', [1, 2, 3, 4]), column('ID', 'text', ['d', 'c', 'b', 'a'])];
  const join = (key, otherKey) => buildJoin(other, result(d, []), { key, otherKey, file: 'x', part: 2, newId: idMaker(d) });
  assert.deepEqual(join('c1', 'No').differs, ['ID']);
  assert.deepEqual(join('c2', 'ID').differs, [], 'nomor urut wajar berbeda');
});

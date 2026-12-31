import assert from 'node:assert/strict';
import test from 'node:test';
import * as edit from '../../inst/app/js/model.js';
import { formatNumber, formatP } from '../../inst/app/js/format.js';

const at = { x: 0, y: 0 };
const sample = () => {
  let model = edit.emptyModel();
  for (const name of ['A', 'B', 'C']) model = edit.addConstruct(model, [`${name}1`, `${name}2`], at, name);
  return edit.addPath(edit.addPath(model, 'A', 'B'), 'B', 'C');
};

test('jalur ganda, putaran, dan ke diri sendiri ditolak', () => {
  assert.throws(() => edit.addPath(sample(), 'A', 'B'), /sudah ada/);
  assert.throws(() => edit.addPath(sample(), 'C', 'A'), /putaran/);
  assert.throws(() => edit.addPath(sample(), 'A', 'A'), /dirinya sendiri/);
});

test('mengganti nama ikut mengubah jalur, tanpa mengubah model lama', () => {
  const before = sample();
  const after = edit.renameConstruct(before, 'B', ' Baru ');
  assert.deepEqual(after.paths, [['A', 'Baru'], ['Baru', 'C']]);
  assert.deepEqual(before.paths, [['A', 'B'], ['B', 'C']]);
  assert.throws(() => edit.renameConstruct(before, 'B', 'C'), /sudah dipakai/);
  assert.throws(() => edit.renameConstruct(before, 'B', ' '), /kosong/);
});

test('menghapus konstruk ikut menghapus jalurnya', () => {
  assert.deepEqual(edit.removeConstruct(sample(), 'B').paths, []);
});

test('awalan nama membentuk konstruk; kolom tunggal diabaikan', () => {
  const model = edit.constructsFromPrefixes(edit.emptyModel(), ['KUA1', 'KUA2', 'loy_1', 'loy_2', 'umur', 'id1']);
  assert.deepEqual(model.constructs.map((c) => [c.name, c.indicators]), [['KUA', ['KUA1', 'KUA2']], ['loy', ['loy_1', 'loy_2']]]);
});

test('masalah model dijelaskan sebelum dihitung', () => {
  assert.equal(edit.problem(sample()), null);
  assert.match(edit.problem(edit.emptyModel()), /dua konstruk/);
  assert.match(edit.problem(edit.removePath(sample(), 'B', 'C')), /"C"/);
  assert.match(edit.problem(edit.updateConstruct(sample(), 'A', { indicators: [] })), /"A"/);
});

test('letak tidak mengubah struktur, dan rapikan mengurutkan dari kiri', () => {
  const tidy = edit.arrange(sample());
  assert.deepEqual(edit.structure(tidy), edit.structure(sample()));
  assert.deepEqual(tidy.constructs.map((c) => c.x), [0, 300, 600]);
});

test('angka ditulis dengan koma desimal', () => {
  assert.equal(formatNumber(0.4296), '0,430');
  assert.equal(formatNumber(undefined), '–');
  assert.equal(formatP(0.0001), '< 0,001');
});

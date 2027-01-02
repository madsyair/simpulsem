import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyCodes, countCode, isData, parseCodes, shortName, summarise } from '../../app/js/data.js';
import { formatNumber, formatP } from '../../app/js/format.js';
import { arrange, collisions, indicatorBoxes, obstaclesOf, pointAt, routePaths, SIZE, wrapText } from '../../app/js/layout.js';
import { ipmaChart, ipmaGroups } from '../../app/js/ipma.js';
import { ncaCharts } from '../../app/js/nca.js';
import * as edit from '../../app/js/model.js';
import { curves, slopeChart } from '../../app/js/slopes.js';

const at = { x: 0, y: 0 };
const build = (names, paths, items = 2) => paths.reduce((m, p) => edit.addPath(m, ...p),
  names.reduce((m, n) => edit.addConstruct(m, Array.from({ length: items }, (_, k) => `${n}${k + 1}`), at, n), edit.emptyModel()));
const sample = () => build(['A', 'B', 'C'], [['A', 'B'], ['B', 'C']]);

test('jalur ganda, putaran, dan ke diri sendiri ditolak dengan alasan', () => {
  assert.throws(() => edit.addPath(sample(), 'A', 'B'), /already exists/);
  assert.throws(() => edit.addPath(sample(), 'C', 'A'), /already a route from A to C.*loop/);
  assert.throws(() => edit.addPath(sample(), 'A', 'A'), /point to itself/);
  assert.deepEqual(edit.reversePath(sample(), 'A', 'B').paths, [['B', 'C'], ['B', 'A']]);
});

test('mengganti nama ikut mengubah jalur, tanpa mengubah model lama', () => {
  const before = sample();
  assert.deepEqual(edit.renameConstruct(before, 'B', ' Baru ').paths, [['A', 'Baru'], ['Baru', 'C']]);
  assert.deepEqual(before.paths, [['A', 'B'], ['B', 'C']]);
  assert.throws(() => edit.renameConstruct(before, 'B', 'C'), /already used/);
  assert.throws(() => edit.renameConstruct(before, 'B', ' '), /needs a name/);
});

test('memindahkan butir melepasnya dari pemilik lama', () => {
  const moved = edit.assignIndicators(sample(), 'B', ['A1']);
  assert.deepEqual(moved.constructs.map((c) => c.indicators), [['A2'], ['B1', 'B2', 'A1'], ['C1', 'C2']]);
  assert.deepEqual(edit.releaseIndicator(sample(), 'A1').constructs[0].indicators, ['A2']);
  assert.deepEqual(edit.removeConstruct(sample(), 'B').paths, []);
});

test('awalan nama membentuk kelompok; kolom tunggal diabaikan', () => {
  const groups = edit.prefixGroups(['KUA1', 'KUA2', 'loy_1', 'loy_2', 'umur', 'id1']);
  assert.deepEqual([...groups], [['KUA', ['KUA1', 'KUA2']], ['loy', ['loy_1', 'loy_2']]]);
});

test('petunjuk menyebut yang belum lengkap', () => {
  assert.equal(edit.problem(sample()), null);
  assert.equal(edit.problem(edit.emptyModel()).kind, 'few');
  assert.equal(edit.problem(edit.removePath(sample(), 'B', 'C')).construct, 'C');
  assert.equal(edit.problem(edit.updateConstruct(sample(), 'A', { indicators: [] })).construct, 'A');
});

test('proyek rusak atau jahat ditolak', () => {
  const data = Object.fromEntries(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((n) => [n, [1, 2]]));
  assert.deepEqual(edit.structure(edit.validModel(sample(), data)), edit.structure(sample()));
  assert.equal(edit.validModel({ constructs: [{ name: 'A' }], paths: [] }, data), null);
  assert.equal(edit.validModel({ ...sample(), paths: [['A', 'B'], ['B', 'A']] }, data), null);
  assert.equal(edit.validModel(sample(), { A1: [1] }), null);
  assert.equal(edit.validModel({ constructs: [{ name: 'A', mode: 'reflective', indicators: ['constructor'] }], paths: [] }, data), null);
  assert.equal(isData({ a: [1, null] }), true);
  for (const bad of [null, [], {}, { a: 1 }, { a: [1], b: [1, 2] }, { a: ['x'] }]) assert.equal(Boolean(isData(bad)), false);
});

test('tata letak: tidak ada kotak bertumpuk dan tidak ada jalur menembus objek lain', () => {
  const names = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
  const models = [
    build(['A', 'M', 'Y'], [['A', 'M'], ['M', 'Y'], ['A', 'Y']], 3),
    build(['A', 'M', 'N', 'Y'], [['A', 'M'], ['M', 'N'], ['N', 'Y'], ['A', 'Y'], ['A', 'N'], ['M', 'Y']], 4),
    build(names, [['K1', 'K3'], ['K2', 'K3'], ['K3', 'K4'], ['K4', 'K5'], ['K5', 'K6'], ['K3', 'K6']], 10),
  ].map((m) => arrange(m));
  for (const model of models) {
    const boxes = model.constructs.flatMap((c) => indicatorBoxes(model, c));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= SIZE.boxWidth || Math.abs(a.y - b.y) >= SIZE.boxHeight, `${a.name} menimpa ${b.name}`);
    }
    for (const route of routePaths(model)) assert.equal(collisions(route, obstaclesOf(model, true), route.from, route.to), 0, `${route.from} ke ${route.to}`);
  }
});

test('kode kosong, ringkasan, dan nama pendek', () => {
  assert.deepEqual(parseCodes('−99; -98,97'), [-99, -98, 97]);
  assert.throws(() => parseCodes('-99 empty'), /empty/);
  const raw = { a: [1, -99, 3], 'Saya merasa puas': [2, 2, null] };
  assert.deepEqual(applyCodes(raw, [-99]).a, [1, null, 3]);
  assert.equal(countCode(raw, -99), 1);
  assert.deepEqual(summarise(applyCodes(raw, [-99]))[0], { name: 'a', missing: 1, mean: 2, min: 1, max: 3, distinct: 2 });
  const table = { columns: [{ id: 'c1', name: 'a', type: 'number' }, { id: 'c2', name: 'Saya sering kecewa', type: 'number', role: 'unused' }, { id: 'c3', name: 'Saya merasa puas', type: 'number' }, { id: 'c4', name: 'Saya sering kecewa_r', type: 'number', from: 'c2' }] };
  assert.deepEqual(['a', 'Saya merasa puas', 'Saya sering kecewa_r', 'Bukan kolom data'].map((name) => shortName(table, name)), ['a', 'P3', 'P2_r', 'Bukan kolom data'], 'nomor tidak bergeser setelah skor dibalik');
  assert.deepEqual(wrapText('Kepuasan terhadap layanan akademik'), ['Kepuasan', 'terhadap…']);
});

test('angka mengikuti bahasa; bawaannya Inggris', () => {
  assert.equal(formatNumber(0.4296), '0.430');
  assert.equal(formatNumber(-0.0001), '0.000');
  assert.equal(formatNumber(undefined), '–');
  assert.equal(formatP(0.0001), '< 0.001');
});

test('nomor versi sama di semua tempat', () => {
  const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
  const { version } = JSON.parse(read('package.json'));
  assert.match(read('DESCRIPTION'), new RegExp(`^Version: ${version}$`, 'm'));
  assert.match(read('R/analysis.R'), new RegExp(`ENGINE_VERSION <- "${version}"`));
  assert.match(read('CITATION.cff'), new RegExp(`^version: "?${version}`, 'm'));
  assert.equal(read('app/index.html').split(version).length, 4); // tajuk dan dua contoh sitasi
});

test('angka jalur tidak tercoret jalur lain', () => {
  const names = ['A', 'B', 'C', 'D', 'E', 'F'];
  const model = arrange({ constructs: names.map((name) => ({ name, mode: 'reflective', indicators: [`${name}1`], x: 0, y: 0 })),
    paths: [['A', 'D'], ['B', 'D'], ['C', 'D'], ['A', 'E'], ['B', 'E'], ['C', 'E'], ['D', 'F'], ['E', 'F']] }, false);
  const routes = routePaths(model, false);
  for (const route of routes) {
    for (const other of routes.filter((r) => r !== route)) {
      for (let i = 0; i <= 80; i += 1) {
        const p = pointAt(other, i / 80);
        assert.ok(Math.abs(p.x - route.label.x) >= 20 || Math.abs(p.y - route.label.y) >= 9, `${other.from}-${other.to} mencoret ${route.from}-${route.to}`);
      }
    }
  }
});

const base = () => ({ ...edit.emptyModel(),
  constructs: ['A', 'B', 'C', 'D'].map((name, k) => ({ name, mode: 'reflective', indicators: [`${name}1`], x: 0, y: k * 100 })), paths: [['A', 'D'], ['B', 'D'], ['C', 'D']] });

test('interaksi: main effect dibuat, ganti nama ikut, dan hapus jalur menghapusnya', () => {
  let model = { ...base(), paths: [['A', 'D'], ['B', 'C'], ['C', 'D']] };
  model = edit.addInteraction(model, 'A', 'B', 'D');
  assert.ok(model.paths.some((p) => p.join() === 'B,D'));
  assert.equal(edit.termName(model, ['B', 'A', 'C']), 'A × B');
  assert.throws(() => edit.addInteraction(model, 'B', 'A', 'D'));
  assert.throws(() => edit.addInteraction(model, 'D', 'A', 'C'));
  model = edit.addInteraction(model, 'A', 'A', 'D');
  model = edit.renameConstruct(model, 'A', 'Harga');
  assert.deepEqual(model.interactions, [['Harga', 'B', 'D'], ['Harga', 'Harga', 'D']]);
  assert.equal(edit.targetOfEdge(model, 'Harga²', 'D').type, 'interaction');
  assert.equal(edit.removePath(model, 'B', 'D').interactions.length, 1);
  assert.equal(edit.removeConstruct(model, 'Harga').interactions.length, 0);
});

test('higher-order construct: jalur komponen pindah dan komponen tidak bisa dihubungkan', () => {
  const moderated = edit.addInteraction(edit.addInteraction(base(), 'A', 'C', 'D'), 'A', 'B', 'D');
  const joined = edit.addHigher(moderated, ['A', 'B'], { x: 0, y: 0 }, 'H');
  assert.deepEqual(joined.model.interactions, [['H', 'C', 'D']]);
  assert.deepEqual(joined.dropped, ['A × B → D']);
  const loop = edit.addHigher({ ...base(), paths: [['A', 'C'], ['C', 'B'], ['B', 'D']] }, ['A', 'B'], { x: 0, y: 0 }, 'H');
  assert.deepEqual(loop.dropped, ['C → B']);
  assert.equal(edit.problem(edit.renameConstruct(edit.addHigher(base(), ['A', 'B'], { x: 0, y: 0 }, 'H').model, 'A', 'B1')).kind, 'clash');
  let { model } = edit.addHigher(base(), ['A', 'B'], { x: 0, y: 0 }, 'H');
  assert.deepEqual(model.paths, [['H', 'D'], ['C', 'D']]);
  assert.match(edit.pathProblem(model, 'A', 'C'), /component/);
  assert.equal(edit.problem(model), null);
  const data = Object.fromEntries(['A1', 'B1', 'C1', 'D1'].map((name) => [name, [1, 2]]));
  assert.deepEqual(edit.structure(edit.validModel(structuredClone(model), data)), edit.structure(model));
  const arranged = arrange(model);
  const at = (name) => edit.findConstruct(arranged, name);
  assert.ok(at('A').x < at('H').x && at('H').x < at('D').x);
  model = edit.releaseComponent(model, 'H', 'A');
  assert.equal(edit.problem(model).kind, 'thin');
});

test('garis simple slope mengikuti koefisien', () => {
  const [high, , low] = curves({ predictor: 'X', moderator: 'M', target: 'Y', effects: [0.4, 0.3, 0.2, 0] });
  assert.ok(Math.abs(high.at(1) - high.at(0) - 0.6) < 1e-12);
  assert.ok(Math.abs(low.at(1) - low.at(0) - 0.2) < 1e-12);
  assert.ok(slopeChart({ predictor: '<X>', moderator: '<X>', target: 'Y', effects: [0.4, 0.4, 0.2, 1] }).includes('&lt;X&gt;'));
});

test('IPMA: hanya tujuan dengan dua konstruk atau lebih yang digambar, dan nama diloloskan', () => {
  const table = { values: [['Y', 'Y', 'Z'], ['<A>', 'B', 'Y'], [0.5, 0.2, 0.4], [40, 60, 50]] };
  const groups = ipmaGroups(table);
  assert.deepEqual(groups.map(([target]) => target), ['Y']);
  const averages = [{ target: 'Y', importance: 0.35, performance: 50 }];
  const picture = ipmaChart(groups[0], { averages, sound: true });
  assert.ok(picture.includes('<rect') && !ipmaChart(groups[0], { averages, sound: false }).includes('<rect'));
  assert.ok(picture.includes('&lt;A&gt;') && !picture.includes('NaN'));
});

test('F-21: pada cIPMA, lingkaran putih membesar menurut persentase di bawah tingkat yang diperlukan', () => {
  const group = ['Y', [{ name: 'A', importance: 0.5, performance: 40 }, { name: 'B', importance: 0.2, performance: 60 }, { name: 'C', importance: 0.3, performance: 50 }]];
  const picture = ipmaChart(group, { averages: [{ target: 'Y', importance: 0.35, performance: 50 }], sound: true },
    [{ construct: 'A', necessary: true, below: 25 }, { construct: 'B', necessary: false, below: 0 }, { construct: 'C', necessary: true, below: null }]);
  const circles = [...picture.matchAll(/ r="([\d.]+)" fill="(#\w+)"/g)].map(([, r, fill]) => [Number(r), fill]);
  assert.deepEqual(circles, [[14, '#fff'], [6, '#14506b'], [6, '#fff']]);
});

test('F-21: grafik NCA memotong garis lurus pada batas grafik dan menerima satu titik', () => {
  const [stairs, line] = ncaCharts({ plots: [
    { target: 'Y', construct: '<X>', x: 0, y: 100, peer_x: 0, peer_y: 100, line: [], effect: 0, p: 1, necessary: false },
    { target: 'Y', construct: 'X', x: [0, 100], y: [0, 100], peer_x: [0, 100], peer_y: [0, 100], line: [-50, 150], effect: 0.5, p: 0.0005, necessary: true },
  ] });
  assert.ok(stairs.includes('&lt;X&gt;') && !stairs.includes('NaN'));
  assert.ok(line.includes('p &lt; 0.001') && !line.includes('NaN'));
  const [x1, , x2] = /M([\d.]+) ([\d.]+)L([\d.]+)/.exec(line).slice(1).map(Number);
  assert.ok(x1 > 62 && x2 < 308, 'garis mulai di y = 0 dan berhenti di y = 100');
});

test('F-23: pertanyaan global ikut model, hilang bila konstruknya reflektif, dan diperiksa saat membuka file', () => {
  const data = { a: [1], b: [1], g: [1] };
  let model = edit.addConstruct(edit.emptyModel(), ['a', 'b'], { x: 0, y: 0 }, 'F');
  model = edit.updateConstruct(edit.setMode(model, 'F', 'formative'), 'F', { global: 'g' });
  assert.deepEqual([...edit.usedColumns(model)], ['a', 'b', 'g']);
  assert.equal(edit.validModel(model, data).constructs[0].global, 'g');
  assert.equal(edit.validModel(edit.updateConstruct(model, 'F', { global: 'a' }), data), null);
  assert.equal(edit.keepIndicators(model, new Set(['a', 'b'])).constructs[0].global, undefined);
  assert.equal(edit.setMode(model, 'F', 'reflective').constructs[0].global, undefined);
});

test('interaksi tiga arah membawa jalur dan interaksi dua arahnya', () => {
  const four = ['A', 'B', 'C', 'D'].reduce((next, name, k) => edit.addConstruct(next, [`${name}1`, `${name}2`], { x: k * 200, y: 0 }, name), edit.emptyModel());
  const base = edit.addInteraction(edit.addPath(four, 'A', 'D'), 'A', 'B', 'D');
  assert.deepEqual(edit.secondModerators(base, ['A', 'B', 'D']), ['C']);
  const model = edit.addThreeWay(base, 'A', 'B', 'D', 'C');
  assert.deepEqual(model.paths, [['A', 'D'], ['B', 'D'], ['C', 'D']]);
  assert.deepEqual(model.interactions, [['A', 'B', 'D'], ['A', 'C', 'D'], ['B', 'C', 'D'], ['A', 'B', 'D', 'C']]);
  assert.equal(edit.termName(model, ['C', 'A', 'D', 'B']), 'A × B × C');
  assert.match(edit.threeWayProblem(model, 'B', 'C', 'D', 'A'), /already exists|sudah ada/);
  assert.match(edit.threeWayProblem(base, 'A', 'B', 'D', 'D'), /different|berbeda/);
  // Menghapus interaksi dua arah atau jalurnya ikut menghapus interaksi tiga arah; kebalikannya tidak.
  assert.equal(edit.removeInteraction(model, edit.interactionKey(['B', 'C', 'D'])).interactions.length, 2);
  assert.equal(edit.removeInteraction(model, edit.interactionKey(['A', 'B', 'D', 'C'])).interactions.length, 3);
  assert.deepEqual(edit.removePath(model, 'C', 'D').interactions, [['A', 'B', 'D']]);
  assert.deepEqual(edit.renameConstruct(model, 'C', 'Umur').interactions.at(-1), ['A', 'B', 'D', 'Umur']);
  // Menggabungkan dua faktornya tidak menyisakan interaksi tiga arah.
  const joined = edit.addHigher(model, ['A', 'B'], { x: 0, y: 0 }, 'H');
  assert.deepEqual(joined.model.interactions, [['H', 'C', 'D']]);
  assert.ok(joined.dropped.includes('A × B × C → D'));
});

test('nama konstruk yang diganti juga berganti di model pembanding', () => {
  const one = (names, paths) => ({ constructs: names.map((name) => ({ name, mode: 'reflective', indicators: [`${name}1`] })), paths, interactions: [] });
  const rivals = [{ name: 'Model 1', model: one(['A', 'B'], [['A', 'B']]) }, { name: 'Model 2', model: one(['A', 'B', 'C'], [['A', 'B'], ['C', 'B']]) }];
  const renamed = edit.renameInRivals(rivals, 'B', ' C ');
  assert.deepEqual(renamed[0].model.paths, [['A', 'C']]);
  assert.equal(renamed[1], rivals[1]); // C sudah dipakai konstruk lain di sana
});

test('interaksi yang ikut terhapus dapat disebut', () => {
  const model = { constructs: [], paths: [], interactions: [['X', 'W', 'Y'], ['X', 'X', 'Y']] };
  assert.deepEqual(edit.lostInteractions([...model.interactions, ['X', 'W', 'Y', 'Z']], model), ['X × W × Z → Y']);
  assert.deepEqual(edit.lostInteractions(model.interactions, { ...model, interactions: [] }), ['X × W → Y', 'X² → Y']);
});

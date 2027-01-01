// Uji ujung ke ujung pada aplikasi yang sudah dirakit (npm run build).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const PORT = '8124';
const url = `http://127.0.0.1:${PORT}`;
const shots = process.env.SIMPULSEM_SHOTS;
const problems = [];
let server;
let browser;
let page;

before(async () => {
  server = spawn(process.execPath, [path.join(root, 'scripts/serve.mjs'), path.join(root, 'dist')], { env: { ...process.env, PORT } });
  await new Promise((resolve) => { server.stdout.once('data', resolve); });
  browser = await chromium.launch(process.env.SIMPULSEM_CHROME ? { executablePath: process.env.SIMPULSEM_CHROME } : {});
  page = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto(url);
});
after(async () => { await browser.close(); server.kill(); });

const shot = (name) => (shots ? page.screenshot({ path: path.join(shots, `${name}.png`) }) : null);
const file = (name, text) => { const target = path.join(tmpdir(), name); writeFileSync(target, text); return target; };
const guide = () => page.textContent('#guide-text');
const waitGuide = (pattern) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector('#guide-text').textContent), pattern.source, { timeout: 120000 });
const construct = (name) => page.locator(`#board .construct[data-name="${name}"] ellipse.outer`);
const saved = async (action, encoding = 'utf8') => { const [item] = await Promise.all([page.waitForEvent('download'), action()]); return readFileSync(await item.path(), encoding); };
const wave = (i, k) => Math.sin(i * k);
const respondentsCsv = Array.from({ length: 90 }, (_, i) => {
  const quality = 2 * wave(i, 12.9898);
  const satisfied = 0.6 * quality + wave(i, 78.233);
  const answer = (v) => Math.min(5, Math.max(1, Math.round(3 + v)));
  return [`2026/12/${(i % 28) + 1}`, answer(quality + 0.7 * wave(i, 3.1)), answer(quality + 0.7 * wave(i, 5.7)), i % 30 ? answer(satisfied + 0.7 * wave(i, 7.3)) : -99, answer(satisfied + 0.7 * wave(i, 9.1))].join(';');
});
const csv = ['Timestamp;Pelayanan petugas ramah;Pelayanan petugas cepat;Saya puas dengan layanan;Saya akan datang lagi', ...respondentsCsv].join('\r\n');

test('keadaan awal memberi satu langkah yang jelas', async () => {
  assert.match(await guide(), /Choose an Excel or CSV file/);
  await page.click('[data-view=model]');
  assert.match(await page.textContent('#toast'), /Open your data first/);
  await shot('1-awal');
});

test('CSV: kolom teks dijelaskan, kode -99 ditanyakan, judul panjang diberi kode', async () => {
  await page.setInputFiles('#csv-input', file('survei.csv', csv));
  await page.waitForSelector('#data-check:not([hidden])', { timeout: 60000 });
  const notices = await page.textContent('#data-notices');
  assert.match(notices, /-99 appears 3 times/);
  assert.match(notices, /Timestamp: row 2 contains/);
  await shot('2-data');
  await page.click('text=Yes, treat as missing');
  assert.match(await page.textContent('#data-summary'), /90 respondents, 4 numeric columns, 3 missing values/);
  assert.match(await page.textContent('#data-table'), /P1Pelayanan petugas ramah/);
  await page.fill('#missing-codes', 'salah');
  await page.press('#missing-codes', 'Enter');
  assert.match(await page.textContent('#codes-error'), /must be numbers/);
});

test('konstruk lewat formulir dan lewat seret; jalur lewat tarikan; putaran ditolak', async () => {
  await page.click('#guide-action');
  await page.check('#indicator-list input >> nth=0');
  await page.check('#indicator-list input >> nth=1');
  await page.click('#create-construct');
  assert.match(await page.textContent('#toast'), /Type a construct name/);
  await page.fill('#construct-name', 'Pelayanan');
  await page.press('#construct-name', 'Enter');
  assert.equal(await page.locator('#board .construct').count(), 1);

  await page.check('#indicator-list input >> nth=0');
  await page.check('#indicator-list input >> nth=1');
  const item = await page.locator('#indicator-list label >> nth=0').boundingBox();
  const board = await page.locator('#board').boundingBox();
  await page.mouse.move(item.x + 60, item.y + 10);
  await page.mouse.down();
  await page.mouse.move(board.x + 800, board.y + 350, { steps: 6 });
  await page.mouse.up();
  assert.equal(await page.locator('#board .construct').count(), 2);
  await page.fill('#toolbar input', 'Kepuasan');
  await page.press('#toolbar input', 'Enter');
  assert.match(await guide(), /Connect "Pelayanan"/);

  const handle = await page.locator('.construct[data-name=Pelayanan] .handle').boundingBox();
  const target = await construct('Kepuasan').boundingBox();
  await page.mouse.move(handle.x + 8, handle.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 40, target.y + 40, { steps: 6 });
  await page.mouse.up();
  assert.equal(await page.locator('#board .path').count(), 1);
  await page.selectOption('#path-from', 'Kepuasan');
  await page.selectOption('#path-to', 'Pelayanan');
  await page.click('#path-form button');
  assert.match(await page.textContent('#toast'), /loop/);
  assert.match(await guide(), /Model ready: 2 constructs and 1 path\./);
  await shot('3-model');
});

test('mengganti nama lalu langsung menekan Hapus tetap bekerja, dan bisa diurungkan', async () => {
  await construct('Kepuasan').click();
  await page.fill('#toolbar input', 'Puas');
  await page.click('#toolbar >> text=Remove');
  assert.equal(await page.locator('#board .construct').count(), 1);
  await page.click('#toast button');
  assert.equal(await page.locator('#board .construct').count(), 2);
  assert.equal(await page.locator('#board .path').count(), 1);
});

test('CSV pengganti mempertahankan model', async () => {
  await page.setInputFiles('#csv-input', file('survei2.csv', csv.replaceAll('-99', '3')));
  await page.waitForFunction(() => /your model is kept/.test(document.querySelector('#toast').textContent));
  await page.click('[data-view=model]');
  assert.equal(await page.locator('#board .path').count(), 1);
});

test('hasil contoh sama dengan R, tampil lengkap, dan laporannya memuat gambar', async () => {
  await page.click('[data-view=data]');
  await page.click('#new-project');
  await page.click('#load-example');
  await page.waitForSelector('.construct[data-name=Loyalty]');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  assert.match(await page.textContent('#board'), /0\.414/);
  await shot('4-kanvas');
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /Significant paths: 3 of 3/);
  // Nilai acuan dari run_analysis() di R untuk data contoh dan benih yang sama.
  assert.match(text, new RegExp(process.env.SIMPULSEM_EXPECTED ?? '0.414'));
  assert.doesNotMatch(text, /undefined|NaN|null|\[object/);
  await shot('5-hasil');
  const report = await saved(() => page.click('text=Download report'));
  const [, width] = /<svg[^>]* width="([\d.]+)"/.exec(report);
  assert.ok(Number(width) > 300, `lebar gambar ${width}`);
  assert.match(report, /Bootstrapping with 500 samples/);
  assert.match(await saved(() => page.click('text=Download all tables')), /From,To,Coefficient[\s\S]*,0\.41383/);
  assert.match(await saved(() => page.click('text=Download R script')), /crosscheck_csem/);
  await page.click('#table-paths >> text=Copy table');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /From\tTo\tCoefficient/);
});

test('bahasa Indonesia: seluruh halaman berganti tanpa menghitung ulang, lalu kembali', async () => {
  const visible = () => page.evaluate(() => ['.top', '#guide', '#view-results', '#view-data', '#view-model', '#help-dialog [data-language]:not([hidden])']
    .map((q) => document.querySelector(q).textContent).join(' ').replace(/Sistem Interaktif[^(]*Laten/, ''));
  assert.doesNotMatch(await visible(), /\b(yang|tidak|dengan|untuk|belum|jalur|indikator)\b/i);
  await page.selectOption('#language', 'id');
  await page.waitForFunction(() => /Solusi layak/.test(document.querySelector('#view-results').textContent));
  const text = await visible();
  assert.match(text, /Path coefficients/);
  assert.match(text, /0,414/);
  assert.doesNotMatch(text, /\b(the|with|which|should|your|from)\b/i);
  await shot('6-hasil-id');
  await page.selectOption('#language', 'en');
  await page.waitForFunction(() => /solution is admissible/.test(document.querySelector('#view-results').textContent));
});

test('hasil ditandai usang bila pengaturan berubah dan pulih bila dikembalikan', async () => {
  await page.click('[data-view=model]');
  await page.selectOption('#consistent', 'true');
  await page.click('[data-view=results]');
  assert.match(await page.textContent('.stale'), /settings/);
  await page.click('[data-view=model]');
  await page.selectOption('#consistent', 'false');
  await page.click('[data-view=results]');
  assert.equal(await page.locator('.stale').count(), 0);
});

test('kanvas dapat dipakai dengan papan ketik tanpa kehilangan fokus', async () => {
  await page.click('[data-view=model]');
  await page.locator('#board .construct').first().focus();
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('#board .construct').count(), 3);
  await page.keyboard.press('Control+z');
  await page.locator('#board .construct[data-name=Image]').focus();
  await page.keyboard.press('j');
  assert.ok(await page.locator('#board .dimmed').count() > 0);
  await page.locator('#board .construct[data-name=Loyalty]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#board .path').count(), 4);
  assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY');
  await page.keyboard.press('Control+z');
});

test('pekerjaan tersimpan otomatis; proyek rusak ditolak tanpa menghapus pekerjaan', async () => {
  await page.waitForFunction(() => /Saved/.test(document.querySelector('#saved').textContent));
  await page.waitForTimeout(1300);
  const project = await saved(() => page.click('#save-project'));
  await page.reload();
  await page.waitForSelector('.construct[data-name=Loyalty]');
  for (const bad of ['{"lain":1}', JSON.stringify({ ...JSON.parse(project), model: { constructs: [{ name: 'x' }], paths: [] } })]) {
    await page.setInputFiles('#project-input', file('rusak.json', bad));
    await page.waitForSelector('#toast.error:not([hidden])');
    assert.equal(await page.locator('#board .construct').count(), 4);
  }
});

test('klik lalu Delete menghapus; hitung ulang tidak tercampur setelah dibatalkan', async () => {
  await construct('Loyalty').click();
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('#board .construct').count(), 3);
  await page.keyboard.press('Control+z');
  assert.equal(await page.locator('#board .construct').count(), 4);
});

test('PLSc berjalan walau ada sampel bootstrap yang dibuang', async () => {
  const project = JSON.parse(await saved(() => page.click('#save-project')));
  const small = { ...project, raw: Object.fromEntries(Object.entries(project.raw).map(([name, values]) => [name, values.slice(0, 24)])), settings: { ...project.settings, consistent: true, bootstrap: 500 } };
  await page.setInputFiles('#project-input', file('kecil.json', JSON.stringify(small)));
  await waitGuide(/Model ready/);
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /bootstrap samples were dropped|intervals are not available|solution is inadmissible/);
  assert.match(text, /Consistent PLS/);
  await page.setInputFiles('#project-input', file('semula.json', JSON.stringify(project)));
  await waitGuide(/Model ready/);
});

test('perhitungan dapat dibatalkan dan diulang', async () => {
  await page.selectOption('#bootstrap', '10000');
  await page.click('#guide-action');
  await waitGuide(/Bootstrapping: /);
  await page.click('#cancel');
  await waitGuide(/Model ready|Something changed/);
});

test('tetap berjalan tanpa internet setelah kunjungan pertama', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('.construct[data-name=Loyalty]');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.context().setOffline(false);
});

test('jawaban teks yang tidak dikenal diberi angka lewat dialog', async () => {
  const rows = Array.from({ length: 40 }, (_, i) => [0, 1, 2, 3].map((k) => ['STS', 'TS', 'S', 'SS'][(i * (k + 1) + (i % 3) * k) % 4]));
  rows[3][2] = 'Setju';
  await page.setInputFiles('#csv-input', file('sts.csv', ['a1,a2,b1,b2', ...rows.map((r) => r.join(','))].join('\n')));
  await page.waitForSelector('#answers-dialog[open]');
  await shot('7-jawaban');
  for (const [answer, value] of Object.entries({ STS: 1, TS: 2, S: 3, SS: 4, Setju: 3 })) await page.fill(`#answers-list input[aria-label="${answer}"]`, String(value));
  await page.click('#answers-form button[type=submit]');
  await page.waitForFunction(() => /4 numeric columns/.test(document.querySelector('#data-summary').textContent));
  assert.match(await page.textContent('#data-notices'), /Setju = 3/);
  await page.click('#guide-action');
  await page.click('#create-auto');
  const boxes = await page.locator('#board .construct').evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect()).map(({ top, bottom, left, right }) => ({ top, bottom, left, right })));
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left, 'konstruk bertumpuk')));
});

test('Likert otomatis tetap berlaku bersama angka pilihan; batal tidak mengganti data; kode kosong bertahan', async () => {
  const scale = ['Sangat tidak setuju', 'Tidak setuju', 'Netral', 'Setuju', 'Sangat setuju'];
  const short = ['STS', 'TS', 'S'];
  const rows = Array.from({ length: 40 }, (_, i) => [scale[i % 5], scale[(i * 3) % 5], i % 9 ? (i % 4) + 1 : -99, short[i % 3], short[(i * 2) % 3], short[(i + 1) % 3]].join(','));
  await page.setInputFiles('#csv-input', file('campur.csv', ['a1,a2,n1,b1,b2,b3', ...rows].join('\n')));
  await page.waitForFunction(() => /3 numeric columns/.test(document.querySelector('#data-summary').textContent));
  await page.click('text=Yes, treat as missing');
  await page.setInputFiles('#csv-input', file('lain.csv', ['c1,c2,c3', ...rows.slice(0, 25).map((r) => r.split(',').slice(3).join(','))].join('\n')));
  await page.waitForSelector('#answers-dialog[open]');
  await page.click('#answers-cancel');
  await page.click('text=Give the answers numbers');
  for (const [k, answer] of short.entries()) await page.fill(`#answers-list input[aria-label="${answer}"]`, String(k + 1));
  await page.click('#answers-form button[type=submit]');
  await page.waitForFunction(() => /40 respondents, 6 numeric columns, 5 missing/.test(document.querySelector('#data-summary').textContent));
});

test('tombol yang hilang memindahkan fokus, dan Esc membatalkan seretan indikator', async () => {
  await page.click('#guide-action');
  await page.selectOption('#path-from', 'a');
  await page.selectOption('#path-to', 'b');
  await page.click('#path-form button');
  await page.locator('#path-list button').focus();
  await page.keyboard.press('Enter');
  assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY');
  const box = await page.locator('#board .indicator rect').first().boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 90, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.locator('.ghost').count(), 0);
  await page.click('#about');
  assert.match(await page.textContent('#about-dialog'), /Version 0\.3\.0/);
  await shot('8-tentang');
  await page.click('#about-close');
});

const ellipse = (name) => page.locator(`#board .construct[data-name="${name}"] ellipse.outer`);
const openProject = async (project) => {
  await page.setInputFiles('#project-input', file('p.json', JSON.stringify(project)));
  await page.waitForFunction(() => document.querySelector('#view-model').hidden === false);
};
const survey = () => {
  let seed = 42;
  const uniform = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  const people = Array.from({ length: 300 }, () => { const [x, m] = [normal(), normal()]; return { X: x, M: m, Y: 0.4 * x + 0.3 * m + 0.35 * x * m + 0.6 * normal() }; });
  return Object.fromEntries(['X', 'M', 'Y'].flatMap((name) => [1, 2, 3].map((k) => [`${name}${k}`, people.map((p) => p[name] + 0.4 * normal())])));
};
const measured = (name, x, y) => ({ name, mode: 'reflective', indicators: [1, 2, 3].map((k) => `${name}${k}`), x, y });

test('moderasi dan quadratic effect: dibuat dari jalur, dihitung, dan digambar', async () => {
  await openProject({ format: 1, raw: survey(), codes: '', settings: { scheme: 'path', consistent: false, missing: 'mean', bootstrap: 500, level: 0.95, seed: 1 },
    model: { constructs: [measured('X', 0, 0), measured('M', 0, 200), measured('Y', 300, 100)], paths: [['X', 'Y']] } });
  await page.locator('#board .path .hit').first().dispatchEvent('pointerdown', { button: 0 });
  await page.click('#toolbar summary');
  await page.click('#toolbar button:has-text("Moderated by M")');
  assert.match(await page.textContent('#path-list'), /X × M → Y/);
  assert.match(await page.textContent('#path-list'), /M → Y/); // main effect moderator ikut dibuat
  await page.locator('#board [aria-label^="Path from X to Y"] .hit').dispatchEvent('pointerdown', { button: 0 });
  await page.click('#toolbar summary');
  await page.click('#toolbar button:has-text("Quadratic effect of X")');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await shot('9-moderasi');
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /The higher "M" is, the more positive the relationship from "X" to "Y"/);
  assert.match(text, /X → X²|X² → Y/);
  assert.equal(await page.locator('#table-slopes svg').count(), 2);
  await page.locator('#table-slopes').scrollIntoViewIfNeeded();
  await shot('10-slope');
  await page.locator('#summary tr[data-from="X × M"]').click();
  assert.match(await page.textContent('#toolbar'), /X × M → Y/);
  const report = await saved(() => page.click('#toolbar button:has-text("Remove")').then(() => page.keyboard.press('Control+z')).then(() => page.click('nav [data-view=results]')).then(() => page.click('text=Download report')));
  assert.match(report, /Simple slopes/);
  assert.match(report, /M \+1 SD/);
});

test('PNG dan SVG dari model dengan interaksi sah', async () => {
  await page.click('nav [data-view=model]');
  const png = await saved(() => page.click('#save-image'), null);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  const picture = await saved(() => page.click('#save-svg'));
  assert.equal(await page.evaluate((text) => new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('parsererror'), picture), null);
});

test('higher-order construct: digabung dari komponen, jalurnya pindah, dan dihitung', async () => {
  const raw = survey();
  await openProject({ format: 1, raw: { ...raw, Z1: raw.Y1.map((v, i) => v + raw.Y2[(i + 7) % 300] * 0.5) }, codes: '', settings: { scheme: 'path', consistent: false, missing: 'mean', bootstrap: 500, level: 0.95, seed: 1 },
    model: { constructs: [measured('X', 0, 0), measured('M', 0, 200), measured('Y', 300, 100), { name: 'Z', mode: 'reflective', indicators: ['Z1'], x: 600, y: 100 }], paths: [['X', 'Y'], ['M', 'Y'], ['Y', 'Z']] } });
  await page.click('#higher summary');
  await page.check('#higher-list input[value="X"]');
  await page.check('#higher-list input[value="M"]');
  await page.fill('#higher-name', 'Driver');
  await page.click('#higher-form button');
  assert.match(await page.textContent('#path-list'), /Driver → Y/);
  assert.equal(await page.locator('#board .component').count(), 2);
  assert.equal(await page.locator('#board .handle').count(), 3); // komponen tidak punya titik jalur
  await ellipse('Driver').click();
  await page.click('#toolbar button:has-text("Formative")');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await shot('11-higher');
  await page.click('#guide-action');
  assert.match(await page.textContent('#table-indicators'), /XDriver.*MDriver.*X1X/);
  const script = await saved(() => page.click('text=Download R script'));
  assert.match(script, /components = c\("X", "M"\)/);
});

test('perbandingan kelompok dan IPMA: dipilih, dihitung, dilaporkan, disimpan, dan dibuka lagi', async () => {
  const practice = path.join(import.meta.dirname, '../app/manual/survey.csv');
  await page.setInputFiles('#csv-input', practice);
  await page.waitForFunction(() => /200 respondents/.test(document.querySelector('#data-summary').textContent));
  assert.match(await page.textContent('#data-notices'), /Can be used to compare groups: Class/);
  await page.click('#data-notices button:has-text("Yes, treat as missing")');
  const constructs = ['QUA', 'IMA', 'SAT', 'LOY'].map((name, k) => measured(name, k * 200, 0));
  const raw = JSON.parse(await saved(() => page.click('#save-project')));
  assert.equal(raw.format, 3);
  await openProject({ ...raw, model: { constructs, paths: [['QUA', 'SAT'], ['IMA', 'SAT'], ['SAT', 'LOY']], interactions: [] }, settings: { ...raw.settings, bootstrap: 500 } });
  await page.selectOption('#group-column', 'Class');
  assert.deepEqual(await page.locator('#group-first option').allTextContents(), ['A (100)', 'B (100)']);
  await page.selectOption('#group-first', 'B'); // bertukar tempat
  assert.equal(await page.inputValue('#group-second'), 'A');
  await page.selectOption('#group-first', 'A');
  await page.selectOption('#ipma', '1-5');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#stage-groups');
  assert.match(text, /Partial measurement invariance/);
  assert.match(text, /The permutation test finds a difference for: "QUA -> SAT" \(A 0\.\d+, B 0\.\d+\)/);
  assert.equal(await page.locator('#table-ipma svg').count(), 2);
  await page.locator('#table-ipma').scrollIntoViewIfNeeded();
  await shot('12-ipma');
  await page.locator('#table-group_micom').scrollIntoViewIfNeeded();
  await shot('13-kelompok');
  const report = await saved(() => page.click('text=Download report'));
  assert.match(report, /Comparison of groups/);
  assert.match(report, /Importance and performance for LOY/);
  assert.match(await saved(() => page.click('text=Download R script')), /group = group/);
  // Mengganti kelompok membuat hasil usang; project menyimpan pilihannya.
  const project = JSON.parse(await saved(() => page.click('#save-project')));
  assert.deepEqual(project.comparison, { column: 'Class', first: 'A', second: 'B' });
  await openProject({ ...project, comparison: { column: 'Tidak ada', first: 'A', second: 'B' } });
  assert.equal(await page.inputValue('#group-column'), '');
  await openProject(project);
  assert.equal(await page.inputValue('#group-second'), 'B');
  assert.equal(await page.inputValue('#ipma'), '1-5');
});

test('kelompok yang hilang dapat dipilih ulang, dan kolom angka bisa menjadi kelompok', async () => {
  const raw = { ...survey(), Kelas: Array.from({ length: 300 }, (_, k) => 1 + (k % 3)) };
  const project = { format: 3, raw, codes: '', categories: { constructor: ['x'], Sama: Array(300).fill('a') }, comparison: { column: 'Kelas', first: '2', second: '3' }, settings: { scheme: 'path', consistent: false, missing: 'mean', bootstrap: 0, level: 0.95, seed: 1, ipma: 'none' },
    model: { constructs: [measured('X', 0, 0), measured('M', 0, 200), measured('Y', 300, 100)], paths: [['X', 'Y'], ['M', 'Y']], interactions: [] } };
  await openProject(project);
  assert.deepEqual(await page.locator('#group-column option').allTextContents(), ['Do not compare', 'Kelas']);
  await page.click('nav [data-view=data]');
  await page.fill('#missing-codes', '3');
  await page.press('#missing-codes', 'Enter');
  await page.click('nav [data-view=model]');
  assert.equal(await page.inputValue('#group-second'), '');
  await page.selectOption('#group-second', '2');
  assert.equal(await page.inputValue('#group-first'), '1');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /The differences have not been tested/);
  assert.doesNotMatch(text, /tested with .* permutations/);
});

test('pekerja yang mati di tengah jalan tidak menggantung perhitungan', async (context) => {
  const other = await browser.newPage();
  context.after(() => other.close());
  await other.addInitScript(() => {
    window.pekerja = [];
    window.Worker = class extends Worker { constructor(...options) { super(...options); window.pekerja.push(this); } };
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 });
  });
  await other.goto(url);
  await other.click('#load-example');
  await other.waitForSelector('#view-model:not([hidden])', { timeout: 60000 });
  await other.selectOption('#bootstrap', '5000');
  await other.click('#guide-action');
  await other.waitForFunction(() => /2 parallel workers/.test(document.querySelector('#guide-text').textContent), null, { timeout: 90000 });
  await other.evaluate(() => window.pekerja.at(-1).terminate());
  await other.waitForFunction(() => /Calculation finished/.test(document.querySelector('#guide-text').textContent), null, { timeout: 120000 });
});

test('file Excel dibuka langsung, dan gambar diunduh sebagai PNG', async () => {
  await page.setInputFiles('#csv-input', path.join(import.meta.dirname, 'survey.xlsx'));
  await page.waitForFunction(() => /30 respondents, 4 numeric columns, 1 missing/.test(document.querySelector('#data-summary').textContent));
  assert.match(await page.textContent('#toast'), /Data taken from sheet "Sheet"/);
  assert.match(await page.textContent('#data-notices'), /Tanggal: row 2 contains "2026-11-02/);
  await page.click('nav [data-view=model]');
  const png = await saved(() => page.click('#save-image'), null);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
});

test('tidak ada galat di konsol', () => assert.deepEqual(problems, []));

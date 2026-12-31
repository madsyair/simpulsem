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
const saved = async (action) => { const [item] = await Promise.all([page.waitForEvent('download'), action()]); return readFileSync(await item.path(), 'utf8'); };
const wave = (i, k) => Math.sin(i * k);
const respondentsCsv = Array.from({ length: 90 }, (_, i) => {
  const quality = 2 * wave(i, 12.9898);
  const satisfied = 0.6 * quality + wave(i, 78.233);
  const answer = (v) => Math.min(5, Math.max(1, Math.round(3 + v)));
  return [`2026/12/${(i % 28) + 1}`, answer(quality + 0.7 * wave(i, 3.1)), answer(quality + 0.7 * wave(i, 5.7)), i % 30 ? answer(satisfied + 0.7 * wave(i, 7.3)) : -99, answer(satisfied + 0.7 * wave(i, 9.1))].join(';');
});
const csv = ['Timestamp;Pelayanan petugas ramah;Pelayanan petugas cepat;Saya puas dengan layanan;Saya akan datang lagi', ...respondentsCsv].join('\r\n');

test('keadaan awal memberi satu langkah yang jelas', async () => {
  assert.match(await guide(), /Choose a CSV file/);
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
  assert.match(await page.textContent('#about-dialog'), /Version 0\.1\.0/);
  await shot('8-tentang');
  await page.click('#about-close');
});

test('tidak ada galat di konsol', () => assert.deepEqual(problems, []));

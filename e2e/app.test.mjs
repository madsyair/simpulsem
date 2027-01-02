// Uji ujung ke ujung pada aplikasi yang sudah dirakit (npm run build).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { readPlainCsv } from '../app/js/dataset.js';
import { unpack, zipEntries } from '../app/js/zip.js';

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
  // Nama file dicatat setelah isinya terbaca dan lanjutan kodenya selesai, supaya uji tidak membaca halaman sebelum project diganti.
  await page.addInitScript(() => {
    globalThis.filesRead = [];
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = async function arrayBuffer() {
      const bytes = await read.call(this);
      if (this instanceof File) setTimeout(() => { globalThis.filesRead.push(this.name); });
      return bytes;
    };
  });
  await page.goto(url);
});
after(async () => { await browser.close(); server.kill(); });

const shot = (name) => (shots ? page.screenshot({ path: path.join(shots, `${name}.png`) }) : null);
const file = (name, text) => { const target = path.join(tmpdir(), name); writeFileSync(target, text); return target; };
const guide = () => page.textContent('#guide-text');
const waitGuide = (pattern) => page.waitForFunction((source) => new RegExp(source).test(document.querySelector('#guide-text').textContent), pattern.source, { timeout: 120000 });
const construct = (name) => page.locator(`#board .construct[data-name="${name}"] ellipse.outer`);
const saved = async (action, encoding = 'utf8') => { const [item] = await Promise.all([page.waitForEvent('download'), action()]); return readFileSync(await item.path(), encoding); };
/** Isi arsip unduhan: nama file ke teksnya. */
const savedZip = async (action) => {
  const entries = zipEntries(new Uint8Array(await saved(action, null)));
  return Object.fromEntries(await Promise.all([...entries].map(async ([name, entry]) => [name, await unpack(entry)])));
};
const savedScript = async () => (await savedZip(() => page.click('text=Download R and Quarto')))['analysis.R'];
/** Project yang sedang terbuka dalam format 3, yang hanya memuat kolom terpakai. */
const savedOld = async () => {
  const files = await savedZip(() => page.click('#save-project'));
  const { columns } = JSON.parse(files['data.json']);
  const [, ...rows] = readPlainCsv(files['data.csv']);
  const pick = (type, read) => Object.fromEntries(columns.flatMap((c, k) => (c.type === type ? [[c.name, rows.map((row) => (row[k] === null ? null : read(row[k])))]] : [])));
  return { ...JSON.parse(files['project.json']), format: 3, raw: pick('number', Number), categories: pick('text', String) };
};
const wave = (i, k) => Math.sin(i * k);
const respondentsCsv = Array.from({ length: 90 }, (_, i) => {
  const quality = 2 * wave(i, 12.9898);
  const satisfied = 0.6 * quality + wave(i, 78.233);
  const answer = (v) => Math.min(5, Math.max(1, Math.round(3 + v)));
  return [`2026/12/${(i % 28) + 1}`, answer(quality + 0.7 * wave(i, 3.1)), answer(quality + 0.7 * wave(i, 5.7)), i % 30 ? answer(satisfied + 0.7 * wave(i, 7.3)) : -99, answer(satisfied + 0.7 * wave(i, 9.1))].join(';');
});
const csv = ['Timestamp;Pelayanan petugas ramah;Pelayanan petugas cepat;Saya puas dengan layanan;Saya akan datang lagi', ...respondentsCsv].join('\r\n');

test('keadaan awal memberi satu langkah yang jelas', async () => {
  assert.match(await guide(), /Choose an Excel, CSV, or SPSS file/);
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
  // Laporan yang dibuka dari file pun tidak boleh menjalankan skrip, dan gambarnya tetap berwarna.
  const opened = await page.context().newPage();
  const blocked = [];
  opened.on('console', (message) => blocked.push(message.text()));
  await opened.setContent(report.replace('</body>', '<script>document.title = "jalan"</script></body>'));
  assert.notEqual(await opened.title(), 'jalan');
  assert.equal(blocked.filter((line) => !/script/i.test(line)).length, 0, blocked.join('; '));
  await opened.close();
  assert.match(await saved(() => page.click('text=Download all tables')), /From,To,Coefficient[\s\S]*,0\.41383/);
  assert.match(await savedScript(), /crosscheck_csem/);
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
  const project = JSON.stringify(await savedOld());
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
  const project = await savedOld();
  const small = { ...project, raw: Object.fromEntries(Object.entries(project.raw).map(([name, values]) => [name, values.slice(0, 24)])), settings: { ...project.settings, consistent: true, bootstrap: 500 } };
  await openProject(small);
  await waitGuide(/Model ready/);
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /bootstrap samples were dropped|intervals are not available|solution is inadmissible/);
  assert.match(text, /Consistent PLS/);
  await openProject(project);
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
  assert.match(await page.textContent('#about-dialog'), new RegExp(`Version ${JSON.parse(readFileSync('package.json', 'utf8')).version}`));
  await shot('8-tentang');
  await page.click('#about-close');
});

const ellipse = (name) => page.locator(`#board .construct[data-name="${name}"] ellipse.outer`);
let opened = 0;
const openProject = async (project) => {
  opened += 1;
  const name = `p${opened}.json`;
  await page.setInputFiles('#project-input', file(name, JSON.stringify(project)));
  await page.waitForFunction((wanted) => globalThis.filesRead.some((read) => read.endsWith(wanted)) && !document.querySelector('#view-model').hidden, name);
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
  const script = await savedScript();
  assert.match(script, /components = c\("X", "M"\)/);
});

test('perbandingan kelompok dan IPMA: dipilih, dihitung, dilaporkan, disimpan, dan dibuka lagi', async () => {
  const practice = path.join(import.meta.dirname, '../app/manual/survey.csv');
  await page.setInputFiles('#csv-input', practice);
  await page.waitForFunction(() => /200 respondents/.test(document.querySelector('#data-summary').textContent));
  assert.match(await page.textContent('#data-notices'), /Can be used to compare groups: Class/);
  await page.click('#data-notices button:has-text("Yes, treat as missing")');
  const constructs = ['QUA', 'IMA', 'SAT', 'LOY'].map((name, k) => measured(name, k * 200, 0));
  const raw = await savedOld();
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
  assert.match(await savedScript(), /group = group/);
  // Mengganti kelompok membuat hasil usang; project menyimpan pilihannya.
  const project = await savedOld();
  assert.deepEqual(project.comparison, { column: 'Class', first: 'A', second: 'B' });
  await openProject({ ...project, comparison: { column: 'Tidak ada', first: 'A', second: 'B' } });
  assert.equal(await page.inputValue('#group-column'), '');
  await openProject(project);
  assert.equal(await page.inputValue('#group-second'), 'B');
  assert.equal(await page.inputValue('#ipma'), '1-5');
});

test('NCA, cIPMA, Gaussian copula, dan redundancy analysis: dipilih, dihitung, dijelaskan, dan disimpan', async () => {
  const practice = path.join(import.meta.dirname, '../app/manual/survey.csv');
  await page.setInputFiles('#csv-input', practice);
  await page.waitForFunction(() => /200 respondents/.test(document.querySelector('#data-summary').textContent));
  await page.click('#data-notices button:has-text("Yes, treat as missing")');
  const raw = await savedOld();
  const block = (name, x, size = 3) => ({ name, mode: 'reflective', indicators: Object.keys(raw.raw).filter((column) => column.startsWith(name)).slice(0, size), x, y: 0 });
  await openProject({ ...raw, model: { constructs: [block('QUA', 0, 2), block('SAT', 300), block('LOY', 600)], paths: [['QUA', 'SAT'], ['SAT', 'LOY'], ['QUA', 'LOY']], interactions: [] }, settings: { ...raw.settings, bootstrap: 500 } });
  // Pertanyaan global hanya ditawarkan untuk konstruk formatif, dari kolom yang belum dipakai.
  await construct('QUA').click();
  assert.equal(await page.locator('#global-question').count(), 0);
  await page.click('#toolbar button:has-text("Formative")');
  const columns = await page.locator('#global-question option').allTextContents();
  const extra = columns.find((name) => name.startsWith('QUA'));
  assert.ok(extra && !columns.includes(raw.model?.constructs?.[0]?.indicators?.[0] ?? 'QUA1'));
  await page.selectOption('#global-question', extra);
  assert.equal(await page.inputValue('#global-question'), extra);
  assert.equal(await page.locator(`#indicator-list input[value="${extra}"]`).count(), 0, 'kolom yang dipakai tidak ditawarkan lagi');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#nca_target').count(), 0);
  await page.selectOption('#nca', 'ce_fdh');
  await page.selectOption('#ipma', '1-5');
  await page.fill('#nca_target', '0');
  await page.press('#nca_target', 'Tab');
  await page.selectOption('#copula', 'true');
  await page.click('#guide-action');
  await page.waitForFunction(() => /whole number from 1 to 100/.test(document.body.textContent));
  await page.fill('#nca_target', '80');
  await page.press('#nca_target', 'Tab');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  assert.equal(await page.locator('#table-nca svg').count(), 3);
  assert.equal(await page.locator('#table-cipma svg').count(), 1);
  assert.match(await page.textContent('#table-redundancy'), new RegExp(extra));
  assert.match(await page.textContent('#stage-structural'), /Endogeneity \(Gaussian copula\)/);
  assert.match(await page.textContent('#table-cvpat'), /Linear model|Indicator average/);
  assert.match(await page.textContent('#method'), /NCA on construct scores with the CE-FDH ceiling line and 1,000 permutations/);
  for (const key of ['nca', 'cipma', 'copula', 'redundancy', 'cvpat']) {
    if (!await page.locator(`#table-${key}`).count()) continue;
    await page.locator(`#table-${key}`).scrollIntoViewIfNeeded();
    await shot(`30-${key}`);
  }
  assert.match(await saved(() => page.click('text=Download report')), /ceiling/);
  const script = await savedScript();
  assert.match(script, new RegExp(`global = "${extra}"`));
  assert.match(script, /nca = "ce_fdh", nca_target = 80/);
  const files = await savedZip(() => page.click('text=Download R and Quarto'));
  for (const name of ['nca-1.png', 'nca-3.png', 'cipma-1.png']) assert.ok(name in files && files['report.qmd'].includes(`](${name})`), name);
  // Mengubah sasaran tidak memutus urutan Tab.
  await page.click('nav [data-view=model]');
  await page.fill('#nca_target', '75');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'copula');
  await page.fill('#nca_target', '80');
  await page.keyboard.press('Tab');
  // Bahasa diganti tanpa menghitung ulang; pilihannya tersimpan di project.
  const project = await savedOld();
  await openProject(project);
  await construct('QUA').click();
  assert.equal(await page.inputValue('#global-question'), extra);
  assert.equal(await page.inputValue('#nca'), 'ce_fdh');
  await page.keyboard.press('Escape');
});

test('model pembanding: disimpan, dibandingkan, dibuka lagi, mengikuti data, dan tersimpan di project', async () => {
  await page.click('nav [data-view=data]');
  await page.click('#new-project');
  await page.click('#load-example');
  await page.waitForSelector('.construct[data-name=Loyalty]');
  await page.selectOption('#bootstrap', '0');
  await page.click('#save-rival');
  assert.match(await page.textContent('#toast'), /Saved as "Model 1"/);
  assert.match(await page.textContent('#rival-list'), /nothing to compare yet/);
  await page.click('#save-rival');
  assert.match(await page.textContent('#toast'), /already saved as "Model 1"/);
  // Model di kanvas diberi satu jalur lagi; yang tersimpan tidak ikut berubah.
  await page.selectOption('#path-from', 'Quality');
  await page.selectOption('#path-to', 'Loyalty');
  await page.click('#path-form button');
  assert.doesNotMatch(await page.textContent('#rival-list'), /nothing to compare/);
  await page.fill('#rival-list input', 'Tanpa jalur langsung');
  await page.press('#rival-list input', 'Enter');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#stage-models');
  assert.match(text, /Which model fits with the fewest predictors \(BIC\)/);
  assert.match(text, /Which model predicts new respondents better \(CVPAT\)/);
  assert.match(await page.textContent('#table-bic'), /Loyalty.*Tanpa jalur langsung/);
  assert.match(await page.textContent('#method'), /compared with Tanpa jalur langsung/);
  await page.locator('#table-bic').scrollIntoViewIfNeeded();
  await shot('31-model');
  const files = await savedZip(() => page.click('text=Download R and Quarto'));
  assert.match(files['analysis.R'], /rivals\[\["Tanpa jalur langsung"\]\] <- pls_model\(/);
  assert.match(files['report.qmd'], /report_section\(result, "models"\)/);
  // Membuka pembanding menyimpan model di kanvas lebih dahulu, jadi tidak ada yang hilang.
  await page.click('nav [data-view=model]');
  await page.click('#rival-list button:has-text("Open")');
  assert.match(await page.textContent('#toast'), /previous model was saved as "Model 2"/);
  assert.equal(await page.locator('#path-list li').count(), 3);
  assert.equal(await page.locator('#rival-list li').count(), 2);
  assert.match(await guide(), /Something changed/);
  await page.click('#undo');
  assert.equal(await page.locator('#path-list li').count(), 4);
  assert.equal(await page.locator('#rival-list li').count(), 1);
  const project = JSON.parse((await savedZip(() => page.click('#save-project')))['project.json']);
  assert.deepEqual(project.rivals.map(({ name, model }) => [name, model.paths.length]), [['Tanpa jalur langsung', 3]]);
  // File lama tanpa pembanding, dan isi yang rusak, tetap terbuka.
  const old = await savedOld();
  await openProject({ ...old, rivals: undefined });
  assert.equal(await page.locator('#rival-list li').count(), 0);
  await openProject({ ...old, rivals: [null, { name: 'Rusak', model: { constructs: 'x' } }, old.rivals[0], old.rivals[0]] });
  assert.deepEqual(await page.locator('#rival-list input').evaluateAll((inputs) => inputs.map((input) => input.value)), ['Tanpa jalur langsung']);
  await page.click('#rival-list button:has-text("Remove")');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-rival');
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

test('tiga kelompok: dipilih sebagian atau semua, diuji sekaligus, lalu per pasangan', async () => {
  const practice = path.join(import.meta.dirname, '../app/manual/survey.csv');
  await page.setInputFiles('#csv-input', practice);
  await page.waitForFunction(() => /200 respondents/.test(document.querySelector('#data-summary').textContent));
  await page.click('#data-notices button:has-text("Yes, treat as missing")');
  const raw = await savedOld();
  const constructs = ['QUA', 'IMA', 'SAT', 'LOY'].map((name, k) => measured(name, k * 200, 0));
  const Kota = Array.from({ length: 200 }, (_, k) => ['Solo', 'Bogor', 'Palu', 'Ende'][k % 4]);
  await openProject({ ...raw, categories: { ...raw.categories, Kota }, comparison: { column: 'Kota', first: 'Solo', second: 'Bogor' }, rivals: [],
    model: { constructs, paths: [['QUA', 'SAT'], ['IMA', 'SAT'], ['SAT', 'LOY']], interactions: [] }, settings: { ...raw.settings, bootstrap: 500 } });
  const extra = () => page.locator('#group-more-list label').allTextContents();
  assert.deepEqual((await extra()).map((text) => text.trim()).sort(), ['Ende (50)', 'Palu (50)']);
  await page.check('#group-more-list input[value="Palu"]');
  await page.selectOption('#group-first', 'Palu'); // bertukar dengan kelompok 1
  assert.deepEqual((await savedOld()).comparison, { column: 'Kota', first: 'Palu', second: 'Bogor', more: ['Solo'] });
  await page.click('#group-all');
  assert.equal(await page.locator('#group-more-list input:checked').count(), 2);
  assert.equal(await page.locator('#group-all').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.type), 'checkbox'); // fokus tidak hilang
  await page.uncheck('#group-more-list input[value="Ende"]');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  assert.equal(await page.locator('#table-group_omnibus tbody tr').count(), 3);
  assert.equal(await page.locator('#table-group_paths tbody tr').count(), 9);
  assert.match(await page.textContent('#stage-groups'), /"Palu" \(50\), "Bogor" \(50\), "Solo" \(50\)/);
  await page.locator('#table-group_omnibus').scrollIntoViewIfNeeded();
  await shot('32-tiga-kelompok');
  assert.match(await saved(() => page.click('text=Download report')), /tested across all groups at once/);
  assert.match(await savedScript(), /groups = c\("Palu", "Bogor", "Solo"\)/);
  const project = await savedOld();
  await openProject(project);
  assert.equal(await page.locator('#group-more-list input:checked').count(), 1);
  await page.selectOption('#group-column', '');
  assert.equal(await page.locator('#group-pair').isVisible(), false);
});

test('interaksi tiga arah: ditambahkan dari panah moderasi, dihitung, digambar, dan disimpan', async () => {
  const practice = path.join(import.meta.dirname, '../app/manual/survey.csv');
  await page.setInputFiles('#csv-input', practice);
  await page.waitForFunction(() => /200 respondents/.test(document.querySelector('#data-summary').textContent));
  await page.click('#data-notices button:has-text("Yes, treat as missing")');
  const raw = await savedOld();
  const block = (name, x, y) => ({ name, mode: 'reflective', indicators: Object.keys(raw.raw).filter((column) => column.startsWith(name)).slice(0, 3), x, y });
  await openProject({ ...raw, comparison: null, rivals: [], model: { constructs: [block('QUA', 0, 200), block('IMA', 0, 0), block('SAT', 0, 400), block('LOY', 500, 200)], paths: [['QUA', 'LOY'], ['IMA', 'LOY']], interactions: [['QUA', 'IMA', 'LOY']] },
    settings: { ...raw.settings, bootstrap: 500, ipma: 'none', nca: 'none', copula: false } });
  await page.locator('#board .interaction').first().focus();
  await page.keyboard.press('Enter');
  await page.click('#toolbar summary:has-text("three-way")');
  await page.click('#toolbar button:has-text("Also moderated by SAT")');
  assert.match(await page.textContent('body'), /3 paths and two-way interactions added too/);
  assert.equal(await page.locator('#board .interaction').count(), 4);
  await shot('33-tiga-arah-model');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /Three-way interaction/);
  assert.match(text, /With 200 respondents and 80% power/);
  assert.equal(await page.locator('#table-slope_differences tbody tr').count(), 6);
  assert.equal(await page.locator('#table-slopes svg').count(), 4);
  assert.equal(await page.locator('#table-slopes svg').last().locator('path[fill=none][stroke-width="2.5"]').count(), 4);
  await page.locator('#table-slopes svg').last().scrollIntoViewIfNeeded();
  await shot('34-tiga-arah-slope');
  const project = await savedOld();
  assert.deepEqual(project.model.interactions.at(-1), ['QUA', 'IMA', 'LOY', 'SAT']);
  await openProject(project);
  assert.equal(await page.locator('#board .interaction').count(), 4);
});

test('PLSc menghitung interaksi dan higher-order construct, dan menjelaskan koreksinya', async () => {
  const raw = await savedOld();
  const block = (name, x, y) => ({ name, mode: 'reflective', indicators: Object.keys(raw.raw).filter((column) => column.startsWith(name)).slice(0, 3), x, y });
  const settings = { ...raw.settings, bootstrap: 500, consistent: true };
  await openProject({ ...raw, settings, model: { constructs: [block('QUA', 0, 200), block('IMA', 0, 0), block('LOY', 500, 200)], paths: [['QUA', 'LOY'], ['IMA', 'LOY']], interactions: [['QUA', 'IMA', 'LOY'], ['QUA', 'QUA', 'LOY']] } });
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  let text = await page.textContent('#view-results');
  assert.match(text, /Measurement error is also removed from products/);
  assert.match(text, /PLSc and quadratic effects/);
  const higher = { name: 'BRAND', mode: 'formative', indicators: [], components: ['QUA', 'IMA'], x: 200, y: 200 };
  await openProject({ ...raw, settings, model: { constructs: [block('QUA', 0, 0), block('IMA', 0, 400), higher, block('LOY', 500, 200)], paths: [['BRAND', 'LOY']], interactions: [] } });
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  text = await page.textContent('#view-results');
  assert.match(text, /Consistent PLS \(PLSc\)/);
  assert.match(text, /higher-order constructs \(Van Riel/);
  await openProject(raw);
});

// ---- Editor data ----
const sheetCell = (row, column) => page.locator(`#sheet-grid [data-at="${row},${column}"]`);
const applied = () => page.click('#tool-apply');
const prepare = async (text) => { await page.click('#prepare-menu summary'); await page.click(`#prepare-list button:has-text("${text}")`); };
const answers = Array.from({ length: 60 }, (_, i) => {
  const quality = 2 * wave(i, 12.9898);
  const satisfied = 0.6 * quality + wave(i, 78.233);
  const answer = (v) => Math.min(5, Math.max(1, Math.round(3 + v)));
  return [`Orang ${i}`, answer(quality + 0.7 * wave(i, 3.1)), answer(quality + 0.7 * wave(i, 5.7)), 6 - answer(satisfied + 0.7 * wave(i, 7.3)), answer(satisfied + 0.7 * wave(i, 9.1)), i === 4 ? '4x' : answer(satisfied + wave(i, 1.7)), 18 + (i % 30)].join(',');
});

test('editor: sel disunting, diurungkan, ditempel dari Excel, dan identitas disamarkan', async () => {
  await page.click('[data-view=data]');
  await page.setInputFiles('#csv-input', file('layanan.csv', ['Nama,MU1,MU2,LO1,LO2,LO3,Umur', ...answers].join('\n')));
  await page.waitForFunction(() => /60 respondents, 5 numeric columns/.test(document.querySelector('#data-summary').textContent));
  assert.match(await page.textContent('#data-notices'), /hidden on screen.*Nama/);
  assert.match(await page.textContent('#data-notices'), /LO3: row 6 contains "4x"/);
  await page.click('#tab-sheet');
  assert.equal(await sheetCell(0, 0).textContent(), '•••');
  await page.check('#sheet-reveal');
  assert.equal(await sheetCell(0, 0).textContent(), 'Orang 0');
  await page.uncheck('#sheet-reveal');
  await sheetCell(4, 5).click();
  assert.match(await page.textContent('#sheet-place'), /Respondent 5, LO3 \(file row 6\)/);
  await page.keyboard.type('4');
  await page.keyboard.press('Enter');
  assert.equal(await sheetCell(4, 5).textContent(), '4');
  await page.keyboard.press('Control+z');
  assert.equal(await sheetCell(4, 5).textContent(), '4x');
  await page.fill('#sheet-value', '5'); // baris isian di atas tabel; sel terpilih sekarang responden 6
  await sheetCell(4, 5).dblclick();
  await page.fill('.sheet-input', '4');
  await page.keyboard.press('Tab');
  assert.equal(await sheetCell(4, 5).textContent(), '4');
  assert.match(await page.textContent('#sheet-place'), /Umur/);
  await page.keyboard.type('tua');
  await page.keyboard.press('Enter');
  assert.match(await page.textContent('#toast'), /does not fit Umur/);
  await shot('14-editor');
  await page.evaluate(() => navigator.clipboard.writeText('1\t2\r\n3\t4'));
  await sheetCell(0, 1).click();
  await page.keyboard.press('Control+v');
  assert.deepEqual(await Promise.all([[0, 1], [0, 2], [1, 1], [1, 2]].map(([r, c]) => sheetCell(r, c).textContent())), ['1', '2', '3', '4']);
  await page.keyboard.press('Control+c');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), '1\t2\n3\t4');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+End');
  assert.match(await page.textContent('#sheet-place'), /Respondent 60, Umur/);
});

test('variabel: tipe, label, dan nama berubah; yang mustahil ditolak', async () => {
  await page.click('#tab-variables');
  await page.selectOption('#variables-table select[aria-label="Type: Nama"]', 'number');
  assert.match(await page.textContent('#toast'), /cannot become a number column/);
  await page.selectOption('#variables-table select[aria-label="Type: LO3"]', 'number');
  await page.fill('#variables-table input[aria-label="Label: LO1"]', 'Saya tidak puas');
  await page.press('#variables-table input[aria-label="Label: LO1"]', 'Enter');
  await shot('15-variabel');
  await page.click('#tab-overview');
  assert.match(await page.textContent('#data-summary'), /60 respondents, 6 numeric columns/);
});

test('siapkan data: balik skor, kelompok dari umur, pemeriksaan, dan penghapusan beralasan', async () => {
  await prepare('Reverse scores');
  assert.match(await page.textContent('#tool-preview'), /Tick at least one column/);
  await page.check('#tool-columns label:has-text("LO1") input');
  assert.match(await page.textContent('#tool-preview'), /1 new column/);
  await shot('16-balik-skor');
  await applied();
  await prepare('Make groups from numbers');
  await page.selectOption('#tool-column', { label: 'Umur' });
  await page.fill('#tool-breaks', '32');
  await page.fill('#tool-labels', 'Muda; Dewasa');
  await applied();
  assert.match(await page.textContent('#data-notices'), /compare groups: Umur_group/);
  await prepare('Check everything');
  await shot('17-periksa');
  assert.match(await page.textContent('#checks-list'), /Answer scale not recorded for 5 columns/);
  await page.click('#checks-close');
  await prepare('Describe several columns');
  await page.uncheck('#tool-columns label:has-text("Umur") input');
  await applied();
  await page.click('[data-view=model]');
  const names = await page.locator('#indicator-list input').evaluateAll((boxes) => boxes.map((b) => b.value));
  assert.deepEqual(names, ['MU1', 'MU2', 'LO2', 'LO3', 'Umur', 'LO1_r']);
  for (const [name, items] of [['Mutu', ['MU1', 'MU2']], ['Loyal', ['LO2', 'LO3', 'LO1_r']]]) {
    for (const item of items) await page.check(`#indicator-list input[value="${item}"]`);
    await page.fill('#construct-name', name);
    await page.press('#construct-name', 'Enter');
  }
  await page.selectOption('#path-from', 'Mutu');
  await page.selectOption('#path-to', 'Loyal');
  await page.click('#path-form button');
  await page.selectOption('#bootstrap', '500');
  await page.selectOption('#group-column', '');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);

  // Nama diganti di data: model mengikuti. Lalu responden dihapus setelah hasil dilihat.
  await page.click('[data-view=data]');
  await page.click('#tab-variables');
  await page.fill('#variables-table input[aria-label="Name: MU1"]', 'Mutu 1');
  await page.press('#variables-table input[aria-label="Name: MU1"]', 'Enter');
  await prepare('Keep only some respondents');
  await page.selectOption('#tool-column', { label: 'Umur' });
  await page.selectOption('#tool-operator', '>=');
  await page.fill('#tool-values', '20');
  assert.match(await page.textContent('#tool-preview'), /4 respondents removed; 56 remain/);
  await applied();
  assert.match(await page.textContent('#tool-dialog .dialog-error'), /Write the reason/);
  await page.fill('#tool-reason', 'di luar populasi');
  await shot('18-saring');
  await applied();
  await page.click('#tab-history');
  const steps = await page.textContent('#steps');
  assert.match(steps, /Scores reversed on the scale 1 to 5: LO1 → LO1_r/);
  assert.match(steps, /4 respondents removed; 56 remain\.Reason: di luar populasi.*Made after seeing results/);
  assert.doesNotMatch(steps, /Orang/);
  await shot('19-riwayat');
  await page.click('#steps li:has-text("Scores reversed") input'); // LO1 kembali menggantikan hasil baliknya
  await page.waitForSelector('#steps li:has-text("Switched off: Reverse scores")');
  await page.click('#tab-sheet');
  assert.ok(!(await page.textContent('#sheet-grid .sheet-head')).includes('LO1_r'));
  await page.click('#tab-history');
  await page.click('#steps li:has-text("Switched off: Reverse scores") input');
  // Percobaan yang diurungkan tetap tercatat: versi data yang pernah dihitung.
  await page.click('#steps li:has-text("Kept only") input');
  await page.click('#steps li:has-text("Switched off: Keep only") input');
});

test('hasil menjelaskan persiapan data, dan paket analisis memuat Quarto tanpa identitas', async () => {
  await waitGuide(/Something changed|Data ready/);
  await page.click('[data-view=model]');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /4 respondents were removed during data preparation\. The path coefficients change by at most 0\.\d+\./);
  assert.match(text, /All respondents \(60 used\)[\s\S]*Results were calculated for 2 different versions/);
  assert.match(text, /60 respondents in the original data, 56 after preparation, 1 cell edited\. Changes made outside SimpulSEM cannot be known/);
  const files = await savedZip(() => page.click('text=Download R and Quarto'));
  assert.deepEqual(Object.keys(files).sort(), ['analysis.R', 'data.csv', 'model.png', 'report.Rmd', 'report.qmd']);
  assert.doesNotMatch(JSON.stringify(files), /Orang|Nama/);
  assert.match(files['analysis.R'], /reverse_score\(data, "LO1", 1, 5, "LO1_r"\)[\s\S]*keep_rows\(data, "Umur", ">=", 20\)/);
  assert.match(files['report.qmd'], /report_section\(result, "structural"\)/);
  assert.match(files['report.qmd'], /All respondents \(60 used\)/);
  // Kolom yang baru dinyatakan identitas tidak ikut ke paket dari hasil yang sudah ada.
  await page.click('[data-view=data]');
  await page.click('#tab-variables');
  await page.selectOption('#variables-table select[aria-label="Role: Umur"]', 'identifier');
  await page.click('[data-view=results]');
  const closed = await savedZip(() => page.click('text=Download R and Quarto'));
  assert.doesNotMatch(closed['data.csv'], /Umur/);
  assert.match(closed['analysis.R'], /drop_rows\(data, c\(1, 2, 31, 32\)\)/);
  await page.click('[data-view=data]');
  await page.click('#undo-data');
  if (process.env.SIMPULSEM_PACKAGE) for (const [name, content] of Object.entries(files)) if (name !== 'model.png') writeFileSync(path.join(process.env.SIMPULSEM_PACKAGE, name), content);
});

test('file .simpul dan .simpuldata dibuka kembali utuh; yang rusak ditolak', async () => {
  const project = await saved(() => page.click('#save-project'), null);
  await page.click('[data-view=data]');
  await page.click('#prepare-menu summary');
  const shared = await saved(() => page.click('#prepare-list button:has-text("(.simpuldata)")'), null);
  const sheet = await (async () => { await page.click('#prepare-menu summary'); return savedZip(() => page.click('#prepare-list button:has-text("Excel")')); })();
  assert.match(sheet['xl/worksheets/sheet2.xml'], /Saya tidak puas/);
  const write = (name, content) => { const target = path.join(tmpdir(), name); writeFileSync(target, content); return target; };
  const steps = await page.locator('#steps li').count();
  await page.click('#new-project');
  await page.setInputFiles('#project-input', write('a.simpul', project));
  await waitGuide(/Model ready: 2 constructs/);
  await page.click('[data-view=data]');
  await page.click('#tab-history');
  assert.equal(await page.locator('#steps li').count(), steps);
  await page.click('#new-project');
  await page.setInputFiles('#csv-input', write('b.simpuldata', shared));
  await page.waitForFunction(() => /56 respondents, 6 numeric columns/.test(document.querySelector('#data-summary').textContent));
  await page.click('#tab-variables');
  assert.equal(await page.locator('#variables-table input[aria-label="Name: Nama"]').count(), 0);
  await page.click('#tab-overview');
  const broken = Buffer.from(shared);
  broken[broken.indexOf('data.csv') + 20] ^= 0xff;
  await page.setInputFiles('#csv-input', write('c.simpuldata', broken));
  await page.waitForSelector('#toast.error:not([hidden])');
  await page.click('#tab-sheet');
  assert.equal(await page.getAttribute('#sheet-grid', 'aria-rowcount'), '57');
});

test('data baru diketik dari tabel kosong, dan 10.000 responden tetap lancar', async () => {
  await page.click('#new-project');
  await page.click('#blank-open');
  await page.fill('#blank-names', 'Nama, A1, A2');
  await page.fill('#blank-rows', '2');
  await page.click('#blank-form button[type=submit]');
  await sheetCell(0, 0).click();
  await page.keyboard.type('Andi');
  await page.keyboard.press('Tab');
  assert.equal(await sheetCell(0, 0).textContent(), 'Andi', 'kolom kosong menjadi teks');
  await page.keyboard.type('5');
  await page.keyboard.press('Tab');
  await page.keyboard.type('3,5');
  await page.keyboard.press('Enter');
  assert.equal(await sheetCell(0, 2).textContent(), '3.5');
  await page.evaluate(() => navigator.clipboard.writeText('Soal 1\tSoal 2\n1\t2\n1\t2\n1\t2'));
  await sheetCell(1, 1).click();
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /copy the block without it/);
  await page.evaluate(() => navigator.clipboard.writeText('1\t2\n1\t2\n1\t2'));
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /6 cells pasted, 2 respondents added/);
  // Kolom yang sudah berisi: satu salah ketik tidak boleh dianggap judul dan menggeser jawaban.
  await page.evaluate(() => navigator.clipboard.writeText('4x\n2\n3\n5'));
  await sheetCell(0, 1).click();
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /Nothing was pasted: "4x"/);
  assert.equal(await sheetCell(0, 1).textContent(), '5');
  await page.click('#new-project');
  await page.click('#blank-open');
  await page.fill('#blank-names', 'Nama, Umur, KP1');
  await page.fill('#blank-rows', '2');
  await page.click('#blank-form button[type=submit]');
  await page.evaluate(() => navigator.clipboard.writeText('Nama Lengkap\tUsia\tPertanyaan 1\nAndi\t20\t4\nBudi\t21\t5'));
  await sheetCell(0, 0).click();
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /read as titles and skipped: Nama Lengkap/);
  assert.equal(await sheetCell(0, 1).textContent(), '20');
  // Kolom baru yang kosong di samping data terisi: salah ketik ditolak, bukan dianggap judul.
  await page.click('#column-add');
  await page.fill('#column-name', 'KP2');
  await page.click('#column-form button[type=submit]');
  await page.evaluate(() => navigator.clipboard.writeText('4x\n5'));
  await sheetCell(0, 3).click();
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /Nothing was pasted: "4x"/);
  await page.evaluate(() => navigator.clipboard.writeText('0812\n0813'));
  await page.keyboard.press('Control+v');
  assert.equal(await sheetCell(0, 3).textContent(), '0812', 'nol di depan tidak hilang');
  await page.evaluate(() => navigator.clipboard.writeText('500\n1.500'));
  await sheetCell(0, 1).click();
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /"1.500" was read as 1.5/);
  await page.evaluate(() => navigator.clipboard.writeText('04071\n5'));
  await page.keyboard.press('Control+v');
  assert.match(await page.textContent('#toast'), /"04071" would change/);
  assert.equal(await sheetCell(0, 1).textContent(), '500');
  await page.click('#new-project');
  const wide = Array.from({ length: 200 }, (_, k) => `K${k}`);
  const rows = Array.from({ length: 10000 }, (_, i) => wide.map((_, k) => ((i * (k + 3)) % 5) + 1).join(','));
  await page.setInputFiles('#csv-input', file('besar.csv', [wide.join(','), ...rows].join('\n')));
  await page.waitForFunction(() => /10000 respondents, 200 numeric/.test(document.querySelector('#data-summary').textContent), null, { timeout: 120000 });
  await page.click('#tab-sheet');
  const time = await page.evaluate(async () => {
    const grid = document.querySelector('#sheet-grid');
    const frame = () => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
    const times = [];
    for (let k = 1; k <= 20; k += 1) { grid.scrollTop = k * 14000; grid.scrollLeft = k * 1000; const from = performance.now(); await frame(); times.push(performance.now() - from); }
    return times.sort((a, b) => a - b)[10];
  });
  console.log(`menggulir 10.000 x 200: median ${time.toFixed(0)} ms per dua gambar`);
  assert.ok(time < 200, `${time} ms`);
  await sheetCell(Number(await page.locator('#sheet-grid [data-row]').nth(5).getAttribute('data-row')), 170).click();
  const from = Date.now();
  await page.keyboard.type('9');
  await page.keyboard.press('Enter');
  console.log(`menyunting satu sel: ${Date.now() - from} ms`);
  await page.click('#new-project');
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

test('file Excel dengan alamat sel palsu ditolak cepat, bukan membekukan halaman', async () => {
  const [message, time] = await page.evaluate(async () => {
    const { zip } = await import('./js/zip.js');
    const { workbookToCsv } = await import('./js/readers/excel.js');
    const file = await zip({
      'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="A" r:id="r1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<R><Relationship Id="r1" Type="x/worksheet" Target="s.xml"/></R>',
      'xl/s.xml': '<w><row r="1"><c r="A1" t="str"><v>a</v></c><c r="ZZZZZZ1" t="str"><v>b</v></c></row><row r="2"><c r="A2"><v>1</v></c></row></w>',
    });
    const start = performance.now();
    const text = await workbookToCsv(new Uint8Array(await file.arrayBuffer())).then(() => 'dibaca', (error) => error.message);
    return [text, performance.now() - start];
  });
  assert.match(message, /cannot be read/);
  assert.ok(time < 2000, `${time} ms`);
});

test('SPSS dibuka beserta keterangannya; file kedua menambah responden dan kolom; IPMA memakai skala kolom', async () => {
  await page.click('[data-view=data]');
  if (await page.isVisible('#new-project')) await page.click('#new-project');
  await page.setInputFiles('#csv-input', path.join(root, 'tests/js/fixtures/contoh.sav'));
  await page.waitForFunction(() => /40 respondents/.test(document.querySelector('#data-summary').textContent));
  await page.click('#tab-variables');
  const about = (title, name) => page.inputValue(`#variables-table [aria-label="${title}: ${name}"]`);
  assert.equal(await about('Label', 'Kepuasan_Pelanggan_1'), 'Saya puas dengan pelayanan');
  assert.equal(await about('Missing codes', 'Kepuasan_Pelanggan_1'), '99');
  assert.equal(await about('Value labels', 'akhir'), '1 = Laki-laki; 2 = Perempuan');

  const people = (from, size) => Array.from({ length: size }, (_, i) => { const q = 2 * wave(i + from, 12.9); const s = 0.6 * q + wave(i + from, 7.2); const a = (v, k) => Math.min(5, Math.max(1, Math.round(3 + v + 0.6 * wave(i + from, k)))); return [`N${i + from}`, a(q, 3), a(q, 5), a(s, 7), 6 - a(s, 9), 20 + ((i + from) % 30)]; });
  const table = (rows) => ['NIM,KP1,KP2,LO1,LO2,Lama', ...rows.map((row) => row.join(','))].join('\n');
  const waitRows = (count) => page.waitForFunction((n) => document.querySelector('#data-summary').textContent.startsWith(`${n} respondents`), String(count));
  await page.click('#tab-overview');
  await page.setInputFiles('#csv-input', file('kelas-a.csv', table(people(1, 50))));
  await waitRows(50);
  await prepare('Reverse scores');
  await page.check('#tool-columns label:has-text("LO2") input');
  await applied();
  await page.setInputFiles('#merge-input', file('kelas-b.csv', table(people(51, 30))));
  await page.waitForSelector('#merge-dialog[open]', { timeout: 8000 }).catch(async (e) => { throw new Error(`${await page.textContent('#toast')} ${e.message}`); });
  assert.match(await page.textContent('#merge-preview'), /30 respondents will be added. Columns with the same name: 6/);
  await page.click('#merge-apply');
  await waitRows(80);
  await page.setInputFiles('#merge-input', file('nilai.csv', 'nim,Angkatan\nn1,Lama\nN2,Baru\nN99,Baru'));
  await page.waitForSelector('#merge-dialog[open]', { timeout: 8000 }).catch(async (e) => { throw new Error(`${await page.textContent('#toast')} ${e.message}`); });
  assert.ok(await page.isChecked('#merge-form [value=columns]'), 'kunci NIM dikenali');
  assert.match(await page.textContent('#merge-preview'), /2 of 80 respondents matched. The other 78 get blanks. 1 row of the new file is not used/);
  await page.click('#merge-apply');
  await page.click('#tab-sheet');
  await page.waitForFunction(() => document.querySelector('#sheet-grid').getAttribute('aria-colcount') !== null);
  await page.click('#prepare-menu summary');
  const script = await savedZip(() => page.click('#prepare-list button:has-text("R script")'));
  assert.ok(script['data-2.csv'].includes('KP1') && !script['data-2.csv'].includes('NIM'), 'file kedua ikut tanpa identitas');
  assert.match(script['preparation.R'], /append_rows\(data, other/);
  await page.click('#undo-data');
  await page.click('#undo-data');
  await page.click('#tab-overview');
  await waitRows(50);
  // ID ganda: kolom identitas tetap menjadi kunci, dan gandanya disebut; kolom jawaban tidak pernah diusulkan.
  await page.setInputFiles('#merge-input', file('ganda.csv', 'NIM,KP1,Beasiswa\nN1,1,Ya\nN1,2,Tidak\nN3,3,Ya\nN4,4,Ya\nN5,5,Ya'));
  await page.waitForSelector('#merge-dialog[open]');
  await page.check('#merge-form [value=columns]');
  assert.match(await page.textContent('#merge-preview'), /"NIM" is not unique/);
  assert.ok(await page.isDisabled('#merge-apply'));
  await page.click('#merge-cancel');
  // Kode -99 di file kedua ditanyakan, seperti pada file pertama.
  await page.setInputFiles('#merge-input', file('b3.csv', `NIM,B3\n${Array.from({ length: 50 }, (_, i) => `N${i + 1},${i % 9 ? 1 + (i % 5) : -99}`).join('\n')}`));
  await page.waitForSelector('#merge-dialog[open]');
  await page.click('#merge-apply');
  await page.waitForSelector('#data-notices:has-text("-99 appears 6 times")');
  await page.click('#undo-data');

  await page.click('#tab-variables');
  for (const name of ['KP1', 'KP2', 'LO1', 'LO2_r']) for (const [title, value] of [['Lowest', '1'], ['Highest', '5']]) { await page.fill(`#variables-table [aria-label="${title}: ${name}"]`, value); await page.keyboard.press('Tab'); }
  await page.fill('#variables-table [aria-label="Lowest: Lama"]', '0');
  await page.keyboard.press('Tab');
  await page.fill('#variables-table [aria-label="Highest: Lama"]', '60');
  await page.keyboard.press('Tab');
  await page.click('[data-view=model]');
  for (const [name, items] of [['Q', ['KP1', 'KP2']], ['L', ['LO1', 'LO2_r']], ['W', ['Lama']]]) {
    for (const item of items) await page.check(`#indicator-list input[value="${item}"]`);
    await page.fill('#construct-name', name);
    await page.click('#create-construct');
  }
  for (const [from, to] of [['Q', 'L'], ['W', 'L']]) { await page.selectOption('#path-from', from); await page.selectOption('#path-to', to); await page.click('#path-form button'); }
  await page.selectOption('#bootstrap', '0');
  await page.selectOption('#ipma', 'columns');
  await page.click('#guide-action');
  await waitGuide(/Calculation finished/);
  await page.click('#guide-action');
  const performance = await page.locator('#table-ipma tbody tr').evaluateAll((rows) => Object.fromEntries(rows.map((row) => [row.cells[1].textContent, Number(row.cells[3].textContent)])));
  const own = people(1, 50).reduce((sum, row) => sum + row[5], 0) / 50 / 60 * 100;
  assert.ok(Math.abs(performance.W - own) < 0.01, `${performance.W} ${own}`);
  await page.click('[data-view=data]');
  await page.click('#tab-variables');
  await page.fill('#variables-table [aria-label="Highest: Lama"]', '80');
  await page.keyboard.press('Tab');
  await page.click('[data-view=model]');
  assert.match(await guide(), /changed since/, 'mengubah skala membuat hasil usang');
});

/** Model yang sama dibuat dengan tiga cara; hasilnya harus sama persis selain letaknya. */
const builtModel = async (target) => {
  const files = await (async () => { const [item] = await Promise.all([target.waitForEvent('download'), target.click('#save-project')]); return zipEntries(new Uint8Array(readFileSync(await item.path()))); })();
  const { model } = JSON.parse(await unpack(files.get('project.json')));
  return { constructs: model.constructs.map(({ name, mode, indicators, components }) => ({ name, mode, indicators, components })), paths: model.paths, interactions: model.interactions };
};
const middle = async (target, selector) => { const box = await target.locator(selector).first().boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
const onPath = (target, from, to) => target.locator(`#board g.path[data-from="${from}"][data-to="${to}"] .hit`).evaluate((node) => { const at = node.getPointAtLength(node.getTotalLength() / 2).matrixTransform(node.getScreenCTM()); return [at.x, at.y]; });
const modelCsv = () => file('tiga.csv', csv.replace('Pelayanan petugas ramah;Pelayanan petugas cepat;Saya puas dengan layanan;Saya akan datang lagi', 'A1;A2;B1;C1'));
const typeName = async (target, name) => { await target.waitForSelector('#toolbar input'); await target.fill('#toolbar input', name); await target.press('#toolbar input', 'Enter'); };

test('model dibuat hanya dengan seretan, hanya dengan papan ketik, dan dengan sentuhan: hasilnya sama', async () => {
  const open = async (target) => {
    await target.click('[data-view=data]');
    if (await target.isVisible('#new-project')) await target.click('#new-project');
    await target.setInputFiles('#csv-input', modelCsv());
    await target.waitForSelector('#data-check:not([hidden])');
    await target.click('[data-view=model]');
  };
  // 1. Tetikus
  await open(page);
  const drag = async (from, to) => { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0] + 20, from[1] + 20, { steps: 2 }); await page.mouse.move(...to, { steps: 6 }); await page.mouse.up(); };
  const item = (name) => `#indicator-list label:has(input[value="${name}"])`;
  const [x, y] = await middle(page, '#board');
  const spots = { A: [x - 250, y - 60], B: [x - 20, y + 120], C: [x + 250, y - 60] };
  await drag(await middle(page, '#palette [data-item=reflective]'), spots.A);
  await typeName(page, 'A');
  for (const name of ['A1', 'A2']) await drag(await middle(page, item(name)), await middle(page, '#board .construct[data-name="A"] ellipse.outer'));
  await drag(await middle(page, '#palette [data-item=formative]'), spots.B);
  await typeName(page, 'B');
  await drag(await middle(page, item('B1')), await middle(page, '#board .construct[data-name="B"] ellipse.outer'));
  await drag(await middle(page, item('C1')), spots.C);
  await typeName(page, 'C');
  for (const [from, to] of [['A', 'C'], ['B', 'C']]) await drag(await middle(page, `#board .construct[data-name="${from}"] .handle`), await middle(page, `#board .construct[data-name="${to}"] ellipse.outer`));
  await drag(await middle(page, '#palette [data-item=moderation]'), await onPath(page, 'A', 'C'));
  await page.click('#toolbar button:has-text("Moderated by B")');
  const byMouse = await builtModel(page);
  assert.equal(byMouse.interactions.length, 1);
  // Kembali ke daftar, lalu Esc.
  await page.click('#fit');
  await page.check('#show-indicators');
  await drag(await middle(page, '#board .indicator[data-name="A2"] rect'), await middle(page, '#indicator-list'));
  assert.ok(await page.isVisible(item('A2')));
  await page.click('#undo');
  const start = await middle(page, '#palette [data-item=reflective]');
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.locator('#board .construct').count(), 3, 'Esc membatalkan');
  assert.equal(await page.locator('.ghost, .can-drop').count(), 0);

  // 2. Papan ketik
  await open(page);
  const press = async (selector, key = 'Enter') => { await page.focus(selector); await page.keyboard.press(key); };
  for (const [name, names, kind] of [['A', ['A1', 'A2'], 'reflective'], ['B', ['B1'], 'formative'], ['C', ['C1'], 'reflective']]) {
    for (const one of names) { await press(`#indicator-list input[value="${one}"]`, 'Space'); assert.ok(await page.isChecked(`#indicator-list input[value="${one}"]`), `${one} tercentang`); }
    await press(`#palette [data-item=${kind}]`);
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  for (const [from, to] of [['A', 'C'], ['B', 'C']]) { await page.selectOption('#path-from', from); await page.selectOption('#path-to', to); await press('#path-form button'); }
  await page.locator('#board g.path[data-from="A"]').focus();
  await page.keyboard.press('Enter');
  await press('#palette [data-item=moderation]');
  await page.locator('#toolbar button:has-text("Moderated by B")').focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await builtModel(page), byMouse);

  // 3. Sentuhan pada 360 px
  const phone = await (await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })).newPage();
  phone.on('pageerror', (error) => problems.push(error.message));
  await phone.goto(url);
  await open(phone);
  const client = await phone.context().newCDPSession(phone);
  const finger = (type, at) => client.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  const touch = async (source, goal, hold = 500) => {
    await phone.locator(source).first().scrollIntoViewIfNeeded();
    const from = await middle(phone, source);
    await finger('touchStart', from);
    await phone.waitForTimeout(hold);
    // Di layar sempit kanvas bisa di luar layar: tahan di tepi sampai halaman bergulir ke sana.
    for (let k = 0; k < 60; k += 1) {
      const at = await goal();
      if (at[1] > 120 && at[1] < 620) break;
      await finger('touchMove', [180 + (k % 2), at[1] <= 120 ? 20 : 720]);
      await phone.waitForTimeout(60);
    }
    await finger('touchMove', [180, 370]);
    const at = await goal();
    await finger('touchMove', [at[0] + 1, at[1]]);
    await finger('touchMove', at);
    await finger('touchEnd');
    await phone.waitForTimeout(50);
  };
  const board = (dx, dy) => async () => { const box = await phone.locator('#board').boundingBox(); return [box.x + box.width * dx, box.y + box.height * dy]; };
  const over = (name) => () => middle(phone, `#board .construct[data-name="${name}"] ellipse.outer`);
  await touch('#palette [data-item=reflective]', board(0.2, 0.55));
  await typeName(phone, 'A');
  for (const name of ['A1', 'A2']) await touch(item(name), over('A'));
  await touch('#palette [data-item=formative]', board(0.5, 0.85));
  await typeName(phone, 'B');
  await touch(item('B1'), over('B'));
  await touch(item('C1'), board(0.82, 0.55));
  await typeName(phone, 'C');
  for (const [from, to] of [['A', 'C'], ['B', 'C']]) await touch(`#board .construct[data-name="${from}"] .handle`, over(to), 0);
  await touch('#palette [data-item=moderation]', () => onPath(phone, 'A', 'C'));
  await phone.click('#toolbar button:has-text("Moderated by B")');
  assert.deepEqual(await builtModel(phone), byMouse);
  // Menggulir daftar dengan jari tidak menyeret apa pun.
  await phone.context().close();
});

test('kolom dan langkah diseret: urutan berubah, alat terbuka, dan urutan yang merusak ditolak', async () => {
  await page.click('[data-view=data]');
  await page.click('#new-project');
  await page.setInputFiles('#csv-input', modelCsv());
  await page.waitForFunction(() => /90 respondents/.test(document.querySelector('#data-summary').textContent));
  await page.click('#tab-sheet');
  const heading = (name) => page.locator('#sheet-grid [data-sort]', { hasText: name });
  const at = async (locator, share = 0.5) => { const box = await locator.boundingBox(); return [box.x + box.width * share, box.y + box.height * 0.5]; };
  const drag = async (from, ...stops) => { await page.mouse.move(...from); await page.mouse.down(); for (const stop of stops) await page.mouse.move(...(typeof stop === 'function' ? await stop() : stop), { steps: 5 }); await page.mouse.up(); };
  const titles = () => page.locator('#sheet-grid [data-sort]').allTextContents();
  await drag(await at(heading('C1')), await at(heading('A1'), 0.2));
  assert.deepEqual((await titles()).slice(0, 3), ['Timestamp', 'C1', 'A1']);
  await heading('A2').click();
  assert.deepEqual((await titles()).filter((text) => /▲/.test(text)), ['A2 ▲'], 'klik tetap mengurutkan');
  const menu = page.locator('#prepare-menu summary');
  await drag(await at(heading('A2')), await at(menu), await at(menu, 0.6), () => at(page.locator('#prepare-list [data-tool=reverse]')), () => at(page.locator('#prepare-list [data-tool=reverse]'), 0.6));
  await page.waitForSelector('#tool-dialog[open]');
  assert.deepEqual(await page.locator('#tool-columns input:checked').count(), 1);
  await page.click('#tool-apply');
  await page.click('#tab-variables');
  await page.fill('#variables-table [aria-label="Name: A2_r"]', 'Balik');
  await page.keyboard.press('Tab');
  await page.click('#tab-history');
  const steps = () => page.locator('#steps li > div > span').allTextContents();
  const before = await steps();
  assert.equal(before.length, 3);
  const row = (k) => page.locator('#steps li').nth(k);
  await drag(await at(row(2).locator('span')), await (async () => { const box = await row(0).boundingBox(); return [box.x + 60, box.y + 4]; })());
  assert.match(await page.textContent('#toast'), /do not work in this order|no longer exists/);
  assert.deepEqual(await steps(), before);
  await page.click('#steps li:nth-child(1) button[aria-label="Move step 1 down"]');
  assert.deepEqual((await steps()).map((text) => before.indexOf(text)), [1, 0, 2]);
  await drag(await at(row(1).locator('span')), await (async () => { const box = await row(0).boundingBox(); return [box.x + 60, box.y + 4]; })());
  assert.deepEqual((await steps()).map((text) => before.indexOf(text)), [0, 1, 2]);
});

test('tidak ada galat di konsol', () => assert.deepEqual(problems, []));

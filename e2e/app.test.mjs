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
  assert.match(await guide(), /Pilih berkas CSV/);
  await page.click('[data-view=model]');
  assert.match(await page.textContent('#toast'), /Buka data lebih dahulu/);
  await shot('1-awal');
});

test('CSV: kolom teks dijelaskan, kode -99 ditanyakan, judul panjang diberi kode', async () => {
  await page.setInputFiles('#csv-input', file('survei.csv', csv));
  await page.waitForSelector('#data-check:not([hidden])', { timeout: 60000 });
  const notices = await page.textContent('#data-notices');
  assert.match(notices, /-99 muncul 3 kali/);
  assert.match(notices, /Timestamp: baris 2 berisi/);
  await shot('2-data');
  await page.click('text=Ya, anggap kosong');
  assert.match(await page.textContent('#data-summary'), /90 responden, 4 butir berupa angka, 3 jawaban kosong/);
  assert.match(await page.textContent('#data-table'), /P1Pelayanan petugas ramah/);
  await page.fill('#missing-codes', 'salah');
  await page.press('#missing-codes', 'Enter');
  assert.match(await page.textContent('#codes-error'), /harus berupa angka/);
});

test('konstruk lewat formulir dan lewat seret; jalur lewat tarikan; putaran ditolak', async () => {
  await page.click('#guide-action');
  await page.check('#indicator-list input >> nth=0');
  await page.check('#indicator-list input >> nth=1');
  await page.click('#create-construct');
  assert.match(await page.textContent('#toast'), /Isi nama konstruk/);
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
  assert.match(await guide(), /Hubungkan "Pelayanan"/);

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
  assert.match(await page.textContent('#toast'), /putaran/);
  assert.match(await guide(), /Model siap: 2 konstruk dan 1 jalur/);
  await shot('3-model');
});

test('mengganti nama lalu langsung menekan Hapus tetap bekerja, dan bisa diurungkan', async () => {
  await construct('Kepuasan').click();
  await page.fill('#toolbar input', 'Puas');
  await page.click('#toolbar >> text=Hapus');
  assert.equal(await page.locator('#board .construct').count(), 1);
  await page.click('#toast button');
  assert.equal(await page.locator('#board .construct').count(), 2);
  assert.equal(await page.locator('#board .path').count(), 1);
});

test('CSV pengganti mempertahankan model', async () => {
  await page.setInputFiles('#csv-input', file('survei2.csv', csv.replaceAll('-99', '3')));
  await page.waitForFunction(() => /dipertahankan/.test(document.querySelector('#toast').textContent));
  await page.click('[data-view=model]');
  assert.equal(await page.locator('#board .path').count(), 1);
});

test('hasil contoh sama dengan R, tampil lengkap, dan laporannya memuat gambar', async () => {
  await page.click('[data-view=data]');
  await page.click('#new-project');
  await page.click('#load-example');
  await page.waitForSelector('.construct[data-name=Loyalitas]');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await waitGuide(/Perhitungan selesai/);
  assert.match(await page.textContent('#board'), /0,414/);
  await shot('4-kanvas');
  await page.click('#guide-action');
  const text = await page.textContent('#view-results');
  assert.match(text, /3 dari 3 jalur didukung data/);
  // Nilai acuan dari run_analysis() di R untuk data contoh dan benih yang sama.
  assert.match(text, new RegExp(process.env.SIMPULSEM_EXPECTED ?? '0,414'));
  assert.doesNotMatch(text, /undefined|NaN|null|\[object/);
  await shot('5-hasil');
  const report = await saved(() => page.click('text=Unduh laporan'));
  const [, width] = /<svg[^>]* width="([\d.]+)"/.exec(report);
  assert.ok(Number(width) > 300, `lebar gambar ${width}`);
  assert.match(report, /Bootstrap 500 sampel/);
  assert.match(await saved(() => page.click('text=Unduh semua tabel')), /Dari;Ke;Koefisien[\s\S]*;0,41383/);
  assert.match(await saved(() => page.click('text=Unduh skrip R')), /crosscheck_csem/);
  await page.click('#table-paths >> text=Salin tabel');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Dari\tKe\tKoefisien/);
});

test('hasil ditandai usang bila pengaturan berubah dan pulih bila dikembalikan', async () => {
  await page.click('[data-view=model]');
  await page.selectOption('#consistent', 'true');
  await page.click('[data-view=results]');
  assert.match(await page.textContent('.stale'), /pengaturan/);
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
  await page.locator('#board .construct[data-name=Citra]').focus();
  await page.keyboard.press('j');
  assert.ok(await page.locator('#board .dimmed').count() > 0);
  await page.locator('#board .construct[data-name=Loyalitas]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#board .path').count(), 4);
  assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY');
  await page.keyboard.press('Control+z');
});

test('pekerjaan tersimpan otomatis; proyek rusak ditolak tanpa menghapus pekerjaan', async () => {
  await page.waitForFunction(() => /Tersimpan/.test(document.querySelector('#saved').textContent));
  await page.waitForTimeout(1300);
  const project = await saved(() => page.click('#save-project'));
  await page.reload();
  await page.waitForSelector('.construct[data-name=Loyalitas]');
  for (const bad of ['{"lain":1}', JSON.stringify({ ...JSON.parse(project), model: { constructs: [{ name: 'x' }], paths: [] } })]) {
    await page.setInputFiles('#project-input', file('rusak.json', bad));
    await page.waitForSelector('#toast.error:not([hidden])');
    assert.equal(await page.locator('#board .construct').count(), 4);
  }
});

test('PLSc berjalan walau ada sampel bootstrap yang dibuang', async () => {
  await page.selectOption('#consistent', 'true');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await waitGuide(/Perhitungan selesai/);
  await page.click('#guide-action');
  assert.match(await page.textContent('#view-results'), /Sebagian sampel bootstrap dibuang/);
  await page.click('[data-view=model]');
  await page.selectOption('#consistent', 'false');
});

test('perhitungan dapat dibatalkan dan diulang', async () => {
  await page.selectOption('#bootstrap', '10000');
  await page.click('#guide-action');
  await waitGuide(/Menguji ketepatan/);
  await page.click('#cancel');
  await waitGuide(/Model siap|Ada perubahan/);
});

test('tetap berjalan tanpa internet setelah kunjungan pertama', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('.construct[data-name=Loyalitas]');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await waitGuide(/Perhitungan selesai/);
  await page.context().setOffline(false);
});

test('tidak ada galat di konsol', () => assert.deepEqual(problems, []));

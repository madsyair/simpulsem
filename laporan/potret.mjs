// Memotret aplikasi sungguhan dalam bahasa Indonesia untuk laporan.
// Jalankan dari akar repo setelah npm run build dan Rscript laporan/potret.R.
// `node laporan/potret.mjs data` hanya memotret tahap Data.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { chromium } from 'playwright';

// Folder kerja yang sama dengan laporan/potret.R.
const TMP = process.env.SIMPULSEM_TMP ?? '/tmp';
const PORT = '8131';
const hanyaData = process.argv[2] === 'data';
const waktu = {}; // lama menghitung di browser, dalam detik
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise((done) => { setTimeout(done, 1000); });
const browser = await chromium.launch(process.env.SIMPULSEM_CHROME ? { executablePath: process.env.SIMPULSEM_CHROME } : {});
const page = await (await browser.newContext({ viewport: { width: 1000, height: 620 }, deviceScaleFactor: 2 })).newPage();
await page.addInitScript(() => localStorage.setItem('simpulsem.language', 'id'));
await page.goto(`http://127.0.0.1:${PORT}`);
const shot = async (name, selector) => {
  await page.evaluate(() => { document.querySelector('#toast').hidden = true; });
  const options = { path: `laporan/layar/${name}.png` };
  if (selector) await page.locator(selector).first().screenshot(options); else await page.screenshot(options);
};
const guide = (pattern) => page.waitForFunction((p) => new RegExp(p).test(document.querySelector('#guide-text').textContent), pattern, { timeout: 1500000 });
const top = (selector) => page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'start' }), selector);

await page.setInputFiles('#csv-input', `${TMP}/rep.csv`);
await page.waitForSelector('#data-check:not([hidden])', { timeout: 90000 });
await shot('01-data');
for (const [file, kind] of hanyaData ? [] : [[`${TMP}/rep.json`, 'utama'], [`${TMP}/mod.json`, 'moderasi']]) {
  await page.setInputFiles('#project-input', file);
  await page.waitForSelector('#view-model:not([hidden])');
  await page.click('#arrange');
  await page.uncheck('#show-indicators');
  await page.click('#fit');
  if (kind === 'utama') {
    await shot('02-model');
    await page.locator('#ipma').evaluate((node) => node.scrollIntoView({ block: 'end' }));
    await shot('03-pengaturan', 'aside[data-id-aria-label="Indikator dan jalur"]');
  }
  const mulai = Date.now();
  await page.click('#guide-action');
  await guide('selesai');
  waktu[kind] = (Date.now() - mulai) / 1000;
  await page.click('#fit');
  await page.keyboard.press('Escape');
  await shot(kind === 'utama' ? '04-kanvas-hasil' : '08-kanvas-moderasi');
  await page.click('#guide-action');
  if (kind === 'utama') {
    await shot('05-ringkasan');
    await top('#stage-measurement');
    await shot('10-pengukuran');
  }
  // Jendela ditinggikan supaya satu tabel tampil utuh tanpa digulir.
  await page.setViewportSize({ width: 1000, height: 2600 });
  for (const [name, selector] of kind === 'utama' ? [['06-ipma', '#table-ipma'], ['07-kelompok', '#table-group_micom'], ['11-selisih', '#table-group_paths'], ['17-asumsi', '#table-assumptions']] : [['09-slopes', '#table-slopes']]) {
    await top(selector);
    await shot(name, selector);
    if (name === '06-ipma') await page.locator('#table-ipma svg').last().screenshot({ path: 'laporan/layar/06-ipma.png' });
  }
  await page.setViewportSize({ width: 1000, height: 620 });
}
// Tahap Data: tabelnya memperlihatkan isi sel, jadi jawabannya dibuat acak (benih tetap).
// Dari data reputasi hanya nama kolomnya yang dipakai. Satu sel sengaja salah ketik.
const judul = readFileSync(`${TMP}/rep.csv`, 'utf8').split('\n')[0];
const kolom = judul.replaceAll('"', '').split(',');
let benih = 42;
const acak = () => { benih = (benih * 48271) % 2147483647; return benih / 2147483647; };
const jawab = (nama, sikap) => {
  if (/^service(type|provider)$/.test(nama)) return 1 + Math.floor(acak() * (nama === 'servicetype' ? 2 : 4));
  return Math.min(7, Math.max(1, Math.round(sikap + 3 * (acak() - 0.5))));
};
const kotor = Array.from({ length: 344 }, (_, k) => {
  const sikap = 2.5 + 4 * acak();
  return [`Responden ${k + 1}`, ...kolom.map((nama) => (k === 4 && nama === 'comp_2' ? 55 : jawab(nama, sikap)))].join(',');
});
writeFileSync(`${TMP}/kotor.csv`, [`Nama,${judul}`, ...kotor].join('\n'));
await page.setViewportSize({ width: 1100, height: 760 });
await page.click('nav [data-view=data]');
await page.click('#new-project');
await page.setInputFiles('#csv-input', `${TMP}/kotor.csv`);
await page.waitForSelector('#data-check:not([hidden])');
const ya = page.locator('#data-notices .notice.warn button').first();
if (await ya.count()) await ya.click();
const alat = async (nama) => { await page.click('#prepare-menu summary'); await page.click(`#prepare-list button:has-text("${nama}")`); };
await alat('Beri keterangan beberapa kolom');
await page.click('#tool-fields button:has-text("Kosongkan")');
for (const nama of ['comp_1', 'comp_2', 'comp_3']) await page.locator('#tool-columns label').filter({ hasText: new RegExp(`^${nama}$`) }).locator('input').check();
await page.fill('#tool-low', '1');
await page.fill('#tool-high', '7');
await page.click('#tool-apply');
await alat('Periksa semuanya');
await shot('15-periksa');
await page.click('#checks-list button:has-text("Buka selnya")');
await shot('12-isi-data');
await page.keyboard.type('5');
await page.keyboard.press('Enter');
await page.click('#tab-variables');
await shot('13-variabel');
await alat('Balik skor');
await page.locator('#tool-columns label').filter({ hasText: /^comp_2$/ }).locator('input').check();
await shot('14-balik-skor', '#tool-dialog');
await page.click('#tool-apply');
await alat('Saring responden');
await page.selectOption('#tool-column', { label: 'servicetype' });
await page.fill('#tool-values', '1');
await page.fill('#tool-reason', 'penelitian hanya mencakup pelanggan prabayar');
await page.click('#tool-apply');
await page.click('#tab-history');
await shot('16-riwayat');
// Gabung file: kelas lain dengan pertanyaan yang sama, memakai data latihan manual.
await page.setInputFiles('#csv-input', 'app/manual/survey.csv');
if (await page.locator('#merge-dialog[open]').count()) { await page.check('#merge-form [value=replace]'); await page.click('#merge-apply'); }
await page.waitForFunction(() => document.querySelector('#data-summary').textContent.startsWith('200'));
await page.click('#data-notices .notice.warn button');
await page.setInputFiles('#merge-input', { name: 'nilai-ujian.csv', mimeType: 'text/csv', buffer: Buffer.from(['Timestamp,Nilai', ...readFileSync('app/manual/survey.csv', 'utf8').split('\n').slice(1, 181).map((line, i) => `${line.split(',')[0]},${60 + (i * 7) % 40}`)].join('\n')) });
await page.waitForSelector('#merge-dialog[open]');
await page.check('#merge-form [value=columns]');
await shot('19-gabung');
await page.click('#merge-cancel');
// Seretan: satu konstruk dari palet, lalu indikator yang sedang dibawa.
await page.click('nav [data-view=model]');
while (await page.locator('#board .construct').count()) { await page.click('#board .construct ellipse.outer'); await page.keyboard.press('Delete'); }
const tengah = async (selector) => { const k = await page.locator(selector).first().boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
const papan = await tengah('#board');
await page.mouse.move(...await tengah('#palette [data-item=reflective]'));
await page.mouse.down();
await page.mouse.move(...papan, { steps: 6 });
await page.mouse.up();
await page.fill('#toolbar input', 'Kualitas');
await page.press('#toolbar input', 'Enter');
await page.keyboard.press('Escape');
await page.locator('#indicator-list').evaluate((node) => { node.scrollTop = 0; node.scrollIntoView({ block: 'center' }); });
await page.evaluate(() => scrollTo(0, 0));
await page.click('#fit');
await page.keyboard.press('Escape');
await page.mouse.move(...await tengah('#indicator-list label:has(input[value=QUA1])'));
await page.mouse.down();
await page.mouse.move(papan[0] + 30, papan[1] + 20, { steps: 6 });
await shot('18-seret');
await page.keyboard.press('Escape');
await page.mouse.up();
if (hanyaData) { await browser.close(); server.kill(); process.exit(); }
// Analisis tambahan: pertanyaan global, NCA, dan peta gabungannya dengan IPMA.
await page.setInputFiles('#project-input', `${TMP}/rep.json`);
await page.waitForSelector('#board .construct[data-name=CUSL]');
await page.selectOption('#group-column', '');
await page.selectOption('#nca', 'ce_fdh');
await page.click('#guide-action');
await guide('selesai');
await page.click('#guide-action');
await page.setViewportSize({ width: 1000, height: 2600 });
await page.evaluate(() => { const akhir = [...document.querySelectorAll('#table-nca svg')].filter((svg) => svg.getAttribute('aria-label').endsWith('CUSL')); document.querySelector('#table-nca .slopes').replaceChildren(...akhir); });
await page.locator('#table-nca .slopes').screenshot({ path: 'laporan/layar/20-nca.png' });
await page.locator('#table-cipma svg').last().screenshot({ path: 'laporan/layar/21-cipma.png' });
writeFileSync('laporan/data/waktu.json', JSON.stringify({ ...waktu, inti: cpus().length }));
await browser.close();
server.kill();

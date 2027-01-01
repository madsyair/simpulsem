// Memotret aplikasi sungguhan dalam bahasa Indonesia untuk laporan.
// Jalankan dari akar repo setelah npm run build dan Rscript laporan/potret.R.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { chromium } from 'playwright';

const PORT = '8131';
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

await page.setInputFiles('#csv-input', '/tmp/rep.csv');
await page.waitForSelector('#data-check:not([hidden])', { timeout: 90000 });
await shot('01-data');
for (const [file, kind] of [['/tmp/rep.json', 'utama'], ['/tmp/mod.json', 'moderasi']]) {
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
  for (const [name, selector] of kind === 'utama' ? [['06-ipma', '#table-ipma'], ['07-kelompok', '#table-group_micom'], ['11-selisih', '#table-group_paths']] : [['09-slopes', '#table-slopes']]) {
    await top(selector);
    await shot(name, selector);
    if (name === '06-ipma') await page.locator('#table-ipma svg').last().screenshot({ path: 'laporan/layar/06-ipma.png' });
  }
  await page.setViewportSize({ width: 1000, height: 620 });
}
// Tahap Data: file yang sama dengan satu salah ketik dan kolom nama buatan.
const [judul, ...isi] = readFileSync('/tmp/rep.csv', 'utf8').trim().split('\n');
const letak = judul.replaceAll('"', '').split(',').indexOf('comp_2');
const kotor = isi.map((baris, k) => { const sel = baris.split(','); if (k === 4) sel[letak] = '55'; return [`Responden ${k + 1}`, ...sel].join(','); });
writeFileSync('/tmp/kotor.csv', [`Nama,${judul}`, ...kotor].join('\n'));
await page.setViewportSize({ width: 1100, height: 760 });
await page.click('nav [data-view=results]');
await page.setViewportSize({ width: 1100, height: 2600 });
await top('#table-assumptions');
await shot('17-asumsi', '#table-assumptions');
await page.setViewportSize({ width: 1100, height: 760 });
await page.click('nav [data-view=data]');
await page.click('#new-project');
await page.setInputFiles('#csv-input', '/tmp/kotor.csv');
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
writeFileSync('laporan/data/waktu.json', JSON.stringify({ ...waktu, inti: cpus().length }));
await browser.close();
server.kill();

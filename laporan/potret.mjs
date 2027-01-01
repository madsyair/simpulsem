// Memotret aplikasi sungguhan dalam bahasa Indonesia untuk laporan.
// Jalankan dari akar repo setelah npm run build dan Rscript laporan/potret.R.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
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
writeFileSync('laporan/data/waktu.json', JSON.stringify({ ...waktu, inti: cpus().length }));
await browser.close();
server.kill();

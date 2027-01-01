// Memotret aplikasi sungguhan dalam bahasa Indonesia untuk laporan.
// Jalankan dari akar repo setelah npm run build dan Rscript laporan/potret.R.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = '8131';
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT }, stdio: 'ignore' });
await new Promise((done) => { setTimeout(done, 1000); });
const browser = await chromium.launch(process.env.SIMPULSEM_CHROME ? { executablePath: process.env.SIMPULSEM_CHROME } : {});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })).newPage();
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
    await shot('03-pengaturan');
  }
  await page.click('#guide-action');
  await guide('selesai');
  await page.click('#fit');
  await page.keyboard.press('Escape');
  await shot(kind === 'utama' ? '04-kanvas-hasil' : '08-kanvas-moderasi');
  await page.click('#guide-action');
  if (kind === 'utama') {
    await shot('05-ringkasan');
    await shot('06-ipma', '#table-ipma');
    await shot('07-kelompok', '#stage-groups');
    await top('#stage-measurement');
    await shot('10-pengukuran');
  } else await shot('09-slopes', '#table-slopes');
}
await browser.close();
server.kill();

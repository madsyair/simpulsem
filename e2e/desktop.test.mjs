// Uji versi desktop: SIMPULSEM_DESKTOP=<berkas program> node --test e2e/desktop.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { _electron as electron } from 'playwright';

test('jendela desktop menghitung tanpa internet dan menyimpan pekerjaan', { skip: !process.env.SIMPULSEM_DESKTOP }, async (context) => {
  const profile = mkdtempSync(path.join(tmpdir(), 'simpulsem-'));
  const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];
  // Program yang tertinggal setelah uji gagal akan menahan proses uji.
  const running = [];
  context.after(() => running.forEach((child) => child.kill('SIGKILL')));
  const launch = async (...files) => {
    const started = await electron.launch({ executablePath: process.env.SIMPULSEM_DESKTOP, args: [...flags, `--user-data-dir=${profile}`, ...files] });
    running.push(started.process());
    started.process().stderr.on('data', (text) => console.log(String(text).trim()));
    return started;
  };
  let app = await launch();
  let page = await app.firstWindow();
  console.log('terbuka');
  await page.click('#load-example');
  await page.waitForSelector('#board .construct', { timeout: 60000 });
  console.log('contoh dimuat');
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await page.waitForFunction(() => /finished/.test(document.querySelector('#guide-text').textContent), null, { timeout: 90000 });
  console.log('dihitung');
  assert.match(await page.textContent('#board'), /0\.414/);
  const blocked = await page.evaluate(() => fetch('https://example.org').then(() => false, () => true));
  assert.equal(blocked, true);
  console.log('internet diblokir');
  await page.waitForTimeout(1500);
  await app.close();

  console.log('ditutup');
  app = await launch();
  page = await app.firstWindow();
  await page.waitForSelector('#board .construct', { timeout: 60000 });
  assert.equal(await page.locator('#board .construct').count(), 4);

  // File project yang diberikan sistem operasi langsung terbuka.
  const entries = await page.evaluate(async () => {
    const { pack } = await import('./js/files.js');
    const dataset = { source: {}, columns: [{ id: 'c1', name: 'Dari sistem', type: 'number' }], cells: { c1: [1, 2, 3] }, line: null, steps: [] };
    return [...new Uint8Array(await (await pack(dataset, null)).arrayBuffer())];
  });
  const file = path.join(profile, 'dibuka.simpuldata');
  writeFileSync(file, Buffer.from(entries));
  assert.ok(readFileSync(file).length > 100);
  await app.close();
  app = await launch(file);
  page = await app.firstWindow();
  await page.waitForFunction(() => /3 respondents/.test(document.querySelector('#data-summary').textContent), null, { timeout: 60000 });
  await page.waitForTimeout(1500); // autosave
  await app.close();
});

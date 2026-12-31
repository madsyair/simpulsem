// Uji versi desktop: SIMPULSEM_DESKTOP=<berkas program> node --test e2e/desktop.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { _electron as electron } from 'playwright';

test('jendela desktop menghitung tanpa internet dan menyimpan pekerjaan', { skip: !process.env.SIMPULSEM_DESKTOP }, async () => {
  const profile = mkdtempSync(path.join(tmpdir(), 'simpulsem-'));
  const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];
  const launch = () => electron.launch({ executablePath: process.env.SIMPULSEM_DESKTOP, args: [...flags, `--user-data-dir=${profile}`] });
  let app = await launch();
  let page = await app.firstWindow();
  await page.click('#load-example');
  await page.waitForSelector('#board .construct', { timeout: 60000 });
  await page.selectOption('#bootstrap', '500');
  await page.click('#guide-action');
  await page.waitForFunction(() => /finished/.test(document.querySelector('#guide-text').textContent), null, { timeout: 90000 });
  assert.match(await page.textContent('#board'), /0\.414/);
  const blocked = await page.evaluate(() => fetch('https://example.org').then(() => false, () => true));
  assert.equal(blocked, true);
  await page.waitForTimeout(1500);
  await app.close();

  app = await launch();
  page = await app.firstWindow();
  await page.waitForSelector('#board .construct', { timeout: 60000 });
  assert.equal(await page.locator('#board .construct').count(), 4);
  await app.close();
});

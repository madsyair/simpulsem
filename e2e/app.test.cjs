// Uji ujung ke ujung: server R sungguhan dan peramban sungguhan.
// Jalankan: Rscript -e 'jalurpls::run_app(port = 8123, desktop = FALSE)' lalu node --test e2e/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const URL = process.env.JALURPLS_URL ?? 'http://127.0.0.1:8123';
const SHOTS = process.env.JALURPLS_SHOTS;
let browser;
let page;
const problems = [];

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto(URL);
});
after(() => browser.close());

const shot = (name) => (SHOTS ? page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) : null);
const construct = (name) => page.locator(`.construct[data-name="${name}"] circle.body`);
const saved = async (selector) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return fs.readFileSync(await file.path(), 'utf8');
};

test('keadaan awal memberi petunjuk dan tidak bisa menghitung', async () => {
  assert.match(await page.textContent('#canvas-hint'), /Buka data CSV/);
  assert.equal(await page.isDisabled('#run'), true);
  await shot('1-awal');
});

test('dari CSV sampai model: buat otomatis, tarik jalur, tolak putaran', async () => {
  const file = path.join(os.tmpdir(), 'jalurpls-e2e.csv');
  const rows = Array.from({ length: 80 }, (_, i) => {
    const a = Math.sin(i * 12.9898) * 2;
    const b = 0.6 * a + Math.sin(i * 78.233);
    const noise = (k) => Math.sin(i * k) * 0.8;
    return [a + noise(3.1), a + noise(5.7), b + noise(7.3), b + noise(9.1), 'kota'].map((v) => (typeof v === 'number' ? v.toFixed(3).replace('.', ',') : v)).join(';');
  });
  fs.writeFileSync(file, ['MUTU1;MUTU2;PUAS1;PUAS2;asal', ...rows].join('\n'));
  await page.setInputFiles('#csv-input', file);
  await page.waitForSelector('#indicator-section:not([hidden])');
  assert.match(await page.textContent('#data-summary'), /80 responden, 4 kolom/);
  assert.match(await page.textContent('#toast'), /asal/);
  await page.click('#create-auto');
  assert.match(await page.textContent('#canvas-hint'), /Hubungkan/);

  const handle = await page.locator('.construct[data-name="MUTU"] .handle').boundingBox();
  const target = await construct('PUAS').boundingBox();
  await page.mouse.move(handle.x + 8, handle.y + 8);
  await page.mouse.down();
  await page.mouse.move(target.x + 40, target.y + 40, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.locator('.path').count(), 1);
  await construct('PUAS').click();
  await page.selectOption('#editor select >> nth=1', 'MUTU');
  assert.match(await page.textContent('#toast'), /putaran/);
  assert.equal(await page.locator('.path').count(), 1);
});

test('data contoh dihitung sampai selesai dan hasilnya tampil', async () => {
  await page.click('#load-example');
  await page.waitForSelector('.construct[data-name="Loyalitas"]');
  await shot('2-model');
  await page.selectOption('#bootstrap', '500');
  await page.click('#run');
  await page.waitForSelector('#view-results:not([hidden])', { timeout: 60000 });
  const text = await page.textContent('#view-results');
  assert.match(text, /sama dengan hasil paket cSEM/);
  assert.match(text, /Memadai/);
  assert.match(text, /0,414/);
  assert.doesNotMatch(text, /undefined|NaN|null/);
  await shot('3-hasil');
  const report = await saved('text=Unduh laporan');
  assert.match(report, /<svg/);
  assert.match(report, /500 sampel bootstrap/);
  assert.match(await saved('text=Unduh skrip R'), /run_analysis/);
  assert.match(await saved('.table-head button >> nth=0'), /^\ufefffrom,to,estimate/);
  await page.click('#tab-model');
  assert.match(await page.textContent('#board'), /0,414/);
  await shot('4-kanvas-hasil');
});

test('mengubah model menghapus hasil lama; urungkan mengembalikan model', async () => {
  await construct('Citra').click();
  await page.click('text=Hapus konstruk');
  assert.equal(await page.isDisabled('#tab-results'), true);
  assert.equal(await page.locator('.construct').count(), 3);
  await page.click('#undo');
  assert.equal(await page.locator('.construct').count(), 4);
});

test('mengganti nama, menyimpan, dan membuka proyek', async () => {
  await construct('Citra').click();
  await page.fill('#editor input', 'Citra <b>baru</b>');
  await page.press('#editor input', 'Tab');
  const project = await saved('#save-project');
  const file = path.join(os.tmpdir(), 'proyek.json');
  fs.writeFileSync(file, project);
  await page.reload();
  await page.setInputFiles('#project-input', file);
  await page.waitForSelector('.construct[data-name="Citra <b>baru</b>"]');
  assert.equal(await page.locator('#board b').count(), 0);
  fs.writeFileSync(file, '{"lain":1}');
  await page.setInputFiles('#project-input', file);
  await page.waitForSelector('#toast.error');
  assert.match(await page.textContent('#toast'), /bukan proyek/);
});

test('perhitungan dapat dibatalkan', async () => {
  await page.selectOption('#bootstrap', '10000');
  await page.click('#run');
  await page.waitForSelector('#progress:not([hidden])');
  await page.click('#cancel');
  await page.waitForSelector('#progress', { state: 'hidden' });
  assert.equal(await page.isDisabled('#run'), false);
});

test('tidak ada galat di konsol peramban', () => assert.deepEqual(problems, []));

// Membuat manual bergambar dalam dua bahasa di app/manual/. Jalankan setelah
// npm run build; gambarnya diambil dari aplikasi yang sungguhan, jadi manual
// cukup dibuat ulang bila tampilannya berubah.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { shootResults, shootTools } from './manual-shots.mjs';

const root = path.resolve(import.meta.dirname, '..');
const target = path.join(root, 'app/manual');
const PORT = process.env.PORT ?? '8125';

/** Menandai bagian layar dengan nomor, lalu memotret. Tanda berupa array membingkai semua yang cocok sekaligus. */
async function capture(page, folder, name, marks = []) {
  await page.evaluate((selectors) => {
    selectors.forEach((selector, k) => {
      const nodes = [...document.querySelectorAll([selector].flat().join(','))].filter((node) => node.getBoundingClientRect().width);
      const boxes = (Array.isArray(selector) ? nodes : nodes.slice(0, 1)).map((node) => node.getBoundingClientRect());
      const [left, top] = ['left', 'top'].map((side) => Math.min(...boxes.map((one) => one[side])));
      const box = { left, top, width: Math.max(...boxes.map((one) => one.right)) - left, height: Math.max(...boxes.map((one) => one.bottom)) - top };
      const frame = document.createElement('div');
      frame.className = 'manual-mark';
      frame.style.cssText = `position:fixed;z-index:99;pointer-events:none;left:${box.left - 4}px;top:${box.top - 4}px;width:${box.width + 8}px;height:${box.height + 8}px;border:3px solid #c2185b;border-radius:9px`;
      const badge = document.createElement('span');
      badge.textContent = k + 1;
      // Pada bagian yang kecil, nomornya di samping supaya tidak menutupinya.
      badge.style.cssText = `position:absolute;left:${box.width < 40 ? -32 : -13}px;top:${box.width < 40 ? -3 : -13}px;width:26px;height:26px;border-radius:50%;background:#c2185b;color:#fff;font:700 15px/26px system-ui;text-align:center`;
      frame.append(badge);
      (document.querySelector('dialog[open]') ?? document.body).append(frame);
    });
  }, marks);
  await page.screenshot({ path: path.join(target, folder, `${name}.jpg`), type: 'jpeg', quality: 82 });
  await page.evaluate(() => document.querySelectorAll('.manual-mark').forEach((node) => node.remove()));
}

const hideToast = (page) => page.evaluate(() => { document.querySelector('#toast').hidden = true; });

/** Halaman baru dalam satu bahasa, beserta alat pemotretnya. */
async function openPage(browser, language) {
  const t = (en, id) => (language === 'id' ? id : en);
  mkdirSync(path.join(target, language), { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript((value) => localStorage.setItem('simpulsem.language', value), language);
  await page.goto(`http://127.0.0.1:${PORT}`);
  const take = async (name, marks) => { await hideToast(page); await capture(page, language, name, marks); };
  const finished = () => page.waitForFunction(() => /finished|selesai/.test(document.querySelector('#guide-text').textContent), null, { timeout: 400000 });

  const scrollTo = (selector) => page.evaluate((q) => { const node = document.querySelector(q); if (!node) throw new Error(`Tidak ada ${q}. Yang ada: ${[...document.querySelectorAll('[id^=table-]')].map((n) => n.id).join(' ')}`); node.scrollIntoView({ block: 'start' }); }, selector);
  return { page, take, t, finished, scrollTo, target };
}

async function shoot({ page, take, t, finished, scrollTo }) {
  await page.setInputFiles('#csv-input', path.join(target, 'survey.csv'));
  await page.waitForSelector('#data-check:not([hidden])', { timeout: 60000 });
  await page.click('.notice.warn button');
  await page.click('#guide-action');
  await take('03', ['#create-auto', '#indicator-list', '#construct-name']);
  // Model dari palet: satu konstruk, lalu satu indikator yang sedang dibawa.
  const spot = async (selector) => { const box = await page.locator(selector).boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const board = await spot('#board');
  await page.mouse.move(...await spot('#palette [data-item=reflective]'));
  await page.mouse.down();
  await page.mouse.move(board[0], board[1], { steps: 6 });
  await page.mouse.up();
  await page.fill('#toolbar input', t('Quality', 'Kualitas'));
  await page.press('#toolbar input', 'Enter');
  await page.keyboard.press('Escape');
  await page.mouse.move(...await spot('#indicator-list label:has(input[value=QUA1])'));
  await page.mouse.down();
  await page.mouse.move(board[0] + 30, board[1] + 20, { steps: 6 });
  await take('25', ['#palette', '#indicator-list', '#board .construct ellipse.outer']);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  while (await page.locator('#board .construct').count()) await page.click('#undo');
  await page.click('#create-auto');
  const names = { QUA: t('Quality', 'Kualitas'), IMA: t('Image', 'Citra'), SAT: t('Satisfaction', 'Kepuasan'), LOY: t('Loyalty', 'Loyalitas') };
  for (const [code, name] of Object.entries(names)) {
    await page.click(`.construct[data-name="${code}"] ellipse`);
    if (code === 'QUA') await take('04', ['#toolbar input', ['#toolbar button[aria-pressed]'], '.construct.selected .handle']);
    await page.fill('#toolbar input', name);
    await page.press('#toolbar input', 'Enter');
  }
  const centre = async (selector) => { const box = await page.locator(selector).boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  await page.keyboard.press('Escape');
  await page.mouse.move(...await centre(`.construct[data-name="${names.QUA}"] .handle`));
  await page.mouse.down();
  await page.mouse.move(...await centre(`.construct[data-name="${names.SAT}"] ellipse`), { steps: 5 });
  await take('05', [`.construct[data-name="${names.QUA}"] .handle`, `.construct[data-name="${names.SAT}"] ellipse`, '#path-form']);
  await page.mouse.up();
  for (const [from, to] of [[names.IMA, names.SAT], [names.SAT, names.LOY]]) {
    await page.selectOption('#path-from', from);
    await page.selectOption('#path-to', to);
    await page.click('#path-form button');
  }
  await page.locator('#seed').evaluate((node) => { node.closest('details').open = true; node.scrollIntoView({ block: 'end' }); });
  await take('06', ['#consistent', '#bootstrap', '#guide-action']);
  await page.click('#guide-action');
  await finished();
  await take('07', ['#guide-action', '#result-labels', '#save-image']);
  await page.click('#guide-action');
  await take('08', ['.lead', '.results nav', '.results section .table-wrap']);
  await scrollTo('#stage-measurement');
  await take('09', ['#stage-measurement .findings']);
  await scrollTo('#table-paths');
  await take('10', ['#table-paths .table-wrap', '#table-paths button']);
  await scrollTo('#writing');
  await take('11', ['#writing', '.contents .row']);

  // Bagian opsional: moderasi, lalu higher-order construct.
  const model = () => page.click('nav [data-view=model]');
  const line = `#board .path[data-from="${names.QUA}"][data-to="${names.SAT}"]`;
  await model();
  await page.click('#fit');
  await page.locator(`${line} .hit`).dispatchEvent('pointerdown', { button: 0 });
  await page.click('#toolbar summary');
  await page.waitForTimeout(200);
  await take('13', [line, '#toolbar details']);
  await page.click(`#toolbar li button:has-text("${names.IMA}")`);
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await scrollTo('#table-slopes');
  await take('14', ['#table-slopes .table-wrap', '#table-slopes svg']);
  await scrollTo('#table-moderated');
  await take('29', ['#table-moderated .table-wrap', '#table-conditional .table-wrap']);
  await model();
  await page.locator('#higher').evaluate((node) => { node.open = true; });
  for (const name of [names.QUA, names.IMA]) await page.check(`#higher-list input[value="${name}"]`);
  const whole = t('Experience', 'Pengalaman');
  await page.fill('#higher-name', whole);
  await page.locator('#higher').evaluate((node) => { node.scrollIntoView({ block: 'center' }); });
  await take('15', ['#higher-list', '#higher-name', '#higher-form button']);
  await page.click('#higher-form button');
  await take('16', [`.construct[data-name="${whole}"]`, '#toolbar button[aria-pressed]', '#toolbar details']);

  // Kembali ke model tanpa higher-order construct dan interaksi, lalu kelompok dan IPMA.
  await page.click('#undo');
  await page.click('#undo');
  await page.keyboard.press('Escape');
  await page.selectOption('#group-column', 'Class');
  await page.selectOption('#ipma', '1-7');
  await page.locator('#ipma').evaluate((node) => node.scrollIntoView({ block: 'end' }));
  await take('17', ['#group-column', '#group-pair', '#ipma']);
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await scrollTo('#table-group_micom');
  await take('18', ['#table-group_micom .table-wrap', '#table-group_paths .table-wrap']);
  await scrollTo('#table-ipma .slopes');
  await take('19', ['#table-ipma svg']);
  await model();
  await page.selectOption('#group-column', '');
  await page.selectOption('#nca', 'ce_fdh');
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await scrollTo('#table-nca .slopes');
  await take('27', ['#table-nca svg']);
  await model();
  await page.click('#fit');
  await page.locator(`.construct[data-name="${names.QUA}"] ellipse.outer`).click();
  await page.click(`#toolbar button:has-text("${t('Formative', 'Formatif')}")`);
  await page.click('#toolbar summary');
  await page.click('#toolbar li:last-child button');
  await page.click('#toolbar summary');
  await page.selectOption('#global-question', 'QUA3');
  await take('28', ['#toolbar button[aria-pressed=true]', '#global-question']);
  await page.click(`#toolbar button:has-text("${t('Reflective', 'Reflektif')}")`);
  await page.keyboard.press('Escape');

  // Interaksi tiga arah: Kepuasan ke Loyalitas, dimoderasi Kualitas dan Citra.
  await page.selectOption('#nca', 'none');
  await page.selectOption('#ipma', 'none');
  const loyal = `#board .path[data-from="${names.SAT}"][data-to="${names.LOY}"]`;
  await page.locator(`${loyal} .hit`).dispatchEvent('pointerdown', { button: 0 });
  await page.click('#toolbar summary');
  await page.click(`#toolbar li button:has-text("${names.QUA}")`);
  await page.keyboard.press('Escape');
  await page.locator('#board .interaction').first().focus();
  await page.keyboard.press('Enter');
  await page.click('#toolbar summary');
  await page.waitForTimeout(200);
  await take('30', ['#board .interaction', '#toolbar details']);
  await page.click(`#toolbar li button:has-text("${names.IMA}")`);
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await page.locator('#table-slopes svg').last().evaluate((node) => node.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -130));
  await page.locator('#table-slopes svg').last().evaluate((node) => { node.id = 'four-lines'; });
  await take('31', ['#four-lines', '#table-slope_differences .table-wrap']);
  await model();
  while (await page.locator('#board .interaction').count()) await page.click('#undo');
  await page.keyboard.press('Escape');

  // Membandingkan model: simpan, tambah jalur langsung, hitung.
  await page.click('#save-rival');
  await page.selectOption('#path-from', names.QUA);
  await page.selectOption('#path-to', names.LOY);
  await page.click('#path-form button');
  await page.keyboard.press('Escape');
  await page.locator('#save-rival').evaluate((node) => node.scrollIntoView({ block: 'end' }));
  await take('32', ['#rival-list', '#save-rival']);
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await scrollTo('#table-bic');
  await take('33', ['#table-bic .table-wrap']);
  await model();
  await page.click('#rival-list button:last-child');

}

/** Tiga kelompok; terpisah karena perhitungannya paling lama. */
async function shootGroups({ page, take, t, finished, scrollTo }) {
  const model = () => page.click('nav [data-view=model]');
  const names = { QUA: t('Quality', 'Kualitas'), IMA: t('Image', 'Citra'), SAT: t('Satisfaction', 'Kepuasan'), LOY: t('Loyalty', 'Loyalitas') };
  // Tiga kelompok: file latihan dengan sebagian responden dipindah ke kelas C.
  const [head, ...people] = readFileSync(path.join(target, 'survey.csv'), 'utf8').trim().split(/\r?\n/);
  const moved = people.map((row, k) => (k % 3 === 2 ? row.replace(/[^,]*$/, 'C') : row));
  await page.setInputFiles('#csv-input', { name: 'three-classes.csv', mimeType: 'text/csv', buffer: Buffer.from([head, ...moved].join('\n')) });
  await page.waitForFunction(() => document.querySelector('#data-summary').textContent.startsWith('200'));
  await page.click('#data-notices .notice.warn button');
  await model();
  await page.click('#create-auto');
  for (const [code, name] of Object.entries(names)) {
    await page.locator(`.construct[data-name="${code}"] ellipse.outer`).click();
    await page.fill('#toolbar input', name);
    await page.press('#toolbar input', 'Enter');
    await page.keyboard.press('Escape');
  }
  for (const [from, to] of [['QUA', 'SAT'], ['IMA', 'SAT'], ['SAT', 'LOY']]) {
    await page.selectOption('#path-from', names[from]);
    await page.selectOption('#path-to', names[to]);
    await page.click('#path-form button');
  }
  await page.keyboard.press('Escape');
  await page.selectOption('#group-column', 'Class');
  await page.click('#group-all');
  await page.locator('#group-more').evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await take('34', ['#group-pair', '#group-more']);
  await page.click('#guide-action');
  await finished();
  await page.click('#guide-action');
  await scrollTo('#table-group_omnibus');
  await take('35', ['#table-group_omnibus .table-wrap']);
}

/** Tampilan awal, pemeriksaan data, jawaban teks, editor data, menu Siapkan data, file kedua, dan riwayat. */
async function shootData({ page, take, t }) {
  await take('01', ['.choose-csv', '#load-example', '#language']);
  await page.setInputFiles('#csv-input', path.join(target, 'survey.csv'));
  await page.waitForSelector('#data-check:not([hidden])', { timeout: 60000 });
  await take('02', ['#data-summary', '.notice.warn button', '#data-notices .notice:has(summary), #data-notices details.notice', '#data-table']);
  await page.click('#data-notices .notice.warn button');
  const rows = Array.from({ length: 40 }, (_, i) => [0, 1, 2, 3].map((k) => ['STS', 'TS', 'S', 'SS'][(i * (k + 1) + (i % 3) * k) % 4]).join(','));
  rows[3] = 'STS,TS,Setju,S';
  await page.setInputFiles('#csv-input', { name: 'sts.csv', mimeType: 'text/csv', buffer: Buffer.from(['KUA1,KUA2,PUAS1,PUAS2', ...rows].join('\n')) });
  await page.waitForSelector('#answers-dialog[open]');
  const values = { STS: 1, TS: 2, S: 3, SS: 4, Setju: 3 };
  for (const [answer, value] of Object.entries(values)) await page.fill(`#answers-list input[aria-label="${answer}"]`, String(value));
  await take('12', ['#answers-list', '#answers-form button']);
  await page.click('#answers-cancel');

  // Editor data dan menu Siapkan data, memakai file latihan.
  await page.setInputFiles('#csv-input', path.join(target, 'survey.csv'));
  await page.waitForFunction(() => document.querySelector('#data-summary').textContent.startsWith('200'));
  await page.click('#data-notices .notice.warn button');
  await page.click('#tab-sheet');
  await page.click('#sheet-grid [data-at="3,2"]');
  await take('20', ['#tab-sheet', '#sheet-bar', '#sheet-at', ['#row-add', '#row-drop', '#column-add', '#column-drop']]);
  await page.click('#tab-variables');
  await page.fill('#variables-table tbody tr:nth-child(2) td:nth-child(2) input', t('The staff are friendly', 'Petugasnya ramah'));
  await page.keyboard.press('Tab');
  await take('21', ['#variables-table tbody tr:nth-child(2) td:nth-child(2) input', '#variables-table tbody tr:nth-child(2) td:nth-child(4) select', '#variables-many']);
  await page.click('#prepare-menu summary');
  await page.waitForSelector('#prepare-list button');
  await take('22', ['#prepare-menu summary', '#prepare-list']);
  await page.click(`#prepare-list button:has-text("${t('Reverse scores', 'Balik skor')}")`);
  await page.check('#tool-columns label:nth-child(3) input');
  await page.click('#tool-apply');
  const second = ['ID,QUA1,QUA2,QUA3,Class', ...Array.from({ length: 24 }, (_, i) => `${201 + i},${3 + (i % 4)},${2 + (i % 5)},${3 + (i % 3)},C`)].join('\n');
  await page.setInputFiles('#merge-input', { name: t('class-c.csv', 'kelas-c.csv'), mimeType: 'text/csv', buffer: Buffer.from(second) });
  await page.waitForSelector('#merge-dialog[open]');
  await take('26', ['#merge-purpose', '#merge-preview', '#merge-apply']);
  await page.click('#merge-cancel');
  await page.click('#prepare-menu summary');
  await page.click(`#prepare-list button:has-text("${t('Keep only', 'Saring')}")`);
  await page.selectOption('#tool-column', { label: 'Class' });
  await page.fill('#tool-values', 'A');
  await page.fill('#tool-reason', t('only class A took the course', 'hanya kelas A yang mengikuti kuliah'));
  await page.click('#tool-apply');
  await page.click('#tab-history');
  await take('24', ['#structure', '#steps', '#steps input']);
}

const { manualPage } = await import('./manual-text.mjs');
// Semua gambar: npm run manual. Sebagian: npm run manual -- id tools (bahasa, lalu basic, groups, data, tools, atau results).
const [onlyLanguage, onlyPart] = process.argv.slice(2);
const languages = onlyLanguage ? [onlyLanguage] : ['en', 'id'];
const runs = { basic: [shoot], groups: [shootGroups], data: [shootData], tools: [shootTools], results: [shootResults] }[onlyPart] ?? [shoot, shootGroups, shootData, shootTools, shootResults];
// Gambar alur (.svg) tidak ikut dihapus: dibuat terpisah oleh scripts/manual-flows.sh.
if (!onlyPart) for (const language of languages) for (const file of existsSync(path.join(target, language)) ? readdirSync(path.join(target, language)) : []) if (file.endsWith('.jpg')) rmSync(path.join(target, language, file));
const server = spawn(process.execPath, [path.join(root, 'scripts/serve.mjs'), path.join(root, 'dist')], { env: { ...process.env, PORT } });
await new Promise((resolve) => { server.stdout.once('data', resolve); });
const browser = await chromium.launch(process.env.SIMPULSEM_CHROME ? { executablePath: process.env.SIMPULSEM_CHROME } : {});
try {
  // Tiga sesi sekaligus; lebih banyak hanya membuat semuanya berebut inti.
  const queue = runs.flatMap((run) => languages.map((language) => [run, language]));
  await Promise.all([1, 2, 3].map(async () => {
    while (queue.length) {
      const [run, language] = queue.shift();
      const tools = await openPage(browser, language);
      await run(tools);
      await tools.page.close();
    }
  }));
  for (const language of ['en', 'id']) {
    writeFileSync(path.join(target, `${language}.html`), manualPage(language));
  }
} finally {
  await browser.close();
  server.kill();
}

// Gambar untuk langkah di manual-more.mjs, dengan dua file latihan.
import path from 'node:path';

/** Langkah yang dipakai berulang. tools: { page, take, t, finished, scrollTo, target } dari manual.mjs. */
function helpers({ page, t, finished, target }) {
  const names = { QUA: t('Quality', 'Kualitas'), IMA: t('Image', 'Citra'), SAT: t('Satisfaction', 'Kepuasan'), LOY: t('Loyalty', 'Loyalitas') };
  const connect = async (from, to) => {
    await page.selectOption('#path-from', from);
    await page.selectOption('#path-to', to);
    await page.click('#path-form button');
    await page.keyboard.press('Escape');
  };
  const model = () => page.click('nav [data-view=model]');
  const calculate = async () => { await page.click('#guide-action'); await finished(); await page.click('#guide-action'); };
  const center = (selector) => page.locator(selector).evaluate((node) => node.scrollIntoView({ block: 'center' }));
  const open = async (file, respondents) => {
    await page.setInputFiles('#csv-input', path.join(target, file));
    await page.waitForFunction((count) => document.querySelector('#data-summary').textContent.startsWith(count), String(respondents), { timeout: 60000 });
    await page.click('#data-notices .notice.warn button');
  };

  return { names, connect, model, calculate, center, open };
}

/** Ketik data baru, alat Siapkan data, dan redundancy analysis, dengan file latihan kedua. */
export async function shootTools(tools) {
  const { page, take, t, scrollTo } = tools;
  const { connect, model, calculate, open } = helpers(tools);
  await page.click('#blank-open');
  await take('46', ['#blank-names', '#blank-rows', '#blank-form button[type=submit]']);
  await page.keyboard.press('Escape');

  // Alat Siapkan data satu per satu; hanya balik skor yang diterapkan.
  await open('survey-2.csv', 202);
  const menu = async () => { await page.click('#prepare-menu summary'); await page.waitForSelector('#prepare-list button'); };
  const tool = async (key) => { await menu(); await page.click(`#prepare-list [data-tool="${key}"]`); await page.waitForSelector('#tool-dialog[open]'); };
  const cancel = () => page.click('#tool-cancel');
  const tick = async (columns) => { for (const name of columns) await page.locator('#tool-columns label').filter({ hasText: new RegExp(`^${name}$`) }).locator('input').check(); };
  const clear = () => page.locator('#tool-fields .row button').nth(1).click();

  await menu();
  await page.locator('#prepare-list button').first().click();
  await page.waitForSelector('#checks-dialog[open]');
  await take('36', ['#checks-list']);
  await page.click('#checks-close');

  await tool('properties');
  await clear();
  await tick(['QUA1', 'QUA2', 'QUA3', 'IMA1', 'IMA2', 'IMA3']);
  await page.fill('#tool-low', '1');
  await page.fill('#tool-high', '7');
  await take('44', ['#tool-columns', ['#tool-low', '#tool-high'], '#tool-apply']);
  await cancel();

  await tool('recode');
  await page.selectOption('#tool-column', { label: 'Class' });
  await page.locator('#tool-map input').last().fill('B');
  await take('37', ['#tool-column', '#tool-map', '#tool-name', '#tool-preview']);
  await cancel();

  await tool('cut');
  await page.selectOption('#tool-column', { label: 'Age' });
  await page.fill('#tool-breaks', '25; 40');
  await page.fill('#tool-labels', t('Young; Middle; Older', 'Muda; Madya; Lanjut'));
  await take('38', ['#tool-column', '#tool-breaks', '#tool-labels', '#tool-preview']);
  await cancel();

  await tool('compute');
  await tick(['QUA1', 'QUA2']);
  await take('39', ['#tool-kind', '#tool-columns', '#tool-preview']);
  await cancel();

  await tool('split');
  await page.selectOption('#tool-column', { label: 'Channel' });
  await page.fill('#tool-separator', ';');
  await take('40', ['#tool-separator', '#tool-preview']);
  await cancel();

  await tool('move');
  await page.selectOption('#tool-column', { label: 'Class' });
  await take('45', ['#tool-column', '#tool-place']);
  await cancel();

  await tool('filter');
  await page.selectOption('#tool-column', { label: 'Age' });
  await page.selectOption('#tool-operator', '>=');
  await page.fill('#tool-values', '20');
  await page.fill('#tool-reason', t('the study is about adults of 20 and over', 'penelitian ini tentang orang dewasa 20 tahun ke atas'));
  await take('41', [['#tool-column', '#tool-operator', '#tool-values'], '#tool-preview']);
  await cancel();

  await tool('sparse');
  await take('42', ['#tool-columns', '#tool-limit', '#tool-preview']);
  await cancel();

  await tool('duplicates');
  await take('43', ['#tool-columns', '#tool-preview']);
  await cancel();

  await menu();
  await page.locator('#prepare-list > div').last().evaluate((node) => { node.id = 'manual-save'; node.scrollIntoView({ block: 'nearest' }); });
  await take('47', ['#manual-save']);
  await page.keyboard.press('Escape');

  await tool('reverse');
  await tick(['SAT4']);
  await page.fill('#tool-low', '1');
  await page.fill('#tool-high', '7');
  await take('23', ['#tool-columns', ['#tool-low', '#tool-high'], '#tool-preview', '#tool-apply']);
  await page.click('#tool-apply');

  // Redundancy analysis dengan pertanyaan global di file kedua.
  await model();
  await page.click('#create-auto');
  await page.locator('.construct[data-name="QUA"] ellipse.outer').click();
  await page.click(`#toolbar button:has-text("${t('Formative', 'Formatif')}")`);
  await page.selectOption('#global-question', 'OVERALL');
  await page.keyboard.press('Escape');
  for (const [from, to] of [['QUA', 'SAT'], ['IMA', 'SAT'], ['SAT', 'LOY']]) await connect(from, to);
  await calculate();
  await scrollTo('#table-redundancy');
  await take('61', ['#table-redundancy .table-wrap']);
}

/** Pengaturan dan tabel hasil yang lebih rinci, dengan file latihan pertama. */
export async function shootResults(tools) {
  const { page, take, scrollTo } = tools;
  const { names, connect, model, calculate, center, open } = helpers(tools);
  await open('survey.csv', 200);
  await take('48', ['#open-project', '#save-project']);
  await model();
  await page.click('#create-auto');
  for (const [code, name] of Object.entries(names)) {
    await page.locator(`.construct[data-name="${code}"] ellipse.outer`).click();
    await page.fill('#toolbar input', name);
    await page.press('#toolbar input', 'Enter');
    await page.keyboard.press('Escape');
  }
  for (const [from, to] of [['QUA', 'SAT'], ['IMA', 'SAT'], ['SAT', 'LOY'], ['QUA', 'LOY']]) await connect(names[from], names[to]);
  await page.click('#fit');
  const line = `#board .path[data-from="${names.QUA}"][data-to="${names.SAT}"]`;
  const select = () => page.locator(`${line} .hit`).dispatchEvent('pointerdown', { button: 0 });
  await page.locator('#settings-advanced').evaluate((node) => { node.closest('details').open = true; });
  await center('#settings-advanced');
  await take('49', ['#settings-advanced']);
  await page.selectOption('#consistent', { index: 1 });
  await center('#consistent');
  await take('52', ['#consistent', '#guide-action']);
  await page.selectOption('#consistent', { index: 0 });
  await select();
  await take('50', [['#undo', '#arrange', '#fit'], '#toolbar']);
  await page.keyboard.press('Escape');

  await page.selectOption('#ipma', '1-7');
  await page.selectOption('#nca', 'ce_fdh');
  await page.selectOption('#copula', { index: 1 });
  await calculate();
  await scrollTo('#table-assumptions');
  await take('55', ['#table-assumptions .table-wrap']);
  await scrollTo('#table-indirect');
  await take('53', ['#table-indirect .table-wrap']);
  await scrollTo('#table-prediction');
  await take('54', ['#table-prediction .table-wrap', '#table-cvpat .table-wrap']);
  await scrollTo('#table-copula');
  await take('58', ['#table-copula .table-wrap']);
  await scrollTo('#table-nca_levels');
  await take('59', ['#table-nca_levels .table-wrap', '#table-nca_below .table-wrap']);
  await page.locator('#table-cipma svg').last().evaluate((node) => { node.id = 'manual-map'; node.scrollIntoView({ block: 'center' }); });
  await take('60', ['#manual-map']);

  await model();
  for (const id of ['#ipma', '#nca']) await page.selectOption(id, 'none');
  await page.selectOption('#copula', { index: 0 });
  await select();
  await page.click('#toolbar summary');
  await page.click('#toolbar li button:has-text("Quadratic")');
  await page.keyboard.press('Escape');
  await calculate();
  await scrollTo('#table-slopes');
  await take('57', ['#table-slopes .table-wrap', '#table-slopes svg']);
}

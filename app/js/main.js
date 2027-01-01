// Menghubungkan ketiga tahap (Data, Model, Hasil), baris panduan, dan tombol.
import { calculate, completeDiagram, presentAgain, refreshCodes } from './calculation.js';
import { applyCodesText, createBlank, openExample, openFile, openSuspects, renderDataView, showPanel } from './data-view.js';
import { byId, download, element, guarded, toast } from './dom.js';
import * as engine from './engine.js';
import { chooseAllGroups, chooseColumn, chooseGroup, chooseMore, renderGroups } from './groups.js';
import { pngFromSvg } from './image.js';
import { constructLabels, pathLabels } from './labels.js';
import { currentLanguage, plural, setLanguage, t, translatePage } from './language.js';
import { installMerge } from './merge-view.js';
import { methodOf, validSettings } from './methods/registry.js';
import * as edit from './model.js';
import { addCheckedTo, canvas, changeStructure, createFromForm, createHigher, fitCanvas, renderCanvas, renderModelView, separatePathEnds, tidy, toggleIndicators } from './model-view.js';
import { connectMerge, installPrepare, openTool } from './prepare-view.js';
import { announceTab, guardUnsaved, newProject, renderSaveNote, restoreLast, saveToFile, scheduleSave } from './project.js';
import { renderRivals, saveRival } from './rivals.js';
import { showResults } from './results.js';
import { renderSettings } from './settings.js';
import { installSheet } from './sheet.js';
import { answerScales, app, changesSince, model, prepared, state, undo } from './state.js';
import { placeToolbar } from './toolbar.js';
import { installVariables } from './variables.js';

const partText = (part) => ({ data: 'data', model: 'model', settings: t('settings', 'pengaturan'), groups: t('groups', 'kelompok'), rivals: t('models for comparison', 'model pembanding') })[part];

function render() {
  renderDataView();
  renderModelView();
  renderSettings(state.settings, currentLanguage(), changeSettings);
  renderScaleNote();
  renderGroups();
  renderRivals();
  refreshCodes();
  completeDiagram();
  renderGuide();
  if (state.view === 'results') renderResults();
}

/** Mengganti metode membawa nilai yang juga sah di metode baru, misalnya random seed. */
function changeSettings(change) {
  state.settings = change.method ? validSettings(state.settings, change.method) : { ...state.settings, ...change };
  scheduleSave();
  render();
}

function showView(view) {
  if (view !== 'data' && !state.project.dataset) return toast(t('Open your data first.', 'Buka data lebih dahulu.'));
  if (view === 'results' && !state.snapshot) return toast(t('No results yet. Complete the model, then press Calculate.', 'Belum ada hasil. Lengkapi model, lalu tekan Hitung.'));
  state.view = view;
  for (const name of ['data', 'model', 'results']) byId(`view-${name}`).hidden = name !== view;
  document.querySelectorAll('.top nav button').forEach((button) => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  render();
  if (view === 'model') fitCanvas();
  // Tombol yang baru ditekan bisa hilang; fokus jangan jatuh ke awal halaman.
  if (document.activeElement === document.body || document.activeElement?.hidden) document.querySelector('.top nav [aria-current]').focus();
  return undefined;
}

function setGuide(text, action, share) {
  byId('guide-text').textContent = text;
  const button = byId('guide-action');
  const held = [button, byId('cancel')].find((node) => node === document.activeElement);
  button.hidden = !action;
  if (action) { button.textContent = action.label; button.onclick = guarded(action.run); }
  byId('guide-progress').hidden = share === undefined;
  byId('guide-progress').value = share ?? 0;
  byId('cancel').hidden = !state.running;
  if (held?.hidden) (state.running ? byId('cancel') : button).focus(); // Hitung dan Batal saling menggantikan
}

/** IPMA dengan skala setiap kolom: kolom yang skalanya belum diisi disebut sebelum menghitung. */
function renderScaleNote() {
  const known = answerScales();
  const blank = state.settings.ipma === 'columns' ? [...edit.usedIndicators(model())].filter((name) => !known[name]) : [];
  byId('scale-note').hidden = !blank.length;
  if (!blank.length) return;
  byId('scale-note').replaceChildren(
    element('p', {}, t(`${plural(blank.length, 'indicator')} ${blank.length === 1 ? 'has' : 'have'} no answer scale yet.`, `${blank.length} indikator belum punya skala jawaban.`)),
    element('button', { type: 'button', onclick: () => { showView('data'); showPanel('variables'); } }, t('Fill in the scales', 'Isi skalanya')),
  );
}

/** Selalu menyebut satu langkah berikutnya. */
function renderGuide() {
  if (state.running) return setGuide(state.running.text, null, state.running.share);
  if (!state.project.dataset) return setGuide(t('Choose an Excel, CSV, or SPSS file to start, or try the example data first.', 'Pilih file Excel, CSV, atau SPSS untuk mulai, atau coba dulu dengan data contoh.'));
  const [suspect] = openSuspects();
  if (suspect !== undefined) {
    return setGuide(t(`Does ${suspect} mean "no answer"? Please decide in the Data step.`, `Apakah ${suspect} berarti "tidak menjawab"? Jawab dulu di tahap Data.`), { label: state.view === 'data' ? t('Show the question', 'Lihat pertanyaannya') : t('Open Data', 'Buka tahap Data'), run: () => { showView('data'); showPanel('overview'); } });
  }
  const size = { rows: prepared().table.rows.length, columns: Object.keys(prepared().raw).length };
  if (state.view === 'data') return setGuide(t(`Data ready: ${plural(size.rows, 'respondent')} and ${plural(size.columns, 'numeric column')}.`, `Data siap: ${size.rows} responden dan ${size.columns} kolom angka.`), { label: t('Continue to model', 'Lanjut ke model'), run: () => showView('model') });
  const problem = edit.problem(model(), methodOf(state.settings.method));
  const toModel = { label: t('Open model', 'Buka model'), run: () => showView('model') };
  if (problem) {
    if (state.view !== 'model') return setGuide(problem.message, toModel);
    return setGuide(problem.message, problem.kind === 'isolated' ? { label: t('Connect', 'Hubungkan'), run: () => canvas.connect(problem.construct) } : null);
  }
  const changes = changesSince(state.snapshot);
  if (state.snapshot && !changes.length) {
    return state.view === 'results' ? setGuide(t('Read from top to bottom: measurement first, then the relationships.', 'Baca dari atas ke bawah: pengukuran dahulu, baru hubungan antarkonstruk.'), { label: t('See on canvas', 'Lihat di kanvas'), run: () => showView('model') })
      : setGuide(t('Calculation finished.', 'Perhitungan selesai.'), { label: t('See results', 'Lihat hasil'), run: () => showView('results') });
  }
  const terms = model().interactions.length;
  const text = state.snapshot ? t('Something changed since the last calculation.', 'Ada perubahan sejak perhitungan terakhir.')
    : t(`Model ready: ${plural(model().constructs.length, 'construct')} and ${plural(model().paths.length, 'path')}${terms ? `, with ${plural(terms, 'interaction')}` : ''}.`, `Model siap: ${model().constructs.length} konstruk dan ${model().paths.length} jalur${terms ? `, dengan ${terms} interaksi` : ''}.`);
  return setGuide(text, { label: state.snapshot ? t('Recalculate', 'Hitung ulang') : t('Calculate', 'Hitung'), run: calculate });
}

let renderedResults = null;
function renderResults() {
  const changes = changesSince(state.snapshot);
  const key = `${currentLanguage()} ${changes} ${state.snapshot.output.preparation}`; // kolom yang baru menjadi identitas mengubah kalimatnya
  if (renderedResults?.snapshot === state.snapshot && renderedResults.key === key) return;
  renderedResults = { snapshot: state.snapshot, key };
  showResults(byId('view-results'), { ...state.snapshot, changes: changes.map(partText) }, {
    recalculate: guarded(calculate),
    showPath: (from, to) => { state.selection = edit.targetOfEdge(model(), from, to); showView('model'); canvas.focusTarget(state.selection); },
  });
}

// ---- Pemasangan ----
Object.assign(app, { render, renderGuide, setGuide, showView, changed: scheduleSave, cancel: () => canvas.connect(null) });

const onClick = (id, action) => byId(id).addEventListener('click', guarded(action));
const onFile = (id, action) => byId(id).addEventListener('change', guarded(async (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) await action(file);
}));

const LABEL_SELECTS = [['label-path', 'pathLabel', pathLabels], ['label-construct', 'constructLabel', constructLabels]];
function fillLabelOptions() {
  for (const [id, key, options] of LABEL_SELECTS) {
    byId(id).replaceChildren(...Object.entries(options()).map(([value, text]) => element('option', { value, selected: value === state[key] }, text)));
  }
}

/** Hasil disajikan ulang oleh R dalam bahasa baru tanpa dihitung lagi. */
async function changeLanguage(next) {
  setLanguage(next);
  fillLabelOptions();
  renderSaveNote();
  render();
  await presentAgain();
}

/** Tab, dialog, dan tabel di tahap Data. */
function installData() {
  const tabs = [...document.querySelectorAll('[role=tab]')];
  tabs.forEach((tab, k) => {
    tab.addEventListener('click', () => showPanel(tab.id.slice('tab-'.length)));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowRight: tabs[(k + 1) % tabs.length], ArrowLeft: tabs.at(k - 1) }[event.key];
      if (next) { next.click(); next.focus(); }
    });
  });
  onClick('blank-open', () => byId('blank-dialog').showModal());
  onClick('blank-cancel', () => byId('blank-dialog').close());
  byId('blank-form').addEventListener('submit', guarded(createBlank));
  installSheet();
  installVariables(openTool);
  installPrepare();
  installMerge();
  let purpose;
  connectMerge((next) => { purpose = next; byId('merge-input').click(); });
  onFile('merge-input', (file) => openFile(file, { purpose }));
  // File yang dibuka dari sistem: klik ganda di aplikasi desktop, atau "Open with" pada aplikasi web terpasang.
  addEventListener('simpulsem-open', guarded(async ({ detail }) => openFile(new File([await (await fetch(detail.url)).blob()], detail.name))));
  globalThis.launchQueue?.setConsumer(guarded(async ({ files }) => { if (files.length) await openFile(await files[0].getFile()); }));
}

function install() {
  document.querySelectorAll('.top nav button').forEach((button) => button.addEventListener('click', () => showView(button.dataset.view)));
  document.querySelectorAll('.choose-csv').forEach((button) => button.addEventListener('click', () => byId('csv-input').click()));
  onFile('csv-input', openFile);
  onFile('project-input', openFile);
  onClick('load-example', openExample);
  onClick('new-project', newProject);
  onClick('open-project', () => byId('project-input').click());
  onClick('save-project', saveToFile);
  onClick('undo', undo);
  onClick('undo-data', undo);
  onClick('arrange', tidy);
  onClick('fit', fitCanvas);
  onClick('answers-cancel', () => byId('answers-dialog').close());
  onClick('zoom-in', () => canvas.zoomAt(1.25));
  onClick('zoom-out', () => canvas.zoomAt(0.8));
  onClick('save-image', async () => download('model.png', await pngFromSvg(canvas.toSvg()), 'image/png'));
  onClick('cancel', () => { state.running?.controller.abort(); state.running.text = t('Cancelling…', 'Membatalkan…'); renderGuide(); });
  onClick('help', () => byId('help-dialog').showModal());
  onClick('help-close', () => byId('help-dialog').close());
  onClick('about', () => byId('about-dialog').showModal());
  onClick('about-close', () => byId('about-dialog').close());
  onClick('save-svg', () => download('model.svg', canvas.toSvg(), 'image/svg+xml'));
  byId('show-indicators').addEventListener('change', toggleIndicators);
  byId('add-to').addEventListener('change', guarded((event) => addCheckedTo(event.target.value)));
  for (const id of ['path-from', 'path-to']) byId(id).addEventListener('change', () => separatePathEnds(id === 'path-from' ? 'path-to' : 'path-from'));
  byId('construct-form').addEventListener('submit', guarded(createFromForm));
  byId('path-form').addEventListener('submit', guarded((event) => { event.preventDefault(); changeStructure(edit.addPath(model(), byId('path-from').value, byId('path-to').value)); }));
  byId('missing-codes').addEventListener('change', () => byId('codes-form').requestSubmit());
  byId('codes-form').addEventListener('submit', (event) => {
    event.preventDefault();
    byId('codes-error').textContent = '';
    if (byId('missing-codes').value.trim() === state.project.codes) return;
    try { applyCodesText(byId('missing-codes').value); } catch (error) { byId('codes-error').textContent = error.message; }
  });
  byId('higher-form').addEventListener('submit', guarded(createHigher));
  byId('group-column').addEventListener('change', guarded((event) => chooseColumn(event.target.value)));
  for (const side of ['first', 'second']) byId(`group-${side}`).addEventListener('change', guarded((event) => chooseGroup(side, event.target.value)));
  byId('group-more-list').addEventListener('change', guarded(() => chooseMore([...document.querySelectorAll('#group-more-list input:checked')].map((box) => box.value))));
  byId('group-all').addEventListener('click', guarded(chooseAllGroups));
  onClick('save-rival', saveRival);
  installData();
  fillLabelOptions();
  for (const [id, key] of LABEL_SELECTS) byId(id).addEventListener('change', (event) => { state[key] = event.target.value; renderCanvas(); });
  byId('language').value = currentLanguage();
  byId('language').addEventListener('change', guarded((event) => changeLanguage(event.target.value)));

  addEventListener('resize', placeToolbar);
  addEventListener('scroll', placeToolbar, { passive: true });
  byId('toolbar').addEventListener('toggle', placeToolbar, true); // daftar yang dibuka menambah tingginya
  addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.target.closest?.('input, select')) { event.preventDefault(); undo(); }
    if (event.key === 'Escape' && canvas.connecting) canvas.connect(null);
  });
  addEventListener('dragover', (event) => { event.preventDefault(); document.body.classList.add('dropping'); });
  addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', guarded(async (event) => {
    event.preventDefault();
    document.body.classList.remove('dropping');
    const [file] = event.dataTransfer.files;
    if (file) await openFile(file, {});
  }));
  guardUnsaved();
}

async function begin() {
  translatePage();
  install();
  render();
  announceTab();
  // Service worker dipasang setelah mesin siap supaya kunjungan pertama tidak
  // mengunduh berkas yang sama dua kali.
  engine.start().then(keepOffline).catch((error) => { console.warn(error); toast(t('The R engine did not load. Reload the page; the browser must support WebAssembly.', 'Engine R gagal dimuat. Reload halaman; browser harus mendukung WebAssembly.'), { isError: true }); });
  await restoreLast();
}

function keepOffline() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(console.warn);
}
begin();

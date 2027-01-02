// Menjalankan perhitungan dan menyimpan hasilnya sebagai potret (state.snapshot).
import { parseCodes } from './data.js';
import { derive } from './dataset.js';
import * as engine from './engine.js';
import { clearError } from './dom.js';
import { formatCount } from './format.js';
import { comparisonRequest } from './groups.js';
import { currentLanguage, plural, t } from './language.js';
import { resultLabels } from './labels.js';
import { wrongSetting } from './methods/registry.js';
import * as edit from './model.js';
import { pictureOfModel } from './model-view.js';
import { quote, vector } from './prepare/rcode.js';
import { toolOf } from './prepare/registry.js';
import { preparationCode } from './prepare/replay.js';
import { sharedDataset } from './project.js';
import { withPreparation } from './report-data.js';
import { answerScales, app, currentData, dataVersion, label, model, modelIsFresh, prepared, recordVersion, rivalsToCompare, signature, state } from './state.js';
import { renameFinished } from './toolbar.js';

/** Keadaan data saat dihitung; laporannya tetap menjelaskan data ini walau datanya berubah kemudian. */
function preparationNow() {
  const { dataset, codes } = state.project;
  return { data: prepared(), dataset, codes, versions: 1, code: preparationCode(sharedDataset(false), parseCodes(codes), quote, vector) };
}

/**
 * Koefisien bila tidak ada responden yang dihapus: { n, paths }, atau { reason }
 * bila tidak dapat dihitung. null bila memang tidak ada yang dihapus.
 */
async function pathsWithoutRemoval({ data, dataset }, request) {
  const removes = (step) => step.on && toolOf(step.tool).removes;
  if (!data.trail.some(({ step, before, after }) => removes(step) && after.rows.length < before.rows.length)) return null;
  const all = derive({ dataset: { ...dataset, steps: dataset.steps.map((step) => (removes(step) ? { ...step, on: false } : step)) }, codes: state.project.codes });
  if (all.failed) return { reason: all.failed.message };
  const items = [...edit.usedIndicators(request.model)];
  return (items.every((name) => all.raw[name]) && await engine.pathsOnly({ data: all.raw, model: request.model, settings: request.settings })) || { reason: '' };
}

export async function calculate() {
  if (state.running) return;
  await renameFinished();
  const wrong = wrongSetting(state.settings);
  if (wrong?.id === 'nca_target') throw new Error(t('The target level must be a whole number from 1 to 100, e.g. 85.', 'Sasaran harus bilangan bulat dari 1 sampai 100, misalnya 85.'));
  if (wrong) throw new Error(t('The random seed must be a whole number of 0 or more, e.g. 123.', 'Random seed harus bilangan bulat 0 atau lebih, misalnya 123.'));
  clearError();
  const controller = new AbortController();
  const signed = signature();
  const version = dataVersion(); // data dapat berubah selama menghitung
  const request = { data: currentData(), model: edit.structure(model()), settings: { ...state.settings }, scales: answerScales(), comparison: comparisonRequest(), rivals: rivalsToCompare() };
  const preparation = preparationNow();
  request.preparation = preparation.code;
  const resampling = () => (request.comparison || request.settings.nca !== 'none' ? t('Bootstrapping and permutation test', 'Bootstrapping dan permutation test')
    : request.rivals.length && !request.settings.bootstrap ? 'Cross-validation' : 'Bootstrapping');
  state.running = { controller, text: t('Estimating the coefficients…', 'Menghitung koefisien…'), share: 0 };
  app.render();
  try {
    preparation.everyone = await pathsWithoutRemoval(preparation, request);
    const started = performance.now();
    const output = decorate(await engine.analyse(request, (done, total, workers) => {
      if (controller.signal.aborted) return; // teks "Membatalkan…" tetap tampil
      const left = ((performance.now() - started) / 1000 / done) * (total - done);
      state.running.share = done / total;
      state.running.text = t(
        `${resampling()}: ${formatCount(done)} of ${formatCount(total)} samples, about ${plural(Math.ceil(left), 'second')} left (${plural(workers, 'parallel worker')}).`,
        `${resampling()}: ${formatCount(done)} dari ${formatCount(total)} sampel, sekitar ${Math.ceil(left)} detik lagi (${workers} parallel worker).`,
      );
      app.renderGuide();
    }, controller.signal), preparation);
    if (output) {
      state.snapshot = { output, signature: signed, labels: resultLabels(output), diagram: '', preparation, language: currentLanguage() };
      preparation.versions = recordVersion(version);
      app.changed();
    }
  } finally {
    state.running = null;
    app.render();
  }
  // Juga setelah dibatalkan: bahasa bisa diganti selama menghitung.
  if (state.snapshot && state.snapshot.language !== currentLanguage()) await presentAgain();
}

const decorate = (output, preparation, codeOf) => output && withPreparation(withCodes(output, codeOf), preparation);

/** Nomor P seperti di hasil yang sedang tampil; dipakai bila hasilnya sudah usang dan diagramnya tidak digambar lagi. */
function shownCodes({ tables }) {
  const known = new Map(tables.filter((table) => table.keys[0] === 'code').flatMap(({ values: [codes, names] }) => [names].flat().map((name, k) => [name, [codes].flat()[k]])));
  return (name) => known.get(name) ?? name;
}

/** Menambah kolom kode bila gambar memakai kode, misalnya P1 untuk pertanyaan panjang. */
function withCodes(output, codeOf = label) {
  const tables = output.tables.map((table) => {
    if (table.keys[0] !== 'indicator') return table;
    const codes = [table.values[0]].flat().map(codeOf);
    if (codes.every((code, k) => code === [table.values[0]].flat()[k])) return table;
    return { ...table, keys: ['code', ...table.keys], labels: [t('Code', 'Kode'), ...table.labels], types: ['text', ...table.types], values: [codes, ...table.values], flags: [codes.map(() => ''), ...table.flags] };
  });
  return { ...output, tables };
}

/** Nomor P mengikuti kolom yang ada sekarang, supaya tabel hasil dan kanvas menyebut pertanyaan yang sama. */
export function refreshCodes() {
  // Hasil yang sudah usang dibiarkan seperti saat dihitung; diagramnya juga tidak digambar lagi.
  if (!modelIsFresh()) return;
  const { tables } = state.snapshot.output;
  const coded = tables.filter((table) => table.keys[0] === 'code');
  const known = new Set(Object.keys(currentData() ?? {}));
  const isCurrent = ({ values: [codes, names] }) => [names].flat().every((name, k) => !known.has(name) || label(name) === [codes].flat()[k]);
  if (coded.every(isCurrent)) return;
  const plain = (table) => (coded.includes(table) ? Object.fromEntries(Object.entries(table).map(([key, value]) => [key, ['keys', 'labels', 'types', 'values', 'flags'].includes(key) ? value.slice(1) : value])) : table);
  state.snapshot = { ...state.snapshot, diagramLanguage: null, output: withCodes({ ...state.snapshot.output, tables: tables.map(plain) }) };
}

/** Menyajikan ulang hasil dalam bahasa baru tanpa menghitung lagi. */
export async function presentAgain() {
  const { snapshot } = state;
  if (!snapshot || state.running) return;
  const language = currentLanguage();
  const output = decorate(await engine.present(snapshot.preparation.code), snapshot.preparation, modelIsFresh() ? label : shownCodes(snapshot.output));
  if (state.snapshot !== snapshot) return;
  state.snapshot = { ...snapshot, output, labels: resultLabels(output), language };
  app.render();
}

/** Diagram laporan digambar begitu model di kanvas sama dengan model hasil. */
export function completeDiagram() {
  if (!modelIsFresh() || state.snapshot.diagramLanguage === state.snapshot.language) return;
  Object.assign(state.snapshot, { diagram: pictureOfModel(), diagramLanguage: state.snapshot.language });
}

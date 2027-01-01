// Mesin statistik: R versi WebAssembly di beberapa pekerja. Tidak ada data
// yang keluar dari peramban.
import { ChannelType, WebR } from '../webr/webr.js';
import { currentLanguage } from './language.js';
import { usedColumns } from './model.js';

// Setiap pekerja memuat R sendiri (sekitar 100 MB memori), jadi dibatasi.
const MAX_WORKERS = 6;
const WORKERS_ON_LOW_MEMORY = 2;
const DATA_FILE = '/tmp/data.csv';

function workerLimit() {
  const cores = navigator.hardwareConcurrency || 2;
  const lowMemory = (navigator.deviceMemory ?? 8) <= 4;
  return Math.max(1, Math.min(cores, lowMemory ? WORKERS_ON_LOW_MEMORY : MAX_WORKERS));
}

let engineSource;
async function startWorker() {
  engineSource ??= fetch(new URL('../engine.R', import.meta.url)).then((response) => response.text());
  const webR = new WebR({ baseUrl: new URL('../webr/', import.meta.url).href, channelType: ChannelType.PostMessage, interactive: false });
  await webR.init();
  await webR.evalRVoid(await engineSource);
  return webR;
}

// Pekerja pertama dipakai untuk semua hal; pekerja lain hanya untuk bootstrap.
const workers = [];
const worker = (index) => {
  if (!workers[index]) {
    workers[index] = startWorker();
    workers[index].catch(() => { workers[index] = undefined; });
  }
  return workers[index];
};

export const start = () => worker(0);

/** Bahasa pesan dari mesin R. */
async function speak(webR) {
  await webR.evalRVoid('set_language(language)', { env: { language: currentLanguage() } });
}

async function call(webR, expression, env = {}) {
  const reply = JSON.parse(await webR.evalRString(expression, { env }));
  if (!reply.ok) throw new Error(reply.message);
  return reply.value;
}

const columnsToData = ({ columns, values }) =>
  Object.fromEntries(columns.map((name, k) => [name, [values[k]].flat()]));

/** Membaca file CSV: semua kolom beserta catatan pembacaannya. Tanpa `textOnly`, file tanpa kolom angka ditolak. */
export async function importCsv(bytes, { textOnly = false } = {}) {
  const webR = await worker(0);
  await speak(webR);
  await webR.FS.writeFile(DATA_FILE, bytes);
  const { columns, line, ...notes } = await call(webR, `web_import("${DATA_FILE}", ${textOnly ? 'TRUE' : 'FALSE'})`);
  // Kolom dengan satu responden tiba sebagai nilai tunggal.
  return { ...notes, line: [line].flat(), columns: columns.map((c) => ({ ...c, values: [c.values].flat() })) };
}

export async function loadExample() {
  const example = await call(await worker(0), 'web_example()');
  return { data: columnsToData(example), model: { constructs: example.constructs, paths: example.paths, interactions: [] } };
}

/** Susunan model sebagai vektor datar untuk web_model(). */
const modelArguments = (model) => ({
  links: model.constructs.flatMap((c) => c.components ?? c.indicators), higher: model.constructs.map((c) => Boolean(c.components)),
  terms: model.interactions.length ? model.interactions.flat() : null,
  names: model.constructs.map((c) => c.name),
  modes: model.constructs.map((c) => c.mode),
  sizes: model.constructs.map((c) => (c.components ?? c.indicators).length),
  from: model.paths.map((p) => p[0]),
  to: model.paths.map((p) => p[1]),
});

function estimateArguments(data, model, settings, comparison, { scales = {}, rivals = [] } = {}) {
  const items = [...new Set([model, ...rivals.map((rival) => rival.model)].flatMap((one) => [...usedColumns(one)]))];
  return {
    values: items.flatMap((item) => data[item].map((v) => v ?? NaN)),
    items, ...modelArguments(model), rivals: rivals.length,
    member: comparison ? comparison.member.map((v) => v ?? NaN) : null,
    group: comparison ? [comparison.column, comparison.first, comparison.second, ...(comparison.titles ?? [comparison.first, comparison.second])] : null,
    low: items.map((item) => scales[item]?.[0] ?? NaN),
    high: items.map((item) => scales[item]?.[1] ?? NaN),
    globals: model.constructs.map((c) => c.global ?? ''),
    ...settings,
  };
}

const estimateCall = (settings) => `web_estimate(values, items, links, names, modes, sizes, higher, from, to, terms,
  list(${Object.keys(settings).map((name) => `${name} = ${name}`).join(', ')}), member, group, low, high, globals, rivals)`;

/** Mencatat model pembanding di satu pekerja, lalu menghitung modelnya; hasilnya daftar pekerjaan. */
async function prepareJobs(webR, expression, env, rivals) {
  for (const [k, { name, model }] of rivals.entries()) {
    await call(webR, 'web_rival(position, name, links, names, modes, sizes, higher, from, to, terms)', { position: k + 1, name, ...modelArguments(model) });
  }
  return call(webR, expression, env);
}

// Sampel yang dibuang berisi NA, yang tiba di sini sebagai null.
async function runJob(webR, job) {
  const draws = await webR.evalR('web_job(job)', { env: { job } });
  try {
    return await draws.toArray();
  } finally {
    await webR.destroy(draws);
  }
}

/** Menyajikan hasil terakhir dalam bahasa yang sedang dipilih, tanpa menghitung ulang. */
export async function present(preparation) {
  const main = await worker(0);
  await speak(main);
  return call(main, 'web_present(preparation)', { preparation });
}

/** Koefisien jalur tanpa bootstrap untuk data lain; null bila modelnya tidak dapat dihitung. */
export async function pathsOnly({ data, model, settings }) {
  const quick = { ...settings, bootstrap: 0, ipma: 'none', nca: 'none', copula: false };
  const plain = { ...model, constructs: model.constructs.map((c) => ({ ...c, global: undefined })) };
  const main = await worker(0);
  try {
    await call(main, estimateCall(quick), estimateArguments(data, plain, quick, null));
    return await call(main, 'web_paths()');
  } catch (error) {
    console.warn(error);
    return null;
  }
}

// Pekerja yang mati tidak pernah menjawab. Setelah pekerja utama selesai,
// yang lain ditunggu sebentar saja, lalu dibuang dan pekerjaannya diulang.
const MIN_GRACE = 5000;
const delay = (time) => new Promise((resolve) => { setTimeout(resolve, time); });

function discard(index) {
  workers[index]?.then((webR) => webR.close()).catch(() => {});
  workers[index] = undefined;
}

/**
 * Menghitung model. Pekerjaan (potongan bootstrap dan permutasi) dibagi ke
 * pekerja yang sedang luang; hasilnya disusun menurut nomornya, jadi tidak
 * bergantung pada banyaknya pekerja.
 * @param {{data: object, model: object, settings: object, comparison: object|null, preparation: string}} request
 *   comparison: { column, first, second, member } dengan member 1, 2, atau null per responden,
   *   dan titles label kedua kelompok; rivals: [{ name, model }], model pembanding
 * @param {(done: number, total: number, workers: number) => void} onProgress
 * @param {AbortSignal} signal
 * @returns {Promise<object|null>} hasil, atau null bila dibatalkan
 */
export async function analyse({ data, model, settings, scales, comparison, rivals, preparation }, onProgress, signal) {
  const env = estimateArguments(data, model, settings, comparison, { scales, rivals });
  const expression = estimateCall(settings);
  const main = await worker(0);
  await speak(main);
  const { jobs } = await prepareJobs(main, expression, env, rivals);
  const draws = new Array(jobs.length);
  const total = jobs.reduce((sum, size) => sum + size, 0);
  const count = Math.min(workerLimit(), jobs.length);
  let next = 0;
  let done = 0;
  let active = 0;
  let longest = 0;
  const busy = new Set();

  async function work(index) {
    let webR = main;
    if (index > 0) {
      webR = await worker(index);
      if (next >= jobs.length || signal.aborted) return;
      await prepareJobs(webR, expression, env, rivals);
    }
    active += 1;
    while (next < jobs.length && !signal.aborted) {
      const job = next;
      next += 1;
      const started = performance.now();
      draws[job] = await runJob(webR, job + 1);
      longest = Math.max(longest, performance.now() - started);
      done += jobs[job];
      onProgress(done, total, active);
    }
  }
  const helpers = Array.from({ length: Math.max(0, count - 1) }, async (_, k) => {
    busy.add(k + 1);
    // Pekerja tambahan boleh gagal dimulai, misalnya karena memori kurang.
    try { await work(k + 1); } catch (error) { console.warn('Pekerja tambahan tidak dipakai:', error); }
    busy.delete(k + 1);
  });
  await work(0);
  await Promise.race([Promise.all(helpers), delay(Math.max(MIN_GRACE, 4 * longest))]);
  busy.forEach(discard);
  if (signal.aborted) return null;
  for (let job = 0; job < jobs.length; job += 1) {
    // Pekerjaan milik pekerja yang gagal di tengah jalan dihitung ulang.
    draws[job] ??= await runJob(main, job + 1);
    await call(main, 'web_store(job, draws)', { job: job + 1, draws: draws[job].map((v) => v ?? NaN) });
  }
  await call(main, 'web_result()');
  return present(preparation);
}

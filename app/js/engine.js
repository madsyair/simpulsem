// Mesin statistik: R versi WebAssembly di beberapa pekerja. Tidak ada data
// yang keluar dari peramban.
import { ChannelType, WebR } from '../webr/webr.js';
import { currentLanguage } from './language.js';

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

// WebR tidak dapat mengubah larik kosong, jadi tanpa jawaban dikirim null.
const answerArguments = (answers) => {
  const texts = Object.keys(answers);
  return texts.length ? { texts, numbers: Object.values(answers) } : { texts: null, numbers: null };
};

/** @param {object} answers angka untuk jawaban teks, misalnya {STS: 1}; kosong untuk pengenalan otomatis */
export async function importCsv(bytes, answers = {}) {
  const webR = await worker(0);
  await speak(webR);
  await webR.FS.writeFile(DATA_FILE, bytes);
  const survey = await call(webR, `web_import("${DATA_FILE}", texts, numbers)`, answerArguments(answers));
  return { ...survey, data: columnsToData(survey) };
}

export async function loadExample() {
  const example = await call(await worker(0), 'web_example()');
  return { data: columnsToData(example), model: { constructs: example.constructs, paths: example.paths, interactions: [] } };
}

function estimateArguments(data, model, settings) {
  const items = model.constructs.flatMap((c) => c.indicators);
  return {
    values: items.flatMap((item) => data[item].map((v) => v ?? NaN)),
    items, links: model.constructs.flatMap((c) => c.components ?? c.indicators), higher: model.constructs.map((c) => Boolean(c.components)),
    terms: model.interactions.length ? model.interactions.flat() : null,
    names: model.constructs.map((c) => c.name),
    modes: model.constructs.map((c) => c.mode),
    sizes: model.constructs.map((c) => (c.components ?? c.indicators).length),
    from: model.paths.map((p) => p[0]),
    to: model.paths.map((p) => p[1]),
    ...settings,
  };
}

const estimateCall = (settings) => `web_estimate(values, items, links, names, modes, sizes, higher, from, to, terms,
  list(${Object.keys(settings).map((name) => `${name} = ${name}`).join(', ')}))`;

// Sampel yang dibuang berisi NA, yang tiba di sini sebagai null.
async function runChunk(webR, chunk, size) {
  const draws = await webR.evalR('web_chunk(chunk, size)', { env: { chunk, size } });
  try {
    return await draws.toArray();
  } finally {
    await webR.destroy(draws);
  }
}

/** Menyajikan hasil terakhir dalam bahasa yang sedang dipilih, tanpa menghitung ulang. */
export async function present({ codes, answers }) {
  const main = await worker(0);
  await speak(main);
  return call(main, 'web_present(codes, texts, numbers)', { codes, ...answerArguments(answers) });
}

/**
 * Menghitung model. Potongan bootstrap dibagi ke pekerja yang sedang luang;
 * hasilnya disusun menurut nomor potongan, jadi tidak bergantung pada
 * banyaknya pekerja.
 * @param {{data: object, model: object, settings: object, codes: string, answers: object}} request
 * @param {(done: number, total: number, workers: number) => void} onProgress
 * @param {AbortSignal} signal
 * @returns {Promise<object|null>} hasil, atau null bila dibatalkan
 */
export async function analyse({ data, model, settings, codes, answers }, onProgress, signal) {
  const env = estimateArguments(data, model, settings);
  const expression = estimateCall(settings);
  const main = await worker(0);
  await speak(main);
  const { chunks } = await call(main, expression, env);
  const draws = new Array(chunks.length);
  const total = chunks.reduce((sum, size) => sum + size, 0);
  const count = Math.min(workerLimit(), chunks.length);
  let next = 0;
  let done = 0;
  let active = 0;

  async function work(index) {
    let webR = main;
    if (index > 0) {
      webR = await worker(index);
      if (next >= chunks.length || signal.aborted) return;
      await call(webR, expression, env);
    }
    active += 1;
    while (next < chunks.length && !signal.aborted) {
      const chunk = next;
      next += 1;
      draws[chunk] = await runChunk(webR, chunk + 1, chunks[chunk]);
      done += chunks[chunk];
      onProgress(done, total, active);
    }
  }
  const helpers = Array.from({ length: Math.max(0, count - 1) }, (_, k) =>
    // Pekerja tambahan boleh gagal dimulai, misalnya karena memori kurang.
    work(k + 1).catch((error) => { console.warn('Pekerja tambahan tidak dipakai:', error); }));
  await work(0);
  await Promise.all(helpers);
  if (signal.aborted) return null;
  // Potongan milik pekerja yang gagal di tengah jalan dihitung ulang.
  for (let chunk = 0; chunk < chunks.length; chunk += 1) {
    draws[chunk] ??= await runChunk(main, chunk + 1, chunks[chunk]);
  }
  if (chunks.length) await call(main, 'web_result(draws, rows)', { draws: draws.flat().map((v) => v ?? NaN), rows: total });
  else await call(main, 'web_result()');
  return present({ codes, answers });
}

// Data project: isi asli file, keterangan kolom, dan langkah persiapannya.
// Isi asli tidak pernah diubah; semua perubahan menjadi langkah (ADR-009).
//
// Dataset: { source: { file, sheet }, columns: [{ id, name, type }],
// cells: { id: [nilai] }, line: [nomor baris di file] | null, steps: [langkah] }.
// Langkah: { id, tool, options, on, reason, late }; late berarti dibuat setelah
// hasil pernah dilihat.
import { parseCodes } from './data.js';
import { t } from './language.js';
import { answers } from './prepare/cells.js';
import { toolOf } from './prepare/registry.js';
import { replay } from './prepare/replay.js';
import { measureOf, roleOf, roleText, TYPES, typeText } from './prepare/table.js';

/** Sama dengan LIKERT_CODES di R/data.R (diuji). */
export const LIKERT = {
  'sangat tidak setuju': 1, 'tidak setuju': 2, netral: 3, 'ragu-ragu': 3, 'ragu ragu': 3, setuju: 4, 'sangat setuju': 5,
  'strongly disagree': 1, disagree: 2, neutral: 3, 'neither agree nor disagree': 3, agree: 4, 'strongly agree': 5,
};

const newStep = (tool, options, extra = {}) => ({ id: crypto.randomUUID(), tool, options, on: true, ...extra });

const texts = (values) => new Set(values.filter((v) => v !== null).map((v) => String(v).toLowerCase()));
/** Langkah pemberian angka untuk kolom teks tertentu. Yang dicatat hanya jawaban yang muncul, seperti tertulis di data. */
function answerStep(cells, ids, codes) {
  const written = new Map(ids.flatMap((id) => cells[id].filter((v) => v !== null).map((v) => [v.toLowerCase(), v])));
  const used = Object.entries(codes).filter(([text]) => written.has(text)).map(([text, code]) => [written.get(text), code]);
  return newStep('answers', { columns: ids, codes: Object.fromEntries(used) });
}

/** Dari hasil pembacaan file oleh engine. `coded` berisi nama kolom berjawaban Likert. */
export function datasetFromFile({ columns, line, coded }, source) {
  const withIds = columns.map((c, k) => ({ id: `c${k + 1}`, ...c }));
  const dataset = {
    source, columns: withIds.map(({ id, name, type, label, labels, missing, measure }) => ({ id, name, type, ...(label && { label }), ...(labels && { values: labels }), ...(missing && { missing }), ...(measure && { measure }) })),
    cells: Object.fromEntries(withIds.map(({ id, values }) => [id, values])), line: line ?? null, steps: [],
  };
  const likert = withIds.filter((c) => coded.includes(c.name)).map((c) => c.id);
  return likert.length ? { ...dataset, steps: [answerStep(dataset.cells, likert, LIKERT)] } : dataset;
}

/** Dari kolom yang sudah jadi: data contoh dan project format 1 sampai 3. */
export function datasetFromColumns(numbers, categories = {}, source = {}) {
  const columns = [...Object.entries(numbers).map(([name, values]) => ({ name, type: 'number', values })), ...Object.entries(categories).map(([name, values]) => ({ name, type: 'text', values }))];
  return datasetFromFile({ columns, coded: [] }, source);
}

export const emptyDataset = (names, count) => datasetFromColumns(Object.fromEntries(names.map((name) => [name, Array(count).fill(null)])));

/** Memberi angka pada jawaban teks di kolom mana pun yang semua jawabannya sudah punya angka. */
export function withAnswers(dataset, codes, known) {
  const { table } = replay(dataset, known);
  const lower = Object.fromEntries(Object.entries(codes).map(([text, code]) => [text.toLowerCase(), code]));
  const ids = table.columns.filter((c) => c.type === 'text' && table.cells[c.id].some((v) => v !== null) && answers.covers(table.cells[c.id], lower)).map((c) => c.id);
  return ids.length ? { ...dataset, steps: [...dataset.steps, answerStep(table.cells, ids, lower)] } : dataset;
}

const sameList = (a, b) => a.length === b.length && a.every((v, k) => v === b[k]);

/** Menambah langkah. Suntingan yang berurutan digabung supaya riwayatnya terbaca. */
export function addStep(dataset, tool, options, extra = {}) {
  const last = dataset.steps.at(-1);
  const joins = last && last.tool === tool && last.on !== false && Boolean(last.late) === Boolean(extra.late);
  const replaceLast = (merged) => ({ ...dataset, steps: [...dataset.steps.slice(0, -1), { ...last, options: merged }] });
  if (joins && tool === 'edit') {
    const key = ([row, id]) => `${row} ${id}`;
    return replaceLast({ cells: [...new Map([...last.options.cells, ...options.cells].map((cell) => [key(cell), cell])).values()] });
  }
  if (joins && tool === 'variable' && sameList(last.options.columns, options.columns)) return replaceLast({ ...options, changes: { ...last.options.changes, ...options.changes } });
  return { ...dataset, steps: [...dataset.steps, newStep(tool, options, extra)] };
}

/**
 * Responden dari file kedua ditambahkan sebelum langkah lain, sehingga semua
 * langkah, misalnya balik skor, juga berlaku untuk mereka. Jawaban Likert yang
 * belum muncul di file pertama ikut diberi angka.
 */
export function addRespondents(dataset, options, extra = {}) {
  const first = dataset.steps.findIndex((s) => s.tool !== 'append');
  const at = first < 0 ? dataset.steps.length : first;
  const steps = dataset.steps.map((step) => {
    if (step.tool !== 'answers') return step;
    const known = texts(Object.keys(step.options.codes));
    const fresh = new Map(step.options.columns.flatMap((id) => (options.cells[id] ?? []).filter((v) => v !== null && !known.has(String(v).toLowerCase())).map((v) => [String(v).toLowerCase(), v])));
    const codes = Object.fromEntries([...fresh].filter(([text]) => Object.hasOwn(LIKERT, text)).map(([text, v]) => [v, LIKERT[text]]));
    return Object.keys(codes).length ? { ...step, options: { ...step.options, codes: { ...step.options.codes, ...codes } } } : step;
  });
  return { ...dataset, steps: [...steps.slice(0, at), newStep('append', options, extra), ...steps.slice(at)] };
}

// ---- Data untuk model ----
const SHARED_COLUMNS = 3;
const MAX_GROUPS = 12;

const isNumberText = (v) => v.trim() !== '' && Number.isFinite(Number(v.replace(',', '.')));

/**
 * Kolom teks yang dapat menjadi kelompok. Aturannya sama dengan group_columns()
 * di R/data.R, kecuali kolom angka yang hanya salah ketik di beberapa sel.
 */
function textGroups(table) {
  const columns = table.columns.filter((c) => c.type !== 'number');
  const uses = new Map();
  const words = new Map(columns.map((c) => [c.id, texts(table.cells[c.id])]));
  for (const list of words.values()) for (const word of list) uses.set(word, (uses.get(word) ?? 0) + 1);
  return columns.filter((c) => {
    const values = table.cells[c.id];
    const filled = values.filter((v) => v !== null);
    const distinct = new Set(filled).size;
    if (distinct < 2 || distinct > MAX_GROUPS) return false;
    if (c.role) return c.role === 'group';
    if (roleOf(table, c) === 'identifier' || distinct === filled.length || filled.filter(isNumberText).length > filled.length / 2) return false;
    const answered = values.filter((v) => v === null || Object.hasOwn(LIKERT, v.toLowerCase()) || uses.get(v.toLowerCase()) >= SHARED_COLUMNS).length;
    return answered / values.length < 0.5;
  });
}

let last = {};
/**
 * Keadaan data setelah semua langkah: `table` lengkap, `raw` kolom angka untuk
 * model, `categories` kolom teks untuk kelompok, `closed` kolom angka yang tidak
 * ditawarkan sebagai indikator, `trail` jejak langkah, dan `failed`.
 */
export function derive({ dataset, codes }) {
  if (last.dataset === dataset && last.codes === codes) return last.result;
  const played = replay(dataset, parseCodes(codes));
  const { table } = played;
  const pick = (columns) => Object.fromEntries(columns.map((c) => [c.name, table.cells[c.id]]));
  const usable = table.columns.filter((c) => c.type === 'number' && ['indicator', 'group'].includes(roleOf(table, c)));
  const result = {
    ...played, raw: pick(usable), categories: pick(textGroups(table)),
    closed: new Set(usable.filter((c) => roleOf(table, c) === 'group').map((c) => c.name)),
  };
  last = { dataset, codes, result };
  return result;
}

/**
 * Nama baru untuk setiap nama lama setelah data berubah. `indicators` memuat
 * null bila kolomnya tidak dapat menjadi indikator lagi; `groups` mengikuti
 * kolom yang sama walau berupa teks. Kolom yang skornya dibalik digantikan
 * hasilnya, dan sebaliknya.
 */
export function renames(before, after) {
  const usable = (column) => column && Object.hasOwn(after.raw, column.name);
  const indicators = {};
  const groups = {};
  for (const old of before.table.columns) {
    const now = after.table.columns.find((c) => c.id === old.id);
    const other = usable(now) ? now : after.table.columns.find((c) => usable(c) && (c.from === old.id || c.id === old.from));
    indicators[old.name] = other?.name ?? null;
    groups[old.name] = now?.name ?? null;
  }
  return { indicators, groups };
}

// ---- Memeriksa isi file ----
const isText = (v) => typeof v === 'string';

const DESCRIBED = ['label', 'values', 'missing', 'measure'];
/** Keterangan kolom yang dibawa file SPSS ikut disimpan; yang bentuknya salah dibuang. */
const cleanColumn = ({ id, name, type, ...about }) => ({ id, name, type,
  ...Object.fromEntries(DESCRIBED.filter((key) => about[key] !== undefined && toolOf('variable').valid({ changes: { [key]: about[key] } })).map((key) => [key, about[key]])) });

/** Dataset bersih dari file project, atau null bila bentuknya salah. */
export function validDataset(stored) {
  const { columns, cells, steps, source, line } = stored ?? {};
  if (!Array.isArray(columns) || !columns.length || !Array.isArray(steps) || typeof cells !== 'object' || cells === null) return null;
  const size = cells[columns[0]?.id]?.length;
  const sound = columns.every((c) => isText(c?.id) && isText(c.name) && c.name && TYPES.includes(c.type) && Array.isArray(cells[c.id]) && cells[c.id].length === size
    && cells[c.id].every((v) => v === null || (c.type === 'number' ? Number.isFinite(v) : isText(v))));
  if (!sound || new Set(columns.map((c) => c.id)).size !== columns.length || new Set(columns.map((c) => c.name)).size !== columns.length) return null;
  const clean = [];
  for (const step of steps) {
    const tool = toolOf(step?.tool);
    if (!tool?.apply) return null;
    try {
      if (![...tool.uses(step.options), ...(tool.creates?.(step.options) ?? [])].every(isText) || tool.valid?.(step.options) === false) return null;
    } catch { return null; }
    clean.push({ id: isText(step.id) ? step.id : crypto.randomUUID(), tool: step.tool, options: step.options, on: step.on !== false, ...(isText(step.reason) && { reason: step.reason }), ...(step.late && { late: true }) });
  }
  return {
    source: { ...(isText(source?.file) && { file: source.file }), ...(isText(source?.sheet) && { sheet: source.sheet }) },
    columns: columns.map(cleanColumn), cells: Object.fromEntries(columns.map(({ id }) => [id, cells[id]])),
    line: Array.isArray(line) && line.length === size && line.every(Number.isInteger) ? line : null, steps: clean,
  };
}

// ---- Ringkasan dan unduhan ----
/** Yang berubah dari data asli, untuk riwayat dan laporan. */
export function summariseSteps({ trail }, dataset) {
  const removed = trail.filter(({ step }) => toolOf(step.tool).removes).map(({ step, before, after }) => ({ step, count: before.rows.length - after.rows.length }));
  // Suntingan pada responden yang sudah tidak ada tidak berpengaruh.
  const seen = ({ cells }, { rows }) => { const present = new Set(rows); return cells.filter(([row]) => present.has(row)); };
  const edits = trail.filter(({ step }) => step.tool === 'edit').reduce((sum, { options, before }) => sum + seen(options, before).length, 0);
  const emptied = trail.filter(({ step }) => step.tool === 'edit').reduce((sum, { options, before }) => sum + seen(options, before).filter(([, , value]) => value === null).length, 0);
  return { original: Object.values(dataset.cells)[0].length, removed, edits, emptied, late: trail.filter(({ step }) => step.late).length };
}

const bounds = (values) => values.reduce(([low, high], v) => (v === null ? [low, high] : [Math.min(low, v), Math.max(high, v)]), [Infinity, -Infinity]);

/** Codebook sebagai baris-baris: satu baris per kolom. Isi kolom identitas tidak dicantumkan. */
export function codebook(table) {
  const head = [t('Name', 'Nama'), 'Label', t('Type', 'Tipe'), t('Measurement level', 'Skala pengukuran'), t('Role', 'Peran'), t('Lowest answer', 'Jawaban terendah'), t('Highest answer', 'Jawaban tertinggi'),
    t('Value labels', 'Label nilai'), t('Missing value codes', 'Kode missing value'), t('Answered', 'Terisi'), t('Missing', 'Kosong'), t('Lowest in the data', 'Terendah di data'), t('Highest in the data', 'Tertinggi di data')];
  return [head, ...table.columns.map((c) => {
    const values = table.cells[c.id];
    const missing = values.filter((v) => v === null).length;
    const [low, high] = c.type === 'number' && roleOf(table, c) !== 'identifier' && missing < values.length ? bounds(values) : [null, null];
    return [c.name, c.label ?? null, typeText(c.type), measureOf(table, c), roleText(roleOf(table, c)), c.low ?? null, c.high ?? null, valuesText(c.values) || null, c.missing?.join('; ') || null, values.length - missing, missing, low, high];
  })];
}

export const tableRows = (table) => [table.columns.map((c) => c.name), ...table.rows.map((_, k) => table.columns.map((c) => table.cells[c.id][k]))];

/** "1 = Laki-laki; 2 = Perempuan" ke [[1, "Laki-laki"], [2, "Perempuan"]]. */
export function parseValues(text, type) {
  return text.split(';').filter((part) => part.trim()).map((part) => {
    const at = part.indexOf('=');
    const value = part.slice(0, at).trim();
    const label = part.slice(at + 1).trim();
    const number = Number(value.replace(',', '.'));
    if (at < 1 || !label || (type === 'number' && !Number.isFinite(number))) throw new Error(t('Write value labels as 1 = Male; 2 = Female.', 'Tulis label nilai seperti 1 = Laki-laki; 2 = Perempuan.'));
    return [type === 'number' ? number : value, label];
  });
}
export const valuesText = (values) => (values ?? []).map(([value, label]) => `${value} = ${label}`).join('; ');

/** CSV baku untuk file project dan R script: koma, desimal titik, kosong untuk missing value. */
export function plainCsv(rows) {
  const cell = (value) => (value === null ? '' : typeof value === 'number' ? String(value) : `"${value.replaceAll('"', '""')}"`);
  return `${rows.map((row) => row.map(cell).join(',')).join('\n')}\n`;
}

/** Kebalikan plainCsv(): baris-baris teks; sel kosong menjadi null. */
export function readPlainCsv(text) {
  const rows = [];
  let row = [];
  const pattern = /(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/y;
  while (pattern.lastIndex < text.length) {
    const found = pattern.exec(text);
    if (!found) return null;
    row.push(found[1] === undefined ? found[2] || null : found[1].replaceAll('""', '"'));
    if (found[3] !== ',') { rows.push(row); row = []; }
  }
  return rows;
}

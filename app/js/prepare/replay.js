// Data yang dipakai model = data asli ditambah semua langkah yang aktif,
// dijalankan berurutan. Hasil setiap langkah diingat, sehingga menambah satu
// langkah tidak mengulang langkah sebelumnya.
import { toolOf } from './registry.js';
import { aboutOf, columnOf, lockIdentities, roleOf, withCells } from './table.js';

const remembered = new WeakMap();
const memo = (key, tag, make) => {
  const known = remembered.get(key);
  if (known && known.tag.length === tag.length && known.tag.every((part, k) => part === tag[k])) return known.value;
  const value = make();
  remembered.set(key, { tag, value });
  return value;
};

const isActive = (step) => step.on !== false;
/** Kolom baru berisi jawaban yang dimasukkan, bukan hasil hitungan. */
const entersColumns = (key, options) => Boolean(toolOf(key).enters && toolOf(key).creates) && !options.derived;

/** Kode missing value setiap kolom menurut keterangan kolomnya yang terakhir. */
function columnCodes(columns, steps) {
  const codes = Object.fromEntries(columns.filter((c) => c.missing?.length).map((c) => [c.id, c.missing]));
  for (const { tool, options } of steps) {
    if (tool === 'variable' && options.changes.missing) for (const id of options.columns) codes[id] = options.changes.missing;
    options.about?.forEach((about, k) => { if (about.missing) codes[options.ids[k]] = about.missing; }); // kolom dari file kedua
  }
  return codes;
}

/** Kode umum berlaku untuk kolom dari file dan kolom yang diketik; kolom hasil hitungan hanya memakai kodenya sendiri. */
function blankCodes(table, ids, codes, own, typed) {
  const changes = {};
  for (const id of ids) {
    const all = [...(typed.has(id) ? codes : []), ...(own[id] ?? [])];
    if (all.length && columnOf(table, id)?.type === 'number' && table.cells[id].some((v) => all.includes(v))) changes[id] = table.cells[id].map((v) => (all.includes(v) ? null : v));
  }
  return Object.keys(changes).length ? withCells(table, changes) : table;
}

/** Kolom berisi jawaban yang dimasukkan: dari file, file kedua, atau ketikan. */
export const enteredColumns = ({ columns, steps }) => new Set([...columns.map((c) => c.id), ...steps.filter((s) => isActive(s) && entersColumns(s.tool, s.options)).flatMap((s) => s.options.ids)]);

/**
 * @param {{columns, cells, steps}} dataset
 * @param {number[]} codes kode missing value untuk semua kolom
 * @returns {{table, trail: Array<{step, options, before, after}>, failed: {index, message}|null}}
 *   options: pilihan langkah tanpa kolom yang sudah tidak ada, misalnya karena langkah pembuatnya dimatikan
 */
export function replay(dataset, codes = []) {
  const active = dataset.steps.filter(isActive);
  const own = columnCodes(dataset.columns, active);
  const codesKey = JSON.stringify([codes, own]);
  const typed = enteredColumns(dataset);
  let table = memo(dataset.cells, [dataset.columns, codesKey], () => {
    const size = Object.values(dataset.cells)[0].length;
    const start = { columns: dataset.columns, cells: dataset.cells, rows: Array.from({ length: size }, (_, k) => k + 1) };
    return lockIdentities(blankCodes(start, dataset.columns.map((c) => c.id), codes, own, typed));
  });
  const trail = [];
  for (const [index, step] of dataset.steps.entries()) {
    if (isActive(step)) {
      const before = table;
      const tool = toolOf(step.tool);
      const options = tool.only ? memo(step.options, [before.columns], () => tool.only(step.options, (id) => Boolean(columnOf(before, id)) || Boolean(tool.creates?.(step.options).includes(id)))) : step.options;
      if (tool.only && !tool.adds && !tool.uses(options).length) continue;
      try {
        table = memo(step, [before, codesKey, step.options], () => {
          const after = tool.apply(before, options);
          const changed = Object.keys(after.cells).filter((id) => after.cells[id] !== before.cells[id]);
          // Membuang responden menyalin semua kolom, tetapi tidak memasukkan nilai baru.
          return tool.effect === 'rows' ? after : lockIdentities(blankCodes(after, changed, codes, own, typed));
        });
      } catch (error) {
        return { table, trail, failed: { index, message: error.message } };
      }
      trail.push({ step, options, before, after: table });
    }
  }
  return { table, trail, failed: null };
}

/** Id kolom baru yang belum pernah dipakai, termasuk oleh langkah yang dimatikan. */
export function idMaker(dataset) {
  const used = [...dataset.columns.map((c) => c.id), ...dataset.steps.flatMap(({ tool, options }) => [...toolOf(tool).uses(options), ...(toolOf(tool).creates?.(options) ?? [])])];
  let last = used.reduce((most, id) => Math.max(most, Number(id.slice(1)) || 0), 0);
  return () => { last += 1; return `c${last}`; };
}

/** Nomor responden baru yang belum pernah dipakai. */
export function nextRow(dataset) {
  return dataset.steps.filter((s) => toolOf(s.tool).adds).flatMap((s) => s.options.rows).reduce((most, row) => Math.max(most, row), Object.values(dataset.cells)[0].length) + 1;
}

/** Semua kolom yang pernah ada dan berperan identitas pada kemunculan terakhirnya, beserta salinannya. */
export function identityColumns(dataset, codes) {
  const { table, trail } = replay(dataset, codes);
  const last = new Map();
  for (const state of [...trail.map(({ before }) => before), table]) for (const column of state.columns) last.set(column.id, { column, role: roleOf(state, column) });
  const hidden = new Set([...last].filter(([, { role }]) => role === 'identifier').map(([id]) => id));
  for (const [id, { column }] of last) if (!column.role && hidden.has(column.copies)) hidden.add(id);
  return hidden;
}

/**
 * Dataset untuk dibagikan: hanya langkah yang berlaku, tanpa kolom identitas,
 * dengan hasil akhir yang sama. Langkah yang bergantung pada kolom itu ditulis
 * ulang: penghapusan responden menjadi daftar nomor, dan kolom turunannya
 * menjadi kolom ketikan.
 * @param {Set<string>} [also] kolom lain yang juga harus dibuang
 */
export function withoutIdentities(dataset, codes, also = new Set()) {
  const hidden = new Set([...identityColumns(dataset, codes), ...also]);
  const steps = replay(dataset, codes).trail.flatMap(({ step: original, options, before, after }) => {
    const step = { ...original, options };
    const tool = toolOf(step.tool);
    if (![...tool.uses(options), ...(tool.creates?.(options) ?? [])].some((id) => hidden.has(id))) return [step];
    if (tool.only) {
      const rest = tool.only(options, (id) => !hidden.has(id));
      return tool.adds || tool.uses(rest).length ? [{ ...step, options: rest }] : [];
    }
    if (tool.effect === 'rows') {
      const kept = new Set(after.rows);
      const rows = before.rows.filter((row) => !kept.has(row));
      return rows.length ? [{ ...step, tool: 'dropRows', options: { rows } }] : [];
    }
    const made = tool.creates(options).filter((id) => !hidden.has(id)).map((id) => columnOf(after, id));
    if (!made.length) return [];
    const filled = made.flatMap((c) => after.cells[c.id].map((v, k) => [after.rows[k], c.id, v]).filter(([, , v]) => v !== null));
    return [
      { ...step, tool: 'addColumns', options: { ids: made.map((c) => c.id), names: made.map((c) => c.name), types: made.map((c) => c.type), about: made.map((c) => aboutOf({ ...c, labels: c.values })), derived: true } },
      ...(filled.length ? [{ ...step, id: `${step.id}-isi`, tool: 'edit', options: { cells: filled } }] : []),
      { ...step, id: `${step.id}-peran`, tool: 'variable', options: { columns: made.map((c) => c.id), changes: { role: made[0].role ?? (made[0].type === 'number' ? 'indicator' : 'unused') } } },
    ];
  });
  return { ...dataset, columns: dataset.columns.filter((c) => !hidden.has(c.id)), cells: Object.fromEntries(Object.entries(dataset.cells).filter(([id]) => !hidden.has(id))), steps };
}

/** File kedua yang dibaca kode R itu: { 'data-2.csv': tabel }. */
export const mergedFiles = (dataset, codes) => Object.assign({}, ...replay(dataset, codes).trail.map(({ step, options, before }) => toolOf(step.tool).files?.(options, before) ?? {}));

/** Kode R yang mengulang semua langkah dari data.csv. */
export function preparationCode(dataset, codes, quote, vector) {
  const { trail } = replay(dataset, codes);
  const own = columnCodes(dataset.columns, dataset.steps.filter(isActive));
  const typed = new Set([...dataset.columns.map((c) => c.id), ...trail.filter(({ step, options }) => entersColumns(step.tool, options)).flatMap(({ options }) => options.ids)]);
  const blank = (table, ids) => {
    const usable = ids.map((id) => columnOf(table, id)).filter((c) => c?.type === 'number');
    const general = usable.filter((c) => typed.has(c.id));
    const line = (values, list) => `data <- set_missing(data, ${vector(values)}, ${vector(list.map((c) => c.name))})`;
    return [...(codes.length && general.length ? [line(codes, general)] : []), ...usable.filter((c) => own[c.id]?.length).map((c) => line(own[c.id], [c]))];
  };
  const classes = dataset.columns.map((c) => (c.type === 'number' ? 'numeric' : 'character'));
  const start = { columns: dataset.columns };
  return [
    `data <- utils::read.csv("data.csv", check.names = FALSE, na.strings = "", encoding = "UTF-8",\n  blank.lines.skip = FALSE, colClasses = ${vector(classes)})`,
    ...(dataset.columns.length === 1 ? [`names(data) <- ${quote(dataset.columns[0].name)}`] : []),
    ...blank(start, dataset.columns.map((c) => c.id)),
    ...trail.flatMap(({ step, options, before, after }) => {
      const tool = toolOf(step.tool);
      const code = tool.rcode(options, before);
      const touched = tool.effect === 'rows' ? [] : Object.keys(after.cells).filter((id) => after.cells[id] !== before.cells[id]);
      return [...(code ? [code] : []), ...blank(after, touched)];
    }),
  ].join('\n');
}

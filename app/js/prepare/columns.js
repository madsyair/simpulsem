// Alat menu Siapkan data yang mengubah atau membuat kolom. Kolom asal tidak
// pernah ditimpa; hasilnya selalu kolom baru.
import { t } from '../language.js';
import { call, quote, vector } from './rcode.js';
import { appendColumns, checkName, columnOf, freeName, indicatorsOf, isNumber, MEASURES, measureText, names, parseCell, requireColumns, ROLES, roleOf, roleText, textOf, withColumns, trimEdges } from './table.js';

const STRAYS = 0.05;
const numeric = (table) => table.columns.filter((c) => c.type === 'number' && roleOf(table, c) !== 'identifier');
const nameField = (initial) => ({ key: 'name', type: 'text', label: t('Name of the new column', 'Nama kolom baru'), initial });
/** Kolom baru dari kolom asal, di urutan kolom paling belakang. */
const derived = (table, id, name, type, values, extra = {}) => ({ column: { id, name, type, ...extra }, values });

const ends = (values) => values.reduce(([a, b], v) => (v === null ? [a, b] : [Math.min(a, v), Math.max(b, v)]), [Infinity, -Infinity]);
/**
 * Batas skala kuesioner untuk kolom terpilih: yang sudah dicatat, atau tebakan
 * dari jawabannya. Kolom berskala lain, misalnya umur, diabaikan. Pengguna yang memutuskan.
 */
export function guessScale(table, ids) {
  const recorded = ids.map((id) => columnOf(table, id)).find((c) => Number.isFinite(c?.low) && Number.isFinite(c.high));
  if (recorded) return { low: recorded.low, high: recorded.high };
  const ranges = ids.map((id) => ends(table.cells[id])).filter(([low, high]) => low >= 0 && high <= 10);
  if (!ranges.length) return {};
  const high = Math.max(...ranges.map(([, top]) => top));
  return { low: ranges.some(([bottom]) => bottom === 0) ? 0 : 1, high: [4, 5, 7, 10].find((top) => top >= high) };
}

export const properties = {
  key: 'properties', group: 'columns', effect: 'meta', alias: 'variable',
  title: () => t('Describe several columns at once', 'Beri keterangan beberapa kolom'),
  hint: () => t('Only what you fill in is changed.', 'Hanya yang diisi yang diubah.'),
  fields(table) {
    const keep = t('Leave as is', 'Biarkan');
    const questions = indicatorsOf(table).map((c) => c.id);
    const { low, high } = guessScale(table, questions);
    // Sedikit nilai di luar skala berarti salah ketik; kolom berskala lain, misalnya umur, tidak dicentang.
    const fits = (id) => table.cells[id].filter((v) => v !== null && !(v >= low && v <= high)).length <= STRAYS * table.rows.length;
    return [
      { key: 'columns', type: 'columns', label: t('Columns', 'Kolom'), columns: table.columns, initial: questions.filter(fits) },
      { key: 'low', type: 'number', label: t('Lowest possible answer', 'Jawaban terendah yang mungkin'), optional: true, initial: ({ columns }) => guessScale(table, columns).low },
      { key: 'high', type: 'number', label: t('Highest possible answer', 'Jawaban tertinggi yang mungkin'), optional: true, initial: ({ columns }) => guessScale(table, columns).high },
      { key: 'role', type: 'choice', label: t('Role', 'Peran'), options: { '': keep, ...Object.fromEntries(ROLES.map((r) => [r, roleText(r)])) } },
      { key: 'measure', type: 'choice', label: t('Measurement level', 'Skala pengukuran'), options: { '': keep, ...Object.fromEntries(MEASURES.map((m) => [m, measureText(m)])) } },
    ];
  },
  build({ columns, low, high, role, measure }) {
    const changes = { ...(low !== null && { low }), ...(high !== null && { high }), ...(role && { role }), ...(measure && { measure }) };
    if (!Object.keys(changes).length) throw new Error(t('Fill in at least one property.', 'Isi paling sedikit satu keterangan.'));
    return { columns, changes };
  },
};

/** Mengubah urutan kolom. `before` adalah kolom-kolom yang seharusnya sesudahnya, sehingga tetap berlaku bila salah satunya hilang. */
export const move = {
  key: 'move', group: 'columns', effect: 'columns',
  title: () => t('Move a column', 'Pindahkan kolom'),
  hint: () => t('The order changes in the table and in downloads. In the data table you can also drag the column heading.', 'Urutannya berubah di tabel dan unduhan. Di Isi data, judul kolom juga dapat di-drag.'),
  fields: (table) => [
    { key: 'column', type: 'column', label: t('Column', 'Kolom'), columns: table.columns },
    { key: 'place', type: 'choice', label: t('Place it', 'Letakkan'), options: { first: t('at the beginning', 'di paling depan'), ...Object.fromEntries(table.columns.map((c) => [c.id, t(`after ${c.name}`, `setelah ${c.name}`)])) } },
  ],
  build({ column, place }, table) {
    if (column === place) throw new Error(t('Choose another place.', 'Pilih tempat lain.'));
    const rest = table.columns.filter((c) => c.id !== column).map((c) => c.id);
    const before = rest.slice(rest.indexOf(place) + 1);
    if ([...rest.slice(0, rest.indexOf(place) + 1), column, ...before].every((id, k) => id === table.columns[k].id)) throw new Error(t('The column is already there. Choose another place.', 'Kolomnya sudah di tempat itu. Pilih tempat lain.'));
    return { column, before };
  },
  uses: ({ column }) => (column === null ? [] : [column]),
  only: (options, keep) => ({ ...options, before: options.before.filter(keep), ...(!keep(options.column) && { column: null }) }),
  valid: ({ column, before }) => typeof column === 'string' && Array.isArray(before) && before.every((id) => typeof id === 'string'),
  apply(table, { column, before }) {
    requireColumns(table, [column]);
    const rest = table.columns.filter((c) => c.id !== column);
    const next = before.find((id) => rest.some((c) => c.id === id));
    const at = next === undefined ? rest.length : rest.findIndex((c) => c.id === next);
    return { ...table, columns: [...rest.slice(0, at), columnOf(table, column), ...rest.slice(at)] };
  },
  sentence({ column, before }, table) {
    const next = before.find((id) => id !== column && columnOf(table, id));
    return next ? t(`${names(table, [column])} moved before ${names(table, [next])}`, `${names(table, [column])} dipindahkan ke depan ${names(table, [next])}`) : t(`${names(table, [column])} moved to the end`, `${names(table, [column])} dipindahkan ke paling belakang`);
  },
  rcode({ column, before }, table) {
    const next = before.find((id) => columnOf(table, id));
    return call('move_column', quote(columnOf(table, column).name), ...(next ? [quote(columnOf(table, next).name)] : []));
  },
};

export const reverse = {
  key: 'reverse', group: 'columns', effect: 'columns',
  title: () => t('Reverse scores', 'Balik skor (reverse-code)'),
  hint: () => t('For negatively worded questions: on a 1 to 5 scale, 1 becomes 5 and 2 becomes 4. Use the scale printed in the questionnaire, not the answers that happen to appear.',
    'Untuk pertanyaan bernada negatif: pada skala 1 sampai 5, 1 menjadi 5 dan 2 menjadi 4. Pakai skala yang tertulis di kuesioner, bukan jawaban yang kebetulan muncul.'),
  fields(table) {
    const scale = ({ columns }) => guessScale(table, columns.length ? columns : indicatorsOf(table).map((c) => c.id));
    return [
      { key: 'columns', type: 'columns', label: t('Questions to reverse', 'Pertanyaan yang dibalik'), columns: indicatorsOf(table), initial: [] },
      { key: 'low', type: 'number', label: t('Lowest answer in the questionnaire', 'Jawaban terendah di kuesioner'), initial: (values) => scale(values).low },
      { key: 'high', type: 'number', label: t('Highest answer in the questionnaire', 'Jawaban tertinggi di kuesioner'), initial: (values) => scale(values).high },
    ];
  },
  build({ columns, low, high }, table, newId) {
    if (!(low < high)) throw new Error(t('The lowest value must be smaller than the highest.', 'Nilai terendah harus lebih kecil daripada yang tertinggi.'));
    const twice = columns.map((id) => columnOf(table, id)).find((c) => c.from);
    if (twice) throw new Error(t(`"${twice.name}" is already a reversed column. Reversing it again would bring back the original scores.`, `"${twice.name}" sudah merupakan hasil balik skor. Dibalik lagi berarti kembali ke skor asalnya.`));
    return { columns, low, high, ids: columns.map(newId), names: columns.map((id) => freeName(table, `${columnOf(table, id).name}_r`)) };
  },
  uses: ({ columns }) => columns, creates: ({ ids }) => ids,
  apply(table, { columns, low, high, ids, names: titles }) {
    requireColumns(table, columns, isNumber);
    const added = columns.map((id, j) => {
      const source = columnOf(table, id);
      const values = table.cells[id].map((v, k) => {
        if (v === null) return null;
        if (!(v >= low && v <= high)) throw new Error(t(`${source.name}: respondent ${table.rows[k]} has ${v}, outside the scale ${low} to ${high}. Fix it first.`, `${source.name}: responden ${table.rows[k]} berisi ${v}, di luar skala ${low} sampai ${high}. Perbaiki dulu.`));
        return low + high - v;
      });
      const { role, missing, ...kept } = source;
      return derived(table, ids[j], titles[j], 'number', values, { ...kept, id: ids[j], name: titles[j], low, high, from: id, ...(source.values && { values: source.values.map(([v, text]) => [low + high - v, text]) }) });
    });
    // Di model, kolom asal digantikan hasilnya; keduanya tidak boleh dipakai bersama.
    return withColumns(appendColumns(table, added), (c) => (columns.includes(c.id) ? { ...c, role: 'unused' } : c));
  },
  sentence: ({ columns, low, high, names: titles }, table) => t(`Scores reversed on the scale ${low} to ${high}: ${names(table, columns)} → ${titles.join(', ')}`, `Skor dibalik pada skala ${low} sampai ${high}: ${names(table, columns)} → ${titles.join(', ')}`),
  rcode: ({ columns, low, high, names: titles }, table) => call('reverse_score', vector(columns.map((id) => columnOf(table, id).name)), vector([low]), vector([high]), vector(titles)),
};

const distinct = (values) => [...new Set(values.filter((v) => v !== null))].sort((a, b) => (typeof a === 'number' ? a - b : a.localeCompare(b)));
const MOST_VALUES = 60;

export const recode = {
  key: 'recode', group: 'columns', effect: 'columns',
  title: () => t('Change codes (recode)', 'Ubah kode (recode)'),
  hint: () => t('Give several values the same new value to combine them. Type NA to make a value missing.', 'Beri nilai baru yang sama untuk menggabungkan beberapa nilai. Ketik NA untuk menjadikannya missing value.'),
  fields: (table) => [
    { key: 'column', type: 'column', label: t('Column', 'Kolom'), columns: table.columns.filter((c) => roleOf(table, c) !== 'identifier') },
    { key: 'map', type: 'map', label: t('New value (leave as is to keep)', 'Nilai baru (biarkan bila tetap)'), of: 'column', values: (id) => distinct(table.cells[id]).slice(0, MOST_VALUES) },
    nameField(({ column }) => freeName(table, `${columnOf(table, column).name}_new`)),
  ],
  build({ column, map, name }, table, newId) {
    const source = columnOf(table, column);
    const pairs = map.filter(([from, to]) => String(textOf(from)) !== to).map(([from, to]) => [from, parseCell(to, 'text').value]);
    if (!pairs.length) throw new Error(t('Change at least one value.', 'Ubah paling sedikit satu nilai.'));
    const changed = new Map(pairs);
    const results = distinct(table.cells[column]).map((v) => (changed.has(v) ? changed.get(v) : v)).filter((v) => v !== null);
    const type = results.length && results.every((v) => parseCell(v, 'number')?.value !== undefined) ? 'number' : 'text';
    return { column, from: pairs.map(([from]) => from), to: pairs.map(([, to]) => (to === null ? null : type === 'number' ? parseCell(to, 'number').value : to)), type, ids: [newId(source.id)], names: [checkName(table, name)] };
  },
  uses: ({ column }) => [column], creates: ({ ids }) => ids,
  apply(table, { column, from, to, type, ids, names: titles }) {
    requireColumns(table, [column], (kind) => isNumber(kind) === (typeof from[0] === 'number'));
    const map = new Map(from.map((v, k) => [v, to[k]]));
    const values = table.cells[column].map((v, k) => {
      const next = map.has(v) ? map.get(v) : v;
      if (type === 'text') return next === null ? null : textOf(next); // apa adanya, seperti di R
      const parsed = parseCell(next, type);
      if (!parsed) throw new Error(t(`Respondent ${table.rows[k]} has "${next}", which has no new value yet.`, `Responden ${table.rows[k]} berisi "${next}", yang belum punya nilai baru.`));
      return parsed.value;
    });
    return appendColumns(table, [derived(table, ids[0], titles[0], type, values, { copies: column })]);
  },
  sentence: ({ column, from, to, names: titles }, table, isPrivate) => t(`${names(table, [column])} recoded into ${titles[0]}: `, `${names(table, [column])} diubah kodenya menjadi ${titles[0]}: `) + (isPrivate(column) ? '…' : from.map((v, k) => `${v} → ${to[k] ?? t('blank', 'kosong')}`).join(', ')),
  rcode: ({ column, from, to, type, names: titles }, table) => call('recode_values', quote(columnOf(table, column).name), vector(from), vector(to), quote(type), quote(titles[0])),
};

export const cut = {
  key: 'cut', group: 'columns', effect: 'columns',
  title: () => t('Make groups from numbers', 'Buat kelompok dari angka'),
  hint: () => t('Example: limits 25; 40 and names Young; Middle; Older. A value equal to a limit belongs to the lower group. To combine text categories, use Change codes.',
    'Contoh: batas 25; 40 dan nama Muda; Madya; Lanjut. Nilai yang sama dengan batas masuk ke kelompok di bawahnya. Untuk menggabungkan kategori teks, pakai Ubah kode.'),
  fields: (table) => [
    { key: 'column', type: 'column', label: t('Column', 'Kolom'), columns: numeric(table) },
    { key: 'breaks', type: 'text', label: t('Limits, from low to high', 'Batas, dari rendah ke tinggi') },
    { key: 'labels', type: 'text', label: t('Group names, one more than the limits', 'Nama kelompok, satu lebih banyak daripada batas') },
    nameField(({ column }) => freeName(table, `${columnOf(table, column).name}_${t('group', 'kelompok')}`)),
  ],
  build({ column, breaks, labels, name }, table, newId) {
    const limits = breaks.split(';').map((text) => parseCell(text, 'number')?.value);
    const titles = labels.split(';').map((text) => text.trim());
    if (limits.some((v) => !Number.isFinite(v)) || limits.some((v, k) => k && v <= limits[k - 1])) throw new Error(t('Enter the limits as increasing numbers separated by ;', 'Isi batas sebagai angka yang makin besar, dipisahkan ;'));
    if (titles.length !== limits.length + 1 || titles.some((v) => !v) || new Set(titles).size !== titles.length) throw new Error(t(`Enter ${limits.length + 1} different group names separated by ;`, `Isi ${limits.length + 1} nama kelompok yang berbeda, dipisahkan ;`));
    return { column, breaks: limits, labels: titles, ids: [newId(column)], names: [checkName(table, name)] };
  },
  uses: ({ column }) => [column], creates: ({ ids }) => ids,
  apply(table, { column, breaks, labels, ids, names: titles }) {
    requireColumns(table, [column], isNumber);
    const place = (v) => { const k = breaks.findIndex((limit) => v <= limit); return labels[k < 0 ? breaks.length : k]; };
    return appendColumns(table, [derived(table, ids[0], titles[0], 'text', table.cells[column].map((v) => (v === null ? null : place(v))), { role: 'group' })]);
  },
  sentence: ({ column, breaks, labels, names: titles }, table) => t(`${titles[0]} made from ${names(table, [column])}: ${labels.join(', ')} (limits ${breaks.join('; ')})`, `${titles[0]} dibuat dari ${names(table, [column])}: ${labels.join(', ')} (batas ${breaks.join('; ')})`),
  rcode: ({ column, breaks, labels, names: titles }, table) => call('cut_groups', quote(columnOf(table, column).name), vector(breaks), vector(labels), quote(titles[0])),
};

const KINDS = {
  mean: (row) => row.reduce((a, b) => a + b, 0) / row.length, sum: (row) => row.reduce((a, b) => a + b, 0),
  difference: (row) => row.slice(1).reduce((a, b) => a - b, row[0]), log: ([v]) => (v > 0 ? Number(Math.log(v).toPrecision(12)) : null),
};
const kindText = () => ({ mean: t('Mean', 'Rata-rata'), sum: t('Sum', 'Jumlah'), difference: t('First minus the others', 'Kolom pertama dikurangi yang lain'), log: t('Natural logarithm of one column', 'Logaritma natural satu kolom') });

export const compute = {
  key: 'compute', group: 'columns', effect: 'columns',
  title: () => t('Calculate a new column', 'Hitung kolom baru'),
  hint: () => t('The result is blank when one of the values is blank, or for the logarithm of 0 or less. PLS-SEM makes its own construct scores, so you do not need averages of indicators for it.',
    'Hasilnya kosong bila salah satu nilainya kosong, atau untuk logaritma dari 0 ke bawah. PLS-SEM membuat skor konstruknya sendiri, jadi rata-rata indikator tidak diperlukan.'),
  fields: (table) => [
    { key: 'kind', type: 'choice', label: t('Calculation', 'Perhitungan'), options: kindText() },
    { key: 'columns', type: 'columns', label: t('Columns', 'Kolom'), columns: numeric(table), initial: [] },
    nameField(({ kind }) => freeName(table, { mean: t('Mean', 'Rata-rata'), sum: t('Sum', 'Jumlah'), difference: t('Difference', 'Selisih'), log: 'Log' }[kind])),
  ],
  build({ kind, columns, name }, table, newId) {
    if (kind === 'log' ? columns.length !== 1 : columns.length < 2) throw new Error(kind === 'log' ? t('Tick exactly one column.', 'Centang tepat satu kolom.') : t('Tick at least two columns.', 'Centang paling sedikit dua kolom.'));
    return { kind, columns, ids: [newId(columns[0])], names: [checkName(table, name)] };
  },
  uses: ({ columns }) => columns, creates: ({ ids }) => ids,
  apply(table, { kind, columns, ids, names: titles }) {
    requireColumns(table, columns, isNumber);
    const values = table.rows.map((_, k) => { const row = columns.map((id) => table.cells[id][k]); return row.includes(null) ? null : KINDS[kind](row); });
    return appendColumns(table, [derived(table, ids[0], titles[0], 'number', values)]);
  },
  sentence: ({ kind, columns, names: titles }, table) => `${titles[0]} = ${kindText()[kind].toLowerCase()}: ${names(table, columns)}`,
  rcode: ({ kind, columns, names: titles }, table) => call('compute_column', quote(kind), vector(columns.map((id) => columnOf(table, id).name)), quote(titles[0])),
};

const MOST_CHOICES = 30;
const pieces = (value, separator) => value.split(separator).map(trimEdges).filter(Boolean);

export const split = {
  key: 'split', group: 'columns', effect: 'columns',
  title: () => t('Split multiple-choice answers', 'Pisahkan jawaban pilihan ganda'),
  hint: () => t('For questions where respondents could tick several answers. Every choice becomes a column: 1 if chosen, 0 if not.', 'Untuk pertanyaan yang jawabannya boleh lebih dari satu. Setiap pilihan menjadi kolom: 1 bila dipilih, 0 bila tidak.'),
  fields: (table) => [
    { key: 'column', type: 'column', label: t('Column', 'Kolom'), columns: table.columns.filter((c) => c.type === 'text' && roleOf(table, c) !== 'identifier') },
    { key: 'separator', type: 'text', label: t('Choices are separated by', 'Pilihan dipisahkan oleh'), initial: ',' },
  ],
  build({ column, separator }, table, newId) {
    if (!separator) throw new Error(t('Enter the separator, e.g. a comma.', 'Isi pemisahnya, misalnya koma.'));
    const choices = [...new Set(table.cells[column].filter((v) => v !== null).flatMap((v) => pieces(v, separator)))];
    if (choices.length > MOST_CHOICES) throw new Error(t(`This gives ${choices.length} different choices; at most ${MOST_CHOICES} are allowed. Check the separator.`, `Ada ${choices.length} pilihan berbeda; paling banyak ${MOST_CHOICES}. Periksa pemisahnya.`));
    return { column, separator, choices, ids: choices.map(() => newId(column)), names: choices.map((choice) => checkName(table, `${columnOf(table, column).name}: ${choice}`)) };
  },
  uses: ({ column }) => [column], creates: ({ ids }) => ids,
  apply(table, { column, separator, choices, ids, names: titles }) {
    requireColumns(table, [column], (type) => !isNumber(type));
    const chosen = table.cells[column].map((v) => (v === null ? null : pieces(v, separator)));
    return appendColumns(table, choices.map((choice, j) => derived(table, ids[j], titles[j], 'number', chosen.map((list) => (list === null ? null : Number(list.includes(choice)))), { copies: column })));
  },
  sentence({ column, choices }, table, isPrivate) {
    const list = isPrivate(column) ? '…' : choices.join(', ');
    return t(`${names(table, [column])} split into ${choices.length} columns: ${list}`, `${names(table, [column])} dipisahkan menjadi ${choices.length} kolom: ${list}`);
  },
  rcode: ({ column, separator, choices, names: titles }, table) => call('split_choices', quote(columnOf(table, column).name), quote(separator), vector(choices), vector(titles)),
};

// Alat menu Siapkan data yang membuang responden. Semuanya meminta alasan,
// karena pilihan responden dapat mengubah kesimpulan.
import { t } from '../language.js';
import { call, quote, vector } from './rcode.js';
import { columnOf, indicatorsOf, isNumber, keepRows, names, parseCell, requireColumns, roleOf, typeHint } from './table.js';

const OPERATORS = {
  '==': (v, [x]) => v === x, '!=': (v, [x]) => v !== x, '<': (v, [x]) => v < x, '<=': (v, [x]) => v <= x,
  '>': (v, [x]) => v > x, '>=': (v, [x]) => v >= x, in: (v, list) => list.includes(v), filled: () => true,
};
const NUMERIC_ONLY = ['<', '<=', '>', '>='];
const operatorText = () => ({
  '==': t('is', 'sama dengan'), '!=': t('is not', 'tidak sama dengan'), in: t('is one of', 'salah satu dari'), filled: t('is filled in', 'terisi'),
  '<': t('is less than', 'kurang dari'), '<=': t('is at most', 'paling banyak'), '>': t('is more than', 'lebih dari'), '>=': t('is at least', 'paling sedikit'),
});

export const filter = {
  key: 'filter', group: 'rows', effect: 'rows', removes: true,
  title: () => t('Keep only some respondents', 'Saring responden'),
  hint: () => t('Respondents that do not meet the condition, or left it blank, are removed.', 'Responden yang tidak memenuhi syarat, atau mengosongkannya, dihapus.'),
  fields: (table) => [
    { key: 'column', type: 'column', label: t('Keep respondents whose', 'Pertahankan responden yang'), columns: table.columns },
    { key: 'operator', type: 'choice', label: t('Condition', 'Syarat'), options: operatorText() },
    { key: 'values', type: 'text', label: t('Value (separate several with ;)', 'Nilai (pisahkan dengan ; bila beberapa)'), when: ({ operator }) => operator !== 'filled' },
  ],
  build({ column, operator, values }, table) {
    const { type, name } = columnOf(table, column);
    if (operator === 'filled') return { column, operator, values: [] };
    if (NUMERIC_ONLY.includes(operator) && type !== 'number') throw new Error(t(`"${name}" is not a number column, so its values cannot be compared this way.`, `"${name}" bukan kolom angka, jadi nilainya tidak dapat dibandingkan seperti itu.`));
    const parsed = values.split(operator === 'in' ? ';' : '\n').map((text) => parseCell(text, type));
    if (parsed.some((p) => !p || p.value === null)) throw new Error(t(`Enter ${typeHint(type)}.`, `Isi ${typeHint(type)}.`));
    // Huruf besar dan kecil tidak dipersoalkan saat mengetik; yang dipakai adalah tulisan di data.
    const written = new Set(table.cells[column]);
    const actual = parsed.map(({ value }) => (type !== 'text' || written.has(value) ? value : [...written].find((v) => v?.toLowerCase() === value.toLowerCase()) ?? value));
    const unknown = type === 'text' && actual.find((value) => !written.has(value));
    if (unknown) throw new Error(t(`No respondent has "${unknown}" in ${name}.`, `Tidak ada responden yang berisi "${unknown}" di ${name}.`));
    return { column, operator, values: actual };
  },
  uses: ({ column }) => [column],
  apply(table, { column, operator, values }) {
    const numbers = NUMERIC_ONLY.includes(operator) || typeof values[0] === 'number';
    requireColumns(table, [column], (type) => !values.length || isNumber(type) === numbers);
    return keepRows(table, (k) => { const v = table.cells[column][k]; return v !== null && OPERATORS[operator](v, values); });
  },
  sentence: ({ column, operator, values }, table, isPrivate) => t(`Kept only respondents whose ${names(table, [column])} ${operatorText()[operator]} ${isPrivate(column) ? '…' : values.join('; ')}`.trim(),
    `Hanya responden yang ${names(table, [column])}-nya ${operatorText()[operator]} ${isPrivate(column) ? '…' : values.join('; ')}`.trim()),
  rcode: ({ column, operator, values }, table) => call('keep_rows', quote(columnOf(table, column).name), quote(operator), ...(values.length ? [vector(values)] : [])),
};

export const sparse = {
  key: 'sparse', group: 'rows', effect: 'rows', removes: true,
  title: () => t('Remove respondents with many missing values', 'Hapus responden yang banyak kosong'),
  hint: () => t('The share is counted over the ticked columns only.', 'Persentasenya dihitung dari kolom yang dicentang saja.'),
  fields: (table) => [
    { key: 'columns', type: 'columns', label: t('Columns', 'Kolom'), columns: table.columns, initial: indicatorsOf(table).map((c) => c.id) },
    { key: 'limit', type: 'number', label: t('Remove when more than this percentage is missing', 'Hapus bila yang kosong lebih dari sekian persen'), initial: 50 },
  ],
  build({ columns, limit }) {
    if (!(limit >= 0 && limit < 100)) throw new Error(t('Enter a percentage from 0 to 99.', 'Isi persentase dari 0 sampai 99.'));
    return { columns, limit };
  },
  uses: ({ columns }) => columns,
  apply(table, { columns, limit }) {
    requireColumns(table, columns);
    return keepRows(table, (k) => columns.filter((id) => table.cells[id][k] === null).length * 100 <= limit * columns.length);
  },
  sentence: ({ columns, limit }) => t(`Removed respondents with more than ${limit}% missing in ${columns.length} columns`, `Responden dengan lebih dari ${limit}% kosong di ${columns.length} kolom dihapus`),
  rcode: ({ columns, limit }, table) => call('drop_sparse', vector(columns.map((id) => columnOf(table, id).name)), vector([limit])),
};

/** Posisi responden yang jawabannya sama dengan responden sebelumnya; pasangannya ikut disebut. */
export function repeats(table, columns) {
  const seen = new Map();
  const found = [];
  table.rows.forEach((row, k) => {
    const answer = columns.map((id) => table.cells[id][k]);
    if (answer.every((v) => v === null)) return;
    const key = JSON.stringify(answer);
    if (seen.has(key)) found.push({ position: k, row, same: seen.get(key) }); else seen.set(key, row);
  });
  return found;
}

export const duplicates = {
  key: 'duplicates', group: 'rows', effect: 'rows', removes: true,
  title: () => t('Remove duplicate respondents', 'Hapus responden ganda'),
  hint: () => t('The first respondent is kept; later ones with the same answers in all ticked columns are removed.', 'Responden pertama dipertahankan; yang berikutnya dengan isi sama di semua kolom tercentang dihapus.'),
  fields(table) {
    const identity = table.columns.filter((c) => roleOf(table, c) === 'identifier');
    return [{ key: 'columns', type: 'columns', label: t('Same in all of these columns', 'Sama di semua kolom ini'), columns: table.columns, initial: (identity.length ? identity : indicatorsOf(table)).map((c) => c.id) }];
  },
  build: ({ columns }) => ({ columns }),
  uses: ({ columns }) => columns,
  apply(table, { columns }) {
    requireColumns(table, columns);
    const gone = new Set(repeats(table, columns).map(({ position }) => position));
    return keepRows(table, (k) => !gone.has(k));
  },
  sentence: ({ columns }, table) => t(`Removed respondents that repeat an earlier one in ${columns.length > 4 ? `${columns.length} columns` : names(table, columns)}`, `Responden yang sama dengan responden sebelumnya di ${columns.length > 4 ? `${columns.length} kolom` : names(table, columns)} dihapus`),
  rcode: ({ columns }, table) => call('drop_duplicates', vector(columns.map((id) => columnOf(table, id).name))),
};

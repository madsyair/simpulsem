// Alat dasar: dibuat oleh editor, bukan dipilih dari menu.
import { plural, t } from '../language.js';
import { call, quote, vector } from './rcode.js';
import { aboutIs, appendColumns, checkName, columnOf, keepRows, MEASURES, measureText, names, parseCell, requireColumns, ROLES, roleText, typeHint, TYPES, typeText, withCells, withColumns } from './table.js';

/** Angka per jawaban tanpa membedakan huruf besar dan kecil. */
const lower = (codes) => Object.fromEntries(Object.entries(codes).map(([text, code]) => [text.toLowerCase(), code]));

/** Angka untuk jawaban teks: {"Setuju": 4}. Hanya kolom yang semua jawabannya punya angka yang diubah. */
export const answers = {
  key: 'answers', effect: 'cells', enters: true,
  valid: ({ codes }) => typeof codes === 'object' && codes !== null && Object.values(codes).every(Number.isFinite),
  uses: ({ columns }) => columns,
  only: (options, keep) => ({ ...options, columns: options.columns.filter(keep) }),
  covers(values, codes) { const known = lower(codes); return values.every((v) => v === null || Object.hasOwn(known, String(v).toLowerCase())); },
  apply(table, { columns, codes }) {
    requireColumns(table, columns);
    const known = lower(codes);
    const changed = withCells(table, Object.fromEntries(columns.map((id) => [id, table.cells[id].map((v, k) => {
      if (v === null) return null;
      const code = known[String(v).toLowerCase()];
      if (code === undefined) throw new Error(t(`Respondent ${table.rows[k]}: the answer "${v}" has no number.`, `Responden ${table.rows[k]}: jawaban "${v}" belum punya angka.`));
      return code;
    })])));
    return withColumns(changed, (c) => (columns.includes(c.id) ? { ...c, type: 'number' } : c));
  },
  sentence({ columns, codes }, _, isPrivate) {
    const pairs = columns.some(isPrivate) ? '…' : Object.entries(codes).map(([text, code]) => `${text} = ${code}`).join(', ');
    return t(`Text answers given numbers in ${plural(columns.length, 'column')}: ${pairs}`, `Jawaban teks diberi angka di ${columns.length} kolom: ${pairs}`);
  },
  rcode: ({ columns, codes }, table) => call('code_text', vector(columns.map((id) => columnOf(table, id).name)), `c(${Object.entries(codes).map(([text, code]) => `${quote(text)} = ${vector([code])}`).join(', ')})`),
};

const SHOWN_EDITS = 5;
/** Mengubah isi sel: cells = [[nomor responden, id kolom, nilai baru]]. */
export const edit = {
  key: 'edit', effect: 'cells', enters: true, rows: ({ cells }) => cells.map(([row]) => row),
  uses: ({ cells }) => [...new Set(cells.map(([, id]) => id))],
  only: (options, keep) => ({ ...options, cells: options.cells.filter(([, id]) => keep(id)) }),
  apply(table, { cells }) {
    requireColumns(table, edit.uses({ cells }));
    const position = new Map(table.rows.map((row, k) => [row, k]));
    const changed = {};
    for (const [row, id, value] of cells) {
      changed[id] ??= [...table.cells[id]];
      if (position.has(row)) { // responden yang sudah dihapus dilewati
        const parsed = parseCell(value, columnOf(table, id).type);
        if (!parsed) throw new Error(t(`Respondent ${row}, ${columnOf(table, id).name}: "${value}" is not ${typeHint(columnOf(table, id).type)}.`, `Responden ${row}, ${columnOf(table, id).name}: "${value}" bukan ${typeHint(columnOf(table, id).type)}.`));
        changed[id][position.get(row)] = parsed.value;
      }
    }
    return withCells(table, changed);
  },
  sentence({ cells }, table, isPrivate) {
    const show = (value) => (value === null ? t('blank', 'kosong') : value);
    const position = new Map(table.rows.map((row, k) => [row, k]));
    const detail = cells.slice(0, SHOWN_EDITS).map(([row, id, value]) => {
      const before = table.cells[id]?.[position.get(row)] ?? null;
      const place = `${t('respondent', 'responden')} ${row}, ${names(table, [id])}`;
      return isPrivate(id) ? place : `${place}: ${show(before)} → ${show(value)}`;
    });
    return `${t(plural(cells.length, 'cell'), `${cells.length} sel`)} ${t('edited', 'disunting')}: ${detail.join('; ')}${cells.length > SHOWN_EDITS ? '; …' : ''}`;
  },
  rcode: ({ cells }, table) => call('edit_cells', vector(cells.map(([row]) => row)), vector(cells.map(([, id]) => columnOf(table, id).name)), vector(cells.map(([, , value]) => (value === null ? null : String(value))))),
};

export const addRows = {
  key: 'addRows', effect: 'rows', adds: true, uses: () => [],
  apply: (table, { rows }) => ({ ...table, rows: [...table.rows, ...rows], cells: Object.fromEntries(Object.entries(table.cells).map(([id, values]) => [id, [...values, ...rows.map(() => null)]])) }),
  sentence: ({ rows }) => t(`${plural(rows.length, 'respondent')} added`, `${rows.length} responden ditambahkan`),
  rcode: ({ rows }) => call('add_rows', vector(rows)),
};

export const dropRows = {
  key: 'dropRows', effect: 'rows', removes: true, uses: () => [], rows: ({ rows }) => rows,
  apply(table, { rows }) { const gone = new Set(rows); return keepRows(table, (k) => !gone.has(table.rows[k])); },
  sentence: ({ rows }) => t(`Chosen by hand: respondent ${rows.slice(0, 10).join(', ')}${rows.length > 10 ? ', …' : ''}`, `Dipilih sendiri: responden ${rows.slice(0, 10).join(', ')}${rows.length > 10 ? ', …' : ''}`),
  rcode: ({ rows }) => call('drop_rows', vector(rows)),
};

export const addColumns = {
  key: 'addColumns', effect: 'columns', enters: true, uses: () => [], creates: ({ ids }) => ids,
  valid: ({ about = [] }) => aboutIs(about),
  apply: (table, { ids, names: titles, types, about }) => appendColumns(table, ids.map((id, k) => ({ column: { id, name: checkName(table, titles[k]), type: types[k], ...about?.[k] }, values: table.rows.map(() => null) }))),
  sentence: ({ names: titles }) => t(`Columns added: ${titles.join(', ')}`, `Kolom ditambahkan: ${titles.join(', ')}`),
  rcode: ({ names: titles, types }) => call('add_columns', vector(titles), vector(types)),
};

export const dropColumns = {
  key: 'dropColumns', effect: 'columns', uses: ({ columns }) => columns,
  only: (options, keep) => ({ ...options, columns: options.columns.filter(keep) }),
  apply(table, { columns }) {
    requireColumns(table, columns);
    if (columns.length >= table.columns.length) throw new Error(t('At least one column must remain.', 'Paling sedikit satu kolom harus tersisa.'));
    return { ...table, columns: table.columns.filter((c) => !columns.includes(c.id)), cells: Object.fromEntries(Object.entries(table.cells).filter(([id]) => !columns.includes(id))) };
  },
  sentence: ({ columns }, table) => t(`Columns removed: ${names(table, columns)}`, `Kolom dihapus: ${names(table, columns)}`),
  rcode: ({ columns }, table) => call('drop_columns', vector(columns.map((id) => columnOf(table, id).name))),
};

/** Mengganti tipe: setiap isi dibaca ulang; yang tidak cocok menghentikan langkah ini. */
function retype(table, id, type) {
  const column = columnOf(table, id);
  return table.cells[id].map((value, k) => {
    const parsed = parseCell(value, type);
    if (!parsed) {
      throw new Error(t(`"${column.name}" cannot become a ${typeText(type).toLowerCase()} column: respondent ${table.rows[k]} contains "${value}".`,
        `"${column.name}" tidak dapat diubah menjadi ${typeText(type).toLowerCase()}: responden ${table.rows[k]} berisi "${value}".`));
    }
    return parsed.value;
  });
}

/** Keterangan kolom: name, label, type, measure, role, low, high, values, missing. */
export const variable = {
  key: 'variable', effect: 'meta', enters: true,
  uses: ({ columns }) => columns,
  only: (options, keep) => ({ ...options, columns: options.columns.filter(keep) }),
  apply(table, { columns, changes }) {
    requireColumns(table, columns);
    if (changes.name !== undefined) checkName(table, changes.name, columns[0]);
    const low = (c) => (changes.low === undefined ? c.low : changes.low);
    const high = (c) => (changes.high === undefined ? c.high : changes.high);
    for (const c of table.columns) {
      if (columns.includes(c.id) && Number.isFinite(low(c)) && Number.isFinite(high(c)) && low(c) >= high(c)) throw new Error(t('The lowest value must be smaller than the highest.', 'Nilai terendah harus lebih kecil daripada yang tertinggi.'));
    }
    const converted = changes.type ? withCells(table, Object.fromEntries(columns.filter((id) => columnOf(table, id).type !== changes.type).map((id) => [id, retype(table, id, changes.type)]))) : table;
    return withColumns(converted, (c) => (columns.includes(c.id) ? { ...c, ...changes, guessed: c.guessed && !changes.role } : c));
  },
  /** Bentuk keterangan dari file yang dibuka. */
  valid({ changes }) {
    const text = (v) => typeof v === 'string';
    const limit = (v) => v === null || Number.isFinite(v);
    const checks = {
      name: text, label: text, type: (v) => TYPES.includes(v), role: (v) => ROLES.includes(v), measure: (v) => MEASURES.includes(v), low: limit, high: limit,
      missing: (v) => Array.isArray(v) && v.every(Number.isFinite), values: (v) => Array.isArray(v) && v.every((pair) => Array.isArray(pair) && pair.length === 2 && text(pair[1])),
    };
    return Object.entries(changes).every(([key, value]) => checks[key]?.(value));
  },
  sentence({ columns, changes }, table) {
    const limits = changes.low !== undefined || changes.high !== undefined;
    const parts = [
      changes.name !== undefined && t(`renamed "${changes.name}"`, `namanya menjadi "${changes.name}"`),
      changes.label !== undefined && t(`label "${changes.label}"`, `label "${changes.label}"`),
      changes.type && t(`type ${typeText(changes.type).toLowerCase()}`, `tipe ${typeText(changes.type).toLowerCase()}`),
      changes.measure && t(`measurement level ${measureText(changes.measure).toLowerCase()}`, `skala pengukuran ${measureText(changes.measure).toLowerCase()}`),
      changes.role && t(`role ${roleText(changes.role).toLowerCase()}`, `peran ${roleText(changes.role).toLowerCase()}`),
      limits && t(`answer scale ${changes.low ?? '…'} to ${changes.high ?? '…'}`, `skala jawaban ${changes.low ?? '…'} sampai ${changes.high ?? '…'}`),
      changes.values && t('value labels', 'label nilai'),
      changes.missing && t(`missing value codes ${changes.missing.join('; ') || t('none', 'tidak ada')}`, `kode missing value ${changes.missing.join('; ') || 'tidak ada'}`),
    ].filter(Boolean);
    return `${names(table, columns)}: ${parts.join(', ')}`;
  },
  // Keterangan yang tidak mengubah angka tidak perlu ditulis di R script.
  rcode({ columns, changes }, table) {
    const titles = columns.map((id) => columnOf(table, id).name);
    return [
      changes.type && call('set_type', vector(titles), quote(changes.type)),
      changes.name !== undefined && changes.name !== titles[0] && call('rename_column', quote(titles[0]), quote(changes.name)),
    ].filter(Boolean).join('\n');
  },
};

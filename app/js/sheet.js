// Isi data: tabel yang dapat disunting. Hanya baris dan kolom yang terlihat
// yang digambar, sehingga 10.000 responden tetap lancar (ADR-009).
import { addDataStep, addDataSteps } from './data-edit.js';
import { byId, element, guarded, toast } from './dom.js';
import { addZone, beginDrag } from './drag.js';
import { decimal, plural, t } from './language.js';
import { idMaker, nextRow } from './prepare/replay.js';
import { columnOf, freeName, isCode, isUnclear, parseCell, roleOf, textOf, typeHint } from './prepare/table.js';
import { hasSeenResults, prepared, state } from './state.js';

const ROW = 30;
const COLUMN = 118;
const HEAD = 34;
const NUMBERS = 64; // lebar kolom nomor responden
const MASK = '•••';

// at: sel yang dipilih; from: ujung lain blok yang dipilih; keduanya { row, column } posisi, bukan nomor.
const view = { at: { row: 0, column: 0 }, from: null, find: '', order: null, shown: false };
const clamp = (value, last) => Math.max(0, Math.min(value, last));

const table = () => prepared().table;
/** Urutan baris di layar; hanya tampilan, datanya tidak berubah. */
let orderCache = {};
function order() {
  const current = table();
  const { order: by } = view;
  if (orderCache.table === current && orderCache.by === by) return orderCache.list;
  const list = current.rows.map((_, k) => k);
  const values = by && current.cells[by.id];
  if (values) {
    list.sort((a, b) => {
      if (values[a] === null || values[b] === null) return (values[a] === null) - (values[b] === null); // kosong selalu di bawah
      const way = typeof values[a] === 'number' ? values[a] - values[b] : values[a].localeCompare(values[b]);
      return by.down ? -way : way;
    });
  }
  orderCache = { table: current, by, list };
  return list;
}

// Data yang diketik sendiri tidak disamarkan dari pengetiknya.
const hidden = (column) => !view.shown && Boolean(state.project.dataset.source.file) && roleOf(table(), column) === 'identifier';
const written = (value) => (value === null ? '' : typeof value === 'number' ? decimal(textOf(value)) : value);
const shownValue = (column, value) => (value !== null && hidden(column) ? MASK : written(value));
const block = () => {
  const { at, from } = view;
  const end = from ?? at;
  return { top: Math.min(at.row, end.row), bottom: Math.max(at.row, end.row), left: Math.min(at.column, end.column), right: Math.max(at.column, end.column) };
};

let drawn = {};
function draw() {
  const current = table();
  const rows = order();
  const grid = byId('sheet-grid');
  // Tabel baru mulai dari atas; posisi gulir tidak dapat diatur selama tabel tersembunyi.
  if (view.rewind && grid.offsetParent) { grid.scrollTop = 0; grid.scrollLeft = 0; view.rewind = false; }
  const size = { width: NUMBERS + current.columns.length * COLUMN, height: HEAD + rows.length * ROW };
  const first = clamp(Math.floor(grid.scrollTop / ROW) - 3, rows.length);
  const last = Math.min(rows.length, first + Math.ceil(grid.clientHeight / ROW) + 7);
  const start = clamp(Math.floor((grid.scrollLeft - NUMBERS) / COLUMN), current.columns.length);
  const stop = Math.min(current.columns.length, start + Math.ceil(grid.clientWidth / COLUMN) + 2);
  drawn = { current, order: view.order, top: grid.scrollTop, left: grid.scrollLeft };
  const cell = (role, text, left, top, extra = {}) => element('div', { role, ...extra, className: `cell ${extra.className ?? ''}`, style: `left:${left}px;top:${top}px;width:${role === 'rowheader' || extra.corner ? NUMBERS : COLUMN}px` }, text);
  const columns = current.columns.slice(start, stop);
  const sorted = (id) => (view.order?.id === id ? (view.order.down ? 'descending' : 'ascending') : 'none');
  const head = element('div', { role: 'row', className: 'sheet-head', 'aria-rowindex': 1, style: `width:${size.width}px` },
    cell('columnheader', t('No.', 'No.'), 0, 0, { className: 'corner', corner: 1, 'aria-colindex': 1 }),
    ...columns.map((c, k) => cell('columnheader', c.name + { ascending: ' ▲', descending: ' ▼', none: '' }[sorted(c.id)], NUMBERS + (start + k) * COLUMN, 0, { 'aria-colindex': start + k + 2, 'aria-sort': sorted(c.id), title: c.label ?? c.name, 'data-sort': c.id })));
  const body = [];
  for (let r = first; r < last; r += 1) {
    const top = HEAD + r * ROW;
    body.push(element('div', { role: 'row', 'aria-rowindex': r + 2 }, cell('rowheader', String(current.rows[rows[r]]), 0, top, { 'aria-colindex': 1, 'data-row': r }),
      ...columns.map((c, k) => {
        const column = start + k;
        const value = current.cells[c.id][rows[r]];
        return cell('gridcell', shownValue(c, value), NUMBERS + column * COLUMN, top, {
          className: `${typeof value === 'number' ? 'number' : ''}${value === null ? ' blank' : ''}`, 'aria-colindex': column + 2, 'data-at': `${r},${column}`,
        });
      })));
  }
  const canvas = element('div', { className: 'sheet-canvas', role: 'presentation', style: `width:${size.width}px;height:${size.height}px` }, head, ...body);
  grid.replaceChildren(canvas);
  grid.setAttribute('aria-rowcount', rows.length + 1);
  grid.setAttribute('aria-colcount', current.columns.length + 1);
  grid.setAttribute('aria-activedescendant', 'sheet-at');
  highlight();
}

/** Menandai sel terpilih tanpa menggambar ulang isinya. */
function highlight() {
  const area = block();
  byId('sheet-grid').querySelectorAll('[data-at]').forEach((node) => {
    const [row, column] = node.dataset.at.split(',').map(Number);
    const inside = row >= area.top && row <= area.bottom && column >= area.left && column <= area.right;
    const isAt = row === view.at.row && column === view.at.column;
    node.classList.toggle('chosen', inside);
    node.classList.toggle('at', isAt);
    node.setAttribute('aria-selected', inside);
    node.id = isAt ? 'sheet-at' : '';
  });
}

/** Baris di atas tabel: sel yang dipilih, isinya, dan tempat mengetik. */
function drawBar() {
  const current = table();
  const column = current.columns[view.at.column];
  const index = order()[view.at.row];
  const input = byId('sheet-value');
  if (index === undefined) { byId('sheet-place').textContent = t('No respondents', 'Tidak ada responden'); input.value = ''; input.disabled = true; return; }
  const row = current.rows[index];
  const line = state.project.dataset.line?.[row - 1];
  const area = block();
  const many = (area.bottom - area.top + 1) * (area.right - area.left + 1);
  byId('sheet-place').textContent = many > 1 ? t(`${many} cells chosen`, `${many} sel dipilih`)
    : `${t('Respondent', 'Responden')} ${row}, ${column.name}${line ? ` (${t('file row', 'baris file')} ${line})` : ''}`;
  input.disabled = hidden(column);
  input.placeholder = typeHint(column.type);
  const value = current.cells[column.id][index];
  input.value = shownValue(column, value);
  input.dataset.before = input.value;
}

function reveal() {
  const grid = byId('sheet-grid');
  const top = view.at.row * ROW;
  const left = view.at.column * COLUMN;
  if (top < grid.scrollTop) grid.scrollTop = top;
  else if (top + ROW + HEAD > grid.scrollTop + grid.clientHeight) grid.scrollTop = top + ROW + HEAD - grid.clientHeight;
  if (left < grid.scrollLeft) grid.scrollLeft = left;
  else if (left + COLUMN + NUMBERS > grid.scrollLeft + grid.clientWidth) grid.scrollLeft = left + COLUMN + NUMBERS - grid.clientWidth;
}

function move(row, column, extend = false) {
  const current = table();
  view.from = extend ? view.from ?? view.at : null;
  view.at = { row: clamp(row, current.rows.length - 1), column: clamp(column, current.columns.length - 1) };
  reveal();
  const grid = byId('sheet-grid');
  if (drawn.current === current && drawn.top === grid.scrollTop && drawn.left === grid.scrollLeft && view.order === drawn.order) highlight(); else draw();
  drawBar();
}

export function showCell({ row, column }) {
  const current = table();
  view.order = null;
  view.find = '';
  const place = current.rows.indexOf(row);
  move(Math.max(0, place), Math.max(0, current.columns.findIndex((c) => c.id === column)));
  byId('sheet-grid').focus();
}

export function renderSheet() {
  const current = table();
  if (view.cells !== state.project.dataset.cells) Object.assign(view, { cells: state.project.dataset.cells, at: { row: 0, column: 0 }, from: null, order: null, shown: false, rewind: true });
  byId('sheet-reveal').checked = view.shown;
  if (view.order && !columnOf(current, view.order.id)) view.order = null;
  view.at = { row: clamp(view.at.row, current.rows.length - 1), column: clamp(view.at.column, current.columns.length - 1) };
  const identity = Boolean(state.project.dataset.source.file) && current.columns.some((c) => roleOf(current, c) === 'identifier');
  byId('sheet-reveal').parentElement.hidden = !identity;
  draw();
  drawBar();
}

// ---- Mengubah isi ----
/** Kolom angka yang masih kosong menjadi teks bila yang pertama diisikan bukan angka, misalnya nama atau jenis kelamin. */
function suitedTypes(current, entries) {
  const isEmpty = (id) => columnOf(current, id).type === 'number' && current.cells[id].every((v) => v === null);
  const isWord = (id, text) => !parseCell(text, 'number') || (text.trim() && (isCode(text) || roleOf(current, columnOf(current, id)) === 'identifier'));
  return new Set(entries.filter(([id, text]) => isWord(id, text) && isEmpty(id)).map(([id]) => id));
}
const typeNote = (ids) => (ids.size ? t(`Now a text column: ${[...ids].map((id) => columnOf(table(), id).name).join(', ')}.`, `Sekarang bertipe Teks: ${[...ids].map((id) => columnOf(table(), id).name).join(', ')}.`) : undefined);
/** Isi yang sesuai tipe kolomnya, atau null. Nomor seperti 04071 ditolak di kolom angka, bukan diubah diam-diam menjadi 4071. */
function fitting(text, column, type = column.type) {
  if (type === 'number' && isCode(text)) {
    throw new Error(t(`"${text.trim()}" would change if stored as a number in ${column.name}. Change the type of ${column.name} to Text under Variables first.`,
      `"${text.trim()}" akan berubah bila disimpan sebagai angka di ${column.name}. Ubah dahulu tipe ${column.name} menjadi Teks di Variabel.`));
  }
  return parseCell(text, type);
}
/** Peringatan bila titik atau koma mungkin dimaksudkan sebagai pemisah ribuan. */
function unclearNote(entries) {
  const found = entries.find(([column, text]) => column.type === 'number' && isUnclear(text));
  if (!found) return '';
  const [whole, rest] = found[1].trim().split(/[.,]/);
  const read = decimal(String(Number(`${whole}.${rest}`)));
  return t(`"${found[1].trim()}" was read as ${read}. If it means ${whole}${rest}, undo and enter it without the separator.`, `"${found[1].trim()}" dibaca sebagai ${read}. Bila maksudnya ${whole}${rest}, tekan Undo lalu isi tanpa pemisah ribuan.`);
}
const typeSteps = (ids) => (ids.size ? [['variable', { columns: [...ids], changes: { type: 'text' } }]] : []);

/** Menyimpan isian; yang tidak sesuai tipe ditolak dengan alasan. */
function write(cells) {
  const current = table();
  const changed = [];
  const types = suitedTypes(current, cells.map(([, id, text]) => [id, text]));
  for (const [position, id, text] of cells) {
    const column = columnOf(current, id);
    const parsed = fitting(text, column, types.has(id) ? 'text' : column.type);
    if (!parsed) throw new Error(t(`"${text}" does not fit ${column.name}. Enter ${typeHint(column.type)}.`, `"${text}" tidak sesuai untuk ${column.name}. Isi ${typeHint(column.type)}.`));
    if (parsed.value !== current.cells[id][position]) changed.push([current.rows[position], id, parsed.value]);
  }
  if (changed.length) addDataSteps([...typeSteps(types), ['edit', { cells: changed }]], { message: [typeNote(types), unclearNote(cells.map(([, id, text]) => [columnOf(current, id), text]))].filter(Boolean).join(' ') || undefined });
  return changed.length;
}

const save = (text, { row, column } = view.at) => write([[order()[row], table().columns[column].id, text]]);

let finish = null; // menutup isian yang sedang terbuka
/** Mengetik langsung di dalam sel. */
function startEditing(text) {
  const { at } = view;
  const column = table().columns[at.column];
  if (!column || order()[at.row] === undefined) return;
  if (hidden(column)) throw new Error(t('This column is hidden because it looks like personal identity. Tick "Show identity columns" to edit it.', 'Kolom ini disamarkan karena tampak seperti identitas pribadi. Centang "Tampilkan kolom identitas" untuk menyuntingnya.'));
  const grid = byId('sheet-grid');
  reveal();
  draw();
  const before = table().cells[column.id][order()[at.row]];
  const start = written(before);
  const input = element('input', { className: 'sheet-input', value: text ?? start, 'aria-label': byId('sheet-place').textContent, autocomplete: 'off', style: `left:${NUMBERS + at.column * COLUMN}px;top:${HEAD + at.row * ROW}px;width:${COLUMN}px` });
  const end = (keep) => {
    if (!finish) return false;
    finish = null;
    input.remove();
    try { if (keep && input.value !== start) save(input.value, at); return true; } catch (error) { toast(error.message, { isError: true }); return false; }
  };
  const close = (keep, down = 0, right = 0) => {
    const saved = end(keep);
    move(at.row + (saved ? down : 0), at.column + (saved ? right : 0));
    grid.focus();
  };
  input.addEventListener('keydown', (event) => {
    const way = { Enter: [event.shiftKey ? -1 : 1, 0], Tab: [0, event.shiftKey ? -1 : 1] }[event.key];
    if (way) { event.preventDefault(); close(true, ...way); }
    if (event.key === 'Escape') close(false);
    event.stopPropagation();
  });
  input.addEventListener('blur', () => end(true));
  finish = () => end(true);
  grid.firstChild.append(input);
  input.focus();
  if (text === undefined) input.select();
}

const cellsOf = ({ top, bottom, left, right }) => {
  const rows = order().slice(top, bottom + 1);
  return rows.map((position) => table().columns.slice(left, right + 1).map((column) => ({ position, column })));
};

const clear = () => write(cellsOf(block()).flat().filter(({ column }) => !hidden(column)).map(({ position, column }) => [position, column.id, '']));

function copy(event) {
  event.preventDefault();
  const clean = (value) => (/[\t\n"]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  event.clipboardData.setData('text/plain', cellsOf(block()).map((row) => row.map(({ position, column }) => clean(shownValue(column, table().cells[column.id][position]))).join('\t')).join('\n'));
}

/** Teks dari Excel: baris dipisahkan baris baru dan kolom dipisahkan tab; sel berkutip boleh memuat keduanya. */
export function readClipboard(text) {
  const rows = [[]];
  const pattern = /(?:"((?:[^"]|"")*)"(?=[\t\r\n]|$)|([^\t\r\n]*))(\t|\r\n|\n|\r|$)/y;
  while (pattern.lastIndex <= text.length) {
    const [, quoted, plain, end] = pattern.exec(text);
    rows.at(-1).push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    if (end === '') break;
    if (end !== '\t') rows.push([]);
  }
  while (rows.length > 1 && rows.at(-1).every((cell) => cell === '')) rows.pop();
  return rows;
}

/** Menempel blok mulai dari sel terpilih; responden ditambah bila bloknya lebih panjang. */
function paste(text) {
  const current = table();
  const { top, left } = block();
  const all = readClipboard(text);
  if (all.flat().every((cell) => cell.trim() === '')) return; // misalnya gambar
  // Baris judul dari Excel dilewati bila sama dengan nama kolom tujuannya. Judul lain hanya ditebak
  // selama seluruh tabel masih kosong: setelah ada isinya, salah tebak menggeser jawaban ke responden lain.
  const below = (k) => all.slice(1).map((row) => row[k] ?? '').filter((cell) => cell.trim() !== '');
  const head = all[0].map((cell) => cell.trim());
  const overNumbers = (_, k) => below(k).length > 0 && below(k).every((value) => parseCell(value, 'number'));
  const isNamed = head.every((cell, k) => cell === current.columns[left + k]?.name);
  const isEmpty = current.columns.every(({ id }) => current.cells[id].every((value) => value === null));
  const looksLikeTitles = isEmpty && head.every((cell) => cell !== '' && !parseCell(cell, 'number')) && head.some(overNumbers);
  const hasHead = all.length > 1 && (isNamed || looksLikeTitles);
  const pasted = hasHead ? all.slice(1) : all;
  const width = Math.max(...pasted.map((row) => row.length));
  if (left + width > current.columns.length) {
    const short = left + width - current.columns.length;
    throw new Error(t(`The pasted block needs ${plural(short, 'more column')}. Add ${short === 1 ? 'it' : 'them'} first, or start further to the left.`, `Blok yang ditempel memerlukan ${short} kolom lagi. Tambahkan dahulu, atau mulai dari kolom yang lebih kiri.`));
  }
  const columns = current.columns.slice(left, left + width);
  const masked = columns.find(hidden);
  if (masked) throw new Error(t(`"${masked.name}" is hidden. Show the identity columns first.`, `"${masked.name}" disamarkan. Tampilkan kolom identitas dahulu.`));
  const places = order().slice(top, top + pasted.length);
  const extra = pasted.length - places.length;
  const fresh = extra > 0 ? Array.from({ length: extra }, (_, k) => nextRow(state.project.dataset) + k) : [];
  // Satu teks di atas angka lebih mungkin salah ketik daripada tanda kolom teks.
  const isSlip = (c) => head[c] && !parseCell(head[c], 'number') && overNumbers(null, c);
  const types = suitedTypes(current, pasted.flatMap((row) => columns.flatMap((column, c) => (!hasHead && isSlip(c) ? [] : [[column.id, row[c] ?? '']]))));
  const cells = pasted.flatMap((row, r) => columns.map((column, c) => {
    const parsed = fitting(row[c] ?? '', column, types.has(column.id) ? 'text' : column.type);
    const place = r < places.length ? current.rows[places[r]] : fresh[r - places.length];
    if (!parsed) {
      const hint = r === 0 && isSlip(c) ? t(' If the first row holds titles, copy the block without it.', ' Bila baris pertama berisi judul, salin bloknya tanpa baris itu.') : '';
      throw new Error(t(`Nothing was pasted: "${row[c]}" does not fit ${column.name}, respondent ${place}. Expected ${typeHint(column.type)}.${hint}`, `Tidak ada yang ditempel: "${row[c]}" tidak sesuai untuk ${column.name}, responden ${place}. Seharusnya ${typeHint(column.type)}.${hint}`));
    }
    return [place, column.id, parsed.value];
  }));
  addDataSteps([...typeSteps(types), ...(fresh.length ? [['addRows', { rows: fresh }]] : []), ['edit', { cells }]]);
  view.at = { row: top + pasted.length - 1, column: left + width - 1 };
  view.from = { row: top, column: left };
  renderSheet();
  const unclear = unclearNote(pasted.flatMap((row) => columns.filter((c) => !types.has(c.id)).map((column) => [column, row[columns.indexOf(column)] ?? ''])));
  const note = [typeNote(types), unclear].filter(Boolean).map((text) => ` ${text}`).join('');
  toast(t(`${plural(cells.length, 'cell')} pasted${fresh.length ? `, ${plural(fresh.length, 'respondent')} added` : ''}.${hasHead ? ` The first row was read as titles and skipped: ${head.join(', ')}.` : ''}${note}`,
    `${cells.length} sel ditempel${fresh.length ? `, ${fresh.length} responden ditambahkan` : ''}.${hasHead ? ` Baris pertama dibaca sebagai judul dan dilewati: ${head.join(', ')}.` : ''}${note}`));
}

const addRow = () => {
  addDataStep('addRows', { rows: [nextRow(state.project.dataset)] });
  view.order = null;
  move(table().rows.length - 1, 0);
  byId('sheet-grid').focus();
};

function addColumn(event) {
  event.preventDefault();
  const name = byId('column-name').value.trim() || freeName(table(), t('New', 'Baru'));
  addDataStep('addColumns', { ids: [idMaker(state.project.dataset)()], names: [name], types: [byId('column-type').value] });
  byId('column-dialog').close();
  move(0, table().columns.length - 1);
}

/** Menghapus kolom atau responden di blok terpilih. Responden meminta alasan. */
const dropColumn = () => {
  const { left, right } = block();
  const columns = table().columns.slice(left, right + 1);
  addDataStep('dropColumns', { columns: columns.map((c) => c.id) }, { message: t(`Removed: ${columns.map((c) => c.name).join(', ')}.`, `Dihapus: ${columns.map((c) => c.name).join(', ')}.`) });
};
function askDropRows() {
  const { top, bottom } = block();
  const rows = order().slice(top, bottom + 1).map((position) => table().rows[position]);
  if (!rows.length) return;
  byId('reason-text').textContent = t(`Remove respondent ${rows.slice(0, 10).join(', ')}${rows.length > 10 ? `, … (${rows.length} in total)` : ''}?`, `Hapus responden ${rows.slice(0, 10).join(', ')}${rows.length > 10 ? `, … (${rows.length} seluruhnya)` : ''}?`);
  byId('reason').value = '';
  byId('reason-late').hidden = !hasSeenResults();
  byId('reason-form').onsubmit = guarded((event) => {
    event.preventDefault();
    const reason = byId('reason').value.trim();
    if (!reason) throw new Error(t('Write the reason; it will appear in your report.', 'Tulis alasannya; alasan ini masuk ke laporan.'));
    byId('reason-dialog').close();
    addDataStep('dropRows', { rows }, { reason });
  });
  byId('reason-dialog').showModal();
}

/** Sel berikutnya yang memuat teks yang dicari, dari kiri ke kanan lalu ke bawah. */
function findNext() {
  const needle = byId('sheet-find').value.trim().toLowerCase();
  if (!needle) return;
  const current = table();
  const rows = order();
  const width = current.columns.length;
  const total = rows.length * width;
  const start = view.at.row * width + view.at.column;
  for (let k = 1; k <= total; k += 1) {
    const place = (start + k) % total;
    const column = current.columns[place % width];
    const value = current.cells[column.id][rows[Math.floor(place / width)]];
    if (value !== null && !hidden(column) && written(value).toLowerCase().includes(needle)) { move(Math.floor(place / width), place % width); return; }
  }
  toast(t(`"${needle}" was not found.`, `"${needle}" tidak ditemukan.`));
}

function onKey(event) {
  if (event.target !== byId('sheet-grid')) return;
  const { row, column } = view.at;
  const page = Math.max(1, Math.floor(byId('sheet-grid').clientHeight / ROW) - 2);
  const jump = event.ctrlKey || event.metaKey;
  const ends = { rows: table().rows.length - 1, columns: table().columns.length - 1 };
  const goal = {
    ArrowUp: [jump ? 0 : row - 1, column], ArrowDown: [jump ? ends.rows : row + 1, column], ArrowLeft: [row, jump ? 0 : column - 1], ArrowRight: [row, jump ? ends.columns : column + 1],
    PageUp: [row - page, column], PageDown: [row + page, column], Home: [jump ? 0 : row, 0], End: [jump ? ends.rows : row, ends.columns],
  }[event.key];
  if (goal) { event.preventDefault(); move(...goal, event.shiftKey); return; }
  if (event.key === 'Enter' || event.key === 'F2') { event.preventDefault(); startEditing(); return; }
  if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); clear(); return; }
  if (jump && event.key.toLowerCase() === 'a') { event.preventDefault(); view.at = { row: ends.rows, column: ends.columns }; view.from = { row: 0, column: 0 }; draw(); drawBar(); return; }
  if (event.key.length === 1 && !jump && !event.altKey) { event.preventDefault(); startEditing(event.key); }
}

const isRight = (node, { clientX }) => { const box = node.getBoundingClientRect(); return clientX > box.left + box.width / 2; };
addZone({ // judul kolom ke judul kolom lain: urutan baru
  nodes: ({ kind }) => (kind === 'column' ? [...byId('sheet-grid').querySelectorAll('[data-sort]')] : []),
  accepts: ({ id }, node) => (node.dataset.sort === id ? null : true),
  over: (load, node, event) => { node.dataset.side = isRight(node, event) ? 'after' : 'before'; },
  drop: guarded(({ id }, node, event) => {
    const rest = table().columns.filter((c) => c.id !== id).map((c) => c.id);
    const at = rest.indexOf(node.dataset.sort) + (isRight(node, event) ? 1 : 0);
    if (table().columns[at].id !== id) addDataStep('move', { column: id, before: rest.slice(at) }, { message: t('Column moved.', 'Kolom dipindahkan.') });
  }),
});

export function installSheet() {
  const grid = byId('sheet-grid');
  const placeOf = (event) => event.target.closest?.('[data-at]')?.dataset.at.split(',').map(Number);
  let dragging = false;
  let waiting = false;
  grid.addEventListener('scroll', () => {
    if (waiting || grid.querySelector('.sheet-input')) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; if (state.project.dataset && grid.offsetParent) draw(); });
  }, { passive: true });
  grid.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.sheet-input')) return;
    finish?.();
    const id = event.target.closest('[data-sort]')?.dataset.sort;
    if (id) { beginDrag(event, { kind: 'column', id }, { text: columnOf(table(), id).name }); return; }
    const row = event.target.closest('[data-row]')?.dataset.row;
    if (row !== undefined) { view.at = { row: Number(row), column: table().columns.length - 1 }; view.from = { row: Number(row), column: 0 }; draw(); drawBar(); return; }
    const place = placeOf(event);
    if (!place) return;
    dragging = event.pointerType === 'mouse';
    move(...place, event.shiftKey);
  });
  grid.addEventListener('pointerover', (event) => { const place = dragging && placeOf(event); if (place) move(...place, true); });
  addEventListener('pointerup', () => { dragging = false; });
  grid.addEventListener('click', (event) => { const id = event.target.closest('[data-sort]')?.dataset.sort; if (id) sortBy(id); });
  grid.addEventListener('dblclick', guarded((event) => { if (placeOf(event)) startEditing(); }));
  grid.addEventListener('keydown', guarded(onKey));
  grid.addEventListener('copy', (event) => { if (event.target === grid) copy(event); });
  grid.addEventListener('paste', guarded((event) => {
    if (event.target.closest('input')) return;
    event.preventDefault();
    paste(event.clipboardData.getData('text/plain'));
  }));
  byId('sheet-bar').addEventListener('submit', guarded((event) => {
    event.preventDefault();
    const input = byId('sheet-value');
    if (input.value !== input.dataset.before) save(input.value);
    move(view.at.row + 1, view.at.column);
    input.select();
  }));
  byId('sheet-find-form').addEventListener('submit', guarded((event) => { event.preventDefault(); findNext(); }));
  byId('sheet-reveal').addEventListener('change', (event) => { view.shown = event.target.checked; renderSheet(); });
  const sortBy = (id) => { view.order = view.order?.id !== id ? { id, down: false } : view.order.down ? null : { id, down: true }; move(0, view.at.column); };
  const onClick = (id, run) => byId(id).addEventListener('click', guarded(run));
  onClick('sheet-sort', () => sortBy(table().columns[view.at.column].id));
  onClick('row-add', addRow);
  onClick('row-drop', askDropRows);
  onClick('column-add', () => { byId('column-name').value = ''; byId('column-dialog').showModal(); });
  onClick('column-drop', dropColumn);
  onClick('column-cancel', () => byId('column-dialog').close());
  onClick('reason-cancel', () => byId('reason-dialog').close());
  byId('column-form').addEventListener('submit', guarded(addColumn));
  addEventListener('resize', () => { if (grid.offsetParent && state.project.dataset) draw(); });
}

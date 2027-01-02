// Tahap Model: kanvas, daftar indikator, formulir, dan tindakan pada model.
import { Canvas } from './canvas.js';
import { byId, element, guarded, toast } from './dom.js';
import { currentLanguage, plural, t } from './language.js';
import { arrange, bottomOf } from './layout.js';
import { addZone, beginDrag } from './drag.js';
import { can } from './methods/registry.js';
import * as edit from './model.js';
import { dashedNote } from './report.js';
import { app, changeModel, changesSince, commit, label, model, modelIsFresh, prepared, state, undoAction } from './state.js';
import { connectToolbar, placeToolbar, renderToolbar } from './toolbar.js';

// Di bawah perbesaran ini tulisan indikator terlalu kecil untuk dibaca.
const READABLE_ZOOM = 0.72;

export const canvas = new Canvas(byId('board'), {
  select: (selection) => { state.selection = selection; app.render(); },
  preview: (name, position) => { state.project = { ...state.project, model: edit.updateConstruct(model(), name, position) }; renderCanvas(); },
  move: (name, position, origin) => {
    const before = { ...state.project, model: edit.updateConstruct(model(), name, origin) };
    commit({ model: edit.updateConstruct(model(), name, position), manual: true }, before);
  },
  connect: guarded((from, to) => changeStructure(edit.addPath(model(), from, to))),
  connecting: () => renderHint(),
  reason: (from, to) => edit.pathProblem(model(), from, to),
  open: (target) => { state.selection = target; app.render(); byId('toolbar').querySelector('input')?.select(); },
  remove: removeTarget,
  carry: (event, names) => carryIndicators(event, names, true),
  viewChanged: placeToolbar,
});

connectToolbar({ canvas, changeStructure, removeTarget });

/** Perubahan yang menambah atau mengurangi objek; ditata otomatis selama pengguna belum menata sendiri. */
export function changeStructure(next) {
  if (state.project.manual) return changeModel(next);
  changeModel(arrange(next, byId('show-indicators').checked));
  return fitCanvas();
}

let choseIndicators = false; // pengguna sudah memilih sendiri tampilan indikator
export function fitCanvas() {
  const box = byId('show-indicators');
  if (canvas.fit() >= READABLE_ZOOM || !box.checked || choseIndicators) return;
  box.checked = false;
  if (state.project.manual) renderCanvas();
  else { state.project = { ...state.project, model: arrange(model(), false) }; renderCanvas(); }
  canvas.fit();
  toast(t('Indicators are hidden to keep the diagram readable. Tick Indicators to show them.', 'Indikator disembunyikan agar diagram terbaca. Centang Indikator untuk menampilkannya.'));
}

export function removeTarget(target) {
  state.selection = null;
  const before = model().interactions;
  // Interaksi yang ikut terhapus disebut, supaya tidak hilang diam-diam.
  const also = () => {
    const gone = edit.lostInteractions(before.filter((i) => target.type !== 'interaction' || edit.interactionKey(i) !== target.name), model());
    return gone.length ? t(` Also removed: ${gone.join(', ')}.`, ` Ikut dihapus: ${gone.join(', ')}.`) : '';
  };
  if (target.type === 'path') {
    changeStructure(edit.removePath(model(), target.from, target.to));
    toast(t(`Path ${target.from} → ${target.to} removed.`, `Jalur ${target.from} → ${target.to} dihapus.`) + also(), { action: undoAction });
  } else if (target.type === 'construct') {
    changeStructure(edit.removeConstruct(model(), target.name));
    toast(t(`Construct ${target.name} removed.`, `Konstruk ${target.name} dihapus.`) + also(), { action: undoAction });
  } else if (target.type === 'interaction') {
    changeModel(edit.removeInteraction(model(), target.name));
    toast(t('Interaction removed.', 'Interaksi dihapus.') + also(), { action: undoAction });
  } else changeModel(edit.releaseIndicator(model(), target.name));
}

function dropIndicators(names, construct, position) {
  names.forEach((name) => state.checked.delete(name));
  if (construct) return changeModel(edit.assignIndicators(model(), construct, names));
  return createConstruct(names, position);
}

// ---- Seretan di tahap Model ----
const carryIndicators = (event, names, now = false) => beginDrag(event, { kind: 'indicators', names }, { now, text: names.length === 1 ? label(names[0]) : t(plural(names.length, 'indicator'), `${names.length} indikator`) });

const constructNodes = () => [...byId('board').querySelectorAll('.construct')];
const pathNodes = () => [...byId('board').querySelectorAll('g.path')];

addZone({ // indikator ke konstruk
  nodes: ({ kind }) => (kind === 'indicators' ? constructNodes() : []),
  accepts({ names }, node) {
    const target = edit.findConstruct(model(), node.dataset.name);
    if (edit.isHigher(target)) return t('A higher-order construct is measured by its components, not by indicators.', 'Higher-order construct diukur oleh komponennya, bukan oleh indikator.');
    return names.every((name) => target.indicators.includes(name)) ? null : true;
  },
  drop: guarded(({ names }, node) => dropIndicators(names, node.dataset.name)),
});
addZone({ // indikator atau konstruk baru ke tempat kosong
  nodes: ({ kind, item }) => (kind === 'indicators' || (kind === 'palette' && item !== 'moderation') ? [byId('board')] : []),
  accepts: () => true,
  drop: guarded((load, node, event) => (load.kind === 'indicators' ? dropIndicators(load.names, null, canvas.toScene(event)) : placeFromPalette(load.item, canvas.toScene(event)))),
});
addZone({ // indikator kembali ke daftar
  nodes: ({ kind, names }) => (kind === 'indicators' && names.some((name) => edit.usedIndicators(model()).has(name)) ? [byId('indicator-list')] : []),
  accepts: () => true,
  drop: guarded(({ names }) => changeModel(edit.assignIndicators(model(), null, names))),
});
addZone({ // moderasi di luar jalur: jelaskan tempatnya
  nodes: ({ kind, item }) => (kind === 'palette' && item === 'moderation' ? [byId('board')] : []),
  accepts: () => (model().paths.length ? t('Drop it on a path', 'Lepaskan di atas jalur') : t('Draw a path first', 'Tarik jalur dahulu')),
  drop: () => {},
});
addZone({ // moderasi ke jalur
  nodes: ({ kind, item }) => (kind === 'palette' && item === 'moderation' ? pathNodes() : []),
  accepts: (load, node) => (edit.moderators(model(), node.dataset.from, node.dataset.to).length ? true : t('Every possible interaction on this path already exists.', 'Semua interaksi yang mungkin di jalur ini sudah ada.')),
  drop: guarded((load, node) => chooseModerator(node.dataset)),
});

function chooseModerator({ from, to }) {
  state.selection = { type: 'path', from, to };
  app.render();
  const choices = byId('toolbar').querySelector('details');
  choices.open = true;
  choices.querySelector('button').focus();
}

let higherPlace = null; // tempat higher-order construct dilepas, dipakai setelah komponennya dipilih
/** Konstruk baru dari palet. Indikator yang sedang dicentang langsung masuk ke sana. */
function placeFromPalette(item, position) {
  if (item === 'higher') {
    if (byId('higher').hidden) throw new Error(t('Create at least two constructs first; they become its components.', 'Buat dahulu paling sedikit dua konstruk; keduanya menjadi komponennya.'));
    higherPlace = position;
    byId('higher').open = true;
    byId('higher').scrollIntoView({ block: 'center' });
    byId('higher-list').querySelector('input').focus();
    return toast(t('Tick its components, name it, then press Combine.', 'Centang komponennya, beri nama, lalu tekan Gabungkan.'));
  }
  return createConstruct([...state.checked], position, undefined, item);
}

const PALETTE = {
  reflective: () => [t('Reflective', 'Reflektif'), t('Its indicators reflect the concept', 'Indikatornya mencerminkan konsep')],
  formative: () => [t('Formative', 'Formatif'), t('Its indicators form the concept', 'Indikatornya membentuk konsep')],
  higher: () => ['Higher-order', t('Combines other constructs', 'Gabungan konstruk lain')],
  moderation: () => [t('Moderation', 'Moderasi'), t('Drop it on a path', 'Lepas di atas jalur')],
};
const NEEDS = { formative: 'formative', higher: 'higher', moderation: 'interactions' };
function pressPalette(item) {
  if (item !== 'moderation') { placeFromPalette(item, nextPosition()); if (item !== 'higher') canvas.fit(); return; }
  if (state.selection?.type !== 'path') throw new Error(t('Click the path to be moderated first, or drag Moderation onto it.', 'Klik dahulu jalur yang dimoderasi, atau drag Moderasi ke jalur itu.'));
  chooseModerator(state.selection);
}
let paletteFor = null;
function renderPalette() {
  const items = Object.keys(PALETTE).filter((item) => !NEEDS[item] || can(state.settings.method, NEEDS[item]));
  const key = `${currentLanguage()} ${items}`;
  if (key === paletteFor) return;
  paletteFor = key;
  byId('palette').replaceChildren(element('span', { className: 'muted' }, t('Drag or press:', 'Drag atau tekan:')), ...items.map((item) => {
    const [name, hint] = PALETTE[item]();
    return element('button', { type: 'button', title: hint, 'data-item': item, onclick: guarded(() => pressPalette(item)), onpointerdown: (event) => beginDrag(event, { kind: 'palette', item }, { text: name, now: true }) }, name);
  }));
}

function createConstruct(names, position, name, mode = 'reflective') {
  const chosen = name ?? t('Construct', 'Konstruk');
  const added = edit.addConstruct(edit.assignIndicators(model(), null, names), names, position, chosen);
  const next = mode === 'reflective' ? added : edit.updateConstruct(added, added.constructs.at(-1).name, { mode });
  state.selection = { type: 'construct', name: next.constructs.at(-1).name };
  state.checked.clear();
  if (name) changeStructure(next); else changeModel(next);
  const input = byId('toolbar').querySelector('input');
  if (!name) input?.select();
}

// Ukuran SVG hanya bisa dibaca saat kanvas terlihat.
export function pictureOfModel() {
  const view = byId('view-model');
  const wasHidden = view.hidden;
  if (wasHidden) Object.assign(view.style, { visibility: 'hidden', position: 'absolute' });
  view.hidden = false;
  renderCanvas();
  const picture = canvas.toSvg();
  view.hidden = wasHidden;
  view.removeAttribute('style');
  return picture;
}

/** Kolom yang ditawarkan sebagai indikator. */
const offered = () => Object.keys(prepared().raw).filter((name) => !prepared().closed.has(name));

export function renderModelView() {
  renderCanvas();
  if (!state.project.dataset) return;
  const used = edit.usedColumns(model());
  const free = offered().filter((name) => !used.has(name));
  state.checked = new Set([...state.checked].filter((name) => free.includes(name)));
  const list = byId('indicator-list');
  const scroll = list.scrollTop;
  const focused = document.activeElement?.closest?.('#indicator-list') ? document.activeElement.value : null;
  list.replaceChildren(...free.map((name) => indicatorItem(name)), ...(free.length ? [] : [element('p', { className: 'muted' }, t('All indicators are in use.', 'Semua indikator sudah dipakai.'))]));
  list.scrollTop = scroll;
  if (focused) list.querySelector(`input[value="${CSS.escape(focused)}"]`)?.focus();
  const groups = edit.prefixGroups(free);
  byId('group-offer').replaceChildren(...(groups.size > 1 ? [element('p', { className: 'muted' }, t(`Found ${plural(groups.size, 'column prefix', 'column prefixes')}: ${[...groups.keys()].join(', ')}.`, `Ditemukan ${groups.size} awalan nama kolom: ${[...groups.keys()].join(', ')}.`)),
    element('button', { type: 'button', id: 'create-auto', onclick: createFromGroups }, t(`Create ${plural(groups.size, 'construct')}`, `Buat ${groups.size} konstruk`))] : []));
  renderCreateButton();
  renderPalette();
  renderPathForm();
  renderHigherForm();
  byId('undo').disabled = !state.undo.length;
  const stale = changesSince(state.snapshot).includes('model');
  byId('result-labels').hidden = !state.snapshot || stale;
  // Baris tombol dapat bertambah sesudah Hitung, terutama di layar sempit.
  canvas.refit();
  renderHint();
}

function indicatorItem(name) {
  const short = label(name);
  const box = element('input', { type: 'checkbox', value: name, checked: state.checked.has(name), onchange: (event) => {
    if (event.target.checked) state.checked.add(name); else state.checked.delete(name);
    renderCreateButton();
  } });
  // Bunyi pertanyaan, misalnya dari file SPSS, membantu mengenali kolom bernama singkat.
  const wording = prepared().table.columns.find((c) => c.name === name)?.label;
  const item = element('label', { title: wording ?? '' }, box, ...(short === name ? [name] : [element('b', {}, short), name]), ...(wording ? [element('small', { className: 'muted' }, wording)] : []));
  item.addEventListener('pointerdown', (event) => {
    carryIndicators(event, state.checked.has(name) ? [...state.checked] : [name]);
  });
  return item;
}

function renderCreateButton() {
  const count = state.checked.size;
  byId('create-construct').disabled = !count;
  const holders = model().constructs.filter((c) => !edit.isHigher(c));
  byId('add-to').hidden = !count || !holders.length;
  byId('add-to').replaceChildren(element('option', { value: '' }, t('…or add to a construct', '…atau tambahkan ke konstruk')), ...holders.map((c) => element('option', { value: c.name }, c.name)));
  byId('create-construct').textContent = count ? t(`Create construct (${plural(count, 'indicator')})`, `Buat konstruk (${count} indikator)`) : t('Create construct', 'Buat konstruk');
}

function renderPathForm() {
  const { paths, interactions } = model();
  const constructs = edit.mainConstructs(model());
  byId('path-list').replaceChildren(...paths.map(([from, to]) => element('li', {}, `${from} → ${to}`,
    element('button', { type: 'button', 'aria-label': t(`Remove path ${from} to ${to}`, `Hapus jalur ${from} ke ${to}`), onclick: () => removeTarget({ type: 'path', from, to }) }, t('Remove', 'Hapus')))), ...interactions.map((interaction) => {
    const term = `${edit.termName(model(), interaction)} → ${interaction[2]}`;
    return element('li', {}, term, element('button', { type: 'button', 'aria-label': t(`Remove interaction ${term}`, `Hapus interaksi ${term}`), onclick: () => removeTarget({ type: 'interaction', name: edit.interactionKey(interaction) }) }, t('Remove', 'Hapus')));
  }));
  for (const id of ['path-from', 'path-to']) {
    const select = byId(id);
    const chosen = select.value;
    select.replaceChildren(...constructs.map((c) => element('option', { value: c.name, selected: c.name === chosen }, c.name)));
  }
  separatePathEnds('path-to');
  byId('path-form').hidden = constructs.length < 2;
}

/** Pilihan konstruk yang dapat digabung menjadi higher-order construct. */
function renderHigherForm() {
  const free = edit.mainConstructs(model()).filter((c) => !edit.isHigher(c));
  const chosen = new Set([...byId('higher-list').querySelectorAll('input:checked')].map((box) => box.value));
  byId('higher').hidden = free.length < 2 || !can(state.settings.method, 'higher');
  byId('higher-list').replaceChildren(...free.map((c) => element('label', {}, element('input', { type: 'checkbox', value: c.name, checked: chosen.has(c.name) }), c.name)));
}

export function createHigher(event) {
  event.preventDefault();
  const chosen = [...byId('higher-list').querySelectorAll('input:checked')].map((box) => box.value);
  const name = byId('higher-name').value.trim();
  if (!name) { byId('higher-name').focus(); throw new Error(t('Type a name for the higher-order construct.', 'Isi nama higher-order construct.')); }
  if (edit.findConstruct(model(), name)) throw new Error(t(`The name "${name}" is already used.`, `Nama "${name}" sudah dipakai.`));
  const { model: next, dropped } = edit.addHigher(model(), chosen, higherPlace ?? nextPosition(), name);
  higherPlace = null;
  state.selection = { type: 'construct', name };
  changeStructure(next);
  byId('higher-name').value = '';
  byId('higher').open = false;
  canvas.fit();
  scrollTo({ top: 0 }); // di layar sempit kanvas ada di atas formulir ini
  byId('toast').hidden = true; // petunjuk dari palet sudah dikerjakan
  if (dropped.length) toast(t(`Not moved to "${name}": ${dropped.join(', ')}.`, `Tidak dipindahkan ke "${name}": ${dropped.join(', ')}.`), { action: undoAction });
}

/** Awal dan tujuan jalur tidak boleh sama; yang disesuaikan adalah `id`. */
export function separatePathEnds(id) {
  const [from, to] = [byId('path-from'), byId('path-to')];
  const other = edit.mainConstructs(model()).find((c) => c.name !== byId(id).value);
  if (from.value === to.value && other) byId(id).value = other.name;
}

export function renderCanvas() {
  if (byId('view-model').hidden) return;
  canvas.render({
    model: model(), selection: state.selection, highlight: state.highlight, label, editable: true,
    showIndicators: byId('show-indicators').checked, labels: modelIsFresh() ? state.snapshot.labels : null,
  });
  renderToolbar();
}

function renderHint() {
  byId('canvas-hint').textContent = canvas.connecting ? t(`Click the target construct for the path from ${canvas.connecting}. Esc cancels.`, `Klik konstruk tujuan untuk jalur dari ${canvas.connecting}. Esc untuk batal.`)
    : model().constructs.length ? (byId('result-labels').hidden || !state.snapshot ? '' : dashedNote(state.snapshot.output)) : t('Drag indicators from the list here to create a construct.', 'Drag indikator dari daftar ke sini untuk membuat konstruk.');
}

function nextPosition() {
  return { x: 0, y: bottomOf(model(), byId('show-indicators').checked) + 100 };
}

export function createFromForm(event) {
  event.preventDefault();
  const name = byId('construct-name').value.trim();
  if (!name) { byId('construct-name').focus(); throw new Error(t('Type a construct name, e.g. Satisfaction.', 'Isi nama konstruk, misalnya Kepuasan.')); }
  if (edit.findConstruct(model(), name)) throw new Error(t(`The name "${name}" is already used.`, `Nama "${name}" sudah dipakai.`));
  createConstruct([...state.checked], nextPosition(), name);
  byId('construct-name').value = '';
  fitCanvas();
}

function createFromGroups() {
  const used = edit.usedColumns(model());
  changeModel(arrange(edit.constructsFromPrefixes(model(), offered().filter((i) => !used.has(i)))));
  fitCanvas();
  const now = edit.usedColumns(model());
  const left = offered().filter((name) => !now.has(name)).map(label);
  if (left.length) toast(t(`Not included because their names fit no group: ${left.join(', ')}. Tick them and add them to a construct if needed.`, `Tidak ikut karena namanya tidak cocok dengan kelompok mana pun: ${left.join(', ')}. Centang dan tambahkan ke konstruk bila diperlukan.`));
}

export function tidy() {
  commit({ model: arrange(model(), byId('show-indicators').checked), manual: false });
  canvas.fit();
}

/** Pilihan pengguna untuk menampilkan indikator mengalahkan penyembunyian otomatis. */
export function toggleIndicators() {
  choseIndicators = true;
  if (!state.project.manual) state.project = { ...state.project, model: arrange(model(), byId('show-indicators').checked) };
  renderCanvas();
  canvas.fit();
}

export function addCheckedTo(name) {
  const names = [...state.checked];
  state.checked.clear();
  changeStructure(edit.assignIndicators(model(), name, names));
}

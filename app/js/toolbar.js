// Bilah kecil di atas objek terpilih.
import { sameTarget } from './canvas.js';
import { byId, element, guarded, toast } from './dom.js';
import { currentLanguage, plural, t } from './language.js';
import * as edit from './model.js';
import { app, changeModel, label, model, state, undoAction } from './state.js';

// Diisi model-view.js, supaya kedua berkas tidak saling mengimpor.
let canvas;
let changeStructure;
let removeTarget;
export const connectToolbar = (view) => { ({ canvas, changeStructure, removeTarget } = view); };

let toolbarFor = null;
// Perhitungan dan penyimpanan menunggu nama yang baru diketik diterapkan.
let pendingRename = Promise.resolve();
export const renameFinished = () => pendingRename;

export function renderToolbar() {
  const bar = byId('toolbar');
  const { selection } = state;
  const exists = selection && (selection.type === 'path' ? model().paths.some((p) => p[0] === selection.from && p[1] === selection.to)
    : selection.type === 'interaction' ? edit.findInteraction(model(), selection.name) : selection.type === 'construct' ? edit.findConstruct(model(), selection.name) : edit.usedIndicators(model()).has(selection.name));
  bar.hidden = !exists;
  if (!exists) { toolbarFor = null; return; }
  const key = JSON.stringify([currentLanguage(), selection, selection.type === 'construct' && [exists.mode, exists.indicators, exists.components, edit.isComponent(model(), exists.name)], selection.type === 'path' && [model().constructs.map((c) => c.name), model().interactions]]);
  if (key !== toolbarFor) { bar.replaceChildren(...toolbarContent(selection, exists)); toolbarFor = key; }
  placeToolbar();
}

function toolbarContent(selection, construct) {
  const button = (text, run, extra = {}) => element('button', { type: 'button', onclick: guarded(run), ...extra }, text);
  const remove = button(selection.type === 'indicator' ? t('Remove from construct', 'Lepas dari konstruk') : t('Remove', 'Hapus'), () => removeTarget(selection));
  if (selection.type === 'path') {
    const reverse = () => {
      const before = model().interactions.length;
      changeStructure(edit.reversePath(model(), selection.from, selection.to));
      state.selection = { type: 'path', from: selection.to, to: selection.from };
      app.render();
      if (model().interactions.length < before) toast(t('The interaction on this path was removed.', 'Interaksi pada jalur ini dihapus.'), { action: undoAction });
    };
    return [button(t('Reverse', 'Balik arah'), reverse), moderatorSelect(selection), remove];
  }
  if (selection.type === 'interaction') return [element('span', {}, `${edit.termName(model(), construct)} → ${construct[2]}`), remove];
  if (selection.type === 'indicator') return [element('span', {}, selection.name), remove];
  const input = element('input', { value: construct.name, maxLength: 60, 'aria-label': t('Construct name', 'Nama konstruk') });
  const rename = guarded(async () => {
    await pointerReleased();
    if (input.value.trim() === construct.name || !edit.findConstruct(model(), construct.name)) return;
    try {
      const next = edit.renameConstruct(model(), construct.name, input.value);
      if (sameTarget(state.selection, selection)) state.selection = { type: 'construct', name: input.value.trim() };
      changeModel(next);
    } catch (error) { input.value = construct.name; throw error; }
  });
  input.addEventListener('change', () => { pendingRename = rename(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { input.blur(); canvas.focusTarget(state.selection); }
    if (event.key === 'Escape') { input.value = construct.name; input.blur(); }
  });
  const mode = (value, text) => button(text, () => changeModel(edit.updateConstruct(model(), construct.name, { mode: value })), { 'aria-pressed': String(construct.mode === value) });
  const members = construct.components ?? construct.indicators;
  const release = (name) => changeModel(edit.isHigher(construct) ? edit.releaseComponent(model(), construct.name, name) : edit.releaseIndicator(model(), name));
  const count = edit.isHigher(construct) ? t(plural(members.length, 'component'), `${members.length} komponen`) : t(plural(members.length, 'indicator'), `${members.length} indikator`);
  return [input, mode('reflective', t('Reflective', 'Reflektif')), mode('formative', t('Formative', 'Formatif')), 
    ...(edit.isComponent(model(), construct.name) ? [] : [button(t('Draw path', 'Tarik jalur'), async () => { await pendingRename; canvas.connect(state.selection.name); })]), remove,
    element('details', {}, element('summary', {}, count),
      element('ul', { className: 'plain' }, ...members.map((name) => element('li', {}, element('span', { title: name }, label(name)),
        button(t('Remove', 'Lepas'), () => release(name), { 'aria-label': t(`Remove ${name} from ${construct.name}`, `Lepas ${name} dari ${construct.name}`) })))))];
}

/** Pilihan moderator untuk jalur terpilih, termasuk quadratic effect. */
function moderatorSelect({ from, to }) {
  const options = edit.mainConstructs(model()).map((c) => c.name).filter((name) => name !== to && !edit.interactionProblem(model(), from, name, to));
  const text = (name) => (name === from ? t(`Quadratic effect of ${from}`, `Quadratic effect ${from}`) : t(`Moderated by ${name}`, `Dimoderasi oleh ${name}`));
  return element('select', { 'aria-label': t('Add an interaction', 'Tambah interaksi'), hidden: !options.length, onchange: guarded((event) => {
    const interaction = [from, event.target.value, to];
    state.selection = { type: 'interaction', name: edit.interactionKey(interaction) };
    changeStructure(edit.addInteraction(model(), ...interaction));
  }) }, element('option', { value: '' }, t('Add moderation…', 'Tambah moderasi…')), ...options.map((name) => element('option', { value: name }, text(name))));
}

export function placeToolbar() {
  const bar = byId('toolbar');
  if (bar.hidden || !state.selection || byId('view-model').hidden) return;
  const box = canvas.screenBox(state.selection);
  const area = byId('board').getBoundingClientRect();
  if (!box) return;
  const { offsetWidth: width, offsetHeight: height } = bar;
  const middle = { left: (box.left + box.right - width) / 2, top: (box.top + box.bottom - height) / 2 };
  const places = [
    { left: middle.left, top: box.top - height - 14 }, { left: box.right + 18, top: middle.top },
    { left: box.left - width - 14, top: middle.top }, { left: middle.left, top: box.bottom + 14 },
  ].map(({ left, top }) => ({
    left: Math.max(area.left + 6, Math.min(left, innerWidth - width - 6)), top: Math.max(area.top + 48, Math.min(top, innerHeight - height - 6)),
  }));
  // Dipilih letak pertama yang menutupi paling sedikit konstruk.
  const ovals = canvas.constructBoxes();
  const covered = ({ left, top }) => ovals.filter((o) => left < o.right && left + width > o.left && top < o.bottom && top + height > o.top).length;
  const best = places.reduce((a, b) => (covered(b) < covered(a) ? b : a));
  bar.style.left = `${best.left}px`;
  bar.style.top = `${best.top}px`;
}

// Mengganti isi bilah saat tetikus masih ditekan akan membatalkan kliknya.
let pointerDown = false;
addEventListener('pointerdown', () => { pointerDown = true; }, true);
addEventListener('pointerup', () => { pointerDown = false; }, true);
const pointerReleased = () => (pointerDown
  ? new Promise((resolve) => { addEventListener('pointerup', () => setTimeout(resolve), { once: true }); }) : Promise.resolve());

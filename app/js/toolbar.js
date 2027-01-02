// Bilah kecil di atas objek terpilih.
import { sameTarget } from './canvas.js';
import { byId, element, guarded, toast } from './dom.js';
import { currentLanguage, plural, t } from './language.js';
import { can } from './methods/registry.js';
import * as edit from './model.js';
import { app, changeModel, commit, label, model, prepared, state, undoAction } from './state.js';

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
  const key = JSON.stringify([currentLanguage(), selection, selection.type === 'construct' && [exists.mode, exists.indicators, exists.components, exists.global, exists.mode === 'formative' && freeColumns(), edit.isComponent(model(), exists.name)], selection.type === 'path' && [model().constructs.map((c) => c.name), model().interactions]]);
  if (key !== toolbarFor) { bar.replaceChildren(...toolbarContent(selection, exists)); toolbarFor = key; }
  placeToolbar();
}

function toolbarContent(selection, construct) {
  const button = (text, run, extra = {}) => element('button', { type: 'button', onclick: guarded(run), ...extra }, text);
  const remove = button(selection.type === 'indicator' ? t('Remove from construct', 'Lepas dari konstruk') : t('Remove', 'Hapus'), () => removeTarget(selection));
  if (selection.type === 'path') {
    const reverse = () => {
      const before = model().interactions;
      changeStructure(edit.reversePath(model(), selection.from, selection.to));
      state.selection = { type: 'path', from: selection.to, to: selection.from };
      app.render();
      const gone = edit.lostInteractions(before, model());
      if (gone.length) toast(t(`Also removed: ${gone.join(', ')}.`, `Ikut dihapus: ${gone.join(', ')}.`), { action: undoAction });
    };
    return [button(t('Reverse', 'Balik arah'), reverse), remove, ...(can(state.settings.method, 'interactions') ? [interactionChoices(selection)] : [])];
  }
  if (selection.type === 'interaction') return [element('span', {}, `${edit.termName(model(), construct)} → ${construct[2]}`), remove, secondChoices(construct)];
  if (selection.type === 'indicator') return [element('span', {}, selection.name), remove];
  const input = element('input', { value: construct.name, maxLength: 60, 'aria-label': t('Construct name', 'Nama konstruk') });
  const rename = guarded(async () => {
    await pointerReleased();
    if (input.value.trim() === construct.name || !edit.findConstruct(model(), construct.name)) return;
    try {
      const next = edit.renameConstruct(model(), construct.name, input.value);
      if (sameTarget(state.selection, selection)) state.selection = { type: 'construct', name: input.value.trim() };
      // Pembanding menyimpan konstruk yang sama, jadi namanya ikut berganti.
      commit({ model: next, rivals: edit.renameInRivals(state.project.rivals, construct.name, input.value) });
    } catch (error) { input.value = construct.name; throw error; }
  });
  input.addEventListener('change', () => { pendingRename = rename(); });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { input.blur(); canvas.focusTarget(state.selection); }
    if (event.key === 'Escape') { input.value = construct.name; input.blur(); }
  });
  const mode = (value, text) => button(text, () => changeModel(edit.setMode(model(), construct.name, value)), { 'aria-pressed': String(construct.mode === value) });
  const members = construct.components ?? construct.indicators;
  const release = (name) => {
    if (!edit.isHigher(construct)) return changeModel(edit.releaseIndicator(model(), name));
    changeModel(edit.releaseComponent(model(), construct.name, name));
    return toast(t(`"${name}" is a separate construct again, without paths. Connect it or remove it.`, `"${name}" menjadi konstruk terpisah lagi, tanpa jalur. Hubungkan atau hapus.`), { action: undoAction });
  };
  const count = edit.isHigher(construct) ? t(plural(members.length, 'component'), `${members.length} komponen`) : t(plural(members.length, 'indicator'), `${members.length} indikator`);
  const modes = can(state.settings.method, 'formative') ? [mode('reflective', t('Reflective', 'Reflektif')), mode('formative', t('Formative', 'Formatif'))] : [];
  return [input, ...modes,
    ...(edit.isComponent(model(), construct.name) ? [] : [button(t('Draw path', 'Tarik jalur'), async () => { await pendingRename; canvas.connect(state.selection.name); })]), remove,
    element('details', {}, element('summary', {}, count),
      element('ul', { className: 'plain' }, ...members.map((name) => element('li', {}, element('span', { title: name }, label(name)),
        button(t('Remove', 'Lepas'), () => release(name), { 'aria-label': t(`Remove ${name} from ${construct.name}`, `Lepas ${name} dari ${construct.name}`) }))))),
    ...(construct.mode === 'formative' ? [globalChoice(construct)] : [])];
}

/** Kolom yang belum dipakai model dan boleh menjadi indikator. */
const freeColumns = () => { const used = edit.usedColumns(model()); return Object.keys(prepared().raw).filter((name) => !used.has(name) && !prepared().closed.has(name)); };

/** Pertanyaan global konstruk formatif, untuk redundancy analysis. */
function globalChoice(construct) {
  const option = (value, text) => element('option', { value, selected: value === (construct.global ?? '') }, text);
  const columns = [...(construct.global ? [construct.global] : []), ...freeColumns()];
  const choose = (event) => changeModel(edit.updateConstruct(model(), construct.name, { global: event.target.value || undefined }));
  return element('label', { title: t('One question that asks about the whole concept. Redundancy analysis uses it to check the formative indicators.', 'Satu pertanyaan tentang konsep itu secara keseluruhan. Redundancy analysis memakainya untuk memeriksa indikator formatif.') },
    t('Overall question', 'Pertanyaan global'), element('select', { id: 'global-question', onchange: guarded(choose) }, option('', t('None', 'Tidak ada')), ...columns.map((name) => option(name, name))));
}

/** Pilihan moderator untuk jalur terpilih, termasuk quadratic effect. */
function interactionChoices({ from, to }) {
  const options = edit.moderators(model(), from, to);
  const text = (name) => (name === from ? t(`Quadratic effect of ${from}`, `Quadratic effect ${from}`) : t(`Moderated by ${name}`, `Dimoderasi oleh ${name}`));
  const add = (name) => {
    const isNew = name !== from && !model().paths.some((p) => p[0] === name && p[1] === to);
    const interaction = [from, name, to];
    state.selection = { type: 'interaction', name: edit.interactionKey(interaction) };
    changeStructure(edit.addInteraction(model(), ...interaction));
    if (isNew) toast(t(`The path ${name} → ${to} was added too, because moderation needs it.`, `Jalur ${name} → ${to} ikut ditambahkan karena diperlukan untuk moderasi.`), { action: undoAction });
  };
  return element('details', { hidden: !options.length }, element('summary', {}, t('Add moderation or quadratic effect', 'Tambah moderasi atau quadratic effect')),
    element('ul', { className: 'plain' }, ...options.map((name) => element('li', {}, element('button', { type: 'button', onclick: guarded(() => add(name)) }, text(name))))));
}

/** Moderator kedua untuk interaksi dua arah terpilih (interaksi tiga arah). */
function secondChoices(interaction) {
  const options = edit.secondModerators(model(), interaction);
  const add = (second) => {
    const before = model();
    const next = edit.addThreeWay(before, ...interaction, second);
    const added = next.paths.length - before.paths.length + next.interactions.length - before.interactions.length - 1;
    state.selection = { type: 'interaction', name: edit.interactionKey([...interaction, second]) };
    changeStructure(next);
    if (added) toast(t(`${plural(added, 'path or two-way interaction', 'paths and two-way interactions')} added too, because a three-way interaction needs them.`, `${added} jalur atau interaksi dua arah ikut ditambahkan karena diperlukan untuk interaksi tiga arah.`), { action: undoAction });
  };
  return element('details', { hidden: !options.length }, element('summary', {}, t('Add a second moderator (three-way interaction)', 'Tambah moderator kedua (interaksi tiga arah)')),
    element('ul', { className: 'plain' }, ...options.map((name) => element('li', {}, element('button', { type: 'button', onclick: guarded(() => add(name)) }, t(`Also moderated by ${name}`, `Dimoderasi juga oleh ${name}`))))));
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
    left: Math.max(area.left + 6, Math.min(left, innerWidth - width - 6)), top: Math.max(area.top + 48, Math.min(top, Math.min(innerHeight, area.bottom) - height - 6)),
  }));
  // Dipilih letak pertama yang menutupi paling sedikit konstruk dan angka.
  const taken = canvas.occupiedBoxes();
  const covered = ({ left, top }) => taken.filter((o) => left < o.right && left + width > o.left && top < o.bottom && top + height > o.top).length;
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

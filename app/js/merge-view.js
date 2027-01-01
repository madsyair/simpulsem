// Dialog file kedua: menambah responden, menambah kolom, atau mengganti data.
import { changeDataset } from './data-edit.js';
import { parseCodes } from './data.js';
import { addRespondents, addStep, LIKERT, withAnswers } from './dataset.js';
import { byId, element, guarded, toast } from './dom.js';
import { plural, t } from './language.js';
import { buildAppend, buildJoin, matches, nextPart } from './prepare/merge.js';
import { idMaker, nextRow } from './prepare/replay.js';
import { roleOf } from './prepare/table.js';
import { hasSeenResults, prepared, state, undoAction } from './state.js';

let incoming = null; // { file, read, replace }
const SHOWN = 6;
const listed = (names) => (names.length > SHOWN ? t(`${names.slice(0, SHOWN).join(', ')}, and ${names.length - SHOWN} more`, `${names.slice(0, SHOWN).join(', ')}, dan ${names.length - SHOWN} lainnya`) : names.join(', '));

/** Kolom asli data, dengan nama aslinya dan nama barunya bila sudah diganti. */
function originals() {
  const { columns } = state.project.dataset;
  const now = prepared().table.columns;
  return [...now.flatMap((c) => columns.filter((o) => o.id === c.id).map((o) => ({ ...o, name: c.name }))), ...columns];
}

const purpose = () => byId('merge-form').elements.purpose.value;

function build() {
  const { dataset } = state.project;
  const { file, read } = incoming;
  const base = { file, part: nextPart(dataset), newId: idMaker(dataset) };
  if (purpose() === 'rows') return { options: buildAppend(read.columns, { columns: originals() }, { ...base, firstRow: nextRow(dataset) }) };
  return buildJoin(read.columns, prepared().table, { ...base, key: byId('merge-key').value, otherKey: byId('merge-other').value });
}

function preview() {
  if (purpose() === 'replace') return t('The current data and its history are replaced. Undo brings them back.', 'Data sekarang beserta riwayatnya diganti. Undo mengembalikannya.');
  const { options, matched, unmatched, extra } = build();
  if (purpose() === 'rows') {
    const same = matches(incoming.read.columns, originals());
    const absent = state.project.dataset.columns.filter((c) => !same.some(([, own]) => own.id === c.id)).map((c) => c.name);
    return [
      t(`${plural(options.rows.length, 'respondent')} will be added. Columns with the same name: ${same.length}.`, `${options.rows.length} responden akan ditambahkan. Kolom bernama sama: ${same.length}.`),
      options.names.length ? t(`New columns, blank for the current respondents: ${listed(options.names)}.`, `Kolom baru, kosong untuk responden sekarang: ${listed(options.names)}.`) : '',
      absent.length ? t(`Not in the new file, so blank for the new respondents: ${listed(absent)}.`, `Tidak ada di file baru, jadi kosong untuk responden baru: ${listed(absent)}.`) : '',
      t('Steps already in the history, such as reversed scores, also apply to them.', 'Langkah yang sudah ada di riwayat, misalnya balik skor, juga berlaku untuk mereka.'),
    ].filter(Boolean).join(' ');
  }
  return [
    t(`${matched} of ${plural(matched + unmatched, 'respondent')} matched.`, `${matched} dari ${matched + unmatched} responden cocok.`),
    unmatched ? t(`The other ${unmatched} get blanks.`, `${unmatched} lainnya dibiarkan kosong.`) : '',
    extra ? t(`${plural(extra, 'row')} of the new file ${extra === 1 ? 'is' : 'are'} not used because nobody matches.`, `${extra} baris di file baru tidak dipakai karena tidak ada pasangannya.`) : '',
    t(`Columns added: ${listed(options.names)}.`, `Kolom yang ditambahkan: ${listed(options.names)}.`),
  ].filter(Boolean).join(' ');
}

function refresh() {
  byId('merge-keys').hidden = purpose() !== 'columns';
  const apply = byId('merge-apply');
  try { byId('merge-preview').textContent = preview(); byId('merge-preview').className = ''; apply.disabled = false; } catch (error) { byId('merge-preview').textContent = error.message; byId('merge-preview').className = 'error'; apply.disabled = true; }
}

/** Kunci yang diusulkan: pasangan kolom bernama sama yang paling banyak cocok dan tidak ganda di file baru. */
function likelyKeys(columns, table) {
  const scores = matches(columns, table.columns).map(([c, own]) => {
    const filled = c.values.filter((v) => v !== null);
    const isUnique = new Set(filled).size === filled.length && filled.length > 0;
    return { c, own, score: (isUnique ? 2 : 0) + (roleOf(table, own) === 'identifier' ? 1 : 0) };
  }).sort((a, b) => b.score - a.score);
  return scores[0];
}

/** @param {{file: string, read: object, replace: () => void}} next isi file kedua dan cara mengganti data dengannya */
export function askMerge(next, suggested) {
  incoming = next;
  const { columns } = next.read;
  const { table } = prepared();
  const likely = likelyKeys(columns, table);
  const options = (list, chosen) => list.map(([value, text]) => element('option', { value, selected: value === chosen }, text));
  byId('merge-about').textContent = `${next.file}: ${t(`${plural(columns[0].values.length, 'row')}, ${plural(columns.length, 'column')}.`, `${columns[0].values.length} baris, ${columns.length} kolom.`)}`;
  byId('merge-key').replaceChildren(...options(table.columns.map((c) => [c.id, c.name]), likely?.own.id));
  byId('merge-other').replaceChildren(...options(columns.map((c) => [c.name, c.name]), likely?.c.name));
  const same = matches(columns, originals()).length;
  byId('merge-form').elements.purpose.value = suggested ?? (same > columns.length / 2 ? 'rows' : likely?.score >= 2 ? 'columns' : 'replace');
  byId('merge-dialog').showModal();
  refresh();
}

function apply(event) {
  event.preventDefault();
  const { read, replace } = incoming;
  if (purpose() === 'replace') { byId('merge-dialog').close(); return replace(); }
  const { options } = build();
  const late = hasSeenResults() && { late: true };
  const { dataset, codes } = state.project;
  const next = purpose() === 'rows' ? addRespondents(dataset, options, late || {}) : addStep(dataset, 'join', options, late || {});
  changeDataset(read.coded.length ? withAnswers(next, LIKERT, parseCodes(codes)) : next);
  byId('merge-dialog').close();
  return toast(purpose() === 'rows' ? t(`${plural(options.rows.length, 'respondent')} added.`, `${options.rows.length} responden ditambahkan.`) : t(`${plural(options.ids.length, 'column')} added.`, `${options.ids.length} kolom ditambahkan.`), { action: undoAction });
}

export function installMerge() {
  byId('merge-form').addEventListener('submit', guarded(apply));
  byId('merge-form').addEventListener('change', refresh);
  byId('merge-cancel').addEventListener('click', () => byId('merge-dialog').close());
}

// Dialog file kedua: menambah responden, menambah kolom, atau mengganti data.
import { changeDataset } from './data-edit.js';
import { parseCodes } from './data.js';
import { addRespondents, addStep, LIKERT, withAnswers } from './dataset.js';
import { byId, element, guarded, toast } from './dom.js';
import { plural, t } from './language.js';
import { buildAppend, buildJoin, keyText, matches, nextPart } from './prepare/merge.js';
import { idMaker, nextRow } from './prepare/replay.js';
import { roleOf } from './prepare/table.js';
import { hasSeenResults, prepared, state, undoAction } from './state.js';

let incoming = null; // { file, read, replace }
const SHOWN = 6;
const listed = (names) => (names.length > SHOWN ? t(`${names.slice(0, SHOWN).join(', ')}, and ${names.length - SHOWN} more`, `${names.slice(0, SHOWN).join(', ')}, dan ${names.length - SHOWN} lainnya`) : names.join(', '));

/** Kolom sebelum langkah persiapan: dari file pertama dan file respondennya, dengan nama asli dan nama barunya. */
function originals() {
  const { columns, steps } = state.project.dataset;
  const first = steps.findIndex((s) => s.tool !== 'append');
  const added = steps.slice(0, first < 0 ? steps.length : first).filter((s) => s.on !== false).flatMap(({ options }) => options.ids.map((id, k) => ({ id, name: options.names[k], added: options.names[k], type: options.types[k], about: options.about?.[k] })));
  const known = [...columns, ...added];
  const now = prepared().table.columns;
  return [...now.flatMap((c) => known.filter((o) => o.id === c.id).map((o) => ({ ...o, name: c.name }))), ...known];
}

const purpose = () => byId('merge-form').elements.purpose.value;

function build() {
  const { dataset } = state.project;
  const { file, read } = incoming;
  const base = { file, part: nextPart(dataset), newId: idMaker(dataset) };
  if (purpose() === 'rows') return { options: buildAppend(read.columns, { columns: originals() }, { ...base, firstRow: nextRow(dataset), used: prepared().table.columns.map((c) => c.name) }) };
  return buildJoin(read.columns, prepared().table, { ...base, key: byId('merge-key').value, otherKey: byId('merge-other').value });
}

function preview() {
  if (purpose() === 'replace') return t('The current data and its history are replaced. Undo brings them back.', 'Data sekarang beserta riwayatnya diganti. Undo mengembalikannya.');
  const { options, matched, shared: twice, unmatched, extra, differs } = build();
  const shared = new Set(purpose() === 'rows' ? originals().map((c) => c.id) : []);
  const names = options.names.filter((_, k) => !shared.has(options.ids[k]));
  const fresh = incoming.read.columns.map((c) => c.name).filter((name) => (purpose() === 'rows' ? !matches(incoming.read.columns, originals()).some(([c]) => c.name === name) : name !== byId('merge-other').value));
  const renamed = names.flatMap((name, k) => (name === fresh[k] ? [] : [[fresh[k], name]]));
  const pairs = listed(renamed.map(([old, name]) => `${old} → ${name}`));
  const renames = !renamed.length ? '' : purpose() === 'rows'
    ? t(`Columns added after the first file are kept apart: ${pairs}. To fill the same column, undo that merge, add the respondents first, then merge the columns again.`, `Kolom yang ditambahkan sesudah file pertama dipisahkan: ${pairs}. Supaya masuk ke kolom yang sama, batalkan gabungan itu, tambahkan dahulu respondennya, lalu gabungkan lagi kolomnya.`)
    : t(`Already in your data, so renamed: ${pairs}.`, `Sudah ada di data Anda, jadi diberi nama lain: ${pairs}.`);
  if (purpose() === 'rows') {
    const same = matches(incoming.read.columns, originals());
    const absent = state.project.dataset.columns.filter((c) => !same.some(([, own]) => own.id === c.id)).map((c) => c.name);
    return [
      t(`${plural(options.rows.length, 'respondent')} will be added. Columns with the same name: ${same.length}.`, `${options.rows.length} responden akan ditambahkan. Kolom bernama sama: ${same.length}.`),
      names.length ? t(`New columns, blank for the current respondents: ${listed(names)}.`, `Kolom baru, kosong untuk responden sekarang: ${listed(names)}.`) : '',
      renames,
      absent.length ? t(`Not in the new file, so blank for the new respondents: ${listed(absent)}.`, `Tidak ada di file baru, jadi kosong untuk responden baru: ${listed(absent)}.`) : '',
      t('Steps already in the history, such as reversed scores, also apply to them.', 'Langkah yang sudah ada di riwayat, misalnya balik skor, juga berlaku untuk mereka.'),
    ].filter(Boolean).join(' ');
  }
  return [
    t(`${matched} of ${plural(matched + unmatched, 'respondent')} matched.`, `${matched} dari ${matched + unmatched} responden cocok.`),
    twice ? t(`Careful: ${twice} of them have the same value as another respondent, so they get the same answers. Is this column really an ID?`, `Perhatikan: ${twice} di antaranya isinya sama dengan responden lain, jadi jawabannya ikut sama. Apakah kolom ini benar-benar ID?`) : '',
    differs?.length ? t(`Careful: after matching, these columns mostly differ between the two files: ${listed(differs)}. The rows may belong to different people; check the matching column.`, `Perhatikan: setelah dicocokkan, isi kolom ini sebagian besar berbeda di kedua file: ${listed(differs)}. Barisnya mungkin milik orang yang berbeda; periksa kolom pencocoknya.`) : '',
    unmatched ? t(`The other ${unmatched} get blanks.`, `${unmatched} lainnya dibiarkan kosong.`) : '',
    extra ? t(`${plural(extra, 'row')} of the new file ${extra === 1 ? 'is' : 'are'} not used because nobody matches.`, `${extra} baris di file baru tidak dipakai karena tidak ada pasangannya.`) : '',
    t(`Columns added: ${listed(names)}.`, `Kolom yang ditambahkan: ${listed(names)}.`),
    renames,
  ].filter(Boolean).join(' ');
}

function refresh() {
  byId('merge-keys').hidden = purpose() !== 'columns';
  const apply = byId('merge-apply');
  try { byId('merge-preview').textContent = preview(); byId('merge-preview').className = ''; apply.disabled = false; } catch (error) { byId('merge-preview').textContent = error.message; byId('merge-preview').className = 'error'; apply.disabled = true; }
}

const ID_NAME = /^((id|kode|code|no\.?|nomor|number)[ _.-]*(responden|respondent|mahasiswa|peserta|siswa|student|participant|anggota|member)|(responden|respondent|student|participant)[ _.-]*(id|code|number)|id)$/i;
/**
 * Kunci yang diusulkan: kolom identitas lebih dahulu, walau isinya ganda, supaya
 * yang ganda disebut. Kolom lain hanya bila setiap orang isinya berbeda.
 */
function likelyKeys(columns, table) {
  const isUnique = (values) => { const filled = values.filter((v) => v !== null); return filled.length > 0 && new Set(filled).size === filled.length; };
  const isCounter = (values) => values.every((v, k) => Number(v) === k + 1); // nomor baris, bukan orangnya
  const rank = ([c, own]) => {
    const unique = isUnique(c.values) && isUnique(table.cells[own.id]);
    return (roleOf(table, own) === 'identifier' ? 4 : ID_NAME.test(own.name.trim()) ? 3 : 0) + (unique ? (isCounter(c.values) ? 0.25 : 0.5) : 0);
  };
  return matches(columns, table.columns).map((pair) => ({ c: pair[0], own: pair[1], rank: rank(pair) })).filter((pair) => pair.rank).sort((a, b) => b.rank - a.rank)[0];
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
  const mine = likely && new Set(table.cells[likely.own.id].map(keyText));
  const isSamePeople = likely?.rank >= 3 && likely.c.values.filter((v) => v !== null && mine.has(keyText(v))).length > likely.c.values.length / 2;
  byId('merge-form').elements.purpose.value = suggested ?? (isSamePeople ? 'columns' : same > columns.length / 2 ? 'rows' : likely ? 'columns' : 'replace');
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
  // Angka janggal di file kedua ditanyakan di Ringkasan, seperti pada file pertama.
  const { import: notes } = state.project;
  const suspects = [...new Set([...notes.suspects, ...(read.notes?.suspects ?? [])])];
  changeDataset(read.coded.length ? withAnswers(next, LIKERT, parseCodes(codes)) : next, { extras: { import: { ...notes, suspects } } });
  byId('merge-dialog').close();
  byId('prepare-menu').firstElementChild.focus();
  if (read.message) return toast(read.message.text, read.message);
  return toast(purpose() === 'rows' ? t(`${plural(options.rows.length, 'respondent')} added.`, `${options.rows.length} responden ditambahkan.`) : t(`${plural(options.ids.length, 'column')} added.`, `${options.ids.length} kolom ditambahkan.`), { action: undoAction });
}

export function installMerge() {
  byId('merge-form').addEventListener('submit', guarded(apply));
  byId('merge-form').addEventListener('change', refresh);
  byId('merge-cancel').addEventListener('click', () => byId('merge-dialog').close());
}

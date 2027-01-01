// Struktur dan riwayat: ukuran data, langkah persiapan, dan kalimat untuk laporan.
import { moveStep, removeStep, rowsChanged, switchStep } from './data-edit.js';
import { summariseSteps } from './dataset.js';
import { byId, element, guarded } from './dom.js';
import { addZone, beginDrag } from './drag.js';
import { parseCodes } from './data.js';
import { plural, t } from './language.js';
import { toolOf } from './prepare/registry.js';
import { identityColumns } from './prepare/replay.js';
import { ROLES, roleOf, roleText, TYPES, typeText } from './prepare/table.js';
import { prepared, state, versions } from './state.js';

/** Kolom yang isinya tidak boleh tampil: identitas menurut data ini, dan menurut peran yang berlaku sekarang. */
export function secretColumns(dataset, codes) {
  const now = state.project;
  const current = now.dataset?.cells === dataset.cells ? identityColumns(now.dataset, parseCodes(now.codes)) : [];
  return new Set([...identityColumns(dataset, parseCodes(codes)), ...current]);
}
const sentenceOf = ({ step, options, before }, secret) => toolOf(step.tool).sentence(options, before, (id) => secret.has(id));

/**
 * Langkah persiapan sebagai kalimat untuk bagian metode.
 * @param {{data: object, dataset: object, codes: string, versions: number}} preparation keadaan data saat hasil dihitung
 */
export function preparationLines({ data, dataset, codes, versions: count }) {
  const own = data.table.columns.filter((c) => c.missing?.length).map((c) => `${c.name} ${c.missing.join('; ')}`);
  const missing = [codes, ...own].filter(Boolean).join(', ');
  const first = [
    ...(missing ? [t(`Read as missing values: ${missing}.`, `Dibaca sebagai missing value: ${missing}.`)] : []),
    ...(count > 1 ? [t(`Results were calculated for ${count} different versions of this data; this report shows one of them.`, `Hasil pernah dihitung untuk ${count} versi data yang berbeda; laporan ini menampilkan salah satunya.`)] : []),
  ];
  const off = dataset.steps.filter((step) => !step.on && step.late).length;
  if (off) first.push(t(`${plural(off, 'step')} ${off === 1 ? 'was' : 'were'} switched off after results had been seen.`, `${off} langkah dimatikan setelah hasil dilihat.`));
  if (!data.trail.length) return first;
  const secret = secretColumns(dataset, codes);
  const { original, edits, emptied, late } = summariseSteps(data, dataset);
  const typed = !dataset.source.file;
  const lines = [...first, ...(typed ? [t('The data were typed or pasted in SimpulSEM, so the edited cells include the first entry.', 'Data diketik atau ditempel di SimpulSEM, jadi sel yang disunting mencakup pengisian pertamanya.')] : []), t(`Data prepared in SimpulSEM: ${plural(original, 'respondent')} in the original data, ${data.table.rows.length} after preparation${edits ? `, ${plural(edits, 'cell')} edited${emptied ? ` (${emptied} made blank)` : ''}` : ''}. Changes made outside SimpulSEM cannot be known.`,
    `Data disiapkan di SimpulSEM: ${original} responden di data asli, ${data.table.rows.length} setelah persiapan${edits ? `, ${edits} sel disunting${emptied ? ` (${emptied} dikosongkan)` : ''}` : ''}. Perubahan di luar SimpulSEM tidak dapat diketahui.`)];
  for (const entry of data.trail) {
    const { step, before, after } = entry;
    const removed = toolOf(step.tool).removes ? ` ${rowsChanged(before, after)}` : '';
    lines.push(`${sentenceOf(entry, secret)}.${removed}${step.reason ? ` ${t('Reason', 'Alasan')}: ${step.reason}.` : ''}${step.late ? ` (${t('after seeing results', 'setelah melihat hasil')})` : ''}`);
  }
  if (late) lines.push(t(`${plural(late, 'step')} ${late === 1 ? 'was' : 'were'} made after results had been seen.`, `${late} langkah dibuat setelah hasil dilihat.`));
  return lines;
}

const count = (list, text, of) => list.map((key) => [key, of(key)]).filter(([, n]) => n).map(([key, n]) => `${text(key)} ${n}`).join(', ');

export function renderHistory() {
  const data = prepared();
  const { dataset } = state.project;
  const { table, trail } = data;
  const size = summariseSteps(data, dataset);
  const fact = (title, text) => [element('dt', {}, title), element('dd', {}, text)];
  byId('structure').replaceChildren(
    ...fact(t('Source', 'Sumber'), [dataset.source.file ?? t('typed in SimpulSEM or an older project', 'diketik di SimpulSEM atau project lama'), dataset.source.sheet && `sheet ${dataset.source.sheet}`].filter(Boolean).join(', ')),
    ...fact(t('Respondents', 'Responden'), size.original === table.rows.length ? String(table.rows.length) : t(`${table.rows.length} (${size.original} in the original data)`, `${table.rows.length} (${size.original} di data asli)`)),
    ...fact(t('Columns', 'Kolom'), String(table.columns.length)),
    ...fact(t('By type', 'Menurut tipe'), count(TYPES, typeText, (type) => table.columns.filter((c) => c.type === type).length)),
    ...fact(t('By role', 'Menurut peran'), count(ROLES, roleText, (role) => table.columns.filter((c) => (!c.role && Object.hasOwn(data.categories, c.name) ? 'group' : roleOf(table, c)) === role).length)),
    ...fact(t('Cells edited', 'Sel disunting'), String(size.edits)),
    ...fact(t('Versions calculated', 'Versi data yang dihitung'), String(versions().length)),
  );
  const secret = secretColumns(dataset, state.project.codes);
  const played = new Map(trail.map((entry) => [entry.step, entry]));
  const shown = (step) => (played.has(step) ? sentenceOf(played.get(step), secret) : (step.on ? t('Not needed now', 'Tidak diperlukan sekarang') : t('Switched off', 'Dimatikan')) + (toolOf(step.tool).title ? `: ${toolOf(step.tool).title()}` : ''));
  const focused = byId('steps').contains(document.activeElement) ? document.activeElement.dataset.key : null;
  byId('steps').replaceChildren(...dataset.steps.map((step, k) => {
    const entry = played.get(step);
    const notes = [entry && toolOf(step.tool).removes && rowsChanged(entry.before, entry.after), step.reason && `${t('Reason', 'Alasan')}: ${step.reason}`, step.late && t('Made after seeing results', 'Dibuat setelah melihat hasil')].filter(Boolean);
    const shift = (place, sign, text) => element('button', { type: 'button', className: 'shift', 'data-key': `${step.id}${sign}`, 'aria-label': text, title: text, disabled: place < 0 || place >= dataset.steps.length, onclick: guarded(() => moveStep(step.id, place)) }, sign);
    return element('li', { className: step.on ? '' : 'off', 'data-step': step.id, onpointerdown: (event) => { if (!event.target.closest('button, input')) beginDrag(event, { kind: 'step', id: step.id }, { text: t(`Step ${k + 1}`, `Langkah ${k + 1}`) }); } },
      element('input', { type: 'checkbox', checked: step.on, 'aria-label': t(`Use step ${k + 1}`, `Pakai langkah ${k + 1}`), onchange: guarded((event) => { try { switchStep(step.id, event.target.checked); } catch (error) { event.target.checked = step.on; throw error; } }) }),
      element('div', {}, element('span', {}, shown(step)), ...notes.map((note) => element('p', { className: 'muted' }, note))),
      shift(k - 1, '↑', t(`Move step ${k + 1} up`, `Naikkan langkah ${k + 1}`)), shift(k + 1, '↓', t(`Move step ${k + 1} down`, `Turunkan langkah ${k + 1}`)),
      element('button', { type: 'button', onclick: guarded(() => removeStep(step.id)), 'aria-label': t(`Remove step ${k + 1}`, `Hapus langkah ${k + 1}`) }, t('Remove', 'Hapus')));
  }));
  if (focused) { const same = byId('steps').querySelector(`[data-key="${CSS.escape(focused)}"]`); (same?.disabled ? same.parentElement.querySelector('.shift:not([disabled])') : same)?.focus(); }
  byId('steps-none').hidden = dataset.steps.length > 0;
}

const isBelow = (node, { clientY }) => { const box = node.getBoundingClientRect(); return clientY > box.top + box.height / 2; };
addZone({
  nodes: ({ kind }) => (kind === 'step' ? [...byId('steps').children] : []),
  accepts: ({ id }, node) => (node.dataset.step === id ? null : true),
  over: (load, node, event) => { node.dataset.side = isBelow(node, event) ? 'after' : 'before'; },
  drop: guarded(({ id }, node, event) => {
    const others = state.project.dataset.steps.filter((s) => s.id !== id);
    moveStep(id, others.findIndex((s) => s.id === node.dataset.step) + (isBelow(node, event) ? 1 : 0));
  }),
});

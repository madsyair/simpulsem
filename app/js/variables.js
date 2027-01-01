// Variabel: satu baris per kolom, berisi keterangan yang dapat diubah.
import { addDataStep } from './data-edit.js';
import { parseValues, valuesText } from './dataset.js';
import { byId, element, guarded, toast } from './dom.js';
import { t } from './language.js';
import { MEASURES, measureOf, measureText, parseCell, ROLES, roleOf, roleText, TYPES, typeText } from './prepare/table.js';
import { prepared } from './state.js';

const number = (text) => {
  if (!text.trim()) return undefined;
  const parsed = parseCell(text, 'number');
  if (!parsed) throw new Error(t('Enter a number.', 'Isi angka.'));
  return parsed.value;
};
const codes = (text) => text.split(/[;\s]+/).filter(Boolean).map(number);

/** Isian yang menyimpan perubahannya sendiri; yang ditolak dikembalikan ke isi semula. */
function field(column, title, value, change, { options, guessed } = {}) {
  const label = `${title}: ${column.name}`;
  const save = (event) => {
    try { addDataStep('variable', { columns: [column.id], changes: change(event.target.value) }); } catch (error) { event.target.value = guessed ? '' : value; toast(error.message, { isError: true }); }
  };
  const key = `${column.id}-${title}`;
  if (options) {
    return element('td', {}, element('select', { 'aria-label': label, 'data-key': key, className: guessed ? 'guessed' : '', title: guessed ? t('Suggested from the contents; choose to confirm', 'Usulan dari isi kolom; pilih untuk menetapkan') : '', onchange: save },
      ...(guessed ? [element('option', { value: '', selected: true, disabled: true }, `${options[value]}?`)] : []),
      ...Object.entries(options).map(([name, text]) => element('option', { value: name, selected: !guessed && name === value }, text))));
  }
  return element('td', {}, element('input', { value, title: value, 'aria-label': label, 'data-key': key, autocomplete: 'off', onchange: save }));
}

const choices = (list, text) => Object.fromEntries(list.map((name) => [name, text(name)]));

export function renderVariables() {
  const { table, categories } = prepared();
  const titles = [t('Name', 'Nama'), 'Label', t('Type', 'Tipe'), t('Role', 'Peran'), t('Measurement', 'Skala pengukuran'), t('Lowest', 'Terendah'), t('Highest', 'Tertinggi'), t('Value labels', 'Label nilai'), t('Missing codes', 'Kode missing')];
  const [name, label, type, role, measure, low, high, values, missing] = titles;
  const text = (value) => (value === undefined ? '' : String(value));
  const holder = byId('variables-table');
  const held = holder.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  const place = [holder.scrollTop, holder.scrollLeft];
  const needle = byId('variables-find').value.trim().toLowerCase();
  const shownRole = (c) => (!c.role && Object.hasOwn(categories, c.name) ? 'group' : roleOf(table, c));
  const shown = table.columns.filter((c) => !needle || `${c.name} ${c.label ?? ''}`.toLowerCase().includes(needle));
  holder.replaceChildren(element('table', { className: 'variables' },
    element('thead', {}, element('tr', {}, ...titles.map((title) => element('th', { scope: 'col' }, title)))),
    element('tbody', {}, ...shown.map((c) => element('tr', {},
      field(c, name, c.name, (v) => ({ name: v.trim() })),
      field(c, label, c.label ?? '', (v) => ({ label: v.trim() })),
      field(c, type, c.type, (v) => ({ type: v }), { options: choices(TYPES, typeText) }),
      field(c, role, shownRole(c), (v) => ({ role: v }), { options: choices(ROLES, roleText), guessed: !c.role || c.guessed }),
      field(c, measure, measureOf(table, c), (v) => ({ measure: v }), { options: choices(MEASURES, measureText), guessed: !c.measure }),
      field(c, low, text(c.low), (v) => ({ low: number(v) ?? null })),
      field(c, high, text(c.high), (v) => ({ high: number(v) ?? null })),
      field(c, values, valuesText(c.values), (v) => ({ values: parseValues(v, c.type) })),
      field(c, missing, (c.missing ?? []).join('; '), (v) => ({ missing: codes(v) })))))));
  [holder.scrollTop, holder.scrollLeft] = place;
  if (held) holder.querySelector(`[data-key="${CSS.escape(held)}"]`)?.focus();
}

export function installVariables(openTool) {
  byId('variables-find').addEventListener('input', renderVariables);
  byId('variables-many').addEventListener('click', guarded(() => openTool('properties')));
}

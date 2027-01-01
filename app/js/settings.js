// Menu pengaturan, dibuat dari definisi metode (methods/).
import { byId, element } from './dom.js';
import { t } from './language.js';
import { METHODS, methodOf } from './methods/registry.js';

const textOf = (text) => (typeof text === 'function' ? text() : text);
const PLACES = ['main', 'advanced', 'extra'];

function control(setting, value, onChange) {
  const { id, options } = setting;
  const input = options
    ? element('select', { id }, ...options.map(([allowed, text]) => element('option', { value: String(allowed), selected: allowed === value }, textOf(text))))
    : element('input', { id, type: 'number', min: setting.min, max: setting.max, step: 1, value: String(value) });
  input.addEventListener('change', () => onChange({ [id]: options ? options.find(([allowed]) => String(allowed) === input.value)[0] : input.value === '' ? NaN : Number(input.value) }));
  return [element('label', { className: 'field', htmlFor: id }, textOf(setting.label)), input];
}

let drawn = null;
/** @param {(change: object) => void} onChange menerima pengaturan yang berubah; `method` mengganti seluruh menu */
export function renderSettings(settings, language, onChange) {
  const shown = methodOf(settings.method).settings.filter((setting) => setting.when?.(settings) ?? true);
  // Bila hanya nilainya yang berubah, kontrolnya tidak diganti supaya urutan Tab tidak terputus.
  const key = JSON.stringify([language, settings.method, shown.map(({ id }) => id)]);
  if (key === drawn) {
    for (const { id } of shown) if (!Object.is(Number(byId(id).value), settings[id]) && byId(id).value !== String(settings[id])) byId(id).value = Number.isNaN(settings[id]) ? '' : String(settings[id]);
    return;
  }
  drawn = key;
  const held = document.activeElement?.id;
  const chooser = METHODS.length > 1 ? control({ id: 'method', label: () => t('Analysis', 'Analisis'), options: METHODS.map((m) => [m.key, m.title]) }, settings.method, onChange) : [];
  for (const place of PLACES) {
    const own = shown.filter((setting) => (setting.place ?? 'main') === place);
    byId(`settings-${place}`).replaceChildren(...(place === 'main' ? chooser : []), ...own.flatMap((setting) => control(setting, settings[setting.id], onChange)));
  }
  if (held && document.activeElement === document.body) byId(held)?.focus();
}

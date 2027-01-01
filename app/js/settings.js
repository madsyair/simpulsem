// Pengaturan analisis. Pengaturan baru cukup ditambahkan di sini, di
// index.html (kontrol dengan id yang sama), dan di DEFAULT_SETTINGS pada
// R/settings.R.
import { byId } from './dom.js';

const text = (value) => value;
const number = (value) => (value === '' ? NaN : Number(value));
const SETTINGS = {
  scheme: { initial: 'path', read: text }, consistent: { initial: false, read: (value) => value === 'true' },
  missing: { initial: 'mean', read: text }, bootstrap: { initial: 5000, read: number },
  level: { initial: 0.95, read: number }, seed: { initial: 123, read: number }, ipma: { initial: 'none', read: text },
};
const ids = Object.keys(SETTINGS);
const collect = (value) => Object.fromEntries(ids.map((id) => [id, value(id)]));

export const DEFAULT_SETTINGS = collect((id) => SETTINGS[id].initial);
export const readSettings = () => collect((id) => SETTINGS[id].read(byId(id).value));
export const writeSettings = (settings) => ids.forEach((id) => { byId(id).value = String(settings[id]); });
export const seedIsValid = ({ seed }) => Number.isInteger(seed) && seed >= 0;
export const onSettingsChange = (action) => ids.forEach((id) => byId(id).addEventListener('change', action));

/** Pengaturan dari berkas proyek; bila ada yang tidak dikenal, dipakai bawaan. Yang belum ada di versi lama memakai nilai awalnya. */
export function validSettings(stored) {
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  const allowed = (id) => (id === 'seed' ? seedIsValid(settings) : [...byId(id).options].some((o) => o.value === String(settings[id])));
  return ids.every(allowed) ? collect((id) => settings[id]) : { ...DEFAULT_SETTINGS };
}

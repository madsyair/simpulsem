// Daftar metode analisis (ADR-010). Setiap metode berisi:
//   key, title  nama di file project dan di layar
//   settings    kontrol menu: { id, label, initial, options: [[nilai, teks]] }, atau
//               { id, label, initial, min, max } untuk bilangan bulat;
//               when(settings): kontrol hanya tampil bila benar;
//               place: 'advanced' atau 'extra' (bawaan: terlihat langsung)
//   features    alat kanvas yang berlaku: formative, interactions, higher, groups
//   problem()   syarat model tambahan: { message, construct, kind } atau null
//   lines()     kalimat metode untuk laporan
// Perhitungannya ada di R/method-*.R dengan key yang sama.
import { pls } from './pls.js';

export const METHODS = [pls];
export const DEFAULT_METHOD = METHODS[0].key;
export const isMethod = (key) => METHODS.some((method) => method.key === key);
export const methodOf = (key = DEFAULT_METHOD) => METHODS.find((method) => method.key === key) ?? METHODS[0];
export const can = (key, feature) => methodOf(key).features.includes(feature);

export const defaultSettings = (key = DEFAULT_METHOD) => ({ method: key, ...Object.fromEntries(methodOf(key).settings.map(({ id, initial }) => [id, initial])) });

const isValid = (setting, value) => (setting.options ? setting.options.some(([allowed]) => allowed === value) : Number.isInteger(value) && value >= setting.min && value <= setting.max);

/** Pengaturan yang tidak sah, atau undefined. */
export const wrongSetting = (settings) => methodOf(settings.method).settings.find((setting) => (setting.when?.(settings) ?? true) && !isValid(setting, settings[setting.id]));

/** Pengaturan dari file project; bila ada yang tidak dikenal, dipakai bawaan. Yang belum ada di versi lama memakai nilai awalnya. */
export function validSettings(stored, key = DEFAULT_METHOD) {
  const initial = defaultSettings(key);
  const settings = Object.fromEntries(Object.keys(initial).map((id) => [id, id === 'method' ? key : stored?.[id] ?? initial[id]]));
  return wrongSetting(settings) ? initial : settings;
}

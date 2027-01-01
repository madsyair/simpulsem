// Data responden: kode kosong, ringkasan kolom, dan nama pendek butir.
import { t } from './language.js';

const LONG_NAME = 12;

/** "-99; -98" menjadi [-99, -98]. */
export function parseCodes(text) {
  const parts = text.replaceAll('\u2212', '-').split(/[;,\s]+/).filter(Boolean);
  const codes = parts.map(Number);
  const wrong = parts.filter((_, k) => !Number.isFinite(codes[k]));
  if (wrong.length) throw new Error(t(`Codes must be numbers, e.g. -99; -98. Check: ${wrong.join(', ')}`, `Kode harus berupa angka, misalnya -99; -98. Periksa: ${wrong.join(', ')}`));
  return codes;
}

export function applyCodes(raw, codes) {
  if (!codes.length) return raw;
  return Object.fromEntries(Object.entries(raw).map(([name, values]) => [name, values.map((v) => (codes.includes(v) ? null : v))]));
}

export const respondents = (data) => Object.values(data)[0].length;

export function summarise(data) {
  return Object.entries(data).map(([name, values]) => {
    const known = values.filter((v) => v !== null);
    const over = (combine) => (known.length ? known.reduce(combine) : null);
    return {
      name, missing: values.length - known.length, mean: known.length ? over((a, b) => a + b) / known.length : null,
      min: over((a, b) => Math.min(a, b)), max: over((a, b) => Math.max(a, b)),
      distinct: new Set(known).size,
    };
  });
}

export const countCode = (raw, code) => Object.values(raw).reduce((sum, values) => sum + values.filter((v) => v === code).length, 0);

const numbered = new WeakMap();
/**
 * Nama panjang, misalnya kalimat pertanyaan, ditampilkan sebagai P1, P2, ...
 * menurut urutan kolom angka di file, juga setelah kolomnya dipindahkan. Kolom yang tidak dipakai tetap menempati nomornya,
 * dan hasil balik skor memakai nomor kolom asalnya: P4 menjadi P4_r.
 */
export function shortName(table, name) {
  if (name.length <= LONG_NAME) return name;
  if (!numbered.has(table)) {
    const order = ({ id }) => Number(id.slice(1)) || 0;
    const own = table.columns.filter((c) => c.type === 'number' && !c.from).sort((a, b) => order(a) - order(b));
    const places = new Map(own.map((c, k) => [c.id, `P${k + 1}`]));
    numbered.set(table, new Map(table.columns.map((c) => [c.name, c.from ? `${places.get(c.from) ?? c.name}_r` : places.get(c.id)])));
  }
  return numbered.get(table).get(name) ?? name; // komponen bukan kolom data
}

export const isData = (data) => data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length > 0
  && Object.values(data).every((values) => Array.isArray(values) && values.length === Object.values(data)[0].length
    && values.length > 0 && values.every((v) => v === null || Number.isFinite(v)));

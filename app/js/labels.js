// Angka hasil yang ditampilkan di kanvas.
import { formatNumber, formatP } from './format.js';
import { t } from './language.js';
import { state } from './state.js';

export const pathLabels = () => ({ estimate: t('Coefficient', 'Koefisien'), both: t('Coefficient (p value)', 'Koefisien (p value)'), t: 't', f2: 'f²', none: t('None', 'Tanpa angka') });
export const constructLabels = () => ({ r2: 'R²', ave: 'AVE', rho_c: 'rho_C', none: t('None', 'Tanpa angka') });

/** Tabel hasil sebagai peta agar kanvas mudah mengambil angkanya. */
export function resultLabels(output) {
  const lookup = (key, by) => {
    const table = output.tables.find((t) => t.key === key);
    if (!table) return new Map();
    const columns = Object.fromEntries(table.keys.map((k, i) => [k, [table.values[i]].flat()]));
    return new Map([...columns[by[0]].keys()].map((row) => [by.map((k) => columns[k][row]).join('\n'),
      Object.fromEntries(table.keys.map((k) => [k, columns[k][row]]))]));
  };
  const uncertain = new Set(output.answers.filter((a) => a.code === 'unsupported').map((a) => a.edge.join('\n')));
  const paths = lookup('paths', ['from', 'to']);
  const r2 = lookup('r2', ['construct']);
  const reliability = lookup('reliability', ['construct']);
  const indicators = lookup('indicators', ['indicator']);
  const shown = (value) => (typeof value === 'number' ? formatNumber(value) : null);
  return {
    path(from, to) {
      const row = paths.get(`${from}\n${to}`);
      if (!row) return null;
      const text = state.pathLabel === 'both' ? `${formatNumber(row.estimate)} (${formatP(row.p)})` : shown(row[state.pathLabel]);
      return { text, uncertain: uncertain.has(`${from}\n${to}`) };
    },
    construct(name) {
      const value = shown((state.constructLabel === 'r2' ? r2 : reliability).get(name)?.[state.constructLabel]);
      return value && `${constructLabels()[state.constructLabel]} ${value}`;
    },
    indicator(name, mode) {
      const row = indicators.get(name);
      return row && formatNumber(mode === 'formative' ? row.weight : row.loading, 2);
    },
  };
}

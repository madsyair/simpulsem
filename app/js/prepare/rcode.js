// Menulis nilai JavaScript sebagai kode R.
export const quote = (text) => JSON.stringify(String(text));
const scalar = (value) => (value === null || value === undefined ? 'NA' : typeof value === 'number' ? String(value) : quote(value));
const PER_LINE = 12;

/** Vektor R. Daftar panjang dipecah menjadi beberapa baris. */
export function vector(values) {
  const parts = values.map(scalar);
  if (parts.length === 1) return parts[0];
  const lines = [];
  for (let k = 0; k < parts.length; k += PER_LINE) lines.push(parts.slice(k, k + PER_LINE).join(', '));
  return `c(${lines.join(',\n  ')})`;
}

export const call = (name, ...args) => `data <- ${name}(data, ${args.join(', ')})`;

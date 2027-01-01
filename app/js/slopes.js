// Grafik simple slope (moderasi) dan kurva quadratic effect sebagai SVG mandiri.
import { formatNumber } from './format.js';
import { t } from './language.js';

const FRAME = { width: 520, height: 324, left: 68, right: 160, top: 42, bottom: 48 };
const LINES = [
  { level: 1, text: '+1 SD', color: '#b04a00', dash: '' },
  { level: 0, text: 'mean', color: '#52636e', dash: '7 4' },
  { level: -1, text: '−1 SD', color: '#14506b', dash: '2 4' },
];
// Empat garis interaksi tiga arah: warna menurut moderator pertama, pola garis menurut moderator kedua.
const pairStyle = ({ moderator, second }) => ({ color: LINES.find((line) => line.level === moderator).color, dash: second > 0 ? '' : '7 4', signs: [moderator, second].map((level) => LINES.find((line) => line.level === level).text) });
const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Nilai prediksi Y (baku) pada X dan M baku, dengan prediktor lain di reratanya. */
export function curves({ predictor, moderator, effects, lines }) {
  if (lines) return lines.map((line) => ({ ...pairStyle(line), text: pairStyle(line).signs.join(' / '), at: (x) => line.height + line.slope * x }));
  // Hasil kali dikurangi reratanya, seperti di fit_interactions() R.
  const [bx, bm, interaction, mean] = effects;
  if (predictor === moderator) return [{ ...LINES[0], text: '', at: (x) => bx * x + interaction * (x * x - mean) }];
  return LINES.map((line) => ({ ...line, at: (x) => bx * x + bm * line.level + interaction * (x * line.level - mean) }));
}

// Gaya teks ditulis inline karena stylesheet kanvas juga mengatur elemen text.
export function slopeChart(row) {
  const lines = curves(row);
  const quadratic = lines.length === 1;
  const reach = quadratic ? 2 : 1;
  const xs = Array.from({ length: 41 }, (_, k) => -reach + (2 * reach * k) / 40);
  const values = lines.flatMap((line) => xs.map(line.at));
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const half = Math.max(0.5, (Math.max(...values) - Math.min(...values)) * 0.6);
  const px = (x) => FRAME.left + ((x + reach) / (2 * reach)) * (FRAME.width - FRAME.left - FRAME.right);
  const py = (y) => FRAME.top + ((middle + half - y) / (2 * half)) * (FRAME.height - FRAME.top - FRAME.bottom);
  const ticks = [middle - half * 0.8, middle, middle + half * 0.8];
  // Label di ujung garis digeser agar tidak saling menimpa.
  const ends = lines.map((line) => ({ line, y: py(line.at(reach)) })).sort((a, b) => a.y - b.y);
  ends.forEach((end, k) => { if (k && end.y - ends[k - 1].y < 16) end.y = ends[k - 1].y + 16; });
  const both = row.second ? `${row.moderator} / ${row.second}` : row.moderator;
  const title = quadratic ? `${row.predictor}² → ${row.target}` : `${row.predictor} → ${row.target} × ${both}`;
  const heading = quadratic ? t(`Quadratic effect of ${row.predictor} on ${row.target}`, `Quadratic effect ${row.predictor} terhadap ${row.target}`) : t(`${row.predictor} and ${row.target} by level of ${row.second ? `${row.moderator} and ${row.second}` : row.moderator}`, `${row.predictor} dan ${row.target} menurut tingkat ${row.second ? `${row.moderator} dan ${row.second}` : row.moderator}`);
  const bottom = FRAME.height - FRAME.bottom;
  const right = FRAME.width - FRAME.right;
  const short = (name) => escape(name.length > 13 ? `${name.slice(0, 12)}…` : name);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}" role="img" aria-label="${escape(title)}" style="font:12px system-ui,'Segoe UI',sans-serif">`
    + `<text x="${FRAME.left}" y="16" style="font-weight:600;fill:#17242d;text-anchor:start">${escape(heading)}</text>`
    + ticks.map((y) => `<path d="M${FRAME.left} ${py(y)}H${right}" stroke="#dde5e9"/><text x="${FRAME.left - 8}" y="${py(y)}" style="text-anchor:end;dominant-baseline:central;fill:#52636e">${formatNumber(y, 2)}</text>`).join('')
    + `<path d="M${FRAME.left} ${bottom}H${right}" stroke="#52636e"/>`
    + [-reach, 0, reach].map((x) => `<text x="${px(x)}" y="${bottom + 16}" style="text-anchor:middle;fill:#52636e">${x === 0 ? 'mean' : `${x < 0 ? '−' : '+'}${reach} SD`}</text>`).join('')
    + `<text x="${(FRAME.left + right) / 2}" y="${bottom + 36}" style="text-anchor:middle;fill:#17242d;font-weight:600">${escape(row.predictor)}</text>`
    + `<text x="12" y="${(FRAME.top + bottom) / 2}" transform="rotate(-90 12 ${(FRAME.top + bottom) / 2})" style="text-anchor:middle;fill:#17242d;font-weight:600">${escape(row.target)}</text>`
    + lines.map((line) => `<path d="${xs.map((x, k) => `${k ? 'L' : 'M'}${px(x).toFixed(1)} ${py(line.at(x)).toFixed(1)}`).join('')}" fill="none" stroke="${line.color}" stroke-width="2.5" stroke-dasharray="${line.dash}"/>`).join('')
    + ends.map(({ line, y }) => (line.text ? `<text x="${right + 8}" y="${y}" style="dominant-baseline:central;fill:${line.color};font-weight:600;text-anchor:start">${row.second ? '' : `${short(row.moderator)} `}${line.text}</text>` : '')).join('')
    + (row.second ? `<text x="${right + 8}" y="${FRAME.top - 10}" style="text-anchor:start;fill:#52636e">${escape(both.length > 22 ? `${both.slice(0, 21)}…` : both)}</text>` : '')
    + '</svg>';
}

export const slopeNote = () => t('Predicted values in standard deviations, with the other predictors at their means. Other interactions are not drawn.', 'Nilai prediksi dalam satuan simpangan baku, dengan prediktor lain pada rata-ratanya. Interaksi lain tidak digambar.');

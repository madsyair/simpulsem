// Peta importance-performance untuk setiap konstruk tujuan, sebagai SVG mandiri.
import { formatNumber } from './format.js';
import { t } from './language.js';

const FRAME = { width: 520, height: 360, left: 62, right: 24, top: 44, bottom: 52 };
const LABEL_GAP = 15;
const LABEL_SPACE = 150;
const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Baris tabel IPMA dari R dikelompokkan per tujuan; hanya yang punya paling sedikit dua konstruk. */
export function ipmaGroups(table) {
  const [targets, constructs, importance, performance] = table.values.map((v) => [v].flat());
  const groups = new Map();
  targets.forEach((target, k) => groups.set(target, [...(groups.get(target) ?? []), { name: constructs[k], importance: importance[k], performance: performance[k] }]));
  return [...groups].filter(([, points]) => points.length > 1);
}

function range(values, pad) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const margin = Math.max((high - low) * 0.25, pad);
  return [low - margin, high + margin];
}

// Gaya ditulis inline karena stylesheet kanvas juga mengatur elemen text.
const text = (x, y, content, style = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" style="text-anchor:middle;dominant-baseline:central;fill:#52636e;${style}">${content}</text>`;

/** Pada cIPMA, konstruk yang harus ada digambar sebagai lingkaran putih; luasnya mengikuti persentase responden di bawah tingkat yang diperlukan. */
function look(row) {
  if (!row?.necessary) return { r: 6, paint: 'fill="#14506b" stroke="#fff" stroke-width="1.5"' };
  return { r: 6 + 16 * Math.sqrt((row.below ?? 0) / 100), paint: 'fill="#fff" stroke="#14506b" stroke-width="2"' };
}

/**
 * `averages` dan `sound` (pengukuran layak ditafsirkan) berasal dari R, sama dengan yang dipakai temuannya.
 * `needs` berisi baris cIPMA untuk tujuan ini, atau null untuk IPMA biasa.
 */
export function ipmaChart([target, points], { averages, sound }, needs = null) {
  const average = averages.find((row) => row.target === target);
  const [x0, x1] = range(points.map((p) => p.importance), 0.05);
  const [low, high] = range(points.map((p) => p.performance), 5);
  const [y0, y1] = [Math.max(0, low), Math.min(100, high)];
  const right = FRAME.width - FRAME.right;
  const bottom = FRAME.height - FRAME.bottom;
  const px = (x) => FRAME.left + ((x - x0) / (x1 - x0)) * (right - FRAME.left);
  const py = (y) => bottom - ((y - y0) / (y1 - y0)) * (bottom - FRAME.top);
  const [mx, my] = [px(average.importance), py(average.performance)];
  const shade = Math.max(mx, px(0)); // hanya hubungan positif yang bisa menjadi prioritas
  const title = escape(needs ? t(`IPMA and NCA for ${target}`, `IPMA dan NCA untuk ${target}`) : t(`Importance and performance for ${target}`, `Importance dan performance untuk ${target}`));
  // Label ditaruh di kanan titik, atau di kiri bila terpotong, lalu digeser agar tidak bertumpuk.
  const labels = points.map((p) => ({ name: p.name.length > 20 ? `${p.name.slice(0, 19)}…` : p.name, x: px(p.importance), y: py(p.performance), gap: look(needs?.find((row) => row.construct === p.name)).r + 5 })).sort((a, b) => a.y - b.y);
  labels.forEach((label, k) => {
    const near = labels.slice(0, k).filter((other) => Math.abs(other.x - label.x) < LABEL_SPACE);
    label.y = Math.max(label.y, ...near.map((other) => (label.y - other.y < LABEL_GAP ? other.y + LABEL_GAP : 0)));
  });
  const dark = 'font-weight:600;fill:#17242d;';
  const middle = (FRAME.top + bottom) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}" role="img" aria-label="${title}" style="font:12px system-ui,'Segoe UI',sans-serif">`
    + text(FRAME.left, 14, title, `${dark}text-anchor:start`)
    + (sound ? `<rect x="${shade}" y="${my}" width="${Math.max(0, right - shade)}" height="${bottom - my}" fill="#fbf1de"/>`
      + text(right - 6, bottom - 12, t('discuss first', 'bahas lebih dulu'), 'fill:#7a4a00;text-anchor:end') : '')
    + `<path d="M${FRAME.left} ${FRAME.top}V${bottom}H${right}" fill="none" stroke="#52636e"/>`
    + `<path d="M${mx} ${FRAME.top}V${bottom}M${FRAME.left} ${my}H${right}" stroke="#52636e" stroke-dasharray="4 4"/>`
    + [x0, (x0 + x1) / 2, x1].map((x) => text(px(x), bottom + 14, formatNumber(x, 2))).join('')
    + [y0, (y0 + y1) / 2, y1].map((y) => text(FRAME.left - 8, py(y), formatNumber(y, 0), 'text-anchor:end')).join('')
    + text((FRAME.left + right) / 2, bottom + 36, 'Importance (unstandardized total effect)', dark)
    + `<g transform="rotate(-90 16 ${middle})">${text(16, middle, 'Performance (0–100)', dark)}</g>`
    + points.map((p) => ({ p, ...look(needs?.find((row) => row.construct === p.name)) })).sort((a, b) => b.r - a.r)
      .map(({ p, r, paint }) => `<circle cx="${px(p.importance).toFixed(1)}" cy="${py(p.performance).toFixed(1)}" r="${r.toFixed(1)}" ${paint}/>`).join('')
    + labels.map(({ name, x, y, gap }) => (x > right - LABEL_SPACE ? text(x - gap, y, escape(name), 'fill:#17242d;text-anchor:end') : text(x + gap, y, escape(name), 'fill:#17242d;text-anchor:start'))).join('')
    + '</svg>';
}

export const ipmaNote = () => t('Dashed lines are the averages. The shaded area holds constructs that matter more than average but perform below average. Dots close to a line hardly differ from the average.',
  'Garis putus-putus adalah rata-rata. Area berwarna memuat konstruk yang lebih penting dari rata-rata tetapi performance-nya di bawah rata-rata. Titik yang dekat garis hampir sama dengan rata-rata.');

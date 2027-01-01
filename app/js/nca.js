// Grafik necessary condition analysis (NCA) sebagai SVG mandiri: sebaran skor dan garis batasnya.
import { formatNumber, formatP } from './format.js';
import { t } from './language.js';

const FRAME = { width: 330, height: 300, left: 62, right: 22, top: 46, bottom: 48 };
const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const short = (name) => escape(name.length > 26 ? `${name.slice(0, 25)}…` : name);
const RIGHT = FRAME.width - FRAME.right;
const BOTTOM = FRAME.height - FRAME.bottom;
const px = (x) => FRAME.left + (x / 100) * (RIGHT - FRAME.left);
const py = (y) => BOTTOM - (y / 100) * (BOTTOM - FRAME.top);
const at = (x, y) => `${px(x).toFixed(1)} ${py(y).toFixed(1)}`;

/** Ruas garis CR-FDH yang berada di dalam grafik; nilainya di x = 0 dan x = 100. */
function straight([start, end]) {
  const slope = (end - start) / 100;
  const inside = (y) => Math.min(100, Math.max(0, (y - start) / slope));
  const [from, to] = [inside(0), inside(100)];
  return `M${at(from, start + slope * from)}L${at(to, start + slope * to)}`;
}

/** Garis CE-FDH: naik setiap kali nilai tertinggi yang pernah muncul bertambah. */
const steps = (xs, ys) => xs.map((x, k) => `${k ? `H${px(x).toFixed(1)}V${py(ys[k]).toFixed(1)}` : `M${at(x, 0)}V${py(ys[k]).toFixed(1)}`}`).join('') + `H${RIGHT}`;

// Gaya ditulis inline karena stylesheet kanvas juga mengatur elemen text.
const text = (x, y, content, style = '') => `<text x="${x}" y="${y}" style="text-anchor:middle;fill:#52636e;${style}">${content}</text>`;

/** @param {{x: number[], y: number[], peer_x: number[], peer_y: number[], line: number[], effect: number, p: number, necessary: boolean}} plot dalam persen rentang skor */
export function ncaChart(plot) {
  const title = `${plot.construct} → ${plot.target}`;
  const dark = 'font-weight:600;fill:#17242d;';
  const middle = (FRAME.top + BOTTOM) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAME.width} ${FRAME.height}" width="${FRAME.width}" height="${FRAME.height}" role="img" aria-label="${escape(title)}" style="font:12px system-ui,'Segoe UI',sans-serif">`
    + text(FRAME.left, 14, short(title), `${dark}text-anchor:start`)
    + text(FRAME.left, 31, `d = ${formatNumber(plot.effect)}, p ${/^</.test(formatP(plot.p)) ? '' : '= '}${escape(formatP(plot.p))}${plot.necessary ? t(' (necessary)', ' (harus ada)') : ''}`, 'text-anchor:start')
    + `<path d="M${FRAME.left} ${FRAME.top}V${BOTTOM}H${RIGHT}" fill="none" stroke="#52636e"/>`
    + `<path d="${plot.x.map((x, k) => `M${at(x, plot.y[k])}h0`).join('')}" stroke="#14506b" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>`
    + `<path d="${plot.line.length ? straight(plot.line) : steps(plot.peer_x, plot.peer_y)}" fill="none" stroke="#b04a00" stroke-width="2"/>`
    + [0, 50, 100].map((v) => text(px(v), BOTTOM + 15, `${v}%`) + text(FRAME.left - 6, py(v) + 4, `${v}%`, 'text-anchor:end')).join('')
    + text((FRAME.left + RIGHT) / 2, BOTTOM + 36, short(plot.construct), dark)
    + `<g transform="rotate(-90 14 ${middle})">${text(14, middle, short(plot.target), dark)}</g></svg>`;
}

const asList = (value) => [value].flat();
export const ncaCharts = ({ plots }) => plots.map((plot) => ncaChart({ ...plot, ...Object.fromEntries(['x', 'y', 'peer_x', 'peer_y', 'line'].map((key) => [key, asList(plot[key] ?? [])])) }));

const unsound = () => t('Fix the measurement model first. Until then, these plots are not interpreted.', 'Perbaiki dahulu model pengukurannya. Sebelum itu, grafik ini belum ditafsirkan.');
export const ncaNote = ({ sound }) => [t('Each dot is a respondent; the axes run from the lowest to the highest score in your data. The orange line is the ceiling. The empty corner above it shows that a high target does not occur when the condition is low; the larger that corner, the larger d.',
  'Setiap titik adalah responden; sumbunya dari skor terendah sampai tertinggi di data Anda. Garis oranye adalah garis batas (ceiling line). Sudut kosong di atasnya menunjukkan bahwa tujuan yang tinggi tidak muncul bila syaratnya rendah; makin luas sudut itu, makin besar d.'), ...(sound ? [] : [unsound()])].join(' ');
export const cipmaNote = ({ goal, sound }) => (sound
  ? t(`White circles are necessary constructs. The larger the circle, the more respondents are below the level needed for the target to reach ${goal} out of 100. Start with large circles. Filled dots are not necessary; read them as in the IPMA.`,
    `Lingkaran putih adalah konstruk yang harus ada. Makin besar lingkarannya, makin banyak responden yang belum mencapai tingkat yang diperlukan supaya tujuan mencapai ${goal} dari 100. Mulailah dari lingkaran besar. Titik penuh tidak harus ada; bacalah seperti pada IPMA.`)
  : unsound());

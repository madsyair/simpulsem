// Pemeriksaan data. Yang ditemukan ditunjukkan; keputusannya di tangan peneliti.
import { formatNumber } from './format.js';
import { plural, t } from './language.js';
import { repeats } from './prepare/rows.js';
import { columnOf, indicatorsOf, names, parseCell, roleOf } from './prepare/table.js';

const SHOWN = 8;
const some = (list) => list.slice(0, SHOWN).join(', ') + (list.length > SHOWN ? ', …' : '');

/**
 * Skewness dan excess kurtosis dengan koreksi sampel (F-15), seperti SmartPLS,
 * SPSS, dan Excel. null bila kurang dari empat jawaban atau semuanya sama.
 */
export function shape(values) {
  const known = values.filter((v) => v !== null);
  const n = known.length;
  const mean = known.reduce((a, b) => a + b, 0) / n;
  const moment = (power) => known.reduce((sum, v) => sum + (v - mean) ** power, 0) / n;
  const spread = moment(2);
  if (n < 4 || spread <= 1e-20 * (1 + mean ** 2)) return null;
  const g1 = moment(3) / spread ** 1.5;
  const g2 = moment(4) / spread ** 2 - 3;
  return { skewness: (Math.sqrt(n * (n - 1)) / (n - 2)) * g1, kurtosis: ((n - 1) / ((n - 2) * (n - 3))) * ((n + 1) * g2 + 6) };
}

/** Responden yang memberi jawaban sama di semua pertanyaan (F-16), dihitung sebelum skornya dibalik. */
export function straightLiners(table, columns) {
  const originals = columns.map((c) => table.cells[c.from && columnOf(table, c.from) ? c.from : c.id]);
  return table.rows.filter((_, k) => {
    const answered = originals.map((values) => values[k]).filter((v) => v !== null);
    return answered.length >= 2 && new Set(answered).size === 1;
  });
}

const SCALE_TOP = 10; // jawaban kuesioner yang lazim paling tinggi 10
const RARE = 0.05;
/** Sel di luar skala yang dicatat; tanpa catatan, hanya nilai langka yang jelas janggal, misalnya 55 di antara 1 sampai 5. */
export function outOfScale(table, column) {
  const values = table.cells[column.id];
  const known = values.filter((v) => v !== null);
  const scaled = Number.isFinite(column.low) && Number.isFinite(column.high);
  const odd = scaled ? (v) => v < column.low || v > column.high : (v) => v > SCALE_TOP || v < 0;
  const found = values.flatMap((v, k) => (v !== null && odd(v) ? [{ row: table.rows[k], column: column.id, value: v }] : []));
  return scaled || found.length <= RARE * known.length ? found : [];
}

const LARGE_SHAPE = 2;
const NEARLY = 0.9;

/** @returns {Array<{key, status, title, text, cell?, tool?, values?}>} cell: sel yang dituju tombol; tool: alat yang dibuka */
export function checkData(table) {
  const findings = [];
  const add = (key, status, title, text, action = {}) => findings.push({ key, status, title, text, ...action });
  const questions = indicatorsOf(table);
  const ids = questions.map((c) => c.id);

  for (const c of table.columns.filter((column) => column.type === 'text' && roleOf(table, column) !== 'identifier')) {
    const known = table.cells[c.id].flatMap((v, k) => (v === null ? [] : [{ v, row: table.rows[k] }]));
    const wrong = known.filter(({ v }) => !parseCell(v, 'number'));
    if (wrong.length && wrong.length <= (1 - NEARLY) * known.length) {
      add('type', 'warn', t(`"${c.name}" is read as text`, `"${c.name}" dibaca sebagai teks`), t(`Almost all answers are numbers, except respondent ${some(wrong.map(({ v, row }) => `${row} ("${v}")`))}. Fix them, then change the type to Number.`,
        `Hampir semua jawabannya angka, kecuali responden ${some(wrong.map(({ v, row }) => `${row} ("${v}")`))}. Perbaiki, lalu ubah tipenya menjadi Angka.`), { cell: { row: wrong[0].row, column: c.id } });
    }
  }
  for (const c of questions) {
    const wrong = outOfScale(table, c);
    if (wrong.length) {
      const scale = Number.isFinite(c.low) && Number.isFinite(c.high) ? `${c.low} ${t('to', 'sampai')} ${c.high}` : t('the usual answers', 'jawaban lainnya');
      add('range', 'warn', t(`${c.name}: ${plural(wrong.length, 'value')} outside ${scale}`, `${c.name}: ${wrong.length} nilai di luar ${scale}`),
        `${t('Respondent', 'Responden')} ${some(wrong.map(({ row, value }) => `${row} (${value})`))}.`, { cell: wrong[0] });
    }
  }
  const unscaled = questions.filter((c) => !Number.isFinite(c.low) || !Number.isFinite(c.high));
  if (unscaled.length) {
    add('scale', 'info', t(`Answer scale not recorded for ${plural(unscaled.length, 'column')}`, `Skala jawaban ${unscaled.length} kolom belum dicatat`),
      t('With the scale of your questionnaire, values outside it can be found with certainty.', 'Dengan skala kuesioner, nilai di luarnya dapat ditemukan dengan pasti.'), { tool: 'properties' });
  }
  for (const c of questions) {
    const known = table.cells[c.id].filter((v) => v !== null);
    if (known.length && new Set(known).size === 1) add('constant', 'bad', t(`${c.name}: everyone gave the same answer`, `${c.name}: semua jawabannya sama`), t('A column without variation cannot be an indicator.', 'Kolom tanpa variasi tidak dapat menjadi indikator.'));
    if (!known.length) add('constant', 'bad', t(`${c.name} is empty`, `${c.name} kosong`), t('An empty column cannot be an indicator.', 'Kolom kosong tidak dapat menjadi indikator.'));
  }
  const gaps = questions.map((c) => ({ name: c.name, count: table.cells[c.id].filter((v) => v === null).length })).filter((g) => g.count).sort((a, b) => b.count - a.count);
  if (gaps.length) {
    const share = (count) => `${formatNumber((100 * count) / table.rows.length, 1)}%`;
    const perRow = table.rows.map((row, k) => ({ row, count: ids.filter((id) => table.cells[id][k] === null).length })).sort((a, b) => b.count - a.count);
    add('missing', 'info', t(`Missing values in ${plural(gaps.length, 'column')}`, `Missing value di ${gaps.length} kolom`),
      t(`Most: ${some(gaps.map((g) => `${g.name} ${share(g.count)}`))}. The respondent with the most missing answers is ${perRow[0].row} (${perRow[0].count} of ${ids.length}).`,
        `Terbanyak: ${some(gaps.map((g) => `${g.name} ${share(g.count)}`))}. Responden dengan jawaban kosong terbanyak: ${perRow[0].row} (${perRow[0].count} dari ${ids.length}).`), { tool: 'sparse' });
  }
  const identity = table.columns.filter((c) => roleOf(table, c) === 'identifier').map((c) => c.id);
  for (const columns of [ids, ...identity.map((id) => [id])].filter((list) => list.length)) {
    const same = repeats(table, columns);
    if (same.length) {
      const where = columns === ids ? t('every indicator', 'semua indikator') : names(table, columns);
      add('duplicates', 'warn', t(`${plural(same.length, 'respondent')} the same as an earlier one`, `${same.length} responden sama dengan responden sebelumnya`),
        t(`Identical in ${where}: ${some(same.map((s) => `${s.row} = ${s.same}`))}. They may have filled in the questionnaire twice.`, `Sama di ${where}: ${some(same.map((s) => `${s.row} = ${s.same}`))}. Mungkin mengisi kuesioner dua kali.`), { tool: 'duplicates', values: { columns } });
    }
  }
  const flat = questions.length >= 2 ? straightLiners(table, questions) : [];
  if (flat.length) {
    add('straight', 'warn', t(`${plural(flat.length, 'respondent')} gave one answer to every question`, `${flat.length} responden memberi jawaban yang sama untuk semua pertanyaan`),
      t(`Straight-lining: respondent ${some(flat)}. Read their other answers before you decide; identical answers can be sincere.`, `Straight-lining: responden ${some(flat)}. Baca jawaban lainnya sebelum memutuskan; jawaban seragam bisa saja jujur.`), { cell: { row: flat[0], column: ids[0] } });
  }
  const skewed = questions.map((c) => ({ name: c.name, ...shape(table.cells[c.id]) })).filter((s) => Math.abs(s.skewness) > LARGE_SHAPE || Math.abs(s.kurtosis) > LARGE_SHAPE);
  if (skewed.length) {
    add('shape', 'info', t(`Very uneven answers in ${plural(skewed.length, 'column')}`, `Sebaran jawaban sangat timpang di ${skewed.length} kolom`),
      t(`Skewness and excess kurtosis: ${some(skewed.map((s) => `${s.name} ${formatNumber(s.skewness, 2)} and ${formatNumber(s.kurtosis, 2)}`))}. PLS-SEM does not need normal data, so this is no reason to remove respondents.`,
        `Skewness dan excess kurtosis: ${some(skewed.map((s) => `${s.name} ${formatNumber(s.skewness, 2)} dan ${formatNumber(s.kurtosis, 2)}`))}. PLS-SEM tidak mensyaratkan data normal, jadi ini bukan alasan menghapus responden.`));
  }
  return findings;
}

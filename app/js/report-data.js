// Persiapan data di hasil dan laporan: kalimat metode, dan perbandingan
// koefisien dengan dan tanpa penghapusan responden.
import { formatNumber } from './format.js';
import { preparationLines } from './history.js';
import { plural, t } from './language.js';

/** @param {{data, dataset, code, everyone: {n, paths}|null}} preparation */
export function withPreparation(output, preparation) {
  const full = { ...output, preparation: preparationLines(preparation) };
  const { everyone, data } = preparation;
  if (!everyone) return full;
  const kept = output.answers.map((a) => a.estimate);
  const all = [everyone.paths].flat();
  const change = kept.map((value, k) => value - all[k]);
  const largest = change.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const removed = everyone.n - output.sample.n_used;
  const late = data.trail.some(({ step }) => step.late);
  const table = {
    key: 'exclusions', stage: 'solution', title: t('Path coefficients with and without the removed respondents', 'Koefisien jalur dengan dan tanpa responden yang dihapus'),
    note: t('Large differences mean that your conclusion depends on who was removed. Report both.', 'Selisih yang besar berarti kesimpulan Anda bergantung pada siapa yang dihapus. Laporkan keduanya.'),
    keys: ['path', 'kept', 'all', 'change'], types: ['text', 'number', 'number', 'number'],
    labels: [t('Path', 'Jalur'), t(`After removal (n = ${output.sample.n_used})`, `Setelah penghapusan (n = ${output.sample.n_used})`), t(`Everyone (n = ${everyone.n})`, `Semua responden (n = ${everyone.n})`), t('Difference', 'Selisih')],
    values: [output.answers.map((a) => a.edge.join(' → ')), kept, all, change], flags: Array.from({ length: 4 }, () => kept.map(() => '')),
  };
  const finding = {
    stage: 'solution', status: late ? 'warn' : 'info', table: 'exclusions', title: t('Respondents were removed', 'Ada responden yang dihapus'),
    text: t(`${plural(removed, 'respondent')} removed during data preparation. The path coefficients change by at most ${formatNumber(largest)}.${late ? ' Some data steps were made after results had been seen; say so in your report.' : ''}`,
      `${removed} responden dihapus saat persiapan data. Koefisien jalur berubah paling banyak ${formatNumber(largest)}.${late ? ' Sebagian langkah data dibuat setelah hasil dilihat; sebutkan di laporan.' : ''}`),
  };
  const after = output.findings.findLastIndex((f) => f.stage === 'solution') + 1;
  return { ...full, findings: output.findings.toSpliced(after, 0, finding), tables: [table, ...output.tables] };
}

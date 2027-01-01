// Persiapan data di hasil dan laporan: kalimat metode, dan perbandingan
// koefisien dengan dan tanpa penghapusan responden.
import { summariseSteps } from './dataset.js';
import { formatNumber } from './format.js';
import { preparationLines } from './history.js';
import { plural, t } from './language.js';

/** @param {{data, dataset, codes, versions, everyone: {n, paths}|{reason}|null}} preparation */
export function withPreparation(output, preparation) {
  const { everyone, data, dataset } = preparation;
  const removed = everyone ? summariseSteps(data, dataset).removed.reduce((sum, { count }) => sum + count, 0) : 0;
  const late = data.trail.some(({ step }) => step.late);
  const extra = late ? t(' Some data steps were made after results had been seen; say so in your report.', ' Sebagian langkah data dibuat setelah hasil dilihat; sebutkan di laporan.') : '';
  const many = t(`${plural(removed, 'respondent')} ${removed === 1 ? 'was' : 'were'} removed during data preparation.`, `${removed} responden dihapus saat persiapan data.`);
  const finding = (text, table) => ({ stage: 'solution', status: late || !table ? 'warn' : 'info', table, title: t('Respondents were removed', 'Ada responden yang dihapus'), text: `${many} ${text}${extra}` });
  const parts = { findings: [], tables: [] };
  if (everyone && !everyone.paths) {
    parts.findings.push(finding(`${t('The path coefficients with all respondents could not be calculated, so the effect of the removal is unknown.', 'Koefisien jalur dengan semua responden tidak dapat dihitung, jadi pengaruh penghapusannya tidak diketahui.')} ${everyone.reason}`.trim()));
  } else if (everyone) {
    const kept = output.answers.map((a) => a.estimate);
    const all = [everyone.paths].flat();
    const change = kept.map((value, k) => value - all[k]);
    const largest = change.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    parts.tables.push({
      key: 'exclusions', stage: 'solution', title: t('Path coefficients with and without the removed respondents', 'Koefisien jalur dengan dan tanpa responden yang dihapus'),
      note: t('Only the coefficients are compared, not their significance. To compare that too, switch off the removal under Structure and history and calculate again. Report both results.',
        'Yang dibandingkan hanya koefisiennya, bukan signifikansinya. Untuk membandingkan signifikansinya, matikan langkah penghapusan di Struktur dan riwayat, lalu hitung lagi. Laporkan kedua hasilnya.'),
      keys: ['path', 'kept', 'all', 'change'], types: ['text', 'number', 'number', 'number'],
      labels: [t('Path', 'Jalur'), t(`After removal (${output.sample.n_used} used)`, `Setelah penghapusan (${output.sample.n_used} dipakai)`), t(`All respondents (${everyone.n} used)`, `Semua responden (${everyone.n} dipakai)`), t('Difference', 'Selisih')],
      values: [output.answers.map((a) => a.edge.join(' → ')), kept, all, change], flags: Array.from({ length: 4 }, () => kept.map(() => '')),
    });
    parts.findings.push(finding(t(`The path coefficients change by at most ${formatNumber(largest)}. Even a small change can move a path across the significance limit.`,
      `Koefisien jalur berubah paling banyak ${formatNumber(largest)}. Perubahan kecil pun dapat membuat suatu jalur melewati batas signifikansi.`), 'exclusions'));
  }
  const after = output.findings.findLastIndex((f) => f.stage === 'solution') + 1;
  const result = { ...output, findings: output.findings.toSpliced(after, 0, ...parts.findings), tables: [...parts.tables, ...output.tables] };
  // Dibaca ulang setiap kali, supaya kolom yang baru dinyatakan identitas langsung tertutup.
  return Object.defineProperty(result, 'preparation', { enumerable: true, get: () => preparationLines(preparation) });
}

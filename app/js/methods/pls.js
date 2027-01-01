// Metode PLS-SEM dan PLSc menurut kontrak di registry.js.
import { formatCount, formatNumber } from '../format.js';
import { t } from '../language.js';

const scale = (low, high) => [`${low}-${high}`, () => t(`Answer scale ${low} to ${high}`, `Skala jawaban ${low} sampai ${high}`)];

export const pls = {
  key: 'pls',
  title: 'PLS-SEM',
  settings: [
    { id: 'consistent', label: () => t('Method', 'Metode'), initial: false, options: [[false, 'PLS-SEM'], [true, 'Consistent PLS (PLSc)']] },
    { id: 'bootstrap', label: 'Bootstrap samples', initial: 5000, options: [[0, () => t('No bootstrapping', 'Tanpa bootstrapping')], [500, () => t('500 (quick look)', '500 (coba cepat)')], [5000, () => t('5000 (for reporting)', '5000 (untuk laporan)')], [10000, '10000']] },
    { id: 'scheme', place: 'advanced', label: 'Weighting scheme', initial: 'path', options: [['path', () => t('Path (recommended)', 'Path (disarankan)')], ['factor', 'Factor'], ['centroid', 'Centroid']] },
    { id: 'missing', place: 'advanced', label: 'Missing values', initial: 'mean', options: [['mean', 'Mean replacement'], ['casewise', 'Casewise deletion']] },
    { id: 'level', place: 'advanced', label: 'Confidence level', initial: 0.95, options: [[0.9, '90%'], [0.95, '95%'], [0.99, '99%']] },
    { id: 'seed', place: 'advanced', label: 'Random seed', initial: 123, min: 0, max: 1e9 },
    { id: 'ipma', place: 'extra', label: 'Importance-performance map (IPMA)', initial: 'none', options: [
      ['none', () => t('Do not show', 'Tidak ditampilkan')], ['columns', () => t('Each column\u2019s own scale (Variables)', 'Skala setiap kolom (tabel Variabel)')],
      scale(1, 5), scale(1, 7), scale(1, 4), scale(1, 6), scale(1, 10), scale(0, 10),
      ['data', () => t('Lowest and highest value in the data', 'Nilai terkecil dan terbesar di data')]] },
  ],
  features: ['formative', 'interactions', 'higher', 'groups'],
  problem: () => null,
  /** Kalimat metode yang khas; kalimat data, kelompok, dan versi ditulis report.js. */
  lines({ settings, sample, interactions, higher }) {
    const method = settings.consistent ? 'Consistent PLS (PLSc)' : 'PLS-SEM';
    const treatment = settings.missing === 'mean' ? 'mean replacement' : 'casewise deletion';
    const lines = [
      t(`${method}, ${settings.scheme} weighting scheme, standardized indicators.`, `${method}, weighting scheme ${settings.scheme}, indikator distandardisasi.`),
      t(`${sample.n_used} of ${sample.n_total} respondents used; ${sample.n_missing} missing value${sample.n_missing === 1 ? '' : 's'}, handled by ${treatment}.`,
        `${sample.n_used} dari ${sample.n_total} responden dipakai; ${sample.n_missing} missing value, ditangani dengan ${treatment}.`),
    ];
    if (higher) lines.push(t('Higher-order constructs estimated with the disjoint two-stage approach.', 'Higher-order construct diestimasi dengan disjoint two-stage approach.'));
    if (interactions.length) lines.push(t('Interactions and quadratic effects estimated with the two-stage approach: products of standardized construct scores, not standardized again.',
      'Interaksi dan quadratic effect diestimasi dengan two-stage approach: hasil kali skor konstruk baku, tanpa distandardisasi ulang.'));
    if (settings.bootstrap) {
      const [samples, level] = [formatCount(settings.bootstrap), formatNumber(settings.level * 100, 0)];
      lines.push(t(`Bootstrapping with ${samples} samples, ${level}% percentile intervals, construct signs set by the sum of their indicators in every sample, random seed ${settings.seed}.`,
        `Bootstrapping ${samples} sampel, percentile interval ${level}%, tanda konstruk ditentukan oleh jumlah indikatornya di setiap sampel, random seed ${settings.seed}.`));
    }
    return lines;
  },
};

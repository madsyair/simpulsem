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
      ['none', () => t('Do not show', 'Tidak ditampilkan')], ['columns', () => t('Own scale per column', 'Skala setiap kolom')],
      scale(1, 5), scale(1, 7), scale(1, 4), scale(1, 6), scale(1, 10), scale(0, 10),
      ['data', () => t('Lowest and highest value in the data', 'Nilai terkecil dan terbesar di data')]] },
    { id: 'nca', place: 'extra', label: 'Necessary condition analysis (NCA)', initial: 'none', options: [
      ['none', () => t('Do not show', 'Tidak ditampilkan')], ['ce_fdh', () => t('CE-FDH line (answer scales)', 'Garis CE-FDH (skala jawaban)')], ['cr_fdh', () => t('CR-FDH line (straight)', 'Garis CR-FDH (lurus)')]] },
    { id: 'nca_target', place: 'extra', label: () => t('Target level for IPMA and NCA together (1 to 100)', 'Sasaran untuk gabungan IPMA dan NCA (1 sampai 100)'), initial: 85, min: 1, max: 100, when: ({ nca, ipma }) => nca !== 'none' && ipma !== 'none' },
    { id: 'copula', place: 'extra', label: 'Gaussian copula', initial: false, options: [[false, () => t('Do not check', 'Tidak diperiksa')], [true, () => t('Check for endogeneity', 'Periksa endogenitas')]] },
  ],
  features: ['formative', 'interactions', 'higher', 'groups'],
  problem: () => null,
  /** Kalimat metode yang khas; kalimat data, kelompok, dan versi ditulis report.js. */
  lines({ settings, sample, interactions, higher, nca, tables }) {
    const method = settings.consistent ? 'Consistent PLS (PLSc)' : 'PLS-SEM';
    const treatment = settings.missing === 'mean' ? 'mean replacement' : 'casewise deletion';
    const redundancy = tables.some((table) => table.key === 'redundancy');
    const lines = [
      t(`${method}, ${settings.scheme} weighting scheme, standardized indicators.`, `${method}, weighting scheme ${settings.scheme}, indikator distandardisasi.`),
      t(`${sample.n_used} of ${sample.n_total} respondents used; ${sample.n_missing} missing value${sample.n_missing === 1 ? '' : 's'}, handled by ${treatment}.`,
        `${sample.n_used} dari ${sample.n_total} responden dipakai; ${sample.n_missing} missing value, ditangani dengan ${treatment}.`),
    ];
    if (settings.consistent && interactions.length) lines.push(t('Measurement error is also removed from products of construct scores (Dijkstra and Schermelleh-Engel, 2014).',
      'Measurement error juga dikeluarkan dari hasil kali skor konstruk (Dijkstra dan Schermelleh-Engel, 2014).'));
    if (settings.consistent && higher) lines.push(t('Measurement error is also removed from higher-order constructs (Van Riel et al., 2017).',
      'Measurement error juga dikeluarkan dari higher-order construct (Van Riel dkk., 2017).'));
    if (higher) lines.push(t('Higher-order constructs estimated with the disjoint two-stage approach.', 'Higher-order construct diestimasi dengan disjoint two-stage approach.'));
    if (interactions.length) lines.push(t('Interactions and quadratic effects estimated with the two-stage approach: products of standardized construct scores, not standardized again.',
      'Interaksi dan quadratic effect diestimasi dengan two-stage approach: hasil kali skor konstruk baku, tanpa distandardisasi ulang.'));
    if (interactions.some((row) => row.second)) lines.push(t(`Three-way interactions include all main effects and two-way interactions; slopes are compared at ±1 SD of both moderators${settings.bootstrap ? ' with the Holm correction' : ''} (Dawson, 2014).`,
      `Interaksi tiga arah memuat semua main effect dan interaksi dua arahnya; slope dibandingkan pada ±1 SD kedua moderator${settings.bootstrap ? ' dengan koreksi Holm' : ''} (Dawson, 2014).`));
    if (settings.bootstrap) {
      const [samples, level] = [formatCount(settings.bootstrap), formatNumber(settings.level * 100, 0)];
      lines.push(t(`Bootstrapping with ${samples} samples, ${level}% percentile intervals, construct signs set by the sum of their indicators in every sample, random seed ${settings.seed}.`,
        `Bootstrapping ${samples} sampel, percentile interval ${level}%, tanda konstruk ditentukan oleh jumlah indikatornya di setiap sampel, random seed ${settings.seed}.`));
    }
    if (redundancy) lines.push(t('Convergent validity of formative constructs checked with a redundancy analysis against one overall question.', 'Validitas konvergen konstruk formatif diperiksa dengan redundancy analysis terhadap satu pertanyaan global.'));
    if (nca) {
      lines.push(t(`NCA on construct scores with the ${settings.nca === 'ce_fdh' ? 'CE-FDH' : 'CR-FDH'} ceiling line and ${formatCount(nca.samples)} permutations.`,
        `NCA atas skor konstruk dengan garis batas ${settings.nca === 'ce_fdh' ? 'CE-FDH' : 'CR-FDH'} dan ${formatCount(nca.samples)} permutasi.`));
      if (nca.map) lines.push(t(`cIPMA follows Hauff et al. (2024), with a target level of ${nca.goal} out of 100.`, `cIPMA mengikuti Hauff dkk. (2024), dengan sasaran ${nca.goal} dari 100.`));
    }
    if (settings.copula && !settings.consistent) {
      lines.push(t('Endogeneity checked with one Gaussian copula term at a time, with the adjusted empirical distribution of Liengaard et al. (2025).',
        'Endogenitas diperiksa dengan satu suku Gaussian copula setiap kali, memakai distribusi empiris terkoreksi dari Liengaard dkk. (2025).'));
    }
    return lines;
  },
};

// Format file SimpulSEM. Keduanya arsip ZIP yang isinya tetap dapat dibaca
// tanpa aplikasi ini:
//   .simpul      project: data, riwayat persiapan, model, dan pengaturan
//   .simpuldata  data saja: data dan riwayat persiapannya
// Isi: simpulsem.json (jenis dan versi format), data.csv (isi asli), data.json
// (kolom dan langkah), dan pada project juga project.json.
import { plainCsv, readPlainCsv, tableRows } from './dataset.js';
import { t } from './language.js';
import { mergedFiles } from './prepare/replay.js';
import { unpack, zip, zipEntries } from './zip.js';

// Format 2 menambah interaksi dan higher-order construct, format 3 perbandingan
// kelompok, format 4 riwayat persiapan data dan bentuk arsip ini.
export const PROJECT_FORMAT = 4;
const INFO = 'simpulsem.json';
const README = `SimpulSEM file (ZIP archive). Open it with SimpulSEM: https://madsyair.github.io/simpulsem/
data.csv      original data (UTF-8, comma, decimal point, blank = missing)
data.json     columns and data preparation steps
project.json  model and settings (project files only)

File SimpulSEM (arsip ZIP). Buka dengan SimpulSEM: https://madsyair.github.io/simpulsem/
data.csv      data asli (UTF-8, koma, desimal titik, kosong = missing value)
data.json     kolom dan langkah persiapan data
project.json  model dan pengaturan (hanya pada file project)
`;

const json = (value) => `${JSON.stringify(value, null, 1)}\n`;
export const damagedFile = () => new Error(t('This is not a SimpulSEM file, or the file is damaged.', 'Ini bukan file SimpulSEM atau isinya rusak.'));

/** Isi asli dataset sebagai CSV baku. */
export const originalCsv = ({ columns, cells }) => plainCsv(tableRows({ columns, cells, rows: cells[columns[0].id] }));

/** File yang dibaca R script: isi asli, ditambah file kedua bila ada yang digabung. */
export const dataFiles = (dataset, codes) => ({ 'data.csv': originalCsv(dataset), ...Object.fromEntries(Object.entries(mergedFiles(dataset, codes)).map(([name, table]) => [name, plainCsv(tableRows(table))])) });

/** @param {object|null} project semua bagian project selain data; null untuk .simpuldata, yang membawa kode missing value dan catatan versinya sendiri */
export function pack(dataset, project, { codes = '', versions = [] } = {}) {
  const { source, columns, line, steps } = dataset;
  return zip({
    'README.txt': README, [INFO]: json({ application: 'SimpulSEM', kind: project ? 'project' : 'data', format: PROJECT_FORMAT }),
    'data.csv': originalCsv(dataset), 'data.json': json({ source, columns, line, steps, ...(!project && { codes, versions }) }), ...(project && { 'project.json': json(project) }),
  });
}

export const isPacked = (bytes) => { try { return Boolean(zipEntries(bytes)?.has(INFO)); } catch { return false; } };

/** @returns {Promise<{kind: 'project'|'data', project: object}>} project.dataset belum diperiksa */
export async function open(bytes) {
  try {
    const entries = zipEntries(bytes);
    const read = async (name) => JSON.parse(await unpack(entries.get(name)));
    const { kind, format } = await read(INFO);
    if (format > PROJECT_FORMAT) return { kind, project: { format } };
    const about = await read('data.json');
    const [, ...rows] = readPlainCsv(await unpack(entries.get('data.csv')));
    const value = (text, type) => (text === null ? null : type === 'number' ? Number(text) : text);
    const cells = Object.fromEntries(about.columns.map(({ id, type }, k) => [id, rows.map((row) => value(row[k], type))]));
    return { kind, project: { codes: about.codes ?? '', versions: about.versions, ...(kind === 'project' && await read('project.json')), format, dataset: { ...about, cells } } };
  } catch (error) {
    console.warn(error);
    throw damagedFile();
  }
}

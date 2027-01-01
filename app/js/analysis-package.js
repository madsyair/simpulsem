// Paket analisis: R script, data asli tanpa kolom identitas, dan laporan dalam
// bentuk Quarto dan R Markdown yang menghitung ulang hasilnya saat dirender.
import { parseCodes } from './data.js';
import { dataFiles } from './files.js';
import { pngFromSvg } from './image.js';
import { currentLanguage, t } from './language.js';
import { secretColumns } from './history.js';
import { methodOf } from './methods/registry.js';
import { quote, vector } from './prepare/rcode.js';
import { preparationCode, withoutIdentities } from './prepare/replay.js';
import { cellText, dashedNote, leadSentence, methodLines, picturesFor, stagesOf, stageText, tableRows } from './report.js';
import { zip } from './zip.js';

// Backtick ditulis sebagai entitas, karena knitr membaca `r ...` sebagai kode.
const plain = (text) => text.replace(/([\\*_{}[\]<>$|#@])/g, '\\$1').replaceAll('`', '&#96;').replace(/\s+/g, ' ');
const chunk = (label, code, options = '') => `\`\`\`{r ${label}${options}}\n${code}\n\`\`\``;

/** Perbandingan yang hanya dihitung di aplikasi, ditulis sebagai teks tetap. */
function exclusions(result) {
  const table = result.tables.find((item) => item.key === 'exclusions');
  const title = t('Respondents were removed', 'Ada responden yang dihapus');
  const finding = result.findings.find((f) => f.title === title);
  if (!finding) return [];
  const row = (cells) => `| ${cells.join(' | ')} |`;
  return [`## ${title}`, plain(finding.text), ...(table ? [`### ${plain(table.title)}`, plain(table.note),
    [row(table.labels.map(plain)), row(table.types.map((type) => (type === 'text' ? ':---' : '---:'))), ...tableRows(table).map((cells) => row(cells.map(({ value, type }) => plain(cellText(value, type)))))].join('\n')] : [])];
}

/** Grafik setiap tahap: nama file gambar, SVG-nya, dan keterangan di gambar terakhir tabelnya. */
const figures = (result) => result.tables.flatMap((table) => {
  const [pictures, note] = picturesFor(table, result);
  return pictures.map((svg, k) => ({ stage: table.stage, title: table.title, file: `${table.key}-${k + 1}.png`, svg, note: k === pictures.length - 1 ? note : '' }));
});
const nameOf = (svg) => new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement.getAttribute('aria-label') ?? '';
/** Gambar sebuah tahap di laporan, sesudah tabel-tabelnya. */
const figureLines = (result, stage) => figures(result).filter((figure) => figure.stage === stage).flatMap(({ title, file, svg, note }, k, all) => [
  ...(k === 0 || all[k - 1].title !== title ? [`### ${t('Plots', 'Grafik')}: ${plain(title)}`] : []), `![${plain(nameOf(svg))}](${file}){width=70%}`, plain(note)]);

/** Isi laporan sama untuk .qmd dan .Rmd; hanya kepala dokumennya berbeda. */
function body(result) {
  const [analysis, check = ''] = result.script.split(/\n(?=# Cross-check)/);
  return [
    t('This report recalculates everything from `data.csv`. It needs R with the package simpulsem, and may take a few minutes.', 'Laporan ini menghitung ulang semuanya dari `data.csv`. Diperlukan R dengan package simpulsem, dan prosesnya dapat memakan beberapa menit.'),
    `**${plain(leadSentence(result))}**`, `![${t('Path model', 'Model jalur')}](model.png)`, plain(dashedNote(result)),
    `## ${t('Method', 'Metode')}`, methodLines(result).map((line) => `- ${plain(line)}`).join('\n'),
    `## ${t('Calculation', 'Perhitungan')}`, chunk('calculation', analysis.replace(/^result\$tables\n/m, '').trim(), ', message=FALSE'),
    ...exclusions(result),
    ...stagesOf(result).flatMap((stage) => [`## ${stageText(stage)}`, chunk(stage, `report_section(result, "${stage}")`, ', echo=FALSE, results="asis"'), ...figureLines(result, stage)]),
    `## ${t('Cross-check with cSEM', 'Cross-check dengan cSEM')}`, chunk('cross-check', check.trim(), ', eval=FALSE'),
  ].filter(Boolean).join('\n\n');
}

const png = async (svg) => new Uint8Array(await (await pngFromSvg(svg)).arrayBuffer());

const HEADS = {
  qmd: (title) => `---\ntitle: "${title}"\nlang: ${currentLanguage()}\nformat:\n  html:\n    toc: true\n    embed-resources: true\n  docx:\n    toc: true\n  pdf:\n    toc: true\n---\n`,
  Rmd: (title) => `---\ntitle: "${title}"\nlang: ${currentLanguage()}\noutput:\n  html_document:\n    toc: true\n  word_document:\n    toc: true\n  pdf_document:\n    toc: true\n---\n`,
};

/** @param {{dataset, codes, code}} source data saat hasil dihitung */
export async function analysisPackage(output, diagram, { dataset, codes, code }) {
  const shared = withoutIdentities(dataset, parseCodes(codes), secretColumns(dataset, codes));
  const result = { ...output, script: output.script.replace(code, () => preparationCode(shared, parseCodes(codes), quote, vector)) };
  const name = t('report', 'laporan');
  const { title: method } = methodOf(output.settings.method);
  const title = t(`${method} report`, `Laporan ${method}`);
  const text = body(result);
  const picture = new DOMParser().parseFromString(diagram, 'image/svg+xml').documentElement.outerHTML;
  return zip({
    'analysis.R': result.script, ...dataFiles(shared, parseCodes(codes)),
    [`${name}.qmd`]: `${HEADS.qmd(title)}\n${text}\n`, [`${name}.Rmd`]: `${HEADS.Rmd(title)}\n${text}\n`,
    'model.png': await png(picture),
    ...Object.fromEntries(await Promise.all(figures(result).map(async ({ file, svg }) => [file, await png(svg)]))),
  });
}

// Paket analisis: R script, data asli tanpa kolom identitas, dan laporan dalam
// bentuk Quarto dan R Markdown yang menghitung ulang hasilnya saat dirender.
import { parseCodes } from './data.js';
import { originalCsv } from './files.js';
import { pngFromSvg } from './image.js';
import { currentLanguage, t } from './language.js';
import { withoutIdentities } from './prepare/replay.js';
import { dashedNote, leadSentence, methodLines, stagesOf, stageText } from './report.js';
import { zip } from './zip.js';

const plain = (text) => text.replace(/([\\`*_{}[\]<>$|#])/g, '\\$1');
const chunk = (label, code, options = '') => `\`\`\`{r ${label}${options}}\n${code}\n\`\`\``;

/** Isi laporan sama untuk .qmd dan .Rmd; hanya kepala dokumennya berbeda. */
function body(result) {
  const [analysis, check = ''] = result.script.split(/\n(?=# Cross-check)/);
  return [
    t('This report recalculates everything from `data.csv`. It needs R with the package simpulsem, and may take a few minutes.', 'Laporan ini menghitung ulang semuanya dari `data.csv`. Diperlukan R dengan package simpulsem, dan prosesnya dapat memakan beberapa menit.'),
    `**${plain(leadSentence(result))}**`, `![${t('Path model', 'Model jalur')}](model.png)`, plain(dashedNote(result)),
    `## ${t('Method', 'Metode')}`, methodLines(result).map((line) => `- ${plain(line)}`).join('\n'),
    `## ${t('Calculation', 'Perhitungan')}`, chunk('calculation', analysis.replace(/^result\$tables\n/m, '').trim(), ', message=FALSE'),
    ...stagesOf(result).flatMap((stage) => [`## ${stageText(stage)}`, chunk(stage, `report_section(result, "${stage}")`, ', echo=FALSE, results="asis"')]),
    `## ${t('Cross-check with cSEM', 'Cross-check dengan cSEM')}`, chunk('cross-check', check.trim(), ', eval=FALSE'),
  ].filter(Boolean).join('\n\n');
}

const HEADS = {
  qmd: (title) => `---\ntitle: "${title}"\nlang: ${currentLanguage()}\nformat:\n  html:\n    toc: true\n    embed-resources: true\n  docx:\n    toc: true\n  pdf:\n    toc: true\n---\n`,
  Rmd: (title) => `---\ntitle: "${title}"\nlang: ${currentLanguage()}\noutput:\n  html_document:\n    toc: true\n  word_document:\n    toc: true\n  pdf_document:\n    toc: true\n---\n`,
};

/** @param {{dataset, codes}} source data saat hasil dihitung */
export async function analysisPackage(result, diagram, { dataset, codes }) {
  const name = t('report', 'laporan');
  const title = t('PLS-SEM report', 'Laporan PLS-SEM');
  const text = body(result);
  const picture = new DOMParser().parseFromString(diagram, 'image/svg+xml').documentElement.outerHTML;
  return zip({
    'analysis.R': result.script, 'data.csv': originalCsv(withoutIdentities(dataset, parseCodes(codes))),
    [`${name}.qmd`]: `${HEADS.qmd(title)}\n${text}\n`, [`${name}.Rmd`]: `${HEADS.Rmd(title)}\n${text}\n`,
    'model.png': new Uint8Array(await (await pngFromSvg(picture)).arrayBuffer()),
  });
}

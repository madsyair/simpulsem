// Membuat app/manual/survey-2.csv, file latihan kedua untuk alat Siapkan data.
// Semua isinya buatan: jawaban dari survey.csv ditambah kolom acak dengan seed
// tetap dan beberapa cacat yang disengaja. Jalankan: node scripts/manual-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folder = path.resolve(import.meta.dirname, '../app/manual');
let state = 20270102;
const random = () => { // mulberry32
  state = (state + 0x6D2B79F5) | 0;
  let x = Math.imul(state ^ (state >>> 15), 1 | state);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
};
const noise = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const answer = (value) => Math.min(7, Math.max(1, Math.round(value)));
const CHANNELS = ['WhatsApp', 'Instagram', 'Website'];

const [head, ...lines] = readFileSync(path.join(folder, 'survey.csv'), 'utf8').trim().split(/\r?\n/).map((line) => line.split(','));
const at = (name) => head.indexOf(name);
const mean = (row, names) => { const known = names.map((name) => Number(row[at(name)])).filter((v) => v > 0); return known.length ? known.reduce((a, b) => a + b, 0) / known.length : 4; };
const questions = head.filter((name) => /^(QUA|IMA|SAT|LOY)\d$/.test(name));

const rows = lines.map((row, k) => {
  const chosen = CHANNELS.filter(() => random() < 0.5);
  return {
    Email: `respondent${String(k + 1).padStart(3, '0')}@example.com`, Age: 18 + Math.floor(random() * 33),
    Channel: (chosen.length ? chosen : [CHANNELS[0]]).join('; '), ...Object.fromEntries(questions.map((name) => [name, row[at(name)]])),
    SAT4: answer(8 - mean(row, ['SAT1', 'SAT2', 'SAT3']) + 0.8 * noise()), OVERALL: answer(mean(row, ['QUA1', 'QUA2', 'QUA3']) + 0.6 * noise()),
    Class: ['A', 'B', 'C'][Math.floor(random() * 3)],
  };
});
// Cacat yang disengaja: salah ketik, responden yang hampir kosong, dan dua kiriman ganda.
rows[11].IMA2 = 55;
questions.slice(2).forEach((name) => { rows[29][name] = ''; });
rows.push({ ...rows[4] }, { ...rows[17] });
const names = Object.keys(rows[0]);
writeFileSync(path.join(folder, 'survey-2.csv'), `${[names, ...rows.map((row) => names.map((name) => row[name]))].map((cells) => cells.join(',')).join('\n')}\n`);

// Data tanpa lisensi terbuka hanya untuk uji dan evaluasi (DATA.md).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const walk = (folder) => readdirSync(path.join(root, folder), { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? walk(`${folder}/${entry.name}`) : [`${folder}/${entry.name}`]));
// Nama data reputasi perusahaan (Hair dkk.) dan nama kolomnya.
const REPUTATION = /corp_rep|\b(?:cusl|csor|attr|perf|qual|comp|like|switch)_(?:\d|global)\b|\bcusa\b|\bservicetype\b/i;

test('aplikasi, manual, dan contoh fungsi tidak memakai data reputasi perusahaan', () => {
  const files = ['app', 'scripts', 'R', 'man'].flatMap(walk).filter((file) => /\.(?:js|mjs|html|csv|R|Rd)$/.test(file));
  assert.ok(files.length > 50);
  assert.deepEqual(files.filter((file) => REPUTATION.test(readFileSync(path.join(root, file), 'utf8'))), []);
});

test('setiap file data di repo tercatat asal dan lisensinya', { skip: !existsSync(path.join(root, '.git')) }, () => {
  const known = [/^app\/manual\/survey(?:-2)?\.csv$/, /^e2e\/survey\.xlsx$/, /^tests\/testthat\/fixtures\/prepare-[a-z0-9-]+\.csv$/,
    /^tests\/js\/fixtures\/(?:contoh|lebar|tanpa-sambungan)\.z?sav$/];
  const data = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((file) => /\.(?:csv|tsv|xlsx?|z?sav|rds|rda|rdata|zip|splsm|dta)$/i.test(file));
  assert.equal(execFileSync('git', ['ls-files', 'laporan'], { cwd: root, encoding: 'utf8' }), '', 'laporan tidak masuk GitHub');
  assert.deepEqual(data.filter((file) => !known.some((pattern) => pattern.test(file))), [], 'catat dahulu di DATA.md');
});

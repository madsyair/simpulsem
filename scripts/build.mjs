// Merakit aplikasi statis di dist/: antarmuka, mesin R, dan WebR.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const webr = path.dirname(createRequire(import.meta.url).resolve('webr'));
// Bagian WebR yang tidak dipakai aplikasi.
const UNUSED = /\.map$|\.cjs$|\.mjs$|\.d\.ts$|\/repl\/|\/tests\/|\/webR\/|\/fonts\/|\/help\.data|\/doc\.data|\/proj\.data|\/afm\.data|\/translations\.data|\/tcltk\.data/;

rmSync(dist, { recursive: true, force: true });
cpSync(path.join(root, 'app'), dist, { recursive: true });
cpSync(webr, path.join(dist, 'webr'), { recursive: true, filter: (file) => !UNUSED.test(file.slice(webr.length)) });
cpSync(path.join(root, 'LICENSE.md'), path.join(dist, 'LICENSE.md'));
cpSync(path.join(webr, '..', 'LICENSE.md'), path.join(dist, 'LICENSE-WebR.md'));

// crosscheck.R memerlukan cSEM, yang hanya tersedia di R biasa.
const sources = readdirSync(path.join(root, 'R')).filter((file) => file.endsWith('.R') && file !== 'crosscheck.R');
writeFileSync(path.join(dist, 'engine.R'), sources.map((file) => readFileSync(path.join(root, 'R', file), 'utf8')).join('\n').replaceAll('\r\n', '\n'));

// WebR membaca berkas kecil ini dengan XMLHttpRequest sinkron, yang tidak
// dilayani service worker. Isinya disisipkan ke pekerja supaya aplikasi dapat
// berjalan tanpa internet.
const LIBRARY = 'vfs/usr/lib/R/library';
const BUNDLED = ['libRlapack.so', `${LIBRARY}/translations/DESCRIPTION`, `${LIBRARY}/parallel.js.metadata`, `${LIBRARY}/parallel.data.gz`];
const bundle = Object.fromEntries(BUNDLED.map((file) => [file, readFileSync(path.join(dist, 'webr', file)).toString('base64')]));
const workerFile = path.join(dist, 'webr/webr-worker.js');
const shim = readFileSync(path.join(root, 'scripts/bundled-files.js'), 'utf8').replace('__BUNDLE__', JSON.stringify(bundle));
writeFileSync(workerFile, `${shim}\n${readFileSync(workerFile, 'utf8')}`);

const walk = (folder) => readdirSync(folder).flatMap((name) => {
  const file = path.join(folder, name);
  return statSync(file).isDirectory() ? walk(file) : [file];
});
const files = walk(dist).sort();
const sha256 = (content) => createHash('sha256').update(content).digest('hex');
const hashes = Object.fromEntries(files.map((file) => [path.relative(dist, file).replaceAll('\\', '/'), sha256(readFileSync(file))]));
hashes['./'] = hashes['index.html'];
const worker = readFileSync(path.join(root, 'scripts/sw.template.js'), 'utf8')
  .replace('__VERSION__', sha256(JSON.stringify(hashes)).slice(0, 12)).replace('__FILES__', JSON.stringify(hashes));
writeFileSync(path.join(dist, 'sw.js'), worker);
mkdirSync(dist, { recursive: true });
const size = files.reduce((sum, file) => sum + statSync(file).size, 0) / 1024 ** 2;
console.log(`dist/: ${files.length} berkas, ${size.toFixed(1)} MB`);

// Arsitektur antarmuka: tanpa putaran ketergantungan, dan inti data tidak
// mengenal layar, sehingga dapat diuji dan dipakai metode analisis lain.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '../../app/js');
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.js')).map((file) => file.replaceAll('\\', '/'));
const imports = Object.fromEntries(files.map((file) => [file,
  [...readFileSync(path.join(root, file), 'utf8').matchAll(/^(?:import|export)[^;]*? from '(\.[^']+)'/gm)].map(([, target]) => path.posix.join(path.posix.dirname(file), target)).filter((target) => files.includes(target))]));

test('tidak ada putaran ketergantungan antarberkas', () => {
  let left = files;
  for (;;) {
    const free = left.filter((file) => !imports[file].some((target) => left.includes(target)));
    if (!free.length) break;
    left = left.filter((file) => !free.includes(file));
  }
  assert.deepEqual(left, []);
});

test('alat persiapan dan dataset tidak menyentuh layar atau keadaan aplikasi', () => {
  const pure = files.filter((file) => file.startsWith('prepare/') || file.startsWith('methods/') || ['dataset.js', 'checks.js', 'files.js', 'zip.js', 'data.js', 'model.js'].includes(file));
  for (const file of pure) {
    assert.deepEqual(imports[file].filter((target) => !pure.includes(target) && !['language.js', 'format.js'].includes(target)), [], file);
    assert.doesNotMatch(readFileSync(path.join(root, file), 'utf8'), /\bdocument\./, file);
  }
});

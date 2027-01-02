// Izin dan asal kode pada alur GitHub Actions; kesalahan di sini dapat mengganti situs atau rilis.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const folder = path.resolve(import.meta.dirname, '../../.github/workflows');
const flows = Object.fromEntries(readdirSync(folder).map((file) => [file, readFileSync(path.join(folder, file), 'utf8')]));

test('setiap action dipin ke SHA', () => {
  for (const [file, text] of Object.entries(flows)) {
    for (const [, ref] of text.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/, `${file}: ${ref}`);
  }
});

test('situs hanya terbit dari push di repo sendiri, dan izin tulis tidak bertemu npm', () => {
  assert.match(flows['terbitkan.yaml'], /workflow_run\.event == 'push'/);
  assert.match(flows['terbitkan.yaml'], /head_repository\.full_name == github\.repository/);
  for (const [file, text] of Object.entries(flows)) {
    assert.match(text, /^permissions: \{ contents: read \}$/m, file);
    for (const job of text.split(/^ {2}(?=\w+:\n)/m).slice(1)) assert.ok(!(/: write/.test(job) && /npm /.test(job)), file);
  }
});

// Kontrak metode di antarmuka (ADR-010).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { defaultSettings, METHODS, methodOf, validSettings, wrongSetting } from '../../app/js/methods/registry.js';

test('FR-032: setiap metode lengkap, dan pengaturannya sama dengan engine R', () => {
  for (const method of METHODS) {
    for (const part of ['key', 'title', 'settings', 'features', 'problem', 'lines']) assert.ok(part in method, `${method.key}: ${part}`);
    const engine = readFileSync(new URL(`../../R/method-${method.key}.R`, import.meta.url), 'utf8');
    const defaults = /defaults = list\(([^)]*)\)/.exec(engine)[1].split(/,\s+/).map((part) => part.split(' = '));
    const read = (text) => (text === 'TRUE' ? true : text === 'FALSE' ? false : text.startsWith('"') ? text.slice(1, -1) : Number(text));
    assert.deepEqual(Object.fromEntries(method.settings.map(({ id, initial }) => [id, initial])), Object.fromEntries(defaults.map(([id, value]) => [id, read(value)])));
  }
});

test('FR-032: pengaturan dari file project diperiksa', () => {
  const initial = defaultSettings();
  assert.equal(wrongSetting(initial), undefined);
  assert.deepEqual(validSettings({ ...initial, scheme: 'factor' }), { ...initial, scheme: 'factor' });
  assert.deepEqual(validSettings({ scheme: 'factor', level: 2 }), initial, 'nilai tidak dikenal memakai bawaan');
  assert.deepEqual(validSettings({ bootstrap: 500 }), { ...initial, bootstrap: 500 }, 'versi lama belum punya semua pengaturan');
  assert.equal(wrongSetting({ ...initial, seed: NaN }).id, 'seed');
  assert.equal(methodOf('tidak ada').key, 'pls');
});

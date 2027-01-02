// Manual memuat cara memasang dan setiap alat, dan semua gambarnya ada.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { menuTools } from '../../app/js/prepare/registry.js';
import { setLanguage } from '../../app/js/language.js';
import { pls } from '../../app/js/methods/pls.js';
import { manualPage } from '../../scripts/manual-text.mjs';

// Bahasa dipasang ke halaman; di sini cukup halaman kosong.
globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
globalThis.localStorage ??= { getItem: () => null, setItem: () => {} };
const folder = path.resolve(import.meta.dirname, '../../app/manual');
const plain = (text) => text.replace(/\s*\(.*\)$/, '').toLowerCase();

for (const language of ['en', 'id']) {
  test(`manual ${language}: gambar, unduhan, dan tautan langkahnya ada`, () => {
    const page = manualPage(language);
    for (const [, file] of page.matchAll(/(?:<img src|href)="((?:en|id)\/(?:\d+\.jpg|flow-\w+\.svg)|[\w-]+\.csv)"/g)) assert.ok(existsSync(path.join(folder, file)), file);
    const ids = new Set([...page.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
    for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(id), id);
    assert.equal(readFileSync(path.join(folder, `${language}.html`), 'utf8'), page, 'jalankan npm run manual');
  });
  test(`manual ${language}: instalasi, setiap alat, dan setiap pengaturan dijelaskan`, () => {
    setLanguage(language);
    const page = manualPage(language).toLowerCase();
    for (const file of ['win32-x64', 'darwin-arm64', 'darwin-x64', 'linux-x64']) assert.ok(page.includes(`simpulsem-${file}.zip`), file);
    for (const tool of menuTools) assert.ok(page.includes(plain(tool.title())), tool.title());
    const labels = pls.settings.map(({ label }) => plain(typeof label === 'function' ? label() : label)).filter((label) => !/target|sasaran/.test(label));
    for (const label of labels) assert.ok(page.includes(label.replace(/s$/, '')), label);
  });
}

// Mengemas aplikasi desktop: node scripts/desktop.mjs [win32|darwin|linux] [x64|arm64]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { packager } from '@electron/packager';

const root = path.resolve(import.meta.dirname, '..');
const { version, description } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const [platform = process.platform, arch = process.arch] = process.argv.slice(2);
const staging = path.join(root, 'dist-desktop/app');
rmSync(staging, { recursive: true, force: true });
mkdirSync(staging, { recursive: true });
cpSync(path.join(root, 'dist'), path.join(staging, 'dist'), { recursive: true });
cpSync(path.join(root, 'desktop/main.cjs'), path.join(staging, 'main.cjs'));
writeFileSync(path.join(staging, 'package.json'), JSON.stringify({ name: 'simpulsem', productName: 'SimpulSEM', version, description, main: 'main.cjs', license: 'GPL-3.0-or-later' }));
const electronVersion = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).devDependencies.electron;
const [output] = await packager({
  dir: staging, out: path.join(root, 'dist-desktop'), name: 'SimpulSEM', platform, arch, electronVersion, overwrite: true, prune: false,
  icon: path.join(root, 'desktop/icon'), appCopyright: 'GPL-3.0-or-later',
  extendInfo: { CFBundleDocumentTypes: [{ CFBundleTypeName: 'SimpulSEM', CFBundleTypeRole: 'Editor', LSHandlerRank: 'Owner', CFBundleTypeExtensions: ['simpul', 'simpuldata'] }] }, win32metadata: { CompanyName: 'SimpulSEM', FileDescription: 'SimpulSEM' },
});
cpSync(path.join(root, 'LICENSE.md'), path.join(output, 'LICENSE-SimpulSEM.md'));
console.log(output);

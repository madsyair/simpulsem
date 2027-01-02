// Versi desktop: menampilkan berkas statis dist/ di jendela sendiri. Tidak
// ada akses internet dan halaman tidak mendapat akses ke Node.
const { app, BrowserWindow, protocol, session, shell } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.join(__dirname, 'dist');
const ORIGIN = 'simpulsem://app';
const SOURCE = 'https://github.com/madsyair';
const TYPES = {
  '.md': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.csv': 'text/csv',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.wasm': 'application/wasm', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'simpulsem', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// File yang dibuka dari sistem operasi, misalnya lewat klik ganda. Halaman hanya
// dapat membaca file yang benar-benar diberikan pengguna, lewat alamat sementara.
const OPENED = '/opened/';
const given = new Map();
const isProject = (file) => /\.(simpul|simpuldata)$/i.test(file);
const waiting = []; // file yang datang sebelum halaman siap
let isReady = false;

function openInWindow(file) {
  const [window] = BrowserWindow.getAllWindows();
  if (!window || !isReady) { waiting.push(file); return; }
  const url = `${OPENED}${given.size + 1}`;
  given.set(url, file);
  const detail = JSON.stringify({ url, name: path.basename(file) });
  window.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('simpulsem-open', { detail: ${detail} })); true`);
}
const openFrom = (args) => args.filter(isProject).forEach((file) => openInWindow(path.resolve(file)));

async function serveFile(request) {
  const { pathname } = new URL(request.url);
  if (given.has(pathname)) return new Response(await readFile(given.get(pathname)));
  const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
  if (!file.startsWith(ROOT + path.sep)) return new Response(null, { status: 403 });
  try {
    const body = await readFile(file);
    return new Response(body, { headers: { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Content-Length': String(body.length) } });
  } catch {
    return new Response(null, { status: 404 });
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1366, height: 820, minWidth: 900, minHeight: 600, autoHideMenuBar: true, icon: path.join(ROOT, 'icon-512.png'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url === SOURCE || url.startsWith(`${SOURCE}/`)) shell.openExternal(url);
    return { action: ['LICENSE', 'manual/'].some((page) => url.startsWith(`${ORIGIN}/${page}`)) ? 'allow' : 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(`${ORIGIN}/`)) event.preventDefault(); });
  // Halaman menahan penutupan bila perubahan terakhir belum disimpan. Beri
  // waktu sebentar untuk autosave, lalu tutup.
  let closing = false;
  window.webContents.on('will-prevent-unload', (event) => {
    if (closing) event.preventDefault();
    else { closing = true; setTimeout(() => window.close(), 1500); }
  });
  window.webContents.once('did-finish-load', () => {
    isReady = true;
    waiting.splice(0).forEach(openInWindow);
  });
  window.on('closed', () => { isReady = false; });
  window.loadURL(`${ORIGIN}/`);
}

// Dua jendela akan berebut tempat simpan yang sama; jendela pertama yang dipakai.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('open-file', (event, file) => { event.preventDefault(); openInWindow(file); }); // macOS
openFrom(process.argv.slice(1));
app.on('second-instance', (_, args) => {
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) window.restore();
  window?.focus();
  openFrom(args.slice(1));
});

app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false); // kamusnya diunduh dari internet
  protocol.handle('simpulsem', serveFile);
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, reply) => reply({ cancel: true }));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

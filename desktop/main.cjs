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

async function serveFile(request) {
  const { pathname } = new URL(request.url);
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
    if (url.startsWith(SOURCE)) shell.openExternal(url);
    return { action: ['LICENSE', 'manual/'].some((page) => url.startsWith(`${ORIGIN}/${page}`)) ? 'allow' : 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(ORIGIN)) event.preventDefault(); });
  // Halaman menahan penutupan bila perubahan terakhir belum disimpan. Beri
  // waktu sebentar untuk autosave, lalu tutup.
  let closing = false;
  window.webContents.on('will-prevent-unload', (event) => {
    if (closing) event.preventDefault();
    else { closing = true; setTimeout(() => window.close(), 1500); }
  });
  window.loadURL(`${ORIGIN}/`);
}

// Dua jendela akan berebut tempat simpan yang sama; jendela pertama yang dipakai.
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => {
  const [window] = BrowserWindow.getAllWindows();
  if (window?.isMinimized()) window.restore();
  window?.focus();
});

app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false); // kamusnya diunduh dari internet
  protocol.handle('simpulsem', serveFile);
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, reply) => reply({ cancel: true }));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

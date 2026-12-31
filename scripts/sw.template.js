// Menyimpan aplikasi agar dapat dipakai tanpa internet setelah kunjungan pertama.
// Berkas yang isinya tidak berubah disalin dari versi sebelumnya, jadi rilis
// baru hanya mengunduh yang berubah.
const PREFIX = 'simpulsem-';
const CACHE = `${PREFIX}__VERSION__`;
const MANIFEST = 'offline-manifest.json';
const HASHES = __FILES__;
const PARALLEL = 6;

async function digest(response) {
  const bytes = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Cache HTTP dipakai lebih dulu; bila isinya versi lama, unduh ulang.
async function download(file) {
  for (const cache of ['default', 'reload', 'reload']) {
    const response = await fetch(file, { cache }).catch(() => null);
    if (response?.ok && await digest(response.clone()) === HASHES[file]) return response;
  }
  throw new Error(`Gagal mengunduh ${file}`);
}

async function previousVersion() {
  const names = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
  if (!names.length) return { hashes: {} };
  const cache = await caches.open(names.at(-1));
  const manifest = await cache.match(MANIFEST);
  return { cache, hashes: manifest ? await manifest.json() : {} };
}

async function install() {
  const [cache, previous] = [await caches.open(CACHE), await previousVersion()];
  const queue = Object.keys(HASHES);
  const work = async () => {
    while (queue.length) {
      const file = queue.shift();
      const kept = previous.hashes[file] === HASHES[file] && await previous.cache.match(file);
      await cache.put(file, kept || await download(file));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, work));
  await cache.put(MANIFEST, new Response(JSON.stringify(HASHES)));
  await self.skipWaiting();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(event.request, { ignoreSearch: true })).then((hit) => hit ?? fetch(event.request)));
});

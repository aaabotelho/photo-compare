// Makes the app work without internet. Photos are not kept here: they live in IndexedDB (src/lib/db.ts).
const CACHE = 'photo-compare-v2';

/** Saves the whole app: the page, and every file that the page and its manifest name */
async function saveApp() {
  const cache = await caches.open(CACHE);
  const page = await fetch('./', { cache: 'no-cache' });
  if (!page.ok) throw new Error('The app could not be saved');
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll([...new Set([...files, './icon-192.png', './icon-512.png'])]);
  await cache.put('./', page); // last, so a saved page always has its files
  const keep = new Set([...files, './', './icon-192.png', './icon-512.png'].map((f) => new URL(f, location.href).href));
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
}

// The app is installed only once everything is saved, so it works offline from the first time
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(saveApp());
});

self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith('photo-compare-') && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    // Opens at once from the phone, and looks for a new version for the next time
    event.waitUntil(saveApp().catch(() => undefined));
    event.respondWith(caches.match('./', { ignoreVary: true }).then((saved) => saved ?? fetch(request)));
    return;
  }
  event.respondWith(caches.match(request, { ignoreVary: true }).then((saved) => saved ?? fetch(request)));
});

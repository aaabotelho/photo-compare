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

// ---- Notifications ----
// The message from the server is empty of meaning. What to show was saved on this phone by src/lib/notify.ts.

self.addEventListener('push', (event) => event.waitUntil(showReminders()));

async function showReminders() {
  const cache = await caches.open('reminders');
  const read = async (name) => (await cache.match(name))?.json().catch(() => undefined);
  const { planned = [], texts = {} } = (await read('./reminders.json')) ?? {};
  const shownUntil = (await read('./shown.json')) ?? 0;
  const now = Date.now() + 60_000; // a message may arrive a little early
  const due = new Map(planned.filter((p) => p.at > shownUntil && p.at <= now).map((p) => [p.topicId, p]));
  await cache.put('./shown.json', Response.json(now));

  const options = { lang: texts.lang, icon: './icon-192.png' };
  // Phones stop delivering if a message shows nothing, so there is always one
  if (due.size === 0) return self.registration.showNotification('Photo Compare', { ...options, body: texts.other, tag: 'other' });
  await Promise.all(
    [...due.values()].map((p) => self.registration.showNotification(p.title, { ...options, body: texts.body, tag: p.topicId, data: { hash: `#t--${p.topicId}` } })),
  );
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = event.notification.data?.hash ?? '#home';
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window' });
      if (!open) return self.clients.openWindow(`./${hash}`);
      open.postMessage({ open: hash });
      await open.focus();
    })(),
  );
});

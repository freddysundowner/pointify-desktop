const CACHE = '__CACHE_VERSION__';
const SHELL = ['/', '/index.html'];

// True when this worker replaces an older one (an app update), false on a
// visitor's first load. Only updates should reload open tabs.
let isUpdate = false;

// Install: cache the app shell immediately
self.addEventListener('install', (event) => {
  isUpdate = !!self.registration.active;
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL))
  );
});

// Activate: remove old caches, take control, and reload open tabs so nobody is
// left running a stale/broken session served by the previous worker.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (!isUpdate) return; // first visit: nothing stale to replace, don't reload the page
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      // Force the page to reload onto the fresh worker + purged cache.
      if ('navigate' in client) client.navigate(client.url);
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept non-GET or API calls
  if (request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;

  // Hashed static assets (/assets/...) — cache first, then network
  if (url.pathname.startsWith('/assets/') || url.pathname.match(/\.(png|ico|svg|woff2?|ttf|webmanifest)$/)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // HTML navigation — network first, fall back to cached shell
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request)
          .then((cached) => cached || caches.match('/index.html'))
      )
  );
});

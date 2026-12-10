// Offline-capable shell cache. The name is part of the contract: bump it
// whenever the caching strategy changes so workers from earlier deployments
// purge their stale copies on activate. (A never-changing name once let an
// old /index.html live forever, pinning the UI to an old JS bundle until the
// user hard-refreshed with Ctrl+F5.)
const CACHE = 'cctsrc-shell-v2';
const SHELL = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => undefined));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Cache a successful same-origin response under its request URL.
function stash(req, res) {
  if (!res || !res.ok) return;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api') || url.pathname.includes('supabase')) return;
  // The worker itself must always be revalidated by the browser so a new
  // deployment activates on an ordinary refresh (never Ctrl+F5).
  if (url.pathname === '/sw.js') return;

  // Navigations are network-first: the current index.html (and therefore the
  // current JS bundle) wins on every ordinary refresh. The cached copy is
  // only the offline fallback, so going offline still loads the app shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          stash(req, res);
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html'))),
    );
    return;
  }

  // Content-hashed bundles under /assets/ are immutable for a given build:
  // cache-first is safe, and a new build references new file names.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            stash(req, res);
            return res;
          }),
      ),
    );
    return;
  }

  // Everything else (favicon, manifest, ...): stale-while-revalidate — serve
  // the cached copy instantly but refresh it in the background so no copy is
  // ever pinned forever.
  event.respondWith(
    caches.match(req).then((cached) => {
      const refreshed = fetch(req)
        .then((res) => {
          stash(req, res);
          return res;
        })
        .catch(() => cached);
      return cached || refreshed;
    }),
  );
});

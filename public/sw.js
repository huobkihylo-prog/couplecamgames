// TitritGames Realtime-Safe Service Worker
// Strictly bypasses Firebase/Firestore, WebRTC/TURN, API calls, non-GET, and cross-origin traffic.

const CACHE_NAME = 'titritgames-v1';

const BYPASS_URL_PATTERNS = [
  'firestore.googleapis.com',
  'firebase',
  'googleapis.com',
  'metered.live',
  '/turn/',
  '/api/',
];

const STATIC_ASSET_RE = /\.(?:js|mjs|css|svg|png|jpg|jpeg|webp|ico|woff2?|ttf|webmanifest)$/i;

function shouldBypassRequest(request, origin) {
  if (!request || request.method !== 'GET') return true;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }

  // Never intercept cross-origin requests (Firebase, Metered TURN, fonts, analytics, etc.)
  if (url.origin !== origin) return true;

  const lowerHref = url.href.toLowerCase();
  const lowerPath = url.pathname.toLowerCase();
  for (const pattern of BYPASS_URL_PATTERNS) {
    if (lowerHref.includes(pattern) || lowerPath.includes(pattern)) {
      return true;
    }
  }

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache
          .addAll(['/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/apple-touch-icon.png'])
          .catch(() => undefined),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypassRequest(request, self.location.origin)) {
    return;
  }

  // 1. HTML / Navigation requests: Network-First with cache fallback (instant Cloudflare Pages updates)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => undefined);
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/')),
        ),
    );
    return;
  }

  // 2. Same-origin static assets (JS, CSS, SVG, PNG, fonts): Stale-While-Revalidate
  const url = new URL(request.url);
  if (STATIC_ASSET_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          const networkFetch = fetch(request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.ok) {
                cache.put(request, networkResponse.clone()).catch(() => undefined);
              }
              return networkResponse;
            })
            .catch(() => cachedResponse);

          return cachedResponse || networkFetch;
        }),
      ),
    );
  }
});

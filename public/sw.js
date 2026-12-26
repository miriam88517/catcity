const CACHE_NAME = 'catcity-cache-v1';
const APP_BASE_URL = self.registration.scope;
const ASSETS_TO_CACHE = [APP_BASE_URL, new URL('index.html', APP_BASE_URL).href];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

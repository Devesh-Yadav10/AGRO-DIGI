// AgriPortal Service Worker — PWA Support
const CACHE_NAME = 'agriportal-v2';
const urlsToCache = [
  './',
  './index.html',
  './dashboard.html',
  './login.html',
  './register.html',
  './style.css',
  './script.js',
  './firebase-config.js',
  'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=DM+Sans:wght@300;400;500;600&display=swap',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js'
];

// Install
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
  );
});

// Activate — purane caches saaf
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

// Fetch
self.addEventListener('fetch', event => {
  const req = event.request;

  // Sirf GET requests cache ho sakti hain — POST/PUT etc. seedha network
  if (req.method !== 'GET') return;

  // API calls KABHI cache nahi — hamesha fresh network (real-time data)
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(req));
    return;
  }

  // Static assets: network first, fallback to cache (offline support)
  event.respondWith(
    fetch(req)
      .then(response => {
        if (response.ok && (url.protocol === 'https:' || url.protocol === 'http:')) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
        }
        return response;
      })
      .catch(() => caches.match(req))
  );
});

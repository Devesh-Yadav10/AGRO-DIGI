// AgriPortal Service Worker — PWA Support
const CACHE_NAME='agriportal-v1';
const urlsToCache=[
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
self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache=>cache.addAll(urlsToCache))
      .then(()=>self.skipWaiting())
  );
});

// Activate
self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys().then(names=>
      Promise.all(names.filter(n=>n!==CACHE_NAME).map(n=>caches.delete(n)))
    ).then(()=>self.clients.claim())
  );
});

// Fetch — Network first, fallback to cache
self.addEventListener('fetch',event=>{
  event.respondWith(
    fetch(event.request)
      .then(response=>{
        const clone=response.clone();
        caches.open(CACHE_NAME).then(cache=>cache.put(event.request,clone));
        return response;
      })
      .catch(()=>caches.match(event.request))
  );
});
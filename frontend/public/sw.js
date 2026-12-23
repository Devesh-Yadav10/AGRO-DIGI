// Network-first for API and HTML; never cache accounts, private data or live API data.
const CACHE_NAME = 'agriportal-static-v3';
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith('agriportal-') && n!==CACHE_NAME).map(n=>caches.delete(n)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch', event => {
  const req=event.request, url=new URL(req.url);
  if (req.method!=='GET' || url.origin!==self.location.origin || url.pathname.startsWith('/api/') || req.mode==='navigate' || !/\.(?:png|ico|jpg|jpeg|webp|svg|css|woff2)$/i.test(url.pathname)) return;
  event.respondWith(fetch(req).then(response=>{
    if(response.ok){const clone=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(req,clone));}return response;
  }).catch(()=>caches.match(req).then(response=>response || Response.error())));
});

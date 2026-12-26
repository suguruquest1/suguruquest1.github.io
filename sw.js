// Hors ligne : la page vient du réseau si elle répond vite, sinon de la copie gardée ; les autres fichiers portent leur version et viennent de la copie.
const V = '261226i', CACHE = 'suguru-' + V, FILES = ["./", "site.js?v=261226i", "engine.js?v=261226i", "grilles.js?v=261226i", "langues.js?v=261226i", "polices.css?v=261226i", "manifest.webmanifest?v=261226i", "figtree-latin-500-normal.woff2", "figtree-latin-700-normal.woff2", "unbounded-latin-400-normal.woff2", "unbounded-latin-600-normal.woff2", "unbounded-latin-700-normal.woff2", "images/icone-180.png?v=261226i", "images/icone-192.png?v=261226i"];
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(CACHE); await c.addAll(FILES.map(u => new Request(u, { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('suguru-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const root = new URL('./', location).pathname, page = u.pathname === root || u.pathname === root + 'index.html';
  if (page) e.respondWith((async () => {
    const kept = await caches.match('./', { cacheName: CACHE }), net = fetch(e.request, { cache: 'no-cache' }).then(r => r.ok ? r : Promise.reject(r));
    if (!kept) return net.catch(r => r instanceof Response ? r : Response.error());
    return Promise.race([net, new Promise(r => setTimeout(r, 3000, kept))]).catch(() => kept);
  })());
  else e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});

/* TerraSuite : fonctionnement hors réseau de la page des entreprises, et d'elle seule (portée : entreprise.html).
   Garde cinq petits fichiers, rien d'autre de la suite. Les échanges avec le relais ne passent jamais par ce cache. */
const VERSION = 'ent-1', FICHIERS = ['entreprise.html', 'entreprise/entreprise.css', 'entreprise/entreprise.js', 'TerraChantier/dictee.js', 'suite/logo-petit.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => /^ent-/.test(k) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !FICHIERS.some(f => new URL(f, self.registration.scope).pathname === u.pathname)) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(r => { const net = fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }); if (r) { e.waitUntil(net.catch(() => { })); return r; } return net; })));
});

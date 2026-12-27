// Hors ligne : application, polices et exemples versionnés, gros fichiers (modèles, stickers) gardés dès leur première utilisation.
const V = '%V%', SHELL = %SHELL%, BIG = 'gros-%BIG%';
self.addEventListener('install', e => e.waitUntil(caches.open('app-' + V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (!['app-' + V, BIG, 'partage'].includes(k)) await caches.delete(k); await clients.claim(); })()));
self.addEventListener('message', e => e.data === 'skip' && skipWaiting());
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || u.pathname === '/Art.apk' || /^\/(auth\/|entree|confidentialite)/.test(u.pathname)) return;
  if (e.request.method === 'POST' && u.pathname === '/partage') { e.respondWith((async () => { const f = await e.request.formData(), c = await caches.open('partage'); let i = 0; for (const x of f.getAll('photos')) if (x.size) await c.put('/partage/' + i++, new Response(x, { headers: { 'content-type': x.type } })); return Response.redirect('/?partage=1', 303); })()); return; }
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  if (e.request.mode === 'navigate') { e.respondWith(caches.match('/', { cacheName: 'app-' + V }).then(r => r || fetch(e.request))); return; }
  const big = /^\/(models|ort|mp|mp3|heic|voix|word|pdf|stickers|banque|fonts\/plus)\//.test(u.pathname);
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreVary: true }); if (hit) return hit;
    const r = await fetch(e.request); if (big && r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(BIG).then(c => c.put(e.request, k)).catch(() => {})); } return r;
  })());
});

// Plus d'accès : retire l'application gardée en cache et rend la main au serveur. Les projets restent dans IndexedDB.
self.addEventListener('install', () => skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('app-')) await caches.delete(k);
  await clients.claim(); await registration.unregister();
  for (const c of await clients.matchAll({ type: 'window' })) c.navigate('/').catch(() => {});
})()));

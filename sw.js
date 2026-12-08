/* Para que el juego se pueda instalar como programa (en Chrome o Edge: «Instalar La Isla») y abra aunque no haya internet.
   Siempre pide primero la versión nueva a la red; solo si no hay conexión usa la copia guardada. */
const COPIA = 'isla-copia';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !/^https?:/.test(r.url)) return;
  e.respondWith(fetch(r).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(COPIA).then(ch => ch.put(r, c)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match(r, { ignoreSearch: true })).then(m => m || Response.error())));
});

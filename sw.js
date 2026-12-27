/* Keeps photos on the visitor's device, so a second visit does not check each one again. Pages and code are never touched. */
const CACHE = 'cordelva-photos-1', DAY = 864e5;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('cordelva-photos-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || !/\/images\/[^/]+\.webp$/.test(u.pathname) || q.headers.has('range')) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(q, { ignoreVary: true });
    const fresh = () => fetch(q).then((r) => { if (r.status === 200) e.waitUntil(c.put(q, r.clone())); return r; });
    if (!hit) return fresh();
    if (!(Date.now() - Date.parse(hit.headers.get('date') || '') < DAY)) e.waitUntil(fresh().catch(() => {}));
    return hit;
  }));
});

// Offline cache for the home-screen app. Bump V when the file list changes.
const V = 'block-puzzle-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// The game page comes from the network when it answers within 2.5 s, so a new version shows at once; otherwise
// (offline, slow, server error) the cached copy opens. Icons and Google Fonts are served from cache and refreshed behind.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), page = r.mode === 'navigate';
  if (r.method !== 'GET' || (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, {ignoreSearch: u.origin === location.origin});
    const net = fetch(page ? new Request(r.url, {cache: 'no-cache'}) : r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; });
    if (hit) {
      e.waitUntil(net.catch(() => {}));
      return page ? Promise.race([net.then(res => res.ok ? res : hit, () => hit), new Promise(done => setTimeout(done, 2500, hit))]) : hit;
    }
    return net.catch(() => c.match('./'));
  }));
});

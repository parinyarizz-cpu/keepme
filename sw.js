/* KeepMe service worker: open the app instantly, refresh in the background */
const V = 'keepme-v8';
const SHELL = ['./', 'index.html', 'app.js?v=8', 'icons.js?v=8', 'config.js?v=8', 'manifest.webmanifest', 'icon-180.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // never cache Supabase data, auth, storage or functions
  if (/supabase\.co$/.test(u.hostname)) return;
  const sameOrigin = u.origin === location.origin;
  const isStatic = sameOrigin || /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(u.hostname);
  if (!isStatic) return;
  // the page itself: newest first (so updates show at once), the saved copy when offline or slow
  if (r.mode === 'navigate') {
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match('index.html');
      const net = fetch(r, {cache: 'no-store'}).then(res => { if (res.ok) c.put('index.html', res.clone()); return res; });
      const slow = new Promise(ok => setTimeout(() => ok(null), 2500));
      try { return (await Promise.race([net, hit ? slow : net])) || hit || await net; } catch (_) { return hit || Response.error(); }
    }));
    return;
  }
  // versioned files: the saved copy at once, refreshed for next time
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r);
    const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

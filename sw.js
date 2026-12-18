/* KeepMe service worker: open the app instantly, refresh in the background */
const V = 'keepme-v6';
const SHELL = ['./', 'index.html', 'app.js?v=6', 'icons.js?v=6', 'config.js?v=6', 'manifest.webmanifest', 'icon-180.png',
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
  // page: show cached copy now, fetch a fresh one for next time
  e.respondWith(caches.open(V).then(async c => {
    const key = r.mode === 'navigate' ? 'index.html' : r;
    const hit = await c.match(key, {ignoreSearch: r.mode === 'navigate'});
    const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(key, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

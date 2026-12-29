/* Offline cache + notifications. The publish workflow replaces "dev" with a fingerprint of the app files. */
const V = 'curio-shell-dev', MEDIA = 'curio-media-1', DAYS = 'curio-days-1'; // offline.js keeps MEDIA up to date file by file
const SHELL = ['./', 'index.html', 'app.js', 'play.js', 'offline.js', 'manifest.webmanifest', 'icon-192.png', 'data/facts.json', 'data/fresh.json', 'data/quiz.json', 'data/links.json', 'data/days.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache:'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
// Every app on username.github.io shares one cache store: only ever remove Curio's own.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('curio-') && x !== V && x !== MEDIA && x !== DAYS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL('./', self.registration.scope).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base)) return;
  if (e.request.headers.get('x-curio-save')) return; // offline.js is saving this file itself
  const path = u.pathname.slice(base.length), media = /^(pics|text)\//.test(path);
  e.respondWith((async () => {
    const c = await caches.open(media ? MEDIA : V), hit = await c.match(e.request, { ignoreSearch:true });
    if (hit && path !== 'data/fresh.json' && !path.startsWith('text/ai-')) return hit;
    const net = fetch(e.request).then(r => { if (r.ok && (media || hit)) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; } // new daily facts arrive in the background
    try { return await net; } catch (err) { if (e.request.mode === 'navigate') return (await c.match('index.html')) || Response.error(); throw err; }
  })());
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data?.json() ?? {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Did you know?', { body:d.body || 'A new fact is waiting.', icon:new URL('icon-192.png', self.registration.scope).href, tag:d.tag, data:{ path:d.path || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const scope = self.registration.scope; let to = scope;
  try { const u = new URL(e.notification.data?.path || './', scope).href; if (u.startsWith(scope)) to = u; } catch {}
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type:'window', includeUncontrolled:true })).find(c => c.url.startsWith(scope));
    if (w) try { await w.focus(); w.postMessage({ open:to }); return; } catch {}
    await self.clients.openWindow(to);
  })());
});

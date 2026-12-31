// Nexus Edison nel browser: il gioco si apre anche senza internet.
// Con la rete si usa sempre la versione pubblicata più recente; la copia salvata serve solo quando la rete manca.
const C = 'nexus-edison'; const FILES = ['./', './nexus-dati.js'];
const nome = (url) => { const p = new URL(url).pathname; const base = new URL('./', self.registration.scope).pathname; return p === base || p === `${base}index.html` ? './' : p === `${base}nexus-dati.js` ? './nexus-dati.js' : null; };
const salva = async (k, r) => { const c = await caches.open(C); const o = await c.match(k); const t = r.headers.get('etag'); if (!o || !t || o.headers.get('etag') !== t) await c.put(k, r); };
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(Promise.allSettled(FILES.map((f) => fetch(f, { cache: 'force-cache' }).then((r) => (r.ok ? salva(f, r) : null))))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const k = nome(e.request.url); if (!k) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.status === 200) e.waitUntil(salva(k, r.clone()).catch(() => {})); return r; })
    .catch(async () => (await (await caches.open(C)).match(k)) || Response.error()));
});

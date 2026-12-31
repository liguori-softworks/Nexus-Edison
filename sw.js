// Nexus Edison nel browser: il gioco si apre anche senza internet.
// Con la rete si usa sempre la versione pubblicata più recente (chiesta a GitHub ogni volta, non alla memoria del browser);
// la copia salvata serve solo quando la rete manca.
const C = 'nexus-edison'; const FILES = ['./', './nexus-dati.js'];
const nome = (url) => { const p = new URL(url).pathname; const base = new URL('./', self.registration.scope).pathname; return p === base || p === `${base}index.html` ? './' : p === `${base}nexus-dati.js` ? './nexus-dati.js' : null; };
// la copia si rifà solo se il file è cambiato: niente doppione da 25 MB in memoria a ogni apertura
const nuovo = async (k, r) => { const o = await (await caches.open(C)).match(k); const t = r.headers.get('etag'); return !o || !t || o.headers.get('etag') !== t; };
const salva = async (k, r) => (await caches.open(C)).put(k, r);
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(Promise.allSettled(FILES.map((f) => fetch(f, { cache: 'no-cache' }).then(async (r) => (r.ok && (await nuovo(f, r)) ? salva(f, r) : null))))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const k = nome(e.request.url); if (!k) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache' }) : e.request);
      if (r.ok && r.status === 200 && (await nuovo(k, r))) e.waitUntil(salva(k, r.clone()).catch(() => {}));
      return r;
    } catch { return (await (await caches.open(C)).match(k)) || Response.error(); }
  })());
});

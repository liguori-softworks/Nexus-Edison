// Scarica le immagini di tutte le carte del gioco dentro www/carte/ e attiva le copie locali nell'index.html,
// così l'APK mostra le carte anche senza internet. Uso: node scripts/scarica-carte.mjs   (Node 18 o superiore)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const WWW = path.join(ROOT, 'www');
// i codici delle carte sono scritti dentro index.html (dalla v0.9.8); carte-ids.json serve solo per le versioni precedenti
const dentro = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8').match(/id="nx-ids"[^>]*>(\[[\d,]+\])</);
const ids = JSON.parse(dentro ? dentro[1] : fs.readFileSync(path.join(ROOT, 'carte-ids.json'), 'utf8'));
const KINDS = {
  full: (id) => `https://images.ygoprodeck.com/images/cards/${id}.jpg`,
  small: (id) => `https://images.ygoprodeck.com/images/cards_small/${id}.jpg`,
  art: (id) => `https://images.ygoprodeck.com/images/cards_cropped/${id}.jpg`,
  // illustrazione 2× con leggera nitidezza (stessa usata online dal gioco)
  hd: (id) => `https://wsrv.nl/?url=images.ygoprodeck.com/images/cards_cropped/${id}.jpg&w=1248&h=1248&fit=cover&a=center&sharp=1&q=92&output=webp`,
};
const EXT = { full: 'jpg', small: 'jpg', art: 'jpg', hd: 'webp' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, out) {
  if (fs.existsSync(out) && fs.statSync(out).size > 1000) return 'gia';
  for (let t = 1; t <= 4; t++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'NexusEdison-personal-build' } });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 1000) { fs.writeFileSync(out, buf); return 'ok'; }
      }
      if (res.status === 404) return 'manca';
    } catch { /* riprova */ }
    await sleep(800 * t);
  }
  return 'errore';
}

const jobs = [];
for (const kind of Object.keys(KINDS)) {
  fs.mkdirSync(path.join(WWW, 'carte', kind), { recursive: true });
  for (const id of ids) jobs.push([KINDS[kind](id), path.join(WWW, 'carte', kind, `${id}.${EXT[kind]}`), `${kind}/${id}`]);
}
const stats = { ok: 0, gia: 0, manca: 0, errore: 0 }; const falliti = [];
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const [url, out, name] = jobs[i++];
    const r = await get(url, out); stats[r]++;
    if (r === 'manca' || r === 'errore') falliti.push(name);
    await sleep(60); // gentile con i server di YGOPRODeck
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`Immagini: ${stats.ok} scaricate, ${stats.gia} già presenti, ${stats.manca} non trovate, ${stats.errore} errori su ${jobs.length}`);
if (falliti.length) console.log('Non disponibili (il gioco userà la versione online o la sagoma):', falliti.join(', '));

// attiva le copie locali nell'index.html (una sola volta)
const idx = path.join(WWW, 'index.html');
let html = fs.readFileSync(idx, 'utf8');
// elenco delle carte presenti nell'app: quelle aggiunte in seguito dall'aggiornamento automatico si caricano online
const FLAG = `<script>window.__NX_LOCAL_CARDS__=true;window.__NX_LOCAL_IDS__=${JSON.stringify(ids)}</script>`;
if (!html.includes('__NX_LOCAL_CARDS__=true')) {
  html = html.replace(/<head>/i, `<head>\n    ${FLAG}`);
  fs.writeFileSync(idx, html);
  console.log('index.html: immagini locali attivate.');
} else console.log('index.html: immagini locali già attive.');

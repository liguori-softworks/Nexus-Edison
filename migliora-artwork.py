"""Ingrandisce gli artwork delle carte mentre GitHub crea l'APK (Real-ESRGAN x4plus-anime, licenza BSD-3).
Parte dagli originali appena scaricati in <carte>/art e scrive <carte>/hd, dentro l'app: niente viene salvato nel
repository. Gli artwork già pronti si riprendono dall'APK precedente. Lo lancia da solo il file apk.yml.
Uso: python migliora-artwork.py <cartella carte> <cartella modello> [cartella con gli APK precedenti] [minuti massimi]"""
import glob, hashlib, json, os, sys, time, zipfile
import cv2, ncnn, numpy as np

CARTE, MODELLO = sys.argv[1], sys.argv[2]
PRIMA = sys.argv[3] if len(sys.argv) > 3 else ''
LIMITE = float(sys.argv[4]) * 60 if len(sys.argv) > 4 else 1e9
RICETTA = 1  # da aumentare solo se cambia il metodo: gli artwork vengono rifatti tutti
HD = os.path.join(CARTE, 'hd'); LISTA = os.path.join(HD, 'pronti.json')
LATO, BLOCCO, BORDO = 1280, 208, 12
FEDELTA = 1.2  # raggio (pixel dell'originale) della correzione di colori e ombre

rete = ncnn.Net(); rete.opt.num_threads = os.cpu_count() or 2
if rete.load_param(os.path.join(MODELLO, 'realesrgan-x4plus-anime.param')) or rete.load_model(os.path.join(MODELLO, 'realesrgan-x4plus-anime.bin')):
    sys.exit('modello non trovato')


def ingrandisci(img):
    h, w = img.shape[:2]
    q = cv2.copyMakeBorder(img, BORDO, BORDO, BORDO, BORDO, cv2.BORDER_REFLECT_101)[..., ::-1].astype(np.float32) / 255
    out = np.zeros((h * 4, w * 4, 3), np.float32)
    for y in range(0, h, BLOCCO):
        for x in range(0, w, BLOCCO):
            hh, ww = min(BLOCCO, h - y), min(BLOCCO, w - x)
            t = np.ascontiguousarray(q[y:y + hh + 2 * BORDO, x:x + ww + 2 * BORDO].transpose(2, 0, 1))
            with rete.create_extractor() as e:
                e.input('data', ncnn.Mat(t)); ret, r = e.extract('output')
                if ret: raise RuntimeError('rete')
                r = np.array(r).transpose(1, 2, 0)[..., ::-1]
            out[y * 4:(y + hh) * 4, x * 4:(x + ww) * 4] = r[BORDO * 4:(BORDO + hh) * 4, BORDO * 4:(BORDO + ww) * 4] * 255
    out = np.clip(out, 0, 255)
    # fedeltà: colori e ombre tornano quelli dell'originale, i contorni restano nitidi
    diff = cv2.GaussianBlur(img.astype(np.float32) - cv2.resize(out, (w, h), interpolation=cv2.INTER_AREA), (0, 0), FEDELTA)
    out = np.clip(out + cv2.resize(diff, (w * 4, h * 4), interpolation=cv2.INTER_CUBIC), 0, 255)
    return cv2.resize(out, (LATO, LATO), interpolation=cv2.INTER_AREA).round().astype(np.uint8)


os.makedirs(HD, exist_ok=True)
prima = {}; archivio = None
for apk in sorted(glob.glob(os.path.join(PRIMA, '*.apk')), key=os.path.getmtime, reverse=True) if PRIMA else []:
    try:
        z = zipfile.ZipFile(apk); d = json.loads(z.read('assets/public/carte/hd/pronti.json'))
        if d.get('ricetta') == RICETTA: prima, archivio = d['carte'], z; break
    except Exception: continue

inizio = time.time(); pronti = {}; fatti = ripresi = errori = rimasti = 0
for f in sorted(glob.glob(os.path.join(CARTE, 'art', '*.jpg'))):
    cid = os.path.basename(f)[:-4]; dest = os.path.join(HD, cid + '.webp')
    try:
        dati = open(f, 'rb').read(); firma = hashlib.sha1(dati).hexdigest()[:16]
        if prima.get(cid) == firma:
            v = archivio.read(f'assets/public/carte/hd/{cid}.webp')
            if len(v) > 1000: open(dest, 'wb').write(v); pronti[cid] = firma; ripresi += 1; continue
        if time.time() - inizio > LIMITE: rimasti += 1; continue
        img = cv2.imdecode(np.frombuffer(dati, np.uint8), cv2.IMREAD_COLOR)
        h, w = img.shape[:2]; s = min(h, w); img = img[(h - s) // 2:(h - s) // 2 + s, (w - s) // 2:(w - s) // 2 + s]
        ok, v = cv2.imencode('.webp', ingrandisci(img), [cv2.IMWRITE_WEBP_QUALITY, 88])
        if not ok: raise RuntimeError('webp')
        open(dest, 'wb').write(v.tobytes()); pronti[cid] = firma; fatti += 1
        if fatti % 10 == 0: print(f'{fatti} artwork ingranditi, {(time.time() - inizio) / fatti:.0f} secondi ciascuno', flush=True)
    except Exception as e: errori += 1; print('saltato', cid, e, flush=True)
json.dump({'ricetta': RICETTA, 'carte': pronti}, open(LISTA, 'w'))
print(f'Artwork: {fatti} ingranditi, {ripresi} ripresi dall\'APK precedente, {errori} saltati, {rimasti} rimandati alla prossima build')

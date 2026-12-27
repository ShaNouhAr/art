// Appels aux modèles, avec progression et annulation.
import { busy } from './ui.js';
import { mkCanvas, resized, PROXY, MAX_SIDE, isTouch } from './state.js';
function atelier(url) {
let w, idle, n = 0; const wait = new Map();
const kill = () => { w?.terminate(); w = null; };
/** muet : rappel de progression à la place de la fenêtre d'attente (traitement par lot). */
return function call(op, args, label, transfer = [], muet) {
  clearTimeout(idle);
  if (!w) { w = new Worker(url, { type: 'module' }); w.onerror = e => { for (const x of wait.values()) x.ko(new Error(e.message || 'Le module IA n’a pas pu démarrer.')); wait.clear(); kill(); };
    w.onmessage = ({ data: d }) => { const x = wait.get(d.id); if (!x) return; if (d.ok) { wait.delete(d.id); x.ok(d.ok); } else if (d.err) { wait.delete(d.id); x.ko(new Error(d.err)); } else if (x.muet) { if ('load' in d) x.muet(`Téléchargement du modèle (une seule fois) · ${d.mb.toFixed(0)} Mo`); } else if ('load' in d) busy.set(`Téléchargement du modèle (une seule fois) · ${d.mb.toFixed(0)} Mo`, d.load); else if (d.p != null) busy.set(x.label, d.p); else if (d.stage) busy.set(x.label, null); }; }
  const id = ++n;
  return new Promise((ok, ko) => {
    wait.set(id, { ok, ko, label, muet }); if (!muet) busy.show(label, () => { wait.delete(id); kill(); ko(Object.assign(new Error('Annulé'), { cancelled: true })); });
    w.postMessage({ id, op, ...args }, transfer);
  }).finally(() => { if (!muet) busy.hide(); idle = setTimeout(kill, 90000); });
};
}
const call = atelier('/ai.worker.js'), parole = atelier('/parole.worker.js');
const px = (c, x = 0, y = 0, W = c.width, H = c.height) => c.getContext('2d', { willReadFrequently: true }).getImageData(x, y, W, H);
/** Masque alpha du sujet (canvas noir transparent). */
export async function cutout(src, muet) {
  const s = mkCanvas(1024, 1024), x = s.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024); x.imageSmoothingQuality = 'high'; x.drawImage(resized(src, 2048), 0, 0, 1024, 1024);
  const d = px(s).data, r = await call('cutout', { px: d }, 'Recherche du sujet…', [d.buffer], muet);
  const im = new ImageData(1024, 1024); for (let i = 0; i < r.a.length; i++) im.data[i * 4 + 3] = r.a[i]; x.putImageData(im, 0, 0);
  const k = Math.min(1, PROXY / Math.max(src.width, src.height)), o = mkCanvas(src.width * k, src.height * k), y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(s, 0, 0, o.width, o.height);
  o._weak = r.weak; return o;
}
/** Efface la zone peinte (mask : canvas dont l'alpha marque la zone). */
export async function erase(src, mask, label = 'Reconstruction du fond…') {
  const mw = mask.width, mh = mask.height, md = px(mask).data; let x0 = mw, y0 = mh, x1 = -1, y1 = -1;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (md[(y * mw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const k = src.width / mw, W = (x1 - x0 + 1) * k, H = (y1 - y0 + 1) * k, m = Math.max(W, H) * .9 + 90;
  const X = Math.max(0, Math.floor(x0 * k - m)), Y = Math.max(0, Math.floor(y0 * k - m)), X2 = Math.min(src.width, Math.ceil(x0 * k + W + m)), Y2 = Math.min(src.height, Math.ceil(y0 * k + H + m)), cw = X2 - X, ch = Y2 - Y;
  const q = Math.min(1, 1400 / Math.max(cw, ch)), w1 = Math.round(cw * q), h1 = Math.round(ch * q);
  const part = mkCanvas(w1, h1); part.getContext('2d').drawImage(src, X, Y, cw, ch, 0, 0, w1, h1);
  const mm = mkCanvas(w1, h1), mx = mm.getContext('2d'); mx.drawImage(mask, X / k, Y / k, cw / k, ch / k, 0, 0, w1, h1);
  const a = px(mm).data, hole = new Uint8Array(w1 * h1).fill(255); for (let i = 0; i < hole.length; i++) if (a[i * 4 + 3] > 40) hole[i] = 0;
  const p = px(part).data, r = await call('erase', { px: p, mask: hole, w: w1, h: h1 }, label, [p.buffer]);
  const res = mkCanvas(w1, h1), rx = res.getContext('2d'); rx.putImageData(new ImageData(r.px, w1, h1), 0, 0);
  // Seule la zone peinte change, avec un léger fondu au bord.
  const soft = mkCanvas(w1, h1), sx = soft.getContext('2d'); sx.filter = 'blur(1.5px)'; for (let i = 0; i < 4; i++) sx.drawImage(mm, 0, 0); sx.filter = 'none'; sx.globalCompositeOperation = 'source-in'; sx.drawImage(res, 0, 0);
  const out = mkCanvas(src.width, src.height), ox = out.getContext('2d'); ox.drawImage(src, 0, 0); ox.globalCompositeOperation = src._opaque ? 'source-over' : 'source-atop'; ox.imageSmoothingQuality = 'high'; ox.drawImage(soft, X, Y, cw, ch); out._opaque = src._opaque; return out;
}
export async function upscale(src, factor) {
  const max = Math.min(8192, Math.max(MAX_SIDE, 4096)), W = Math.round(src.width * factor), H = Math.round(src.height * factor), lim = Math.min(1, max / Math.max(W, H), Math.sqrt(16.7e6 / (W * H)));
  const fw = Math.round(W * lim), fh = Math.round(H * lim), cap = Math.sqrt((isTouch ? 16e6 : 48e6) / 16 / (src.width * src.height)), inp = resized(src, Math.floor(Math.max(src.width, src.height) * Math.min(1, cap, fw / src.width / 2))), d = px(inp).data;
  const gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
  const r = await call('upscale', { px: d, w: inp.width, h: inp.height, gpu }, 'Agrandissement…', [d.buffer]);
  const big = mkCanvas(inp.width * 4, inp.height * 4); big.getContext('2d').putImageData(new ImageData(r.px, big.width, big.height), 0, 0);
  const out = resized(big, Math.max(fw, fh));
  if (!src._opaque) { const x = out.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, out.width, out.height); }
  out._opaque = src._opaque; return out;
}

/* ---------- visage et cheveux (MediaPipe) ---------- */
let vision, faceL, segm;
async function mp() { if (!vision) { const m = await import('/mp/vision_bundle.mjs'); vision = { m, fs: await m.FilesetResolver.forVisionTasks('/mp/wasm') }; } return vision; }
export async function faces(src) {
  busy.show('Recherche des visages…');
  try {
    const { m, fs } = await mp(); faceL ||= await m.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: '/models/face.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 6, minFaceDetectionConfidence: .4 });
    return faceL.detect(resized(src, 1600)).faceLandmarks;
  } finally { busy.hide(); }
}
/** Ovale qui couvre un visage, dans le repère de la photo. */
function cadreVisage(f, x, y, w, h) { const P = i => ({ x: x + f[i].x * w, y: y + f[i].y * h }), a = P(234), b = P(454), t = P(10), d = P(152), ht = Math.hypot(t.x - d.x, t.y - d.y), v = Math.max(Math.hypot(a.x - b.x, a.y - b.y), ht * .62), z = { x: (a.x + b.x + t.x + d.x) / 4, y: (a.y + b.y + t.y + d.y) / 4, w: v * 1.22, h: ht * 1.3, r: Math.atan2(t.x - d.x, d.y - t.y) }; return z; }
/** Cadres des visages, petits compris : la photo entière puis des morceaux qui se recouvrent. */
export async function faceBoxes(src) {
  busy.show('Recherche des visages…');
  try {
    const { m, fs } = await mp(); faceL ||= await m.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: '/models/face.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 6, minFaceDetectionConfidence: .4 });
    const im = resized(src, 3000), out = [], W = im.width, H = im.height, L = Math.max(W, H), plan = [];
    // Le modèle ne voit que les visages assez grands dans l'image reçue : les morceaux sont de plus en plus petits.
    for (const n of [1, 2, 3, 5, 7, 10]) { if (n > 1 && L / n < 190) break; const s = n === 1 ? L : L / n * 1.4, nx = Math.max(1, Math.ceil((W - s) / (L / n)) + 1), ny = Math.max(1, Math.ceil((H - s) / (L / n)) + 1), w = Math.min(s, W), h = Math.min(s, H); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) plan.push([nx > 1 ? (W - w) * i / (nx - 1) : 0, ny > 1 ? (H - h) * j / (ny - 1) : 0, w, h]); }
    let fait = 0; for (const [x, y, w, h] of plan) {
      const q = Math.min(1, 640 / Math.max(w, h)), c = mkCanvas(w * q, h * q), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height);
      for (const f of faceL.detect(c).faceLandmarks) {
        const z = cadreVisage(f, x, y, w, h);
        if (!out.some(o => Math.hypot(o.x - z.x, o.y - z.y) < Math.max(o.w, z.w) * .5)) out.push(z);
      }
      busy.set(null, ++fait / plan.length); await new Promise(r => setTimeout(r));
    }
    return out.map(z => ({ ...z, x: z.x / W, y: z.y / H, w: z.w / W, h: z.h / W }));
  } finally { busy.hide(); }
}
/** Masque des cheveux (classe 1) ou d'une autre classe. */
export async function segment(src, cls) {
  busy.show('Repérage des cheveux…');
  try {
    const { m, fs } = await mp(); segm ||= await m.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: '/models/selfie.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    const s = resized(src, 1024), r = segm.segment(s), k = r.confidenceMasks[cls], f = k.getAsFloat32Array(), im = new ImageData(k.width, k.height); let sum = 0;
    for (let i = 0; i < f.length; i++) { im.data[i * 4 + 3] = f[i] * 255; sum += f[i]; }
    const o = mkCanvas(k.width, k.height); o.getContext('2d').putImageData(im, 0, 0); r.close(); o._cover = sum / f.length; return o;
  } finally { busy.hide(); }
}

/* ---------- vidéo : appels directs, image par image ---------- */
export async function pretPersonne() { const { m, fs } = await mp(); segm ||= await m.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: '/models/selfie.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true }); }
export async function pretVisages() { const { m, fs } = await mp(); faceL ||= await m.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: '/models/face.task', delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 6, minFaceDetectionConfidence: .4 }); }
/** Somme de classes en masque alpha : 0 fond, 1 cheveux, 2 peau du corps, 3 visage, 4 vêtements, 5 accessoires. */
function masqueDe(src, cls, net) {
  const r = segm.segment(src), M = cls.map(k => r.confidenceMasks[k].getAsFloat32Array()), { width: w, height: h } = r.confidenceMasks[0], im = new ImageData(w, h); let n = 0; for (let i = 0; i < w * h; i++) { let v = 0; for (const m of M) v += m[i]; if (net) v = Math.min(1, Math.max(0, (v - .3) / .4)); im.data[i * 4 + 3] = v * 255; n += v; }
  r.close(); const o = mkCanvas(w, h); o.getContext('2d').putImageData(im, 0, 0); o._cover = n / (w * h); return o;
}
export const personneVite = src => segm && masqueDe(resized(src, 512), [1, 2, 3, 4, 5], true);
export async function parties(src, cls) { busy.show('Repérage…'); try { await pretPersonne(); return masqueDe(resized(src, 1024), cls, true); } finally { busy.hide(); } }
/** Cadres des visages. tuile : -1 tout de suite partout ; 0 à 4, l'image entière puis un seul quart à la fois. */
export function visagesVite(src, tuile) {
  if (!faceL) return []; const W = src.width, H = src.height, w = W * .6, h = H * .6, Q = [[0, 0, W, H], [0, 0, w, h], [W - w, 0, w, h], [0, H - h, w, h], [W - w, H - h, w, h]], out = [];
  for (const [x, y, a, b] of tuile < 0 ? Q : tuile ? [Q[0], Q[tuile]] : [Q[0]]) { const q = Math.min(1, 640 / Math.max(a, b)), c = mkCanvas(a * q, b * q); c.getContext('2d').drawImage(src, x, y, a, b, 0, 0, c.width, c.height); for (const f of faceL.detect(c).faceLandmarks) { const z = cadreVisage(f, x, y, a, b); z.x /= W; z.y /= H; z.w /= W; z.h /= W; if (!out.some(o => Math.hypot(o.x - z.x, o.y - z.y) < Math.max(o.w, z.w) * .5)) out.push(z); } }
  return out;
}

/* ---------- parole ---------- */
/** Son mono à 16 kHz attendu par la transcription. */
async function mono16(buf) { const o = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000), s = o.createBufferSource(); s.buffer = buf; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0); }
export async function transcris(buf, langue) { const son = await mono16(buf); return (await parole('transcris', { son, langue }, 'Écoute de la voix…', [son.buffer])).L; }
/** sens : 'fr-en' ou 'en-fr'. */
export const traduis = async (L, sens) => (await parole('traduis', { L, sens }, 'Traduction…')).L;
export async function parle(txt, qui, vite) { const { son, hz } = await parole('parle', { txt, qui, vite }, 'Lecture du texte…'), b = new AudioBuffer({ length: son.length, sampleRate: hz, numberOfChannels: 1 }); b.copyToChannel(son, 0); return b; }

/** Description d'une image, en anglais. */
export async function decrit(src) { const c = resized(src, 768), d = px(c).data; return (await parole('decrit', { px: d, w: c.width, h: c.height }, 'Description…', [d.buffer])).txt; }

/* ---------- photo ---------- */
/** Couleurs proposées pour une image en noir et blanc : canvas de la taille de l'image, à fondre sur l'original. */
export async function colorise(src) {
  const N = 512, s = mkCanvas(N, N), x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(resized(src, 1024), 0, 0, N, N); const d = px(s).data, r = await call('colorise', { px: d }, 'Mise en couleur…', [d.buffer]);
  // Les teintes viennent du modèle, en petit ; la lumière reste celle de la photo, en grand.
  const big = resized(src, PROXY), W = big.width, H = big.height, t = mkCanvas(N, N); t.getContext('2d').putImageData(new ImageData(r.px, N, N), 0, 0); return t;
}
const morceaux = async (op, src, label, args = {}) => { const d = px(src).data, r = await call(op, { px: d, w: src.width, h: src.height, ...args }, label, [d.buffer]), o = mkCanvas(src.width, src.height); o.getContext('2d').putImageData(new ImageData(r.px, src.width, src.height), 0, 0); if (!src._opaque) { const x = o.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); } o._opaque = src._opaque; return o; };
export const debruite = (src, force) => morceaux('debruite', src, 'Réduction du grain…', { force });
export const deflou = src => morceaux('deflou', src, 'Correction du flou…');
/** Repeint src avec les couleurs et la matière de modele ; k : 0 à 1. */
export async function style(src, modele, k, cote = 1024) {
  const seize = (c, m) => { const s = resized(c, m), o = mkCanvas(Math.max(64, Math.round(s.width / 8) * 8), Math.max(64, Math.round(s.height / 8) * 8)), x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(s, 0, 0, o.width, o.height); return o; }, a = seize(src, cote), b = seize(modele, 512), da = px(a).data, db = px(b).data;
  const r = await call('style', { px: da, w: a.width, h: a.height, st: db, sw: b.width, sh: b.height, k }, 'Peinture en cours…', [da.buffer, db.buffer]), o = mkCanvas(a.width, a.height); o.getContext('2d').putImageData(new ImageData(r.px, o.width, o.height), 0, 0); return o;
}
/** Prépare une photo pour en sortir des objets au doigt. Rend toucher(points) → masque alpha 256 de côté au plus. */
export async function objets(src) {
  const k = 1024 / Math.max(src.width, src.height), w = Math.round(src.width * k), h = Math.round(src.height * k), c = mkCanvas(w, h); c.getContext('2d').drawImage(resized(src, 2048), 0, 0, w, h); const d = px(c).data, jeton = Math.random(); await call('samVoit', { px: d, w, h, jeton }, 'Lecture de la photo…', [d.buffer]);
  return async P => { const r = await call('samTouche', { P: P.map(p => [p.x * w, p.y * h, p.plus ? 1 : 0]), w, h, jeton }, 'Repérage…', [], () => {}), o = mkCanvas(r.w, r.h), im = new ImageData(r.w, r.h); for (let i = 0; i < r.a.length; i++) im.data[i * 4 + 3] = r.a[i]; o.getContext('2d').putImageData(im, 0, 0); return o; };
}

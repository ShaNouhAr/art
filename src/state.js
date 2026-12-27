// Document, historique, images et sauvegarde locale.
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clone = o => structuredClone(o);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const isTouch = matchMedia('(pointer:coarse)').matches;
const lowMem = (navigator.deviceMemory || 8) <= 4;
export const MAX_SIDE = isTouch ? (lowMem ? 2560 : 3200) : 4096;
const MAX_HISTORY_PX = (isTouch ? 90 : 220) * 1e6;

export function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
export const touch = c => proxies.delete(c);
export function resized(src, max) {
  const m = Math.max(src.width, src.height);
  if (m <= max) return src;
  let cur = src;
  // Réduction par moitiés pour éviter le crénelage.
  while (Math.max(cur.width, cur.height) > max * 2) {
    const n = mkCanvas(cur.width / 2, cur.height / 2);
    n.getContext('2d').drawImage(cur, 0, 0, n.width, n.height); cur = n;
  }
  const k = max / Math.max(cur.width, cur.height), out = mkCanvas(cur.width * k, cur.height * k), x = out.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

/* ---------- images (immuables une fois enregistrées) ---------- */
export const bitmaps = new Map();
const proxies = new WeakMap();
export function addBitmap(canvas, opaque = false) {
  const id = uid(); canvas._opaque = opaque; bitmaps.set(id, canvas); return id;
}
export const bmp = id => bitmaps.get(id);
export const PROXY = isTouch ? 1280 : 1600;
export function proxy(id, max = PROXY) {
  const c = bitmaps.get(id); if (!c) return null;
  if (Math.max(c.width, c.height) <= max) return c;
  let m = proxies.get(c); if (!m) proxies.set(c, m = {});
  return m[max] || (m[max] = resized(c, max));
}

export async function fileToCanvas(file, max = MAX_SIDE) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    // Safari et SVG passent par une balise image.
    const url = URL.createObjectURL(file);
    try { img = new Image(); img.src = url; await img.decode(); }
    catch { const H = await import('./heic.js'); if (!await H.estHeic(file).catch(() => false)) throw new Error('Ce fichier n’est pas une image lisible par ce navigateur.'); img = await H.lisHeic(file); }
    finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  }
  const w = img.width || 1024, h = img.height || 1024, k = Math.min(1, max / Math.max(w, h));
  const c = mkCanvas(w * k, h * k), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  img.close?.();
  c._opaque = /jpe?g|heic|heif/i.test(file.type || file.name || '');
  return c;
}

/* ---------- état de l'éditeur ---------- */
export const ed = {
  doc: null, sel: null, tool: null, busy: false,
  hist: [], hi: -1, dirty: false,
  view: { x: 0, y: 0, k: 1, auto: true },
  listeners: new Set(),
};
export const on = f => (ed.listeners.add(f), () => ed.listeners.delete(f));
export const emit = (type, data) => ed.listeners.forEach(f => f(type, data));

export const layer = id => ed.doc?.layers.find(l => l.id === id);
export const selected = () => ed.sel && layer(ed.sel);
export const baseLayer = () => ed.doc?.layers.find(l => l.base) || ed.doc?.layers.find(l => l.type === 'image' && l.bmp && !l.tex && !l.flare);
/** Calque image visé par les outils photo. */
export const target = () => { const s = selected(); return s ? (s.type === 'image' && s.bmp ? s : null) : (baseLayer() || null); };

export const newLayer = (type, o) => ({
  id: uid(), type, name: '', x: 0, y: 0, w: 100, h: 100, rot: 0, fx: false, fy: false,
  op: 1, blend: 'source-over', hidden: false, locked: false, ...o,
});
export const newDoc = (w, h, o) => ({
  id: uid(), name: 'Sans titre', w: Math.round(w), h: Math.round(h),
  bg: { type: 'color', c: '#ffffff' }, frame: null, layers: [], created: Date.now(), ...o,
});
export function docFromCanvas(c, name) {
  const id = addBitmap(c, c._opaque);
  return newDoc(c.width, c.height, {
    name: name || 'Photo', bg: { type: 'none' },
    layers: [newLayer('image', { name: 'Photo', base: true, bmp: id, x: c.width / 2, y: c.height / 2, w: c.width, h: c.height })],
  });
}

export function changed() { emit('render'); }

export const usedBitmaps = d => {
  const s = new Set();
  for (const l of d.layers) { if (l.bmp) s.add(l.bmp); if (l.mask) s.add(l.mask); if (l.zone) s.add(l.zone.m).add(l.zone.b); }
  if (d.bg?.bmp) s.add(d.bg.bmp);
  return s;
};
function gc() {
  const count = () => { const s = new Set(); ed.hist.forEach(d => usedBitmaps(d).forEach(b => s.add(b))); return s; };
  let used = count();
  const px = s => { let n = 0; s.forEach(b => { const c = bitmaps.get(b); if (c) n += c.width * c.height; }); return n; };
  while (ed.hist.length > 2 && ed.hi > 0 && (ed.hist.length > 50 || px(used) > MAX_HISTORY_PX)) { ed.hist.shift(); ed.hi--; used = count(); }
  usedBitmaps(ed.doc).forEach(b => used.add(b));
  for (const k of [...bitmaps.keys()]) if (!used.has(k)) bitmaps.delete(k);
}
/** Boîte englobante des calques, rotation comprise. */
export function contenu(d) { let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; for (const l of d.layers) { if (l.hidden || l.tex) continue; const r = l.rot * Math.PI / 180, C = Math.abs(Math.cos(r)), S = Math.abs(Math.sin(r)), m = (l.size || 0) * .2, w = (l.w * C + l.h * S) / 2 + m, H = (l.w * S + l.h * C) / 2 + m; a = Math.min(a, l.x - w); b = Math.min(b, l.y - H); c = Math.max(c, l.x + w); e = Math.max(e, l.y + H); } return a < c ? { x: a, y: b, w: c - a, h: e - b } : null; }
const LIM = 16000;
/** Toile infinie : garde une marge libre autour du contenu. Rien ne bouge à l'écran. */
export function etend(d, vue = true) {
  const b = contenu(d); if (!b) return; const m = 1200, g = Math.ceil(Math.max(0, m - b.x)), t = Math.ceil(Math.max(0, m - b.y)), r = Math.ceil(Math.max(0, b.x + b.w + m - d.w)), q = Math.ceil(Math.max(0, b.y + b.h + m - d.h)); if (!(g + t + r + q)) return;
  const G = Math.min(g, Math.max(0, LIM - d.w)), T = Math.min(t, Math.max(0, LIM - d.h)); d.w = Math.min(LIM, d.w + G + r); d.h = Math.min(LIM, d.h + T + q); d.ox = (d.ox || 0) + G; d.oy = (d.oy || 0) + T; if (G || T) for (const l of d.layers) if (!l.tex) { l.x += G; l.y += T; } for (const l of d.layers) if (l.tex) Object.assign(l, { x: d.w / 2, y: d.h / 2, w: d.w, h: d.h }); if (vue && ed.doc === d) { ed.view.x -= G * ed.view.k; ed.view.y -= T * ed.view.k; ed.view.auto = false; }
}
/** Document à exporter : une toile infinie est ramenée à son contenu, avec une petite marge. */
export function utile(d) { const b = d.infini && contenu(d); if (!b) return d; const m = Math.min(b.w, b.h) * .04 + 10, o = clone(d); o.w = Math.round(b.w + m * 2); o.h = Math.round(b.h + m * 2); for (const l of o.layers) if (l.tex) Object.assign(l, { x: o.w / 2, y: o.h / 2, w: o.w, h: o.h }); else { l.x += m - b.x; l.y += m - b.y; } return o; }
export function commit() {
  if (ed.doc.infini) etend(ed.doc);
  ed.hist.length = ed.hi + 1;
  ed.hist.push(clone(ed.doc)); ed.hi++;
  gc(); ed.dirty = true;
  emit('history'); emit('render'); scheduleSave();
}
export function go(step) {
  const n = ed.hi + step; if (n < 0 || n >= ed.hist.length) return false;
  const av = ed.doc; ed.hi = n; ed.doc = clone(ed.hist[n]); ed.view.x += ((av.ox || 0) - (ed.doc.ox || 0)) * ed.view.k; ed.view.y += ((av.oy || 0) - (ed.doc.oy || 0)) * ed.view.k;
  if (!layer(ed.sel)) ed.sel = null;
  emit('select'); emit('history'); emit('doc'); emit('render'); scheduleSave();
  return true;
}
export function loadDoc(doc) {
  ed.doc = doc; ed.sel = null; ed.hist = [clone(doc)]; ed.hi = 0; ed.view.auto = true;
  gc(); emit('doc'); emit('select'); emit('history'); emit('render'); scheduleSave();
}
export function select(id) { if (ed.sel === id) return; ed.sel = id; emit('select'); emit('render'); }
export function addLayer(l, at) {
  if (at == null) ed.doc.layers.push(l); else ed.doc.layers.splice(at, 0, l);
  ed.sel = l.id; emit('select');
}
export function removeLayer(id) {
  const l = layer(id); if (!l) return;
  if (l.slot) { l.bmp = null; l.mask = null; l.zone = null; l.adj = l.lut = l.efx = null; }
  else ed.doc.layers = ed.doc.layers.filter(x => x.id !== id);
  ed.sel = null; emit('select'); commit();
}

/* ---------- IndexedDB ---------- */
let dbp;
const db = () => dbp ||= new Promise((ok, ko) => {
  const r = indexedDB.open('art', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('bitmaps'); d.createObjectStore('stickers', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
const wait = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const st = async (n, m = 'readonly') => (await db()).transaction(n, m).objectStore(n);
export const toBlob = (c, type = 'image/png', q) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('Image trop grande pour ce navigateur.')), type, q));

const saved = new WeakSet();
let saveT, saving = Promise.resolve(), thumbOf = null;
export const setThumbMaker = f => { thumbOf = f; };
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(saveNow, 900); }
export function saveNow() {
  clearTimeout(saveT);
  if (!ed.doc) return saving;
  const doc = clone(ed.doc), imgs = [...usedBitmaps(doc)].map(k => [k, bitmaps.get(k)]).filter(x => x[1]);
  return saving = saving.then(async () => {
    for (const [k, c] of imgs) if (!saved.has(c)) {
      const b = await toBlob(c, c._opaque ? 'image/jpeg' : 'image/png', .96);
      await wait((await st('bitmaps', 'readwrite')).put(b, doc.id + '/' + k)); saved.add(c);
    }
    const thumb = await toBlob(await thumbOf(utile(doc)), 'image/webp', .8);
    doc.modified = Date.now();
    await wait((await st('projects', 'readwrite')).put({ id: doc.id, name: doc.name, modified: doc.modified, w: doc.w, h: doc.h, doc, thumb }));
    const keep = new Set(imgs.map(x => doc.id + '/' + x[0]));
    const s = await st('bitmaps', 'readwrite'), keys = await wait(s.getAllKeys(IDBKeyRange.bound(doc.id + '/', doc.id + '/\uffff')));
    // On ne purge que ce qui n'est plus dans l'historique non plus.
    for (const k of keys) if (!keep.has(k) && !bitmaps.has(k.split('/')[1])) s.delete(k);
    ed.dirty = false; emit('saved');
  }).catch(e => { console.error(e); emit('savefail', e); });
}
export async function listProjects() {
  const a = await wait((await st('projects')).getAll());
  return a.sort((x, y) => y.modified - x.modified);
}
/** Lit un projet et ses images sans l'ouvrir. */
export async function lisProjet(id) {
  const p = await wait((await st('projects')).get(id)); if (!p) throw new Error('Projet introuvable.');
  for (const k of usedBitmaps(p.doc)) {
    const b = await wait((await st('bitmaps')).get(id + '/' + k));
    if (b) { const c = await fileToCanvas(b, 8192); c._opaque = b.type === 'image/jpeg'; saved.add(c); bitmaps.set(k, c); }
  }
  return p.doc;
}
/** Point de départ d'une édition, avec ses images, pour pouvoir y revenir. */
export const depart = d => ({ neuf: !d.modified, doc: clone(d), bm: [...usedBitmaps(d)].map(k => [k, bitmaps.get(k)]).filter(x => x[1]) });
export async function revient(o) {
  await saving; if (o.neuf) { clearTimeout(saveT); ed.doc = null; return deleteProject(o.doc.id); }
  for (const [k, c] of o.bm) { bitmaps.set(k, c); if (await wait((await st('bitmaps')).getKey(o.doc.id + '/' + k)) === undefined) saved.delete(c); }
  ed.doc = clone(o.doc); await saveNow();
}
export async function openProject(id) { loadDoc(await lisProjet(id)); }
/** Modifie la fiche d'un projet enregistré. */
export async function etatProjet(id, f) { if (ed.doc?.id === id) { f(ed.doc); ed.hist.forEach(f); } const p = await wait((await st('projects')).get(id)); if (!p) return; f(p.doc); await wait((await st('projects', 'readwrite')).put(p)); }
export async function deleteProject(id) {
  (await st('projects', 'readwrite')).delete(id);
  (await st('bitmaps', 'readwrite')).delete(IDBKeyRange.bound(id + '/', id + '/\uffff'));
}
export async function renameProject(id, name) {
  const p = await wait((await st('projects')).get(id)); p.name = p.doc.name = name;
  await wait((await st('projects', 'readwrite')).put(p));
}
export async function duplicateProject(id) {
  const p = await wait((await st('projects')).get(id)), nid = uid();
  for (const k of usedBitmaps(p.doc)) { const b = await wait((await st('bitmaps')).get(id + '/' + k)); if (b) await wait((await st('bitmaps', 'readwrite')).put(b, nid + '/' + k)); }
  p.id = p.doc.id = nid; p.name = p.doc.name = p.name + ' (copie)'; p.modified = Date.now();
  await wait((await st('projects', 'readwrite')).put(p)); return nid;
}
export const myStickers = async () => (await wait((await st('stickers')).getAll())).sort((a, b) => b.t - a.t);
export const saveSticker = async c => { const blob = await toBlob(resized(c, 1400)); return wait((await st('stickers', 'readwrite')).put({ id: uid(), t: Date.now(), blob })); };
export const deleteSticker = async id => wait((await st('stickers', 'readwrite')).delete(id));

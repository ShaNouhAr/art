// Détourage, fonds, texte, formes, stickers, style des calques, cadres, format.
import { def, startTool, endTool, refresh, openTool, kind } from '../editor.js';
import { ed, bmp, addBitmap, mkCanvas, resized, newLayer, addLayer, commit, select, selected, layer, clone, clamp, fileToCanvas, uid, proxy, myStickers, saveSticker, deleteSticker, baseLayer, changed, emit, target } from '../state.js';
import { h, icon, btn, round, rail, dial, seg, pill, colors, toast, dialog, pickFiles, reveal, menu, GRADS } from '../ui.js';
import { fitText, shapePath, bumpFonts, renderLayer, renderDoc, processed, layerM, slotRect } from '../render.js';
import { render, setMoving, fit, scaleTo } from '../stage.js';
import { cats } from './photo.js';
import { SHAPES, CROPS } from '../shapes.js';
import { MOTIFS, motif, dessine } from '../decors.js';
import { FRAMES } from '../frames.js';
import * as ai from '../ai.js';
import { calme } from '../mouv.js';
import { FONTS, TEXTSTYLES, COLLECTIONS } from '../fonts.js';
import { importePolice, retirePolice, listePolices } from '../polices.js';
import { banque } from '../banque.js';
import { ECRITURES, ecris, simple } from '../unicode.js';

const D = () => ed.doc, U = () => Math.min(D().w, D().h);
const find = l => () => D().layers.find(x => x.id === l.id);
const live = f => v => { setMoving(true); f(v); refresh(); };
const still = () => setMoving(false);

/* ---------- photos ---------- */
export async function addPhotos(files, o = {}) {
  let n = 0; for (const f of files) {
    try { const c = await fileToCanvas(f), m = Math.min(D().w / c.width, D().h / c.height) * (o.k || .62), l = newLayer('image', { name: 'Photo', bmp: addBitmap(c, c._opaque), w: c.width * m, h: c.height * m, x: D().w / 2 + n * U() * .05, y: D().h / 2 + n * U() * .05, ...o.props }); addLayer(l); n++; } catch (e) { toast(e.message); }
  }
  if (n) commit(); return n;
}
def({ id: 'addphoto', label: 'Photo', icon: 'ph:image', async open() { const f = await pickFiles(true); if (f.length) addPhotos(f); } });
def({ id: 'banque', label: 'Banque', icon: 'ph:images-square', open() { banque('photos', f => addPhotos(f), { plusieurs: true, action: 'Ajouter' }); } });
def({ id: 'expose', label: 'Double expo', icon: 'ph:intersect', async open() {
  const [f] = await pickFiles(false); if (!f) return; const c = await fileToCanvas(f).catch(e => toast(e.message)); if (!c) return; const k = Math.max(D().w / c.width, D().h / c.height);
  addLayer(newLayer('image', { name: 'Double exposition', bmp: addBitmap(c, c._opaque), w: c.width * k, h: c.height * k, x: D().w / 2, y: D().h / 2, blend: 'screen', op: .8 })); commit(); openTool('blend');
} });
def({ id: 'replace', label: 'Remplacer', icon: 'ph:image-square', async open(l) { const [f] = await pickFiles(false); if (f && l) setPhoto(l, f); } });
export async function setPhoto(l, f) {
  try { const c = await fileToCanvas(f), had = l.bmp && !l.slot; if (had) { const o = bmp(l.bmp), a = Math.sqrt(l.w * l.h / (c.width * c.height)); l.w = c.width * a; l.h = c.height * a; } l.bmp = addBitmap(c, c._opaque); l.mask = null; l.zone = null; l.px = l.py = 0; l.pz = 1; commit(); emit('select'); return true; } catch (e) { toast(e.message); }
}
def({ id: 'flip', label: 'Miroir', icon: 'ph:flip-horizontal', open(l) { l.fx = !l.fx; commit(); } });
def({ id: 'turn', label: 'Pivoter', icon: 'ph:arrow-clockwise', open(l) { const s = bmp(l.bmp), turn = (c) => { const o = mkCanvas(c.height, c.width), x = o.getContext('2d'); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return o; }, c = turn(s); c._opaque = s._opaque; l.bmp = addBitmap(c, s._opaque); if (l.mask) l.mask = addBitmap(turn(bmp(l.mask))); l.px = l.py = 0; commit(); } });
def({ id: 'swap', label: 'Échanger', icon: 'ph:swap', open(l) { toast('Touche l’autre case.'); startTool({ title: 'Échanger deux photos', compare: false, stage: { lockSel: true, tap(p, hit) { if (!hit?.slot || hit.id === l.id) return; const a = D().layers.find(x => x.id === l.id), b = D().layers.find(x => x.id === hit.id); for (const k of ['bmp', 'mask', 'adj', 'lut', 'efx', 'px', 'py', 'pz', 'fx', 'fy']) [a[k], b[k]] = [b[k], a[k]]; endTool(true); } }, body: el => el.append(h('p.hint', {}, 'Touche la case avec laquelle échanger.')) }); } });

/* ---------- détourage ---------- */
def({ id: 'cutout', label: 'Détourer', icon: 'ph:selection-background', needs: 'image', async open(l0, arg) {
  let m; try { m = await ai.cutout(bmp(l0.bmp)); } catch (e) { if (!e.cancelled) { console.error(e); toast('Détourage impossible : ' + e.message); } return; }
  const L = find(l0), whole = !!l0.base, had = l0.mask, mid = addBitmap(m), inverse = () => { const c = mkCanvas(m.width, m.height), x = c.getContext('2d'); x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-out'; x.drawImage(m, 0, 0); return addBitmap(c); };
  let inv = null, mode = 'none', below = null; const vue = {}; if (!had) dissout(vue, L(), m); const bg0 = clone(D().bg);
  startTool({ title: 'Détourer', stage: vue, body(el) {
    const zone = h('.pzone'); L().mask = mid; if (whole && D().bg.type === 'none') { /* damier visible */ }
    const drop = () => { if (below) { D().layers = D().layers.filter(l => l.id !== below); below = null; } };
    const set = async v => {
      mode = v; drop(); D().bg = clone(bg0); zone.replaceChildren();
      if (v === 'color') { const paint = c => { D().bg = typeof c === 'string' ? { type: 'color', c } : { type: 'grad', g: c }; refresh(); }; paint('#ffffff'); zone.append(colors('#ffffff', paint, { grads: true })); }
      if (v === 'blur') { let a = 14; const im = l0.bmp; const paint = () => { D().bg = { type: 'image', bmp: im, blur: a }; refresh(); }; paint(); zone.append(dial({ label: 'Flou du fond', min: 2, max: 40, def: 14, value: a, oninput: v => { a = v; paint(); } })); }
      if (v === 'photo') { const [f] = await pickFiles(false); if (!f) { mode = 'none'; s.set('none'); } else { const c = await fileToCanvas(f).catch(e => toast(e.message)); if (c) { D().bg = { type: 'image', bmp: addBitmap(c, c._opaque) }; zone.append(dial({ label: 'Flou du fond', min: 0, max: 40, value: 0, oninput: v => { D().bg.blur = v; refresh(); } })); } } }
      refresh();
    };
    const s = seg([{ id: 'none', label: 'Transparent' }, { id: 'color', label: 'Couleur' }, { id: 'blur', label: 'Flou' }, { id: 'photo', label: 'Photo' }], 'none', set);
    el.append(m._weak ? h('p.hint', {}, 'Le sujet est peu net : vérifie le résultat, la gomme permet de corriger.') : '', whole ? h('.row.center', {}, s) : '', zone, h('.row.center', {}, round('Inverser', 'ph:swap', e => { const on = L().mask === mid; if (on) inv ||= inverse(); L().mask = on ? inv : mid; e.currentTarget.classList.toggle('on', on); refresh(); }), round('Corriger au pinceau', 'ph:eraser', async () => { await endTool(true); openTool('mask'); }), round('Garder en sticker', 'ph:sticker', async () => { await saveSticker(trim(cutCanvas(L()))); toast('Ajouté à tes stickers.'); })));
    if (arg === 'blur' && whole) { s.set('blur'); set('blur'); }
    refresh();
  } });
} });
/** Le fond enlevé se dissout grain par grain au lieu de disparaître d'un coup. */
function dissout(vue, l, m) {
  if (calme()) return; const im = processed(l, false), k = Math.min(1, 560 / Math.max(im.width, im.height)), c = mkCanvas(im.width * k, im.height * k), x = c.getContext('2d', { willReadFrequently: true }), w = c.width, H = c.height;
  x.drawImage(im, 0, 0, w, H); x.globalCompositeOperation = 'destination-out'; x.drawImage(m, 0, 0, w, H); x.globalCompositeOperation = 'source-over';
  const d = x.getImageData(0, 0, w, H), a0 = Uint8ClampedArray.from({ length: w * H }, (_, i) => d.data[i * 4 + 3]), gros = mkCanvas(Math.ceil(w / 26), Math.ceil(H / 26)), gx = gros.getContext('2d'), g = gx.createImageData(gros.width, gros.height); for (let i = 0; i < g.data.length; i += 4) { g.data[i] = Math.random() * 255; g.data[i + 3] = 255; } gx.putImageData(g, 0, 0);
  const n = mkCanvas(w, H), nx = n.getContext('2d'); nx.imageSmoothingQuality = 'high'; nx.drawImage(gros, 0, 0, w, H); const nd = nx.getImageData(0, 0, w, H).data, seuil = Float32Array.from({ length: w * H }, (_, i) => nd[i * 4] / 255 * .62 + Math.random() * .22 + (i / w | 0) / H * .16);
  let t0 = 0; vue.paint = X => {
    if (vue.compare) return; const now = performance.now(); t0 ||= now; const p = (now - t0) / 620; if (p >= 1) { vue.paint = null; return; }
    const v = p * 1.25; for (let i = 0; i < a0.length; i++) if (a0[i]) { const e = (seuil[i] - v) * 5 + 1; d.data[i * 4 + 3] = a0[i] * (e < 0 ? 0 : e > 1 ? 1 : e); } x.putImageData(d, 0, 0);
    const q = layerM(l), r = l.slot ? slotRect(l, im.width, im.height) : { x: 0, y: 0, w: l.w, h: l.h }; X.save(); X.transform(q.a, q.b, q.c, q.d, q.e, q.f); if (l.slot) { X.beginPath(); X.rect(0, 0, l.w, l.h); X.clip(); } X.drawImage(c, r.x, r.y, r.w, r.h); X.restore(); render();
  };
}
function cutCanvas(l) { const s = processed(l, true), c = mkCanvas(s.width, s.height), x = c.getContext('2d'); x.drawImage(s, 0, 0); if (l.mask) { x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(bmp(l.mask), 0, 0, c.width, c.height); } return c; }
export function trim(c) { const s = resized(c, 400), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; let a = s.width, b = s.height, e = -1, f = -1; for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 8) { a = Math.min(a, x); e = Math.max(e, x); b = Math.min(b, y); f = Math.max(f, y); } if (e < 0) return c; const k = c.width / s.width, X = Math.max(0, (a - 1) * k), Y = Math.max(0, (b - 1) * k), w = Math.min(c.width - X, (e - a + 3) * k), H = Math.min(c.height - Y, (f - b + 3) * k), o = mkCanvas(w, H); o.getContext('2d').drawImage(c, X, Y, w, H, 0, 0, o.width, o.height); return o; }
def({ id: 'mysticker', label: 'En sticker', icon: 'ph:sticker', async open(l) { if (!l?.bmp) return; const r = renderLayer({ ...l, op: 1 }, Math.min(1400 / Math.max(l.w, l.h), 4), true); await saveSticker(trim(r.c)); toast('Ajouté à tes stickers.'); } });
def({ id: 'upscale', label: 'Agrandir', icon: 'ph:arrows-out', needs: 'image', open(l) {
  const c = bmp(l.bmp), go = async f => { d.close(); try { const o = await ai.upscale(c, f), k = o.width / c.width; const t = find(l)(); t.bmp = addBitmap(o, c._opaque); if (l.base && Math.abs(D().w - l.w) < 2) { for (const x of D().layers) { x.x *= k; x.y *= k; if (x.type === 'text') { x.size *= k; if (x.wrap) x.wrap *= k; fitText(x); } else { x.w *= k; x.h *= k; } } D().w = o.width; D().h = o.height; ed.view.auto = true; } commit(); fit(); toast(`${o.width} × ${o.height} px`); } catch (e) { if (!e.cancelled) { console.error(e); toast('Agrandissement impossible : ' + e.message); } } };
  const d = dialog('Agrandir et affiner', [h('p', {}, `Taille actuelle : ${c.width} × ${c.height} px. Les détails sont recalculés sur ton appareil ; sans carte graphique compatible, compte plusieurs minutes pour une grande photo.`)], [pill('× 2', () => go(2), { cls: 'big' }), pill('× 4', () => go(4), { cls: 'big' })]);
} });

/* ---------- fond, cadre, format ---------- */
/** Fond à motif : le dessin est gardé en image, ses réglages dans bg.motif pour pouvoir y revenir. */
export function poseMotif(d, m) { const k = Math.min(1, 2400 / Math.max(d.w, d.h)); d.bg = { type: 'image', bmp: addBitmap(dessine(m.id, d.w * k, d.h * k, m.c, m.g || 1), true), motif: m }; }
function choixMotif(z) {
  const cs = [], ctl = h('.pzone'), met = m => { poseMotif(D(), m); cs.forEach(([id, b]) => { b.classList.toggle('on', id === m.id); b.setAttribute('aria-pressed', String(id === m.id)); }); refresh(); };
  const regle = () => { const m = D().bg.motif; if (!m) return ctl.replaceChildren(h('p.hint', {}, 'Choisis un motif.')); const d = motif(m.id); let i = 0; const C = () => d.c.map((c, j) => D().bg.motif.c?.[j] || c), box = h('div'), vue = () => box.replaceChildren(colors(C()[i], c => { const a = C(); a[i] = c; met({ ...D().bg.motif, c: a }); }, { auto: palette() })); vue();
    ctl.replaceChildren(dial({ label: 'Taille du motif', min: 30, max: 300, def: 100, value: (m.g || 1) * 100, unit: ' %', onchange: v => met({ ...D().bg.motif, g: v / 100 }) }), h('.row.center', {}, seg(d.c.map((c, j) => ({ id: j, label: j ? 'Couleur ' + (j + 1) : 'Fond' })), 0, v => { i = v; vue(); })), box); };
  MOTIFS.forEach(m => { const b = h('button.card', { type: 'button', 'aria-label': m.n, 'aria-pressed': 'false', onclick: () => { met({ id: m.id }); regle(); reveal(b); } }, dessine(m.id, 132, 132), h('span.lb', {}, m.n)); cs.push([m.id, b]); }); const m0 = D().bg.motif; if (m0) cs.forEach(([id, b]) => b.classList.toggle('on', id === m0.id)); regle(); z.append(ctl, rail(cs.map(c => c[1]), 'cards'));
}
def({ id: 'bg', label: 'Fond', icon: 'ph:paint-bucket', open() {
  startTool({ title: 'Fond', body(el) { const z = h('.pzone'), b = D().bg, t0 = b.motif ? 'motif' : b.type === 'image' ? 'image' : b.type === 'none' ? 'none' : 'color';
    const show = t => { z.replaceChildren(); if (t === 'color') { const p = c => { D().bg = typeof c === 'string' ? { type: 'color', c } : { type: 'grad', g: c }; refresh(); ang.hidden = typeof c === 'string'; }, ang = dial({ label: 'Angle du dégradé', min: 0, max: 360, def: 160, value: D().bg.g?.a ?? 160, unit: '°', oninput: v => { if (D().bg.g) { D().bg.g = { ...D().bg.g, a: v }; refresh(); } } }); ang.hidden = D().bg.type !== 'grad'; z.append(colors(D().bg.c || D().bg.g || null, p, { grads: true, auto: palette() }), ang); }
      if (t === 'image') { const im = target() || D().layers.find(l => l.bmp); const bl = dial({ label: 'Flou', min: 0, max: 40, def: 0, value: D().bg.blur || 0, oninput: v => { if (D().bg.type === 'image') { D().bg.blur = v; refresh(); } } }); z.append(h('.row.center', {}, im && pill('Photo floutée', () => { D().bg = { type: 'image', bmp: im.bmp, blur: 18 }; bl.set(18); refresh(); }), pill('Choisir une image', async () => { const [f] = await pickFiles(false); if (f) { const c = await fileToCanvas(f).catch(e => toast(e.message)); if (c) { D().bg = { type: 'image', bmp: addBitmap(c, c._opaque), blur: bl.get() }; refresh(); } } }, { icon: 'ph:image' })), bl); }
      if (t === 'motif') choixMotif(z);
      if (t === 'none') { D().bg = { type: 'none' }; refresh(); } };
    el.append(h('.row.center', {}, seg([{ id: 'color', label: 'Couleur' }, { id: 'motif', label: 'Motif' }, { id: 'image', label: 'Image' }, { id: 'none', label: 'Transparent' }], t0, show)), z); const b0 = clone(D().bg); show(t0); D().bg = b0;
    const bl = baseLayer(); if (bl?.base && !bl.mask && Math.abs(bl.w - D().w) < 2) el.append(h('p.hint', {}, 'La photo couvre tout : détoure-la ou change le format pour voir le fond.')); } });
} });
/** Couleurs dominantes de la première photo. */
export function palette() { const l = target() || D().layers.find(l => l.bmp); if (!l) return []; const c = resized(proxy(l.bmp), 48), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, m = new Map(); for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5, e = m.get(k) || [0, 0, 0, 0]; e[0]++; e[1] += d[i]; e[2] += d[i + 1]; e[3] += d[i + 2]; m.set(k, e); } const out = []; for (const e of [...m.values()].sort((a, b) => b[0] - a[0])) { const q = [e[1], e[2], e[3]].map(v => v / e[0]); if (out.every(o => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) > 55)) out.push(q); if (out.length > 4) break; } return out.map(q => '#' + q.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')); }
def({ id: 'frame', label: 'Cadre', icon: 'ph:frame-corners', dot: () => !!ed.doc?.frame, open() {
  startTool({ title: 'Cadre', body(el) {
    const ctl = h('.pzone'), cs = []; const mark = () => cs.forEach(([id, c]) => { const on = (D().frame?.id || null) === id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    const sz = dial({ label: 'Épaisseur', min: 1, max: 20, step: .5, def: 5, value: (D().frame?.s || .05) * 100, unit: ' %', oninput: v => { if (D().frame) { D().frame.s = v / 100; refresh(); } } }); let col;
    const set = f => { D().frame = f ? { id: f.id, c: D().frame?.keep || f.d || (col && col !== '#000000' ? col : '#ffffff'), s: D().frame?.s || .05 } : null; ctl.hidden = !f; mark(); refresh(); };
    const mk = f => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.fillStyle = '#8d929b'; x.fillRect(0, 0, 132, 132); const im = D().layers.find(l => l.bmp); if (im) { const p = proxy(im.bmp), k = Math.max(132 / p.width, 132 / p.height); x.drawImage(p, 66 - p.width * k / 2, 66 - p.height * k / 2, p.width * k, p.height * k); } if (f) { x.fillStyle = x.strokeStyle = f.d || '#fff'; f.f(x, 132, 132, 132, .07); } const b = h('button.card', { type: 'button', 'aria-label': f?.n || 'Aucun', onclick: () => { set(f); reveal(b); } }, c, h('span.lb', {}, f?.n || 'Aucun')); cs.push([f?.id || null, b]); return b; };
    ctl.append(sz, colors(D().frame?.c || '#ffffff', c => { col = c; if (D().frame) { D().frame.c = c; refresh(); } }, { auto: palette() })); ctl.hidden = !D().frame; el.append(ctl, rail([null, ...FRAMES].map(mk), 'cards')); mark();
  } });
} });
export const FORMATS = [['Carré', 1080, 1080], ['Publication 4:5', 1080, 1350], ['Story', 1080, 1920], ['Paysage', 1920, 1080], ['Miniature vidéo', 1280, 720], ['Affiche A4', 2480, 3508], ['Bannière', 1500, 500], ['Photo 3:2', 2400, 1600], ['Carte postale', 1748, 1240], ['Fond d’écran', 1290, 2796],
  ['Épingle Pinterest',1000,1500],['Bannière LinkedIn',1584,396],['Couverture Facebook',1640,624],['Bannière YouTube',2560,1440],['Profil carré',800,800],['En-tête Twitch',1200,480],['Post horizontal',1200,630],['Carrousel 3:4',1080,1440]];
export function formatThumb(w, H) { const k = 34 / Math.max(w, H); return h('i.fmt', { style: { width: Math.max(8, w * k) + 'px', height: Math.max(8, H * k) + 'px' } }); }
def({ id: 'format', label: 'Format', icon: 'ph:resize', open() {
  const w0 = D().w, h0 = D().h; startTool({ title: 'Format', compare: false, body(el) {
    const set = r => {
      const d = D(), snap = base, R = r || w0 / h0; let w, H; if (d.collage || !r) { const m = Math.max(w0, h0); w = R >= 1 ? m : m * R; H = R >= 1 ? m / R : m; if (!r) { w = w0; H = h0; } } else { w = Math.max(w0, h0 * R); H = w / R; if (H < h0) { H = h0; w = H * R; } }
      const lim = Math.min(1, 5000 / Math.max(w, H)); d.w = Math.round(w * lim); d.h = Math.round(H * lim); d.layers = clone(snap); const dx = (d.w - w0) / 2, dy = (d.h - h0) / 2;
      if (d.collage) emit('relayout'); for (const l of d.layers) if (l.tex) Object.assign(l, { x: d.w / 2, y: d.h / 2, w: d.w, h: d.h }); else if (!l.slot) { l.x += dx; l.y += dy; if (l.base && r) l.base = false; } else if (!d.collage) { l.x = l.x / w0 * d.w; l.y = l.y / h0 * d.h; l.w = l.w / w0 * d.w; l.h = l.h / h0 * d.h; }
      if (d.bg.type === 'none' && r && !d.collage) { const im = d.layers.find(l => l.bmp); if (im) d.bg = { type: 'image', bmp: im.bmp, blur: 18 }; } ed.view.auto = true; fit(); refresh();
    }, base = clone(D().layers);
    const rs = [['Original', 0], ['1:1', 1], ['4:5', .8], ['9:16', 9 / 16], ['16:9', 16 / 9], ['3:4', .75], ['4:3', 4 / 3], ['2:3', 2 / 3], ['3:2', 1.5], ['3:1', 3], ['A4', 210 / 297]].map(([n, r]) => { const b = round(n, formatThumb(r || w0 / h0, 1), () => { rs.forEach(q => q.classList.toggle('on', q === b)); set(r); }, { on: !r }); return b; });
    el.append(rail(rs, 'opts'), h('p.hint', {}, D().collage ? 'Les cases s’adaptent au format.' : 'Rien n’est coupé : le fond remplit la place ajoutée.'));
  }, done: () => fit() });
} });

/* ---------- texte ---------- */
export const loadFont = async (f, w = 400) => { try { await document.fonts.load(`${w} 40px "${f}"`); } catch { /* police système à la place */ } bumpFonts(); };
export function newText(o = {}) { const l = newLayer('text', { text: 'Ton texte', font: 'Onest', weight: 700, size: U() * .11, fill: '#ffffff', align: 'center', x: D().w / 2, y: D().h / 2, ...o }); fitText(l); return l; }
function editText(l, isNew, before) {
  const L = find(l); startTool({ title: 'Texte', before, compare: false, stage: { lockSel: true }, body(el) {
    const ta = h('textarea', { rows: 2, value: isNew ? '' : l.text, placeholder: 'Écris ici', 'aria-label': 'Texte', oninput: () => { const t = L(); t.text = ta.value || ' '; if (!t.wrap && t.w > D().w * .92 && !t.curve) t.wrap = D().w * .84; fitText(t); refresh(); } });
    const traduit = async sens => {
      const origine = ta.value;
      if (!origine.trim()) return toast('Écris un texte à traduire.');
      try {
        const lignes = await ai.traduis(origine.split('\n'), sens);
        if (!ta.isConnected || ta.value !== origine) return;
        ta.value = lignes.join('\n');
        ta.dispatchEvent(new Event('input'));
      } catch (e) { if (!e.cancelled) toast('Traduction impossible. Vérifie le chargement du modèle.'); }
    };
    const traduire = pill('Traduire', () => menu(traduire, [
      ['Français → anglais', 'ph:translate', () => traduit('fr-en')],
      ['Anglais → français', 'ph:translate', () => traduit('en-fr')],
    ]), { icon: 'ph:translate' });
    el.append(ta, h('.row', {}, traduire), isNew ? styles(L) : ''); if (isNew) { L().text = ' '; } requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
  }, apply() { const t = L(); if (!t.text.trim()) { D().layers = D().layers.filter(x => x.id !== t.id); ed.sel = null; } }, done: () => window.scrollTo(0, 0) });
}
def({ id: 'text', label: 'Texte', icon: 'ph:text-t', open() { editNew(newText({ fill: autoInk() })); } });
function autoInk() { try { const c = renderDoc(D(), 24 / Math.max(D().w, D().h), { full: 'proxy' }), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; s += (d[i] * .21 + d[i + 1] * .72 + d[i + 2] * .07) * a + 255 * (1 - a); n++; } return s / n > 150 ? '#111214' : '#ffffff'; } catch { return '#111214'; } }
function editNew(l) { const before = { doc: clone(D()), sel: ed.sel }; D().layers.push(l); ed.sel = l.id; emit('select'); editText(l, true, before); }
def({ id: 'edit', label: 'Modifier', icon: 'ph:keyboard', open(l) { if (l?.type === 'text') editText(l); } });
const tool = (id, label, ic, title, body, o = {}) => def({ id, label, icon: 'ph:' + ic, open(l) { if (!l) return; const L = find(l); startTool({ title, stage: { lockSel: true }, body: el => body(el, L, l), ...o }); } });
tool('font', 'Police', 'text-aa', 'Police', (el, L) => {
  let w = L().weight || 400;
  const imp = h('button.font.imp', { type: 'button', onclick: async () => { const fs = await pickFiles(true, '.ttf,.otf,.woff,.woff2,font/*'); let der; for (const x of fs) try { der = await importePolice(x); } catch (e) { toast(e.message); } if (!der || !L()) return; bumpFonts(); L().font = der.f; L().weight = 400; fitText(L()); refresh(); paintW(der); g.peint(); toast(`Police ${der.f} ajoutée.`); } }, icon('ph:plus'), 'Importer une police');
  const g = listePolices(() => L()?.font, async f => { const ww = f.w ? (f.w.includes(w) ? w : f.w[f.w.length - 1]) : 400; await loadFont(f.f, ww); const t = L(); if (!t) return; t.font = f.f; t.weight = ww; fitText(t); refresh(); paintW(f); }, (f, b) => f.perso ? h('.gwrap', {}, b, btn('Retirer la police ' + f.f, 'ph:x', () => { const d = dialog('Retirer cette police ?', h('p', {}, `« ${f.f} » sera retirée de cet appareil. Les textes qui l’utilisent passeront à la police de base.`), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Retirer', async () => { d.close(); await retirePolice(f); bumpFonts(); refresh(); g.peint(); }, { cls: 'big danger' })]); }, 'gdel')) : b);
  const ws = h('.row.center.wrap'); const paintW = f => ws.replaceChildren(...(f?.w?.length > 1 ? [seg(f.w.map(x => ({ id: x, label: { 300: 'Léger', 400: 'Normal', 500: 'Moyen', 600: 'Demi-gras', 700: 'Gras', 800: 'Extra-gras', 900: 'Noir' }[x] })), L().weight, async v => { w = v; await loadFont(f.f, v); L().weight = v; fitText(L()); refresh(); })] : []));
  paintW(FONTS.find(f => f.f === L().font)); el.append(imp, g, ws);
}, { tall: true });
tool('unicode', 'Caractères', 'text-aa', 'Caractères décoratifs', (el, L) => {
  const base = simple(L().text), mets = t => { L().text = t; fitText(L()); refresh(); }, bs = [['Simple', c => c], ...ECRITURES].map(([n, f]) => { const v = ecris(base, f), b = h('button.uni', { type: 'button', 'aria-label': n, 'aria-pressed': String(v === L().text), onclick: () => { mets(v); bs.forEach(q => q.setAttribute('aria-pressed', String(q === b))); } }, h('span', {}, v), h('small', {}, n)); return b; });
  el.append(h('.unis', {}, bs), h('.row.center', {}, pill('Copier le texte', async () => { try { await navigator.clipboard.writeText(L().text); toast('Texte copié : colle-le où tu veux.'); } catch { toast('Copie refusée par le navigateur.'); } }, { icon: 'ph:copy' })));
}, { tall: true });
tool('color', 'Couleur', 'palette', 'Couleur du texte', (el, L) => { const ang = dial({ label: 'Angle du dégradé', min: 0, max: 360, def: 160, value: L().fill?.a ?? 160, unit: '°', oninput: v => { if (L().fill.s) { L().fill = { ...L().fill, a: v }; refresh(); } } }); ang.hidden = !L().fill?.s; el.append(colors(L().fill, c => { L().fill = c; ang.hidden = !c.s; refresh(); }, { grads: true, auto: palette() }), ang); });
function styles(L) {
  const carte = s => { const c = mkCanvas(168, 108), x = c.getContext('2d'), b = h('button.card.wide', { type: 'button', 'aria-label': 'Style ' + s.n, onclick: async () => { await loadFont(s.o.font, s.o.weight || 400); const t = L(); if (!t) return; for (const k of ['stroke', 'box', 'shadow', 'hollow', 'upper', 'italic', 'ls', 'lh', 'curve', 'outline']) delete t[k]; Object.assign(t, clone(s.o)); t.weight = s.o.weight || 400; fitText(t); refresh(); } }, c, h('span.lb', {}, s.n));
  const go = () => { x.clearRect(0, 0, 168, 108); x.fillStyle = s.bg || '#d9dbe0'; x.fillRect(0, 0, 168, 108); const t = { ...newLayer('text', { text: 'Abc', align: 'center', size: 44, x: 0, y: 0 }), ...clone(s.o), weight: s.o.weight || 400 }; fitText(t); const k = Math.min(1, 138 / t.w, 84 / t.h); t.size *= k; fitText(t); t.x = 84; t.y = 54; import('../render.js').then(r => r.drawLayer(x, t, 1, 'export')); }; b._go = () => loadFont(s.o.font, s.o.weight || 400).then(go); return b; };
  const z = h('.pzone'), O = new IntersectionObserver(E => E.forEach(e => { if (e.isIntersecting) { O.unobserve(e.target); e.target._go(); } }), { rootMargin: '150px' });
  const montre = g => { O.disconnect(); const B = TEXTSTYLES.filter(s => (s.g || 'Essentiels') === g).map(carte); z.replaceChildren(rail(B, 'cards')); B.forEach(b => O.observe(b)); };
  const T = COLLECTIONS.map(g => h('button.cat', { type: 'button', 'aria-pressed': String(g === 'Essentiels'), onclick: e => { T.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); montre(g); } }, g)); montre('Essentiels'); return h('.pzone', {}, z, rail(T, 'cats'));
}
tool('textstyle', 'Styles', 'text-t-slash', 'Styles', (el, L) => el.append(styles(L)));
tool('spacing', 'Mise en page', 'text-align-center', 'Mise en page', (el, L) => { const up = f => live(v => { f(L(), v); fitText(L()); }); el.append(h('.row.center.wrap', {}, seg([{ id: 'left', label: 'À gauche', icon: 'ph:text-align-left' }, { id: 'center', label: 'Centré', icon: 'ph:text-align-center' }, { id: 'right', label: 'À droite', icon: 'ph:text-align-right' }], L().align, v => { L().align = v; refresh(); }), pill('MAJUSCULES', e => { L().upper = !L().upper; e.currentTarget.setAttribute('aria-pressed', String(L().upper)); fitText(L()); refresh(); }, { on: !!L().upper }), pill('Italique', e => { L().italic = !L().italic; e.currentTarget.setAttribute('aria-pressed', String(L().italic)); fitText(L()); refresh(); }, { on: !!L().italic })),
  h('.dials', {}, dial({ label: 'Espacement', min: -20, max: 100, value: (L().ls || 0) * 100, oninput: up((l, v) => l.ls = v / 100), onchange: still }), dial({ label: 'Interligne', min: 60, max: 250, def: 115, value: (L().lh || 1.15) * 100, unit: ' %', oninput: up((l, v) => l.lh = v / 100), onchange: still }))); });
tool('curve', 'Courbure', 'rainbow', 'Texte courbé', (el, L) => el.append(dial({ label: 'Courbure', value: L().curve || 0, oninput: live(v => { L().curve = Math.abs(v) < 2 ? 0 : v; fitText(L()); }), onchange: still })));
tool('textline', 'Contour', 'text-outdent', 'Contour du texte', (el, L) => { const st = L().stroke || { c: '#111214', w: 0 }; el.append(dial({ label: 'Épaisseur', min: 0, max: 40, value: (L().stroke?.w || 0) * 100, oninput: live(v => { L().stroke = { ...(L().stroke || st), w: v / 100 }; }), onchange: still }), colors(L().stroke?.c || st.c, c => { L().stroke = { w: L().stroke?.w || .1, c }; refresh(); }, { auto: palette() }), h('.row.center', {}, pill('Contour seul', e => { L().hollow = !L().hollow; if (L().hollow && !L().stroke?.w) L().stroke = { c: typeof L().fill === 'string' ? L().fill : '#ffffff', w: .08 }; e.currentTarget.setAttribute('aria-pressed', String(L().hollow)); refresh(); }, { on: !!L().hollow }))); });
tool('highlight', 'Surlignage', 'highlighter', 'Surlignage', (el, L) => { const on = { ...(L().box || { c: '#111214', r: .2, pad: .3 }) }; el.append(colors(L().box?.c || null, c => { L().box = c ? { ...on, ...(L().box || {}), c } : null; fitText(L()); refresh(); }, { none: true, grads: true, auto: palette() }), h('.dials', {}, dial({ label: 'Marge', min: 0, max: 120, def: 30, value: (L().box?.pad ?? .3) * 100, oninput: live(v => { on.pad = v / 100; if (L().box) { L().box.pad = v / 100; fitText(L()); } }), onchange: still }), dial({ label: 'Arrondi', min: 0, max: 100, def: 20, value: (L().box?.r ?? .2) * 100, oninput: live(v => { on.r = v / 100; if (L().box) L().box.r = v / 100; }), onchange: still }))); });

/* ---------- style commun ---------- */
export const BLENDS = [['source-over', 'Normal'], ['multiply', 'Produit'], ['screen', 'Écran'], ['overlay', 'Incrustation'], ['soft-light', 'Lumière douce'], ['hard-light', 'Lumière crue'], ['darken', 'Obscurcir'], ['lighten', 'Éclaircir'], ['color-dodge', 'Densité −'], ['color-burn', 'Densité +'], ['lighter', 'Addition'], ['difference', 'Différence'], ['exclusion', 'Exclusion'], ['hue', 'Teinte'], ['saturation', 'Saturation'], ['color', 'Couleur'], ['luminosity', 'Luminosité']];
tool('op', 'Opacité', 'checkerboard', 'Opacité', (el, L) => el.append(dial({ label: 'Opacité', min: 0, max: 100, def: 100, value: L().op * 100, unit: ' %', oninput: live(v => L().op = v / 100), onchange: still })));
tool('blend', 'Mélange', 'intersect', 'Mode de mélange', (el, L) => { const bs = BLENDS.map(([id, n]) => { const b = pill(n, () => { L().blend = id; bs.forEach(q => q.setAttribute('aria-pressed', String(q === b))); refresh(); reveal(b); }, { on: L().blend === id }); return b; }); el.append(rail(bs, 'pills')); requestAnimationFrame(() => reveal(bs.find(b => b.getAttribute('aria-pressed') === 'true'))); });
tool('shadow', 'Ombre', 'drop-half-bottom', 'Ombre', (el, L) => { const s0 = { o: .45, b: .06, x: 0, y: .05, c: '#000000' }; if (!L().shadow) L().shadow = { ...s0 }; const S = () => L().shadow; const K = [['o', 'Opacité', 0, 100, 45], ['b', 'Flou', 0, 40, 6], ['x', 'Horizontal', -60, 60, 0], ['y', 'Vertical', -60, 60, 5]]; let k = K[0]; const d = dial({ label: k[1], min: 0, max: 100, def: 45, value: S().o * 100, oninput: live(v => S()[k[0]] = v / 100), onchange: still }); el.append(d, h('.ptabs', {}, K.map(q => h('button.cat', { type: 'button', 'aria-pressed': String(q === k), onclick: e => { k = q; d.set(S()[q[0]] * 100, { min: q[2], max: q[3], def: q[4] }); d.querySelector('.dname').textContent = q[1]; [...e.currentTarget.parentNode.children].forEach(c => c.setAttribute('aria-pressed', String(c === e.currentTarget))); } }, q[1]))), colors(S().c, c => { S().c = c; refresh(); }), h('.row.center', {}, pill('Retirer l’ombre', () => { L().shadow = { ...S(), o: 0 }; d.set(k[0] === 'o' ? 0 : d.get()); refresh(); }))); refresh(); }, {});
tool('outline', 'Bordure', 'selection-all', 'Bordure', (el, L) => { if (!L().outline) L().outline = { w: .035, c: '#ffffff' }; const d = dial({ label: 'Épaisseur', min: 0, max: 15, step: .1, def: 3.5, value: L().outline.w * 100, oninput: live(v => L().outline.w = v / 100), onchange: still }); el.append(d, colors(L().outline.c, c => { L().outline.c = c; refresh(); }, { auto: palette() }), h('.row.center', {}, pill('Retirer la bordure', () => { L().outline = { ...L().outline, w: 0 }; d.set(0); refresh(); }))); refresh(); });
tool('cropshape', 'Découpe', 'shapes', 'Découpe en forme', (el, L) => { const bs = [null, ...CROPS].map(id => { const c = mkCanvas(60, 60), x = c.getContext('2d'); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink'); if (id) x.translate(4, 4), x.fill(shapePath(id, 52, 52), SHAPES[id].rule || 'nonzero'); else { x.fillRect(4, 10, 52, 40); } const b = round(id ? SHAPES[id].n : 'Aucune', c, () => { L().crop = id; bs.forEach(q => q.classList.toggle('on', q === b)); refresh(); }, { on: (L().crop || null) === id }); return b; }); el.append(rail(bs, 'opts shapes'), dial({ label: 'Coins arrondis', min: 0, max: 100, value: (L().rad || 0) * 100, oninput: live(v => { L().rad = v / 100; }), onchange: still })); });

/* ---------- formes ---------- */
def({ id: 'shapes', label: 'Formes', icon: 'ph:shapes', open(sel) {
  const s = sel?.type === 'shape' ? sel : null, ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  const g = h('.grid.shapesgrid', {}, Object.entries(SHAPES).map(([id, o]) => { const c = mkCanvas(96, 96), x = c.getContext('2d'); x.translate(14, 14); x.fillStyle = x.strokeStyle = ink; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; const p = shapePath(id, 68, 68); o.open ? x.stroke(p) : x.fill(p, o.rule || 'nonzero'); return h('button.gitem', { type: 'button', 'aria-label': o.n, title: o.n, onclick: () => { d.close(); if (s) { s.shape = id; commit(); return; } const u = U() * .36, flat = ['line', 'under', 'tape', 'brush', 'wave', 'zig', 'ribbon', 'arrowl'].includes(id); addLayer(newLayer('shape', { shape: id, name: o.n, w: flat ? u * 1.6 : u, h: flat ? u * .5 : u, x: D().w / 2, y: D().h / 2, fill: '#2b5bff', ...(o.open ? { stroke: { w: flat ? .12 : .06, c: '#111214' } } : {}) })); commit(); } }, c); }));
  const d = dialog(s ? 'Changer de forme' : 'Formes', g);
} });
tool('shapefill', 'Couleur', 'palette', 'Couleur de la forme', (el, L) => { const ang = dial({ label: 'Angle du dégradé', min: 0, max: 360, def: 160, value: L().fill?.a ?? 160, unit: '°', oninput: v => { if (L().fill?.s) { L().fill = { ...L().fill, a: v }; refresh(); } } }); ang.hidden = !L().fill?.s; el.append(colors(L().fill, c => { L().fill = c; ang.hidden = !c?.s; if (!c && !L().stroke?.w) L().stroke = { w: .05, c: '#111214' }; refresh(); }, { none: !SHAPES[L().shape].open, grads: true, auto: palette() }), ang); });
tool('shapeline', 'Contour', 'circle-dashed', 'Contour de la forme', (el, L) => { const open = SHAPES[L().shape].open; el.append(h('.dials', {}, dial({ label: 'Épaisseur', min: 0, max: 40, step: .5, value: (L().stroke?.w || 0) * 100, oninput: live(v => L().stroke = { c: '#111214', ...(L().stroke || {}), w: v / 100 }), onchange: still }), L().shape === 'rect' ? dial({ label: 'Arrondi', min: 0, max: 100, value: (L().rad || 0) * 100, oninput: live(v => L().rad = v / 100), onchange: still }) : null), open ? '' : colors(L().stroke?.c || '#111214', c => { L().stroke = { w: L().stroke?.w || .05, c }; refresh(); }, { auto: palette() }), h('.row.center', {}, pill('Pointillé', e => { L().dash = !L().dash; e.currentTarget.setAttribute('aria-pressed', String(L().dash)); refresh(); }, { on: !!L().dash }))); });

/* ---------- stickers ---------- */
let packs; const svgUrl = (b, vb = '0 0 32 32') => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb}" width="1024" height="1024">${b}</svg>`);
export const paquetSticker = c => fetch('/stickers/' + c + '.json').then(r => r.json());
export { svgUrl };
export async function rasterSvg(body) { const i = new Image(); i.src = svgUrl(body); await i.decode(); const c = mkCanvas(768, 768); c.getContext('2d').drawImage(i, 0, 0, 768, 768); return c; }
export function putSticker(c, name) { const m = U() * .32 / Math.max(c.width, c.height); addLayer(newLayer('image', { name: name || 'Sticker', bmp: addBitmap(c), w: c.width * m, h: c.height * m, x: D().w / 2, y: D().h / 2 })); commit(); }
const recents = () => { try { return JSON.parse(localStorage.recentStickers || '[]'); } catch { return []; } };
def({ id: 'stickers', label: 'Stickers', icon: 'ph:sticker', open: () => choisirSticker(async (body, l) => putSticker(await rasterSvg(body), l), async blob => putSticker(await fileToCanvas(blob, 1400), 'Sticker')) });
/** Catalogue de stickers : pose(svg, nom) pour ceux d'Art, perso(blob) pour ceux de l'utilisateur. */
export async function choisirSticker(pose, perso) {
  const grid = h('.grid.stk'), q = h('input.search', { type: 'search', placeholder: 'Chercher un sticker', 'aria-label': 'Chercher un sticker', oninput: () => paint() }); let cat = 0; const names = ['Les miens', 'Récents'];
  const tabs = h('.tabsbox'), d = dialog('Stickers', [q, perso && pill('Ressources du Club', async () => {
    const { club } = await import('../club.js');
    club({selection: async ([f]) => { d.close(); await perso(f); }});
  }), tabs, grid]); d.classList.add('tall');
  try { packs ||= await fetch('/stickers/index.json').then(r => { if (!r.ok) throw 0; return r.json(); }); } catch { grid.replaceChildren(h('p.empty', {}, 'Les stickers ne sont pas encore téléchargés : reconnecte-toi une fois.')); packs = null; return; }
  const all = packs.cats.map(c => c.n); cat = 2; tabs.append(cats([...names, ...all], cat, i => { cat = i; q.value = ''; paint(); }));
  const add = async (s, src) => { d.close(); try { const body = src || (await pack(s.c))[s.id]; await pose(body, s.l); localStorage.recentStickers = JSON.stringify([s.id, ...recents().filter(x => x !== s.id)].slice(0, 40)); } catch (e) { console.error(e); toast('Ce sticker n’a pas pu être chargé.'); } };
  const cache = {}; const pack = c => cache[c] ||= fetch('/stickers/' + c + '.json').then(r => r.json());
  let token = 0; async function paint() {
    const t = ++token, v = q.value.trim().toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, ''); grid.scrollTop = 0;
    if (!v && cat === 0) { const mine = await myStickers(); if (t !== token) return; grid.replaceChildren(h('button.gitem.plus', { type: 'button', onclick: async () => { const f = await pickFiles(true); for (const x of f) { try { await saveSticker(await fileToCanvas(x, 1400)); } catch (e) { toast(e.message); } } paint(); } }, icon('ph:plus'), h('span', {}, 'Importer')), ...mine.map(s => { const u = URL.createObjectURL(s.blob), im = h('img', { src: u, alt: 'Mon sticker', loading: 'lazy' }); return h('.gwrap', {}, h('button.gitem', { type: 'button', 'aria-label': 'Ajouter ce sticker', onclick: async () => { d.close(); try { await perso(s.blob); } catch (e) { toast(e.message); } } }, im), btn('Supprimer', 'ph:x', async () => { await deleteSticker(s.id); paint(); }, 'gdel')); })); if (!mine.length) grid.append(h('p.empty', {}, 'Détoure une photo puis « Garder en sticker » pour remplir cet espace.')); return; }
    let list = v ? packs.items.filter(s => s.k.includes(v)).slice(0, 160) : cat === 1 ? recents().map(id => packs.items.find(s => s.id === id)).filter(Boolean) : packs.items.filter(s => s.c === cat - 2);
    if (!list.length) { grid.replaceChildren(h('p.empty', {}, v ? 'Rien pour cette recherche.' : 'Tes derniers stickers utilisés apparaîtront ici.')); return; }
    const bodies = Object.fromEntries(await Promise.all([...new Set(list.map(s => s.c))].map(async c => [c, await pack(c)]))); if (t !== token) return;
    grid.replaceChildren(...list.map(s => h('button.gitem', { type: 'button', 'aria-label': s.l, title: s.l, onclick: () => add(s, bodies[s.c][s.id]) }, h('img', { src: svgUrl(bodies[s.c][s.id]), alt: '', loading: 'lazy', decoding: 'async' }))));
  }
  paint();
}

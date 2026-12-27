// Replay : garde les étapes d'un projet et les rejoue sur une autre photo.
import { def, startTool, refresh, kind } from '../editor.js';
import { ed, bmp, bitmaps, usedBitmaps, addBitmap, newLayer, newDoc, clone, layer, baseLayer, resized, toBlob, fileToCanvas, uid, proxy, mkCanvas } from '../state.js';
import { h, icon, rail, pill, toast, dialog, reveal, busy } from '../ui.js';
import { renderDoc, fitText, cuit } from '../render.js';
import { render, fondu, fit } from '../stage.js';
import { calme } from '../mouv.js';
import { FX } from '../effects.js';
import { LOOKS } from '../looks.js';
import { FRAMES } from '../frames.js';
import { texture } from '../textures.js';
import { reflet } from '../reflets.js';
import { poseTexture } from './decor.js';
import { loadFont } from './objects.js';
import * as ai from '../ai.js';

/* ---------- stockage ---------- */
let dbp; const db = () => dbp ||= new Promise((ok, ko) => { const r = indexedDB.open('art-replay', 1); r.onupgradeneeded = () => r.result.createObjectStore('replays', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const wait = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }), st = async (m = 'readonly') => (await db()).transaction('replays', m).objectStore('replays');
const liste = async () => (await wait((await st()).getAll())).sort((a, b) => b.t - a.t);

/* ---------- étapes ---------- */
const U = d => Math.min(d.w, d.h);
/** Étapes rejouables d'un document, dans l'ordre où elles s'appliquent. */
async function etapes(d, b) {
  const s = [], img = async (id, op) => { const c = bmp(id); return c ? toBlob(resized(c, 1400), op ? 'image/jpeg' : 'image/png', .92) : null; }, r = d.w / d.h, p = bmp(b.bmp);
  if (Math.abs(r - p.width / p.height) > .02 || !b.base) s.push({ k: 'format', n: 'Format', r, place: b.base ? null : { x: b.x / d.w, y: b.y / d.h, k: Math.sqrt(b.w * b.h) / U(d), rot: b.rot } });
  if (b.mask) s.push({ k: 'cut', n: 'Détourage' }); if (b.adj) s.push({ k: 'adj', n: 'Réglages', v: clone(b.adj) }); if (b.lut) s.push({ k: 'lut', n: 'Filtre ' + (LOOKS.find(l => l.id === b.lut.id)?.n || ''), v: clone(b.lut) });
  for (const e of b.efx || []) s.push({ k: 'fx', n: FX.find(f => f.id === e.id)?.n || 'Effet', v: clone(e) });
  if (b.outline || b.shadow || b.crop || b.rad || b.blend !== 'source-over' || b.op < 1) s.push({ k: 'style', n: 'Style du calque', v: clone({ outline: b.outline, shadow: b.shadow, crop: b.crop, rad: b.rad, blend: b.blend, op: b.op }) });
  if (d.bg.type === 'color' || d.bg.type === 'grad') s.push({ k: 'bg', n: 'Fond', v: clone(d.bg) }); else if (d.bg.type === 'image') s.push(d.bg.bmp === b.bmp || !bmp(d.bg.bmp) ? { k: 'bg', n: 'Fond flou', v: { type: 'image', soi: true, blur: d.bg.blur } } : { k: 'bg', n: 'Fond', v: { type: 'image', blur: d.bg.blur }, img: await img(d.bg.bmp, true) });
  const ib = d.layers.indexOf(b);
  for (const [i, l_] of d.layers.entries()) {
    if (l_ === b || l_.hidden || l_.slot) continue; const l = cuit(l_); const { id, bmp: bb, mask, _v, ...v } = clone(l), e = { k: 'calque', n: l.type === 'text' ? '« ' + l.text.split('\n')[0].slice(0, 16) + ' »' : kind(l), v, u: U(d), w: d.w, h: d.h, sous: i < ib };
    if (l.type === 'image' && !l.tex && !l.flare) { if (!bmp(bb)) continue; e.img = await img(bb, bmp(bb)._opaque); if (mask) e.mask = await img(mask); } s.push(e);
  }
  if (d.border) s.push({ k: 'border', n: 'Bordure', v: clone(d.border) }); if (d.frame) s.push({ k: 'frame', n: 'Cadre ' + (FRAMES.find(f => f.id === d.frame.id)?.n || ''), v: clone(d.frame) });
  return s;
}
/** Applique une étape au document d ; b : la photo. */
const JOUE = {
  format(d, b, e) {
    const w0 = d.w, h0 = d.h, p = bmp(b.bmp), m = Math.max(w0, h0); d.w = Math.round(e.r >= 1 ? m : m * e.r); d.h = Math.round(e.r >= 1 ? m / e.r : m); b.base = false;
    if (e.place) { const a = e.place.k * U(d), q = Math.sqrt(p.width / p.height); b.w = a * q; b.h = a / q; b.x = e.place.x * d.w; b.y = e.place.y * d.h; b.rot = e.place.rot; } else { const k = Math.max(d.w / p.width, d.h / p.height); b.w = p.width * k; b.h = p.height * k; b.x = d.w / 2; b.y = d.h / 2; }
    if (d.bg.type === 'none') d.bg = { type: 'image', bmp: b.bmp, blur: 18 };
  },
  async cut(d, b) { b.mask = addBitmap(await ai.cutout(bmp(b.bmp))); },
  adj(d, b, e) { b.adj = clone(e.v); }, lut(d, b, e) { b.lut = clone(e.v); }, fx(d, b, e) { (b.efx ||= []).push(clone(e.v)); }, style(d, b, e) { Object.assign(b, clone(e.v)); },
  async bg(d, b, e) { const { soi, ...v } = clone(e.v); d.bg = v.type === 'image' ? { ...v, bmp: soi ? b.bmp : addBitmap(await fileToCanvas(e.img), true) } : v; },
  async calque(d, b, e) {
    const l = newLayer(e.v.type, { ...clone(e.v) }), k = U(d) / e.u; if (l.tex) poseTexture(l, l.tex, d); else {
      l.x = l.x / e.w * d.w; l.y = l.y / e.h * d.h; if (l.type === 'text') { await loadFont(l.font, l.weight); l.size *= k; if (l.wrap) l.wrap *= k; fitText(l); } else { l.w *= k; l.h *= k; }
      if (l.flare) l.bmp = addBitmap(reflet(l.flare.id, l.flare.c)); else if (e.img) { const c = await fileToCanvas(e.img); l.bmp = addBitmap(c, e.img.type === 'image/jpeg'); if (e.mask) l.mask = addBitmap(await fileToCanvas(e.mask)); }
    } l.id = uid(); e.sous ? d.layers.splice(d.layers.indexOf(b), 0, l) : d.layers.push(l);
  },
  border(d, b, e) { d.border = clone(e.v); }, frame(d, b, e) { d.frame = clone(e.v); },
};

/* ---------- modèles fournis ---------- */
const tx = (text, x, y, size, font, fill, o = {}) => ({ k: 'calque', n: '« ' + text.split('\n')[0] + ' »', u: 1000, w: 1000, h: 1000, v: { type: 'text', name: '', text, font, weight: 400, size, fill, align: 'center', x, y, rot: 0, fx: false, fy: false, op: 1, blend: 'source-over', hidden: false, locked: false, ...o } });
const masque = (id, o = {}) => { const t = texture(id); return { k: 'calque', n: t.n, u: 1000, w: 1000, h: 1000, v: { type: 'image', name: t.n, tex: { id, s: o.s || 1, c: o.c || null }, blend: t.blend, op: o.op ?? t.op, rot: 0, fx: false, fy: false, hidden: false, locked: true, x: 0, y: 0, w: 1, h: 1 } }; };
const fx = (id, p = {}) => ({ k: 'fx', n: FX.find(f => f.id === id).n, v: { id, p } }), adj = v => ({ k: 'adj', n: 'Réglages', v }), bord = (o, oc, i = 0, ic = '#111214', r = 0) => ({ k: 'border', n: 'Bordure', v: { o, oc, i, ic, r } });
const reflets = (id, c, x, y, w) => ({ k: 'calque', n: 'Reflet', u: 1000, w: 1000, h: 1000, v: { type: 'image', name: 'Reflet', flare: { id, c }, blend: 'screen', op: 1, rot: 0, fx: false, fy: false, hidden: false, locked: false, x, y, w, h: w } });
const FOURNIS = [
  { id: 'f-argent', n: 'Argentique', s: () => [adj({ fa: .5, te: .18, sa: -.15, gra: .45, vig: .25 }), masque('poussiere', { op: .7 }), masque('lueur', { op: .55 }), bord(.05, '#f7f4ee')] },
  { id: 'f-bd', n: 'Page de BD', s: () => [adj({ co: .15, vi: .3 }), fx('comic'), tx('Quoi ?!', 720, 170, 92, 'Bangers', '#111214', { bub: { id: 'cri', a: 125, t: .45, s: .06, c: '#ffffff', l: '#111214' } }), bord(.03, '#ffffff', .012, '#111214')] },
  { id: 'f-nuit', n: 'Nuit rose', s: () => [adj({ ex: -.18, co: .2, te: -.12, ti: .35, vi: .4 }), masque('bokeh', { c: '#ff4f9a', op: .8 }), reflets('trait', '#ff4f9a', 660, 300, 1300)] },
  { id: 'f-affiche', n: 'Affiche pliée', s: () => [adj({ co: .25, sa: -.35, te: .12 }), fx('half', { a: 5 }), tx('CE SOIR', 500, 860, 190, 'Anton', '#ffffff', { ls: -.01 }), masque('affiche')] },
  { id: 'f-vhs', n: 'Cassette', s: () => [fx('vhs', { a: .55 }), tx('PLAY', 170, 90, 58, 'Space Mono', '#ffffff', { weight: 700 }), tx('26.12.1996', 760, 920, 50, 'Space Mono', '#ffffff', { weight: 700 }), masque('rayures', { op: .35 })] },
  { id: 'f-carnet', n: 'Carnet', s: () => [adj({ fa: .35, sa: -.25, te: .1 }), masque('papier', { op: .8 }), masque('plis', { op: .4 }), tx('un beau jour', 500, 890, 110, 'Caveat', '#ffffff', { weight: 700, rot: -4 }), { k: 'frame', n: 'Cadre Déchiré', v: { id: 'torn', c: '#f7f3ea', s: .045 } }] },
];
async function apercu(steps, src) {
  const d = newDoc(264, 264, { bg: { type: 'none' } }), b = newLayer('image', { base: true, bmp: addBitmap(src, true), x: 132, y: 132, w: 264, h: 264 }); d.layers.push(b);
  try { for (const e of steps) if (e.k !== 'cut') await JOUE[e.k](d, b, e); return renderDoc(d, 264 / Math.max(d.w, d.h), { full: 'proxy' }); } finally { for (const k of usedBitmaps(d)) bitmaps.delete(k); }
}

def({ id: 'replay', label: 'Replay', icon: 'ph:play-circle', needs: 'image', async open(l0, arg) {
  if (l0.slot || ed.doc.collage) return toast('Le Replay marche sur une photo, pas sur un collage.');
  const base = clone(ed.doc), miens = await liste().catch(e => { console.error(e); return []; }); let cur = null, steps = [], non = new Set(), tour = 0, mort = false;
  const src = (() => { const p = proxy(l0.bmp), q = Math.min(p.width, p.height), c = mkCanvas(264, 264); c.getContext('2d').drawImage(p, (p.width - q) / 2, (p.height - q) / 2, q, q, 0, 0, 264, 264); return c; })();
  /** Repart de la photo nue puis joue les étapes gardées, une à une si montre. */
  const joue = async montre => {
    const t = ++tour, d = clone(base), b = d.layers.find(l => l.id === l0.id); d.layers = [b]; Object.assign(b, { adj: null, lut: null, efx: null }); d.border = d.frame = null; const vus = steps.filter((e, i) => !non.has(i));
    if (!montre) { for (const e of vus) { await JOUE[e.k](d, b, e); if (t !== tour || mort) return; } ed.doc = d; ed.sel = null; ed.view.auto = true; fit(); return refresh(); }
    const fait = clone(d); ed.doc = fait; const fb = fait.layers[0]; ed.sel = null; ed.view.auto = true; fit(); refresh();
    for (const e of vus) { if (!calme()) await new Promise(r => setTimeout(r, 330)); if (t !== tour || mort) return; const i = steps.indexOf(e); try { await JOUE[e.k](fait, fb, e); } catch (x) { if (!x.cancelled) { console.error(x); toast('Étape « ' + e.n + ' » sautée : ' + x.message); } non.add(i); etat(); } if (t !== tour || mort) return; fondu(220); if (e.k === 'format') { ed.view.auto = true; fit(); } marqueEtape(i); refresh(); }
    marqueEtape(-1);
  };
  const box = h('.pzone'), cartes = h('.pzone'), chips = [], cs = [];
  const marqueEtape = i => chips.forEach((c, j) => { c.classList.toggle('joue', i === j); if (i === j) reveal(c); }), etat = () => chips.forEach((c, i) => c.setAttribute('aria-pressed', String(!non.has(i))));
  const montre = () => { chips.length = 0; if (!cur) return box.replaceChildren(h('p.hint', {}, 'Choisis une recette : ses étapes se rejouent sur ta photo.')); steps.forEach((e, i) => chips.push(h('button.step', { type: 'button', onclick: () => { non.has(i) ? non.delete(i) : non.add(i); etat(); joue(false).catch(err => toast(err.message)); } }, h('i', {}, icon('ph:check')), e.n))); etat();
    box.replaceChildren(rail(chips, 'pills'), h('.row', {}, pill('Rejouer', () => joue(true), { icon: 'ph:arrow-clockwise' }), cur.club && pill('Garder ce Replay', async e => { const b = e.currentTarget; await importeReplay(cur.n, cur.steps); b.disabled = true; toast('Replay gardé.'); }, { icon: 'ph:download-simple' }), !cur.f && !cur.club && pill('Supprimer', () => { const d = dialog('Supprimer cette recette ?', h('p', {}, `« ${cur.n} » sera effacée de cet appareil. Les projets ne changent pas.`), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Supprimer', async () => { d.close(); await wait((await st('readwrite')).delete(cur.id)); miens.splice(miens.findIndex(m => m.id === cur.id), 1); cur = null; peint(); montre(); }, { cls: 'big danger' })]); }, { icon: 'ph:trash' }))); };
  const choisit = async r => { cur = r; steps = r.f ? r.s() : r.steps; non = new Set(); cs.forEach(([id, b]) => b.classList.toggle('on', id === r.id)); montre(); await joue(true); };
  const garde = async () => {
    const b = base.layers.find(l => l.id === l0.id); busy.show('Lecture des étapes…'); let s; try { s = await etapes(base, b); } finally { busy.hide(); } if (!s.length) return toast('Rien à rejouer : ajoute d’abord un filtre, un effet, un texte…');
    const i = h('input.search', { value: base.name === 'Photo' ? 'Ma recette' : base.name.slice(0, 40), maxLength: 40, 'aria-label': 'Nom de la recette' }), ok = async () => { d.close(); const thumb = await toBlob(renderDoc(base, 264 / Math.max(base.w, base.h), { full: 'proxy', matte: '#ffffff' }), 'image/jpeg', .85), r = { id: uid(), n: i.value.trim() || 'Ma recette', t: Date.now(), steps: s, thumb }; try { await wait((await st('readwrite')).put(r)); miens.unshift(r); peint(); toast('Recette gardée. Ouvre une autre photo puis Replay pour la rejouer.'); } catch (e) { console.error(e); toast('La recette n’a pas pu être enregistrée.'); } }, d = dialog('Garder ces étapes', [i, h('p', {}, s.map(e => e.n).join(', ') + '.'), h('p.hint', {}, 'Les coups de pinceau et les retouches du visage dépendent de la photo : ils ne sont pas gardés.')], [pill('Enregistrer', ok, { cls: 'big solid' })]); i.onkeydown = e => e.key === 'Enter' && ok(); i.select();
  };
  const peint = () => { cs.length = 0; const mk = (r, c) => { const b = h('button.card', { type: 'button', 'aria-label': r.n, onclick: () => { reveal(b); choisit(r).catch(e => { console.error(e); toast(e.message); }); } }, c, h('span.lb', {}, r.n)); cs.push([r.id, b]); return b; };
    const plus = h('button.card', { type: 'button', onclick: garde }, h('span.cplus', {}, icon('ph:plus')), h('span.lb', {}, 'Garder')), m = miens.map(r => { const c = mkCanvas(132, 132); fileToCanvas(r.thumb).then(t => { const q = Math.min(t.width, t.height); c.getContext('2d').drawImage(t, (t.width - q) / 2, (t.height - q) / 2, q, q, 0, 0, 132, 132); }).catch(console.error); return mk(r, c); });
    const f = FOURNIS.map(r => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.drawImage(src, 0, 0, 132, 132); r.f = true; file = file.then(async () => { if (mort) return; const a = await apercu(r.s(), src); x.clearRect(0, 0, 132, 132); x.drawImage(a, 0, 0, 132, 132); }).catch(console.error); return mk(r, c); }); cartes.replaceChildren(rail([plus, ...m, ...f], 'cards')); };
  let file = new Promise(r => setTimeout(r, 60));
  startTool({ title: 'Replay', body(el) { el.append(box, cartes); peint(); montre(); if (arg?.steps) choisit({ id: 'club', club: true, n: arg.n, steps: arg.steps }).catch(e => { console.error(e); toast(e.message); }); }, done: () => { mort = true; fit(); }, async apply() { if (!cur) return; tour++; await joue(false); } });
} });

// Seules les étapes sans médias personnels peuvent circuler dans le Club.
export const replaysLocaux = liste;
export function partageReplay(steps) {
  const num = v => Object.fromEntries(Object.entries(v||{}).filter(([k,x])=>/^[a-z][a-z0-9_]{0,20}$/i.test(k)&&typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=100));
  if(!Array.isArray(steps))return [];
  return steps.slice(0,40).flatMap(e=>{
    const v=e?.v;
    if(e?.k==='cut')return [{k:'cut',n:'Détourage'}];
    if(e?.k==='adj'&&Object.keys(num(v)).length)return [{k:'adj',n:'Réglages',v:num(v)}];
    const f=(e?.k==='lut'?LOOKS:e?.k==='fx'?FX:[]).find(x=>x.id===v?.id);
    if(f)return [{k:e.k,n:f.n,v:{id:f.id,a:Math.min(1,Math.max(0,Number(v.a??1)||0)),p:num(v.p)}}];
    if(e?.k==='frame'&&FRAMES.some(x=>x.id===v?.id))return [{k:'frame',n:'Cadre',v:{id:v.id,c:/^#[0-9a-f]{6}$/i.test(v.c)?v.c:'#ffffff',s:Math.min(.2,Math.max(.01,Number(v.s)||.05))}}];
    return [];
  });
}
export async function importeReplay(n,s){
  const steps=partageReplay(s);if(!steps.length)throw Error('Aucune étape compatible.');
  const c=mkCanvas(132,132),x=c.getContext('2d');x.fillStyle='#372752';x.fillRect(0,0,132,132);x.fillStyle='#ffda78';x.font='bold 54px sans-serif';x.fillText('▶',43,84);
  const thumb=await toBlob(c);
  await wait((await st('readwrite')).put({id:uid(),n,t:Date.now(),steps,thumb}));
}

// Outils qui partent d'une zone choisie : sélection, mouvement, dispersion, découpe libre, coulure, boutons.
import { def, startTool, endTool, refresh, openTool } from '../editor.js';
import { ed, bmp, addBitmap, mkCanvas, resized, newLayer, clone, clamp, layer, PROXY, touch, emit } from '../state.js';
import { h, icon, round, rail, dial, seg, pill, colors, toast, reveal } from '../ui.js';
import { bmpM } from '../render.js';
import { render, toScreen, setMoving, fit } from '../stage.js';
import { run, copy, forget, adjPasses, lutPass, fxPasses } from '../gl.js';
import { cursorRing, stroker } from './brush.js';
import { fxCtl, card, lazy } from './photo.js';
import { palette } from './objects.js';
import { FX } from '../effects.js';
import { LOOKS, look } from '../looks.js';
import * as ai from '../ai.js';

const ROSE = '#ff2e7e';
/** Hasard reproductible : le même tirage donne le même dessin à l'écran et à l'enregistrement. */
export const hasard = n => { let a = n * 2654435761 | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const garde = (im, m) => { const c = mkCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, c.width, c.height); return c; };
const flou = (c, px) => px < .5 ? c : copy(run(c, fxPasses({ id: 'blur', p: { a: px / 1.4 / (Math.max(c.width, c.height) / 1000) } })));
/** Cadre des pixels visibles. */
function bords(c) {
  const s = resized(c, 500), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, k = c.width / s.width; let x0 = s.width, y0 = s.height, x1 = -1, y1 = -1;
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null; const X = Math.max(0, Math.floor((x0 - 1) * k)), Y = Math.max(0, Math.floor((y0 - 1) * k)); return { x: X, y: Y, w: Math.min(c.width, Math.ceil((x1 + 2) * k)) - X, h: Math.min(c.height, Math.ceil((y1 + 2) * k)) - Y };
}
const part = (c, b) => { const o = mkCanvas(b.w, b.h); o.getContext('2d').drawImage(c, -b.x, -b.y); return o; };

/**
 * Copie de travail d'un calque image. L'aperçu se calcule en taille réduite et passe par le rendu normal
 * (réglages et effets compris) ; fini() refait le même dessin en pleine définition.
 * marge : place ajoutée autour, en part du grand côté, pour ce qui sort de l'image.
 */
export function atelier(l0, { marge = 0, cote = PROXY, masque } = {}) {
  const before = { doc: clone(ed.doc), sel: ed.sel }, L = () => layer(l0.id), orig = clone(l0), libre = !l0.base && !l0.slot && !l0.crop && !l0.rad, m0 = masque || (l0.mask && bmp(l0.mask)), src = m0 ? garde(bmp(l0.bmp), m0) : bmp(l0.bmp), opaque = !m0 && src._opaque;
  const small = resized(src, cote), P = libre && marge ? Math.round(Math.max(small.width, small.height) * marge) : 0, c = mkCanvas(small.width + P * 2, small.height + P * 2), x = c.getContext('2d'), w = small.width, H = small.height;
  { const l = L(); l.bmp = addBitmap(c, opaque); l.mask = null; l._v = 1; if (P) { l.w *= c.width / w; l.h *= c.height / H; } }
  const A = {
    before, L, small, w, H, src, libre, P, opaque,
    to: p => { const q = bmpM(L()).inverse().transformPoint(new DOMPoint(p.x, p.y)); return { x: q.x - P, y: q.y - P }; },
    ecran: q => toScreen(bmpM(L()).transformPoint(new DOMPoint(q.x + P, q.y + P))),
    k: () => { const m = bmpM(L()); return Math.hypot(m.a, m.b) * ed.view.k; }, // pixels d'écran par pixel de travail
    dessine(f) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.save(); x.translate(P, P); f(x, small, 1); x.restore(); touch(c); forget(c); const l = L(); if (l) l._v++; refresh(); },
    calque(X, im, a = 1) { const m = bmpM(L()), v = ed.view; X.save(); X.translate(v.x, v.y); X.scale(v.k, v.k); X.transform(m.a, m.b, m.c, m.d, m.e, m.f); X.globalAlpha = a; X.drawImage(im, P, P, w, H); X.restore(); },
    rien() { const l = L(); for (const k of ['bmp', 'mask', 'w', 'h', 'x', 'y', 'base']) l[k] = orig[k]; delete l._v; },
    fini(f) {
      const l = L(), k0 = src.width / w, k = P ? Math.min(k0, Math.max(1, 4096 / Math.max(c.width, c.height))) : k0, im = k === k0 ? src : resized(src, Math.round(Math.max(w, H) * k)), p = Math.round(P * k);
      let o = mkCanvas(im.width + p * 2, im.height + p * 2); const X = o.getContext('2d'); X.imageSmoothingQuality = 'high'; X.translate(p, p); f(X, im, im.width / w); delete l._v;
      // Ce qui dépasse est gardé, le vide autour est retiré.
      if (P) { const b = bords(o); if (b && b.w * b.h < o.width * o.height * .97) { l.bmp = addBitmap(o); const m = bmpM(l), q = m.transformPoint(new DOMPoint(b.x + b.w / 2, b.y + b.h / 2)), r = { w: l.w * b.w / o.width, h: l.h * b.h / o.height }; o = part(o, b); Object.assign(l, r, { x: q.x, y: q.y }); } }
      l.bmp = addBitmap(o, opaque && !P);
    },
  };
  A.dessine((x, im) => x.drawImage(im, 0, 0)); return A;
}

/** Ciel : part du haut de l'image et s'étend tant que la couleur change doucement. */
export function ciel(im, gens) {
  const s = resized(im, 420), w = s.width, H = s.height, d = s.getContext('2d').getImageData(0, 0, w, H).data, G = gens && (() => { const c = mkCanvas(w, H), x = c.getContext('2d'); x.drawImage(gens, 0, 0, w, H); return x.getImageData(0, 0, w, H).data; })(), vu = new Uint8Array(w * H), pile = new Int32Array(w * H); let hp = 0, q = 0;
  const estCiel = i => { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = r * .3 + g * .59 + b * .11; return !(G?.[i * 4 + 3] > 110) && d[i * 4 + 3] > 200 && l > 55 && !(g > b + 6 && g > r + 6) && (b >= r - 8 || mx - mn < 34 && l > 120 || l > 105 && r > b && g > b * .75); }, calme_ = i => { const X = i % w, Z = i / w | 0; if (X < 1 || Z < 1 || X > w - 2 || Z > H - 2) return true; let e = 0; for (const k of [i - 1, i + 1, i - w, i + w]) e = Math.max(e, Math.abs(d[k * 4] - d[i * 4]) + Math.abs(d[k * 4 + 1] - d[i * 4 + 1]) + Math.abs(d[k * 4 + 2] - d[i * 4 + 2])); return e < 42; };
  for (let x = 0; x < w; x++) for (let y = 0; y < 3; y++) { const i = y * w + x; if (estCiel(i) && calme_(i) && !vu[i]) { vu[i] = 1; pile[hp++] = i; } } if (hp < w * .3) return null;
  while (q < hp) { const i = pile[q++], X = i % w; for (const k of [X ? i - 1 : -1, X < w - 1 ? i + 1 : -1, i - w, i + w]) { if (k < 0 || k >= w * H || vu[k] || !estCiel(k)) continue; const e = Math.abs(d[k * 4] - d[i * 4]) + Math.abs(d[k * 4 + 1] - d[i * 4 + 1]) + Math.abs(d[k * 4 + 2] - d[i * 4 + 2]); if (e < 20 && calme_(k)) { vu[k] = 1; pile[hp++] = k; } } }
  // Un petit trou entouré de ciel (nuage contrasté, oiseau) en fait partie ; le bord est ensuite adouci.
  const vus2 = vu.slice(); for (let i0 = 0; i0 < vu.length; i0++) { if (vus2[i0]) continue; let a = 0, b = 0, bord = false; pile[b++] = i0; vus2[i0] = 1; while (a < b) { const i = pile[a++], X = i % w, Y = i / w | 0; if (!X || !Y || X === w - 1 || Y === H - 1) bord = true; for (const k of [X ? i - 1 : -1, X < w - 1 ? i + 1 : -1, i - w, i + w]) if (k >= 0 && k < w * H && !vus2[k]) { vus2[k] = 1; pile[b++] = k; } } if (!bord && b < w * H * .006) for (let k = 0; k < b; k++) if (!(G?.[pile[k] * 4 + 3] > 110)) vu[pile[k]] = 1; }
  const o = mkCanvas(w, H), x = o.getContext('2d'), M = x.createImageData(w, H); for (let i = 0; i < vu.length; i++) M.data[i * 4 + 3] = vu[i] * 255; x.putImageData(M, 0, 0); const g = copy(o), y = g.getContext('2d'); for (let a = 0; a < 12; a++) y.drawImage(o, Math.round(Math.cos(a * .5236) * 3), Math.round(Math.sin(a * .5236) * 3)); const inv = mkCanvas(w, H), z = inv.getContext('2d'); z.fillRect(0, 0, w, H); z.globalCompositeOperation = 'destination-out'; z.drawImage(g, 0, 0); z.globalCompositeOperation = 'source-over'; const i2 = copy(inv); for (let a = 0; a < 12; a++) z.drawImage(i2, Math.round(Math.cos(a * .5236) * 2), Math.round(Math.sin(a * .5236) * 2)); const f = mkCanvas(w, H), u = f.getContext('2d'); u.fillRect(0, 0, w, H); u.globalCompositeOperation = 'destination-out'; u.drawImage(inv, 0, 0); f._cover = hp / (w * H); return f._cover < .02 ? null : f;
}
/** Choix d'une zone sur une copie de travail : pinceau, gomme, lasso, rectangle, ovale, sujet trouvé tout seul. */
export function zone(A, { change, mode = 'brush', sujet = true } = {}) {
  const m = mkCanvas(A.w, A.H), x = m.getContext('2d', { willReadFrequently: true }), st = { size: 60, size0: 60, mode }; x.fillStyle = x.strokeStyle = ROSE; x.lineCap = x.lineJoin = 'round';
  let undo = [], hov = null, pts = null, from = null, last = null, items = [], plein = false; const R = () => st.size / 2 / A.k(), free = () => st.mode === 'brush' || st.mode === 'rub';
  const save = () => { undo.push(copy(m)); if (undo.length > 12) undo.shift(); }, mesure = () => { const s = mkCanvas(80, 80), y = s.getContext('2d'); y.drawImage(m, 0, 0, 80, 80); const d = y.getImageData(0, 0, 80, 80).data; plein = false; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) { plein = true; break; } }, fini = () => { mesure(); Z.v++; change?.(); render(); };
  const trait = (a, b) => { x.globalCompositeOperation = st.mode === 'rub' ? 'destination-out' : 'source-over'; x.lineWidth = R() * 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + .01, b.y); x.stroke(); x.globalCompositeOperation = 'source-over'; };
  const forme = (g, k = q => q) => { g.beginPath(); if (st.mode === 'lasso') pts.forEach((p, i) => { const q = k(p); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }); else { const c = st.mode === 'rect' ? [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ({ x: a ? last.x : from.x, y: b ? last.y : from.y })) : Array.from({ length: 48 }, (_, i) => ({ x: (from.x + last.x) / 2 + Math.cos(i / 48 * 6.2832) * (last.x - from.x) / 2, y: (from.y + last.y) / 2 + Math.sin(i / 48 * 6.2832) * (last.y - from.y) / 2 })); c.forEach((p, i) => { const q = k(p); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }); } g.closePath(); };
  const Z = {
    m, st, v: 0, vide: () => !plein, a: .5,
    undo() { const u = undo.pop(); if (!u) return false; x.clearRect(0, 0, m.width, m.height); x.drawImage(u, 0, 0); fini(); return true; },
    vider() { if (!plein) return; save(); x.clearRect(0, 0, m.width, m.height); fini(); },
    /** Masque adouci ; px : rayon du fondu dans l'image de travail. */
    masque: px => flou(m, px || 0),
    /** Zone trouvée par le modèle de portrait (cls) ou par la couleur (ciel). */
    async partie(cls, nom) { try { const s = cls === 'ciel' ? ciel(A.small, await ai.parties(A.small, [1, 2, 3, 4, 5]).catch(() => null)) : await ai.parties(A.small, cls); if (!s || s._cover < .0015) { toast(nom + ' introuvable sur cette photo.'); return false; } save(); x.clearRect(0, 0, m.width, m.height); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, m.width, m.height); x.globalCompositeOperation = 'source-in'; x.fillRect(0, 0, m.width, m.height); x.globalCompositeOperation = 'source-over'; fini(); return plein; } catch (e) { console.error(e); toast('Repérage impossible : ' + e.message); return false; } },
    async sujet() { try { const s = await ai.cutout(A.small); save(); x.clearRect(0, 0, m.width, m.height); x.drawImage(s, 0, 0, m.width, m.height); x.globalCompositeOperation = 'source-in'; x.fillRect(0, 0, m.width, m.height); x.globalCompositeOperation = 'source-over'; fini(); return plein; } catch (e) { if (!e.cancelled) { console.error(e); toast('Sujet introuvable : ' + e.message); } return false; } },
    stage: {
      down(p) { hov = p; const q = A.to(p); save(); if (free()) { last = q; trait(q, q); } else { from = last = q; pts = [q]; } render(); },
      move(p) { hov = p; const q = A.to(p); if (free()) trait(last, q); else if (st.mode === 'lasso') { const z = pts[pts.length - 1]; if (Math.hypot(z.x - q.x, z.y - q.y) > 1.5) pts.push(q); } last = q; render(); },
      up(p, non) { if (non) { const u = undo.pop(); if (u) { x.clearRect(0, 0, m.width, m.height); x.drawImage(u, 0, 0); } } else if (!free()) { if (Math.hypot(last.x - from.x, last.y - from.y) * A.k() < 6 && pts.length < 6) undo.pop(); else { forme(x); x.fill(); } } pts = from = null; hov = null; fini(); },
      hover(p) { hov = p; render(); },
      draw(X) { if (ed.tool.compare) return; A.calque(X, m, Z.a); if (from) { X.save(); forme(X, A.ecran); X.fillStyle = 'rgba(255,46,126,.25)'; X.fill(); X.lineWidth = 3; X.strokeStyle = 'rgba(0,0,0,.5)'; X.stroke(); X.lineWidth = 1.5; X.strokeStyle = '#fff'; X.setLineDash([6, 5]); X.stroke(); X.restore(); } if (free()) cursorRing(X, hov, st.size / 2); },
    },
    ui() {
      const d = dial({ label: 'Taille', min: 6, max: 200, def: 60, value: st.size, unit: ' px', oninput: v => { st.size = v; render(); } }), mk = (id, n, i) => { const b = round(n, i, () => { st.mode = id; items.forEach(([k, e]) => e.classList.toggle('on', k === id)); d.classList.toggle('off', !free()); render(); }); items.push([id, b]); return b; }; items = [];
      const r = rail([sujet && round('Sujet auto', 'ph:user-focus', () => Z.sujet().then(ok => ok && Z.trouve?.())), ...(sujet ? [['Visage', [3], 'ph:smiley'], ['Tête', [1, 3], 'ph:user-circle'], ['Cheveux', [1], 'ph:hair-dryer'], ['Vêtements', [4], 'ph:t-shirt'], ['Ciel', 'ciel', 'ph:cloud-sun']].map(([n, c, i]) => round(n, i, () => Z.partie(c, n).then(ok => ok && Z.trouve?.()))) : []), mk('brush', 'Pinceau', 'ph:paint-brush'), mk('lasso', 'Lasso', 'ph:lasso'), mk('rect', 'Rectangle', 'ph:rectangle-dashed'), mk('oval', 'Ovale', 'ph:circle-dashed'), mk('rub', 'Gomme', 'ph:eraser'), round('Inverser', 'ph:swap', () => { save(); x.globalCompositeOperation = 'source-out'; x.fillRect(0, 0, m.width, m.height); x.globalCompositeOperation = 'source-over'; fini(); }), round('Vider', 'ph:trash', () => Z.vider())], 'opts');
      items.forEach(([k, e]) => e.classList.toggle('on', k === st.mode)); d.classList.toggle('off', !free()); return [d, r];
    },
  };
  return Z;
}
/** Flèche du centre de la zone vers l'arrivée. */
function fleche(X, a, b) { const an = Math.atan2(b.y - a.y, b.x - a.x); X.save(); X.lineCap = X.lineJoin = 'round'; for (const [w, c] of [[5, 'rgba(0,0,0,.45)'], [2.5, '#fff']]) { X.lineWidth = w; X.strokeStyle = c; X.beginPath(); X.moveTo(a.x, a.y); X.lineTo(b.x, b.y); X.moveTo(b.x - Math.cos(an - .5) * 13, b.y - Math.sin(an - .5) * 13); X.lineTo(b.x, b.y); X.lineTo(b.x - Math.cos(an + .5) * 13, b.y - Math.sin(an + .5) * 13); X.stroke(); } X.beginPath(); X.arc(a.x, a.y, 5, 0, 7); X.fillStyle = '#fff'; X.fill(); X.restore(); }
const centre = m => { const b = bords(m); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h } : { x: m.width / 2, y: m.height / 2, w: 0, h: 0 }; };
const FUSION = [['source-over', 'Normal'], ['screen', 'Écran'], ['multiply', 'Produit'], ['overlay', 'Incrustation'], ['lighten', 'Éclaircir'], ['darken', 'Obscurcir'], ['lighter', 'Addition'], ['difference', 'Différence']];
export const fusions = (val, fn) => { const bs = FUSION.map(([id, n]) => { const b = pill(n, () => { bs.forEach(q => q.setAttribute('aria-pressed', String(q === b))); reveal(b); fn(id); }, { on: id === val }); return b; }); return rail(bs, 'pills'); };

/** Outil en deux temps : la zone, puis le résultat qu'on dirige au doigt. */
function deuxTemps({ title, l0, marge, noms, reglages, etat, peint, glisse }) {
  const A = atelier(l0, { marge }); let phase = 'zone', c0 = null, dep = null, cl = '';
  const Z = zone(A, {}), vue = {}, S = { A, Z, st: etat, coupe: null, centre: null };
  const maj = () => { if (Z.vide()) return A.dessine((x, im) => x.drawImage(im, 0, 0)); if (cl !== Z.v) { cl = Z.v; S.coupe = garde(A.small, Z.m); S.centre = centre(Z.m); S.neuf?.(); } A.dessine((x, im, k) => peint(x, im, k, S)); };
  let s, box; const passe = v => { if (v === 'res' && Z.vide()) { toast('Choisis d’abord la zone.'); s.set('zone'); v = 'zone'; } phase = v; vue_(); };
  const vue_ = () => { for (const k of ['down', 'move', 'up', 'hover', 'draw']) vue[k] = phase === 'zone' ? Z.stage[k] : D[k]; box.replaceChildren(...(phase === 'zone' ? Z.ui() : reglages(S, () => { setMoving(true); maj(); }))); if (phase === 'zone') A.dessine((x, im) => x.drawImage(im, 0, 0)); else maj(); };
  const D = { down(p) { dep = p; c0 = clone(etat); }, move(p) { glisse(S, c0, { x: (p.x - dep.x) * ed.view.k / A.k(), y: (p.y - dep.y) * ed.view.k / A.k() }, A.to(p)); S.suit?.(); maj(); }, up() { dep = null; render(); }, hover() {}, draw(X) { if (!ed.tool.compare && S.centre) { const b = S.bout(); fleche(X, A.ecran(S.centre), A.ecran(b)); } } };
  Z.trouve = () => { s.set('res'); passe('res'); };
  startTool({ title, before: A.before, stage: Object.assign(vue, Z.stage, { multi: true }), undo: () => phase === 'zone' && Z.undo(),
    body(el) { box = h('.pzone'); s = seg([{ id: 'zone', label: noms[0] }, { id: 'res', label: noms[1] }], 'zone', passe); el.append(box, s); vue_(); },
    apply() { setMoving(false); if (Z.vide()) return A.rien(); if (cl !== Z.v) maj(); const m = Z.m; A.fini((x, im, k) => { const c = S.coupe; S.coupe = k === 1 ? c : garde(im, m); peint(x, im, k, S); S.coupe = c; }); } });
  return S;
}

/* ---------- mouvement : traînée de copies ---------- */
def({ id: 'motion', label: 'Mouvement', icon: 'ph:person-simple-run', needs: 'image', open(l0) {
  const st = { dx: null, dy: 0, n: 6, op: 70, mode: 'source-over' };
  const S = deuxTemps({ title: 'Mouvement', l0, marge: .35, noms: ['Sujet', 'Traînée'], etat: st,
    peint(x, im, k, S) { if (st.dx == null) S.neuf(); x.drawImage(im, 0, 0); for (let i = st.n; i > 0; i--) { x.globalAlpha = st.op / 100 * (1 - (i - 1) / st.n * .82); x.globalCompositeOperation = st.mode; x.drawImage(S.coupe, st.dx * k * i / st.n, st.dy * k * i / st.n); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(S.coupe, 0, 0); },
    glisse(S, a, d) { st.dx = a.dx + d.x; st.dy = a.dy + d.y; },
    reglages: (S, maj) => [h('.dials', {}, dial({ label: 'Copies', min: 1, max: 24, def: 6, value: st.n, oninput: v => { st.n = v; maj(); }, onchange: () => setMoving(false) }), dial({ label: 'Opacité', min: 5, max: 100, def: 70, value: st.op, unit: ' %', oninput: v => { st.op = v; maj(); }, onchange: () => setMoving(false) })), fusions(st.mode, v => { st.mode = v; maj(); setMoving(false); }), h('p.hint', {}, 'Glisse sur la photo pour diriger la traînée.')] });
  S.neuf = () => { if (st.dx == null) { const c = S.centre; st.dx = (c.x > S.A.w / 2 ? -1 : 1) * Math.max(c.w * .6, S.A.w * .12); st.dy = 0; } };
  S.bout = () => ({ x: S.centre.x + (st.dx || 0), y: S.centre.y + st.dy });
} });

/* ---------- dispersion au pinceau ---------- */
def({ id: 'disperse', label: 'Dispersion', icon: 'ph:wind', needs: 'image', open(l0) {
  const st = { len: 260, dir: 0, size: 20, fade: 60, mode: 'source-over', seed: 1 }; let pts = [], aire = 0, ds = {};
  const S = deuxTemps({ title: 'Dispersion', l0, marge: .3, noms: ['Zone', 'Éclats'], etat: st,
    peint(x, im, k, S) {
      if (!pts.length) S.neuf(); x.drawImage(im, 0, 0); if (!pts.length) return; const U = Math.max(S.A.w, S.A.H) / 1000, s = st.size * U, r = hasard(st.seed), n = clamp(Math.round(aire / (s * s) * 2.6), 60, 2600), a0 = st.dir * Math.PI / 180, L = st.len * U, pat = x.createPattern(im, 'no-repeat'), ec = [];
      for (let i = 0; i < n; i++) { const p = pts[Math.floor(r() * pts.length)], u = r() ** 1.5; ec.push([u, p[0] + r() * p[2], p[1] + r() * p[2], a0 + (r() - .5) * .9 * (.3 + u), s * (.3 + r() * .8) * (1 - u * .5), r() * 6.28, r() * 6.28, r()]); }
      ec.sort((a, b) => b[0] - a[0]); x.globalCompositeOperation = st.mode; x.fillStyle = pat;
      for (const [u, px, py, an, t, ro, f, j] of ec) { x.save(); x.scale(k, k); x.translate(px + Math.cos(an) * u * L, py + Math.sin(an) * u * L); x.rotate((ro - 3.14) * u * .6); x.translate(-px, -py); x.globalAlpha = 1 - u * st.fade / 100; x.beginPath(); for (let q = 0; q < 3; q++) { const w = f + q * 2.094 + j * .7 * (q - 1), z = t * (q === 1 ? .65 + j * .7 : 1); x.lineTo(px + Math.cos(w) * z, py + Math.sin(w) * z); } x.closePath(); x.scale(1 / k, 1 / k); x.fill(); x.restore(); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    },
    glisse(S, a, d, p) { const c = S.centre, U = Math.max(S.A.w, S.A.H) / 1000, dx = p.x - c.x, dy = p.y - c.y; st.dir = Math.round(Math.atan2(dy, dx) * 180 / Math.PI); st.len = clamp(Math.round(Math.hypot(dx, dy) / U), 20, 800); },
    reglages: (S, maj) => { const D = (k, label, min, max, def, unit) => ds[k] = dial({ label, min, max, def, value: st[k], unit, oninput: v => { st[k] = v; maj(); }, onchange: () => { setMoving(false); refresh(); } }); return [h('.dials', {}, D('len', 'Étirement', 20, 800, 260), D('size', 'Taille', 5, 70, 20), D('dir', 'Direction', -180, 180, 0, '°'), D('fade', 'Fondu', 0, 100, 60, ' %')), h('.row', {}, pill('Autre tirage', () => { st.seed++; maj(); setMoving(false); }, { icon: 'ph:shuffle' })), fusions(st.mode, v => { st.mode = v; maj(); setMoving(false); }), h('p.hint', {}, 'Glisse sur la photo pour choisir la direction.')]; } });
  S.suit = () => { ds.len?.set(st.len); ds.dir?.set(st.dir); };
  S.neuf = () => { const s = resized(S.Z.m, 240), q = S.A.w / s.width, d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; pts = []; for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 120) pts.push([x * q, y * q, q]); aire = pts.length * q * q; };
  S.bout = () => { const U = Math.max(S.A.w, S.A.H) / 1000, a = st.dir * Math.PI / 180; return { x: S.centre.x + Math.cos(a) * st.len * U, y: S.centre.y + Math.sin(a) * st.len * U }; };
} });

/* ---------- sélection ---------- */
def({ id: 'select', label: 'Sélection', icon: 'ph:selection', needs: 'image', open(l0) {
  const A = atelier(l0), st = { doux: 6, e: null, lut: null, adj: {} }; let phase = 'zone', out = null, cle = '', stop, ajout = null, box, s;
  const Z = zone(A, { mode: 'lasso', change: () => { if (phase !== 'zone') maj(); } }), vue = Object.assign({ multi: true }, Z.stage);
  const passes = () => [...adjPasses(st.adj), ...(st.lut ? [lutPass(st.lut, look(st.lut).f, 1)] : []), ...(st.e ? fxPasses(st.e) : [])], change = () => passes().length > 0;
  const melange = (x, im, o, m) => { x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-out'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, im.width, im.height); x.globalCompositeOperation = 'lighter'; x.drawImage(garde(o, m), 0, 0); x.globalCompositeOperation = 'source-over'; };
  const maj = () => { const ps = passes(); if (!ps.length || Z.vide()) return A.dessine((x, im) => x.drawImage(im, 0, 0)); const k = JSON.stringify(st); if (k !== cle) { cle = k; out = copy(run(A.small, ps)); } A.dessine((x, im) => melange(x, im, out, Z.masque(st.doux))); };
  const agit = async quoi => {
    if (Z.vide()) return toast('Choisis d’abord une zone.'); const m = Z.masque(Math.min(st.doux, 3)), im = A.src;
    if (quoi !== 'garder' && quoi !== 'effacer') { const c = garde(im, m), b = bords(c); if (!b) return; const id = addBitmap(im); const l = A.L(), sv = l.bmp; l.bmp = id; const M = bmpM(l), q = M.transformPoint(new DOMPoint(b.x + b.w / 2, b.y + b.h / 2)), z = Math.hypot(M.a, M.b), z2 = Math.hypot(M.c, M.d); l.bmp = sv; ajout = newLayer('image', { name: 'Sélection', bmp: addBitmap(part(c, b)), x: q.x, y: q.y, w: b.w * z, h: b.h * z2, rot: l.rot, fx: l.fx, fy: l.fy, adj: clone(l.adj || null), lut: clone(l.lut || null), efx: clone(l.efx || null) }); }
    phase = quoi; await endTool(true); if (ajout) toast(quoi === 'copier' ? 'Zone copiée sur un nouveau calque.' : 'Zone déplacée sur un nouveau calque.');
  };
  const vues = {
    zone: () => [...Z.ui(), dial({ label: 'Adoucir', min: 0, max: 60, def: 6, value: st.doux, oninput: v => { st.doux = v; } }), rail([pill('Copier', () => agit('copier'), { icon: 'ph:copy' }), pill('Couper', () => agit('couper'), { icon: 'ph:scissors' }), pill('Garder la zone', () => agit('garder'), { icon: 'ph:crop' }), pill('Effacer la zone', () => agit('effacer'), { icon: 'ph:trash' })], 'pills')],
    fx: () => { const ctl = h('.ctl'), src = vignette(), cs = [], jobs = []; const mark = () => { cs.forEach(([id, c]) => c.classList.toggle('on', (st.e?.id || null) === id)); ctl.replaceChildren(); if (st.e) fxCtl(ctl, st.e, maj); };
      const add = (id, n) => { const c = mkCanvas(132, 132), y = c.getContext('2d'); y.drawImage(src, 0, 0, 132, 132); if (id) jobs.push(() => { y.clearRect(0, 0, 132, 132); y.drawImage(run(src, fxPasses({ id, p: {} })), 0, 0, 132, 132); }); const k = card(n, c, () => { st.e = id ? { id, p: {} } : null; mark(); reveal(k); maj(); }); cs.push([id, k]); };
      add(null, 'Aucun'); FX.forEach(f => add(f.id, f.n)); mark(); stop?.(); stop = lazy(jobs); return [ctl, rail(cs.map(c => c[1]), 'cards')]; },
    looks: () => { const src = vignette(), cs = [], jobs = [], mark = () => cs.forEach(([id, c]) => c.classList.toggle('on', st.lut === id)); const add = (id, n, f) => { const c = mkCanvas(132, 132), y = c.getContext('2d'); y.drawImage(src, 0, 0, 132, 132); if (f) jobs.push(() => y.drawImage(run(src, [lutPass(id, f, 1)]), 0, 0, 132, 132)); const k = card(n, c, () => { st.lut = id; mark(); reveal(k); maj(); }); cs.push([id, k]); }; add(null, 'Original'); LOOKS.forEach(f => add(f.id, f.n, f.f)); mark(); stop?.(); stop = lazy(jobs); return [rail(cs.map(c => c[1]), 'cards')]; },
    adj: () => [h('.dials', {}, [['ex', 'Exposition', -100], ['co', 'Contraste', -100], ['sa', 'Saturation', -100], ['te', 'Température', -100], ['shp', 'Netteté', 0]].map(([k, label, min]) => dial({ label, min, max: 100, value: (st.adj[k] || 0) * 100, oninput: v => { st.adj[k] = v / 100; setMoving(true); maj(); }, onchange: () => setMoving(false) })))],
  };
  const vignette = () => { const c = mkCanvas(200, 200), q = Math.min(A.w, A.H), b = Z.vide() ? null : centre(Z.m), cx = clamp(b ? b.x : A.w / 2, q / 2, A.w - q / 2), cy = clamp(b ? b.y : A.H / 2, q / 2, A.H - q / 2); c.getContext('2d').drawImage(A.small, cx - q / 2, cy - q / 2, q, q, 0, 0, 200, 200); return c; };
  const passe = v => { if (v !== 'zone' && Z.vide()) { toast('Choisis d’abord une zone.'); s.set('zone'); v = 'zone'; } phase = v; Z.a = v === 'zone' ? .5 : 0; box.replaceChildren(...vues[v]()); maj(); };
  startTool({ title: 'Sélection', before: A.before, stage: vue, undo: () => Z.undo(), done: () => stop?.(),
    body(el) { box = h('.pzone'); s = seg([{ id: 'zone', label: 'Zone' }, { id: 'fx', label: 'Effets' }, { id: 'looks', label: 'Filtres' }, { id: 'adj', label: 'Réglages' }], 'zone', passe); el.append(box, s); passe('zone'); },
    apply() {
      setMoving(false); const m = Z.masque(st.doux);
      if (phase === 'garder' || phase === 'effacer' || phase === 'couper') A.fini((x, im) => { x.drawImage(im, 0, 0); x.globalCompositeOperation = phase === 'garder' ? 'destination-in' : 'destination-out'; x.drawImage(m, 0, 0, im.width, im.height); });
      else if (phase === 'copier' || !change() || Z.vide()) A.rien(); else { const ps = passes(); A.fini((x, im) => melange(x, im, copy(run(im, ps)), m)); }
      const l = A.L(); if (['garder', 'effacer', 'couper'].includes(phase)) bmp(l.bmp)._opaque = false;
      if (ajout) { const a = ed.doc.layers, i = a.indexOf(l); if (l.slot) a.push(ajout); else a.splice(i + 1, 0, ajout); ed.sel = ajout.id; }
    } });
} });

/* ---------- découpe libre ---------- */
def({ id: 'freecut', label: 'Découpe libre', icon: 'ph:scissors', needs: 'image', open(l0) {
  const had = l0.mask, A = atelier(l0), st = { doux: 2 }; const Z = zone(A, { mode: 'lasso', sujet: false, change: () => maj() }); Z.a = 0;
  const maj = () => A.dessine((x, im) => { if (Z.vide()) return x.drawImage(im, 0, 0); x.globalAlpha = .22; x.drawImage(im, 0, 0); x.globalAlpha = 1; x.drawImage(garde(im, Z.masque(st.doux)), 0, 0); });
  startTool({ title: 'Découpe libre', before: A.before, stage: Object.assign({ multi: true }, Z.stage), undo: () => Z.undo(),
    body(el) { el.append(h('p.hint', {}, 'Entoure du doigt ce que tu veux garder. Le pinceau et la gomme corrigent le bord.'), ...Z.ui(), dial({ label: 'Adoucir', min: 0, max: 30, def: 2, value: 2, oninput: v => { st.doux = v; maj(); } })); },
    apply() { const vide = Z.vide(), m = Z.masque(st.doux); A.rien(); if (vide) return; A.L().mask = addBitmap(had ? garde(m, bmp(had)) : copy(m)); } });
} });

/* ---------- coulure sous un sujet détouré ---------- */
const transparent = c => { const s = resized(c, 60), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 40) n++; return n / (d.length / 4) > .04; };
def({ id: 'drip', label: 'Coulure', icon: 'ph:drop-half-bottom', needs: 'image', async open(l0) {
  if (l0.slot) return toast('La coulure ne marche pas dans une case de collage.');
  let m = null; if (!l0.mask && !transparent(bmp(l0.bmp))) try { m = await ai.cutout(bmp(l0.bmp)); } catch (e) { if (!e.cancelled) { console.error(e); toast('Détourage impossible : ' + e.message); } return; }
  const before = { doc: clone(ed.doc), sel: ed.sel }, l = layer(l0.id), d = ed.doc;
  if (l.base) { l.base = false; const k = .74; l.w *= k; l.h *= k; l.y -= d.h * .06; if (d.bg.type === 'none') d.bg = { type: 'color', c: '#f1efec' }; }
  l.crop = null; l.rad = 0; const A = atelier(l, { marge: .5, cote: 900, masque: m }), st = { n: 9, len: 34, ep: 50, haut: 14, col: null, seed: 3 };
  // Bas du sujet, colonne par colonne, et la couleur qui s'y trouve.
  const px = A.small.getContext('2d').getImageData(0, 0, A.w, A.H).data, bas = new Float32Array(A.w).fill(-1), bande = mkCanvas(A.w, 1), bi = new ImageData(A.w, 1); let xa = A.w, xb = -1;
  for (let i = 0; i < A.w; i++) for (let y = A.H - 1; y >= 0; y--) if (px[(y * A.w + i) * 4 + 3] > 150) { bas[i] = y + 1; xa = Math.min(xa, i); xb = i; const o = (Math.max(0, y - 4) * A.w + i) * 4; for (let q = 0; q < 3; q++) bi.data[i * 4 + q] = px[o + q]; bi.data[i * 4 + 3] = 255; break; }
  bande.getContext('2d').putImageData(bi, 0, 0); if (xb - xa < 8) { A.rien(); ed.doc = before.doc; refresh(); return toast('Aucun sujet détouré sur ce calque.'); }
  const profil = () => {
    const r = hasard(st.seed), W = xb - xa, hh = new Float32Array(A.w).fill(-1); for (let i = xa; i <= xb; i++) hh[i] = 1;
    for (let j = 0; j < st.n; j++) { const w = W / st.n * (.3 + st.ep / 100 * .75) * (.65 + r() * .6), c = clamp(xa + (j + .5 + (r() - .5) * .55) / st.n * W, xa + w / 2, xb - w / 2), L = A.H * st.len / 100 * (.22 + r() ** 1.3 * .78) + w / 2, R = w * .55;
      for (let i = Math.max(xa, Math.floor(c - w / 2 - R)); i <= Math.min(xb, c + w / 2 + R); i++) { const e = Math.abs(i - c), v = e <= w / 2 ? L - w / 2 + Math.sqrt(Math.max(0, w * w / 4 - e * e)) : R * (1 - Math.sqrt(Math.max(0, 1 - (1 - (e - w / 2) / R) ** 2))); if (v > hh[i]) hh[i] = v; } }
    return hh;
  };
  const peint = (x, im, k) => {
    const hh = profil(), W = im.width, HH = im.height, p = new Path2D(), e = A.H * st.haut / 100, vague = hasard(st.seed + 9), f = [vague() * 6, vague() * 6];
    p.moveTo(xa * k, (bas[xa] - 3) * k); for (let i = xa; i <= xb; i++) if (bas[i] >= 0) p.lineTo((i + .5) * k, (bas[i] - 3) * k); for (let i = xb; i >= xa; i--) if (bas[i] >= 0) p.lineTo((i + .5) * k, (bas[i] + hh[i]) * k); p.closePath();
    x.save(); if (st.col) { x.fillStyle = st.col; x.fill(p); } else { x.clip(p); x.drawImage(bande, 0, 0, W, HH * 2.2); } x.restore(); x.drawImage(im, 0, 0);
    if (st.col && st.haut) { const q = new Path2D(); q.moveTo(xa * k, HH * 3); for (let i = xa; i <= xb; i++) q.lineTo((i + .5) * k, ((bas[i] < 0 ? A.H : bas[i]) - e * (.75 + Math.sin(i / A.w * 17 + f[0]) * .3 + Math.sin(i / A.w * 31 + f[1]) * .16)) * k); q.lineTo(xb * k, HH * 3); q.closePath(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = st.col; x.fill(q); x.globalCompositeOperation = 'source-over'; }
  }, maj = () => A.dessine(peint);
  startTool({ title: 'Coulure', before, body(el) {
    const D = (k, label, min, max, def, unit) => dial({ label, min, max, def, value: st[k], unit, oninput: v => { st[k] = v; setMoving(true); maj(); }, onchange: () => setMoving(false) });
    const box = h('.pzone'), c = h('.pzone', {}, colors(st.col, v => { st.col = v; maj(); }, { none: true, auto: palette() })), f = h('.pzone', {}, colors(ed.doc.bg.c || null, v => { ed.doc.bg = v == null ? { type: 'none' } : typeof v === 'string' ? { type: 'color', c: v } : { type: 'grad', g: v }; refresh(); }, { none: true, grads: true, auto: palette() })), g = h('.pzone', {}, h('.dials', {}, D('len', 'Longueur', 5, 100, 34), D('n', 'Nombre', 2, 24, 9), D('ep', 'Épaisseur', 5, 100, 50), D('haut', 'Hauteur', 0, 60, 14)), h('.row', {}, pill('Autre tirage', () => { st.seed++; maj(); }, { icon: 'ph:shuffle' })));
    const vues = { g, c, f }; el.append(box, seg([{ id: 'g', label: 'Forme' }, { id: 'c', label: 'Couleur' }, { id: 'f', label: 'Fond' }], 'g', v => box.replaceChildren(vues[v]))); box.append(g); maj();
  }, apply() { setMoving(false); A.fini(peint); } });
} });

/* ---------- boutons et petites marques ---------- */
/** Remplace un disque par la peau voisine la plus proche, raccordée à la lumière du bord. */
export function soigne(x, cx, cy, r) {
  const W = x.canvas.width, H = x.canvas.height, R = Math.ceil(r * 1.45), S = Math.ceil(r * 4.6 + R), X = Math.max(0, Math.floor(cx - S)), Y = Math.max(0, Math.floor(cy - S)), X2 = Math.min(W, Math.ceil(cx + S)), Y2 = Math.min(H, Math.ceil(cy + S)), w = X2 - X, im = x.getImageData(X, Y, w, Y2 - Y), d = im.data, ox = Math.round(cx - X), oy = Math.round(cy - Y), hh = Y2 - Y;
  const at = (a, b) => (clamp(b, 0, hh - 1) * w + clamp(a, 0, w - 1)) * 4, ring = Array.from({ length: 28 }, (_, i) => [Math.round(Math.cos(i / 28 * 6.2832) * r * 1.2), Math.round(Math.sin(i / 28 * 6.2832) * r * 1.2)]); let best = null, bs = Infinity;
  for (const f of [2.5, 3.1, 4]) for (let i = 0; i < 20; i++) { const dx = Math.round(Math.cos(i / 20 * 6.2832) * r * f), dy = Math.round(Math.sin(i / 20 * 6.2832) * r * f); if (ox + dx < R || oy + dy < R || ox + dx >= w - R || oy + dy >= hh - R) continue; let s = 0; const moy = [0, 0, 0]; for (const [a, b] of ring) { const p = at(ox + a, oy + b), q = at(ox + dx + a, oy + dy + b); for (let c = 0; c < 3; c++) { s += (d[p + c] - d[q + c]) ** 2; moy[c] += d[q + c] / ring.length; } } let v = 0, n = 0; for (let b = -R; b <= R; b += Math.max(1, R >> 3)) for (let a = -R; a <= R; a += Math.max(1, R >> 3)) { const q = at(ox + dx + a, oy + dy + b); for (let c = 0; c < 3; c++) v += (d[q + c] - moy[c]) ** 2; n++; } s = s / ring.length + v / n * 1.6; if (s < bs) { bs = s; best = [dx, dy]; } }
  if (!best) return false; const [dx, dy] = best, dif = ring.map(([a, b]) => { const p = at(ox + a, oy + b), q = at(ox + dx + a, oy + dy + b); return [a, b, d[p] - d[q], d[p + 1] - d[q + 1], d[p + 2] - d[q + 2]]; }), src = d.slice();
  for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const e = Math.hypot(a, b) / r; if (e >= 1.12 || ox + a < 0 || oy + b < 0 || ox + a >= w || oy + b >= hh) continue; let sw = 0; const c = [0, 0, 0]; for (const [i, j, r0, g0, b0] of dif) { const k = 1 / ((a - i) ** 2 + (b - j) ** 2 + 2); sw += k; c[0] += r0 * k; c[1] += g0 * k; c[2] += b0 * k; } const t = clamp((1.12 - e) / .3, 0, 1), f = t * t * (3 - 2 * t), p = at(ox + a, oy + b), q = at(ox + dx + a, oy + dy + b); for (let i = 0; i < 3; i++) d[p + i] = src[p + i] * (1 - f) + (src[q + i] + c[i] / sw) * f; }
  x.putImageData(im, X, Y); return true;
}
def({ id: 'heal', label: 'Boutons', icon: 'ph:bandaids', needs: 'image', open(l0) {
  const before = { doc: clone(ed.doc), sel: ed.sel }, b0 = l0.bmp, L = () => layer(l0.id), src = bmp(l0.bmp), c = copy(src), x = c.getContext('2d', { willReadFrequently: true }), st = { size: 34, size0: 34 }, pas = []; c._opaque = src._opaque; let hov = null, last = null; L().bmp = addBitmap(c, src._opaque);
  const k = () => { const m = bmpM(L()); return Math.hypot(m.a, m.b) * ed.view.k; }, bump = () => { touch(c); forget(c); const l = L(); l._v = (l._v || 0) + 1; refresh(); }, to = p => bmpM(L()).inverse().transformPoint(new DOMPoint(p.x, p.y));
  const un = p => { const q = to(p), r = Math.max(2, st.size / 2 / k()), R = Math.ceil(r * 1.6), X = clamp(Math.floor(q.x - R), 0, c.width - 1), Y = clamp(Math.floor(q.y - R), 0, c.height - 1), im = x.getImageData(X, Y, Math.min(c.width - X, R * 2 + 1), Math.min(c.height - Y, R * 2 + 1)); if (q.x < 0 || q.y < 0 || q.x > c.width || q.y > c.height || !soigne(x, q.x, q.y, r)) return; pas[pas.length - 1].push([im, X, Y]); bump(); };
  startTool({ title: 'Boutons et marques', before, undo: () => { const g = pas.pop(); if (!g) return false; g.reverse().forEach(([im, X, Y]) => x.putImageData(im, X, Y)); bump(); return true; },
    stage: { down(p) { hov = last = p; pas.push([]); un(p); }, move(p) { hov = p; if (Math.hypot(p.sx - last.sx, p.sy - last.sy) > st.size * .7) { last = p; un(p); } render(); }, up() { hov = null; if (!pas[pas.length - 1]?.length) pas.pop(); render(); }, hover(p) { hov = p; render(); }, draw(X) { cursorRing(X, hov, st.size / 2); } },
    body(el) { el.append(dial({ label: 'Taille', min: 10, max: 120, def: 34, value: 34, unit: ' px', oninput: v => { st.size = v; render(); } }), h('p.hint', {}, 'Touche un bouton ou une marque pour l’enlever. Écarte deux doigts pour zoomer.')); },
    apply() { const l = L(); delete l._v; if (!pas.length) l.bmp = b0; } });
} });

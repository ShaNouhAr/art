// Outils au pinceau : masque, gomme magique, tampon, déformation, dessin.
import { def, startTool, refresh, toolOpen, endTool } from '../editor.js';
import { ed, bmp, addBitmap, bitmaps, mkCanvas, resized, newLayer, PROXY, proxy, clamp, uid, select, addLayer, touch, clone } from '../state.js';
import { h, round, rail, dial, seg, pill, colors, toast, icon, btn } from '../ui.js';
import { bmpM, processed, layerM, shapePath, drawLayer } from '../render.js';
import { render, toScreen, viewSize, setMoving, fit } from '../stage.js';
import { run, copy, forget, HEAD } from '../gl.js';
import * as ai from '../ai.js';
import { CROPS, SHAPES } from '../shapes.js';

/** Pointeur rond qui montre la taille du pinceau. */
export function cursorRing(x, p, r) { if (!p) return; x.save(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(p.sx, p.sy, Math.max(2, r), 0, 7); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(); x.restore(); }
/** Trait continu : appelle dot(x,y) à intervalle régulier. */
export function stroker(step, dot) { let last = null, left = 0; return { start(p) { last = p; left = 0; dot(p, p); }, to(p) { if (!last) return; const d = Math.hypot(p.x - last.x, p.y - last.y), s = Math.max(.5, step()); let t = s - left; while (t <= d) { const k = t / d; dot({ x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k, pr: p.pr }, last); t += s; } left = d - (t - s); last = p; }, end() { last = null; } }; }
export const inv = l => { const m = bmpM(l).inverse(); return p => { const q = m.transformPoint(new DOMPoint(p.x, p.y)); return { x: q.x, y: q.y, pr: p.pr ?? .5 }; }; };
export const scaleOf = l => { const m = bmpM(l); return Math.hypot(m.a, m.b); };
export const sizeDial = (st, k = 'size', label = 'Taille', min = 4, max = 160) => dial({ label, min, max, def: st[k + '0'] ?? 40, value: st[k], unit: ' px', oninput: v => { st[k] = v; render(); } });
export const softDot = (x, p, r, hard, alpha = 1) => { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(clamp(hard, 0, .98), `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fill(); };
export const overlay = (x, l, c, a = .5) => { const m = bmpM(l), v = ed.view, k = bmp(l.bmp).width / c.width; x.save(); x.translate(v.x, v.y); x.scale(v.k, v.k); x.transform(m.a, m.b, m.c, m.d, m.e, m.f); x.scale(k, k); x.globalAlpha = a; x.drawImage(c, 0, 0); x.restore(); };

/* ---------- masque ---------- */
export function maskCanvas(l) { const b = bmp(l.bmp), k = Math.min(1, PROXY / Math.max(b.width, b.height)), c = mkCanvas(b.width * k, b.height * k), x = c.getContext('2d'); if (l.mask && bmp(l.mask)) x.drawImage(bmp(l.mask), 0, 0, c.width, c.height); else x.fillRect(0, 0, c.width, c.height); return c; }
def({ id: 'mask', label: 'Gomme', icon: 'ph:eraser', needs: 'image', open(l0) {
  const before = { doc: clone(ed.doc), sel: ed.sel }, L = () => ed.doc.layers.find(x => x.id === l0.id), l = L(), st = { size: 40, hard: .6, mode: 'out' }, c = maskCanvas(l), x = c.getContext('2d'), l0m = l.mask || null; let id = addBitmap(c), hov = null, undo = [], red = null;
  l.mask = id; l._v = 1; const k = c.width / bmp(l.bmp).width, R = () => st.size / 2 / (ed.view.k * scaleOf(L())) * k, to = p => { const q = inv(L())(p); return { x: q.x * k, y: q.y * k }; };
  const bump = () => { L()._v++; refresh(); }, save = () => { undo.push(copy(c)); if (undo.length > 12) undo.shift(); };
  const s = stroker(() => R() * .25, p => { x.globalCompositeOperation = st.mode === 'out' ? 'destination-out' : 'source-over'; softDot(x, p, R(), st.hard); x.globalCompositeOperation = 'source-over'; });
  const fill = f => { save(); f(x, c.width, c.height); x.globalCompositeOperation = 'source-over'; bump(); };
  startTool({ title: 'Gomme et masque', before, undo: () => { const u = undo.pop(); if (!u) return false; x.clearRect(0, 0, c.width, c.height); x.drawImage(u, 0, 0); bump(); return true; },
    stage: { multi: true, down(p) { save(); s.start(to(p)); hov = p; bump(); }, move(p) { s.to(to(p)); hov = p; bump(); }, up(p, cancel) { s.end(); if (cancel && undo.length) { const u = undo.pop(); x.clearRect(0, 0, c.width, c.height); x.drawImage(u, 0, 0); } hov = null; bump(); }, hover(p) { hov = p; render(); },
      draw(X) { if (st.mode === 'in') { red ||= mkCanvas(c.width, c.height); const r = red.getContext('2d'); r.globalCompositeOperation = 'copy'; r.drawImage(processed(L(), false), 0, 0, c.width, c.height); r.globalCompositeOperation = 'destination-out'; r.drawImage(c, 0, 0); overlay(X, L(), red, .35); } cursorRing(X, hov, st.size / 2); } },
    body(el) {
      const ds = h('.dials.two', {}, sizeDial(st), dial({ label: 'Dureté', min: 0, max: 100, def: 60, value: 60, unit: ' %', oninput: v => st.hard = v / 100 }));
      el.append(h('.row.center', {}, seg([{ id: 'out', label: 'Effacer' }, { id: 'in', label: 'Restaurer' }], 'out', v => { st.mode = v; render(); })), ds, rail([
        ...[['Cheveux', [1], 'ph:hair-dryer'], ['Visage', [3], 'ph:smiley'], ['Vêtements', [4], 'ph:t-shirt']].map(([n, cl, ic]) => round(n, ic, async () => { try { const s = await ai.parties(proxy(L().bmp), cl); if (!(s?._cover > .0015)) return toast(n + ' : rien trouvé sur cette photo.'); fill((x, w, H) => { x.globalCompositeOperation = st.mode === 'out' ? 'destination-out' : 'source-over'; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, H); }); } catch (e) { console.error(e); toast('Repérage impossible : ' + e.message); } })), round('Inverser', 'ph:swap', () => fill((x, w, H) => { x.globalCompositeOperation = 'source-out'; x.fillRect(0, 0, w, H); })), round('Tout afficher', 'ph:square', () => fill((x, w, H) => x.fillRect(0, 0, w, H))),
        ...[['Fondu bas', 0, 1], ['Fondu haut', 0, -1], ['Fondu droite', 1, 0], ['Fondu gauche', -1, 0]].map(([n, a, b]) => round(n, 'ph:gradient', () => fill((x, w, H) => { const g = x.createLinearGradient(a < 0 ? w : 0, b < 0 ? H : 0, a > 0 ? w : 0, b > 0 ? H : 0); g.addColorStop(.15, '#000'); g.addColorStop(.95, 'transparent'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, w, H); }))), round('Halo', 'ph:circle-dashed', () => fill((x, w, H) => { x.save(); x.translate(w / 2, H / 2); x.scale(w / 2, H / 2); const g = x.createRadialGradient(0, 0, .45, 0, 0, 1); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }))], 'opts'));
    }, apply() { const l = L(); delete l._v; const n = copy(c); if (!undo.length) l.mask = l0m; else { l.mask = addBitmap(n); } bitmaps.delete(id); }, cancel() { bitmaps.delete(id); } });
} });

/* ---------- effacer un objet ---------- */
def({ id: 'erase', label: 'Effacer', icon: 'ph:broom', needs: 'image', open(l0) {
  const L = () => ed.doc.layers.find(x => x.id === l0.id), st = { size: 36, size0: 36 }, b0 = bmp(l0.bmp), k = Math.min(1, 1024 / Math.max(b0.width, b0.height)); let hov = null, working = false, steps = [], tint;
  const m = mkCanvas(b0.width * k, b0.height * k), x = m.getContext('2d'); x.fillStyle = '#ff2d55';
  const R = () => st.size / 2 / (ed.view.k * scaleOf(L())) * k, to = p => { const q = inv(L())(p); return { x: q.x * k, y: q.y * k }; }; let last, dirty = false;
  const seg0 = (a, b) => { x.strokeStyle = '#ff2d55'; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = R() * 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + .01, b.y); x.stroke(); dirty = true; };
  const clear = () => { x.clearRect(0, 0, m.width, m.height); dirty = false; render(); };
  const go = async () => {
    if (working) return; if (!dirty) { toast('Peins d’abord ce que tu veux enlever.'); return false; } working = true;
    try { const l = L(), src = bmp(l.bmp), out = await ai.erase(src, m); if (out) { steps.push(l.bmp); l.bmp = addBitmap(out, src._opaque); } clear(); refresh(); } catch (e) { if (!e.cancelled) { console.error(e); toast('Échec : ' + e.message); } return false; } finally { working = false; }
  };
  startTool({ title: 'Effacer un objet', undo: () => { if (dirty) { clear(); return true; } if (!steps.length) return false; L().bmp = steps.pop(); refresh(); return true; },
    stage: { multi: true, down(p) { last = to(p); seg0(last, last); hov = p; render(); }, move(p) { const q = to(p); seg0(last, q); last = q; hov = p; render(); }, up(p, c) { hov = null; if (c) clear(); render(); }, hover(p) { hov = p; render(); }, draw(X) { if (!ed.tool.compare) overlay(X, L(), m, .55); cursorRing(X, hov, st.size / 2); } },
    body(el) { el.append(sizeDial(st), h('.row.center', {}, h('button.cta', { type: 'button', onclick: go }, icon('ph:broom'), 'Effacer la zone'), pill('Recommencer', clear)), h('p.hint', {}, 'Déborde un peu autour de l’objet, son ombre comprise.')); },
    async apply() { if (dirty) { if (await go() === false) return false; } } });
} });

/* ---------- tampon ---------- */
def({ id: 'clone', label: 'Tampon', icon: 'ph:stamp', needs: 'image', open(l0) {
  const before = { doc: clone(ed.doc), sel: ed.sel }, L = () => ed.doc.layers.find(x => x.id === l0.id), src = bmp(l0.bmp), c = copy(src); c._opaque = src._opaque; const x = c.getContext('2d'), st = { size: 44, size0: 44, hard: .5, op: 1 }; let from = null, off = null, picking = true, hov, undo = [], base; const l0bmp = l0.bmp;
  const id = addBitmap(c, src._opaque); L().bmp = id; const R = () => st.size / 2 / (ed.view.k * scaleOf(L())), to = p => inv(L())(p); const bump = () => { const l = L(); l._v = (l._v || 0) + 1; touch(c); forget(c); refresh(); };
  const s = stroker(() => R() * .3, p => { const r = Math.ceil(R()), t = mkCanvas(r * 2, r * 2), y = t.getContext('2d'); softDot(y, { x: r, y: r }, r, st.hard, st.op); y.globalCompositeOperation = 'source-in'; y.drawImage(base, p.x + off.x - r, p.y + off.y - r, r * 2, r * 2, 0, 0, r * 2, r * 2); x.drawImage(t, p.x - r, p.y - r); });
  let hint, pb; const sync = () => { hint.textContent = picking ? 'Touche l’endroit à copier.' : 'Peins maintenant là où tu veux recopier.'; pb.setAttribute('aria-pressed', String(picking)); render(); };
  startTool({ title: 'Tampon', before, undo: () => { const u = undo.pop(); if (!u) return false; x.clearRect(0, 0, c.width, c.height); x.drawImage(u, 0, 0); bump(); return true; },
    stage: { multi: true, down(p) { const q = to(p); if (picking) { from = q; off = null; picking = false; sync(); this._skip = true; return; } this._skip = false; off ||= { x: from.x - q.x, y: from.y - q.y }; undo.push(copy(c)); if (undo.length > 5) undo.shift(); base = copy(c); s.start(q); hov = p; bump(); }, move(p) { if (this._skip) return; s.to(to(p)); hov = p; bump(); }, up() { s.end(); hov = null; if (!this._skip) bump(); }, hover(p) { hov = p; render(); },
      draw(X) { cursorRing(X, hov, st.size / 2); if (from) { const m = bmpM(L()), q = hov && off ? to(hov) : null, a = m.transformPoint(new DOMPoint(q ? q.x + off.x : from.x, q ? q.y + off.y : from.y)), z = toScreen(a); X.strokeStyle = '#fff'; X.lineWidth = 3; for (const w of [3, 1.2]) { X.lineWidth = w; X.strokeStyle = w > 2 ? 'rgba(0,0,0,.6)' : '#fff'; X.beginPath(); X.moveTo(z.x - 8, z.y); X.lineTo(z.x + 8, z.y); X.moveTo(z.x, z.y - 8); X.lineTo(z.x, z.y + 8); X.stroke(); } } } },
    body(el) { hint = h('p.hint'); pb = pill('Choisir la source', () => { picking = true; sync(); }, { icon: 'ph:crosshair-simple', on: true }); el.append(h('.dials.two', {}, sizeDial(st), dial({ label: 'Dureté', min: 0, max: 100, def: 50, value: 50, unit: ' %', oninput: v => st.hard = v / 100 })), h('.row.center', {}, pb), hint); sync(); },
    apply() { const l = L(); delete l._v; if (!undo.length) l.bmp = l0bmp; else { const n = copy(c); l.bmp = addBitmap(n, src._opaque); } } });
} });

/* ---------- déformation (fluidité) ---------- */
def({ id: 'liquify', label: 'Déformer', icon: 'ph:hand-swipe-right', needs: 'image', open(l0) {
  const L = () => ed.doc.layers.find(x => x.id === l0.id), src = bmp(l0.bmp), st = { size: 110, size0: 110, f: .5, mode: 'push' }, A = src.width / src.height, gw = A > 1 ? 160 : Math.round(160 * A), gh = A > 1 ? Math.round(160 / A) : 160;
  let field = new Float32Array(gw * gh * 2), hov, last, undo = [], tm, cmpOn = false; const small = processed(l0, false), to = p => { const q = inv(L())(p); return { x: q.x / src.width, y: q.y / src.height }; }, Rn = () => st.size / 2 / (ed.view.k * scaleOf(L())) / src.width;
  let out = null; const upd = () => { out = copy(meshWarp(small, field, gw, gh)); render(); };
  const dab = (p, q) => {
    const r = Rn(), rx = r, ry = r * A, dx = q.x - p.x, dy = q.y - p.y, n = field.slice(), smp = (u, v, c) => { u = clamp(u * (gw - 1), 0, gw - 1.001); v = clamp(v * (gh - 1), 0, gh - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, g = (x, y) => field[(y * gw + x) * 2 + c]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
    for (let j = Math.max(0, Math.floor((q.y - ry) * (gh - 1))); j <= Math.min(gh - 1, Math.ceil((q.y + ry) * (gh - 1))); j++) for (let i = Math.max(0, Math.floor((q.x - rx) * (gw - 1))); i <= Math.min(gw - 1, Math.ceil((q.x + rx) * (gw - 1))); i++) {
      const u = i / (gw - 1), v = j / (gh - 1), ex = (u - q.x) / rx, ey = (v - q.y) / ry, d = Math.hypot(ex, ey); if (d >= 1) continue; let w = (1 - d * d); w *= w; const o = (j * gw + i) * 2; let bx = 0, by = 0;
      if (st.mode === 'push') { bx = -dx * w * (.4 + st.f * .6); by = -dy * w * (.4 + st.f * .6); } else if (st.mode === 'grow' || st.mode === 'pinch') { const s = (st.mode === 'grow' ? -1 : 1) * w * st.f * .07; bx = (u - q.x) * s; by = (v - q.y) * s; }
      else if (st.mode === 'twirl') { const t = w * st.f * .09; bx = -(v - q.y) / A * t; by = (u - q.x) * A * t; }
      else { n[o] *= 1 - w * st.f * .4; n[o + 1] *= 1 - w * st.f * .4; continue; }
      n[o] = smp(u + bx, v + by, 0) + bx; n[o + 1] = smp(u + bx, v + by, 1) + by;
    }
    // Les bords de l'image restent en place.
    for (let i = 0; i < gw; i++) { n[i * 2 + 1] = 0; n[((gh - 1) * gw + i) * 2 + 1] = 0; } for (let j = 0; j < gh; j++) { n[j * gw * 2] = 0; n[(j * gw + gw - 1) * 2] = 0; } field = n;
  };
  const tick = () => { dab(last, last); upd(); };
  startTool({ title: 'Déformer', onCompare: v => { cmpOn = v; }, undo: () => { if (!undo.length) return false; field = undo.pop(); upd(); return true; },
    stage: { down(p) { undo.push(field); if (undo.length > 30) undo.shift(); last = to(p); hov = p; if (st.mode !== 'push') { tick(); tm = setInterval(tick, 33); } render(); }, move(p) { const q = to(p); if (st.mode === 'push') { const n = Math.ceil(Math.hypot(q.x - last.x, (q.y - last.y) / A) / (Rn() * .2)) || 1; for (let i = 1; i <= Math.min(n, 12); i++) { const a = { x: last.x + (q.x - last.x) * (i - 1) / Math.min(n, 12), y: last.y + (q.y - last.y) * (i - 1) / Math.min(n, 12) }, b = { x: last.x + (q.x - last.x) * i / Math.min(n, 12), y: last.y + (q.y - last.y) * i / Math.min(n, 12) }; dab(a, b); } upd(); } last = q; hov = p; render(); }, up() { clearInterval(tm); hov = null; render(); }, hover(p) { hov = p; render(); },
      paint(x) { if (!out || cmpOn) return; const l = L(), m = bmpM(l); x.save(); x.transform(m.a, m.b, m.c, m.d, m.e, m.f); x.drawImage(out, 0, 0, src.width, src.height); x.restore(); }, draw(X) { cursorRing(X, hov, st.size / 2); } },
    body(el) { el.append(rail([['push', 'Pousser', 'ph:hand-swipe-right'], ['grow', 'Gonfler', 'ph:arrows-out'], ['pinch', 'Pincer', 'ph:arrows-in'], ['twirl', 'Tourner', 'ph:spiral'], ['undo', 'Restaurer', 'ph:arrow-counter-clockwise']].map(([k, n, i]) => { const b = round(n, i, () => { st.mode = k; [...b.parentNode.children].forEach(c => c.classList.toggle('on', c === b)); }, { on: k === 'push' }); return b; }), 'opts center'), h('.dials.two', {}, sizeDial(st, 'size', 'Taille', 20, 300), dial({ label: 'Force', min: 5, max: 100, def: 50, value: 50, unit: ' %', oninput: v => st.f = v / 100 }))); },
    apply() { clearInterval(tm); if (!undo.length) return; const l = L(), c = copy(meshWarp(src, field, gw, gh)); c._opaque = src._opaque; l.bmp = addBitmap(c, src._opaque); if (l.mask) l.mask = addBitmap(copy(meshWarp(bmp(l.mask), field, gw, gh))); }, cancel() { clearInterval(tm); } });
} });
const FIELD = HEAD + `uniform float gx,gy; uniform highp sampler2D dm; vec2 g(ivec2 p){ p=clamp(p,ivec2(0),ivec2(int(gx)-1,int(gy)-1)); vec4 a=texelFetch(dm,ivec2(p.x*2,p.y),0),b=texelFetch(dm,ivec2(p.x*2+1,p.y),0); return vec2(a.r*65280.+a.g*255.,b.r*65280.+b.g*255.)/65535.*2.-1.; }
vec2 at(vec2 q){ vec2 p=q*vec2(gx-1.,gy-1.),i=floor(p),f=p-i; f=f*f*(3.-2.*f)*.35+f*.65; ivec2 k=ivec2(i); return mix(mix(g(k),g(k+ivec2(1,0)),f.x),mix(g(k+ivec2(0,1)),g(k+ivec2(1,1)),f.x),f.y); }
void main(){ o=T(v+at(v)); }`;
/** Applique un champ de déplacement (unités : fraction de l'image) à une image. */
export function meshWarp(src, f, gw, gh) {
  const c = mkCanvas(gw * 2, gh), im = new ImageData(gw * 2, gh); for (let i = 0; i < gw * gh * 2; i++) { const v = Math.round((clamp(f[i], -1, 1) + 1) / 2 * 65535); im.data[i * 4] = v >> 8; im.data[i * 4 + 1] = v & 255; im.data[i * 4 + 3] = 255; } c.getContext('2d').putImageData(im, 0, 0);
  return run(src, [{ key: 'mesh', fs: FIELD, u: { gx: gw, gy: gh, dm: c } }]);
}

/* ---------- dessin ---------- */
const GO = ['erase', 'Gomme', 'ph:eraser'];
const STYLOS = [['pen', 'Stylo', 'ph:pen-nib'], ['marker', 'Feutre', 'ph:marker-circle'], ['high', 'Surligneur', 'ph:highlighter'], ['pencil', 'Crayon', 'ph:pencil-simple'], ['calli', 'Plume', 'ph:feather'], ['neon', 'Néon', 'ph:lightning'], ['spray', 'Spray', 'ph:spray-bottle'], ['dash', 'Pointillé', 'ph:dots-three-outline'], GO];
const MOTIFS = [['glitter', 'Paillettes', 'ph:sparkle'], ['heart', 'Cœurs', 'ph:heart'], ['star', 'Étoiles', 'ph:star'], ['spark', 'Éclats', 'ph:star-four'], ['fleur', 'Fleurs', 'ph:flower'], ['bulles', 'Bulles', 'ph:circles-four'], ['confetti', 'Confettis', 'ph:confetti'], ['fumee', 'Fumée', 'ph:cloud'], ['ribbon', 'Arc-en-ciel', 'ph:rainbow'], ['ruban', 'Ruban', 'ph:wave-sine'], ['neon', 'Néon', 'ph:lightning'], GO];
const TON = c => { const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (k, a = 1) => `rgba(${n.map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join()},${a})`; };
def({ id: 'draw', label: 'Dessin', icon: 'ph:pencil-simple-line', open: () => dessin('Dessin', STYLOS, 14, '#e5202b') });
def({ id: 'brushes', label: 'Pinceaux', icon: 'ph:paint-brush', open: () => dessin('Pinceaux', MOTIFS, 18, '#ff4f9a') });
function dessin(titre, BR, taille, teinte) {
  const d = ed.doc, k = Math.min(1, 2400 / Math.max(d.w, d.h)), c = mkCanvas(d.w * k, d.h * k), x = c.getContext('2d'), live = mkCanvas(c.width, c.height), y = live.getContext('2d'), st = { size: taille, size0: taille, op: 1, col: teinte, b: BR[0][0] }; let hov, pts = [], undo = [], used = false, seed = 1; select(null);
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, W = () => st.size / ed.view.k * k;
  const path = (g, p) => { g.beginPath(); g.moveTo(p[0].x, p[0].y); if (p.length < 3) g.lineTo(p[p.length - 1].x + .01, p[p.length - 1].y); else { for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); g.lineTo(p[p.length - 1].x, p[p.length - 1].y); } g.stroke(); };
  const along = (p, step, f) => { let left = 0, n = 0; f(p[0], 0, n++); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], D = Math.hypot(b.x - a.x, b.y - a.y); let t = step - left; while (t <= D) { f({ x: a.x + (b.x - a.x) * t / D, y: a.y + (b.y - a.y) * t / D, pr: b.pr }, Math.atan2(b.y - a.y, b.x - a.x), n++); t += step; } left = D - (t - step); } };
  const paint = (g, p) => {
    if (!p.length) return; const w = W(); seed = 7; g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = st.col; g.lineWidth = w;
    const pr = p.some(q => q.pr && q.pr !== .5);
    if (st.b === 'pen' || st.b === 'erase') { if (pr && st.b === 'pen') along(p, Math.max(.6, w * .08), q => { g.beginPath(); g.arc(q.x, q.y, w * (.2 + q.pr * .6), 0, 7); g.fill(); }); else path(g, p); }
    else if (st.b === 'marker') { g.lineCap = 'square'; g.lineWidth = w * 1.8; path(g, p); }
    else if (st.b === 'high') { g.lineCap = 'butt'; g.lineWidth = w * 3; g.globalAlpha = .4; path(g, p); }
    else if (st.b === 'calli') along(p, Math.max(.5, w * .06), q => { g.save(); g.translate(q.x, q.y); g.rotate(-.7); g.fillRect(-w * .9, -w * .1, w * 1.8, w * .2); g.restore(); });
    else if (st.b === 'pencil') along(p, Math.max(.7, w * .12), q => { for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * w * .5; g.globalAlpha = .12 + rnd() * .45; const s = Math.max(.6, w * .07); g.fillRect(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, s, s); } });
    else if (st.b === 'spray') along(p, Math.max(1, w * .3), q => { for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = rnd() * w * 2; g.globalAlpha = .15 + rnd() * .5; g.beginPath(); g.arc(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, Math.max(.5, w * .04 + rnd() * w * .05), 0, 7); g.fill(); } });
    else if (st.b === 'neon') { g.shadowColor = st.col; for (const [b, l] of [[w * 2.6, 1], [w * 1.1, .8]]) { g.shadowBlur = b; g.lineWidth = w * l; path(g, p); } g.shadowBlur = 0; g.strokeStyle = '#fff'; g.globalAlpha = .92; g.lineWidth = w * .42; path(g, p); }
    else if (st.b === 'dash') { g.setLineDash([.01, w * 2]); path(g, p); }
    else if (st.b === 'ribbon') ['#e5202b', '#ff8a1c', '#ffd23f', '#1fb155', '#2b8bff', '#7b3ff2'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = w * .52; g.lineCap = 'butt'; path(g, p.map((q, j) => { const a = p[Math.max(0, j - 2)], b = p[Math.min(p.length - 1, j + 2)], an = Math.atan2(b.y - a.y, b.x - a.x), o = (i - 2.5) * w * .5; return { x: q.x - Math.sin(an) * o, y: q.y + Math.cos(an) * o }; })); });
    else if (st.b === 'glitter') { const T = TON(st.col); along(p, w * .34, q => { for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * w * 1.25, s = w * (.03 + rnd() ** 3 * .13), z = rnd(); g.fillStyle = z > .8 ? '#fff' : T(z * 1.6 - .5, .55 + rnd() * .45); g.save(); g.translate(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r); g.rotate(rnd() * 3); if (z > .955) { g.shadowColor = '#fff'; g.shadowBlur = w * .3; g.beginPath(); for (let j = 0; j < 8; j++) { const e = j % 2 ? .16 : 1, u = j * .7854; g.lineTo(Math.cos(u) * e * w * .42, Math.sin(u) * e * w * .42); } g.fill(); } else g.fillRect(-s, -s, s * 2, s * 1.5); g.restore(); } }); }
    else if (st.b === 'fleur') { const T = TON(st.col); along(p, w * 2.3, q => { const s = w * (.75 + rnd() * .8), n = 5 + Math.floor(rnd() * 3), a0 = rnd() * 6; g.save(); g.translate(q.x + (rnd() - .5) * w, q.y + (rnd() - .5) * w); for (const [z, c] of [[1, T(-.12)], [.86, T(.22)]]) { g.fillStyle = c; for (let i = 0; i < n; i++) { g.save(); g.rotate(a0 + i / n * 6.2832); g.beginPath(); g.ellipse(s * .55, 0, s * .52 * z, s * .34 * z, 0, 0, 7); g.fill(); g.restore(); } } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, s * .27, 0, 7); g.fill(); g.restore(); }); }
    else if (st.b === 'bulles') { const T = TON(st.col); along(p, w * 1.3, q => { const s = w * (.2 + rnd() ** 2 * 1.1), X = q.x + (rnd() - .5) * w * 2.4, Y = q.y + (rnd() - .5) * w * 2.4, r = g.createRadialGradient(X, Y, s * .5, X, Y, s); r.addColorStop(0, T(.5, .04)); r.addColorStop(.8, T(.3, .22)); r.addColorStop(1, T(.1, .85)); g.fillStyle = r; g.beginPath(); g.arc(X, Y, s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(X - s * .38, Y - s * .42, s * .2, s * .12, -.7, 0, 7); g.fill(); }); }
    else if (st.b === 'confetti') { const cs = [st.col, '#ffd23f', '#39b6ff', '#1fb155', '#ff5a36', '#ffffff']; along(p, w * .8, q => { for (let i = 0; i < 2; i++) { const s = w * (.16 + rnd() * .22); g.fillStyle = cs[Math.floor(rnd() * cs.length)]; g.save(); g.translate(q.x + (rnd() - .5) * w * 3.4, q.y + (rnd() - .5) * w * 3.4); g.rotate(rnd() * 6); g.scale(1, .3 + rnd() * .7); rnd() > .35 ? g.fillRect(-s, -s * .55, s * 2, s * 1.1) : (g.beginPath(), g.arc(0, 0, s * .75, 0, 7), g.fill()); g.restore(); } }); }
    else if (st.b === 'fumee') { const T = TON(st.col); along(p, w * .4, q => { const s = w * (1 + rnd() * 1.3), X = q.x + (rnd() - .5) * w * 1.5, Y = q.y + (rnd() - .5) * w * 1.5, r = g.createRadialGradient(X, Y, 0, X, Y, s); r.addColorStop(0, T(.35 * rnd(), .11)); r.addColorStop(1, T(0, 0)); g.fillStyle = r; g.fillRect(X - s, Y - s, s * 2, s * 2); }); }
    else if (st.b === 'ruban') { const T = TON(st.col); let l0 = null; g.lineWidth = 1; along(p, Math.max(1, w * .12), (q, an, n) => { const t = Math.sin(n * .11), o = w * 1.1 * Math.max(.06, Math.abs(t)), a = [q.x, q.y - o], b = [q.x, q.y + o]; if (l0) { g.fillStyle = g.strokeStyle = T(t > 0 ? .25 * t : .45 * t); g.beginPath(); g.moveTo(...l0[0]); g.lineTo(...a); g.lineTo(...b); g.lineTo(...l0[1]); g.closePath(); g.fill(); g.stroke(); } l0 = [a, b]; }); }
    else { const sh = { star: 'star', heart: 'heart', spark: 'star4' }[st.b]; along(p, w * 2.6, q => { const s = w * (1.3 + rnd() * 1.8); g.save(); g.translate(q.x + (rnd() - .5) * w * 1.6, q.y + (rnd() - .5) * w * 1.6); g.rotate((rnd() - .5) * 1.1); g.translate(-s / 2, -s / 2); g.fill(shapePath(sh, s, s)); g.restore(); }); }
    g.restore();
  };
  const redraw = () => { y.clearRect(0, 0, live.width, live.height); if (st.b !== 'erase') paint(y, pts); render(); };
  const bake = () => { if (!pts.length) return; undo.push(copy(c)); if (undo.length > 15) undo.shift(); x.save(); if (st.b === 'erase') { x.globalCompositeOperation = 'destination-out'; paint(x, pts); } else { x.globalAlpha = st.op; x.drawImage(live, 0, 0); } x.restore(); used = true; pts = []; redraw(); };
  startTool({ title: titre, compare: false, undo: () => { const u = undo.pop(); if (!u) return false; x.clearRect(0, 0, c.width, c.height); x.drawImage(u, 0, 0); render(); return true; },
    stage: { multi: true, down(p) { pts = [{ x: p.x * k, y: p.y * k, pr: p.type === 'pen' ? p.pr : .5 }]; hov = p; redraw(); }, move(p) { const l = pts[pts.length - 1], q = { x: p.x * k, y: p.y * k, pr: p.type === 'pen' ? p.pr : .5 }; if (l && Math.hypot(q.x - l.x, q.y - l.y) > .8) pts.push(q); hov = p; redraw(); }, up(p, cancel) { if (cancel) { pts = []; redraw(); } else bake(); hov = null; }, hover(p) { hov = p; render(); },
      paint(g) { g.save(); g.drawImage(c, 0, 0, d.w, d.h); if (st.b === 'erase' && pts.length) { g.scale(1 / k, 1 / k); g.globalAlpha = .4; const q = st.col; st.col = '#fff'; paint(g, pts); st.col = q; } else { g.globalAlpha = st.op; g.drawImage(live, 0, 0, d.w, d.h); } g.restore(); }, draw(X) { cursorRing(X, hov, st.size / 2 * ({ marker: 1.8, high: 3, spray: 4 }[st.b] || 1)); } },
    body(el) { const bs = BR.map(([id, n, i]) => { const b = round(n, i, () => { st.b = id; bs.forEach(q => q.classList.toggle('on', q === b)); }, { on: id === st.b }); return b; }); el.append(rail(bs, 'opts'), h('.dials.two', {}, sizeDial(st, 'size', 'Taille', 1, 80), dial({ label: 'Opacité', min: 5, max: 100, def: 100, value: 100, unit: ' %', oninput: v => st.op = v / 100 })), colors(st.col, v => { st.col = v; })); },
    apply() { if (!used) return; const im = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (im[(j * c.width + i) * 4 + 3] > 3) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } if (x1 < 0) return; const w = x1 - x0 + 1, H = y1 - y0 + 1, o = mkCanvas(w, H); o.getContext('2d').drawImage(c, -x0, -y0); addLayer(newLayer('image', { name: titre === 'Dessin' ? 'Dessin' : 'Pinceau', bmp: addBitmap(o), x: (x0 + w / 2) / k, y: (y0 + H / 2) / k, w: w / k, h: H / k })); } });
}

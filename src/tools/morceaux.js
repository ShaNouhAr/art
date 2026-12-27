// Zone active (toutes les retouches se limitent à une partie de la photo) et découpe d'une image en plusieurs calques.
import { def, startTool } from '../editor.js';
import { ed, bmp, addBitmap, mkCanvas, resized, newLayer, clone, layer } from '../state.js';
import { h, rail, dial, seg, pill, toast } from '../ui.js';
import { bmpM } from '../render.js';
import { render, toScreen } from '../stage.js';
import { copy } from '../gl.js';
import { atelier, zone } from './zone.js';
import { inv, overlay } from './brush.js';

/* ---------- zone active ---------- */
def({ id: 'limite', label: 'Zone active', icon: 'ph:selection-foreground', needs: 'image', dot: () => !!(layer(ed.sel) || ed.doc?.layers.find(l => l.base))?.zone, open(l0) {
  const A = atelier(l0), st = { doux: 3 }, had = l0.mask; let nom = 'choisie à la main'; const Z = zone(A, { mode: 'lasso', change: () => {} }), partie = Z.partie; Z.partie = async (c, n) => { const ok = await partie(c, n); if (ok) nom = n.toLowerCase(); return ok; };
  const sujet = Z.sujet; Z.sujet = async () => { const ok = await sujet(); if (ok) nom = 'sujet'; return ok; };
  startTool({ title: 'Zone active', before: A.before, stage: Object.assign({ multi: true }, Z.stage), undo: () => Z.undo(),
    body(el) { el.append(h('p.hint', {}, 'Réglages, filtres, effets, retouche, tampon… ne toucheront que cette zone, jusqu’à ce que tu la retires.'), ...Z.ui(), dial({ label: 'Adoucir', min: 0, max: 40, def: 3, value: 3, oninput: v => { st.doux = v; } })); },
    apply() { const vide = Z.vide(), m = vide ? null : copy(Z.masque(st.doux)); A.rien(); const l = A.L(); l.mask = had; if (vide) return; l.zone = { m: addBitmap(m), b: l.bmp, adj: clone(l.adj || null), lut: clone(l.lut || null), efx: clone(l.efx || null), n: nom }; },
    done: ok => ok && A.L()?.zone && toast('Zone active : ' + nom + '. Rouvre « Zone active » pour en changer.') });
} });

/* ---------- morceaux ---------- */
const COUL = ['#ff2d55', '#2b8cff', '#1fc16b', '#ffb02e', '#a259ff', '#00c2c7'], MAX = 30;
/** Couleur du tour de l'image, si elle est assez uniforme pour servir de fond. */
function fondUni(d, w, H) {
  const P = []; for (let x = 0; x < w; x += 2) P.push(x, (H - 1) * w + x); for (let y = 0; y < H; y += 2) P.push(y * w, y * w + w - 1);
  const med = k => P.map(i => d[i * 4 + k]).sort((a, b) => a - b)[P.length >> 1], c = [med(0), med(1), med(2)], bons = P.filter(i => Math.abs(d[i * 4] - c[0]) + Math.abs(d[i * 4 + 1] - c[1]) + Math.abs(d[i * 4 + 2] - c[2]) < 60).length; return bons / P.length > .8 ? c : null;
}
/** Morceaux séparés : ce qui est transparent, ou un fond uni relié au bord, sert de séparation. tol : tolérance du fond, 0 à 100. */
export function morceaux(im, tol = 22) {
  const w = im.width, H = im.height, n = w * H, d = im.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, H).data, plein = new Uint8Array(n), pile = new Int32Array(n); let creux = 0;
  for (let i = 0; i < n; i++) { plein[i] = d[i * 4 + 3] > 40 ? 1 : 0; creux += !plein[i]; }
  const voisins = (i, f) => { const X = i % w; if (X) f(i - 1); if (X < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < n - w) f(i + w); }; let fond = null;
  if (creux < n * .01) {
    fond = fondUni(d, w, H); if (!fond) return { M: [], fond: null, raison: 'Le fond n’est ni transparent ni uni : entoure les morceaux au doigt.' };
    const lim = 12 + tol * 2.4, est = i => plein[i] && Math.abs(d[i * 4] - fond[0]) + Math.abs(d[i * 4 + 1] - fond[1]) + Math.abs(d[i * 4 + 2] - fond[2]) < lim; let q = 0, e = 0; const met = i => { if (est(i)) { plein[i] = 0; pile[e++] = i; } };
    for (let x = 0; x < w; x++) { met(x); met((H - 1) * w + x); } for (let y = 0; y < H; y++) { met(y * w); met(y * w + w - 1); } while (q < e) voisins(pile[q++], met);
  }
  const L = new Int16Array(n), tout = []; for (let i0 = 0; i0 < n; i0++) { if (!plein[i0] || L[i0]) continue; const id = tout.length + 1; if (id > 32000) break; let q = 0, e = 0; pile[e++] = i0; L[i0] = id; while (q < e) voisins(pile[q++], k => { if (plein[k] && !L[k]) { L[k] = id; pile[e++] = k; } }); tout.push({ id, n: e }); }
  const gros = tout.filter(t => t.n > Math.max(24, n * .0008)).sort((a, b) => b.n - a.n).slice(0, MAX), num = new Int16Array(tout.length + 1); gros.forEach((t, i) => { num[t.id] = i + 1; });
  // Chaque pixel restant (bord adouci, petit éclat) rejoint le morceau voisin, à 8 pixels au plus.
  const V = new Int16Array(n); let q = 0, e = 0; for (let i = 0; i < n; i++) if (num[L[i]]) { V[i] = num[L[i]]; pile[e++] = i; } for (let pas = 0; pas < 8 && q < e; pas++) for (const fin = e; q < fin;) { const i = pile[q++]; voisins(i, k => { if (!V[k]) { V[k] = V[i]; pile[e++] = k; } }); }
  const M = gros.map((_, g) => { const c = mkCanvas(w, H), x = c.getContext('2d'), o = x.createImageData(w, H); for (let i = 0; i < n; i++) if (V[i] === g + 1 && (!fond || plein[i])) o.data[i * 4 + 3] = 255; x.putImageData(o, 0, 0); return c; });
  return { M, fond };
}
const teint = (m, c) => { const o = copy(m), x = o.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, o.width, o.height); return o; };
const cadre = m => { const w = m.width, H = m.height, d = m.getContext('2d').getImageData(0, 0, w, H).data; let a = w, b = H, e = -1, f = -1; for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } return e < 0 ? null : { x: Math.max(0, a - 1), y: Math.max(0, b - 1), e: Math.min(w, e + 2), f: Math.min(H, f + 2) }; };
def({ id: 'morceaux', label: 'Morceaux', icon: 'ph:puzzle-piece', needs: 'image', open(l0) {
  if (l0.slot || l0.tex || l0.flare) return toast('Choisis une photo hors collage.');
  const src = bmp(l0.bmp), entier = mkCanvas(src.width, src.height), L = () => layer(l0.id), ex = entier.getContext('2d'); ex.drawImage(src, 0, 0); if (l0.mask && bmp(l0.mask)) { ex.globalCompositeOperation = 'destination-in'; ex.imageSmoothingQuality = 'high'; ex.drawImage(bmp(l0.mask), 0, 0, src.width, src.height); }
  const small = resized(entier, 900), k = small.width / src.width, st = { mode: 'auto', tol: 22, laisse: false }; let O = [], main = [], raison = '', pts = null, info, tolD, fondU = null;
  const pose = (m, i) => { const b = cadre(m); return b && { m, b, on: true, t: teint(m, COUL[i % 6]), c: { x: (b.x + b.e) / 2, y: (b.y + b.f) / 2 } }; };
  const actifs = () => (st.mode === 'auto' ? O : main), ecran = q => toScreen(bmpM(L()).transformPoint(new DOMPoint(q.x / k, q.y / k))), vers = p => { const q = inv(L())(p); return { x: q.x * k, y: q.y * k }; };
  const dit = () => { const a = actifs(), n = a.filter(o => o.on).length; info.textContent = st.mode === 'auto' ? raison || (n ? `${n} morceau${n > 1 ? 'x' : ''}. Touche un morceau pour le laisser dans l’image.` : 'Aucun morceau gardé.') : n ? `${n} morceau${n > 1 ? 'x' : ''} entouré${n > 1 ? 's' : ''}. Entoure le suivant.` : 'Entoure chaque morceau au doigt, l’un après l’autre.'; tolD.hidden = st.mode !== 'auto' || !fondU; render(); };
  const cherche = () => { const r = morceaux(small, st.tol); fondU = r.fond; O = r.M.map(pose).filter(Boolean); raison = r.raison || (O.length ? '' : 'Rien trouvé : entoure les morceaux au doigt.'); };
  const trace = (x, f) => { x.beginPath(); pts.forEach((p, i) => { const q = f(p); i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y); }); x.closePath(); };
  const vue = { lockSel: true, multi: true,
    down(p) { pts = st.mode === 'main' ? [vers(p)] : null; }, move(p) { if (!pts) return; const q = vers(p), z = pts.at(-1); if (Math.hypot(q.x - z.x, q.y - z.y) > 1.5) pts.push(q); render(); },
    up(p, non) { if (!pts) { if (non || st.mode !== 'auto') return; const q = vers(p), o = O.find(o => { const d = o.m.getContext('2d').getImageData(q.x | 0, q.y | 0, 1, 1).data; return d[3] > 0; }); if (o) { o.on = !o.on; dit(); } return; }
      if (!non && pts.length > 6 && main.length < MAX) { const m = mkCanvas(small.width, small.height), x = m.getContext('2d'); trace(x, q => q); x.fill(); const o = pose(m, main.length); if (o && (o.b.e - o.b.x) * (o.b.f - o.b.y) > 60) main.push(o); } pts = null; dit(); },
    draw(X) { if (ed.tool.compare) return; const a = actifs(); for (const o of a) overlay(X, L(), o.t, o.on ? .45 : .08); X.save(); X.font = '600 13px system-ui'; X.textAlign = 'center'; X.textBaseline = 'middle'; let n = 0; for (const o of a) if (o.on) { const q = ecran(o.c); X.beginPath(); X.arc(q.x, q.y, 12, 0, 7); X.fillStyle = 'rgba(0,0,0,.7)'; X.fill(); X.fillStyle = '#fff'; X.fillText(++n, q.x, q.y + 1); }
      if (pts?.length > 1) { trace(X, ecran); X.fillStyle = 'rgba(255,46,126,.25)'; X.fill(); X.lineWidth = 2; X.strokeStyle = '#fff'; X.stroke(); } X.restore(); } };
  cherche(); if (!O.length) st.mode = 'main';
  startTool({ title: 'Morceaux', stage: vue, undo: () => { if (st.mode !== 'main' || !main.length) return false; main.pop(); dit(); return true; },
    body(el) { info = h('p.hint', { role: 'status' }); tolD = dial({ label: 'Tolérance du fond', min: 0, max: 100, def: 22, value: 22, unit: ' %', oninput: v => { st.tol = v; clearTimeout(vue.T); vue.T = setTimeout(() => { cherche(); dit(); }, 120); } });
      el.append(h('.row.center.wrap', {}, seg([{ id: 'auto', label: 'Tout seul' }, { id: 'main', label: 'Entourer' }], st.mode, v => { st.mode = v; dit(); }), pill('Garder l’original dessous', e => { st.laisse = !st.laisse; e.currentTarget.setAttribute('aria-pressed', String(st.laisse)); }, { on: false })), tolD, info); if (st.mode === 'main' && raison) toast(raison); dit(); },
    apply() {
      const F = actifs().filter(o => o.on); if (!F.length) { toast('Choisis au moins un morceau.'); return false; } const l = L(), M = bmpM(l), at = ed.doc.layers.indexOf(l), neufs = [];
      for (const [i, o] of F.entries()) {
        const X = Math.max(0, Math.floor(o.b.x / k)), Y = Math.max(0, Math.floor(o.b.y / k)), w = Math.min(src.width, Math.ceil(o.b.e / k)) - X, H = Math.min(src.height, Math.ceil(o.b.f / k)) - Y, r = mkCanvas(w, H), x = r.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(o.m, -X, -Y, src.width, src.height); x.globalCompositeOperation = 'source-in'; x.drawImage(entier, -X, -Y);
        const q = M.transformPoint(new DOMPoint(X + w / 2, Y + H / 2)); neufs.push(newLayer('image', { name: `Morceau ${i + 1}`, bmp: addBitmap(r), w: w * l.w / src.width, h: H * l.h / src.height, x: q.x, y: q.y, rot: l.rot, fx: l.fx, fy: l.fy, op: l.op, blend: l.blend, adj: clone(l.adj || null), lut: clone(l.lut || null), efx: clone(l.efx || null) }));
      }
      ed.doc.layers.splice(at + 1, 0, ...neufs);
      if (!st.laisse) { const c = copy(entier), x = c.getContext('2d'); x.globalCompositeOperation = 'destination-out'; x.imageSmoothingQuality = 'high'; for (const o of F) x.drawImage(o.m, 0, 0, src.width, src.height); const s = resized(c, 300), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) n++; if (n / (d.length / 4) < .004) ed.doc.layers.splice(at, 1); else { l.bmp = addBitmap(c); l.mask = null; } }
      ed.sel = neufs.at(-1).id;
    }, done: ok => ok && toast('Chaque morceau est maintenant un calque à déplacer.') });
} });

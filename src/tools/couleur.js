// Améliorer, restaurer, reprendre les couleurs d'une autre photo, accorder un sujet à son décor.
import { def, startTool, refresh } from '../editor.js';
import { ed, bmp, addBitmap, bitmaps, mkCanvas, proxy, resized, layer, clamp, clone, fileToCanvas } from '../state.js';
import { h, dial, pill, toast, pickFiles } from '../ui.js';
import { run, copy, lutPass, adjPasses } from '../gl.js';
import { renderDoc } from '../render.js';
import { auto } from './photo.js';

/** Outil qui remplace l'image du calque : aperçu en petit, calcul complet à la validation. */
function remplace(l0, title, fait, body, agit = () => true) {
  const src = bmp(l0.bmp), petit = proxy(l0.bmp), b0 = l0.bmp, L = () => layer(l0.id); let vu = null, raf; const jette = () => { cancelAnimationFrame(raf); if (vu) bitmaps.delete(vu); vu = null; };
  const maj = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const l = L(); if (!l) return; jette(); if (agit()) { vu = addBitmap(fait(petit), src._opaque); l.bmp = vu; } else l.bmp = b0; refresh(); }); };
  startTool({ title, body: el => body(el, maj), cancel: jette, apply() { jette(); const l = L(); if (!agit()) { l.bmp = b0; return; } const c = fait(src); c._opaque = src._opaque; l.bmp = addBitmap(c, src._opaque); } });
}

/* ---------- améliorer ---------- */
/** Écart moyen entre voisins dans les zones calmes : 0 pour une photo propre. */
export function bruit(c) { const s = c.width > 900 ? (() => { const o = mkCanvas(600, 600); o.getContext('2d').drawImage(c, (c.width - 600) / 2, (c.height - 600) / 2, 600, 600, 0, 0, 600, 600); return o; })() : c, w = s.width, d = s.getContext('2d').getImageData(0, 0, w, s.height).data, V = []; for (let y = 8; y < s.height - 8; y += 8) for (let x = 8; x < w - 8; x += 8) { let m = 0, q = 0, n = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const k = ((y + j) * w + x + i) * 4, v = d[k + 1] - (d[k - 3] + d[k + 5] + d[k + 1 - w * 4] + d[k + 1 + w * 4]) / 4; m += v; q += v * v; n++; } V.push(Math.sqrt(q / n - (m / n) ** 2)); } V.sort((a, b) => a - b); return V.length ? V[Math.floor(V.length * .25)] : 0; }
def({ id: 'ameliore', label: 'Améliorer', icon: 'ph:magic-wand', needs: 'image', open(l0) {
  const L = () => layer(l0.id), avant = clone(l0.adj || {}), A = auto(l0), n = bruit(bmp(l0.bmp)); A.cla = .18; A.dn = n > 3 ? Math.round(clamp((n - 3) / 9, 0, .7) * 100) / 100 : 0; let k = 1;
  const met = () => { const a = clone(avant); for (const [q, v] of Object.entries(A)) if (v) a[q] = Math.round(clamp((avant[q] || 0) + v * k, -1, 1) * 1000) / 1000; for (const q in a) if (!a[q]) delete a[q]; L().adj = Object.keys(a).length ? a : null; refresh(); };
  startTool({ title: 'Améliorer', body(el) { el.append(dial({ label: 'Force', min: 0, max: 200, def: 100, value: 100, unit: ' %', oninput: v => { k = v / 100; met(); } }), h('p.hint', {}, `Lumière, couleurs et netteté corrigées${A.dn ? ', grain réduit' : ''}. Tu peux affiner ensuite dans Réglages.`)); met(); } });
} });

/* ---------- couleurs en OKLab ---------- */
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
export const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
export const rgb = (L, a, b) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => clamp(gam(Math.max(0, v)), 0, 1)); };
/** Moyenne et écart de chaque axe ; masque : canvas dont l'alpha pondère les pixels. */
export function mesure(c, masque) {
  const s = mkCanvas(...(k => [c.width * k, c.height * k])(Math.min(1, 160 / Math.max(c.width, c.height)))), x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, s.width, s.height); if (masque) { x.globalCompositeOperation = 'destination-in'; x.drawImage(masque, 0, 0, s.width, s.height); } const d = x.getImageData(0, 0, s.width, s.height).data, m = [0, 0, 0], e = [0, 0, 0], P = []; let n = 0;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < .4) continue; const q = lab(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255); P.push(q); n++; for (let k = 0; k < 3; k++) m[k] += q[k]; } if (n < 12) return null; for (let k = 0; k < 3; k++) m[k] /= n; for (const q of P) for (let k = 0; k < 3; k++) e[k] += (q[k] - m[k]) ** 2; return { m, e: e.map(v => Math.sqrt(v / n)) };
}
/** Table de couleurs qui amène les mesures A vers B ; pl : part de lumière, pc : part de couleur. */
export const versB = (A, B, pl, pc) => { const r = [0, 1, 2].map(k => { const p = k ? pc : pl; return 1 + (clamp((B.e[k] + .004) / (A.e[k] + .004), .55, k ? 1.35 : 1.6) - 1) * p; }), t = [0, 1, 2].map(k => A.m[k] + (B.m[k] - A.m[k]) * (k ? pc : pl)); return (R, G, U) => { const q = lab(R, G, U); const L = (q[0] - A.m[0]) * r[0] + t[0], w = clamp(q[0] / Math.max(.2, A.m[0]), 0, 1) ** .8 * (1 - .6 * clamp((q[0] - .8) / .2, 0, 1)); return rgb(L, ...[1, 2].map(k => { const v = (q[k] - A.m[k]) * r[k] + t[k]; return q[k] + (v - q[k]) * w; })); }; };
let nLut = 0; export const applique = (im, f, amt) => { const id = 'coul' + ++nLut; return copy(run(im, [lutPass(id, f, amt)])); };

def({ id: 'reference', label: 'Couleurs d’une photo', icon: 'ph:paint-brush-broad', needs: 'image', async open(l0) {
  const [f] = await pickFiles(false); if (!f) return; let ref; try { ref = await fileToCanvas(f, 900); } catch (e) { return toast(e.message); } if (layer(l0.id) !== l0) return; const m = l0.mask && bmp(l0.mask), A = mesure(proxy(l0.bmp), m); let B = mesure(ref), pl = .5, pc = 1; if (!A || !B) return toast('Couleurs illisibles sur cette photo.');
  remplace(l0, 'Couleurs d’une photo', im => applique(im, versB(A, B, pl, pc), 1), (el, maj) => { const v = h('.refv', {}, resized(ref, 220)), d = (n, val, fn) => dial({ label: n, min: 0, max: 100, def: val, value: val, unit: ' %', oninput: q => { fn(q / 100); maj(); } }); el.append(h('.row.center', {}, v, pill('Autre photo', async () => { const [g] = await pickFiles(false); if (!g) return; try { ref = await fileToCanvas(g, 900); const b = mesure(ref); if (!b) throw new Error('Couleurs illisibles sur cette photo.'); B = b; v.replaceChildren(resized(ref, 220)); maj(); } catch (e) { toast(e.message); } }, { icon: 'ph:image' })), h('.dials', {}, d('Couleurs', 100, q => { pc = q; }), d('Lumière', 50, q => { pl = q; }))); maj(); }, () => pl || pc);
} });
def({ id: 'accorde', label: 'Accorder au décor', icon: 'ph:intersect', needs: 'image', open(l0) {
  const seul = l0.mask || !bmp(l0.bmp)._opaque; if (!seul) return toast('Détoure d’abord le sujet et pose-le sur son nouveau fond.'); const d = clone(ed.doc), moi = d.layers.findIndex(l => l.id === l0.id); d.layers = d.layers.slice(0, moi).filter(l => l.type === 'image'); if (!d.layers.length && ['none', undefined].includes(d.bg?.type)) return toast('Ajoute d’abord un décor derrière le sujet.');
  const dec = renderDoc({ ...d, frame: null, border: null }, Math.min(1, 400 / Math.max(d.w, d.h)), { full: 'proxy' }), k = dec.width / d.w, R = Math.max(l0.w, l0.h) * .75 * k, z = mkCanvas(R * 2, R * 2); z.getContext('2d').drawImage(dec, R - l0.x * k, R - l0.y * k); const A = mesure(proxy(l0.bmp), l0.mask && bmp(l0.mask)), B0 = mesure(z), G = mesure(dec); if (!A || !B0) return toast('Décor illisible.');
  // L'entourage proche compte plus que le reste du décor.
  const B = { m: B0.m.map((v, i) => v * .65 + G.m[i] * .35), e: B0.e.map((v, i) => v * .65 + G.e[i] * .35) }; let pl = .35, pc = .45, te = 0;
  remplace(l0, 'Accorder au décor', im => { const f = versB(A, B, pl, pc), c = applique(im, f, 1); return te ? copy(run(c, adjPasses({ te }))) : c; }, (el, maj) => { const q = (n, v, fn) => dial({ label: n, min: 0, max: 100, def: v, value: v, unit: ' %', oninput: x => { fn(x / 100); maj(); } }); el.append(h('.dials', {}, q('Lumière', 35, v => { pl = v; }), q('Couleurs', 45, v => { pc = v; }), dial({ label: 'Chaleur', min: -50, max: 50, value: 0, oninput: v => { te = v / 100; maj(); } }))); maj(); });
} });

/* ---------- photos anciennes ---------- */
const mediane = (Y, w, H, pas, n, out) => { const r = n >> 1, b = new Float32Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { for (let k = -r; k <= r; k++) { const X = pas ? clamp(x + k, 0, w - 1) : x, Z = pas ? y : clamp(y + k, 0, H - 1), v = Y[Z * w + X]; let j = k + r; while (j > 0 && b[j - 1] > v) { b[j] = b[j - 1]; j--; } b[j] = v; } out[y * w + x] = b[r]; } return out; };
/** Rayures et poussières : traits fins et longs, points isolés plus clairs ou plus sombres que leur entourage. */
export function rayures(im, sens) {
  const s = resized(im, 1100), w = s.width, H = s.height, d = s.getContext('2d').getImageData(0, 0, w, H).data, Y = new Float32Array(w * H); for (let i = 0; i < Y.length; i++) Y[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  const T = 52 - 36 * sens, o = mkCanvas(w, H), x = o.getContext('2d'), M = x.createImageData(w, H), vu = new Uint8Array(w * H), pile = new Int32Array(w * H); let n = 0;
  for (const pas of [1, 0]) { const med = mediane(Y, w, H, pas, 11, new Float32Array(w * H)), dif = Float32Array.from(Y, (v, i) => v - med[i]);
    for (const sg of [1, -1]) { vu.fill(0); for (let i = 0; i < Y.length; i++) { if (vu[i] || dif[i] * sg < T) continue; let hp = 0, q = 0, x0 = w, x1 = 0, y0 = H, y1 = 0, fort = 0; pile[hp++] = i; vu[i] = 1; while (q < hp) { const p = pile[q++], X = p % w, Z = p / w | 0; fort += dif[p] * sg; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < y0) y0 = Z; if (Z > y1) y1 = Z; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const U = X + a, V = Z + b; if (U < 0 || V < 0 || U >= w || V >= H) continue; const e = V * w + U; if (!vu[e] && dif[e] * sg >= T * .55) { vu[e] = 1; pile[hp++] = e; } } }
      const long = Math.hypot(x1 - x0 + 1, y1 - y0 + 1), ep = hp / long, trait = long > Math.max(w, H) * (.12 - .07 * sens) && ep < 4.5, point = long < 9 && hp > 1 && fort / hp > T * 1.7 && sens > .3; if (!trait && !point) continue; n++; for (let k = 0; k < hp; k++) M.data[pile[k] * 4 + 3] = 255; } } }
  x.putImageData(M, 0, 0); const g = mkCanvas(w, H), y = g.getContext('2d'); for (let a = 0; a < 8; a++) y.drawImage(o, Math.round(Math.cos(a * Math.PI / 4) * 1.6), Math.round(Math.sin(a * Math.PI / 4) * 1.6)); y.drawImage(o, 0, 0); g._n = n; return g;
}
/** Remplit les zones du masque avec leur entourage, du plus large au plus fin. */
export function bouche(im, masque) {
  const w = im.width, H = im.height, c = copy(im), x = c.getContext('2d', { willReadFrequently: true }), mk = mkCanvas(w, H), y = mk.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high'; y.drawImage(masque, 0, 0, w, H); const trou = copy(im), t = trou.getContext('2d'); t.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 3; i++) t.drawImage(mk, 0, 0);
  // Réductions successives : la couleur visible la plus proche remonte dans chaque trou.
  const N = [trou]; while (Math.max(N.at(-1).width, N.at(-1).height) > 4) { const p = N.at(-1), q = mkCanvas(Math.ceil(p.width / 2), Math.ceil(p.height / 2)), g = q.getContext('2d'); g.imageSmoothingQuality = 'medium'; g.drawImage(p, 0, 0, q.width, q.height); N.push(q); } let f = N.at(-1); for (let i = N.length - 2; i >= 0; i--) { const q = mkCanvas(N[i].width, N[i].height), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(f, 0, 0, q.width, q.height); if (i) for (let k = 0; k < 4; k++) g.drawImage(N[i], 0, 0); else g.drawImage(N[i], 0, 0); f = q; }
  const z = mkCanvas(w, H), g = z.getContext('2d'); g.drawImage(mk, 0, 0); g.drawImage(mk, 0, 0); g.globalCompositeOperation = 'source-in'; g.drawImage(f, 0, 0); x.drawImage(z, 0, 0); return c;
}
/** Étire chaque couleur entre ses extrêmes : le voile jaune ou rose d'un vieux tirage s'en va. */
function deteint(c, k) { const s = resized(c, 240), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, E = [0, 1, 2].map(j => { const v = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) v.push(d[i + j]); v.sort((a, b) => a - b); return v.length ? [v[Math.floor(v.length * .006)] / 255, v[Math.floor(v.length * .994)] / 255, v[v.length >> 1] / 255] : [0, 1, .5]; }), mid = (E[0][2] - E[0][0]) / (E[0][1] - E[0][0] || 1) + (E[1][2] - E[1][0]) / (E[1][1] - E[1][0] || 1) + (E[2][2] - E[2][0]) / (E[2][1] - E[2][0] || 1);
  const G = E.map(([a, b, m]) => { const v = clamp((m - a) / Math.max(.05, b - a), .08, .92), t = clamp(mid / 3 * .78 + v * .22, .1, .9); return clamp(Math.log(t) / Math.log(v), .6, 1.7); }); return (...q) => { const o = q.map((v, j) => clamp((v - E[j][0]) / Math.max(.12, E[j][1] - E[j][0]), 0, 1) ** G[j]), g = o[0] * .3 + o[1] * .59 + o[2] * .11; return o.map((v, j) => clamp(q[j] + (clamp(g + (v - g) * 1.12, 0, 1) - q[j]) * k, 0, 1)); }; }
def({ id: 'restaure', label: 'Restaurer', icon: 'ph:clock-counter-clockwise', needs: 'image', open(l0) {
  const st = { c: .85, r: .5, n: .15, nb: false }, petit = proxy(l0.bmp); let masque = null, cle = -1; const mq = () => { if (cle !== st.r) { masque = st.r ? rayures(petit, st.r) : null; cle = st.r; } return masque; };
  const f0 = im => { let c = im; const m = mq(); if (m?._n) c = bouche(c, m); if (st.c) c = applique(c, deteint(petit, st.c), 1); const a = { ...(st.n ? { dn: st.n, shp: .15 } : {}), ...(st.nb ? { sa: -1 } : {}) }; return Object.keys(a).length ? copy(run(c, adjPasses(a))) : c; };
  remplace(l0, 'Restaurer', f0, (el, maj) => { const info = h('p.hint'), dit = () => { const n = mq()?._n || 0; info.textContent = n ? `${n} rayure${n > 1 ? 's' : ''} ou poussière${n > 1 ? 's' : ''} retirée${n > 1 ? 's' : ''}. Finis à la main avec Effacer.` : 'Aucune rayure repérée à ce réglage.'; }, D = (n, k, v) => dial({ label: n, min: 0, max: 100, def: v, value: v, unit: ' %', oninput: q => { st[k] = q / 100; maj(); if (k === 'r') setTimeout(dit, 60); } }); el.append(h('.dials', {}, D('Couleurs passées', 'c', 85), D('Rayures', 'r', 50), D('Grain', 'n', 15)), h('.row.center', {}, pill('Noir et blanc', e => { st.nb = !st.nb; e.currentTarget.setAttribute('aria-pressed', String(st.nb)); maj(); }, { on: false })), info); maj(); dit(); }, () => st.c || st.r || st.n || st.nb);
} });

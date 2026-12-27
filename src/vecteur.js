// Image vers SVG : couleurs regroupées, contours suivis puis arrondis. Tout est calculé ici.
import { mkCanvas, resized } from './state.js';
import { palette } from './gif.js';

const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
/** o : {n couleurs, detail 0..1, fond: true pour rendre transparente la couleur du bord} ; rend le texte SVG. */
export function vectorise(im, { n = 8, detail = .5, fond = false } = {}) {
  const s = resized(im, 480 + 620 * detail), w = s.width, H = s.height, T = w * H, lisse = mkCanvas(w, H), lx = lisse.getContext('2d', { willReadFrequently: true }); lx.filter = `blur(${(1.1 - .8 * detail).toFixed(2)}px)`; lx.drawImage(s, 0, 0); if (lx.filter === 'none' || lx.filter == null) lx.drawImage(s, 0, 0); const d = lx.getImageData(0, 0, w, H).data, pal = palette([d], n), I = new Int16Array(T).fill(-1);
  const pres = i => { let j = 0, bd = 1e9; pal.forEach((p, k) => { const e = (p[0] - d[i]) ** 2 * .8 + (p[1] - d[i + 1]) ** 2 * 1.2 + (p[2] - d[i + 2]) ** 2 * .6; if (e < bd) { bd = e; j = k; } }); return j; }; for (let i = 0; i < T; i++) if (d[i * 4 + 3] > 127) I[i] = pres(i * 4);
  // Un pixel isolé prend la couleur majoritaire autour de lui.
  for (let t = 0; t < 2; t++) { const J = I.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, c = new Map(); for (const k of [i - w - 1, i - w, i - w + 1, i - 1, i, i + 1, i + w - 1, i + w, i + w + 1]) c.set(J[k], (c.get(J[k]) || 0) + 1); if (c.get(J[i]) < 4) { let b = J[i], m = 0; c.forEach((v, k) => { if (v > m) { m = v; b = k; } }); I[i] = b; } } }
  const nb = new Array(pal.length).fill(0), bord = new Array(pal.length).fill(0); for (let i = 0; i < T; i++) if (I[i] >= 0) { nb[I[i]]++; const x = i % w, y = i / w | 0; if (!x || !y || x === w - 1 || y === H - 1) bord[I[i]]++; }
  const fd = bord.indexOf(Math.max(...bord)), ordre = pal.map((_, i) => i).filter(i => nb[i]).sort((a, b) => a === fd ? -1 : b === fd ? 1 : nb[b] - nb[a]), rang = new Array(pal.length); ordre.forEach((c, i) => { rang[c] = i; });
  // Chaque couche contient aussi les couleurs suivantes : aucun jour n'apparaît entre deux formes.
  const mini = Math.round(26 - 22 * detail), eps = 1.25 - .8 * detail, G = (w + 1), out = [];
  ordre.forEach((c, k) => { if (!k && fond) return; const plein = (x, y) => x >= 0 && y >= 0 && x < w && y < H && I[y * w + x] >= 0 && rang[I[y * w + x]] >= k, suiv = new Map(), add = (a, b) => { const L = suiv.get(a); L ? L.push(b) : suiv.set(a, [b]); };
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { if (!plein(x, y)) continue; const a = y * G + x; if (!plein(x, y - 1)) add(a, a + 1); if (!plein(x + 1, y)) add(a + 1, a + 1 + G); if (!plein(x, y + 1)) add(a + 1 + G, a + G); if (!plein(x - 1, y)) add(a + G, a); }
    let p = ''; for (const [dep, L] of suiv) while (L.length) { const B = [dep]; let av = dep, cur = L.pop(); while (cur !== dep) { B.push(cur); const N = suiv.get(cur); let j = 0; if (N.length > 1) { const dir = cur - av, droite = dir === 1 ? G : dir === G ? -1 : dir === -1 ? -G : 1; j = Math.max(0, N.findIndex(z => z - cur === droite)); } av = cur; cur = N.splice(j, 1)[0]; if (cur == null) break; } p += trace(B.map(v => [v % G, v / G | 0]), mini, eps); }
    if (p) out.push(`<path fill="${hex(pal[c])}" d="${p}"/>`); });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${H}" width="${im.width}" height="${im.height}" fill-rule="evenodd">${out.join('')}</svg>`; return { svg, n: out.length };
}
const N = v => (Math.round(v * 10) / 10).toString();
/** Contour en escalier → milieux des arêtes → simplification → courbes, en gardant les angles vifs. */
function trace(P, mini, eps) {
  let a = 0; for (let i = 0; i < P.length; i++) { const [x, y] = P[i], [u, v] = P[(i + 1) % P.length]; a += x * v - u * y; } if (Math.abs(a / 2) < mini) return '';
  const M = P.map((p, i) => { const q = P[(i + 1) % P.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }); let far = 0, bd = 0; M.forEach((p, i) => { const e = (p[0] - M[0][0]) ** 2 + (p[1] - M[0][1]) ** 2; if (e > bd) { bd = e; far = i; } });
  const S = [...reduit(M.slice(0, far + 1), eps).slice(0, -1), ...reduit([...M.slice(far), M[0]], eps).slice(0, -1)], n = S.length; if (n < 3) return ''; const mil = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m0 = mil(S[n - 1], S[0]); let o = `M${N(m0[0])} ${N(m0[1])}`;
  for (let i = 0; i < n; i++) { const p = S[(i + n - 1) % n], q = S[i], r = S[(i + 1) % n], e = mil(q, r), u = [q[0] - p[0], q[1] - p[1]], v = [r[0] - q[0], r[1] - q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), cos = (u[0] * v[0] + u[1] * v[1]) / (lu * lv || 1); o += cos < .45 && lu > 5 && lv > 5 || lu > 40 && lv > 40 && cos < .9 ? `L${N(q[0])} ${N(q[1])}L${N(e[0])} ${N(e[1])}` : `Q${N(q[0])} ${N(q[1])} ${N(e[0])} ${N(e[1])}`; } return o + 'Z';
}
function reduit(P, eps) { const g = new Uint8Array(P.length), pile = [[0, P.length - 1]]; g[0] = g[P.length - 1] = 1; while (pile.length) { const [a, b] = pile.pop(), [x, y] = P[a], dx = P[b][0] - x, dy = P[b][1] - y, L = Math.hypot(dx, dy) || 1; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const e = Math.abs((P[i][0] - x) * dy - (P[i][1] - y) * dx) / L; if (e > m) { m = e; k = i; } } if (m > eps) { g[k] = 1; pile.push([a, k], [k, b]); } } return P.filter((_, i) => g[i]); }

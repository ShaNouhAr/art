// Reflets d'objectif dessinés en lumière sur fond transparent (à poser en fusion « Écran »).
import { mkCanvas } from './state.js';
const rgba = (c, a) => `rgba(${[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join()},${a})`;
const rond = (x, cx, cy, r, st) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); st.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
const branche = (x, an, L, w, c, a) => { x.save(); x.rotate(an); const g = x.createLinearGradient(0, 0, L, 0); g.addColorStop(0, rgba('#ffffff', a)); g.addColorStop(.25, rgba(c, a * .6)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.beginPath(); x.moveTo(0, -w); x.quadraticCurveTo(L * .22, -w * .18, L, 0); x.quadraticCurveTo(L * .22, w * .18, 0, w); x.fill(); x.restore(); };
const hexa = (x, cx, cy, r, c, a) => { x.save(); x.translate(cx, cy); x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * 1.0472 + .3) * r, Math.sin(i * 1.0472 + .3) * r); x.closePath(); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(c, a * .35)); g.addColorStop(.85, rgba(c, a * .7)); g.addColorStop(1, rgba(c, a)); x.fillStyle = g; x.fill(); x.restore(); };
const irise = (x, r, w, a, from = 0, to = 7) => ['#ff3b3b', '#ff9a2e', '#ffe64a', '#5dff7a', '#4ab8ff', '#a45bff'].forEach((c, i) => { x.strokeStyle = rgba(c, a); x.lineWidth = w; x.beginPath(); x.arc(0, 0, r - i * w * .72, from, to); x.stroke(); });
const coeur = (x, r, c, a = 1) => rond(x, 0, 0, r, [[0, rgba('#ffffff', a)], [.12, rgba('#ffffff', a * .85)], [.3, rgba(c, a * .4)], [.62, rgba(c, a * .1)], [1, rgba(c, 0)]]);
// Repère : centre en 0,0 et moitié de l'image = 1.
export const REFLETS = [
  { id: 'soleil', n: 'Soleil', c: '#ffb04a', f: (x, c) => { coeur(x, .75, c); for (let i = 0; i < 18; i++) branche(x, i * .349 + .1, .45 + (i * 7 % 5) * .11, .022, c, .5); irise(x, .5, .016, .07); } },
  { id: 'etoile', n: 'Étoile', c: '#ffe6b0', f: (x, c) => { coeur(x, .42, c); for (let i = 0; i < 4; i++) branche(x, i * 1.5708, .98, .034, c, .95); for (let i = 0; i < 4; i++) branche(x, i * 1.5708 + .785, .5, .022, c, .7); } },
  { id: 'trait', n: 'Trait de lumière', c: '#4aa8ff', f: (x, c) => { x.save(); x.scale(1, .05); coeur(x, .99, c); x.restore(); x.save(); x.scale(1, .014); coeur(x, .99, '#ffffff'); x.restore(); coeur(x, .3, c); } },
  { id: 'halo', n: 'Halo', c: '#ffd9a0', f: (x, c) => { coeur(x, .34, c); irise(x, .72, .022, .2); } },
  { id: 'fantomes', n: 'Reflets en chaîne', c: '#ff9a5a', f: (x, c) => { x.save(); x.translate(-.6, -.6); coeur(x, .4, c); coeur(x, .4, c); x.restore(); for (const [t, r, k, a] of [[-.28, .07, '#7affc4', .55], [-.12, .12, c, .5], [.08, .05, '#6aa8ff', .75], [.2, .17, '#8affd0', .34], [.42, .08, '#ff7ad0', .6], [.62, .22, c, .4], [.78, .06, '#ffe27a', .7]]) hexa(x, t, t, r, k, a); } },
  { id: 'arc', n: 'Arc irisé', c: '#ffffff', f: (x, c) => { for (let i = 0; i < 26; i++) irise(x, .86, .034, .011, -2.5 + i * .035, -.65 - i * .035); coeur(x, .22, c, .6); } },
  { id: 'lueur', n: 'Lueur douce', c: '#ff7a3c', f: (x, c) => rond(x, 0, 0, .98, [[0, rgba(c, .85)], [.3, rgba(c, .42)], [.65, rgba(c, .1)], [1, rgba(c, 0)]]) },
  { id: 'eclats', n: 'Éclats', c: '#fff3d0', f: (x, c) => { for (const [a, b, s] of [[0, 0, 1], [.5, -.42, .5], [-.55, .3, .42], [.35, .55, .34], [-.3, -.6, .3], [.72, .2, .24]]) { x.save(); x.translate(a, b); x.scale(s * .62, s * .62); coeur(x, .3, c); for (let i = 0; i < 4; i++) branche(x, i * 1.5708, .8, .035, c, .95); x.restore(); } } },
];
export function reflet(id, c, S = 900) { const f = REFLETS.find(r => r.id === id) || REFLETS[0], o = mkCanvas(S, S), x = o.getContext('2d'); x.globalCompositeOperation = 'lighter'; x.translate(S / 2, S / 2); x.scale(S / 2, S / 2); f.f(x, c || f.c); return o; }

// Bulles de BD dessinées derrière un calque texte. kx, ky : place prise par la forme autour du texte.
const TAU = Math.PI * 2, tir = i => { const s = Math.sin(i * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); };
const oval = (w, h) => { const p = new Path2D(); p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7); return p; }, boite = (w, h, r) => { const p = new Path2D(); p.roundRect(0, 0, w, h, r); return p; };
function pics(w, h, n, creux, irr) { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * TAU - Math.PI / 2, k = i % 2 ? creux - tir(i) * irr * .4 : 1 - tir(i) * irr; p.lineTo(w / 2 + Math.cos(a) * w / 2 * k, h / 2 + Math.sin(a) * h / 2 * k); } p.closePath(); return p; }
function nuage(w, h) { const p = new Path2D(), per = Math.PI * (w + h) / 2, r = Math.min(w, h) * .19, n = Math.max(8, Math.round(per / r / 1.5)); p.ellipse(w / 2, h / 2, w / 2 - r * .8, h / 2 - r * .8, 0, 0, 7); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = w / 2 + Math.cos(a) * (w / 2 - r), y = h / 2 + Math.sin(a) * (h / 2 - r), q = r * (.88 + tir(i) * .24); p.moveTo(x + q, y); p.arc(x, y, q, 0, 7); } return p; }
export const BULLES = [
  { id: 'parole', n: 'Parole', kx: 1.36, ky: 1.5, f: oval, q: 'pointe' },
  { id: 'carre', n: 'Carrée', kx: 1.02, ky: 1.1, f: (w, h) => boite(w, h, Math.min(w, h) * .22), q: 'pointe' },
  { id: 'pensee', n: 'Pensée', kx: 1.42, ky: 1.62, f: nuage, q: 'ronds' },
  { id: 'cri', n: 'Cri', kx: 1.62, ky: 1.95, f: (w, h) => pics(w, h, 15, .74, .16), q: 'pointe' },
  { id: 'choc', n: 'Choc', kx: 1.9, ky: 2.3, f: (w, h) => pics(w, h, 11, .56, .26) },
  { id: 'chuchote', n: 'Chuchotement', kx: 1.36, ky: 1.5, f: oval, q: 'pointe', tirets: true },
  { id: 'radio', n: 'Radio', kx: 1.12, ky: 1.25, f: (w, h) => { const p = new Path2D(), u = Math.min(w, h) * .11, nx = Math.max(3, Math.round(w / u / 2)), ny = Math.max(2, Math.round(h / u / 2)); for (let i = 0; i < nx * 2; i++) p.lineTo(i * w / nx / 2, i % 2 ? u * .8 : 0); for (let i = 0; i < ny * 2; i++) p.lineTo(i % 2 ? w - u * .8 : w, i * h / ny / 2); for (let i = 0; i < nx * 2; i++) p.lineTo(w - i * w / nx / 2, i % 2 ? h - u * .8 : h); for (let i = 0; i < ny * 2; i++) p.lineTo(i % 2 ? u * .8 : 0, h - i * h / ny / 2); p.closePath(); return p; }, q: 'eclair' },
  { id: 'recit', n: 'Récit', kx: 1, ky: 1.02, f: (w, h) => boite(w, h, 0) },
];
export const bulle = id => BULLES.find(b => b.id === id) || BULLES[0];
const qLen = l => bulle(l.bub.id).q ? (l.bub.t ?? .5) * l.size * 3.2 : 0;
/** Ce que la queue et le trait ajoutent autour de la bulle. */
export const bulleMarge = l => qLen(l) + (l.bub.s ?? .05) * l.size * 2;
export function dessineBulle(x, l) {
  const b = bulle(l.bub.id), w = l.w, h = l.h, a = (l.bub.a ?? 115) * Math.PI / 180, L = qLen(l), c = Math.cos(a), s = Math.sin(a), m = Math.min(w, h), ps = [b.f(w, h)];
  if (L > 1) {
    // Bord de la bulle dans la direction de la queue.
    const e = b.f === oval || b.q === 'ronds' || b.id === 'cri' ? 1 / Math.hypot(c / (w / 2), s / (h / 2)) : Math.min(Math.abs(w / 2 / (c || 1e-6)), Math.abs(h / 2 / (s || 1e-6))), k = b.id === 'cri' ? .72 : .97, X = w / 2 + c * e * k, Y = h / 2 + s * e * k, r = m * .13, tx = X + c * L, ty = Y + s * L, p = new Path2D(), ix = X - c * r * .7, iy = Y - s * r * .7;
    if (b.q === 'ronds') for (const [t, q] of [[.22, .5], [.6, .33], [.95, .2]]) { const R = Math.min(m * .22, L * .4) * q * 1.3; p.moveTo(X + c * L * t + R, Y + s * L * t); p.arc(X + c * L * t, Y + s * L * t, R, 0, 7); }
    else if (b.q === 'eclair') { p.moveTo(ix - s * r, iy + c * r); p.lineTo(X + c * L * .5 - s * r * .1, Y + s * L * .5 + c * r * .1); p.lineTo(X + c * L * .4 - s * r * 1.1, Y + s * L * .4 + c * r * 1.1); p.lineTo(tx, ty); p.lineTo(X + c * L * .55 + s * r * .9, Y + s * L * .55 - c * r * .9); p.lineTo(X + c * L * .62 + s * r * .1, Y + s * L * .62 - c * r * .1); p.lineTo(ix + s * r, iy - c * r); p.closePath(); }
    else { p.moveTo(ix - s * r, iy + c * r); p.quadraticCurveTo(X + c * L * .5 - s * r * .1, Y + s * L * .5 + c * r * .1, tx, ty); p.quadraticCurveTo(X + c * L * .4 + s * r * 1.05, Y + s * L * .4 - c * r * 1.05, ix + s * r, iy - c * r); p.closePath(); }
    ps.push(p);
  }
  const lw = (l.bub.s ?? .05) * l.size * 2; x.save(); x.lineJoin = 'round'; x.lineWidth = lw; x.strokeStyle = l.bub.l || '#111214'; x.fillStyle = l.bub.c || '#ffffff';
  if (b.tirets) { x.setLineDash([lw * 2.4, lw * 1.6]); x.lineCap = 'butt'; } if (lw > .1) ps.forEach(p => x.stroke(p)); ps.forEach(p => x.fill(p)); x.restore();
}

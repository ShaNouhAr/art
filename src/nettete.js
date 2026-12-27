// Détails perdus : gros pixels ramenés à une image nette, et visages abîmés repris un par un.
import { mkCanvas, resized, clamp } from './state.js';
import * as ai from './ai.js';

const lum = c => { const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, L = new Float32Array(c.width * c.height); for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; return L; };
/** Côté et décalage des carrés sur un axe. S : force du saut entre chaque ligne de pixels et la suivante. */
function pas(S) {
  const n = S.length, tot = S.reduce((a, v) => a + v, 0); if (!tot) return null; let best = null;
  for (let p = 3; p <= Math.min(96, n / 4); p++) for (let o = 0; o < p; o++) {
    let s = 0, k = 0; for (let i = o; i < n; i += p) { s += S[i]; k++; } const part = s / tot, net = part - k / n;
    // Un multiple du vrai pas capte moins de sauts : la meilleure part l'emporte, puis le plus grand carré.
    if (!best || net > best.net + .004) best = { p, o, part, net };
  }
  return best;
}
export function grille(c) {
  const W = c.width, H = c.height, L = lum(c), X = new Float64Array(W - 1), Y = new Float64Array(H - 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const v = Math.abs(L[y * W + x + 1] - L[y * W + x]); if (v > 2) X[x] += v; }
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) { const v = Math.abs(L[(y + 1) * W + x] - L[y * W + x]); if (v > 2) Y[y] += v; }
  const a = pas(X), b = pas(Y); return a && b && a.part > .6 && b.part > .6 ? { px: a.p, ox: (a.o + 1) % a.p, py: b.p, oy: (b.o + 1) % b.p } : null;
}
/** Ramène la couleur moyenne de chaque carré à celle qui a été mesurée : le modèle affine, il n'invente pas de teinte. */
function fidele(o, I, dx, dy, px, py) {
  const x = o.getContext('2d'), D = x.getImageData(0, 0, o.width, o.height), d = D.data, W = o.width, w = I.width, h = I.height;
  for (let tour = 0; tour < 2; tour++) {
    const S = new Float32Array(w * h * 3), n = new Float32Array(w * h); for (let y = 0; y < o.height; y++) for (let a = 0; a < W; a++) { const q = Math.min(h - 1, Math.floor((y - dy) / py)) * w + Math.min(w - 1, Math.floor((a - dx) / px)), i = (y * W + a) * 4; for (let k = 0; k < 3; k++) S[q * 3 + k] += d[i + k]; n[q]++; } for (let q = 0; q < n.length; q++) for (let k = 0; k < 3; k++) S[q * 3 + k] = n[q] ? I.data[q * 4 + k] - S[q * 3 + k] / n[q] : 0;
    for (let y = 0; y < o.height; y++) { const v = clamp((y - dy) / py - .5, 0, h - 1), j = Math.floor(v), j2 = Math.min(h - 1, j + 1), g = v - j; for (let a = 0; a < W; a++) { const u = clamp((a - dx) / px - .5, 0, w - 1), i = Math.floor(u), i2 = Math.min(w - 1, i + 1), f = u - i, q = (y * W + a) * 4; for (let k = 0; k < 3; k++) d[q + k] += (S[(j * w + i) * 3 + k] * (1 - f) + S[(j * w + i2) * 3 + k] * f) * (1 - g) + (S[(j2 * w + i) * 3 + k] * (1 - f) + S[(j2 * w + i2) * 3 + k] * f) * g; } }
  }
  x.putImageData(D, 0, 0);
}
export async function depixelise(c) {
  const g = grille(c); if (!g) throw new Error('Aucun carré régulier trouvé : cette photo n’est pas pixelisée. Essaie « Corriger le bougé ».');
  // Un carré devient un pixel : sa couleur est lue en son milieu, loin des bords adoucis par le JPEG.
  const dx = g.ox ? g.ox - g.px : 0, dy = g.oy ? g.oy - g.py : 0, w = Math.ceil((c.width - dx) / g.px), h = Math.ceil((c.height - dy) / g.py), s = mkCanvas(w, h), x = s.getContext('2d'), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, I = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = clamp(Math.floor(dx + (i + .5) * g.px), 0, c.width - 1), Y = clamp(Math.floor(dy + (j + .5) * g.py), 0, c.height - 1), r = Math.max(0, Math.floor(Math.min(g.px, g.py) / 5)), t = [0, 0, 0, 0]; let n = 0;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const u = X + a, v = Y + b; if (u < 0 || v < 0 || u >= c.width || v >= c.height) continue; const q = (v * c.width + u) * 4; for (let k = 0; k < 4; k++) t[k] += d[q + k]; n++; }
    for (let k = 0; k < 4; k++) I.data[(j * w + i) * 4 + k] = t[k] / n;
  }
  x.putImageData(I, 0, 0); s._opaque = c._opaque; let r = s;
  while (r.width < c.width * .75 && r.width < 1600) { const f = Math.min(4, c.width / r.width); r = await ai.upscale(r, Math.max(1.5, f)); }
  const o = mkCanvas(c.width, c.height), z = o.getContext('2d'), kx = g.px, ky = g.py; z.imageSmoothingQuality = 'high'; z.drawImage(s, dx, dy, w * kx, h * ky); z.globalAlpha = .6; z.drawImage(r, dx, dy, w * kx, h * ky); z.globalAlpha = 1; fidele(o, I, dx, dy, kx, ky); o._opaque = c._opaque; return o;
}
/** Reprend chaque visage à part (grain, puis détails). Rend null sans visage. Les petites photos sont doublées. */
export async function restaureVisages(c) {
  const F = await ai.faceBoxes(c); if (!F.length) return null;
  const k = Math.max(c.width, c.height) <= 1600 ? 2 : 1, o = resized(c, Math.max(c.width, c.height)), r = mkCanvas(c.width * k, c.height * k), x = r.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(o, 0, 0, r.width, r.height); r._opaque = c._opaque;
  for (const f of F.slice(0, 12)) {
    const cx = f.x * c.width, cy = f.y * c.height, w = f.w * c.width, h = f.h * c.width, m = Math.max(w, h) * 1.35, X = Math.max(0, cx - m / 2), Y = Math.max(0, cy - m / 2), W = Math.min(c.width, cx + m / 2) - X, H = Math.min(c.height, cy + m / 2) - Y, q = Math.min(1, 320 / Math.max(W, H)); if (W < 12 || H < 12) continue;
    const p = mkCanvas(Math.round(W * q), Math.round(H * q)), y = p.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, X, Y, W, H, 0, 0, p.width, p.height); p._opaque = true;
    const net = await ai.upscale(await ai.debruite(p, .06), 4), z = mkCanvas(W * k, H * k), t = z.getContext('2d'); t.imageSmoothingQuality = 'high'; t.translate((cx - X) * k, (cy - Y) * k); t.rotate(f.r || 0); t.filter = `blur(${Math.max(1, w * k * .06)}px)`; t.beginPath(); t.ellipse(0, 0, w * k * .5, h * k * .5, 0, 0, 7); t.fill(); t.setTransform(1, 0, 0, 1, 0, 0); t.filter = 'none'; t.globalCompositeOperation = 'source-in'; t.drawImage(net, 0, 0, z.width, z.height);
    x.globalCompositeOperation = c._opaque ? 'source-over' : 'source-atop'; x.drawImage(z, X * k, Y * k, W * k, H * k); x.globalCompositeOperation = 'source-over';
  }
  return r;
}

// Rendu des calques et composition.
import { ed, bmp, addBitmap, proxy, mkCanvas, PROXY, resized, clamp, setThumbMaker } from './state.js';
import { run, copy, adjPasses, lutPass, fxPasses } from './gl.js';
import { look } from './looks.js';
import { SHAPES } from './shapes.js';
import { drawFrame, drawBorder } from './frames.js';
import { bulle, dessineBulle, bulleMarge } from './bulles.js';
import { etat } from './anim.js';

/** Instant dessiné : null pour l'image fixe, sinon secondes depuis le début de l'animation. */
let clock = null;
export const setClock = t => { clock = t; };

/* ---------- géométrie ---------- */
export const layerM = l => new DOMMatrix().translate(l.x, l.y).rotate(l.rot).scale(l.fx ? -1 : 1, l.fy ? -1 : 1).translate(-l.w / 2, -l.h / 2);
export function slotRect(l, bw, bh) {
  const z = l.pz || 1, k = Math.max(l.w / bw, l.h / bh) * z, w = bw * k, h = bh * k;
  const mx = (w - l.w) / 2, my = (h - l.h) / 2;
  return { x: -mx + (l.px || 0) * mx, y: -my + (l.py || 0) * my, w, h };
}
/** Pixels de l'image du calque → document. */
export function bmpM(l) {
  const c = bmp(l.bmp), r = l.slot ? slotRect(l, c.width, c.height) : { x: 0, y: 0, w: l.w, h: l.h };
  return layerM(l).translate(r.x, r.y).scale(r.w / c.width, r.h / c.height);
}

/* ---------- traitement image (réglages, filtre, effets) ---------- */
const proc = new Map(); // clé calque+qualité → {key, src, c}
export const passesOf = l => [
  ...adjPasses(l.adj), ...(l.lut ? [lutPass(l.lut.id, look(l.lut.id).f, l.lut.a)] : []), ...(l.efx || []).flatMap(fxPasses),
];
/** Avec une zone active (l.zone), le calque retouché ne se voit que dans le masque ; ailleurs reste l'image d'avant. */
export function processed(l, full) {
  const z = l.zone, a = z && bmp(z.b), b = z && bmp(l.bmp); if (!a || !b || !bmp(z.m) || Math.abs(a.width / a.height / (b.width / b.height) - 1) > .01) return traite(l, full);
  const cur = traite(l, full), ref = traite({ id: l.id + 'Z', bmp: z.b, adj: z.adj, lut: z.lut, efx: z.efx }, full), m = full ? bmp(z.m) : proxy(z.m), id = l.id + (full ? 'zF' : 'zP'), key = JSON.stringify([z, l.adj, l.lut, l.efx, l._v, l.bmp]), e = proc.get(id);
  if (e && e.key === key && e.src === cur) return e.c;
  const pose = (c, im) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return x; }, c = mkCanvas(ref.width, ref.height), d = mkCanvas(ref.width, ref.height), x = pose(c, ref), y = pose(d, cur);
  x.globalCompositeOperation = 'destination-out'; x.drawImage(m, 0, 0, c.width, c.height); y.globalCompositeOperation = 'destination-in'; y.drawImage(m, 0, 0, c.width, c.height); x.globalCompositeOperation = 'lighter'; x.drawImage(d, 0, 0); x.globalCompositeOperation = 'source-over'; c._opaque = a._opaque && b._opaque;
  proc.delete(id); proc.set(id, { key, src: cur, c }); return c;
}
/** Même calque sans zone active, retouches posées dans l'image. */
export const cuit = l => { if (!l.zone) return l; const c = copy(processed(l, true)); c._opaque = bmp(l.bmp)._opaque; return { ...l, bmp: addBitmap(c, c._opaque), adj: null, lut: null, efx: null, zone: null }; };
function traite(l, full) {
  const src = full ? bmp(l.bmp) : proxy(l.bmp); if (!src) return null;
  if (!l.adj && !l.lut && !l.efx?.length) return src;
  const id = l.id + (full ? 'F' : 'P'), key = JSON.stringify([l.adj, l.lut, l.efx, l._v]), e = proc.get(id);
  if (e && e.key === key && e.src === src) return e.c;
  const ps = passesOf(l);
  if (!ps.length) return src;
  const c = copy(run(src, ps)); proc.delete(id); proc.set(id, { key, src, c });
  while (proc.size > 14) proc.delete(proc.keys().next().value);
  return c;
}

/* ---------- texte ---------- */
const meas = mkCanvas(1, 1).getContext('2d');
export const fontCss = (l, k = 1) => `${l.italic ? 'italic ' : ''}${l.weight || 400} ${l.size * k}px "${l.font}", sans-serif`;
const spacing = (x, v) => { if ('letterSpacing' in x) x.letterSpacing = v + 'px'; };
export function layoutText(l) {
  const x = meas; x.font = fontCss(l); const ls = (l.ls || 0) * l.size; spacing(x, 0);
  const txt = l.upper ? l.text.toLocaleUpperCase('fr') : l.text;
  const widthOf = s => x.measureText(s).width + ls * Math.max(0, [...s].length);
  const lines = [];
  for (const para of txt.split('\n')) {
    if (!l.wrap || l.curve) { lines.push(para); continue; }
    let cur = '';
    for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && widthOf(t) > l.wrap) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
  }
  const lh = l.size * (l.lh || 1.15), ws = lines.map(widthOf), pad = l.box ? l.size * (l.box.pad ?? .3) : l.size * .08;
  const tw = Math.max(l.size * .4, l.wrap && !l.curve ? l.wrap : 0, ...ws);
  if (l.curve) {
    const W = Math.max(...ws, 1), a = clamp(l.curve, -100, 100) / 100 * Math.PI * 1.9, R = W / Math.abs(a), H = lh * lines.length;
    const half = Math.min(Math.abs(a) / 2, Math.PI), out = R + H;
    const wide = 2 * out * (half > Math.PI / 2 ? 1 : Math.sin(half)), tall = out - (half >= Math.PI ? -out : (half > Math.PI / 2 ? out : R) * Math.cos(half));
    return { lines, ws, lh, pad, w: wide + pad * 2, h: Math.max(tall, H) + pad * 2, R, a };
  }
  const hh = lh * lines.length, b = l.bub && bulle(l.bub.id), px = b ? tw * (b.kx - 1) / 2 + l.size * .42 : pad, py = b ? hh * (b.ky - 1) / 2 + l.size * .32 : pad;
  return { lines, ws, lh, pad, px, py, w: tw + px * 2, h: hh + py * 2 };
}
export function fitText(l) { const t = layoutText(l); l.w = t.w; l.h = t.h; }
export function paintOf(x, f, w, h) {
  if (typeof f === 'string') return f;
  const a = (f.a || 0) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), R = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
  const g = x.createLinearGradient(w / 2 - dx * R, h / 2 - dy * R, w / 2 + dx * R, h / 2 + dy * R);
  f.s.forEach((c, i) => g.addColorStop(i / (f.s.length - 1), c)); return g;
}
const ombre2 = (a, b, k) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); }, ombre = (c, k) => ombre2(c, '#000000', k);
function drawText(x, l, k) {
  const t = layoutText(l); x.scale(k, k);
  if (l.bub && !l._nu) dessineBulle(x, l);
  if (l.box && !l._nu) { x.fillStyle = paintOf(x, l.box.c, l.w, l.h); x.beginPath(); x.roundRect(0, 0, l.w, l.h, Math.min(l.w, l.h) / 2 * (l.box.r ?? .2)); x.fill(); }
  x.font = fontCss(l); x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  const m = x.measureText('Hg'), asc = m.fontBoundingBoxAscent || l.size * .8, desc = m.fontBoundingBoxDescent || l.size * .2, ls = (l.ls || 0) * l.size;
  const fill = paintOf(x, l.fill, l.w, l.h);
  const passes = []; const seen = t.lines.map(s => [...s].length), cut = (s, i) => { if (l._n == null) return s; const n = l._n - seen.slice(0, i).reduce((a, b) => a + b, 0); return n <= 0 ? '' : [...s].slice(0, n).join(''); };
  const R = l.relief; if (R?.d) {
    // Relief : le texte est répété du fond vers l'avant, de plus en plus près de sa place.
    const D = R.d * l.size, n = clamp(Math.ceil(D * k / 1.2), 2, 140), an = (R.a ?? 45) * Math.PI / 180, clair = R.c || '#7a0f3c', sombre = ombre(clair, .55);
    for (let i = n; i > 0; i--) passes.push([l.hollow || l.stroke?.w ? 'strokeText' : 'fillText', ombre2(sombre, clair, 1 - i / n), Math.cos(an) * D * i / n, Math.sin(an) * D * i / n, 1 - (R.p || 0) * i / n]);
  }
  if (l.stroke?.w) passes.push(['strokeText', l.stroke.c]);
  if (!l.hollow) passes.push(['fillText', fill]);
  for (const [fn, col, dx, dy, z] of passes) {
    x.save(); if (z) { x.translate(l.w / 2 + dx, l.h / 2 + dy); x.scale(z, z); x.translate(-l.w / 2, -l.h / 2); }
    if (fn === 'strokeText') { x.strokeStyle = col; x.lineWidth = l.stroke.w * l.size * (l.hollow ? .5 : 1); } else x.fillStyle = col;
    t.lines.forEach((s0, i) => {
      const s = cut(s0, i); if (!s && s0) return;
      if (t.R) {
        const up = t.a > 0, base = up ? t.R + (t.lines.length - 1 - i) * t.lh + desc : t.R + i * t.lh + asc;
        const cx = l.w / 2, cy = up ? t.pad + t.R + t.lh * t.lines.length : l.h - t.pad - t.R - t.lh * t.lines.length;
        let pos = -t.ws[i] / 2; spacing(x, 0);
        for (const ch of s) {
          const w = x.measureText(ch).width + ls, an = (pos + w / 2) / t.R; pos += w;
          x.save(); x.translate(cx, cy); x.rotate(up ? an : -an); x.translate(0, up ? -base : base); x[fn](ch, -(w - ls) / 2, 0); x.restore();
        }
        return;
      }
      const free = l.w - t.px * 2 - t.ws[i], ax = l.align === 'left' ? 0 : l.align === 'right' ? free : free / 2;
      const y = t.py + i * t.lh + (t.lh - asc - desc) / 2 + asc;
      if ('letterSpacing' in x || !ls) { spacing(x, ls); x[fn](s, t.px + ax, y); spacing(x, 0); }
      else { let p = t.px + ax; for (const ch of s) { x[fn](ch, p, y); p += x.measureText(ch).width + ls; } }
    }); x.restore();
  }
  // Biseau : un reflet en haut des lettres, une ombre en bas.
  if (R?.b && !l.hollow) { const o = mkCanvas(x.canvas.width, x.canvas.height), y = o.getContext('2d'), T = x.getTransform(), e = l.size * .022 * R.b; for (const [col, s] of [['#ffffff', 1], ['#000000', -1]]) { const m = mkCanvas(o.width, o.height), z = m.getContext('2d'), nu = { ...l, relief: null, stroke: null, _nu: true, fill: '#000000' }; z.setTransform(T); z.scale(1 / k, 1 / k); drawText(z, nu, k); z.setTransform(1, 0, 0, 1, 0, 0); const c = copy(m); z.globalCompositeOperation = 'destination-out'; z.drawImage(c, e * k * s * .7, e * k * s); z.globalCompositeOperation = 'source-in'; z.fillStyle = col; z.fillRect(0, 0, o.width, o.height); y.globalAlpha = s > 0 ? .6 : .32; y.drawImage(m, 0, 0); } x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(o, 0, 0); x.restore(); }
}

/* ---------- formes ---------- */
const pathCache = new Map();
export function shapePath(id, w, h, l) {
  const s = SHAPES[id]; if (!s) return new Path2D();
  if (s.f) return s.f(w, h, l);
  let p = pathCache.get(id); if (!p) pathCache.set(id, p = new Path2D(s.d));
  const o = new Path2D(); o.addPath(p, new DOMMatrix().scale(w / (s.vb || 100), h / (s.vb || 100))); return o;
}
function drawShape(x, l, k) {
  x.scale(k, k); const p = shapePath(l.shape, l.w, l.h, l), open = SHAPES[l.shape]?.open;
  if (l.fill && !open) { x.fillStyle = paintOf(x, l.fill, l.w, l.h); x.fill(p, SHAPES[l.shape]?.rule || 'nonzero'); }
  if (l.stroke?.w || open) {
    x.strokeStyle = open ? paintOf(x, l.fill || '#111214', l.w, l.h) : l.stroke.c; x.lineWidth = (l.stroke?.w || .04) * Math.min(l.w, l.h) * (open ? 1 : 1);
    x.lineJoin = 'round'; x.lineCap = 'round'; if (l.dash) x.setLineDash([x.lineWidth * 2.2, x.lineWidth * 2]); x.stroke(p);
  }
}

/* ---------- un calque → un canvas ---------- */
const cache = new Map();
const quant = s => Math.pow(2, Math.ceil(Math.log2(s) * 2) / 2);
function contentOf(l, s, full) {
  const c = mkCanvas(Math.ceil(l.w * s), Math.ceil(l.h * s)), x = c.getContext('2d'), kx = c.width / l.w, ky = c.height / l.h;
  x.imageSmoothingQuality = 'high';
  if (l.type === 'image') {
    const im = processed(l, full);
    if (!im) return null;
    const r = l.slot ? slotRect(l, im.width, im.height) : { x: 0, y: 0, w: l.w, h: l.h };
    x.save();
    if (l.crop || l.rad) { const p = l.crop ? shapePath(l.crop, c.width, c.height) : new Path2D(); if (!l.crop) p.roundRect(0, 0, c.width, c.height, Math.min(c.width, c.height) / 2 * l.rad); x.clip(p); }
    x.drawImage(im, r.x * kx, r.y * ky, r.w * kx, r.h * ky);
    x.restore();
    if (l.mask && bmp(l.mask)) { x.globalCompositeOperation = 'destination-in'; x.drawImage(full ? bmp(l.mask) : proxy(l.mask), r.x * kx, r.y * ky, r.w * kx, r.h * ky); x.globalCompositeOperation = 'source-over'; }
  } else if (l.type === 'text') drawText(x, l, s);
  else if (l.type === 'shape') drawShape(x, l, s);
  return c;
}
const padOf = l => (l.outline?.w || 0) * Math.min(l.w, l.h) + (l.type !== 'image' ? Math.max((l.stroke?.w || 0) * (l.size || Math.min(l.w, l.h)), 0) + (l.size || 0) * .35 + (l.bub ? bulleMarge(l) : 0) + (l.relief?.d || 0) * (l.size || 0) : 0);
function tint(c, col) { const x = c.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; return c; }

export function renderLayer(l, s, full) {
  const src = l.bmp ? bmp(l.bmp) : null;
  // Inutile de dépasser la définition de l'image d'origine.
  if (l.type === 'image' && src && !l.slot && !l.crop && !l.rad) s = Math.min(s, Math.max(src.width / l.w, src.height / l.h, .02));
  s = Math.min(s, 4096 / Math.max(l.w, l.h));
  const q = full === 'export' ? s : Math.min(quant(s), 4096 / Math.max(l.w, l.h)), f = !!full && full !== 'proxy';
  const { x: _x, y: _y, rot, fx, fy, op, blend, hidden, locked, name, id, anim: _a, ...vis } = l;
  if (l.type !== 'image' || !l.slot) { /* la taille fait partie de la clé via q */ }
  const key = JSON.stringify([vis, q, f, fontsReady]);
  const e = cache.get(id + f); if (e?.key === key && e.src === src) { cache.delete(id + f); cache.set(id + f, e); return e.out; }
  const pad = Math.ceil(padOf(l) * q);
  let c;
  if (l.type !== 'image' && pad) {
    c = mkCanvas(Math.ceil(l.w * q) + pad * 2, Math.ceil(l.h * q) + pad * 2); const x = c.getContext('2d'); x.translate(pad, pad);
    if (l.type === 'text') drawText(x, l, q); else drawShape(x, l, q);
  } else { c = contentOf(l, q, f); if (c && pad) { const o = mkCanvas(c.width + pad * 2, c.height + pad * 2); o.getContext('2d').drawImage(c, pad, pad); c = o; } }
  if (!c) return null;
  if (l.outline?.w) {
    const o = mkCanvas(c.width, c.height), x = o.getContext('2d'), sil = tint(copy(c), l.outline.c), R = l.outline.w * Math.min(l.w, l.h) * q;
    for (const [rr, n] of [[R, 40], [R * .55, 20]]) for (let i = 0; i < n; i++) x.drawImage(sil, Math.cos(i / n * 6.2832) * rr, Math.sin(i / n * 6.2832) * rr);
    x.drawImage(c, 0, 0); c = o;
  }
  const out = { c, pad: pad / q, s: q, sil: null };
  cache.set(id + f, { key, src, out }); while (cache.size > 60) cache.delete(cache.keys().next().value);
  return out;
}
export let fontsReady = 0;
export const bumpFonts = () => { fontsReady++; };

const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/** Case à remplir : visible à l'écran, absente de l'export. */
function emptySlot(x, l, k) {
  x.save(); x.translate(l.x, l.y); x.rotate(l.rot * Math.PI / 180); x.translate(-l.w / 2, -l.h / 2);
  let p; if (l.crop) p = shapePath(l.crop, l.w, l.h); else { p = new Path2D(); p.roundRect(0, 0, l.w, l.h, Math.min(l.w, l.h) / 2 * (l.rad || 0)); }
  x.fillStyle = cssv('--slot'); x.fill(p);
  const r = Math.min(20 / k * (devicePixelRatio || 1), l.w * .22, l.h * .22); x.translate(l.w / 2, l.h / 2); x.fillStyle = cssv('--paper'); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.strokeStyle = cssv('--ink'); x.lineWidth = r * .1; x.lineCap = 'round'; x.beginPath(); x.moveTo(-r * .4, 0); x.lineTo(r * .4, 0); x.moveTo(0, -r * .4); x.lineTo(0, r * .4); x.stroke(); x.restore();
}
/** Dessine un calque dans x, dont l'unité est le pixel du document (échelle k). */
export function drawLayer(x, l, k, full, d) {
  if (l.hidden) return;
  if (l.slot && !l.bmp) { if (full !== 'export') emptySlot(x, l, k); return; }
  const a = clock != null && d ? etat(l, clock, d) : null; if (a) { if (a.o <= 0) return; if (a.n != null) l = { ...l, _n: a.n }; }
  const r = renderLayer(l, k, full), op = l.op * (a ? Math.min(1, a.o) : 1); if (!r) return;
  x.save();
  x.globalAlpha = op; x.globalCompositeOperation = l.blend || 'source-over';
  x.translate(l.x, l.y);
  if (a) {
    // Dans une case, le mouvement reste à l'intérieur de la case.
    if (l.slot) { const R = l.rot * Math.PI / 180; x.rotate(R); x.translate(-l.w / 2, -l.h / 2); let p; if (l.crop) p = shapePath(l.crop, l.w, l.h); else { p = new Path2D(); p.roundRect(0, 0, l.w, l.h, Math.min(l.w, l.h) / 2 * (l.rad || 0)); } x.clip(p); x.translate(l.w / 2, l.h / 2); x.rotate(-R); }
    x.translate(a.dx, a.dy); x.rotate(a.r * Math.PI / 180); x.scale(a.s, a.s);
  }
  x.rotate(l.rot * Math.PI / 180); x.scale(l.fx ? -1 : 1, l.fy ? -1 : 1);
  x.imageSmoothingQuality = 'high';
  const sh = l.shadow, W = l.w + r.pad * 2, H = l.h + r.pad * 2;
  if (sh?.o) {
    // Ombre peinte à part : l'opacité et la fusion du calque restent justes.
    const u = Math.min(l.w, l.h), b = sh.b * u * r.s, dx = sh.x * u, dy = sh.y * u, mg = Math.ceil(b * 2.2);
    if (!r.sil || r.sil.k !== b + sh.c) {
      const o = mkCanvas(r.c.width + mg * 2, r.c.height + mg * 2), y = o.getContext('2d');
      if (b > .5) { y.shadowColor = sh.c; y.shadowBlur = b * 2; y.shadowOffsetX = o.width * 2; y.drawImage(r.c, mg - o.width * 2, mg); }
      else { y.drawImage(r.c, mg, mg); tint(o, sh.c); }
      r.sil = { k: b + sh.c, o, mg };
    }
    const m = r.sil.mg / r.s; x.save(); x.globalAlpha = op * sh.o;
    const an = -l.rot * Math.PI / 180, sx = (l.fx ? -1 : 1), sy = (l.fy ? -1 : 1);
    x.translate((dx * Math.cos(an) - dy * Math.sin(an)) * sx, (dx * Math.sin(an) + dy * Math.cos(an)) * sy);
    x.drawImage(r.sil.o, -W / 2 - m, -H / 2 - m, W + m * 2, H + m * 2); x.restore();
  }
  x.drawImage(r.c, -W / 2, -H / 2, W, H);
  x.restore();
}
let blurKey, blurC;
export function drawBg(x, d) {
  const b = d.bg || {};
  if (b.type === 'color') { x.fillStyle = b.c; x.fillRect(0, 0, d.w, d.h); }
  else if (b.type === 'grad') { x.fillStyle = paintOf(x, b.g, d.w, d.h); x.fillRect(0, 0, d.w, d.h); }
  else if (b.type === 'image' && bmp(b.bmp)) {
    let c = proxy(b.bmp);
    if (b.blur) { const k = b.bmp + b.blur; if (blurKey !== k) { const s = resized(c, 640); blurC = copy(run(s, fxPasses({ id: 'blur', p: { a: b.blur } }), s.width, s.height)); blurKey = k; } c = blurC; }
    else c = bmp(b.bmp);
    const k = Math.max(d.w / c.width, d.h / c.height); x.imageSmoothingQuality = 'high'; x.drawImage(c, (d.w - c.width * k) / 2, (d.h - c.height * k) / 2, c.width * k, c.height * k);
  }
}
export function compose(x, d, k, full, skip) {
  drawBg(x, d);
  for (const l of d.layers) if (l.id !== skip) drawLayer(x, l, k, full, d);
  if (d.border) drawBorder(x, d);
  if (d.frame) drawFrame(x, d, k);
}
export function renderDoc(d, scale = 1, { full = 'export', matte } = {}) {
  const c = mkCanvas(d.w * scale, d.h * scale), x = c.getContext('2d');
  if (matte) { x.fillStyle = matte; x.fillRect(0, 0, c.width, c.height); }
  // La composition se fait à part pour que les fusions n'interagissent pas avec le fond d'export.
  const o = matte ? mkCanvas(c.width, c.height) : c, y = matte ? o.getContext('2d') : x;
  y.setTransform(c.width / d.w, 0, 0, c.height / d.h, 0, 0); compose(y, d, scale, full);
  if (matte) x.drawImage(o, 0, 0);
  return c;
}
setThumbMaker(d => renderDoc(d, Math.min(1, 480 / Math.max(d.w, d.h)), { full: 'proxy' }));

/** Opacité du calque sous un point du document. */
const one = mkCanvas(1, 1), onex = one.getContext('2d', { willReadFrequently: true });
export function hitAlpha(l, p) {
  const m = layerM(l).inverse(), q = m.transformPoint(new DOMPoint(p.x, p.y)), pad = padOf(l);
  if (q.x < -pad || q.y < -pad || q.x > l.w + pad || q.y > l.h + pad) return false;
  if (l.type === 'text' || l.slot) return true;
  const r = renderLayer(l, Math.min(1, 600 / Math.max(l.w, l.h)), false); if (!r) return true;
  const rad = 6; one.width = 1; onex.drawImage(r.c, (q.x + r.pad) * r.s - rad, (q.y + r.pad) * r.s - rad, rad * 2, rad * 2, 0, 0, 1, 1);
  return onex.getImageData(0, 0, 1, 1).data[3] > 8;
}
export const dropCaches = () => { cache.clear(); proc.clear(); };

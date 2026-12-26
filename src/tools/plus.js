// Animer, anonymiser, style copié, palette, QR code, photo d'identité.
import { def, startTool, endTool, refresh, kind } from '../editor.js';
import { ed, bmp, proxy, addBitmap, mkCanvas, resized, newLayer, commit, clone, clamp, selected, target, baseLayer, layer, emit, listProjects, fileToCanvas, addLayer, select } from '../state.js';
import { h, icon, round, rail, dial, seg, pill, colors, toast, reveal, pickFiles, setPalette, palettes, btn } from '../ui.js';
import { bmpM, passesOf, renderDoc, fitText } from '../render.js';
import { render, setMoving, toDoc, toScreen } from '../stage.js';
import { ANIMS, duree, DUREE } from '../anim.js';
import { run, copy } from '../gl.js';
import { FX } from '../effects.js';
import { look } from '../looks.js';
import { card, lazy, thumbSrc } from './photo.js';
import { rasterSvg, svgUrl, paquetSticker } from './objects.js';
import { calme, anime } from '../mouv.js';
import { qr } from '../qr.js';
import * as ai from '../ai.js';

const D = () => ed.doc, frame = (x, m, f) => { x.save(); x.transform(m.a, m.b, m.c, m.d, m.e, m.f); f(); x.restore(); };

/* ---------- animer ---------- */
def({ id: 'anime', label: 'Animer', icon: 'ph:film-strip', dot: () => { const s = selected(); return s ? !!s.anim : !!ed.doc?.layers.some(l => l.anim); }, open(sel) {
  const list = () => D().layers.filter(l => !l.hidden && (l.type !== 'image' || l.bmp)); if (!list().length) return toast('Ajoute d’abord une photo, un texte ou un sticker.');
  let id = (sel && list().includes(sel) ? sel : list().find(l => !l.base && !l.slot) || list()[0]).id, t0 = performance.now(), pause = calme() ? 0 : null, raf = 0; const L = () => layer(id), nom = l => l.type === 'text' ? l.text.split('\n')[0].slice(0, 18) || 'Texte' : l.base ? 'Photo' : kind(l);
  const stage = { time: () => (pause ?? (performance.now() - t0) / 1000) % duree(D()), draw() {}, tap(p, l) { if (l && l.id !== id && list().includes(l)) { id = l.id; peint(); } else joue(pause != null); } }; let peint;
  const boucle = () => { if (ed.tool !== stage) return; if (pause == null) render(); raf = requestAnimationFrame(boucle); }, debut = () => { t0 = performance.now(); if (pause != null) pause = Math.min(.9 * duree(D()), 1.2); render(); };
  const joue = v => { if (v) { t0 = performance.now() - (pause || 0) * 1000; pause = null; } else pause = stage.time(); pb.replaceChildren(icon(pause == null ? 'ph:pause' : 'ph:play'), pause == null ? 'Pause' : 'Lire'); render(); };
  const pb = pill(pause == null ? 'Pause' : 'Lire', () => joue(pause != null), { icon: pause == null ? 'ph:pause' : 'ph:play' });
  startTool({ title: 'Animer', compare: false, stage, body(el) {
    const qui = rail([], 'pills'), choix = h('.pzone'), ctl = h('.pzone'), tot = dial({ label: 'Durée totale', min: 1, max: 8, step: .5, def: DUREE, value: duree(D()), unit: ' s', oninput: v => { D().mv = { d: v }; ctls(); } });
    const mk = o => ({ id: o.id, v: 1, a: 1, dl: 0, ...(L().anim && ANIMS.find(a => a.id === L().anim.id)?.in != null && o.in != null ? { dl: L().anim.dl, out: L().anim.out } : {}) });
    const ctls = () => {
      const A = L().anim, o = A && ANIMS.find(a => a.id === A.id), s = (lb, k, min, max, def, f, unit, step = 1) => dial({ label: lb, min, max, def, step, value: f ? A[k] * 100 : A[k], unit, oninput: v => { L().anim = { ...L().anim, [k]: f ? v / 100 : v }; } }); ctl.replaceChildren(); if (!A) return;
      const ds = o.loop ? [o.id !== 'zoom' && s('Vitesse', 'v', 25, 300, 100, 1, ' %'), !['spin', 'blink'].includes(o.id) && s('Amplitude', 'a', 20, 250, 100, 1, ' %')] : [s('Départ', 'dl', 0, Math.max(.5, duree(D()) - .5), 0, 0, ' s', .1), s('Vitesse', 'v', 25, 300, 100, 1, ' %')];
      const vrais = ds.filter(Boolean); ctl.append(h('.dials', { class: vrais.length > 1 ? 'two' : '' }, vrais)); if (o.in != null) ctl.append(h('.row.center', {}, pill('S’efface à la fin', e => { const on = !L().anim.out; L().anim = { ...L().anim, out: on }; e.currentTarget.setAttribute('aria-pressed', String(on)); }, { on: !!A.out })));
    };
    const paint = peint = () => {
      qui.replaceChildren(...list().slice().reverse().map(l => pill(nom(l), () => { id = l.id; paint(); }, { on: l.id === id, icon: l.anim ? 'ph:film-strip' : null }))); qui.hidden = list().length < 2;
      const bs = [null, ...ANIMS.filter(a => !a.text || L().type === 'text')].map(a => { const b = round(a ? a.n : 'Aucune', a ? a.i : 'ph:prohibit', () => { L().anim = a ? mk(a) : null; debut(); paint(); }, { on: (L().anim?.id || null) === (a?.id || null) }); return b; }), old = choix.querySelector('.rail'), x = old?.scrollLeft || 0, r = rail(bs, 'opts'); choix.replaceChildren(r); r.scrollLeft = x; ctls();
      requestAnimationFrame(() => { reveal(qui.querySelector('[aria-pressed=true]')); if (!old) reveal(bs.find(b => b.classList.contains('on'))); });
    };
    el.append(qui, choix, ctl, tot, h('.row.center.wrap', {}, pb, pill('Tout animer', () => { let n = 0; for (const l of list()) l.anim = l.base || l.slot ? { id: 'zoom', v: 1, a: 1, dl: 0 } : { id: l.type === 'text' ? 'up' : 'pop', v: 1, a: 1, dl: Math.min(duree(D()) * .5, .2 + .3 * n++) }; debut(); paint(); }, { icon: 'ph:magic-wand' }))); paint();
    setMoving(true); boucle();
  }, done(ok) { cancelAnimationFrame(raf); setMoving(false); if (ok && D().layers.some(l => l.anim)) toast('Exporter propose maintenant GIF et vidéo.'); } });
} });

/* ---------- anonymiser ---------- */
const CACHES = ['smiling-face-with-sunglasses', 'grinning-face', 'face-with-tears-of-joy', 'smiling-face-with-heart-eyes', 'ghost', 'robot', 'alien', 'clown-face', 'cowboy-hat-face', 'skull', 'monkey-face', 'see-no-evil-monkey'];
/** Cache des zones pour de bon : le résultat ne contient plus les pixels d'origine. Zones en fractions (tailles / largeur). */
export function censure(im, zones, o) {
  const c = mkCanvas(im.width, im.height), x = c.getContext('2d'), W = im.width, H = im.height; x.drawImage(im, 0, 0); c._opaque = im._opaque;
  const trace = (z, k = 1) => { x.translate(z.x * W, z.y * H); x.rotate(z.r || 0); x.beginPath(); const w = z.w * W * k, h = z.h * W * k; if (z.rect) x.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * .08); else x.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); };
  for (const z of zones) {
    const R = Math.hypot(z.w, z.h) * W / 2 + 2, X = Math.max(0, z.x * W - R), Y = Math.max(0, z.y * H - R), w = Math.min(W, z.x * W + R) - X, h = Math.min(H, z.y * H + R) - Y; if (w < 1 || h < 1) continue;
    x.save(); trace(z); x.setTransform(1, 0, 0, 1, 0, 0); x.clip();
    if (o.mode === 'noir') { x.fillStyle = '#111214'; x.fillRect(X, Y, w, h); }
    else {
      const pav = o.mode === 'sticker' ? 5 : Math.round(16 - 11 * o.force), part = mkCanvas(w, h); part.getContext('2d').drawImage(im, X, Y, w, h, 0, 0, part.width, part.height); let s = resized(part, Math.max(2, pav * 1.4));
      if (o.mode === 'flou') { while (s.width * 2 < w) { const n = mkCanvas(s.width * 2, s.height * 2), q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, n.width, n.height); s = n; } x.imageSmoothingQuality = 'high'; } else x.imageSmoothingEnabled = false;
      x.drawImage(s, X, Y, w, h);
    }
    x.restore();
    if (o.mode === 'sticker' && o.sticker) { const t = Math.max(z.w, z.h) * W * 1.12; x.save(); x.imageSmoothingQuality = 'high'; x.translate(z.x * W, z.y * H); x.rotate(z.r || 0); x.drawImage(o.sticker, -t / 2, -t / 2, t, t); x.restore(); }
  }
  return c;
}
def({ id: 'anon', label: 'Anonymiser', icon: 'ph:detective', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp), small = proxy(l0.bmp); let zones = []; try { zones = await ai.faceBoxes(src); } catch (e) { console.error(e); toast('Le repérage des visages n’a pas pu démarrer : trace les zones à la main.'); }
  if (!layer(l0.id)) return; const st = { mode: 'flou', force: .6, sticker: null }, L = () => layer(l0.id), nb = zones.length; let out, g = null, tip; if (!nb) toast('Aucun visage trouvé : trace les zones à la main.');
  const upd = () => { out = zones.length ? censure(small, zones, st) : null; if (tip) tip.textContent = zones.length ? `${zones.length} zone${zones.length > 1 ? 's' : ''} cachée${zones.length > 1 ? 's' : ''}. Vérifie qu’il n’en manque pas : trace un cadre pour en ajouter une, touche une zone pour l’enlever.` : 'Trace un cadre sur ce que tu veux cacher.'; render(); };
  const loc = p => { const q = bmpM(L()).inverse().transformPoint(new DOMPoint(p.x, p.y)); return { x: q.x / src.width, y: q.y / src.height }; }, A = src.height / src.width;
  const sous = q => zones.findLast(z => { const dx = q.x - z.x, dy = (q.y - z.y) * A, c = Math.cos(-(z.r || 0)), s = Math.sin(-(z.r || 0)), a = (dx * c - dy * s) / z.w * 2, b = (dx * s + dy * c) / z.h * 2; return z.rect ? Math.abs(a) < 1 && Math.abs(b) < 1 : a * a + b * b < 1; });
  const stage = { cursor: 'crosshair',
    down(p) { const q = loc(p); g = { q, z: sous(q), sx: p.sx, sy: p.sy, bouge: false }; if (g.z) g.o = { ...g.z }; },
    move(p) { if (!g || !g.bouge && Math.hypot(p.sx - g.sx, p.sy - g.sy) < 7) return; g.bouge = true; const q = loc(p); if (g.z) { g.z.x = g.o.x + q.x - g.q.x; g.z.y = g.o.y + q.y - g.q.y; upd(); } else { const a = { x: clamp(q.x, 0, 1), y: clamp(q.y, 0, 1) }, b = { x: clamp(g.q.x, 0, 1), y: clamp(g.q.y, 0, 1) }; g.n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) * A, r: 0, rect: true }; render(); } },
    up(p, non) { if (!g) return; if (!non) { if (g.n && g.n.w > .008 && g.n.h > .008) zones.push(g.n); else if (!g.bouge && g.z) zones.splice(zones.indexOf(g.z), 1); } else if (g.z) Object.assign(g.z, g.o); g = null; upd(); },
    paint(x) { if (out && !stage.compare) frame(x, bmpM(L()), () => x.drawImage(out, 0, 0, src.width, src.height)); },
    draw(x) { if (stage.compare) return; const m = bmpM(L()); for (const z of g?.n ? [...zones, g.n] : zones) { const P = (a, b) => { const c = Math.cos(z.r || 0), s = Math.sin(z.r || 0), W = src.width, X = a * z.w / 2 * W, Y = b * z.h / 2 * W; return toScreen(m.transformPoint(new DOMPoint(z.x * W + X * c - Y * s, z.y * src.height + X * s + Y * c))); }; x.beginPath(); if (z.rect) for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = P(...c); x.lineTo(q.x, q.y); } else for (let i = 0; i < 40; i++) { const q = P(Math.cos(i / 40 * 6.2832), Math.sin(i / 40 * 6.2832)); x.lineTo(q.x, q.y); } x.closePath(); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.35)'; x.stroke(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); } } };
  startTool({ title: nb ? `Anonymiser · ${nb} visage${nb > 1 ? 's' : ''}` : 'Anonymiser', stage, body(el) {
    const z = h('.pzone'), force = dial({ label: 'Force', min: 0, max: 100, def: 60, value: 60, unit: ' %', oninput: v => { st.force = v / 100; upd(); } });
    const stk = rail([], 'opts'); let pret = false; const prends = async (b, body) => { st.sticker = await rasterSvg(body); [...stk.children].forEach(c => c.classList.toggle('on', c === b)); upd(); };
    const charge = async () => { if (pret) return; pret = true; try { const p = await paquetSticker(0), ks = CACHES.filter(k => p[k]); stk.append(...ks.map(k => { const b = h('button.gitem.mini-s', { type: 'button', 'aria-label': 'Sticker ' + k.replace(/-/g, ' '), onclick: () => prends(b, p[k]) }, h('img', { src: svgUrl(p[k]), alt: '' })); return b; })); prends(stk.firstChild, p[ks[0]]); } catch (e) { console.error(e); pret = false; toast('Les stickers ne sont pas encore téléchargés : reconnecte-toi une fois.'); } };
    const show = m => { st.mode = m; z.replaceChildren(...(m === 'flou' || m === 'pixel' ? [force] : m === 'sticker' ? [stk] : [])); if (m === 'sticker') charge(); upd(); };
    tip = h('p.hint', {}); el.append(h('.row.center', {}, seg([{ id: 'flou', label: 'Flou' }, { id: 'pixel', label: 'Pixels' }, { id: 'sticker', label: 'Sticker' }, { id: 'noir', label: 'Noir' }], 'flou', show)), z, tip); show('flou');
  }, apply() {
    if (!zones.length) return; const c = censure(src, zones, st), old = L().bmp, id = addBitmap(c, src._opaque);
    // Toutes les copies de la photo sont remplacées, fond flouté compris.
    for (const l of D().layers) if (l.bmp === old) l.bmp = id; if (D().bg?.bmp === old) D().bg = { ...D().bg, bmp: id };
  } });
} });

/* ---------- style copié ---------- */
const plein = s => !!(s && (s.adj && Object.keys(s.adj).length || s.lut || s.efx?.length));
export const styleDe = l => clone({ adj: l.adj || null, lut: l.lut || null, efx: l.efx?.length ? l.efx : null });
export const styleCopie = () => { try { const s = JSON.parse(localStorage.styleCopie || 'null'); return plein(s) ? s : null; } catch { return null; } };
export const resume = s => [s.lut && 'filtre ' + (look(s.lut.id)?.n || ''), s.adj && 'réglages', s.efx?.length && s.efx.map(e => FX.find(f => f.id === e.id)?.n).filter(Boolean).join(' + ')].filter(Boolean).join(', ');
/** Styles à reprendre : celui qu'on a copié, puis ceux des projets enregistrés. */
export async function stylesDispo(sauf) {
  const out = [], vus = new Set(), add = (n, s) => { const k = JSON.stringify(s); if (plein(s) && !vus.has(k)) { vus.add(k); out.push({ n, s }); } }; const c = styleCopie(); if (c) add('Copié', c);
  try { for (const p of await listProjects()) if (p.id !== sauf) { const l = p.doc.layers.find(l => l.type === 'image' && l.bmp && plein(l)); if (l) add(p.name, styleDe(l)); if (out.length > 20) break; } } catch (e) { console.error(e); } return out;
}
export const copieStyle = l => { const s = styleDe(l); if (!plein(s)) return toast('Cette photo n’a ni réglage, ni filtre, ni effet à copier.'); localStorage.styleCopie = JSON.stringify(s); toast('Style copié : ' + resume(s) + '.'); return true; };
def({ id: 'style', label: 'Style', icon: 'ph:paint-roller', async open(sel) {
  const cibles = sel?.bmp ? [sel] : D().collage ? D().layers.filter(l => l.slot && l.bmp) : [target()].filter(Boolean); if (!cibles.length) return toast('Ajoute d’abord une photo.');
  const ids = cibles.map(l => l.id), av = clone(cibles), src = thumbSrc(cibles[0]), prend = { adj: true, lut: true, efx: true }; let cur = null, stop, dispo = await stylesDispo(D().id); if (!D()) return;
  const pose = () => { av.forEach(a => { const l = layer(a.id); for (const k of ['adj', 'lut', 'efx']) l[k] = cur && prend[k] ? clone(cur[k]) : clone(a[k] || null); }); refresh(); };
  startTool({ title: 'Style', done: () => stop?.(), body(el) {
    const box = h('.pzone'), info = h('p.hint'), quoi = h('.row.center.wrap', {}, [['lut', 'Filtre'], ['adj', 'Réglages'], ['efx', 'Effets']].map(([k, n]) => { const b = pill(n, () => { prend[k] = !prend[k]; b.setAttribute('aria-pressed', String(prend[k])); pose(); }, { on: true }); return b; }));
    const paint = () => {
      stop?.(); const jobs = [], cs = [], mark = () => cs.forEach(([s, c]) => { c.classList.toggle('on', s === cur); c.setAttribute('aria-pressed', s === cur); }), add = (n, s) => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.drawImage(src, 0, 0); if (s) jobs.push(() => { const g = mkCanvas(264, 264); g.getContext('2d').drawImage(src, 0, 0, 264, 264); const r = run(g, passesOf(s)); x.clearRect(0, 0, 132, 132); x.drawImage(r, 0, 0, 132, 132); }); const k = card(n, c, () => { cur = s; quoi.hidden = !s; [...quoi.children].forEach((b, i) => { const k = ['lut', 'adj', 'efx'][i]; b.hidden = !s?.[k]?.length && !(k !== 'efx' && s?.[k]); }); if (s && [...quoi.children].filter(b => !b.hidden).length < 2) quoi.hidden = true; info.textContent = s ? resume(s)[0].toUpperCase() + resume(s).slice(1) + '.' : 'Choisis le style à reprendre.'; mark(); reveal(k); pose(); }); cs.push([s, k]); };
      add('Actuel', null); dispo.forEach(d => add(d.n, d.s)); box.replaceChildren(rail(cs.map(c => c[1]), 'cards')); mark(); stop = lazy(jobs);
      info.textContent = dispo.length ? 'Choisis le style à reprendre.' : 'Aucun style pour l’instant : règle une photo, copie son style, puis colle-le ici ou dans un autre projet.';
    };
    quoi.hidden = true; el.append(box, info, quoi, h('.row.center', {}, pill('Copier le style de cette photo', async () => { if (copieStyle(layer(ids[0]))) { dispo = await stylesDispo(D().id); paint(); } }, { icon: 'ph:copy' }))); paint();
  } });
} });

/* ---------- palette ---------- */
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const lab = (r, g, b) => { r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const lum = c => { const [r, g, b] = rgb(c).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
/** n couleurs marquantes : k-moyennes dans OKLab, départ sur les couleurs les plus éloignées. */
export function extrait(cv, n = 6) {
  const c = resized(cv, 90), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, P = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const o = [d[i], d[i + 1], d[i + 2]]; P.push([lab(...o), o]); } if (!P.length) return [];
  const D2 = (a, b) => (a[0] - b[0]) ** 2 + ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) * 3.2, moy = [0, 1, 2].map(k => P.reduce((s, p) => s + p[0][k], 0) / P.length); let C = [P.reduce((a, p) => D2(p[0], moy) < D2(a[0], moy) ? p : a)[0]];
  while (C.length < n + 2) { let best = null, bd = -1; for (let i = 0; i < P.length; i += 3) { const m = Math.min(...C.map(q => D2(q, P[i][0]))); if (m > bd) { bd = m; best = P[i][0]; } } if (bd < 1e-4) break; C.push(best); }
  let G; for (let t = 0; t < 9; t++) { G = C.map(() => ({ n: 0, l: [0, 0, 0], c: [0, 0, 0] })); for (const p of P) { let j = 0, bd = 9; C.forEach((q, i) => { const e = D2(q, p[0]); if (e < bd) { bd = e; j = i; } }); const g = G[j]; g.n++; for (let k = 0; k < 3; k++) { g.l[k] += p[0][k]; g.c[k] += p[1][k]; } } C = C.map((q, i) => G[i].n ? G[i].l.map(v => v / G[i].n) : q); }
  const out = []; G.map((g, i) => ({ l: C[i], c: g.n && g.c.map(v => v / g.n), p: g.n / P.length })).filter(g => g.p > .004).sort((a, b) => b.p * (1 + 6 * Math.hypot(b.l[1], b.l[2])) - a.p * (1 + 6 * Math.hypot(a.l[1], a.l[2]))).forEach(g => { if (out.length < n && out.every(o => D2(o.l, g.l) > .004)) out.push(g); }); return out.sort((a, b) => b.l[0] - a.l[0]).map(g => hex(g.c));
}
def({ id: 'palette', label: 'Palette', icon: 'ph:swatches', open(sel) {
  const im = target() || D().layers.find(l => l.bmp); let cs = im ? extrait(proxy(im.bmp)) : palettes(), cur = null;
  startTool({ title: 'Palette', body(el) {
    const bande = h('.palette'), code = h('p.hint'), qui = h('.row.center.wrap');
    const pose = (quoi, n) => { const c = cur; let k = 0; if (quoi === 'fond') { D().bg = { type: 'color', c }; const b = baseLayer(); if (b?.base && !b.mask && Math.abs(b.w - D().w) < 2) toast('La photo couvre le fond : détoure-la ou change le format pour le voir.'); k = 1; } else for (const l of D().layers) if (l.type === quoi && (!sel || sel.type !== quoi || l.id === sel.id)) { l.fill = c; k++; } if (!k) return toast(n); refresh(); };
    const paint = () => { bande.replaceChildren(...cs.map((c, i) => { const b = h('button', { type: 'button', style: { background: c, color: lum(c) > .35 ? '#111214' : '#fff' }, 'aria-label': 'Couleur ' + c, 'aria-pressed': String(c === cur), onclick: () => { cur = c; [...bande.children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); actions(); } }, icon('ph:check')); anime(b, [{ transform: 'scaleY(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, { delay: i * 25, fill: 'backwards' }); return b; })); if (!cs.length) bande.append(h('p.empty', {}, 'Choisis une photo pour en tirer les couleurs.')); };
    const actions = () => { code.textContent = cur ? cur.toUpperCase() : cs.length ? 'Touche une couleur pour l’utiliser.' : ''; qui.hidden = !cur; };
    qui.append(pill('Texte', () => pose('text', 'Il n’y a pas de texte à colorer.'), { icon: 'ph:text-t' }), pill('Formes', () => pose('shape', 'Il n’y a pas de forme à colorer.'), { icon: 'ph:shapes' }), pill('Fond', () => pose('fond'), { icon: 'ph:paint-bucket' }), pill('Copier le code', async () => { try { await navigator.clipboard.writeText(cur); toast('Code copié : ' + cur.toUpperCase()); } catch { toast('Copie refusée par le navigateur.'); } }, { icon: 'ph:copy' }));
    el.append(bande, code, qui, h('.row.center.wrap', {}, pill('Garder cette palette', () => { if (!cs.length) return; setPalette(cs); toast('Elle apparaît maintenant en tête de tous les choix de couleur.'); }, { icon: 'ph:bookmark-simple' }), pill('Autre photo', async () => { const [f] = await pickFiles(false); if (!f) return; try { cs = extrait(await fileToCanvas(f, 400)); cur = null; paint(); actions(); } catch (e) { toast(e.message); } }, { icon: 'ph:image' }))); paint(); actions();
  } });
} });

/* ---------- QR code ---------- */
/** Dessine le QR code ; o : {t texte, c encre, b fond ou null, s 'carre' | 'rond'}. */
export function dessineQr(o) {
  const m = qr(o.t); if (!m) return null; const n = m.length, marge = o.b ? 4 : 1, k = Math.max(4, Math.floor(1100 / (n + marge * 2))), c = mkCanvas((n + marge * 2) * k, (n + marge * 2) * k), x = c.getContext('2d'); if (o.b) { x.fillStyle = o.b; x.beginPath(); x.roundRect(0, 0, c.width, c.width, k * 2); x.fill(); }
  x.translate(marge * k, marge * k); x.fillStyle = o.c; const oeil = (a, b) => a < 7 && b < 7 || a >= n - 7 && b < 7 || a < 7 && b >= n - 7;
  if (o.s === 'rond') { for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) if (m[y][i] && !oeil(i, y)) { x.beginPath(); x.arc((i + .5) * k, (y + .5) * k, k * .46, 0, 7); x.fill(); } for (const [a, b] of [[0, 0], [n - 7, 0], [0, n - 7]]) { x.beginPath(); x.roundRect(a * k, b * k, 7 * k, 7 * k, k * 2.2); x.roundRect((a + 1) * k, (b + 1) * k, 5 * k, 5 * k, k * 1.4); x.fill('evenodd'); x.beginPath(); x.roundRect((a + 2) * k, (b + 2) * k, 3 * k, 3 * k, k); x.fill(); } }
  else for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) if (m[y][i]) x.fillRect(i * k, y * k, k, k);
  return c;
}
def({ id: 'qr', label: 'QR code', icon: 'ph:qr-code', open(sel) {
  const neuf = !sel?.qr, before = { doc: clone(D()), sel: ed.sel }, st = neuf ? { t: '', c: '#111214', b: '#ffffff', s: 'carre' } : { ...sel.qr }; let id = sel?.id;
  if (neuf) { const u = Math.min(D().w, D().h) * .38, l = newLayer('image', { name: 'QR code', w: u, h: u, x: D().w / 2, y: D().h / 2, bmp: addBitmap(dessineQr({ ...st, t: ' ', c: '#c3c7cd' })) }); D().layers.push(l); ed.sel = id = l.id; emit('select'); }
  startTool({ title: 'QR code', before, compare: false, stage: { lockSel: true }, body(el) {
    const info = h('p.hint', { role: 'status' }), ta = h('textarea', { rows: 2, value: st.t, placeholder: 'Lien ou texte', 'aria-label': 'Lien ou texte du QR code', autocapitalize: 'off', spellcheck: false, oninput: () => { st.t = ta.value; upd(); } });
    const upd = () => {
      const l = layer(id), t = st.t.trim(), c = t && dessineQr({ ...st, t }); if (t && !c) { info.textContent = 'Texte trop long pour un QR code.'; return; } if (c) { l.bmp = addBitmap(c); l.qr = { ...st, t }; }
      const a = lum(st.c), b = st.b ? lum(st.b) : 1, k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); info.textContent = !t ? 'Le code apparaît dès que tu écris.' : a > b || k < 3 ? 'Couleurs trop proches ou inversées : certains téléphones ne le liront pas.' : !st.b ? 'Sans fond, pose-le sur une zone claire et unie.' : t.length > 180 ? 'Texte long : garde le code assez grand pour qu’il reste lisible.' : 'Teste-le avec ton téléphone avant d’imprimer.'; refresh();
    };
    el.append(ta, h('.row.center', {}, seg([{ id: 'carre', label: 'Carrés' }, { id: 'rond', label: 'Ronds' }], st.s, v => { st.s = v; upd(); })), h('h3.sub', {}, 'Encre'), colors(st.c, c => { st.c = c; upd(); }), h('h3.sub', {}, 'Fond'), colors(st.b, c => { st.b = c; upd(); }, { none: true })); el.insertBefore(info, el.children[1]); upd(); requestAnimationFrame(() => neuf && ta.focus());
  }, apply() { if (!layer(id).qr) { D().layers = D().layers.filter(l => l.id !== id); ed.sel = null; } }, done: () => scrollTo(0, 0) });
} });

/* ---------- photo d'identité ---------- */
const PX = 600 / 25.4, IW = Math.round(35 * PX), IH = Math.round(45 * PX), FONDS = { gris: '#dcdfe3', bleu: '#c9dcea', blanc: '#ffffff' };
def({ id: 'identite', label: 'Identité', icon: 'ph:identification-card', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp); let F; try { F = await ai.faces(src); } catch (e) { console.error(e); return toast('Le module visage n’a pas pu démarrer : ' + e.message); } if (!F.length) return toast('Aucun visage trouvé sur cette photo.'); if (!D()) return;
  const f = F.reduce((a, b) => Math.hypot(b[10].x - b[152].x, b[10].y - b[152].y) > Math.hypot(a[10].x - a[152].x, a[10].y - a[152].y) ? b : a), P = i => ({ x: f[i].x * src.width, y: f[i].y * src.height }), a = P(33), b = P(263), rot = -Math.atan2(b.y - a.y, b.x - a.x), chin = P(152), haut = P(10), mx = (P(234).x + P(454).x) / 2, my = (P(234).y + P(454).y) / 2, visage = Math.hypot(chin.x - haut.x, chin.y - haut.y); let tete = visage * 1.28;
  const st = { z: 34, dx: 0, dy: 0, fond: 'gris', sortie: 'photo' }, before = { doc: clone(D()), sel: ed.sel }, view0 = ed.view.auto; let mask = null, z0;
  const l = { ...clone(l0), slot: undefined, base: true, crop: null, rad: 0, anim: null, fx: false, fy: false, op: 1, blend: 'source-over', w: src.width, h: src.height, rot: rot * 180 / Math.PI }, had = l0.mask || null;
  const doc = { ...clone(D()), w: IW, h: IH, bg: { type: 'color', c: '#ffffff' }, frame: null, collage: null, mv: null, layers: [l], dpi: 600 }; ed.doc = doc; ed.sel = null; ed.view.auto = true; emit('select'); emit('doc');
  const L = () => D().layers[0], place = () => { const q = L(), k = st.z * PX / tete, vy = (chin.y - src.height / 2) * k, c = Math.cos(rot), s = Math.sin(rot), cx = (chin.x - src.width / 2) * k; q.w = src.width * k; q.h = src.height * k; q.x = IW / 2 - ((mx - src.width / 2) * k * c - (my - src.height / 2) * k * s) + st.dx; q.y = 39 * PX - (cx * s + vy * c) + st.dy; refresh(); };
  /** Le haut du crâne se lit sur le détourage, en suivant l'axe du visage. */
  const crane = m => { const c = m.getContext('2d').getImageData(0, 0, m.width, m.height).data, k = m.width / src.width, ux = (haut.x - chin.x) / visage, uy = (haut.y - chin.y) / visage; let t = visage; for (let s = visage; s < visage * 1.7; s += 1 / k) { const x = Math.round((chin.x + ux * s) * k), y = Math.round((chin.y + uy * s) * k); if (x < 0 || y < 0 || x >= m.width || y >= m.height || c[(y * m.width + x) * 4 + 3] < 128) break; t = s; } tete = clamp(t * .98, visage * 1.18, visage * 1.45); };
  const fond = async v => { st.fond = v; if (v === 'photo') { L().mask = had; D().bg = { type: 'color', c: FONDS.gris }; return refresh(); } if (!mask) { try { const m = await ai.cutout(src); crane(m); mask = addBitmap(m); if (D()?.layers[0]?.id === l.id) place(); } catch (e) { if (!e.cancelled) { console.error(e); toast('Le fond n’a pas pu être remplacé : ' + e.message); } choix.set('photo'); st.fond = 'photo'; return; } } if (D()?.layers[0]?.id !== l.id || st.fond !== v) return; L().mask = mask; D().bg = { type: 'color', c: FONDS[v] }; refresh(); };
  let choix, taille; const stage = { cursor: 'move', down(p) { z0 = { x: p.x - st.dx, y: p.y - st.dy }; }, move(p) { if (!z0) return; st.dx = p.x - z0.x; st.dy = p.y - z0.y; place(); }, up() { z0 = null; }, pinch(q, g) { if (q === 'start') z0 = { z: st.z }; else if (q === 'move' && z0) { st.z = clamp(z0.z * g.f, 26, 42); taille.set(st.z); place(); } else z0 = null; },
    draw(x) { if (stage.compare) return; const T = (a, b) => toScreen({ x: a * PX, y: b * PX }), li = (y, d) => { const p = T(0, y), q = T(35, y); x.setLineDash(d); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.8)'; x.stroke(); x.lineWidth = 1.2; x.strokeStyle = '#2b5bff'; x.stroke(); }, p = T(0, 3), q = T(35, 7); x.save(); x.fillStyle = 'rgba(43,91,255,.16)'; x.fillRect(p.x, p.y, q.x - p.x, q.y - p.y); li(3, []); li(7, []); li(39, []); x.setLineDash([3, 5]); const m = T(17.5, 0), n = T(17.5, 45); x.beginPath(); x.moveTo(m.x, m.y); x.lineTo(n.x, n.y); x.strokeStyle = 'rgba(43,91,255,.7)'; x.lineWidth = 1; x.stroke(); x.restore(); } };
  startTool({ title: 'Photo d’identité', before, compare: false, stage, body(el) {
    choix = seg([{ id: 'gris', label: 'Gris' }, { id: 'bleu', label: 'Bleu' }, { id: 'blanc', label: 'Blanc' }, { id: 'photo', label: 'D’origine' }], 'gris', fond); taille = dial({ label: 'Taille du visage', min: 26, max: 42, step: .2, def: 34, value: 34, unit: ' mm', oninput: v => { st.z = v; place(); } });
    el.append(h('p.hint', {}, 'Le menton se pose sur la ligne du bas, le haut du crâne dans la bande bleue. Glisse la photo pour ajuster.'), taille, h('h3.sub', {}, 'Fond'), h('.row.center', {}, choix), h('h3.sub', {}, 'À enregistrer'), h('.row.center', {}, seg([{ id: 'photo', label: 'Photo 35 × 45 mm' }, { id: 'planche', label: 'Planche 10 × 15 cm' }], 'photo', v => { st.sortie = v; })), h('p.hint', {}, 'La conformité officielle n’est pas garantie. En France, un fond blanc ou une photo retouchée peuvent être refusés.')); place(); fond('gris');
    const hx = chin.x + (haut.x - chin.x) * 1.2, hy = chin.y + (haut.y - chin.y) * 1.2; if (hx < 0 || hy < 0 || hx > src.width || hy > src.height) toast('Le haut de la tête est coupé sur cette photo : prends-en une plus large.'); else if (tete / st.z * 25.4 < 200) toast('Le visage est petit sur cette photo : l’impression risque d’être floue.');
  }, apply() {
    const d = D(); if (st.sortie === 'photo') { d.name = 'Photo d’identité'; return; }
    const one = renderDoc(d, 1, { full: 'export', matte: '#ffffff' }), k = 400 / 25.4, W = Math.round(150 * k), H = Math.round(100 * k), w = Math.round(35 * k), hh = Math.round(45 * k), c = mkCanvas(W, H), x = c.getContext('2d'), gx = Math.round(1.6 * k), X0 = Math.round((W - w * 4 - gx * 3) / 2), Y0 = Math.round((H - hh * 2 - gx) / 2), s = resized(one, hh); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.strokeStyle = '#b9bdc4'; x.lineWidth = 2;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const X = X0 + i * (w + gx), Y = Y0 + j * (hh + gx); x.drawImage(s, X, Y, w, hh); x.strokeRect(X - 1, Y - 1, w + 2, hh + 2); }
    c._opaque = true; Object.assign(d, { name: 'Planche d’identité', w: W, h: H, dpi: 400, bg: { type: 'color', c: '#ffffff' }, layers: [newLayer('image', { name: 'Photo', base: true, bmp: addBitmap(c, true), x: W / 2, y: H / 2, w: W, h: H })] });
  }, done(ok) { ed.view.auto = ok || view0; setTimeout(() => D() && emit('doc')); if (ok) toast(st.sortie === 'photo' ? 'Photo prête : 35 × 45 mm à 600 points par pouce.' : 'Planche prête : imprime-la sur du papier 10 × 15 cm, sans ajuster la taille.'); } });
} });

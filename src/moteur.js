// Moteur du montage : place les clips dans le temps, dessine une image donnée, joue l'aperçu et écrit la vidéo.
import { mkCanvas, clamp } from './state.js';
import { svgUrl, loadFont } from './tools/objects.js';
import { morceau, programme, mixe, reglerLimiteur, debruite, effetVoix, mp3, HZ } from './son.js';
import { traiteImage, aTraiter, pretTraits } from './clipfx.js';
import { mp4, webm } from './conteneurs.js';

export const TRANS = [['', 'Aucune', 'ph:prohibit'], ['fondu', 'Fondu', 'ph:drop-half'], ['noir', 'Noir', 'ph:moon'], ['blanc', 'Flash', 'ph:sun'], ['glisse', 'Glisser', 'ph:arrow-left'], ['pousse', 'Pousser', 'ph:arrows-left-right'], ['volet', 'Volet', 'ph:square-half'], ['cercle', 'Cercle', 'ph:circle'], ['zoom', 'Zoom', 'ph:magnifying-glass-plus']];
export const ANIMT = [['', 'Aucune', 'ph:prohibit'], ['fondu', 'Fondu', 'ph:drop-half'], ['monte', 'Monter', 'ph:arrow-up'], ['glisse', 'Glisser', 'ph:arrow-right'], ['pop', 'Pop', 'ph:arrows-out-simple'], ['rebond', 'Rebond', 'ph:arrows-down-up'], ['machine', 'Machine', 'ph:keyboard'], ['tremble', 'Tremble', 'ph:wave-sawtooth']];
export const FILTRES = [['none', 'Naturel'], ['saturate(1.6)', 'Vif'], ['contrast(1.25) saturate(1.15)', 'Contrasté'], ['grayscale(1)', 'N&B'], ['sepia(.75)', 'Sépia'], ['saturate(1.2) sepia(.28)', 'Chaud'], ['hue-rotate(12deg) saturate(.85) brightness(1.04)', 'Froid'], ['contrast(.85) brightness(1.1) saturate(.8)', 'Doux'],
  ['contrast(1.38) grayscale(1) brightness(.93)','Argentique'],
  ['sepia(.32) contrast(.86) saturate(1.4)','Pellicule'],
  ['hue-rotate(184deg) contrast(1.2)','Polaire'],
  ['brightness(1.12) saturate(.52) contrast(.93)','Pastel'],
  ['saturate(1.8) hue-rotate(-24deg)','Néon rose'],
  ['sepia(.6) hue-rotate(310deg) saturate(1.7)','Cuivre'],
  ['hue-rotate(145deg) saturate(.7) brightness(.76)','Crépuscule'],
  ['invert(1) hue-rotate(180deg)','Solarisé']];
function lumiere(x,c) {
  const f = c.filtre && c.filtre !== 'none' ? [c.filtre] : [];
  if(c.exposition) f.push('brightness('+2**(c.exposition/100)+')');
  if(c.contraste) f.push('contrast('+(1+c.contraste/100)+')');
  if(f.length)x.filter=f.join(' ');
}
export const dureeClip = c => (c.b - c.a) / c.v;
/** Instant de début de chaque clip, transitions déduites. */
export function plan(p) {
  const L = []; let t = 0; p.clips.forEach((c, i) => { const d = dureeClip(c), av = L[i - 1], tr = av && c.tr?.id ? Math.min(c.tr.d, av.d / 2, d / 2) : 0; t -= tr; L.push({ c, t, d, tr }); t += d; });
  // Pistes en plus : chacune a sa propre suite de clips, son départ et sa place dans l'image.
  const P = (p.pistes || []).map(q => { const s = plan({ clips: q.clips }); return { q, L: s.L.map(e => ({ ...e, t: e.t + q.t })), duree: q.t + s.duree }; }); return { L, P, fin: t, duree: Math.max(t, ...P.filter(s => s.L.length).map(s => s.duree)) };
}
/** Un élément suit la durée du montage quand il n'a pas de fin propre. */
export const actif = (e, t) => t >= e.t && t < e.t + e.d;
export const tempsSource = (c, tl) => { const s = clamp(tl, 0, dureeClip(c)) * c.v; return clamp(c.inv ? c.b - s : c.a + s, c.a, Math.max(c.a, c.b - .001)); };
/** Un média plus court que sa place recommence. k : {a, dur}, dur nul pour une photo. */
export const tempsBoucle = (k, tl) => k.dur ? (k.a || 0) + Math.max(0, tl) % Math.max(.1, k.dur - (k.a || 0) - .01) : 0;
/** Images nécessaires à l'instant t : {o (porte id et média), s (instant dans la source), v, inv, joue}. */
export function besoins(p, pl, t, avance = 0) {
  const L = [], met = (e, tl, joue) => { const c = e.c; if (c.cases) for (const k of c.cases) L.push({ o: k, s: tempsBoucle(k, tl), v: 1, joue }); else L.push({ o: c, s: tempsSource(c, tl), v: c.v, inv: c.inv, joue }); };
  for (const s of pl.P || []) if (!s.q.cache) { for (const e of actifsPiste(s, t)) met(e, t - e.t, true); const N = avance && s.L.find(e => e.t > t && e.t - t < avance); if (N) met(N, 0, false); }
  const A = actifs(pl, t); for (const e of A) met(e, t - e.t, true); const P = avance && pl.L[pl.L.indexOf(A.at(-1)) + 1]; if (P && P.t - t < avance) met(P, 0, false);
  for (const e of p.elems) if (e.type === 'video') { if (actif(e, t)) L.push({ o: e, s: tempsBoucle(e, t - e.t), v: 1, joue: true }); else if (avance && e.t > t && e.t - t < avance) L.push({ o: e, s: e.a || 0, v: 1, joue: false }); } return L;
}
/** Tous les médias cités par un montage. */
/** Clips de toutes les pistes. */
export const tousClips = p => [...p.clips, ...(p.pistes || []).flatMap(q => q.clips)];
export const cites = p => new Set([...tousClips(p), ...tousClips(p).flatMap(c => c.cases || []), ...p.elems, ...p.voix, p.musique, ...[...tousClips(p), ...p.elems].flatMap(c => [c.fond, c.vert?.fond])].map(o => o?.m).filter(Boolean));
/** Découpes d'un collage, en fractions de l'image. */
export const GRILLES = { 2: [['cote', 'Côte à côte', [[0, 0, .5, 1], [.5, 0, .5, 1]]], ['pile', 'Empilées', [[0, 0, 1, .5], [0, .5, 1, .5]]], ['grande', 'Une grande', [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, 1]]]], 3: [['cote', 'Côte à côte', [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]]], ['pile', 'Empilées', [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]]], ['grande', 'Une grande', [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]]], ['haut', 'Grande en haut', [[0, 0, 1, .6], [0, .6, .5, .4], [.5, .6, .5, .4]]]], 4: [['quatre', 'Quatre', [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]], ['pile', 'Empilées', [0, 1, 2, 3].map(i => [0, i / 4, 1, 1 / 4])], ['cote', 'Côte à côte', [0, 1, 2, 3].map(i => [i / 4, 0, 1 / 4, 1])], ['grande', 'Une grande', [[0, 0, .67, 1], [.67, 0, .33, 1 / 3], [.67, 1 / 3, .33, 1 / 3], [.67, 2 / 3, .33, 1 / 3]]]] };
export function dims(p, medias, court) {
  const m = medias.get(p.clips[0]?.m), r = p.ratio || (m?.w ? m.w / m.h : 16 / 9), R = clamp(r, .3, 3.4), pair = n => Math.max(2, Math.round(n / 2) * 2); return R >= 1 ? [pair(court * R), pair(court)] : [pair(court), pair(court / R)];
}
/* ---------- dessin ---------- */
const couvre = (x, im, X, Y, w, h) => { const k = Math.max(w / im.w, h / im.h), a = w / k, b = h / k; x.drawImage(im.src, (im.w - a) / 2, (im.h - b) / 2, a, b, X, Y, w, h); };
function poseCollage(x, W, H, c, image) {
  x.fillStyle = c.bord || '#ffffff'; x.fillRect(0, 0, W, H); const G = GRILLES[c.cases.length], R = (G.find(g => g[0] === c.grille) || G[0])[2], e = (c.ecart ?? .012) * Math.min(W, H); x.save(); lumiere(x,c);
  R.forEach(([a, b, l, h], i) => { const k = c.cases[i], im = image(k), X = a * W + (a ? e / 2 : e), Y = b * H + (b ? e / 2 : e), w = (a + l) * W - (a + l > .999 ? e : e / 2) - X, q = (b + h) * H - (b + h > .999 ? e : e / 2) - Y; x.fillStyle = '#000'; x.beginPath(); x.roundRect(X, Y, w, q, (c.arrondi || 0) * Math.min(W, H)); x.fill(); if (im) { x.save(); x.clip(); couvre(x, im, X, Y, w, q); x.restore(); } }); x.restore();
}
const petit = mkCanvas(1, 1), tampon = mkCanvas(1, 1);
function poseClip(x, W, H, c, im, tl) {
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); if (!im) return; const k = c.ken ? clamp(tl / dureeClip(c), 0, 1) : 0, z = c.ken >= 3 ? 1.22 : c.ken ? (c.ken === 2 ? 1.14 - .14 * k : 1 + .14 * k) : 1, q = (c.rot || 0) % 180, w0 = q ? im.h : im.w, h0 = q ? im.w : im.h;
  const met = (g, w, h) => { g.save(); const drift = Math.cos(k*Math.PI)*.098;
    const dx = c.ken===3 ? drift : c.ken===4 ? -drift : 0;
    const dy = c.ken===5 ? drift : c.ken===6 ? -drift : 0;
    g.translate(W2(g)+(g===x?dx*W:0), H2(g)+(g===x?dy*H:0)); g.rotate((c.rot || 0) * Math.PI / 180); if (c.fx) g.scale(q ? 1 : -1, q ? -1 : 1); g.drawImage(im.src, -(q ? h : w) / 2, -(q ? w : h) / 2, q ? h : w, q ? w : h); g.restore(); }, W2 = g => g.canvas.width / 2, H2 = g => g.canvas.height / 2;
  x.save(); lumiere(x,c); const plein = Math.max(W / w0, H / h0), entier = Math.min(W / w0, H / h0);
  if (c.cadre === 'plein' || c.ken>=3) met(x, w0 * plein * z, h0 * plein * z);
  else { if (c.cadre === 'flou' && plein > entier * 1.01) { const s = 40 / Math.max(W, H); petit.width = Math.max(4, W * s); petit.height = Math.max(4, H * s); const g = petit.getContext('2d'); met(g, w0 * plein * s * 1.1, h0 * plein * s * 1.1); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 99, 99); x.imageSmoothingQuality = 'high'; x.drawImage(petit, 0, 0, W, H); } met(x, w0 * entier * z, h0 * entier * z); }
  x.restore();
}
function transition(x, W, H, id, k, A, B) {
  const e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, b = () => { if (tampon.width !== W || tampon.height !== H) { tampon.width = W; tampon.height = H; } const g = tampon.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); B(g); return tampon; };
  if (id === 'noir' || id === 'blanc') { (k < .5 ? A : B)(x); x.globalAlpha = 1 - Math.abs(k * 2 - 1); x.fillStyle = id === 'noir' ? '#000' : '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; return; }
  A(x); if (id === 'pousse') { const c = b(); x.drawImage(x.canvas, -W * e, 0); x.drawImage(c, W * (1 - e), 0); return; }
  const c = b(); x.save(); if (id === 'glisse') x.drawImage(c, W * (1 - e), 0); else if (id === 'volet') { x.beginPath(); x.rect(0, 0, W * e, H); x.clip(); x.drawImage(c, 0, 0); } else if (id === 'cercle') { x.beginPath(); x.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * e, 0, 7); x.clip(); x.drawImage(c, 0, 0); } else if (id === 'zoom') { const z = 1.35 - .35 * e; x.globalAlpha = e; x.drawImage(c, W / 2 * (1 - z), H / 2 * (1 - z), W * z, H * z); } else { x.globalAlpha = k; x.drawImage(c, 0, 0); } x.restore();
}
const images = new Map();
/** Image d'un sticker ; rappelle fini() quand elle vient d'être chargée. */
export function imageSticker(e, medias, fini) {
  if (e.m) return medias.get(e.m)?.img; let i = images.get(e.svg); if (!i) { i = new Image(); i.src = svgUrl(e.svg); images.set(e.svg, i); i.pret = i.decode().catch(() => {}); } if (!i.complete || !i.naturalWidth) { if (fini) i.pret.then(fini); return null; } return i;
}
const police = (e, s) => `${e.w || 700} ${s}px "${e.f || 'Onest'}", sans-serif`;
function lignes(x, e, W, s) { x.font = police(e, s); const out = []; for (const l of e.txt.split('\n')) { let c = ''; for (const m of l.split(' ')) { const n = c ? c + ' ' + m : m; if (c && x.measureText(n).width > W * .9) { out.push(c); c = m; } else c = n; } out.push(c); } return out; }
/** Taille de l'élément sur une image W × H. */
export function boite(x, e, W, H, medias) {
  const U = Math.min(W, H), s = e.s * U; if (e.type === 'video') { const m = medias.get(e.m), r = e.forme === 'rond' ? 1 : m?.w ? m.w / m.h : 1; return { w: r >= 1 ? s : s * r, h: r >= 1 ? s / r : s }; }
  if (e.type === 'sticker') { const i = imageSticker(e, medias), r = i ? (i.naturalWidth || i.width) / (i.naturalHeight || i.height) : 1; return { w: r >= 1 ? s : s * r, h: r >= 1 ? s / r : s }; }
  const L = lignes(x, e, W, s); return { L, w: Math.max(...L.map(l => x.measureText(l).width), s * .5) + s * .7, h: L.length * s * 1.2 + s * .3 };
}
function poseElement(x, W, H, e, t, medias, fini, image) {
  const U = Math.min(W, H), s = e.s * U, B = boite(x, e, W, H, medias), tl = t - e.t, D = Math.min(.5, e.d / 2.5), i = clamp(tl / D, 0, 1), o = clamp((e.d - tl) / D, 0, 1), k = Math.min(i, o), doux = 1 - (1 - k) ** 3;
  x.save(); let X = e.x * W, Y = e.y * H, z = 1, r = e.r || 0; const a = e.anim;
  if (a === 'fondu') x.globalAlpha = k; if (a === 'monte') { x.globalAlpha = doux; Y += (1 - doux) * U * .16 * (o < i ? -1 : 1); } if (a === 'glisse') X += (1 - doux) * W * (o < i ? 1.1 : -1.1); if (a === 'pop') { z = k < 1 ? Math.max(.001, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2) : 1; x.globalAlpha = Math.min(1, k * 3); }
  if (a === 'rebond') { Y -= Math.abs(Math.sin(tl * 5)) * U * .05; x.globalAlpha = Math.min(1, k * 4); } if (a === 'tremble') { r += Math.sin(tl * 31) * 2.5; X += Math.sin(tl * 47) * U * .005; }
  x.translate(X, Y); x.rotate(r * Math.PI / 180); x.scale(z, z);
  if (e.type === 'video') { const im = image?.(e); if (im) { x.beginPath(); if (e.forme === 'rond') x.ellipse(0, 0, B.w / 2, B.h / 2, 0, 0, 7); else x.roundRect(-B.w / 2, -B.h / 2, B.w, B.h, e.forme === 'droit' ? 0 : Math.min(B.w, B.h) * .07); if (e.bord) { x.strokeStyle = e.bord; x.lineWidth = Math.min(B.w, B.h) * .05; x.stroke(); } x.clip(); if (e.fx) x.scale(-1, 1); couvre(x, im, -B.w / 2, -B.h / 2, B.w, B.h); } x.restore(); return; }
  if (e.type === 'sticker') { const im = imageSticker(e, medias, fini); if (im) x.drawImage(im, -B.w / 2, -B.h / 2, B.w, B.h); x.restore(); return; }
  if (e.style === 'bloc') { x.fillStyle = e.c2 || '#111214'; x.beginPath(); x.roundRect(-B.w / 2, -B.h / 2, B.w, B.h, s * .22); x.fill(); }
  let reste = a === 'machine' ? Math.floor(tl * 18) + 1 : Infinity; x.font = police(e, s); x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  B.L.forEach((l, j) => { const larg = x.measureText(l).width, u = [...l], v = u.slice(0, Math.max(0, reste)).join(''); reste -= u.length; if (!v) return; const px = -larg / 2, py = (j - (B.L.length - 1) / 2) * s * 1.2; if (e.style === 'contour') { x.strokeStyle = e.c2 || '#111214'; x.lineWidth = s * .16; x.strokeText(v, px, py); } else if (e.style !== 'bloc' && e.style !== 'net') { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = s * .14; x.shadowOffsetY = s * .03; } x.fillStyle = e.c || '#fff'; x.fillText(v, px, py); x.shadowColor = 'transparent'; });
  x.restore();
}
/** Dessine l'instant t. image(clip) rend {src, w, h} ou null. */
export function dessine(x, W, H, p, pl, t, image, medias, fini) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const n = t > pl.fin + .04 && pl.duree > pl.fin ? [] : actifs(pl, t), un = e => g => e.c.cases ? poseCollage(g, W, H, e.c, image) : poseClip(g, W, H, e.c, image(e.c, t), t - e.t);
  if (n.length > 1) transition(x, W, H, n[1].c.tr.id, clamp((t - n[1].t) / n[1].tr, 0, 1), un(n[0]), un(n[1])); else if (n.length) un(n[0])(x);
  for (const s of pl.P || []) if (!s.q.cache) posePiste(x, W, H, s, t, image);
  for (const e of p.elems) if (actif(e, t)) poseElement(x, W, H, e, t, medias, fini, e => image(e, t));
  if (p.sous) { const s = p.sous, u = t - (s.dec || 0), l = s.L.find(l => u >= l.a && u < l.b); if (l) poseElement(x, W, H, { type: 'texte', x: .5, r: 0, anim: '', ...s.st, txt: l.txt, t: 0, d: 1e6 }, 1, medias); }
}
const actifsPiste = (s, t) => s.L.filter(e => t >= e.t && t < e.t + e.d).slice(-2);
/** Places toutes prêtes d'une piste, en fractions de l'image : x, y, largeur, hauteur. */
export const PLACES = [['plein', 'Plein cadre', [0, 0, 1, 1]], ['haut', 'Moitié haute', [0, 0, 1, .5]], ['bas', 'Moitié basse', [0, .5, 1, .5]], ['gauche', 'Moitié gauche', [0, 0, .5, 1]], ['droite', 'Moitié droite', [.5, 0, .5, 1]], ['hg', 'Coin haut gauche', [.03, .03, .36, .36]], ['hd', 'Coin haut droit', [.61, .03, .36, .36]], ['bg', 'Coin bas gauche', [.03, .61, .36, .36]], ['bd', 'Coin bas droit', [.61, .61, .36, .36]], ['bande', 'Bandeau central', [0, .3, 1, .4]]];
const toiles = [];
function posePiste(x, W, H, s, t, image) {
  const q = s.q, n = actifsPiste(s, t); if (!n.length) return; const [a, b, l, h] = (PLACES.find(z => z[0] === q.place) || PLACES[0])[2], w = Math.max(2, Math.round(W * l)), g = Math.max(2, Math.round(H * h)), c = toiles[0] ||= mkCanvas(2, 2); if (c.width !== w || c.height !== g) { c.width = w; c.height = g; }
  const y = c.getContext('2d'), un = e => k => e.c.cases ? poseCollage(k, w, g, e.c, image) : poseClip(k, w, g, e.c, image(e.c, t), t - e.t); y.setTransform(1, 0, 0, 1, 0, 0); y.globalAlpha = 1; y.clearRect(0, 0, w, g); n.length > 1 ? transition(y, w, g, n[1].c.tr.id, clamp((t - n[1].t) / n[1].tr, 0, 1), un(n[0]), un(n[1])) : un(n[0])(y);
  x.save(); x.globalAlpha = q.op ?? 1; x.globalCompositeOperation = q.fusion || 'source-over'; if (l < .5) { x.beginPath(); x.roundRect(a * W, b * H, w, g, Math.min(w, g) * .06); x.clip(); } x.drawImage(c, a * W, b * H); x.restore();
}
export function actifs(pl, t) { const a = pl.L.filter(e => t >= e.t && t < e.t + e.d).slice(-2); return a.length || !pl.L.length ? a : [pl.L.at(-1)]; }

/* ---------- pistes audio ---------- */
const coupes = new Map();
export function pistes(p, pl, medias) {
  const out = [], v = p.vol;
  const coupe = (c, m, a, b, vit, inv) => { const net = c.net && m.net, k = [c.m, a, b, vit, !!inv, !!net, c.vfx || ''].join(); let r = coupes.get(k); if (!r) { r = morceau(net || m.buf, a, b, vit, inv); if (!r) return null; r = effetVoix(r, c.vfx); coupes.set(k, r); while (coupes.size > 32) coupes.delete(coupes.keys().next().value); } return r; };
  const enBoucle = (k, t, d, vol, fe, fs) => { const m = medias.get(k.m); if (!m?.buf || !vol || !k.dur) return; const b = coupe(k, m, k.a || 0, Math.max((k.a || 0) + .1, k.dur - .01), 1); if (b) out.push({ buf: b, t, dur: d, vol, fe, fs, boucle: d > b.duration }); };
  pl.L.forEach((e, i) => { const c = e.c, m = medias.get(c.m), fe = Math.max(e.tr, .008), fs = Math.max(pl.L[i + 1]?.tr || 0, .008); if (c.cases) return c.cases.forEach(k => enBoucle(k, e.t, e.d, (k.vol ?? 1) * v.clips, fe, fs)); if (!m?.buf || !c.vol || !v.clips) return; const b = coupe(c, m, c.a, c.b, c.v, c.inv); if (b) out.push({ buf: b, t: e.t, dur: Math.min(e.d, b.duration), vol: c.vol * v.clips, fe, fs }); });
  for (const s of pl.P || []) { const V = (s.q.vol ?? 1) * v.clips; if (V && !s.q.cache) s.L.forEach((e, i) => { const c = e.c, m = medias.get(c.m), fe = Math.max(e.tr, .008), fs = Math.max(s.L[i + 1]?.tr || 0, .008); if (c.cases) return c.cases.forEach(k => enBoucle(k, e.t, e.d, (k.vol ?? 1) * V, fe, fs)); if (!m?.buf || !c.vol) return; const b = coupe(c, m, c.a, c.b, c.v, c.inv); if (b) out.push({ buf: b, t: e.t, dur: Math.min(e.d, b.duration), vol: c.vol * V, fe, fs }); }); }
  for (const e of p.elems) if (e.type === 'video') enBoucle(e, e.t, Math.min(e.d, pl.duree - e.t), (e.vol ?? 1) * v.clips, .008, .008);
  const u = p.musique, m = u && medias.get(u.m); if (m?.buf && v.musique) { const a = Math.min(u.a || 0, m.buf.duration - .05), k = 'mus' + u.m + a; let b = coupes.get(k); if (!b) coupes.set(k, b = morceau(m.buf, a, m.buf.duration)); if (b) out.push({ buf: b, t: 0, dur: u.boucle ? pl.duree : Math.min(pl.duree, b.duration), vol: v.musique, fe: .02, fs: Math.min(u.fin ?? 1.5, pl.duree / 3), boucle: u.boucle }); }
  for (const o of p.voix) { const m = medias.get(o.m), vol = v.voix * (o.vol ?? 1); if (!m?.buf || !vol) continue; const b = o.net || o.vfx ? coupe(o, m, 0, m.buf.duration, 1) : m.buf; if (b) out.push({ buf: b, t: o.t, dur: Math.min(b.duration, Math.max(0, pl.duree - o.t)), vol, fe: .005, fs: .02 }); }
  return out.filter(x => x.dur > .01);
}
export const oublie = () => { coupes.clear(); images.clear(); };

/* ---------- vidéos sources ---------- */
/** Une balise vidéo par clip, libérée quand elle s'éloigne de l'instant joué. */
export function sources(medias) {
  const M = new Map();
  const prend = c => { let e = M.get(c.id); const m = medias.get(c.m); if (!m) return null; if (e && e.m !== c.m) { jette(c.id); e = null; } if (!e) { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = m.url; M.set(c.id, e = { v, m: c.m }); } return e; };
  const jette = id => { const e = M.get(id); if (!e) return; M.delete(id); e.v.onseeked = e.v.onloadeddata = null; e.v.pause(); e.v.removeAttribute('src'); e.v.load(); };
  return {
    prend, garde(ids) { for (const id of [...M.keys()]) if (!ids.has(id)) jette(id); }, ferme() { [...M.keys()].forEach(jette); }, pause() { M.forEach(e => e.v.pause()); },
    image(c) { const m = medias.get(c.m); if (!m) return null; if (m.type === 'image') return { src: m.img, w: m.img.width, h: m.img.height }; const e = M.get(c.id); return e && e.v.readyState >= 2 && e.v.videoWidth ? { src: e.v, w: e.v.videoWidth, h: e.v.videoHeight } : null; },
  };
}
/** Rend l'image d'un clip avec ses traitements. etat() rend {t, max, exact}. */
function images_(S, medias, etat) { const M = new Map(); return (c, t) => { const im = S.image(c); if (!im || t == null || !aTraiter(c)) return im; let E = M.get(c.id); if (!E) M.set(c.id, E = {}); while (M.size > 6) M.delete(M.keys().next().value); return traiteImage(im, c, { E, t, medias, ...etat() }); }; }
const attend = (v, ev, ms = 12000) => new Promise((ok, ko) => { const fin = f => a => { clearTimeout(T); v.removeEventListener(ev, bon); v.removeEventListener('error', mal); f(a); }, bon = fin(ok), mal = fin(() => ko(new Error('Vidéo illisible pendant l’export.'))), T = setTimeout(fin(() => ko(new Error('Une vidéo ne répond plus.'))), ms); v.addEventListener(ev, bon); v.addEventListener('error', mal); });
/** Place une vidéo exactement sur l'instant s. */
export async function cale(v, s) {
  if (v.readyState < 1) await attend(v, 'loadedmetadata'); if (v._s === s && v.readyState >= 2) return; v._s = s; const cible = Math.min(s + .002, Math.max(0, v.duration - .001));
  if (Math.abs(v.currentTime - cible) > .0005 || v.readyState < 2) { const f = attend(v, 'seeked'); v.currentTime = cible; await f; } if (v.readyState < 2) await attend(v, 'canplay');
}

/* ---------- export ---------- */
const NIV = [[3600, 108000, '1f'], [8192, 245760, '28'], [8704, 522240, '2a'], [36864, 983040, '33'], [36864, 2073600, '34']];
export async function codecVideo(f, w, h, fps, debit) {
  if (!window.VideoEncoder) return null; const mb = Math.ceil(w / 16) * Math.ceil(h / 16), niv = (NIV.find(n => mb <= n[0] && mb * fps <= n[1]) || NIV.at(-1))[2], base = { width: w, height: h, bitrate: debit, framerate: fps, latencyMode: 'realtime' };
  const L = f === 'mp4' ? ['6400', '4d00', '42e0', '4200'].map(p => ({ ...base, codec: 'avc1.' + p + niv, avc: { format: 'avc' } })) : [{ ...base, codec: 'vp09.00.41.08', id: 'V_VP9' }, { ...base, codec: 'vp8', id: 'V_VP8' }];
  for (const c of L) if (await VideoEncoder.isConfigSupported(c).then(r => r.supported, () => false)) return c; return null;
}
export async function codecSon(f, sampleRate = HZ, numberOfChannels = 2) {
  if (!window.AudioEncoder) return null; const b = { sampleRate, numberOfChannels }, L = [{ ...b, codec: 'opus', bitrate: 160000, _: ['opus', 960] }]; if (f === 'mp4') L.unshift({ ...b, codec: 'mp4a.40.2', bitrate: 160000, _: ['aac', 1024] });
  for (const { _, ...c } of L) if (await AudioEncoder.isConfigSupported(c).then(r => r.supported, () => false)) return { c, codec: _[0], pas: _[1] }; return null;
}
export const DESC = d => d && new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
const direct = f => window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && (f === 'mp4' ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4'] : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']).find(t => MediaRecorder.isTypeSupported(t));
/** Formats que ce navigateur sait écrire. */
export async function formats() { const o = []; for (const f of ['mp4', 'webm']) if (await codecVideo(f, 1280, 720, 30, 5e6) || direct(f)) o.push(f); return o; }
export const debitDe = (w, h, fps, q) => Math.round(clamp(w * h * fps * [.045, .09, .16][q], 4e5, 4e7));
async function encodeSon(buf, k) {
  const paquets = []; let desc, err; const enc = new AudioEncoder({ output(c, m) { const b = new Uint8Array(c.byteLength); c.copyTo(b); paquets.push(b); desc ||= DESC(m?.decoderConfig?.description); }, error(e) { err = e; } }); enc.configure(k.c);
  const N = 4800, a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  for (let i = 0; i < buf.length && !err; i += N) { const n = Math.min(N, buf.length - i), d = new Float32Array(n * 2); d.set(a.subarray(i, i + n)); d.set(b.subarray(i, i + n), n); const f = new AudioData({ format: 'f32-planar', sampleRate: HZ, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / HZ), data: d }); enc.encode(f); f.close(); if (enc.encodeQueueSize > 40) await new Promise(r => setTimeout(r)); }
  if (!err) await enc.flush(); if (enc.state !== 'closed') enc.close(); if (err) throw err; return { paquets, desc, codec: k.codec, pas: k.pas, hz: HZ, ch: 2 };
}
/** o : {f, court, fps, q} ; rend un Blob, ou null si stop() devient vrai. */
export async function exporte(p, medias, o, prog, stop) {
  const pl = plan(p); prog(0, 'Préparation…'); await prepare(p, medias); if (stop()) return null; if (o.f === 'mp3') { const ps = pistes(p, pl, medias); if (!ps.length) throw new Error('ce montage n’a pas de son.'); return mp3(await mixe(ps, pl.duree), prog); }
  const [w, h] = dims(p, medias, o.court), debit = debitDe(w, h, o.fps, o.q);
  const ps = pistes(p, pl, medias), cv = await codecVideo(o.f, w, h, o.fps, debit), cs = ps.length ? await codecSon(o.f) : null; if (!cv || ps.length && !cs) return enDirect(p, medias, o, pl, ps, w, h, debit, prog, stop);
  prog(0, 'Préparation du son…'); const son = ps.length ? await encodeSon(await mixe(ps, pl.duree), cs) : null; if (stop()) return null;
  const c = mkCanvas(w, h), x = c.getContext('2d', { alpha: false }), S = sources(medias), image = images_(S, medias, () => ({ max: Math.max(w, h), exact: true })), n = Math.max(1, Math.round(pl.duree * o.fps)), im = []; let desc, err; const { id, ...conf } = cv;
  const enc = new VideoEncoder({ output(k, m) { const b = new Uint8Array(k.byteLength); k.copyTo(b); im.push({ data: b, cle: k.type === 'key' }); desc ||= DESC(m?.decoderConfig?.description); }, error(e) { err = e; } }); enc.configure(conf);
  try {
    for (let i = 0; i < n && !err; i++) {
      const t = i / o.fps, A = besoins(p, pl, t); S.garde(new Set(A.map(e => e.o.id)));
      await Promise.all(A.map(e => medias.get(e.o.m)?.type === 'video' && cale(S.prend(e.o).v, e.s)));
      dessine(x, w, h, p, pl, t, image, medias); const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / o.fps), duration: Math.round(1e6 / o.fps) }); enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 }); f.close(); prog((i + 1) / n);
      do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 6 && !err && !stop()); if (stop()) return null;
    }
    if (!err) await enc.flush(); if (err) throw err; if (im.length !== n) throw new Error('Vidéo incomplète.'); return o.f === 'mp4' ? mp4({ images: im, desc, w, h, fps: o.fps }, son) : webm({ images: im, w, h, fps: o.fps }, son, id);
  } finally { if (enc.state !== 'closed') enc.close(); S.ferme(); }
}
/** Vidéo fabriquée image par image. o : {w, h, fps, n, q, son: AudioBuffer|null, image: async i => canvas} ; rend un Blob, ou null si stop(). */
export async function filme(o, prog, stop) {
  const w = Math.max(2, Math.round(o.w / 2) * 2), h = Math.max(2, Math.round(o.h / 2) * 2), debit = debitDe(w, h, Math.max(24, o.fps), o.q ?? 2); let f, cv, cs;
  for (f of ['mp4', 'webm']) { cv = await codecVideo(f, w, h, o.fps, debit); cs = o.son ? await codecSon(f) : null; if (cv && (!o.son || cs)) break; cv = null; }
  if (!cv) throw new Error('Ce navigateur ne sait pas écrire de vidéo image par image. Essaie Chrome ou Edge.');
  const son = o.son ? await encodeSon(await mixe([{ buf: o.son, t: 0, dur: Math.min(o.son.duration, o.n / o.fps), vol: 1 }], o.n / o.fps), cs) : null, c = mkCanvas(w, h), x = c.getContext('2d', { alpha: false }), im = []; let desc, err; const { id, ...conf } = cv; x.imageSmoothingQuality = 'high';
  const enc = new VideoEncoder({ output(k, m) { const b = new Uint8Array(k.byteLength); k.copyTo(b); im.push({ data: b, cle: k.type === 'key' }); desc ||= DESC(m?.decoderConfig?.description); }, error(e) { err = e; } }); enc.configure(conf);
  try {
    for (let i = 0; i < o.n && !err; i++) { if (stop()) return null; x.drawImage(await o.image(i), 0, 0, w, h); if (stop()) return null; const v = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / o.fps), duration: Math.round(1e6 / o.fps) }); enc.encode(v, { keyFrame: i % Math.max(1, Math.round(o.fps * 2)) === 0 }); v.close(); prog((i + 1) / o.n); do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 6 && !err && !stop()); }
    if (!err) await enc.flush(); if (err) throw err; if (im.length !== o.n) throw new Error('Vidéo incomplète.'); return f === 'mp4' ? mp4({ images: im, desc, w, h, fps: o.fps }, son) : webm({ images: im, w, h, fps: o.fps }, son, id);
  } finally { if (enc.state !== 'closed') enc.close(); }
}
/** Polices, stickers et sons prêts avant de lire ou d'exporter. */
export async function prepare(p, medias) { await Promise.all([...p.elems.map(e => e.type === 'texte' ? loadFont(e.f || 'Onest', e.w || 700) : e.svg && (imageSticker(e, medias), images.get(e.svg).pret)), ...[...medias.values()].map(m => m.son), p.sous && loadFont(p.sous.st.f, p.sous.st.w), pretTraits([...tousClips(p), ...p.elems])]); await pretsSons(p, medias); }
/** Sons débruités, calculés une fois par média. */
export async function pretsSons(p, medias) { for (const o of [...tousClips(p), ...p.elems, ...p.voix]) { const m = o.net && medias.get(o.m); if (m?.buf && !m.net) m.net = await (m.netP ||= debruite(m.buf)); } }
/** Secours pour les navigateurs sans codage direct : le montage est filmé pendant qu'il joue. */
async function enDirect(p, medias, o, pl, ps, w, h, debit, prog, stop) {
  const type = direct(o.f); if (!type) throw new Error('Ce navigateur ne sait pas écrire ce format.'); const c = mkCanvas(w, h), dest = new AudioContext({ sampleRate: HZ }), sortie = dest.createMediaStreamDestination(), L = lecteur(p, medias, c, { ctx: dest, sortie }); let cache = false; const vu = () => { cache ||= document.hidden; }; document.addEventListener('visibilitychange', vu);
  const flux = c.captureStream(o.fps); if (ps.length) flux.addTrack(sortie.stream.getAudioTracks()[0]); const bouts = [], r = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: debit }), fin = new Promise((ok, ko) => { r.onstop = ok; r.onerror = e => ko(e.error); }); r.ondataavailable = e => e.data.size && bouts.push(e.data);
  try { await L.va(0); await new Promise((ok, ko) => { L.onfin = ok; L.ontemps = t => { prog(t / pl.duree); if (stop() || cache) ok(); }; L.onjoue = () => r.start(500); L.joue().catch(ko); }); } finally { document.removeEventListener('visibilitychange', vu); L.ferme(); if (r.state !== 'inactive') r.stop(); else bouts.length = 0; flux.getTracks().forEach(t => t.stop()); }
  await fin; dest.close(); if (cache) throw new Error('L’export s’arrête si tu changes d’onglet : garde cette page ouverte.'); return stop() ? null : new Blob(bouts, { type: type.split(';')[0] });
}

/* ---------- lecture ---------- */
export function lecteur(p, medias, cv, o = {}) {
  const S = sources(medias), x = cv.getContext('2d', { alpha: false }); let t = 0, joue = false, raf, coupe, ctx = o.ctx, dest, base = 0, h0 = 0, parCtx = false, pl = plan(p), jeton = 0, mort = false;
  const E = { get t() { return t; }, get joue_() { return joue; }, get plan() { return pl; } };
  const heure = () => base + (parCtx ? ctx.currentTime : performance.now() / 1000) - h0;
  const image = images_(S, medias, () => ({ max: Math.max(cv.width, cv.height), exact: !joue })), peint = () => { if (!mort) dessine(x, cv.width, cv.height, p, pl, t, image, medias, peint); };
  /** Prépare les vidéos utiles à l'instant t et, bientôt, celles du clip suivant. */
  const suit = () => {
    const A = besoins(p, pl, t, 1.5); S.garde(new Set(A.map(e => e.o.id)));
    for (const e of A) {
      if (medias.get(e.o.m)?.type !== 'video') continue; const v = S.prend(e.o).v, s = e.s, va = joue && e.joue && !e.inv; if (v.readyState < 2) v.onloadeddata = () => { suit(); peint(); }; if (v.readyState < 1) continue;
      if (va && e.v >= .0625 && e.v <= 16) { if (v.playbackRate !== e.v) v.playbackRate = e.v; if (Math.abs(v.currentTime - s) > .22 * Math.max(1, e.v) && !v.seeking) v.currentTime = s; if (v.paused) v.play().catch(() => {}); }
      else { if (!v.paused) v.pause(); if (!v.seeking && Math.abs(v.currentTime - s) > .012) { v.onseeked = () => { if (!joue) { suit(); peint(); } }; v.currentTime = s; } }
    }
  };
  const boucle = () => { if (!joue) return; t = Math.max(0, heure()); if (t >= pl.duree) { t = pl.duree; E.pause(); E.ontemps?.(t); E.onfin?.(); return; } suit(); peint(); E.ontemps?.(t); raf = requestAnimationFrame(boucle); };
  Object.assign(E, {
    peint, suit, async va(n) { t = clamp(n, 0, Math.max(0, pl.duree - .001)); if (joue) { E.pause(); await E.joue(); } else { suit(); peint(); } },
    change() { pl = plan(p); t = Math.min(t, Math.max(0, pl.duree - .001)); if (joue) E.pause(); suit(); peint(); },
    async joue() { if (joue || !(pl.duree > 0)) return; const j = ++jeton; if (!ctx) { ctx = new AudioContext({ sampleRate: HZ }); } const reprise = ctx.resume().catch(() => {}); await prepare(p, medias); if (o.ctx || ctx.state !== 'running') await Promise.race([reprise, new Promise(r => setTimeout(r, 400))]); if (j !== jeton || mort) return; if (t >= pl.duree - .05) t = 0;
      if (!dest) { dest = ctx.createDynamicsCompressor(); reglerLimiteur(dest); dest.connect(o.sortie || ctx.destination); } parCtx = ctx.state === 'running'; base = t; joue = true; const ps = E.muet ? [] : pistes(p, pl, medias); h0 = (parCtx ? ctx.currentTime : performance.now() / 1000) + .06; coupe = parCtx ? programme(ctx, dest, ps, t, h0) : null; E.onjoue?.(); E.onetat?.(true); boucle(); },
    pause() { jeton++; if (!joue) return; joue = false; cancelAnimationFrame(raf); coupe?.(); coupe = null; S.pause(); E.onetat?.(false); },
    ferme() { E.pause(); mort = true; S.ferme(); if (!o.ctx) ctx?.close(); },
  });
  return E;
}

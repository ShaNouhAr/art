// Moteur du montage : place les clips dans le temps, dessine une image donnée, joue l'aperçu et écrit la vidéo.
import { mkCanvas, clamp } from './state.js';
import { svgUrl, loadFont } from './tools/objects.js';
import { morceau, programme, mixe, reglerLimiteur, HZ } from './son.js';
import { mp4, webm } from './conteneurs.js';

export const TRANS = [['', 'Aucune', 'ph:prohibit'], ['fondu', 'Fondu', 'ph:drop-half'], ['noir', 'Noir', 'ph:moon'], ['blanc', 'Flash', 'ph:sun'], ['glisse', 'Glisser', 'ph:arrow-left'], ['pousse', 'Pousser', 'ph:arrows-left-right'], ['volet', 'Volet', 'ph:square-half'], ['cercle', 'Cercle', 'ph:circle'], ['zoom', 'Zoom', 'ph:magnifying-glass-plus']];
export const ANIMT = [['', 'Aucune', 'ph:prohibit'], ['fondu', 'Fondu', 'ph:drop-half'], ['monte', 'Monter', 'ph:arrow-up'], ['glisse', 'Glisser', 'ph:arrow-right'], ['pop', 'Pop', 'ph:arrows-out-simple'], ['rebond', 'Rebond', 'ph:arrows-down-up'], ['machine', 'Machine', 'ph:keyboard'], ['tremble', 'Tremble', 'ph:wave-sawtooth']];
export const FILTRES = [['none', 'Naturel'], ['saturate(1.6)', 'Vif'], ['contrast(1.25) saturate(1.15)', 'Contrasté'], ['grayscale(1)', 'N&B'], ['sepia(.75)', 'Sépia'], ['saturate(1.2) sepia(.28)', 'Chaud'], ['hue-rotate(12deg) saturate(.85) brightness(1.04)', 'Froid'], ['contrast(.85) brightness(1.1) saturate(.8)', 'Doux']];
export const dureeClip = c => (c.b - c.a) / c.v;
/** Instant de début de chaque clip, transitions déduites. */
export function plan(p) {
  const L = []; let t = 0; p.clips.forEach((c, i) => { const d = dureeClip(c), av = L[i - 1], tr = av && c.tr?.id ? Math.min(c.tr.d, av.d / 2, d / 2) : 0; t -= tr; L.push({ c, t, d, tr }); t += d; }); return { L, duree: t };
}
/** Un élément suit la durée du montage quand il n'a pas de fin propre. */
export const actif = (e, t) => t >= e.t && t < e.t + e.d;
export const tempsSource = (c, tl) => { const s = clamp(tl, 0, dureeClip(c)) * c.v; return clamp(c.inv ? c.b - s : c.a + s, c.a, Math.max(c.a, c.b - .001)); };
export function dims(p, medias, court) {
  const m = medias.get(p.clips[0]?.m), r = p.ratio || (m?.w ? m.w / m.h : 16 / 9), R = clamp(r, .3, 3.4), pair = n => Math.max(2, Math.round(n / 2) * 2); return R >= 1 ? [pair(court * R), pair(court)] : [pair(court), pair(court / R)];
}
/* ---------- dessin ---------- */
const petit = mkCanvas(1, 1), tampon = mkCanvas(1, 1);
function poseClip(x, W, H, c, im, tl) {
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H); if (!im) return; const k = c.ken ? clamp(tl / dureeClip(c), 0, 1) : 0, z = c.ken ? (c.ken === 2 ? 1.14 - .14 * k : 1 + .14 * k) : 1, q = (c.rot || 0) % 180, w0 = q ? im.h : im.w, h0 = q ? im.w : im.h;
  const met = (g, w, h) => { g.save(); g.translate(W2(g), H2(g)); g.rotate((c.rot || 0) * Math.PI / 180); if (c.fx) g.scale(q ? 1 : -1, q ? -1 : 1); g.drawImage(im.src, -(q ? h : w) / 2, -(q ? w : h) / 2, q ? h : w, q ? w : h); g.restore(); }, W2 = g => g.canvas.width / 2, H2 = g => g.canvas.height / 2;
  x.save(); if (c.filtre && c.filtre !== 'none') x.filter = c.filtre; const plein = Math.max(W / w0, H / h0), entier = Math.min(W / w0, H / h0);
  if (c.cadre === 'plein') met(x, w0 * plein * z, h0 * plein * z);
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
  const U = Math.min(W, H), s = e.s * U; if (e.type === 'sticker') { const i = imageSticker(e, medias), r = i ? (i.naturalWidth || i.width) / (i.naturalHeight || i.height) : 1; return { w: r >= 1 ? s : s * r, h: r >= 1 ? s / r : s }; }
  const L = lignes(x, e, W, s); return { L, w: Math.max(...L.map(l => x.measureText(l).width), s * .5) + s * .7, h: L.length * s * 1.2 + s * .3 };
}
function poseElement(x, W, H, e, t, medias, fini) {
  const U = Math.min(W, H), s = e.s * U, B = boite(x, e, W, H, medias), tl = t - e.t, D = Math.min(.5, e.d / 2.5), i = clamp(tl / D, 0, 1), o = clamp((e.d - tl) / D, 0, 1), k = Math.min(i, o), doux = 1 - (1 - k) ** 3;
  x.save(); let X = e.x * W, Y = e.y * H, z = 1, r = e.r || 0; const a = e.anim;
  if (a === 'fondu') x.globalAlpha = k; if (a === 'monte') { x.globalAlpha = doux; Y += (1 - doux) * U * .16 * (o < i ? -1 : 1); } if (a === 'glisse') X += (1 - doux) * W * (o < i ? 1.1 : -1.1); if (a === 'pop') { z = k < 1 ? Math.max(.001, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2) : 1; x.globalAlpha = Math.min(1, k * 3); }
  if (a === 'rebond') { Y -= Math.abs(Math.sin(tl * 5)) * U * .05; x.globalAlpha = Math.min(1, k * 4); } if (a === 'tremble') { r += Math.sin(tl * 31) * 2.5; X += Math.sin(tl * 47) * U * .005; }
  x.translate(X, Y); x.rotate(r * Math.PI / 180); x.scale(z, z);
  if (e.type === 'sticker') { const im = imageSticker(e, medias, fini); if (im) x.drawImage(im, -B.w / 2, -B.h / 2, B.w, B.h); x.restore(); return; }
  if (e.style === 'bloc') { x.fillStyle = e.c2 || '#111214'; x.beginPath(); x.roundRect(-B.w / 2, -B.h / 2, B.w, B.h, s * .22); x.fill(); }
  let reste = a === 'machine' ? Math.floor(tl * 18) + 1 : Infinity; x.font = police(e, s); x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  B.L.forEach((l, j) => { const larg = x.measureText(l).width, u = [...l], v = u.slice(0, Math.max(0, reste)).join(''); reste -= u.length; if (!v) return; const px = -larg / 2, py = (j - (B.L.length - 1) / 2) * s * 1.2; if (e.style === 'contour') { x.strokeStyle = e.c2 || '#111214'; x.lineWidth = s * .16; x.strokeText(v, px, py); } else if (e.style !== 'bloc') { x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = s * .14; x.shadowOffsetY = s * .03; } x.fillStyle = e.c || '#fff'; x.fillText(v, px, py); x.shadowColor = 'transparent'; });
  x.restore();
}
/** Dessine l'instant t. image(clip) rend {src, w, h} ou null. */
export function dessine(x, W, H, p, pl, t, image, medias, fini) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const n = actifs(pl, t), un = e => g => poseClip(g, W, H, e.c, image(e.c), t - e.t);
  if (n.length > 1) transition(x, W, H, n[1].c.tr.id, clamp((t - n[1].t) / n[1].tr, 0, 1), un(n[0]), un(n[1])); else if (n.length) un(n[0])(x);
  for (const e of p.elems) if (actif(e, t)) poseElement(x, W, H, e, t, medias, fini);
}
export function actifs(pl, t) { const a = pl.L.filter(e => t >= e.t && t < e.t + e.d).slice(-2); return a.length || !pl.L.length ? a : [pl.L.at(-1)]; }

/* ---------- pistes audio ---------- */
const coupes = new Map();
export function pistes(p, pl, medias) {
  const out = [], v = p.vol;
  pl.L.forEach((e, i) => { const c = e.c, m = medias.get(c.m); if (!m?.buf || !c.vol || !v.clips) return; const k = [c.m, c.a, c.b, c.v, !!c.inv].join(); let b = coupes.get(k); if (!b) { b = morceau(m.buf, c.a, c.b, c.v, c.inv); if (!b) return; coupes.set(k, b); while (coupes.size > 24) coupes.delete(coupes.keys().next().value); } out.push({ buf: b, t: e.t, dur: Math.min(e.d, b.duration), vol: c.vol * v.clips, fe: Math.max(e.tr, .008), fs: Math.max(pl.L[i + 1]?.tr || 0, .008) }); });
  const u = p.musique, m = u && medias.get(u.m); if (m?.buf && v.musique) { const a = Math.min(u.a || 0, m.buf.duration - .05), k = 'mus' + u.m + a; let b = coupes.get(k); if (!b) coupes.set(k, b = morceau(m.buf, a, m.buf.duration)); if (b) out.push({ buf: b, t: 0, dur: u.boucle ? pl.duree : Math.min(pl.duree, b.duration), vol: v.musique, fe: .02, fs: Math.min(u.fin ?? 1.5, pl.duree / 3), boucle: u.boucle }); }
  for (const o of p.voix) { const m = medias.get(o.m); if (m?.buf && v.voix) out.push({ buf: m.buf, t: o.t, dur: Math.min(m.buf.duration, Math.max(0, pl.duree - o.t)), vol: v.voix, fe: .01, fs: .02 }); }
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
const attend = (v, ev, ms = 12000) => new Promise((ok, ko) => { const fin = f => a => { clearTimeout(T); v.removeEventListener(ev, bon); v.removeEventListener('error', mal); f(a); }, bon = fin(ok), mal = fin(() => ko(new Error('Vidéo illisible pendant l’export.'))), T = setTimeout(fin(() => ko(new Error('Une vidéo ne répond plus.'))), ms); v.addEventListener(ev, bon); v.addEventListener('error', mal); });
/** Place une vidéo exactement sur l'instant s. */
export async function cale(v, s) {
  if (v.readyState < 1) await attend(v, 'loadedmetadata'); if (v._s === s && v.readyState >= 2) return; v._s = s; const cible = Math.min(s + .002, Math.max(0, v.duration - .001));
  if (Math.abs(v.currentTime - cible) > .0005 || v.readyState < 2) { const f = attend(v, 'seeked'); v.currentTime = cible; await f; } if (v.readyState < 2) await attend(v, 'canplay');
}

/* ---------- export ---------- */
const NIV = [[3600, 108000, '1f'], [8192, 245760, '28'], [8704, 522240, '2a'], [36864, 983040, '33'], [36864, 2073600, '34']];
async function codecVideo(f, w, h, fps, debit) {
  if (!window.VideoEncoder) return null; const mb = Math.ceil(w / 16) * Math.ceil(h / 16), niv = (NIV.find(n => mb <= n[0] && mb * fps <= n[1]) || NIV.at(-1))[2], base = { width: w, height: h, bitrate: debit, framerate: fps, latencyMode: 'realtime' };
  const L = f === 'mp4' ? ['6400', '4d00', '42e0', '4200'].map(p => ({ ...base, codec: 'avc1.' + p + niv, avc: { format: 'avc' } })) : [{ ...base, codec: 'vp09.00.41.08', id: 'V_VP9' }, { ...base, codec: 'vp8', id: 'V_VP8' }];
  for (const c of L) if (await VideoEncoder.isConfigSupported(c).then(r => r.supported, () => false)) return c; return null;
}
async function codecSon(f) {
  if (!window.AudioEncoder) return null; const b = { sampleRate: HZ, numberOfChannels: 2 }, L = [{ ...b, codec: 'opus', bitrate: 160000, _: ['opus', 960] }]; if (f === 'mp4') L.unshift({ ...b, codec: 'mp4a.40.2', bitrate: 160000, _: ['aac', 1024] });
  for (const { _, ...c } of L) if (await AudioEncoder.isConfigSupported(c).then(r => r.supported, () => false)) return { c, codec: _[0], pas: _[1] }; return null;
}
const DESC = d => d && new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0));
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
  const pl = plan(p), [w, h] = dims(p, medias, o.court), debit = debitDe(w, h, o.fps, o.q); await prepare(p, medias);
  const ps = pistes(p, pl, medias), cv = await codecVideo(o.f, w, h, o.fps, debit), cs = ps.length ? await codecSon(o.f) : null; if (!cv || ps.length && !cs) return enDirect(p, medias, o, pl, ps, w, h, debit, prog, stop);
  prog(0, 'Préparation du son…'); const son = ps.length ? await encodeSon(await mixe(ps, pl.duree), cs) : null; if (stop()) return null;
  const c = mkCanvas(w, h), x = c.getContext('2d', { alpha: false }), S = sources(medias), n = Math.max(1, Math.round(pl.duree * o.fps)), im = []; let desc, err; const { id, ...conf } = cv;
  const enc = new VideoEncoder({ output(k, m) { const b = new Uint8Array(k.byteLength); k.copyTo(b); im.push({ data: b, cle: k.type === 'key' }); desc ||= DESC(m?.decoderConfig?.description); }, error(e) { err = e; } }); enc.configure(conf);
  try {
    for (let i = 0; i < n && !err; i++) {
      const t = i / o.fps, A = actifs(pl, t); S.garde(new Set(A.map(e => e.c.id)));
      for (const e of A) if (medias.get(e.c.m)?.type === 'video') await cale(S.prend(e.c).v, tempsSource(e.c, t - e.t));
      dessine(x, w, h, p, pl, t, S.image, medias); const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / o.fps), duration: Math.round(1e6 / o.fps) }); enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 }); f.close(); prog((i + 1) / n);
      do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 6 && !err && !stop()); if (stop()) return null;
    }
    if (!err) await enc.flush(); if (err) throw err; if (im.length !== n) throw new Error('Vidéo incomplète.'); return o.f === 'mp4' ? mp4({ images: im, desc, w, h, fps: o.fps }, son) : webm({ images: im, w, h, fps: o.fps }, son, id);
  } finally { if (enc.state !== 'closed') enc.close(); S.ferme(); }
}
/** Polices, stickers et sons prêts avant de lire ou d'exporter. */
export async function prepare(p, medias) { await Promise.all([...p.elems.map(e => e.type === 'texte' ? loadFont(e.f || 'Onest', e.w || 700) : e.svg && (imageSticker(e, medias), images.get(e.svg).pret)), ...[...medias.values()].map(m => m.son)]); }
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
  const peint = () => { if (!mort) dessine(x, cv.width, cv.height, p, pl, t, S.image, medias, peint); };
  /** Prépare les vidéos utiles à l'instant t et, bientôt, celles du clip suivant. */
  const suit = () => {
    const A = actifs(pl, t), i = pl.L.indexOf(A.at(-1)), P = pl.L[i + 1], utiles = new Set(A.map(e => e.c.id)); if (P && P.t - t < 1.5) utiles.add(P.c.id); S.garde(utiles);
    for (const e of [...A, ...(P && utiles.has(P.c.id) ? [P] : [])]) {
      if (medias.get(e.c.m)?.type !== 'video') continue; const v = S.prend(e.c).v, s = tempsSource(e.c, t - e.t), va = joue && A.includes(e) && !e.c.inv; if (v.readyState < 2) v.onloadeddata = () => { suit(); peint(); }; if (v.readyState < 1) continue;
      if (va && e.c.v >= .0625 && e.c.v <= 16) { if (v.playbackRate !== e.c.v) v.playbackRate = e.c.v; if (Math.abs(v.currentTime - s) > .22 * Math.max(1, e.c.v) && !v.seeking) v.currentTime = s; if (v.paused) v.play().catch(() => {}); }
      else { if (!v.paused) v.pause(); if (!v.seeking && Math.abs(v.currentTime - s) > .012) { v.onseeked = () => { if (!joue) { suit(); peint(); } }; v.currentTime = s; } }
    }
  };
  const boucle = () => { if (!joue) return; t = Math.max(0, heure()); if (t >= pl.duree) { t = pl.duree; E.pause(); E.ontemps?.(t); E.onfin?.(); return; } suit(); peint(); E.ontemps?.(t); raf = requestAnimationFrame(boucle); };
  Object.assign(E, {
    peint, suit, async va(n) { t = clamp(n, 0, Math.max(0, pl.duree - .001)); if (joue) { E.pause(); await E.joue(); } else { suit(); peint(); } },
    change() { pl = plan(p); t = Math.min(t, Math.max(0, pl.duree - .001)); if (joue) E.pause(); suit(); peint(); },
    async joue() { if (joue || !pl.L.length) return; const j = ++jeton; if (!ctx) { ctx = new AudioContext({ sampleRate: HZ }); } const reprise = ctx.resume().catch(() => {}); await prepare(p, medias); if (o.ctx || ctx.state !== 'running') await Promise.race([reprise, new Promise(r => setTimeout(r, 400))]); if (j !== jeton || mort) return; if (t >= pl.duree - .05) t = 0;
      if (!dest) { dest = ctx.createDynamicsCompressor(); reglerLimiteur(dest); dest.connect(o.sortie || ctx.destination); } parCtx = ctx.state === 'running'; base = t; joue = true; const ps = E.muet ? [] : pistes(p, pl, medias); h0 = (parCtx ? ctx.currentTime : performance.now() / 1000) + .06; coupe = parCtx ? programme(ctx, dest, ps, t, h0) : null; E.onjoue?.(); E.onetat?.(true); boucle(); },
    pause() { jeton++; if (!joue) return; joue = false; cancelAnimationFrame(raf); coupe?.(); coupe = null; S.pause(); E.onetat?.(false); },
    ferme() { E.pause(); mort = true; S.ferme(); if (!o.ctx) ctx?.close(); },
  });
  return E;
}

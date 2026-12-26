// Export des projets animés : GIF, ou vidéo quand le navigateur sait en écrire.
import { h, pill, seg, dialog, toast } from './ui.js';
import { mkCanvas, clamp } from './state.js';
import { compose, setClock } from './render.js';
import { duree } from './anim.js';
import { palette, encodeur } from './gif.js';
import { mp4 } from './mp4.js';
import { propre, poids, telecharge, partage } from './fichier.js';
import { calme } from './mouv.js';

const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
export const typeVideo = () => window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) || null : null;
export function image(x, d, t, { full = 'export', matte } = {}) {
  const c = x.canvas; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); if (matte) { x.fillStyle = matte; x.fillRect(0, 0, c.width, c.height); } x.setTransform(c.width / d.w, 0, 0, c.height / d.h, 0, 0); setClock(t); try { compose(x, d, c.width / d.w, full); } finally { setClock(null); }
}
const taille = (d, max, pair) => { const k = Math.min(1, max / Math.max(d.w, d.h)), r = v => pair ? Math.max(2, Math.round(v * k / 2) * 2) : Math.max(1, Math.round(v * k)); return [r(d.w), r(d.h)]; };
/** Vrai si l'image laisse voir du vide. */
const troue = d => { for (let i = 3; i < d.length; i += 4) if (d[i] < 128) return true; return false; };
const souffle = () => new Promise(r => setTimeout(r));
export async function faireGif(d, max, prog, stop) {
  const [w, H] = taille(d, max), T = duree(d), n = Math.max(2, Math.round(T * 100 / 6)), c = mkCanvas(w, H), x = c.getContext('2d', { willReadFrequently: true }), px = () => x.getImageData(0, 0, w, H).data, ech = [];
  for (let i = 0; i < 8; i++) { image(x, d, (i + .5) / 8 * T); ech.push(px()); await souffle(); if (stop()) return null; }
  const alpha = ech.some(troue), g = encodeur(w, H, palette(ech), { alpha, cs: 6 }); for (let i = 0; i < n; i++) { image(x, d, i / n * T); g.ajoute(px()); prog((i + 1) / n); await souffle(); if (stop()) return null; } return g.fin();
}
const FPS = 30, debit = (w, h) => clamp(w * h * FPS * .15, 2.5e6, 16e6);
/** Réglage H.264 accepté par cet appareil, ou null : le profil de base se lit partout. */
async function h264(w, h) {
  if (!window.VideoEncoder) return null; const mb = Math.ceil(w / 16) * Math.ceil(h / 16), niv = mb <= 3600 ? '1f' : mb <= 8192 ? '28' : '33';
  for (const p of ['42e0', '4200', '4d00', '6400']) { const c = { codec: 'avc1.' + p + niv, width: w, height: h, bitrate: debit(w, h), framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } }; if (await VideoEncoder.isConfigSupported(c).then(r => r.supported, () => false)) return c; } return null;
}
/** Vidéo calculée image par image : durée exacte, aucune image perdue. */
async function videoExacte(d, w, h, conf, prog, stop) {
  const T = duree(d), n = Math.round(T * FPS), c = mkCanvas(w, h), x = c.getContext('2d'), im = []; let desc, err;
  const enc = new VideoEncoder({ output(k, meta) { const b = new Uint8Array(k.byteLength); k.copyTo(b); im.push({ data: b, cle: k.type === 'key' }); const q = meta?.decoderConfig?.description; if (q && !desc) desc = new Uint8Array(ArrayBuffer.isView(q) ? q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength) : q.slice(0)); }, error(e) { err = e; } }); enc.configure(conf);
  try {
    for (let i = 0; i < n && !err; i++) { image(x, d, i / FPS, { matte: '#ffffff' }); const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close(); prog((i + 1) / n); do await souffle(); while (enc.encodeQueueSize > 4 && !err && !stop()); if (stop()) return null; }
    if (!err) await enc.flush(); if (err) throw err; if (!desc || im.length !== n) throw new Error('Vidéo incomplète.'); return mp4(im, desc, w, h, FPS);
  } finally { if (enc.state !== 'closed') enc.close(); }
}
export async function faireVideo(d, max, type, prog, stop) {
  { const [w, h] = taille(d, max, true), conf = await h264(w, h); if (conf) try { return await videoExacte(d, w, h, conf, prog, stop); } catch (e) { console.warn('Codage direct impossible, enregistrement en temps réel.', e); if (!type) throw new Error('Ce navigateur n’a pas pu écrire la vidéo : choisis GIF.'); } else if (!type) throw new Error('Ce navigateur ne sait pas écrire de vidéo : choisis GIF.'); }
  const [w, H] = taille(d, max, true), T = duree(d), c = mkCanvas(w, H), x = c.getContext('2d'), o = { matte: '#ffffff' };
  for (let i = 0; i < 12; i++) { image(x, d, i / 12 * T, o); await souffle(); if (stop()) return null; } // prépare les calques avant de filmer
  image(x, d, 0, o); const s = c.captureStream(30), rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: debit(w, H) }), parts = [], fin = new Promise((ok, ko) => { rec.onstop = ok; rec.onerror = e => ko(e.error || new Error('La vidéo n’a pas pu être écrite.')); }); rec.ondataavailable = e => e.data.size && parts.push(e.data);
  let cache = false; const vu = () => { cache ||= document.hidden; }; document.addEventListener('visibilitychange', vu); rec.start(100); let t0 = performance.now();
  // L'enregistreur met parfois du temps à démarrer : l'animation attend ses premières données.
  while (!parts.length && performance.now() - t0 < 3000 && !stop()) { image(x, d, 0, o); await new Promise(r => requestAnimationFrame(r)); } t0 = performance.now();
  await new Promise(ok => { const pas = () => { const t = (performance.now() - t0) / 1000; if (t >= T || stop() || cache) return ok(); image(x, d, t, o); prog(t / T); requestAnimationFrame(pas); }; pas(); });
  document.removeEventListener('visibilitychange', vu); rec.stop(); s.getTracks().forEach(t => t.stop()); await fin; if (cache) throw new Error('La vidéo s’arrête si tu changes d’onglet : recommence en gardant cette page ouverte.'); return stop() ? null : new Blob(parts, { type: type.split(';')[0] });
}
export async function exportMouv(d, enImage) {
  const type = typeVideo(), tv = !!(type || await h264(...taille(d, 720, true))), st = { f: tv ? 'video' : 'gif', max: 720 }, [pw, ph] = taille(d, 560), prev = mkCanvas(pw, ph), px = prev.getContext('2d'); let raf, occupe = false, arret = false, blob = null, cle, fini = false; const t0 = performance.now(), T = duree(d);
  const boucle = () => { if (fini) return; if (!occupe) image(px, d, calme() ? T * .6 : (performance.now() - t0) / 1000 % T, { full: 'proxy' }); if (!calme()) raf = requestAnimationFrame(boucle); };
  const info = h('p.meta', { role: 'status' }), bar = h('.bbar.det', { hidden: true }, h('i')), tailles = h('.row.center'), ext = () => blob.type.includes('mp4') ? '.mp4' : blob.type.includes('webm') ? '.webm' : '.gif';
  const dit = () => { const [w, H] = taille(d, st.max, st.f === 'video'); info.textContent = `${w} × ${H} px · ${String(T).replace('.', ',')} s${blob && cle === JSON.stringify(st) ? ' · ' + poids(blob.size) : ''}`; };
  const opts = () => { const l = st.f === 'gif' ? [[320, 'Léger'], [480, 'Moyen'], [720, 'Grand']] : [[720, '720 px'], [1080, '1080 px'], [1920, '1920 px']].filter((o, i) => !i || o[0] <= Math.max(d.w, d.h)); st.max = st.f === 'gif' ? 480 : l[Math.min(1, l.length - 1)][0]; tailles.replaceChildren(seg(l.map(o => ({ id: o[0], label: o[1] })), st.max, v => { st.max = v; dit(); })); dit(); };
  const faire = async () => {
    if (blob && cle === JSON.stringify(st)) return blob; occupe = true; arret = false; bar.hidden = false; annul.hidden = false; actions.forEach(b => b.disabled = true); info.textContent = st.f === 'gif' ? 'Création du GIF…' : 'Création de la vidéo…'; const p = v => { bar.firstChild.style.transform = `scaleX(${v})`; }; p(0);
    try { const k = JSON.stringify(st), b = st.f === 'gif' ? await faireGif(d, st.max, p, () => arret) : await faireVideo(d, st.max, type, p, () => arret); if (b && !b.size) throw new Error('Ce navigateur n’a pas pu écrire la vidéo : choisis GIF.'); if (b) { blob = b; cle = k; } return b; }
    catch (e) { console.error(e); toast(e.message); return null; } finally { occupe = false; bar.hidden = true; annul.hidden = true; actions.forEach(b => b.disabled = false); dit(); }
  };
  const nom = () => propre(d.name) + ext(), annul = pill('Annuler', () => { arret = true; }), save = pill('Enregistrer', async () => { if (await faire()) { telecharge(blob, nom()); toast(`${st.f === 'gif' ? 'GIF enregistré' : 'Vidéo enregistrée'} (${poids(blob.size)}).`); dlg.close(); } }, { cls: 'big solid', icon: 'ph:download-simple' });
  // Le partage demande un geste récent : une fois le fichier prêt, un second appui le partage.
  const share = navigator.share && pill('Partager', async () => { const pret = blob && cle === JSON.stringify(st); if (await faire()) { if (pret || navigator.userActivation?.isActive) partage(blob, nom()); else toast('C’est prêt : appuie encore sur Partager.'); } }, { cls: 'big', icon: 'ph:share-network' }), actions = [share, save].filter(Boolean); annul.hidden = true;
  const vide = d.bg.type === 'none' && [.05, .5, .95].some(f => { const c = mkCanvas(...taille(d, 160)), x = c.getContext('2d', { willReadFrequently: true }); image(x, d, f * T, { full: 'proxy' }); return troue(x.getImageData(0, 0, c.width, c.height).data); }), dlg = dialog('Exporter l’animation', [h('.eprev', {}, prev), h('.row.center', {}, seg([{ id: 'image', label: 'Image' }, { id: 'gif', label: 'GIF' }, tv && { id: 'video', label: 'Vidéo' }].filter(Boolean), st.f, v => { if (v === 'image') { dlg.close(); return enImage(); } st.f = v; opts(); })), tailles, info, bar, h('.row.center', {}, annul), tv ? '' : h('p.hint', {}, 'Ce navigateur ne sait pas écrire de vidéo : le GIF la remplace.'), vide ? h('p.hint', {}, 'Fond transparent dans le GIF, blanc dans la vidéo.') : ''], actions);
  dlg.onclosed = () => { fini = true; arret = true; cancelAnimationFrame(raf); }; opts(); boucle();
}

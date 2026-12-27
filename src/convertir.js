// Conversions : vidéo vers MP4 ou GIF, image vers SVG, HEIC vers JPG.
import { mkCanvas, fileToCanvas, toBlob } from './state.js';
import { h, icon, pill, seg, dial, dialog, toast, pickFiles } from './ui.js';
import { propre, poids, telecharge } from './fichier.js';
import { media } from './montage.js';
import { exporte, formats, cale } from './moteur.js';
import { decode } from './son.js';
import { palette, encodeur } from './gif.js';
import { vectorise } from './vecteur.js';
import { zip } from './zip.js';

export const nomDe = f => propre(f.name.replace(/\.\w+$/, '')), s = n => n > 1 ? 's' : '', sec = v => v.toFixed(1).replace('.', ',') + ' s', S = L => L.map(([id, label]) => ({ id, label }));
/** Fenêtre de travail : état, barre, bouton et arrêt propre à la fermeture. */
export function atelier(titre, corps, action, fait) {
  const info = h('p.meta', { role: 'status' }), bar = h('.bbar.det', { hidden: true }, h('i')), W = { ferme: false }; const go = pill(action, async () => { go.disabled = true; bar.hidden = false; const p = k => { bar.firstChild.style.transform = `scaleX(${k})`; }; p(0); try { await fait(p, () => W.ferme); } catch (e) { if (!W.ferme) { console.warn(e); info.textContent = e.message; } } bar.hidden = true; go.disabled = false; }, { cls: 'big solid', icon: 'ph:download-simple' });
  const d = dialog(titre, [corps, info, bar], [go]); d.onclosed = () => { W.ferme = true; W.fin?.(); }; return Object.assign(W, { d, info, go });
}
export const ouvre = async f => { const m = await media(f, f.name, undefined, 'video'); m.son = decode(f).then(b => { m.buf = b; }); return m; };
export const libere = m => { if (!m) return; if (m.url) URL.revokeObjectURL(m.url); m._v?.removeAttribute('src'); };

export async function versMp4() {
  const L = await pickFiles(true, 'video/*,.mkv,.avi,.mov,.webm,.ogv'); if (!L.length) return; if (!(await formats()).includes('mp4')) throw new Error('Ce navigateur ne sait pas écrire de MP4.'); const o = { court: 0, fps: 30, q: 1 };
  const W = atelier('Convertir en MP4', h('.pzone', {}, h('p', {}, L.length > 1 ? `${L.length} vidéos` : L[0].name), h('.row.center.wrap', {}, seg(S([[0, 'D’origine'], [1080, '1080p'], [720, '720p'], [480, '480p']]), 0, v => { o.court = v; })), h('.row.center', {}, seg(S([[24, '24 i/s'], [30, '30 i/s'], [60, '60 i/s']]), 30, v => { o.fps = v; })), h('.row.center', {}, seg(S([[0, 'Légère'], [1, 'Normale'], [2, 'Élevée']]), 1, v => { o.q = v; })), h('p.hint', {}, 'Garde Art ouvert pendant la conversion.')), 'Convertir', async (prog, stop) => {
    let n = 0; const rates = []; for (const [i, f] of L.entries()) { let m; try { m = await ouvre(f); const c = { id: 'c', m: m.id, a: 0, b: m.dur, v: 1, vol: 1, cadre: 'noir' }, court = Math.min(o.court || 1e4, Math.min(m.w, m.h)); const b = await exporte({ ratio: 0, clips: [c], elems: [], voix: [], vol: { clips: 1, musique: 1, voix: 1 } }, new Map([[m.id, m]]), { f: 'mp4', court, fps: o.fps, q: o.q }, (k, t) => { prog((i + k) / L.length); W.info.textContent = t || `${L.length > 1 ? `Vidéo ${i + 1} sur ${L.length} · ` : ''}${Math.floor(k * 100)} %`; }, stop); if (!b) return; telecharge(b, nomDe(f) + '.mp4'); n++; W.info.textContent = `MP4 enregistré · ${poids(b.size)}`; } catch (e) { if (stop()) return; console.warn(e); rates.push(f.name); if (L.length < 2) throw e; } finally { libere(m); } }
    if (L.length > 1) W.info.textContent = `${n} vidéo${s(n)} convertie${s(n)}` + (rates.length ? `. Illisible${s(rates.length)} : ${rates.join(', ')}` : '.');
  });
}
export async function versGif() {
  const [f] = await pickFiles(false, 'video/*'); if (!f) return; const m = await ouvre(f), v = m._v, vue = h('canvas.gvue'), o = { a: 0, d: Math.min(4, m.dur), w: 480, fps: 12 }, K = Math.min(1, 480 / Math.max(m.w, m.h)); vue.width = m.w * K; vue.height = m.h * K; let occupe = false, attendu = null; const montre = async t => { attendu = t; if (occupe) return; occupe = true; try { while (attendu != null) { const x = attendu; attendu = null; await cale(v, x); vue.getContext('2d').drawImage(v, 0, 0, vue.width, vue.height); } } catch (e) { console.warn(e); } finally { occupe = false; } };
  const T = () => { const k = Math.min(1, o.w / m.w); return [Math.max(2, Math.round(m.w * k)), Math.max(2, Math.round(m.h * k))]; }, dit = () => { const [w, H] = T(); W.info.textContent = `${w} × ${H} px · ${Math.max(1, Math.round(o.d * o.fps))} images`; }, D = dial({ label: 'Durée', min: .3, max: Math.min(15, m.dur), step: .1, def: 4, value: o.d, fmt: sec, oninput: x => { o.d = x; dit(); montre(Math.min(m.dur - .01, o.a + x)); } });
  const W = atelier('Vidéo vers GIF', h('.pzone', {}, h('.row.center', {}, vue), dial({ label: 'Début', min: 0, max: Math.max(.1, m.dur - .3), step: .1, value: 0, fmt: sec, oninput: x => { o.a = x; montre(x); } }), D, h('.row.center.wrap', {}, seg(S([[320, 'Petit'], [480, 'Moyen'], [720, 'Grand']]), 480, x => { o.w = x; dit(); }), seg(S([[8, '8 i/s'], [12, '12 i/s'], [20, '20 i/s']]), 12, x => { o.fps = x; dit(); }))), 'Créer le GIF', async (prog, stop) => {
    const [w, H] = T(), du = Math.min(o.d, m.dur - o.a), n = Math.max(1, Math.round(du * o.fps)), c = mkCanvas(w, H), x = c.getContext('2d', { willReadFrequently: true }), lit = async t => { await cale(v, Math.min(m.dur - .01, t)); x.drawImage(v, 0, 0, w, H); return x.getImageData(0, 0, w, H).data; }; x.imageSmoothingQuality = 'high'; while (occupe) await new Promise(r => setTimeout(r, 30)); occupe = true;
    try { const E = []; for (let i = 0; i < 8; i++) { if (stop()) return; E.push(await lit(o.a + du * (i + .5) / 8)); } const cs = Math.round(100 / o.fps), g = encodeur(w, H, palette(E, 255), { cs }); for (let i = 0; i < n; i++) { if (stop()) return; g.ajoute(await lit(o.a + i * cs / 100)); prog((i + 1) / n); W.info.textContent = `${i + 1} sur ${n}`; await new Promise(r => setTimeout(r)); } const b = g.fin(); telecharge(b, nomDe(f) + '.gif'); W.info.textContent = `GIF enregistré · ${poids(b.size)}`; } finally { occupe = false; }
  }); W.fin = () => libere(m); dit(); montre(0);
}
export async function versSvg() {
  const [f] = await pickFiles(false); if (!f) return; const c = await fileToCanvas(f, 1600), o = { n: 8, detail: .5, fond: false }, vue = h('img.svgv', { alt: 'Aperçu du SVG' }); let r, url, T; const maj = () => { clearTimeout(T); T = setTimeout(() => { if (W.ferme) return; r = vectorise(c, o); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([r.svg], { type: 'image/svg+xml' })); vue.src = url; W.info.textContent = `${r.n} couleur${s(r.n)} · ${poids(r.svg.length)}`; W.go.disabled = false; }, 120); W.go.disabled = true; W.info.textContent = 'Tracé…'; };
  const W = atelier('Image vers SVG', h('.pzone', {}, h('.row.center.alpha.svgb', {}, vue), h('.row.center.wrap', {}, seg(S([[2, '2'], [4, '4'], [8, '8'], [16, '16'], [32, '32']]), 8, v => { o.n = v; maj(); }), h('span.meta', {}, 'couleurs')), dial({ label: 'Détail', min: 0, max: 100, def: 50, value: 50, unit: ' %', oninput: v => { o.detail = v / 100; }, onchange: maj }), h('.row.center', {}, pill('Enlever le fond', e => { o.fond = !o.fond; e.currentTarget.setAttribute('aria-pressed', String(o.fond)); maj(); }, { on: false })), h('p.hint', {}, 'Idéal pour un logo, un dessin ou une icône. Une photo devient une illustration.')), 'Enregistrer le SVG', async () => { telecharge(new Blob([r.svg], { type: 'image/svg+xml' }), nomDe(f) + '.svg'); toast('SVG enregistré.'); }); W.fin = () => { clearTimeout(T); if (url) URL.revokeObjectURL(url); }; maj();
}
export async function heicVersJpg() {
  const L = await pickFiles(true, '.heic,.heif,image/heic,image/heif'); if (!L.length) return; const o = { f: 'jpeg', q: .92 };
  const W = atelier('HEIC vers JPG', h('.pzone', {}, h('p', {}, L.length > 1 ? `${L.length} photos` : L[0].name), h('.row.center', {}, seg(S([['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]), 'jpeg', v => { o.f = v; q.hidden = v === 'png'; })), ...[h('.pzone')]), 'Convertir', async (prog, stop) => {
    const z = zip(), ext = o.f === 'jpeg' ? 'jpg' : o.f; let n = 0, b, nom; const rates = []; for (const [i, f] of L.entries()) { if (stop()) return; W.info.textContent = `Photo ${i + 1} sur ${L.length}`; try { const c = await fileToCanvas(f, 8192); b = await toBlob(c, 'image/' + o.f, o.q); c.width = c.height = 1; nom = `${nomDe(f)}.${ext}`; if (L.length > 1) await z.ajoute(nom, b); n++; } catch (e) { console.warn(e); rates.push(f.name); } prog((i + 1) / L.length); }
    if (!n) throw new Error('Aucune photo lisible.'); if (L.length > 1) { b = z.fin(); nom = 'Photos.zip'; } telecharge(b, nom); W.info.textContent = `${n} photo${s(n)} convertie${s(n)} · ${poids(b.size)}` + (rates.length ? ` · illisible${s(rates.length)} : ${rates.join(', ')}` : ''); });
  const q = dial({ label: 'Qualité', min: 40, max: 100, def: 92, value: 92, unit: ' %', oninput: v => { o.q = v / 100; } }); W.d.querySelector('.pzone .pzone').append(q);
}
/** Fenêtre « Convertir » de l'accueil. */
export function convertisseur() {
  const b = (n, sub, ic, fn) => h('button.act', { type: 'button', onclick: () => { d.close(); fn().catch(e => { console.error(e); toast(e.message); }); } }, icon(ic), h('span', {}, h('b', {}, n), h('small', {}, sub))), d = dialog('Convertir', [h('.acts', {}, b('Vidéo vers MP4', 'Taille et cadence au choix', 'ph:file-video', versMp4), b('MOV vers MP4', 'iPhone et Mac, sans perte', 'ph:film-reel', () => import('./remux.js').then(m => m.versMp4De('mov'))), b('MKV vers MP4', 'Films, choix de la piste sonore', 'ph:film-strip', () => import('./remux.js').then(m => m.versMp4De('mkv'))), b('Vidéo vers GIF', 'Jusqu’à 15 secondes', 'ph:gif', versGif), b('Image vers SVG', 'Logo, dessin, icône', 'ph:bezier-curve', versSvg), b('HEIC vers JPG', 'Photos d’iPhone', 'ph:device-mobile', heicVersJpg)), h('p.hint', {}, 'Tes fichiers restent sur ton appareil.')]); d.classList.add('cr');
}

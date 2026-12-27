// Vidéo IA : les outils photo passés sur chaque image d'un court extrait.
import { mkCanvas, resized, addBitmap, bitmaps, clamp } from './state.js';
import { h, pill, seg, dial, pickFiles, busy } from './ui.js';
import { atelier, ouvre, libere, nomDe } from './convertir.js';
import { cale, filme } from './moteur.js';
import { morceau } from './son.js';
import { joue, traite } from './serie.js';
import { comprend, motsCompris } from './flux.js';
import { auto } from './tools/photo.js';
import { bruit } from './tools/couleur.js';
import { poids, telecharge } from './fichier.js';
import * as ai from './ai.js';

const S = L => L.map(([id, label]) => ({ id, label })), sec = v => v.toFixed(1).replace('.', ',') + ' s';
const MODES = [['restaure', 'Restaurer'], ['agrandit', 'Agrandir ×2'], ['efface', 'Effacer'], ['style', 'Styliser'], ['consigne', 'Consigne']];
const AIDE = {
  restaure: 'Retire le grain, puis corrige la lumière et les couleurs. Les réglages sont mesurés une fois, pour éviter que la lumière saute.',
  agrandit: 'Double la définition avec le modèle d’agrandissement. L’extrait est d’abord ramené à 640 px au plus.',
  efface: 'Trace un cadre autour de l’objet à effacer. Le cadre reste fixe : idéal pour un logo, une date ou un objet immobile.',
  style: 'Repeint chaque image dans le style d’un tableau.',
  consigne: 'Sépare les demandes par « puis ». Compris : ' + motsCompris.filter(m => !/visages|dépixelise|flou/.test(m)).join(', ') + '.',
};
/** Traitement d'une image, préparé sur la première : les mesures ne changent plus ensuite. */
async function prepare(o, c0) {
  const mesure = c => { const id = addBitmap(c, true); try { return auto({ bmp: id }); } finally { bitmaps.delete(id); } }, force = c => clamp(bruit(c) / 255 * 1.35, .03, .2);
  if (o.mode === 'agrandit') return c => ai.upscale(c, 2);
  if (o.mode === 'efface') { const m = mkCanvas(c0.width, c0.height), r = o.cadre; m.getContext('2d').fillRect(r.x * m.width, r.y * m.height, r.w * m.width, r.h * m.height); return c => ai.erase(c, m); }
  if (o.mode === 'style') return c => joue(c, [{ id: 'tableau', o: { v: o.tableau } }]);
  const L = o.mode === 'restaure' ? [{ id: 'grain', o: { v: '1' } }, { id: 'auto', o: {} }] : comprend(o.texte), fixes = []; let c = c0;
  for (const s of L) { let f; if (s.id === 'grain') { const k = force(c); f = q => ai.debruite(q, k); } else if (s.id === 'auto') { const adj = mesure(c); f = q => traite(q, { adj }); } else f = q => joue(q, [s]); fixes.push(f); if (s !== L.at(-1)) { c = await f(c); c._opaque ??= true; } }
  return async q => { for (const f of fixes) { q = await f(q); q._opaque ??= true; } return q; };
}
export async function videoIA() {
  const [f] = await pickFiles(false, 'video/*,.mkv,.mov,.webm'); if (!f) return; const m = await ouvre(f), v = m._v;
  const o = { mode: 'restaure', a: 0, d: Math.min(3, m.dur), fps: 12, cote: 480, tableau: 'nuit', texte: '', cadre: { x: .35, y: .35, w: .3, h: .3 } }, vue = mkCanvas(1, 1), K = Math.min(1, 560 / Math.max(m.w, m.h)); vue.className = 'gvue'; vue.width = Math.round(m.w * K); vue.height = Math.round(m.h * K); vue.style.touchAction = 'none'; vue.setAttribute('role', 'img'); vue.setAttribute('aria-label', 'Aperçu de la vidéo');
  const base = mkCanvas(vue.width, vue.height), x = vue.getContext('2d'); let file = Promise.resolve(), avant = false;
  /** Les lectures passent l'une après l'autre : une vidéo n'a qu'une position. */
  const lit = (t, c) => file = file.catch(() => {}).then(async () => { await cale(v, clamp(t, 0, Math.max(0, m.dur - .02))); const y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(v, 0, 0, c.width, c.height); return c; });
  const peint = () => { x.drawImage(base, 0, 0); if (o.mode !== 'efface' || avant) return; const r = o.cadre, [X, Y, W, H] = [r.x * vue.width, r.y * vue.height, r.w * vue.width, r.h * vue.height]; x.fillStyle = 'rgba(227,11,92,.35)'; x.fillRect(X, Y, W, H); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(X, Y, W, H); };
  const montre = async () => { avant = false; try { await lit(o.a, base); peint(); } catch (e) { W.info.textContent = e.message; } };
  let dep; const ou = e => { const b = vue.getBoundingClientRect(); return [clamp((e.clientX - b.left) / b.width, 0, 1), clamp((e.clientY - b.top) / b.height, 0, 1)]; }, tire = e => { if (!dep) return; const [a, b] = ou(e); o.cadre = { x: Math.min(a, dep[0]), y: Math.min(b, dep[1]), w: Math.abs(a - dep[0]), h: Math.abs(b - dep[1]) }; peint(); };
  vue.onpointerdown = e => { if (o.mode !== 'efface') return; vue.setPointerCapture(e.pointerId); if (avant) montre(); dep = ou(e); tire(e); }; vue.onpointermove = tire; vue.onpointerup = vue.onpointercancel = () => { dep = null; };
  const taille = () => { const k = Math.min(1, (o.mode === 'agrandit' ? Math.min(640, o.cote) : o.cote) / Math.max(m.w, m.h)); return [Math.max(2, Math.round(m.w * k / 2) * 2), Math.max(2, Math.round(m.h * k / 2) * 2)]; }, nb = () => Math.max(1, Math.round(Math.min(o.d, m.dur - o.a) * o.fps));
  const plus = h('.pzone'), aide = h('p.hint'), dit = () => { const [w, H] = taille(), g = o.mode === 'agrandit' ? 2 : 1; W.info.textContent = `${nb()} images · ${w * g} × ${H * g} px`; };
  const champ = h('input.search', { 'aria-label': 'Consigne vidéo', placeholder: 'Ex. débruite puis noir et blanc', maxLength: 200, oninput: e => { o.texte = e.target.value; } }), tableaux = h('select.search', { 'aria-label': 'Tableau', onchange: e => { o.tableau = e.target.value; } }, [['nuit', 'Nuit étoilée'], ['vague', 'La vague'], ['cri', 'Le cri'], ['nympheas', 'Nymphéas'], ['kandinsky', 'Abstrait'], ['baiser', 'Le baiser']].map(([a, b]) => h('option', { value: a }, b)));
  const modes = h('.row.center.wrap', { role: 'group', 'aria-label': 'Traitement' }, MODES.map(([id, n]) => pill(n, () => mode(id), { on: id === o.mode })));
  const mode = id => { [...modes.children].forEach((b, i) => b.setAttribute('aria-pressed', String(MODES[i][0] === id))); o.mode = id; aide.textContent = AIDE[id]; plus.replaceChildren(...(id === 'style' ? [tableaux] : id === 'consigne' ? [champ] : [])); avant = false; peint(); dit(); };
  const verifie = () => { if (o.mode === 'consigne') { const L = comprend(o.texte); if (!L) throw new Error('Consigne non comprise. Reprends les mots de la liste.'); if (L.some(s => ['fond', 'visages', 'depixel', 'restovis', 'deflou'].includes(s.id))) throw new Error('Cette demande existe pour les photos, pas pour la vidéo.'); } if (o.mode === 'efface' && (o.cadre.w < .01 || o.cadre.h < .01)) throw new Error('Trace un cadre sur la vidéo.'); };
  const silence = async fn => { busy.muet = true; try { return await fn(); } finally { busy.muet = false; } };
  const image = async t => { const c = await lit(t, mkCanvas(...taille())); c._opaque = true; return c; };
  const essai = h('button.pill', { type: 'button', onclick: async () => { essai.disabled = W.go.disabled = true; corps.inert = true; try { verifie(); W.info.textContent = 'Essai sur une image…'; const r = await silence(async () => { const c = await image(o.a); return (await prepare(o, c))(c); }); if (W.ferme) return; avant = true; x.clearRect(0, 0, vue.width, vue.height); const k = Math.min(vue.width / r.width, vue.height / r.height); x.drawImage(r, (vue.width - r.width * k) / 2, (vue.height - r.height * k) / 2, r.width * k, r.height * k); W.info.textContent = 'Essai prêt.'; } catch (e) { W.info.textContent = e.message; } finally { essai.disabled = W.go.disabled = false; corps.inert = false; } } }, 'Essayer une image');
  const corps = h('.pzone', {}, h('.row.center', {}, vue), modes, aide, plus, h('.dials.two', {}, dial({ label: 'Début', min: 0, max: Math.max(.1, m.dur - .3), step: .1, value: 0, def: 0, fmt: sec, oninput: t => { o.a = t; dit(); }, onchange: montre }), dial({ label: 'Durée', min: .2, max: Math.max(.3, Math.min(10, m.dur)), step: .1, value: o.d, def: 3, fmt: sec, oninput: t => { o.d = t; dit(); } })), h('.row.center.wrap', {}, seg(S([[320, '320 px'], [480, '480 px'], [720, '720 px']]), o.cote, t => { o.cote = t; dit(); }), seg(S([[8, '8 i/s'], [12, '12 i/s'], [24, '24 i/s']]), o.fps, t => { o.fps = t; dit(); })), h('.row.center', {}, essai), h('p.hint', {}, 'Tout se passe sur ton appareil. Compte une à plusieurs secondes par image : commence par un court extrait.'));
  const W = atelier('Vidéo IA', corps, 'Traiter la vidéo', async (prog, stop) => {
    verifie(); corps.inert = essai.disabled = true;
    try {
      await m.son; const n = nb(), du = n / o.fps, son = m.buf ? morceau(m.buf, o.a, Math.min(m.buf.duration, o.a + du)) : null, t0 = performance.now();
      const b = await silence(async () => { W.info.textContent = 'Préparation du modèle…'; const c0 = await image(o.a), fait = await prepare(o, c0); if (stop()) return null; const r0 = await fait(c0); if (stop()) return null; return filme({ w: r0.width, h: r0.height, fps: o.fps, n, son, image: async i => i ? fait(await image(o.a + i / o.fps)) : r0 }, k => { prog(k); const i = Math.round(k * n), reste = (performance.now() - t0) / 1000 * (1 - k) / k; W.info.textContent = `Image ${i} sur ${n}` + (i > 2 && i < n ? ` · encore ${reste > 90 ? Math.round(reste / 60) + ' min' : Math.ceil(reste) + ' s'}` : ''); }, stop); });
      if (!b) return; telecharge(b, `${nomDe(f)} - ${MODES.find(q => q[0] === o.mode)[1]}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`); W.info.textContent = `Vidéo enregistrée · ${poids(b.size)}`;
    } finally { corps.inert = essai.disabled = false; }
  });
  W.fin = () => { libere(m); busy.muet = false; }; mode('restaure'); montre();
}

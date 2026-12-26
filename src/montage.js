// Montage : plusieurs clips, transitions, textes, stickers, musique et voix, enregistrés sur l'appareil.
import { mkCanvas, resized, uid, clamp, fileToCanvas, toBlob, isTouch } from './state.js';
import { h, icon, btn, pill, round, rail, dial, seg, colors, dialog, toast, pickFiles, reveal } from './ui.js';
import { choisirSticker, loadFont } from './tools/objects.js';
import { FONTS } from './fonts.js';
import { cale, plan, dims, dureeClip, tempsSource, actif, boite, lecteur, exporte, formats, debitDe, prepare, oublie, TRANS, ANIMT, FILTRES } from './moteur.js';
import { decode, morceau, wav } from './son.js';
import { lire, tout, ecrire, effacer, effacerSous, cles } from './depot.js';
import { propre, poids, telecharge, partage } from './fichier.js';

const temps = s => { const t = Math.max(0, Math.round(s * 10) / 10); return Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0').replace('.', ','); };
const secondes = s => (Math.round(s * 100) / 100).toFixed(s < 10 ? 2 : 1).replace('.', ',') + ' s', fois = v => '×' + String(Math.round(v * 100) / 100).replace('.', ',');
const neuf = o => ({ id: uid(), name: 'Montage', ratio: 0, clips: [], elems: [], musique: null, voix: [], vol: { clips: 1, musique: .7, voix: 1 }, ...o });
export const listeMontages = async () => (await tout('montages')).sort((a, b) => b.modified - a.modified);
export async function supprimeMontage(id) { await effacer('montages', id); await effacerSous('medias', id + '/'); }
export async function renommeMontage(id, name) { const m = await lire('montages', id); m.name = m.p.name = name; await ecrire('montages', m); }

/** Lit un fichier et en tire un média utilisable : {id, type, blob, url | img, w, h, dur, son, buf, vues}. */
async function media(blob, name, id = uid(), type) {
  type ||= /^image\//.test(blob.type) ? 'image' : /^audio\//.test(blob.type) ? 'audio' : 'video'; const m = { id, type, blob, name: name || '', vues: [] };
  if (type === 'image') { m.img = await fileToCanvas(blob, 2560); m.w = m.img.width; m.h = m.img.height; m.dur = 3600; m.vues = [resized(m.img, 160)]; return m; }
  if (type === 'audio') { m.buf = await decode(blob); if (!m.buf) throw new Error(`Son illisible : ${name || 'fichier'}.`); m.dur = m.buf.duration; return m; }
  m.url = URL.createObjectURL(blob); const v = h('video', { muted: true, playsInline: true, preload: 'auto' }); v.muted = true; m._v = v;
  try {
    await new Promise((ok, ko) => { const T = setTimeout(() => ko(new Error(`${name} met trop de temps à s’ouvrir.`)), 25000), f = g => () => { clearTimeout(T); g(); }; v.onloadedmetadata = f(ok); v.onerror = f(() => ko(new Error(`${name} n’est pas lisible par ce navigateur. Essaie un MP4 (H.264) ou un WebM.`))); v.src = m.url; });
    if (!Number.isFinite(v.duration)) { v.currentTime = 1e9; await new Promise((ok, ko) => { const T = setTimeout(() => ko(new Error(`Durée de ${name} inconnue.`)), 15000); v.ondurationchange = () => { if (Number.isFinite(v.duration)) { clearTimeout(T); ok(); } }; }); }
    if (!v.videoWidth || !(v.duration > 0)) throw new Error(`${name} ne contient pas d’image.`); m.w = v.videoWidth; m.h = v.videoHeight; m.dur = v.duration;
  } catch (e) { URL.revokeObjectURL(m.url); v.removeAttribute('src'); throw e; }
  return m;
}
/** Vignettes de la frise, puis son : calculés après l'ouverture pour ne pas la retarder. */
function complete(m, fini) {
  if (m.type !== 'video') return; const v = m._v; delete m._v; m.son = decode(m.blob).then(b => { m.buf = b; });
  (async () => { const n = clamp(Math.ceil(m.dur / 2), 1, 10); for (let i = 0; i < n && !m.mort; i++) { await cale(v, m.dur * (i + .5) / n); const c = mkCanvas(120 * Math.min(1, m.w / m.h), 120 * Math.min(1, m.h / m.w)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); m.vues.push(c); fini(); } })().catch(e => console.warn(e)).finally(() => { v.removeAttribute('src'); v.load(); });
}

/** Enregistre en WAV le son d'une vidéo, sans ouvrir de montage. */
export async function extraireSon() {
  const [f] = await pickFiles(false, 'video/*,audio/*'); if (!f) return; const info = h('p.meta', { role: 'status' }, 'Lecture du son…'), bar = h('.bbar', {}, h('i')), d = dialog('Extraire le son', [h('p', {}, f.name), bar, info]); let ferme = false; d.onclosed = () => { ferme = true; };
  const b = await decode(f); bar.hidden = true; if (ferme) return; if (!b) { info.textContent = 'Aucun son lisible dans ce fichier.'; return; }
  info.textContent = `Durée ${temps(b.duration)} · WAV ${poids(b.length * b.numberOfChannels * 2 + 44)}`; const son = wav(b), nom = propre(f.name.replace(/\.\w+$/, '')) + '.wav', u = URL.createObjectURL(son); d.onclosed = () => URL.revokeObjectURL(u);
  d.querySelector('.dbody').append(h('audio', { controls: true, src: u, style: { width: '100%' } })); d.append(h('footer', {}, pill('Enregistrer le WAV', () => { telecharge(son, nom); toast('Son enregistré.'); }, { cls: 'big solid', icon: 'ph:download-simple' })));
}
/** Nouveau montage à partir de fichiers choisis. */
export async function nouveauMontage(apres) { const f = await pickFiles(true, 'video/*,image/*'); if (f.length) return ouvre(neuf({ name: propre(f[0].name.replace(/\.\w+$/, '')).slice(0, 50) }), f, apres); }
export async function diaporama(apres) { const f = await pickFiles(true); if (f.length) return ouvre(neuf({ name: 'Diaporama', ratio: 16 / 9 }), f, apres, true); }
export async function ouvreMontage(id, apres) { const m = await lire('montages', id); if (!m) throw new Error('Montage introuvable.'); return ouvre(m.p, null, apres); }

async function ouvre(p, fichiers, apres, diapo) {
  const medias = new Map(), cv = h('canvas.mcv', { 'aria-label': 'Aperçu du montage', tabIndex: 0 }), scene = h('.mscene', {}, cv), etatEl = h('p.mvide', { role: 'status' }, 'Ouverture…'), frise = h('.mfrise'), bande = h('.mbande'), pan = h('.mpan'), zone = h('.mzone');
  let sel = null, pps = 50, hist = [], hi = -1, saveT, ferme = false, L, enreg = null, auto = 0, change = false, onglet = null;
  const pos = h('input.mpos', { type: 'range', min: 0, step: .01, value: 0, 'aria-label': 'Position dans le montage' }), h1 = h('output.mtemps'), play = btn('Lire', 'ph:play', () => basc(), 'ibtn mplay'), undo = btn('Annuler l’action', 'ph:arrow-u-up-left', () => va(-1), 'ibtn'), redo = btn('Rétablir', 'ph:arrow-u-up-right', () => va(1), 'ibtn');
  const exp = h('button.cta', { type: 'button', onclick: () => exporter() }, 'Exporter'), nom = h('input.mnom', { value: p.name, maxLength: 60, 'aria-label': 'Nom du montage', onchange: () => { p.name = nom.value.trim() || 'Montage'; nom.value = p.name; commit(); } });
  scene.append(etatEl); frise.append(bande); const d = dialog('Montage', [scene, h('.mbar', {}, play, h1, pos, undo, redo, btn('Réduire la frise', 'ph:magnifying-glass-minus', () => zoom(1 / 1.5), 'ibtn mz'), btn('Agrandir la frise', 'ph:magnifying-glass-plus', () => zoom(1.5), 'ibtn mz')), h('.mtl', {}, frise, h('i.mtete', { 'aria-hidden': 'true' })), pan, zone]);
  d.classList.add('mtg'); const tete = d.querySelector('header'); tete.querySelector('h2').hidden = true; tete.prepend(tete.querySelector('.ibtn'), nom); tete.append(exp); exp.disabled = true;
  d.addEventListener('cancel', e => { if (e.target === d && (enreg || sel)) { e.preventDefault(); if (enreg) enreg(); else choisit(null); } }); d.addEventListener('close', e => { if (e.target === d) finit(); });

  /* ----- état ----- */
  L = lecteur(p, medias, cv); L.ontemps = t => { affiche(t); }; L.onetat = v => { play.replaceChildren(icon(v ? 'ph:pause' : 'ph:play')); play.setAttribute('aria-label', v ? 'Pause' : 'Lire'); play.title = v ? 'Pause' : 'Lire'; if (!v) enreg?.(); };
  const basc = () => { if (enreg) return enreg(); L.joue_ ? L.pause() : L.joue().catch(e => toast(e.message)); };
  const objet = () => sel && (sel.k === 'clip' || sel.k === 'trans' ? p.clips : sel.k === 'voix' ? p.voix : p.elems).find(o => o.id === sel.id);
  const affiche = t => { h1.textContent = temps(t) + ' / ' + temps(L.plan.duree); pos.value = t; const x = Math.round(t * pps); auto = x; if (Math.abs(frise.scrollLeft - x) > .5) frise.scrollLeft = x; };
  const taille = () => { const [w, H] = dims(p, medias, isTouch ? 480 : 640); if (cv.width !== w || cv.height !== H) { cv.width = w; cv.height = H; } };
  /** Après un changement : l'aperçu et la frise suivent. fin = false pendant un glissement. */
  const maj = (fin = true) => { const pl = plan(p); taille(); L.change(); pos.max = Math.max(.01, pl.duree); exp.disabled = !p.clips.length; etatEl.hidden = !!p.clips.length; if (!p.clips.length) etatEl.textContent = 'Ajoute une vidéo ou une photo.'; dessineFrise(); affiche(L.t); if (fin) commit(); };
  const commit = () => { const s = JSON.stringify(p); if (s === hist[hi]) return; hist.length = hi + 1; hist.push(s); if (hist.length > 80) hist.shift(); hi = hist.length - 1; undo.disabled = hi < 1; redo.disabled = true; if (hi || fichiers) { change = true; clearTimeout(saveT); saveT = setTimeout(sauve, 900); } };
  const va = n => { if (hi + n < 0 || hi + n >= hist.length || enreg) return; hi += n; const q = JSON.parse(hist[hi]); for (const k of Object.keys(p)) delete p[k]; Object.assign(p, q); nom.value = p.name; if (sel && !objet()) sel = null; maj(false); panneau(); undo.disabled = hi < 1; redo.disabled = hi >= hist.length - 1; change = true; clearTimeout(saveT); saveT = setTimeout(sauve, 900); };
  const vignette = async () => { const k = Math.min(1, 320 / Math.max(cv.width, cv.height)), c = mkCanvas(cv.width * k, cv.height * k); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); return toBlob(c, 'image/webp', .8); };
  let ecrit = Promise.resolve();
  const sauve = () => { clearTimeout(saveT); if (!change) return ecrit; change = false; const q = JSON.parse(JSON.stringify(p)), du = L.plan.duree, w = cv.width, H = cv.height, th = p.clips.length ? vignette() : null; return ecrit = ecrit.then(async () => { await ecrire('montages', { id: q.id, name: q.name, modified: Date.now(), p: q, thumb: await th, duree: du, w, h: H }); }).catch(e => { console.error(e); toast(e.name === 'QuotaExceededError' ? 'Plus assez de place sur cet appareil : le montage n’est pas enregistré.' : 'Le montage n’a pas pu être enregistré.'); }); };
  const garde = async m => { medias.set(m.id, m); complete(m, () => { if (!ferme) { clearTimeout(garde.T); garde.T = setTimeout(dessineFrise, 120); } }); try { await ecrire('medias', { blob: m.blob, name: m.name, type: m.type }, p.id + '/' + m.id); } catch (e) { console.error(e); toast('Plus assez de place : ce fichier ne sera pas là à la réouverture.'); } };
  async function finit() {
    ferme = true; enreg?.(true); document.removeEventListener('visibilitychange', cache); removeEventListener('pagehide', sauve); RO.disconnect(); await sauve(); L.ferme(); const vus = new Set([...p.clips.map(c => c.m), ...p.voix.map(v => v.m), ...p.elems.map(e => e.m), p.musique?.m]);
    try { for (const k of await cles('medias', p.id + '/')) if (!vus.has(k.slice(p.id.length + 1))) await effacer('medias', k); } catch (e) { console.warn(e); }
    medias.forEach(m => { m.mort = true; if (m.url) URL.revokeObjectURL(m.url); }); oublie(); apres?.();
  }
  const cache = () => { if (document.hidden) { L.pause(); sauve(); } }; document.addEventListener('visibilitychange', cache); addEventListener('pagehide', sauve);

  /* ----- ajout ----- */
  async function ajoute(fs, ou = p.clips.length) {
    let n = 0; const tot = fs.length; etatEl.hidden = false; for (const f of fs) { if (ferme) return; etatEl.textContent = tot > 1 ? `Ouverture ${++n} sur ${tot}…` : 'Ouverture…'; try { const m = await media(f, f.name); if (m.type === 'audio') { toast('Ajoute les sons avec Musique.'); continue; } await garde(m); p.clips.splice(ou++, 0, { id: uid(), m: m.id, a: 0, b: m.type === 'image' ? 3 : m.dur, v: 1, vol: 1, cadre: 'flou', ...(diapo ? { ken: 1 + ou % 2, tr: { id: 'fondu', d: .7 } } : {}) }); taille(); L.change(); etatEl.hidden = true; dessineFrise(); etatEl.hidden = n >= tot || tot < 2; } catch (e) { console.warn(e); toast(e.message); } }
    maj();
  }
  const enFace = () => { const t = L.t, e = [...L.plan.L].reverse().find(e => t >= e.t && t < e.t + e.d) || L.plan.L.at(-1); return e; };
  const ajouteElem = e => { const reste = L.plan.duree - L.t, d0 = Math.min(3, Math.max(.5, L.plan.duree)); const x = { id: uid(), t: reste < .5 ? Math.max(0, L.plan.duree - d0) : L.t, x: .5, y: .5, s: .1, r: 0, anim: 'fondu', ...e }; x.d = Math.max(.3, Math.min(d0, L.plan.duree - x.t)); p.elems.push(x); sel = { k: 'elem', id: x.id }; maj(); panneau(); if (!L.joue_) L.va(Math.min(x.t + Math.min(.6, x.d / 2), L.plan.duree)).then(() => affiche(L.t)); };

  /* ----- frise ----- */
  const zoom = k => { pps = clamp(pps * k, 6, 240); dessineFrise(); affiche(L.t); };
  function dessineFrise() {
    if (ferme) return; const pl = L.plan, w = pl.duree * pps; bande.style.width = w + 'px'; bande.style.marginInline = 'calc(50% - 0px)'; const pose = (e, x, l) => { e.style.left = x + 'px'; e.style.width = Math.max(8, l) + 'px'; return e; };
    const pasT = [.5, 1, 2, 5, 10, 30, 60, 120].find(s => s * pps >= 56) || 300, regle = h('.mregle'); for (let t = 0; t <= pl.duree; t += pasT) regle.append(h('span', { style: { left: t * pps + 'px' } }, pasT < 1 ? secondes(t).replace(' s', '') : Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0')));
    const R1 = h('.mrang.clips'); pl.L.forEach((e, i) => {
      const m = medias.get(e.c.m), S = pl.L[i + 1], l = (S ? S.t : e.t + e.d) - e.t, b = pose(h('button.mclip', { type: 'button', 'aria-label': `Clip ${i + 1}, ${secondes(e.d)}`, 'aria-pressed': String(sel?.k === 'clip' && sel.id === e.c.id), onclick: () => b._g || choisit({ k: 'clip', id: e.c.id }) }), e.t * pps, l * pps - 2), g = mkCanvas(clamp(l * pps, 8, 1600), 52), x = g.getContext('2d');
      if (m?.vues.length) for (let X = 0; X < g.width; X += 52) { const s = tempsSource(e.c, X / pps * (l * pps / g.width)), k = m.vues[clamp(Math.floor(s / m.dur * m.vues.length), 0, m.vues.length - 1)], z = Math.max(52 / k.width, 52 / k.height); x.save(); x.beginPath(); x.rect(X, 0, 52, 52); x.clip(); x.drawImage(k, X + 26 - k.width * z / 2, 26 - k.height * z / 2, k.width * z, k.height * z); x.restore(); }
      b.append(g, h('span', {}, [m ? '' : 'Fichier absent', e.c.inv && '◄', e.c.v !== 1 && fois(e.c.v), !e.c.vol && m?.type === 'video' && 'muet'].filter(Boolean).join(' '))); glisse(b, e, i); R1.append(b);
      if (i) R1.append(h('button.mtr', { type: 'button', class: e.tr ? 'on' : '', style: { left: (e.t + e.tr / 2) * pps + 'px' }, 'aria-label': `Transition entre les clips ${i} et ${i + 1}`, title: 'Transition', 'aria-pressed': String(sel?.k === 'trans' && sel.id === e.c.id), onclick: () => choisit({ k: 'trans', id: e.c.id }) }, icon(e.tr ? 'ph:arrows-left-right' : 'ph:plus')));
    });
    const rangs = [], place = (e, du) => { let r = rangs.find(r => r.fin <= e.t + .001); if (!r) rangs.push(r = { el: h('.mrang'), fin: 0 }); r.fin = e.t + du; return r.el; };
    for (const e of [...p.elems].sort((a, b) => a.t - b.t)) { const b = pose(h('button.mbarre', { type: 'button', class: e.type, 'aria-pressed': String(sel?.k === 'elem' && sel.id === e.id), onclick: () => b._g || choisit({ k: 'elem', id: e.id }) }, icon(e.type === 'texte' ? 'ph:text-t' : 'ph:sticker'), e.type === 'texte' ? e.txt : 'Sticker'), e.t * pps, e.d * pps - 2); decale(b, e); place(e, e.d).append(b); }
    const V = h('.mrang'); for (const e of p.voix) { const m = medias.get(e.m), b = pose(h('button.mbarre.voix', { type: 'button', 'aria-pressed': String(sel?.k === 'voix' && sel.id === e.id), onclick: () => b._g || choisit({ k: 'voix', id: e.id }) }, icon('ph:microphone'), 'Voix'), e.t * pps, Math.min(m?.dur || 1, pl.duree - e.t) * pps - 2); decale(b, e); V.append(b); }
    const M = h('.mrang'); if (p.musique) { const m = medias.get(p.musique.m), l = p.musique.boucle ? pl.duree : Math.min(pl.duree, (m?.dur || 0) - (p.musique.a || 0)); M.append(pose(h('button.mbarre.musique', { type: 'button', 'aria-pressed': String(onglet === 'musique'), onclick: () => { choisit(null); onglets.musique(); } }, icon('ph:music-notes'), m?.name || 'Musique'), 0, l * pps - 2)); }
    bande.replaceChildren(regle, R1, ...rangs.map(r => r.el), ...(p.voix.length ? [V] : []), ...(p.musique ? [M] : []));
  }
  /** Glisser après un appui long au doigt, tout de suite à la souris. */
  function saisie(b, { bouge, lache }) {
    let s = null; b.addEventListener('touchmove', e => { if (s?.on && e.cancelable) e.preventDefault(); }, { passive: false }); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('pointerdown', e => { if (e.button || enreg) return; const x0 = e.clientX; s = { x: x0, on: false, sc: frise.scrollLeft }; b._g = false; const prend = () => { if (!s) return; s.on = true; b._g = true; L.pause(); b.classList.add('prise'); navigator.vibrate?.(12); }; if (e.pointerType !== 'mouse') s.T = setTimeout(prend, 320); try { b.setPointerCapture(e.pointerId); } catch { /* geste déjà fini */ }
      const mv = q => { if (!s) return; const dx = q.clientX - x0; if (!s.on) { if (Math.abs(dx) < 7) return; if (e.pointerType !== 'mouse') return fin(); prend(); } bouge(dx); }, fin = q => { clearTimeout(s?.T); const on = s?.on; s = null; b.classList.remove('prise'); b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', fin); b.removeEventListener('pointercancel', fin); if (on) { lache(q?.type === 'pointercancel'); setTimeout(() => { b._g = false; }); } };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); });
  }
  function glisse(b, e, i) {
    let vers = i; const marque = h('i.mmarque'); saisie(b, { bouge(dx) { b.style.transform = `translateX(${dx}px)`; const c = (e.t + e.d / 2) * pps + dx, LL = L.plan.L; vers = LL.filter((o, j) => j !== i && (o.t + o.d / 2) * pps < c).length; const autres = LL.filter((_, j) => j !== i), a = autres[vers]; marque.style.left = (a ? a.t : autres.at(-1) ? autres.at(-1).t + autres.at(-1).d : 0) * pps + 'px'; b.parentNode.append(marque); }, lache(annule) { marque.remove(); b.style.transform = ''; if (!annule && vers !== i) deplace(i, vers); } });
  }
  const deplace = (i, j) => { if (j < 0 || j >= p.clips.length) return; const [c] = p.clips.splice(i, 1); p.clips.splice(j, 0, c); maj(); };
  const decale = (b, e) => { const t0 = e.t; saisie(b, { bouge(dx) { e.t = clamp(t0 + dx / pps, 0, Math.max(0, L.plan.duree - .3)); b.style.left = e.t * pps + 'px'; }, lache(annule) { if (annule) e.t = t0; maj(); panneau(); } }); };
  frise.addEventListener('scroll', () => { if (Math.abs(frise.scrollLeft - auto) < 2 || !p.clips.length) return; if (L.joue_) { if (!frise._doigt) return; L.pause(); } auto = frise.scrollLeft; const t = auto / pps; L.va(t); h1.textContent = temps(L.t) + ' / ' + temps(L.plan.duree); pos.value = L.t; });
  frise.addEventListener('pointerdown', () => { frise._doigt = true; }); for (const n of ['pointerup', 'pointercancel']) frise.addEventListener(n, () => setTimeout(() => { frise._doigt = false; }, 700)); frise.addEventListener('wheel', e => { frise._doigt = true; clearTimeout(frise._w); frise._w = setTimeout(() => { frise._doigt = false; }, 300); if (!e.deltaX && !e.ctrlKey && frise.scrollHeight <= frise.clientHeight) { frise.scrollLeft += e.deltaY; e.preventDefault(); } if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
  bande.addEventListener('click', e => { if (e.target.closest('button')) return; const r = bande.getBoundingClientRect(); L.va((e.clientX - r.left) / pps).then(() => affiche(L.t)); if (sel) choisit(null); });
  pos.oninput = () => { L.pause(); L.va(+pos.value); affiche(L.t); };
  const RO = new ResizeObserver(() => affiche(L.t)); RO.observe(frise);

  /* ----- aperçu : déplacer textes et stickers ----- */
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.addEventListener('pointerdown', e => {
    if (e.button || enreg) return; const [x, y] = pt(e), g = cv.getContext('2d'), W = cv.width, H = cv.height, touche = o => { const b = boite(g, o, W, H, medias), dx = (x - o.x) * W, dy = (y - o.y) * H, a = -(o.r || 0) * Math.PI / 180, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), mg = Math.min(W, H) * .03; return Math.abs(u) < b.w / 2 + mg && Math.abs(v) < b.h / 2 + mg; }, o = [...p.elems].reverse().find(o => actif(o, L.t) && touche(o));
    if (!o) { if (!L.joue_ && sel?.k === 'elem') return choisit(null); return basc(); } L.pause(); if (sel?.id !== o.id) choisit({ k: 'elem', id: o.id }); const x0 = o.x, y0 = o.y; let b = false; cv.setPointerCapture(e.pointerId);
    const mv = q => { const [a, c] = pt(q); b = true; o.x = clamp(x0 + a - x, 0, 1); o.y = clamp(y0 + c - y, 0, 1); if (Math.abs(o.x - .5) < .015) o.x = .5; if (Math.abs(o.y - .5) < .015) o.y = .5; L.peint(); }, up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); if (b) commit(); };
    cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  });
  d.addEventListener('keydown', e => { if (e.target.closest('dialog') !== d || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target !== pos) return; const k = e.key; if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); basc(); } if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); va(e.shiftKey ? 1 : -1); } if (k === 'Delete' && sel && sel.k !== 'trans') supprime(); if (/^Arrow(Left|Right)$/.test(k) && !e.target.closest('.dial') && e.target !== pos) { e.preventDefault(); L.pause(); L.va(L.t + (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)); affiche(L.t); } });

  /* ----- panneaux ----- */
  const choisit = s => { if (enreg) return; sel = s; dessineFrise(); panneau(); };
  const vue = (...k) => zone.replaceChildren(...k.flat().filter(Boolean)), D = (label, val, { suite, ...o }, fn) => dial({ label, value: val, ...o, oninput: v => { fn(v); maj(false); suite?.(); }, onchange: () => maj() });
  const boutons = (L0, k) => { onglet = null; const r = rail(L0.filter(Boolean).map(([id, n, ic, fn, o]) => { const b = round(n, ic, () => { if (o?.act) return fn(); onglet = id; [...r.children].forEach(c => c.classList.toggle('on', c === b)); reveal(b); fn(); }, { cls: o?.cls }); b.dataset.o = id; return b; }), 'opts'); pan.replaceChildren(...(k ? [btn('Retour', 'ph:caret-left', () => choisit(null), 'ibtn mret')] : []), ...(L0.length ? [r] : [])); };
  const allume = id => { onglet = id; dessineFrise(); pan.querySelectorAll('[data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === id)); reveal(pan.querySelector(`[data-o="${id}"]`)); };
  const supprime = () => { const L0 = sel.k === 'clip' ? p.clips : sel.k === 'voix' ? p.voix : p.elems, i = L0.findIndex(o => o.id === sel.id); if (i < 0) return; L0.splice(i, 1); sel = null; maj(); panneau(); };
  function scinde() {
    const e = sel?.k === 'clip' ? L.plan.L.find(e => e.c.id === sel.id && L.t > e.t && L.t < e.t + e.d) || enFace() : enFace(); if (!e) return; const s = tempsSource(e.c, L.t - e.t); if (s - e.c.a < .05 * e.c.v || e.c.b - s < .05 * e.c.v) return toast('Place le trait au milieu du clip à scinder.');
    const c2 = { ...structuredClone(e.c), id: uid(), tr: null }; if (e.c.inv) { e.c.a = s; c2.b = s; } else { e.c.b = s; c2.a = s; } p.clips.splice(p.clips.indexOf(e.c) + 1, 0, c2); sel = { k: 'clip', id: c2.id }; maj(); panneau(); toast('Clip scindé.');
  }
  const montreSource = (c, s) => { const e = L.plan.L.find(e => e.c.id === c.id); if (!e) return; L.va(clamp(e.t + (c.inv ? c.b - s : s - c.a) / c.v, e.t + (e.tr || 0), e.t + e.d - .02)); affiche(L.t); };
  const onglets = {
    async musique() {
      allume('musique'); const u = p.musique, m = u && medias.get(u.m), choix = pill(u ? 'Changer de musique' : 'Choisir une musique', async () => { const [f] = await pickFiles(false, 'audio/*,.mp3,.m4a,.ogg,.wav,.flac'); if (!f) return; vue(h('p.hint', {}, 'Lecture de la musique…')); try { const m = await media(f, f.name.replace(/\.\w+$/, ''), uid(), 'audio'); await garde(m); p.musique = { m: m.id, a: 0, boucle: m.dur < L.plan.duree, fin: 1.5 }; maj(); } catch (e) { toast(e.message); } onglets.musique(); }, { icon: 'ph:music-notes', cls: u ? '' : 'solid' });
      if (!u) return vue(h('.row.center', {}, choix), h('p.hint', {}, 'MP3, M4A, WAV ou OGG depuis ton appareil.'));
      const photos = p.clips.length && p.clips.every(c => medias.get(c.m)?.type === 'image');
      vue(D('Volume', p.vol.musique * 100, { min: 0, max: 150, def: 70, unit: ' %' }, v => { p.vol.musique = v / 100; }), D('Commence à', u.a || 0, { min: 0, max: Math.max(.1, (m?.dur || 1) - 1), step: .1, fmt: temps }, v => { u.a = v; }), D('Fondu de fin', u.fin ?? 1.5, { min: 0, max: 6, step: .1, def: 1.5, fmt: secondes }, v => { u.fin = v; }),
        h('.row.center.wrap', {}, choix, pill('En boucle', e => { u.boucle = !u.boucle; e.currentTarget.setAttribute('aria-pressed', String(u.boucle)); maj(); }, { on: !!u.boucle }), photos && pill('Caler les photos dessus', () => { const du = (m?.dur || 0) - (u.a || 0), met = x => p.clips.forEach(c => { c.a = 0; c.b = x; c.v = 1; }); let b0 = .3, un = 20; met(un); if (plan(p).duree > du) for (let i = 0; i < 24; i++) { const x = (b0 + un) / 2; met(x); if (plan(p).duree < du) b0 = x; else un = x; } met(un); maj(); toast(`Chaque photo dure ${secondes(un)}.`); }), pill('Retirer', () => { p.musique = null; maj(); onglets.musique(); }, { icon: 'ph:trash' })));
    },
    voix() {
      allume('voix'); const b = pill('Enregistrer', parle, { icon: 'ph:microphone', cls: 'solid' }); vue(h('.row.center', {}, b), h('p.hint', {}, 'L’enregistrement part du trait et le montage défile sans son pendant que tu parles.'));
      async function parle() {
        if (enreg) return enreg(); if (!p.clips.length) return; if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Le micro n’est pas accessible dans ce navigateur.'); L.pause(); let flux; try { flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return toast('Micro refusé : autorise-le dans les réglages du site.'); }
        if (ferme) return flux.getTracks().forEach(t => t.stop()); if (L.t > L.plan.duree - .3) await L.va(0); const r = new MediaRecorder(flux), bouts = [], t0 = L.t; let jette = false; r.ondataavailable = e => e.data.size && bouts.push(e.data); L.muet = true;
        const arret = j => { if (enreg !== arret) return; enreg = null; jette = j === true; if (r.state !== 'inactive') r.stop(); L.pause(); }; r.onstop = async () => { flux.getTracks().forEach(t => t.stop()); L.muet = false; pan.inert = false; b.lastChild.textContent = 'Enregistrer'; if (jette || !bouts.length) return; try { const m = await media(new Blob(bouts, { type: r.mimeType }), 'Voix', uid(), 'audio'); await garde(m); p.voix.push({ id: uid(), m: m.id, t: t0 }); maj(); toast('Voix ajoutée.'); } catch (e) { toast(e.message); } };
        enreg = arret; pan.inert = true; b.lastChild.textContent = 'Arrêter'; try { r.start(); await L.joue(); } catch (e) { arret(true); toast(e.message); }
      }
    },
    volumes() { allume('volumes'); vue(D('Clips', p.vol.clips * 100, { min: 0, max: 150, def: 100, unit: ' %' }, v => { p.vol.clips = v / 100; }), D('Musique', p.vol.musique * 100, { min: 0, max: 150, def: 70, unit: ' %' }, v => { p.vol.musique = v / 100; }), D('Voix off', p.vol.voix * 100, { min: 0, max: 150, def: 100, unit: ' %' }, v => { p.vol.voix = v / 100; })); },
    format() { allume('format'); vue(h('.row.center.wrap', {}, seg([[0, 'Premier clip'], [16 / 9, '16:9'], [9 / 16, '9:16'], [1, '1:1'], [.8, '4:5'], [4 / 3, '4:3']].map(([id, label]) => ({ id, label })), p.ratio, v => { p.ratio = v; maj(); })), h('p.hint', {}, 'La résolution se choisit à l’export.')); },
  };
  const texteVue = e => { const ta = h('textarea', { rows: 2, value: e.txt, 'aria-label': 'Texte', oninput: () => { e.txt = ta.value || ' '; L.peint(); }, onchange: () => maj() }); vue(ta); if (e.txt === 'Ton texte') ta.select(); };
  function panneau() {
    zone.replaceChildren(); const o = objet(); if (!o) {
      sel = null; const rien = !p.clips.length; return boutons([['plus', 'Ajouter', 'ph:plus', async () => { const f = await pickFiles(true, 'video/*,image/*'); if (f.length) { const e = enFace(); await ajoute(f, e ? p.clips.indexOf(e.c) + 1 : 0); } }, { act: true }], ...(rien ? [] : [['scinde', 'Scinder', 'ph:scissors', scinde, { act: true }],
        ['texte', 'Texte', 'ph:text-t', () => { ajouteElem({ type: 'texte', txt: 'Ton texte', f: 'Onest', w: 700, c: '#ffffff', c2: '#111214', style: 'ombre', y: .8 }); loadFont('Onest', 700).then(() => L.peint()); }, { act: true }], ['sticker', 'Sticker', 'ph:sticker', () => { L.pause(); choisirSticker(async svg => ajouteElem({ type: 'sticker', svg, s: .3, anim: 'pop' }), async blob => { const m = await media(blob, 'Sticker', uid(), 'image'); await garde(m); ajouteElem({ type: 'sticker', m: m.id, s: .35, anim: 'pop' }); }); }, { act: true }],
        ['musique', 'Musique', 'ph:music-notes', onglets.musique], ['voix', 'Voix off', 'ph:microphone', onglets.voix], ['volumes', 'Volumes', 'ph:speaker-high', onglets.volumes], ['format', 'Format', 'ph:resize', onglets.format]])]);
    }
    const suppr = ['suppr', 'Supprimer', 'ph:trash', supprime, { act: true }];
    if (sel.k === 'trans') { boutons([], true); const L0 = TRANS.map(([id, n, ic]) => { const b = round(n, ic, () => { o.tr = id ? { id, d: o.tr?.d || .7 } : null; L0.forEach(q => q.classList.toggle('on', q === b)); du.hidden = !id; maj(); const e = L.plan.L.find(e => e.c.id === o.id); L.va(Math.max(0, e.t - .4)).then(() => id && L.joue()); setTimeout(() => { if (L.joue_ && sel?.id === o.id) L.pause(); }, ((o.tr?.d || 0) + 1.1) * 1000); }, { on: (o.tr?.id || '') === id }); return b; }), du = D('Durée', o.tr?.d || .7, { min: .2, max: 2, step: .1, def: .7, fmt: secondes }, v => { if (o.tr) o.tr.d = v; }); du.hidden = !o.tr?.id; pan.append(rail(L0, 'opts')); vue(du, h('.row.center', {}, pill('Appliquer partout', () => { p.clips.forEach((c, i) => { if (i) c.tr = o.tr ? { ...o.tr } : null; }); maj(); toast('Même transition entre tous les clips.'); }))); return; }
    if (sel.k === 'voix') { boutons([suppr], true); vue(D('Début', o.t, { min: 0, max: Math.max(.1, L.plan.duree), step: .1, fmt: temps }, v => { o.t = v; }), D('Volume des voix', p.vol.voix * 100, { min: 0, max: 150, def: 100, unit: ' %' }, v => { p.vol.voix = v / 100; })); return; }
    if (sel.k === 'elem') {
      const duree = () => vue(D('Début', o.t, { min: 0, max: Math.max(.1, L.plan.duree - .3), step: .1, fmt: temps }, v => { o.t = v; if (!actif(o, L.t)) L.va(o.t + .05); }), D('Durée', o.d, { min: .3, max: Math.max(.5, L.plan.duree), step: .1, def: 3, fmt: secondes }, v => { o.d = v; })), forme = () => vue(D('Taille', o.s * 100, { min: 3, max: o.type === 'texte' ? 40 : 120, def: o.type === 'texte' ? 10 : 30, step: .5, fmt: v => Math.round(v) + ' %' }, v => { o.s = v / 100; }), D('Rotation', o.r || 0, { min: -180, max: 180, unit: '°' }, v => { o.r = v; }));
      const anim = () => { const B = ANIMT.filter(a => o.type === 'texte' || a[0] !== 'machine').map(([id, n, ic]) => { const b = round(n, ic, () => { o.anim = id; B.forEach(q => q.classList.toggle('on', q === b)); maj(); L.va(o.t).then(() => L.joue()); setTimeout(() => { if (L.joue_ && sel?.id === o.id) L.pause(); }, Math.min(o.d, 1.6) * 1000); }, { on: (o.anim || '') === id }); return b; }); vue(rail(B, 'opts')); };
      boutons([o.type === 'texte' && ['modif', 'Modifier', 'ph:keyboard', () => texteVue(o)], ['duree', 'Horaire', 'ph:timer', duree], ['anim', 'Animation', 'ph:film-strip', anim], ['forme', 'Taille', 'ph:arrows-out', forme],
        o.type === 'texte' && ['police', 'Police', 'ph:text-aa', () => { const g = h('.fonts'); FONTS.forEach(f => { const b = h('button.font', { type: 'button', style: { fontFamily: `"${f.f}"`, fontWeight: f.w?.at(-1) || 400 }, 'aria-pressed': String(o.f === f.f), onclick: async () => { const w = f.w ? (f.w.includes(o.w) ? o.w : f.w.at(-1)) : 400; await loadFont(f.f, w); o.f = f.f; o.w = w; [...g.children].forEach(c => c.setAttribute('aria-pressed', String(c === b))); maj(); } }, f.n || f.f); g.append(b); }); vue(g); }],
        o.type === 'texte' && ['couleur', 'Couleur', 'ph:palette', () => { const c2 = h('.pzone', {}, h('p.hint', {}, 'Couleur du contour ou du bloc'), colors(o.c2, c => { o.c2 = c; maj(); })); c2.hidden = o.style === 'ombre'; vue(h('.row.center', {}, seg([{ id: 'ombre', label: 'Ombre' }, { id: 'contour', label: 'Contour' }, { id: 'bloc', label: 'Bloc' }], o.style, v => { o.style = v; c2.hidden = v === 'ombre'; maj(); })), colors(o.c, c => { o.c = c; maj(); }), c2); }],
        ['copie', 'Dupliquer', 'ph:copy', () => { const c = { ...structuredClone(o), id: uid(), y: clamp(o.y - .12, .05, .95) }; p.elems.push(c); sel = { k: 'elem', id: c.id }; maj(); panneau(); }, { act: true }], suppr], true); allume(o.type === 'texte' ? 'modif' : 'duree'); o.type === 'texte' ? texteVue(o) : duree(); return;
    }
    const m = medias.get(o.m), vid = m?.type === 'video', i = p.clips.indexOf(o), coupe = () => vid ? vue(D('Début', o.a, { min: 0, max: m.dur, step: .05, fmt: temps, suite: () => montreSource(o, o.a) }, v => { o.a = Math.min(v, o.b - .1); }), D('Fin', o.b, { min: 0, max: m.dur, step: .05, def: m.dur, fmt: temps, suite: () => montreSource(o, o.b) }, v => { o.b = Math.max(v, o.a + .1); })) : vue(D('Durée', o.b, { min: .3, max: 20, step: .1, def: 3, fmt: secondes }, v => { o.a = 0; o.b = v; }));
    boutons([['coupe', vid ? 'Début, fin' : 'Durée', 'ph:timer', coupe], ['scinde', 'Scinder', 'ph:scissors', scinde, { act: true }],
      vid && ['passage', 'Passage', 'ph:selection-slash', () => { const l = o.b - o.a; let a = o.a + l / 3, b = o.a + l * 2 / 3; const info = h('p.hint'), dit = () => { info.textContent = `${secondes(b - a)} à retirer, de ${temps(a)} à ${temps(b)}.`; }, A = dial({ label: 'De', min: o.a, max: o.b, step: .05, value: a, def: o.a, fmt: temps, oninput: v => { a = Math.min(v, b - .05); dit(); montreSource(o, a); } }), B = dial({ label: 'À', min: o.a, max: o.b, step: .05, value: b, def: o.b, fmt: temps, oninput: v => { b = Math.max(v, a + .05); dit(); montreSource(o, b); } }); dit();
        vue(A, B, info, h('.row.center', {}, pill('Retirer ce passage', () => { const av = a - o.a > .05, ap = o.b - b > .05; if (!av && !ap) return toast('Il ne resterait rien : supprime plutôt le clip.'); if (av && ap) { const c2 = { ...structuredClone(o), id: uid(), tr: null }; if (o.inv) { o.a = b; c2.b = a; } else { o.b = a; c2.a = b; } p.clips.splice(p.clips.indexOf(o) + 1, 0, c2); } else if (av) o.b = a; else o.a = b; maj(); toast('Passage retiré.'); choisit({ k: 'clip', id: o.id }); }, { cls: 'solid', icon: 'ph:scissors' }))); }],
      vid && ['vitesse', 'Vitesse', 'ph:gauge', () => vue(D('Vitesse', o.v * 100, { min: 10, max: 400, step: 5, def: 100, fmt: v => fois(v / 100) }, v => { o.v = v / 100; }), h('.row.center.wrap', {}, [.25, .5, 1, 1.5, 2, 3].map(v => pill(fois(v), () => { o.v = v; maj(); pan.querySelector('[data-o=vitesse]').click(); }))))],
      vid && ['envers', 'À l’envers', 'ph:rewind', () => { o.inv = !o.inv; pan.querySelector('[data-o=envers]').classList.toggle('set', !!o.inv); maj(); toast(o.inv ? 'Le clip se lit à l’envers.' : 'Le clip se lit à l’endroit.'); }, { act: true, cls: o.inv ? 'set' : '' }],
      vid && ['volume', 'Volume', 'ph:speaker-high', () => vue(D('Volume', o.vol * 100, { min: 0, max: 200, def: 100, unit: ' %' }, v => { o.vol = v / 100; }), h('.row.center', {}, pill('Extraire le son (WAV)', async () => { await m.son; if (!m.buf) return toast('Ce clip n’a pas de son.'); telecharge(wav(morceau(m.buf, o.a, o.b)), propre(m.name.replace(/\.\w+$/, '')) + '.wav'); toast('Son enregistré.'); }, { icon: 'ph:download-simple' })))],
      ['cadre', 'Cadrage', 'ph:crop', () => vue(h('.row.center.wrap', {}, seg([{ id: 'flou', label: 'Fond flou' }, { id: 'noir', label: 'Fond noir' }, { id: 'plein', label: 'Remplir' }], o.cadre, v => { o.cadre = v; maj(); })), h('.row.center.wrap', {}, pill('Pivoter', () => { o.rot = ((o.rot || 0) + 90) % 360; maj(); }, { icon: 'ph:arrow-clockwise' }), pill('Miroir', e => { o.fx = !o.fx; e.currentTarget.setAttribute('aria-pressed', String(o.fx)); maj(); }, { on: !!o.fx, icon: 'ph:flip-horizontal' }), pill('Zoom lent', e => { o.ken = o.ken ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', String(!!o.ken)); maj(); }, { on: !!o.ken })))],
      ['filtre', 'Filtre', 'ph:drop-half', () => { const B = FILTRES.map(([f, n]) => { const c = mkCanvas(132, 132), x = c.getContext('2d'), k = m?.vues[0]; if (k) { const z = Math.max(132 / k.width, 132 / k.height); x.filter = f; x.drawImage(k, 66 - k.width * z / 2, 66 - k.height * z / 2, k.width * z, k.height * z); } const b = h('button.card', { type: 'button', class: (o.filtre || 'none') === f ? 'on' : '', 'aria-label': n, onclick: () => { o.filtre = f; B.forEach(q => q.classList.toggle('on', q === b)); maj(); } }, c, h('span.lb', {}, n)); return b; }); vue(rail(B, 'cards')); }],
      i > 0 && ['avant', 'Avancer', 'ph:arrow-left', () => { deplace(i, i - 1); panneau(); }, { act: true }], i < p.clips.length - 1 && ['apres', 'Reculer', 'ph:arrow-right', () => { deplace(i, i + 1); panneau(); }, { act: true }],
      ['copie', 'Dupliquer', 'ph:copy', () => { const c = { ...structuredClone(o), id: uid() }; p.clips.splice(i + 1, 0, c); choisit({ k: 'clip', id: c.id }); maj(); }, { act: true }], suppr], true); allume('coupe'); coupe();
  }

  /* ----- export ----- */
  async function exporter() {
    L.pause(); if (!p.clips.length) return; const F = await formats(); if (!F.length) return toast('Ce navigateur ne sait pas écrire de vidéo.'); const o = { f: F[0], court: 720, fps: 30, q: 1 }; let stop = false, enCours = false, blob, fichier; const info = h('p.meta', { role: 'status' }), bar = h('.bbar.det', { hidden: true }, h('i')), reg = h('.pzone');
    const dit = () => { const [w, H] = dims(p, medias, o.court), du = L.plan.duree; info.textContent = `${w} × ${H} px · ${temps(du)} · environ ${poids((debitDe(w, H, o.fps, o.q) + 160000) / 8 * du)}`; }, S = (L0, k) => h('.row.center', {}, seg(L0.map(([id, label]) => ({ id, label })), o[k], v => { o[k] = v; blob = null; part.hidden = true; dit(); }));
    const part = pill('Partager', () => partage(blob, fichier), { cls: 'big', icon: 'ph:share-network' }), arr = pill('Annuler', () => { stop = true; }, { cls: 'big' }), go = pill('Créer la vidéo', async () => {
      stop = false; enCours = true; reg.inert = true; go.hidden = part.hidden = true; arr.hidden = bar.hidden = false; bar.firstChild.style.transform = 'scaleX(0)'; const t0 = performance.now(); let veille; try { veille = await navigator.wakeLock?.request('screen'); } catch { /* l'écran peut s'éteindre */ }
      try { blob = await exporte(JSON.parse(JSON.stringify(p)), medias, o, (k, m) => { bar.firstChild.style.transform = `scaleX(${k})`; const e = (performance.now() - t0) / 1000, r = e / k - e; info.textContent = m || `${Math.floor(k * 100)} %` + (k > .03 && r > 2 ? ` · encore ${r > 90 ? Math.ceil(r / 60) + ' min' : Math.ceil(r) + ' s'}` : ''); }, () => stop || ferme); if (blob) { fichier = propre(p.name) + '.' + o.f; telecharge(blob, fichier); info.textContent = `Vidéo enregistrée · ${poids(blob.size)}`; part.hidden = !navigator.share; go.lastChild.textContent = 'Recréer la vidéo'; } else dit(); }
      catch (e) { console.error(e); info.textContent = 'Export impossible : ' + e.message; } finally { enCours = false; veille?.release().catch(() => {}); reg.inert = false; go.hidden = false; arr.hidden = bar.hidden = true; }
    }, { cls: 'big solid', icon: 'ph:download-simple' }); part.hidden = arr.hidden = true;
    reg.append(S(F.map(f => [f, f === 'mp4' ? 'MP4' : 'WebM']), 'f'), S([[480, '480p'], [720, '720p'], [1080, '1080p'], [1440, '1440p']], 'court'), S([[24, '24 i/s'], [30, '30 i/s'], [60, '60 i/s']], 'fps'), S([[0, 'Légère'], [1, 'Normale'], [2, 'Élevée']], 'q')); const e = dialog('Exporter le montage', [reg, info, bar, h('p.hint', {}, 'Garde Art ouvert pendant la création : chaque image est calculée sur ton appareil.')], [part, arr, go]); e.addEventListener('cancel', x => { if (enCours) { x.preventDefault(); stop = true; } }); e.onclosed = () => { stop = true; }; dit();
  }

  /* ----- ouverture ----- */
  commit(); panneau(); affiche(0);
  if (fichiers) { await ajoute(fichiers); if (ferme) return; const du = L.plan.duree; pps = clamp((frise.clientWidth || 360) * .8 / Math.max(1, du), 6, 80); dessineFrise(); await L.va(0); affiche(0); panneau(); if (diapo) onglets.musique(); }
  else {
    const ids = new Set([...p.clips.map(c => c.m), ...p.voix.map(v => v.m), ...p.elems.map(e => e.m), p.musique?.m].filter(Boolean)); let manque = 0;
    for (const id of ids) { try { const e = await lire('medias', p.id + '/' + id); if (!e) throw new Error('absent'); const m = await media(e.blob, e.name, id, e.type); if (ferme) return; medias.set(id, m); complete(m, () => { if (!ferme) dessineFrise(); }); } catch (e) { console.warn(e); manque++; } }
    pps = clamp((frise.clientWidth || 360) * .8 / Math.max(1, plan(p).duree), 6, 80); maj(false); panneau(); if (manque) toast(`${manque} fichier${manque > 1 ? 's' : ''} de ce montage manque${manque > 1 ? 'nt' : ''} sur cet appareil.`);
  }
  prepare(p, medias).then(() => !ferme && L.peint());
  if (__DEV__) window.__mtg = { p, medias, L, exporte, va };
}

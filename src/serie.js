// Recettes (outils enchaînés, rejoués sur d'autres photos) et mise en scène de produits en série.
import { mkCanvas, fileToCanvas, resized, toBlob, addBitmap, bitmaps, newDoc, newLayer, uid, clamp, loadDoc, clone } from './state.js';
import { h, icon, btn, pill, seg, dial, rail, colors, dialog, toast, pickFiles, menu, busy } from './ui.js';
import { renderDoc } from './render.js';
import { copy } from './gl.js';
import { LOOKS } from './looks.js'; import { FX } from './effects.js'; import { FRAMES } from './frames.js';
import { auto } from './tools/photo.js'; import { bruit } from './tools/couleur.js'; import { styleCopie, resume, censure } from './tools/plus.js';
import { dessine, MOTIFS, melange } from './decors.js';
import { rogne } from './cree.js';
import { propre, poids, telecharge } from './fichier.js'; import { zip } from './zip.js';
import * as ai from './ai.js'; import { depixelise, restaureVisages } from './nettete.js';

/** Applique réglages, filtre et effets à une image. */
export function traite(c, o) { const id = addBitmap(c, c._opaque), d = newDoc(c.width, c.height, { bg: { type: 'none' }, frame: o.frame || null }); d.layers = [newLayer('image', { bmp: id, x: c.width / 2, y: c.height / 2, w: c.width, h: c.height, adj: o.adj || null, lut: o.lut || null, efx: o.efx || null })]; try { const r = renderDoc(d, 1); r._opaque = c._opaque; return r; } finally { bitmaps.delete(id); } }
const decoupe = (c, m) => { const r = mkCanvas(c.width, c.height), x = r.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, r.width, r.height); r._opaque = false; return r; };
const sur = (c, f) => { const r = mkCanvas(c.width, c.height), x = r.getContext('2d'); f(x, r); x.drawImage(c, 0, 0); r._opaque = true; return r; }, opaque = c => c._opaque ? c : sur(c, (x, r) => { x.fillStyle = '#fff'; x.fillRect(0, 0, r.width, r.height); });

/* ---------- étapes ---------- */
let sansVisage = 0; const toiles = new Map();
const tableau = id => { if (!toiles.has(id)) toiles.set(id, fetch(`/styles/${id}.jpg`).then(r => { if (!r.ok) throw new Error('Tableau introuvable.'); return r.blob(); }).then(b => fileToCanvas(b, 512)).catch(e => { toiles.delete(id); throw e; })); return toiles.get(id); };
const choix = (L, k = 'v') => (o, maj) => h('select.mpol', { 'aria-label': 'Réglage de l’étape', onchange: e => { o[k] = e.target.value; maj(); } }, L.map(([v, n]) => h('option', { value: v, selected: String(o[k]) === String(v) }, n)));
const E = (id, n, ic, f, o = {}) => ({ id, n, ic: 'ph:' + ic, f, ...o });
export const ETAPES = [
  E('auto', 'Améliorer', 'magic-wand', c => { const id = addBitmap(c, c._opaque); try { return traite(c, { adj: auto({ bmp: id }) }); } finally { bitmaps.delete(id); } }),
  E('grain', 'Débruiter IA', 'waves', (c, o) => ai.debruite(c, clamp(bruit(c) / 255 * 1.35, .03, .2) * +o.v), { d: { v: '1' }, r: choix([['.6', 'Léger'], ['1', 'Normal'], ['1.8', 'Fort']]) }),
  E('deflou', 'Corriger le bougé', 'target', async (c, o) => ai.deflou(resized(c, +o.v)), { d: { v: '1000' }, r: choix([['1000', 'Rapide'], ['2000', 'Précis']]) }),
  E('depixel', 'Dépixeliser IA', 'grid-four', c => depixelise(c)),
  E('restovis', 'Restaurer les visages', 'smiley', async c => { const r = await restaureVisages(c); if (!r) { sansVisage++; return c; } return r; }),
  E('colorise', 'Coloriser', 'paint-bucket', async c => { const t = await ai.colorise(c), r = copy(c), x = r.getContext('2d'); x.globalCompositeOperation = 'color'; x.globalAlpha = .85; x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, r.width, r.height); r._opaque = c._opaque; return r; }),
  E('nb', 'Noir et blanc', 'circle-half', c => traite(c, { adj: { sa: -1, co: .1 } })),
  E('filtre', 'Filtre', 'circles-three', (c, o) => traite(c, { lut: { id: o.v, a: 1 } }), { d: { v: LOOKS[0].id }, r: choix(LOOKS.map(l => [l.id, l.n])) }),
  E('effet', 'Effet', 'sparkle', (c, o) => traite(c, { efx: [{ id: o.v, p: {} }] }), { d: { v: 'comic' }, r: choix(FX.map(l => [l.id, l.n])) }),
  E('style', 'Style copié', 'paint-roller', (c, o) => o.s ? traite(c, clone(o.s)) : c, { d: () => ({ s: styleCopie() }), r: o => h('small', {}, o.s ? resume(o.s) : 'Copie d’abord un style dans l’éditeur') }),
  E('tableau', 'Style d’un tableau', 'paint-brush', async (c, o) => { const s = await ai.style(c, await tableau(o.v), 1, Math.min(1280, Math.max(c.width, c.height))); s._opaque = c._opaque; return s; }, { d: { v: 'nuit' }, r: choix([['nuit', 'Nuit étoilée'], ['vague', 'La vague'], ['cri', 'Le cri'], ['nympheas', 'Nymphéas'], ['kandinsky', 'Abstrait'], ['baiser', 'Le baiser']]) }),
  E('fond', 'Enlever le fond', 'selection-background', async c => decoupe(c, await ai.cutout(c, () => {}))),
  E('couleur', 'Mettre un fond', 'palette', (c, o) => c._opaque ? c : sur(c, (x, r) => { const m = MOTIFS.find(m => m.id === o.v); if (m) x.drawImage(dessine(m.id, r.width, r.height), 0, 0); else { x.fillStyle = o.v; x.fillRect(0, 0, r.width, r.height); } }), { d: { v: '#ffffff' }, r: choix([['#ffffff', 'Blanc'], ['#111214', 'Noir'], ['#ffd23f', 'Jaune'], ['#ff4f9a', 'Rose'], ['#2b5bff', 'Bleu'], ...MOTIFS.map(m => [m.id, m.n])]) }),
  E('visages', 'Flouter les visages', 'detective', async c => { const F = await ai.faceBoxes(c); if (!F.length) sansVisage++; return F.length ? censure(c, F, { mode: 'flou', force: .7 }) : c; }),
  E('ratio', 'Recadrer', 'crop', (c, o) => { const R = +o.v, w = Math.min(c.width, c.height * R), H = w / R, r = mkCanvas(w, H); r.getContext('2d').drawImage(c, (w - c.width) / 2, (H - c.height) / 2); r._opaque = c._opaque; return r; }, { d: { v: '1' }, r: choix([['1', 'Carré'], ['.8', '4:5'], ['.5625', '9:16'], ['1.7778', '16:9'], ['1.5', '3:2'], ['.6667', '2:3']]) }),
  E('agrandit', 'Agrandir', 'arrows-out', (c, o) => ai.upscale(c, +o.v), { d: { v: '2' }, r: choix([['2', '2 fois'], ['4', '4 fois']]) }),
  E('reduit', 'Réduire', 'arrows-in', (c, o) => { const r = resized(c, +o.v); r._opaque = c._opaque; return r; }, { d: { v: '1600' }, r: choix([['1080', '1080 px'], ['1600', '1600 px'], ['2400', '2400 px']]) }),
  E('cadre', 'Cadre', 'frame-corners', (c, o) => traite(c, { frame: { id: o.v, c: FRAMES.find(f => f.id === o.v).d || '#ffffff', s: .05 } }), { d: { v: 'plain' }, r: choix(FRAMES.map(f => [f.id, f.n])) }),
];
const etape = id => ETAPES.find(e => e.id === id), neuve = id => { const e = etape(id); return { id, o: typeof e.d === 'function' ? e.d() : { ...e.d } }; };
/** Passe une image dans toutes les étapes. */
export async function joue(c, L, dit) { for (const [i, s] of L.entries()) { const e = etape(s.id); if (!e) continue; dit?.(e.n, i); c = await e.f(c, s.o || {}); await new Promise(r => setTimeout(r)); } return c; }
const MODELES = [{ nom:'Amélioration IA', L:[['grain',{v:'1'}],['auto']] }, { nom: 'Vieille photo', L: [['grain', { v: '.6' }], ['colorise'], ['auto']] }, { nom: 'Annonce de vente', L: [['auto'], ['fond'], ['couleur', { v: '#ffffff' }], ['ratio', { v: '1' }], ['reduit', { v: '1600' }]] }, { nom: 'Rue anonyme', L: [['visages'], ['reduit', { v: '1600' }]] }].map(m => ({ ...m, L: m.L.map(([id, o]) => ({ id, o: o || {} })) }));
const lis = () => { try { return JSON.parse(localStorage.recettes || '[]').filter(r => Array.isArray(r.L)); } catch { return []; } }, ecris = a => { localStorage.recettes = JSON.stringify(a); };

/* ---------- traitement d'une série ---------- */
/** Traite F un par un ; fabrique(fichier) → canvas. Un seul fichier part tel quel, plusieurs dans un ZIP. */
async function serie(F, nom, f, info, stop, fabrique) {
  const z = zip(); let b, n = 0, fic; const rates = []; sansVisage = 0; for (const [i, x] of F.entries()) { if (stop()) return; info(`${i + 1} sur ${F.length} · ${x.name}`, i / F.length); try { const c = await fabrique(x), q = f === 'jpeg' ? opaque(c) : c; b = await toBlob(q, 'image/' + f, .92); c.width = 1; fic = `${propre(x.name.replace(/\.\w+$/, ''))} - ${propre(nom)}.${f === 'jpeg' ? 'jpg' : 'png'}`; await z.ajoute(fic, b); n++; } catch (e) { if (e.cancelled) throw e; console.error(e); rates.push(x.name); } }
  if (!n) throw new Error('Aucune photo n’a pu être traitée.'); if (n > 1) { b = z.fin(); fic = propre(nom) + '.zip'; } telecharge(b, fic); toast(`${n} photo${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''} (${poids(b.size)}).${rates.length ? ' Ratée : ' + rates.join(', ') + '.' : ''}${sansVisage ? ` Aucun visage trouvé sur ${sansVisage} photo${sansVisage > 1 ? 's' : ''} : vérifie-les.` : ''}`);
}

/* ---------- recettes ---------- */
export function recettes(ouvre) {
  const box = h('.pzone'), carte = (r, i) => h('.rec', {}, h('button.recn', { type: 'button', onclick: () => { d.close(); editeRecette(clone(r), i, ouvre); } }, h('b', {}, r.nom || 'Sans nom'), h('small', {}, r.L.map(s => etape(s.id)?.n).filter(Boolean).join(' → ') || 'Aucune étape')), i != null && btn('Supprimer ' + r.nom, 'ph:trash', () => { const q = dialog('Supprimer cette recette ?', h('p', {}, `« ${r.nom} » sera effacée de cet appareil.`), [pill('Garder', () => q.close(), { cls: 'big' }), pill('Supprimer', () => { q.close(); const a = lis(); a.splice(i, 1); ecris(a); peint(); }, { cls: 'big danger' })]); }, 'ibtn sm'));
  const peint = () => { const a = lis(); box.replaceChildren(...(a.length ? [h('h3', {}, 'Tes recettes'), ...a.map(carte)] : []), h('h3', {}, 'Pour commencer'), ...MODELES.map(m => carte(m, null))); };
  const commande=h('input.search',{'aria-label':'Instruction photo',placeholder:'Ex. détoure puis recadre en carré',maxLength:200});
  const traduit=()=>{
    const mots=commande.value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/noir et blanc/g,'noir blanc').split(/(?:,|;|\bet\b|\bpuis\b)/).map(s=>s.trim());
    const regles=[
      [/^(?:detoure|enleve le fond|supprime le fond)/,'fond'],[/^(?:passe en |mets en )?noir (?:et )?blanc/,'nb'],
      [/^(?:floute|masque) les visages/,'visages'],[/^(?:mets un |ajoute un )?fond blanc/,'couleur','#ffffff'],
      [/^(?:mets un |ajoute un )?fond noir/,'couleur','#000000'],[/^(?:recadre en )?carre/,'ratio','1'],
      [/^colorise/,'colorise'],[/^debruite/,'grain'],[/^ameliore/,'auto'],[/^agrandis/,'agrandit'],[/^ajoute un cadre/,'cadre']
    ];
    const L=[];
    for(const s of mots){
      const r=regles.find(([re])=>re.test(s));
      if(!r)return toast('Instruction inconnue « '+s+' ». Utilise les exemples proposés.');
      const e=neuve(r[1]);if(r[2])e.o.v=r[2];L.push(e);
    }
    d.close();editeRecette({nom:commande.value.slice(0,40),L},null,ouvre);
  };
  commande.onkeydown=e=>{if(e.key==='Enter')traduit();};
  const d = dialog('Recettes', [commande,pill('Préparer les étapes',traduit),h('p.hint',{},'Sépare les commandes par « puis ». Exemples — améliore, détoure, fond blanc, fond noir, carré, colorise, débruite, floute les visages, agrandis, noir et blanc, ajoute un cadre.'),h('p.hint', {}, 'Une recette enchaîne plusieurs outils. Tu la règles une fois, puis tu la rejoues sur autant de photos que tu veux.'), box], [pill('Nouvelle recette', () => { d.close(); editeRecette({ nom: '', L: [] }, null, ouvre); }, { cls: 'big solid', icon: 'ph:plus' })]); peint();
}
function editeRecette(r, i, ouvre) {
  let F = [], f = 'jpeg', ferme = false, pris = false; const liste = h('ol.etapes'), vue = h('.eprev', { hidden: true }), info = h('p.meta', { role: 'status' });
  const garde = () => { const a = lis(); r.nom = nom.value.trim() || r.nom || 'Recette ' + (a.length + 1); nom.value = r.nom; const x = { nom: r.nom, L: r.L }; i == null ? i = a.push(x) - 1 : a[i] = x; ecris(a); };
  const nom = h('input.search', { value: r.nom, maxLength: 40, placeholder: 'Nom de la recette', 'aria-label': 'Nom de la recette' }), maj = () => { vue.hidden = true; };
  const peint = () => { liste.replaceChildren(...r.L.map((s, j) => { const e = etape(s.id); return h('li', {}, icon(e.ic), h('span', {}, e.n), e.r ? e.r(s.o, maj) : h('i'), btn('Monter ' + e.n, 'ph:arrow-up', () => { if (j) { [r.L[j - 1], r.L[j]] = [r.L[j], r.L[j - 1]]; peint(); maj(); } }, 'ibtn sm'), btn('Retirer ' + e.n, 'ph:x', () => { r.L.splice(j, 1); peint(); maj(); }, 'ibtn sm')); }), r.L.length ? '' : h('p.hint', {}, 'Ajoute une première étape.')); go.disabled = essai.disabled = !r.L.length; };
  const plus = pill('Ajouter une étape', () => { const q = dialog('Ajouter une étape', h('.sgrid.etg', {}, ETAPES.map(e => h('button.round', { type: 'button', onclick: () => { q.close(); r.L.push(neuve(e.id)); peint(); maj(); } }, h('span.disc', {}, icon(e.ic)), h('span.lb', {}, e.n))))); }, { icon: 'ph:plus' }), prend = async () => { const a = await pickFiles(true); if (a.length) F = a; return F.length; };
  const travail = async fn => { if (pris) return; pris = true; go.disabled = essai.disabled = true; try { await fn(); } catch (e) { if (!e.cancelled) { console.error(e); toast(e.message); } } busy.hide(); pris = false; if (!ferme) { info.textContent = ''; peint(); } };
  const essai = pill('Essayer', async () => { if (!F.length && !await prend()) return; travail(async () => { const c0 = await fileToCanvas(F[0], 1400), c = await joue(c0, r.L, n => { info.textContent = n + '…'; }); if (ferme) return; const v = resized(c, 900), b = resized(c0, 900); vue.replaceChildren(v); vue.classList.toggle('alpha', !c._opaque); vue.hidden = false; v.title = 'Maintiens pour voir l’original'; const av = on => { vue.replaceChildren(on ? b : v); }; vue.onpointerdown = () => av(true); vue.onpointerup = vue.onpointercancel = vue.onpointerleave = () => av(false); vue.scrollIntoView({ block: 'nearest' }); }); }, { cls: 'big', icon: 'ph:eye' });
  const go = pill('Appliquer à des photos', async () => { garde(); if (!await prend()) return; travail(() => serie(F, r.nom, f, t => { info.textContent = t; }, () => ferme, async x => joue(await fileToCanvas(x), r.L))); }, { cls: 'big solid', icon: 'ph:images' });
  const d = dialog('Recette', [nom, vue, liste, h('.row.center.wrap', {}, plus, pill('Enregistrer', () => { garde(); toast('Recette enregistrée.'); }, { icon: 'ph:check' })), h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }], f, v => { f = v; })), info], [essai, go]); d.classList.add('recd'); d.onclosed = () => { ferme = true; recettes(ouvre); }; peint();
}

/* ---------- produits ---------- */
const DECORS = ['blanc', 'studio', 'podium', 'marbre', 'bois', 'beton', 'aurore', 'galets', 'rayons', 'pois', 'nuages', 'uni'], FMT = [['Carré', 1600, 1600], ['4:5', 1600, 2000], ['Story', 1080, 1920], ['Paysage', 1920, 1280]];
/** Pose un produit détouré dans un décor ; s = échelle de rendu. */
export function scene(p, o, s = 1) {
  const [, W, H] = FMT[o.fmt], w = Math.round(W * s), hh = Math.round(H * s), c = o.decor === 'blanc' ? mkCanvas(w, hh) : o.decor === 'uni' ? mkCanvas(w, hh) : dessine(o.decor, w, hh, o.decor === 'podium' || o.decor === 'studio' ? [o.c, melange(o.c, '#000000', .16)] : null), x = c.getContext('2d'); if (o.decor === 'blanc' || o.decor === 'uni') { x.fillStyle = o.decor === 'blanc' ? '#ffffff' : o.c; x.fillRect(0, 0, w, hh); }
  const sol = o.decor === 'podium' ? .8 : ['studio', 'marbre', 'bois', 'beton', 'blanc', 'uni'].includes(o.decor) ? .84 : .82, k = Math.min(w * .82 / p.width, hh * (sol - .12) / p.height) * o.t, pw = p.width * k, ph = p.height * k, X = (w - pw) / 2, Y = hh * sol - ph + (o.decor === 'podium' ? hh * .012 : 0); x.imageSmoothingQuality = 'high';
  if (o.ombre) {
    // Ombre de contact sous le produit, puis une ombre plus large et plus douce.
    const flou = (rx, ry, a) => { x.save(); x.translate(w / 2, Y + ph * .992); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(20,16,14,${a})`); g.addColorStop(.55, `rgba(20,16,14,${a * .45})`); g.addColorStop(1, 'rgba(20,16,14,0)'); x.fillStyle = g; x.fillRect(-rx, -rx, rx * 2, rx * 2); x.restore(); }, r = p._pied || .4; flou(pw * Math.max(.3, r) * 1.15, pw * .07, .34 * o.ombre); flou(pw * Math.max(.2, r) * .85, pw * .028, .62 * o.ombre);
    if (o.reflet) { const q = mkCanvas(pw, ph * .3), y = q.getContext('2d'); y.translate(0, ph * .3); y.scale(1, -1); y.drawImage(p, 0, -ph * .7, pw, ph); y.setTransform(1, 0, 0, 1, 0, 0); const g = y.createLinearGradient(0, 0, 0, q.height); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); y.globalCompositeOperation = 'destination-in'; y.fillStyle = g; y.fillRect(0, 0, q.width, q.height); x.drawImage(q, X, Y + ph); }
  }
  x.drawImage(p, X, Y, pw, ph); c._opaque = true; return c;
}
/** Largeur du produit là où il touche le sol, en fraction de sa largeur (demi). */
function pied(c) { const n = resized(c, 200), d = n.getContext('2d').getImageData(0, Math.floor(n.height * .93), n.width, Math.max(1, Math.ceil(n.height * .07))).data; let a = n.width, b = 0; for (let i = 3, k = 0; i < d.length; i += 4, k++) if (d[i] > 90) { a = Math.min(a, k % n.width); b = Math.max(b, k % n.width); } return b > a ? (b - a) / n.width / 2 : .4; }
export async function produits(ouvre) {
  const F = await pickFiles(true); if (!F.length) return; const o = { decor: 'studio', c: '#e9e6e1', fmt: 0, t: 1, ombre: 1, reflet: false, auto: true }, P = []; let ferme = false, cur = 0, pris = false;
  // Chaque produit est détouré et amélioré une fois ; les décors se changent ensuite sans attendre.
  const prepare = async (f, max) => { const c0 = await fileToCanvas(f, max), m = await ai.cutout(c0, () => {}); if (m._weak) console.warn('sujet incertain', f.name); let c = rogne(decoupe(c0, m)); if (o.auto) { const id = addBitmap(c0, true); let a; try { a = auto({ bmp: id }); } finally { bitmaps.delete(id); } c._opaque = false; c = traite(c, { adj: { ...a, cla: .12 } }); } c._pied = pied(c); return c; };
  const grand = h('canvas'), minis = h('.rail.film'), info = h('p.meta', { role: 'status' }), decors = h('.rail.cards'), cs = []; let t; const maj = () => { clearTimeout(t); t = setTimeout(() => { const p = P[cur]; if (p) { const c = scene(p, o, .5); grand.width = c.width; grand.height = c.height; grand.getContext('2d').drawImage(c, 0, 0); } minis.replaceChildren(...P.map((q, i) => h('button.pmini', { type: 'button', 'aria-label': 'Produit ' + (i + 1), 'aria-pressed': String(i === cur), onclick: () => { cur = i; maj(); } }, scene(q, o, .14)))); coul.hidden = !['uni', 'studio', 'podium'].includes(o.decor); }, 50); };
  const coul = colors(o.c, c => { o.c = c; maj(); });
  DECORS.forEach(id => { const c = id === 'blanc' || id === 'uni' ? mkCanvas(132, 132) : dessine(id, 132, 132), n = id === 'blanc' ? 'Blanc' : id === 'uni' ? 'Couleur' : MOTIFS.find(m => m.id === id).n; if (id === 'blanc' || id === 'uni') { const x = c.getContext('2d'); x.fillStyle = id === 'uni' ? '#ff9f1c' : '#fff'; x.fillRect(0, 0, 132, 132); } const b = h('button.card', { type: 'button', 'aria-label': n, 'aria-pressed': String(id === o.decor), class: id === o.decor ? 'on' : '', onclick: () => { o.decor = id; cs.forEach(q => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', String(q === b)); }); maj(); } }, c, h('span.lb', {}, n)); cs.push(b); }); decors.append(...cs);
  const go = pill('Télécharger', async () => { if (pris) return; pris = true; go.disabled = true; try { await serie(F, 'produit', 'jpeg', s => { info.textContent = s; }, () => ferme, async f => scene(await prepare(f, 2400), o)); } catch (e) { if (!e.cancelled) toast(e.message); } pris = false; go.disabled = false; info.textContent = ''; }, { cls: 'big solid', icon: 'ph:download-simple' }); go.disabled = true;
  const b = (k, n) => pill(n, e => { o[k] = o[k] ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', String(!!o[k])); maj(); }, { on: !!o[k] });
  const d = dialog('Photos de produits', [h('.eprev', {}, grand), minis, info, decors, coul, h('.row.center.wrap', {}, seg(FMT.map(([label], id) => ({ id, label })), 0, v => { o.fmt = v; maj(); }), b('ombre', 'Ombre'), b('reflet', 'Reflet au sol')), dial({ label: 'Taille', min: 40, max: 120, def: 100, value: 100, unit: ' %', oninput: v => { o.t = v / 100; maj(); } })], [pill('Modifier celle-ci', () => { const p = P[cur]; if (!p) return; const [, W, H] = FMT[o.fmt]; d.close(); const e = newDoc(W, H, { name: 'Produit', bg: { type: 'image', bmp: addBitmap(scene(mkCanvas(1, 1), { ...o, ombre: 0 }), true) } }), k = Math.min(W * .82 / p.width, H * .7 / p.height) * o.t; e.layers = [newLayer('image', { name: 'Produit', bmp: addBitmap(p), w: p.width * k, h: p.height * k, x: W / 2, y: H * .83 - p.height * k / 2, shadow: o.ombre ? { o: .4, b: .05, x: 0, y: .03, c: '#1a1512' } : null })]; loadDoc(e); ouvre(); }, { cls: 'big', icon: 'ph:pencil-simple' }), go]); d.classList.add('large'); d.onclosed = () => { ferme = true; };
  for (const [i, f] of F.entries()) { if (ferme) return; info.textContent = `Détourage ${i + 1} sur ${F.length}…`; try { P.push(await prepare(f, 1100)); maj(); } catch (e) { if (e.cancelled) break; console.error(e); toast(`${f.name} : ${e.message}`); } } info.textContent = ''; go.disabled = !P.length;
}

// Une recette reçue ne peut référencer que des outils et des préréglages locaux.
export function recetteClub(L){
  if(!Array.isArray(L))return [];
  return L.slice(0,30).flatMap(s=>{
    const id=s?.id,e=etape(id);
    if(!e||id==='style')return [];
    const x=neuve(id);
    if(e.r){
      const select=e.r(x.o,()=>{});
      if(!select.options)return [];
      if(Array.from(select.options).some(o=>o.value===String(s.o?.v)))x.o.v=String(s.o.v);
    }
    return [x];
  });
}
export function recoisRecette(nom,steps){
  const L=recetteClub(steps);if(!L.length)throw Error('Aucune étape compatible.');
  ecris([...lis(),{nom,L}]);
}
export const recettesLocales=lis;

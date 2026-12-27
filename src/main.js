import {flux} from './flux.js';
import { videoIA } from './videoia.js'; import { texteVideo, photoVideo, sonVideo, avatar, pubAvatar } from './creevideo.js'; import { decrire } from './decrit.js'; import { objet3d, maillage, glb } from './objet3d.js'; import { filme } from './moteur.js'; import { grille } from './nettete.js';
import { club, apercuClub, refaire } from './club.js'; import { act, ecranCreer, cherche, plat, repond } from './catalogue.js';
import { banque } from './banque.js';
import { plume, campagne } from './campagne.js'; import { studioMarketing } from './studio-marketing.js';
// Accueil, export et démarrage.
import { ed, listProjects, openProject, deleteProject, renameProject, duplicateProject, fileToCanvas, docFromCanvas, loadDoc, newDoc, saveNow, addBitmap, bitmaps, toBlob, emit, layer, commit, clamp, on, resized, utile, depart, revient, myStickers } from './state.js';
import { h, icon, btn, pill, rail, toast, menu, dialog, pickFiles, dial, seg, busy } from './ui.js';
import { initEditor, openTool, endTool, toolOpen, chercheOutils, DEPUIS_PHOTO } from './editor.js';
import './tools/crop.js'; import './tools/photo.js'; import './tools/brush.js'; import './tools/face.js'; import { copieStyle } from './tools/plus.js'; import './tools/decor.js'; import './tools/replay.js'; import './tools/expand.js'; import './tools/fondvert.js'; import './tools/couleur.js'; import './tools/ia.js'; import './tools/design.js'; import './tools/morceaux.js';
import { addPhotos, setPhoto, FORMATS, formatThumb } from './tools/objects.js';
import { newCollage, miniLayout, layoutsFor } from './collage.js'; import { collageLibre } from './libre.js';
import { TEMPLATES, buildTemplate } from './templates.js';
import { renderDoc, dropCaches } from './render.js';
import { fit, placeDoc } from './stage.js';
import { anime, envol, calme } from './mouv.js';
import { anime as aDuMouvement } from './anim.js';
import { exportMouv } from './exportmouv.js';
import { video } from './video.js';
import { lot } from './lot.js';
import { nouveauMontage, montageDe, diaporama, ouvreMontage, listeMontages, supprimeMontage, renommeMontage, extraireSon, depuisModele, modelesPro } from './montage.js';
import { convertisseur } from './convertir.js';
import { maquettes } from './maquettes.js';
import { calendrier } from './calendrier.js';
import { kit } from './marque.js';
import * as ai from './ai.js'; import * as son from './son.js'; import * as musiques from './musiques.js'; import * as cal from './calendrier.js'; import { ciel } from './tools/zone.js';
import { fenetreSauvegarde } from './sauvegarde.js';
import { decline } from './decline.js';
import { bd } from './bd.js'; import { creeLogo, creeAffiche, creeStories, creeProfil } from './cree.js';
import { nouvelle as nouvellePres, ouvre as ouvrePres, cree as creePres, groupe, initPresentation, barrePages } from './presentation.js';
import { outilsPdf, dessinsEnPdf } from './pdf.js'; import { recettes, produits } from './serie.js';
import { policesPretes } from './polices.js';
import { propre, poids, telecharge, partage, densite } from './fichier.js';
import { moiCompte, ouvreCompte, ouvreAdmin } from './compte.js';
import { FX } from './effects.js'; import { LOOKS } from './looks.js'; import { run, copy, fxPasses, lutPass } from './gl.js';

const homeEl = document.getElementById('home'), edEl = document.getElementById('editor');
const show = v => { const e = v === 'editor'; homeEl.hidden = e; edEl.hidden = !e; document.body.dataset.view = document.documentElement.dataset.view = v; document.querySelectorAll('meta[name=theme-color]').forEach(m => { m._c ??= m.content; m.content = e ? '#000000' : m._c; }); if (!e) window.scrollTo(0, 0); };
/** Ouvre l'éditeur ; depuis : l'élément touché, dont l'image s'agrandit jusqu'à sa place. */
let debut = null;
function enter(depuis) {
  if (debut?.doc.id !== ed.doc.id) debut = depart(ed.doc);
  const a = depuis?.isConnected && depuis.getBoundingClientRect(); show('editor'); if (location.hash !== '#edition') history.pushState(null, '', '#edition'); const b = placeDoc(); requestAnimationFrame(() => fit()); if (calme() || !b) return;
  const st = edEl.querySelector('.stage-cv'); anime(edEl.querySelector('.top'), [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 260); anime(edEl.querySelector('.dock'), [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], 260);
  if (!a?.width) return anime(st, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 240);
  const im = depuis.tagName === 'CANVAS' ? depuis : renderDoc(ed.doc, Math.min(1, 700 / Math.max(ed.doc.w, ed.doc.h)), { full: 'proxy' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
  st.style.opacity = 0; envol(c, a, b).then(async f => { st.style.opacity = ''; if (!f) return; await anime(c, [{ opacity: 1 }, { opacity: 0 }], 110, { fill: 'forwards' }); f(); });
}
async function goHome(pop) { if (toolOpen()) { await endTool(true); if (toolOpen()) return; } let img, a; const pres = ed.doc?.pres?.id; if (ed.doc) { if (!calme()) { a = placeDoc(); img = renderDoc(ed.doc, Math.min(1, 700 / Math.max(ed.doc.w, ed.doc.h)), { full: 'proxy' }); } const p = saveNow(); await p; } ed.doc = null; debut = null; ed.hist = []; ed.hi = -1; ed.sel = null; bitmaps.clear(); dropCaches(); show('home'); if (!pop && location.hash) history.replaceState(null, '', location.pathname); await paintHome(); if (pres) return ouvrePres(pres); if (img) retour(img, a); }
/** Au retour, le projet rejoint sa vignette. */
async function retour(img, a) {
  anime(homeEl, [{ opacity: 0 }, { opacity: 1 }], 200); const v = [...recentBox.querySelectorAll('img')].find(i => i.offsetWidth); if (!v) return; await v.decode().catch(() => {}); const b = v.getBoundingClientRect(); if (!b.width || b.top > innerHeight - 30) return; v.style.opacity = 0; const f = await envol(img, a, b, 260); v.style.opacity = ''; f?.();
}
/** « Annuler » : sans changement on sort, sinon on choisit de garder ou non. */
function quitte() {
  if (toolOpen()) return goHome(); if (!ed.doc || ed.hi < 1 || ed.doc.pres || debut?.doc.id !== ed.doc.id) return goHome();
  const o = debut, d = dialog('Garder ce projet ?', h('p', {}, o.neuf ? 'Sans le garder, ce projet disparaît de cet appareil. La photo d’origine n’est pas touchée.' : 'Sans les garder, tes changements depuis l’ouverture sont perdus et le projet redevient comme avant.'), [
    pill('Ne pas garder', async () => { d.close(); busy.show('Retour…'); try { await revient(o); } catch (e) { console.error(e); return toast('Le projet n’a pas pu revenir en arrière : il est gardé tel quel.'); } finally { busy.hide(); } await goHome(); }, { cls: 'big' }),
    pill('Garder dans Drive', () => { d.close(); goHome(); }, { cls: 'big solid' })]);
}
addEventListener('popstate', () => { if (!edEl.hidden && location.hash !== '#edition') goHome(true); });
addEventListener('pagehide', () => ed.doc && saveNow()); document.addEventListener('visibilitychange', () => document.hidden && ed.doc && ed.dirty && saveNow());

async function openPhoto(files, tool, arg, depuis) {
  if (!files?.length) return; busy.show('Ouverture…');
  try { const c = await fileToCanvas(files[0]); loadDoc(docFromCanvas(c, files[0].name?.replace(/\.\w+$/, '').slice(0, 50))); enter(depuis); if (files.length > 1) await addPhotos(files.slice(1)); }
  catch (e) { return toast(e.message); } finally { busy.hide(); }
  if (tool) openTool(tool, arg); navigator.storage?.persist?.();
}
const start = (tool, arg) => async e => { const b = e?.currentTarget; openPhoto(await pickFiles(!tool), tool, arg, b); };

/* ---------- accueil ---------- */
const samples = []; const sample = async i => samples[i] ||= fetch(`/samples/${i}.jpg`).then(r => r.blob()).then(b => fileToCanvas(b, 640));
let urls = [], tab = 'accueil';
const recentBox = h('.projects'), noneBox = h('p.empty', { hidden: true }), stickBox = h('.grid.mst', { hidden: true });
/** Lance un outil vidéo ou PDF ; l'accueil se met à jour à la fermeture. */
const outil = fn => async () => { try { await fn(() => paintHome()); } catch (e) { console.error(e); toast(e.message); } navigator.storage?.persist?.(); };
const surMesure = () => { const n = (v, l) => h('input.search', { type: 'number', inputMode: 'numeric', min: 16, max: 8192, step: 1, value: v, 'aria-label': l }), w = n(localStorage.toileW || 1080, 'Largeur en pixels'), H = n(localStorage.toileH || 1080, 'Hauteur en pixels'), e = h('p.aclm', { role: 'alert' }); return h('form.mesure', { onsubmit: q => { q.preventDefault(); const a = Math.round(+w.value), b = Math.round(+H.value), max = matchMedia('(pointer:coarse)').matches ? 16.7e6 : 40e6; if (!(a >= 16 && b >= 16 && a <= 8192 && b <= 8192)) { e.textContent = 'Entre 16 et 8192 pixels par côté.'; return; } if (a * b > max) { e.textContent = `Trop grand pour cet appareil : ${Math.floor(max / 1e6)} millions de pixels au maximum.`; return; } e.textContent = ''; localStorage.toileW = a; localStorage.toileH = b; q.target.closest('dialog')?.close(); loadDoc(newDoc(a, b, { name: `${a} × ${b}` })); enter(); }, noValidate: true }, h('label', {}, 'Largeur', w), h('i', { 'aria-hidden': 'true' }, '×'), h('label', {}, 'Hauteur', H), h('button.pill', { type: 'submit' }, 'Créer'), e); };
const more = (label, ...t) => h('button.more', { type: 'button', onclick: () => go(...t) }, label);
const ouvreSauvegarde = () => fenetreSauvegarde(() => paintHome());
const DRIVE = [['tout', 'Tout'], ['projets', 'Photos'], ['presentations', 'Présentations'], ['montages', 'Vidéos'], ['stickers', 'Stickers'], ['coffre', 'Coffre']]; let range = 'tout';
const drivePuces = h('.puces'), coffreBox = h('.coffre', { hidden: true }, h('p', {}, 'Tes projets restent sur cet appareil. Garde une copie dans un fichier, ou sur ton compte si tu en as un.'), h('.row.wrap', {}, pill('Ouvrir le coffre', () => ouvreClub(null, { vue: 'Coffre' }), { icon: 'ph:lock-simple', cls: 'solid' }), pill('Copie dans un fichier', ouvreSauvegarde, { icon: 'ph:archive' })));
const recentSec = h('section', { 'data-t': 'accueil drive', hidden: true }, h('.sh', {}, h('h2', {}, 'Projets récents'), more('Tout voir', 'drive')), drivePuces, recentBox, stickBox, coffreBox, noneBox);
const clubGrid = h('.fil'), clubSec = h('section', { 'data-t': 'accueil', hidden: true }, h('.sh', {}, h('h2', {}, 'Dans le Club'), h('button.more', { type: 'button', onclick: () => ouvreClub() }, 'Tout voir')), clubGrid);
const crea = h('.gens'), creaSec = h('section', { 'data-t': 'decouvrir', 'data-g': 'createurs', hidden: true }, h('.sh', {}, h('h2', {}, 'Créateurs')), crea);
const trouve = h('.acts'), trouveSec = h('section.cr', { 'data-t': '', hidden: true }, h('.sh', {}, h('h2', {}, 'Outils')), trouve);
const android = (navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent)) && !matchMedia('(display-mode: standalone)').matches && !document.referrer.startsWith('android-app://fr.shanouhar.art') && new URLSearchParams(location.search).get('source') !== 'apk';
const apk = h('a.pill.solid.apk', { href: '/Art.apk', download: 'Art.apk', hidden: !android }, icon('ph:download-simple'), 'Installer APK');
let installEvt; const instB = h('button.pill', { type: 'button', hidden: true, onclick: async () => { installEvt?.prompt(); await installEvt?.userChoice; instB.hidden = true; } }, icon('ph:download-simple'), 'Installer');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; instB.hidden = android || /Android/i.test(navigator.userAgent); }); addEventListener('appinstalled', () => instB.hidden = true);
/** Ouvre une image déjà prête comme nouveau projet. */
const ouvrePrete = (c, nom) => { loadDoc(docFromCanvas(c, nom)); enter(); };
const collage = async e => { const b = e?.currentTarget, f = await pickFiles(true); if (!f.length) return; busy.show('Préparation du collage…'); try { await newCollage(f); enter(b); } finally { busy.hide(); } };
const cloche = btn('Notifications', 'ph:bell', () => ouvreClub(null, { vue: 'Activité' }), 'ibtn cloche'); cloche.hidden = true;
const VOIR = [['', 'Tout'], ['modeles', 'Modèles'], ['effets', 'Effets'], ['filtres', 'Filtres'], ['createurs', 'Créateurs']]; let voir = '';
const chercheQ = h('input.search', { type: 'search', placeholder: 'Modèle, effet, outil…', 'aria-label': 'Chercher dans Art', oninput: () => regle() }), voirPuces = h('.puces');
const puces = (box, L, val, fn) => box.replaceChildren(...L.map(([id, n]) => h('button.pill', { type: 'button', 'data-p': id, 'aria-pressed': String(id === val), onclick: () => fn(id) }, n)));
/** Montre les blocs de la rubrique, du filtre choisi et de la recherche. */
function regle() {
  const v = tab === 'decouvrir' ? plat(chercheQ.value.trim()) : '', grille = tab === 'drive' || tab === 'decouvrir' && (voir || v);
  homeEl.dataset.tab = tab; homeEl.dataset.vue = grille ? 'grille' : 'rang';
  homeEl.querySelectorAll('.nav [data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === tab ? 'page' : 'false'));
  homeEl.querySelectorAll('main>section').forEach(s => { s.hidden = !s.dataset.t.split(' ').includes(tab) || !!s._vide || tab === 'decouvrir' && !!voir && !v && !!s.dataset.g && s.dataset.g !== voir; });
  puces(voirPuces, VOIR.filter(x => x[0] !== 'createurs' || !creaSec._vide), voir, id => { voir = id; regle(); });
  // Recherche : chaque vignette porte son nom ; un bloc sans résultat disparaît.
  let n = 0; for (const s of homeEl.querySelectorAll('main>section[data-g]')) { let k = 0; s.querySelectorAll('[data-n]').forEach(e => { const ok = !v || repond(e.dataset.n, v); e.hidden = !ok || !v && !!e._hors; k += ok; }); if (v && !k) s.hidden = true; if (v) n += k; }
  const L = v ? cherche(CATALOGUE, v) : [], O = v ? chercheOutils(v, DEPUIS_PHOTO()).filter(o => !L.some(a => a[0] === o.n)) : [];
  trouve.replaceChildren(...L.map(a => act(...a)), ...O.map(o => act(o.n, 'Choisir une photo', o.ic, start(o.id)))); trouveSec.hidden = !(L.length + O.length); rienQ.hidden = !v || n + L.length + O.length > 0; voirPuces.hidden = !!v;
  // Drive
  puces(drivePuces, DRIVE, range, id => { range = id; regle(); }); const D = tab === 'drive', S = D && range === 'stickers', C = D && range === 'coffre'; drivePuces.hidden = !D; recentSec.querySelector('.sh').hidden = D;
  let vus = 0; [...recentBox.children].forEach(e => { e.hidden = D && range !== 'tout' && e.dataset.g !== range; vus += !e.hidden; }); recentBox.hidden = S || C; stickBox.hidden = !S; coffreBox.hidden = !C;
  recentSec.hidden = !(D || tab === 'accueil' && recentBox.children.length); noneBox.hidden = !D || C || (S ? stickBox.children.length : vus) > 0; noneBox.textContent = S ? 'Aucun sticker : détoure une photo puis « Garder en sticker ».' : 'Rien ici pour l’instant. Tes projets s’enregistrent tout seuls, sur cet appareil.';
}
const rienQ = h('p.empty', { hidden: true }, 'Rien à ce nom.');
/** Change de rubrique ; quoi : filtre de Découvrir. */
function go(t, quoi = '') {
  tab = t; voir = quoi; if (t !== 'decouvrir') chercheQ.value = ''; regle(); if (t === 'profil') peintProfil(); if (t === 'drive') paintStickers();
  scrollTo(0, 0); anime(homeEl.querySelector('main'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 180);
}
async function paintStickers() {
  const L = await myStickers().catch(() => []); stickBox.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src));
  stickBox.replaceChildren(...L.map(s => h('button.gitem', { type: 'button', 'aria-label': 'Ouvrir ce sticker', onclick: () => openPhoto([new File([s.blob], 'Sticker', { type: s.blob.type })]) }, h('img', { src: URL.createObjectURL(s.blob), alt: '' })))); regle();
}

/* ---------- Club, compte et profil ---------- */
let clubVu = null, moi = null;
const refait = async p => { try { await refaire(p, { ouvre: openPhoto, recette: () => recettes(enter) }); } catch (e) { toast(e.message); } };
/** Fil d'accueil, créateurs et cloche. Sans serveur, ces blocs restent cachés. */
async function paintClub() {
  try { clubVu = navigator.onLine ? await apercuClub() : null; } catch { clubVu = null; }
  const c = clubVu; cloche.hidden = !c; cloche.classList.toggle('neuf', !!c?.nonLus); cloche.setAttribute('aria-label', c?.nonLus ? `Notifications, ${c.nonLus} nouvelle${c.nonLus > 1 ? 's' : ''}` : 'Notifications');
  clubGrid.replaceChildren(...(c?.posts || []).slice(0, 12).map(p => h('article.post', {}, h('button.pvu', { type: 'button', 'aria-label': 'Voir ' + p.titre, onclick: () => ouvreClub(p.id) }, p.image ? h('img', { src: p.image, alt: '', loading: 'lazy' }) : h('span.pgen', {}, icon(p.b.Genre === 'replay' ? 'ph:play-circle' : 'ph:list-checks'), p.genre)), h('.pleg', {}, h('span', {}, h('b', {}, p.titre), h('small', {}, p.auteur)), pill(p.verbe, () => refait(p))))));
  if (c && !c.posts.length) clubGrid.replaceChildren(h('p.empty', {}, 'Personne n’a encore publié. ', h('button.more', { type: 'button', onclick: () => ouvreClub(null, { publie: true }) }, 'Publier une création')));
  clubSec._vide = !c; crea.replaceChildren(...(c?.createurs || []).map(p => h('button.gen', { type: 'button', 'data-n': plat(p.nom), onclick: () => ouvreClub(null, { par: p.id }) }, h('i.rond', {}, p.nom[0]?.toUpperCase() || '?'), h('b', {}, p.nom), h('small', {}, p.n ? p.n + ' publication' + (p.n > 1 ? 's' : '') : 'Membre')))); creaSec._vide = !c?.createurs.length;
  regle(); if (tab === 'profil') peintProfil();
}
const profilBox = h('.profil');
function peintProfil() {
  const c = clubVu, nom = c?.profil?.Nom || moi?.nom || (moi?.local ? 'Administrateur' : moi?.email?.split('@')[0]) || 'Ton espace', mes = c ? c.posts.filter(p => p.par === c.u).length : 0;
  const ligne = (n, sub, ic, fn) => h('button.ligne', { type: 'button', 'aria-label': n, onclick: fn }, icon(ic), h('span', {}, h('b', {}, n), sub && h('small', {}, sub)), icon('ph:caret-right'));
  profilBox.replaceChildren(h('.pentete', {}, h('i.rond.grand', {}, nom[0].toUpperCase()), h('.pnom', {}, h('h2', {}, nom), h('small', {}, c?.profil?.Bio || (moi ? (moi.local ? 'Compte local' : moi.email) : 'Tes projets sont sur cet appareil.')), c && h('small', {}, `${mes} publication${mes > 1 ? 's' : ''}`))),
    c ? h('.row.wrap.pacts', {}, c.profil && pill('Voir', () => ouvreClub(null, { par: 'moi' })), pill(c.profil ? 'Modifier le profil' : 'Créer mon profil', () => ouvreClub(null, { vue: 'Profil' })), pill('Publier', () => ouvreClub(null, { publie: true }), { cls: 'solid' })) : '',
    h('.lignes', {}, c && [ligne('Club Art', 'Fil, tendances et groupes', 'ph:users-three', () => ouvreClub()), ligne('Campagnes', 'Missions entre membres', 'ph:megaphone', () => ouvreClub(null, { vue: 'Campagnes' }))],
      moi && ligne('Ton compte', 'Accès, coffre et sessions', 'ph:user-circle', () => ouvreCompte(moi)), moi?.admin && ligne('Administration', 'Comptes et connexion Google', 'ph:gear-six', () => ouvreAdmin(moi)),
      ligne('Kit de marque', 'Logos, couleurs, polices', 'ph:storefront', () => kit()), ligne('Sauvegarde', 'Tout garder dans un fichier', 'ph:archive', ouvreSauvegarde), ligne('À propos', 'Vie privée et remerciements', 'ph:info', about)), h('.row.wrap.pacts', {}, apk, instB));
}
async function paintCompte() { if (!navigator.onLine) return addEventListener('online', () => { paintCompte(); paintClub(); }, { once: true }); moi = await moiCompte(); if (tab === 'profil') peintProfil(); }
const formats = () => FORMATS.map(([n, w, H]) => h('button.fmtb', { type: 'button', onclick: e => { const b = e.currentTarget; b.closest('dialog')?.close(); loadDoc(newDoc(w, H, { name: n })); enter(b.querySelector('.fmt')); } }, h('span.fw', {}, formatThumb(w, H)), h('b', {}, n), h('small', {}, `${w} × ${H}`)));
const stories = async (D, nom) => ouvrePres(await creePres(D, nom)), infinie = () => { loadDoc(newDoc(3000, 3000, { name: 'Toile infinie', infini: true })); enter(); };
const libre = async e => { const b = e?.currentTarget, f = await pickFiles(true); if (!f.length) return; busy.show('Préparation du collage…'); try { if (await collageLibre(f)) enter(b); } finally { busy.hide(); } };
const ouvreBanque = () => banque('tout', L => L[0].type.startsWith('video') ? montageDe(L, () => paintHome()) : openPhoto(L), { plusieurs: true, action: 'Ouvrir' });
const ouvreClub = (lien, o = {}) => club({ ouvre: openPhoto, actualise: () => { paintHome(); paintClub(); }, lien, ...o });
const dessin = () => { loadDoc(newDoc(1080, 1350, { name: 'Dessin' })); enter(); openTool('draw'); };
const vierge = () => { const d = dialog('Toile vierge', [h('.fmtg', {}, formats()), h('h3', {}, 'Sur mesure'), surMesure()]); d.classList.add('cr'); };
const GRANDS = [['Photo', 'Retoucher une image', 'ph:image', () => start()()], ['Vidéo', 'Monter tes clips', 'ph:film-slate', outil(nouveauMontage)], ['Collage', '2 à 9 photos', 'ph:squares-four', () => collage()], ['Toile vierge', 'Formats prêts ou sur mesure', 'ph:selection', vierge]];
/** Tout ce qu'on peut commencer : [nom, aide, icône, fonction, autres mots]. */
const CATALOGUE = [
  ['Photo', [['Collage libre', '2 à 20 photos', 'ph:cards', () => libre()], ['Banque libre', 'Photos et vidéos sans droits', 'ph:images-square', () => ouvreBanque(), 'stock gratuit'], ['Par lot', 'Plusieurs photos', 'ph:images', () => lot(), 'série'], ['Photo de profil', 'Fond et cadrage', 'ph:user-circle', outil(() => creeProfil(enter)), 'avatar'], ['Recettes', 'Outils enchaînés', 'ph:list-checks', () => recettes(enter)], ['Atelier de retouche', 'Comparer et enchaîner les outils', 'ph:flow-arrow', () => flux(enter), 'flux'], ['Objet 3D', 'Photo ou mot en volume', 'ph:cube', () => objet3d()], ['Décrire', 'Photo ou vidéo en prompt', 'ph:quotes', () => decrire()]]],
  ['Design', [['Affiche', 'Prête à remplir', 'ph:megaphone', () => creeAffiche(enter), 'flyer poster'], ['Logo', 'À partir d’un nom', 'ph:seal', () => creeLogo(enter)], ['Stories', 'Une série assortie', 'ph:device-mobile', outil(() => creeStories(stories)), 'instagram réseaux'], ['Présentation', 'Plusieurs pages', 'ph:presentation', () => nouvellePres(), 'diapositives'], ['Planche BD', 'Cases et bulles', 'ph:chat-circle-dots', outil(() => bd(enter)), 'manga'], ['Dessin', 'Sur une page blanche', 'ph:pencil-simple', dessin], ['Toile infinie', 'Elle grandit seule', 'ph:infinity', infinie], ['Maquettes', 'T-shirt, mug, affiche', 'ph:t-shirt', outil(() => maquettes(ouvrePrete)), 'mockup'], ['Calendrier', 'Avec tes photos', 'ph:calendar-blank', outil(() => calendrier())], ['Décliner', 'Plusieurs formats', 'ph:resize', outil(() => decline())]]],
  ['Vidéo et son', [['Clip', 'Couper et recadrer', 'ph:video-camera', () => video(openPhoto), 'vidéo rapide'], ['Modèle', 'Montage prêt à remplir', 'ph:film-reel', () => depuisModele(() => paintHome()), 'vidéo'], ['Vidéo pro', 'Modèles par métier', 'ph:briefcase', outil(() => modelesPro('pro', () => paintHome()))], ['Format créateur', 'Avis, déballage, routine', 'ph:user-focus', outil(() => modelesPro('ugc', () => paintHome())), 'ugc'], ['Diaporama', 'Photos en musique', 'ph:slideshow', outil(diaporama)], ['Texte en vidéo', 'Phrases animées et voix', 'ph:text-aa', () => texteVideo()], ['Photo en vidéo', 'Relief et mouvement', 'ph:panorama', outil(photoVideo)], ['Son en vidéo', 'Barres, cercle ou onde', 'ph:waveform', outil(sonVideo)], ['Personnage parlant', 'Dessiné, avec ta voix', 'ph:user-sound', () => avatar(), 'avatar'], ['Pub avec personnage', 'Produit, arguments, offre', 'ph:megaphone-simple', () => pubAvatar()], ['Vidéo IA', 'Effacer, restaurer, styliser', 'ph:sparkle', outil(videoIA)], ['Extraire le son', 'MP3 ou WAV', 'ph:music-notes', outil(extraireSon), 'audio']]],
  ['Marque et vente', [['Kit de marque', 'Logos, couleurs, polices', 'ph:storefront', () => kit()], ['Produits', 'Mise en scène en série', 'ph:package', outil(() => produits(enter)), 'boutique'], ['Campagne', 'Visuels et traductions', 'ph:megaphone', () => campagne(enter)], ['Studio marketing', 'Calendrier de publications', 'ph:calendar-check', () => studioMarketing(enter)], ['Atelier de texte', 'Idées et textes à personnaliser', 'ph:pen-nib', () => plume(enter)]]],
  ['Fichiers et partage', [['PDF', 'Créer, fusionner, alléger', 'ph:file-pdf', () => outilsPdf()], ['Convertir', 'MP4, GIF, SVG, HEIC', 'ph:swap', () => convertisseur(), 'mov mkv mp3'], ['Sauvegarde', 'Tout garder dans un fichier', 'ph:archive', ouvreSauvegarde], ['Club Art', 'Communauté et coffre privé', 'ph:users-three', () => ouvreClub()]]],
];
const creer = () => ecranCreer({ grands: GRANDS, catalogue: CATALOGUE, outils: v => chercheOutils(v, DEPUIS_PHOTO()).map(o => ({ ...o, va: () => start(o.id)() })), recents: f => RECENTS.slice(0, 8).map(p => h('button.crp1', { type: 'button', 'aria-label': 'Reprendre ' + p.nom, onclick: f(p.ouvre) }, h('span.pth', {}, p.src && h('img', { src: p.src, alt: '' })), h('small', {}, p.nom))) });
const VEDETTES = ['disp', 'comic', 'neon', 'glitch', 'water', 'sketch', 'half', 'prism'];
function buildHome() {
  const tpl = h('.tpls'), fxg = h('.fxg'), lkg = h('.fxg');
  const nav = (t, n, ic) => h('button', { type: 'button', 'data-go': t, 'aria-current': t === tab ? 'page' : 'false', onclick: () => go(t) }, icon(ic), h('span', {}, n));
  homeEl.append(
    h('header.htop', {}, h('span.logo', { html: LOGO }), h('span.word', {}, 'Art'), h('.grow'), btn('Chercher', 'ph:magnifying-glass', () => { go('decouvrir'); chercheQ.focus(); }, 'ibtn'), cloche),
    h('main', {},
      h('section.hero', { 'data-t': 'accueil' }, h('.duo', {}, h('button.drop', { type: 'button', onclick: start() }, icon('ph:image'), h('b', {}, 'Photo'), h('small', {}, 'Retoucher')), h('button.drop2', { type: 'button', onclick: outil(nouveauMontage) }, icon('ph:film-slate'), h('b', {}, 'Vidéo'), h('small', {}, 'Monter'))),
        h('.acts', {}, act('Collage', '2 à 9 photos', 'ph:squares-four', collage), act('Détourer', 'Enlever le fond', 'ph:selection-background', start('cutout')), act('Retouche', 'Peau et regard', 'ph:smiley', start('portrait')), act('Effacer', 'Objet ou passant', 'ph:broom', start('erase')), act('Améliorer', 'En un clic', 'ph:magic-wand', start('ameliore')), act('Affiche', 'Prête à remplir', 'ph:megaphone', () => creeAffiche(enter)), act('Replay', 'Rejouer un style', 'ph:play-circle', start('replay')), act('Animer', 'GIF ou vidéo', 'ph:film-strip', start('anime')), act('Diaporama', 'Photos en musique', 'ph:slideshow', outil(diaporama)), act('Par lot', 'Plusieurs photos', 'ph:images', () => lot()), act('Plus', 'Tout ce qu’on peut créer', 'ph:dots-three', creer))),
      h('section.chr', { 'data-t': 'decouvrir' }, h('.chrch', {}, icon('ph:magnifying-glass'), chercheQ), voirPuces, rienQ), trouveSec,
      recentSec, clubSec, h('section', { 'data-t': 'accueil decouvrir', 'data-g': 'modeles' }, h('.sh', {}, h('h2', {}, 'Modèles'), more('Tout voir', 'decouvrir', 'modeles')), tpl), h('section', { 'data-t': 'accueil decouvrir', 'data-g': 'effets' }, h('.sh', {}, h('h2', {}, 'Effets'), more('Tout voir', 'decouvrir', 'effets')), fxg), h('section', { 'data-t': 'decouvrir', 'data-g': 'filtres' }, h('.sh', {}, h('h2', {}, 'Filtres'), more('Tout voir', 'decouvrir', 'filtres')), lkg), creaSec,
      h('section', { 'data-t': 'profil', hidden: true }, profilBox)),
    h('nav.nav', { 'aria-label': 'Rubriques' }, h('span.logo', { html: LOGO, 'aria-hidden': 'true' }), nav('accueil', 'Accueil', 'ph:house'), nav('decouvrir', 'Découvrir', 'ph:compass'), h('button.plus', { type: 'button', 'aria-label': 'Créer', title: 'Créer', onclick: creer }, icon('ph:plus')), nav('drive', 'Drive', 'ph:folder-simple'), nav('profil', 'Profil', 'ph:user-circle')));
  // Les vignettes apparaissent et se calculent quand elles entrent à l'écran.
  let vague = 0, vagueT; const vus = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; vus.unobserve(e.target); e.target.style.setProperty('--d', vague++ * 45 + 'ms'); clearTimeout(vagueT); vagueT = setTimeout(() => vague = 0, 60); e.target.classList.add('vu'); }), { threshold: .05 });
  const file = []; let cours = false; const suite = async () => { if (cours) return; cours = true; while (file.length) { try { await file.shift()(); } catch (e) { console.error(e); } await new Promise(r => setTimeout(r)); } cours = false; };
  const jobs = new Map(), io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); file.push(jobs.get(e.target)); suite(); }), { rootMargin: '300px' });
  const pose = (box, el, job) => { if (!calme()) { el.classList.add('attend'); vus.observe(el); } box.append(el); jobs.set(el, job); io.observe(el); };
  const groupes = { Tous: null, Événements: ['soiree','anniv','concert4','marche4'], Commerce:['soldes','menu4','marche4'], Réseaux:['story','mini','citation','duo','film'], 'Rétro':['polas','film','menu4'], 'Style éditorial':['duet4','mag','grille','polas','arche'] };
  const tri = rail(Object.keys(groupes).map((nom,i)=>pill(nom,e=>{
    for(const b of tri.querySelectorAll('button.pill')) b.setAttribute('aria-pressed',String(b===e.currentTarget));
    [...tpl.children].forEach((el,j)=>{el._hors=el.hidden=!!groupes[nom]&&!groupes[nom].includes(TEMPLATES[j].id);});
    tpl.scrollLeft=0;
  },{on:i===0})), 'tritpl');
  tpl.before(tri);
  TEMPLATES.forEach(t => { const c = document.createElement('canvas'), k = 440 / t.h; c.width = Math.round(t.w * k); c.height = 440; const b = h('button.tpl', { type: 'button', 'aria-label': 'Modèle ' + t.n, style: { aspectRatio: `${t.w}/${t.h}` }, onclick: async () => { loadDoc(await buildTemplate(t)); enter(c); } }, c); pose(tpl, h('figure', { 'data-n': plat(t.n) }, b, h('figcaption', {}, t.n)), () => preview(t, c)); });
  const tuile = (box, n, i, tool, id, passes, cls) => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; pose(box, h('button.fxc', { type: 'button', class: cls, 'aria-label': n, 'data-n': plat(n), onclick: start(tool, id) }, c, h('span', {}, n)), async () => { const s = await sample(i % 5), q = Math.min(s.width, s.height), z = document.createElement('canvas'); z.width = z.height = 400; z.getContext('2d').drawImage(s, (s.width - q) / 2, (s.height - q) / 2, q, q, 0, 0, 400, 400); c.getContext('2d').drawImage(run(z, passes()), 0, 0); }); };
  [...VEDETTES.map(id => FX.find(f => f.id === id)), ...FX.filter(f => !VEDETTES.includes(f.id))].forEach((f, i) => tuile(fxg, f.n, [0, 2, 4, 3, 1][i % 5], 'fx', f.id, () => fxPasses({ id: f.id, p: {} }), i > 7 ? 'plus' : ''));
  LOOKS.forEach((f, i) => tuile(lkg, f.n, i, 'looks', f.id, () => [lutPass(f.id, f.f, 1)], i > 7 ? 'plus' : '')); regle();
}
async function preview(t, cv) {
  const d = await buildTemplate(t); let i = 0; const ids = [];
  for (const l of d.layers) if (l.slot) { const n = t.ex[i++]; if (n == null) continue; l.bmp = addBitmap(await sample(n), true); ids.push(l.bmp); if (t.id === 'duo' && i === 1) l.adj = { sa: -.7, co: -.25, ex: -.12 }; }
  const c = renderDoc(d, cv.height / d.h, { full: 'proxy' }); cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height); if (!ed.doc) ids.forEach(b => bitmaps.delete(b));
}
let RECENTS = [], tourH = 0;
const supprimer = (titre, txt, fn) => { const d = dialog(titre, h('p', {}, txt), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Supprimer', async () => { d.close(); await fn(); paintHome(); }, { cls: 'big danger' })]); };
/** Projets, présentations et montages dans une seule liste, du plus récent au plus ancien. */
async function paintHome() {
  const n = ++tourH; let ps = [], ms = []; try { ps = await listProjects(); } catch (e) { console.error(e); } try { ms = await listeMontages(); } catch (e) { console.error(e); } if (n !== tourH) return;
  urls.forEach(URL.revokeObjectURL); urls = []; const url = b => { if (!b) return ''; const u = URL.createObjectURL(b); urls.push(u); return u; }, [seuls, pres] = groupe(ps);
  const carte = ({ g, nom, src, w, h: H, note, ouvre, options, label }) => { const m = btn('Options de ' + nom, 'ph:dots-three', () => menu(m, options), 'ibtn'); return h('.proj', { 'data-g': g }, h('button.pth', { type: 'button', 'aria-label': label + nom, onclick: ouvre }, src && h('img', { src, alt: '', style: w ? { aspectRatio: `${w}/${H}` } : {} }), note && h('span.pdur', {}, note)), h('.pinfo', {}, h('span', {}, nom), m)); };
  const ouvrePhoto = id => async e => { const v = e?.currentTarget?.querySelector('img'); busy.show('Ouverture…'); try { await openProject(id); enter(v); } catch (x) { toast(x.message); } finally { busy.hide(); } };
  RECENTS = [
    ...seuls.map(p => ({ g: 'projets', t: p.modified, nom: p.name, src: url(p.thumb), w: p.w, h: p.h, label: 'Ouvrir ', ouvre: ouvrePhoto(p.id), options: [['Renommer', 'ph:pencil-simple', () => rename(p)], ['Copier le style', 'ph:paint-roller', () => { const l = p.doc.layers.find(l => l.type === 'image' && l.bmp && (l.adj || l.lut || l.efx?.length)); l ? copieStyle(l) : toast('Ce projet n’a ni réglage, ni filtre, ni effet à copier.'); }], ['Dupliquer', 'ph:copy', async () => { await duplicateProject(p.id); paintHome(); }], ['Supprimer', 'ph:trash', () => supprimer('Supprimer ce projet ?', `« ${p.name} » sera effacé de cet appareil, sans retour possible. Les images déjà exportées ne sont pas touchées.`, () => deleteProject(p.id)), 'danger']] })),
    ...pres.map(p => ({ g: 'presentations', t: Math.max(...ps.filter(q => q.doc.pres?.id === p.id).map(q => q.modified || 0)), nom: p.name, src: url(p.thumb), w: p.w, h: p.h, note: p.pages + ' p.', label: 'Ouvrir la présentation ', ouvre: () => ouvrePres(p.id), options: [['Ouvrir', 'ph:pencil-simple', () => ouvrePres(p.id)], ['Supprimer', 'ph:trash', () => supprimer('Supprimer cette présentation ?', `« ${p.name} » et ses ${p.pages} pages seront effacées de cet appareil, sans retour possible. Les fichiers déjà exportés ne sont pas touchés.`, async () => { for (const q of ps) if (q.doc.pres?.id === p.id) await deleteProject(q.id); }), 'danger']] })),
    ...ms.map(m => { const du = Math.round(m.duree || 0); return { g: 'montages', t: m.modified, nom: m.name, src: url(m.thumb), note: Math.floor(du / 60) + ':' + String(du % 60).padStart(2, '0'), label: 'Ouvrir le montage ', ouvre: outil(a => ouvreMontage(m.id, a)), options: [['Renommer', 'ph:pencil-simple', () => rename(m, renommeMontage)], ['Supprimer', 'ph:trash', () => supprimer('Supprimer ce montage ?', `« ${m.name} » et ses copies de fichiers seront effacés de cet appareil, sans retour possible. Les vidéos d’origine et celles déjà exportées ne sont pas touchées.`, () => supprimeMontage(m.id)), 'danger']] }; }),
  ].sort((a, b) => b.t - a.t);
  recentBox.replaceChildren(...RECENTS.map(carte)); regle();
}
function rename(p, fn = renameProject) { const i = h('input.search', { value: p.name, maxLength: 60, 'aria-label': 'Nom du projet' }), go = async () => { d.close(); await fn(p.id, i.value.trim() || 'Sans titre'); paintHome(); }, d = dialog('Renommer', i, [pill('Enregistrer', go, { cls: 'big solid' })]); i.onkeydown = e => e.key === 'Enter' && go(); i.select(); }
function about() {
  const a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
  dialog('À propos', [h('p', {}, 'Le traitement reste local. Seules les sauvegardes et publications que tu envoies avec le Club sont transférées au serveur Art. Vider les données du site efface les copies locales.'),
    h('h3', {}, 'Merci à'), h('ul', {}, h('li', {}, a('ormbg', 'https://github.com/schirrmacher/ormbg'), ' (Apache 2.0) pour le détourage'), h('li', {}, a('MI-GAN', 'https://github.com/Picsart-AI-Research/MI-GAN'), ' (MIT) pour l’effacement'), h('li', {}, a('Real-ESRGAN', 'https://github.com/xinntao/Real-ESRGAN'), ' (', a('BSD 3', '/models/LICENSE-realesrgan.txt'), ') pour l’agrandissement'), h('li', {}, a('MediaPipe', 'https://github.com/google-ai-edge/mediapipe'), ' (Apache 2.0) pour les visages et les cheveux'), h('li', {}, a('Fluent Emoji', 'https://github.com/microsoft/fluentui-emoji'), ' (MIT) pour les stickers, ', a('Phosphor', 'https://phosphoricons.com'), ' (MIT) pour les icônes, ', a('Fontsource', 'https://fontsource.org'), ' (OFL) pour les polices'), h('li', {}, a('pdf-lib', 'https://pdf-lib.js.org'), ' (MIT) et ', a('PDF.js', 'https://mozilla.github.io/pdf.js/'), ' (Apache 2.0) pour les PDF'), h('li', {}, a('lamejs', 'https://github.com/shijinyu/lamejs'), ' et ', a('libheif', 'https://github.com/strukturag/libheif'), ' (', a('LGPL 3', '/heic/LICENSE.txt'), ') pour le MP3 et le HEIC'), h('li', {}, a('StockSnap', 'https://stocksnap.io'), ' (CC0) et ', a('Wikimedia Commons', 'https://commons.wikimedia.org'), ' (CC0 ou domaine public) pour la banque libre'), h('li', {}, 'Photos d’exemple sur Unsplash : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla'))]);
}

/* ---------- export ---------- */
async function exportDoc() {
  if (!ed.doc) return; if (toolOpen()) { await endTool(true); if (toolOpen()) return; } saveNow(); if (aDuMouvement(ed.doc)) exportMouv(utile(ed.doc), exportImage); else exportImage();
}
const estAlpha = d => d.bg.type === 'none' && !(d.layers[0]?.base && !d.layers[0].mask && bitmaps.get(d.layers[0].bmp)?._opaque && d.layers[0].op === 1 && !d.layers[0].crop && !d.layers[0].rad) || d.frame?.id === 'stamp';
/** Enregistre tout de suite, au format et à la taille du projet. */
async function telechargeVite() {
  if (!ed.doc) return; if (toolOpen()) { await endTool(true); if (toolOpen()) return; } saveNow(); if (aDuMouvement(ed.doc)) return exportDoc();
  busy.show('Enregistrement…'); try { const d = utile(ed.doc), png = estAlpha(d), k = matchMedia('(pointer:coarse)').matches ? Math.min(1, Math.sqrt(16.7e6 / (d.w * d.h))) : 1, b = await densite(await toBlob(renderDoc(d, k, { full: 'export', matte: png ? null : '#ffffff' }), png ? 'image/png' : 'image/jpeg', .92), Math.round((d.dpi || 0) * k)); telecharge(b, propre(d.name) + (png ? '.png' : '.jpg')); toast('Image enregistrée.', ['Autres formats', exportDoc]); } catch (e) { toast(e.message); } finally { busy.hide(); }
}
function exportImage() {
    const d = utile(ed.doc), alpha = estAlpha(d), st = { f: alpha ? 'png' : 'jpeg', q: .92, k: 1 };
    const iosLim = Math.sqrt(16.7e6 / (d.w * d.h)), big = Math.min(4, matchMedia('(pointer:coarse)').matches ? iosLim : 8192 / Math.max(d.w, d.h)), ks = [['0,5×', .5], ['1×', 1], ['2×', 2], ['4×', 4]].filter(k => k[1] <= Math.max(1, big + .001)), info = h('p.meta'), prev = h('.eprev', {}, renderDoc(d, Math.min(1, 520 / Math.max(d.w, d.h)), { full: 'proxy' })); prev.classList.toggle('alpha', alpha);
    let key, pending, t;
    const make = () => {
      const current = JSON.stringify(st);
      if (key === current && pending) return pending;
      key = current;
      const { f, q, k, kb } = st;
      pending = (async () => {
        const kk = Math.min(k, big > 1 ? 99 : Math.max(big, .1));
        const c = renderDoc(d, kk, { full: 'export', matte: f === 'jpeg' ? '#ffffff' : null });
        const encode = async quality => densite(await toBlob(c, 'image/' + f, quality), Math.round((d.dpi || 0) * k));
        if (!kb || f === 'png') return encode(q);
        const limit = kb * 1000;
        let lo = 1, hi = 100, best;
        while (lo <= hi) {
          const mid = Math.floor((lo + hi) / 2), candidate = await encode(mid / 100);
          if (candidate.size <= limit) { best = candidate; lo = mid + 1; }
          else hi = mid - 1;
        }
        if (!best) throw new Error('Poids trop faible. Réduis les dimensions ou augmente la limite.');
        return best;
      })();
      return pending;
    };
    const size = () => {
      clearTimeout(t);
      const current = JSON.stringify(st), dims = Math.round(d.w * st.k) + ' × ' + Math.round(d.h * st.k) + ' px';
      info.textContent = dims + ' · calcul du poids…';
      t = setTimeout(async () => {
        try {
          const b = await make();
          if (current === JSON.stringify(st)) info.textContent = dims + ' · ' + poids(b.size) + (b.type !== 'image/' + st.f ? ' · PNG de secours' : '');
        } catch (e) { if (current === JSON.stringify(st)) info.textContent = e.message; }
      }, 250);
    };
    const name = blob => propre(d.name) + '.' + ({ 'image/jpeg': 'jpg', 'image/webp': 'webp' }[blob.type] || 'png');
    const qd = dial({ label: 'Qualité', min: 40, max: 100, def: 92, value: 92, unit: ' %', oninput: v => { st.q = v / 100; size(); } }); qd.hidden = st.f === 'png';
    const limit = h('input.search', { type:'number', inputMode:'numeric', min:1, step:1, placeholder:'Sans limite', oninput:()=>{
      st.kb = Math.max(0, Math.floor(Number(limit.value) || 0));
      qd.hidden = st.f === 'png' || !!st.kb; size();
    }});
    const cap = h('label.exportLimit', {hidden:st.f==='png'}, 'Poids maximal (Ko)', limit);
    const save = async () => { try { const file=await make(); telecharge(file, name(file)); dlg.close(); toast('Image enregistrée.'); } catch (e) { toast(e.message); } };
    const share = async () => { try { const file=await make(); partage(file, name(file)); } catch (e) { toast(e.message); } };
    const copyB = async () => { try { const c = renderDoc(d, 1); await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(c) })]); toast('Image copiée.'); } catch { toast('Copie refusée par le navigateur.'); } };
    const nom = h('input.search', { value: d.name, maxLength: 60, 'aria-label': 'Nom du fichier', oninput: () => { d.name = ed.doc.name = nom.value.trim() || 'Sans titre'; ed.hist.forEach(x => x.name = d.name); ed.dirty = true; } });
    const dlg = dialog('Enregistrer et partager', [prev, nom, h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }, { id: 'webp', label: 'WebP' }], st.f, v => { st.f = v; cap.hidden = v === 'png'; qd.hidden = cap.hidden || !!st.kb; size(); })), h('.row.center', {}, seg(ks.map(k => ({ id: k[1], label: k[0] })), 1, v => { st.k = v; size(); })), qd, cap, info, alpha ? h('p.hint', {}, 'Le fond est transparent : le JPEG le remplacera par du blanc.') : '', h('.row.center.wrap', {}, pill('PDF', async () => { busy.show('Création du PDF…'); try { const k = Math.min(1, 3000 / Math.max(d.w, d.h)), b = await dessinsEnPdf([{ w: d.w, h: d.h, dpi: d.dpi, image: async () => renderDoc(d, k, { full: 'export', matte: '#ffffff' }) }], d.name); telecharge(b, propre(d.name) + '.pdf'); toast(`PDF enregistré (${poids(b.size)}).`); } catch (e) { toast(e.message); } finally { busy.hide(); } }, { icon: 'ph:file-pdf' }), pill('Décliner en plusieurs formats', () => { dlg.close(); decline(renderDoc(d, Math.min(1, big)), d.name); }, { icon: 'ph:resize' }), pill('Voir en maquette', () => { dlg.close(); maquettes(null, renderDoc(d, Math.min(1, 2048 / Math.max(d.w, d.h))), d.name); }, { icon: 'ph:t-shirt' }))], [navigator.share && pill('Partager', share, { cls: 'big', icon: 'ph:share-network' }), window.ClipboardItem && pill('Copier', copyB, { cls: 'big', icon: 'ph:copy' }), pill('Enregistrer', save, { cls: 'big solid', icon: 'ph:download-simple' })].filter(Boolean)); size();
}

/* ---------- démarrage ---------- */
const LOGO = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="116" fill="#e30b5c"/><g fill="#fff"><path fill-rule="evenodd" d="M232 118a138 138 0 1 0 0 276a138 138 0 0 0 0-276zM232 200a56 56 0 1 1 0 112a56 56 0 0 1 0-112z"/><path d="M302 126h84v268h-84z"/></g></svg>';
initPresentation({ entre: enter, retour: () => ed.doc || paintHome() }); initEditor(edEl, { home: quitte, exportDoc, telecharge: telechargeVite }); barrePages(edEl); buildHome(); policesPretes.then(paintHome); paintCompte(); paintClub();
on(async (t, l) => { if (t === 'fillslot') { const f = await pickFiles(ed.doc.layers.filter(x => x.slot && !x.bmp).length > 1); if (!f.length) return; const empty = [layer(l.id), ...ed.doc.layers.filter(x => x.slot && !x.bmp && x.id !== l.id)]; for (let i = 0; i < Math.min(f.length, empty.length); i++) await setPhoto(empty[i], f[i]); } });
const incoming = files => { files = [...files].filter(f => f.type.startsWith('image/')); if (!files.length) return; if (edEl.hidden) openPhoto(files); else if (!toolOpen()) { const s = layer(ed.sel); s?.slot ? setPhoto(s, files[0]) : addPhotos(files); } };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dropping'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('dropping'); incoming(e.dataTransfer.files); });
addEventListener('paste', e => { if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; incoming(e.clipboardData?.files || []); });
if ('launchQueue' in window) launchQueue.setConsumer(async p => { if (p.files?.length) incoming(await Promise.all(p.files.map(f => f.getFile()))); });
if (/^#club=[\w-]+$/.test(location.hash)) ouvreClub(location.hash.slice(6));
if (location.hash) history.replaceState(null, '', location.pathname);
if ('serviceWorker' in navigator && !__DEV__) {
  navigator.serviceWorker.register('/sw.js').then(reg => {
    const ask = w => toast('Nouvelle version prête.', ['Recharger', async () => { if (ed.doc) await saveNow(); w.postMessage('skip'); }]);
    if (reg.waiting && navigator.serviceWorker.controller) ask(reg.waiting); reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => w.state === 'installed' && navigator.serviceWorker.controller && ask(w)); });
  }).catch(console.error);
  const had = navigator.serviceWorker.controller; let re = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !re) { re = true; location.reload(); } });
}
// Photo reçue par le menu « Partager » du téléphone.
if (new URLSearchParams(location.search).has('partage')) (async () => { history.replaceState(null, '', '/'); const c = await caches.open('partage'), ks = await c.keys(), fs = []; for (const k of ks) { const r = await c.match(k); fs.push(new File([await r.blob()], 'Photo', { type: r.headers.get('content-type') })); await c.delete(k); } openPhoto(fs); })();
if (__DEV__) window.__art = { labo: { filme, maillage, glb, grille }, ai, cree: { creePres, ouvrePres }, charge: async (i, m = 800) => { const c = resized(await fetch(`/samples/${i}.jpg`).then(r => r.blob()).then(b => fileToCanvas(b)), m); c._opaque = true; return c; }, son, musiques, calendrier: cal, ciel, ed, openTool, endTool, renderDoc, loadDoc, buildTemplate, TEMPLATES, commit, placeDoc, FX, LOOKS, run, copy, fxPasses, lutPass, bitmaps };

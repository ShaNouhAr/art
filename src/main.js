// Accueil, export et démarrage.
import { ed, listProjects, openProject, deleteProject, renameProject, duplicateProject, fileToCanvas, docFromCanvas, loadDoc, newDoc, saveNow, addBitmap, bitmaps, toBlob, emit, layer, commit, clamp, on } from './state.js';
import { h, icon, btn, pill, rail, toast, menu, dialog, pickFiles, dial, seg, busy } from './ui.js';
import { initEditor, openTool, endTool, toolOpen } from './editor.js';
import './tools/crop.js'; import './tools/photo.js'; import './tools/brush.js'; import './tools/face.js'; import { copieStyle } from './tools/plus.js';
import { addPhotos, setPhoto, FORMATS, formatThumb } from './tools/objects.js';
import { newCollage, miniLayout, layoutsFor } from './collage.js';
import { TEMPLATES, buildTemplate } from './templates.js';
import { renderDoc, dropCaches } from './render.js';
import { fit, placeDoc } from './stage.js';
import { anime, envol, calme } from './mouv.js';
import { anime as aDuMouvement } from './anim.js';
import { exportMouv } from './exportmouv.js';
import { lot } from './lot.js';
import { propre, poids, telecharge, partage, densite } from './fichier.js';
import { initCompte } from './compte.js';

const homeEl = document.getElementById('home'), edEl = document.getElementById('editor');
const show = v => { const e = v === 'editor'; homeEl.hidden = e; edEl.hidden = !e; document.body.dataset.view = v; if (!e) window.scrollTo(0, 0); };
/** Ouvre l'éditeur ; depuis : l'élément touché, dont l'image s'agrandit jusqu'à sa place. */
function enter(depuis) {
  const a = depuis?.isConnected && depuis.getBoundingClientRect(); show('editor'); if (location.hash !== '#edition') history.pushState(null, '', '#edition'); const b = placeDoc(); requestAnimationFrame(() => fit()); if (calme() || !b) return;
  const st = edEl.querySelector('.stage-cv'); anime(edEl.querySelector('.top'), [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 260); anime(edEl.querySelector('.dock'), [{ opacity: 0, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }], 260);
  if (!a?.width) return anime(st, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 240);
  const im = depuis.tagName === 'CANVAS' ? depuis : renderDoc(ed.doc, Math.min(1, 700 / Math.max(ed.doc.w, ed.doc.h)), { full: 'proxy' }), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
  st.style.opacity = 0; envol(c, a, b).then(async f => { st.style.opacity = ''; if (!f) return; await anime(c, [{ opacity: 1 }, { opacity: 0 }], 110, { fill: 'forwards' }); f(); });
}
async function goHome(pop) { if (toolOpen()) { await endTool(true); if (toolOpen()) return; } let img, a; if (ed.doc) { if (!calme()) { a = placeDoc(); img = renderDoc(ed.doc, Math.min(1, 700 / Math.max(ed.doc.w, ed.doc.h)), { full: 'proxy' }); } const p = saveNow(); await p; } ed.doc = null; ed.hist = []; ed.hi = -1; ed.sel = null; bitmaps.clear(); dropCaches(); show('home'); if (!pop && location.hash) history.replaceState(null, '', location.pathname); await paintHome(); if (img) retour(img, a); }
/** Au retour, le projet rejoint sa vignette. */
async function retour(img, a) {
  anime(homeEl, [{ opacity: 0 }, { opacity: 1 }], 200); const v = recentBox.querySelector('img'); if (!v) return; await v.decode().catch(() => {}); const b = v.getBoundingClientRect(); if (!b.width || b.top > innerHeight - 30) return; v.style.opacity = 0; const f = await envol(img, a, b, 260); v.style.opacity = ''; f?.();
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
const act = (n, sub, ic, fn) => h('button.act', { type: 'button', onclick: fn }, icon(ic), h('span', {}, h('b', {}, n), h('small', {}, sub)));
let urls = [];
const recentBox = h('.projects'), recentSec = h('section', { hidden: true }, h('h2', {}, 'Tes projets'), recentBox);
let installEvt; const instB = h('button.pill', { type: 'button', hidden: true, onclick: async () => { installEvt?.prompt(); await installEvt?.userChoice; instB.hidden = true; } }, icon('ph:download-simple'), 'Installer');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; instB.hidden = false; }); addEventListener('appinstalled', () => instB.hidden = true);
const infoB = btn('À propos', 'ph:info', about, 'ibtn');
function buildHome() {
  const tpl = rail([], 'tpls'), blank = rail(FORMATS.map(([n, w, H]) => h('button.fmtb', { type: 'button', onclick: e => { loadDoc(newDoc(w, H, { name: n })); enter(e.currentTarget.querySelector('.fmt')); } }, h('span.fw', {}, formatThumb(w, H)), h('b', {}, n), h('small', {}, `${w} × ${H}`))), 'fmts');
  homeEl.append(
    h('header.htop', {}, h('span.logo', { html: LOGO }), h('span.word', {}, 'Art'), h('.grow'), instB, infoB),
    h('main', {},
      h('section.hero', {}, h('button.drop', { type: 'button', onclick: start() }, h('span.disc', {}, icon('ph:plus')), h('b', {}, 'Ouvrir une photo'), h('small', {}, matchMedia('(pointer:coarse)').matches ? 'Depuis ton appareil' : 'ou dépose-la ici, ou colle-la')),
        h('.acts', {}, act('Collage', '2 à 9 photos', 'ph:squares-four', async e => { const b = e.currentTarget, f = await pickFiles(true); if (!f.length) return; busy.show('Préparation du collage…'); try { await newCollage(f); enter(b); } finally { busy.hide(); } }), act('Détourer', 'Enlever le fond', 'ph:selection-background', start('cutout')), act('Effacer', 'Objet ou passant', 'ph:broom', start('erase')), act('Portrait', 'Peau et regard', 'ph:smiley', start('portrait')), act('Effets', 'Glitch, croquis', 'ph:magic-wand', start('fx')), act('Agrandir', 'Jusqu’à 4 fois', 'ph:arrows-out', start('upscale')), act('Animer', 'GIF ou vidéo', 'ph:film-strip', start('anime')), act('Anonymiser', 'Visages floutés', 'ph:detective', start('anon')), act('Identité', '35 × 45 mm', 'ph:identification-card', start('identite')), act('Par lot', 'Plusieurs photos', 'ph:images', () => lot()))),
      recentSec, h('section', {}, h('h2', {}, 'Modèles'), tpl), h('section', {}, h('h2', {}, 'Toile vierge'), blank)));
  // Les modèles apparaissent quand ils entrent à l'écran.
  let vague = 0, vagueT; const vus = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; vus.unobserve(e.target); e.target.style.setProperty('--d', vague++ * 45 + 'ms'); clearTimeout(vagueT); vagueT = setTimeout(() => vague = 0, 60); e.target.classList.add('vu'); }), { threshold: .05 });
  const cards = TEMPLATES.map(t => { const c = document.createElement('canvas'), k = 440 / t.h; c.width = Math.round(t.w * k); c.height = 440; const b = h('button.tpl', { type: 'button', 'aria-label': 'Modèle ' + t.n, style: { aspectRatio: `${t.w}/${t.h}` }, onclick: async () => { loadDoc(await buildTemplate(t)); enter(c); } }, c); const fig = h('figure', { class: calme() ? '' : 'attend' }, b, h('figcaption', {}, t.n)); tpl.append(fig); vus.observe(fig); return [t, c, b]; });
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const x = cards.find(c => c[2] === e.target); preview(x[0], x[1]).catch(console.error); }), { rootMargin: '300px' }); cards.forEach(c => io.observe(c[2]));
}
async function preview(t, cv) {
  const d = await buildTemplate(t); let i = 0; const ids = [];
  for (const l of d.layers) if (l.slot) { const n = t.ex[i++]; if (n == null) continue; l.bmp = addBitmap(await sample(n), true); ids.push(l.bmp); if (t.id === 'duo' && i === 1) l.adj = { sa: -.7, co: -.25, ex: -.12 }; }
  const c = renderDoc(d, cv.height / d.h, { full: 'proxy' }); cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height); if (!ed.doc) ids.forEach(b => bitmaps.delete(b));
}
async function paintHome() {
  let ps = []; try { ps = await listProjects(); } catch (e) { console.error(e); } urls.forEach(URL.revokeObjectURL); urls = [];
  recentSec.hidden = !ps.length;
  recentBox.replaceChildren(...ps.map(p => { const u = URL.createObjectURL(p.thumb); urls.push(u); const more = btn('Options de ' + p.name, 'ph:dots-three', () => menu(more, [['Renommer', 'ph:pencil-simple', () => rename(p)], ['Copier le style', 'ph:paint-roller', () => { const l = p.doc.layers.find(l => l.type === 'image' && l.bmp && (l.adj || l.lut || l.efx?.length)); l ? copieStyle(l) : toast('Ce projet n’a ni réglage, ni filtre, ni effet à copier.'); }], ['Dupliquer', 'ph:copy', async () => { await duplicateProject(p.id); paintHome(); }], ['Supprimer', 'ph:trash', () => { const d = dialog('Supprimer ce projet ?', h('p', {}, `« ${p.name} » sera effacé de cet appareil, sans retour possible. Les images déjà exportées ne sont pas touchées.`), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Supprimer', async () => { d.close(); await deleteProject(p.id); paintHome(); }, { cls: 'big danger' })]); }, 'danger']]), 'ibtn');
    return h('.proj', {}, h('button.pth', { type: 'button', 'aria-label': 'Ouvrir ' + p.name, onclick: async e => { const v = e.currentTarget.querySelector('img'); busy.show('Ouverture…'); try { await openProject(p.id); enter(v); } catch (e) { toast(e.message); } finally { busy.hide(); } } }, h('img', { src: u, alt: '', style: { aspectRatio: `${p.w}/${p.h}` } })), h('.pinfo', {}, h('span', {}, p.name), more)); }));
}
function rename(p) { const i = h('input.search', { value: p.name, maxLength: 60, 'aria-label': 'Nom du projet' }), go = async () => { d.close(); await renameProject(p.id, i.value.trim() || 'Sans titre'); paintHome(); }, d = dialog('Renommer', i, [pill('Enregistrer', go, { cls: 'big solid' })]); i.onkeydown = e => e.key === 'Enter' && go(); i.select(); }
function about() {
  const a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
  dialog('À propos', [h('p', {}, 'Tes photos ne quittent pas ton appareil : tout le traitement, IA comprise, se fait dans le navigateur. Les projets sont gardés ici ; vider les données du site les efface.'),
    h('h3', {}, 'Merci à'), h('ul', {}, h('li', {}, a('ormbg', 'https://github.com/schirrmacher/ormbg'), ' (Apache 2.0) pour le détourage'), h('li', {}, a('MI-GAN', 'https://github.com/Picsart-AI-Research/MI-GAN'), ' (MIT) pour l’effacement'), h('li', {}, a('Real-ESRGAN', 'https://github.com/xinntao/Real-ESRGAN'), ' (', a('BSD 3', '/models/LICENSE-realesrgan.txt'), ') pour l’agrandissement'), h('li', {}, a('MediaPipe', 'https://github.com/google-ai-edge/mediapipe'), ' (Apache 2.0) pour les visages et les cheveux'), h('li', {}, a('Fluent Emoji', 'https://github.com/microsoft/fluentui-emoji'), ' (MIT) pour les stickers, ', a('Phosphor', 'https://phosphoricons.com'), ' (MIT) pour les icônes, ', a('Fontsource', 'https://fontsource.org'), ' (OFL) pour les polices'), h('li', {}, 'Photos d’exemple sur Unsplash : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla'))]);
}

/* ---------- export ---------- */
async function exportDoc() {
  if (!ed.doc) return; if (toolOpen()) { await endTool(true); if (toolOpen()) return; } saveNow(); if (aDuMouvement(ed.doc)) exportMouv(ed.doc, exportImage); else exportImage();
}
function exportImage() {
    const d = ed.doc, alpha = d.bg.type === 'none' && !(d.layers[0]?.base && !d.layers[0].mask && bitmaps.get(d.layers[0].bmp)?._opaque && d.layers[0].op === 1 && !d.layers[0].crop && !d.layers[0].rad) || d.frame?.id === 'stamp', st = { f: alpha ? 'png' : 'jpeg', q: .92, k: 1 };
    const iosLim = Math.sqrt(16.7e6 / (d.w * d.h)), big = Math.min(4, matchMedia('(pointer:coarse)').matches ? iosLim : 8192 / Math.max(d.w, d.h)), ks = [['0,5×', .5], ['1×', 1], ['2×', 2], ['4×', 4]].filter(k => k[1] <= Math.max(1, big + .001)), info = h('p.meta'), prev = h('.eprev', {}, renderDoc(d, Math.min(1, 520 / Math.max(d.w, d.h)), { full: 'proxy' })); prev.classList.toggle('alpha', alpha);
    let blob, key; const make = async () => { const k = JSON.stringify(st); if (blob && key === k) return blob; const kk = Math.min(st.k, big > 1 ? 99 : Math.max(big, .1)); const c = renderDoc(d, kk, { full: 'export', matte: st.f === 'jpeg' ? '#ffffff' : null }); blob = await densite(await toBlob(c, 'image/' + st.f, st.q), Math.round((d.dpi || 0) * st.k)); if (blob.type !== 'image/' + st.f) toast('Ce navigateur ne sait pas écrire du WebP : fichier PNG à la place.'); key = k; return blob; };
    let t; const size = () => { clearTimeout(t); info.textContent = `${Math.round(d.w * st.k)} × ${Math.round(d.h * st.k)} px · calcul du poids…`; t = setTimeout(async () => { try { const b = await make(); info.textContent = `${Math.round(d.w * st.k)} × ${Math.round(d.h * st.k)} px · ${poids(b.size)}`; } catch (e) { info.textContent = e.message; } }, 250); };
    const name = () => propre(d.name) + '.' + ({ 'image/jpeg': 'jpg', 'image/webp': 'webp' }[blob.type] || 'png');
    const qd = dial({ label: 'Qualité', min: 40, max: 100, def: 92, value: 92, unit: ' %', oninput: v => { st.q = v / 100; size(); } }); qd.hidden = st.f === 'png';
    const save = async () => { try { telecharge(await make(), name()); dlg.close(); toast('Image enregistrée.'); } catch (e) { toast(e.message); } };
    const share = async () => { try { partage(await make(), name()); } catch (e) { toast(e.message); } };
    const copyB = async () => { try { const c = renderDoc(d, 1); await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(c) })]); toast('Image copiée.'); } catch { toast('Copie refusée par le navigateur.'); } };
    const dlg = dialog('Exporter', [prev, h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }, { id: 'webp', label: 'WebP' }], st.f, v => { st.f = v; qd.hidden = v === 'png'; size(); })), h('.row.center', {}, seg(ks.map(k => ({ id: k[1], label: k[0] })), 1, v => { st.k = v; size(); })), qd, info, alpha ? h('p.hint', {}, 'Le fond est transparent : le JPEG le remplacera par du blanc.') : ''], [navigator.share && pill('Partager', share, { cls: 'big', icon: 'ph:share-network' }), window.ClipboardItem && pill('Copier', copyB, { cls: 'big', icon: 'ph:copy' }), pill('Enregistrer', save, { cls: 'big solid', icon: 'ph:download-simple' })].filter(Boolean)); size();
}

/* ---------- démarrage ---------- */
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--ink)"/><g fill="var(--paper)"><path d="M16 5.5l4 6.2h-8z"/><rect x="15" y="14" width="2" height="12" rx="1"/><rect x="10.4" y="18" width="2" height="8" rx="1"/><rect x="19.6" y="18" width="2" height="8" rx="1"/><rect x="5.8" y="20.5" width="2" height="5.5" rx="1"/><rect x="24.2" y="20.5" width="2" height="5.5" rx="1"/></g></svg>';
initEditor(edEl, { home: () => goHome(), exportDoc }); buildHome(); paintHome(); initCompte(infoB);
on(async (t, l) => { if (t === 'fillslot') { const f = await pickFiles(ed.doc.layers.filter(x => x.slot && !x.bmp).length > 1); if (!f.length) return; const empty = [layer(l.id), ...ed.doc.layers.filter(x => x.slot && !x.bmp && x.id !== l.id)]; for (let i = 0; i < Math.min(f.length, empty.length); i++) await setPhoto(empty[i], f[i]); } });
const incoming = files => { files = [...files].filter(f => f.type.startsWith('image/')); if (!files.length) return; if (edEl.hidden) openPhoto(files); else if (!toolOpen()) { const s = layer(ed.sel); s?.slot ? setPhoto(s, files[0]) : addPhotos(files); } };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dropping'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('dropping'); incoming(e.dataTransfer.files); });
addEventListener('paste', e => { if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; incoming(e.clipboardData?.files || []); });
if ('launchQueue' in window) launchQueue.setConsumer(async p => { if (p.files?.length) incoming(await Promise.all(p.files.map(f => f.getFile()))); });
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
import { FX } from './effects.js'; import { LOOKS } from './looks.js'; import { run, copy, fxPasses, lutPass } from './gl.js';
if (__DEV__) window.__art = { ed, openTool, endTool, renderDoc, loadDoc, buildTemplate, TEMPLATES, commit, placeDoc, FX, LOOKS, run, copy, fxPasses, lutPass, bitmaps };

// Accueil, export et démarrage.
import { ed, listProjects, openProject, deleteProject, renameProject, duplicateProject, fileToCanvas, docFromCanvas, loadDoc, newDoc, saveNow, addBitmap, bitmaps, toBlob, emit, layer, commit, clamp, on } from './state.js';
import { h, icon, btn, pill, rail, toast, menu, dialog, pickFiles, dial, seg, busy } from './ui.js';
import { initEditor, openTool, endTool, toolOpen } from './editor.js';
import './tools/crop.js'; import './tools/photo.js'; import './tools/brush.js'; import './tools/face.js';
import { addPhotos, setPhoto, FORMATS, formatThumb } from './tools/objects.js';
import { newCollage, miniLayout, layoutsFor } from './collage.js';
import { TEMPLATES, buildTemplate } from './templates.js';
import { renderDoc, dropCaches } from './render.js';
import { fit } from './stage.js';
import { initCompte } from './compte.js';

const homeEl = document.getElementById('home'), edEl = document.getElementById('editor');
const show = v => { const e = v === 'editor'; homeEl.hidden = e; edEl.hidden = !e; document.body.dataset.view = v; if (!e) window.scrollTo(0, 0); };
function enter() { show('editor'); if (location.hash !== '#edition') history.pushState(null, '', '#edition'); requestAnimationFrame(fit); }
async function goHome(pop) { if (toolOpen()) { await endTool(true); if (toolOpen()) return; } if (ed.doc) { const p = saveNow(); await p; } ed.doc = null; ed.hist = []; ed.hi = -1; ed.sel = null; bitmaps.clear(); dropCaches(); show('home'); if (!pop && location.hash) history.replaceState(null, '', location.pathname); paintHome(); }
addEventListener('popstate', () => { if (!edEl.hidden && location.hash !== '#edition') goHome(true); });
addEventListener('pagehide', () => ed.doc && saveNow()); document.addEventListener('visibilitychange', () => document.hidden && ed.doc && ed.dirty && saveNow());

async function openPhoto(files, tool, arg) {
  if (!files?.length) return; busy.show('Ouverture…');
  try { const c = await fileToCanvas(files[0]); loadDoc(docFromCanvas(c, files[0].name?.replace(/\.\w+$/, '').slice(0, 50))); enter(); if (files.length > 1) await addPhotos(files.slice(1)); }
  catch (e) { return toast(e.message); } finally { busy.hide(); }
  if (tool) openTool(tool, arg); navigator.storage?.persist?.();
}
const start = (tool, arg) => async () => openPhoto(await pickFiles(!tool), tool, arg);

/* ---------- accueil ---------- */
const samples = []; const sample = async i => samples[i] ||= fetch(`/samples/${i}.jpg`).then(r => r.blob()).then(b => fileToCanvas(b, 640));
const act = (n, sub, ic, fn) => h('button.act', { type: 'button', onclick: fn }, icon(ic), h('span', {}, h('b', {}, n), h('small', {}, sub)));
let urls = [];
const recentBox = h('.projects'), recentSec = h('section', { hidden: true }, h('h2', {}, 'Tes projets'), recentBox);
let installEvt; const instB = h('button.pill', { type: 'button', hidden: true, onclick: async () => { installEvt?.prompt(); await installEvt?.userChoice; instB.hidden = true; } }, icon('ph:download-simple'), 'Installer');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; instB.hidden = false; }); addEventListener('appinstalled', () => instB.hidden = true);
const infoB = btn('À propos', 'ph:info', about, 'ibtn');
function buildHome() {
  const tpl = rail([], 'tpls'), blank = rail(FORMATS.map(([n, w, H]) => h('button.fmtb', { type: 'button', onclick: () => { loadDoc(newDoc(w, H, { name: n })); enter(); } }, h('span.fw', {}, formatThumb(w, H)), h('b', {}, n), h('small', {}, `${w} × ${H}`))), 'fmts');
  homeEl.append(
    h('header.htop', {}, h('span.logo', { html: LOGO }), h('span.word', {}, 'Art'), h('.grow'), instB, infoB),
    h('main', {},
      h('section.hero', {}, h('button.drop', { type: 'button', onclick: start() }, h('span.disc', {}, icon('ph:plus')), h('b', {}, 'Ouvrir une photo'), h('small', {}, matchMedia('(pointer:coarse)').matches ? 'Depuis ton appareil' : 'ou dépose-la ici, ou colle-la')),
        h('.acts', {}, act('Collage', '2 à 9 photos', 'ph:squares-four', async () => { const f = await pickFiles(true); if (!f.length) return; busy.show('Préparation du collage…'); try { await newCollage(f); enter(); } finally { busy.hide(); } }), act('Détourer', 'Enlever le fond', 'ph:selection-background', start('cutout')), act('Effacer', 'Objet ou passant', 'ph:broom', start('erase')), act('Portrait', 'Peau et regard', 'ph:smiley', start('portrait')), act('Effets', 'Glitch, croquis', 'ph:magic-wand', start('fx')), act('Agrandir', 'Jusqu’à 4 fois', 'ph:arrows-out', start('upscale')))),
      recentSec, h('section', {}, h('h2', {}, 'Modèles'), tpl), h('section', {}, h('h2', {}, 'Toile vierge'), blank)));
  const cards = TEMPLATES.map(t => { const c = document.createElement('canvas'), k = 440 / t.h; c.width = Math.round(t.w * k); c.height = 440; const b = h('button.tpl', { type: 'button', 'aria-label': 'Modèle ' + t.n, style: { aspectRatio: `${t.w}/${t.h}` }, onclick: async () => { loadDoc(await buildTemplate(t)); enter(); } }, c); tpl.append(h('figure', {}, b, h('figcaption', {}, t.n))); return [t, c, b]; });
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
  recentBox.replaceChildren(...ps.map(p => { const u = URL.createObjectURL(p.thumb); urls.push(u); const more = btn('Options de ' + p.name, 'ph:dots-three', () => menu(more, [['Renommer', 'ph:pencil-simple', () => rename(p)], ['Dupliquer', 'ph:copy', async () => { await duplicateProject(p.id); paintHome(); }], ['Supprimer', 'ph:trash', () => { const d = dialog('Supprimer ce projet ?', h('p', {}, `« ${p.name} » sera effacé de cet appareil, sans retour possible. Les images déjà exportées ne sont pas touchées.`), [pill('Garder', () => d.close(), { cls: 'big' }), pill('Supprimer', async () => { d.close(); await deleteProject(p.id); paintHome(); }, { cls: 'big danger' })]); }, 'danger']]), 'ibtn');
    return h('.proj', {}, h('button.pth', { type: 'button', 'aria-label': 'Ouvrir ' + p.name, onclick: async () => { busy.show('Ouverture…'); try { await openProject(p.id); enter(); } catch (e) { toast(e.message); } finally { busy.hide(); } } }, h('img', { src: u, alt: '', style: { aspectRatio: `${p.w}/${p.h}` } })), h('.pinfo', {}, h('span', {}, p.name), more)); }));
}
function rename(p) { const i = h('input.search', { value: p.name, maxLength: 60, 'aria-label': 'Nom du projet' }), go = async () => { d.close(); await renameProject(p.id, i.value.trim() || 'Sans titre'); paintHome(); }, d = dialog('Renommer', i, [pill('Enregistrer', go, { cls: 'big solid' })]); i.onkeydown = e => e.key === 'Enter' && go(); i.select(); }
function about() {
  const a = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
  dialog('À propos', [h('p', {}, 'Tes photos ne quittent pas ton appareil : tout le traitement, IA comprise, se fait dans le navigateur. Les projets sont gardés ici ; vider les données du site les efface.'),
    h('h3', {}, 'Merci à'), h('ul', {}, h('li', {}, a('ormbg', 'https://github.com/schirrmacher/ormbg'), ' (Apache 2.0) pour le détourage'), h('li', {}, a('MI-GAN', 'https://github.com/Picsart-AI-Research/MI-GAN'), ' (MIT) pour l’effacement'), h('li', {}, a('Real-ESRGAN', 'https://github.com/xinntao/Real-ESRGAN'), ' (', a('BSD 3', '/models/LICENSE-realesrgan.txt'), ') pour l’agrandissement'), h('li', {}, a('MediaPipe', 'https://github.com/google-ai-edge/mediapipe'), ' (Apache 2.0) pour le visage et les cheveux'), h('li', {}, a('Fluent Emoji', 'https://github.com/microsoft/fluentui-emoji'), ' (MIT) pour les stickers, ', a('Phosphor', 'https://phosphoricons.com'), ' (MIT) pour les icônes, ', a('Fontsource', 'https://fontsource.org'), ' (OFL) pour les polices'), h('li', {}, 'Photos d’exemple sur Unsplash : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla'))]);
}

/* ---------- export ---------- */
function exportDoc() {
  if (!ed.doc) return; const go = async () => {
    if (toolOpen()) { await endTool(true); if (toolOpen()) return; } saveNow();
    const d = ed.doc, alpha = d.bg.type === 'none' && !(d.layers[0]?.base && !d.layers[0].mask && bitmaps.get(d.layers[0].bmp)?._opaque && d.layers[0].op === 1 && !d.layers[0].crop && !d.layers[0].rad) || d.frame?.id === 'stamp', st = { f: alpha ? 'png' : 'jpeg', q: .92, k: 1 };
    const iosLim = Math.sqrt(16.7e6 / (d.w * d.h)), big = Math.min(4, matchMedia('(pointer:coarse)').matches ? iosLim : 8192 / Math.max(d.w, d.h)), ks = [['0,5×', .5], ['1×', 1], ['2×', 2], ['4×', 4]].filter(k => k[1] <= Math.max(1, big + .001)), info = h('p.meta'), prev = h('.eprev', {}, renderDoc(d, Math.min(1, 520 / Math.max(d.w, d.h)), { full: 'proxy' })); prev.classList.toggle('alpha', alpha);
    let blob, key; const make = async () => { const k = JSON.stringify(st); if (blob && key === k) return blob; const kk = Math.min(st.k, big > 1 ? 99 : Math.max(big, .1)); const c = renderDoc(d, kk, { full: 'export', matte: st.f === 'jpeg' ? '#ffffff' : null }); blob = await toBlob(c, 'image/' + st.f, st.q); if (blob.type !== 'image/' + st.f) toast('Ce navigateur ne sait pas écrire du WebP : fichier PNG à la place.'); key = k; return blob; };
    let t; const size = () => { clearTimeout(t); info.textContent = `${Math.round(d.w * st.k)} × ${Math.round(d.h * st.k)} px · calcul du poids…`; t = setTimeout(async () => { try { const b = await make(); info.textContent = `${Math.round(d.w * st.k)} × ${Math.round(d.h * st.k)} px · ${b.size > 1e6 ? (b.size / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.round(b.size / 1e3) + ' Ko'}`; } catch (e) { info.textContent = e.message; } }, 250); };
    const name = () => (d.name || 'art').replace(/[\\/:*?"<>|]+/g, '-').trim() + '.' + ({ 'image/jpeg': 'jpg', 'image/webp': 'webp' }[blob.type] || 'png');
    const qd = dial({ label: 'Qualité', min: 40, max: 100, def: 92, value: 92, unit: ' %', oninput: v => { st.q = v / 100; size(); } }); qd.hidden = st.f === 'png';
    const save = async () => { try { const b = await make(), u = URL.createObjectURL(b), a = h('a', { href: u, download: name() }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); dlg.close(); toast('Image enregistrée.'); } catch (e) { toast(e.message); } };
    const share = async () => { try { const b = await make(), f = new File([b], name(), { type: b.type }); if (!navigator.canShare?.({ files: [f] })) return toast('Le partage n’est pas possible ici : enregistre l’image.'); await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('Partage refusé par le navigateur : enregistre l’image.'); } };
    const copyB = async () => { try { const c = renderDoc(d, 1); await navigator.clipboard.write([new ClipboardItem({ 'image/png': toBlob(c) })]); toast('Image copiée.'); } catch { toast('Copie refusée par le navigateur.'); } };
    const dlg = dialog('Exporter', [prev, h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }, { id: 'webp', label: 'WebP' }], st.f, v => { st.f = v; qd.hidden = v === 'png'; size(); })), h('.row.center', {}, seg(ks.map(k => ({ id: k[1], label: k[0] })), 1, v => { st.k = v; size(); })), qd, info, alpha ? h('p.hint', {}, 'Le fond est transparent : le JPEG le remplacera par du blanc.') : ''], [navigator.share && pill('Partager', share, { cls: 'big', icon: 'ph:share-network' }), window.ClipboardItem && pill('Copier', copyB, { cls: 'big', icon: 'ph:copy' }), pill('Enregistrer', save, { cls: 'big solid', icon: 'ph:download-simple' })].filter(Boolean)); size();
  }; go();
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
if (__DEV__) window.__art = { ed, openTool, endTool, renderDoc, loadDoc, buildTemplate, TEMPLATES, commit, FX, LOOKS, run, copy, fxPasses, lutPass, bitmaps };

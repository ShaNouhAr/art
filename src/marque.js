// Kit de marque : logos, couleurs et polices gardés sur l'appareil et posés en un geste.
import { def, startTool, endTool, openTool, refresh } from './editor.js';
import { ed, uid, fileToCanvas, resized, toBlob, addBitmap, newLayer } from './state.js';
import { h, btn, pill, dialog, toast, pickFiles, setPalette } from './ui.js';
import { ecrire, lire, effacer } from './depot.js';
import { loadFont } from './tools/objects.js';
import { fitText } from './render.js';
import { extrait } from './tools/plus.js';
import { FONTS } from './fonts.js';

const VIDE = { nom: '', couleurs: [], titre: 'Onest', texte: 'Onest', logos: [] }, lis = (k, d) => { try { return JSON.parse(localStorage[k]) || d; } catch { return d; } };
/** Tous les kits, dont un seul est actif. localStorage.marque garde une copie du kit actif, comme avant qu'il y en ait plusieurs. */
export const kits = () => { const a = lis('marques', null); return a?.length ? a.map(m => ({ ...VIDE, ...m })) : [{ ...VIDE, ...lis('marque', {}), id: 'k1' }]; };
export const marque = () => { const a = kits(); return a.find(m => m.id === localStorage.marqueActive) || a[0]; };
const garde = m => { const a = kits(), i = a.findIndex(x => x.id === m.id); i < 0 ? a.push(m) : a[i] = m; localStorage.marques = JSON.stringify(a); active(m); }, active = m => { localStorage.marqueActive = m.id; localStorage.marque = JSON.stringify(m); if (m.couleurs.length) setPalette([...m.couleurs]); };
/** Ajoute un logo ou des couleurs au kit actif, depuis un autre outil. */
export async function versMarque(c, o = {}) { const m = marque(), id = uid(); await ecrire('medias', { blob: await toBlob(c, 'image/png'), name: 'logo.png', type: 'image' }, 'marque/' + id); m.logos.push(id); if (o.nom && !m.nom) m.nom = o.nom; if (o.couleurs && !m.couleurs.length) m.couleurs = o.couleurs; garde(m); }
/** Pastilles pour passer d'un kit à l'autre. */
const choixKit = (fn, plus) => { const a = kits(), m = marque(); return a.length < 2 && !plus ? '' : h('.row.center.wrap', {}, a.map((k, i) => pill(k.nom || 'Kit ' + (i + 1), () => { active(k); fn(k); }, { on: k.id === m.id })), plus && a.length < 12 && pill('Nouveau kit', () => { const k = { ...VIDE, id: uid(), couleurs: [], logos: [] }; garde(k); fn(k); }, { icon: 'ph:plus' })); };
const logo = async id => { const e = await lire('medias', 'marque/' + id); return e && fileToCanvas(e.blob, 2048); }, poidsDe = f => { const p = FONTS.find(x => x.f === f); return p?.w?.at(-1) || 400; };
/** Premier logo du kit actif, s'il y en a un. */
export const logoActif = async () => { const m = marque(); return m.logos.length ? await logo(m.logos[0]) : null; };
/** Rangée de logos ; touche(id, canvas) quand on en choisit un. */
function logos(m, touche, retire) { const r = h('.row.center.wrap.logos'); for (const id of m.logos) { const b = h('button.logo.alpha', { type: 'button', 'aria-label': 'Logo' }); logo(id).then(c => { if (!c) return b.remove(); b.append(resized(c, 160)); b.onclick = () => touche(id, c); }).catch(e => { console.warn(e); b.remove(); }); r.append(retire ? h('.logob', {}, b, btn('Retirer ce logo', 'ph:x', () => retire(id), 'ibtn sm')) : b); } return r; }
export function kit(apres) {
  let m = marque(); const corps = h('.pzone'), peint = () => {
    const coul = h('.row.center.wrap.coulk', {}, m.couleurs.map((c, i) => h('.logob', {}, h('label.sw', { style: { background: c }, title: c }, h('input', { type: 'color', value: c, 'aria-label': 'Couleur ' + (i + 1), onchange: e => { m.couleurs[i] = e.target.value; garde(m); peint(); } })), btn('Retirer la couleur ' + c, 'ph:x', () => { m.couleurs.splice(i, 1); garde(m); peint(); }, 'ibtn sm'))), m.couleurs.length < 8 && pill('Couleur', () => { m.couleurs.push('#e30b5c'); garde(m); peint(); }, { icon: 'ph:plus' }));
    const pol = (n, k) => h('label.polk', {}, n, h('select.mpol', { 'aria-label': 'Police ' + n.toLowerCase(), style: { fontFamily: `"${m[k]}"` }, onchange: e => { m[k] = e.target.value; garde(m); loadFont(m[k], poidsDe(m[k])).then(peint); } }, FONTS.map(f => h('option', { value: f.f, selected: f.f === m[k] }, f.n || f.f))));
    const retire = kits().length > 1 && pill('Supprimer ce kit', () => { const q = dialog('Supprimer ce kit ?', h('p', {}, `« ${m.nom || 'Sans nom'} », ses couleurs et ses logos seront effacés de cet appareil. Les projets déjà faits ne changent pas.`), [pill('Garder', () => q.close(), { cls: 'big' }), pill('Supprimer', async () => { q.close(); const a = kits().filter(k => k.id !== m.id); localStorage.marques = JSON.stringify(a); for (const id of m.logos) await effacer('medias', 'marque/' + id).catch(() => {}); active(a[0]); m = a[0]; peint(); }, { cls: 'big danger' })]); }, { icon: 'ph:trash' });
    corps.replaceChildren(choixKit(k => { m = k; peint(); }, true), h('input.search', { value: m.nom, maxLength: 60, placeholder: 'Nom de la marque', 'aria-label': 'Nom de la marque', onchange: e => { m.nom = e.target.value.trim(); garde(m); peint(); } }), h('h3', {}, 'Logos'), logos(m, () => {}, async id => { m.logos = m.logos.filter(x => x !== id); garde(m); await effacer('medias', 'marque/' + id); peint(); }), h('.row.center', {}, pill('Ajouter un logo', async () => { for (const f of await pickFiles(true)) try { const c = await fileToCanvas(f, 2048), id = uid(); await ecrire('medias', { blob: await toBlob(c, 'image/png'), name: f.name, type: 'image' }, 'marque/' + id); m.logos.push(id); if (!m.couleurs.length) m.couleurs = extrait(c, 5); garde(m); } catch (e) { toast(e.message); } peint(); }, { icon: 'ph:plus' })), h('h3', {}, 'Couleurs'), coul, h('h3', {}, 'Polices'), h('.row.center.wrap', {}, pol('Titres', 'titre'), pol('Textes', 'texte')), retire ? h('.row.center', {}, retire) : '');
  }; peint(); const d = dialog('Kit de marque', [corps, h('p.hint', {}, 'Dans l’éditeur, ouvre Outils puis Marque pour l’utiliser.')], [pill('Terminé', () => d.close(), { cls: 'big solid' })]); d.onclosed = () => { if (m.couleurs.length) setPalette([...m.couleurs]); apres?.(); };
}
def({ id: 'marque', label: 'Marque', icon: 'ph:storefront', open() {
  const m = marque(); if (kits().length < 2 && !m.logos.length && !m.couleurs.length) return kit(() => marque().logos.length + marque().couleurs.length && toast('Kit de marque enregistré.'));
  startTool({ title: m.nom || 'Kit de marque', body(el) {
    const D = () => ed.doc, textes = () => D().layers.filter(l => l.type === 'text'), pose = (id, c) => { const k = Math.min(D().w * .26 / c.width, D().h * .2 / c.height), w = c.width * k, H = c.height * k, mg = Math.min(D().w, D().h) * .04, l = newLayer('image', { name: 'Logo', bmp: addBitmap(c), w, h: H, x: D().w - w / 2 - mg, y: D().h - H / 2 - mg }); D().layers.push(l); refresh(); toast('Logo posé en bas à droite.'); };
    const tout = async () => { const T = textes(); if (T.length) { await Promise.all([m.titre, m.texte].map(f => loadFont(f, poidsDe(f)))); const max = Math.max(...T.map(l => l.size)); T.forEach(l => { const g = l.size >= max * .7; l.font = g ? m.titre : m.texte; l.weight = poidsDe(l.font); if (m.couleurs.length) l.fill = m.couleurs[g ? 0 : Math.min(1, m.couleurs.length - 1)]; fitText(l); }); } const F = D().layers.filter(l => l.type === 'shape'); F.forEach((l, i) => { if (m.couleurs.length) l.fill = m.couleurs[(i + 1) % m.couleurs.length]; }); refresh(); toast(T.length + F.length ? 'Couleurs et polices de la marque posées.' : 'Ajoute un texte ou une forme pour voir la marque.'); };
    el.append(choixKit(() => { endTool(false).then(() => openTool('marque')); }), logos(m, pose), h('.palette.petite', {}, m.couleurs.map(c => h('button', { type: 'button', style: { background: c }, 'aria-label': 'Fond ' + c, title: 'Mettre en fond', onclick: () => { D().bg = { type: 'color', c }; refresh(); } }))), h('.row.center.wrap', {}, pill('Appliquer aux textes et formes', tout, { icon: 'ph:magic-wand' }), pill('Modifier le kit', () => kit(), { icon: 'ph:pencil-simple' }))); setPalette([...m.couleurs]);
  } });
} });

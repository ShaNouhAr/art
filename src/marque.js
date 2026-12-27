// Kit de marque : logos, couleurs et polices gardés sur l'appareil et posés en un geste.
import { def, startTool, refresh } from './editor.js';
import { ed, uid, fileToCanvas, resized, toBlob, addBitmap, newLayer } from './state.js';
import { h, btn, pill, dialog, toast, pickFiles, setPalette } from './ui.js';
import { ecrire, lire, effacer } from './depot.js';
import { loadFont } from './tools/objects.js';
import { fitText } from './render.js';
import { extrait } from './tools/plus.js';
import { FONTS } from './fonts.js';

const VIDE = { nom: '', couleurs: [], titre: 'Onest', texte: 'Onest', logos: [] }; export const marque = () => { try { return { ...VIDE, ...JSON.parse(localStorage.marque || '{}') }; } catch { return { ...VIDE }; } }; const garde = m => { localStorage.marque = JSON.stringify(m); };
const logo = async id => { const e = await lire('medias', 'marque/' + id); return e && fileToCanvas(e.blob, 2048); }, poidsDe = f => { const p = FONTS.find(x => x.f === f); return p?.w?.at(-1) || 400; };
/** Rangée de logos ; touche(id, canvas) quand on en choisit un. */
function logos(m, touche, retire) { const r = h('.row.center.wrap.logos'); for (const id of m.logos) { const b = h('button.logo.alpha', { type: 'button', 'aria-label': 'Logo' }); logo(id).then(c => { if (!c) return b.remove(); b.append(resized(c, 160)); b.onclick = () => touche(id, c); }).catch(e => { console.warn(e); b.remove(); }); r.append(retire ? h('.logob', {}, b, btn('Retirer ce logo', 'ph:x', () => retire(id), 'ibtn sm')) : b); } return r; }
export function kit(apres) {
  const m = marque(), corps = h('.pzone'), peint = () => {
    const coul = h('.row.center.wrap.coulk', {}, m.couleurs.map((c, i) => h('.logob', {}, h('label.sw', { style: { background: c }, title: c }, h('input', { type: 'color', value: c, 'aria-label': 'Couleur ' + (i + 1), onchange: e => { m.couleurs[i] = e.target.value; garde(m); peint(); } })), btn('Retirer la couleur ' + c, 'ph:x', () => { m.couleurs.splice(i, 1); garde(m); peint(); }, 'ibtn sm'))), m.couleurs.length < 8 && pill('Couleur', () => { m.couleurs.push('#e30b5c'); garde(m); peint(); }, { icon: 'ph:plus' }));
    const pol = (n, k) => h('label.polk', {}, n, h('select.mpol', { 'aria-label': 'Police ' + n.toLowerCase(), style: { fontFamily: `"${m[k]}"` }, onchange: e => { m[k] = e.target.value; garde(m); loadFont(m[k], poidsDe(m[k])).then(peint); } }, FONTS.map(f => h('option', { value: f.f, selected: f.f === m[k] }, f.n || f.f))));
    corps.replaceChildren(h('input.search', { value: m.nom, maxLength: 60, placeholder: 'Nom de la marque', 'aria-label': 'Nom de la marque', onchange: e => { m.nom = e.target.value.trim(); garde(m); } }), h('h3', {}, 'Logos'), logos(m, () => {}, async id => { m.logos = m.logos.filter(x => x !== id); garde(m); await effacer('medias', 'marque/' + id); peint(); }), h('.row.center', {}, pill('Ajouter un logo', async () => { for (const f of await pickFiles(true)) try { const c = await fileToCanvas(f, 2048), id = uid(); await ecrire('medias', { blob: await toBlob(c, 'image/png'), name: f.name, type: 'image' }, 'marque/' + id); m.logos.push(id); if (!m.couleurs.length) m.couleurs = extrait(c, 5); garde(m); } catch (e) { toast(e.message); } peint(); }, { icon: 'ph:plus' })), h('h3', {}, 'Couleurs'), coul, h('h3', {}, 'Polices'), h('.row.center.wrap', {}, pol('Titres', 'titre'), pol('Textes', 'texte')));
  }; peint(); const d = dialog('Kit de marque', [corps, h('p.hint', {}, 'Dans l’éditeur, ouvre Outils puis Marque pour l’utiliser.')], [pill('Terminé', () => d.close(), { cls: 'big solid' })]); d.onclosed = () => { if (m.couleurs.length) setPalette([...m.couleurs]); apres?.(); };
}
def({ id: 'marque', label: 'Marque', icon: 'ph:storefront', open() {
  const m = marque(); if (!m.logos.length && !m.couleurs.length) return kit(() => marque().logos.length + marque().couleurs.length && toast('Kit de marque enregistré.'));
  startTool({ title: m.nom || 'Kit de marque', body(el) {
    const D = () => ed.doc, textes = () => D().layers.filter(l => l.type === 'text'), pose = (id, c) => { const k = Math.min(D().w * .26 / c.width, D().h * .2 / c.height), w = c.width * k, H = c.height * k, mg = Math.min(D().w, D().h) * .04, l = newLayer('image', { name: 'Logo', bmp: addBitmap(c), w, h: H, x: D().w - w / 2 - mg, y: D().h - H / 2 - mg }); D().layers.push(l); refresh(); toast('Logo posé en bas à droite.'); };
    const tout = async () => { const T = textes(); if (T.length) { await Promise.all([m.titre, m.texte].map(f => loadFont(f, poidsDe(f)))); const max = Math.max(...T.map(l => l.size)); T.forEach(l => { const g = l.size >= max * .7; l.font = g ? m.titre : m.texte; l.weight = poidsDe(l.font); if (m.couleurs.length) l.fill = m.couleurs[g ? 0 : Math.min(1, m.couleurs.length - 1)]; fitText(l); }); } const F = D().layers.filter(l => l.type === 'shape'); F.forEach((l, i) => { if (m.couleurs.length) l.fill = m.couleurs[(i + 1) % m.couleurs.length]; }); refresh(); toast(T.length + F.length ? 'Couleurs et polices de la marque posées.' : 'Ajoute un texte ou une forme pour voir la marque.'); };
    el.append(logos(m, pose), h('.palette.petite', {}, m.couleurs.map(c => h('button', { type: 'button', style: { background: c }, 'aria-label': 'Fond ' + c, title: 'Mettre en fond', onclick: () => { D().bg = { type: 'color', c }; refresh(); } }))), h('.row.center.wrap', {}, pill('Appliquer aux textes et formes', tout, { icon: 'ph:magic-wand' }), pill('Modifier le kit', () => kit(), { icon: 'ph:pencil-simple' }))); setPalette([...m.couleurs]);
  } });
} });

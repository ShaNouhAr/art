// Polices importées par l'utilisateur, gardées sur l'appareil.
import { FONTS, FAMILLES } from './fonts.js';
import { h, rail } from './ui.js';
import { tout, ecrire, effacer } from './depot.js';
import { uid } from './state.js';
const lie = async p => { const f = new FontFace(p.f, await p.blob.arrayBuffer()); await f.load(); document.fonts.add(f); FONTS.unshift({ f: p.f, perso: p.id, face: f }); };
/** À lancer au démarrage, avant d'ouvrir un projet. */
export const policesPretes = (async () => { for (const p of await tout('polices')) try { await lie(p); } catch (e) { console.warn('Police illisible', p.f, e); } })().catch(e => console.warn(e));
export async function importePolice(file) {
  if (file.size > 2e7) throw new Error('Police trop lourde (20 Mo au maximum).'); let f = file.name.replace(/\.\w+$/, '').replace(/["\\;{}]/g, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Ma police'; const base = f;
  for (let i = 2; FONTS.some(x => x.f.toLowerCase() === f.toLowerCase()); i++) f = `${base} ${i}`; const p = { id: uid(), f, blob: new Blob([await file.arrayBuffer()]) };
  try { await lie(p); } catch { throw new Error(`${file.name} n’est pas une police lisible (TTF, OTF, WOFF ou WOFF2).`); } await ecrire('polices', p); return FONTS[0];
}
export async function retirePolice(f) { await effacer('polices', f.perso); document.fonts.delete(f.face); FONTS.splice(FONTS.indexOf(f), 1); }

const cleP = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
/** Liste de polices avec recherche et familles. Une police n'est téléchargée que lorsqu'elle devient visible. tuile(f, bouton) peut enrober le bouton. */
export function listePolices(actuelle, choisit, tuile = (f, b) => b) {
  const g = h('.fonts'), n = h('p.hint', { role: 'status' }), q = h('input.search', { type: 'search', placeholder: `Chercher parmi ${FONTS.length} polices`, 'aria-label': 'Chercher une police', oninput: () => peint() }), O = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { O.unobserve(e.target); const f = e.target._f; Object.assign(e.target.style, { fontFamily: `"${f.f}"`, fontWeight: f.w?.at(-1) || 400 }); } }, { rootMargin: '80px' }); let fam = FONTS.find(f => f.f === actuelle())?.g || 'Favorites';
  const tabs = ['Favorites', ...FAMILLES, 'Toutes'].map(t => h('button.cat', { type: 'button', 'aria-pressed': String(t === fam), onclick: () => { fam = t; q.value = ''; peint(); } }, t));
  const peint = () => { const c = cleP(q.value.trim()), L = FONTS.filter(f => c ? cleP((f.n || '') + ' ' + f.f + ' ' + (f.g || '')).includes(c) : fam === 'Toutes' || (f.g || 'Favorites') === fam); O.disconnect(); tabs.forEach(b => b.setAttribute('aria-pressed', String(!c && b.textContent === fam))); n.textContent = L.length ? `${L.length} police${L.length > 1 ? 's' : ''}` : 'Aucune police de ce nom.';
    g.replaceChildren(...L.map(f => { const b = h('button.font', { type: 'button', 'aria-pressed': String(actuelle() === f.f), onclick: async () => { await choisit(f); g.querySelectorAll('.font').forEach(c => c.setAttribute('aria-pressed', String(c === b))); } }, f.n || f.f); b._f = f; O.observe(b); return tuile(f, b); })); };
  peint(); return Object.assign(h('.pzone.choixp', {}, q, rail(tabs, 'cats'), n, g), { peint });
}

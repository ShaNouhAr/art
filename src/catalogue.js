// Écran Créer : tout ce qu'on peut commencer, rangé par thème et cherchable.
import { h, icon, dialog, rail } from './ui.js';

export const plat = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'");
/** Chaque mot cherché doit commencer un mot du texte (ou y figurer, à partir de 4 lettres). */
export const repond = (texte, txt) => { const M = plat(texte).split(/[\s']+/); return plat(txt).split(/[\s']+/).filter(Boolean).every(v => M.some(m => m.startsWith(v) || v.length > 3 && m.includes(v))); };
/** Bouton d'action : icône, nom, courte explication. */
export const act = (n, sub, ic, fn, cls) => h('button.act', { type: 'button', class: cls, onclick: fn }, icon(ic), h('span', {}, h('b', {}, n), h('small', {}, sub)));
/** Actions du catalogue [nom, aide, icône, fonction, autres mots] qui répondent à la recherche. */
export const cherche = (cat, txt) => txt.trim() ? cat.flatMap(g => g[1]).filter(a => repond(a[0] + ' ' + a[1] + ' ' + (a[4] || ''), txt)) : [];

/** o : { grands, catalogue, recents(), outils(txt) } */
export function ecranCreer({ grands, catalogue, recents, outils }) {
  const f = fn => e => { d.close(); fn(e); }, bouton = ([n, sub, ic, fn]) => act(n, sub, ic, f(fn)), corps = h('.crc');
  const q = h('input.search', { type: 'search', placeholder: 'Chercher : logo, PDF, détourer…', 'aria-label': 'Chercher dans Créer', oninput: () => peint() });
  const R = recents(f), base = [h('.grands', {}, grands.map(a => act(a[0], a[1], a[2], f(a[3]), 'gros'))), R.length ? h('section', {}, h('h3', {}, 'Tes projets récents'), rail(R, 'crr')) : '', ...catalogue.map(([n, L]) => h('section', {}, h('h3', {}, n), h('.acts', {}, L.map(bouton))))];
  const peint = () => {
    if (!q.value.trim()) return corps.replaceChildren(...base);
    const L = cherche(catalogue, q.value), O = outils(q.value).filter(o => !L.some(a => a[0] === o.n));
    corps.replaceChildren(...L.length ? [h('.acts', {}, L.map(bouton))] : [], ...O.length ? [h('h3', {}, 'Outils photo'), h('.acts', {}, O.map(o => act(o.n, 'Choisir une photo', o.ic, f(o.va))))] : [], ...L.length + O.length ? [] : [h('p.empty', {}, 'Rien à ce nom.')]);
  };
  peint(); const d = dialog('Créer', [h('.chrch', {}, icon('ph:magnifying-glass'), q), corps]); d.classList.add('cr', 'crp'); d.querySelector('header .ibtn').focus({ preventScroll: true }); return d;
}

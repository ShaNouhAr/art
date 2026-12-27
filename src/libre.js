// Collage libre : photos entières posées selon une composition, chacune reste un calque à bouger.
import { ed, newDoc, newLayer, loadDoc, addBitmap, bmp, fileToCanvas, clamp } from './state.js';
import { def, startTool, refresh } from './editor.js';
import { h, rail, dial, colors, seg, pill, toast, reveal } from './ui.js';
import { hasard } from './tools/zone.js';
import { palette } from './tools/objects.js';
export const LIBRE_MAX = 20;
// f(i, n, R, W, H) → [x, y, côté, rotation] : centre en fraction du cadre, côté moyen en fraction du petit côté.
const cote = (n, k = 1) => k * Math.min(.62, 1.02 / Math.sqrt(n)), grille = (n, r) => { const c = Math.max(1, Math.round(Math.sqrt(n * r))), l = Math.ceil(n / c); return i => { const y = Math.floor(i / c), m = y === l - 1 ? n - c * (l - 1) : c; return [(i % c + .5) / m, (y + .5) / l]; }; };
// Contour d'un cœur découpé en 240 pas de même longueur, à partir de la pointe du bas.
const COEUR = (() => { const P = Array.from({ length: 1441 }, (_, k) => { const a = 3.14159 + k / 1440 * 6.28319; return [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]; }), S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); return Array.from({ length: 240 }, (_, k) => P[S.findIndex(s => s >= k / 240 * S.at(-1))]); })();
export const COMPOS = [
  ['eparpille', 'Éparpillé', (i, n, R, r) => { const [x, y] = grille(n, r)(i); return [.5 + (x - .5) * .92 + (R() - .5) * .09, .5 + (y - .5) * .9 + (R() - .5) * .09, cote(n, 1.02), (R() - .5) * 26]; }],
  ['mur', 'Mur de photos', (i, n, R, r) => { const [x, y] = grille(n, r)(i); return [.5 + (x - .5) * .94, .5 + (y - .5) * .94, cote(n, .82), (R() - .5) * 7]; }],
  ['cercle', 'Cercle', (i, n) => { const a = i / n * 6.2832 - 1.5708; return [.5 + Math.cos(a) * .33, .5 + Math.sin(a) * .33, clamp(1.75 / n, .15, .42), 0]; }],
  ['ronde', 'Ronde penchée', (i, n) => { const a = i / n * 6.2832 - 1.5708; return [.5 + Math.cos(a) * .33, .5 + Math.sin(a) * .33, clamp(1.75 / n, .15, .4), a * 57.296 + 90]; }],
  ['vedette', 'Vedette au centre', (i, n) => { if (i === n - 1) return [.5, .5, .56, 0]; const a = i / (n - 1) * 6.2832 - 2.2; return [.5 + clamp(Math.cos(a) * .52, -.38, .38), .5 + clamp(Math.sin(a) * .52, -.38, .38), clamp(1.3 / (n - 1), .15, .32), Math.cos(a * 3) * 8]; }],
  ['une', 'Grande en haut', (i, n) => { if (i === n - 1) return [.5, .34, .66, -2]; const c = n < 6 ? n - 1 : Math.ceil((n - 1) / Math.ceil((n - 1) / 5)), l = Math.ceil((n - 1) / c), y = Math.floor(i / c), m = y === l - 1 ? n - 1 - c * (l - 1) : c; return [(i % c + .5) / m * .94 + .03, .79 + (l > 1 ? (y - (l - 1) / 2) * (.34 / l) : 0), clamp(1.02 / c, .14, .34) / (l > 1 ? 1.15 : 1), (i % 2 ? 4 : -4)]; }],
  ['eventail', 'Éventail', (i, n) => { const t = n > 1 ? i / (n - 1) - .5 : 0, a = t * Math.min(1.9, .32 * n); return [.5 + Math.sin(a) * .36, .8 - Math.cos(a) * .4, .4, a * 57.296]; }],
  ['cascade', 'Cascade', (i, n) => { const t = n > 1 ? i / (n - 1) : .5; return [.25 + t * .5, .25 + t * .5, clamp(.62 - n * .02, .3, .5), -6]; }],
  ['escalier', 'Escalier', (i, n) => { const t = n > 1 ? i / (n - 1) : .5; return [.13 + t * .74, .84 - t * .68, clamp(1.35 / n, .15, .42), 0]; }],
  ['vague', 'Vague', (i, n) => { const t = (i + .5) / n; return [.06 + t * .88, .5 + Math.sin(t * 6.2832) * .25, clamp(1.6 / n, .16, .42), Math.cos(t * 6.2832) * 14]; }],
  ['coeur', 'Cœur', (i, n) => { const [x, y] = COEUR[Math.round((i + (n % 2 ? 0 : .5)) / n * COEUR.length) % COEUR.length]; return [.5 + x / 42, .47 - y / 42, clamp(1.5 / n, .13, .34), 0]; }],
  ['spirale', 'Spirale', (i, n) => { const j = n - 1 - i, a = j * 2.4, q = Math.sqrt((j + .3) / n) * .4; return [.5 + Math.cos(a) * q, .5 + Math.sin(a) * q, clamp(1 / Math.sqrt(n), .17, .5), (i % 2 ? 6 : -6)]; }],
  ['pile', 'Pile', (i, n, R) => [.5 + (R() - .5) * .16, .5 + (R() - .5) * .16, .6, i === n - 1 ? -2 : (R() - .5) * 46]],
  ['colonnes', 'Deux colonnes', (i, n) => { const l = Math.ceil(n / 2), y = i >> 1, seul = n % 2 && i === n - 1; return [seul ? .5 : i % 2 ? .73 : .27, (y + .5) / l * .94 + .03 + (seul ? 0 : i % 2 ? .02 : -.02), Math.min(.46, .95 / l), i % 2 ? 3 : -3]; }],
];
/** Places d'une composition ; g : tirage. r : largeur sur hauteur. */
export function places(id, n, g = 1, r = 1) { const R = hasard(g * 97 + 13), f = COMPOS.find(c => c[0] === id)?.[2] || COMPOS[0][2]; return Array.from({ length: n }, (_, i) => f(i, n, R, r)); }
const photos = d => d.layers.filter(l => l.type === 'image' && l.bmp && !l.tex && !l.flare && !l.slot && !l.qr && !l.locked);
export function compose(d) {
  const c = d.libre, L = photos(d), U = Math.min(d.w, d.h), P = places(c.id, L.length, c.g, d.w / d.h);
  L.forEach((l, i) => { const [x, y, s, r] = P[i], q = l.w / l.h, a = s * U * c.taille; l.w = a * Math.sqrt(q); l.h = a / Math.sqrt(q); l.rot = r * c.rot; l.x = d.w * (.5 + (x - .5) * c.ecart); l.y = d.h * (.5 + (y - .5) * c.ecart); habille(l, c); });
}
const habille = (l, c) => { l.outline = c.bord ? { w: c.bord, c: c.coul } : null; l.shadow = c.ombre ? { o: c.ombre, b: .05, x: 0, y: .025, c: '#000000' } : null; l.rad = c.rad; };
export async function collageLibre(fichiers) {
  const n = Math.min(LIBRE_MAX, fichiers.length), I = []; if (fichiers.length > LIBRE_MAX) toast(`Les ${LIBRE_MAX} premières photos sont utilisées.`);
  for (const f of fichiers.slice(0, n)) try { I.push(await fileToCanvas(f, n > 9 ? 1200 : 1800)); } catch (e) { toast(e.message); } if (!I.length) return false;
  const d = newDoc(2160, 2160, { name: 'Collage libre', bg: { type: 'color', c: '#efe9df' }, libre: { id: I.length < 3 ? 'cascade' : 'eparpille', g: 1, taille: 1, ecart: 1, rot: 1, bord: .035, coul: '#ffffff', ombre: .3, rad: 0 } });
  I.forEach((c, i) => d.layers.push(newLayer('image', { name: 'Photo ' + (i + 1), bmp: addBitmap(c, c._opaque), w: c.width, h: c.height }))); compose(d); loadDoc(d); return true;
}
const mini = (id, n, r) => h('i.mini', { style: { width: '44px', height: '44px', overflow: 'hidden' } }, places(id, n, 1, r).map(([x, y, s, a]) => h('b', { style: { left: x * 44 - s * 20 + 'px', top: y * 44 - s * 20 + 'px', width: s * 40 + 'px', height: s * 40 + 'px', transform: `rotate(${a}deg)`, outline: '1px solid var(--bg)' } })));
def({ id: 'compo', label: 'Composition', icon: 'ph:squares-four', open() {
  const n = photos(ed.doc).length; if (!n) return toast('Ajoute d’abord des photos.'); const c = () => ed.doc.libre, va = () => { compose(ed.doc); refresh(); }, D = (label, k, min, max, def) => dial({ label, min, max, def, value: Math.round(c()[k] * 100), unit: ' %', oninput: v => { c()[k] = v / 100; va(); } }); ed.sel = null;
  startTool({ title: 'Composition', compare: false, body(el) {
    const box = h('.pzone'), B = COMPOS.map(([id, nom]) => { const b = h('button.lay', { type: 'button', 'aria-label': nom, title: nom, 'aria-pressed': String(c().id === id), onclick: () => { c().id = id; va(); B.forEach(q => q.setAttribute('aria-pressed', String(q === b))); reveal(b); } }, mini(id, Math.min(n, 12), ed.doc.w / ed.doc.h)); return b; });
    const vues = { place: () => [rail(B, 'lays'), h('.row.center.wrap', {}, pill('Autre tirage', () => { c().g++; va(); }, { icon: 'ph:dice-five' }), pill('Mélanger les photos', () => { const d = ed.doc, L = photos(d), k = L.slice(); k.push(...k.splice(0, 1 + Math.floor(Math.random() * Math.max(1, k.length - 1)))); d.layers = d.layers.map(l => { const i = L.indexOf(l); return i < 0 ? l : k[i]; }); va(); }, { icon: 'ph:shuffle' }))],
      taille: () => [D('Taille', 'taille', 40, 180, 100), D('Écartement', 'ecart', 40, 140, 100), D('Inclinaison', 'rot', 0, 200, 100)],
      bord: () => [D('Bord', 'bord', 0, 12, 3.5), D('Ombre', 'ombre', 0, 100, 30), D('Coins', 'rad', 0, 100, 0), h('p.hint', {}, 'Couleur du bord'), colors(c().coul, v => { c().coul = v; va(); }, { auto: palette() })] };
    const s = seg([{ id: 'place', label: 'Placement' }, { id: 'taille', label: 'Taille' }, { id: 'bord', label: 'Bord et ombre' }], 'place', v => box.replaceChildren(...vues[v]())); box.append(...vues.place()); el.append(box, s, h('p.hint', {}, 'Ensuite, chaque photo se déplace, se tourne et s’agrandit au doigt.'));
  } });
} });

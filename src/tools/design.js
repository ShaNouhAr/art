// Outils de design : texte en relief, variantes, toile infinie.
import { def, startTool, refresh } from '../editor.js';
import { ed, layer, clone, mkCanvas, commit, select } from '../state.js';
import { h, rail, dial, seg, pill, colors, toast } from '../ui.js';
import { fitText, renderDoc } from '../render.js';
import { setMoving, fit } from '../stage.js';
import { palette, loadFont } from './objects.js';
import { PALETTES, clarte, lisible, melange } from '../decors.js';
import { FONTS } from '../fonts.js';
const D = () => ed.doc, fin = () => setMoving(false);
const carte = (n, c, fn) => h('button.card', { type: 'button', 'aria-label': n, 'aria-pressed': 'false', onclick: fn }, c, h('span.lb', {}, n)), marque = (cs, id) => cs.forEach(([k, b]) => { b.classList.toggle('on', k === id); b.setAttribute('aria-pressed', String(k === id)); });

/* ---------- texte en relief ---------- */
const R = (id, n, bg, o) => ({ id, n, bg, o });
export const RELIEFS = [
  R('bloc', 'Bloc', '#ffd23f', { fill: '#ffffff', relief: { d: .28, a: 45, c: '#e30b5c', p: 0, b: 0 } }),
  R('jouet', 'Jouet', '#39b6ff', { fill: '#ff5a36', relief: { d: .2, a: 90, c: '#b3261a', p: 0, b: 1 } }),
  R('or', 'Or', '#1a1420', { fill: { a: 180, s: ['#fff6c9', '#f2c84b', '#b97a16', '#ffe58a'] }, relief: { d: .16, a: 70, c: '#8a5410', p: 0, b: 1 } }),
  R('chrome', 'Métal', '#2a3350', { fill: { a: 180, s: ['#ffffff', '#aab6cc', '#5b6785', '#eef3ff'] }, relief: { d: .16, a: 90, c: '#48536e', p: 0, b: 1 } }),
  R('cinema', 'Cinéma', '#0b0b14', { fill: '#fff1c9', relief: { d: .6, a: 90, c: '#c0392b', p: .28, b: 0 } }),
  R('bonbon', 'Bonbon', '#ffe3ec', { fill: { a: 180, s: ['#ff9ccb', '#ff4f9a'] }, relief: { d: .14, a: 90, c: '#c2256c', p: 0, b: 1.4 } }),
  R('retro', 'Rétro', '#f3ead9', { fill: '#fff6e5', stroke: { c: '#1b2a6b', w: .05 }, relief: { d: .3, a: 135, c: '#e9552f', p: 0, b: 0 } }),
  R('pierre', 'Pierre', '#4d5a50', { fill: { a: 180, s: ['#d9d6cd', '#a39f94'] }, relief: { d: .18, a: 60, c: '#6d695f', p: 0, b: 1 } }),
];
def({ id: 'relief', label: 'Relief 3D', icon: 'ph:cube', dot: () => !!ed.sel && !!layer(ed.sel)?.relief, open(l) {
  if (l?.type !== 'text') return toast('Choisis d’abord un texte.'); const L = () => layer(l.id), set = o => { L().relief = { ...L().relief, ...o }; refresh(); };
  startTool({ title: 'Relief 3D', body(el) {
    const cs = [], ctl = h('.pzone'), d = (k, label, min, max, def, unit, m = 1) => dial({ label, min, max, def, value: (L().relief[k] || 0) * m, unit, oninput: v => { setMoving(true); set({ [k]: v / m }); }, onchange: fin });
    const vues = { f: () => [h('.dials.two', {}, d('d', 'Profondeur', 0, 150, 28, '', 100), d('a', 'Direction', 0, 360, 45, '°'), d('p', 'Perspective', 0, 60, 0, ' %', 100), d('b', 'Biseau', 0, 200, 0, ' %', 100))], c: () => [h('p.hint', {}, 'Couleur des côtés'), colors(L().relief.c, c => set({ c }), { auto: palette() })], a: () => [h('p.hint', {}, 'Couleur de la face'), colors(L().fill, c => { L().fill = c; refresh(); }, { grads: true, auto: palette() })] }; let vue = 'f'; const voir = v => { vue = v; ctl.replaceChildren(...(L().relief ? vues[v]() : [h('p.hint', {}, 'Choisis un relief.')])); };
    const met = r => { const t = L(); if (!r) t.relief = null; else { Object.assign(t, clone(r.o)); if (!r.o.stroke) t.stroke = null; t.hollow = false; } fitText(t); marque(cs, r?.id || null); voir(vue); refresh(); };
    const add = r => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.fillStyle = r?.bg || '#8d929b'; x.fillRect(0, 0, 132, 132); const t = { id: 'v', type: 'text', text: 'Art', font: L().font, weight: Math.max(700, L().weight || 400), size: 52, align: 'center', fill: '#ffffff', x: 62, y: 60, rot: 0, op: 1, ...clone(r?.o || {}) }; fitText(t); x.drawImage(renderDoc({ w: 132, h: 132, bg: { type: 'none' }, layers: [t] }, 1), 0, 0); cs.push([r?.id || null, carte(r?.n || 'Aucun', c, () => met(r))]); }; add(null); RELIEFS.forEach(add);
    el.append(ctl, rail(cs.map(c => c[1]), 'cards'), h('.row.center', {}, seg([{ id: 'f', label: 'Forme' }, { id: 'c', label: 'Côtés' }, { id: 'a', label: 'Face' }], 'f', voir))); if (!L().relief) met(RELIEFS[0]); else { voir('f'); marque(cs, null); }
  }, apply: fin });
} });

/* ---------- variantes ---------- */
const DUOS = [['Anton', 'Onest'], ['Playfair Display', 'Onest'], ['Archivo Black', 'Space Mono'], ['Syne', 'Syne'], ['DM Serif Display', 'Poppins'], ['Bebas Neue', 'Caveat'], ['Shrikhand', 'Onest'], ['Abril Fatface', 'Cormorant Garamond'], ['Righteous', 'Poppins'], ['Rubik Mono One', 'Onest']], gras = f => FONTS.find(x => x.f === f)?.w?.at(-1) || 400;
const teintes = f => typeof f === 'string' ? [f] : f?.s || [];
/** Décline un document : i choisit la palette et les polices. Les photos ne bougent pas ; leur teinte peut être retirée. */
export function variante(d0, i, o = { c: true, p: true }) {
  const d = clone(d0), P = PALETTES[(i * 3 + 1) % PALETTES.length], [t1, t2] = DUOS[(i * 7) % DUOS.length], T = d.layers.filter(l => l.type === 'text' && !l.bub), gros = Math.max(0, ...T.map(l => l.size));
  if (o.c) {
    // Chaque couleur d'origine reçoit une seule couleur de la palette, dans le même ordre de clarté que le fond.
    const fond = d.bg.type === 'color' ? d.bg.c : d.bg.g?.s?.[0], table = new Map(); if (d.bg.type === 'color') d.bg = { type: 'color', c: P[0] }; else if (d.bg.type === 'grad') d.bg = { type: 'grad', g: { a: d.bg.g.a, s: [P[0], melange(P[0], P[2], .45)] } }; if (fond) table.set(fond, P[0]);
    let n = 0; const A = [P[2], P[3], P[1]], change = c => { if (!table.has(c)) table.set(c, A[n++ % 3]); return table.get(c); }, F = d.layers.filter(l => l.type === 'shape'); for (const l of F) { if (l.fill) l.fill = typeof l.fill === 'string' ? change(l.fill) : { ...l.fill, s: [P[2], P[3]] }; if (l.stroke?.c) l.stroke = { ...l.stroke, c: change(l.stroke.c) }; }
    for (const l of T) {
      // Le texte prend une couleur lisible sur ce qui se trouve derrière lui.
      const sous = d.layers.slice(0, d.layers.indexOf(l)).reverse().find(q => (q.type === 'shape' && q.fill || q.slot || q.type === 'image' && !q.tex) && Math.abs(q.x - l.x) < q.w / 2 && Math.abs(q.y - l.y) < q.h / 2); if (l.box) { l.box = { ...l.box, c: P[2] }; l.fill = lisible(P[2]); continue; } if (sous && sous.type === 'image') continue;
      const f = sous ? teintes(sous.fill)[0] || P[0] : P[0], c = l.size >= gros * .7 && !sous ? P[2] : P[1]; l.fill = Math.abs(clarte(c) - clarte(f)) > .32 ? c : lisible(f); if (l.relief) l.relief = { ...l.relief, c: P[3] };
    }
    if (d.border) d.border = { ...d.border, oc: P[2] };
  }
  if (o.p) for (const l of T) { const w = l.w, H = l.h, g = l.size >= gros * .7; l.font = g ? t1 : t2; l.weight = g ? gras(t1) : Math.min(gras(t2), 600); if (l.unicode) delete l.unicode; fitText(l); const k = Math.min(1, w / l.w, (H * 1.25) / l.h); if (k < 1) { l.size *= k; if (l.wrap) l.wrap *= k; fitText(l); } if (l.align === 'left') l.x += (l.w - w) / 2; if (l.align === 'right') l.x -= (l.w - w) / 2; }
  return d;
}
def({ id: 'variantes', label: 'Variantes', icon: 'ph:shuffle', async open() {
  const d0 = clone(D()); if (!d0.layers.some(l => l.type !== 'image') && d0.bg.type !== 'color' && d0.bg.type !== 'grad') return toast('Ajoute un texte, une forme ou un fond de couleur pour créer des variantes.'); await Promise.all(DUOS.flat().map(f => loadFont(f, gras(f)))); await Promise.all(DUOS.map(([, f]) => loadFont(f, Math.min(gras(f), 600)))); select(null); const o = { c: true, p: true }; let page = 0;
  startTool({ title: 'Variantes', body(el) {
    const box = h('.rail.cards.larges'), peint = () => { const cs = []; const add = (id, n, d) => { const k = 230 / Math.max(d.w, d.h), b = carte(n, renderDoc(d, k, { full: 'proxy' }), () => { const v = clone(d); Object.assign(ed.doc, { layers: v.layers, bg: v.bg, border: v.border }); marque(cs, id); refresh(); }); cs.push([id, b]); }; add('o', 'Original', d0); for (let i = 0; i < 9; i++) add(i, 'Idée ' + (page * 9 + i + 1), variante(d0, page * 9 + i, o)); box.replaceChildren(...cs.map(c => c[1])); marque(cs, null); };
    const b = (k, n) => pill(n, e => { o[k] = !o[k]; e.currentTarget.setAttribute('aria-pressed', String(o[k])); peint(); }, { on: true }); el.append(box, h('.row.center.wrap', {}, b('c', 'Couleurs'), b('p', 'Polices'), pill('Autres idées', () => { page++; peint(); }, { icon: 'ph:shuffle' }))); peint();
  } });
} });

/* ---------- toile infinie ---------- */
def({ id: 'infini', label: 'Toile infinie', icon: 'ph:infinity', dot: () => !!ed.doc?.infini, open() { const d = D(); if (d.collage || d.pres) return toast('Indisponible dans un collage ou une présentation.'); d.infini = !d.infini; if (d.infini && d.bg.type === 'none') { d.layers.forEach(l => { l.base = false; }); d.bg = { type: 'color', c: '#ffffff' }; } commit(); fit(true); toast(d.infini ? 'La toile grandit toute seule autour de ce que tu poses. L’export garde seulement la partie utilisée.' : 'La toile garde maintenant sa taille.'); } });

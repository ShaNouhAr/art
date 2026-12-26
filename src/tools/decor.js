// Ce qu'on pose sur l'image : masques, reflets, bordure, bulles.
import { def, startTool, refresh } from '../editor.js';
import { ed, addBitmap, bmp, mkCanvas, newLayer, clone, layer, proxy, emit, select } from '../state.js';
import { h, rail, dial, seg, pill, colors, reveal } from '../ui.js';
import { fitText } from '../render.js';
import { render, setMoving } from '../stage.js';
import { TEX, texture, calcule } from '../textures.js';
import { REFLETS, reflet } from '../reflets.js';
import { BULLES, dessineBulle } from '../bulles.js';
import { newText, loadFont, palette } from './objects.js';
import { fusions } from './zone.js';
import { lazy } from './photo.js';
const D = () => ed.doc, U = () => Math.min(D().w, D().h), fin = () => setMoving(false);
const carte = (n, c, fn) => { const b = h('button.card', { type: 'button', 'aria-label': n, onclick: () => { fn(); reveal(b); } }, c, h('span.lb', {}, n)); return b; };
const marque = (cs, id) => cs.forEach(([k, b]) => { b.classList.toggle('on', k === id); b.setAttribute('aria-pressed', String(k === id)); });
const photo = (k = 132) => { const c = mkCanvas(k, k), x = c.getContext('2d'), l = D().layers.find(l => l.bmp && !l.tex && !l.flare); x.fillStyle = '#8d929b'; x.fillRect(0, 0, k, k); if (l) { const p = proxy(l.bmp), q = Math.max(k / p.width, k / p.height); x.drawImage(p, k / 2 - p.width * q / 2, k / 2 - p.height * q / 2, p.width * q, p.height * q); } return c; };

/* ---------- masques et textures ---------- */
export const poseTexture = (l, o, d = D()) => { const t = texture(o.id), k = Math.min(1, 1500 / Math.max(d.w, d.h)); l.tex = { id: o.id, s: o.s || 1, c: o.c || null }; l.bmp = addBitmap(calcule(t, d.w * k, d.h * k, l.tex.s, l.tex.c), /return vec4\(/.test(t.fs)); Object.assign(l, { name: t.n, x: d.w / 2, y: d.h / 2, w: d.w, h: d.h }); return l; };
def({ id: 'texture', label: 'Masque', icon: 'ph:checkerboard', dot: () => !!ed.doc?.layers.some(l => l.tex), open(sel) {
  let id = (sel?.tex ? sel : [...D().layers].reverse().find(l => l.tex))?.id || null, stop; const L = () => id && layer(id), cs = [], ctl = h('.pzone');
  startTool({ title: 'Masque', done: () => stop?.(), body(el) {
    const met = t => { let l = L(); if (!t) { if (l) { D().layers = D().layers.filter(q => q !== l); id = null; } } else { const neuf = !l; if (neuf) { l = newLayer('image', { locked: true }); id = l.id; const i = D().layers.findIndex(q => q.type === 'text' || q.type === 'shape' || q.flare); i < 0 ? D().layers.push(l) : D().layers.splice(i, 0, l); } const m = l.tex?.id !== t.id; poseTexture(l, { id: t.id, s: l.tex?.s, c: m ? null : l.tex.c }); if (m) { l.blend = t.blend; l.op = t.op; } } regle(); marque(cs, t?.id || null); refresh(); };
    const regle = () => { const l = L(); if (!l) return ctl.replaceChildren(h('p.hint', {}, 'Choisis une lumière, une ombre ou une matière.')); const t = texture(l.tex.id), re = o => { poseTexture(L(), { ...L().tex, ...o }); refresh(); };
      ctl.replaceChildren(dial({ label: 'Opacité', min: 0, max: 100, def: t.op * 100, value: l.op * 100, unit: ' %', oninput: v => { L().op = v / 100; setMoving(true); refresh(); }, onchange: fin }), rail([pill('Autre tirage', () => re({ s: L().tex.s + 1 }), { icon: 'ph:shuffle' }), pill('Miroir', () => { L().fx = !L().fx; refresh(); }, { icon: 'ph:flip-horizontal' }), pill('Retourner', () => { L().fy = !L().fy; refresh(); }, { icon: 'ph:flip-vertical' }), pill('En ajouter un autre', () => { id = null; regle(); marque(cs, null); }, { icon: 'ph:plus' })], 'pills'), t.c ? colors(l.tex.c || t.c, c => re({ c }), { auto: [t.c] }) : '', fusions(l.blend, v => { L().blend = v; refresh(); })); };
    const src = photo(), jobs = []; const add = t => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.drawImage(src, 0, 0); if (t) jobs.push(() => { x.globalCompositeOperation = t.blend; x.globalAlpha = t.op; x.drawImage(calcule(t, 264, 264), 0, 0, 132, 132); }); cs.push([t?.id || null, carte(t?.n || 'Aucun', c, () => met(t))]); }; add(null); TEX.forEach(add);
    el.append(ctl, rail(cs.map(c => c[1]), 'cards')); regle(); marque(cs, L()?.tex.id || null); stop = lazy(jobs);
  }, apply: fin });
} });

/* ---------- reflets ---------- */
def({ id: 'flare', label: 'Reflet', icon: 'ph:sun-horizon', open(sel) {
  const before = { doc: clone(D()), sel: ed.sel }, cs = [], ctl = h('.pzone'); let id = sel?.flare ? sel.id : null; const L = () => id && layer(id);
  const pose = r => { let l = L(); if (!l) { l = newLayer('image', { name: 'Reflet', blend: 'screen', x: D().w * .66, y: D().h * .3, w: U() * .85, h: U() * .85 }); id = l.id; D().layers.push(l); ed.sel = id; emit('select'); } const m = l.flare?.id !== r.id; l.flare = { id: r.id, c: m ? r.c : l.flare.c }; l.bmp = addBitmap(reflet(r.id, l.flare.c)); regle(); marque(cs, r.id); refresh(); };
  const regle = () => { const l = L(); if (!l) return ctl.replaceChildren(h('p.hint', {}, 'Choisis un reflet, puis place-le sur la photo.')); ctl.replaceChildren(h('.dials', {}, dial({ label: 'Intensité', min: 0, max: 100, def: 100, value: l.op * 100, unit: ' %', oninput: v => { L().op = v / 100; setMoving(true); refresh(); }, onchange: fin }), dial({ label: 'Taille', min: 10, max: 300, def: 85, value: l.w / U() * 100, unit: ' %', oninput: v => { const q = L(); q.w = q.h = v / 100 * U(); setMoving(true); refresh(); }, onchange: fin })), colors(l.flare.c, c => { const q = L(); q.flare = { ...q.flare, c }; q.bmp = addBitmap(reflet(q.flare.id, c)); refresh(); }, { auto: ['#ffb04a', '#ff5a8a', '#4aa8ff', '#7affc4'] })); };
  const place = p => { const l = L(); if (l) { l.x = p.x; l.y = p.y; refresh(); } };
  startTool({ title: 'Reflet', before, stage: { down: place, move: place, draw() {} }, body(el) {
    REFLETS.forEach(r => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.fillStyle = '#17171a'; x.fillRect(0, 0, 132, 132); x.globalCompositeOperation = 'screen'; x.drawImage(reflet(r.id, null, 264), 0, 0, 132, 132); cs.push([r.id, carte(r.n, c, () => pose(r))]); });
    el.append(ctl, rail(cs.map(c => c[1]), 'cards')); regle(); marque(cs, L()?.flare.id);
  }, apply: fin });
} });

/* ---------- bordure ---------- */
def({ id: 'border', label: 'Bordure', icon: 'ph:square', dot: () => !!ed.doc?.border, open() {
  const before = { doc: clone(D()), sel: ed.sel };
  D().border ||= { o: .045, oc: '#ffffff', i: 0, ic: '#111214', r: 0 };
  startTool({ title: 'Bordure', before, body(el) {
    const B = () => D().border, box = h('.pzone'), d = (k, label, max) => dial({ label, min: 0, max, step: .1, def: 0, value: B()[k] * 100, unit: '', oninput: v => { B()[k] = v / 100; setMoving(true); refresh(); }, onchange: fin }), c = k => colors(B()[k], v => { B()[k] = v; refresh(); }, { auto: palette() });
    const vues = { o: () => [d('o', 'Épaisseur', 25), c('oc')], i: () => [d('i', 'Épaisseur', 25), c('ic')], r: () => [d('r', 'Arrondi', 50)] }, voir = v => box.replaceChildren(...vues[v]());
    el.append(box, seg([{ id: 'o', label: 'Extérieure' }, { id: 'i', label: 'Intérieure' }, { id: 'r', label: 'Coins' }], 'o', voir)); voir('o'); refresh();
  }, apply() { fin(); const q = D().border; if (!q.o && !q.i && !q.r) D().border = null; } });
} });

/* ---------- bulles ---------- */
def({ id: 'bubble', label: 'Bulle', icon: 'ph:chat-circle', async open(sel) {
  await loadFont('Bangers'); const before = { doc: clone(D()), sel: ed.sel }, ancien = sel?.type === 'text', neuf = { id: 'parole', a: 115, t: .5, s: .05, c: '#ffffff', l: '#111214' };
  let l = sel; if (!ancien) { l = newText({ text: 'Salut !', font: 'Bangers', weight: 400, size: U() * .085, fill: '#111214', name: 'Bulle', y: D().h * .3, bub: neuf }); fitText(l); D().layers.push(l); ed.sel = l.id; emit('select'); } else if (!l.bub) { l.bub = neuf; l.curve = 0; l.box = null; if (/^#f/i.test(l.fill)) l.fill = '#111214'; fitText(l); }
  const L = () => layer(l.id), maj = () => { fitText(L()); refresh(); };
  startTool({ title: 'Bulle', before, stage: { lockSel: false }, body(el) {
    const cs = [], box = h('.pzone'), q = (k, label, min, max, def, unit, m = 1) => dial({ label, min, max, def, value: (L().bub[k] ?? def / m) * m, unit, oninput: v => { L().bub = { ...L().bub, [k]: v / m }; setMoving(true); maj(); }, onchange: fin });
    const ta = h('textarea', { rows: 2, value: ancien ? L().text : '', placeholder: 'Salut !', 'aria-label': 'Texte de la bulle', oninput: () => { const t = L(); t.text = ta.value || 'Salut !'; if (!t.wrap && t.w > D().w * .8) t.wrap = D().w * .42; maj(); } });
    BULLES.forEach(b => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.fillStyle = '#c9ccd4'; x.fillRect(0, 0, 132, 132); x.translate(26, 34); dessineBulle(x, { w: 80, h: b.kx > 1.5 ? 66 : 48, size: 17, bub: { ...neuf, id: b.id, t: .42, s: .1 } }); cs.push([b.id, carte(b.n, c, () => { L().bub = { ...L().bub, id: b.id }; marque(cs, b.id); maj(); })]); });
    const vues = { f: () => [rail(cs.map(c => c[1]), 'cards')], q: () => [h('.dials', {}, q('a', 'Direction', 0, 360, 115, '°'), q('t', 'Longueur', 0, 100, 50, ' %', 100))], c: () => [colors(L().bub.c, c => { L().bub = { ...L().bub, c }; refresh(); }, { auto: palette() })], t: () => [q('s', 'Épaisseur', 0, 20, 5, '', 100), colors(L().bub.l, c => { L().bub = { ...L().bub, l: c }; refresh(); })], x: () => [dial({ label: 'Taille', min: 2, max: 30, step: .5, def: 8.5, value: L().size / U() * 100, oninput: v => { const t = L(), k = v / 100 * U() / t.size; t.size *= k; if (t.wrap) t.wrap *= k; setMoving(true); maj(); }, onchange: fin }), colors(L().fill, c => { L().fill = c; refresh(); })] };
    const voir = v => box.replaceChildren(...vues[v]()); el.append(ta, box, seg([{ id: 'f', label: 'Forme' }, { id: 'q', label: 'Queue' }, { id: 'c', label: 'Fond' }, { id: 't', label: 'Trait' }, { id: 'x', label: 'Texte' }], 'f', voir)); voir('f'); marque(cs, L().bub.id); maj();
  }, apply: fin });
} });

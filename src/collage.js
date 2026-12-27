// Collages : grilles, marges, arrondis.
import { ed, on, newDoc, newLayer, loadDoc, addBitmap, fileToCanvas, commit, emit } from './state.js';
import { def, startTool, refresh } from './editor.js';
import { h, rail, dial, colors, toast, reveal } from './ui.js';
import { palette } from './tools/objects.js';
// Découpe récursive : [sens, poids, enfants]. Un nombre = une case.
const H = (...c) => ['h', c], V = (...c) => ['v', c];
const G = {
  1: [1],
  2: [H(1, 1), V(1, 1), H([2, 1], 1), V([2, 1], 1), H([3, 1], [2, 1]), V([2, 1], [3, 1])],
  3: [H([1.6, 1], V(1, 1)), V([1.6, 1], H(1, 1)), H(1, 1, 1), V(1, 1, 1), H(V(1, 1), [1.6, 1]), V(H(1, 1), [1.6, 1]), H(1, [2, 1], 1), V(1, [2, 1], 1)],
  4: [V(H(1, 1), H(1, 1)), H([2, 1], V(1, 1, 1)), V([2, 1], H(1, 1, 1)), H(V([2, 1], 1), V(1, [2, 1])), V(H([2, 1], 1), H(1, [2, 1])), H(1, 1, 1, 1), V(1, H(1, 1), 1), H(V(1, 1, 1), [2, 1])],
  5: [V(H(1, 1), H(1, 1, 1)), H([1.5, V(1, 1)], V(1, 1, 1)), H([2, 1], V(1, 1), V(1, 1)), V([1.6, 1], H(1, 1), H(1, 1)), H(V(1, 1), [1.6, 1], V(1, 1)), V(H(1, 1), [1.4, 1], H(1, 1))],
  6: [V(H(1, 1, 1), H(1, 1, 1)), V(H(1, 1), H(1, 1), H(1, 1)), V([2, H([2, 1], V(1, 1))], H(1, 1, 1)), H(V(1, [2, 1]), V([2, 1], 1), V(1, [2, 1])), V([1.6, 1], [1, H(1, 1)], [1, H(1, 1, 1)])],
  7: [V(H(1, 1), H(1, 1, 1), H(1, 1)), H(V(1, 1), V(1, 1, 1), V(1, 1)), V([1.6, 1], H(1, 1, 1), H(1, 1, 1)), V(H(1, 1, 1), H(1, 1, 1, 1))],
  8: [V(H(1, 1), H(1, 1), H(1, 1), H(1, 1)), V(H(1, 1, 1), H(1, 1), H(1, 1, 1)), H(V(1, 1, 1), V(1, 1), V(1, 1, 1)), V(H(1, 1, 1, 1), H(1, 1, 1, 1))],
  9: [V(H(1, 1, 1), H(1, 1, 1), H(1, 1, 1)), V(H(1, 1), H(1, 1, 1), H(1, 1, 1, 1)), H(V(1, 1, 1, 1), [2, 1], V(1, 1, 1, 1)), V([1.8, 1], H(1, 1, 1, 1), H(1, 1, 1, 1))],
};
/** Cases en fractions du cadre. */
export function cells(node, x = 0, y = 0, w = 1, hh = 1, out = []) {
  if (!Array.isArray(node)) { out.push({ x, y, w, h: hh }); return out; }
  const [dir, kids] = node, k = kids.map(c => Array.isArray(c) && typeof c[0] === 'number' ? c : [1, c]), tot = k.reduce((s, c) => s + c[0], 0); let p = 0;
  for (const [wt, c] of k) { const f = wt / tot; dir === 'h' ? cells(c, x + p * w, y, w * f, hh, out) : cells(c, x, y + p * hh, w, hh * f, out); p += f; }
  return out;
}
export const layoutsFor = n => (G[n] || []).map((g, i) => ({ id: n + '-' + i, cells: cells(g) }));
const byId = id => { const [n, i] = id.split('-').map(Number); return cells(G[n][i]); };
export function relayout(d = ed.doc) {
  const c = d.collage; if (!c) return; const u = Math.min(d.w, d.h), g = c.gap * u, m = c.margin * u, W = d.w - m * 2 + g, HH = d.h - m * 2 + g;
  byId(c.id).forEach((r, i) => { const l = d.layers.filter(l => l.slot)[i]; if (!l) return; l.w = Math.max(4, r.w * W - g); l.h = Math.max(4, r.h * HH - g); l.x = m + r.x * W + l.w / 2; l.y = m + r.y * HH + l.h / 2; l.rad = c.rad; });
}
on(t => t === 'relayout' && relayout());
export async function newCollage(files) {
  const imgs = []; for (const f of files.slice(0, 9)) try { imgs.push(await fileToCanvas(f, 2400)); } catch (e) { toast(e.message); }
  const n = Math.max(2, imgs.length || 4), d = newDoc(2160, 2160, { name: 'Collage', bg: { type: 'color', c: '#ffffff' }, collage: { id: n + '-0', gap: .02, margin: .02, rad: 0 } });
  for (let i = 0; i < n; i++) d.layers.push(newLayer('image', { name: 'Case ' + (i + 1), slot: true, bmp: imgs[i] ? addBitmap(imgs[i], imgs[i]._opaque) : null }));
  relayout(d); loadDoc(d);
}
export function miniLayout(cs, w = 44, hh = 44, g = 2.5) { return h('i.mini', { style: { width: w + 'px', height: hh + 'px' } }, cs.map(c => h('b', { style: { left: c.x * (w + g) + 'px', top: c.y * (hh + g) + 'px', width: c.w * (w + g) - g + 'px', height: c.h * (hh + g) - g + 'px' } }))); }
def({ id: 'layout', label: 'Disposition', icon: 'ph:layout', open() {
  startTool({ title: 'Grille', compare: false, body(el) {
    const box = h('.pzone'), slots = () => ed.doc.layers.filter(l => l.slot); let n = slots().length;
    const setN = k => { const s = slots(), rest = ed.doc.layers.filter(l => !l.slot); s.sort((a, b) => !!b.bmp - !!a.bmp); while (s.length < k) s.push(newLayer('image', { name: 'Case ' + (s.length + 1), slot: true, bmp: null })); if (s.length > k && s[k]?.bmp) toast('Des photos ont été retirées : annule pour les retrouver.'); ed.doc.layers = [...s.slice(0, k), ...rest]; };
    const paint = () => { const bs = layoutsFor(n).map(l => { const b = h('button.lay', { type: 'button', 'aria-label': 'Grille ' + l.id, 'aria-pressed': String(ed.doc.collage.id === l.id), onclick: () => { ed.doc.collage.id = l.id; relayout(); bs.forEach(q => q.setAttribute('aria-pressed', String(q === b))); refresh(); } }, miniLayout(l.cells)); return b; }); box.replaceChildren(rail(bs, 'lays')); };
    const ns = [2, 3, 4, 5, 6, 7, 8, 9].map(k => h('button.cat', { type: 'button', 'aria-pressed': String(k === n), onclick: e => { n = k; setN(k); ed.doc.collage.id = k + '-0'; relayout(); ns.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); paint(); refresh(); } }, k + ' photos'));
    el.append(box, rail(ns, 'cats')); paint();
  } });
} });
def({ id: 'colstyle', label: 'Marges', icon: 'ph:squares-four', open() {
  startTool({ title: 'Marges et coins', compare: false, body(el) { const c = () => ed.doc.collage, d = (label, k, max) => dial({ label, min: 0, max, step: .1, def: k === 'rad' ? 0 : 2, value: c()[k] * 100, oninput: v => { c()[k] = v / 100; relayout(); refresh(); } }); el.append(h('.dials', {}, d('Écart', 'gap', 12), d('Bord', 'margin', 15), d('Coins', 'rad', 100)), colors(ed.doc.bg.c || null, v => { ed.doc.bg = typeof v === 'string' ? { type: 'color', c: v } : { type: 'grad', g: v }; refresh(); }, { grads: true, auto: palette() })); } });
} });

// Réglages, filtres et effets : tout reste modifiable, l'image d'origine n'est jamais touchée.
import { def, startTool, refresh, openTool } from '../editor.js';
import { ed, clone, proxy, resized, bmp, changed, target } from '../state.js';
import { h, icon, round, rail, reveal, dial, pill, seg, btn, colors } from '../ui.js';
import { ADJ0, run, copy, lutPass, fxPasses, adjPasses, curveLut } from '../gl.js';
import { LOOKS, LOOKCAT, look } from '../looks.js';
import { FX, FXCAT } from '../effects.js';
import { setMoving } from '../stage.js';
import { glide } from '../mouv.js';

const A = (k, n, i, min = -100) => ({ k, n, i: 'ph:' + i, min });
const ADJ = [A('ex', 'Exposition', 'aperture'), A('co', 'Contraste', 'circle-half'), A('br', 'Luminosité', 'sun'), A('hi', 'Hautes lumières', 'sun-dim'), A('sh', 'Ombres', 'moon'), A('wh', 'Blancs', 'circle'), A('bl', 'Noirs', 'circle-half-tilt'),
  A('te', 'Température', 'thermometer-simple'), A('ti', 'Teinte', 'drop-half'), A('sa', 'Saturation', 'drop'), A('vi', 'Vibrance', 'sparkle'), A('hu', 'Rotation teinte', 'palette'),
  A('shp', 'Netteté', 'triangle', 0), A('cla', 'Clarté', 'diamonds-four'), A('dn', 'Débruiter', 'waves', 0), A('vig', 'Vignettage', 'frame-corners'), A('gra', 'Grain', 'dots-nine', 0), A('fa', 'Noirs mats', 'cloud-fog', 0)];
const HUES = [['Rouges', '#e5202b'], ['Oranges', '#ff9f1c'], ['Verts anis', '#a4d61c'], ['Verts', '#1fb155'], ['Cyans', '#17b8b8'], ['Bleus', '#2b5bff'], ['Violets', '#7b3ff2'], ['Magentas', '#e02fae']];

/** Met les valeurs neutres de côté pour garder un document léger. */
const tidy = l => { if (l.adj) { for (const k in ADJ0) if (!l.adj[k]) delete l.adj[k]; if (l.adj.hsl && !l.adj.hsl.some(x => x)) delete l.adj.hsl; if (!Object.keys(l.adj).length) l.adj = null; } };
const live = l => () => ed.doc.layers.find(x => x.id === l.id);

function histogram(l) {
  const c = resized(proxy(l.bmp), 160), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = new Float32Array(64);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 20) n[(d[i] * .21 + d[i + 1] * .72 + d[i + 2] * .07) >> 2]++;
  return n;
}
/** Réglage automatique à partir de l'histogramme. */
export function auto(l) {
  const c = resized(proxy(l.bmp), 200), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, L = []; let r = 0, g = 0, b = 0, sat = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 20) continue; const y = d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722; L.push(y / 255); r += d[i]; g += d[i + 1]; b += d[i + 2]; const mx = Math.max(d[i], d[i + 1], d[i + 2]); sat += mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0; n++; }
  if (!n) return {}; L.sort((a, b) => a - b); const q = p => L[Math.floor(p * (n - 1))], lo = q(.01), hi = q(.99), mid = q(.5), cl = (v, m) => Math.round(Math.max(-m, Math.min(m, v)) * 100) / 100;
  return { ex: cl((.46 - mid) * .55, .3), co: cl((.86 - (hi - lo)) * .7, .3), sh: cl((.2 - q(.2)) * .9, .3), hi: cl((.88 - hi) * .8, .25), wh: cl((.96 - hi) * .6, .3), bl: cl((.03 - lo) * 1.6, .3), te: cl((b - r) / n / 255 * .45, .2), ti: cl((g - (r + b) / 2) / n / 255 * .5, .12), vi: cl((.42 - sat / n) * .6, .3), shp: .12 };
}
def({ id: 'adjust', label: 'Réglages', icon: 'ph:sliders-horizontal', needs: 'image', dot: () => !!target()?.adj, open(l0, arg) {
  const L = live(l0), get = () => L().adj || (L().adj = {}); let cur = ADJ[0], tab = arg || 'base';
  startTool({ title: 'Réglages', done: () => { const l = L(); l && tidy(l); }, apply: () => tidy(L()), body(el) {
    const zone = h('.pzone'); el.append(zone, seg([{ id: 'base', label: 'Base' }, { id: 'curve', label: 'Courbes' }, { id: 'hsl', label: 'Par couleur' }], tab, t => { tab = t; paint(); }));
    const paint = () => { zone.replaceChildren(); ({ base, curve, hsl })[tab](zone); };
    function base(z) {
      const d = dial({ label: cur.n, min: cur.min, max: 100, value: (get()[cur.k] || 0) * 100, oninput: v => { get()[cur.k] = v / 100; setMoving(true); mark(); refresh(); }, onchange: () => setMoving(false) }), items = [];
      const choose = (a, b) => { cur = a; d.set((get()[a.k] || 0) * 100, { min: a.min, max: 100, def: 0 }); d.querySelector('.dname').textContent = a.n; d.setAttribute('aria-label', a.n); mark(); reveal(b); };
      const mark = () => items.forEach(([a, b]) => { b.classList.toggle('on', a === cur); b.classList.toggle('set', !!get()[a.k]); b.setAttribute('aria-pressed', a === cur); });
      const au = round('Auto', 'ph:magic-wand', () => { Object.assign(get(), auto(L())); d.set((get()[cur.k] || 0) * 100); mark(); refresh(); });
      ADJ.forEach(a => { const b = round(a.n, a.i, () => choose(a, b)); items.push([a, b]); });
      z.append(d, rail([au, ...items.map(i => i[1])], 'opts')); mark(); requestAnimationFrame(() => reveal(items.find(i => i[0] === cur)[1]));
    }
    function curve(z) {
      let ch = 'm'; const col = { m: 'var(--ink)', r: '#e5202b', g: '#1f9d55', b: '#2b5bff' }, cv = h('canvas.curve', { tabIndex: 0, 'aria-label': 'Courbe : glisse pour ajouter un point, double-tape pour en retirer un' }), hist = histogram(L()); const mx = Math.max(...hist.slice(1, 63)) || 1; let drag = -1;
      const pts = () => ((get().curves ||= {})[ch] ||= [[0, 0], [1, 1]]);
      const draw = () => {
        const w = cv.clientWidth, H = cv.clientHeight, k = devicePixelRatio || 1; if (!w) return; cv.width = w * k; cv.height = H * k; const x = cv.getContext('2d'), s = getComputedStyle(cv); x.scale(k, k);
        x.fillStyle = s.getPropertyValue('--line'); for (let i = 0; i < 64; i++) { const v = Math.min(1, hist[i] / mx) * H * .8; x.fillRect(i * w / 64, H - v, w / 64 + .5, v); }
        x.strokeStyle = s.getPropertyValue('--tick'); x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 4; i++) { x.moveTo(w * i / 4, 0); x.lineTo(w * i / 4, H); x.moveTo(0, H * i / 4); x.lineTo(w, H * i / 4); } x.stroke();
        const t = curveLut(pts()), c = ch === 'm' ? s.getPropertyValue('--ink') : col[ch]; x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 256; i++) x.lineTo(i / 255 * w, H - t[i] / 255 * H); x.stroke();
        x.fillStyle = s.getPropertyValue('--paper'); for (const p of pts()) { x.beginPath(); x.arc(p[0] * w, H - p[1] * H, 6, 0, 7); x.fill(); x.stroke(); }
      };
      const at = e => { const r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height)), r]; };
      const near = (x, y, r) => pts().findIndex(p => Math.hypot((p[0] - x) * r.width, (p[1] - y) * r.height) < 22);
      cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); const [x, y, r] = at(e); drag = near(x, y, r); if (drag < 0) { const p = pts(); p.push([x, y]); p.sort((a, b) => a[0] - b[0]); drag = p.findIndex(q => q[0] === x && q[1] === y); } setMoving(true); draw(); refresh(); };
      cv.onpointermove = e => { if (drag < 0) return; const [x, y] = at(e), p = pts(), a = drag ? p[drag - 1][0] + .02 : 0, b = drag < p.length - 1 ? p[drag + 1][0] - .02 : 1; p[drag] = [Math.min(b, Math.max(a, x)), y]; draw(); refresh(); };
      cv.onpointerup = cv.onpointercancel = () => { drag = -1; setMoving(false); };
      cv.ondblclick = e => { const [x, y, r] = at(e), i = near(x, y, r); if (i > 0 && i < pts().length - 1) { pts().splice(i, 1); draw(); refresh(); } };
      z.append(cv, h('.row', {}, seg([{ id: 'm', label: 'RVB' }, { id: 'r', label: 'R' }, { id: 'g', label: 'V' }, { id: 'b', label: 'B' }], ch, c => { ch = c; draw(); }), h('.grow'), pill('Réinitialiser', () => { get().curves = null; draw(); refresh(); }))); new ResizeObserver(draw).observe(cv);
    }
    function hsl(z) {
      let i = 0; const v = () => get().hsl ||= new Array(24).fill(0);
      const ds = [['Teinte', 0], ['Saturation', 1], ['Luminosité', 2]].map(([n, o]) => dial({ label: n, value: v()[o] * 100, oninput: x => { v()[i * 3 + o] = x / 100; setMoving(true); refresh(); }, onchange: () => setMoving(false) }));
      const sw = HUES.map(([n, c], j) => h('button.sw', { type: 'button', style: { background: c }, 'aria-label': n, title: n, 'aria-pressed': String(!j), onclick: () => { i = j; ds.forEach((d, o) => d.set(v()[i * 3 + o] * 100)); sw.forEach((b, q) => b.setAttribute('aria-pressed', String(q === i))); } }));
      z.append(rail(sw, 'colors spread'), h('.dials', {}, ds));
    }
    paint();
  } });
} });

/* ---------- vignettes ---------- */
export const thumbSrc = l => { const c = resized(proxy(l.bmp), 220), s = Math.min(c.width, c.height), o = document.createElement('canvas'); o.width = o.height = 132; const x = o.getContext('2d'); x.drawImage(c, (c.width - s) / 2, (c.height - s) / (c.height > c.width ? 4 : 2), s, s, 0, 0, 132, 132); return o; };
export const card = (n, cv, fn) => { const b = h('button.card', { type: 'button', onclick: fn, 'aria-label': n }, cv, h('span.lb', {}, n)); return b; };
/** Dessine les vignettes par petits lots pour ne pas bloquer l'écran. */
export function lazy(jobs) { let i = 0, dead = false; const step = () => { if (dead) return; const t = performance.now(); while (i < jobs.length && performance.now() - t < 14) jobs[i++](); if (i < jobs.length) setTimeout(step, 8); }; setTimeout(step, 30); return () => dead = true; }

def({ id: 'looks', label: 'Filtres', icon: 'ph:circles-three', needs: 'image', dot: () => !!target()?.lut, open(l0, arg) {
  const L = live(l0); let cat = 1, stop, ouvert = false;
  startTool({ title: 'Filtres', done: () => stop?.(), body(el) {
    const src = thumbSrc(l0), box = h('.pzone'), d = dial({ label: 'Intensité', min: 0, max: 100, def: 100, value: (L().lut?.a ?? 1) * 100, unit: ' %', oninput: v => { if (L().lut) { L().lut.a = v / 100; setMoving(true); refresh(); } }, onchange: () => setMoving(false) });
    d.hidden = true;
    const paint = () => {
      stop?.(); const jobs = [], cards = [], set = id => { if (id && (L().lut?.id || null) === id) { ouvert = !ouvert; d.hidden = !ouvert; return; } ouvert = false; d.hidden = true; L().lut = id ? { id, a: 1 } : null; d.set(100); d.classList.toggle('off', !id); mark(); refresh(); };
      const mark = () => cards.forEach(([id, c]) => { const on = (L().lut?.id || null) === id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
      const add = (id, n, f) => { const c = document.createElement('canvas'); c.width = c.height = 132; const x = c.getContext('2d'); x.drawImage(src, 0, 0); if (f) jobs.push(() => { x.clearRect(0, 0, 132, 132); x.drawImage(run(src, [lutPass(id, f, 1)]), 0, 0); }); const k = card(n, c, () => { set(id); reveal(k); }); cards.push([id, k]); };
      add(null, 'Original'); LOOKS.filter(f => cat < 2 || f.cat === cat - 1).forEach(f => add(f.id, f.n, f.f));
      const r = rail(cards.map(c => c[1]), 'cards'); cards.forEach(([id, c]) => c.classList.toggle('reg', !!id)); box.replaceChildren(r); mark(); stop = lazy(jobs); requestAnimationFrame(() => { const c = cards.find(c => c[0] === (L().lut?.id || null)); c && c[0] && reveal(c[1]); });
    };
    if (arg) { L().lut = { id: arg, a: 1 }; refresh(); }
    el.append(d, box, cats(['Effets', ...LOOKCAT], cat, i => { if (!i) return openTool('fx'); cat = i; paint(); })); d.classList.toggle('off', !L().lut); paint();
  } });
} });
export function cats(list, val, fn) { const bs = list.map((n, i) => h('button.cat', { type: 'button', 'aria-pressed': String(i === val), onclick: () => { const old = bs.find(b => b.getAttribute('aria-pressed') === 'true'); bs.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); reveal(bs[i]); glide(old, bs[i]); fn(i); } }, n)); return rail(bs, 'cats'); }

/** Curseur et couleurs d'un effet e = {id, p}, ajoutés à ctl. */
export function fxCtl(ctl, e, maj) {
      const f = FX.find(f => f.id === e.id), ps = [...(f.p || []), { k: 'amt', n: 'Dosage', min: 0, max: 1, d: 1 }]; let p = ps[0];
      const opt = p => { const r = p.max - p.min; return { min: p.min, max: p.max, def: p.d, step: r <= 3 ? .01 : r <= 12 && p.n !== 'Niveaux' && p.n !== 'Branches' && p.n !== 'Tirage' ? .1 : 1 }; };
      const fmt = v => { const r = p.max - p.min; return r <= 3 && p.min >= 0 ? Math.round((v - p.min) / r * 100) + ' %' : p.n.includes('Angle') || p.n.includes('einte') || p.n === 'Rotation' ? Math.round(v) + '°' : p.k === 'b' && f.id === 'mirror' ? ['Gauche', 'Droite', 'Haut', 'Bas'][Math.round(v)] : String(r <= 12 ? Math.round(v * 10) / 10 : Math.round(v)).replace('.', ','); };
      const d = dial({ label: p.n, ...opt(p), value: e.p[p.k] ?? p.d, fmt, oninput: v => { e.p[p.k] = v; setMoving(true); maj(); }, onchange: () => setMoving(false) });
      ctl.append(d); const tabs = h('.ptabs', {}, ps.map(q => { const b = h('button.cat', { type: 'button', 'aria-pressed': String(q === p), onclick: () => { p = q; d.set(e.p[p.k] ?? p.d, opt(p)); d.querySelector('.dname').textContent = p.n; [...tabs.children].forEach(c => c.setAttribute?.('aria-pressed', String(c === b))); } }, q.n); return b; }));
      (f.c || []).forEach(c => tabs.append(h('label.cat.col', {}, h('i', { style: { background: e.p[c.k] || c.d } }), c.n, h('input', { type: 'color', value: e.p[c.k] || c.d, oninput: ev => { e.p[c.k] = ev.target.value; ev.target.parentNode.querySelector('i').style.background = ev.target.value; maj(); } })))); ctl.append(tabs);
}
def({ id: 'curves', label: 'Courbes', icon: 'ph:chart-line-up', open: () => openTool('adjust', 'curve') });
def({ id: 'tilt', label: 'Miniature', icon: 'ph:cube-focus', open: () => openTool('fx', 'tilt') });
def({ id: 'fx', label: 'Effets', icon: 'ph:magic-wand', needs: 'image', dot: () => !!target()?.efx?.length, open(l0, arg) {
  const L = live(l0), list = () => L().efx || (L().efx = []); let cat = 0, stop, cur = null, ouvert = false;
  startTool({ title: 'Effets', done: () => stop?.(), apply: () => { if (!L().efx?.length) L().efx = null; }, body(el) {
    const src = thumbSrc(l0), box = h('.pzone'), ctl = h('.ctl'), applied = h('.applied');
    function controls() {
      ctl.replaceChildren(); applied.replaceChildren(); const e = list()[cur];
      if (list().length) applied.append(...list().map((x, i) => h('span.chip', { class: i === cur ? 'on' : '' }, h('button', { type: 'button', onclick: () => { ouvert = cur !== i || !ouvert; cur = i; controls(); mark(); } }, FX.find(f => f.id === x.id).n), h('button', { type: 'button', 'aria-label': 'Retirer', onclick: () => { list().splice(i, 1); cur = list().length ? Math.min(cur, list().length - 1) : null; controls(); refresh(); mark(); } }, icon('ph:x')))), list().length < 4 && h('button.chip.add', { type: 'button', title: 'Cumuler un autre effet', onclick: () => { cur = null; controls(); mark(); } }, icon('ph:plus'), 'Cumuler'));
      if (!e) { ctl.append(h('p.hint', {}, list().length ? 'Choisis un effet à ajouter par-dessus.' : 'Choisis un effet.')); return; }
      if (ouvert) fxCtl(ctl, e, refresh); else if (!localStorage.fxAide) ctl.append(h('p.hint', {}, 'Touche encore l’effet pour le régler.'));
    }
    let cards = []; const mark = () => cards.forEach(([id, c]) => { const on = list()[cur]?.id === id; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    const paint = () => {
      stop?.(); const jobs = []; cards = [];
      FX.filter(f => f.cat === cat).forEach(f => { const c = document.createElement('canvas'); c.width = c.height = 132; const x = c.getContext('2d'); x.drawImage(src, 0, 0); jobs.push(() => { try { const o = run(big, fxPasses({ id: f.id, p: {} })); x.clearRect(0, 0, 132, 132); x.drawImage(o, 0, 0, 132, 132); } catch (e) { console.error(e); } });
        const k = card(f.n, c, () => { if (list()[cur]?.id === f.id) { ouvert = !ouvert; localStorage.fxAide = 1; return controls(); } ouvert = false; const e = { id: f.id, p: {} }; if (cur == null) { list().push(e); cur = list().length - 1; } else list()[cur] = e; controls(); mark(); reveal(k); refresh(); }); cards.push([f.id, k]); });
      box.replaceChildren(rail(cards.map(c => c[1]), 'cards fxr')); mark(); stop = lazy(jobs);
    };
    const big = document.createElement('canvas'); big.width = big.height = 264; big.getContext('2d').drawImage(src, 0, 0, 264, 264);
    if (list().length) { cur = list().length - 1; cat = FX.find(f => f.id === list()[cur].id).cat; }
    if (arg && FX.some(f => f.id === arg)) { list().push({ id: arg, p: {} }); cur = list().length - 1; cat = FX.find(f => f.id === arg).cat; refresh(); }
    el.append(applied, ctl, box, cats(['Filtres', ...FXCAT], cat + 1, i => { if (!i) return openTool('looks'); cat = i - 1; paint(); })); controls(); paint(); if (arg) requestAnimationFrame(() => reveal(cards.find(c => c[0] === arg)?.[1]));
  } });
} });

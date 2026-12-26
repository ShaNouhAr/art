// Petites briques d'interface.
import { ICONS } from './icons.gen.js';
import { clamp } from './state.js';
import { anime, glide, calme } from './mouv.js';
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'class') e.className += ' ' + v; else if (k in e && k !== 'list' && k !== 'role') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
}
export const icon = n => h('i.ic', { html: ICONS[n.replace('ph:', '')] || '', 'aria-hidden': 'true' });
export const btn = (label, ic, fn, cls = '') => h('button', { type: 'button', class: cls, onclick: fn, 'aria-label': label, title: label }, ic && icon(ic));
export const pill = (label, fn, o = {}) => h('button.pill', { type: 'button', onclick: fn, class: o.cls, 'aria-pressed': o.on == null ? null : String(!!o.on) }, o.icon && icon(o.icon), label);

/** Bouton rond avec libellé dessous. */
export const round = (label, ic, fn, o = {}) => h('button.round', { type: 'button', onclick: fn, class: (o.on ? 'on ' : '') + (o.cls || ''), 'aria-pressed': o.on == null ? null : String(!!o.on) }, h('span.disc', {}, typeof ic === 'string' ? icon(ic) : ic, o.dot && h('b.dot')), h('span.lb', {}, label));

/** Rangée défilante dont l'élément actif reste visible. */
export function rail(items, cls = '') {
  const r = h('.rail', { class: cls }, items);
  r.addEventListener('wheel', e => { if (!e.deltaX && r.scrollWidth > r.clientWidth) { r.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  return r;
}
export const reveal = el => { const r = el?.closest('.rail'); if (r) r.scrollTo({ left: el.offsetLeft - r.clientWidth / 2 + el.offsetWidth / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

/** Choix unique : options [{id,label,icon}] */
export function seg(opts, val, fn) {
  const r = h('.seg', { role: 'group' });
  const paint = v => [...r.children].forEach(b => b.setAttribute('aria-pressed', String(b._id === v)));
  for (const o of opts) { const b = h('button', { type: 'button', 'aria-label': o.label, title: o.label, onclick: () => { const old = r.querySelector('[aria-pressed=true]'); paint(o.id); glide(old, b); fn(o.id); } }, o.icon ? icon(o.icon) : o.label); b._id = o.id; r.append(b); }
  paint(val); r.set = paint; return r;
}

const SPAN = 560;
/** Molette graduée : on fait glisser la règle sous le repère. */
export function dial({ label, min = -100, max = 100, step = 1, value = 0, def = 0, unit = '', fmt, oninput, onchange }) {
  let v = value, start = null, vel = 0;
  const val = h('output.dval'), name = h('span.dname', {}, label || ''), c = h('canvas.dcv'), x = c.getContext('2d');
  const el = h('.dial', { tabIndex: 0, role: 'slider', 'aria-label': label || 'Valeur', 'aria-valuemin': min, 'aria-valuemax': max }, h('.dtop', {}, name, val), c);
  const show = n => fmt ? fmt(n) : (min < 0 && n > 0 ? '+' : '') + (step < 1 ? n.toFixed(step < .1 ? 2 : 1).replace('.', ',') : Math.round(n)) + unit;
  const span = () => Math.min(SPAN, Math.max(300, c.clientWidth * 1.6));
  function paint() {
    const w = c.clientWidth, hh = c.clientHeight, d = Math.min(devicePixelRatio || 1, 3); if (!w) return;
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(hh * d); }
    const s = getComputedStyle(el), ink = s.getPropertyValue('--ink'), mute = s.getPropertyValue('--tick'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, hh);
    const S = span(), N = 60, f = (v - min) / (max - min), z = (def - min) / (max - min);
    for (let i = 0; i <= N; i++) {
      const px = w / 2 + (i / N - f) * S; if (px < 0 || px > w) continue; const edge = Math.min(1, Math.min(px, w - px) / 70), big = i % 10 === 0;
      const between = def > min ? (i / N - z) * (i / N - f) <= 1e-6 : i / N <= f;
      x.globalAlpha = edge; x.fillStyle = between ? ink : mute; x.fillRect(px - .75, hh - 12 - (big ? 18 : 10), 1.5, big ? 18 : 10);
    }
    x.globalAlpha = 1; x.fillStyle = ink; const m = w / 2; x.beginPath(); x.moveTo(m, hh - 8); x.lineTo(m - 5, hh); x.lineTo(m + 5, hh); x.fill(); x.fillRect(m - 1, hh - 36, 2, 24);
    val.textContent = show(v); el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', show(v)); val.classList.toggle('zero', Math.abs(v - def) < step / 2);
  }
  const set = (n, quiet) => {
    n = clamp(Math.round(n / step) * step, min, max); if (Math.abs(n) < 1e-9) n = 0; if (n === v) return; const crossed = (v - def) * (n - def) <= 0 && n === def; v = n; paint();
    if (!quiet) { if (crossed) navigator.vibrate?.(8); oninput?.(v); }
  };
  el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); start = { x: e.clientX, v, moved: false }; el.classList.add('drag'); });
  el.addEventListener('pointermove', e => {
    if (!start) return; const dx = e.clientX - start.x; if (Math.abs(dx) > 3) start.moved = true;
    let n = start.v - dx / span() * (max - min); if (def > min && def < max && Math.abs(n - def) < (max - min) * .012) n = def; set(n);
  });
  const end = e => { if (!start) return; const s = start; start = null; el.classList.remove('drag'); if (!s.moved && e.type === 'pointerup') { const r = c.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2); if (e.clientY >= r.top && Math.abs(dx) > 8) set(s.v + dx / span() * (max - min)); } if (s.v !== v) onchange?.(v); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', () => { const o = v; set(def); if (o !== v) onchange?.(v); });
  el.addEventListener('wheel', e => { e.preventDefault(); set(v + Math.sign(e.deltaX || e.deltaY) * Math.max(step, (max - min) / 100)); onchange?.(v); }, { passive: false });
  el.addEventListener('keydown', e => { const b = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (b) { e.preventDefault(); e.stopPropagation(); set(v + b * Math.max(step, (max - min) / 200)); onchange?.(v); } if (e.key === 'Home') { e.preventDefault(); set(def); onchange?.(v); } });
  new ResizeObserver(paint).observe(c);
  el.set = (n, o) => { if (o) { ({ min = min, max = max, def = def, step = step } = o); } v = n; paint(); };
  el.get = () => v; return el;
}

/* ---------- couleurs ---------- */
export const SWATCHES = ['#ffffff', '#c9ccd1', '#7a7d85', '#111214', '#e5202b', '#ff5a36', '#ff9f1c', '#ffd23f', '#b5d92c', '#1f9d55', '#0fa3a3', '#39b6ff', '#2b5bff', '#1b2a6b', '#7b3ff2', '#c13bd6', '#ff4f9a', '#ffc2d1', '#f3d9b8', '#8a5a3b'];
export const GRADS = [['#ff5a36', '#ffd23f'], ['#2b5bff', '#39e0ff'], ['#7b3ff2', '#ff4f9a'], ['#0b0b2a', '#3b2bb8', '#ff7a59'], ['#0fa3a3', '#d5f27a'], ['#ffc2d1', '#c7d5ff'], ['#111214', '#5a5f6b'], ['#f7f3ea', '#e2c9a6'], ['#e5202b', '#7a0f3c'], ['#c3f0e0', '#fff3b0', '#ffc2d1']];
const recent = () => { try { return JSON.parse(localStorage.recentColors || '[]'); } catch { return []; } };
/** Palette gardée par l'outil Palette, proposée dans tous les choix de couleur. */
export const palettes = () => { try { return JSON.parse(localStorage.palette || '[]'); } catch { return []; } };
export const setPalette = a => { localStorage.palette = JSON.stringify(a); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Rangée de couleurs. o : {none, grads, pick} */
export function colors(val, fn, o = {}) {
  const r = rail([], 'colors');
  const paint = () => {
    r.replaceChildren(); const add = (v, st, lb, kid) => r.append(h('button.sw', { type: 'button', style: st, 'aria-label': lb, title: lb, 'aria-pressed': String(same(v, val)), onclick: () => { val = v; fn(v); mark(); } }, kid));
    if (o.none) add(null, {}, 'Aucune', icon('ph:prohibit'));
    const inp = h('input', { type: 'color', value: typeof val === 'string' ? val : '#2b5bff', 'aria-label': 'Couleur personnalisée', oninput: e => { val = e.target.value; fn(val); mark(); }, onchange: e => { const a = [e.target.value, ...recent().filter(c => c !== e.target.value)].slice(0, 6); localStorage.recentColors = JSON.stringify(a); } });
    r.append(h('label.sw.custom', { title: 'Couleur personnalisée' }, icon('ph:eyedropper'), inp));
    const mine = palettes(); mine.forEach(c => add(c, { background: c }, 'Ma palette ' + c)); if (mine.length) r.append(h('i.vsep', { 'aria-hidden': 'true' }));
    if (o.auto) o.auto.forEach(c => add(c, { background: c }, 'Couleur de la photo ' + c));
    recent().forEach(c => add(c, { background: c }, c));
    SWATCHES.forEach(c => add(c, { background: c }, c));
    if (o.grads) GRADS.forEach((s, i) => add({ a: 160, s }, { background: `linear-gradient(160deg,${s.join(',')})` }, 'Dégradé ' + (i + 1)));
    r._vals = null;
  };
  const mark = () => [...r.querySelectorAll('button.sw')].forEach(b => b.setAttribute('aria-pressed', 'false')) || [...r.querySelectorAll('button.sw')].forEach(b => { if (b.title === val || val == null && b.title === 'Aucune' || val?.s && b.style.background && b.title === 'Dégradé ' + (GRADS.findIndex(s => same(s, val.s)) + 1)) b.setAttribute('aria-pressed', 'true'); });
  paint(); mark(); return r;
}

/* ---------- messages et fenêtres ---------- */
let toastT;
export function toast(msg, act) {
  let t = document.querySelector('.toast'); if (!t) document.body.append(t = h('.toast', { role: 'status' }));
  t.replaceChildren(h('span', {}, msg)); if (act) t.append(h('button', { type: 'button', onclick: () => { t.classList.remove('in'); act[1](); } }, act[0]));
  requestAnimationFrame(() => t.classList.add('in')); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('in'), act ? 8000 : 3200);
}
let bt;
export const busy = {
  show(msg, cancel) { this.hide(); bt = h('.busy', { role: 'alert' }, h('.bcard', {}, h('.bbar', {}, h('i')), h('p', {}, msg), h('small'), cancel && h('button.pill', { type: 'button', onclick: cancel }, 'Annuler'))); document.body.append(bt); },
  set(msg, p) { if (!bt) return; if (msg) bt.querySelector('p').textContent = msg; const b = bt.querySelector('.bbar'); b.classList.toggle('det', p != null); if (p != null) b.firstChild.style.transform = `scaleX(${p})`; },
  hide() { bt?.remove(); bt = null; },
};
export function dialog(title, body, actions = []) {
  const d = h('dialog.dlg', { 'aria-label': title }, h('header', {}, h('h2', {}, title), btn('Fermer', 'ph:x', () => d.close(), 'ibtn')), h('.dbody', {}, body), actions.length > 0 && h('footer', {}, actions));
  // La fenêtre est fermée tout de suite ; seule son image reste le temps de disparaître.
  d.addEventListener('close', () => { if (calme()) d.remove(); else { d.inert = true; d.setAttribute('aria-hidden', 'true'); d.classList.add('sort'); d.setAttribute('open', ''); setTimeout(() => d.remove(), 150); } d.onclosed?.(); }); d.addEventListener('click', e => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); return d;
}
export function menu(anchor, items) {
  document.querySelector('.menu')?.remove();
  const m = h('.menu', { role: 'menu' }, items.filter(Boolean).map(([l, ic, fn, cls]) => h('button', { type: 'button', role: 'menuitem', class: cls, onclick: () => { close(); fn(); } }, icon(ic), l)));
  const close = () => { m.inert = true; m.classList.remove('menu'); m.classList.add('menu-sort'); anime(m, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], 110).then(() => m.remove()); removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc, true); };
  const out = e => { if (!m.contains(e.target)) close(); }, esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); anchor.focus(); } };
  document.body.append(m); const r = anchor.getBoundingClientRect(), w = m.offsetWidth, hh = m.offsetHeight;
  m.style.left = clamp(r.right - w, 8, innerWidth - w - 8) + 'px'; m.style.top = (r.bottom + 6 + hh > innerHeight ? Math.max(8, r.top - hh - 6) : r.bottom + 6) + 'px';
  m.style.transformOrigin = r.bottom + 6 + hh > innerHeight ? '100% 100%' : '100% 0'; anime(m, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], 160);
  setTimeout(() => { addEventListener('pointerdown', out, true); addEventListener('keydown', esc, true); }); m.firstChild?.focus();
}
/** Ouvre le sélecteur de fichiers. */
export function pickFiles(multiple, accept = 'image/*') {
  return new Promise(ok => { const i = h('input', { type: 'file', accept, multiple }); i.style.display = 'none'; document.body.append(i); i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; i.click(); });
}

// Vue du document : affichage, zoom, sélection et gestes.
import { ed, on, emit, layer, selected, select, commit, changed, clamp, isTouch, mkCanvas, removeLayer, go } from './state.js';
import { compose, layerM, hitAlpha, fitText, setClock } from './render.js';
import { anime, calme } from './mouv.js';

let cv, ctx, comp, cx, box, W = 1, H = 1, dpr = 1, raf = 0, moving = false, idleT, guides = [], css;
const V = ed.view;
let inset = { t: 16, r: 16, b: 16, l: 16 };
export const toScreen = p => ({ x: V.x + p.x * V.k, y: V.y + p.y * V.k });
export const toDoc = p => ({ x: (p.x - V.x) / V.k, y: (p.y - V.y) / V.k });
export const render = () => { if (!raf) raf = requestAnimationFrame(draw); };
export const setMoving = v => { moving = v; clearTimeout(idleT); if (!v) idleT = setTimeout(render, 220); };

let vue = 0, neuf = 0;
/** Cadre le document ; anim : la vue rejoint sa place au lieu de sauter. */
export function fit(anim) {
  cancelAnimationFrame(vue); if (!ed.doc) return;
  const d = ed.doc, w = W - inset.l - inset.r, h = H - inset.t - inset.b, k = Math.max(.001, Math.min(w / d.w, h / d.h));
  const but = { k, x: inset.l + (w - d.w * k) / 2, y: inset.t + (h - d.h * k) / 2, auto: true };
  if (anim !== true || calme() || performance.now() - neuf < 500) { Object.assign(V, but); return render(); }
  const de = { ...V }, t0 = performance.now(); V.auto = true;
  const pas = () => { if (!V.auto) return; const p = Math.min(1, (performance.now() - t0) / 190), e = 1 - (1 - p) ** 3; for (const c of ['k', 'x', 'y']) V[c] = de[c] + (but[c] - de[c]) * e; draw(); if (p < 1) vue = requestAnimationFrame(pas); }; pas();
}
function resize() {
  const r = box.getBoundingClientRect(); if (!r.width || !r.height) return;
  dpr = Math.min(devicePixelRatio || 1, 2.5);
  if (Math.abs(r.width - W) < .5 && Math.abs(r.height - H) < .5 && cv.width === Math.round(W * dpr)) return;
  W = r.width; H = r.height; cv.width = comp.width = Math.round(W * dpr); cv.height = comp.height = Math.round(H * dpr);
  if (V.auto) fit(true); draw();
}
/** Mesure tout de suite la zone de travail, puis rend la place du document à l'écran. */
export function placeDoc() { resize(); if (!ed.doc) return null; if (V.auto) fit(); const r = box.getBoundingClientRect(); return { left: r.left + V.x, top: r.top + V.y, width: ed.doc.w * V.k, height: ed.doc.h * V.k }; }
/** L'image affichée se fond dans la suivante. */
export function fondu(ms = 180) { if (calme() || !cv.width) return; const c = mkCanvas(cv.width, cv.height); c.getContext('2d').drawImage(cv, 0, 0); c.className = 'stage-cv fondu'; box.append(c); anime(c, [{ opacity: 1 }, { opacity: 0 }], ms, { easing: 'ease-out' }).then(() => c.remove()); }
let check;
function checker() {
  if (check) return check; const c = mkCanvas(16, 16), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#e3e4e7'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  return check = ctx.createPattern(c, 'repeat');
}
function draw() {
  cancelAnimationFrame(raf); raf = 0;
  const d = ed.doc; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  if (!d) return;
  const k = V.k * dpr, t = ed.tool, x0 = V.x * dpr, y0 = V.y * dpr, w = d.w * k, h = d.h * k;
  if (t?.hideDoc) { t.draw?.(ctx, dpr); return; }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, comp.width, comp.height);
  cx.save(); cx.beginPath(); cx.rect(x0, y0, w, h); cx.clip(); cx.setTransform(k, 0, 0, k, x0, y0);
  const full = !moving && k > 1600 / Math.max(d.w, d.h) * 1.15;
  if (t?.time && !t.compare) setClock(t.time());
  try { compose(cx, d, k, full); } catch (e) { console.error(e); emit('error', e); } finally { setClock(null); }
  if (t?.paint) t.paint(cx);
  cx.restore();
  ctx.fillStyle = checker(); ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); ctx.fillRect(x0, y0, w, h); ctx.drawImage(comp, 0, 0); ctx.restore();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (t?.compare) { /* rien par-dessus */ } else {
    const s = selected(); if (s && !t?.draw && !s.hidden) handles(s);
    if (guides.length) { ctx.strokeStyle = '#ff2d55'; ctx.lineWidth = 1; for (const g of guides) { ctx.beginPath(); if (g.x != null) { const a = V.x + g.x * V.k; ctx.moveTo(a, V.y); ctx.lineTo(a, V.y + d.h * V.k); } else { const a = V.y + g.y * V.k; ctx.moveTo(V.x, a); ctx.lineTo(V.x + d.w * V.k, a); } ctx.stroke(); } }
  }
  t?.draw?.(ctx, 1);
}
/* ---------- poignées ---------- */
const SEL = '#2b5bff';
function handlePts(l) {
  const m = layerM(l), P = (x, y) => { const q = m.transformPoint(new DOMPoint(x, y)); return toScreen(q); };
  const o = { tl: P(0, 0), tr: P(l.w, 0), br: P(l.w, l.h), bl: P(0, l.h), c: P(l.w / 2, l.h / 2) };
  if (!l.slot) {
    const big = Math.hypot(o.tr.x - o.tl.x, o.tr.y - o.tl.y), tall = Math.hypot(o.bl.x - o.tl.x, o.bl.y - o.tl.y);
    if (big > 60 && !(l.type === 'text' && l.curve)) { o.r = P(l.w, l.h / 2); o.l = P(0, l.h / 2); }
    if (tall > 60 && l.type !== 'text') { o.t = P(l.w / 2, 0); o.b = P(l.w / 2, l.h); }
    const b = P(l.w / 2, l.h), dx = b.x - o.c.x, dy = b.y - o.c.y, n = Math.hypot(dx, dy) || 1; o.rot = { x: b.x + dx / n * 30, y: b.y + dy / n * 30 };
    if (o.rot.y > H - 14 || o.rot.x < 14 || o.rot.x > W - 14) { o.rot = { x: o.c.x - dx - dx / n * 30, y: o.c.y - dy - dy / n * 30 }; }
  }
  return o;
}
function handles(l) {
  const p = handlePts(l); ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = SEL;
  ctx.beginPath(); ctx.moveTo(p.tl.x, p.tl.y); for (const k of ['tr', 'br', 'bl']) ctx.lineTo(p[k].x, p[k].y); ctx.closePath(); ctx.stroke();
  if (l.slot || l.locked) { ctx.restore(); return; }
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 3;
  const an = Math.atan2(p.tr.y - p.tl.y, p.tr.x - p.tl.x);
  for (const k of ['tl', 'tr', 'br', 'bl']) { ctx.beginPath(); ctx.arc(p[k].x, p[k].y, 6.5, 0, 7); ctx.fill(); }
  for (const [k, w, h] of [['r', 6, 18], ['l', 6, 18], ['t', 18, 6], ['b', 18, 6]]) if (p[k]) { ctx.save(); ctx.translate(p[k].x, p[k].y); ctx.rotate(an); ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 3); ctx.fill(); ctx.restore(); }
  ctx.beginPath(); ctx.arc(p.rot.x, p.rot.y, 11, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#111214'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.rot.x, p.rot.y, 4.6, -2.4, 2); ctx.stroke(); ctx.beginPath(); const ax = p.rot.x + 4.6 * Math.cos(-2.4), ay = p.rot.y + 4.6 * Math.sin(-2.4); ctx.moveTo(ax - .4, ay - 3.4); ctx.lineTo(ax, ay); ctx.lineTo(ax + 3.4, ay + .2); ctx.stroke();
  ctx.restore();
}
function hitHandle(p) {
  const l = selected(); if (!l || l.slot || l.locked || l.hidden) return null;
  const h = handlePts(l), R = isTouch ? 24 : 13; let best = null, bd = R;
  for (const k of ['rot', 'br', 'tr', 'bl', 'tl', 'r', 'l', 'b', 't']) if (h[k]) { const d = Math.hypot(h[k].x - p.x, h[k].y - p.y); if (d < bd) { bd = d; best = k; } }
  return best;
}
export function pick(p) {
  const a = ed.doc.layers;
  for (let i = a.length - 1; i >= 0; i--) { const l = a[i]; if (!l.hidden && !l.locked && !l.base && hitAlpha(l, p)) return l; }
  return null;
}

/* ---------- gestes ---------- */
const ptr = new Map(); let g = null, lastTap = 0, lastTapId = null;
const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, pr: e.pressure || .5, type: e.pointerType }; };
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
const norm = a => ((a + 180) % 360 + 360) % 360 - 180;
function zoomAt(p, f) { const k = clamp(V.k * f, .02, 40), r = k / V.k; V.x = p.x - (p.x - V.x) * r; V.y = p.y - (p.y - V.y) * r; V.k = k; V.auto = false; render(); }
const snapAngle = a => { a = norm(a); for (const s of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) if (Math.abs(a - s) < 3) return norm(s); return a; };

function down(e) {
  if (!ed.doc) return;
  if (e.button === 2) return;
  cv.setPointerCapture?.(e.pointerId); const p = local(e); ptr.set(e.pointerId, p); emit('touch');
  const t = ed.tool, pts = [...ptr.values()];
  if (pts.length === 2) {
    if (g?.mode === 'tool') t.up?.(null, true);
    const s = selected(), mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    g = { mode: s && !t?.draw && !t?.down && !s.locked ? 'pinchLayer' : 'pinchView', d0: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1, a0: angle(...pts), mid, s0: s && { ...s }, v0: { ...V }, moved: false };
    if (t?.down && !t.pinch) g.mode = 'pinchView'; if (t?.pinch) { g.mode = 'toolPinch'; t.pinch('start'); }
    setMoving(true); return;
  }
  if (pts.length > 2) return;
  if (e.button === 1 || space) { g = { mode: 'pan', p, v0: { ...V } }; return; }
  if (t?.down) { g = { mode: 'tool' }; t.down({ ...toDoc(p), sx: p.x, sy: p.y, pr: p.pr, type: p.type }, e); setMoving(true); return; }
  const h = !t?.lockSel && hitHandle(p);
  if (h) { const l = selected(); g = { mode: h === 'rot' ? 'rot' : h.length === 2 ? 'scale' : 'side', h, p, s0: structuredClone(l), moved: false }; setMoving(true); return; }
  const q = toDoc(p), hit = pick(q), s = selected();
  // Le calque déjà sélectionné garde la priorité s'il est sous le doigt.
  const keep = s && !s.base && !s.locked && hitAlpha(s, q) ? s : null;
  g = { mode: 'move', p, hit: keep || hit, tapHit: hit, was: ed.sel, v0: { ...V }, moved: false };
}
function move(e) {
  if (!ptr.has(e.pointerId)) { if (e.pointerType === 'mouse' && ed.doc) hover(local(e), e); return; }
  const p = local(e); ptr.set(e.pointerId, p); if (!g) return;
  const t = ed.tool, pts = [...ptr.values()];
  if (g.mode === 'pan') { V.x = g.v0.x + p.x - g.p.x; V.y = g.v0.y + p.y - g.p.y; V.auto = false; return render(); }
  if (g.mode === 'tool') { const ev = e.getCoalescedEvents?.() || []; for (const c of ev.length > 1 && t.multi ? ev : [e]) { const q = local(c); t.move?.({ ...toDoc(q), sx: q.x, sy: q.y, pr: q.pr, type: q.type }, c); } return; }
  if (g.mode.startsWith('pinch') || g.mode === 'toolPinch') {
    if (pts.length < 2) return;
    const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), a = norm(angle(...pts) - g.a0), mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }, f = d / g.d0;
    if (!g.moved && Math.abs(d - g.d0) < 6 && Math.hypot(mid.x - g.mid.x, mid.y - g.mid.y) < 6 && Math.abs(a) < 4) return; g.moved = true;
    if (g.mode === 'toolPinch') return t.pinch('move', { f, a, dx: (mid.x - g.mid.x) / V.k, dy: (mid.y - g.mid.y) / V.k });
    if (g.mode === 'pinchView') { const k = clamp(g.v0.k * f, .02, 40), r = k / g.v0.k; V.k = k; V.x = mid.x - (g.mid.x - g.v0.x) * r; V.y = mid.y - (g.mid.y - g.v0.y) * r; V.auto = false; return render(); }
    const l = selected(), s = g.s0; if (!l) return;
    if (l.slot) { l.pz = clamp((s.pz || 1) * f, 1, 8); panSlot(l, s, (mid.x - g.mid.x) / V.k, (mid.y - g.mid.y) / V.k); return changed(); }
    scaleTo(l, s, f); l.rot = snapAngle(s.rot + a); l.x = s.x + (mid.x - g.mid.x) / V.k; l.y = s.y + (mid.y - g.mid.y) / V.k; return changed();
  }
  if (!g.moved && Math.hypot(p.x - g.p.x, p.y - g.p.y) < (p.type === 'mouse' ? 3 : 7)) return;
  if (!g.moved) { g.moved = true; setMoving(true); if (g.mode === 'move' && g.hit && !g.s0) { if (g.hit.id !== ed.sel) select(g.hit.id); g.s0 = structuredClone(g.hit); } }
  const dx = (p.x - g.p.x) / V.k, dy = (p.y - g.p.y) / V.k, l = selected();
  if (g.mode === 'move') {
    if (!g.hit) { if (!V.auto || p.type === 'mouse' && false) { V.x = g.v0.x + p.x - g.p.x; V.y = g.v0.y + p.y - g.p.y; render(); } return; }
    if (l.slot) { panSlot(l, g.s0, dx, dy); return changed(); }
    l.x = g.s0.x + dx; l.y = g.s0.y + dy; snap(l, e.altKey); return changed();
  }
  if (!l) return;
  const c = toScreen(g.s0);
  if (g.mode === 'rot') { l.rot = e.shiftKey ? Math.round(norm(g.s0.rot + angle(c, p) - angle(c, g.p)) / 15) * 15 : snapAngle(g.s0.rot + angle(c, p) - angle(c, g.p)); return changed(); }
  if (g.mode === 'scale') { scaleTo(l, g.s0, Math.max(.03, Math.hypot(p.x - c.x, p.y - c.y) / Math.hypot(g.p.x - c.x, g.p.y - c.y))); return changed(); }
  if (g.mode === 'side') {
    const a = -g.s0.rot * Math.PI / 180, ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a), s = g.s0, hor = g.h === 'r' || g.h === 'l', sg = g.h === 'r' || g.h === 'b' ? 1 : -1;
    const min = 8 / V.k;
    if (hor) l.w = Math.max(min, s.w + ux * sg); else l.h = Math.max(min, s.h + uy * sg);
    if (l.type === 'text') { l.wrap = Math.max(l.size * .8, l.w - (s.w - (s.wrap || s.w))); fitText(l); }
    const ox = hor ? (l.w - s.w) / 2 * sg : 0, oy = hor ? (l.type === 'text' ? (l.h - s.h) / 2 : 0) : (l.h - s.h) / 2 * sg, b = s.rot * Math.PI / 180;
    l.x = s.x + ox * Math.cos(b) - oy * Math.sin(b); l.y = s.y + ox * Math.sin(b) + oy * Math.cos(b); changed();
  }
}
export function panSlot(l, s, dx, dy) {
  const { w: bw, h: bh } = slotSize(l), a = -l.rot * Math.PI / 180, z = l.pz || 1, k = Math.max(l.w / bw, l.h / bh) * z, mx = (bw * k - l.w) / 2, my = (bh * k - l.h) / 2;
  const ux = (dx * Math.cos(a) - dy * Math.sin(a)) * (l.fx ? -1 : 1), uy = (dx * Math.sin(a) + dy * Math.cos(a)) * (l.fy ? -1 : 1);
  l.px = mx > .5 ? clamp((s.px || 0) + ux / mx, -1, 1) : 0; l.py = my > .5 ? clamp((s.py || 0) + uy / my, -1, 1) : 0;
}
import { bmp } from './state.js';
const slotSize = l => { const c = bmp(l.bmp); return c ? { w: c.width, h: c.height } : { w: l.w, h: l.h }; };
export function scaleTo(l, s, f) {
  if (l.type === 'text') { l.size = Math.max(2, s.size * f); if (s.wrap) l.wrap = s.wrap * f; fitText(l); }
  else { l.w = s.w * f; l.h = s.h * f; }
}
function snap(l, off) {
  guides = []; if (off) return; const d = ed.doc, tol = 6 / V.k, r = l.rot * Math.PI / 180, bw = Math.abs(l.w * Math.cos(r)) + Math.abs(l.h * Math.sin(r)), bh = Math.abs(l.w * Math.sin(r)) + Math.abs(l.h * Math.cos(r));
  for (const [at, x] of [[d.w / 2, d.w / 2], [bw / 2, 0], [d.w - bw / 2, d.w]]) if (Math.abs(l.x - at) < tol) { l.x = at; guides.push({ x }); break; }
  for (const [at, y] of [[d.h / 2, d.h / 2], [bh / 2, 0], [d.h - bh / 2, d.h]]) if (Math.abs(l.y - at) < tol) { l.y = at; guides.push({ y }); break; }
}
function up(e) {
  if (!ptr.has(e.pointerId)) return; const p = local(e); ptr.delete(e.pointerId); if (!g) return;
  const t = ed.tool, m = g.mode;
  if (m === 'tool') { t.up?.({ ...toDoc(p), sx: p.x, sy: p.y }, e.type === 'pointercancel'); g = null; setMoving(false); return; }
  if (m.startsWith('pinch') || m === 'toolPinch') {
    if (g.moved && m === 'pinchLayer') { t ? emit('toolchange') : commit(); } if (m === 'toolPinch') t.pinch('end');
    g = ptr.size ? { mode: 'wait' } : null; if (!ptr.size) g = null; setMoving(false); render(); return;
  }
  if (m === 'wait') { if (!ptr.size) g = null; return; }
  guides = [];
  if (g.moved) { if (g.s0) { t ? emit('toolchange') : commit(); } }
  else if (m === 'move' && e.type !== 'pointercancel') {
    const h = g.tapHit, now = Date.now(), dbl = now - lastTap < 350 && lastTapId === (h?.id || null); lastTap = now; lastTapId = h?.id || null;
    if (t?.tap) t.tap(toDoc(p), h);
    else if (t && t.lockSel) { /* sélection figée */ }
    else if (h?.slot && !h.bmp) { select(h.id); emit('fillslot', h); }
    else if (h && dbl) emit('dbl', h);
    else if (!h && dbl) { V.auto ? zoomAt(p, 2.5) : fit(); }
    else select(h ? h.id : null);
  }
  g = null; setMoving(false); render();
}
function hover(p, e) {
  const t = ed.tool; if (t?.down) { cv.style.cursor = t.cursor || 'crosshair'; t.hover?.({ ...toDoc(p), sx: p.x, sy: p.y }); return; }
  if (space) { cv.style.cursor = 'grab'; return; }
  const h = hitHandle(p); cv.style.cursor = h ? h === 'rot' ? 'grab' : h.length === 2 ? 'nwse-resize' : h === 'r' || h === 'l' ? 'ew-resize' : 'ns-resize' : pick(toDoc(p)) ? 'move' : 'default';
}
let space = false;
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
export function initStage(el) {
  box = el; css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  cv = document.createElement('canvas'); cv.className = 'stage-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Zone de travail'); el.append(cv); ctx = cv.getContext('2d');
  comp = mkCanvas(1, 1); cx = comp.getContext('2d');
  new ResizeObserver(resize).observe(el);
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { ed.tool?.hover?.(null); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    e.preventDefault(); if (!ed.doc) return; const p = local(e);
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= 40 && !e.deltaX && !e.shiftKey) return zoomAt(p, Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? .01 : .004)));
    V.x -= e.shiftKey ? e.deltaY : e.deltaX; V.y -= e.shiftKey ? 0 : e.deltaY; V.auto = false; render();
  }, { passive: false });
  addEventListener('keydown', e => {
    if (!ed.doc || typing() || document.querySelector('dialog[open]:not(.sort)')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), s = selected();
    if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') { space = true; e.preventDefault(); return; }
    if (k === 'escape') { ed.tool ? emit('toolcancel') : select(null); return; }
    if (k === 'enter' && ed.tool && document.activeElement?.tagName !== 'BUTTON') { emit('toolapply'); return; }
    if (k === '0' && c) { e.preventDefault(); fit(); return; }
    if ((k === '+' || k === '=') && c) { e.preventDefault(); return zoomAt({ x: W / 2, y: H / 2 }, 1.25); } if (k === '-' && c) { e.preventDefault(); return zoomAt({ x: W / 2, y: H / 2 }, .8); }
    if (c && k === 'z') { e.preventDefault(); emit('undo', e.shiftKey ? 1 : -1); return; } if (c && k === 'y') { e.preventDefault(); emit('undo', 1); return; }
    if (c && k === 's') { e.preventDefault(); emit('export'); return; }
    if (ed.tool || !s) return;
    if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeLayer(s.id); }
    if (c && k === 'd') { e.preventDefault(); emit('dup'); }
    const n = e.shiftKey ? 10 : 1, mv = { arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] }[k];
    if (mv && !s.slot && !s.locked && document.activeElement === document.body) { e.preventDefault(); s.x += mv[0]; s.y += mv[1]; changed(); clearTimeout(nudgeT); nudgeT = setTimeout(commit, 400); }
  });
  addEventListener('keyup', e => { if (e.code === 'Space') space = false; });
  on(t => { if (t === 'render' || t === 'select') render(); if (t === 'doc') { neuf = performance.now(); fit(); } });
}
let nudgeT;
export const stageCanvas = () => cv;
export const viewSize = () => ({ W, H, dpr, V });
export const setInset = i => { inset = { ...inset, ...i }; if (V.auto) fit(); };

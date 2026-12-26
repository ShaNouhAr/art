// Recadrage, rotation, perspective.
import { def, startTool } from '../editor.js';
import { ed, addBitmap, bmp, proxy, resized, clone, clamp, MAX_SIDE } from '../state.js';
import { h, round, rail, dial, seg, pill } from '../ui.js';
import { run, copy, HEAD } from '../gl.js';
import { viewSize, render } from '../stage.js';
import { processed } from '../render.js';

const FS = HEAD + `uniform float ma[9]; uniform vec4 rc; void main(){ vec2 q=rc.xy+v*rc.zw; vec3 p=vec3(ma[0]*q.x+ma[1]*q.y+ma[2],ma[3]*q.x+ma[4]*q.y+ma[5],ma[6]*q.x+ma[7]*q.y+ma[8]); vec2 s=p.xy/p.z; vec2 e=step(vec2(-.0005),s)*step(s,vec2(1.0005)); o=T(s)*e.x*e.y; }`;
const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
/** Cadre affiché (0..1) → image source (0..1). */
function matrix(st, sw, sh) {
  const odd = st.q % 2, fw = odd ? sh : sw, fh = odd ? sw : sh, a = -st.a * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const build = z => {
    let m = [fw, 0, -fw / 2, 0, fh, -fh / 2, 0, 0, 1];                       // vers pixels centrés
    m = mul([1 / z, 0, 0, 0, 1 / z, 0, 0, 0, 1], m);
    m = mul([1, 0, 0, 0, 1, 0, st.ph / fw * 1.1, st.pv / fh * 1.1, 1], m);   // perspective
    m = mul([c, -s, 0, s, c, 0, 0, 0, 1], m);
    m = mul([st.fx ? -1 : 1, 0, 0, 0, st.fy ? -1 : 1, 0, 0, 0, 1], m);
    for (let i = 0; i < st.q; i++) m = mul([0, 1, 0, -1, 0, 0, 0, 0, 1], m); // quarts de tour
    return mul([1 / sw, 0, .5, 0, 1 / sh, .5, 0, 0, 1], m);
  };
  // Zoom minimal pour ne jamais montrer de coin vide.
  const ok = z => { const m = build(z); return [[0, 0], [1, 0], [0, 1], [1, 1]].every(([x, y]) => { const w = m[6] * x + m[7] * y + m[8]; if (w <= .05) return false; const u = (m[0] * x + m[1] * y + m[2]) / w, v = (m[3] * x + m[4] * y + m[5]) / w; return u > -.0004 && u < 1.0004 && v > -.0004 && v < 1.0004; }); };
  let z = 1; if (!ok(1)) { let lo = 1, hi = 6; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; ok(mid) ? hi = mid : lo = mid; } z = hi; }
  return { m: build(z), fw, fh, z };
}
const RATIOS = [['Libre', 0], ['Original', -1], ['1:1', 1], ['4:5', .8], ['5:4', 1.25], ['3:4', .75], ['4:3', 4 / 3], ['2:3', 2 / 3], ['3:2', 1.5], ['9:16', 9 / 16], ['16:9', 16 / 9], ['2:1', 2]];

def({ id: 'crop', label: 'Recadrer', icon: 'ph:crop', needs: 'image', open(l0) {
  const doc0 = clone(ed.doc), whole = !!l0.base, src = bmp(l0.bmp), st = { q: 0, a: 0, fx: false, fy: false, ph: 0, pv: 0 };
  let rc = { x: 0, y: 0, w: 1, h: 1 }, ratio = 0, mx, drag = null, prev = processed(l0, false), shot = null, box;
  const update = () => { mx = matrix(st, src.width, src.height); const s = Math.min(1, 1400 / Math.max(mx.fw, mx.fh)); shot = copy(run(prev, [{ key: 'crop', fs: FS, u: { ma: mx.m, rc: [0, 0, 1, 1] } }], mx.fw * s, mx.fh * s)); render(); };
  const setRatio = r => { ratio = r; const R = r === -1 ? mx.fw / mx.fh : r; if (R) { const f = mx.fw / mx.fh; let w = 1, hh = f / R; if (hh > 1) { hh = 1; w = R / f; } rc = { x: (1 - w) / 2, y: (1 - hh) / 2, w, h: hh }; } render(); };
  const stage = {
    hideDoc: true, cursor: 'move',
    draw(x) {
      const { W, H, dpr } = viewSize(), k = Math.min((W - 48) / mx.fw, (H - 48) / mx.fh), w = mx.fw * k, hh = mx.fh * k; box = { x: (W - w) / 2, y: (H - hh) / 2, w, h: hh };
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(shot, box.x, box.y, w, hh);
      const r = { x: box.x + rc.x * w, y: box.y + rc.y * hh, w: rc.w * w, h: rc.h * hh }, bg = getComputedStyle(document.documentElement).getPropertyValue('--stage');
      x.fillStyle = bg; x.globalAlpha = drag ? .6 : .82; const p = new Path2D(); p.rect(0, 0, W, H); p.rect(r.x, r.y, r.w, r.h); x.fill(p, 'evenodd'); x.globalAlpha = 1;
      x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1; x.beginPath(); const N = st.busy ? 8 : 3; for (let i = 1; i < N; i++) { x.moveTo(r.x + r.w * i / N, r.y); x.lineTo(r.x + r.w * i / N, r.y + r.h); x.moveTo(r.x, r.y + r.h * i / N); x.lineTo(r.x + r.w, r.y + r.h * i / N); } if (drag || st.busy) x.stroke();
      x.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink'); x.lineWidth = 1.5; x.strokeRect(r.x, r.y, r.w, r.h); x.lineWidth = 4; x.lineCap = 'round'; const L = Math.min(20, r.w / 3, r.h / 3);
      for (const [a, b, c, d] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) { x.beginPath(); x.moveTo(a + L * c, b); x.lineTo(a, b); x.lineTo(a, b + L * d); x.stroke(); }
      if (size) size.textContent = `${Math.round(rc.w * mx.fw)} × ${Math.round(rc.h * mx.fh)} px`;
    },
    down(p) {
      const X = (p.sx - box.x) / box.w, Y = (p.sy - box.y) / box.h, tx = 26 / box.w, ty = 26 / box.h, l = Math.abs(X - rc.x) < tx, r = Math.abs(X - rc.x - rc.w) < tx, t = Math.abs(Y - rc.y) < ty, b = Math.abs(Y - rc.y - rc.h) < ty, inX = X > rc.x - tx && X < rc.x + rc.w + tx, inY = Y > rc.y - ty && Y < rc.y + rc.h + ty;
      if (!inX || !inY) return; drag = { X, Y, r0: { ...rc }, h: r ? 1 : l ? -1 : 0, v: b ? 1 : t ? -1 : 0 };
    },
    move(p) {
      if (!drag) return; const X = (p.sx - box.x) / box.w, Y = (p.sy - box.y) / box.h, dx = X - drag.X, dy = Y - drag.Y, o = drag.r0, min = .05;
      if (!drag.h && !drag.v) { rc.x = clamp(o.x + dx, 0, 1 - o.w); rc.y = clamp(o.y + dy, 0, 1 - o.h); return render(); }
      let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
      if (drag.h > 0) x1 = clamp(x1 + dx, x0 + min, 1); if (drag.h < 0) x0 = clamp(x0 + dx, 0, x1 - min); if (drag.v > 0) y1 = clamp(y1 + dy, y0 + min, 1); if (drag.v < 0) y0 = clamp(y0 + dy, 0, y1 - min);
      const R = (ratio === -1 ? mx.fw / mx.fh : ratio) * mx.fh / mx.fw;
      if (ratio) { // le coin opposé reste fixe
        let w = x1 - x0, hh = y1 - y0; if (drag.h && drag.v) { if (w / hh > R) w = hh * R; else hh = w / R; } else if (drag.h) hh = w / R; else w = hh * R;
        const cx = drag.h > 0 ? o.x : drag.h < 0 ? o.x + o.w : o.x + o.w / 2, cy = drag.v > 0 ? o.y : drag.v < 0 ? o.y + o.h : o.y + o.h / 2, ax = drag.h > 0 ? 0 : drag.h < 0 ? 1 : .5, ay = drag.v > 0 ? 0 : drag.v < 0 ? 1 : .5;
        const mw = Math.min(ax === 0 ? 1 - cx : ax === 1 ? cx : 2 * Math.min(cx, 1 - cx), (ay === 0 ? 1 - cy : ay === 1 ? cy : 2 * Math.min(cy, 1 - cy)) * R); if (w > mw) { w = mw; hh = w / R; }
        x0 = cx - w * ax; y0 = cy - hh * ay; x1 = x0 + w; y1 = y0 + hh;
      }
      rc = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; render();
    },
    up() { drag = null; render(); },
  };
  let size; mx = matrix(st, src.width, src.height);
  update();
  startTool({ title: 'Recadrer', stage, compare: false, actions: size = h('span.meta'), body(el) {
    let k = 'a'; const lim = { a: 45, ph: 60, pv: 60 }, nm = { a: 'Redresser', ph: 'Perspective horizontale', pv: 'Perspective verticale' };
    const val = () => k === 'a' ? st.a : st[k] * 100;
    const d = dial({ label: nm.a, min: -45, max: 45, step: .1, fmt: v => k === 'a' ? (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '°' : (v > 0 ? '+' : '') + Math.round(v), oninput: v => { st[k] = k === 'a' ? v : v / 100; st.busy = true; update(); }, onchange: () => { st.busy = false; render(); } });
    const re = () => { st.busy = false; d.set(val(), k === 'a' ? { min: -45, max: 45, def: 0, step: .1 } : { min: -60, max: 60, def: 0, step: 1 }); d.querySelector('.dname').textContent = nm[k]; };
    const tabs = seg([{ id: 'a', label: 'Redresser' }, { id: 'ph', label: 'Horizontal' }, { id: 'pv', label: 'Vertical' }], k, v => { k = v; re(); });
    const rs = RATIOS.map(([n, r]) => { const b = pill(n, () => { setRatio(r); rs.forEach(q => q.setAttribute('aria-pressed', String(q === b))); }, { on: r === 0 }); return b; });
    const turn = () => { st.q = (st.q + 3) % 4; const o = rc; rc = { x: o.y, y: 1 - o.x - o.w, w: o.h, h: o.w }; if (ratio > 0) { update(); setRatio(ratio); } else update(); };
    el.append(d, h('.row.center', {}, tabs), rail([h('button.pill', { type: 'button', 'aria-label': 'Pivoter de 90°', onclick: turn }, ''), ...rs], 'pills'), h('.row.center', {}, round('Pivoter', 'ph:arrow-counter-clockwise', turn), round('Miroir H', 'ph:flip-horizontal', () => { st.fx = !st.fx; update(); }), round('Miroir V', 'ph:flip-vertical', () => { st.fy = !st.fy; update(); }), round('Remettre', 'ph:arrow-u-up-left', () => { Object.assign(st, { q: 0, a: 0, fx: false, fy: false, ph: 0, pv: 0 }); rc = { x: 0, y: 0, w: 1, h: 1 }; ratio = 0; rs.forEach((q, i) => q.setAttribute('aria-pressed', String(!i))); re(); update(); })));
    el.querySelector('.pills').firstChild.remove();
  }, apply() {
    const nochange = !st.q && !st.a && !st.fx && !st.fy && !st.ph && !st.pv && rc.w > .999 && rc.h > .999; if (nochange) return;
    const l = ed.doc.layers.find(x => x.id === l0.id), W = Math.max(1, Math.round(rc.w * mx.fw / Math.max(1, 1))), H = Math.max(1, Math.round(rc.h * mx.fh)), lim = Math.min(1, MAX_SIDE * 1.4 / Math.max(W, H));
    const u = { ma: mx.m, rc: [rc.x, rc.y, rc.w, rc.h] }, c = copy(run(src, [{ key: 'crop', fs: FS, u }], W * lim, H * lim)); c._opaque = src._opaque;
    l.bmp = addBitmap(c, src._opaque);
    if (l.mask) { const m = bmp(l.mask), k = Math.min(1, 1600 / Math.max(W, H)); l.mask = addBitmap(copy(run(m, [{ key: 'crop', fs: FS, u }], W * k, H * k))); }
    if (l.slot) return;
    const s = l0.w / src.width, sy = l0.h / src.height;
    if (whole && Math.abs(doc0.w - l0.w) < 2 && Math.abs(doc0.h - l0.h) < 2) {
      const ox = rc.x * mx.fw * s, oy = rc.y * mx.fh * s; ed.doc.w = Math.round(W * s); ed.doc.h = Math.round(H * s);
      const same = !(st.q % 2); l.x = ed.doc.w / 2; l.y = ed.doc.h / 2; l.w = ed.doc.w; l.h = ed.doc.h;
      for (const o of ed.doc.layers) if (o !== l && same) { o.x -= ox; o.y -= oy; } else if (o !== l) { o.x = o.x / doc0.w * ed.doc.w; o.y = o.y / doc0.h * ed.doc.h; }
      ed.view.auto = true;
    } else {
      const dx = (rc.x + rc.w / 2 - .5) * mx.fw * s, dy = (rc.y + rc.h / 2 - .5) * mx.fh * sy, a = l.rot * Math.PI / 180; l.w = W * s; l.h = H * sy; l.x += dx * Math.cos(a) - dy * Math.sin(a); l.y += dx * Math.sin(a) + dy * Math.cos(a);
    }
  }, done(ok) { import('../stage.js').then(s => ok && s.fit()); } });
} });

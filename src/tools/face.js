// Portrait et cheveux : repères du visage calculés sur l'appareil.
import { def, startTool, refresh, openTool } from '../editor.js';
import { ed, bmp, addBitmap, mkCanvas, proxy, clamp } from '../state.js';
import { h, round, rail, dial, colors, toast, pill, reveal } from '../ui.js';
import { run, copy, HEAD } from '../gl.js';
import { bmpM } from '../render.js';
import { render, setMoving } from '../stage.js';
import { meshWarp } from './brush.js';
import * as ai from '../ai.js';

const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const LIPO = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185], LIPI = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
const EYEL = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], EYER = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
const BROWL = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], BROWR = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276], CHEEK = [[50, 205], [280, 425]];
const CERNES = [[25, 110, 24, 23, 22, 26, 112, 233, 232, 231, 230, 229, 228, 31], [255, 339, 254, 253, 252, 256, 341, 453, 452, 451, 450, 449, 448, 261]], RIDES = [[54, 103, 67, 109, 10, 338, 297, 332, 284, 300, 293, 334, 296, 336, 9, 107, 66, 105, 63, 70], [129, 203, 206, 216, 212, 57, 186, 92, 165, 98], [358, 423, 426, 436, 432, 287, 410, 322, 391, 327]], IRIS = [[468, 469, 471], [473, 474, 476]];
const FS = HEAD + `uniform sampler2D m1,m2,m3; uniform float dark,wr,iris; uniform vec3 ic; uniform float sk,tone,eye,teeth,lip,blush,brow,liner; uniform vec3 lc,bc;
vec3 sl(vec3 b,vec3 s){ return mix(b-(1.-2.*s)*b*(1.-b),b+(2.*s-1.)*(sqrt(b)-b),step(.5,s)); }
void main(){ vec4 s=T(v); vec4 A=texture(m1,v),B=texture(m2,v),C=texture(m3,v); vec3 c=s.rgb;
 float lisse=max(wr*C.g,dark*C.r*.7); if(lisse>.004){ vec3 q=vec3(0.),hb=vec3(0.); float W=0.; for(int i=0;i<72;i++){ float R=sqrt(float(i)/72.),t=float(i)*2.39996; vec3 k=T(v+vec2(cos(t),sin(t))*R*17.*U/r).rgb; vec3 d=k-c; float w=exp(-dot(d,d)*26.); q+=k*w; W+=w; if(i<9) hb+=T(v+vec2(cos(t),sin(t))*R*5.*U/r).rgb/9.; } q/=W; q=mix(q,max(q,c),.35); c=mix(c,q+(c-hb)*.22,lisse*.92); }
 if(dark*C.r>.004){ float l0=lum(c); c=mix(c,(c+(1.-l0)*vec3(.17,.135,.105))*vec3(1.02,1.,.965),dark*C.r); }
 if(sk*A.r>.004){ vec3 q=vec3(0.); float W=0.; for(int i=0;i<56;i++){ float R=sqrt(float(i)/56.),t=float(i)*2.39996; vec3 k=T(v+vec2(cos(t),sin(t))*R*11.*U/r).rgb; vec3 d=k-c; float w=exp(-dot(d,d)*90.); q+=k*w; W+=w; } q/=W; float f=(h1(v*r)-.5)*.012; c=mix(c,q+f,sk*.88*A.r); }
 float g=lum(c); c=mix(c,mix(c,vec3(1.,.93,.88),.0)+(.10*tone)*A.r*(1.-g)*vec3(1.05,1.,.97),step(.001,abs(tone)));
 c=mix(c,sl(c,bc),blush*B.b*.75);
 g=lum(c); vec3 L=lc*(.42+g*1.15); c=mix(c,mix(sl(c,lc),L,.55),lip*A.g*.9);
 c=mix(c,vec3(lum(c))*vec3(1.,.995,.97)*1.16+.05,teeth*A.b*.85);
 vec3 e=(c-.5)*1.35+.56; e=mix(vec3(lum(e)),e,1.25); c=mix(c,clamp(e,0.,1.),eye*B.r);
 if(iris*C.b>.004){ float l=lum(s.rgb); vec3 k=ic*(.22+l*1.75); k=mix(k,vec3(1.),smoothstep(.72,.95,l)); c=mix(c,k,iris*C.b*B.r*smoothstep(.05,.17,l)*.9); }
 c=mix(c,c*c*.75,brow*B.g*.8);
 o=vec4(clamp(c,0.,1.)*s.a,s.a); }`;
function masks(F, w, H) {
  const k = Math.min(1, 1024 / Math.max(w, H)), W = Math.round(w * k), h2 = Math.round(H * k);
  const layer = draw => { const c = mkCanvas(W, h2), x = c.getContext('2d'); F.forEach(f => { const p = i => [f[i].x * W, f[i].y * h2], size = Math.hypot(p(234)[0] - p(454)[0], p(234)[1] - p(454)[1]) || 10; const poly = (ids, blur = 0, op = 'source-over', a = 1) => { x.save(); x.globalCompositeOperation = op; x.globalAlpha = a; if (blur) { x.shadowColor = '#000'; x.shadowBlur = blur * size; x.shadowOffsetX = W * 3; x.translate(-W * 3, 0); } x.beginPath(); ids.forEach((i, j) => { const q = p(i); j ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); x.fill(); x.restore(); }; draw(poly, p, size, x); }); return x.getImageData(0, 0, W, h2).data; };
  const skin = layer(P => { P(OVAL, .06); P(EYEL, .045, 'destination-out'); P(EYEL, .02, 'destination-out'); P(EYER, .045, 'destination-out'); P(EYER, .02, 'destination-out'); P(BROWL, .03, 'destination-out'); P(BROWR, .03, 'destination-out'); P(LIPO, .03, 'destination-out'); });
  const lips = layer(P => { P(LIPO, .016); P(LIPI, .01, 'destination-out'); }), teeth = layer(P => P(LIPI, .012)), eyes = layer(P => { P(EYEL, .012); P(EYER, .012); }), brows = layer(P => { P(BROWL, .02); P(BROWR, .02); });
  const blush = layer((P, p, s, x) => CHEEK.forEach(([a, b]) => { const q = p(a), z = p(b), cx = (q[0] + z[0]) / 2, cy = (q[1] + z[1]) / 2, g = x.createRadialGradient(cx, cy, 0, cx, cy, s * .2); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(cx - s, cy - s, s * 2, s * 2); }));
  const pack = (a, b, c) => { const o = mkCanvas(W, h2), im = new ImageData(W, h2); for (let i = 0; i < W * h2; i++) { im.data[i * 4] = a[i * 4 + 3]; im.data[i * 4 + 1] = b[i * 4 + 3]; im.data[i * 4 + 2] = c[i * 4 + 3]; im.data[i * 4 + 3] = 255; } o.getContext('2d').putImageData(im, 0, 0); return o; };
  const cernes = layer(P => CERNES.forEach(c => P(c, .03))), rides = layer((P, p, s, x) => { RIDES.forEach(c => P(c, .05)); for (const i of [35, 265]) { const q = p(i), g = x.createRadialGradient(q[0], q[1], 0, q[0], q[1], s * .1); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(q[0] - s, q[1] - s, s * 2, s * 2); } P(BROWL, .02, 'destination-out'); P(BROWR, .02, 'destination-out'); P(LIPO, .02, 'destination-out'); P(EYEL, .02, 'destination-out'); P(EYER, .02, 'destination-out'); });
  const iris = layer((P, p, s, x) => IRIS.forEach(([c, a, b]) => { const q = p(c), u = p(a), z = p(b), r = Math.hypot(u[0] - z[0], u[1] - z[1]) / 2 * 1.04, g = x.createRadialGradient(q[0], q[1], r * .75, q[0], q[1], r * 1.08); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(q[0] - r * 2, q[1] - r * 2, r * 4, r * 4); }));
  return { m1: pack(skin, lips, teeth), m2: pack(eyes, brows, blush), m3: pack(cernes, rides, iris) };
}
/** Champ de déplacement : yeux, nez, mâchoire, sourire. */
function shapeField(F, st, A) {
  const gw = A > 1 ? 200 : Math.round(200 * A), gh = A > 1 ? Math.round(200 / A) : 200, f = new Float32Array(gw * gh * 2);
  for (const L of F) {
    const P = i => ({ x: L[i].x, y: L[i].y / A }), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), size = dist(P(234), P(454)), ops = [];
    if (st.eyes) for (const [a, b] of [[33, 133], [362, 263]]) { const c = mid(P(a), P(b)), r = dist(P(a), P(b)); ops.push({ c, r: r * 1.15, s: -.32 * st.eyes }); }
    if (st.nose) { const c = P(4), r = dist(P(129), P(358)); ops.push({ c, r: r * 1.05, sx: .35 * st.nose, ax: P(168) }); }
    if (st.slim) { const c = P(1); for (const i of [172, 397, 58, 288, 136, 365]) { const q = P(i), d = { x: c.x - q.x, y: (c.y - q.y) * .3 }, n = Math.hypot(d.x, d.y) || 1; ops.push({ c: q, r: size * .42, dx: d.x / n * size * .045 * st.slim, dy: d.y / n * size * .045 * st.slim }); } }
    if (st.smile) for (const [i, s] of [[61, -1], [291, 1]]) ops.push({ c: P(i), r: size * .2, dx: s * (P(291).x - P(61).x) * .04 * st.smile, dy: -size * .05 * st.smile });
    if (st.lipsz) ops.push({ c: mid(P(13), P(14)), r: dist(P(61), P(291)) * .8, s: -.22 * st.lipsz });
    for (const o of ops) for (let j = Math.max(0, Math.floor((o.c.y - o.r) * A * (gh - 1))); j <= Math.min(gh - 1, (o.c.y + o.r) * A * (gh - 1) + 1); j++) for (let i = Math.max(0, Math.floor((o.c.x - o.r) * (gw - 1))); i <= Math.min(gw - 1, (o.c.x + o.r) * (gw - 1) + 1); i++) {
      const x = i / (gw - 1), y = j / (gh - 1) / A, dx = x - o.c.x, dy = y - o.c.y, d = Math.hypot(dx, dy) / o.r; if (d >= 1) continue; const w = (1 - d * d) ** 2, n = (j * gw + i) * 2;
      if (o.s) { f[n] += dx * o.s * w; f[n + 1] += dy * o.s * w * A; } else if (o.sx) f[n] += dx * o.sx * w; else { f[n] -= o.dx * w; f[n + 1] -= o.dy * w * A; }
    }
  }
  return { f, gw, gh };
}
const CTL = [['sk', 'Peau lisse', 'ph:drop', 0], ['dark', 'Cernes', 'ph:moon', 0], ['wr', 'Rides', 'ph:waves', 0], ['tone', 'Teint', 'ph:sun', 1], ['eye', 'Éclat des yeux', 'ph:eye', 0], ['iris', 'Couleur des yeux', 'ph:eyedropper', 0], ['teeth', 'Dents', 'ph:tooth', 0], ['lip', 'Rouge à lèvres', 'ph:smiley', 0], ['blush', 'Blush', 'ph:circle-half', 0], ['brow', 'Sourcils', 'ph:wave-sine', 0], ['eyes', 'Taille des yeux', 'ph:arrows-out-simple', 1], ['slim', 'Mâchoire', 'ph:user', 1], ['nose', 'Nez', 'ph:triangle', 1], ['lipsz', 'Volume des lèvres', 'ph:arrows-out-line-vertical', 1], ['smile', 'Sourire', 'ph:smiley-wink', 1]];
const IRISC = ['#3f7fd0', '#6fb3c9', '#4f8f4a', '#8a9a3e', '#8a5a2b', '#c98a2e', '#7d8894', '#7a4fc0'];
const LIPS = ['#c4122f', '#8e1230', '#e0476b', '#ff6f61', '#b5535a', '#7a2f3a', '#d98a8a', '#3a1420'];
/** Maquillages prêts à poser : lèvres, joues, sourcils et peau. */
const MAQ = [['Naturel', { sk: .3, tone: .15, lip: .3, lc: '#b5535a', blush: .25, bc: '#e8707a', brow: .2, eye: .2 }], ['Rouge', { sk: .35, tone: .1, lip: .85, lc: '#c4122f', blush: .2, bc: '#e8707a', brow: .4, eye: .3 }], ['Pêche', { sk: .35, tone: .25, lip: .55, lc: '#ff6f61', blush: .5, bc: '#f08a6a', brow: .2, eye: .25 }], ['Soirée', { sk: .45, tone: .1, lip: .8, lc: '#8e1230', blush: .45, bc: '#c95b7b', brow: .55, eye: .45 }], ['Rose', { sk: .4, tone: .25, lip: .65, lc: '#e0476b', blush: .55, bc: '#e8707a', brow: .2, eye: .3 }], ['Nude', { sk: .45, tone: .15, lip: .5, lc: '#d98a8a', blush: .2, bc: '#f08a6a', brow: .3, eye: .2 }], ['Gothique', { sk: .4, tone: .35, lip: .95, lc: '#3a1420', blush: 0, brow: .7, eye: .2 }], ['Pop', { sk: .35, tone: .2, lip: .8, lc: '#ff2e9a', blush: .6, bc: '#ff6fae', brow: .3, eye: .5, iris: .5, ic: '#6fb3c9' }]];
def({ id: 'portrait', label: 'Retouche', icon: 'ph:smiley', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp); let F; try { F = await ai.faces(src); } catch (e) { console.error(e); return toast('Le module visage n’a pas pu démarrer : ' + e.message); }
  if (!F.length) { toast('Aucun visage trouvé : tu peux retoucher à la main.'); return openTool('heal'); }
  const small = proxy(l0.bmp), st = Object.fromEntries(CTL.map(c => [c[0], 0])), A = src.width / src.height; st.lc = LIPS[0]; st.bc = '#e8707a'; st.ic = IRISC[0]; let out = null, cmpOn = false; const init = { ...st }, ST = F.map(() => ({ ...st })), caches = [new Map(), new Map()]; let qui = -1;
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  // Chaque visage garde ses réglages ; ceux qui ont les mêmes sont traités ensemble.
  const forme = s => s.eyes || s.slim || s.nose || s.smile || s.lipsz, agit = s => CTL.some(([k]) => s[k]), range = () => { for (const i of qui < 0 ? ST.keys() : [qui]) ST[i] = { ...st }; };
  const groupes = () => { const m = new Map(); ST.forEach((s, i) => { if (agit(s)) { const k = JSON.stringify(s); m.set(k, [...(m.get(k) || []), i]); } }); return [...m.values()]; };
  const go = im => { const M = caches[im === src ? 1 : 0]; let c = im; for (const g of groupes()) { const s = ST[g[0]], G = g.map(i => F[i]), id = g.join(); if (!M.has(id)) { if (M.size > 8) M.clear(); M.set(id, masks(G, im.width, im.height)); } const u = { ...M.get(id), lc: rgb(s.lc), bc: rgb(s.bc), ic: rgb(s.ic) }; CTL.forEach(([k]) => u[k] = s[k]); c = copy(run(c, [{ key: 'face', fs: FS, u }])); }
    // Les masques suivent les traits d'origine : les déformations passent donc en dernier.
    return deforme(c); };
  const deforme = c => { for (const g of groupes()) { const s = ST[g[0]]; if (!forme(s)) continue; const q = shapeField(g.map(i => F[i]), s, A); c = copy(meshWarp(c, q.f, q.gw, q.gh)); } return c; };
  let raf; const upd = () => { cancelAnimationFrame(raf); range(); raf = requestAnimationFrame(() => { out = go(small); render(); }); };
  // L'aperçu remplace l'image du calque le temps de l'outil.
  const L = () => ed.doc.layers.find(x => x.id === l0.id);
  startTool({ title: F.length > 1 ? `Retouche · ${F.length} visages` : 'Retouche', onCompare: v => { cmpOn = v; }, stage: { paint(x) { if (!out || cmpOn) return; const m = bmpM(L()); x.save(); x.transform(m.a, m.b, m.c, m.d, m.e, m.f); x.drawImage(out, 0, 0, src.width, src.height); x.restore(); } },
    body(el) {
      const qv = F.length > 1 && rail([-1, ...F.keys()].map(i => { const c = mkCanvas(92, 92), x = c.getContext('2d'); if (i < 0) { const k = Math.max(92 / small.width, 92 / small.height); x.drawImage(small, 46 - small.width * k / 2, 46 - small.height * k / 2, small.width * k, small.height * k); } else { const X = F[i].map(p => p.x * small.width), Y = F[i].map(p => p.y * small.height), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(Math.max(...X) - x0, Math.max(...Y) - y0) * 1.35, cx = (Math.max(...X) + x0) / 2, cy = (Math.max(...Y) + y0) / 2; x.drawImage(small, cx - w / 2, cy - w / 2, w, w, 0, 0, 92, 92); } const n = i < 0 ? 'Tous' : 'Visage ' + (i + 1); return h('button.card.vis', { type: 'button', class: i < 0 ? 'on' : '', 'aria-label': n, 'aria-pressed': String(i < 0), onclick: e => vise(i, e.currentTarget) }, c, h('span.lb', {}, n)); }), 'cards');
      const vise = (i, el) => { qui = i; Object.assign(st, i < 0 ? (ST.every(s => JSON.stringify(s) === JSON.stringify(ST[0])) ? ST[0] : init) : ST[i]); [...qv.children].forEach(c => { c.classList.toggle('on', c === el); c.setAttribute('aria-pressed', String(c === el)); }); reveal(el); b.forEach(([c, e]) => e.classList.toggle('set', !!st[c[0]])); pick(cur); };
      let cur = CTL[0]; const extra = h('.pzone'), d = dial({ label: cur[1], min: 0, max: 100, value: 0, oninput: v => { st[cur[0]] = v / 100; b.find(q => q[0] === cur)[1].classList.toggle('set', !!v); upd(); } });
      const b = CTL.map(c => [c, round(c[1], c[2], () => pick(c))]);
      const pick = c => { cur = c; d.set(st[c[0]] * 100, { min: c[3] ? -100 : 0, max: 100, def: 0 }); d.querySelector('.dname').textContent = c[1]; b.forEach(([q, e]) => { e.classList.toggle('on', q === c); if (q === c) reveal(e); }); extra.replaceChildren(...(c[0] === 'lip' ? [colors(st.lc, v => { st.lc = v; if (!st.lip) { st.lip = .6; d.set(60); } upd(); }, { auto: LIPS })] : c[0] === 'iris' ? [colors(st.ic, v => { st.ic = v; if (!st.iris) { st.iris = .75; d.set(75); } upd(); }, { auto: IRISC })] : c[0] === 'blush' ? [colors(st.bc, v => { st.bc = v; if (!st.blush) { st.blush = .5; d.set(50); } upd(); }, { auto: ['#e8707a', '#f08a6a', '#c95b7b'] })] : [])); };
      const au = round('Auto', 'ph:magic-wand', () => { Object.assign(st, { sk: .45, tone: .25, eye: .35, teeth: .35 }); b.forEach(([c, e]) => e.classList.toggle('set', !!st[c[0]])); d.set(st[cur[0]] * 100); upd(); });
      el.append(qv || '', d, extra, rail([au, round('Maquillages', 'ph:mask-happy', () => { extra.replaceChildren(h('.row.center.wrap', {}, [['Aucun', { sk: 0, tone: 0, lip: 0, blush: 0, brow: 0, eye: 0, iris: 0 }], ...MAQ].map(([n, o]) => pill(n, () => { Object.assign(st, { sk: 0, tone: 0, lip: 0, blush: 0, brow: 0, eye: 0, iris: 0 }, o); b.forEach(([c, e]) => e.classList.toggle('set', !!st[c[0]])); d.set(st[cur[0]] * 100); upd(); }))), h('p.hint', {}, 'Chaque réglage reste modifiable ensuite.')); }), round('Boutons', 'ph:bandaids', () => openTool('heal')), ...b.map(q => q[1]), round('Cheveux', 'ph:hair-dryer', () => openTool('hair'))], 'opts')); pick(CTL[0]);
    }, apply() { if (!ST.some(agit)) return; const l = L(), c = go(src); c._opaque = src._opaque; l.bmp = addBitmap(c, src._opaque); if (l.mask && ST.some(forme)) l.mask = addBitmap(deforme(bmp(l.mask))); } });
} });

/* ---------- cheveux ---------- */
const HAIR = HEAD + `uniform sampler2D m1; uniform vec3 hc,hd; uniform float mixk,li,grad; void main(){ vec4 s=T(v); vec3 c=un(s); float m=texture(m1,v).a; m=smoothstep(.12,.8,m)*mixk; float g=lum(c); vec3 col=mix(hc,hd,grad*smoothstep(.15,.75,v.y)); float l=clamp(pow(g,mix(1.,.55,max(li,0.)))*(1.+li*.55),0.,1.); float cl=lum(col); vec3 k=l<.5?col*l*2.*mix(1.,.5/max(cl,.12),.35):mix(col*mix(1.,.5/max(cl,.12),.35),vec3(1.),(l-.5)*1.5); k=clamp(k,0.,1.); o=vec4(mix(c,k,m)*s.a,s.a); }`;
const HC = ['#5a3420', '#8c4a25', '#c98a3f', '#e9d3a3', '#15131a', '#a3202c', '#ff6a3d', '#ff4fa3', '#8a3ff2', '#2b5bff', '#13b7c0', '#3fbf5a', '#cfd3da'];
def({ id: 'hair', label: 'Cheveux', icon: 'ph:hair-dryer', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp); let m; try { m = await ai.segment(src, 1); } catch (e) { console.error(e); return toast('Le module cheveux n’a pas pu démarrer : ' + e.message); }
  if (m._cover < .004) return toast('Pas de cheveux repérés sur cette photo.');
  const small = proxy(l0.bmp), st = { hc: HC[5], hd: HC[7], mixk: .75, li: 0, grad: 0 }; let out, cmpOn = false; const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), go = im => copy(run(im, [{ key: 'hair', fs: HAIR, u: { m1: m, hc: rgb(st.hc), hd: rgb(st.hd), mixk: st.mixk, li: st.li, grad: st.grad } }])), L = () => ed.doc.layers.find(x => x.id === l0.id), upd = () => { out = go(small); render(); };
  startTool({ title: 'Couleur de cheveux', onCompare: v => { cmpOn = v; }, stage: { paint(x) { if (!out || cmpOn) return; const q = bmpM(L()); x.save(); x.transform(q.a, q.b, q.c, q.d, q.e, q.f); x.drawImage(out, 0, 0, src.width, src.height); x.restore(); } }, body(el) {
    const tip = h('.pzone', { hidden: true }, h('p.hint', {}, 'Couleur des pointes'), colors(st.hd, v => { st.hd = v; upd(); }, { auto: HC }));
    el.append(h('.dials', {}, dial({ label: 'Intensité', min: 0, max: 100, def: 75, value: 75, unit: ' %', oninput: v => { st.mixk = v / 100; upd(); } }), dial({ label: 'Clarté', value: 0, oninput: v => { st.li = v / 100; upd(); } })), colors(st.hc, v => { st.hc = v; upd(); }, { auto: HC }), h('.row.center', {}, pill('Dégradé vers les pointes', e => { st.grad = st.grad ? 0 : 1; e.currentTarget.setAttribute('aria-pressed', String(!!st.grad)); tip.hidden = !st.grad; upd(); }, { on: false })), tip); upd();
  }, apply() { const l = L(), c = go(src); c._opaque = src._opaque; l.bmp = addBitmap(c, src._opaque); } });
} });

// Fond vert : une couleur devient transparente et son reflet est retiré du sujet.
import { def, startTool, refresh } from '../editor.js';
import { ed, bmp, addBitmap, bitmaps, mkCanvas, proxy } from '../state.js';
import { h, dial, colors, toast } from '../ui.js';
import { run, copy, HEAD } from '../gl.js';
import { bmpM } from '../render.js';

// La distance se mesure sur la teinte (Cb, Cr) : ombres et plis du tissu partent avec le fond.
const COM = HEAD + `uniform vec3 k; uniform float tol,dou,ref; vec2 cc(vec3 c){ return vec2(-.1687*c.r-.3313*c.g+.5*c.b,.5*c.r-.4187*c.g-.0813*c.b); }
float al(vec3 c){ vec2 a=cc(c),b=cc(k); float n=length(b),d=n>.06?distance(a,b):distance(c,k); return smoothstep(tol,tol+dou+.004,d); }`;
const MASQUE = COM + `void main(){ vec4 s=T(v); vec2 e=1./r; float a=al(un(s))*.4; a+=(al(un(T(v+vec2(e.x,0.))))+al(un(T(v-vec2(e.x,0.))))+al(un(T(v+vec2(0.,e.y))))+al(un(T(v-vec2(0.,e.y)))))*.15; o=vec4(0.,0.,0.,a*s.a); }`;
const REFLET = COM + `void main(){ vec4 s=T(v); vec3 c=un(s); float g=lum(c); if(k.g>=k.r&&k.g>=k.b) c.g=mix(c.g,min(c.g,max(c.r,c.b)),ref); else if(k.b>=k.r) c.b=mix(c.b,min(c.b,max(c.r,c.g)),ref); else c.r=mix(c.r,min(c.r,max(c.g,c.b)),ref); c+=(g-lum(c))*.6*ref; o=vec4(clamp(c,0.,1.)*s.a,s.a); }`;
const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
/** Couleur vive la plus présente au bord de l'image. */
export function devine(im) {
  const c = mkCanvas(64, 64), x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, m = new Map();
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { if (i > 5 && i < 58 && j > 5) continue; const p = (j * 64 + i) * 4, q = [d[p], d[p + 1], d[p + 2]], s = Math.max(...q) - Math.min(...q); if (d[p + 3] < 200 || s < 50) continue; const k = q.map(v => v >> 5).join(), e = m.get(k) || [0, 0, 0, 0]; e[0]++; q.forEach((v, z) => { e[z + 1] += v; }); m.set(k, e); }
  const e = [...m.values()].sort((a, b) => b[0] - a[0])[0]; return e && e[0] > 60 ? hex([1, 2, 3].map(i => e[i] / e[0])) : null;
}
def({ id: 'fondvert', label: 'Fond vert', icon: 'ph:eyedropper', needs: 'image', open(l0) {
  const src = bmp(l0.bmp), petit = proxy(l0.bmp), L = () => ed.doc.layers.find(l => l.id === l0.id), avant = l0.mask, trouve = devine(petit), st = { k: trouve || '#00b140', tol: .12, dou: .1, ref: .8 }; let vus = [], raf;
  const u = () => ({ k: rgb(st.k), tol: st.tol, dou: st.dou, ref: st.ref }), masque = im => { const m = copy(run(im, [{ key: 'fv-m', fs: MASQUE, u: u() }])); if (avant) { const x = m.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(bmp(avant), 0, 0, m.width, m.height); } return m; }, net = im => copy(run(im, [{ key: 'fv-r', fs: REFLET, u: u() }]));
  const jette = () => { cancelAnimationFrame(raf); vus.forEach(i => bitmaps.delete(i)); vus = []; }, pose = im => { const l = L(); if (!l) return; jette(); l.mask = addBitmap(masque(im)); l.bmp = addBitmap(net(im), src._opaque); if (im !== src) vus = [l.mask, l.bmp]; }, maj = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { pose(petit); refresh(); }); };
  let coul; startTool({ title: 'Fond vert', stage: { lockSel: true, tap(p) {
    const q = bmpM({ ...L(), bmp: l0.bmp }).inverse().transformPoint(new DOMPoint(p.x, p.y)), X = Math.floor(q.x * petit.width / src.width), Y = Math.floor(q.y * petit.height / src.height); if (X < 0 || Y < 0 || X >= petit.width || Y >= petit.height) return;
    const c = mkCanvas(5, 5), x = c.getContext('2d'); x.drawImage(petit, X - 2, Y - 2, 5, 5, 0, 0, 5, 5); const d = x.getImageData(0, 0, 5, 5).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < 100; i += 4) if (d[i + 3] > 128) { n++; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } if (!n) return; st.k = hex(s.map(v => v / n)); choix(); maj();
  } }, body(el) {
    const z = h('.pzone'); coul = z; const D = (label, k, max, def) => dial({ label, min: 0, max: 100, def, value: Math.round(st[k] / max * 100), oninput: v => { st[k] = v / 100 * max; maj(); } });
    el.append(h('p.hint', {}, trouve ? 'Fond repéré. Touche la photo pour viser une autre couleur.' : 'Touche le fond sur la photo pour choisir sa couleur.'), h('.dials', {}, D('Tolérance', 'tol', .4, 30), D('Bord doux', 'dou', .4, 25), D('Anti-reflet', 'ref', 1, 80)), z); choix(); if (trouve) maj();
  }, cancel: jette, apply() { if (L().mask !== avant) pose(src); if (L().base && ed.doc.bg.type === 'none') toast('Fond transparent : choisis-en un autre avec Fond.'); } });
  function choix() { coul?.replaceChildren(colors(st.k, c => { st.k = c; maj(); }, { auto: ['#00b140', '#0047bb'] })); }
} });

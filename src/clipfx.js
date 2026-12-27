// Traitements d'une image de vidéo : fond vert, fond derrière une personne, visages floutés, effets animés.
import { mkCanvas, clamp } from './state.js';
import { run, fxPasses, HEAD } from './gl.js';
import { FX } from './effects.js';
import * as ai from './ai.js';

const T = (id, n, fs) => ({ id, n, fs });
/** Effets qui évoluent dans le temps ; k : intensité, t : secondes. */
export const ANIMFX = [
  T('v-vhs', 'VHS', 'float y=floor(v.y*240.),n=h1(vec2(y,floor(t*24.))),b=smoothstep(.985,1.,sin(v.y*3.+t*1.7)); vec2 q=v+vec2((n-.5)*.004*k+b*.03*k*(n-.3),0.); float e=.0035*k; vec3 c=vec3(T(q+vec2(e,0.)).r,T(q).g,T(q-vec2(e*1.4,0.)).b); c=mix(c,vec3(lum(c)),.18*k); c+=(h1(v*r+t*61.)-.5)*.13*k; c*=1.-.13*k*step(.5,fract(v.y*r.y/3.)); c=c*(1.-.06*k)+vec3(.05,.03,.07)*k;'),
  T('v-glitch', 'Glitch', 'float s=floor(t*11.),on=step(.55,h1(vec2(s,3.))),y=floor(v.y*(6.+h1(vec2(s,1.))*22.)),j=(h1(vec2(y,s))-.5); vec2 q=v+vec2(step(.62,h1(vec2(y,s+9.)))*j*.17*k*on,0.); float e=.013*k*on+.0015*k; vec3 c=vec3(T(q+vec2(e,0.)).r,T(q).g,T(q-vec2(e,0.)).b);'),
  T('v-film', 'Vieux film', 'float s=floor(t*18.); vec2 q=v+(h2(vec2(s,2.))-.5)*.006*k; vec3 c=T(q).rgb; float l=lum(c); c=mix(c,l*vec3(1.08,.95,.74)+.02,.85*k); c+=(h1(floor(v*r/max(1.,U*1.4))+s*7.)-.5)*.2*k; float x=h1(vec2(s,5.)); c+=.35*k*smoothstep(.0016,0.,abs(v.x-x))*step(.6,h1(vec2(s,8.))); float d=length((v-.5)*1.4); c*=1.-.65*k*smoothstep(.45,1.1,d); c*=1.+(h1(vec2(s,4.))-.5)*.16*k;'),
  T('v-grain', 'Grain', 'vec3 c=T(v).rgb; float g=h1(floor(v*r/max(1.,U*.8))+floor(t*24.)*13.)-.5; c+=g*.36*k*(1.-abs(lum(c)-.45));'),
  T('v-zoom', 'Pulsation', 'float p=pow(abs(sin(t*3.1416)),8.); vec2 d=v-.5; vec3 c=vec3(0.); for(int i=0;i<9;i++) c+=T(.5+d*(1.-p*.13*k*(.4+float(i)*.09))).rgb; c/=9.;'),
  T('v-secousse', 'Secousse', 'vec2 o1=vec2(ns(vec2(t*9.,1.)),ns(vec2(t*9.,7.)))-.5; vec2 q=.5+(v-.5)*(1.-.07*k)+o1*.055*k; vec3 c=T(q).rgb;'),
  T('v-rgb', 'Décalage', 'float a=t*2.; vec2 e=vec2(cos(a),sin(a))*.012*k; vec3 c=vec3(T(v+e).r,T(v).g,T(v-e).b);'),
  T('v-neon', 'Arc-en-ciel', 'vec3 c=T(v).rgb; vec3 h=hsv(c); h.x=fract(h.x+t*.18+v.y*.25*k); h.y=clamp(h.y*(1.+.5*k)+.12*k,0.,1.); c=mix(c,rgb(h),k);'),
  T('v-pluie', 'Neige', 'vec3 c=T(v).rgb; float a=0.; for(int i=0;i<4;i++){ float z=9.+float(i)*7.; vec2 q=v*vec2(z*r.x/r.y,z)+vec2(sin(t*.6+float(i)*2.)*.7,-t*(1.5+float(i)*.5)); vec2 g=floor(q),f=fract(q)-.5-(h2(g+float(i)*17.)-.5)*.6; a+=smoothstep(.13,.02,length(f))*step(.62,h1(g+float(i)*31.))*(1.-float(i)*.17); } c=mix(c,vec3(1.),clamp(a,0.,1.)*k*.9);'),
];
const STATIQUES = ['comic', 'neon', 'sketch', 'half', 'water', 'prism', 'mosaic', 'oil', 'therm', 'kaleido'];
export const EFFETS = () => [...ANIMFX, ...STATIQUES.map(id => FX.find(f => f.id === id)).filter(Boolean)];
const vert = `uniform vec3 k; uniform float tol,dou; vec2 cc(vec3 c){ return vec2(-.1687*c.r-.3313*c.g+.5*c.b,.5*c.r-.4187*c.g-.0813*c.b); } float al(vec3 c){ return smoothstep(tol,tol+dou+.004,distance(cc(c),cc(k))); }
void main(){ vec4 s=T(v); vec2 e=1.2/r; float a=al(un(s))*.4+(al(T(v+vec2(e.x,0.)).rgb)+al(T(v-vec2(e.x,0.)).rgb)+al(T(v+vec2(0.,e.y)).rgb)+al(T(v-vec2(0.,e.y)).rgb))*.15; vec3 c=un(s); float g=lum(c); if(k.g>=k.r&&k.g>=k.b) c.g=min(c.g,max(c.r,c.b)); else if(k.b>=k.r) c.b=min(c.b,max(c.r,c.g)); else c.r=min(c.r,max(c.g,c.b)); c+=(g-lum(c))*.5; a*=s.a; o=vec4(clamp(c,0.,1.)*a,a); }`;
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
export const aTraiter = c => !!(c.vert || c.fond || c.visages || c.effet);
/** Charge les modèles utiles avant de lire ou d'exporter. */
export async function pretTraits(L) { if (L.some(c => c.fond)) await ai.pretPersonne(); if (L.some(c => c.visages)) await ai.pretVisages(); }

const fondsFlous = (g, im, W, H) => { const k = 34 / Math.max(W, H), p = mkCanvas(Math.max(3, W * k), Math.max(3, H * k)); p.getContext('2d').drawImage(im, 0, 0, p.width, p.height); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, W, H); };
function poseFond(g, f, W, H, im, medias) {
  if (f.mode === 'flou') fondsFlous(g, im, W, H); else if (f.mode === 'image' && medias.get(f.m)?.img) { const i = medias.get(f.m).img, k = Math.max(W / i.width, H / i.height); g.drawImage(i, (W - i.width * k) / 2, (H - i.height * k) / 2, i.width * k, i.height * k); } else if (f.mode !== 'vide') { g.fillStyle = f.c || '#111214'; g.fillRect(0, 0, W, H); }
}
/** Suit les visages d'une image à l'autre : un visage perdu reste caché un court instant. */
function suitVisages(E, im, s, exact) {
  const now = performance.now(); if (!exact && E.vis && now - E.vq < Math.max(30, E.vc * 2) && Math.abs(E.s - s) < .3) return E.vis; const vus = ai.visagesVite(im, exact ? -1 : E.tour = ((E.tour || 0) + 1) % 5), L = E.vis ||= []; E.vq = performance.now(); E.vc = E.vq - now; if (Math.abs(s - (E.s ?? s)) > .7) L.length = 0; E.s = s;
  for (const v of vus) { const o = L.find(o => Math.hypot(o.x - v.x, o.y - v.y) < Math.max(o.w, v.w) * .75); if (o) { const k = Math.abs(o.x - v.x) > v.w * .12 ? .9 : .5; for (const c of ['x', 'y', 'w', 'h', 'r']) o[c] += (v[c] - o[c]) * k; o.vu = s; } else L.push({ ...v, vu: s }); }
  for (let i = L.length; i--;) if (Math.abs(s - L[i].vu) > .5) L.splice(i, 1); return L;
}
/**
 * im : {src, w, h}. E : mémoire du clip entre deux images. t : instant du montage.
 * exact : tout est recalculé à chaque image ; sinon l'aperçu en lecture réutilise le dernier masque un court moment.
 */
export function traiteImage(im, c, { E, t, max, medias, exact }) {
  const s = im.src.currentTime ?? 0;   const k = Math.min(1, max / Math.max(im.w, im.h)), W = Math.max(2, Math.round(im.w * k)), H = Math.max(2, Math.round(im.h * k)); let cv = E.a ||= mkCanvas(1, 1); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const g = cv.getContext('2d', { willReadFrequently: false }); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(im.src, 0, 0, W, H);
  const autre = () => { const b = E.b ||= mkCanvas(1, 1); if (b.width !== W || b.height !== H) { b.width = W; b.height = H; } const x = b.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); return x; };
  if (c.vert) { const r = run(cv, [{ key: 'v-vert', fs: HEAD + vert, u: { k: rgb(c.vert.k), tol: c.vert.tol, dou: c.vert.dou } }], W, H, true), x = autre(); poseFond(x, c.vert.fond || { mode: 'vide' }, W, H, cv, medias); x.drawImage(r, 0, 0); g.clearRect(0, 0, W, H); g.drawImage(E.b, 0, 0); }
  if (c.fond) {
    const now = performance.now(); if ((exact && (E.ms !== s || E.mm !== c.m)) || !E.m || !exact && now - E.quand > Math.max(60, E.cout * 2.5) || Math.abs(E.ms - s) > .4) { E.m = ai.personneVite(cv) || E.m; E.quand = performance.now(); E.cout = E.quand - now; E.ms = s; E.mm = c.m; }
    if (E.m) { const x = autre(), f = c.fond; x.drawImage(cv, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(E.m, 0, 0, W, H); if (f.mode !== 'vide') { x.globalCompositeOperation = 'destination-over'; poseFond(x, f, W, H, cv, medias); } g.clearRect(0, 0, W, H); g.drawImage(E.b, 0, 0); }
  }
  if (c.visages) for (const v of suitVisages(E, cv, s, exact)) {
    const X = v.x * W, Y = v.y * H, w = v.w * W, h = v.h * W, n = 9, p = mkCanvas(n, Math.round(n * h / w) || n), q = p.getContext('2d'); if (c.visages === 'noir') q.fillStyle = '#111214', q.fillRect(0, 0, 99, 99); else { q.imageSmoothingQuality = 'high'; q.drawImage(cv, X - w / 2, Y - h / 2, w, h, 0, 0, p.width, p.height); }
    g.save(); g.beginPath(); g.ellipse(X, Y, w / 2, h / 2, v.r, 0, 7); g.clip(); g.imageSmoothingEnabled = c.visages !== 'pixels'; g.drawImage(p, X - w * .62, Y - h * .62, w * 1.24, h * 1.24); g.restore(); g.imageSmoothingEnabled = true;
  }
  if (c.effet) { const a = ANIMFX.find(f => f.id === c.effet), f = c.effetK ?? .8, r = run(cv, a ? [{ key: a.id, fs: HEAD + `uniform float t,k; void main(){ ${a.fs} float A=T(v).a; o=vec4(clamp(c,0.,1.)*A,A); }`, u: { t: t % 600, k: f } }] : fxPasses({ id: c.effet, p: { amt: f } }), W, H, true); return { src: r, w: W, h: H }; }
  return { src: cv, w: W, h: H };
}

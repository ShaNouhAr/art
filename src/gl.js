// Petit moteur WebGL2 : une image, une suite de passes, un canvas en sortie.
import { FX } from './effects.js';
let gl, cv, quad, maxTex = 4096;
const progs = new Map(), texCache = new Map(), luts = new Map();
const VS = `#version 300 es
in vec2 p; out vec2 v; uniform float fy; void main(){ v=p*.5+.5; gl_Position=vec4(p.x,p.y*fy,0.,1.); }`;
export const HEAD = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 v; out vec4 o; uniform sampler2D tx,o0; uniform vec2 r; uniform float U,amt;
#define T(q) texture(tx,clamp(q,0.,1.))
vec3 un(vec4 c){ return c.a>.001?c.rgb/c.a:vec3(0.); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+71.7)); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-6)),d/(q.x+1e-6),q.x); }
vec3 rgb(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,-s,s,c); }
`;
function init() {
  cv = document.createElement('canvas');
  gl = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
  if (!gl) throw new Error('WebGL 2 est nécessaire pour les effets : mets ton navigateur à jour.');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; progs.clear(); texCache.clear(); luts.clear(); });
  maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
function prog(key, src) {
  let p = progs.get(key); if (p) return p;
  const pr = gl.createProgram();
  for (const [ty, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, src]]) {
    const sh = gl.createShader(ty); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Effet ' + key + ' : ' + gl.getShaderInfoLog(sh));
    gl.attachShader(pr, sh);
  }
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
  p = { pr, loc: {} }; progs.set(key, p); return p;
}
function tex(w, h, src, filter = gl.LINEAR) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return t;
}
function srcTex(c, live) {
  if (live) { const t = tex(0, 0, c); return { t, tmp: true }; }
  let e = texCache.get(c);
  if (!e) {
    e = { t: tex(0, 0, c) }; texCache.set(c, e);
    while (texCache.size > 5) { const [k, x] = texCache.entries().next().value; gl.deleteTexture(x.t); texCache.delete(k); }
  } else { texCache.delete(c); texCache.set(c, e); }
  return e;
}
/** Oublie la texture d'un canvas modifié. */
export const forget = c => { const e = texCache.get(c); if (e) { gl?.deleteTexture(e.t); texCache.delete(c); } };
/** Table de couleurs 3D à partir d'une fonction rgb → rgb. */
function lutTex(key, f) {
  let t = luts.get(key); if (t) return t;
  const n = 33, d = new Uint8Array(n * n * n * 4); let i = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    const c = f(r / 32, g / 32, b / 32); for (let k = 0; k < 3; k++) d[i++] = Math.max(0, Math.min(255, Math.round(c[k] * 255))); d[i++] = 255;
  }
  t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
  luts.set(key, t); return t;
}
/**
 * passes : [{ key, fs, u:{nom: nombre|vecteur|canvas}, lut:[clé, fn], live:[noms] }]
 * Le canvas rendu est partagé : à recopier avant l'appel suivant.
 */
export function run(src, passes, w = src.width, h = src.height, liveSrc = false) {
  if (!gl) init();
  const lim = Math.min(maxTex, 8192), k = Math.min(1, lim / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
  const s0 = srcTex(src, liveSrc), tmp = s0.tmp ? [s0.t] : [], fb = [], N = passes.length;
  const target = i => fb[i] || (fb[i] = (() => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; })());
  let cur = s0.t, orig = s0.t;
  passes.forEach((ps, i) => {
    const last = i === N - 1, p = prog(ps.key, ps.fs);
    gl.useProgram(p.pr);
    let unit = 2;
    const L = n => n in p.loc ? p.loc[n] : (p.loc[n] = gl.getUniformLocation(p.pr, n));
    if (ps.first) orig = cur; // début d'un effet : référence pour le dosage
    const names = [];
    for (const [n, val] of Object.entries(ps.u || {})) {
      const l = L(n); if (l == null) continue;
      if (typeof val === 'number') gl.uniform1f(l, val);
      else if (Array.isArray(val)) val.length > 4 ? (val.length === 9 && ps.m3?.includes(n) ? gl.uniformMatrix3fv(l, false, val) : gl.uniform1fv(l, val)) : gl['uniform' + val.length + 'fv'](l, val);
      else if (val) names.push([l, val]);
    }
    for (const [l, c] of names) { gl.activeTexture(gl.TEXTURE0 + unit); const t = tex(0, 0, c); tmp.push(t); gl.uniform1i(l, unit++); }
    if (ps.lut) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, lutTex(...ps.lut)); gl.uniform1i(L('lut'), unit++); }
    gl.activeTexture(gl.TEXTURE0); let out = null;
    if (!last) out = target(cur === fb[0]?.t ? (orig === fb[1]?.t ? 2 : 1) : (orig === fb[0]?.t ? (cur === fb[1]?.t ? 2 : 1) : 0));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, orig); gl.uniform1i(L('o0'), 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cur); gl.uniform1i(L('tx'), 0);
    gl.uniform2f(L('r'), w, h); gl.uniform1f(L('U'), Math.max(w, h) / 1000); gl.uniform1f(L('fy'), last ? -1 : 1);
    if (ps.u?.amt == null) gl.uniform1f(L('amt'), 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (out) cur = out.t;
  });
  fb.forEach(x => { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); }); tmp.forEach(t => gl.deleteTexture(t));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return cv;
}
export function copy(c) { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; }

/* ---------- réglages ---------- */
const ADJ = HEAD + `
uniform float ex,br,co,hi,sh,wh,bl,te,ti,sa,vi,hu,fa,cv; uniform sampler2D curve; uniform float hs[24]; uniform float hsOn;
void main(){ vec4 s=texture(tx,v); if(s.a<.002){o=s;return;} vec3 c=un(s);
 c*=exp2(ex*1.6);
 c+=vec3(te*.11+ti*.04,te*.015-ti*.08,-te*.12+ti*.04);
 float L=clamp(lum(c),0.,1.);
 c+=hi*.42*smoothstep(.35,1.,L)*(hi>0.?1.-L*.55:L);
 c+=sh*.42*(1.-smoothstep(0.,.62,L))*(sh>0.?(.35+L):.7);
 c+=wh*.25*pow(L,2.2); c+=bl*.22*pow(1.-L,3.);
 c+=br*.28*(1.-abs(L-.5)*1.1);
 c=(c-.5)*(co>0.?1.+co*1.1:1.+co*.72)+.5; c=clamp(c,0.,1.);
 if(cv>.5){ c=vec3(texture(curve,vec2((c.r*255.+.5)/256.,.5)).r,texture(curve,vec2((c.g*255.+.5)/256.,.5)).g,texture(curve,vec2((c.b*255.+.5)/256.,.5)).b); }
 float g=lum(c), mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b));
 c=mix(vec3(g),c,1.+sa*(sa>0.?1.1:1.)); c=mix(vec3(g),c,1.+vi*.9*(1.-(mx-mn)));
 c=clamp(c,0.,1.);
 if(hsOn>.5||abs(hu)>.001){ vec3 h=hsv(c); float H=h.x*8.; float dh=0.,ds=0.,dl=0.;
  for(int i=0;i<8;i++){ float d=abs(H-float(i)); d=min(d,8.-d); float w=max(0.,1.-d)*smoothstep(.04,.22,h.y); dh+=hs[i*3]*w; ds+=hs[i*3+1]*w; dl+=hs[i*3+2]*w; }
  h.x=fract(h.x+dh*.12+hu*.5); h.y=clamp(h.y*(1.+ds),0.,1.); c=rgb(h); c=dl>0.?mix(c,vec3(1.),dl*.45):c*(1.+dl*.65); }
 c=mix(c,c*.82+.12,fa);
 o=vec4(clamp(c,0.,1.)*s.a,s.a); }`;
const DETAIL = HEAD + `
uniform float shp,cla,vig,gra,dn;
void main(){ vec4 s=texture(tx,v); vec2 px=1./r; vec3 c=s.rgb;
 if(dn>.001){ vec3 a=vec3(0.); float W=0.; for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){ vec3 q=T(v+vec2(x,y)*px*max(1.,U*.8)).rgb; float w=exp(-float(x*x+y*y)/9.-dot(q-c,q-c)*mix(400.,40.,dn)); a+=q*w; W+=w; } c=mix(c,a/W,min(1.,dn*1.5)); }
 if(abs(shp)>.001){ vec2 e=px*max(1.,U*.7); vec3 b=(T(v+vec2(e.x,0.)).rgb+T(v-vec2(e.x,0.)).rgb+T(v+vec2(0.,e.y)).rgb+T(v-vec2(0.,e.y)).rgb)*.25; c+=(c-b)*shp*1.8; }
 if(abs(cla)>.001){ vec3 b=vec3(0.); for(int i=0;i<24;i++){ float a=float(i)*2.39996,R=sqrt(float(i)+.5)/4.9; b+=T(v+vec2(cos(a),sin(a))*R*28.*U*px).rgb; } b/=24.; float m=1.-abs(lum(c)-.5)*1.4; c+=(c-b)*cla*max(m,.1)*.9; }
 float d=length((v-.5)*vec2(1.,1.)*1.42); c*=vig>0.?1.-vig*smoothstep(.35,1.15,d)*.95:1.; c=mix(c,vec3(s.a),max(0.,-vig)*smoothstep(.35,1.1,d));
 if(gra>.001){ float n=(h1(floor(v*r/max(1.,U*.9)))+h1(floor(v*r/max(1.,U*.9))+13.)-1.); c+=n*gra*.22*s.a*(1.-abs(lum(c)-.45)*.9); }
 o=vec4(clamp(c,0.,s.a),s.a); }`;
const LUT = HEAD + `uniform sampler3D lut; void main(){ vec4 s=texture(tx,v); vec3 c=un(s); vec3 g=texture(lut,c*(32./33.)+.5/33.).rgb; o=vec4(mix(c,g,amt)*s.a,s.a); }`;

export const ADJ0 = { ex: 0, br: 0, co: 0, hi: 0, sh: 0, wh: 0, bl: 0, te: 0, ti: 0, sa: 0, vi: 0, hu: 0, fa: 0, shp: 0, cla: 0, vig: 0, gra: 0, dn: 0 };
const MAIN = ['ex', 'br', 'co', 'hi', 'sh', 'wh', 'bl', 'te', 'ti', 'sa', 'vi', 'hu', 'fa'], DET = ['shp', 'cla', 'vig', 'gra', 'dn'];

export function curveLut(pts) {
  // Interpolation monotone (Fritsch-Carlson).
  const p = [...pts].sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / Math.max(1e-4, p[i + 1][0] - p[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 3 / ((1 / d[i - 1] + 1 / d[i]) + 1 / ((d[i - 1] + d[i]) / 2));
  const out = new Uint8ClampedArray(256);
  for (let i = 0, k = 0; i < 256; i++) {
    const x = i / 255; while (k < n - 2 && x > p[k + 1][0]) k++;
    if (x <= p[0][0]) { out[i] = p[0][1] * 255; continue; } if (x >= p[n - 1][0]) { out[i] = p[n - 1][1] * 255; continue; }
    const h = p[k + 1][0] - p[k][0], s = (x - p[k][0]) / h, s2 = s * s, s3 = s2 * s;
    out[i] = 255 * ((2 * s3 - 3 * s2 + 1) * p[k][1] + (s3 - 2 * s2 + s) * h * m[k] + (3 * s2 - 2 * s3) * p[k + 1][1] + (s3 - s2) * h * m[k + 1]);
  }
  return out;
}
const ident = pts => !pts || pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 1 && pts[1][1] === 1;
function curveCanvas(cv) {
  const all = ['m', 'r', 'g', 'b'].map(k => ident(cv[k]) ? null : curveLut(cv[k]));
  const c = document.createElement('canvas'); c.width = 256; c.height = 1; const x = c.getContext('2d'), d = x.createImageData(256, 1);
  for (let i = 0; i < 256; i++) { for (let k = 0; k < 3; k++) { const q = all[k + 1] ? all[k + 1][i] : i; d.data[i * 4 + k] = all[0] ? all[0][q] : q; } d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}
export function adjPasses(a, zero) {
  const out = []; if (!a) return out;
  const cvOn = a.curves && ['m', 'r', 'g', 'b'].some(k => !ident(a.curves[k])), hsOn = a.hsl && a.hsl.some(x => x);
  if (cvOn || hsOn || MAIN.some(k => a[k])) {
    const u = { cv: cvOn ? 1 : 0, hsOn: hsOn ? 1 : 0, hs: hsOn ? a.hsl : new Array(24).fill(0) }; MAIN.forEach(k => u[k] = a[k] || 0);
    u.curve = curveCanvas(a.curves || {}); out.push({ key: 'adj', fs: ADJ, u });
  }
  if (DET.some(k => a[k])) { const u = {}; DET.forEach(k => u[k] = a[k] || 0); out.push({ key: 'detail', fs: DETAIL, u }); }
  return out;
}
export const lutPass = (key, fn, amt = 1) => ({ key: 'lut', fs: LUT, u: { amt }, lut: [key, fn] });
export function fxPasses(e) {
  const f = FX.find(x => x.id === e.id); if (!f) return [];
  const u = {}; (f.p || []).forEach(p => u[p.k] = e.p?.[p.k] ?? p.d); (f.c || []).forEach(p => { const h = e.p?.[p.k] ?? p.d; u[p.k] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); });
  const list = Array.isArray(f.fs) ? f.fs : [f.fs];
  return list.map((s, i) => ({
    key: 'fx_' + f.id + i, first: i === 0,
    fs: HEAD + (f.p || []).map(p => `uniform float ${p.k};`).join('') + (f.c || []).map(p => `uniform vec3 ${p.k};`).join('') + s + (i === list.length - 1 ? `\nvoid main(){ o=mix(texture(o0,v),fx(v),amt); }` : `\nvoid main(){ o=fx(v); }`),
    u: { ...u, amt: i === list.length - 1 ? (e.p?.amt ?? 1) : 1 },
  }));
}

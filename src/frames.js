// Cadres dessinés par-dessus le document. u = petite dimension du document.
const ring = (x, w, h, a, b, c, d = b, e = a, r = 0) => { const p = new Path2D(); p.rect(-2, -2, w + 4, h + 4); r ? p.roundRect(e, a, w - e * 2, h - a - d, r) : p.rect(e, a, w - e * 2, h - a - d); x.fill(p, 'evenodd'); };
const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function rough(w, h, m, amp, step) {
  const p = new Path2D(); p.rect(-2, -2, w + 4, h + 4); let n = 0, first = true;
  const pt = (a, b) => { first ? p.moveTo(a, b) : p.lineTo(a, b); first = false; };
  const j = () => (rnd(n++) + rnd(n * 3.3) * .6 - .8) * amp;
  for (let a = m; a < w - m; a += step) pt(a, m + j()); for (let b = m; b < h - m; b += step) pt(w - m + j(), b);
  for (let a = w - m; a > m; a -= step) pt(a, h - m + j()); for (let b = h - m; b > m; b -= step) pt(m + j(), b);
  p.closePath(); return p;
}
export const FRAMES = [
  { id: 'plain', n: 'Bord', f: (x, w, h, u, s) => ring(x, w, h, u * s, 0, 0, u * s) },
  { id: 'round', n: 'Arrondi', f: (x, w, h, u, s) => ring(x, w, h, u * s, 0, 0, u * s, u * s, u * .06) },
  { id: 'polaroid', n: 'Instantané', f: (x, w, h, u, s) => ring(x, w, h, u * s, 0, 0, u * s * 3.4) },
  { id: 'cinema', n: 'Cinéma', d: '#000000', f: (x, w, h, u, s) => { x.fillRect(0, 0, w, h * s * 1.6); x.fillRect(0, h - h * s * 1.6, w, h * s * 1.6 + 1); } },
  { id: 'line', n: 'Filet', f: (x, w, h, u, s) => { x.lineWidth = u * .006; const m = u * s; x.strokeRect(m, m, w - m * 2, h - m * 2); } },
  { id: 'double', n: 'Double filet', f: (x, w, h, u, s) => { const m = u * s; x.lineWidth = u * .012; x.strokeRect(m, m, w - m * 2, h - m * 2); x.lineWidth = u * .003; const n = m + u * .02; x.strokeRect(n, n, w - n * 2, h - n * 2); } },
  { id: 'corner', n: 'Repères', f: (x, w, h, u, s) => { const m = u * s, l = u * .09; x.lineWidth = u * .007; for (const [a, b, c, d] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) { x.beginPath(); x.moveTo(a + l * c, b); x.lineTo(a, b); x.lineTo(a, b + l * d); x.stroke(); } } },
  { id: 'film', n: 'Pellicule', d: '#0b0b0c', f: (x, w, h, u, s) => {
    const v = h >= w, L = v ? h : w, m = u * s * 1.5, hs = m * .42, st = hs * 1.9; const p = new Path2D();
    if (v) { p.rect(0, 0, m, h); p.rect(w - m, 0, m, h); } else { p.rect(0, 0, w, m); p.rect(0, h - m, w, m); }
    const n = Math.round(L / st), g = L / n;
    for (let i = 0; i < n; i++) for (const e of [0, 1]) { const a = g * (i + .5) - hs * .42, b = (e ? (v ? w : h) - m : 0) + (m - hs) / 2; v ? p.roundRect(b, a, hs, hs * .84, hs * .16) : p.roundRect(a, b, hs * .84, hs, hs * .16); }
    x.fill(p, 'evenodd'); } },
  { id: 'torn', n: 'Déchiré', f: (x, w, h, u, s) => x.fill(rough(w, h, u * s, u * .016, u * .007), 'evenodd') },
  { id: 'brush', n: 'Pinceau', f: (x, w, h, u, s) => { x.fill(rough(w, h, u * s, u * .05, u * .02), 'evenodd'); x.globalAlpha *= .5; x.fill(rough(w, h, u * s * 1.25, u * .06, u * .012), 'evenodd'); } },
  { id: 'stamp', n: 'Timbre', f: (x, w, h, u, s) => { const m = u * s, R = u * .017; ring(x, w, h, m, 0, 0, m); x.globalCompositeOperation = 'destination-out'; const nx = Math.round(w / (R * 3)), ny = Math.round(h / (R * 3)); for (let i = 0; i <= nx; i++) for (const y of [0, h]) { x.beginPath(); x.arc(i * w / nx, y, R, 0, 7); x.fill(); } for (let i = 0; i <= ny; i++) for (const a of [0, w]) { x.beginPath(); x.arc(a, i * h / ny, R, 0, 7); x.fill(); } } },
  { id: 'arch', n: 'Arche', f: (x, w, h, u, s) => { const m = u * s, r = (w - m * 2) / 2, p = new Path2D(); p.rect(-2, -2, w + 4, h + 4); p.moveTo(m, h - m); p.lineTo(m, m + r); p.arc(w / 2, m + r, r, Math.PI, 0); p.lineTo(w - m, h - m); p.closePath(); x.fill(p, 'evenodd'); } },
  { id: 'oval', n: 'Ovale', f: (x, w, h, u, s) => { const m = u * s, p = new Path2D(); p.rect(-2, -2, w + 4, h + 4); p.ellipse(w / 2, h / 2, w / 2 - m, h / 2 - m, 0, 0, 7); x.fill(p, 'evenodd'); } },
  { id: 'window', n: 'Fenêtre', f: (x, w, h, u, s) => { const m = u * s; ring(x, w, h, m, 0, 0, m); const t = m * .55; x.fillRect(w / 2 - t / 2, 0, t, h); const n = Math.max(1, Math.round(h / (w / 2)) - 1); for (let i = 1; i <= n; i++) x.fillRect(0, h * i / (n + 1) - t / 2, w, t); } },
  {id:'viseur4',n:'Viseur',f(x,w,h,u,s){
    const m=u*s; x.lineWidth=m*.32;
    for(const a of [1,-1])for(const b of [1,-1]){
      x.save();x.translate(a<0?w:0,b<0?h:0);x.scale(a,b);x.beginPath();x.moveTo(m,u*.23);x.lineTo(m,m);x.lineTo(u*.23,m);x.stroke();x.restore();
    }
  }},
  {id:'perles4',n:'Perles',f(x,w,h,u,s){
    const m=Math.max(u*s,1); x.lineWidth=m*.65;x.lineCap='round';x.setLineDash([.1,m*1.35]);x.strokeRect(m,m,w-2*m,h-2*m);
  }},
  {id:'piste4',n:'Piste',f(x,w,h,u,s){
    const m=u*s;for(const k of [.4,1,1.5]){x.lineWidth=m*(k===1?.36:.08);x.beginPath();x.roundRect(m*k,m*k,w-2*k*m,h-2*k*m,u*.1);x.stroke();}
  }},
  {id:'rubans4',n:'Rubans',f(x,w,h,u,s){
    x.lineWidth=u*s;for(const [a,b] of [[0,0],[w,h]]){const z=a?-1:1;x.beginPath();x.moveTo(a+z*u*.25,b-z*u*.05);x.lineTo(a-z*u*.05,b+z*u*.25);x.stroke();}
  }},
];
export function drawFrame(x, d) {
  const f = FRAMES.find(f => f.id === d.frame.id); if (!f) return;
  x.save(); x.fillStyle = x.strokeStyle = d.frame.c; x.globalAlpha = d.frame.o ?? 1; f.f(x, d.w, d.h, Math.min(d.w, d.h), d.frame.s ?? .05); x.restore();
}
/** Bordure en deux bandes : extérieure puis intérieure. */
export function drawBorder(x, d) {
  const b = d.border, u = Math.min(d.w, d.h), r = b.r * u, o = b.o * u, i = b.i * u; x.save();
  const bande = (a, z, c, ra, rz) => { const p = new Path2D(); a > 0 ? p.roundRect(a, a, d.w - a * 2, d.h - a * 2, ra) : p.rect(-2, -2, d.w + 4, d.h + 4); p.roundRect(z, z, Math.max(0, d.w - z * 2), Math.max(0, d.h - z * 2), rz); x.fillStyle = c; x.fill(p, 'evenodd'); };
  if (i > .1) bande(o > .1 ? o - .5 : 0, o + i, b.ic, r, Math.max(0, r - i)); if (o > .1 || r > .1 && i <= .1) bande(0, o, b.oc, 0, r); else if (r > .1) bande(0, 0, b.ic, 0, r); x.restore();
}

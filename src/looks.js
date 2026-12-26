// Filtres : fonctions couleur converties en tables 3D.
const cl = v => v < 0 ? 0 : v > 1 ? 1 : v, L = (r, g, b) => .2126 * r + .7152 * g + .0722 * b, mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/**
 * o : c contraste, s saturation, f noirs relevés, w blancs baissés, g gamma,
 *     sh/hi teinte des ombres / lumières [r,g,b], bw mélange noir et blanc [r,g,b], ch gain par canal
 */
const mk = o => (r, g, b) => {
  let c = [r, g, b];
  if (o.bw) { const v = cl(r * o.bw[0] + g * o.bw[1] + b * o.bw[2]); c = [v, v, v]; }
  if (o.ch) c = c.map((v, i) => v * o.ch[i]);
  if (o.g) c = c.map(v => Math.pow(cl(v), o.g));
  if (o.c) c = c.map(v => { v = cl(v); const s = ss(0, 1, v); return o.c > 0 ? mix(v, s, o.c) : mix(v, .5 + (v - .5) * .5, -o.c); });
  let l = L(...c);
  if (o.s != null) c = c.map(v => mix(l, v, o.s));
  if (o.sh) c = c.map((v, i) => v + o.sh[i] * (1 - ss(0, .7, l)));
  if (o.hi) c = c.map((v, i) => v + o.hi[i] * ss(.3, 1, l));
  if (o.hue) c = o.hue(...c.map(cl));
  const f = o.f || 0, w = o.w || 0;
  return c.map(v => f + cl(v) * (1 - f - w));
};
export const LOOKCAT = ['Tous', 'Naturel', 'Argentique', 'Cinéma', 'Noir et blanc', 'Couleur'];
const F = (id, n, cat, o) => ({ id, n, cat, f: mk(o) });
export const LOOKS = [
  F('clair', 'Clair', 1, { g: .86, c: .18, s: 1.08 }),
  F('peau', 'Peau', 1, { g: .92, s: .96, hi: [.03, .012, -.012], sh: [.015, .0, .01] }),
  F('sorbet', 'Sorbet', 1, { g: .84, c: -.15, s: .92, hi: [.03, .02, .045], f: .03 }),
  F('foret', 'Forêt', 1, { c: .25, s: .92, sh: [-.02, .025, .005], hi: [.02, .015, -.03], hue: (r, g, b) => [r, mix(g, g * .93 + b * .05, .6), b * .94] }),
  F('dore', 'Doré', 1, { g: .95, c: .15, s: 1.08, hi: [.07, .03, -.07], sh: [.02, .005, -.01] }),
  F('or200', 'Or 200', 2, { c: .3, s: 1.1, hi: [.05, .025, -.045], sh: [.0, .015, .005], f: .035, w: .015 }),
  F('p400', 'Portra', 2, { g: .92, c: .08, s: .88, hi: [.035, .018, -.015], sh: [.01, .012, .022], f: .04, w: .02 }),
  F('vert800', 'Néon 800', 2, { c: .3, s: 1.02, sh: [-.03, .035, .035], hi: [.05, .0, .012], f: .03 }),
  F('ekta', 'Ektar', 2, { c: .42, s: 1.28, sh: [-.012, .0, .03], hi: [.02, .008, -.012] }),
  F('polo', 'Instantané', 2, { c: .1, s: .85, hi: [.045, .035, -.045], sh: [.02, .035, .07], f: .075, w: .045 }),
  F('ete77', 'Été 77', 2, { g: .92, c: -.12, s: .86, hi: [.075, .03, -.07], sh: [.075, .025, .0], f: .07, w: .03 }),
  F('croise', 'Croisé', 2, { c: .45, s: 1.15, hi: [.05, .065, -.09], sh: [-.04, -.01, .11] }),
  F('orange', 'Orange et sarcelle', 3, { c: .32, s: 1.05, sh: [-.05, .025, .06], hi: [.085, .025, -.065] }),
  F('nuit', 'Nuit américaine', 3, { g: 1.35, c: .15, s: .58, sh: [-.02, .012, .075], hi: [-.05, -.01, .07] }),
  F('polar', 'Polar', 3, { c: .5, s: .55, sh: [-.018, .02, .022], hi: [.02, .02, -.012] }),
  F('blade', 'Mégapole', 3, { c: .3, s: 1.15, sh: [.055, -.03, .115], hi: [-.02, .035, .055] }),
  F('desert', 'Désert', 3, { c: .22, s: .82, hi: [.075, .03, -.06], sh: [.05, .018, -.02], f: .02 }),
  F('blanchi', 'Sans blanchiment', 3, { c: .75, s: .42, hi: [.012, .012, 0] }),
  F('bw1', 'Neutre', 4, { bw: [.3, .59, .11], c: .15 }),
  F('bw2', 'Contrasté', 4, { bw: [.45, .5, .05], c: .95 }),
  F('bw3', 'Ciel rouge', 4, { bw: [.95, .2, -.15], c: .4 }),
  F('bw4', 'Brume', 4, { bw: [.3, .55, .15], g: .85, c: -.2, f: .1, w: .04 }),
  F('bw5', 'Sépia', 4, { bw: [.35, .55, .1], c: .2, hi: [.05, .015, -.06], sh: [.045, .012, -.02], f: .03 }),
  F('bw6', 'Sélénium', 4, { bw: [.35, .5, .15], c: .4, sh: [.03, .0, .05], hi: [.01, .005, -.005] }),
  F('rose', 'Bonbon', 5, { g: .85, s: 1.05, hi: [.07, -.02, .05], sh: [.06, .0, .08], f: .03 }),
  F('lagon', 'Lagon', 5, { g: .92, s: 1.12, sh: [-.05, .035, .065], hi: [-.02, .03, .03] }),
  F('vapeur', 'Vapeur', 5, { c: .1, s: 1.15, sh: [.12, -.02, .2], hi: [.02, .0, .06], hue: (r, g, b) => [mix(r, b, .12), g * .94, mix(b, r, .12)] }),
  F('acide', 'Acide', 5, { c: .35, s: 1.4, hue: (r, g, b) => [r * .95, cl(g * 1.08), b * .8], sh: [.03, .0, .06] }),
  F('infra', 'Infrarouge', 5, { c: .15, hue: (r, g, b) => { const v = Math.max(0, g - Math.max(r, b) * .82); return [cl(r + v * 2.4), cl(g * .62 + b * .3), cl(b + v * .8)]; } }),
  F('pastel', 'Pastel', 5, { g: .75, c: -.35, s: .95, f: .08, hi: [.02, .012, .03] }),
];
export const look = id => LOOKS.find(l => l.id === id);

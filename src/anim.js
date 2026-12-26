// Animations des calques : fonctions pures du temps, pour que l'aperçu et l'export soient identiques.
const S = Math.sin, PI = Math.PI, back = p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, out = p => 1 - (1 - p) ** 3;
const rebond = p => { const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + .75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + .9375 : n * (p -= 2.625 / d) * p + .984375; };
/** in : joue une fois ; loop : tourne sans fin (le nombre de tours tombe juste, donc la boucle est propre). */
export const ANIMS = [
  { id: 'fade', n: 'Fondu', i: 'ph:circle-half', in: .7, f: p => ({ o: p }) },
  { id: 'up', n: 'Monte', i: 'ph:arrow-up', in: .7, f: (p, a, U) => ({ o: Math.min(1, p * 1.6), dy: (1 - out(p)) * U * .22 * a }) },
  { id: 'left', n: 'Glisse', i: 'ph:arrow-right', in: .7, f: (p, a, U) => ({ o: Math.min(1, p * 1.6), dx: (out(p) - 1) * U * .4 * a }) },
  { id: 'pop', n: 'Surgit', i: 'ph:arrows-out-simple', in: .55, f: p => ({ o: Math.min(1, p * 4), s: Math.max(.001, back(p)) }) },
  { id: 'drop', n: 'Tombe', i: 'ph:arrow-down', in: 1, f: (p, a, U) => ({ o: Math.min(1, p * 6), dy: (rebond(p) - 1) * U * .6 * a }) },
  { id: 'type', n: 'Machine à écrire', i: 'ph:keyboard', in: 0, text: true },
  { id: 'pulse', n: 'Pulsation', i: 'ph:heartbeat', loop: 1, f: (p, a) => ({ s: 1 + .09 * a * S(p * PI) ** 2 }) },
  { id: 'bounce', n: 'Rebond', i: 'ph:basketball', loop: .8, f: (p, a, U) => ({ dy: -Math.abs(S(p * PI)) * U * .09 * a }) },
  { id: 'swing', n: 'Balance', i: 'ph:bell', loop: 1.5, f: (p, a) => ({ r: 9 * a * S(p * 2 * PI) }) },
  { id: 'float', n: 'Flotte', i: 'ph:wind', loop: 3, f: (p, a, U) => ({ dy: S(p * 2 * PI) * U * .022 * a, r: 1.6 * a * S(p * 2 * PI + 1) }) },
  { id: 'spin', n: 'Tourne', i: 'ph:arrow-clockwise', loop: 3, f: p => ({ r: 360 * p }) },
  { id: 'shake', n: 'Tremble', i: 'ph:vibrate', loop: .4, f: (p, a, U) => ({ dx: S(p * 4 * PI) * U * .007 * a, r: 1.8 * a * S(p * 2 * PI) }) },
  { id: 'blink', n: 'Clignote', i: 'ph:lightning', loop: 1, f: p => ({ o: p < .5 ? 1 : .08 }) },
  { id: 'zoom', n: 'Zoom lent', i: 'ph:magnifying-glass-plus', loop: 99, f: (p, a) => ({ s: 1 + .11 * a * (1 - Math.cos(p * 2 * PI)) }) },
];
export const DUREE = 3;
export const duree = d => d.mv?.d || DUREE;
export const anime = d => !!d?.layers.some(l => l.anim && !l.hidden && (l.type !== 'image' || l.bmp));
/** État d'un calque à l'instant t : {dx, dy, s, r, o, n} (n = lettres visibles). */
export function etat(l, t, d) {
  const A = l.anim && ANIMS.find(a => a.id === l.anim.id); if (!A) return null;
  const T = duree(d), v = l.anim.v || 1, a = l.anim.a ?? 1, U = Math.min(d.w, d.h), z = { dx: 0, dy: 0, s: 1, r: 0, o: 1, n: null };
  if (A.loop) { const tours = Math.max(1, Math.round(T * v / A.loop)); Object.assign(z, A.f(t / T * tours % 1, a, U)); return z; }
  const t0 = Math.min(l.anim.dl || 0, T * .9), u = t - t0; if (u < 0) return { ...z, o: 0 };
  if (A.text) z.n = Math.floor(u * 14 * v) + 1; else { const D = Math.min(A.in / v, T - t0), p = Math.min(1, u / D); if (p < 1) Object.assign(z, A.f(p, a, U)); }
  if (l.anim.out) z.o *= Math.max(0, Math.min(1, (T - t) / .35)); return z;
}

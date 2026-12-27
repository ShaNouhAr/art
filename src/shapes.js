// Formes vectorielles, dessinées dans un carré de 100.
const poly = (n, r1, r2 = r1, a0 = -90) => { let d = ''; const N = r2 === r1 ? n : n * 2; for (let i = 0; i < N; i++) { const r = i % 2 && r2 !== r1 ? r2 : r1, a = (a0 + i * 360 / N) * Math.PI / 180; d += (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(2) + ' ' + (50 + r * Math.sin(a)).toFixed(2); } return d + 'Z'; };
const flower = (n, r, b) => { let d = ''; for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, m = (i - .5) / n * 6.28318, p = [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; if (!i) d = `M${p[0]} ${p[1]}`; else d += `Q${50 + b * Math.cos(m)} ${50 + b * Math.sin(m)} ${p[0]} ${p[1]}`; } return d + 'Z'; };
const rr = (w, h, r) => { const p = new Path2D(); p.roundRect(0, 0, w, h, r); return p; };
import { SYMBOLES } from './symboles.js'; import { TRACES } from './symboles.gen.js';
export const SHAPES = {
  rect: { n: 'Rectangle', f: (w, h, l) => rr(w, h, Math.min(w, h) / 2 * (l?.rad || 0)) },
  round: { n: 'Rectangle arrondi', f: (w, h) => rr(w, h, Math.min(w, h) * .16) },
  pill: { n: 'Pilule', f: (w, h) => rr(w, h, Math.min(w, h) / 2) },
  circle: { n: 'Cercle', d: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z' },
  ring: { n: 'Anneau', rule: 'evenodd', d: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0ZM50 18A32 32 0 1 0 50 82A32 32 0 1 0 50 18Z' },
  half: { n: 'Demi-cercle', d: 'M0 75A50 50 0 0 1 100 75Z' },
  arch: { n: 'Arche', d: 'M12 100V38A38 38 0 0 1 88 38V100Z' },
  tri: { n: 'Triangle', d: 'M50 6L98 92H2Z' },
  diamond: { n: 'Losange', d: 'M50 0L100 50L50 100L0 50Z' },
  penta: { n: 'Pentagone', d: poly(5, 50) }, hexa: { n: 'Hexagone', d: poly(6, 50) }, octo: { n: 'Octogone', d: poly(8, 50, 50, 22.5) },
  star: { n: 'Étoile', d: poly(5, 50, 20) }, star4: { n: 'Éclat', d: 'M50 0C53 35 65 47 100 50C65 53 53 65 50 100C47 65 35 53 0 50C35 47 47 35 50 0Z' },
  star8: { n: 'Étoile 8', d: poly(8, 50, 30) }, burst: { n: 'Pastille', d: poly(20, 50, 42) }, boom: { n: 'Explosion', d: 'M50 4L58 27L78 10L74 33L98 32L79 48L99 62L75 63L82 88L60 73L52 98L43 74L22 92L27 66L2 68L21 51L3 34L27 35L20 12L41 28Z' },
  flower: { n: 'Fleur', d: flower(8, 34, 62) }, clover: { n: 'Trèfle', d: flower(4, 25, 88) }, blob: { n: 'Galet', d: 'M52 4C74 2 96 18 97 43C98 66 86 74 78 86C68 100 42 99 25 89C8 79 1 60 5 42C9 22 28 6 52 4Z' },
  blob2: { n: 'Tache', d: 'M31 9C47 -2 60 14 74 13C95 12 103 33 93 49C86 61 97 74 84 87C70 101 56 86 43 90C25 96 6 91 5 72C4 58 15 54 11 40C7 26 17 18 31 9Z' },
  heart: { n: 'Cœur', d: 'M50 93C22 72 2 54 2 31C2 15 14 6 27 6C37 6 45 11 50 20C55 11 63 6 73 6C86 6 98 15 98 31C98 54 78 72 50 93Z' },
  cloud: { n: 'Nuage', d: 'M26 82C10 82 1 71 2 59C3 48 11 41 21 41C22 25 34 15 49 16C61 17 70 24 74 35C89 34 99 45 98 59C97 73 87 82 74 82Z' },
  bolt: { n: 'Éclair', d: 'M60 0L16 56H44L36 100L84 40H54Z' }, moon: { n: 'Lune', d: 'M62 4C36 4 12 24 12 52C12 80 34 97 58 97C73 97 84 91 91 81C67 87 43 72 42 48C41 29 49 13 62 4Z' },
  drop: { n: 'Goutte', d: 'M50 2C62 24 84 42 84 65A34 34 0 0 1 16 65C16 42 38 24 50 2Z' },
  plus: { n: 'Croix', d: 'M36 4H64V36H96V64H64V96H36V64H4V36H36Z' }, cross: { n: 'Multiplier', d: 'M22 4L50 32L78 4L96 22L68 50L96 78L78 96L50 68L22 96L4 78L32 50L4 22Z' },
  arrow: { n: 'Flèche', d: 'M2 38H58V14L98 50L58 86V62H2Z' }, chevron: { n: 'Chevron', d: 'M20 4H54L88 50L54 96H20L54 50Z' },
  bubble: { n: 'Bulle', d: 'M50 6C78 6 98 22 98 44C98 66 78 81 50 81C45 81 40 80 36 79L14 95L19 72C8 65 2 55 2 44C2 22 22 6 50 6Z' },
  bubble2: { n: 'Bulle carrée', d: 'M14 6H86C93 6 98 11 98 18V62C98 69 93 74 86 74H44L22 94V74H14C7 74 2 69 2 62V18C2 11 7 6 14 6Z' },
  think: { n: 'Pensée', d: 'M30 70C14 72 3 62 4 50C5 41 11 36 18 34C18 18 32 8 46 11C54 2 74 3 80 16C93 18 100 30 97 42C94 56 82 63 70 61C62 71 42 77 30 70ZM24 76A7 7 0 1 1 23.9 76ZM11 90A4.5 4.5 0 1 1 10.9 90Z' },
  tape: { n: 'Adhésif', d: 'M4 30L0 36L4 42L0 48L4 54L0 60L4 66L1 71H97L100 66L96 60L100 54L96 48L100 42L96 36L99 30Z' },
  ribbon: { n: 'Ruban', d: 'M0 26H14V18H86V26H100L90 48L100 70H76V62H24V70H0L10 48Z' }, label: { n: 'Étiquette', d: 'M26 18H94C97 18 100 21 100 24V76C100 79 97 82 94 82H26L0 50ZM24 44A6 6 0 1 0 24.1 44Z', rule: 'evenodd' },
  paper: { n: 'Papier déchiré', d: 'M2 8L98 4L97 88L92 85L86 91L80 86L73 92L66 87L59 93L52 87L45 94L38 88L31 94L24 89L17 95L10 90L3 94Z' },
  brush: { n: 'Coup de pinceau', d: 'M2 44C12 36 30 32 52 31C72 30 88 31 99 28C97 34 93 36 98 40C94 43 96 47 99 50C94 54 97 58 93 62C80 66 66 65 50 68C32 71 16 70 6 72C10 67 3 65 1 60C6 57 0 53 2 44Z' },
  line: { n: 'Ligne', open: 1, d: 'M2 50H98' }, arrowl: { n: 'Flèche fine', open: 1, d: 'M4 50H94M70 26L95 50L70 74' }, curl: { n: 'Flèche courbe', open: 1, d: 'M6 80C10 30 50 10 88 40M66 44L89 41L86 18' },
  wave: { n: 'Vague', open: 1, d: 'M2 50C10 30 18 30 26 50S42 70 50 50S66 30 74 50S90 70 98 50' }, zig: { n: 'Zigzag', open: 1, d: 'M2 62L18 38L34 62L50 38L66 62L82 38L98 62' },
  loop: { n: 'Boucle', open: 1, d: 'M2 66C22 66 40 60 44 40C47 24 32 20 31 36C30 56 52 66 66 54C80 42 84 40 98 42' }, circ: { n: 'Entouré', open: 1, d: 'M70 14C36 2 4 22 5 52C6 80 34 94 60 91C86 88 98 66 94 46C89 20 58 8 30 18' },
  under: { n: 'Souligné', open: 1, d: 'M4 46C34 38 66 37 96 41C68 43 40 48 20 56C44 52 62 52 78 55' }, spark: { n: 'Étincelles', open: 1, d: 'M50 4V28M50 72V96M4 50H28M72 50H96M18 18L34 34M66 66L82 82M82 18L66 34M34 66L18 82' },
  frame: { n: 'Cadre', open: 1, d: 'M3 3H97V97H3Z' },
};
for (const n in SYMBOLES) SHAPES['ph-' + n] = { n: SYMBOLES[n], d: TRACES[n], vb: 256 };
export const CROPS = ['circle', 'round', 'arch', 'heart', 'star', 'hexa', 'diamond', 'blob', 'blob2', 'flower', 'clover', 'burst', 'cloud', 'drop', 'tri', 'paper', 'brush'];

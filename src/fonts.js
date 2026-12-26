// Polices du texte : chargées seulement quand elles servent.
export const FONTS = [
  { f: 'Onest', w: [300, 400, 500, 600, 700, 800, 900] }, { f: 'Poppins', w: [300, 400, 600, 800] }, { f: 'Syne', w: [400, 600, 800] }, { f: 'Archivo Black' }, { f: 'Anton' }, { f: 'Bebas Neue' }, { f: 'Oswald', w: [300, 400, 600] },
  { f: 'Playfair Display', w: [400, 700, 900] }, { f: 'DM Serif Display' }, { f: 'Cormorant Garamond', w: [300, 400, 600] }, { f: 'Abril Fatface' }, { f: 'Shrikhand' }, { f: 'Lobster' }, { f: 'Pacifico' }, { f: 'Dancing Script', w: [400, 700] }, { f: 'Caveat', w: [400, 700] },
  { f: 'Permanent Marker' }, { f: 'Bangers' }, { f: 'Righteous' }, { f: 'Monoton' }, { f: 'Rubik Mono One' }, { f: 'Space Mono', w: [400, 700] }, { f: 'Special Elite' }, { f: 'Press Start 2P' }, { f: 'UnifrakturMaguntia', n: 'Unifraktur' },
];
const S = (n, bg, o) => ({ n, bg, o });
export const TEXTSTYLES = [
  S('Net', '#6b7078', { font: 'Onest', weight: 800, fill: '#ffffff', ls: -.02 }),
  S('Affiche', '#ffd23f', { font: 'Anton', fill: '#111214', upper: true, lh: 1.05 }),
  S('Néon rose', '#171022', { font: 'Pacifico', fill: '#fff0f8', shadow: { o: 1, b: .16, x: 0, y: 0, c: '#ff2fa0' } }),
  S('Néon bleu', '#0b1022', { font: 'Monoton', fill: '#e8fbff', shadow: { o: 1, b: .14, x: 0, y: 0, c: '#19b8ff' } }),
  S('BD', '#39b6ff', { font: 'Bangers', fill: { a: 180, s: ['#ffe14d', '#ff9f1c'] }, stroke: { c: '#111214', w: .16 }, shadow: { o: 1, b: 0, x: .05, y: .07, c: '#111214' } }),
  S('Autocollant', '#c13bd6', { font: 'Rubik Mono One', fill: '#111214', outline: { w: .09, c: '#ffffff' }, shadow: { o: .3, b: .05, x: 0, y: .05, c: '#000000' } }),
  S('Magazine', '#f0ede6', { font: 'Playfair Display', weight: 900, fill: '#111214', ls: -.03, lh: 1 }),
  S('Manuscrit', '#a9c4b4', { font: 'Caveat', weight: 700, fill: '#ffffff' }),
  S('Bandeau', '#cfd3da', { font: 'Onest', weight: 700, fill: '#ffffff', box: { c: '#111214', r: .3, pad: .35 } }),
  S('Surligné', '#ffffff', { font: 'Archivo Black', fill: '#111214', box: { c: '#d5f24a', r: 0, pad: .12 } }),
  S('Contour', '#e5202b', { font: 'Archivo Black', fill: '#ffffff', hollow: true, stroke: { c: '#ffffff', w: .08 }, upper: true }),
  S('Rétro', '#f3d9b8', { font: 'Shrikhand', fill: '#e5422b', shadow: { o: 1, b: 0, x: .06, y: .06, c: '#1b2a6b' } }),
  S('Chrome', '#1b2a6b', { font: 'Righteous', fill: { a: 180, s: ['#ffffff', '#9fb4d8', '#3c4b78', '#e9f1ff'] }, stroke: { c: '#0b1022', w: .05 } }),
  S('Gothique', '#111214', { font: 'UnifrakturMaguntia', fill: '#ffffff' }),
  S('Machine', '#efe9da', { font: 'Special Elite', fill: '#2a2620' }),
  S('Pixel', '#15151d', { font: 'Press Start 2P', fill: '#7dff6a', lh: 1.5 }),
  S('Coucher', '#ffffff', { font: 'Poppins', weight: 800, fill: { a: 90, s: ['#7b3ff2', '#ff4f9a', '#ffb02e'] } }),
  S('Marqueur', '#ffffff', { font: 'Permanent Marker', fill: '#e5202b' }),
];

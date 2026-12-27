// Modèles : cases photo, formes et textes entièrement modifiables.
import { newDoc, newLayer, clone } from './state.js';
import { fitText } from './render.js';
import { loadFont } from './tools/objects.js';
const P = (x, y, w, h, o) => newLayer('image', { name: 'Photo', slot: true, bmp: null, x, y, w, h, ...o });
const T = (text, x, y, size, font, fill, o) => newLayer('text', { text, x, y, size, font, fill, weight: 400, align: 'center', ...o });
const S = (shape, x, y, w, h, fill, o) => newLayer('shape', { shape, x, y, w, h, fill, ...o });
const col = c => ({ type: 'color', c }), gr = (a, ...s) => ({ type: 'grad', g: { a, s } });
// ex : exemples de photos pour la vignette.
export const TEMPLATES = [
  { id: 'mag', n: 'Couverture', w: 1080, h: 1350, bg: col('#ffffff'), ex: [0], l: () => [P(540, 675, 1080, 1350), T('PORTRAIT', 540, 150, 232, 'Anton', '#ffffff', { ls: -.01 }), T('Numéro 12', 90, 1130, 34, 'Onest', '#ffffff', { weight: 600, align: 'left', left: 1 }), T('La lumière\ndu nord', 90, 1262, 74, 'DM Serif Display', '#ffffff', { align: 'left', left: 1, lh: 1 })] },
  { id: 'grille', n: 'Carnet', w: 1080, h: 1350, bg: col('#eceef0'), ex: [1, 3, 2], l: () => [P(375, 470, 630, 820), P(880, 265, 280, 410), P(880, 690, 280, 380), T('Trois jours\nau bord de l’eau', 60, 1060, 96, 'Onest', '#111214', { weight: 700, align: 'left', left: 1, lh: 1, ls: -.04 }), S('line', 540, 1212, 1000, 12, '#111214', { stroke: { w: .25, c: '#111214' } }), T('12 — 14 juillet', 60, 1270, 32, 'Space Mono', '#111214', { align: 'left', left: 1 })] },
  { id: 'story', n: 'Story encadrée', w: 1080, h: 1920, bg: col('#1f3d34'), ex: [2], l: () => [P(540, 800, 840, 1120, {}), T('bonjour', 540, 1510, 260, 'Pacifico', '#f3e7c9'), T('DIMANCHE MATIN', 540, 1790, 38, 'Onest', '#f3e7c9', { weight: 600, ls: .22 })] },
  { id: 'arche', n: 'Arche', w: 1080, h: 1920, bg: col('#e9552f'), ex: [0], l: () => [S('circle', 540, 720, 1000, 1000, '#ffd23f'), P(540, 900, 720, 1160, { crop: 'arch' }), T('Été', 540, 1610, 330, 'Shrikhand', '#ffffff')] },
  { id: 'polas', n: 'Instantanés', w: 1080, h: 1350, bg: col('#c8d6e2'), ex: [1, 2, 3], l: () => [...[[330, 400, -7], [745, 610, 5], [390, 960, 3]].flatMap(([x, y, r]) => { const a = r * Math.PI / 180, o = 38; return [S('rect', x, y, 480, 570, '#ffffff', { rot: r, shadow: { o: .28, b: .05, x: 0, y: .04, c: '#1d2b38' } }), P(x + o * Math.sin(a), y - o * Math.cos(a), 420, 430, { rot: r })]; }), T('souvenirs', 770, 1210, 130, 'Caveat', '#1d2b38', { weight: 700, rot: -5 })] },
  { id: 'soldes', n: 'Promo', w: 1080, h: 1080, bg: col('#d5f24a'), ex: [4], l: () => [T('−40 %', 540, 270, 290, 'Archivo Black', '#111214', { ls: -.06 }), P(540, 740, 960, 560, { rad: .12 }), S('burst', 880, 500, 260, 260, '#ff4f9a', { rot: 12 }), T('dernier\njour', 880, 500, 54, 'Onest', '#ffffff', { weight: 800, lh: .95, rot: 12 })] },
  { id: 'mini', n: 'Miniature', w: 1280, h: 720, bg: col('#111214'), ex: [3], l: () => [P(840, 360, 880, 720), S('rect', 330, 360, 720, 720, '#2b5bff'), T('ON A\nTESTÉ', 60, 300, 200, 'Anton', '#ffffff', { align: 'left', left: 1, lh: 1.02 }), T('ET C’EST RATÉ', 60, 590, 62, 'Archivo Black', '#111214', { align: 'left', left: 1, box: { c: '#ffd23f', r: 0, pad: .28 }, rot: -3 })] },
  { id: 'film', n: 'Bande de film', w: 1080, h: 1920, bg: col('#efe9da'), ex: [3, 1, 0], frame: { id: 'film', c: '#0b0b0c', s: .062 }, l: () => [S('rect', 540, 960, 890, 1930, '#0b0b0c'), P(540, 330, 860, 600), P(540, 960, 860, 600), P(540, 1590, 860, 600)] },
  { id: 'citation', n: 'Citation', w: 1080, h: 1080, bg: gr(160, '#ffc2d1', '#c7d5ff'), ex: [], l: () => [T('“', 150, 270, 420, 'DM Serif Display', '#111214', { align: 'left', left: 1 }), T('Prends la photo,\nréfléchis après.', 100, 590, 112, 'DM Serif Display', '#111214', { align: 'left', left: 1, lh: 1.05 }), T('Le photographe', 104, 880, 36, 'Onest', '#111214', { weight: 500, align: 'left', left: 1 })] },
  { id: 'soiree', n: 'Affiche', w: 1240, h: 1754, bg: col('#e5202b'), ex: [0], l: () => [P(620, 940, 900, 900, { crop: 'circle'}), T('NUIT', 620, 330, 520, 'Anton', '#ffffff'), T('BLANCHE', 620, 1460, 300, 'Anton', '#ffffff'), T('SAMEDI 21 JUIN · 22 H', 620, 1660, 46, 'Onest', '#ffffff', { weight: 700, ls: .1 })] },
  { id: 'anniv', n: 'Anniversaire', w: 1080, h: 1350, bg: col('#ffe9b8'), ex: [2], l: () => [S('blob2', 540, 620, 960, 960, '#ff7aa8'), P(540, 610, 720, 720, { crop: 'blob' }), S('star4', 170, 240, 150, 150, '#2b5bff'), S('star4', 910, 950, 200, 200, '#2b5bff', { rot: 14 }), T('Joyeux\nanniversaire', 540, 1160, 150, 'Lobster', '#c4122f', { lh: .95 })] },
  { id: 'duo', n: 'Avant / après', w: 1080, h: 1080, bg: col('#111214'), ex: [1, 1], l: () => [P(268, 540, 532, 1080), P(812, 540, 532, 1080), T('Avant', 40, 1010, 40, 'Onest', '#111214', { weight: 700, align: 'left', left: 1, box: { c: '#ffffff', r: 1, pad: .45 } }), T('Après', 584, 1010, 40, 'Onest', '#111214', { weight: 700, align: 'left', left: 1, box: { c: '#ffffff', r: 1, pad: .45 } })] },
  {id:'marche4',n:'Marché local',w:1080,h:1350,bg:col('#fff1cf'),ex:[3],l:()=>[P(540,570,960,760),T('LE MARCHÉ',540,125,120,'Anton','#15514f'),T('Samedi  •  9 h – 14 h',540,1100,72,'DM Serif Display','#15514f'),T('PLACE CENTRALE',540,1240,37,'Onest','#b04b30',{ls:.15})]},
  {id:'menu4',n:'Menu du jour',w:1080,h:1350,bg:col('#362120'),ex:[4],l:()=>[T('À la carte',540,170,140,'DM Serif Display','#ffdfb9'),P(540,630,680,680,{crop:'circle'}),T('Le plat du jour',540,1100,80,'DM Serif Display','#ffdfb9'),T('SERVICE À MIDI',540,1240,40,'Onest','#ffffff',{ls:.15})]},
  {id:'duet4',n:'Portfolio',w:1080,h:1350,bg:col('#e8e8ec'),ex:[1,0],l:()=>[P(295,560,450,930),P(785,560,450,930),T('PORTFOLIO',540,1170,172,'Anton','#202025')]},
  {id:'concert4',n:'Concert',w:1080,h:1920,bg:col('#412986'),ex:[2],l:()=>[T('LIVE',540,310,490,'Anton','#ccff58'),P(540,1000,940,920),T('Vendredi  •  20 h',540,1610,94,'Onest','#ffffff'),T('ENTRÉE LIBRE',540,1800,51,'Onest','#ccff58',{ls:.12})]},
];
export async function buildTemplate(t) {
  const d = newDoc(t.w, t.h, { name: t.n, bg: clone(t.bg), frame: t.frame ? clone(t.frame) : null }); d.layers = t.l().filter(l => !l.hidden);
  await Promise.all([...new Set(d.layers.filter(l => l.font).map(l => l.font + '|' + l.weight))].map(f => loadFont(...f.split('|'))));
  for (const l of d.layers) if (l.type === 'text') { fitText(l); if (l.left) { l.x += l.w / 2; delete l.left; } }
  return d;
}

// Aides du montage : sous-titres SRT, modèles prêts à remplir et découpe sur le rythme.
import { uid, clamp } from './state.js';
import { plan } from './moteur.js';
import { rythme } from './son.js';
import { MUSIQUES } from './musiques.js';

/* ---------- sous-titres ---------- */
const heure = s => { const m = s.trim().match(/^(?:(\d+):)?(\d+):(\d+)(?:[,.](\d+))?/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + (m[4] ? +('0.' + m[4]) : 0) : NaN; };
/** Lit du SRT ou du VTT : [{a, b, txt}]. */
export function lisSRT(t) {
  const L = []; for (const bloc of t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) { const l = bloc.split('\n'), i = l.findIndex(x => x.includes('-->')); if (i < 0) continue; const [a, b] = l[i].split('-->').map(heure), txt = l.slice(i + 1).join('\n').replace(/<[^>]*>|\{\\[^}]*\}/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim(); if (a >= 0 && b > a && txt) L.push({ a, b, txt }); }
  return L.sort((x, y) => x.a - y.a);
}
const srt = s => { const m = Math.round(s * 1000), d = (n, l = 2) => String(Math.floor(n)).padStart(l, '0'); return `${d(m / 36e5)}:${d(m / 6e4 % 60)}:${d(m / 1000 % 60)},${d(m % 1000, 3)}`; };
export const ecrisSRT = L => L.map((l, i) => `${i + 1}\n${srt(l.a)} --> ${srt(l.b)}\n${l.txt}`).join('\n\n') + (L.length ? '\n' : '');
/** Un .srt français est souvent en Windows-1252 : on y revient quand l'UTF-8 ne passe pas. */
export async function texteFichier(f) { const b = await f.arrayBuffer(), u = new Uint8Array(b); if (u[0] === 255 && u[1] === 254) return new TextDecoder('utf-16le').decode(b); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } }
export const STYLES = [['Simple', { f: 'Onest', w: 700, c: '#ffffff', c2: '#111214', style: 'ombre', s: .055, y: .88 }], ['Bandeau', { f: 'Onest', w: 600, c: '#ffffff', c2: '#111214', style: 'bloc', s: .048, y: .88 }], ['Jaune', { f: 'Onest', w: 700, c: '#ffd23f', c2: '#111214', style: 'contour', s: .058, y: .86 }], ['Grand', { f: 'Onest', w: 900, c: '#ffffff', c2: '#111214', style: 'contour', s: .1, y: .66 }], ['Étiquette', { f: 'Onest', w: 700, c: '#111214', c2: '#ffffff', style: 'bloc', s: .05, y: .84 }]];

/* ---------- modèles ---------- */
const T = (txt, de, du, o) => ({ txt, de, du, f: 'Onest', w: 800, c: '#ffffff', c2: '#111214', style: 'ombre', s: .1, y: .5, anim: 'monte', ...o });
/** temps : durée de chaque plan en temps de musique ; de, du : place du texte, en fraction du montage. */
export const MODELES = [
  { id: 'souvenirs', n: 'Souvenirs', d: 'Fondus lents et musique calme', ic: 'ph:heart', ratio: 16 / 9, mus: 'calme', temps: [4, 4, 4, 4, 4, 4], tr: ['fondu', .8], clip: { ken: 1, filtre: 'contrast(.85) brightness(1.1) saturate(.8)' }, textes: [T('Nos souvenirs', .02, .18, { anim: 'fondu' }), T('À bientôt', .82, .16, { anim: 'fondu', s: .08 })] },
  { id: 'rythme', n: 'Rythmé', d: 'Coupes franches sur le temps', ic: 'ph:lightning', ratio: 9 / 16, mus: 'house', temps: [2, 2, 1, 1, 2, 2, 1, 1, 4], clip: { filtre: 'contrast(1.25) saturate(1.15)' }, effets: { 3: 'v-zoom', 8: 'v-zoom' }, textes: [T('C’EST PARTI', 0, .22, { w: 900, anim: 'pop', style: 'contour', s: .13 })] },
  { id: 'annonce', n: 'Bande-annonce', d: 'Grand écran et textes forts', ic: 'ph:film-slate', ratio: 2.35, mus: 'cine', temps: [4, 4, 4, 4, 2, 2, 4], tr: ['noir', .6], clip: { filtre: 'contrast(1.25) saturate(1.15)', ken: 1 }, textes: [T('CET ÉTÉ', .16, .12, { anim: 'fondu', s: .13 }), T('UNE HISTOIRE VRAIE', .44, .14, { anim: 'fondu', s: .11 }), T('BIENTÔT', .86, .13, { anim: 'pop', s: .18, w: 900 })] },
  { id: 'cassette', n: 'Cassette', d: 'Image VHS, années 90', ic: 'ph:cassette-tape', ratio: 4 / 3, mus: 'lofi', temps: [4, 4, 4, 4, 4], clip: { effet: 'v-vhs', effetK: .9 }, textes: [T('LECTURE', 0, .96, { x: .18, y: .1, s: .06, anim: '' })] },
  { id: 'story', n: 'Story', d: 'Vertical, plans qui glissent', ic: 'ph:device-mobile', ratio: 9 / 16, mus: 'pop', temps: [4, 2, 2, 4, 4], tr: ['pousse', .35], clip: { filtre: 'saturate(1.6)' }, textes: [T('Ma journée', .02, .26, { style: 'bloc', c: '#111214', c2: '#ffffff', y: .2, s: .09 }), T('À demain !', .78, .2, { style: 'bloc', c: '#111214', c2: '#ffffff', y: .8, s: .08 })] },
  { id: 'avant', n: 'Avant, après', d: 'Deux plans et un volet', ic: 'ph:square-half', ratio: .8, mus: 'funk', temps: [6, 8], max: 2, tr: ['volet', 1], textes: [T('Avant', .02, .34, { style: 'bloc', y: .88, s: .09 }), T('Après', .52, .46, { style: 'bloc', y: .88, s: .09, c2: '#e30b5c' })] },
  { id: 'fete', n: 'Anniversaire', d: 'Carré, vif et joyeux', ic: 'ph:confetti', ratio: 1, mus: 'funk', temps: [4, 4, 2, 2, 4, 4], tr: ['cercle', .5], clip: { filtre: 'saturate(1.6)' }, textes: [T('Joyeux anniversaire !', 0, .24, { anim: 'rebond', c: '#ffd23f', style: 'contour', y: .8 }), T('On t’aime', .8, .18, { anim: 'pop', y: .8 })] },
  { id: 'voyage', n: 'Voyage', d: 'Zooms et couleurs chaudes', ic: 'ph:airplane-tilt', ratio: 16 / 9, mus: 'pop', temps: [4, 4, 2, 2, 4, 4], tr: ['zoom', .5], clip: { ken: 1, filtre: 'saturate(1.2) sepia(.28)' }, textes: [T('Destination', .01, .22, { anim: 'machine', s: .12 })] },
  { id: 'nuit', n: 'Nuit', d: 'Glitch et basse lourde', ic: 'ph:moon', ratio: 9 / 16, mus: 'trap', temps: [4, 4, 2, 2, 4, 4], clip: { filtre: 'contrast(1.25) saturate(1.15)' }, effets: { 0: 'v-glitch', 3: 'v-glitch', 5: 'v-rgb' }, textes: [T('CE SOIR', .02, .24, { w: 900, anim: 'tremble', s: .15 })] },
  {id:'reel4',n:'Reel express',d:'Vertical · 8 plans rythmés',ic:'ph:device-mobile',ratio:9/16,mus:'house',max:8,temps:[3,2,1,2,2,1,2,3],cam:[1,3,2,4],effets:{2:'v-zoom',5:'v-rgb'},champs:['Accroche','Message final'],textes:[T('Ma journée',0,.19,{anim:'pop',y:.29}),T('À suivre',.8,.2,{anim:'monte',y:.69})]},
  {id:'film4',n:'Mini-film',d:'Cinéma · trois actes et générique',ic:'ph:film-slate',ratio:2.35,mus:'cine',max:7,temps:[5,4,3,2,3,4,5],cam:[3,1,4,2,5,1,2],tr:['fondu',.6],clip:{filtre:'sepia(.21) contrast(1.12)'},champs:['Titre','Départ','Tournant','Dénouement','Générique'],textes:[T('Au fil des jours',0,.15,{anim:'fondu'}),T('Le départ',.17,.15,{y:.74}),T('Une rencontre',.4,.15,{y:.74}),T('Le retour',.65,.15,{y:.74}),T('Fin',.86,.14,{anim:'fondu'})]},
  {id:'pub4',n:'Spot publicitaire',d:'Format 4:5 · offre et appel à l’action',ic:'ph:megaphone',ratio:4/5,mus:'funk',max:5,temps:[4,3,3,3,5],cam:[1,4,2,3,1],tr:['pousse',.22],champs:['Marque','Produit','Avantage','Offre','Appel à l’action'],textes:['Votre marque','La collection','Le détail qui change tout','À découvrir','Voir la boutique'].map((t,i)=>T(t,[0,.225,.39,.56,.73][i],[.22,.16,.16,.16,.27][i],{anim:i===4?'pop':'monte',style:'contour',y:i===4?.54:.68,s:.082}))},
];
/** Passage de durée d pris dans un média à partir de s ; ralenti s'il est trop court. */
export function passage(m, s, d, o) { if (m.type === 'image') return { id: uid(), m: m.id, a: 0, b: d, v: 1, vol: 1, cadre: 'flou', ...o }; let v = 1, a = clamp(s, 0, Math.max(0, m.dur - d)), b = a + d; if (d > m.dur) { a = 0; b = m.dur; v = m.dur / d; } return { id: uid(), m: m.id, a, b, v, vol: 1, cadre: 'flou', ...o }; }
export const bpmDe = id => MUSIQUES.find(m => m[0] === id)[2];
/** Remplit un modèle avec les médias choisis ; rend {clips, elems, ratio}. */
export function remplit(M, L) {
  const b = 60 / bpmDe(M.mus), n = M.max ? M.max : Math.max(L.length, Math.min(M.temps.length, L.reduce((s, m) => s + (m.type === 'image' ? 1 : clamp(Math.floor(m.dur / 3), 1, 4)), 0))), vus = new Map(), tot = m => Math.max(1, Math.ceil(n / L.length)), clips = [];
  for (let i = 0; i < n; i++) { const m = L[i % L.length], k = vus.get(m) || 0, suiv = i < n - 1 && M.tr ? M.tr[1] : 0, d = M.temps[i % M.temps.length] * b + suiv, dispo = Math.max(0, (m.dur || 0) - d); vus.set(m, k + 1); const o = { ...M.clip, ...(M.cam ? {ken:M.cam[i%M.cam.length]} : {}), cadre: 'plein', ...(M.clip?.ken ? { ken: 1 + i % 2 } : {}), ...(M.effets?.[i % M.temps.length] ? { effet: M.effets[i % M.temps.length], effetK: .8 } : {}), ...(i && M.tr ? { tr: { id: M.tr[0], d: M.tr[1] } } : {}), ...(M.mus ? { vol: .25 } : {}) }; clips.push(passage(m, dispo * (tot(m) > 1 ? k / (tot(m) - 1) : .1), d, o)); }
  const du = plan({ clips }).duree; return { ratio: M.ratio, clips, elems: M.textes.map(({ de, du: l, ...t }) => ({ id: uid(), type: 'texte', x: .5, r: 0, ...t, t: de * du, d: Math.max(.8, l * du) })) };
}

/* ---------- rythme ---------- */
/** Remonte les clips pour que chaque coupe tombe sur la musique ; pas : temps entre deux coupes. */
export function surLeRythme(p, medias, pas) {
  const u = p.musique, m = medias.get(u.m), z = u.r ||= rythme(m.buf), b = 60 / z.bpm, depart = ((z.t0 - (u.a || 0)) % b + b) % b, lots = p.clips.map(c => { if (c.cases) return [c]; const im = medias.get(c.m)?.type === 'image', l = c.b - c.a, d = pas * b * c.v, n = im ? 1 : clamp(Math.floor(l / d), 1, 4); return Array.from({ length: n }, (_, i) => ({ ...c, a: im ? 0 : c.a + (n > 1 ? (l - d) * i / (n - 1) : 0) })); }), L = [];
  for (let k = 0; k < 4; k++) for (const l of lots) if (l[k]) L.push(l[k]);
  p.clips = L.map((c, i) => { const o = p.clips.find(q => q.m === c.m && q.a <= c.a + 1e-6 && q.b >= c.b - 1e-6) || c, im = c.cases || medias.get(c.m)?.type === 'image', d = pas * b + (i ? 0 : depart), n = { ...c, id: uid(), tr: null }; if (im) return { ...n, a: 0, b: d, v: 1 }; let v = c.v; if (d * v > o.b - o.a) v = Math.max(.1, (o.b - o.a) / d); const a = Math.max(o.a, Math.min(c.a, o.b - d * v)); return { ...n, a, b: a + d * v, v }; });
  return { bpm: z.bpm, n: L.length };
}

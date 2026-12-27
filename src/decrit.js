// Décrire une photo ou une vidéo : un texte réutilisable comme prompt, en français et en anglais.
import { mkCanvas, resized, fileToCanvas } from './state.js';
import { h, pill, dialog, toast, pickFiles } from './ui.js';
import { ouvre, libere } from './convertir.js';
import { cale } from './moteur.js';
import * as ai from './ai.js';

const NOMS = [['noir', 'black', 0, 0, 0], ['blanc', 'white', 245, 245, 245], ['gris', 'gray', 128, 128, 128], ['rouge', 'red', 200, 35, 40], ['orange', 'orange', 240, 140, 40], ['jaune', 'yellow', 240, 210, 60], ['vert', 'green', 60, 140, 60], ['turquoise', 'teal', 40, 160, 160], ['bleu', 'blue', 45, 90, 200], ['bleu ciel', 'light blue', 140, 190, 235], ['violet', 'purple', 120, 60, 180], ['rose', 'pink', 240, 130, 170], ['marron', 'brown', 120, 75, 45], ['beige', 'beige', 215, 195, 165]];
/** Couleurs, lumière et cadrage mesurés sur l'image. */
export function mesures(c) {
  const s = resized(c, 96), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, n = d.length / 4, T = new Map(); let m = 0, v = 0; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; m += l; v += l * l; let b, q = 1e9; for (const N of NOMS) { const e = (N[2] - d[i]) ** 2 * .9 + (N[3] - d[i + 1]) ** 2 * 1.2 + (N[4] - d[i + 2]) ** 2; if (e < q) { q = e; b = N; } } T.set(b, (T.get(b) || 0) + 1); }
  m /= n; v = Math.sqrt(Math.max(0, v / n - m * m)); const C = [...T].filter(e => e[1] > n * .07).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]), r = c.width / c.height, L = m < 80 ? ['ambiance sombre', 'low-key lighting'] : m > 175 ? ['image lumineuse', 'high-key lighting'] : ['lumière naturelle', 'natural lighting'], K = v > 68 ? ['contraste marqué', 'strong contrast'] : v < 38 ? ['contraste doux', 'soft contrast'] : null, R = r > 1.15 ? ['format paysage', 'landscape format'] : r < .87 ? ['format portrait', 'portrait format'] : ['format carré', 'square format'];
  return [0, 1].map(i => [C.length && (i ? 'color palette: ' : 'couleurs : ') + C.map(k => k[i]).join(', '), L[i], K?.[i], R[i]].filter(Boolean).join(i ? ', ' : ', '));
}
const phrase = t => t.replace(/\s+/g, ' ').replace(/^(The image (shows|depicts|features)|This is an image of|In this image,? we can see|In the image,? (we can see|there is|there are))\s+/i, '').replace(/^./, c => c.toUpperCase()).trim().replace(/[^.!?]$/, '$&.');
async function texte(c) { const en = phrase(await ai.decrit(c)), fr = (await ai.traduis(en.match(/[^.!?]+[.!?]+/g) || [en], 'en-fr')).join(' '), [mf, me] = mesures(c); return { fr: `${fr} ${mf[0].toUpperCase() + mf.slice(1)}.`, en: `${en} ${me[0].toUpperCase() + me.slice(1)}.` }; }
export function decrire() {
  const info = h('p.meta', { role: 'status' }, 'Choisis une photo ou une vidéo.'), vues = h('.row.center.wrap.refv'), zone = h('.pzone'); let tour = 0;
  const champ = (nom, bouton, v) => { const t = h('textarea.srt.libre', { rows: 6, 'aria-label': nom, value: v }); return h('.pzone', {}, h('b', {}, nom), t, h('.row.center', {}, pill(bouton, async () => { try { await navigator.clipboard.writeText(t.value); toast('Texte copié.'); } catch { t.select(); toast('Copie bloquée : le texte est sélectionné.'); } }))); };
  const travaille = async fn => { const n = ++tour; corps.inert = true; zone.replaceChildren(); vues.replaceChildren(); try { const r = await fn(); if (n !== tour || !d.open) return; zone.replaceChildren(champ('En français', 'Copier le français', r.fr), champ('In English', 'Copier l’anglais', r.en)); info.textContent = 'Texte prêt, à relire : le modèle peut se tromper.'; } catch (e) { info.textContent = e.cancelled ? 'Annulé.' : e.message; } finally { corps.inert = false; } };
  const photo = pill('Photo', async () => { const [f] = await pickFiles(false); if (f) travaille(async () => { const c = resized(await fileToCanvas(f, 1600), 1024); vues.replaceChildren(resized(c, 240)); return texte(c); }); }, { cls: 'solid', icon: 'ph:image' });
  const video = pill('Vidéo', async () => { const [f] = await pickFiles(false, 'video/*,.mkv,.mov,.webm'); if (f) travaille(async () => {
    const m = await ouvre(f); try {
      const T = m.dur < 2 ? [.5] : [.12, .5, .88], L = []; for (const k of T) { await cale(m._v, m.dur * k); const q = Math.min(1, 1024 / Math.max(m.w, m.h)), c = mkCanvas(m.w * q, m.h * q); c.getContext('2d').drawImage(m._v, 0, 0, c.width, c.height); vues.append(resized(c, 240)); L.push(c); }
      const en = []; for (const c of L) { const t = phrase(await ai.decrit(c)), p = t.match(/[^.!?]+[.!?]+/g) || [t]; en.push(p.slice(0, 2).join(' ').trim()); } const fr = await ai.traduis(en, 'en-fr'), [mf, me] = mesures(L[L.length >> 1]), du = Math.max(1, Math.round(m.dur));
      const plan = (P, a, b) => P.filter((t, i) => i === 0 || t !== P[i - 1]).map((t, i, A) => A.length > 1 ? `${a} ${i + 1}${b} ${t}` : t).join('\n'); return { fr: `Vidéo de ${du} s.\n${plan(fr, 'Plan', ' :')}\n${mf[0].toUpperCase() + mf.slice(1)}.`, en: `${du}-second video.\n${plan(en, 'Shot', ':')}\n${me[0].toUpperCase() + me.slice(1)}.` };
    } finally { libere(m); } }); }, { icon: 'ph:video-camera' });
  const corps = h('.pzone', {}, h('.row.center.wrap', {}, photo, video), vues, info, zone, h('p.hint', {}, 'Deux modèles travaillent sur ton appareil : l’un décrit en anglais, l’autre traduit. Premier chargement : environ 390 Mo.')), d = dialog('Décrire', corps); return d;
}

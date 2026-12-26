// Polices importées par l'utilisateur, gardées sur l'appareil.
import { FONTS } from './fonts.js';
import { tout, ecrire, effacer } from './depot.js';
import { uid } from './state.js';
const lie = async p => { const f = new FontFace(p.f, await p.blob.arrayBuffer()); await f.load(); document.fonts.add(f); FONTS.unshift({ f: p.f, perso: p.id, face: f }); };
/** À lancer au démarrage, avant d'ouvrir un projet. */
export const policesPretes = (async () => { for (const p of await tout('polices')) try { await lie(p); } catch (e) { console.warn('Police illisible', p.f, e); } })().catch(e => console.warn(e));
export async function importePolice(file) {
  if (file.size > 2e7) throw new Error('Police trop lourde (20 Mo au maximum).'); let f = file.name.replace(/\.\w+$/, '').replace(/["\\;{}]/g, '').replace(/[-_]+/g, ' ').trim().slice(0, 40) || 'Ma police'; const base = f;
  for (let i = 2; FONTS.some(x => x.f.toLowerCase() === f.toLowerCase()); i++) f = `${base} ${i}`; const p = { id: uid(), f, blob: new Blob([await file.arrayBuffer()]) };
  try { await lie(p); } catch { throw new Error(`${file.name} n’est pas une police lisible (TTF, OTF, WOFF ou WOFF2).`); } await ecrire('polices', p); return FONTS[0];
}
export async function retirePolice(f) { await effacer('polices', f.perso); document.fonts.delete(f.face); FONTS.splice(FONTS.indexOf(f), 1); }

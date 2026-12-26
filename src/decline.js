// Un même visuel décliné en plusieurs formats d'un coup.
import { mkCanvas, fileToCanvas, toBlob, resized } from './state.js';
import { h, pill, seg, colors, dialog, toast, pickFiles, icon } from './ui.js';
import { FORMATS } from './tools/objects.js';
import { propre, poids, telecharge } from './fichier.js';
import { zip } from './zip.js';

/** Pose l'image dans w × h : recadrée, ou entière sur un fond flou ou uni. */
export function cadre(im, w, H, o) {
  const c = mkCanvas(w, H), x = c.getContext('2d'), met = (k, g = x, W = w, h2 = H) => g.drawImage(im, W / 2 - im.width * k / 2, h2 / 2 - im.height * k / 2, im.width * k, im.height * k), plein = Math.max(w / im.width, H / im.height), entier = Math.min(w / im.width, H / im.height); x.imageSmoothingQuality = 'high';
  if (o.mode === 'plein') { if (o.f === 'jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, H); } met(plein); return c; }
  if (o.mode === 'flou') { const k = 48 / Math.max(w, H), p = mkCanvas(Math.max(4, w * k), Math.max(4, H * k)); x.fillStyle = '#fff'; x.fillRect(0, 0, w, H); met(Math.max(p.width / im.width, p.height / im.height) * 1.1, p.getContext('2d'), p.width, p.height); x.drawImage(p, 0, 0, w, H); } else { x.fillStyle = o.c; x.fillRect(0, 0, w, H); } met(entier); return c;
}
export async function decline(source, name) {
  if (!source) { const [f] = await pickFiles(false); if (!f) return; try { source = await fileToCanvas(f); } catch (e) { return toast(e.message); } name = f.name.replace(/\.\w+$/, ''); }
  const o = { mode: 'plein', c: '#ffffff', f: 'jpeg' }, mini = resized(source, 500), choix = new Set([0, 1, 2, 3]), info = h('p.meta', { role: 'status' }), grille = h('.dgrid'), cs = [];
  const peint = () => { FORMATS.forEach(([, w, H], i) => { const k = 260 / Math.max(w, H), c = cadre(mini, w * k, H * k, o), v = cs[i][1]; v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); }); dit(); }, dit = () => { info.textContent = `${choix.size} format${choix.size > 1 ? 's' : ''}`; go.disabled = !choix.size; go.lastChild.textContent = choix.size > 1 ? 'Télécharger le ZIP' : 'Télécharger'; };
  const coul = colors(o.c, c => { o.c = c; peint(); }); coul.hidden = true;
  const go = pill('Télécharger le ZIP', async () => { go.disabled = true; const z = zip(); let b, nom, n = 0; try { for (const i of [...choix].sort((a, b) => a - b)) { const [t, w, H] = FORMATS[i]; info.textContent = `${t}…`; await new Promise(r => setTimeout(r)); const c = cadre(source, w, H, o); b = await toBlob(c, 'image/' + o.f, .92); c.width = c.height = 1; nom = `${propre(name)} - ${propre(t)} ${w}x${H}.${o.f === 'png' ? 'png' : 'jpg'}`; await z.ajoute(nom, b); n++; } if (n > 1) { b = z.fin(); nom = propre(name) + ' - formats.zip'; } telecharge(b, nom); toast(`${n} format${n > 1 ? 's' : ''} enregistré${n > 1 ? 's' : ''} (${poids(b.size)}).`); } catch (e) { console.error(e); toast('Export impossible : ' + e.message); } dit(); }, { cls: 'big solid', icon: 'ph:download-simple' });
  FORMATS.forEach(([t, w, H], i) => { const c = h('canvas'), b = h('button.dfmt', { type: 'button', 'aria-pressed': String(choix.has(i)), onclick: () => { choix.has(i) ? choix.delete(i) : choix.add(i); b.setAttribute('aria-pressed', String(choix.has(i))); dit(); } }, h('span.dv', {}, c, h('i.dok', {}, icon('ph:check'))), h('b', {}, t), h('small', {}, `${w} × ${H}`)); cs.push([b, c]); grille.append(b); });
  dialog('Décliner en plusieurs formats', [h('.row.center.wrap', {}, seg([{ id: 'plein', label: 'Recadrer' }, { id: 'flou', label: 'Fond flou' }, { id: 'uni', label: 'Fond uni' }], 'plein', v => { o.mode = v; coul.hidden = v !== 'uni'; peint(); }), seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }], 'jpeg', v => { o.f = v; peint(); })), coul, grille, info], [go]).classList.add('dec'); peint();
}

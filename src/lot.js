// Traitement par lot : mêmes réglages, même format et même filigrane sur plusieurs photos.
import { fileToCanvas, addBitmap, bitmaps, newLayer, newDoc, mkCanvas, resized, toBlob, clamp, MAX_SIDE } from './state.js';
import { h, icon, pill, seg, dial, colors, dialog, toast, pickFiles, btn, rail, reveal } from './ui.js';
import { renderDoc, dropCaches, fitText, bumpFonts } from './render.js';
import { run, lutPass } from './gl.js';
import { LOOKS } from './looks.js';
import { auto, card, lazy, cats } from './tools/photo.js';
import { stylesDispo, resume } from './tools/plus.js';
import { zip } from './zip.js';
import { propre, poids, telecharge } from './fichier.js';
import { cutout } from './ai.js';

const RATIOS = [['orig', 'D’origine', 0], ['1', '1:1', 1], ['45', '4:5', .8], ['916', '9:16', 9 / 16], ['169', '16:9', 16 / 9]];
const zero = () => ({ rot: 0, fx: false, fy: false, fond: '', auto: false, lut: null, la: 1, style: null, ex: 0, co: 0, sa: 0, te: 0, ratio: 0, plein: true, bord: 'flou', max: 0, txt: '', logo: null, pos: 'bd', op: .8, tail: 1, wc: '#ffffff', f: 'jpeg', q: .9 });
/** Pivote et retourne l'image ; rend l'original quand il n'y a rien à faire. */
export function tourne(c, o) {
  if (!o.rot && !o.fx && !o.fy) return c; const q = o.rot % 180, r = mkCanvas(q ? c.height : c.width, q ? c.width : c.height), x = r.getContext('2d'); x.translate(r.width / 2, r.height / 2); x.scale(o.fx ? -1 : 1, o.fy ? -1 : 1); x.rotate(o.rot * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); r._opaque = c._opaque; return r;
}
/** Retire le fond d'une image avec son masque. */
const sansFond = (c, m) => { const r = mkCanvas(c.width, c.height), x = r.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, r.width, r.height); r._opaque = false; return r; };
/** Applique les choix o à une image et rend le résultat ; cap limite la taille (aperçu). */
export function traite(c, o, cap = 0) {
  c = tourne(c, o); if (o.fond && o.fond !== 'vide') { o = { ...o, bordc: o.fond }; }
  const ids = [], bm = (x, op) => { const id = addBitmap(x, op); ids.push(id); return id; }, w = c.width, H = c.height, r = o.ratio || w / H; let W, HH, k;
  if (!o.ratio) { W = w; HH = H; k = 1; } else if (o.plein) { W = Math.min(w, H * r); HH = W / r; k = 1; } else { W = Math.max(w, H * r); HH = W / r; k = 1; }
  const l = newLayer('image', { bmp: bm(c, c._opaque), x: W / 2, y: HH / 2, w: w * k, h: H * k }), d = newDoc(W, HH, { layers: [l], bg: { type: 'none' } }), a = { ...(o.style?.adj ? structuredClone(o.style.adj) : {}) }, plus = (n, v) => { if (v) a[n] = clamp((a[n] || 0) + v, -1, 1); };
  if (o.auto) for (const [n, v] of Object.entries(auto(l))) plus(n, v); for (const n of ['ex', 'co', 'sa', 'te']) plus(n, o[n]);
  if (Object.keys(a).length) l.adj = a; l.lut = o.lut ? { id: o.lut, a: o.la } : o.style?.lut || null; l.efx = o.style?.efx || null;
  if (o.bordc) d.bg = { type: 'color', c: o.bordc }; else if (o.ratio && !o.plein && !o.fond) d.bg = o.bord === 'flou' ? { type: 'image', bmp: l.bmp, blur: 18 } : { type: 'color', c: o.bord === 'noir' ? '#111214' : '#ffffff' };
  const U = Math.min(W, HH), mg = U * .035, wm = [];
  if (o.txt.trim()) { const t = newLayer('text', { text: o.txt.trim(), font: 'Onest', weight: 700, size: U * .05 * o.tail, fill: o.wc, align: 'center', op: o.op, shadow: { o: .4, b: .03, x: 0, y: .02, c: '#000000' } }); fitText(t); wm.push(t); }
  if (o.logo) { const s = U * .2 * o.tail / Math.max(o.logo.width, o.logo.height); wm.push(newLayer('image', { bmp: bm(o.logo), w: o.logo.width * s, h: o.logo.height * s, op: o.op })); }
  if (o.pos === 'rep') { const m = wm[0]; if (m) { const px = m.w + U * .16, py = Math.max(m.h, U * .05) * 3.4, an = -28 * Math.PI / 180, R = Math.hypot(W, HH) / 2, n = Math.min(12, Math.ceil(R / px)), q = Math.min(14, Math.ceil(R / py)); for (let j = -q; j <= q; j++) for (let i = -n; i <= n; i++) { const X = (i + (j % 2 ? .5 : 0)) * px, Y = j * py; d.layers.push({ ...m, id: 'wm', rot: -28, x: W / 2 + X * Math.cos(an) - Y * Math.sin(an), y: HH / 2 + X * Math.sin(an) + Y * Math.cos(an) }); } } }
  else { const lim = W * .9 / Math.max(...wm.map(m => m.w), 1); for (const m of wm) if (lim < 1) { if (m.type === 'text') { m.size *= lim; fitText(m); } else { m.w *= lim; m.h *= lim; } } let tot = wm.reduce((s, m) => s + m.h, 0), y = o.pos[0] === 'b' ? HH - mg - tot : o.pos[0] === 'h' ? mg : (HH - tot) / 2; for (const m of wm) { m.x = o.pos[1] === 'd' ? W - mg - m.w / 2 : o.pos[1] === 'g' ? mg + m.w / 2 : W / 2; m.y = y + m.h / 2; y += m.h; d.layers.push(m); } }
  const lim = cap || o.max, s = Math.min(1, lim ? lim / Math.max(W, HH) : 1, Math.sqrt(16.7e6 / (W * HH)));
  try { return renderDoc(d, s, { full: 'export', matte: cap ? null : o.f === 'jpeg' ? '#ffffff' : null }); } finally { ids.forEach(i => bitmaps.delete(i)); }
}
export async function lot(files) {
  files ||= await pickFiles(true); if (!files.length) return; if (files.length > 200) { files = files.slice(0, 200); toast('200 photos au maximum : les suivantes sont laissées de côté.'); }
  const o = zero(); const masques = new Map(); let i0 = 0, src = null, jeton = 0, raf, travail = false, arret = false, stop; try { await document.fonts.load('700 40px Onest'); bumpFonts(); } catch { /* police système à la place */ }
  const cv = h('canvas'), vues = rail([], 'lotv'), zone = h('.pzone'), info = h('p.meta', { role: 'status' }), bar = h('.bbar.det', { hidden: true }, h('i')), urls = [];
  const voir = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!src || travail) return; dropCaches(); const m = o.fond && masques.get(files[i0]); const c = traite(m ? sansFond(src, m) : src, o, 720); cv.parentNode.classList.toggle('alpha', o.fond === 'vide'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); }); };
  const montre = async i => { i0 = i; [...vues.children].forEach((b, j) => b.setAttribute?.('aria-pressed', String(i === j))); reveal(vues.children[i]); try { const c = await fileToCanvas(files[i], 1000); if (i !== i0) return; src = c; voir(); if (o.fond) detoure(); } catch (e) { toast(`${files[i].name} : ${e.message}`); } };
  /** Le masque d'une photo est calculé une fois, puis réutilisé pour l'aperçu et l'export. */
  const masque = async (f, c) => { if (!masques.has(f)) masques.set(f, await cutout(c, t => { info.textContent = t; })); return masques.get(f); };
  const detoure = async () => { const f = files[i0], j = ++jeton; if (masques.has(f)) return voir(); info.textContent = 'Recherche du sujet…'; try { await masque(f, src); } catch (e) { console.error(e); toast('Détourage impossible : ' + e.message); } if (j === jeton && !travail) { compte(); voir(); } };
  const minis = () => { urls.splice(0).forEach(URL.revokeObjectURL); vues.replaceChildren(...files.map((f, i) => { const u = URL.createObjectURL(f); urls.push(u); return h('button.lotm', { type: 'button', 'aria-label': 'Voir ' + f.name, 'aria-pressed': String(i === i0), onclick: () => montre(i) }, h('img', { src: u, alt: '', loading: 'lazy', decoding: 'async' })); }), btn('Ajouter des photos', 'ph:plus', async () => { const f = await pickFiles(true); if (f.length) { files = [...files, ...f].slice(0, 200); minis(); compte(); } }, 'lotm plus')); };
  const compte = () => { info.textContent = `${files.length} photo${files.length > 1 ? 's' : ''}`; go.lastChild.textContent = files.length > 1 ? 'Télécharger le ZIP' : 'Télécharger'; };
  const D = (label, k, p = {}) => dial({ label, value: (o[k] ?? 0) * 100, oninput: v => { o[k] = v / 100; voir(); }, ...p });
  const onglets = {
    async style() {
      const s = resized(src || await fileToCanvas(files[i0], 400), 220), th = mkCanvas(132, 132), q = Math.min(s.width, s.height); th.getContext('2d').drawImage(s, (s.width - q) / 2, (s.height - q) / 2, q, q, 0, 0, 132, 132);
      const cs = [], jobs = [], ki = d => { cs.forEach(([k, c]) => { const on = k === d; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); }, add = (key, n, f, fn) => { const c = mkCanvas(132, 132), x = c.getContext('2d'); x.drawImage(th, 0, 0); if (f) jobs.push(() => { x.clearRect(0, 0, 132, 132); x.drawImage(f(), 0, 0, 132, 132); }); const k = card(n, c, () => { fn(); ki(key); reveal(k); voir(); }); cs.push([key, k]); };
      add(null, 'Original', null, () => { o.lut = o.style = null; }); for (const p of await stylesDispo()) add('s' + JSON.stringify(p.s), p.n, () => { const c = traite(th, { ...zero(), style: p.s }); return c; }, () => { o.lut = null; o.style = p.s; }); LOOKS.forEach(f => add(f.id, f.n, () => run(th, [lutPass(f.id, f.f, 1)]), () => { o.lut = f.id; o.style = null; }));
      const au = pill('Réglage automatique', () => { o.auto = !o.auto; au.setAttribute('aria-pressed', String(o.auto)); voir(); }, { on: o.auto, icon: 'ph:magic-wand' }); stop = lazy(jobs); ki(o.lut || (o.style ? 's' + JSON.stringify(o.style) : null));
      return [rail(cs.map(c => c[1]), 'cards'), h('.row.center', {}, au), h('.dials.two', {}, D('Lumière', 'ex'), D('Contraste', 'co'), D('Saturation', 'sa'), D('Chaleur', 'te'))];
    },
    fond() {
      const k = !o.fond ? 'garde' : o.fond === 'vide' ? 'vide' : 'coul', z = h('.pzone', {}, colors(k === 'coul' ? o.fond : '#ffffff', c => { o.fond = c; voir(); })), dit = h('p.hint'), maj = v => { z.hidden = v !== 'coul'; dit.textContent = v === 'garde' ? 'La photo garde son décor.' : v === 'vide' ? 'Le sujet est détouré, les fichiers passent en PNG.' : 'Le sujet est détouré et posé sur cette couleur.'; }; maj(k);
      return [h('.row.center.wrap', {}, seg([{ id: 'garde', label: 'Garder' }, { id: 'vide', label: 'Transparent' }, { id: 'coul', label: 'Couleur' }], k, v => { o.fond = v === 'garde' ? '' : v === 'vide' ? 'vide' : '#ffffff'; if (v === 'vide' && o.f === 'jpeg') o.f = 'png'; maj(v); voir(); if (o.fond) detoure(); })), z, dit];
    },
    format() {
      const bord = h('.pzone', {}, h('.row.center', {}, seg([{ id: 'plein', label: 'Recadrer' }, { id: 'flou', label: 'Flou' }, { id: 'blanc', label: 'Blanc' }, { id: 'noir', label: 'Noir' }], o.plein ? 'plein' : o.bord, v => { o.plein = v === 'plein'; if (!o.plein) o.bord = v; voir(); }))); bord.hidden = !o.ratio;
      return [h('.row.center.wrap', {}, seg(RATIOS.map(r => ({ id: r[2], label: r[1] })), o.ratio, v => { o.ratio = v; bord.hidden = !v; voir(); })), bord, h('h3.sub', {}, 'Plus grand côté'), h('.row.center', {}, seg([{ id: 0, label: 'Maximum' }, { id: 2048, label: '2048' }, { id: 1080, label: '1080' }], o.max, v => { o.max = v; })), h('h3.sub', {}, 'Orientation'), h('.row.center.wrap', {}, pill('Pivoter', () => { o.rot = (o.rot + 90) % 360; voir(); }, { icon: 'ph:arrow-clockwise' }), ...[['fx', 'Miroir', 'ph:flip-horizontal'], ['fy', 'Renverser', 'ph:flip-vertical']].map(([k, n, ic]) => pill(n, e => { o[k] = !o[k]; e.currentTarget.setAttribute('aria-pressed', String(o[k])); voir(); }, { on: o[k], icon: ic })))];
    },
    filigrane() {
      const logo = pill(o.logo ? 'Retirer le logo' : 'Ajouter un logo', async () => { if (o.logo) o.logo = null; else { const [f] = await pickFiles(false); if (!f) return; try { o.logo = await fileToCanvas(f, 1000); } catch (e) { return toast(e.message); } } logo.lastChild.textContent = o.logo ? 'Retirer le logo' : 'Ajouter un logo'; voir(); }, { icon: 'ph:image' });
      const places = [['bg', 'En bas à gauche'], ['bc', 'En bas'], ['bd', 'En bas à droite'], ['hg', 'En haut à gauche'], ['hd', 'En haut à droite'], ['cc', 'Au centre'], ['rep', 'Répété']].map(([id, n]) => { const b = pill(n, () => { o.pos = id; places.forEach(x => x.setAttribute('aria-pressed', String(x === b))); reveal(b); voir(); }, { on: o.pos === id }); return b; }); requestAnimationFrame(() => reveal(places.find(b => b.getAttribute('aria-pressed') === 'true')));
      return [h('input.search', { value: o.txt, maxLength: 60, placeholder: 'Ton nom ou ton site', 'aria-label': 'Texte du filigrane', oninput: e => { o.txt = e.target.value; voir(); } }), h('.row.center', {}, logo), rail(places, 'pills'), h('.dials.two', {}, D('Taille', 'tail', { min: 40, max: 300, def: 100, unit: ' %' }), D('Opacité', 'op', { min: 5, max: 100, def: 80, unit: ' %' })), colors(o.wc, c => { o.wc = c; voir(); })];
    },
    fichier() { const q = D('Qualité', 'q', { min: 40, max: 100, def: 90, unit: ' %' }); q.hidden = o.f === 'png'; return [h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPEG' }, { id: 'png', label: 'PNG' }, { id: 'webp', label: 'WebP' }], o.f, v => { o.f = v; q.hidden = v === 'png'; if (v === 'jpeg' && o.fond === 'vide') toast('Le JPEG remplace la transparence par du blanc.'); })), q, h('p.hint', {}, 'Les données cachées des photos (lieu, appareil) ne sont pas recopiées.')]; },
  };
  let tour = 0; const ouvre = async id => { const t = ++tour; stop?.(); const k = await onglets[id](); if (t === tour) zone.replaceChildren(...k); };
  const lance = async () => {
    travail = true; arret = false; go.disabled = true; annul.hidden = false; bar.hidden = false; zone.inert = true; const z = zip(), rate = []; let un = null, nom = '';
    try {
      for (let i = 0; i < files.length && !arret; i++) {
        info.textContent = `Photo ${i + 1} sur ${files.length}…`; bar.firstChild.style.transform = `scaleX(${i / files.length})`; await new Promise(r => setTimeout(r));
        try { dropCaches(); let im = await fileToCanvas(files[i], MAX_SIDE); if (o.fond) { im = sansFond(im, await masque(files[i], im)); info.textContent = `Photo ${i + 1} sur ${files.length}…`; } if (arret) break; const c = traite(im, o), b = await toBlob(c, 'image/' + o.f, o.q); c.width = c.height = 1; nom = propre(files[i].name?.replace(/\.\w+$/, '')) + '.' + ({ 'image/jpeg': 'jpg', 'image/webp': 'webp' }[b.type] || 'png'); un = b; await z.ajoute(nom, b); } catch (e) { console.error(e); rate.push(files[i].name); }
      }
      if (arret) return; if (rate.length === files.length) return toast('Aucune photo n’a pu être traitée.'); const seul = files.length === 1, b = seul ? un : z.fin(); telecharge(b, seul ? nom : 'Photos Art.zip'); toast(rate.length ? `${files.length - rate.length} photos prêtes (${poids(b.size)}). Illisibles : ${rate.slice(0, 3).join(', ')}${rate.length > 3 ? '…' : ''}.` : seul ? `Photo enregistrée (${poids(b.size)}).` : `${files.length} photos enregistrées (${poids(b.size)}).`);
    } finally { travail = false; go.disabled = false; annul.hidden = true; bar.hidden = true; zone.inert = false; dropCaches(); compte(); voir(); }
  };
  const go = pill('Télécharger le ZIP', lance, { cls: 'big solid', icon: 'ph:download-simple' }), annul = pill('Arrêter', () => { arret = true; }, { cls: 'big' }); annul.hidden = true;
  const dlg = dialog('Traiter plusieurs photos', [h('.lotg', {}, h('.lota', {}, h('.eprev', {}, cv), vues), h('.lotb', {}, h('.row.center', {}, seg([{ id: 'style', label: 'Style' }, { id: 'fond', label: 'Fond' }, { id: 'format', label: 'Format' }, { id: 'filigrane', label: 'Filigrane' }, { id: 'fichier', label: 'Fichier' }], 'style', ouvre)), zone)), info, bar], [annul, go]); dlg.classList.add('lot'); dlg.onclosed = () => { arret = true; stop?.(); urls.forEach(URL.revokeObjectURL); dropCaches(); };
  minis(); compte(); await montre(0); ouvre('style');
}

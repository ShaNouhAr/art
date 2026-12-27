// PDF : photos vers PDF, PDF vers JPG, fusion et découpage. Les bibliothèques ne sont chargées qu'ici.
import { mkCanvas, fileToCanvas, toBlob } from './state.js';
import { h, icon, btn, pill, seg, dial, dialog, toast, pickFiles } from './ui.js';
import { propre, poids, telecharge } from './fichier.js';
import { zip } from './zip.js';

let lib, vue; const PDFLib = () => lib ||= import('/pdf/pdf-lib.mjs').catch(e => { lib = null; throw e; });
const PDFJS = () => vue ||= import('/pdf/pdf.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = '/pdf/pdf.worker.mjs'; return m; }).catch(e => { vue = null; throw e; });
const nomDe = f => f.name.replace(/\.\w+$/, ''), PDF = 'application/pdf,.pdf', s = n => n > 1 ? 's' : '';
/** Ouvre un PDF pour le modifier ; les fichiers protégés sont refusés clairement. */
async function charge(f) { const { PDFDocument, EncryptedPDFError } = await PDFLib(); try { return await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }); } catch (e) { if (EncryptedPDFError && e instanceof EncryptedPDFError || /encrypt/i.test(e.message)) throw new Error(`${f.name} est protégé par un mot de passe.`); console.warn(e); throw new Error(`${f.name} n’est pas un PDF lisible.`); } }
/** « 1-3, 5 » → [[0,1,2],[4]] ; lève une erreur claire si la saisie est fausse. */
export function plages(txt, n) {
  const out = []; for (const m of txt.split(/[,;]+/).map(x => x.trim()).filter(Boolean)) { const r = m.match(/^(\d+)(?:\s*[-–]\s*(\d+)?)?$/); if (!r) throw new Error(`« ${m} » n’est pas une page.`); const a = +r[1], b = r[2] ? +r[2] : /[-–]/.test(m) ? n : a; if (a < 1 || b > n || a > b) throw new Error(`« ${m} » : ce PDF a ${n} page${s(n)}.`); out.push(Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i)); } if (!out.length) throw new Error('Indique les pages à garder.'); return out;
}
/** Liste de fichiers à ordonner : flèches et suppression. */
function liste(files, vu, change) {
  const ul = h('ul.plist'), peint = () => { ul.replaceChildren(...files.map((f, i) => h('li', {}, vu(f), h('span', {}, f.name), btn('Monter ' + f.name, 'ph:arrow-up', () => { if (!i) return; [files[i - 1], files[i]] = [files[i], files[i - 1]]; peint(); }, 'ibtn sm'), btn('Descendre ' + f.name, 'ph:arrow-down', () => { if (i > files.length - 2) return; [files[i + 1], files[i]] = [files[i], files[i + 1]]; peint(); }, 'ibtn sm'), btn('Retirer ' + f.name, 'ph:x', () => { files.splice(i, 1); peint(); }, 'ibtn sm')))); change(); }; peint(); ul.peint = peint; return ul;
}
/** Fenêtre commune : texte d'état, barre et bouton d'action qui se bloque pendant le travail. */
function fenetre(titre, corps, action, fait) {
  const info = h('p.meta', { role: 'status' }), bar = h('.bbar.det', { hidden: true }, h('i')); let ferme = false;
  const go = pill(action, async () => { go.disabled = true; bar.hidden = false; const p = k => { bar.firstChild.style.transform = `scaleX(${k})`; }; p(0); try { await fait(p, () => ferme); } catch (e) { if (!ferme) { console.warn(e); toast(e.message); } } bar.hidden = true; go.disabled = false; }, { cls: 'big solid', icon: 'ph:download-simple' });
  const d = dialog(titre, [corps, info, bar], [go]); d.onclosed = () => { ferme = true; d.fin?.(); }; return { d, info, go };
}
export async function imagesVersPdf() {
  const files = await pickFiles(true); if (!files.length) return; const o = { page: 'A4', sens: 'auto', marge: 8, q: 1 }, urls = new Map(), u = f => urls.get(f) || (urls.set(f, URL.createObjectURL(f)), urls.get(f)); let W;
  const marge = dial({ label: 'Marge', min: 0, max: 40, def: 8, value: 8, unit: ' mm', oninput: v => { o.marge = v; } }), sens = h('.row.center', {}, seg([{ id: 'auto', label: 'Automatique' }, { id: 'p', label: 'Portrait' }, { id: 'l', label: 'Paysage' }], 'auto', v => { o.sens = v; }));
  const L = liste(files, f => h('img', { src: u(f), alt: '' }), () => { if (W) { W.info.textContent = `${files.length} page${s(files.length)}`; W.go.disabled = !files.length; } });
  W = fenetre('Photos vers PDF', h('.pzone', {}, L, h('.row.center', {}, pill('Ajouter des photos', async () => { files.push(...await pickFiles(true)); L.peint(); }, { icon: 'ph:plus' })), h('.row.center', {}, seg([{ id: 'A4', label: 'A4' }, { id: 'A5', label: 'A5' }, { id: 'Letter', label: 'Letter' }, { id: 'photo', label: 'Taille de la photo' }], 'A4', v => { o.page = v; sens.hidden = marge.hidden = v === 'photo'; })), sens, marge, h('.row.center', {}, seg([{ id: 0, label: 'Léger' }, { id: 1, label: 'Normal' }, { id: 2, label: 'Impression' }], 1, v => { o.q = v; }))), 'Créer le PDF', async (p, stop) => {
    const { PDFDocument } = await PDFLib(), d = await PDFDocument.create(), T = { A4: [595.28, 841.89], A5: [419.53, 595.28], Letter: [612, 792] }; d.setProducer('Art'); d.setCreator('Art');
    for (const [i, f] of files.entries()) {
      if (stop()) return; let c; try { c = await fileToCanvas(f, [1400, 2400, 4000][o.q]); } catch { throw new Error(`${f.name} : image illisible.`); } const j = mkCanvas(c.width, c.height), x = j.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, j.width, j.height); x.drawImage(c, 0, 0);
      const im = await d.embedJpg(await (await toBlob(j, 'image/jpeg', [.72, .86, .94][o.q])).arrayBuffer()), r = c.width / c.height; c.width = j.width = 1;
      if (o.page === 'photo') { const k = Math.min(1, 14000 / Math.max(im.width, im.height) / .75) * .75, g = d.addPage([im.width * k, im.height * k]); g.drawImage(im, { x: 0, y: 0, width: im.width * k, height: im.height * k }); }
      else { let [w, H] = T[o.page]; if (o.sens === 'l' || o.sens === 'auto' && r > 1) [w, H] = [H, w]; const m = o.marge * 72 / 25.4, k = Math.min((w - 2 * m) / im.width, (H - 2 * m) / im.height); d.addPage([w, H]).drawImage(im, { x: (w - im.width * k) / 2, y: (H - im.height * k) / 2, width: im.width * k, height: im.height * k }); } p((i + 1) / files.length);
    }
    const b = new Blob([await d.save()], { type: 'application/pdf' }); telecharge(b, (files.length > 1 ? 'Photos' : propre(nomDe(files[0]))) + '.pdf'); toast(`PDF enregistré · ${files.length} page${s(files.length)} (${poids(b.size)}).`);
  }); W.info.textContent = `${files.length} page${s(files.length)}`; W.d.fin = () => urls.forEach(URL.revokeObjectURL);
}
export async function pdfVersImages() {
  const [f] = await pickFiles(false, PDF); if (!f) return; const o = { dpi: 150, f: 'jpeg' }, quoi = h('input.search', { placeholder: 'Toutes les pages, ou 1-3, 5', 'aria-label': 'Pages à convertir' }), vues = h('.pvues'); let doc, tache;
  const W = fenetre('PDF vers images', h('.pzone', {}, h('p', {}, f.name), vues, quoi, h('.row.center', {}, seg([{ id: 96, label: 'Écran' }, { id: 150, label: 'Normal' }, { id: 300, label: 'Impression' }], 150, v => { o.dpi = v; })), h('.row.center', {}, seg([{ id: 'jpeg', label: 'JPG' }, { id: 'png', label: 'PNG' }], 'jpeg', v => { o.f = v; }))), 'Télécharger les images', async (p, stop) => {
    const L = quoi.value.trim() ? [...new Set(plages(quoi.value, doc.numPages).flat())] : Array.from({ length: doc.numPages }, (_, i) => i), z = zip(); let b, n = 0; const nom = propre(nomDe(f)), ext = o.f === 'png' ? 'png' : 'jpg';
    for (const i of L) { if (stop()) return; W.info.textContent = `Page ${i + 1}…`; const c = await rend(i + 1, v => o.dpi / 72 * Math.min(1, Math.sqrt(16.7e6 / (v.width * v.height)) / (o.dpi / 72), 8000 / Math.max(v.width, v.height) / (o.dpi / 72))); b = await toBlob(c, 'image/' + o.f, .92); c.width = c.height = 1; await z.ajoute(`${nom} - ${String(i + 1).padStart(String(doc.numPages).length, '0')}.${ext}`, b); p(++n / L.length); }
    if (stop()) return; const seul = L.length === 1; if (!seul) b = z.fin(); telecharge(b, seul ? `${nom} - ${L[0] + 1}.${ext}` : nom + '.zip'); toast(`${L.length} image${s(L.length)} enregistrée${s(L.length)} (${poids(b.size)}).`); W.info.textContent = `${doc.numPages} page${s(doc.numPages)}`;
  });
  const rend = async (n, ech) => { const g = await doc.getPage(n), v = g.getViewport({ scale: ech(g.getViewport({ scale: 1 })) }), c = mkCanvas(v.width, v.height); await g.render({ canvas: c, viewport: v, background: '#ffffff' }).promise; g.cleanup(); return c; };
  W.go.disabled = true; W.info.textContent = 'Ouverture du PDF…'; W.d.fin = () => tache?.destroy();
  try {
    const m = await PDFJS(); tache = m.getDocument({ data: await f.arrayBuffer(), cMapUrl: '/pdf/cmaps/', cMapPacked: true, standardFontDataUrl: '/pdf/standard_fonts/', wasmUrl: '/pdf/wasm/', iccUrl: '/pdf/iccs/' }); doc = await tache.promise; W.info.textContent = `${doc.numPages} page${s(doc.numPages)}`; W.go.disabled = false;
    for (let i = 1; i <= Math.min(doc.numPages, 12) && W.d.isConnected; i++) vues.append(await rend(i, v => 180 / Math.max(v.width, v.height)));
  } catch (e) { if (!W.d.isConnected) return; console.warn(e); W.info.textContent = e.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : 'Ce PDF n’est pas lisible.'; }
}
export async function fusionnePdf() {
  const files = await pickFiles(true, PDF); if (!files.length) return; let W; const L = liste(files, () => icon('ph:file-pdf'), () => { if (W) W.go.disabled = files.length < 2; });
  W = fenetre('Fusionner des PDF', h('.pzone', {}, L, h('.row.center', {}, pill('Ajouter un PDF', async () => { files.push(...await pickFiles(true, PDF)); L.peint(); }, { icon: 'ph:plus' })), h('p.hint', {}, 'Les pages se suivent dans l’ordre de la liste.')), 'Fusionner', async (p, stop) => {
    const { PDFDocument } = await PDFLib(), d = await PDFDocument.create(); for (const [i, f] of files.entries()) { if (stop()) return; const a = await charge(f); (await d.copyPages(a, a.getPageIndices())).forEach(g => d.addPage(g)); p((i + 1) / files.length); }
    const b = new Blob([await d.save()], { type: 'application/pdf' }); telecharge(b, propre(nomDe(files[0])) + ' - fusion.pdf'); toast(`PDF enregistré · ${d.getPageCount()} pages (${poids(b.size)}).`);
  }); W.go.disabled = files.length < 2;
}
export async function decoupePdf() {
  const [f] = await pickFiles(false, PDF); if (!f) return; let a; const o = { m: 'garde' }, quoi = h('input.search', { placeholder: 'Par exemple 1-3, 5', 'aria-label': 'Pages' }), aide = h('p.hint'), dit = () => { quoi.hidden = o.m === 'une'; aide.textContent = { garde: 'Un seul PDF avec ces pages, dans cet ordre.', parts: 'Un PDF par groupe séparé par une virgule.', une: 'Un PDF par page, dans un ZIP.' }[o.m]; };
  const W = fenetre('Découper un PDF', h('.pzone', {}, h('p', {}, f.name), h('.row.center.wrap', {}, seg([{ id: 'garde', label: 'Extraire' }, { id: 'parts', label: 'Par groupes' }, { id: 'une', label: 'Page par page' }], 'garde', v => { o.m = v; dit(); })), quoi, aide), 'Découper', async (p, stop) => {
    const { PDFDocument } = await PDFLib(), n = a.getPageCount(), G = o.m === 'une' ? a.getPageIndices().map(i => [i]) : o.m === 'garde' ? [plages(quoi.value, n).flat()] : plages(quoi.value, n), z = zip(), nom = propre(nomDe(f)); let b, fic;
    for (const [i, g] of G.entries()) { if (stop()) return; const d = await PDFDocument.create(); (await d.copyPages(a, g)).forEach(x => d.addPage(x)); b = new Blob([await d.save()], { type: 'application/pdf' }); fic = `${nom} - ${g.length > 1 ? `pages ${g[0] + 1}-${g.at(-1) + 1}` : `page ${g[0] + 1}`}.pdf`; if (o.m === 'garde') fic = `${nom} - extrait.pdf`; await z.ajoute(fic, b); p((i + 1) / G.length); }
    if (G.length > 1) { b = z.fin(); fic = nom + '.zip'; } telecharge(b, fic); toast(`${G.length} PDF enregistré${s(G.length)} (${poids(b.size)}).`);
  }); dit(); W.go.disabled = true; W.info.textContent = 'Ouverture du PDF…'; try { a = await charge(f); W.info.textContent = `${a.getPageCount()} page${s(a.getPageCount())}`; W.go.disabled = false; } catch (e) { W.info.textContent = e.message; }
}
/** Allège un PDF : seules les images sont réduites, le texte reste du texte. */
export async function compressePdf() {
  const [f] = await pickFiles(false, PDF); if (!f) return; let a; const o = { q: 1 }; const W = fenetre('Compresser un PDF', h('.pzone', {}, h('p', {}, f.name), h('.row.center', {}, seg([{ id: 0, label: 'Très léger' }, { id: 1, label: 'Équilibré' }, { id: 2, label: 'Belle qualité' }], 1, v => { o.q = v; })), h('p.hint', {}, 'Les photos du PDF sont réduites. Le texte reste net et sélectionnable.')), 'Compresser', async (p, stop) => {
    const { PDFName: N, PDFRawStream, decodePDFRawStream } = await PDFLib(), d = await charge(f), L = d.context.enumerateIndirectObjects().filter(([, x]) => x instanceof PDFRawStream && x.dict.lookup(N.of('Subtype')) === N.of('Image')), cote = [1000, 1700, 2600][o.q], qual = [.5, .7, .82][o.q]; let n = 0, i = 0;
    for (const [ref, x] of L) { if (stop()) return; p(++i / (L.length + 1)); const D = x.dict, get = k => D.lookup(N.of(k)), nom = v => v?.toString(), w = get('Width')?.asNumber?.(), H = get('Height')?.asNumber?.(), filtre = nom(get('Filter')), cs = get('ColorSpace'), csN = nom(cs), nc = csN === '/DeviceRGB' ? 3 : csN === '/DeviceGray' ? 1 : cs?.lookup && nom(cs.lookup(0)) === '/ICCBased' ? cs.lookup(1)?.dict?.lookup(N.of('N'))?.asNumber?.() : 0; if (!w || !H || w * H < 4000 || ![1, 3].includes(nc) || get('ImageMask') || get('Decode') || get('Mask') || nom(get('BitsPerComponent')) !== '8') continue;
      let c; try { if (/^(\[ )?\/DCTDecode( \])?$/.test(filtre)) { const b = await createImageBitmap(new Blob([x.contents], { type: 'image/jpeg' }), { colorSpaceConversion: 'none', imageOrientation: 'none' }); const k = Math.min(1, cote / Math.max(b.width, b.height)); c = mkCanvas(b.width * k, b.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close(); }
        else if (/^(\[ )?\/FlateDecode( \])?$/.test(filtre)) { const b = decodePDFRawStream(x).decode(); if (b.length < w * H * nc) continue; const im = new ImageData(w, H); for (let j = 0, q = 0; j < w * H; j++) { im.data[j * 4] = b[q]; im.data[j * 4 + 1] = b[nc > 1 ? q + 1 : q]; im.data[j * 4 + 2] = b[nc > 1 ? q + 2 : q]; im.data[j * 4 + 3] = 255; q += nc; } const t = mkCanvas(w, H); t.getContext('2d').putImageData(im, 0, 0); const k = Math.min(1, cote / Math.max(w, H)); c = mkCanvas(w * k, H * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, c.width, c.height); t.width = 1; } else continue; } catch (e) { console.warn(e); continue; }
      const j = new Uint8Array(await (await toBlob(c, 'image/jpeg', qual)).arrayBuffer()), W2 = c.width, H2 = c.height; c.width = 1; if (j.length > x.contents.length * .92) continue; const E = D.clone(d.context); for (const k of ['DecodeParms', 'Length']) E.delete(N.of(k)); E.set(N.of('Filter'), N.of('DCTDecode')); E.set(N.of('Width'), d.context.obj(W2)); E.set(N.of('Height'), d.context.obj(H2)); if (nc === 1) E.set(N.of('ColorSpace'), N.of('DeviceRGB')); d.context.assign(ref, PDFRawStream.of(E, j)); n++; }
    const b = new Blob([await d.save({ useObjectStreams: true })], { type: 'application/pdf' }); if (b.size > f.size * .98) { W.info.textContent = `Ce PDF est déjà léger (${poids(f.size)}) : rien à gagner.`; return; } telecharge(b, propre(nomDe(f)) + ' - léger.pdf'); W.info.textContent = `${poids(f.size)} → ${poids(b.size)} · ${n} image${s(n)} réduite${s(n)}`;
  }); W.go.disabled = true; W.info.textContent = 'Ouverture du PDF…'; try { a = await charge(f); W.info.textContent = `${a.getPageCount()} page${s(a.getPageCount())} · ${poids(f.size)}`; W.go.disabled = false; } catch (e) { W.info.textContent = e.message; }
}
export function outilsPdf() {
  const b = (n, sub, ic, fn) => h('button.act', { type: 'button', onclick: () => { d.close(); fn().catch(e => { console.error(e); toast(e.message); }); } }, icon(ic), h('span', {}, h('b', {}, n), h('small', {}, sub)));
  const d = dialog('PDF', [h('.acts', {}, b('Photos vers PDF', 'Une page par photo', 'ph:images', imagesVersPdf), b('PDF vers JPG', 'Une image par page', 'ph:file-image', pdfVersImages), b('Fusionner', 'Plusieurs PDF en un', 'ph:stack-plus', fusionnePdf), b('Découper', 'Garder ou séparer des pages', 'ph:scissors', decoupePdf), b('Compresser', 'Alléger les photos', 'ph:arrows-in', compressePdf)), h('p.hint', {}, 'Tes fichiers restent sur ton appareil.')]); d.classList.add('cr');
}

// Outils photo appuyés sur des modèles locaux : coloriser, grain, flou de bougé, ombres, peinture, objets.
import { def, startTool, refresh } from '../editor.js';
import { ed, bmp, addBitmap, bitmaps, mkCanvas, resized, layer, clamp, clone, newLayer, fileToCanvas, proxy, PROXY } from '../state.js';
import { h, dial, seg, pill, toast, pickFiles, btn, rail } from '../ui.js';
import { copy } from '../gl.js';
import { render } from '../stage.js';
import { bmpM } from '../render.js';
import { inv, scaleOf, overlay, cursorRing, sizeDial } from './brush.js';
import { bruit } from './couleur.js';
import * as ai from '../ai.js';

const rate = (quoi, e) => { if (e.cancelled) return; console.error(e); toast(`${quoi} : ${/introuvable/.test(e.message) ? 'le modèle n’est pas installé sur ce serveur' : e.message}`); };
/** Remplace l'image du calque par rend(source) et garde l'original pour comparer. mele(o) redessine à partir de réglages. */
function resultat(l0, title, body, rend, fini) {
  const src = bmp(l0.bmp), L = () => layer(l0.id), b0 = l0.bmp; let vu = null, raf; const petit = resized(src, PROXY);
  const maj = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const l = L(); if (!l) return; const c = rend(petit); if (vu) bitmaps.delete(vu); vu = null; if (c) { vu = addBitmap(c, src._opaque); l.bmp = vu; } else l.bmp = b0; refresh(); }); };
  startTool({ title, body: el => { body(el, maj); maj(); }, cancel() { cancelAnimationFrame(raf); if (vu) bitmaps.delete(vu); }, apply() { cancelAnimationFrame(raf); if (vu) bitmaps.delete(vu); const l = L(), c = (fini || rend)(src); if (!c) { l.bmp = b0; return; } c._opaque = src._opaque; l.bmp = addBitmap(c, src._opaque); } });
}
const etire = (im, w, H) => { const c = mkCanvas(w, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, H); return c; };
const garde = (c, src) => { if (!src._opaque) { const x = c.getContext('2d'); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; } return c; };

/* ---------- coloriser ---------- */
def({ id: 'colorise', label: 'Coloriser', icon: 'ph:paint-bucket', needs: 'image', async open(l0) {
  let t; try { t = await ai.colorise(bmp(l0.bmp)); } catch (e) { return rate('Mise en couleur impossible', e); } if (layer(l0.id) !== l0) return; const o = { k: .85, ch: 0 };
  const f = im => { if (!o.k) return null; const c = copy(im), x = c.getContext('2d'); x.globalCompositeOperation = 'color'; x.imageSmoothingQuality = 'high'; x.globalAlpha = o.k; x.drawImage(t, 0, 0, c.width, c.height); if (o.ch) { x.globalCompositeOperation = 'soft-light'; x.globalAlpha = Math.abs(o.ch) * .5; x.fillStyle = o.ch > 0 ? '#ff9a3c' : '#3c8cff'; x.fillRect(0, 0, c.width, c.height); } return garde(c, im); };
  resultat(l0, 'Coloriser', (el, maj) => el.append(h('.dials.two', {}, dial({ label: 'Couleurs', min: 0, max: 100, def: 85, value: 85, unit: ' %', oninput: v => { o.k = v / 100; maj(); } }), dial({ label: 'Chaleur', min: -100, max: 100, value: 0, oninput: v => { o.ch = v / 100; maj(); } })), h('p.hint', {}, 'Les couleurs sont devinées : elles sont plausibles, pas forcément celles d’origine.')), f);
} });

/* ---------- grain ---------- */
def({ id: 'grain', label: 'Débruiter IA', icon: 'ph:sparkle', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp), n = bruit(src), auto = clamp(n / 255 * 1.35, .03, .2), F = { leger: auto * .6, normal: auto, fort: Math.min(.3, auto * 1.8) }, faits = {}; let mode = 'normal', k = .9;
  const calcule = async m => faits[m] ||= await ai.debruite(src, F[m]); try { await calcule(mode); } catch (e) { return rate('Réduction du grain impossible', e); } if (layer(l0.id) !== l0) return;
  const f = im => { if (!k) return null; const c = copy(im), x = c.getContext('2d'); x.globalAlpha = k; x.imageSmoothingQuality = 'high'; x.drawImage(faits[mode], 0, 0, c.width, c.height); return garde(c, im); };
  resultat(l0, 'Débruiter', (el, maj) => { const s = seg([{ id: 'leger', label: 'Léger' }, { id: 'normal', label: 'Normal' }, { id: 'fort', label: 'Fort' }], mode, async m => { try { await calcule(m); mode = m; maj(); } catch (e) { s.set(mode); rate('Réduction du grain impossible', e); } }); el.append(h('.row.center', {}, s), dial({ label: 'Mélange', min: 0, max: 100, def: 90, value: 90, unit: ' %', oninput: v => { k = v / 100; maj(); } }), n < 2.5 ? h('p.hint', {}, 'Cette photo a déjà peu de grain.') : ''); }, f);
} });

/* ---------- flou de bougé ---------- */
def({ id: 'deflou', label: 'Corriger le bougé', icon: 'ph:target', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp), faits = {}; let cote = 1000, k = 1; const max = Math.max(src.width, src.height), calcule = async c => { if (!faits[c]) { const s = resized(src, c); s._opaque = src._opaque; faits[c] = await ai.deflou(s); } return faits[c]; };
  try { await calcule(cote); } catch (e) { return rate('Correction impossible', e); } if (layer(l0.id) !== l0) return;
  const f = im => { if (!k) return null; const r = faits[cote], c = etire(im, r.width, r.height), x = c.getContext('2d'); x.globalAlpha = k; x.drawImage(r, 0, 0); return garde(c, im); };
  resultat(l0, 'Corriger le bougé', (el, maj) => { const s = seg([{ id: 1000, label: 'Rapide' }, { id: 2000, label: 'Précis' }], cote, async c => { try { await calcule(c); cote = c; maj(); } catch (e) { s.set(cote); rate('Correction impossible', e); } }); el.append(max > 1100 ? h('.row.center', {}, s) : '', dial({ label: 'Force', min: 0, max: 100, def: 100, value: 100, unit: ' %', oninput: v => { k = v / 100; maj(); } }), h('p.hint', {}, `Rattrape un bougé léger ou moyen.${max > 2000 ? ' La photo est ramenée à 2000 px au plus.' : ''} Précis peut prendre plusieurs minutes.`)); }, f);
} });

/* ---------- ombres ---------- */
def({ id: 'ombres', label: 'Ombres', icon: 'ph:sun-dim', needs: 'image', open(l0) {
  const src = bmp(l0.bmp), b0 = l0.bmp, L = () => layer(l0.id), km = Math.min(1, 700 / Math.max(src.width, src.height)), m = mkCanvas(src.width * km, src.height * km), x = m.getContext('2d', { willReadFrequently: true }), st = { size: 60, size0: 60 }; let last, hov = null, vu = null, force = 1, gestes = [], dirty = false, R = null;
  const rayon = () => st.size / 2 / (ed.view.k * scaleOf(L())) * (bmp(L().bmp).width / src.width) * km, to = p => { const q = inv(L())(p), k = m.width / bmp(L().bmp).width; return { x: q.x * k, y: q.y * k }; };
  const trait = (a, b) => { x.strokeStyle = '#ffb02e'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = rayon() * 2; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + .01, b.y); x.stroke(); dirty = true; };
  /** Carte de gain : pour chaque point peint, la part d'ombre se lit entre la clarté moyenne de l'ombre et celle de la lumière. La pénombre est donc reprise en proportion. */
  const calcule = () => {
    const w = m.width, H = m.height, c = mkCanvas(w, H), y = c.getContext('2d', { willReadFrequently: true }), n = w * H; y.drawImage(resized(src, 700), 0, 0, w, H); const d = y.getImageData(0, 0, w, H).data, a = x.getImageData(0, 0, w, H).data, v = new Float32Array(n), t = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
    // Clarté un peu lissée, pour ne pas prendre la texture pour de l'ombre.
    const r = 2; for (const [dx, dy] of [[1, 0], [0, 1]]) { for (let Y = 0; Y < H; Y++) for (let X = 0; X < w; X++) { let q = 0; for (let k = -r; k <= r; k++) q += v[clamp(Y + dy * k, 0, H - 1) * w + clamp(X + dx * k, 0, w - 1)]; t[Y * w + X] = q / (2 * r + 1); } v.set(t); }
    const G = new Float64Array(256); let N = 0, tot = 0; for (let i = 0; i < n; i++) if (a[i * 4 + 3] > 100) { G[v[i] | 0]++; N++; tot += v[i] | 0; } if (N < 30) return null;
    let wB = 0, sB = 0, mieux = 0, T = 0; for (let i = 0; i < 256; i++) { wB += G[i]; if (!wB || wB === N) continue; sB += i * G[i]; const e = wB * (N - wB) * (sB / wB - (tot - sB) / (N - wB)) ** 2; if (e > mieux) { mieux = e; T = i; } }
    const quant = (de, a, q) => { let s = 0, k = 0; for (let i = de; i <= a; i++) s += G[i]; for (let i = de; i <= a; i++) { k += G[i]; if (k >= s * q) return i; } return a; }, so = quant(0, T, .5), cl = quant(T + 1, 255, .5), S = [0, 0, 0, 0], C = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) if (a[i * 4 + 3] > 100) { const z = v[i] <= so ? S : v[i] >= cl ? C : null; if (z) { for (let k = 0; k < 3; k++) z[k] += d[i * 4 + k]; z[3]++; } } if (!S[3] || !C[3] || cl - so < 6) return null;
    const g = [0, 1, 2].map(k => clamp(1 - (S[k] / S[3]) / (C[k] / C[3]), 0, .85)), I = y.createImageData(w, H); for (let i = 0; i < n; i++) { const o = clamp((cl * .985 - v[i]) / (cl * .985 - so), 0, 1) * a[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) I.data[i * 4 + k] = g[k] * o * 255; I.data[i * 4 + 3] = 255; } y.putImageData(I, 0, 0); return c;
  };
  // « color-dodge » divise par 1 − carte : exactement le gain voulu.
  const rend = im => { if (!R || !force) return null; const c = copy(im), z = c.getContext('2d'); z.globalCompositeOperation = 'color-dodge'; z.globalAlpha = force; z.imageSmoothingQuality = 'high'; z.drawImage(R, 0, 0, im.width, im.height); z.globalAlpha = 1; return garde(c, im); };
  const montre = () => { const l = L(); if (vu) bitmaps.delete(vu); vu = null; const c = rend(resized(src, PROXY)); if (c) { vu = addBitmap(c, src._opaque); l.bmp = vu; } else l.bmp = b0; refresh(); };
  const fait = () => { R = calcule(); if (!R) toast('Peins l’ombre et un peu de la partie éclairée autour.'); montre(); };
  startTool({ title: 'Ombres', undo: () => { const u = gestes.pop(); if (!u) return false; x.clearRect(0, 0, m.width, m.height); x.drawImage(u, 0, 0); dirty = gestes.length > 0; R = dirty ? calcule() : null; montre(); return true; },
    stage: { multi: true, down(p) { gestes.push(copy(m)); if (gestes.length > 12) gestes.shift(); last = to(p); trait(last, last); hov = p; render(); }, move(p) { const q = to(p); trait(last, q); last = q; hov = p; render(); }, up(p, c) { hov = null; if (c) { const u = gestes.pop(); x.clearRect(0, 0, m.width, m.height); x.drawImage(u, 0, 0); render(); } else fait(); }, hover(p) { hov = p; render(); }, draw(X) { if (!ed.tool.compare && (hov || !R)) overlay(X, L(), m, .4); cursorRing(X, hov, st.size / 2); } },
    body(el) { el.append(h('.dials.two', {}, sizeDial(st), dial({ label: 'Force', min: 0, max: 100, def: 100, value: 100, unit: ' %', oninput: v => { force = v / 100; montre(); } })), h('p.hint', {}, 'Peins l’ombre et un peu de la partie éclairée autour. Marche bien sur un mur, un sol, une feuille.')); },
    cancel() { if (vu) bitmaps.delete(vu); }, apply() { if (vu) bitmaps.delete(vu); const l = L(); l.bmp = b0; if (!R || !force) return; const c = rend(src); l.bmp = addBitmap(c, src._opaque); } });
} });

/* ---------- peinture ---------- */
const STYLES = [['nuit', 'Nuit étoilée'], ['vague', 'La vague'], ['cri', 'Le cri'], ['nympheas', 'Nymphéas'], ['kandinsky', 'Abstrait'], ['baiser', 'Le baiser']];
def({ id: 'peinture', label: 'Style d’un tableau', icon: 'ph:paint-brush', needs: 'image', async open(l0) {
  const src = bmp(l0.bmp), faits = new Map(); let cle = null, force = 1, teinte = 1, perso = null; const cote = Math.min(1280, Math.max(src.width, src.height));
  const f = im => { const r = faits.get(cle); if (!r || !force) return null; const c = etire(im, r.width, r.height), x = c.getContext('2d'); x.globalAlpha = force; x.drawImage(r, 0, 0); if (teinte < 1) { x.globalCompositeOperation = 'color'; x.globalAlpha = 1 - teinte; x.drawImage(im, 0, 0, c.width, c.height); } return garde(c, im); };
  resultat(l0, 'Style d’un tableau', (el, maj) => {
    const cs = [], marque = () => cs.forEach(([id, b]) => { b.classList.toggle('on', id === cle); b.setAttribute('aria-pressed', String(id === cle)); }), peint = async (id, lit) => { if (!faits.has(id)) try { faits.set(id, await ai.style(src, await lit(), 1, cote)); } catch (e) { return rate('Peinture impossible', e); } cle = id; marque(); maj(); };
    const carte = (id, n, im, fn) => { const c = mkCanvas(132, 132), b = h('button.card', { type: 'button', 'aria-label': n, 'aria-pressed': 'false', onclick: fn }, c, h('span.lb', {}, n)), met = q => { const k = Math.max(132 / q.width, 132 / q.height); c.getContext('2d').drawImage(q, 66 - q.width * k / 2, 66 - q.height * k / 2, q.width * k, q.height * k); }; if (im) im.then(met).catch(() => {}); cs.push([id, b]); b.met = met; return b; };
    const P = STYLES.map(([id, n]) => { const lit = () => fetch(`/styles/${id}.jpg`).then(r => { if (!r.ok) throw new Error('image introuvable'); return r.blob(); }).then(b => fileToCanvas(b, 512)), p = lit(); return carte(id, n, p, () => peint(id, () => p)); });
    const mien = carte('mien', 'Mon image', null, async () => { const [g] = await pickFiles(false); if (!g) return; try { perso = await fileToCanvas(g, 900); } catch (e) { return toast(e.message); } mien.met(perso); faits.delete('mien'); peint('mien', async () => perso); });
    el.append(rail([carte(null, 'Original', Promise.resolve(proxy(l0.bmp)), () => { cle = null; marque(); maj(); }), ...P, mien], 'cards'), h('.dials.two', {}, dial({ label: 'Force', min: 0, max: 100, def: 100, value: 100, unit: ' %', oninput: v => { force = v / 100; maj(); } }), dial({ label: 'Couleurs', min: 0, max: 100, def: 100, value: 100, unit: ' %', oninput: v => { teinte = v / 100; maj(); } }))); marque();
  }, f);
} });

/* ---------- objets en calques ---------- */
def({ id: 'objets', label: 'Séparer les objets', icon: 'ph:stack-simple', needs: 'image', async open(l0) {
  if (l0.slot || l0.tex || l0.flare) return toast('Choisis une photo hors collage.'); const src = bmp(l0.bmp), L = () => layer(l0.id); let touche; try { touche = await ai.objets(src); } catch (e) { return rate('Repérage impossible', e); } if (layer(l0.id) !== l0) return;
  const COUL = ['#ff2d55', '#2b8cff', '#1fc16b', '#ffb02e', '#a259ff', '#00c2c7'], O = [{ P: [], m: null }]; let cur = 0, plus = true, occupe = false, liste, bouche = true;
  const net = m => { const d = m.getContext('2d').getImageData(0, 0, m.width, m.height), c = mkCanvas(m.width, m.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = clamp((d.data[i] / 255 - .35) / .35, 0, 1) * 255; c.getContext('2d').putImageData(d, 0, 0); return c; };
  const teint = (m, c) => { const o = copy(m), x = o.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, o.width, o.height); return o; };
  const calcule = async o => { if (!o.P.length) { o.m = o.t = null; return; } const m = net(await touche(o.P)); o.m = m; o.t = teint(m, o.c); }; O[0].c = COUL[0];
  const peint = () => { liste?.replaceChildren(...O.map((o, i) => h('.logob', {}, pill(`Objet ${i + 1}`, () => { cur = i; peint(); }, { on: i === cur }), O.length > 1 ? btn(`Retirer l’objet ${i + 1}`, 'ph:x', () => { O.splice(i, 1); cur = Math.min(cur, O.length - 1); peint(); render(); }, 'ibtn sm') : '')), O.length < 6 ? pill('Autre objet', () => { if (!O[cur].P.length) return toast('Touche d’abord un objet sur la photo.'); O.push({ P: [], m: null, c: COUL.find(c => !O.some(o => o.c === c)) }); cur = O.length - 1; plus = true; s.set(true); peint(); }, { icon: 'ph:plus' }) : ''); };
  const s = seg([{ id: true, label: 'Ajouter' }, { id: false, label: 'Enlever' }], true, v => { plus = v; });
  startTool({ title: 'Séparer les objets', undo: () => { const o = O[cur]; if (!o?.P.length || occupe) return false; o.P.pop(); calcule(o).then(render); return true; },
    stage: { async tap(p) { if (occupe) return; const q = inv(L())(p), x = q.x / src.width, y = q.y / src.height, o = O[cur]; if (x < 0 || y < 0 || x > 1 || y > 1) return; if (!plus && !o.P.length) return toast('Touche d’abord l’objet à garder.'); occupe = true; o.P.push({ x, y, plus }); try { await calcule(o); } catch (e) { o.P.pop(); rate('Repérage impossible', e); } finally { occupe = false; } render(); },
      draw(X) { if (ed.tool.compare) return; for (const o of O) if (o.t) overlay(X, L(), o.t, .5); X.save(); for (const q of O[cur].P) { const z = new DOMMatrix().translate(ed.view.x, ed.view.y).scale(ed.view.k).multiply(bmpM(L())).transformPoint(new DOMPoint(q.x * src.width, q.y * src.height)); X.beginPath(); X.arc(z.x, z.y, 6, 0, 7); X.fillStyle = q.plus ? '#1fc16b' : '#e5202b'; X.fill(); X.lineWidth = 2; X.strokeStyle = '#fff'; X.stroke(); } X.restore(); } },
    body(el) { liste = h('.row.center.wrap'); peint(); el.append(liste, h('.row.center.wrap', {}, s, pill('Reboucher le fond', e => { bouche = !bouche; e.currentTarget.setAttribute('aria-pressed', String(bouche)); }, { on: true })), h('p.hint', {}, 'Touche un objet. S’il en manque un bout, touche-le aussi. « Enlever » retire ce qui dépasse.')); },
    async apply() {
      const F = O.filter(o => o.m); if (!F.length) { toast('Touche un objet sur la photo.'); return false; } const l = L(), M = bmpM(l), at = ed.doc.layers.indexOf(l), neufs = [];
      for (const [i, o] of F.entries()) { const c = mkCanvas(src.width, src.height), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(o.m, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.drawImage(src, 0, 0); if (l.mask && bmp(l.mask)) { x.globalCompositeOperation = 'destination-in'; x.drawImage(bmp(l.mask), 0, 0, c.width, c.height); }
        // Le calque est rogné sur l'objet, sans bouger à l'écran.
        const b = cadre(o.m), X = b.x * src.width, Y = b.y * src.height, w = b.w * src.width, H = b.h * src.height, r = mkCanvas(w, H); r.getContext('2d').drawImage(c, X, Y, w, H, 0, 0, r.width, r.height); const q = M.transformPoint(new DOMPoint(X + w / 2, Y + H / 2)); neufs.push(newLayer('image', { name: `Objet ${i + 1}`, bmp: addBitmap(r), w: w * l.w / src.width, h: H * l.h / src.height, x: q.x, y: q.y, rot: l.rot, fx: l.fx, fy: l.fy, adj: clone(l.adj || null), lut: clone(l.lut || null), efx: clone(l.efx || null) })); }
      if (bouche) { const t = mkCanvas(F[0].m.width, F[0].m.height), x = t.getContext('2d'), R = Math.max(2, Math.min(t.width, t.height) * .014); for (const o of F) { x.drawImage(o.m, 0, 0); for (let a = 0; a < 16; a++) x.drawImage(o.m, Math.cos(a * Math.PI / 8) * R, Math.sin(a * Math.PI / 8) * R); } const f = await ai.erase(src, t, 'Reconstruction derrière les objets…'); if (f) l.bmp = addBitmap(f, src._opaque); }
      ed.doc.layers.splice(at + 1, 0, ...neufs); ed.sel = neufs.at(-1).id;
    }, done: ok => ok && toast('Chaque objet est maintenant un calque à déplacer.') });
} });
/** Cadre utile d'un masque, en fractions, avec une petite marge. */
function cadre(m) { const w = m.width, H = m.height, d = m.getContext('2d').getImageData(0, 0, w, H).data; let a = w, b = H, e = -1, f = -1; for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } if (e < 0) return { x: 0, y: 0, w: 1, h: 1 }; a = Math.max(0, a - 2); b = Math.max(0, b - 2); e = Math.min(w, e + 3); f = Math.min(H, f + 3); return { x: a / w, y: b / H, w: (e - a) / w, h: (f - b) / H }; }

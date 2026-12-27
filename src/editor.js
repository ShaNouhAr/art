// Écran d'édition : barres, rail d'outils contextuel, cycle de vie des outils.
import { repond } from './catalogue.js';
import { ed, on, emit, clone, commit, go, selected, layer, target, baseLayer, select, removeLayer, addLayer, uid, changed, saveNow, bmp, isTouch } from './state.js';
import { h, icon, btn, round, rail, toast, menu, reveal } from './ui.js';
import { initStage, render, fit, fondu } from './stage.js';
import { anime, sort, entre } from './mouv.js';
import { renderDoc, dropCaches, cuit } from './render.js';

const TOOLS = new Map();
export const def = t => TOOLS.set(t.id, t);
let inl, gommeB, dlB, root, head, panel, sheet, dock, top, layersBox, nameEl, undoB, redoB, snap, cur, ctxbar;

export const refresh = () => { changed(); if (direct) valideBientot(); };

/** Empreinte d'un document sans les champs vides : valider sans rien changer n'ajoute pas d'étape. */
const sig = d => JSON.stringify(d, (k, v) => v == null ? undefined : v);
/** Ouvre un outil. t : {title, body(el), stage, apply, cancel, live} */
export function startTool(t) {
  if (enDirect) return poseDirect(t);
  if (cur) endTool(false);
  snap = t.before || { doc: clone(ed.doc), sel: ed.sel }; cur = t; ed.tool = t.stage || {}; ed.tool.lockSel ??= true;
  const zl = t.title !== 'Zone active' && target()?.zone, body = h('.pbody', {}, zl && LIMITES.has(actif) ? h('p.hint', {}, 'Limité à la zone active : ' + zl.n) : ''), ok = h('button.ok', { type: 'button', onclick: () => endTool(true) }, 'Appliquer');
  const cmp = t.compare !== false && h('button.ibtn', { type: 'button', 'aria-label': 'Maintenir pour comparer', title: 'Maintenir pour comparer' }, icon('ph:square-split-horizontal'));
  if (cmp) { const d0 = () => { if (cur !== t || cmp._d) return; cmp._d = ed.doc; ed.doc = clone(snap.doc); ed.tool.compare = true; t.onCompare?.(true); render(); }, d1 = () => { if (!cmp._d) return; ed.doc = cmp._d; cmp._d = null; ed.tool.compare = false; t.onCompare?.(false); render(); }; cmp.addEventListener('pointerdown', e => { cmp.setPointerCapture(e.pointerId); d0(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cmp.addEventListener(n, d1); cmp.addEventListener('contextmenu', e => e.preventDefault()); }
  head.replaceChildren(h('button.txt', { type: 'button', 'aria-label': 'Annuler', onclick: () => endTool(false) }, 'Annuler'), h('h2', {}, t.title), h('.pact', {}, t.actions, t.undo && btn('Annuler le dernier geste', 'ph:arrow-u-up-left', () => t.undo(), 'ibtn hundo'), cmp), ok); panel.replaceChildren(body); toggleSheet(false);
  root.classList.add('tooling'); root.classList.toggle('wide', !!t.tall); entre(head); entre(panel); dock.hidden = true;
  t.el = body; t.body?.(body); emit('tool'); render(); return body;
}
export async function endTool(ok, silent) {
  const t = cur; if (!t) return;
  try {
    if (ok) { const r = await t.apply?.(); if (r === false) return; } else t.cancel?.();
  } catch (e) { if (!e.cancelled) { console.error(e); toast(e.message); } if (ok) return; }
  if (cur !== t) return;
  cur = null; ed.tool = null; t.done?.(ok);
  if (!ok) { ed.doc = snap.doc; ed.sel = layer(snap.sel) ? snap.sel : null; }
  if (ok) { navigator.vibrate?.(8); anime(head.querySelector('.ok'), [{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }], 150); }
  sort(head); sort(panel); dock.hidden = false; root.classList.remove('tooling', 'wide');
  emit('select'); emit('tool');
  if (ok && sig(ed.doc) !== sig(snap.doc)) commit(); else render();
}
export const toolOpen = () => cur;
/** Outils qui gardent le cadre de l'image : la zone active les limite en direct. Les autres partent du résultat posé. */
const LIMITES = new Set(['adjust', 'looks', 'fx', 'ameliore', 'reference', 'accorde', 'restaure', 'hair', 'portrait', 'colorise', 'grain', 'deflou', 'ombres', 'peinture', 'heal', 'clone', 'erase', 'liquify', 'mask', 'cutout', 'fondvert']);
function fixe(l, id) { if (!l.zone || LIMITES.has(id)) return; Object.assign(l, cuit(l)); commit(); }
export async function openTool(id, arg) {
  const t = TOOLS.get(id); if (!t) return;
  if (cur) await endTool(true); if (cur) return;
  if (DIRECTS.has(id)) return ouvreDirect(id); fermeDirect(); suitApres();
  toggleSheet(false); actif = id;
  if (t.needs === 'image') {
    const l = target();
    if (!l) { const s = ed.doc.layers.find(l => l.slot && !l.bmp); if (s) { toast('Ajoute d’abord une photo.'); emit('fillslot', s); } else toast(ed.doc.layers.length ? 'Sélectionne une photo pour cet outil.' : 'Ajoute d’abord une photo.'); return; }
    if (l.hidden) return toast('Cette photo est masquée : affiche-la dans les calques.');
    if (selected() !== l && !l.base) select(l.id);
    fixe(l, id); return t.open(l, arg);
  }
  if (['turn', 'extend', 'swap'].includes(id)) for (const l of [...ed.doc.layers]) if (l.zone && (l.slot || l === (selected() || baseLayer()))) fixe(l, id);
  return t.open(selected(), arg);
}

/* ---------- réglages en direct ---------- */
/** Ces outils se règlent au-dessus de la barre, sans quitter l'objet : chaque geste devient une étape de l'historique. */
const DIRECTS = new Set(['op', 'blend', 'outline', 'shadow', 'color', 'textstyle', 'textline', 'highlight', 'curve', 'spacing', 'relief', 'shapefill', 'shapeline', 'cropshape', 'layout', 'colstyle', 'compo']);
/** Ceux-ci posent leur style dès l'ouverture : on ne les rouvre pas seuls après une annulation. */
const POSENT = new Set(['shadow', 'outline', 'relief']);
let direct = null, enDirect = false, doigt = false, poseT;
function poseDirect(t) { inl.replaceChildren(h('.pbody', {}, t.undo ? btn('Annuler le dernier geste', 'ph:arrow-u-up-left', () => t.undo(), 'ibtn') : '')); t.body?.(inl.firstChild); }
function ouvreDirect(id) {
  const t = TOOLS.get(id), s = selected(); toggleSheet(false); valideDirect(); direct = { id, sel: ed.sel }; actif = id;
  enDirect = true; try { t.open(s); } finally { enDirect = false; }
  inl.hidden = false; root.classList.add('inling'); marque(); valideBientot();
}
/** Une étape d'historique quand le doigt se lève, jamais pendant le geste. */
function valideDirect() { clearTimeout(poseT); if (!direct || !ed.doc || cur || doigt || sig(ed.doc) === sig(ed.hist[ed.hi])) return; commit(); }
const valideBientot = () => { clearTimeout(poseT); poseT = setTimeout(valideDirect, 180); };
function fermeDirect() { if (!direct) return; valideDirect(); direct = null; actif = null; inl.hidden = true; inl.replaceChildren(); root.classList.remove('inling'); marque(); }
/** Choix fait d'office quand un objet est touché, comme le premier réglage de sa barre. */
const PREMIER = { image: 'op', text: 'color', shape: 'shapefill', flare: 'op' };
function suitDirect() {
  if (!ed.doc || cur) return; const s = selected();
  const veut = s ? (s.slot ? null : s.flare ? PREMIER.flare : s.qr ? 'op' : PREMIER[s.type]) : ed.doc.collage ? 'layout' : ed.doc.libre && ed.doc.layers.some(l => l.type === 'image') ? 'compo' : null;
  if (direct && direct.sel === ed.sel && !s?.slot) return; const encore = direct && Number.isNaN(direct.sel) && (s ? !s.slot && !POSENT.has(direct.id) : direct.id === veut || ed.doc.collage && direct.id === 'colstyle') && direct.id;
  if (direct) { direct = null; inl.hidden = true; root.classList.remove('inling'); }
  if (encore || veut && TOOLS.has(veut)) ouvreDirect(encore || veut);
}

/* ---------- rail contextuel ---------- */
const MAIN = ['@outils', 'fx', '@retouche', 'stickers', 'text', 'addphoto', 'cutout', '|', 'brushes', 'border', 'texture', 'draw', 'flare', 'shapes', 'frame', 'bubble', 'banque'];
/** Retouche : une seule barre pour le visage, la peau et les cheveux. « outil:réglage » ouvre l'outil sur ce réglage. */
const RETOUCHE = [['portrait:auto', 'Auto', 'ph:magic-wand'], ['portrait', 'Visage', 'ph:smiley'], ['portrait:sk', 'Peau', 'ph:drop'], ['heal', 'Boutons', 'ph:bandaids'], ['portrait:maq', 'Maquillage', 'ph:mask-happy'], ['hair', 'Cheveux', 'ph:hair-dryer'], ['portrait:dark', 'Cernes', 'ph:moon'], ['portrait:eye', 'Yeux', 'ph:eye'], ['portrait:teeth', 'Dents', 'ph:tooth'], ['liquify', 'Affiner', 'ph:hand-swipe-right'], ['erase', 'Effacer', 'ph:broom']];
/** Tiroir « Outils » : des groupes courts, et une recherche qui couvre tout. */
const SHEET = [
  ['Bases', ['crop', 'adjust', 'looks', 'ameliore', 'curves', 'format', 'bg', 'expose', 'tilt', 'extend']],
  ['Sélection et découpe', ['select', 'limite', 'freecut', 'separate', 'morceaux', 'objets', 'fondvert']],
  ['Réparer', ['erase', 'clone', 'restaure', 'grain', 'deflou', 'ombres', 'upscale', 'colorise', 'anon']],
  ['Créatif', ['motion', 'disperse', 'drip', 'liquify', 'peinture', 'reference', 'accorde', 'anime', 'replay', 'style']],
  ['Projet', ['palette', 'marque', 'qr', 'identite', 'variantes', 'infini']],
];
/** Autres mots qui mènent aux outils dans la recherche. */
const MOTS = { crop: 'rogner couper pivoter perspective', adjust: 'luminosité contraste saturation exposition température', looks: 'filtre', fx: 'effet flou glitch néon bd', ameliore: 'automatique qualité', erase: 'supprimer enlever objet', cutout: 'fond arrière-plan sujet', heal: 'peau imperfection', portrait: 'visage maquillage dents yeux', liquify: 'affiner gonfler', bg: 'arrière-plan couleur', border: 'contour', texture: 'mask lumière', flare: 'lumière soleil', upscale: 'hd résolution netteté', grain: 'bruit', deflou: 'flou net', format: 'taille dimension redimensionner', anon: 'flouter visage plaque', frame: 'polaroid', bubble: 'bd dialogue', curves: 'courbe', anime: 'gif mouvement vidéo', separate: 'calques sujet', stickers: 'autocollant emoji', brushes: 'pinceau', draw: 'crayon dessiner', addphoto: 'image ajouter', banque: 'images libres', shapes: 'rond carré flèche', qr: 'lien', palette: 'couleurs', replay: 'recette étapes', style: 'copier', text: 'écrire police' };
const CTX = {
  image: ['@plus', 'op', 'blend', 'fx', 'outline', 'shadow', 'adjust', 'looks', '|', 'replace', 'cutout', 'mask', 'crop', 'cropshape', '@retouche', 'anime', '|', 'ameliore', 'freecut', 'fondvert', 'select', 'limite', 'separate', 'morceaux', 'motion', 'disperse', 'drip', 'erase', 'clone', 'liquify', 'restaure', 'colorise', 'grain', 'deflou', 'ombres', 'peinture', 'objets', 'reference', 'accorde', 'anon', 'style', 'palette', 'upscale', 'mysticker'],
  slot: ['replace', 'swap', 'adjust', 'fx', 'looks', '@retouche', 'cutout', 'flip', 'turn', 'ameliore', '|', 'select', 'limite', 'motion', 'disperse', 'erase', 'anon', 'anime', 'style'],
  text: ['@plus', 'font', 'textstyle', 'color', 'highlight', 'curve', 'spacing', '|', 'edit', 'op', 'blend', 'textline', 'outline', 'shadow', 'relief', 'bubble', 'unicode', 'anime'],
  shape: ['@plus', 'shapefill', 'shapeline', 'op', 'blend', 'shadow', 'shapes', 'anime'],
  flare: ['@plus', 'flare', 'op', 'blend', 'mask', 'anime'],
};
const COLLAGE = ['layout', 'format', ['colstyle', 'Bordure', 'ph:frame-corners'], 'bg', '|', '@plus', 'text', 'stickers', 'addphoto', 'brushes', 'draw', 'shapes', 'bubble', 'qr', 'texture', 'flare', ['border', 'Contour', 'ph:square'], 'frame', 'anime', 'style', 'palette'];
const LIBRE = ['compo', 'format', 'bg', '|', '@plus', 'addphoto', 'banque', 'text', 'stickers', 'brushes', 'draw', 'shapes', 'bubble', 'qr', 'texture', 'flare', 'border', 'frame', 'anime', 'style', 'palette'];
const VIDE = ['addphoto', 'text', 'stickers', 'bg', 'format', '|', 'brushes', 'draw', 'shapes', 'bubble', 'qr', 'banque', 'texture', 'flare', 'border', 'frame', 'variantes', 'infini', 'anime'];
const ajoute = b => menu(b, [['Photo', 'ph:image', () => openTool('addphoto')], ['Sticker', 'ph:sticker', () => openTool('stickers')], ['Texte', 'ph:text-t', () => openTool('text')], ['Forme', 'ph:shapes', () => openTool('shapes')], ['Bulle', 'ph:chat-circle', () => { select(null); openTool('bubble'); }], ['Photo de la banque', 'ph:images-square', () => openTool('banque')]]);
let retouche = false;
let actif = null;
/** Outils dont le nom ou les mots proches commencent comme la recherche. */
export function chercheOutils(txt, L = [...TOOLS.keys()]) {
  return txt.trim() ? L.filter(id => TOOLS.has(id) && repond(TOOLS.get(id).label + ' ' + (MOTS[id] || ''), txt)).map(id => ({ id, n: TOOLS.get(id).label, ic: TOOLS.get(id).icon })) : [];
}
export const DEPUIS_PHOTO = () => [...new Set([...SHEET.slice(0, 4).flatMap(g => g[1]), 'fx', 'cutout', 'portrait', 'heal', 'hair', 'mask', 'identite'])];
function tiroir() {
  const z = h('div'), q = h('input.search', { type: 'search', placeholder: 'Chercher un outil', 'aria-label': 'Chercher un outil', oninput: () => peint() });
  const tous = [...new Set([...SHEET.flatMap(g => g[1]), ...MAIN.filter(i => /^[a-z]/.test(i)), 'portrait', 'heal', 'hair', 'mask'])];
  const peint = () => {
    if (!q.value.trim()) return z.replaceChildren(...SHEET.flatMap(([n, ids]) => [h('h3', {}, n), h('.sgrid', {}, ids.map(item))]));
    const L = chercheOutils(q.value, tous).map(o => o.id);
    z.replaceChildren(L.length ? h('.sgrid.trouve', {}, L.map(item)) : h('p.empty', {}, 'Aucun outil à ce nom.'));
  };
  peint(); return [h('.shead', {}, h('.chrch', {}, icon('ph:magnifying-glass'), q), btn('Fermer les outils', 'ph:caret-down', () => toggleSheet(false), 'ibtn')), z];
}
function toggleSheet(v = sheet.hidden) {
  if (v === !sheet.hidden && !sheet.classList.contains('sort')) return;
  if (v) { sheet.replaceChildren(...tiroir()); sheet.scrollTop = 0; entre(sheet); } else sort(sheet);
  root.classList.toggle('sheeting', v); dock.querySelector('[data-id="@outils"]')?.classList.toggle('on', v); if (v && matchMedia('(max-width:899px)').matches) toggleLayers(false);
}
function item(id) {
  if (id === '|') return h('span.sep');
  if (id === '@outils') { const b = round('Outils', 'ph:crop', () => toggleSheet()); b.dataset.id = id; return b; }
  if (id === '@retouche') { const b = round('Retouche', 'ph:smiley', () => { fermeDirect(); retouche = true; paintDock(); }); b.dataset.id = id; return b; }
  if (id === '@plus') { const b = round('Ajouter', 'ph:plus', () => ajoute(b), { cls: 'plusr' }); b.dataset.id = id; return b; }
  const [cle, nom, ic] = Array.isArray(id) ? id : [id], [base, arg] = cle.split(':'), t = TOOLS.get(base); if (!t) { console.warn('outil absent', base); return null; }
  const b = round(nom || t.label, ic || t.icon, () => openTool(base, arg), { dot: !arg && t.dot?.() }); b.dataset.id = cle; return b;
}
function paintDock() {
  if (!ed.doc) return; const s = selected();
  if (retouche && !target()) retouche = false;
  const ids = retouche ? RETOUCHE : s ? (s.slot ? (s.bmp ? CTX.slot : ['replace']) : s.flare ? CTX.flare : s.qr ? ['@plus', 'op', 'blend', 'outline', 'shadow', 'qr', 'cropshape', 'anime', 'mysticker'] : CTX[s.type]) : ed.doc.collage ? COLLAGE : ed.doc.libre ? LIBRE : baseLayer() ? MAIN : VIDE;
  const r = rail(ids.map(item)); ctxbar.replaceChildren();
  gommeB.hidden = !(s?.type === 'image' && s.bmp); dlB.hidden = !gommeB.hidden;
  if (retouche) ctxbar.append(h('button.back', { type: 'button', onclick: () => { retouche = false; paintDock(); suitDirect(); }, 'aria-label': 'Fermer la retouche' }, icon('ph:caret-left'), h('span', {}, 'Retouche')));
  else if (s) {
    const a = ed.doc.layers, i = a.indexOf(s);
    ctxbar.append(h('button.back', { type: 'button', onclick: () => select(null), 'aria-label': 'Fermer la sélection' }, icon('ph:caret-left'), h('span', {}, kind(s))), h('.grow'),
      ...(s.slot ? [btn('Vider', 'ph:trash', () => removeLayer(s.id), 'ibtn')] : [
        btn('Descendre', 'ph:arrow-line-down', () => shift(s, -1), 'ibtn'), btn('Monter', 'ph:arrow-line-up', () => shift(s, 1), 'ibtn'),
        btn('Miroir', 'ph:flip-horizontal', () => { s.fx = !s.fx; commit(); }, 'ibtn'), btn('Dupliquer', 'ph:copy', dup, 'ibtn'), btn('Supprimer', 'ph:trash', () => removeLayer(s.id), 'ibtn')]));
    if (!s.slot) { ctxbar.children[2].disabled = i <= 0 || a[i - 1]?.base; ctxbar.children[3].disabled = i === a.length - 1; }
  }
  ctxbar.hidden = !s && !retouche; const old = dock.querySelector(':scope>.rail'), keep = old && dock._k === ids.join() ? old.scrollLeft : 0; dock._k = ids.join();
  old ? old.replaceWith(r) : dock.append(r); r.scrollLeft = keep; marque();
}
const marque = () => dock.querySelectorAll(':scope>.rail .round').forEach(b => b.classList.toggle('on', !!cur && b.dataset.id === actif || !!direct && b.dataset.id === direct.id || b.dataset.id === '@outils' && !sheet.hidden && !sheet.classList.contains('sort')));
export const kind = l => l.name || ({ image: 'Image', text: 'Texte', shape: 'Forme' })[l.type];
export function shift(l, d) { const a = ed.doc.layers, i = a.indexOf(l), j = i + d; if (j < 0 || j >= a.length || a[j].base) return; a.splice(i, 1); a.splice(j, 0, l); commit(); emit('select'); }
export function dup() { const s = selected(); if (!s || s.slot) return; const c = { ...clone(s), id: uid(), base: false }, o = Math.min(ed.doc.w, ed.doc.h) * .04; c.x += o; c.y += o; addLayer(c, ed.doc.layers.indexOf(s) + 1); commit(); }

/* ---------- calques ---------- */
let layersOpen = false;
export function toggleLayers(v = !layersOpen) { layersOpen = v; if (v && matchMedia('(max-width:899px)').matches) toggleSheet(false); root.classList.toggle('withlayers', v); if (v) { entre(layersBox); paintLayers(); } else sort(layersBox); }
let thT;
function paintLayers() { clearTimeout(thT); thT = setTimeout(paintLayersNow, 60); }
function paintLayersNow() {
  if (!layersOpen || !ed.doc) return; const list = h('ol.llist'), a = ed.doc.layers;
  for (let i = a.length - 1; i >= 0; i--) {
    const l = a[i], th = renderDoc({ ...ed.doc, bg: { type: 'none' }, frame: null, w: Math.max(l.w, l.h) * 1.1, h: Math.max(l.w, l.h) * 1.1, layers: l.slot && !l.bmp ? [] : [{ ...l, x: Math.max(l.w, l.h) * .55, y: Math.max(l.w, l.h) * .55, rot: 0, hidden: false, op: 1, blend: 'source-over' }] }, 72 / (Math.max(l.w, l.h) * 1.1), { full: 'proxy' }); th.className = 'lth';
    const row = h('li', { class: (ed.sel === l.id ? 'on ' : '') + (l.hidden ? 'hid' : '') },
      h('button.lname', { type: 'button', onclick: () => { if (cur) return; if (l.base) { select(null); toast('Photo de fond : tous les outils agissent dessus.'); } else select(l.id); } }, th, h('span', {}, l.type === 'text' ? l.text.split('\n')[0].slice(0, 28) || 'Texte' : kind(l))),
      btn(l.hidden ? 'Afficher' : 'Masquer', l.hidden ? 'ph:eye-slash' : 'ph:eye', () => { l.hidden = !l.hidden; commit(); }, 'ibtn sm'),
      l.base ? btn('Libérer la photo de fond', 'ph:lock-simple', () => { l.base = false; if (ed.doc.bg.type === 'none') ed.doc.bg = { type: 'none' }; commit(); select(l.id); toast('La photo se déplace maintenant comme un calque.'); }, 'ibtn sm')
        : btn(l.locked ? 'Déverrouiller' : 'Verrouiller', l.locked ? 'ph:lock-simple' : 'ph:lock-simple-open', () => { l.locked = !l.locked; if (l.locked) select(null); commit(); }, 'ibtn sm'));
    if (!l.base && !l.slot) dragRow(row, l);
    list.append(row);
  }
  layersBox.replaceChildren(h('.lhead', {}, h('h2', {}, 'Calques'), btn('Fermer', 'ph:x', () => toggleLayers(false), 'ibtn')), a.length ? list : h('p.empty', {}, 'Rien pour l’instant. Ajoute une photo, du texte ou un sticker.'));
}
function dragRow(row, l) {
  const g = h('span.grip', { 'aria-hidden': 'true' }, icon('ph:dots-six-vertical')); row.append(g); let y0, idx;
  g.addEventListener('pointerdown', e => { g.setPointerCapture(e.pointerId); y0 = e.clientY; idx = 0; row.classList.add('drag'); });
  g.addEventListener('pointermove', e => { if (y0 == null) return; const dy = e.clientY - y0; row.style.transform = `translateY(${dy}px)`; idx = -Math.round(dy / row.offsetHeight); });
  const end = () => { if (y0 == null) return; y0 = null; row.classList.remove('drag'); row.style.transform = ''; const a = ed.doc.layers, i = a.indexOf(l), min = a.findIndex(x => !x.base && !x.slot), j = Math.max(Math.max(0, min), Math.min(a.length - 1, i + idx)); if (j !== i) { a.splice(i, 1); a.splice(j, 0, l); commit(); } };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
}

let vuSel = null, vuDoc = null, suitT;
/** Laisse finir le geste ou l'outil en cours avant d'ouvrir le réglage de l'objet touché. */
const suitApres = () => { clearTimeout(suitT); suitT = setTimeout(() => { if (!retouche) suitDirect(); }); };
export function initEditor(el, { home, exportDoc, telecharge }) {
  root = el;
  nameEl = h('input.name', { 'aria-label': 'Nom du projet', maxLength: 60, onchange: e => { ed.doc.name = e.target.value.trim() || 'Sans titre'; ed.hist.forEach(d => d.name = ed.doc.name); saveNow(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } });
  const hist = async d => { if (cur?.undo && d < 0 && cur.undo()) return; if (cur) { if (d < 0) endTool(false); return; } if (ed.hi + d < 0 || ed.hi + d >= ed.hist.length) return; fondu(); go(d); anime((d < 0 ? undoB : redoB).firstChild, [{ transform: 'none' }, { transform: `rotate(${d * 50}deg)` }, { transform: 'none' }], 280); };
  undoB = btn('Annuler l’action', 'ph:arrow-u-up-left', () => hist(-1), 'ibtn'); redoB = btn('Rétablir', 'ph:arrow-u-up-right', () => hist(1), 'ibtn');
  dlB = btn('Télécharger l’image', 'ph:download-simple', () => { valideDirect(); telecharge(); }, 'ibtn'); gommeB = btn('Gommer l’objet', 'ph:eraser', () => openTool('mask'), 'ibtn'); gommeB.hidden = true;
  top = h('header.top', {}, h('button.txt', { type: 'button', 'aria-label': 'Quitter l’édition', onclick: () => { valideDirect(); home(); } }, 'Annuler'), nameEl, h('.tact', {}, undoB, redoB, dlB, gommeB, btn('Calques', 'ph:stack', () => toggleLayers(), 'ibtn')), h('button.cta', { type: 'button', onclick: () => { valideDirect(); exportDoc(); } }, 'Suivant'));
  const stage = h('.stage'); head = h('header.phead', { hidden: true }); panel = h('section.panel', { 'aria-live': 'off', hidden: true }); sheet = h('section.sheet', { hidden: true, 'aria-label': 'Outils' }); ctxbar = h('.ctx', { hidden: true }); inl = h('section.inl', { hidden: true, 'aria-label': 'Réglages de l’objet' }); for (const n of ['pointerup', 'click', 'change', 'keyup', 'wheel', 'input']) inl.addEventListener(n, valideBientot, { passive: true }); inl.addEventListener('pointerdown', () => { doigt = true; }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { doigt = false; }, true); dock = h('nav.dock', { 'aria-label': 'Outils' }, ctxbar, inl); layersBox = h('aside.layers', { hidden: true });
  el.append(top, stage, head, panel, sheet, dock, layersBox); initStage(stage); if (matchMedia('(min-width:900px)').matches) toggleLayers(true);
  on((t, d) => {
    if (t === 'select' && ed.sel !== vuSel) { vuSel = ed.sel; retouche = false; }
    if (t === 'doc' && !cur) { if (ed.doc.id !== vuDoc) { vuDoc = ed.doc.id; retouche = false; direct = null; inl.hidden = true; root.classList.remove('inling'); toggleSheet(false); } else if (direct) direct.sel = NaN; }
    if (t === 'select' || t === 'doc') { paintDock(); suitApres(); }
    if (t === 'select' || t === 'history' || t === 'doc') { if (layersOpen) paintLayers(); }
    if (t === 'history' || t === 'doc') { undoB.disabled = ed.hi <= 0; redoB.disabled = ed.hi >= ed.hist.length - 1; paintDock(); }
    if (t === 'tool') { marque(); if (!cur) suitApres(); undoB.disabled = !cur && ed.hi <= 0; redoB.disabled = !!cur || ed.hi >= ed.hist.length - 1; }
    if (t === 'doc' && document.activeElement !== nameEl) nameEl.value = ed.doc.name;
    if (t === 'touch' && !cur) toggleSheet(false);
    if (t === 'undo') hist(d); if (t === 'toolcancel') endTool(false); if (t === 'toolapply') endTool(true); if (t === 'export') exportDoc();
    if (t === 'dup') dup(); if (t === 'dbl') { if (d.type === 'text') { select(d.id); openTool('edit'); } else if (!d.slot) { select(d.id); } }
    if (t === 'error') toast(d.message.split('\n')[0]);
    if (t === 'savefail') toast(/quota/i.test(d?.name + d?.message) ? 'Plus de place sur l’appareil : exporte puis supprime d’anciens projets.' : 'La sauvegarde locale a échoué : pense à exporter.');
  });
}

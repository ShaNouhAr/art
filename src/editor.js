// Écran d'édition : barres, rail d'outils contextuel, cycle de vie des outils.
import { ed, on, emit, clone, commit, go, selected, layer, target, baseLayer, select, removeLayer, addLayer, uid, changed, saveNow, bmp, isTouch } from './state.js';
import { h, icon, btn, round, rail, toast, menu, reveal } from './ui.js';
import { initStage, render, fit, fondu } from './stage.js';
import { anime, sort, entre } from './mouv.js';
import { renderDoc, dropCaches, cuit } from './render.js';

const TOOLS = new Map();
export const def = t => TOOLS.set(t.id, t);
let root, head, panel, sheet, dock, top, layersBox, nameEl, undoB, redoB, snap, cur, ctxbar;

export const refresh = () => { changed(); };

/** Empreinte d'un document sans les champs vides : valider sans rien changer n'ajoute pas d'étape. */
const sig = d => JSON.stringify(d, (k, v) => v == null ? undefined : v);
/** Ouvre un outil. t : {title, body(el), stage, apply, cancel, live} */
export function startTool(t) {
  if (cur) endTool(false);
  snap = t.before || { doc: clone(ed.doc), sel: ed.sel }; cur = t; ed.tool = t.stage || {}; ed.tool.lockSel ??= true;
  const zl = t.title !== 'Zone active' && target()?.zone, body = h('.pbody', {}, zl && LIMITES.has(actif) ? h('p.hint', {}, 'Limité à la zone active : ' + zl.n) : ''), ok = h('button.ok', { type: 'button', onclick: () => endTool(true) }, 'Appliquer');
  const cmp = t.compare !== false && h('button.ibtn', { type: 'button', 'aria-label': 'Maintenir pour comparer', title: 'Maintenir pour comparer' }, icon('ph:square-split-horizontal'));
  if (cmp) { const d0 = () => { if (cur !== t || cmp._d) return; cmp._d = ed.doc; ed.doc = clone(snap.doc); ed.tool.compare = true; t.onCompare?.(true); render(); }, d1 = () => { if (!cmp._d) return; ed.doc = cmp._d; cmp._d = null; ed.tool.compare = false; t.onCompare?.(false); render(); }; cmp.addEventListener('pointerdown', e => { cmp.setPointerCapture(e.pointerId); d0(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cmp.addEventListener(n, d1); cmp.addEventListener('contextmenu', e => e.preventDefault()); }
  head.replaceChildren(btn('Annuler', 'ph:x', () => endTool(false), 'ibtn'), h('h2', {}, t.title), h('.pact', {}, t.actions, t.undo && btn('Annuler le dernier geste', 'ph:arrow-u-up-left', () => t.undo(), 'ibtn hundo'), cmp), ok); panel.replaceChildren(body); toggleSheet(false);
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

/* ---------- rail contextuel ---------- */
const MAIN = ['@outils', 'fx', 'portrait', 'cutout', 'text', 'stickers', 'addphoto', 'banque', 'brushes', 'border', 'texture', 'draw', 'flare', 'frame', 'bubble'];
/** Tiroir « Outils » : tout ce qui n'est pas dans la barre. */
const SHEET = [
  ['Photo', ['ameliore', 'crop', 'adjust', 'looks', 'curves', 'select', 'limite', 'separate', 'morceaux', 'freecut', 'motion', 'disperse', 'drip', 'liquify', 'clone', 'erase', 'fondvert', 'heal', 'hair', 'restaure', 'colorise', 'grain', 'deflou', 'ombres', 'peinture', 'objets', 'reference', 'accorde', 'tilt', 'extend', 'upscale', 'anon', 'identite']],
  ['Projet', ['replay', 'style', 'palette', 'marque', 'anime', 'shapes', 'qr', 'expose', 'bg', 'format', 'variantes', 'infini']],
];
const CTX = {
  image: ['replace', 'cutout', 'fondvert', 'separate', 'mask', 'freecut', 'cropshape', 'ameliore', 'adjust', 'looks', 'fx', 'accorde', 'crop', 'anime', '|', 'outline', 'shadow', 'blend', '|', 'select', 'limite', 'morceaux', 'motion', 'disperse', 'drip', 'erase', 'portrait', 'heal', 'hair', 'restaure', 'colorise', 'grain', 'deflou', 'ombres', 'peinture', 'objets', 'reference', 'anon', 'style', 'palette', 'liquify', 'clone', 'upscale', 'mysticker'],
  slot: ['replace', 'swap', 'ameliore', 'adjust', 'looks', 'fx', 'cutout', 'select', 'limite', 'motion', 'disperse', 'erase', 'portrait', 'heal', 'hair', 'anon', 'anime', 'style', 'flip', 'turn'],
  text: ['edit', 'bubble', 'font', 'unicode', 'color', 'textstyle', 'relief', 'spacing', 'curve', 'textbox', 'anime', '|', 'outline', 'shadow', 'blend'],
  shape: ['shapefill', 'shapeline', 'shapes', 'anime', '|', 'shadow', 'blend'],
  flare: ['flare', 'blend', 'mask', 'anime'],
};
let actif = null;
function toggleSheet(v = sheet.hidden) {
  if (v === !sheet.hidden && !sheet.classList.contains('sort')) return;
  if (v) { sheet.replaceChildren(h('.shead', {}, h('h2', {}, 'Outils'), btn('Fermer les outils', 'ph:caret-down', () => toggleSheet(false), 'ibtn')), ...SHEET.flatMap(([n, ids]) => [h('h3', {}, n), h('.sgrid', {}, ids.map(item))])); sheet.scrollTop = 0; entre(sheet); } else sort(sheet);
  root.classList.toggle('sheeting', v); dock.querySelector('[data-id="@outils"]')?.classList.toggle('on', v); if (v && matchMedia('(max-width:899px)').matches) toggleLayers(false);
}
function item(id) {
  if (id === '|') return h('span.sep');
  if (id === '@outils') { const b = round('Outils', 'ph:dots-nine', () => toggleSheet()); b.dataset.id = id; return b; }
  const t = TOOLS.get(id); if (!t) { console.warn('outil absent', id); return null; }
  const b = round(t.label, t.icon, () => openTool(id), { dot: t.dot?.() }); b.dataset.id = id; return b;
}
function paintDock() {
  if (!ed.doc) return; const s = selected();
  const collage = ed.doc.collage && !s; let ids = s ? (s.slot ? (s.bmp ? CTX.slot : ['replace']) : s.flare ? CTX.flare : s.qr ? ['qr', 'cropshape', 'anime', '|', 'outline', 'shadow', 'blend', 'mysticker'] : CTX[s.type]) : collage ? ['layout', 'colstyle', 'format', 'bg', '|', 'text', 'bubble', 'stickers', 'shapes', 'brushes', 'draw', 'addphoto', 'qr', '|', 'texture', 'flare', 'border', 'frame', 'anime', 'style', 'palette'] : MAIN;
  if (!s && !collage && !baseLayer()) ids = ['addphoto', 'text', 'bubble', 'stickers', 'shapes', 'brushes', 'draw', 'qr', '|', 'bg', 'format', 'variantes', 'infini', 'texture', 'flare', 'border', 'frame', 'anime'];
  if (!s && ed.doc.libre) ids = ['compo', 'addphoto', 'banque', 'format', 'bg', '|', 'text', 'bubble', 'stickers', 'shapes', 'brushes', 'draw', 'qr', '|', 'texture', 'flare', 'border', 'frame', 'anime', 'style', 'palette'];
  const r = rail(ids.map(item)); ctxbar.replaceChildren();
  if (s) {
    const a = ed.doc.layers, i = a.indexOf(s);
    ctxbar.append(h('button.back', { type: 'button', onclick: () => select(null), 'aria-label': 'Fermer la sélection' }, icon('ph:caret-left'), h('span', {}, kind(s))), h('.grow'),
      ...(s.slot ? [btn('Vider', 'ph:trash', () => removeLayer(s.id), 'ibtn')] : [
        btn('Descendre', 'ph:arrow-line-down', () => shift(s, -1), 'ibtn'), btn('Monter', 'ph:arrow-line-up', () => shift(s, 1), 'ibtn'),
        btn('Miroir', 'ph:flip-horizontal', () => { s.fx = !s.fx; commit(); }, 'ibtn'), btn('Dupliquer', 'ph:copy', dup, 'ibtn'), btn('Supprimer', 'ph:trash', () => removeLayer(s.id), 'ibtn')]));
    if (!s.slot) { ctxbar.children[2].disabled = i <= 0 || a[i - 1]?.base; ctxbar.children[3].disabled = i === a.length - 1; }
  }
  ctxbar.hidden = !s; const old = dock.querySelector('.rail'), keep = old && dock._k === ids.join() ? old.scrollLeft : 0; dock._k = ids.join();
  old ? old.replaceWith(r) : dock.append(r); r.scrollLeft = keep; marque();
}
const marque = () => dock.querySelectorAll('.round').forEach(b => b.classList.toggle('on', !!cur && b.dataset.id === actif || b.dataset.id === '@outils' && !sheet.hidden && !sheet.classList.contains('sort')));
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

export function initEditor(el, { home, exportDoc }) {
  root = el;
  nameEl = h('input.name', { 'aria-label': 'Nom du projet', maxLength: 60, onchange: e => { ed.doc.name = e.target.value.trim() || 'Sans titre'; ed.hist.forEach(d => d.name = ed.doc.name); saveNow(); }, onkeydown: e => { if (e.key === 'Enter') e.target.blur(); } });
  const hist = async d => { if (cur?.undo && d < 0 && cur.undo()) return; if (cur) { if (d < 0) endTool(false); return; } if (ed.hi + d < 0 || ed.hi + d >= ed.hist.length) return; fondu(); go(d); anime((d < 0 ? undoB : redoB).firstChild, [{ transform: 'none' }, { transform: `rotate(${d * 50}deg)` }, { transform: 'none' }], 280); };
  undoB = btn('Annuler l’action', 'ph:arrow-u-up-left', () => hist(-1), 'ibtn'); redoB = btn('Rétablir', 'ph:arrow-u-up-right', () => hist(1), 'ibtn');
  top = h('header.top', {}, btn('Accueil', 'ph:caret-left', home, 'ibtn'), nameEl, undoB, redoB, h('.grow'), btn('Calques', 'ph:stack', () => toggleLayers(), 'ibtn'), h('button.cta', { type: 'button', onclick: exportDoc }, 'Exporter'));
  const stage = h('.stage'); head = h('header.phead', { hidden: true }); panel = h('section.panel', { 'aria-live': 'off', hidden: true }); sheet = h('section.sheet', { hidden: true, 'aria-label': 'Outils' }); ctxbar = h('.ctx', { hidden: true }); dock = h('nav.dock', { 'aria-label': 'Outils' }, ctxbar); layersBox = h('aside.layers', { hidden: true });
  el.append(top, stage, head, panel, sheet, dock, layersBox); initStage(stage); if (matchMedia('(min-width:900px)').matches) toggleLayers(true);
  on((t, d) => {
    if (t === 'select' || t === 'doc') paintDock();
    if (t === 'select' || t === 'history' || t === 'doc') { if (layersOpen) paintLayers(); }
    if (t === 'history' || t === 'doc') { undoB.disabled = ed.hi <= 0; redoB.disabled = ed.hi >= ed.hist.length - 1; paintDock(); }
    if (t === 'tool') { marque(); undoB.disabled = !cur && ed.hi <= 0; redoB.disabled = !!cur || ed.hi >= ed.hist.length - 1; }
    if (t === 'doc' && document.activeElement !== nameEl) nameEl.value = ed.doc.name;
    if (t === 'touch' && !cur) toggleSheet(false);
    if (t === 'undo') hist(d); if (t === 'toolcancel') endTool(false); if (t === 'toolapply') endTool(true); if (t === 'export') exportDoc();
    if (t === 'dup') dup(); if (t === 'dbl') { if (d.type === 'text') { select(d.id); openTool('edit'); } else if (!d.slot) { select(d.id); } }
    if (t === 'error') toast(d.message.split('\n')[0]);
    if (t === 'savefail') toast(/quota/i.test(d?.name + d?.message) ? 'Plus de place sur l’appareil : exporte puis supprime d’anciens projets.' : 'La sauvegarde locale a échoué : pense à exporter.');
  });
}

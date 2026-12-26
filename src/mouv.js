// Animations d'interface : courtes, et coupées si l'appareil demande moins d'animations.
const q = matchMedia('(prefers-reduced-motion:reduce)');
export const calme = () => q.matches;
export const DOUX = 'cubic-bezier(.2,.8,.2,1)';
/** Joue une animation et rend une promesse tenue à la fin (tout de suite si les animations sont coupées). */
export function anime(el, kf, ms = 200, o = {}) {
  if (calme() || !el?.animate) return Promise.resolve();
  return el.animate(kf, { duration: ms, easing: DOUX, ...o }).finished.catch(() => {});
}
/** Fait glisser la pastille d'un onglet à l'autre. */
export function glide(from, to) {
  const box = to?.parentNode; if (calme() || !from || from === to || !box || !from.isConnected || !to.offsetWidth) return;
  box.querySelector('.glide')?.remove(); const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), g = document.createElement('i'); g.className = 'glide'; g.setAttribute('aria-hidden', 'true');
  Object.assign(g.style, { left: to.offsetLeft + 'px', top: to.offsetTop + 'px', width: b.width + 'px', height: b.height + 'px' }); box.append(g); to.classList.add('gliding');
  const end = () => { g.remove(); if (!box.querySelector('.glide')) to.classList.remove('gliding'); }; box.querySelectorAll('.gliding').forEach(e => e !== to && e.classList.remove('gliding'));
  g.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`, width: a.width + 'px' }, { transform: 'none', width: b.width + 'px' }], { duration: 220, easing: DOUX }).finished.then(end, end);
}
/** Cache un panneau après sa sortie ; entre() annule une sortie en cours. */
export function sort(el, ms = 150) { clearTimeout(el._sort); if (calme() || el.hidden) { el.hidden = true; return; } el.classList.add('sort'); el._sort = setTimeout(() => { el.classList.remove('sort'); el.hidden = true; }, ms); }
export function entre(el) { clearTimeout(el._sort); el.classList.remove('sort'); el.hidden = false; }
/** Agrandit ou réduit une image d'une place à l'autre de l'écran. */
export async function envol(cv, a, b, ms = 280, fade = false) {
  if (calme() || !a?.width || !b?.width) return; cv.className = 'envol'; Object.assign(cv.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' }); document.body.append(cv);
  const k = Math.min(a.width / b.width, a.height / b.height), x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
  await anime(cv, [{ transform: `translate(${x}px,${y}px) scale(${k})`, opacity: 1 }, { transform: 'none', opacity: fade ? 0 : 1 }], ms, { fill: 'forwards' });
  return () => cv.remove();
}

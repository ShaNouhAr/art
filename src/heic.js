// Photos HEIC et HEIF, que la plupart des navigateurs ne lisent pas : libheif (LGPL), chargé seulement au besoin.
import { mkCanvas } from './state.js';
let lib; const charge = () => lib ||= import('/heic/libheif.mjs').then(async m => { const L = await m.default(); if (L.ready) await L.ready; return L; }).catch(e => { lib = null; throw e; });
export async function estHeic(f) { const b = new Uint8Array(await f.slice(0, 16).arrayBuffer()), t = String.fromCharCode(...b.slice(4, 12)); return /^ftyp(hei[cfmsx]|hev[cx]|mif1|msf1)/.test(t); }
export async function lisHeic(f) {
  const L = await charge(), D = new L.HeifDecoder(), I = D.decode(new Uint8Array(await f.arrayBuffer())); if (!I?.length) throw new Error('Photo HEIC illisible.'); const im = I.find(i => i.is_primary?.()) || I[0], w = im.get_width(), H = im.get_height(), c = mkCanvas(w, H), x = c.getContext('2d'), d = x.createImageData(w, H);
  await new Promise((ok, ko) => im.display(d, r => r ? ok() : ko(new Error('Photo HEIC illisible.')))); I.forEach(i => i.free?.()); x.putImageData(d, 0, 0); return c;
}

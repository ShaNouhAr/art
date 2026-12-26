// Son : lecture des pistes, vitesse sans changer la hauteur, lecture à l'envers, mixage et fichier WAV.
import { clamp } from './state.js';
export const HZ = 48000;
/** Décode la piste audio d'un fichier ; null quand il n'y en a pas (ou qu'elle est illisible). */
export async function decode(blob) {
  try { const b = await new OfflineAudioContext(2, 1, HZ).decodeAudioData(await blob.arrayBuffer()); return b.length > 1 ? b : null; }
  catch (e) { if (e.name !== 'EncodingError') console.warn('Son non lu', e); return null; }
}
const vide = (n, ch) => new AudioBuffer({ length: Math.max(1, n), numberOfChannels: ch, sampleRate: HZ });
/** Morceau [a, b] d'une piste, à la vitesse v, éventuellement à l'envers. */
export function morceau(buf, a, b, v = 1, inv = false) {
  const i0 = clamp(Math.round(a * HZ), 0, buf.length), i1 = clamp(Math.round(b * HZ), i0, buf.length), src = [];
  for (let c = 0; c < buf.numberOfChannels; c++) { const s = buf.getChannelData(c).slice(i0, i1); if (inv) s.reverse(); src.push(s); }
  const n = src[0].length; if (!n) return null;
  const pose = d => { const o = vide(d[0].length, d.length); d.forEach((x, c) => o.copyToChannel(x, c)); return o; };
  if (Math.abs(v - 1) < .001) return pose(src);
  // Étirement par fenêtres superposées : chaque fenêtre est décalée là où elle se raccorde le mieux.
  const W = 2048, H = W / 2, R = 480, m = Math.max(1, Math.round(n / v)), out = src.map(() => new Float32Array(m + W)), g = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), s0 = src[0]; let pre = 0;
  for (let k = 0; k * H < m; k++) {
    let p = Math.round(k * H * v); if (p >= n) break;
    if (k) { const vise = pre + H; let best = -Infinity, q = p; for (let d = -R; d <= R; d += 8) { const x = p + d; if (x < 0 || x >= n) continue; let s = 0; for (let i = 0; i < H; i += 8) s += (s0[vise + i] || 0) * (s0[x + i] || 0); if (s > best) { best = s; q = x; } } p = q; }
    for (let c = 0; c < src.length; c++) { const S = src[c], O = out[c], o = k * H; for (let i = 0; i < W && p + i < n; i++) O[o + i] += S[p + i] * (k || i >= H ? g[i] : 1); }
    pre = p;
  }
  return pose(out.map(x => x.slice(0, m)));
}
/** Programme les pistes sur un contexte. pistes : [{buf, t, dur, vol, fe, fs, boucle}] ; de : instant du montage joué à l'instant t0 du contexte. */
export function programme(ctx, dest, pistes, de = 0, t0 = 0) {
  const src = [];
  for (const p of pistes) {
    const fin = p.t + p.dur; if (fin <= de + .001 || !p.vol) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(), a = Math.max(p.t, de), at = x => Math.max(0, t0 + x - de), entre = p.fe ? clamp((a - p.t) / p.fe, 0, 1) : 1, sort = p.fs ? clamp((fin - a) / p.fs, 0, 1) : 1;
    s.buffer = p.buf; s.loop = !!p.boucle; g.gain.setValueAtTime(p.vol * Math.min(entre, sort), at(a));
    if (p.fe && a < p.t + p.fe) g.gain.linearRampToValueAtTime(p.vol, at(p.t + p.fe));
    if (p.fs) { if (a < fin - p.fs) g.gain.setValueAtTime(p.vol, at(Math.max(fin - p.fs, p.t + (p.fe || 0)))); g.gain.linearRampToValueAtTime(0, at(fin)); }
    s.connect(g).connect(dest); const saut = a - p.t; s.start(at(a), p.boucle ? saut % p.buf.duration : saut); s.stop(at(fin)); src.push(s);
  }
  return () => src.forEach(s => { try { s.stop(); } catch { /* déjà arrêté */ } s.disconnect(); });
}
export async function mixe(pistes, duree) {
  const c = new OfflineAudioContext(2, Math.max(1, Math.ceil(duree * HZ)), HZ), lim = c.createDynamicsCompressor(); reglerLimiteur(lim); lim.connect(c.destination); programme(c, lim, pistes); return c.startRendering();
}
/** Évite la saturation quand plusieurs pistes s'additionnent. */
export function reglerLimiteur(n) { n.threshold.value = -3; n.knee.value = 3; n.ratio.value = 20; n.attack.value = .003; n.release.value = .15; }
export function wav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, v = new DataView(new ArrayBuffer(44 + n * ch * 2)), t = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))), D = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  t(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * ch * 2, true);
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) { const x = clamp(D[c][i], -1, 1); v.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); }
  return new Blob([v.buffer], { type: 'audio/wav' });
}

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

/* ---------- traitements ---------- */
const N = 1024, COS = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float32Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N)), REV = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << 9 - b; return r; }), HANN = Float32Array.from({ length: N }, (_, i) => Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)));
function fft(re, im, inv) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= N; s *= 2) { const h = s / 2, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const c = COS[j * k], n = inv ? SIN[j * k] : -SIN[j * k], a = i + j, b = a + h, x = re[b] * c - im[b] * n, y = re[b] * n + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  if (inv) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}
/** Atténue un bruit de fond constant : son niveau est estimé fréquence par fréquence dans les passages calmes. */
export async function debruite(buf, force = 1) {
  const H = N / 4, out = vide(buf.length, buf.numberOfChannels), re = new Float32Array(N), im = new Float32Array(N), B = N / 2 + 1; let quand = performance.now(); const souffle = async () => { if (performance.now() - quand > 40) { await new Promise(r => setTimeout(r)); quand = performance.now(); } };
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const s = buf.getChannelData(c), F = Math.ceil((s.length + N) / H), ech = Math.max(1, Math.floor(F / 500)), niv = Array.from({ length: B }, () => []);
    const lit = f => { const o = f * H - N + H; for (let i = 0; i < N; i++) { re[i] = (s[o + i] || 0) * HANN[i]; im[i] = 0; } fft(re, im); };
    for (let f = 4; f < F - 4; f += ech) { lit(f); let e = 0; for (let i = 0; i < B; i++) e += re[i] ** 2 + im[i] ** 2; if (e < 1e-9) continue; for (let i = 0; i < B; i++) niv[i].push(Math.hypot(re[i], im[i])); await souffle(); }
    const bruit = Float32Array.from(niv, a => { if (!a.length) return 0; a.sort((x, y) => x - y); return a[Math.floor(a.length * .2)] * 2.1; }), g = new Float32Array(B).fill(1), d = new Float32Array(s.length + 2 * N);
    for (let f = 0; f < F; f++) {
      lit(f); let av = 1; for (let i = 0; i < B; i++) { const m = Math.hypot(re[i], im[i]), v = Math.max(.06, 1 - force * 1.6 * (bruit[i] / (m + 1e-9)) ** 1.5), cible = Math.max(v, av * .5); av = v; g[i] = cible > g[i] ? g[i] * .3 + cible * .7 : g[i] * .78 + cible * .22; re[i] *= g[i]; im[i] *= g[i]; if (i && i < N / 2) { re[N - i] *= g[i]; im[N - i] *= g[i]; } }
      fft(re, im, true); const o = f * H - N + H; for (let i = 0; i < N; i++) if (o + i >= 0 && o + i < s.length) d[o + i] += re[i] * HANN[i] / 2; await souffle();
    }
    out.copyToChannel(d.subarray(0, s.length), c);
  }
  return out;
}
export const VOIX = [['', 'Aucun'], ['grave', 'Grave'], ['aigu', 'Aigu'], ['robot', 'Robot'], ['echo', 'Écho'], ['radio', 'Radio'], ['geant', 'Géant']];
/** Change la hauteur sans changer la durée. */
function hauteur(b, k) { const e = morceau(b, 0, b.duration, 1 / k), n = b.length, o = vide(n, b.numberOfChannels); for (let c = 0; c < b.numberOfChannels; c++) { const s = e.getChannelData(c), d = o.getChannelData(c); for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; d[i] = (s[j] || 0) * (1 - f) + (s[j + 1] || 0) * f; } } return o; }
export function effetVoix(b, id) {
  if (!id || !b) return b; if (id === 'grave') return hauteur(b, .78); if (id === 'geant') return hauteur(b, .6); if (id === 'aigu') return hauteur(b, 1.42);
  const o = vide(b.length + (id === 'echo' ? HZ : 0), b.numberOfChannels); for (let c = 0; c < b.numberOfChannels; c++) {
    const s = b.getChannelData(c), d = o.getChannelData(c);
    if (id === 'robot') { const R = Math.round(HZ / 110), z = new Float32Array(R); for (let i = 0; i < s.length; i++) { const v = s[i] * (.55 + .45 * Math.sign(Math.sin(2 * Math.PI * 55 * i / HZ))) + z[i % R] * .62; z[i % R] = v; d[i] = clamp(v * .75, -1, 1); } }
    else if (id === 'echo') { const R = Math.round(HZ * .26); for (let i = 0; i < d.length; i++) d[i] = (s[i] || 0) + (i >= R ? d[i - R] * .45 : 0); }
    else { let lo = 0, hi = 0, p = 0; const a = 1 - Math.exp(-2 * Math.PI * 2600 / HZ), h = Math.exp(-2 * Math.PI * 450 / HZ); for (let i = 0; i < s.length; i++) { hi = h * (hi + s[i] - p); p = s[i]; lo += a * (hi - lo); d[i] = Math.tanh(lo * 5) * .5; } }
  }
  return o;
}
/** Tempo et premier temps d'une musique : {bpm, t0}. */
export function rythme(buf) {
  const H = 480, s = buf.getChannelData(0), n = Math.min(Math.floor(s.length / H), 100 * 90), e = new Float32Array(n), o = new Float32Array(n); let lo = 0; for (let f = 0; f < n; f++) { let a = 0, b = 0; for (let i = 0; i < H; i += 2) { const v = s[f * H + i]; lo += .035 * (v - lo); a += lo * lo; b += (v - lo) ** 2; } e[f] = Math.log(1e-5 + a * 3 + b); }
  for (let i = 1; i < n; i++) o[i] = Math.max(0, e[i] - e[i - 1]); const moy = o.reduce((a, b) => a + b, 0) / Math.max(1, n); for (let i = 0; i < n; i++) o[i] = Math.max(0, o[i] - moy); if (n < 200) return { bpm: 120, t0: 0 };
  let best = 0, L = 50; for (let bpm = 70; bpm <= 180; bpm += .5) { const q = 6000 / bpm; let v = 0; for (const [m, w] of [[1, 1], [2, .7], [4, 1.1], [8, .7]]) { const l = q * m; let r = 0; for (let i = 0; i + l + 1 < n; i++) { const j = Math.floor(i + l), k = i + l - j; r += o[i] * (o[j] * (1 - k) + o[j + 1] * k); } v += w * r / (n - l); } v *= Math.exp(-(Math.log2(bpm / 118) ** 2) * .9); if (v > best) { best = v; L = q; } }
  let t0 = 0, bv = -1; for (let p = 0; p < L; p++) { let v = 0; for (let i = p; i < n; i += L) { const j = Math.round(i); v += (o[j] || 0) + .5 * ((o[j - 1] || 0) + (o[j + 1] || 0)); } if (v > bv) { bv = v; t0 = p; } } return { bpm: 6000 / L, t0: t0 / 100 };
}
let lame; export async function mp3(buf, prog, kbps = 192) {
  lame ||= import('/mp3/lame.mjs').catch(e => { lame = null; throw e; }); const { Mp3Encoder } = await lame, e = new Mp3Encoder(2, buf.sampleRate, kbps), a = buf.getChannelData(0), b = buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0), P = 1152 * 40, I = s => { const o = new Int16Array(s.length); for (let i = 0; i < s.length; i++) o[i] = clamp(s[i], -1, 1) * 32767; return o; }, out = [];
  for (let i = 0; i < buf.length; i += P) { out.push(new Uint8Array(e.encodeBuffer(I(a.subarray(i, i + P)), I(b.subarray(i, i + P))))); prog?.(Math.min(1, (i + P) / buf.length)); await new Promise(r => setTimeout(r)); } out.push(new Uint8Array(e.flush())); return new Blob(out, { type: 'audio/mpeg' });
}

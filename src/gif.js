// Encodeur GIF : palette commune, tramage fixe, pixels inchangés laissés transparents.
const BAYER = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2) { const o = []; for (let y = 0; y < n * 2; y++) { o.push([]); for (let x = 0; x < n * 2; x++) o[y][x] = 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]; } m = o; } return Float32Array.from(m.flat(), v => (v + .5) / 64 - .5); })();
/** Coupe médiane sur un histogramme 5 bits ; rend au plus n couleurs [r,g,b]. */
export function palette(frames, n = 255) {
  const N = new Float64Array(32768), R = new Float64Array(32768), G = new Float64Array(32768), B = new Float64Array(32768);
  for (const d of frames) for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3; N[k]++; R[k] += d[i]; G[k] += d[i + 1]; B[k] += d[i + 2]; }
  const ks = []; for (let k = 0; k < 32768; k++) if (N[k]) ks.push(k); if (!ks.length) return [[0, 0, 0]];
  const ch = [R, G, B], box = a => { let best = -1, ax = 0, c = 0; for (const k of a) c += N[k]; for (let i = 0; i < 3; i++) { let m = 0, v = 0; for (const k of a) m += ch[i][k]; m /= c; for (const k of a) v += (ch[i][k] / N[k] - m) ** 2 * N[k]; v *= [.8, 1.2, .6][i]; if (v > best) { best = v; ax = i; } } return { a, v: a.length > 1 ? best : 0, ax, c }; };
  let bs = [box(ks)];
  while (bs.length < n) {
    let i = 0; for (let j = 1; j < bs.length; j++) if (bs[j].v > bs[i].v) i = j; const b = bs[i]; if (!b.v) break;
    const C = ch[b.ax]; b.a.sort((p, q) => C[p] / N[p] - C[q] / N[q]); let s = 0, m = 0; for (const k of b.a) s += C[k]; s /= b.c; while (m < b.a.length - 1 && C[b.a[m]] / N[b.a[m]] <= s) m++; m = Math.max(1, m); bs.splice(i, 1, box(b.a.slice(0, m)), box(b.a.slice(m)));
  }
  return bs.map(b => ch.map(C => { let s = 0; for (const k of b.a) s += C[k]; return Math.round(s / b.c); }));
}
export function encodeur(w, h, pal, { alpha = false, cs = 6, tol = 9 } = {}) {
  const out = []; let buf = new Uint8Array(1 << 16), len = 0; const TR = 255, near = new Int16Array(262144).fill(-1), dict = new Int16Array(1 << 20), force = Math.max(6, 150 / Math.cbrt(pal.length) - 12);
  const w8 = v => { if (len === buf.length) { out.push(buf); buf = new Uint8Array(1 << 16); len = 0; } buf[len++] = v; }, w16 = v => { w8(v & 255); w8(v >> 8 & 255); }, str = s => { for (const c of s) w8(c.charCodeAt(0)); };
  str('GIF89a'); w16(w); w16(h); w8(0xf7); w8(TR); w8(0); for (let i = 0; i < 256; i++) { const c = pal[i] || [0, 0, 0]; w8(c[0]); w8(c[1]); w8(c[2]); } str('!\xff\x0bNETSCAPE2.0'); w8(3); w8(1); w16(0); w8(0);
  const pick = (r, g, b) => { const k = r >> 2 << 12 | g >> 2 << 6 | b >> 2; let j = near[k]; if (j >= 0) return j; let bd = 1e9; for (let i = 0; i < pal.length; i++) { const p = pal[i], d = (p[0] - r) ** 2 * .8 + (p[1] - g) ** 2 * 1.2 + (p[2] - b) ** 2 * .6; if (d < bd) { bd = d; j = i; } } return near[k] = j; };
  const cl = v => v < 0 ? 0 : v > 255 ? 255 : v | 0; let prev = null;
  function lzw(ix) {
    let cs2 = 9, next = 258, acc = 0, nb = 0; const blk = new Uint8Array(255); let bl = 0; const byte = v => { blk[bl++] = v; if (bl === 255) flush(); }, flush = () => { if (!bl) return; w8(bl); for (let i = 0; i < bl; i++) w8(blk[i]); bl = 0; }, code = c => { acc |= c << nb; nb += cs2; while (nb >= 8) { byte(acc & 255); acc >>>= 8; nb -= 8; } };
    w8(8); dict.fill(0); code(256); let p = ix[0];
    for (let i = 1; i < ix.length; i++) { const c = ix[i], k = p << 8 | c, e = dict[k]; if (e) { p = e; continue; } code(p); if (next < 4096) { dict[k] = next++; if (next > 1 << cs2 && cs2 < 12) cs2++; } else { code(256); dict.fill(0); cs2 = 9; next = 258; } p = c; }
    code(p); if (next === 1 << cs2 && cs2 < 12) cs2++; code(257); if (nb) byte(acc & 255); flush(); w8(0);
  }
  return {
    ajoute(d) {
      const ix = new Uint8Array(w * h), full = new Uint8Array(w * h);
      for (let i = 0, j = 0; i < ix.length; i++, j += 4) { if (alpha && d[j + 3] < 128) { ix[i] = full[i] = TR; continue; } const t = BAYER[(i / w | 0) % 8 * 8 + i % w % 8] * force, v = pick(cl(d[j] + t), cl(d[j + 1] + t), cl(d[j + 2] + t)); 
        // Un écart invisible avec l'image précédente garde l'ancien pixel : le fichier est bien plus léger.
        const o = !alpha && prev ? prev[i] : -1, q = o < 0 ? null : pal[o]; if (q && (o === v || Math.abs(q[0] - d[j]) < tol && Math.abs(q[1] - d[j + 1]) < tol && Math.abs(q[2] - d[j + 2]) < tol)) { full[i] = o; ix[i] = TR; } else ix[i] = full[i] = v; }
      prev = full; w8(0x21); w8(0xf9); w8(4); w8((alpha ? 2 : 1) << 2 | 1); w16(cs); w8(TR); w8(0); w8(0x2c); w16(0); w16(0); w16(w); w16(h); w8(0); lzw(ix);
    },
    fin() { w8(0x3b); out.push(buf.slice(0, len)); return new Blob(out, { type: 'image/gif' }); },
  };
}

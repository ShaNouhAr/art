// Lecture des fichiers MOV, MP4 et MKV : pistes, réglages des codecs et place de chaque image, sans charger le fichier en mémoire.
const asc = (b, a, n) => String.fromCharCode(...b.subarray(a, a + n)), hx = n => n.toString(16).padStart(2, '0');
/** Lecture par fenêtres. */
function fenetre(f, T = 1 << 20) {
  let d = 0, b = new Uint8Array(0);
  return { n: f.size, async lis(p, n) { if (p < d || p + n > d + b.length) { d = p; b = new Uint8Array(await f.slice(p, p + Math.max(n, T)).arrayBuffer()); } return b.subarray(p - d, p - d + n); } };
}
const gros = (b, p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p + i]; return v; };
/** Noms WebCodecs. */
const avcNom = d => 'avc1.' + hx(d[1]) + hx(d[2]) + hx(d[3]);
function hevcNom(d) { let c = 0; const v = gros(d, 2, 4); for (let i = 0; i < 32; i++) if (v / 2 ** i & 1) c += 2 ** (31 - i); const L = [...d.subarray(6, 12)]; while (L.length && !L.at(-1)) L.pop(); return `hvc1.${['', 'A', 'B', 'C'][d[1] >> 6]}${d[1] & 31}.${c.toString(16).toUpperCase()}.${d[1] & 32 ? 'H' : 'L'}${d[12]}${L.map(x => '.' + x.toString(16).toUpperCase()).join('')}`; }
const av1Nom = d => { const p = d[1] >> 5, l = d[1] & 31, hb = d[2] >> 6 & 1, tw = d[2] >> 5 & 1; return `av01.${p}.${String(l).padStart(2, '0')}${d[2] >> 7 ? 'H' : 'M'}.${hb ? tw ? 12 : 10 : '08'}`; };

/* ---------- MOV et MP4 ---------- */
function* boites(b, p = 0, fin = b.length) { while (p + 8 <= fin) { let n = gros(b, p, 4), t = 8; const id = asc(b, p + 4, 4); if (n === 1) { n = gros(b, p + 8, 8); t = 16; } if (!n) n = fin - p; if (n < t || p + n > fin) return; yield { id, b: b.subarray(p + t, p + n) }; p += n; } }
const enfant = (b, ...ch) => { for (const c of ch) { let t = null; for (const x of boites(b)) if (x.id === c) { t = x.b; break; } if (!t) return null; b = t; } return b; };
function esds(b) { let p = 4, oti = 0, desc = null; const tete = () => { const t = b[p++]; let n = 0, c; do { c = b[p++]; n = n << 7 | c & 127; } while (c & 128); return [t, n]; }; while (p < b.length) { const [t, n] = tete(); if (t === 3) { const f = b[p + 2]; p += 3 + (f & 128 ? 2 : 0) + (f & 64 ? 1 + b[p + 3] : 0) + (f & 32 ? 2 : 0); } else if (t === 4) { oti = b[p]; p += 13; } else { if (t === 5) desc = b.slice(p, p + n); p += n; } } return { oti, desc }; }
/** Description du son : l'en-tête QuickTime change de taille selon sa version. */
function entreeSon(id, b) {
  const v = gros(b, 8, 2); let ch = gros(b, 16, 2), bits = gros(b, 18, 2), hz = gros(b, 24, 2), p = 28, fl = 0; if (v === 1) p = 44; if (v === 2) { hz = new DataView(b.buffer, b.byteOffset + 32, 8).getFloat64(0); ch = gros(b, 40, 4); bits = gros(b, 48, 4); fl = gros(b, 52, 4); p = 64; }
  const r = b.subarray(p), S = { hz, ch, codec: id.trim(), desc: null }, e = enfant(r, 'esds') || enfant(r, 'wave', 'esds');
  if (id === 'mp4a') { const x = e && esds(e); if (!x) return { ...S, codec: 'inconnu' }; if (x.oti === 0x69 || x.oti === 0x6b) return { ...S, codec: 'mp3' }; if (x.oti === 0xa5) return { ...S, codec: 'ac3' }; return { ...S, codec: 'aac', desc: x.desc }; }
  if (id === '.mp3') return { ...S, codec: 'mp3' }; if (id === 'ac-3') return { ...S, codec: 'ac3' }; if (id === 'ec-3') return { ...S, codec: 'eac3' };
  if (id === 'Opus') { const d = enfant(r, 'dOps'); if (!d) return S; const o = new Uint8Array(8 + d.length); o.set([...'OpusHead'].map(c => c.charCodeAt(0))); o.set([1, d[1], d[3], d[2], d[7], d[6], d[5], d[4], d[9], d[8], d[10]], 8); return { ...S, codec: 'opus', desc: o, hz: 48000 }; }
  if (id === 'fLaC') { const d = enfant(r, 'dfLa'); return { ...S, codec: 'flac', desc: d && new Uint8Array([0x66, 0x4c, 0x61, 0x43, ...d.subarray(4)]) }; }
  const P = { sowt: [16, false], twos: [bits === 8 ? 8 : 16, true], in24: [24, true], in32: [32, true], fl32: [32, true, true], lpcm: [bits, !!(fl & 2), !!(fl & 1)] }[id]; if (P) return { ...S, codec: 'pcm', pcm: { bits: P[0], gros: P[1], flot: !!P[2] } }; return S;
}
async function lisMov(f, F) {
  let p = 0, moov, frag = false; while (p + 8 <= F.n) { const t = await F.lis(p, 16), id = asc(t, 4, 4); let n = gros(t, 0, 4); if (n === 1) n = gros(t, 8, 8); if (!n) n = F.n - p; if (n < 8) break; if (id === 'moov') { if (n > 3e8) break; moov = (await F.lis(p, n)).slice(8); } if (id === 'moof') frag = true; p += n; if (moov && frag) break; }
  if (!moov) throw new Error('Ce fichier est incomplet : son index est absent.'); if (frag) throw Object.assign(new Error('Fichier fragmenté.'), { repli: true });
  const mts = (b => gros(b, b[0] ? 20 : 12, 4))(enfant(moov, 'mvhd')), pistes = [];
  for (const { id, b } of boites(moov)) {
    if (id !== 'trak') continue; const mdia = enfant(b, 'mdia'), hd = enfant(mdia, 'hdlr'), genre = hd && asc(hd, 8, 4); if (genre !== 'vide' && genre !== 'soun') continue; const st = enfant(mdia, 'minf', 'stbl'), mh = enfant(mdia, 'mdhd'), ts = gros(mh, mh[0] ? 20 : 12, 4), T = n => enfant(st, n), sd = T('stsd'), e = [...boites(sd, 8)][0]; if (!e) continue;
    const stsz = T('stsz'), fixe = gros(stsz, 4, 4), n = gros(stsz, 8, 4), co = T('stco') || T('co64'), l64 = !T('stco'), nc = gros(co, 4, 4), sc = T('stsc'), ns = gros(sc, 4, 4), tt = T('stts'), ct = T('ctts'), ss = T('stss'); if (!n) continue;
    const O = new Float64Array(n), Z = new Float64Array(n), D = new Float64Array(n), C = new Float64Array(n), S = genre === 'soun' ? entreeSon(e.id, e.b) : null, bloc = S?.codec === 'pcm' ? S.pcm.bits / 8 * S.ch : 0; let i = 0, k = 0;
    for (let c = 0; c < nc && i < n; c++) { while (k + 1 < ns && gros(sc, 8 + (k + 1) * 12, 4) <= c + 1) k++; let o = l64 ? gros(co, 8 + c * 8, 8) : gros(co, 8 + c * 4, 4); for (let j = gros(sc, 12 + k * 12, 4); j-- && i < n; i++) { O[i] = o; Z[i] = bloc || fixe || gros(stsz, 12 + i * 4, 4); o += Z[i]; } }
    let t = 0; i = 0; for (let q = 0, m = gros(tt, 4, 4); q < m; q++) { const c = gros(tt, 8 + q * 8, 4), d = gros(tt, 12 + q * 8, 4); for (let j = 0; j < c && i < n; j++, i++) { D[i] = t; t += d; } } while (i < n) D[i++] = t;
    if (ct) { i = 0; for (let q = 0, m = gros(ct, 4, 4); q < m; q++) { const c = gros(ct, 8 + q * 8, 4), d = gros(ct, 12 + q * 8, 4) | 0; for (let j = 0; j < c && i < n; j++) C[i++] = d; } }
    // Montage de la piste : temps mort au début, puis première image utile.
    let vide = 0, debut = 0; const el = enfant(b, 'edts', 'elst'); if (el) for (let q = 0, m = gros(el, 4, 4), L = el[0] ? 20 : 12; q < m; q++) { const a = 8 + q * L, du = gros(el, a, el[0] ? 8 : 4), me = el[0] ? gros(el, a + 8, 8) : gros(el, a + 4, 4); if (me >= (el[0] ? 2 ** 63 : 0xffffffff)) vide += du / mts; else { debut = me; break; } }
    const cles = ss ? new Set(Array.from({ length: gros(ss, 4, 4) }, (_, q) => gros(ss, 8 + q * 4, 4) - 1)) : null, paquets = Array.from({ length: n }, (_, q) => ({ o: O[q], n: Z[q], t: (D[q] + C[q] - debut) / ts + vide, cle: !cles || cles.has(q) })), duree = t / ts;
    // Le PCM est décrit échantillon par échantillon : on le regroupe.
    if (bloc) { const G = []; for (const x of paquets) { const g = G.at(-1); if (g && g.o + g.n === x.o && g.n + x.n <= 4096 * bloc) g.n += x.n; else G.push(x); } paquets.length = 0; for (const g of G) paquets.push(g); }
    if (genre === 'vide') { const tk = enfant(b, 'tkhd'), a = tk[0] ? 52 : 40, B = e.b, w = gros(B, 24, 2), hh = gros(B, 26, 2), r = B.subarray(78), P = { genre: 'video', w, h: hh, mat: tk.slice(a, a + 36), paquets, duree, codec: e.id.trim(), desc: null, dw: gros(tk, a + 36, 2), dh: gros(tk, a + 40, 2) }, g = x => enfant(r, x)?.slice();
      if (/^avc[13]$/.test(e.id)) { P.codec = 'h264'; P.desc = g('avcC'); P.nom = P.desc && avcNom(P.desc); } else if (/^(hvc1|hev1|dvh1|dvhe)$/.test(e.id)) { P.codec = 'hevc'; P.desc = g('hvcC'); P.nom = P.desc && hevcNom(P.desc); } else if (e.id === 'vp09') { P.codec = 'vp9'; P.nom = 'vp09.00.51.08'; } else if (e.id === 'av01') { P.codec = 'av1'; const d = g('av1C'); P.nom = d && av1Nom(d); } pistes.push(P); }
    else pistes.push({ genre: 'son', ...S, paquets, duree, langue: String.fromCharCode(...[10, 5, 0].map(s => (gros(mh, mh[0] ? 32 : 20, 2) >> s & 31) + 96)) });
  }
  return pistes;
}

/* ---------- MKV et WebM ---------- */
const CODECS = { 'V_MPEG4/ISO/AVC': 'h264', 'V_MPEGH/ISO/HEVC': 'hevc', V_VP8: 'vp8', V_VP9: 'vp9', V_AV1: 'av1', A_OPUS: 'opus', A_VORBIS: 'vorbis', 'A_MPEG/L3': 'mp3', A_FLAC: 'flac', A_AC3: 'ac3', A_EAC3: 'eac3', A_DTS: 'dts', A_TRUEHD: 'truehd', 'A_PCM/INT/LIT': 'pcm', 'A_PCM/INT/BIG': 'pcm', 'A_PCM/FLOAT/IEEE': 'pcm' };
const vint = (b, p, garde) => { let n = 1, m = 128; while (n < 9 && !(b[p] & m)) { n++; m >>= 1; } if (n > 8) return null; let v = garde ? b[p] : b[p] & m - 1, plein = (b[p] & m - 1) === m - 1; for (let i = 1; i < n; i++) { v = v * 256 + b[p + i]; plein &&= b[p + i] === 255; } return { v: plein && !garde ? -1 : v, n }; };
function* ebml(b, p = 0) { while (p < b.length - 1) { const i = vint(b, p, true); if (!i) return; const s = vint(b, p + i.n); if (!s) return; p += i.n + s.n; const fin = s.v < 0 ? b.length : Math.min(b.length, p + s.v); yield { id: i.v, b: b.subarray(p, fin) }; p = fin; } }
const ent = b => gros(b, 0, b.length), flot = b => { const d = new DataView(b.buffer, b.byteOffset, b.length); return b.length === 4 ? d.getFloat32(0) : b.length === 8 ? d.getFloat64(0) : 0; }, tx = b => new TextDecoder().decode(b).replace(/\0+$/, '');
const plat = b => { const o = {}; for (const x of ebml(b)) (o[x.id] ||= []).push(x.b); return o; };
async function lisMkv(f, F, prog, stop) {
  let p = 0, ech = 1e6, tc = 0, der = null, coup = 0; const P = new Map(), pistes = [], DESC = new Set([0x18538067, 0x1f43b675, 0xa0]);
  const bloc = async (o, n, simple) => {
    const b = await F.lis(o, Math.min(n, 4096)), k = vint(b, 0), t = P.get(k.v); der = null; if (!t) return; let q = k.n, rel = gros(b, q, 2); if (rel > 32767) rel -= 65536; const fl = b[q + 2], lac = fl >> 1 & 3; q += 3; const T0 = (tc + rel) * ech / 1e9, tailles = [];
    if (lac) { const nb = b[q++] + 1, reste = () => n - q - tailles.reduce((s, x) => s + x, 0); if (lac === 1) { for (let i = 0; i < nb - 1; i++) { let s = 0, c; do { c = b[q++]; s += c; } while (c === 255); tailles.push(s); } tailles.push(reste()); } else if (lac === 2) for (let i = 0; i < nb; i++) tailles.push((n - q) / nb); else { let v = vint(b, q); q += v.n; let s = v.v; tailles.push(s); for (let i = 1; i < nb - 1; i++) { v = vint(b, q); q += v.n; s += v.v - (2 ** (7 * v.n - 1) - 1); tailles.push(s); } tailles.push(reste()); } } else tailles.push(n - q);
    for (const [i, z] of tailles.entries()) { const pas = t.dd || t.pas || 0; der = { o: o + q, n: z, t: T0 + i * pas, cle: simple ? !!(fl & 128) : true }; if (t.pre) der.pre = t.pre; t.paquets.push(der); q += z; }
  };
  while (p < F.n - 2) {
    if (++coup % 400 === 0) { prog?.(p / F.n); await new Promise(r => setTimeout(r)); if (stop?.()) return null; }
    const b = await F.lis(p, Math.min(16, F.n - p)), i = vint(b, 0, true); if (!i) break; const s = vint(b, i.n); if (!s) break; const o = p + i.n + s.n; if (DESC.has(i.v)) { p = o; continue; } if (s.v < 0) break; const fin = o + s.v; if (fin > F.n) break; const corps = () => F.lis(o, s.v);
    if (i.v === 0xe7) tc = ent(await corps()); else if (i.v === 0xa3) await bloc(o, s.v, true); else if (i.v === 0xa1) await bloc(o, s.v, false); else if (i.v === 0xfb) { if (der) der.cle = false; }
    else if (i.v === 0x1549a966) { const q = plat(await corps()); if (q[0x2ad7b1]) ech = ent(q[0x2ad7b1][0]); }
    else if (i.v === 0x1654ae6b) for (const e of plat((await corps()).slice())[0xae] || []) {
      const q = plat(e), g = ent(q[0x83][0]), id = tx(q[0x86][0]), t = { codec: CODECS[id] || (id.startsWith('A_AAC') ? 'aac' : id), desc: q[0x63a2]?.[0] || null, dd: q[0x23e383] ? ent(q[0x23e383][0]) / 1e9 : 0, nomP: q[0x536e] ? tx(q[0x536e][0]) : '', langue: q[0x22b59c] ? tx(q[0x22b59c][0]) : 'eng', defaut: !q[0x88] || !!ent(q[0x88][0]), paquets: [] };
      const c = q[0x6d80] && plat(q[0x6d80][0])[0x6240]?.map(x => plat(x)).find(x => x[0x5034]); if (c) { const z = plat(c[0x5034][0]), algo = z[0x4254] ? ent(z[0x4254][0]) : 0; if (algo === 3) t.pre = z[0x4255]?.[0]; else t.codec = 'compressé'; }
      if (g === 1) { const v = plat(q[0xe0][0]); Object.assign(t, { genre: 'video', w: ent(v[0xb0][0]), h: ent(v[0xba][0]) }); t.dw = v[0x54b0] && !(v[0x54b2] && ent(v[0x54b2][0])) ? ent(v[0x54b0][0]) : t.w; t.dh = v[0x54ba] && !(v[0x54b2] && ent(v[0x54b2][0])) ? ent(v[0x54ba][0]) : t.h; const d = t.desc; t.nom = t.codec === 'h264' && d ? avcNom(d) : t.codec === 'hevc' && d ? hevcNom(d) : t.codec === 'av1' && d ? av1Nom(d) : t.codec === 'vp9' ? 'vp09.00.51.08' : t.codec; if (t.codec === 'vp9') t.desc = null; }
      else if (g === 2) { const a = q[0xe1] ? plat(q[0xe1][0]) : {}; Object.assign(t, { genre: 'son', hz: a[0xb5] ? Math.round(flot(a[0xb5][0])) : 8000, ch: a[0x9f] ? ent(a[0x9f][0]) : 1 }); t.pas = { mp3: 1152, ac3: 1536, aac: 1024 }[t.codec] / t.hz || 0; if (t.codec === 'pcm') t.pcm = { bits: ent(a[0x6264][0]), gros: id.endsWith('BIG'), flot: id.endsWith('IEEE') }; }
      else continue; P.set(ent(q[0xd7][0]), t); pistes.push(t);
    }
    p = fin;
  }
  for (const t of pistes) {
    const L = t.paquets, D = t.dd; if (!L.length) continue;
    // Les horaires du MKV sont arrondis à la milliseconde : on retrouve la cadence exacte quand elle est connue.
    if (t.genre === 'video' && D) { const a = Math.min(...L.slice(0, 40).map(x => x.t)); if (L.every(x => Math.abs(x.t - a - Math.round((x.t - a) / D) * D) < .0016)) for (const x of L) x.t = a + Math.round((x.t - a) / D) * D; }
    let max = -Infinity, min = Infinity; for (const x of L) { if (x.t > max) max = x.t; if (x.t < min) min = x.t; } t.duree = max - min + (D || (max - min) / Math.max(1, L.length - 1));
  }
  return pistes;
}
/** Pistes d'un fichier : {genre, codec, nom, desc, paquets: [{o, n, t, cle, pre}], …}. Lève une erreur marquée « repli » si seul le lecteur du navigateur peut s'en charger. */
export async function pistesDe(f, prog, stop) {
  const F = fenetre(f), b = await F.lis(0, Math.min(16, f.size)); let L, format;
  if (b.length > 8 && gros(b, 0, 4) === 0x1a45dfa3) { format = 'mkv'; L = await lisMkv(f, F, prog, stop); } else if (/^(ftyp|moov|mdat|wide|free|skip|pnot)$/.test(asc(b, 4, 4))) { format = 'mov'; L = await lisMov(f, F); } else throw Object.assign(new Error('Ce fichier n’est ni un MOV, ni un MP4, ni un MKV.'), { repli: true });
  if (!L) return null; L = L.filter(t => t.paquets.length); return { format, video: L.find(t => t.genre === 'video'), sons: L.filter(t => t.genre === 'son') };
}

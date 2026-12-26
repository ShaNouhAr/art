// Écriture des fichiers MP4 et WebM avec une piste vidéo et, au besoin, une piste audio.
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >> 8 & 255, n & 255], txt = s => [...s].map(c => c.charCodeAt(0)), nul = n => new Array(n).fill(0);
const colle = k => { const t = []; for (const x of k.flat(9)) t.push(x); return t; }, box = (t, ...k) => { const b = colle(k); return [...u32(b.length + 8), ...txt(t), ...b]; }, full = (t, v, f, ...k) => box(t, [v, ...u32(f).slice(1)], ...k), MAT = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
/** Description Opus (OpusHead), telle que l'encodeur la donne ou reconstruite. */
const opusHead = (d, ch) => d?.length >= 19 ? d : new Uint8Array([...txt('OpusHead'), 1, ch, 56, 1, 0x80, 0xbb, 0, 0, 0, 0, 0]);
/** Regroupe les échantillons par tranches d'une seconde, vidéo et son alternés. */
function tranches(v, a, fps) {
  const L = []; let iv = 0, ia = 0;
  for (let s = 1; iv < v.length || a && ia < a.paquets.length; s++) {
    const jv = Math.min(v.length, Math.round(s * fps)); if (jv > iv) { L.push({ p: 0, de: iv, a: jv, t: iv / fps }); iv = jv; }
    if (a) { const de = ia, t = de * a.pas / a.hz; while (ia < a.paquets.length && ia * a.pas / a.hz < s) ia++; if (ia > de) L.push({ p: 1, de, a: ia, t }); }
  }
  return L;
}
/** v : {images:[{data,cle}], desc, w, h, fps} ; a : {paquets:[Uint8Array], desc, codec:'aac'|'opus', pas, hz, ch} ou null. */
export function mp4(v, a) {
  const TV = v.fps * 1000, durV = v.images.length / v.fps, durA = a ? a.paquets.length * a.pas / a.hz : 0, T = 1000, dur = Math.round(Math.max(durV, durA) * T), L = tranches(v.images, a, v.fps), octets = (p, i) => p ? a.paquets[i] : v.images[i].data;
  const table = (p, base) => {
    const m = L.filter(x => x.p === p), pos = []; let o = base; for (const x of L) { if (x.p === p) pos.push(o); for (let i = x.de; i < x.a; i++) o += octets(x.p, i).length; }
    const sc = []; m.forEach((x, i) => { if (!i || m[i - 1].a - m[i - 1].de !== x.a - x.de) sc.push(u32(i + 1), u32(x.a - x.de), u32(1)); }); const n = p ? a.paquets.length : v.images.length, sz = []; for (let i = 0; i < n; i++) sz.push(u32(octets(p, i).length));
    return [full('stts', 0, 0, u32(1), u32(n), u32(p ? a.pas : 1000)), full('stsc', 0, 0, u32(sc.length / 3), sc), full('stsz', 0, 0, u32(0), u32(n), sz), full('stco', 0, 0, u32(pos.length), pos.map(u32))];
  };
  const trak = (p, base) => {
    const ts = p ? a.hz : TV, d = p ? a.paquets.length * a.pas : v.images.length * 1000, cles = p ? [] : v.images.flatMap((s, i) => s.cle ? [i + 1] : []);
    let entree; if (!p) entree = box('avc1', nul(6), u16(1), nul(16), u16(v.w), u16(v.h), u32(0x480000), u32(0x480000), u32(0), u16(1), nul(32), u16(24), [255, 255], box('avcC', [...v.desc]));
    else { const tete = [nul(6), u16(1), nul(8), u16(a.ch), u16(16), u32(0), u32(a.hz * 65536 >>> 0)];
      if (a.codec === 'aac') { const D = (t, ...k) => { const b = colle(k); return [t, 0x80, 0x80, 0x80, b.length, ...b]; }; entree = box('mp4a', tete, full('esds', 0, 0, D(3, u16(2), 0, D(4, 0x40, 0x15, 0, 0, 0, u32(192000), u32(160000), D(5, [...a.desc])), D(6, 2)))); }
      else { const o = opusHead(a.desc, a.ch); entree = box('Opus', tete, box('dOps', 0, o[9], [o[11], o[10]], [o[15], o[14], o[13], o[12]], [o[17], o[16]], o[18])); } }
    return box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(p + 1), u32(0), u32(dur), nul(8), u16(0), u16(p ? 1 : 0), u16(p ? 0x100 : 0), u16(0), MAT, u32(p ? 0 : v.w * 65536), u32(p ? 0 : v.h * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(d), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), txt(p ? 'soun' : 'vide'), nul(12), txt('Art'), [0]),
        box('minf', p ? full('smhd', 0, 0, nul(4)) : full('vmhd', 0, 1, nul(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), box('stbl', full('stsd', 0, 0, u32(1), entree), table(p, base), p ? [] : full('stss', 0, 0, u32(cles.length), cles.map(u32))))));
  };
  const moov = base => box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(T), u32(dur), u32(0x10000), u16(0x100), nul(10), MAT, nul(24), u32(a ? 3 : 2)), trak(0, base), a ? trak(1, base) : []);
  const tete = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), n = moov(0).length, data = L.flatMap(x => Array.from({ length: x.a - x.de }, (_, i) => octets(x.p, x.de + i))), taille = data.reduce((s, x) => s + x.length, 8);
  return new Blob([Uint8Array.from(tete), Uint8Array.from(moov(tete.length + n + 8)), Uint8Array.from([...u32(taille), ...txt('mdat')]), ...data], { type: 'video/mp4' });
}
/** Même entrée que mp4(), avec VP8/VP9 et Opus. codec : 'V_VP9' ou 'V_VP8'. */
export function webm(v, a, codec) {
  const long = n => { const b = []; for (let i = 7; i >= 0; i--) b.push(Math.floor(n / 2 ** (8 * i)) & 255); return b; }, taille = n => { const b = long(n); b[0] = 1; return b; }, E = (id, ...k) => { const b = colle(k); return [...id, ...taille(b.length), ...b]; }, N = (id, n) => { const b = long(n); while (b.length > 1 && !b[0]) b.shift(); return E(id, b); }, F = (id, x) => { const d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, x); return E(id, [...new Uint8Array(d.buffer)]); }, S = (id, s) => E(id, txt(s));
  const dur = Math.max(v.images.length / v.fps, a ? a.paquets.length * a.pas / a.hz : 0) * 1000, L = [];
  v.images.forEach((im, i) => L.push({ t: Math.round(i * 1000 / v.fps), p: 1, d: im.data, cle: im.cle })); a?.paquets.forEach((d, i) => L.push({ t: Math.round(i * a.pas * 1000 / a.hz), p: 2, d, cle: true })); L.sort((x, y) => x.t - y.t || y.p - x.p);
  const G = []; for (const x of L) { let g = G.at(-1); if (!g || x.p === 1 && x.cle && x.t > g.t || x.t - g.t > 30000) G.push(g = { t: x.t, k: [], n: 0 }); const e = Uint8Array.from([0xa3, ...taille(x.d.length + 4), 0x80 | x.p, x.t - g.t >> 8 & 255, x.t - g.t & 255, x.cle ? 0x80 : 0]); g.k.push(e, x.d); g.n += e.length + x.d.length; }
  const o = a && opusHead(a.desc, a.ch), info = E([0x15, 0x49, 0xa9, 0x66], N([0x2a, 0xd7, 0xb1], 1000000), F([0x44, 0x89], dur), S([0x4d, 0x80], 'Art'), S([0x57, 0x41], 'Art'));
  const pistes = E([0x16, 0x54, 0xae, 0x6b], E([0xae], N([0xd7], 1), N([0x73, 0xc5], 1), N([0x83], 1), N([0x9c], 0), S([0x86], codec), E([0xe0], N([0xb0], v.w), N([0xba], v.h))), a ? E([0xae], N([0xd7], 2), N([0x73, 0xc5], 2), N([0x83], 2), N([0x9c], 0), S([0x86], 'A_OPUS'), N([0x56, 0xaa], Math.round((o[10] | o[11] << 8) / 48000 * 1e9)), N([0x56, 0xbb], 80000000), E([0x63, 0xa2], [...o]), E([0xe1], F([0xb5], a.hz), N([0x9f], a.ch))) : []);
  const tc = G.map(g => N([0xe7], g.t)), poids = G.map((g, i) => 12 + tc[i].length + g.n), reperes = base => { let p = base; return E([0x1c, 0x53, 0xbb, 0x6b], G.map((g, i) => { const e = E([0xbb], N([0xb3], g.t), E([0xb7], N([0xf7], 1), E([0xf1], long(p)))); p += poids[i]; return e; })); };
  const saut = (i, c) => E([0x11, 0x4d, 0x9b, 0x74], [[[0x15, 0x49, 0xa9, 0x66], i], [[0x16, 0x54, 0xae, 0x6b], i + info.length], [[0x1c, 0x53, 0xbb, 0x6b], c]].map(([id, p]) => E([0x4d, 0xbb], E([0x53, 0xab], id), E([0x53, 0xac], long(p))))), ls = saut(0, 0).length, c0 = ls + info.length + pistes.length, base = c0 + reperes(0).length;
  const tete = [...E([0x1a, 0x45, 0xdf, 0xa3], N([0x42, 0x86], 1), N([0x42, 0xf7], 1), N([0x42, 0xf2], 4), N([0x42, 0xf3], 8), S([0x42, 0x82], 'webm'), N([0x42, 0x87], 4), N([0x42, 0x85], 2)), 0x18, 0x53, 0x80, 0x67, ...taille(base + poids.reduce((s, x) => s + x, 0)), ...saut(ls, c0), ...info, ...pistes, ...reperes(base)];
  return new Blob([Uint8Array.from(tete), ...G.flatMap((g, i) => [Uint8Array.from([0x1f, 0x43, 0xb6, 0x75, ...taille(tc[i].length + g.n), ...tc[i]]), ...g.k])], { type: 'video/webm' });
}

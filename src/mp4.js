// Conteneur MP4 minimal : une piste vidéo H.264 à cadence fixe.
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >> 8 & 255, n & 255], txt = s => [...s].map(c => c.charCodeAt(0)), nul = n => new Array(n).fill(0);
const box = (t, ...k) => { const b = k.flat(); return [...u32(b.length + 8), ...txt(t), ...b]; }, full = (t, v, f, ...k) => box(t, [v, ...u32(f).slice(1)], ...k), MAT = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
/** images : [{data: Uint8Array, cle}] ; avcC : description du décodeur ; fps entier. */
export function mp4(images, avcC, w, h, fps) {
  const TS = 600, d = TS / fps, dur = images.length * d, cles = images.flatMap((s, i) => s.cle ? [i + 1] : []);
  const moov = at => box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(TS), u32(dur), u32(0x10000), u16(0x100), nul(10), MAT, nul(24), u32(2)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(dur), nul(16), MAT, u32(w * 65536), u32(h * 65536)),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(TS), u32(dur), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), txt('vide'), nul(12), txt('Art'), [0]),
        box('minf', full('vmhd', 0, 1, nul(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), box('avc1', nul(6), u16(1), nul(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), nul(32), u16(24), [255, 255], box('avcC', [...avcC]))),
            full('stts', 0, 0, u32(1), u32(images.length), u32(d)), full('stss', 0, 0, u32(cles.length), cles.flatMap(u32)), full('stsc', 0, 0, u32(1), u32(1), u32(images.length), u32(1)), full('stsz', 0, 0, u32(0), u32(images.length), images.flatMap(s => u32(s.data.length))), full('stco', 0, 0, u32(1), u32(at)))))));
  const tete = box('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41')), n = moov(0).length, taille = images.reduce((s, i) => s + i.data.length, 8);
  return new Blob([new Uint8Array([...tete, ...moov(tete.length + n + 8), ...u32(taille), ...txt('mdat')]), ...images.map(i => i.data)], { type: 'video/mp4' });
}

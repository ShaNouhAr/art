// Archive ZIP sans compression : les photos sont déjà compressées.
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
export function zip() {
  const parts = [], dir = [], names = new Set(); let off = 0; const D = new Date(), time = D.getHours() << 11 | D.getMinutes() << 5 | D.getSeconds() >> 1, date = D.getFullYear() - 1980 << 9 | D.getMonth() + 1 << 5 | D.getDate();
  const head = (sig, n, f) => { const v = new DataView(new ArrayBuffer(n)); v.setUint32(0, sig, true); f((o, x) => v.setUint16(o, x, true), (o, x) => v.setUint32(o, x, true)); return new Uint8Array(v.buffer); };
  return {
    async ajoute(name, blob) {
      const m = name.match(/^(.*?)(\.\w+)?$/); for (let i = 2; names.has(name.toLowerCase()); i++) name = `${m[1]} (${i})${m[2] || ''}`; names.add(name.toLowerCase());
      const n = new TextEncoder().encode(name), b = new Uint8Array(await blob.arrayBuffer()), c = crc(b), at = off, com = (w2, w4, o) => { w2(o, 20); w2(o + 2, 0x800); w2(o + 6, time); w2(o + 8, date); w4(o + 10, c); w4(o + 14, b.length); w4(o + 18, b.length); w2(o + 22, n.length); };
      parts.push(head(0x04034b50, 30, (a, d) => com(a, d, 4)), n, blob); off += 30 + n.length + b.length; dir.push(head(0x02014b50, 46, (a, d) => { a(4, 20); com(a, d, 6); d(42, at); }), n);
    },
    fin() { const size = dir.reduce((s, x) => s + x.length, 0), k = dir.length / 2; return new Blob([...parts, ...dir, head(0x06054b50, 22, (a, d) => { a(8, k); a(10, k); d(12, size); d(16, off); })], { type: 'application/zip' }); },
  };
}

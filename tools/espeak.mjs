// Réduit espeak-ng au français et à l'anglais : 24 Mo de langues deviennent environ 1 Mo.
import fs from 'fs';
export function espeak(src, out) {
  const js = fs.readFileSync(src + '/espeak-ng.js', 'utf8'), data = fs.readFileSync(src + '/espeak-ng.data'), m = js.match(/loadPackage\(\{files:(\[.*?\]),remote_package_size:\d+\}\)/s); if (!m) throw new Error('espeak-ng : format inconnu');
  const tous = [...m[1].matchAll(/\{filename:"([^"]+)",start:(\d+),end:(\d+)\}/g)].map(f => [f[1], +f[2], +f[3]]), garde = tous.filter(([n]) => /\/(fr_dict|en_dict|phon(data|index|tab)|intonations|lang\/roa\/fr|lang\/gmw\/en(-US)?)$/.test(n)), bouts = []; let o = 0;
  const L = garde.map(([n, a, b]) => { const s = o; bouts.push(data.subarray(a, b)); o += b - a; return `{filename:"${n}",start:${s},end:${o}}`; }); if (L.length < 8) throw new Error('espeak-ng : fichiers manquants ' + garde.map(g => g[0]));
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/espeak.mjs', js.replace(m[0], () => `loadPackage({files:[${L}],remote_package_size:${o}})`)); fs.writeFileSync(out + '/espeak-ng.data', Buffer.concat(bouts)); fs.copyFileSync(src + '/COPYING', out + '/LICENSE.txt');
  return garde.map(g => g[0].split('/').pop());
}

// node tools/polices.mjs : récupère les polices de src/polices-plus.js (licences libres) dans static/fonts/plus.
import fs from 'fs'; import path from 'path'; import { PLUS } from '../src/polices-plus.js';
const D = path.resolve(import.meta.dirname, '../static/fonts/plus'), file = PLUS.filter(p => !fs.existsSync(`${D}/${p[1]}.woff2`)), rates = []; fs.mkdirSync(D, { recursive: true });
await Promise.all(Array.from({ length: 6 }, async () => { for (let p; p = file.pop();) { const [f, id, w] = p; try { const r = await fetch(`https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/latin-${w}-normal.woff2`), b = Buffer.from(await r.arrayBuffer()); if (!r.ok || b.toString('latin1', 0, 4) !== 'wOF2') throw new Error(r.status); fs.writeFileSync(`${D}/${id}.woff2`, b); } catch (e) { rates.push(`${f} (${e.message})`); } } }));
console.log(fs.readdirSync(D).length, 'polices en plus', rates.length ? '; manquent : ' + rates.join(', ') : ''); process.exitCode = rates.length ? 1 : 0;

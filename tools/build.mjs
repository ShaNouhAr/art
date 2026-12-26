// node tools/build.mjs [--dev] : assemble le site dans dist/ (ou dev/).
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import zlib from 'zlib';
const R = path.resolve(import.meta.dirname, '..'), dev = process.argv.includes('--dev'), out = path.join(R, dev ? 'dev' : 'stage'), nm = path.join(R, 'tools/node_modules'), S = path.join(R, 'static');
const rd = f => fs.readFileSync(f), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
// Icônes utilisées
const src = walk(path.join(R, 'src')).filter(f => f.endsWith('.js') && !f.endsWith('icons.gen.js')), txt = src.map(f => rd(f, 'utf8').toString()).join('\n');
const names = new Set([...txt.matchAll(/ph:([a-z-]+)/g)].map(m => m[1])); for (const m of txt.matchAll(/tool\('\w+', '[^']+', '([a-z-]+)'/g)) names.add(m[1]); for (const m of txt.matchAll(/\bA\('\w+', '[^']+', '([a-z-]+)'/g)) names.add(m[1]);
const icons = {}, miss = []; for (const n of names) { if (!n) continue; const f = `${nm}/@phosphor-icons/core/assets/regular/${n}.svg`; fs.existsSync(f) ? icons[n] = rd(f).toString() : miss.push(n); } if (miss.length) { console.error('Icônes absentes :', miss.join(', ')); process.exit(1); }
fs.writeFileSync(path.join(R, 'src/icons.gen.js'), 'export const ICONS=' + JSON.stringify(icons));
// Fichiers statiques tiers
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
for (const f of ['ort.wasm.min.mjs', 'ort.webgpu.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) cp(`${nm}/onnxruntime-web/dist/${f}`, `${S}/ort/${f}`);
cp(`${nm}/@mediapipe/tasks-vision/vision_bundle.mjs`, `${S}/mp/vision_bundle.mjs`); for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) cp(`${nm}/@mediapipe/tasks-vision/wasm/${f}`, `${S}/mp/wasm/${f}`);
// Polices
let css = "@font-face{font-family:Onest;src:url(/fonts/onest.woff2) format('woff2');font-weight:100 900;font-display:swap}\n"; cp(`${nm}/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2`, `${S}/fonts/onest.woff2`);
const { FONTS } = await import(path.join(R, 'src/fonts.js')); for (const f of FONTS.slice(1)) { const id = f.f.toLowerCase().replace(/ /g, '-'); for (const w of f.w || [400]) { const n = `${id}-latin-${w}-normal.woff2`; cp(`${nm}/@fontsource/${id}/files/${n}`, `${S}/fonts/${n}`); css += `@font-face{font-family:"${f.f}";src:url(/fonts/${n}) format('woff2');font-weight:${w};font-display:swap}\n`; } }
// Stickers : un fichier par catégorie, libellés français
{ const d = `${nm}/@iconify-json/fluent-emoji-flat/`, J = f => JSON.parse(rd(f)), ic = J(d + 'icons.json').icons, cat = J(d + 'metadata.json').categories, chars = J(d + 'chars.json'), fr = new Map(J(`${nm}/emojibase-data/fr/data.json`).map(e => [e.hexcode.toLowerCase().replace(/-fe0f/g, ''), e])), code = {}; for (const [h, n] of Object.entries(chars)) code[n] ||= h.replace(/-fe0f/g, '');
  const order = [['Smileys & Emotion', 'Émotions'], ['Animals & Nature', 'Nature'], ['Food & Drink', 'Cuisine'], ['Activities', 'Loisirs'], ['Objects', 'Objets'], ['Travel & Places', 'Voyage'], ['Symbols', 'Symboles'], ['People & Body', 'Personnes'], ['Flags', 'Drapeaux']], items = [], plain = s => s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');
  fs.mkdirSync(S + '/stickers', { recursive: true }); order.forEach(([k], c) => { const o = {}; for (const id of cat[k]) { if (/-(dark|light|medium|medium-dark|medium-light)$/.test(id) || !ic[id]) continue; const e = fr.get(code[id]); o[id] = ic[id].body; items.push({ id, c, o: e?.order ?? 9999, l: e?.label || id.replace(/-/g, ' '), k: plain([e?.label || '', ...(e?.tags || []), id.replace(/-/g, ' ')].join(' ')) }); } fs.writeFileSync(`${S}/stickers/${c}.json`, JSON.stringify(o)); });
  items.sort((a, b) => a.c - b.c || a.o - b.o).forEach(i => delete i.o); fs.writeFileSync(S + '/stickers/index.json', JSON.stringify({ cats: order.map(o => ({ n: o[1] })), items })); console.log(items.length, 'stickers,', items.filter(i => i.l === i.id.replace(/-/g, ' ')).length, 'sans libellé français'); }
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const opt = { bundle: true, format: 'esm', target: ['es2022', 'safari16.4', 'chrome111', 'firefox113'], minify: !dev, legalComments: 'none', external: ['/ort/*', '/mp/*'], define: { __DEV__: String(dev) }, sourcemap: dev ? 'inline' : false, logLevel: 'warning' };
const hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
const js = (await esbuild.build({ ...opt, entryPoints: [path.join(R, 'src/main.js')], write: false })).outputFiles[0].contents, wk = (await esbuild.build({ ...opt, entryPoints: [path.join(R, 'src/ai.worker.js')], write: false })).outputFiles[0].contents;
const cssOut = (await esbuild.transform(css + rd(path.join(R, 'src/style.css')), { loader: 'css', minify: !dev, target: ['safari16.4', 'chrome111', 'firefox113'] })).code;
const nJS = `app.${hash(js)}.js`, nCSS = `app.${hash(cssOut)}.css`; fs.writeFileSync(`${out}/${nJS}`, js); fs.writeFileSync(`${out}/${nCSS}`, cssOut); fs.writeFileSync(`${out}/ai.worker.js`, wk);
const html = rd(path.join(R, 'src/index.html')).toString().replace('%JS%', nJS).replace('%CSS%', nCSS); fs.writeFileSync(out + '/index.html', html); cp(path.join(R, 'src/manifest.webmanifest'), out + '/manifest.webmanifest');
for (const f of ['entree.html', 'entree.js', 'confidentialite.html', 'sw-sortie.js']) cp(path.join(R, 'src', f), path.join(out, f));
for (const f of walk(S)) cp(f, path.join(out, path.relative(S, f)));
const bigV = hash(Buffer.concat(walk(S).filter(f => !f.includes('/icons/')).sort().map(f => Buffer.from(path.relative(S, f) + fs.statSync(f).size)))), shell = ['/', '/' + nJS, '/' + nCSS, '/ai.worker.js', '/manifest.webmanifest', '/fonts/onest.woff2', '/icons/icon.svg', '/icons/192.png'];
const sw = rd(path.join(R, 'src/sw.js')).toString().replace('%V%', hash(js + cssOut + html + wk + bigV)).replace('%SHELL%', JSON.stringify(shell)).replace('%BIG%', bigV); fs.writeFileSync(out + '/sw.js', sw);
if (!dev) for (const f of walk(out)) if (/\.(js|mjs|css|html|json|wasm|webmanifest|svg|onnx|tflite)$/.test(f)) { const b = rd(f), z = zlib.gzipSync(b, { level: 9 }); if (z.length < b.length * .93) fs.writeFileSync(f + '.gz', z); }
console.log(dev ? 'dev' : 'stage', nJS, (js.length / 1024).toFixed(0) + ' Ko', nCSS);

// node tools/build.mjs [--dev] : assemble le site dans dist/ (ou dev/).
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import zlib from 'zlib'; import { espeak } from './espeak.mjs';
const R = path.resolve(import.meta.dirname, '..'), dev = process.argv.includes('--dev'), out = path.join(R, dev ? 'dev' : 'stage'), nm = path.join(R, 'tools/node_modules'), S = path.join(R, 'static');
const rd = f => fs.readFileSync(f), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
// Icônes utilisées
const src = walk(path.join(R, 'src')).filter(f => f.endsWith('.js') && !f.endsWith('.gen.js')), txt = src.map(f => rd(f, 'utf8').toString()).join('\n');
const names = new Set([...txt.matchAll(/ph:([a-z-]+)/g)].map(m => m[1])); for (const m of txt.matchAll(/tool\('\w+', '[^']+', '([a-z-]+)'/g)) names.add(m[1]); for (const m of txt.matchAll(/\bA\('\w+', '[^']+', '([a-z-]+)'/g)) names.add(m[1]);
const icons = {}, miss = []; for (const n of names) { if (!n) continue; const f = `${nm}/@phosphor-icons/core/assets/regular/${n}.svg`; fs.existsSync(f) ? icons[n] = rd(f).toString() : miss.push(n); } if (miss.length) { console.error('Icônes absentes :', miss.join(', ')); process.exit(1); }
fs.writeFileSync(path.join(R, 'src/icons.gen.js'), 'export const ICONS=' + JSON.stringify(icons));
// Symboles pleins : seul le tracé est gardé.
{ const { SYMBOLES } = await import(path.join(R, 'src/symboles.js')), o = {}; for (const n in SYMBOLES) o[n] = [...rd(`${nm}/@phosphor-icons/core/assets/fill/${n}-fill.svg`).toString().matchAll(/ d="([^"]+)"/g)].map(m => m[1]).join(''); fs.writeFileSync(path.join(R, 'src/symboles.gen.js'), 'export const TRACES=' + JSON.stringify(o)); }
// Fichiers statiques tiers
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
for (const f of ['ort.wasm.min.mjs', 'ort.webgpu.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) cp(`${nm}/onnxruntime-web/dist/${f}`, `${S}/ort/${f}`);
cp(`${nm}/@mediapipe/tasks-vision/vision_bundle.mjs`, `${S}/mp/vision_bundle.mjs`); for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) cp(`${nm}/@mediapipe/tasks-vision/wasm/${f}`, `${S}/mp/wasm/${f}`);
for (const [a, b] of [['pdf-lib/dist/pdf-lib.esm.min.js', 'pdf-lib.mjs'], ['pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf.mjs'], ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.mjs'], ['pdf-lib/LICENSE.md', 'LICENSE-pdf-lib.txt'], ['pdfjs-dist/LICENSE', 'LICENSE-pdfjs.txt']]) cp(`${nm}/${a}`, `${S}/pdf/${b}`);
for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) for (const f of walk(`${nm}/pdfjs-dist/${d}`)) cp(f, `${S}/pdf/${d}/${path.basename(f)}`);
for (const [a, b] of [['@breezystack/lamejs/dist/lamejs.js', 'mp3/lame.mjs'], ['@breezystack/lamejs/LICENSE', 'mp3/LICENSE.txt'], ['libheif-js/libheif-wasm/libheif-bundle.mjs', 'heic/libheif.mjs'], ['libheif-js/LICENSE', 'heic/LICENSE.txt'], ['mammoth/mammoth.browser.min.js', 'word/mammoth.js'], ['mammoth/LICENSE', 'word/LICENSE.txt']]) cp(`${nm}/${a}`, `${S}/${b}`);
espeak(`${nm}/@echogarden/espeak-ng-emscripten`, `${S}/voix`);
// Polices
let css = "@font-face{font-family:Onest;src:url(/fonts/onest.woff2) format('woff2');font-weight:100 900;font-display:swap}\n"; cp(`${nm}/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2`, `${S}/fonts/onest.woff2`);
const { FONTS } = await import(path.join(R, 'src/fonts.js')); for (const f of FONTS.slice(1)) { const id = f.f.toLowerCase().replace(/ /g, '-'); for (const w of f.w || [400]) { const n = `${id}-latin-${w}-normal.woff2`; cp(`${nm}/@fontsource/${id}/files/${n}`, `${S}/fonts/${n}`); css += `@font-face{font-family:"${f.f}";src:url(/fonts/${n}) format('woff2');font-weight:${w};font-display:swap}\n`; } }
// Stickers : un fichier par catégorie, libellés français
{ const d = `${nm}/@iconify-json/fluent-emoji-flat/`, J = f => JSON.parse(rd(f)), ic = J(d + 'icons.json').icons, cat = J(d + 'metadata.json').categories, chars = J(d + 'chars.json'), fr = new Map(J(`${nm}/emojibase-data/fr/data.json`).map(e => [e.hexcode.toLowerCase().replace(/-fe0f/g, ''), e])), code = {}; for (const [h, n] of Object.entries(chars)) code[n] ||= h.replace(/-fe0f/g, '');
  const order = [['Smileys & Emotion', 'Émotions'], ['Animals & Nature', 'Nature'], ['Food & Drink', 'Cuisine'], ['Activities', 'Loisirs'], ['Objects', 'Objets'], ['Travel & Places', 'Voyage'], ['Symbols', 'Symboles'], ['People & Body', 'Personnes'], ['Flags', 'Drapeaux']], items = [], plain = s => s.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');
  fs.mkdirSync(S + '/stickers', { recursive: true }); order.forEach(([k], c) => { const o = {}; for (const id of cat[k]) { if (/-(dark|light|medium|medium-dark|medium-light)$/.test(id) || !ic[id]) continue; const e = fr.get(code[id]); o[id] = ic[id].body; items.push({ id, c, o: e?.order ?? 9999, l: e?.label || id.replace(/-/g, ' '), k: plain([e?.label || '', ...(e?.tags || []), id.replace(/-/g, ' ')].join(' ')) }); } fs.writeFileSync(`${S}/stickers/${c}.json`, JSON.stringify(o)); });
  const { badges } = await import('./badges.mjs'), c = order.length, corps = {};
  order.push(['badges','Badges']);
  for (const {id,l,body} of badges()) { corps[id]=body; items.push({id,l,c,o:items.length,k:plain('badge '+l)}); }
  fs.writeFileSync(S+'/stickers/'+c+'.json',JSON.stringify(corps));
  items.sort((a, b) => a.c - b.c || a.o - b.o).forEach(i => delete i.o); fs.writeFileSync(S + '/stickers/index.json', JSON.stringify({ cats: order.map(o => ({ n: o[1] })), items })); console.log(items.length, 'stickers,', items.filter(i => i.l === i.id.replace(/-/g, ' ')).length, 'sans libellé français'); }
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const opt = { bundle: true, format: 'esm', target: ['es2022', 'safari16.4', 'chrome111', 'firefox113'], minify: !dev, legalComments: 'none', external: ['/ort/*', '/mp/*', '/pdf/*', '/mp3/*', '/heic/*', '/voix/*', '/word/*'], define: { __DEV__: String(dev) }, sourcemap: dev ? 'inline' : false, logLevel: 'warning' };
const hash = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);
const js = (await esbuild.build({ ...opt, entryPoints: [path.join(R, 'src/main.js')], write: false })).outputFiles[0].contents, wk = (await esbuild.build({ ...opt, entryPoints: [path.join(R, 'src/ai.worker.js')], write: false })).outputFiles[0].contents;
// Transcription et traduction : transformers.js appelle le même moteur ONNX que le reste.
const ortUnique = { name: 'ort', setup(b) { b.onResolve({ filter: /^onnxruntime-(web|common)/ }, () => ({ path: '/ort/ort.wasm.min.mjs', external: true })); } }, pw = (await esbuild.build({ ...opt, minify: true, sourcemap: false, nodePaths: [nm], conditions: ['browser'], plugins: [ortUnique], entryPoints: [path.join(R, 'src/parole.worker.js')], write: false })).outputFiles[0].contents;
const cssOut = (await esbuild.transform(css + rd(path.join(R, 'src/style.css')), { loader: 'css', minify: !dev, target: ['safari16.4', 'chrome111', 'firefox113'] })).code;
const nJS = `app.${hash(js)}.js`, nCSS = `app.${hash(cssOut)}.css`; fs.writeFileSync(`${out}/${nJS}`, js); fs.writeFileSync(`${out}/${nCSS}`, cssOut); fs.writeFileSync(`${out}/ai.worker.js`, wk); fs.writeFileSync(`${out}/parole.worker.js`, pw);
const html = rd(path.join(R, 'src/index.html')).toString().replace('%JS%', nJS).replace('%CSS%', nCSS); fs.writeFileSync(out + '/index.html', html); cp(path.join(R, 'src/manifest.webmanifest'), out + '/manifest.webmanifest');
for (const f of ['entree.html', 'entree.js', 'confidentialite.html', 'sw-sortie.js']) cp(path.join(R, 'src', f), path.join(out, f));
// Les modèles sont liés plutôt que recopiés : ils pèsent plusieurs centaines de Mo.
for (const f of walk(S)) { const d = path.join(out, path.relative(S, f)); fs.mkdirSync(path.dirname(d), { recursive: true }); f.includes('/models/') ? fs.linkSync(f, d) : fs.copyFileSync(f, d); }
const bigV = hash(Buffer.concat(walk(S).filter(f => !f.includes('/icons/')).sort().map(f => Buffer.from(path.relative(S, f) + fs.statSync(f).size)))), shell = ['/', '/' + nJS, '/' + nCSS, '/ai.worker.js', '/parole.worker.js', '/manifest.webmanifest', ...['fonts', 'samples'].flatMap(dir => fs.readdirSync(path.join(S, dir)).filter(n => /\.(woff2|jpg)$/.test(n)).sort().map(n => '/' + dir + '/' + n)), '/icons/icon.svg', '/icons/192.png'];
const sw = rd(path.join(R, 'src/sw.js')).toString().replace('%V%', hash(js + cssOut + html + wk + pw + bigV + JSON.stringify(shell) + rd(path.join(R, 'src/sw.js')))).replace('%SHELL%', JSON.stringify(shell)).replace('%BIG%', bigV); fs.writeFileSync(out + '/sw.js', sw);
if (!dev) for (const f of walk(out)) if (/\.(js|mjs|css|html|json|wasm|webmanifest|svg|onnx|tflite)$/.test(f) && fs.statSync(f).size < 45e6) { const b = rd(f), z = zlib.gzipSync(b, { level: 9 }); if (z.length < b.length * .93) fs.writeFileSync(f + '.gz', z); }
console.log(dev ? 'dev' : 'stage', nJS, (js.length / 1024).toFixed(0) + ' Ko', nCSS);

// Modèles exécutés sur l'appareil. Aucune image ne part sur le réseau.
let ort, gpuOrt; const sess = {}, SIZE = { ormbg: 44315205, migan: 28079181, esrgan: 4994683, bruit: 3416227, style: 7107101, couleur: 56507646, flou: 91736251, sam_enc: 8882165, sam_dec: 4903810 }; // tailles réelles, le serveur annonce celles compressées
const say = (id, o) => postMessage({ id, ...o });
async function runtime(gpu) {
  if (gpu) { gpuOrt ||= await import('/ort/ort.webgpu.min.mjs'); gpuOrt.env.wasm.wasmPaths = '/ort/'; return gpuOrt; }
  if (!ort) { ort = await import('/ort/ort.wasm.min.mjs'); ort.env.wasm.wasmPaths = '/ort/'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; ort.env.logLevel = 'error'; }
  return ort;
}
async function load(id, name, gpu) {
  const key = name + (gpu ? 'G' : ''); if (sess[key]) return sess[key];
  const r = await fetch('/models/' + name + '.onnx'); if (!r.ok) throw new Error('Modèle introuvable (' + r.status + ')');
  const total = SIZE[name], rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; say(id, { load: total ? Math.min(1, n / total) : null, mb: n / 1e6 }); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  say(id, { stage: 'run' });
  const rt = await runtime(gpu);
  return sess[key] = await rt.InferenceSession.create(buf, { executionProviders: [gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all' });
}
/** Passe une image par morceaux qui se recouvrent, avec un fondu entre eux. fait(Float32 CHW, T) → Float32 CHW. */
async function tuiles(id, px, w, h, T, M, fait) {
  const S = T - 2 * M, nx = Math.max(1, Math.ceil((w - 2 * M) / S)), ny = Math.max(1, Math.ceil((h - 2 * M) / S)), acc = new Float32Array(w * h * 3), pds = new Float32Array(w * h), out = new Uint8ClampedArray(w * h * 4); let n = 0;
  for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
    const X = Math.max(0, Math.min(tx * S, w - T)), Y = Math.max(0, Math.min(ty * S, h - T)), f = new Float32Array(3 * T * T), N = T * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const a = X + x, b = Y + y, i = ((b < h ? b : Math.max(0, 2 * h - 2 - b)) * w + (a < w ? a : Math.max(0, 2 * w - 2 - a))) * 4, o = y * T + x; f[o] = px[i] / 255; f[o + N] = px[i + 1] / 255; f[o + 2 * N] = px[i + 2] / 255; }
    const d = await fait(f, T); for (let y = 0; y < T && Y + y < h; y++) for (let x = 0; x < T && X + x < w; x++) { const g = Math.min(1, (Math.min(X ? x : 1e9, X + T < w ? T - 1 - x : 1e9, Y ? y : 1e9, Y + T < h ? T - 1 - y : 1e9) + .5) / (2 * M)) || 1e-3, i = (Y + y) * w + X + x, o = y * T + x; pds[i] += g; for (let c = 0; c < 3; c++) acc[i * 3 + c] += d[o + c * N] * g; }
    say(id, { p: ++n / (nx * ny) });
  }
  for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = acc[i * 3 + c] / pds[i] * 255; out[i * 4 + 3] = 255; } return out;
}
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, chw = (px, n) => { const f = new Float32Array(3 * n); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[i + c * n] = px[i * 4 + c] / 255; return f; };
let vue = null;
const ops = {
  /** Rend l'image coloriée, 512 × 512. */
  async colorise(id, { px }) {
    const s = await load(id, 'couleur'), N = 512 * 512, f = new Float32Array(3 * N), L = new Float32Array(N); for (let i = 0; i < N; i++) { const Y = .2126 * lin(px[i * 4] / 255) + .7152 * lin(px[i * 4 + 1] / 255) + .0722 * lin(px[i * 4 + 2] / 255); L[i] = Y > .008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; f[i] = f[i + N] = f[i + 2 * N] = gam(Y); }
    const d = (await s.run({ x: new ort.Tensor('float32', f, [1, 3, 512, 512]) })).ab.data, out = new Uint8ClampedArray(N * 4), g = t => t > .206893 ? t ** 3 : (t - 16 / 116) / 7.787;
    for (let i = 0; i < N; i++) { const y = (L[i] + 16) / 116, X = .950456 * g(y + d[i] / 500), Y = g(y), Z = 1.088754 * g(y - d[i + N] / 200); out[i * 4] = gam(Math.max(0, 3.240479 * X - 1.53715 * Y - .498535 * Z)) * 255; out[i * 4 + 1] = gam(Math.max(0, -.969256 * X + 1.875991 * Y + .041556 * Z)) * 255; out[i * 4 + 2] = gam(Math.max(0, .055648 * X - .204043 * Y + 1.057311 * Z)) * 255; out[i * 4 + 3] = 255; }
    return { px: out };
  },
  async debruite(id, { px, w, h, force }) { const s = await load(id, 'bruit'), k = new ort.Tensor('float32', Float32Array.of(force), [1, 1, 1, 1]); return { px: await tuiles(id, px, w, h, 256, 12, async (f, T) => (await s.run({ x: new ort.Tensor('float32', f, [1, 3, T, T]), s: k })).y.data) }; },
  async deflou(id, { px, w, h }) { const s = await load(id, 'flou'); return { px: await tuiles(id, px, w, h, 384, 32, async (f, T) => (await s.run({ lq: new ort.Tensor('float32', f, [1, 3, T, T]) })).output.data) }; },
  async style(id, { px, w, h, st, sw, sh, k }) { const s = await load(id, 'style'), d = (await s.run({ c: new ort.Tensor('float32', chw(px, w * h), [1, 3, h, w]), t: new ort.Tensor('float32', chw(st, sw * sh), [1, 3, sh, sw]), k: new ort.Tensor('float32', Float32Array.of(k), [1]) })).y, H = d.dims[2], W = d.dims[3], out = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = Math.min(H - 1, y) * W + Math.min(W - 1, x), o = (y * w + x) * 4; for (let c = 0; c < 3; c++) out[o + c] = d.data[i + c * W * H] * 255; out[o + 3] = 255; } return { px: out }; },
  async samVoit(id, { px, w, h, jeton }) { const s = await load(id, 'sam_enc'), N = 1024 * 1024, f = new Float32Array(3 * N), m = [123.675, 116.28, 103.53], e = [58.395, 57.12, 57.375]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) f[y * 1024 + x + c * N] = (px[(y * w + x) * 4 + c] - m[c]) / e[c]; vue = { jeton, ...await s.run({ pixel_values: new ort.Tensor('float32', f, [1, 3, 1024, 1024]) }) }; return {}; },
  async samTouche(id, { P, w, h, jeton }) {
    if (vue?.jeton !== jeton) throw new Error('Photo oubliée : rouvre l’outil.'); const s = await load(id, 'sam_dec'), n = P.length, r = await s.run({ input_points: new ort.Tensor('float32', Float32Array.from(P.flatMap(p => [p[0], p[1]])), [1, 1, n, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(P, p => BigInt(p[2])), [1, 1, n]), image_embeddings: vue.image_embeddings, image_positional_embeddings: vue.image_positional_embeddings });
    const q = r.iou_scores.data, b = [0, 1, 2].reduce((a, i) => q[i] > q[a] ? i : a, 0), W = Math.max(1, Math.round(w / 4)), H = Math.max(1, Math.round(h / 4)), a = new Uint8ClampedArray(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = 255 / (1 + Math.exp(-r.pred_masks.data[b * 65536 + y * 256 + x] * 1.4)); return { a, w: W, h: H };
  },
  async cutout(id, { px }) { // RGBA 1024×1024
    const s = await load(id, 'ormbg'), N = 1024 * 1024, f = new Float32Array(3 * N); 
    for (let i = 0; i < N; i++) { f[i] = px[i * 4] / 255; f[i + N] = px[i * 4 + 1] / 255; f[i + 2 * N] = px[i * 4 + 2] / 255; }
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, 1024, 1024]) }, [s.outputNames[0]]), d = r[s.outputNames[0]].data;
    let lo = 1e9, hi = -1e9; for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const a = new Uint8ClampedArray(N), k = 1 / Math.max(1e-6, hi - lo);
    for (let i = 0; i < N; i++) { let v = (d[i] - lo) * k; v = Math.min(1, Math.max(0, (v - .06) / .86)); a[i] = v * 255; }
    return { a, weak: hi < .35 };
  },
  async erase(id, { px, mask, w, h }) {
    const s = await load(id, 'migan'), N = w * h, im = new Uint8Array(3 * N);
    for (let i = 0; i < N; i++) { im[i] = px[i * 4]; im[i + N] = px[i * 4 + 1]; im[i + 2 * N] = px[i * 4 + 2]; }
    const r = await s.run({ image: new ort.Tensor('uint8', im, [1, 3, h, w]), mask: new ort.Tensor('uint8', mask, [1, 1, h, w]) }), d = r.result.data, out = new Uint8ClampedArray(N * 4);
    for (let i = 0; i < N; i++) { out[i * 4] = d[i]; out[i * 4 + 1] = d[i + N]; out[i * 4 + 2] = d[i + 2 * N]; out[i * 4 + 3] = 255; }
    return { px: out };
  },
  async upscale(id, { px, w, h, gpu }) {
    let g = gpu, s; if (g) try { s = await load(id, 'esrgan', true); } catch (e) { console.warn(e); g = false; } if (!g) s = await load(id, 'esrgan');
    const rt = await runtime(g), T = 128, M = 8, S = T - 2 * M, out = new Uint8ClampedArray(w * h * 16 * 4), W4 = w * 4, nx = Math.ceil(w / S), ny = Math.ceil(h / S); let done = 0;
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
      const x0 = tx * S, y0 = ty * S, f = new Float32Array(3 * T * T);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const sx = Math.min(w - 1, Math.max(0, x0 + x - M)), sy = Math.min(h - 1, Math.max(0, y0 + y - M)), i = (sy * w + sx) * 4, o = y * T + x; f[o] = px[i] / 255; f[o + T * T] = px[i + 1] / 255; f[o + 2 * T * T] = px[i + 2] / 255; }
      const r = await s.run({ image: new rt.Tensor('float32', f, [1, 3, T, T]) }), d = r.upscaled_image.data, Q = T * 4, m = M * 4, ew = Math.min(S, w - x0) * 4, eh = Math.min(S, h - y0) * 4;
      for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) { const i = (y + m) * Q + x + m, o = ((y0 * 4 + y) * W4 + x0 * 4 + x) * 4; out[o] = d[i] * 255; out[o + 1] = d[i + Q * Q] * 255; out[o + 2] = d[i + 2 * Q * Q] * 255; out[o + 3] = 255; }
      say(id, { p: ++done / (nx * ny) });
    }
    return { px: out };
  },
};
onmessage = async ({ data: { id, op, ...a } }) => {
  try { const r = await ops[op](id, a), t = Object.values(r).filter(v => v?.buffer).map(v => v.buffer); postMessage({ id, ok: r }, t); }
  catch (e) { console.error(e); say(id, { err: String(e?.message || e) }); }
};

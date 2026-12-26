// Modèles exécutés sur l'appareil. Aucune image ne part sur le réseau.
let ort, gpuOrt; const sess = {}, SIZE = { ormbg: 44315205, migan: 28079181, esrgan: 4994683 }; // tailles réelles, le serveur annonce celles compressées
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
const ops = {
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

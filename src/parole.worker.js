// Parole : transcription (Whisper), traduction (Opus-MT) et voix de synthèse (Piper). Rien ne sort de l'appareil.
import { pipeline, env, Florence2ForConditionalGeneration, AutoProcessor, RawImage } from '@huggingface/transformers';
import * as ort from '/ort/ort.wasm.min.mjs';
env.allowRemoteModels = false; env.allowLocalModels = true; env.localModelPath = '/models/'; env.useBrowserCache = false; env.useWasmCache = false;
for (const e of [ort.env, env.backends.onnx]) { e.wasm.wasmPaths = '/ort/'; e.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; e.wasm.proxy = false; e.logLevel = 'error'; }
const dit = (id, o) => postMessage({ id, ...o }), P = {};
/** Un seul grand modèle à la fois : la mémoire d'un téléphone n'en tient pas deux. */
async function charge(id, tache, nom) {
  if (P[nom]) return P[nom]; for (const k in P) { await P[k].dispose?.(); delete P[k]; }
  const F = {}, opt = { dtype: 'q8', device: 'wasm', local_files_only: true, progress_callback: e => { if (e.status !== 'progress' || !e.total) return; F[e.file] = [e.loaded, e.total]; const t = Object.values(F).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); dit(id, { load: Math.min(1, t[0] / t[1]), mb: t[0] / 1e6 }); } };
  let p; if (tache === 'description') { const m = await Florence2ForConditionalGeneration.from_pretrained(nom, opt), a = await AutoProcessor.from_pretrained(nom, opt); p = { m, a, dispose: () => m.dispose() }; } else p = await pipeline(tache, nom, opt);
  dit(id, { stage: 'run' }); return P[nom] = p;
}
let voix;
async function pretVoix(id) {
  if (voix) return voix; const lit = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Voix introuvable (' + r.status + ')'); return r; };
  const conf = await (await lit('/models/voix-fr.json')).json(), r = await lit('/models/voix-fr.onnx'), rd = r.body.getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; dit(id, { load: Math.min(1, n / 76753841), mb: n / 1e6 }); }
  const b = new Uint8Array(n); let o = 0; for (const p of L) { b.set(p, o); o += p.length; } dit(id, { stage: 'run' });
  const M = await (await import('/voix/espeak.mjs')).default({ locateFile: f => '/voix/' + f }), e = new M.eSpeakNGWorker(); e.set_voice('', 'fr');
  return voix = { conf, e, s: await ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }) };
}
const OPS = {
  /** son : mono 16 kHz. Rend des phrases datées. */
  async transcris(id, { son, langue }) {
    const p = await charge(id, 'automatic-speech-recognition', 'whisper-base'), PAS = 28, HZ = 16000, D = son.length / HZ, out = []; let t = 0;
    // Morceau par morceau, coupé dans un silence : la progression est visible et un raté ne gâche pas la suite.
    while (t < D - .2) {
      let fin = Math.min(D, t + PAS); if (fin < D) { let mieux = 1e9, ou = fin; for (let c = fin - 6; c < fin; c += .1) { let e = 0; const a = Math.floor(c * HZ); for (let i = a; i < a + 3200 && i < son.length; i++) e += Math.abs(son[i]); if (e < mieux) { mieux = e; ou = c + .1; } } fin = ou; }
      const m = son.subarray(Math.floor(t * HZ), Math.floor(fin * HZ)); let e = 0; for (let i = 0; i < m.length; i += 7) e = Math.max(e, Math.abs(m[i]));
      if (e > .012) { const r = await p(m, { language: langue || undefined, task: 'transcribe', return_timestamps: true, max_new_tokens: 220 }); for (const c of r.chunks || []) { const a = t + (c.timestamp[0] ?? 0), b = Math.min(fin, t + (c.timestamp[1] ?? fin - t)); if (c.text.trim() && b > a) out.push({ a, b, txt: c.text.trim() }); } }
      t = fin; dit(id, { p: t / D });
    }
    return { L: out };
  },
  async traduis(id, { L, sens }) { const p = await charge(id, 'translation', 'opus-mt-' + sens), out = []; for (const l of L) { out.push(l.trim() ? (await p(l.replace(/\s+/g, ' ')))[0].translation_text : ''); dit(id, { p: out.length / L.length }); } return { L: out }; },
  /** px : RGBA. Rend une description en anglais. */
  async decrit(id, { px, w, h }) {
    const { m, a } = await charge(id, 'description', 'florence'), im = new RawImage(px, w, h, 4).rgb(), T = '<MORE_DETAILED_CAPTION>', e = await a(im, a.construct_prompts(T)), ids = await m.generate({ ...e, max_new_tokens: 110, num_beams: 1, do_sample: false });
    const t = a.post_process_generation(a.batch_decode(ids, { skip_special_tokens: false })[0], T, im.size)[T].replace(/<[^>]*>/g, '').trim(); if (!t) throw new Error('Rien à décrire sur cette image.');
    // Une génération arrêtée à la limite laisse une phrase en suspens.
    return { txt: /[.!?]$/.test(t) || !/[.!?]\s/.test(t) ? t : t.replace(/([.!?])[^.!?]*$/, '$1') };
  },
  async parle(id, { txt, qui, vite }) {
    const { conf, e, s } = await pretVoix(id), ph = txt.replace(/[«»"()*_]/g, ' ').replace(/[’]/g, '’').match(/[^.!?;:,\n…]+[.!?;:,\n…]*/g) || [], groupes = []; let g = '';
    for (const q of ph) { g += q; if (/[.!?\n…]\s*$/.test(q) || g.length > 160) { groupes.push(g); g = ''; } } if (g.trim()) groupes.push(g);
    const out = []; let n = 0;
    for (const [k, G] of groupes.entries()) {
      const ids = [...conf.map['^'], ...conf.map._]; for (const q of G.match(/[^.!?;:,\n…]+[.!?;:,\n…]*/g) || []) { const m = q.trim(), pt = (m.match(/[.!?;:,…]+$/) || [''])[0][0] || ''; if (!/[\p{L}\p{N}]/u.test(m)) continue; const ipa = e.synthesize_ipa(m.replace(/[.!?;:,…]+$/, ''), () => {}).ipa.replace(/_/g, '').replace(/\s+/g, ' ').trim(); for (const c of (ipa + (pt === '…' ? '.' : pt) + ' ').normalize('NFD')) if (conf.map[c]) ids.push(...conf.map[c], ...conf.map._); } ids.push(...conf.map.$); if (ids.length < 6) continue;
      const r = await s.run({ input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new ort.Tensor('float32', Float32Array.of(conf.noise_scale, conf.length_scale / (vite || 1), conf.noise_w), [3]), sid: new ort.Tensor('int64', BigInt64Array.of(BigInt(conf.voix[qui] ?? 0)), [1]) });
      const d = Float32Array.from(r.output.data); out.push(d, new Float32Array(conf.hz * .22)); n += d.length + Math.floor(conf.hz * .22); dit(id, { p: (k + 1) / groupes.length });
    }
    if (!n) throw new Error('Aucun mot à lire.'); const son = new Float32Array(n); let o = 0; for (const d of out) { son.set(d, o); o += d.length; } let m = 0; for (const v of son) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < n; i++) son[i] *= .9 / m; return { son, hz: conf.hz };
  },
};
onmessage = async ({ data: { id, op, ...a } }) => { try { const r = await OPS[op](id, a); postMessage({ id, ok: r }, r.son ? [r.son.buffer] : []); } catch (e) { console.error(e); dit(id, { err: String(e?.message || e) }); } };

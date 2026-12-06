// Grava a leitura em segundo plano (fora da tela principal): voz Piper "faber" (CC0) + MP3 (lamejs)
importScripts("ort.wasm.min.js", "piper_phonemize.js", "lame.min.js");
let SESS = null, CFG = null, PHW = null, PHD = null;
const post = (m, t) => self.postMessage(m, t || []);
function b64(s) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
async function cached(key, loader, approx, tick) {
  let c = null;
  try { c = await caches.open("b90-voz"); const h = await c.match(key); if (h) { const b = await h.arrayBuffer(); tick(approx); return b; } } catch (e) {}
  const buf = await loader();
  try { if (c) await c.put(key, new Response(buf.slice(0))); } catch (e) {}
  return buf;
}
async function getBin(url, tick) { const r = await fetch(url); if (!r.ok) throw new Error("falha ao baixar " + url); const b = await r.arrayBuffer(); tick(b.byteLength); return b; }
async function getB64(parts, tick) {
  const out = []; for (const p of parts) { const r = await fetch(p); if (!r.ok) throw new Error("falha ao baixar a voz"); const t = await r.text(); tick(t.length * .75); out.push(b64(t.trim())); }
  const buf = new Uint8Array(out.reduce((a, b) => a + b.length, 0)); let o = 0; out.forEach(p => { buf.set(p, o); o += p.length; }); return buf.buffer;
}
async function init() {
  if (SESS) return;
  const TOTAL = 10595041 + 18077249 + 635212 + 63201457; let got = 0, last = 0;
  const tick = n => { got += n; const p = Math.min(.99, got / TOTAL); if (p - last > .01) { last = p; post({ t: "dl", p }); } };
  CFG = await (await fetch("voice.json")).json();
  const [ph, wasm, dat, model] = await Promise.all([
    cached("tts/piper_phonemize.wasm", () => getBin("piper_phonemize.wasm", () => {}), 635212, tick).then(b => (tick(0), b)),
    cached("tts/ort-wasm-simd.wasm", () => getBin("ort-wasm-simd.wasm", tick), 10595041, tick),
    cached("tts/piper_phonemize.data", () => getB64(["phdata.b64.0.txt", "phdata.b64.1.txt"], tick), 18077249, tick),
    cached("tts/voice.onnx", () => getB64([0, 1, 2, 3, 4].map(i => `voice.b64.${i}.txt`), tick), 63201457, tick)]);
  PHW = ph; PHD = dat;
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = "./"; try { ort.env.wasm.wasmBinary = wasm; } catch (e) {}
  SESS = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ["wasm"] });
  post({ t: "dl", p: 1 });
}
function phon(lines) {
  return new Promise(async (res, rej) => { const out = [];
    try { const m = await createPiperPhonemize({ print: l => { try { out.push(JSON.parse(l).phoneme_ids); } catch (e) {} }, printErr: () => {}, locateFile: f => f, wasmBinary: PHW, getPreloadedPackage: () => PHD });
      m.callMain(["-l", CFG.espeak.voice, "--input", JSON.stringify(lines.map(t => ({ text: t }))), "--espeak_data", "/espeak-ng-data"]); res(out); } catch (e) { rej(e); } });
}
async function synth(ids) {
  if (!ids || !ids.length) return new Float32Array(0); const I = CFG.inference;
  const r = await SESS.run({ input: new ort.Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new ort.Tensor("float32", Float32Array.from([I.noise_scale, I.length_scale, I.noise_w]), [3]) });
  return r.output.data;
}
async function make(job) {
  const SR = CFG.audio.sample_rate, lines = job.lines;
  const ids = await phon(lines.map(t => t || "."));
  const parts = [], starts = []; let pos = 0; const gap = s => { const n = Math.round(SR * s); parts.push(new Float32Array(n)); pos += n; };
  gap(.25);
  for (let k = 0; k < lines.length; k++) {
    starts.push(pos / SR);
    if (lines[k]) { const a = await synth(ids[k]); parts.push(a); pos += a.length; gap(job.first && k === 0 ? .7 : .32); }
    post({ t: "prog", id: job.id, p: (k + 1) / lines.length });
  }
  const pcm = new Int16Array(pos); let o = 0; parts.forEach(a => { for (let i = 0; i < a.length; i++) { const v = a[i]; pcm[o++] = v >= 1 ? 32767 : v <= -1 ? -32768 : (v * 32767) | 0; } });
  const enc = new lamejs.Mp3Encoder(1, SR, 48), ch = []; for (let i = 0; i < pcm.length; i += 1152) { const b = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (b.length) ch.push(new Uint8Array(b)); }
  const fl = enc.flush(); if (fl.length) ch.push(new Uint8Array(fl));
  return { blob: new Blob(ch, { type: "audio/mpeg" }), starts, dur: pos / SR };
}
self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.cmd === "init") { await init(); post({ t: "ready" }); }
    else if (m.cmd === "make") { await init(); const r = await make(m); post({ t: "done", id: m.id, blob: r.blob, starts: r.starts, dur: r.dur }); }
  } catch (err) { post({ t: "err", id: m.id, msg: String(err && err.message || err) }); }
};

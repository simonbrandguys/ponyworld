// Ljud gjorda med kod: hovslag, vind, fåglar och små signaler.
let ctx = null, master = null, noiseBuf = null, wind = null, water = null, rainG = null, on = true;

export function initAudio() {
  if (ctx || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.035;
    src.connect(f).connect(g).connect(master); src.start();
    wind = { f, g };
    // Vatten: ett ljusare brus som hörs nära sjön och ån.
    const ws = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    ws.buffer = noiseBuf; ws.loop = true; wf.type = 'bandpass'; wf.frequency.value = 1100; wf.Q.value = 0.6; wg.gain.value = 0;
    ws.connect(wf).connect(wg).connect(master); ws.start(); water = wg;
    // Regn: ett jämnt, ljust brus som tonas in när det börjar dugga.
    { const rs = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain(); rs.buffer = noiseBuf; rs.loop = true; rf.type = 'highpass'; rf.frequency.value = 2600; rg.gain.value = 0; rs.connect(rf).connect(rg).connect(master); rs.start(); rainG = rg; }
  } catch (e) { ctx = null; }
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.9 : 0; }
function burst(freq, q, dur, vol, type = 'bandpass') {
  if (!ctx || !on) return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  src.buffer = noiseBuf; src.loopStart = Math.random() * 0.8; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.8, dur + 0.02);
}
export function hoof(surface, gait) {
  const v = 0.25 + gait * 0.12, r = 0.9 + Math.random() * 0.2;
  if (surface === 'water') burst(2200 * r, 0.7, 0.22, v * 0.7, 'highpass');
  else if (surface === 'sand') burst(120 * r, 1.2, 0.09, v * 1.3);
  else if (surface === 'dirt' || surface === 'rock') { burst(260 * r, 2.5, 0.06, v * 1.5); burst(900 * r, 3, 0.03, v * 0.4); }
  else burst(150 * r, 1.5, 0.08, v * 1.4);
}
export function step() { burst(300, 1.5, 0.05, 0.12); }
function tone(freq, t0, dur, vol, type = 'sine', slide = 0) {
  if (!ctx || !on) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}
export function sfx(name) {
  if (name === 'shoe') { tone(880, 0, 0.18, 0.2); tone(1320, 0.09, 0.3, 0.2); }
  else if (name === 'good') { tone(660, 0, 0.14, 0.16); tone(880, 0.1, 0.14, 0.16); tone(1175, 0.2, 0.3, 0.16); }
  else if (name === 'soft') tone(520, 0, 0.2, 0.1);
  else if (name === 'snort') { burst(500, 0.8, 0.35, 0.3, 'lowpass'); burst(180, 2, 0.25, 0.25); }
  else if (name === 'land') burst(90, 1, 0.16, 0.9);
  else if (name === 'crunch') { for (let i = 0; i < 4; i++) setTimeout(() => { burst(1400, 2, 0.06, 0.5); burst(500, 2, 0.05, 0.3); }, 700 + i * 330); }
  else if (name === 'brush') { for (let i = 0; i < 6; i++) setTimeout(() => burst(3200, 0.8, 0.16, 0.22, 'highpass'), 300 + i * 420); }
  else if (name === 'door') { burst(160, 2, 0.12, 0.5); tone(180, 0.05, 0.25, 0.08, 'triangle', 0.7); }
  else if (name === 'hop') burst(240, 1.2, 0.08, 0.35);
  else if (name === 'anvil') { for (let i = 0; i < 4; i++) { tone(1900, 0.5 + i * 0.6, 0.25, 0.1, 'triangle', 0.98); tone(2850, 0.5 + i * 0.6, 0.18, 0.05); } }
  else if (name === 'wash') { for (let i = 0; i < 16; i++) setTimeout(() => burst(2600 + Math.random() * 1500, 0.6, 0.3, 0.14, 'highpass'), i * 250); }
  else if (name === 'flutter') { for (let i = 0; i < 7; i++) setTimeout(() => burst(1800 + Math.random() * 900, 1.2, 0.05, 0.16, 'highpass'), i * 55); }
  else if (name === 'no') tone(220, 0, 0.2, 0.12, 'triangle', 0.7);
  else if (name === 'whinny') { for (let i = 0; i < 9; i++) tone((i < 3 ? 700 + i * 170 : 1250 - i * 95) * (0.97 + Math.random() * 0.06), i * 0.085, 0.13, 0.07, 'sawtooth', i % 2 ? 0.9 : 1.08); }
  else if (name === 'boost') { burst(1800, 0.7, 0.45, 0.16, 'highpass'); tone(520, 0, 0.22, 0.05, 'sine', 1.9); }
  else if (name === 'boxroll') { for (let i = 0; i < 14; i++) setTimeout(() => burst(700 + i * 90, 3, 0.05, 0.22), i * i * 8); }
  else if (name === 'boxpop') { burst(300, 1, 0.25, 0.6); tone(784, 0, 0.14, 0.14); tone(1047, 0.1, 0.3, 0.14); }
  else if (name === 'boxbig') { burst(200, 1, 0.4, 0.8); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.5, 0.13, 'triangle')); tone(1568, 0.5, 0.9, 0.1); }
  else if (name === 'whistle') { tone(1500, 0, 0.18, 0.12, 'sine', 1.5); tone(2200, 0.2, 0.25, 0.12, 'sine', 0.8); }
}
let birdT = 4, cricketT = 2;
// env: { water: 0..1 nära vatten, dusk: 0..1 skymning, forest: sant i skog }
export function ambience(dt, speed, env = {}) {
  if (!ctx || !on) return;
  if (wind) { wind.g.gain.value = 0.03 + Math.min(0.09, speed * 0.008); wind.f.frequency.value = 380 + speed * 60; }
  if (water) water.gain.value += ((env.water || 0) * 0.075 - water.gain.value) * Math.min(1, dt * 2);
  if (rainG) rainG.gain.value += ((env.rain || 0) * 0.05 - rainG.gain.value) * Math.min(1, dt * 1.5);
  const dusk = env.dusk || 0;
  if (env.rain > 0.3) birdT = Math.max(birdT, 4);   // fåglarna tystnar i regn
  birdT -= dt;
  if (birdT < 0) {
    birdT = (env.forest ? 1.5 : 3) + Math.random() * (env.forest ? 4 : 7) + dusk * 14;
    const base = 2200 + Math.random() * 1800, n = 2 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) tone(base * (0.9 + Math.random() * 0.3), i * 0.11, 0.08, 0.035, 'sine', 1.15 + Math.random() * 0.3);
  }
  // Syrsor när solen går ner.
  cricketT -= dt;
  if (dusk > 0.4 && cricketT < 0) { cricketT = 0.5 + Math.random() * 0.7; for (let i = 0; i < 3; i++) tone(4300 + Math.random() * 200, i * 0.055, 0.035, 0.018 * dusk, 'square'); }
}
export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); }

// Ljud gjorda med kod: hovslag, vind, fåglar och små signaler.
let ctx = null, master = null, noiseBuf = null, wind = null, water = null, on = true, dst = null;
// Fyra reglage: musik, natur (vind, vatten, fåglar), hästar (hovar, frustanden, gnägg) och övriga ljud.
const VOL = { music: 0.6, amb: 0.8, horse: 0.8, fx: 0.8 }, BUS = {};
const HORSE_SFX = { nicker: 1, neigh2: 1, drink: 1, snort: 1, land: 1, crunch: 1, brush: 1, hop: 1, whinny: 1, wash: 1, stroke: 1, curry: 1, sponge: 1, comb: 1, pick: 1, picksoft: 1, clod: 1, gstep: 1, soft2: 1, saddle: 1, buckle: 1, bit: 1, leather: 1, scratch: 1, sigh: 1, lips: 1, scrape: 1, yawn: 1 }, AMB_SFX = { wolf: 1, flutter: 1 };
let far = null;   // ljud från någon annan går genom en egen, svagare kanal
const use = k => { dst = far || BUS[k] || master; };
const after = (name, fn, ms) => { const f = far; setTimeout(() => { far = f; use(HORSE_SFX[name] ? 'horse' : AMB_SFX[name] ? 'amb' : 'fx'); fn(); far = null; use('fx'); }, ms); };
// Musiken spelas som den laddades upp, utan extra förstärkning.
const busGain = k => VOL[k] * VOL[k];
export function setVolume(k, v) { if (!(k in VOL)) return; VOL[k] = Math.max(0, Math.min(1, v)); if (BUS[k]) { BUS[k].gain.cancelScheduledValues(0); BUS[k].gain.value = busGain(k); } }   // kvadrat: reglaget känns jämnare för örat
export const getVolume = k => VOL[k];

export function initAudio() {
  if (ctx || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ctx.destination);
    for (const k in VOL) { BUS[k] = ctx.createGain(); BUS[k].gain.value = busGain(k); BUS[k].connect(master); } use('fx');
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.035;
    src.connect(f).connect(g).connect(BUS.amb); src.start();
    wind = { f, g };
    // Vatten: ett ljusare brus som hörs nära sjön och ån.
    const ws = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    ws.buffer = noiseBuf; ws.loop = true; wf.type = 'bandpass'; wf.frequency.value = 1100; wf.Q.value = 0.6; wg.gain.value = 0;
    ws.connect(wf).connect(wg).connect(BUS.amb); ws.start(); water = wg;
    initPlaces();
    musicUnlock(); loadNeighs();
  } catch (e) { ctx = null; }
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? 0.9 : 0; if (MUS.el) { if (!v) MUS.el.pause(); else if (MUS.state === 'play') MUS.el.play().catch(() => {}); } }
function burst(freq, q, dur, vol, type = 'bandpass') {
  if (!ctx || !on) return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  src.buffer = noiseBuf; src.loopStart = Math.random() * 0.8; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(dst || master); src.start(t, Math.random() * 0.8, dur + 0.02);
}
export function hoof(surface, gait, k = 1) {   // k: hur nära hästen är (1 = den egna, mindre för andras hästar längre bort)
  const v = (0.25 + gait * 0.12) * k, r = 0.9 + Math.random() * 0.2; use('horse');
  // Vatten ska låta som vatten: ett mjukt plask med ett par gluckande bubblor, inte ett väsande brus.
  if (surface === 'water' || surface === 'swim') { const sw = surface === 'swim', q = sw ? 0.55 : 0.8;
    burst(380 * r, 0.7, sw ? 0.22 : 0.16, v * 0.5 * q, 'lowpass'); tone(210 * r, 0, 0.11, 0.1 * q, 'sine', 2.2); if (sw || Math.random() < 0.6) tone(330 * r, 0.08 + Math.random() * 0.05, 0.09, 0.08 * q, 'sine', 1.8); if (sw) tone(160 * r, 0.2, 0.14, 0.07, 'sine', 2.4); }
  else if (surface === 'sand') burst(120 * r, 1.2, 0.09, v * 1.3);
  else if (surface === 'dirt' || surface === 'rock') { burst(260 * r, 2.5, 0.06, v * 1.5); burst(900 * r, 3, 0.03, v * 0.4); }
  else burst(150 * r, 1.5, 0.08, v * 1.4);
  use('fx');
}
export function step() { use('horse'); burst(300, 1.5, 0.05, 0.12); use('fx'); }
function tone(freq, t0, dur, vol, type = 'sine', slide = 0) {
  if (!ctx || !on) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dst || master); o.start(t); o.stop(t + dur + 0.05);
}
// Gnägg. Finns inspelade gnägg (assets/neigh1.mp3 till neigh4.mp3) spelas ett av dem. Annars byggs ett gnägg av ljudvågor:
// en ton som stiger snabbt och sedan faller, med den darrning som gör att det låter som en häst, formad av två resonanser
// som i en hästs hals och mun, lite andningsbrus, och ett par låga hummanden på slutet.
const NEIGH = [];
function loadNeighs() { for (let i = 1; i <= 4; i++) fetch(`assets/neigh${i}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(b => ctx.decodeAudioData(b)).then(buf => NEIGH.push(buf)).catch(() => {}); }
function neigh(kind) {
  if (!ctx || !on) return; const out = BUS.horse || master, t0 = ctx.currentTime + 0.02;
  if (NEIGH.length) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = NEIGH[Math.floor(Math.random() * NEIGH.length)]; s.playbackRate.value = (kind === 'neigh2' ? 1.08 : kind === 'nicker' ? 0.9 : 1) * (0.95 + Math.random() * 0.1); g.gain.value = 0.8; s.connect(g).connect(out); s.start(t0); return; }
  const nick = kind === 'nicker', dur = nick ? 0.7 : kind === 'neigh2' ? 1.05 : 1.45, p = (kind === 'neigh2' ? 1.15 : 1) * (0.94 + Math.random() * 0.12);
  const mix = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), env = ctx.createGain(), trem = ctx.createGain(), lfo = ctx.createOscillator(), lfoF = ctx.createGain(), lfoA = ctx.createGain();
  f1.type = 'bandpass'; f1.frequency.value = 1150; f1.Q.value = 2.2; f2.type = 'bandpass'; f2.frequency.value = 2700; f2.Q.value = 3; const fm = ctx.createGain(); fm.gain.value = 0.6;
  mix.connect(f1).connect(trem); mix.connect(f2).connect(fm).connect(trem); trem.connect(env).connect(out);
  // Darrningen: snabb i början, långsammare mot slutet. Den styr både tonhöjd och styrka.
  lfo.type = 'triangle'; lfo.frequency.setValueAtTime(nick ? 16 : 13, t0); lfo.frequency.linearRampToValueAtTime(nick ? 12 : 7.5, t0 + dur); lfo.connect(lfoF); lfo.connect(lfoA); lfoA.gain.value = 0.42; trem.gain.value = 0.62; lfoA.connect(trem.gain);
  const top = (nick ? 330 : 1250) * p, start = (nick ? 240 : 760) * p, end = (nick ? 170 : 430) * p;
  for (const [mul, type, vol] of [[1, 'sawtooth', 0.5], [0.5, 'sawtooth', 0.28], [1.5, 'square', 0.07]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = vol;
    o.frequency.setValueAtTime(start * mul, t0); o.frequency.exponentialRampToValueAtTime(top * mul, t0 + dur * 0.14); o.frequency.exponentialRampToValueAtTime(top * 0.8 * mul, t0 + dur * 0.5); o.frequency.exponentialRampToValueAtTime(end * mul, t0 + dur);
    const dev = ctx.createGain(); dev.gain.setValueAtTime(top * mul * 0.075, t0); dev.gain.linearRampToValueAtTime(end * mul * 0.11, t0 + dur); lfoF.connect(dev); dev.connect(o.frequency);
    o.connect(g).connect(mix); o.start(t0); o.stop(t0 + dur + 0.05); }
  lfoF.gain.value = 1; lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  { const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1900; nf.Q.value = 0.8; ng.gain.value = 0.16; n.connect(nf).connect(ng).connect(trem); n.start(t0, Math.random()); n.stop(t0 + dur + 0.05); }
  env.gain.setValueAtTime(0.0001, t0); env.gain.exponentialRampToValueAtTime(nick ? 0.22 : 0.3, t0 + 0.07); env.gain.setValueAtTime(nick ? 0.22 : 0.3, t0 + dur * 0.55); env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  // De låga hummandena efter gnägget
  if (!nick) for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = t0 + dur * 0.86 + i * 0.13; o.type = 'sawtooth'; o.frequency.setValueAtTime(210 * p, t); o.frequency.exponentialRampToValueAtTime(150 * p, t + 0.1); f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11 - i * 0.025, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.14); }
}
export function sfx(name) {
  use(HORSE_SFX[name] ? 'horse' : AMB_SFX[name] ? 'amb' : 'fx');
  if (name === 'shoe') { tone(880, 0, 0.18, 0.2); tone(1320, 0.09, 0.3, 0.2); }
  else if (name === 'step') { tone(784, 0, 0.12, 0.11, 'triangle'); tone(1175, 0.08, 0.22, 0.11, 'triangle'); }
  else if (name === 'finale') { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * 0.085, 0.5, 0.1, 'triangle'); tone(f * 2, i * 0.085, 0.3, 0.025); }); tone(1568, 0.5, 0.9, 0.07, 'triangle'); }
  else if (name === 'good') { tone(660, 0, 0.14, 0.16); tone(880, 0.1, 0.14, 0.16); tone(1175, 0.2, 0.3, 0.16); }
  else if (name.startsWith('stone')) { const f = 294 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19][(+name.slice(5) || 1) - 1] / 12); tone(f, 0, 1.4, 0.14); tone(f * 2, 0.02, 0.9, 0.05); }
  else if (name === 'soft') tone(520, 0, 0.2, 0.1);
  else if (name === 'snort') { burst(500, 0.8, 0.35, 0.3, 'lowpass'); burst(180, 2, 0.25, 0.25); }
  else if (name === 'land') burst(90, 1, 0.16, 0.9);
  else if (name === 'plask') { burst(420, 0.6, 0.5, 0.8); burst(1900, 0.5, 0.7, 0.3, 'highpass'); }
  else if (name === 'crunch1') { burst(1300 + Math.random() * 400, 2, 0.07, 0.42); burst(480, 2, 0.06, 0.26); }
  else if (name === 'spray') { burst(3000 + Math.random() * 1500, 0.5, 0.36, 0.12, 'highpass'); burst(900, 0.6, 0.3, 0.05); }
  else if (name === 'hiss') { for (let i = 0; i < 7; i++) after(name, () => burst(4200 + Math.random() * 1500, 0.5, 0.35, 0.13 - i * 0.014, 'highpass'), i * 190); }
  else if (name === 'tap') { tone(1950, 0, 0.16, 0.1, 'triangle', 0.98); tone(2900, 0, 0.11, 0.05, 'triangle', 0.98); burst(2300, 2, 0.03, 0.2); }
  else if (name === 'heart') { tone(62, 0, 0.13, 0.34, 'sine', 0.8); tone(54, 0.2, 0.15, 0.24, 'sine', 0.8); }
  else if (name === 'crunch') { for (let i = 0; i < 4; i++) after(name, () => { burst(1400, 2, 0.06, 0.5); burst(500, 2, 0.05, 0.3); }, 700 + i * 330); }
  else if (name === 'brush') { for (let i = 0; i < 6; i++) after(name, () => burst(3200, 0.8, 0.16, 0.22, 'highpass'), 300 + i * 420); }
  // Ryktlådan: borstens svep, skrapans raspande, svampen, kammen och hovkratsen.
  else if (name === 'stroke') burst(2700 + Math.random() * 900, 0.7, 0.24, 0.13, 'highpass');
  else if (name === 'curry') { burst(1150 + Math.random() * 350, 1.1, 0.13, 0.2); burst(3000, 0.8, 0.08, 0.05, 'highpass'); }
  else if (name === 'sponge') { burst(620 + Math.random() * 200, 0.8, 0.22, 0.17, 'lowpass'); if (Math.random() < 0.3) tone(300 + Math.random() * 140, 0.05, 0.08, 0.05, 'sine', 1.7); }
  else if (name === 'comb') { for (let i = 0; i < 4; i++) after(name, () => burst(3600 + Math.random() * 800, 3, 0.03, 0.1), i * 34); }
  else if (name === 'pick' || name === 'picksoft') { const v = name === 'pick' ? 1 : 0.45; burst(2100 + Math.random() * 500, 3, 0.06, 0.24 * v); burst(480, 1.6, 0.07, 0.22 * v); }
  else if (name === 'clod') { burst(210, 1, 0.13, 0.6, 'lowpass'); burst(900, 1.4, 0.05, 0.2); after(name, () => burst(130, 1, 0.1, 0.35, 'lowpass'), 330); }
  else if (name === 'pebble') { tone(2300, 0, 0.05, 0.1, 'triangle', 0.9); tone(1900, 0.36, 0.05, 0.08, 'triangle', 0.9); tone(2100, 0.47, 0.04, 0.05, 'triangle', 0.9); }
  else if (name === 'scratch') { const f = 1500 + Math.random() * 700; burst(f, 1.1, 0.07, 0.07); after(name, () => burst(f * 1.15, 1.1, 0.06, 0.06), 65); }
  else if (name === 'sigh') { burst(420, 0.7, 0.9, 0.16, 'lowpass'); after(name, () => burst(260, 1, 0.7, 0.12, 'lowpass'), 160); }
  else if (name === 'lips') { for (const d of [0, 110, 200, 310]) setTimeout(() => ctx && burst(330 + Math.random() * 120, 2.2, 0.06, 0.14, 'lowpass'), d); }
  else if (name === 'scrape') { burst(380, 0.8, 0.26, 0.3, 'lowpass'); burst(1700, 0.9, 0.2, 0.06); }
  else if (name === 'yawn') { burst(300, 0.8, 1.2, 0.14, 'lowpass'); burst(900, 0.6, 1, 0.03); }
  else if (name === 'soft2') { burst(520, 0.7, 0.2, 0.28, 'lowpass'); burst(2200, 0.6, 0.14, 0.05, 'highpass'); }
  else if (name === 'leather') { for (const [d, f] of [[0, 310], [0.07, 270], [0.15, 350]]) tone(f + Math.random() * 40, d, 0.08, 0.035, 'sawtooth', 1.25); burst(700, 2.5, 0.16, 0.12); }
  else if (name === 'saddle') { burst(150, 1, 0.2, 0.7, 'lowpass'); burst(620, 1.6, 0.1, 0.18); after(name, () => { burst(900, 3, 0.08, 0.1); tone(2600, 0, 0.05, 0.02, 'triangle'); }, 120); }
  else if (name === 'buckle') { burst(620, 2.4, 0.12, 0.16); tone(300, 0, 0.09, 0.03, 'sawtooth', 1.3); tone(3100, 0.13, 0.05, 0.05, 'triangle', 0.9); tone(2400, 0.17, 0.05, 0.04, 'triangle', 0.9); }
  else if (name === 'bit') { tone(3400, 0, 0.09, 0.05, 'triangle', 0.97); tone(4100, 0.06, 0.07, 0.035, 'triangle', 0.97); burst(420, 1, 0.12, 0.14, 'lowpass'); }
  else if (name === 'gtool') { burst(420, 2, 0.06, 0.3); tone(330, 0, 0.07, 0.05, 'triangle', 0.8); }
  else if (name === 'gstep') { burst(140, 1.4, 0.1, 0.5); burst(600, 1.4, 0.06, 0.12); }
  else if (name === 'door') { burst(160, 2, 0.12, 0.5); tone(180, 0.05, 0.25, 0.08, 'triangle', 0.7); }
  else if (name === 'clap') { const r = 0.92 + Math.random() * 0.16; burst(1150 * r, 1.1, 0.05, 0.3); burst(2300 * r, 0.9, 0.03, 0.16); }   // handklapp
  else if (name === 'hop') burst(240, 1.2, 0.08, 0.35);
  else if (name === 'anvil') { for (let i = 0; i < 4; i++) { tone(1900, 0.5 + i * 0.6, 0.25, 0.1, 'triangle', 0.98); tone(2850, 0.5 + i * 0.6, 0.18, 0.05); } }
  else if (name === 'wash') { for (let i = 0; i < 16; i++) after(name, () => burst(2600 + Math.random() * 1500, 0.6, 0.3, 0.14, 'highpass'), i * 250); }
  else if (name === 'flutter') { for (let i = 0; i < 7; i++) after(name, () => burst(1800 + Math.random() * 900, 1.2, 0.05, 0.16, 'highpass'), i * 55); }
  else if (name === 'no') tone(220, 0, 0.2, 0.12, 'triangle', 0.7);
  else if (name === 'whinny' || name === 'neigh2' || name === 'nicker') neigh(name);
  else if (name === 'boost') { burst(1800, 0.7, 0.45, 0.16, 'highpass'); tone(520, 0, 0.22, 0.05, 'sine', 1.9); }
  else if (name === 'boxroll') { for (let i = 0; i < 14; i++) after(name, () => burst(700 + i * 90, 3, 0.05, 0.22), i * i * 8); }
  else if (name === 'boxpop') { burst(300, 1, 0.25, 0.6); tone(784, 0, 0.14, 0.14); tone(1047, 0.1, 0.3, 0.14); }
  else if (name === 'boxbig') { burst(200, 1, 0.4, 0.8); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.5, 0.13, 'triangle')); tone(1568, 0.5, 0.9, 0.1); }
  else if (name === 'wolf') { for (const [d, f] of [[0, 300], [0.9, 360], [2.3, 270]]) { tone(f, d, 0.9, 0.11, 'sine', 1.5); tone(f * 1.5, d + 0.85, 1.9, 0.1, 'sine', 0.74); tone(f * 3, d + 0.85, 1.4, 0.02, 'sine', 0.74); } }
  else if (name === 'drink') { for (let i = 0; i < 7; i++) { tone(190 + Math.random() * 60, 0.3 + i * 0.42, 0.13, 0.11, 'sine', 1.9); tone(300 + Math.random() * 80, 0.42 + i * 0.42, 0.08, 0.06, 'sine', 1.6); } }
  else if (name === 'whistle') { tone(1500, 0, 0.18, 0.12, 'sine', 1.5); tone(2200, 0.2, 0.25, 0.12, 'sine', 0.8); }
  use('fx');
}
// Platsernas egna ljud. Fallet är ett brett, tungt brus. Havet är vågor som rullar in och drar sig tillbaka.
// Vulkanen mullrar lågt och bubblar. I grottorna droppar det från taket, med ett eko efter varje droppe.
// En röst: en brummande ton genom tre resonanser, som formar den till en vokal.
const VOWEL = { a: [850, 1350, 2800], e: [480, 2100, 2900], i: [320, 2500, 3200], o: [480, 880, 2700] };
function voice(v, f0, f1, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.04, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  VOWEL[v].forEach((f, i) => { const b = ctx.createBiquadFilter(), a = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; a.gain.value = [3, 1.9, 0.8][i]; o.connect(b).connect(a).connect(g); });
  g.connect(dst || master); o.start(t); o.stop(t + dur + 0.05);
}
// Elgitarr: grundton och kvint, rejält överstyrda.
let fuzz = null;
function guitar(f0, dur, vol) {
  if (!fuzz) fuzz = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 7));
  const sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), pre = ctx.createGain(), g = ctx.createGain(), t = ctx.currentTime; sh.curve = fuzz; lp.type = 'lowpass'; lp.frequency.value = 2600; pre.gain.value = 0.35;
  for (const m of [1, 1.5, 2.005]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0 * m; o.connect(pre); o.start(t); o.stop(t + dur + 0.05); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); pre.connect(sh).connect(lp).connect(g).connect(dst || master);
}
// Ett ljud ur listan i emoljud.js. k: 1 för en själv, mindre för andra ryttare längre bort.
export function emoteSound(s, k = 1) {
  if (!ctx || !on || k < 0.03) return;
  if (k < 1) { far = ctx.createGain(); far.gain.value = k * busGain('fx'); far.connect(master); }
  if (typeof s === 'string') sfx(s); else { use('fx'); for (const q of s) { if (q[0] === 't') tone(q[1], 0, q[2], q[3], q[4], q[5]); else if (q[0] === 'b') burst(q[1], q[2], q[3], q[4], q[5]); else if (q[0] === 'v') voice(q[1], q[2], q[3], q[4], q[5]); else guitar(q[1], q[2], q[3]); } }
  far = null; use('fx');
}
let PL = null, waveT = 0, bubT = 0, dripT = 2;
function initPlaces() {
  const loop = (parts, rate) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(BUS.amb); const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate; for (const [type, fr, q, v] of parts) { const f = ctx.createBiquadFilter(), k = ctx.createGain(); f.type = type; f.frequency.value = fr; f.Q.value = q; k.gain.value = v; s.connect(f).connect(k).connect(g); } s.start(0, Math.random()); return g.gain; };
  PL = { fall: loop([['lowpass', 260, 0.5, 1.5], ['bandpass', 900, 0.4, 0.8], ['highpass', 3200, 0.4, 0.16]], 0.9), sea: loop([['lowpass', 420, 0.4, 1.0], ['bandpass', 1500, 0.35, 0.35]], 0.55), rain: loop([['highpass', 2400, 0.4, 0.5], ['bandpass', 1100, 0.5, 0.25]], 1), lava: loop([['lowpass', 75, 1.2, 3.2], ['bandpass', 170, 1.4, 0.8]], 0.4) };
}
function placeSounds(dt, env) {
  if (!PL) return; const to = (p, v, k = 2) => { p.value += (v - p.value) * Math.min(1, dt * k); };
  waveT += dt / 7.5; const w = waveT % 1, swell = w < 0.35 ? Math.pow(w / 0.35, 1.6) : Math.pow(1 - (w - 0.35) / 0.65, 1.3);   // en våg var sjunde och en halv sekund
  to(PL.fall, (env.fall || 0) * 0.2); to(PL.sea, (env.sea || 0) * (0.025 + 0.13 * swell), 6); to(PL.lava, (env.lava || 0) * 0.3); to(PL.rain, (env.rain || 0) * 0.13);
  if (env.lava > 0.35) { bubT -= dt; if (bubT < 0) { bubT = 0.25 + Math.random() * 1.1; tone(62 + Math.random() * 50, 0, 0.2, 0.13 * env.lava, 'sine', 1.7); burst(240, 1.4, 0.1, 0.14 * env.lava, 'lowpass'); } }
  if (env.cave > 0.3) { dripT -= dt; if (dripT < 0) { dripT = 0.8 + Math.random() * 2.6; const f = 1100 + Math.random() * 900; for (let i = 0; i < 4; i++) tone(f, i * 0.17, 0.07, 0.05 * Math.pow(0.45, i) * env.cave, 'sine', 1.5); } }
}
// Lurarna på fyren vid dis, marknadens musik och djurens läten. k är hur nära man är.
export function horn(k) { if (k < 0.02) return; use('amb'); for (const [f, v] of [[92, 0.2], [138, 0.08], [184, 0.05]]) { tone(f, 0, 2.6, v * k, 'triangle', 0.985); tone(f * 0.84, 2.7, 1.5, v * k * 0.8, 'triangle', 0.99); } use('fx'); }
const TUNE = [7, 0, 11, 7, 12, 0, 11, 9, 7, 0, 4, 7, 9, 7, 4, 2, 7, 0, 11, 7, 12, 0, 14, 16, 14, 12, 11, 9, 7, 0, 7, 0, 16, 0, 14, 12, 14, 0, 12, 11, 12, 0, 11, 9, 11, 9, 7, 4, 7, 0, 11, 7, 12, 0, 11, 9, 7, 4, 2, 4, 0, 0, 0, 0];
export function tuneBeat(b, k) { if (k < 0.02) return; use('amb'); const n = TUNE[b % 64]; if (n || b % 16 === 0) { const f = 392 * Math.pow(2, (n - 7) / 12); tone(f, 0, 0.3, 0.07 * k, 'triangle', 0.998); tone(f * 2, 0.01, 0.16, 0.018 * k, 'sine'); } if (b % 4 === 0) tone([98, 98, 130.8, 146.8][Math.floor(b / 8) % 4] * (b % 8 ? 1.5 : 1), 0, 0.34, 0.09 * k, 'triangle', 0.99); if (b % 4 === 2) burst(2600, 1.4, 0.05, 0.05 * k, 'highpass'); use('fx'); }
export function critter(kind, k) { if (k < 0.03) return; use('amb'); const r = 0.92 + Math.random() * 0.16;
  if (kind === 'mas') for (let i = 0; i < 3; i++) tone(1250 * r, i * 0.24, 0.2, 0.045 * k, 'sawtooth', 0.62);
  else if (kind === 'far') { for (let i = 0; i < 7; i++) tone((i % 2 ? 410 : 385) * r, i * 0.07, 0.1, 0.05 * k * (1 - i * 0.08), 'sawtooth', 0.97); }
  else if (kind === 'sal') { tone(190 * r, 0, 0.3, 0.09 * k, 'sawtooth', 0.7); tone(170 * r, 0.42, 0.4, 0.08 * k, 'sawtooth', 0.6); } use('fx'); }
// Kyrkklockan: flera toner som klingar ut olika fort. k är hur nära man är.
export function bell(k = 1) { if (k < 0.02) return; use('fx'); for (let n = 0; n < 3; n++) for (const [m, v, d] of [[0.5, 0.11, 4.2], [1, 0.15, 3.2], [1.19, 0.08, 2.4], [1.5, 0.06, 2], [2, 0.08, 1.6], [2.74, 0.04, 1]]) tone(262 * m, n * 1.7, d, v * k * (1 - n * 0.2), 'sine', 0.998); }
// Samma klocka på håll i dimman: ett slag i taget, och man hör varifrån det kommer. pan: -1 vänster, 1 höger.
function fran(pan, fn) { if (!ctx || !on) return; use('amb'); const ut = dst; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(ut); dst = p; setTimeout(() => p.disconnect(), 8000); } fn(); use('fx'); }
export function klockslag(k, pan) { if (k < 0.01) return; fran(pan, () => { for (const [m, v, d] of [[0.5, 0.12, 5], [1, 0.15, 3.6], [1.19, 0.07, 2.6], [1.5, 0.05, 2], [2, 0.05, 1.5]]) tone(262 * m, 0, d, v * k, 'sine', 0.999); }); }
// Kattugglan: ett långt hoo, en paus och sedan ett darrande.
export function ugglerop(k, pan) { if (k < 0.03) return; const r = 0.96 + Math.random() * 0.08; fran(pan, () => { tone(392 * r, 0, 0.75, 0.075 * k, 'sine', 0.93); tone(380 * r, 1.9, 0.13, 0.04 * k); for (let i = 0; i < 9; i++) tone((375 + (i % 2) * 14) * r, 2.2 + i * 0.1, 0.12, (0.045 + i * 0.003) * k); tone(385 * r, 3.1, 0.7, 0.06 * k, 'sine', 0.9); }); }
// Fyrverkerier långt borta. Avståndet tar bort allt ljust i ljudet: kvar blir en dov duns, ett muller och ekot mellan bergen.
// Ljuden räknas fram en gång, ett i taget så att spelet inte hackar, och spelas sedan upp som färdiga ljud. Allt är dovt, så låg ljudkvalitet räcker.
let BOOM = null;
export function makeBooms(sr) {
  const lp = () => { let a = 0, b = 0; return (x, f) => { const k = 1 - Math.exp(-6.2832 * f / sr); a += (x - a) * k; b += (a - b) * k; return b; }; }, N = () => Math.random() * 2 - 1;
  const norm = (d, v) => { let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= v / m; const e = Math.floor(sr * 0.3); for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; return d; };
  const smash = crackle => { const n = Math.floor(sr * 3.3), dry = new Float32Array(n), d = new Float32Array(n), f1 = lp(), f2 = lp(), f3 = lp(), f4 = lp(), p = 0.88 + Math.random() * 0.26, am = lp(); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, at = 1 - Math.exp(-t * 130); ph += 6.2832 * p * (46 + 60 * Math.exp(-t * 9)) / sr;
      dry[i] = Math.tanh((Math.sin(ph) * Math.exp(-t * 6) * 0.5 + f1(N(), (150 + 400 * Math.exp(-t * 9)) * p) * 5 * Math.exp(-t * 6.5)) * 1.5) * at;   // mättningen ger övertoner, så att dunsen hörs även i en telefons små högtalare
      dry[i] += f2(N(), 150) * 3 * (1 - Math.exp(-t * 7)) * Math.exp(-t * 1.5) * (0.55 + 9 * Math.abs(am(N(), 3))); }
    if (crackle) for (let k = 0; k < 60; k++) { const o = Math.floor(sr * (0.95 + Math.pow(Math.random(), 1.3) * 1.5)), v = 0.1 + Math.random() * 0.22; for (let i = 0; i < sr * 0.022; i++) if (o + i < n) dry[o + i] += f4(N(), 620) * v * 4 * Math.exp(-i / sr * 240); }
    const E = [[0.37, 0.34], [0.71, 0.24], [1.16, 0.15], [1.7, 0.08]].map(([t, v]) => [Math.floor(sr * t * (0.85 + Math.random() * 0.3)), v]);
    for (let i = 0; i < n; i++) { let e = 0; for (const [o, v] of E) if (i >= o) e += dry[i - o] * v; d[i] = dry[i] + f3(e, 190); }
    return norm(d, 0.9); };
  const up = whistle => { const n = Math.floor(sr * 2.1), d = new Float32Array(n), f1 = lp(), f2 = lp(); let ph = 0, pw = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, h = Math.max(0, t - 0.08); ph += 6.2832 * (52 + 70 * Math.exp(-t * 22)) / sr; pw += 6.2832 * (470 + 190 * t + 7 * Math.sin(t * 31)) / sr;
      d[i] = Math.tanh((Math.sin(ph) * 0.8 + f1(N(), 380) * 4.5) * 1.4) * Math.exp(-t * 13) * (1 - Math.exp(-t * 260))   // dunsen när raketen lämnar röret
        + f2(N(), 330 + 190 * t) * 0.85 * (1 - Math.exp(-h * 9)) * Math.exp(-h * 1.5) + (whistle ? Math.sin(pw) * 0.05 * (1 - Math.exp(-h * 5)) * Math.exp(-h * 1.4) : 0); }   // suset, och ibland ett svagt vin
    return norm(d, 0.9); };
  return [['smash', () => smash()], ['up', () => up()], ['crackle', () => smash(true)], ['whistle', () => up(true)], ['smash', () => smash()], ['up', () => up()], ['smash', () => smash()], ['crackle', () => smash(true)]];
}
// Små olikheter, så att samma ljud aldrig låter likadant två gånger i rad. Går att använda på vilket uppspelat ljud som helst.
// v: styrkan, från low upp till 1 (aldrig starkare än ljudets vanliga nivå). r: tonhöjden, högst pitch uppåt eller nedåt. Två i rad hamnar alltid en bit ifrån varandra.
const VARY = {};
export function vary(key, low = 0.5, pitch = 0.08) { const o = VARY[key] || (VARY[key] = { a: Math.random(), b: Math.random() }); o.a = (o.a + 0.25 + Math.random() * 0.5) % 1; o.b = (o.b + 0.25 + Math.random() * 0.5) % 1; return { v: low + (1 - low) * o.a, r: 1 + pitch * (o.b * 2 - 1) }; }
export function loadBooms() { if (!ctx || BOOM) return; BOOM = {}; const sr = 11025, Q = makeBooms(sr);
  const next = () => { const q = Q.shift(); if (!q) return; try { const d = q[1](), b = ctx.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); (BOOM[q[0]] ||= []).push(b); setTimeout(next, 250); } catch (e) { /* då blir det tyst */ } }; next(); }
// k: styrka efter avstånd. pan: -1 vänster, 1 höger. hide: 0 ute, 1 inne.
function farPlay(name, v, pan, hide, rate) { if (!ctx || !on || ctx.state !== 'running') return;
  loadBooms(); if (!BOOM[name]) return;
  const L = BOOM[name], s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = rate;
  f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = 560 - 400 * Math.min(1, hide); g.gain.value = v * (1 - 0.55 * Math.min(1, hide)); s.connect(f).connect(g); let o = g;
  if (ctx.createStereoPanner) { o = ctx.createStereoPanner(); o.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(o); } o.connect(BUS.fx); s.start(); }
// De starkaste är som starkast 0.86. De andra är svagare, ner till en tredjedel, och tonhöjden skiljer lite mellan alla.
export const bang = (crackle, k, pan, hide) => { const q = vary('bang', 0.33, 0.13); farPlay(crackle ? 'crackle' : 'smash', Math.min(0.75, 0.5 * k) * 1.15 * q.v, pan, hide, q.r); };
export const mortar = (k, pan, hide, whistle) => { const q = vary('mortar', 0.45, 0.13); farPlay(whistle ? 'whistle' : 'up', Math.min(0.4, 0.24 * k) * q.v, pan, hide, q.r); };
let birdT = 4, cricketT = 2, gustT = 0;
// env: { water: 0..1 nära vatten, dusk: 0..1 skymning, forest: sant i skog }
export function ambience(dt, speed, env = {}) {
  if (!ctx || !on) return;
  musicTick(dt); use('amb'); placeSounds(dt, env);
  if (wind) { gustT += dt; const gu = (env.wind || 0) * (0.65 + 0.35 * Math.sin(gustT * 0.9) * Math.sin(gustT * 0.37)); wind.g.gain.value = (0.03 * (1 - 0.6 * (env.hush || 0)) + Math.min(0.09, speed * 0.008) + 0.12 * gu) * (1 - 0.8 * (env.cave || 0)); wind.f.frequency.value = 380 + speed * 60 + gu * 260; }
  if (water) water.gain.value += ((env.water || 0) * 0.075 - water.gain.value) * Math.min(1, dt * 2);
  const dusk = env.dusk || 0;
  birdT -= dt;
  if (birdT < 0 && (env.cave > 0.3 || env.hush > 0.4 || env.rain > 0.4)) birdT = 1;   // tyst i grottor, snöfall och regn
  if (birdT < 0) {
    birdT = (env.forest ? 1.5 : 3) + Math.random() * (env.forest ? 4 : 7) + dusk * 14;
    const base = 2200 + Math.random() * 1800, n = 2 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) tone(base * (0.9 + Math.random() * 0.3), i * 0.11, 0.08, 0.035, 'sine', 1.15 + Math.random() * 0.3);
  }
  // Syrsor när solen går ner.
  cricketT -= dt;
  if (dusk > 0.4 && cricketT < 0 && !(env.cave > 0.3)) { cricketT = 0.5 + Math.random() * 0.7; for (let i = 0; i < 3; i++) tone(4300 + Math.random() * 200, i * 0.055, 0.035, 0.018 * dusk, 'square'); }
  use('fx');
}
export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); }

// Musiken: börjar 10–20 sekunder efter att man kommit in i spelet. De två låtarna spelas varannan gång, och efter varje spelning är det tyst i 10–30 sekunder.
const TRACKS = ['assets/music1.mp3', 'assets/music2.mp3'];
const MUS = { el: null, wait: 10 + Math.random() * 10, at: 0, state: 'wait', step: 0, src: null, buf: null, i: Math.random() < 0.5 ? 0 : 1 };
const fetchTrack = () => { MUS.buf = null; fetch(TRACKS[MUS.i]).then(r => (r.ok ? r.arrayBuffer() : Promise.reject())).then(b => ctx.decodeAudioData(b)).then(buf => { MUS.buf = buf; }).catch(() => { MUS.state = 'off'; }); };
const nextTrack = () => { MUS.i = (MUS.i + 1) % TRACKS.length; MUS.state = 'wait'; MUS.wait = 10 + Math.random() * 20; if (MUS.step > 0) fetchTrack(); else if (MUS.el) { MUS.el.src = TRACKS[MUS.i]; MUS.el.load(); } };
function musicUnlock() {
  // Skapas vid spelarens första tryck, så att webbläsaren låter musiken starta av sig själv senare.
  if (MUS.el || typeof Audio === 'undefined') return;
  const el = MUS.el = new Audio(); el.preload = 'auto'; el.src = TRACKS[MUS.i];
  el.addEventListener('ended', nextTrack);
  el.addEventListener('error', () => {
    // Går filen inte att spela direkt hämtas den i stället och spelas ur minnet.
    if (MUS.step++ > 0) return;
    fetchTrack();
  });
  try { ctx.createMediaElementSource(el).connect(BUS.music); } catch (e) { /* då styrs volymen bara av huvudreglaget */ }
  el.muted = true; const p = el.play(); if (p && p.then) p.then(() => { if (MUS.state !== 'play') { el.pause(); el.currentTime = 0; } el.muted = false; }).catch(() => { el.muted = false; });
}
function musicTick(dt) {
  // Räknas i verklig tid, så att pausen blir lika lång även när spelet går trögt.
  if (MUS.state !== 'wait') return; const now = Date.now(); if (MUS.wait > 0) { MUS.at = now + MUS.wait * 1000; MUS.wait = 0; } if (now < MUS.at) return;
  const t = ctx.currentTime; BUS.music.gain.cancelScheduledValues(t); BUS.music.gain.setValueAtTime(0.0001, t); BUS.music.gain.linearRampToValueAtTime(busGain('music'), t + 3);   // mjuk start
  if (MUS.buf) { const s = ctx.createBufferSource(); s.buffer = MUS.buf; s.connect(BUS.music); s.onended = nextTrack; s.start(); MUS.state = 'play'; return; }
  if (!MUS.el || MUS.step > 0) { if (MUS.state !== 'off') MUS.wait = 3; return; }   // filen hämtas fortfarande
  MUS.state = 'play'; MUS.el.muted = false; MUS.el.currentTime = 0;
  // Vägrar webbläsaren spela filen direkt (vanligt på Iphone och Ipad) hämtas den i stället och spelas på samma sätt som de andra ljuden.
  const p = MUS.el.play(); if (p && p.catch) p.catch(() => { MUS.state = 'wait'; MUS.wait = 2; if (MUS.step++ === 0) fetchTrack(); });
}
export const musicState = () => ({ state: MUS.state, wait: MUS.wait || Math.round((MUS.at - Date.now()) / 1000), step: MUS.step, track: MUS.i, t: MUS.el ? MUS.el.currentTime : 0, paused: MUS.el ? MUS.el.paused : true });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!MUS.el || MUS.state !== 'play' || MUS.buf) return; if (document.hidden) MUS.el.pause(); else if (on) MUS.el.play().catch(() => {}); });

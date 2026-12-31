// Hästens skötsel: smuts, lera, glans, tovor och hovar. Bara regler och siffror, inget som ritas.
// Smutsen ligger i ett rutnät över hästens kropp, ett för varje sida, så att varje ställe blir smutsigt och rent för sig.
// Utebliven skötsel syns på hästen men påverkar inget annat: inte fart, ork eller band.
export const CW = 24, CH = 16, Z0 = -1.14, ZL = 2.8, YH = 2.16, N = CW * CH * 2;
// Rutorna där hästen har päls, nerifrån och upp, svans till mule.
const MASK = '000111000000001100000000 000110000000011100000000 000110000000011000000000 000110000000011000000000 000111000000011000000000 001111100000011100000000 001111100001111100000000 001111111111111110000000 001111111111111111000000 000111111111111111000000 001111111111111111100000 001111111111111111110000 000111111111111111111111 000000000000001111111111 000000000000000111111110 000000000000000001011100'.split(' ').join('');
export const ZONES = ['ben', 'mage', 'sida', 'rygg', 'hals', 'huvud'];
export function zoneAt(z, y) { return z > 1.12 && y > 1.35 ? 'huvud' : z > 0.52 && y > 1.2 ? 'hals' : y < 0.86 ? 'ben' : y < 1.08 ? 'mage' : y > 1.5 ? 'rygg' : 'sida'; }
const cz = i => Z0 + (((i % CW) + 0.5) / CW) * ZL, cy = i => ((Math.floor(i / CW) + 0.5) / CH) * YH;
const ON = [], ZN = [], WD = [];   // rutor med päls, deras del av kroppen, och hur lätt de blir lortiga
for (let i = 0; i < CW * CH; i++) { ON.push(MASK[i] === '1'); const zn = zoneAt(cz(i), cy(i)); ZN.push(zn); WD.push({ ben: 0.95, mage: 1, sida: 1, rygg: 0.7, hals: 0.6, huvud: 0.35 }[zn]); }
const NON = ON.filter(Boolean).length * 2, c01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

export function newCare() { return { D: new Float32Array(N), M: new Float32Array(N), L: new Float32Array(N), G: new Float32Array(N), wet: 0, sweat: 0, sweatWet: 0, mane: 0, tail: 0, hoof: [0, 0, 0, 0], stone: 0, rev: 1 }; }
// Hur ren hästen är, 0 till 100. Pälsen väger tyngst, sedan hovar, man och svans.
export function cleanOf(c) { let s = 0; for (let i = 0; i < N; i++) if (ON[i % (CW * CH)]) s += Math.min(1, c.D[i] * 0.8 + c.M[i] + c.L[i] * 0.4);
  const hoof = (c.hoof[0] + c.hoof[1] + c.hoof[2] + c.hoof[3]) / 4; return 100 * (1 - c01(1.15 * (0.8 * (s / NON) + 0.1 * hoof + 0.05 * (c.mane + c.tail) + 0.05 * c.sweat))); }
// Snabbknapparna, spolspiltan, varma källan och vänner som borstar gör hela hästen renare på en gång.
export function setClean(c, target) { const cur = cleanOf(c); if (target <= cur + 0.01) return; const k = target >= 99.5 ? 0 : Math.max(0, (100 - target) / Math.max(0.01, 100 - cur));
  for (const a of [c.D, c.M, c.L]) for (let i = 0; i < N; i++) a[i] *= k; c.mane *= k; c.tail *= k; c.sweat *= k; c.hoof = c.hoof.map(v => v * k); if (!k) c.stone = 0; c.rev++; }
// Smutsen växer bara medan man rider. e: gång (1 till 3), underlag och väder där hästen är.
export function grow(c, dt, e) {
  const g = e.gait || 0, mv = g > 0 ? [0, 0.7, 1, 1.3][g] : 0, rain = e.rain || 0, deep = e.depth || 0; let mudding = false;
  if (deep > 0.12) { const kM = Math.exp(-dt / 2.5), kD = Math.exp(-dt / 14);   // vatten sköljer allt som är under ytan
    for (let i = 0; i < N; i++) if (cy(i % (CW * CH)) < deep) { c.M[i] *= kM; c.L[i] *= kM; c.D[i] *= kD; c.G[i] *= kM; } for (let i = 0; i < 4; i++) c.hoof[i] *= kD; c.wet = Math.max(c.wet, 0.6); }
  else if (mv) { const dust = (e.surf === 'dirt' || e.surf === 'sand' ? 1.5 : 1) * (rain > 0.2 ? 0.6 : 1) * mv * dt / 4200;
    const legs = e.mire ? dt / 30 : rain > 0.15 && e.surf !== 'rock' ? mv * rain * dt / 130 : 0, belly = legs * (e.mire ? 0.3 : 0.4) * (g > 1 ? 1.6 : 1); mudding = legs > 0;
    for (let i = 0; i < N; i++) { const q = i % (CW * CH); if (!ON[q]) continue; c.D[i] = Math.min(1, c.D[i] + dust * WD[q]); const y = cy(q);
      if (mudding) { if (ZN[q] === 'ben') { if (c.M[i] < 1) c.M[i] = Math.min(1, c.M[i] + legs * (y < 0.5 ? 1 : 0.45)); } else if (ZN[q] === 'mage' || (ZN[q] === 'sida' && y < 1.25)) c.M[i] = Math.min(0.85, c.M[i] + belly * 0.5); }
      c.G[i] = Math.max(0, c.G[i] - mv * dt / 1500); }
    const h = (e.mire ? 1 / 45 : e.surf === 'grass' ? 1 / 800 : e.surf === 'dirt' ? 1 / 1400 : 1 / 2000) * mv * dt * (1 + rain); for (let i = 0; i < 4; i++) c.hoof[i] = Math.min(1, c.hoof[i] + h * (0.75 + 0.18 * i));
    if ((e.surf === 'dirt' || e.surf === 'rock') && Math.random() < (dt * mv) / 900) c.stone |= 1 << Math.floor(Math.random() * 4);
    const t = (e.wood ? 1 / 1200 : e.surf === 'grass' ? 1 / 3000 : 1 / 6000) * mv * dt; c.mane = Math.min(1, c.mane + t); c.tail = Math.min(1, c.tail + t * 1.2); }
  // Under sadeln blir hästen svettig, mest i galopp. Märket syns när man sadlar av, och torkar till en ljus rand.
  if (mv && g > 1) c.sweat = Math.min(1, c.sweat + dt / (g > 2 ? 70 : 420)); c.sweatWet = mv ? 1 : Math.max(0, c.sweatWet - dt / 150); if (deep > 1) c.sweat *= Math.exp(-dt / 20);
  // Leran är blöt medan den stänker och när det regnar. Sedan torkar den på några minuter.
  if (mudding || rain > 0.15) c.wet = Math.min(1, c.wet + dt / 4); else if (deep <= 0.12) c.wet = Math.max(0, c.wet - dt / 200);
}
export const TOOLS = ['skrapa', 'rotborste', 'mjuk', 'svamp', 'kam', 'hov'];
// Ett drag med ett redskap på en punkt på kroppen. amt är hur långt draget är, cirka 1 per decimeter.
// Skrapan lossar, rotborsten sveper bort det lösa, och den mjuka borsten ger glans. Svampen tar blöt lera och svåra fläckar.
export function brush(c, tool, side, z, y, amt) {
  const out = { dust: 0, mud: 0, wet: false, zone: zoneAt(z, y), dislike: false, shine: 0 }, R = tool === 'mjuk' || tool === 'rotborste' ? 0.34 : 0.28, o = side > 0 ? 0 : CW * CH; let hard = tool === 'skrapa' || tool === 'rotborste' ? 1 : 0;
  if (hard && out.zone === 'huvud') { out.dislike = true; hard = 0.25; } else hard = 1;
  const i0 = Math.max(0, Math.floor(((z - R - Z0) / ZL) * CW)), i1 = Math.min(CW - 1, Math.floor(((z + R - Z0) / ZL) * CW)), j0 = Math.max(0, Math.floor(((y - R) / YH) * CH)), j1 = Math.min(CH - 1, Math.floor(((y + R) / YH) * CH));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * CW + i, d = Math.hypot(cz(q) - z, cy(q) - y); if (d > R) continue;
    const n = q + o, k = c01(amt * hard * (1.15 - (d / R) * 0.75)); let a;
    if (tool === 'skrapa') { const w = c.wet > 0.35 ? 0.12 : 1; if (w < 1 && c.M[n] > 0.15) out.wet = true; a = c.M[n] * c01(k * 0.42 * w + (w === 1 ? k * 0.02 : 0)); c.M[n] -= a; out.mud += a; const b = c.D[n] * k * 0.4; c.D[n] -= b; out.dust += b * 0.7; c.L[n] = Math.min(1, c.L[n] + a * 0.75 + b * 0.7); }
    else if (tool === 'rotborste') { a = c.L[n] * k * 0.8; c.L[n] -= a; out.dust += a; if (c.wet < 0.35) { a = c.M[n] * k * 0.06; c.M[n] -= a; out.mud += a; } else if (c.M[n] > 0.3) out.wet = true; a = c.D[n] * k * (c.D[n] < 0.35 ? 0.3 : 0.08); c.D[n] -= a; out.dust += a; }
    else if (tool === 'mjuk') { a = c.L[n] * k * 0.3; c.L[n] -= a; out.dust += a; a = c.D[n] * k * (out.zone === 'huvud' ? 0.45 : c.D[n] < 0.3 ? 0.25 : 0.05); c.D[n] -= a; if (c.D[n] + c.L[n] + c.M[n] < 0.22) { a = Math.min(1 - c.G[n], k * 0.3); c.G[n] += a; out.shine += a; } }
    else if (tool === 'svamp') { a = c.M[n] * k * (c.wet > 0.35 ? 0.5 : 0.28); c.M[n] -= a; out.mud += a; a = c.L[n] * k * 0.3; c.L[n] -= a; a = c.D[n] * k * 0.38; c.D[n] -= a; out.dust += a * 0.3; c.G[n] *= 1 - k * 0.2; }
    for (const A of [c.D, c.M, c.L]) if (A[n] < 0.045) A[n] = 0; }
  if (c.sweat && y > 0.8 && Math.abs(z) < 0.42) { const a = c.sweat; c.sweat = Math.max(0, a - amt * hard * (tool === 'svamp' ? 0.06 : tool === 'mjuk' ? 0.02 : 0.04)); out.dust += (a - c.sweat) * 0.6; if (c.sweat < 0.06) c.sweat = 0; }
  // Är kroppsdelen nästan klar går det sista med av bara farten, så att man slipper leta efter enstaka prickar på insidan av benen.
  if (tool !== 'svamp' || c.wet > 0.35) { let sum = 0, n = 0; for (let q = 0; q < CW * CH; q++) if (ON[q] && ZN[q] === out.zone) { sum += c.D[q + o] + c.M[q + o] + c.L[q + o]; n++; }
    if (sum && sum / n < 0.13) { const k = 1 - 0.3 * c01(amt); for (let q = 0; q < CW * CH; q++) if (ZN[q] === out.zone) for (const A of [c.D, c.M, c.L]) { A[q + o] *= k; if (A[q + o] < 0.045) A[q + o] = 0; } } }
  c.rev++; return out;
}
// Hur smutsig varje del är, och vilket redskap som gör mest nytta just nu. Används till tipset och till den lysande ikonen.
export function status(c) { const z = {}; for (const k of ZONES) z[k] = { D: 0, M: 0, L: 0, G: 0, n: 0 };
  const sides = [0, 0]; for (let i = 0; i < N; i++) { const q = i % (CW * CH); if (!ON[q]) continue; const o = z[ZN[q]]; o.D += c.D[i]; o.M += c.M[i]; o.L += c.L[i]; o.G += c.G[i]; o.n++; sides[i < CW * CH ? 0 : 1] += c.D[i] + c.M[i] + c.L[i]; }
  let D = 0, M = 0, L = 0, G = 0, n = 0; for (const k of ZONES) { const o = z[k]; D += o.D; M += o.M; L += o.L; G += o.G; n += o.n; for (const v of 'DMLG') o[v] /= o.n; }
  D /= n; M /= n; L /= n; G /= n; const hoof = c.hoof.filter((v, i) => v > 0.12 || c.stone & (1 << i)).length;
  // Huvudet räknas för sig, för där vill hästen bara ha den mjuka borsten.
  const h = z.huvud, hn = h.n / n, bM = (M - h.M * hn) / (1 - hn), bD = (D - h.D * hn) / (1 - hn), bL = (L - h.L * hn) / (1 - hn);
  const next = M > 0.035 && c.wet > 0.35 ? 'svamp' : bM > 0.03 || bD > 0.08 ? 'skrapa' : bL > 0.035 || bD > 0.045 || c.sweat > 0.12 ? 'rotborste' : h.D + h.L + h.M > 0.08 || G < 0.45 ? 'mjuk' : hoof ? 'hov' : c.mane > 0.12 || c.tail > 0.12 ? 'kam' : '';
  return { z, D, M, L, G, hoof, sides, next, level: D < 0.18 ? 0 : D < 0.42 ? 1 : D < 0.7 ? 2 : 3 }; }
// Bilden som hästens material läser: röd = fläckar, grön = lera, blå = löst damm, alfa = glans.
export function paint(c, px) { for (let s = 0; s < 2; s++) for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const n = s * CW * CH + j * CW + i, o = (j * CW * 2 + s * CW + i) * 4; px[o] = c.D[n] * 255; px[o + 1] = c.M[n] * 255; px[o + 2] = c.L[n] * 255; px[o + 3] = c.G[n] * 255; } }
// Sparningen: 192 tecken för kroppen (två gånger två rutor delar ett tecken) och några tal.
export function pack(c) { let g = '', G = 0; for (let s = 0; s < 2; s++) for (let j = 0; j < CH; j += 2) for (let i = 0; i < CW; i += 2) { let d = 0, m = 0, k = 0; for (const q of [j * CW + i, j * CW + i + 1, (j + 1) * CW + i, (j + 1) * CW + i + 1]) if (ON[q]) { const n = s * CW * CH + q; d += Math.min(1, c.D[n] + c.L[n] * 0.5); m += c.M[n]; k++; }
      g += k ? (Math.round((d / k) * 5) * 6 + Math.round((m / k) * 5)).toString(36) : '0'; } for (let i = 0; i < N; i++) if (ON[i % (CW * CH)]) G += c.G[i];
  const r = v => Math.round(v * 100) / 100; let D = 0; for (let i = 0; i < N; i++) if (ON[i % (CW * CH)]) D += c.D[i];
  return { g, d: r(D / NON), G: r(G / NON), w: r(c.wet), v: r(c.sweat), m: r(c.mane), t: r(c.tail), h: c.hoof.map(r), s: c.stone }; }
export function normalizeCare(o) { if (!o || typeof o !== 'object' || typeof o.g !== 'string' || !/^[0-9a-z]{192}$/.test(o.g)) return null; const n = v => (typeof v === 'number' && isFinite(v) ? c01(v) : 0);
  return { g: o.g, d: n(o.d), G: n(o.G), w: n(o.w), v: n(o.v), m: n(o.m), t: n(o.t), h: [0, 1, 2, 3].map(i => n(Array.isArray(o.h) ? o.h[i] : 0)), s: Number.isInteger(o.s) ? o.s & 15 : 0 }; }
// Läser in en häst. Äldre sparningar har bara en siffra för renheten, och den görs om till jämnt fördelade fläckar.
export function unpack(raw, clean = 100) { const c = newCare(), o = normalizeCare(raw);
  if (!o) { const k = c01((100 - clean) / 100); for (let i = 0; i < N; i++) { const q = i % (CW * CH); if (ON[q]) c.D[i] = Math.min(1, k * 1.05 * WD[q]); } c.hoof = [k, k, k, k]; c.mane = c.tail = k * 0.6; return c; }
  let sum = 0; for (let s = 0; s < 2; s++) for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const q = j * CW + i; if (!ON[q]) continue; const v = parseInt(o.g[s * 96 + (j >> 1) * 12 + (i >> 1)], 36), n = s * CW * CH + q; c.D[n] = Math.floor(v / 6) / 5; c.M[n] = (v % 6) / 5; c.G[n] = o.G; sum += c.D[n]; }
  // Rutorna sparas i grova steg. Medelvärdet sparas för sig, så att fläckar som växer sakta inte stannar av eller hoppar när spelet öppnas igen.
  const diff = o.d - sum / NON; if (Math.abs(diff) < 0.12) for (let i = 0; i < N; i++) { const q = i % (CW * CH); if (ON[q] && (c.D[i] > 0 || diff > 0)) c.D[i] = c01(c.D[i] + diff); }
  c.wet = o.w; c.sweat = o.v; c.mane = o.m; c.tail = o.t; c.hoof = o.h; c.stone = o.s; return c; }

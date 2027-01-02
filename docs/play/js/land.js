// Landskapet i områdena runt mitten: floden, fjällsjön, klyftan, myren, klippkusten, öarna, tidvattnet, vulkanen och meteoritkratern.
// Här finns bara form och regler: hur marken skärs ut, var det är vatten och vad man kan rida på. world.js bygger marken av det, och landview.js ritar resten.
import { clamp, lerp, smooth, noise, fbm, rng, segDist } from './util.js?v=1798888563';
import { carve, sitesFine, clearSites, sitesPaint, caveAt, caveHold, towerAt, CAVES } from './sites.js?v=1798888563';

// ---------- Tidvattnet ----------
// Havet stiger och sjunker en meter åt varje håll. Ett varv tar 20 minuter och räknas ur klockan, så att alla spelare har samma hav.
export const TIDE = { period: 1200e3, amp: 1, level: 0, forced: null };
export const tideAt = ms => TIDE.amp * Math.cos((ms / TIDE.period) * Math.PI * 2);
export function tideTick(ms = Date.now()) { TIDE.level = TIDE.forced === null ? tideAt(ms) : TIDE.forced; return TIDE.level; }
export function tideInfo(ms = Date.now()) { const f = (ms / TIDE.period) % 1, falling = f < 0.5; return { level: TIDE.level, falling, turn: Math.max(1, Math.ceil((falling ? 0.5 - f : 1 - f) * TIDE.period / 60e3)), low: TIDE.level < -0.45, high: TIDE.level > 0.45 }; }

// ---------- Platserna ----------
export const TARN = { x: -255, z: -1930, r: 75, y: 65, shelf: 96 };
export const FALL = { x: -250, z: -1836, top: 65, bot: 44, w: 7 };
export const POOL = { x: -250, z: -1818, r: 15, y: 44 };
export const MYR = { x: -1400, z: 720, r: 190, y: 14 };
export const VOLC = { x: 1450, z: -1050, r: 330, rim: 45, base: 29, h: 140 };
export const CRATER = { x: 1250, z: 650, r: 110, base: 18, y: -2, lake: 45 };
export const LIGHT = { x: -250, z: 1640 };
export const ISLES = [{ id: 'ebb', name: 'Ebbön', x: 200, z: 1660, r: 30, top: 4 }, { id: 'sal', name: 'Sälön', x: 300, z: 1745, r: 22, top: 3.4 }, { id: 'fagel', name: 'Fågelön', x: -250, z: 1790, r: 22, top: 6 }];
export const BANK = { x1: 196, z1: 1520, x2: 200, z2: 1650, y: -1.4 };   // sandbanken till Ebbön: vadbar ungefär sju av tjugo minuter
export const SPRINGS = [[1212, -806], [1262, -768], [1172, -858]].map(([x, z]) => ({ x, z, r: 9, y: 0 }));

// Små dammar i områdena. y fylls i av world.js, som vet hur hög marken är.
export const MEREN = [{ x: 330, z: 1130, r: 15 }, { x: -430, z: 1010, r: 13 }, { x: 640, z: 1215, r: 17 }, { x: 1560, z: 300, r: 13 }, { x: 1120, z: -430, r: 14 }, { x: 1800, z: -150, r: 15 }, { x: 480, z: -1290, r: 14 }, { x: -395, z: -1135, r: 13 }, { x: -1250, z: -560, r: 13 }, { x: -1660, z: 60, r: 14 }];
export const mereAt = (x, z, pad = 0) => { for (const p of MEREN) if (Math.abs(x - p.x) < p.r + pad && Math.abs(z - p.z) < p.r + pad && Math.hypot(x - p.x, z - p.z) < p.r + pad) return p; return null; };

// ---------- Floden ----------
// Varje punkt är x, z och vattenytans höjd. Höjden sjunker hela vägen, så att vattnet aldrig rinner uppför.
const MAIN = [[-250, -1812, 44], [-225, -1735, 42.5], [-175, -1625, 40], [-60, -1500, 35], [15, -1340, 28.5], [70, -1275, 25.5], [150, -1230, 21], [205, -1130, 16], [185, -1040, 12.4], [150, -970, 11]];
const WEST = [[150, -970, 11], [75, -905, 10.6], [-75, -900, 10.1], [-225, -825, 9.6], [-375, -775, 9.1], [-525, -725, 8.6], [-675, -650, 8], [-800, -500, 7.4], [-830, -350, 6.9], [-850, -200, 6.4], [-858, -50, 5.9], [-925, 80, 5.4], [-1075, 150, 4.9], [-1225, 225, 4.3], [-1318, 360, 3.8], [-1300, 525, 3.3], [-1215, 675, 2.9], [-1190, 825, 2.5], [-1215, 975, 2], [-1125, 1125, 1.5], [-975, 1275, 1], [-825, 1425, 0.5], [-690, 1540, 0.1], [-610, 1630, 0], [-596, 1646, 0]];
const EAST = [[150, -970, 11], [230, -905, 10.6], [300, -850, 10.3], [450, -725, 9.6], [600, -625, 9], [725, -475, 8.3], [800, -325, 7.7], [900, -175, 7.1], [1000, -25, 6.5], [1150, 100, 5.8], [1300, 200, 5.2], [1450, 350, 4.6], [1590, 500, 4.1], [1612, 650, 3.6], [1590, 800, 3.1], [1612, 950, 2.6], [1590, 1100, 2.1], [1475, 1250, 1.5], [1325, 1400, 0.9], [1175, 1550, 0.4], [1040, 1650, 0.1], [960, 1730, 0], [888, 1802, 0]];
export const FORDS = [[60, -1286], [-600, -690], [-1310, 470], [-1200, 900], [-750, 1488], [1150, 100], [1600, 800], [1250, 1475]];
export const GORGE = { x: -1150, z: 187, half: 175 };
function course(P, arm) {
  const out = []; let s = 0;
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)], L = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.ceil(L / 4);
    for (let k = 0; k < n; k++) { const t = k / n, cr = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t), x = cr(0), z = cr(1);
      if (out.length) s += Math.hypot(x - out[out.length - 1].x, z - out[out.length - 1].z);
      out.push({ x, z, y: lerp(b[2], c[2], t), s, arm }); } }
  const e = P[P.length - 1]; out.push({ x: e[0], z: e[1], y: e[2], s: s + 4, arm });
  out.forEach((p, i) => { const a = out[Math.max(i - 1, 0)], b = out[Math.min(i + 1, out.length - 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.dx = (b.x - a.x) / l; p.dz = (b.z - a.z) / l;
    p.hw = 6 + 1.0 * noise(p.s * 0.02 + arm * 9, arm); p.ford = 0; for (const f of FORDS) p.ford = Math.max(p.ford, smooth(20, 9, Math.hypot(p.x - f[0], p.z - f[1])));
    p.myn = arm ? smooth(arm === 1 ? 130 : 200, arm === 1 ? 30 : 100, out[out.length - 1].s - p.s) : 0;   // 1 ute i mynningen, där ån följer havets nivå när det är ebb
    p.gorge = arm === 1 ? smooth(GORGE.half + 45, GORGE.half - 10, Math.hypot(p.x - GORGE.x, p.z - GORGE.z)) : 0; });
  return out;
}
export const FLOWS = [course(MAIN, 0), course(WEST, 1), course(EAST, 2)];
const FH = new Map(), FC = 64;
for (const F of FLOWS) for (const p of F) { const k = Math.floor(p.x / FC) * 1000 + Math.floor(p.z / FC); if (!FH.has(k)) FH.set(k, []); FH.get(k).push(p); }
// Närmaste punkt på floden: avstånd, vattenyta, bredd och riktning. null om den är långt bort.
export function flowAt(x, z) {
  const cx = Math.floor(x / FC), cz = Math.floor(z / FC); let b = null, bd = 1e9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = FH.get((cx + i) * 1000 + cz + j); if (L) for (const p of L) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = p; } } }
  if (!b) return null;
  const ax = x - b.x, az = z - b.z, al = clamp(ax * b.dx + az * b.dz, -2.5, 2.5);
  return { d: Math.hypot(ax - b.dx * al, az - b.dz * al), side: ax * b.dz - az * b.dx, p: b, y: b.y };
}

// ---------- Broar och spänger ----------
// En brygga är ett rakt däck: mitt, riktning, halv längd och halv bredd. hang = hängbron, som man också kan rida under.
const deck = (x, z, ang, hl, hw, o = {}) => ({ x, z, ux: Math.sin(ang), uz: Math.cos(ang), ang, hl, hw, y: 0, sag: 0, top: (flowAt(x, z) || { y: 0 }).y + 3, ...o });
const across = (x, z, dirx, dirz) => { const f = flowAt(x, z), p = f.p; let ang = Math.atan2(p.dz, -p.dx); if (dirx !== undefined) ang = Math.atan2(dirx, dirz); return [p.x, p.z, ang]; };
export const DECKS = [
  deck(...across(192, -958, 57, -80), 15, 2.6, { road: 1 }), deck(...across(-850, -174, -160, 76), 15, 2.6, { road: 1 }), deck(...across(954, -93, 180, 36), 15, 2.6, { road: 1 }),
  deck(...across(-1050, 1200), 15, 2.4), deck(...across(1475, 1250), 15, 2.4),
  deck(...across(GORGE.x, GORGE.z), 24, 1.5, { hang: true, sag: 1.3 }),
  deck(40, 1526, 0, 28, 1.7, { pier: true, top: 1.4 }),   // bryggan i Måsvik
];
export const HANG = DECKS[5];
const onDeck = (d, x, z, pad = 0) => { const ax = x - d.x, az = z - d.z, u = ax * d.ux + az * d.uz, v = ax * d.uz - az * d.ux; return Math.abs(u) <= d.hl && Math.abs(v) <= d.hw + pad ? { u, v } : null; };
export const deckY = (d, u) => d.y - d.sag * (1 - (u / d.hl) ** 2);
// Spängerna över myren: två leder som korsar varandra på holmen i mitten.
export const SPANG = [[[-1578, 672], [-1520, 700], [-1462, 690], [-1400, 720], [-1345, 700], [-1290, 726], [-1238, 716]], [[-1424, 898], [-1440, 842], [-1408, 790], [-1400, 720], [-1378, 660], [-1396, 604], [-1380, 545]]];
const spSegs = SPANG.flatMap(p => p.slice(1).map((q, i) => ({ x1: p[i][0], z1: p[i][1], x2: q[0], z2: q[1] })));
export const spangDist = (x, z) => { let m = 1e9; for (const s of spSegs) m = Math.min(m, segDist(x, z, s).d); return m; };
export const inMyr = (x, z, r = 178) => Math.hypot(x - MYR.x, z - MYR.z) < r;

// ---------- Stigar som skärs in i branten ----------
// Varje punkt är x, z och höjd. Marken fylls ut eller skärs ned till stigens höjd.
const V = VOLC, spiral = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = 2.45 + t * 9.4, r = lerp(V.r - 8, V.rim + 9, Math.pow(t, 0.85)); spiral.push([V.x + Math.cos(a) * r, V.z + Math.sin(a) * r, null]); }
for (let i = 1; i <= 24; i++) { const a = 2.45 + 9.4 + (i / 24) * 6.2832; spiral.push([V.x + Math.cos(a) * (V.rim + 9), V.z + Math.sin(a) * (V.rim + 9), null]); }
export const RAMPS = [
  { id: 'sjo', w: 3.4, pts: [[-200, -1655, 43.5], [-160, -1690, 46], [-120, -1725, 50], [-118, -1765, 54.5], [-150, -1790, 57.5], [-138, -1822, 60.5], [-150, -1860, 63.8], [-172, -1893, 66.2]] },
  { id: 'vulkan', w: 3.4, pts: spiral },
];
const coneAt = r => V.base + V.h * Math.pow(clamp((V.r - r) / (V.r - V.rim), 0, 1), 1.6);
for (const p of RAMPS[1].pts) p[2] = coneAt(Math.hypot(p[0] - V.x, p[1] - V.z));
for (const R of RAMPS) { R.segs = R.pts.slice(1).map((q, i) => ({ x1: R.pts[i][0], z1: R.pts[i][1], h1: R.pts[i][2], x2: q[0], z2: q[1], h2: q[2] })); const xs = R.pts.map(p => p[0]), zs = R.pts.map(p => p[1]); R.box = [Math.min(...xs) - 30, Math.max(...xs) + 30, Math.min(...zs) - 30, Math.max(...zs) + 30]; }
export function rampAt(x, z) { let best = null; for (const R of RAMPS) { if (x < R.box[0] || x > R.box[1] || z < R.box[2] || z > R.box[3]) continue;
  for (const s of R.segs) { const q = segDist(x, z, s); if (!best || q.d < best.d) { const L = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) || 1; best = { d: q.d, h: lerp(s.h1, s.h2, Math.hypot(q.cx - s.x1, q.cz - s.z1) / L), w: R.w, id: R.id }; } } } return best; }

// ---------- Kullar, åsar och sänkor ----------
export function hillsHed(x, z) { const w = 40 * (noise(x * 0.004 + 9, z * 0.004 + 4) - 0.5), u = (x * 0.82 + z * 0.57 + w) / 210, v = (-x * 0.57 + z * 0.82) / 620, r = 1 - Math.abs(2 * noise(u + 17, v + 5) - 1);
  return 25 * smooth(0.25, 0.95, r) - 5 + 7 * (noise(x * 0.013 + 3, z * 0.013 + 7) - 0.5); }
export function hillsSkog(x, z) { return 25 * smooth(0.3, 0.74, fbm(x * 0.0088 + 21, z * 0.0088 + 44, 2)) - 9 + 9 * (noise(x * 0.022 + 5, z * 0.022 + 2) - 0.5); }
// Kullarna planar ut mot de platser som har sin egen form.
export function hillMask(x, z) { let m = 1; const f = (a, r0, r1) => { m *= smooth(r0, r1, Math.hypot(x - a.x, z - a.z)); }; f(MYR, 185, 300); f(VOLC, 300, 460); f(CRATER, 150, 290); f(HANG_C, 30, 110); return m; }
const HANG_C = GORGE;

// ---------- Marken ----------
// h är markens höjd utan de nya platserna. Svaret är höjden med dem.
const capsule = (x, z, x1, z1, x2, z2) => segDist(x, z, { x1, z1, x2, z2 }).d;
export function headland(x, z) { if (x < -540 || x > 0 || z < 1300 || z > 1780) return null; const j = 11 * (noise(x * 0.05, z * 0.05) - 0.5) + 5 * (noise(x * 0.16 + 4, z * 0.16) - 0.5);
  return Math.min(capsule(x, Math.max(z, 1475), -405, 1475, -135, 1475) - 62, capsule(x, z, -250, 1500, -250, 1642) - 27) + j; }
export function shape(x, z, h) {
  // Fjällsjön på sin hylla och poolen under fallet
  { const d = Math.hypot(x - TARN.x, z - TARN.z); if (d < 190) { const j = 5 * (noise(x * 0.07, z * 0.07) - 0.5), e = Math.max(0, d + j - TARN.shelf), top = TARN.y + 1.4;
      const over = lerp(top, h, smooth(TARN.r + 14, TARN.r + 60, d)); h = d < TARN.shelf ? (h > top ? Math.min(h, top + Math.max(0, d - TARN.r - 6) * 0.8) : top) : Math.max(Math.min(h, over + e * 2), top - e * 2.4);
      if (d < TARN.r + 3) h = Math.min(h, lerp(TARN.y - 3.6, TARN.y + 1.4, smooth(TARN.r - 26, TARN.r + 3, d)));
      const cx = Math.abs(x - FALL.x); if (z > TARN.z + 50 && z < FALL.z + 2 && cx < 9) h = Math.min(h, lerp(TARN.y - 0.7, h, smooth(3.4, 7, cx))); }   // utloppet fram till fallets kant
    const dp = Math.hypot(x - POOL.x, z - POOL.z); if (dp < 46) h = clamp(h, POOL.y + 1 - Math.max(0, dp - POOL.r - 3) * 0.5, z < POOL.z - 10 ? 1e9 : POOL.y + 1 + Math.max(0, dp - POOL.r - 3) * 0.55); if (dp < POOL.r + 3 && z > FALL.z + 5) h = Math.min(h, lerp(POOL.y - 2, POOL.y + 0.9, smooth(6, POOL.r + 3, dp))); }
  // Myren: nästan platt, med tuvor och mörka vattenhål
  { const d = Math.hypot(x - MYR.x, z - MYR.z); if (d < 270) { const holme = smooth(26, 14, d), tuv = (fbm(x * 0.055 + 2, z * 0.055 + 8, 2) - 0.47) * 3.2 + 0.7 * (noise(x * 0.3, z * 0.3) - 0.5); h = lerp(h, MYR.y + clamp(tuv, -0.85, 0.8) * (1 - holme) + 1.3 * holme, smooth(262, 178, d)); } }
  // Vulkanen
  { const d = Math.hypot(x - V.x, z - V.z); if (d < 420) { const a = Math.atan2(z - V.z, x - V.x), g = lerp(h, V.base, smooth(420, 250, d)); h = g;
      if (d < V.r) { const rid = 5 * (noise(Math.cos(a) * 7 + 9, Math.sin(a) * 7 + d * 0.006) - 0.5) * smooth(V.r, 220, d) * smooth(V.rim + 6, 110, d); h = g + coneAt(Math.max(d, V.rim)) - V.base + rid;
        if (d < V.rim) h = coneAt(V.rim) - 40 * smooth(V.rim + 1, 15, d) * 1; } }
    for (const s of SPRINGS) { const ds = Math.hypot(x - s.x, z - s.z); if (ds < 40) { const sy = springY(s); h = lerp(h, sy + 0.5, smooth(40, 14, ds)); h = lerp(h, sy - 0.75, smooth(s.r, s.r * 0.55, ds)); } } }
  // Meteoritkratern: en vall runt om, branta sidor och en rund sjö i botten. En sida har ett stup.
  { const C = CRATER, d = Math.hypot(x - C.x, z - C.z); if (d < 240) { const a = Math.atan2(z - C.z, x - C.x), g = lerp(h, C.base, smooth(240, 150, d)), st = smooth(0.55, 0.3, Math.abs(a + 1.9)), j = 3 * (noise(Math.cos(a) * 5 + 3, Math.sin(a) * 5 + d * 0.03) - 0.5);
      if (d >= C.r) h = g + 8 * Math.pow(smooth(200, C.r, d), 1.3) + j * smooth(200, C.r, d); else { const t = clamp((C.r - d) / (C.r - C.lake - 5), 0, 1), k = lerp(smooth(0, 1, t) * 0.55 + t * 0.45, smooth(0.12, 0.42, t), st); h = lerp(C.base + 8 + j, C.y + 1.1, k); if (d < C.lake + 5) h = lerp(C.y - 3.4, C.y + 1.1, smooth(14, C.lake + 5, d)); } } }
  // Klippkusten och udden med fyren
  { const m = headland(x, z); if (m !== null && m < 40) { const top = lerp(h, 25 + 3 * (noise(x * 0.03, z * 0.03) - 0.5), smooth(1335, 1452, z)); h = Math.max(h, top - Math.max(0, m) * 3.4); } }
  // Öarna och sandbanken
  if (z > 1480 && z < 1860 && Math.abs(x) < 380) { for (const i of ISLES) { const d = Math.hypot(x - i.x, z - i.z) + 7 * (noise(x * 0.09 + i.x, z * 0.09) - 0.5); if (d < i.r + 60) h = Math.max(h, d < i.r ? lerp(i.top, 0.9, smooth(i.r * 0.3, i.r, d)) + 0.7 * (noise(x * 0.2, z * 0.2) - 0.5) : 0.9 - (d - i.r) * 0.24); }
    const b = capsule(x, z, BANK.x1, BANK.z1, BANK.x2, BANK.z2); if (b < 60) h = Math.max(h, BANK.y - Math.max(0, b - 8) * 0.2); }
  // Stigarna i branterna
  { const r = rampAt(x, z); if (r && r.d < 26) { const e = Math.max(0, r.d - r.w); h = clamp(h, r.h - e * 0.95, r.h + e * 0.95); } }
  // Floden sist, så att den alltid är hel. Dalsidorna är så flacka att de går att rida, utom i klyftan.
  { const f = flowAt(x, z); if (f && f.d < 62 && !(z < FALL.z + 14)) { const p = f.p, g = p.gorge, fl = lerp(p.hw + 3, 13.5, g), sl = lerp(0.5, 3.4, g), jj = g * 3 * (noise(x * 0.12, z * 0.12) - 0.5), e = Math.max(0, f.d - fl + jj), lim = p.y < 0.6 ? lerp(0.35, 1, clamp(p.y / 0.6, 0, 1)) : 1;
      if (g > 0) h = lerp(h, Math.max(h, p.y + 25.5 + 2 * (noise(x * 0.03, z * 0.03) - 0.5)), g * smooth(62, 40, f.d));   // åsen höjs så att klyftan blir djup
      h = clamp(h, p.y + lim - e * 0.5 - 5 * p.myn, p.y + 1 + e * sl);
      const hw = lerp(p.hw, 5, g), dep = lerp(lerp(1.9, 0.6, g), 0.4, p.ford); if (f.d < hw + 1.6) h = Math.min(h, lerp(p.y - dep, p.y + 0.35, smooth(hw * 0.45, hw + 1.6, f.d))); } }
  // Brofästena: banken höjs så att det går att simma och rida under alla broar.
  for (const d of DECKS) { if (d.hang || d.pier) continue; const ax = x - d.x, az = z - d.z; if (Math.abs(ax) > 48 || Math.abs(az) > 48) continue; const u = Math.abs(ax * d.ux + az * d.uz), v = Math.abs(ax * d.uz - az * d.ux); if (u < 10) continue;
    h = Math.max(h, d.top - Math.max(0, 14.5 - u) * 1.3 * (d.hl / 15) - Math.max(0, u - d.hl - 2) * 0.2 - Math.max(0, v - 4) * 0.6); }
  // Dammen under fallet: ingen vall mellan fallets fot och resten av vattnet, så att skummet kan flyta ut.
  { const dp = Math.hypot(x - POOL.x, z - POOL.z); if (dp < POOL.r + 1 && z > FALL.z + 8) h = Math.min(h, lerp(POOL.y - 1.5, POOL.y + 0.9, smooth(8.5, POOL.r + 1, dp))); }
  return carve(x, z, h);
}
const springY = s => s.y || (s.y = coneAt(Math.hypot(s.x - V.x, s.z - V.z)) - 0.2);
SPRINGS.forEach(springY);
export const HILL_RIVER = (x, z) => { const f = flowAt(x, z); return f ? smooth(14, 62, f.d) : 1; };

// Var marken behöver ritas finare än 25 meter.
export function wantsFine(x, z) {
  if (sitesFine(x, z) || mereAt(x, z, 24)) return true;
  const f = flowAt(x, z); if (f && f.d < 30 + 14 * f.p.gorge + 6) return true;
  const D = (a, r) => Math.hypot(x - a.x, z - a.z) < r;
  if (D(TARN, 145) || D(POOL, 50) || D(MYR, 215) || D(VOLC, 95) || D(CRATER, 170) || SPRINGS.some(s => D(s, 48)) || ISLES.some(i => D(i, i.r + 26))) return true;
  const m = headland(x, z); if (m !== null && m < 34 && z > 1400) return true;
  if (capsule(x, z, BANK.x1, BANK.z1, BANK.x2, BANK.z2) < 30) return true;
  const r = rampAt(x, z); return !!r && r.d < 24;
}

// ---------- Vattnet ----------
// Vattenytans höjd där det finns vatten i områdena, annars null. Mittens sjö, å och dammar sköts av world.js.
// Åns yta nära mynningen: vid ebb sjunker den mot havet.
export const mynY = p => p.y + Math.min(0, TIDE.level - p.y) * p.myn;
export function levelAt(x, z) {
  if (Math.hypot(x, z) < 822) return null;
  if (z > 1180) { const p = mereAt(x, z, 4); if (p) return p.y; const f = flowAt(x, z), sea = TIDE.level; if (f && f.d < f.p.hw + 2) return Math.max(mynY(f.p), sea); return sea; }
  { const f = flowAt(x, z); if (f && f.d < f.p.hw + 2 && z > FALL.z + 8) return f.y; }
  if (Math.hypot(x - TARN.x, z - TARN.z) < TARN.r + 6 || (Math.abs(x - FALL.x) < 5 && z > TARN.z && z < FALL.z)) return TARN.y;
  if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 2 && z > FALL.z + 3) return POOL.y;
  if (inMyr(x, z, 186)) return MYR.y;
  if (Math.hypot(x - CRATER.x, z - CRATER.z) < CRATER.lake + 8) return CRATER.y;
  for (const s of SPRINGS) if (Math.hypot(x - s.x, z - s.z) < s.r + 1) return s.y;
  { const p = mereAt(x, z, 4); if (p) return p.y; }
  return null;
}
export const inSpring = (x, z) => SPRINGS.some(s => Math.hypot(x - s.x, z - s.z) < s.r);
// Strömmen: hur fort vattnet för med sig hästen, i meter per sekund.
export function currentAt(x, z) { const f = flowAt(x, z); return f && f.d < f.p.hw + 1 ? { x: f.p.dx * 0.8, z: f.p.dz * 0.8 } : null; }
// Vid flod är strömmen runt Sälön för stark för att simma dit.
export function tooStrong(x, z, dx, dz) { const i = ISLES[1], ax = i.x - x, az = i.z - z, d = Math.hypot(ax, az); return TIDE.level > 0.45 && d > i.r + 4 && d < i.r + 42 && ax * dx + az * dz > 0; }

// Höjden på det man står på: däck, spång eller mark. y är höjden man kommer från; den avgör om man är på hängbron eller under den.
export function standAt(x, z, ground, y) {
  { const q = caveAt(x, z, y); if (q) return q.y; const t = towerAt(x, z); if (t) return t.y; }
  for (const d of DECKS) { if (Math.abs(x - d.x) > 30 || Math.abs(z - d.z) > 30) continue; const q = onDeck(d, x, z); if (!q) continue; const dy = deckY(d, q.u);
    if (y === undefined ? d.hang : y < dy - (d.hang ? 4 : 1.7)) continue; return Math.max(ground, dy); }
  if (inMyr(x, z, 200) && spangDist(x, z) < 1.5) return Math.max(ground, MYR.y + 0.55);
  return ground;
}
export const deckAt = (x, z, y) => { for (const d of DECKS) { if (Math.abs(x - d.x) > 30 || Math.abs(z - d.z) > 30) continue; const q = onDeck(d, x, z, 0.1); if (q && (y === undefined ? !d.hang : y >= deckY(d, q.u) - (d.hang ? 4 : 1.7))) return { d, ...q }; } return null; };
// Räckena: den som är på en bro hålls kvar mellan dem.
export function rails(p, y, rad) { if (caveHold(p, y, rad)) return true; const q = deckAt(p.x, p.z, y); if (!q) return false; const lim = q.d.hw - 0.75; if (Math.abs(q.v) <= lim || Math.abs(q.u) > q.d.hl - 0.6) return false; const k = clamp(q.v, -lim, lim) - q.v; p.x += q.d.uz * k; p.z -= q.d.ux * k; return true; }

// Platser där inga träd ska stå.
export function clearLand(x, z) {
  if (!clearSites(x, z) || mereAt(x, z, 5)) return false;
  const f = flowAt(x, z); if (f && f.d < (f.p.gorge > 0.2 ? 25 : f.p.hw + 4)) return false;
  const D = (a, r) => Math.hypot(x - a.x, z - a.z) < r;
  if (D(TARN, 84) || D(POOL, 34) || (z > POOL.z && z < -1600 && Math.abs(x - lerp(-250, -175, clamp((z - POOL.z) / 200, 0, 1))) < 34) || D(MYR, 196) || D(VOLC, 285) || D(CRATER, 122) || SPRINGS.some(s => D(s, 15))) return false;
  if (D(VOLC, 400) && noise(x * 0.05, z * 0.05) > 0.35) return false;
  const m = headland(x, z); if (m !== null && m < 14) return false;
  for (const d of DECKS) if (Math.abs((x - d.x) * d.uz - (z - d.z) * d.ux) < 5 && Math.hypot(x - d.x, z - d.z) < d.hl + 14) return false;
  const r = rampAt(x, z); return !(r && r.d < 7);
}
// ---------- Markens färg ----------
// Färgen med täckning 0 till 1 ovanpå områdets vanliga färg, eller null.
export function landPaint(x, z, h, steep) {
  let c = null, a = 0; const put = (r, g, b, k) => { if (k <= 0) return; if (!c) { c = [r, g, b]; a = k; return; } const n = a + k * (1 - a), t = k / n; c = [lerp(c[0], r, t), lerp(c[1], g, t), lerp(c[2], b, t)]; a = n; };
  const n = fbm(x * 0.05 + 3, z * 0.05 + 8, 2), n2 = noise(x * 0.35, z * 0.35), D = o => Math.hypot(x - o.x, z - o.z);
  const rock = 92 + n * 46;
  { const d = D(VOLC); if (d < VOLC.r + 60) { const e = d + (n - 0.5) * 90, an = Math.atan2(z - VOLC.z, x - VOLC.x), fl = smooth(0.62, 0.75, noise(Math.cos(an) * 5 + 2, Math.sin(an) * 5 + 6)); put(46 + n * 22 + n2 * 8, 42 + n * 18 + n2 * 8, 41 + n * 16 + n2 * 8, smooth(VOLC.r + 40, VOLC.r - 90, e)); put(24 + n2 * 12, 22 + n2 * 10, 24 + n2 * 10, fl * smooth(VOLC.r + 20, VOLC.r - 60, d)); put(92, 48, 34, smooth(100, VOLC.rim, d) * 0.45 * (0.5 + n)); }
    for (const s of SPRINGS) { const q = D(s); if (q < 38) { const e = q + (n - 0.5) * 9 + (n2 - 0.5) * 3; put(96, 82, 64, smooth(36, 16, e) * 0.7); put(188, 160, 108, smooth(19, 10, e) * 0.8); put(108, 170, 160, smooth(11, 6.5, q) * 0.8); } } }
  { const d = D(CRATER); if (d < 200) { put(122 + n * 34, 104 + n * 28, 84 + n * 24, smooth(185, 105, d + (n - 0.5) * 60) * 0.9); put(78 + n2 * 20, 72 + n2 * 18, 70 + n2 * 16, smooth(0.55, 1.0, steep) * smooth(125, 110, d)); } }
  { const d = D(MYR); if (d < 230) { const w = smooth(225, 170, d + (n - 0.5) * 30), wet = smooth(MYR.y + 0.5, MYR.y - 0.1, h); put(lerp(112, 58, wet) + n * 24, lerp(112, 58, wet) + n * 22, lerp(58, 38, wet) + n * 8, w * 0.92); } }
  { const m = headland(x, z); if (m !== null && m < 40) { const k = smooth(0.6, 1.2, steep); put(rock + 18, rock + 10, rock, k); } if (z > 1480 && Math.abs(x) < 400) { for (const i of ISLES) { const d = D(i); if (d < i.r + 40) { put(222 - n * 14, 206 - n * 14, 160, smooth(i.r + 40, i.r + 8, d)); put(128 + n * 30, 150 + n * 22, 84, smooth(i.r * 0.75, i.r * 0.4, d) * 0.9); } } const b = capsule(x, z, BANK.x1, BANK.z1, BANK.x2, BANK.z2); put(226 - n * 12, 210 - n * 12, 164, smooth(18, 9, b)); } }
  { const d = D(TARN); if (d < 180) { put(rock + 8, rock + 8, rock + 10, smooth(0.8, 1.4, steep) * smooth(138, 104, d)); put(150 + n * 24, 146 + n * 22, 136 + n * 20, smooth(TARN.r + 12, TARN.r, d)); } }
  { const f = flowAt(x, z); if (f && f.d < 60 && z > FALL.z) { const p = f.p, e = f.d - p.hw; put(rock, rock - 4, rock - 10, p.gorge * smooth(0.7, 1.3, steep)); put(150 + n2 * 26, 138 + n2 * 24, 112 + n2 * 20, smooth(5, 1, e + n * 3) * 0.9); put(98 + n2 * 20, 104 + n2 * 18, 90 + n2 * 14, smooth(1.2, -1.5, e) * 0.9); put(196, 186, 156, p.ford * smooth(12, 6, f.d) * 0.8);
      if (p.gorge > 0) put(140, 122, 96, p.gorge * smooth(2, 1.1, Math.abs(f.d - 10.2)) * (f.side > 0 ? 1 : 0)); } }
  { const r = rampAt(x, z); if (r && r.d < r.w + 1) put(r.id === 'vulkan' ? 104 : 148, r.id === 'vulkan' ? 92 : 122, r.id === 'vulkan' ? 84 : 84, smooth(r.w + 0.6, r.w - 1.4, r.d) * 0.9); }
  { const p = mereAt(x, z, 7); if (p) { put(126 + n * 30, 112 + n * 26, 78 + n * 18, smooth(p.y + 0.75, p.y + 0.2, h) * 0.85); put(70, 84, 72, smooth(p.y, p.y - 0.7, h) * 0.9); } }
  { const s = sitesPaint(x, z, h); if (s) put(...s); }
  return c ? [c[0], c[1], c[2], a] : null;
}

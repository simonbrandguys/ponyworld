// Det som gör de stora ytorna levande: vågor i marken, ängar, åkrar, blomsterfält, dungar, gärdsgårdar och små dammar.
// Här finns bara form och regler, precis som i land.js. world.js bygger marken av det, och wildview.js ritar det som syns.
import { clamp, lerp, smooth, noise, fbm } from './util.js?v=1798733316';
import { MYR, VOLC, CRATER, TARN, POOL, LIGHT, SPRINGS, DECKS, HILL_RIVER, mereAt } from './land.js?v=1798733316';
import { PADS, CAVES } from './sites.js?v=1798733316';
import { TRACKS, CUTS, FJALLPTS, WILDJUMPS, SKOG, STRAND } from './tracks.js?v=1798733316';
import { LINKS, SPOTS } from './spots.js?v=1798733316';
import { ROAM, WAGON } from './routes.js?v=1798733316';

// ---------- Vägar som måste hållas fria ----------
// Alla uträknade rutter: hästens egna vägar, banorna, genvägarna, flockarnas vandringar och vagnen. Inget nytt får ställas på dem.
const RC = 32, RH = new Map(), put = (x, z, r) => { const k = Math.floor(x / RC) * 1000 + Math.floor(z / RC); if (!RH.has(k)) RH.set(k, []); RH.get(k).push(x, z, r); };
const line = (p, r) => { for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = 0; k <= n; k++) put(lerp(ax, bx, k / n), lerp(az, bz, k / n), r); } };
for (const [, p] of LINKS) line(p, 1); for (const t of TRACKS) line(t.pts, 3); for (const c of CUTS) line(c.pts, 1); line(FJALLPTS, 1); line([...WAGON, WAGON[0]], 1);
for (const k in ROAM) for (const l of ROAM[k]) { line(l, 3); for (const e of [l[0], l[l.length - 1]]) put(e[0], e[1], 9); }
for (const [x, z, a] of [...WILDJUMPS, ...SKOG.jumps]) line([[x - Math.sin(a) * 18, z - Math.cos(a) * 18], [x + Math.sin(a) * 18, z + Math.cos(a) * 18]], 3);
for (const k in SPOTS) for (const [x, z] of SPOTS[k]) put(x, z, 1);
// Avståndet till närmaste rutt, högst 32 meter.
export function routeDist(x, z) { const cx = Math.floor(x / RC), cz = Math.floor(z / RC); let m = RC;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = RH.get((cx + i) * 1000 + cz + j); if (L) for (let k = 0; k < L.length; k += 3) { const d = Math.hypot(L[k] - x, L[k + 1] - z) - L[k + 2]; if (d < m) m = d; } } return m; }
const segsAway = (p, x, z) => { let m = 1e9; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], bx = p[i][0] - ax, bz = p[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); m = Math.min(m, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return m; };

// ---------- 1. Böljande mark ----------
// Vågorna läggs ovanpå områdets vanliga form. De planar ut mot vägar, byar, floden och platser som har sin egen höjd.
const CALM = [[MYR, 200, 290], [VOLC, 320, 430], [CRATER, 160, 260], [TARN, 130, 220], [POOL, 50, 100], [LIGHT, 60, 110], [{ x: 1500, z: -165 }, 55, 120], [{ x: 1338, z: 14 }, 25, 70],
  ...PADS.map(p => [p, p.r + 16, p.r + 62]), ...SPRINGS.map(s => [s, 45, 80]), ...DECKS.map(d => [d, d.hl + 12, d.hl + 60]), ...CAVES.map(c => [c.L[0], 45, 100])];
const RIDGE = (u, v) => 1 - Math.abs(2 * noise(u, v) - 1);
export function swell(x, z, h, B, road, vil) {
  if (B.k <= 0.02) return 0;
  let m = B.k * smooth(85, 140, vil) * lerp(0.22, 1, smooth(4, 60, road)) * HILL_RIVER(x, z); if (m < 0.01) return 0;
  for (const [a, r0, r1] of CALM) { const d = Math.abs(x - a.x) + Math.abs(z - a.z); if (d < r1 * 1.5) m *= smooth(r0, r1, Math.hypot(x - a.x, z - a.z)); if (m < 0.01) return 0; }
  let s = 0;
  // Kusten: gräsklädda dyner i rader längs havet, och mjuka kullar längre upp på land. Stranden där man tävlar är fortfarande jämn.
  if (B.kust > 0.01) { const dry = smooth(2.4, 5, h) * (z > 1380 ? smooth(24, 70, segsAway(STRAND.pts, x, z)) : 1), dune = 8.5 * smooth(0.45, 0.95, RIDGE(x * 0.0062 + 0.0022 * z + 3, z * 0.0145 + 9)) * smooth(1240, 1390, z), roll = 17 * smooth(0.32, 0.72, fbm(x * 0.0072 + 12, z * 0.0072 + 5, 2)) * smooth(1440, 1300, z);
    s += B.kust * dry * (dune + roll + 1.6 * (noise(x * 0.021, z * 0.021 + 7) - 0.3)); }
  if (B.fjall > 0.01) s += B.fjall * smooth(75, 45, h) * (13 * smooth(0.3, 0.72, fbm(x * 0.0085 + 31, z * 0.0085 + 2, 2)) - 2 + 3 * (noise(x * 0.022 + 8, z * 0.022) - 0.5));
  if (B.hed > 0.01) s += B.hed * (11 * smooth(0.42, 0.95, RIDGE(x * 0.0066 + 41, z * 0.0092 + 6)) - 2.5 + 3 * (noise(x * 0.02 + 1, z * 0.02 + 2) - 0.5));
  if (B.skog > 0.01) s += B.skog * 4 * (noise(x * 0.019 + 6, z * 0.019 + 1) - 0.4);
  return s * m; }

// ---------- 6. Små dammar ----------
export function mereShape(x, z, h, yOf) { const p = mereAt(x, z, 26); if (!p) return h; if (p.y === undefined) p.y = yOf(p) - 0.6; const d = Math.hypot(x - p.x, z - p.z) + 3.4 * (noise(x * 0.13, z * 0.13) - 0.5);
  h = lerp(h, p.y + 0.75, smooth(p.r + 24, p.r + 4, d)); return lerp(h, p.y - 1.1, smooth(p.r + 2.5, p.r * 0.5, d)); }

// ---------- 2 och 5. Ängar, blomsterfält och åkrar ----------
export const FX = 96, FZ = 74;
// Hedens rutor: säd, vall eller ljung. edge är avståndet i meter till rutans kant.
export function fieldAt(x, z) { const u = x / FX, v = z / FZ, i = Math.floor(u), j = Math.floor(v), n = noise(i * 7.3 + 1, j * 5.1 + 2); return { i, j, kind: n > 0.62 ? 'korn' : n > 0.42 ? 'vall' : 'ljung', edge: Math.min(Math.min(u - i, i + 1 - u) * FX, Math.min(v - j, j + 1 - v) * FZ) }; }
export const HUES = [[196, 52, 34], [92, 92, 200], [236, 226, 190], [190, 98, 168]];   // vallmo, blåklint, prästkrage och smörblomma, ljung
// Blomsterfälten: stora fläckar med var sin färg. k är hur tätt det blommar.
export function bloomAt(x, z) { const k = smooth(0.6, 0.76, noise(x * 0.0092 + 60, z * 0.0092 + 17) * 0.75 + noise(x * 0.03 + 4, z * 0.03 + 9) * 0.25); return k > 0 ? { k, hue: Math.min(2, Math.floor(noise(x * 0.0036 + 5, z * 0.0036 + 71) * 3.4)) } : null; }

// ---------- 5. Spår av människor ----------
// Fäbodarna: en inhägnad slåtteräng med hölada. De plockas ut i world.js, där marken är känd.
export const HAYS = [], LANES = [];   // LANES: upptrampade stigar, som par av punkter
const LH = new Map();
export function addLane(p, w) { for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5)); for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n), q = Math.floor(x / 8) * 1000 + Math.floor(z / 8); if (!LH.has(q)) LH.set(q, []); LH.get(q).push(x, z, w / 2); } } }
export function laneDist(x, z) { const cx = Math.floor(x / 8), cz = Math.floor(z / 8); let m = 8; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = LH.get((cx + i) * 1000 + cz + j); if (L) for (let k = 0; k < L.length; k += 3) m = Math.min(m, Math.hypot(L[k] - x, L[k + 1] - z) - L[k + 2]); } return m; }
export const hayAt = (x, z, pad = 0) => HAYS.find(f => { const dx = x - f.x, dz = z - f.z; if (Math.abs(dx) > 60 + pad || Math.abs(dz) > 60 + pad) return false; const u = dx * f.c - dz * f.s, v = dx * f.s + dz * f.c; return Math.abs(u) < f.hw + pad && Math.abs(v) < f.hd + pad; }) || null;

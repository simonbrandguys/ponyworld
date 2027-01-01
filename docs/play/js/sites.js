// Platserna som man bygger äventyr av: ruinerna, grottorna, utsiktstornen, rastplatserna, gläntan, issjön och vraket.
// Här finns bara form och regler, precis som i land.js. Det som syns ritas i sitesview.js.
import { clamp, lerp, smooth, noise, segDist } from './util.js?v=1798815797';

// ---------- Ruinerna ----------
export const BORG = { x: -1569, z: -617, y: 22.9, hx: 22.5, hz: 17.5 };
export const RING = { x: 1652, z: 138, y: 15.7, r: 13, n: 9 };
export const KYRKA = { x: -620, z: 1230, y: 12.6 };
// Stenarna i cirkeln, i den ordning de lyser. Den sista ligger ner.
export const STONES = Array.from({ length: RING.n }, (_, i) => { const a = -Math.PI / 2 + (i / RING.n) * Math.PI * 2; return { x: RING.x + Math.cos(a) * RING.r, z: RING.z + Math.sin(a) * RING.r, a, h: 3 + ((i * 7) % 5) * 0.25, fallen: i === 8 }; });
// ---------- Tornen ----------
// Ett murat torn med trappan runt utsidan. B är halva tornets bredd, O är halva bredden med trappan.
export const TOWER = { B: 2.6, O: 4.4, H: 10 };
export const TOWERS = [
  { id: 'skog', name: 'Skogstornet', x: -1120, z: -760, y: 44.3 }, { id: 'fjall', name: 'Fjälltornet', x: -60, z: -1560, y: 41.2 },
  { id: 'hed', name: 'Hedtornet', x: 1020, z: 327, y: 30.3 }, { id: 'kust', name: 'Kusttornet', x: 620, z: 1330, y: 8.4 },
];
// ---------- Rastplatserna ----------
export const RESTS = [
  { id: 'skog', name: 'Skogsrasten', x: -950, z: 307, y: 16.5 }, { id: 'fjall', name: 'Fjällrasten', x: -167, z: -1915, y: 66.4 },
  { id: 'hed', name: 'Hedrasten', x: 1468, z: 467, y: 20.8 }, { id: 'kust', name: 'Kustrasten', x: -852, z: 1316, y: 9.7 },
];
export const restAt = (x, z) => RESTS.find(r => Math.hypot(x - r.x, z - r.z) < 9) || null;
// ---------- De andra hemliga platserna ----------
export const GLANTA = { x: -1320, z: -370, y: 19.4, r: 15 };
export const ISSJO = { x: -360, z: -1440, y: 104, r: 17 };
export const VRAK = { x: -237, z: 1783, ang: 0.9 };

// ---------- Grottorna ----------
// pts är mittlinjen: x, z och golvets höjd. mouth är hur långt in taket börjar. Före det är gången ett öppet dike in i berget.
const cave = (id, name, w, ch, R, mouth, pts, o = {}) => {
  const L = []; let s = 0;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5);
    for (let k = 0; k < n; k++) { const t = k / n, cr = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); L.push({ x: cr(0), z: cr(1), y: lerp(b[2], c[2], t) }); } }
  const e = pts[pts.length - 1], p = L[L.length - 1], dl = Math.hypot(e[0] - p.x, e[1] - p.z) || 1, dx = (e[0] - p.x) / dl, dz = (e[1] - p.z) / dl; L.push({ x: e[0], z: e[1], y: e[2] });
  for (let k = 1; k * 1.2 < R; k++) L.push({ x: e[0] + dx * k * 1.2, z: e[1] + dz * k * 1.2, y: e[2] });
  L.push({ x: e[0] + dx * R, z: e[1] + dz * R, y: e[2] });
  L.forEach((q, i) => { if (i) s += Math.hypot(q.x - L[i - 1].x, q.z - L[i - 1].z); q.s = s; });
  const len = s - R;
  // Gången vidgas till en sal längst in, så att hästen kan vända.
  for (const q of L) q.w = Math.max(q.s < len ? w : 0.4, Math.sqrt(Math.max(0, R * R - (q.s - len) ** 2)));
  L.forEach((q, i) => { const a = L[Math.max(i - 1, 0)], b = L[Math.min(i + 1, L.length - 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / l; q.dz = (b.z - a.z) / l; });
  const xs = L.map(q => q.x), zs = L.map(q => q.z), pad = 30;
  return { id, name, w, ch, R, mouth, len, L, end: { x: e[0], z: e[1], y: e[2] }, box: [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad], ...o };
};
export const CAVES = [
  cave('klyft', 'Klyftgrottan', 2.7, 4.8, 7, 9, [[-1196.5, 212.8, 5.4], [-1190.5, 222.6, 5.5], [-1181, 238, 5.9], [-1166, 249, 6.5], [-1146, 250, 7.1], [-1134, 262, 7.4]]),
  cave('strand', 'Strandgrottan', 2.7, 4.8, 7, 14, [[-133, 1553, -1], [-133, 1538, -0.8], [-134, 1518, 0.4], [-145, 1500, 1.4], [-165, 1492, 2.1], [-180, 1480, 2.3]], { ebb: -0.3 }),
  cave('eld', 'Eldgrottan', 2.7, 4.8, 8, 22, [[1125, -1050, 29], [1137, -1050, 27.4], [1155, -1050, 25.6], [1172, -1048, 25], [1186, -1034, 25], [1204, -1026, 25]], { spring: 3.6 }),
  cave('kallare', 'Borgkällaren', 2.1, 3.1, 5.5, 11.5, [[-1571, -626, 22.9], [-1575, -626, 21.6], [-1581, -626, 19.4], [-1590, -626, 18.7], [-1598, -621, 18.6], [-1601, -612, 18.6]], { brick: true }),
];
export const caveById = id => CAVES.find(c => c.id === id);
// Närmaste punkt på en grottas mittlinje. m är hur mycket plats det är till väggen, minus betyder utanför.
export function nearCave(c, x, z) {
  let b = null, bd = 1e9;
  for (let i = 1; i < c.L.length; i++) { const p = c.L[i - 1], q = c.L[i], ax = q.x - p.x, az = q.z - p.z, t = clamp(((x - p.x) * ax + (z - p.z) * az) / (ax * ax + az * az || 1), 0, 1), cx = p.x + ax * t, cz = p.z + az * t, d = Math.hypot(x - cx, z - cz), w = lerp(p.w, q.w, t), k = d - w;
    if (k < bd) { bd = k; b = { c, i, d, cx, cz, w, m: -k, s: lerp(p.s, q.s, t), y: lerp(p.y, q.y, t) }; } }
  return b;
}
const inBox = (c, x, z) => x > c.box[0] && x < c.box[1] && z > c.box[2] && z < c.box[3];
// Är man i en grotta? y är höjden man kommer från: den som går ovanpå berget är mycket högre än golvet.
export function caveAt(x, z, y) {
  if (y === undefined) return null;
  for (const c of CAVES) { if (!inBox(c, x, z)) continue; const q = nearCave(c, x, z); if (q.m > -0.7 && q.s > c.mouth - 3.5 && y < q.y + 2.7 && y > q.y - 4) return q; }
  return null;
}
// Hur långt in under taket man är: 0 ute, 1 inne i mörkret.
export function caveDark(x, z, y) { const q = caveAt(x, z, y); return q ? smooth(q.c.mouth - 1, q.c.mouth + 13, q.s) : 0; }
export const caveSpring = (x, z, y) => { const c = caveById('eld'), q = caveAt(x, z, y); return !!q && q.c === c && Math.hypot(x - c.end.x, z - c.end.z) < c.spring; };
// Väggarna: den som är inne i en grotta hålls kvar i gången.
export function caveHold(p, y, rad = 0.9) {
  const q = caveAt(p.x, p.z, y); if (!q || q.s < q.c.mouth - 1.2 || q.m >= rad) return false;
  const want = Math.max(0, q.w - rad), k = want / (q.d || 1); p.x = q.cx + (p.x - q.cx) * k; p.z = q.cz + (p.z - q.cz) * k; return true;
}
// Öppningen i marken: de trianglarna ritas inte, annars skymmer de gången.
export function caveHole(x, z) { for (const c of CAVES) { if (!inBox(c, x, z)) continue; const q = nearCave(c, x, z); if (q.m > -1.5 && q.s > c.mouth - 3.4 && q.s < c.mouth + 4) return true; } return false; }

// En punkt på markytan som skulle synas mitt i gången
export function caveGap(x, y, z) { for (const c of CAVES) { if (!inBox(c, x, z)) continue; const q = nearCave(c, x, z); if (q.m > (c.brick ? -0.3 : -0.5) && q.s > c.mouth - 3.6 && y > q.y + 0.1 && y < q.y + c.ch + (c.brick ? 0.35 : 0.6)) return true; } return false; }

// ---------- Tornens trappor ----------
// Höjden i tornet: trappan går ett varv runt, med plana hörn. null utanför.
export function towerAt(x, z) {
  for (const t of TOWERS) { const u = x - t.x, v = z - t.z, m = Math.max(Math.abs(u), Math.abs(v)), { B, O, H } = TOWER; if (m > O) continue; if (m <= B) return { t, y: t.y + H, top: true };
    const k = q => (clamp(q, -B, B) + B) / (2 * B); let f;
    if (u < -B && v < -B) f = 4; else if (v < -B) f = k(u); else if (u > B) f = 1 + k(v); else if (v > B) f = 2 + k(-u); else f = 3 + k(-v);
    return { t, y: t.y + (H * f) / 4, top: false }; }
  return null;
}
export const nearTower = (x, z) => TOWERS.some(t => Math.abs(x - t.x) < 8 && Math.abs(z - t.z) < 8);

// ---------- Marken ----------
export const PADS = [{ ...BORG, r: 31 }, { ...RING, r: 21 }, { ...KYRKA, r: 25 }, ...TOWERS.map(t => ({ ...t, r: 9 })), ...RESTS.map(t => ({ ...t, r: 7, e: t.id === 'fjall' ? 7 : 16 })), { ...GLANTA }, { ...ISSJO, r: 21 }];
export function carve(x, z, h) {
  for (const p of PADS) { const e = p.e || 18; if (Math.abs(x - p.x) > p.r + e || Math.abs(z - p.z) > p.r + e) continue; h = lerp(h, p.y, smooth(p.r + e, p.r, Math.hypot(x - p.x, z - p.z))); }
  { const p = ISSJO, d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 5) h = lerp(h, p.y - 0.35, smooth(p.r + 5, p.r, d)); }
  // Diket in till grottorna, fram till där taket börjar
  for (const c of CAVES) { if (!inBox(c, x, z)) continue; const q = nearCave(c, x, z); if (q.s > c.mouth + 0.2) continue; const e = Math.max(0, -q.m - 0.5), k = c.brick ? 3.5 : 2.4; h = clamp(h, q.y - e * 0.6, q.y + e * k); }
  // Sandremsan längs klippan till strandgrottan
  { const b = segDist(x, z, { x1: -72, z1: 1534, x2: -133, z2: 1553 }).d; if (b < 16) h = Math.max(h, -0.95 - Math.max(0, b - 5) * 0.3); }
  return h;
}
export function sitesFine(x, z) {
  if (PADS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + (p.e || 18) + 4)) return true;
  if (segDist(x, z, { x1: -72, z1: 1534, x2: -133, z2: 1553 }).d < 18) return true;
  return CAVES.some(c => inBox(c, x, z) && nearCave(c, x, z).m > -14);
}
export function clearSites(x, z) {
  if (PADS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 1)) return false;
  return !CAVES.some(c => { if (!inBox(c, x, z)) return false; const q = nearCave(c, x, z); return q.s < c.mouth + 9 && q.m > -7; });
}
export function sitesPaint(x, z, h) {
  const n = noise(x * 0.3, z * 0.3), D = o => Math.hypot(x - o.x, z - o.z);
  { const u = Math.abs(x - BORG.x), v = Math.abs(z - BORG.z); if (u < 34 && v < 30) { const k = smooth(4, -2, Math.max(u - BORG.hx, v - BORG.hz)); if (k > 0) return [118 + n * 34, 112 + n * 30, 88 + n * 22, k * (0.45 + 0.35 * n)]; } }
  { const d = D(RING); if (d < 20) return [96 + n * 24, 116 + n * 24, 66 + n * 14, smooth(20, 14, d) * 0.7]; }
  { const u = x - KYRKA.x, v = z - KYRKA.z; if (Math.abs(u) < 11 && Math.abs(v) < 5.5) return [150 + n * 26, 142 + n * 24, 122 + n * 20, 0.75]; if (Math.abs(u) < 24 && Math.abs(v) < 2) return [158, 138, 104, 0.55]; }
  for (const t of TOWERS) { const d = D(t); if (d < 12) return [142 + n * 24, 126 + n * 22, 98 + n * 18, smooth(12, 6, d) * 0.7]; }
  for (const t of RESTS) { const d = D(t); if (d < 10) return [150 + n * 26, 130 + n * 24, 98 + n * 18, smooth(10, 5, d + n * 3) * 0.8]; }
  { const d = D(ISSJO); if (d < 30) return [226 + n * 14, 234 + n * 12, 244, smooth(30, 20, d + n * 4) * 0.95]; }
  { const d = D(GLANTA); if (d < 18) return [112 + n * 24, 158 + n * 24, 66 + n * 14, smooth(18, 11, d) * 0.8]; }
  for (const c of CAVES) { if (!inBox(c, x, z)) continue; const q = nearCave(c, x, z); if (q.s < c.mouth + 4 && q.m > -4) { const k = smooth(-4, 0, q.m) * 0.85; return c.id === 'strand' ? [206 - n * 20, 188 - n * 20, 146, k] : c.id === 'eld' ? [70 + n * 20, 58 + n * 16, 52 + n * 14, k] : [132 + n * 24, 118 + n * 22, 98 + n * 18, k]; } }
  return null;
}

// ---------- Väggar och saker som tar emot ----------
// WALLS har x1, z1, x2, z2, halv tjocklek r och höjd h. fh betyder att muren går att hoppa. BLOCKS är runda.
export const WALLS = [], BLOCKS = [];
{ const W = (o, x1, z1, x2, z2, r, h, q = {}) => WALLS.push({ x1: o.x + x1, z1: o.z + z1, x2: o.x + x2, z2: o.z + z2, r, h, y: o.y, ...q });
  { const b = BORG, X = b.hx, Z = b.hz;
    W(b, X, -Z, X, -3.4, 0.9, 5.6); W(b, X, 3.4, X, Z, 0.9, 6.2);                                            // östra muren med porten
    W(b, -X, -Z, X, -Z, 0.9, 5); W(b, X, Z, 3, Z, 0.9, 4.4); W(b, -4, Z, -X, Z, 0.9, 5.2);                    // norra muren, och södra med en rasad öppning
    W(b, -X, -Z, -X, 1, 0.9, 5.4); W(b, -X, 8, -X, Z, 0.9, 3.8); W(b, -X, 1, -X, 8, 0.45, 0.8, { fh: 0.8 });    // västra muren med den låga biten som går att hoppa
    BLOCKS.push({ x: b.x + 2, z: b.z + 7, r: 1.4, kind: 'well', y: b.y });
    // det halva tornet i nordöstra hörnet
    for (let i = 0; i < 9; i++) { const a = -2.5 + i * 0.44, a2 = a + 0.44, R = 5.2, cx = X - 5, cz = -Z + 5; W(b, cx + Math.cos(a) * R, cz + Math.sin(a) * R, cx + Math.cos(a2) * R, cz + Math.sin(a2) * R, 0.7, 14.5 - Math.abs(i - 3) * 1.5, { tower: true }); }
    // räcket runt källartrappan
    W(b, -2, -9 - 3.6, -14.5, -9 - 3.6, 0.35, 1, { rail: true }); W(b, -2, -9 + 3.6, -14.5, -9 + 3.6, 0.35, 1, { rail: true }); W(b, -14.8, -12.6, -14.8, -5.4, 0.35, 1, { rail: true, roof: true }); }
  { const k = KYRKA; W(k, -10, -5, 10, -5, 0.5, 5.4); W(k, -10, 5, 2, 5, 0.5, 4.8); W(k, 6.5, 5, 10, 5, 0.5, 5);
    for (const s of [-1, 1]) { W(k, s * 10, -5, s * 10, -2.1, 0.5, 6.4); W(k, s * 10, 2.1, s * 10, 5, 0.5, 6.4); }
    BLOCKS.push({ x: k.x + 6, z: k.z - 9.2, r: 3.2, kind: 'bell', y: k.y });
    const X = 24, Z = 19; for (const s of [-1, 1]) { W(k, -X, s * Z, X, s * Z, 0.4, 0.95, { fh: 0.95 }); for (const t of [-1, 1]) W(k, s * X, t * 3, s * X, t * Z, 0.4, 0.95, { fh: 0.95 }); } }
  for (const s of STONES) BLOCKS.push({ x: s.x, z: s.z, r: s.fallen ? 1.1 : 0.8, kind: 'stone', y: RING.y });
  for (const r of RESTS) { W(r, -3.4, -2.6, 0.4, -2.6, 0.12, 1.1, { bar: true }); BLOCKS.push({ x: r.x + 3.4, z: r.z - 2.2, r: 0.8, kind: 'trough', y: r.y }, { x: r.x - 0.2, z: r.z + 3.4, r: 0.8, kind: 'fire', y: r.y }); }
  for (const t of TOWERS) { const O = TOWER.O + 0.15, c = [[-O, -O], [O, -O], [O, O], [-O, O]]; for (let i = 0; i < 4; i++) W(t, c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], 0.05, 1, { horse: true }); }   // bara för hästen: ryttaren får gå upp
  { const v = VRAK, f = [Math.sin(v.ang), Math.cos(v.ang)]; for (const d of [-4.5, -2, 0.5, 3]) BLOCKS.push({ x: v.x + f[0] * d, z: v.z + f[1] * d, r: 1.5, kind: 'wreck', y: 0 }); }
  { const c = caveById('strand').end; BLOCKS.push({ x: c.x - 3.5, z: c.z - 3.5, r: 0.75, kind: 'chest', y: c.y, cave: true }); }
}
export const CHEST = BLOCKS.find(b => b.kind === 'chest');
// Äppelträden på kyrkogården
export const KYRKTRAD = [[-17, -12], [-8, -13.5], [16, -12], [-15, 11.5], [-4, 13], [15, 12]].map(([x, z]) => ({ x: KYRKA.x + x, z: KYRKA.z + z }));
export const inChurch = (x, z) => Math.abs(x - KYRKA.x) < 10 && Math.abs(z - KYRKA.z) < 5;

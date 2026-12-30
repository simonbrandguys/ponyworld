// Världen: terräng, platser, träd, staket, hinder, himmel och ljus.
import * as THREE from 'three';
import { kit, mats, NIGHT, gableRoof, leanRoof, windowAt, doorAt, lanternAt, chimneyAt, woodStack, flowerTub } from './build.js?v=1798646884';
import { buildGrass } from './grass.js?v=1798646884';
import { clamp, lerp, smooth, rng, noise, fbm, segDist } from './util.js?v=1798646884';
import { backlit, ditherLod, CLOUD } from './fx.js?v=1798646884';
import { hillsHed, hillsSkog, hillMask, HILL_RIVER, shape, wantsFine, landPaint, levelAt, standAt, deckAt, clearLand, DECKS, TIDE, flowAt, SPANG, FLOWS, ISLES, headland } from './land.js?v=1798646884';
import { SKOG, WILDJUMPS } from './tracks.js?v=1798646884';
const deckNear = (x, z) => DECKS.some(d => Math.hypot(x - d.x, z - d.z) < d.hl + 5 && Math.abs((x - d.x) * d.uz - (z - d.z) * d.ux) < d.hw + 2.5);
import { buildLand } from './landview.js?v=1798646884';
import { SPOTS } from './spots.js?v=1798646884';
import { swell, mereShape, routeDist, fieldAt, bloomAt, HUES, FX, FZ, HAYS, addLane, laneDist, hayAt } from './wild.js?v=1798646884';
import { buildWild, spruceModel } from './wildview.js?v=1798646884';
import { buildSites } from './sitesview.js?v=1798646884';
import { rampAt } from './land.js?v=1798646884';
import { WALLS, BLOCKS, KYRKTRAD, CAVES, BORG, RING, KYRKA, GLANTA, ISSJO, VRAK, TOWER, TOWERS, caveAt, caveById, caveHole, caveGap, caveDark } from './sites.js?v=1798646884';
const clearRamp = (x, z) => { const r = rampAt(x, z); return !(r && r.d < 6); };

// SIZE är den fint ritade mitten. CORE är gränsen för det som fanns från början (dit sprids träd, djur och hästskor som förut).
// LIMIT och EDGE är hela världens gräns, och OUT är sidan på den grövre marken som ligger runt mitten.
export const SIZE = 2000, CORE = 765, LIMIT = 2250, EDGE = 2200, OUT = 5200, OCELL = 25, MAPW = 4640, WATER_Y = 0;
export const Z = {
  stable: { x: 0, z: 0, r: 48, h: 6 },
  arena: { x: 128, z: -34, hw: 36, hd: 24, h: 6 },
  track: { x: -10, z: 236, half: 66, r: 40, w: 13, h: 6.5 },
  pasture: { x: -150, z: -72, hw: 56, hd: 40, h: 6.5 },
  lake: { x: -262, z: 118, r: 78 },
  hill: { x: 292, z: -252, r: 130, h: 34 },
  barn: { x: -6, z: -25, hw: 23.3, hd: 8.3 },
  feed: { x: 9, z: -12 },
  mount: { x: 430, z: 430, r: 300, h: 112, top: 118 },
  mill: { x: -380, z: -330 },
  home: { x: 0, z: -222, hw: 58, hd: 46, h: 8 },   // stallgården: varje spelares egna stall
  meadow: { x: -350, z: -265, r: 150 },
};
// Hemliga platser, ridleder med skyltar och gläntan som bara nås genom att hoppa en stock.
export const PLACES = [
  { id: 'cave', name: 'Grottan bakom vattenfallet', x: 323.5, z: 298.5, r: 4.2 },
  { id: 'mill', name: 'Den övergivna kvarnen', x: -520, z: 380, r: 11 },
  { id: 'glade', name: 'Den hemliga gläntan', x: 520, z: -120, r: 9 },
  { id: 'arch', name: 'Hästskoporten', x: 60, z: -430, r: 7 },
  { id: 'foals', name: 'Fölhagen', x: -560, z: -60, r: 26 },
  { id: 'orchard', name: 'Äppellunden', x: -120, z: 470, r: 24 },
  { id: 'oak', name: 'Jätteeken', x: -246, z: -548, r: 9 },
  { id: 'pond', name: 'Näckrosdammen', x: -312, z: -532, r: 20 },
  { id: 'tarn', name: 'Spegeltjärnen', x: 440, z: -335, r: 26 },
  // Ute i områdena. De ligger sist, för koden räknar med ordningen på de första. y finns på dem som ligger under marken.
  ...['klyft', 'strand', 'eld', 'kallare'].map(id => { const c = caveById(id); return { id: 'g_' + id, name: c.name, x: c.end.x, z: c.end.z, r: c.R, y: c.end.y }; }),
  { id: 'ring', name: 'Stencirkeln', x: RING.x, z: RING.z, r: 8 }, { id: 'glanta', name: 'Älggläntan', x: GLANTA.x, z: GLANTA.z, r: 10 },
  { id: 'issjo', name: 'Issjön', x: ISSJO.x, z: ISSJO.z, r: 15 }, { id: 'vrak', name: 'Vraket på Fågelön', x: VRAK.x, z: VRAK.z, r: 7 },
];
export const GLADE = { x: 520, z: -120, r: 15, dx: -0.974, dz: 0.225 };
export const TRAILS = [
  { id: 'sjo', name: 'Sjöslingan', col: '#2f62b8', pay: 3, pts: [[-8, 100], [-190, 126], [-90, -72]] },
  { id: 'terrang', name: 'Terrängslingan', col: '#2f8a4a', pay: 5, pts: [[180, -110], [330, 30], [370, 130], [335, 300]] },
  { id: 'fjall', name: 'Fjälleden', col: '#c93a2e', pay: 8, pts: [[340, 306], [430, 424], [292, -252], [-372, -322]] },
  { id: 'fjallstig', name: 'Fjällstigen', col: '#7a4fb0', pay: 8, pts: [[94, -1410], [-58, -1578], [-146, -1794], [-258, -1834]] },
];
// Stugor man kan gå in i. Dörren sitter på sidan mot minus z.
export const CABINS = [
  { id: 'fjall', name: 'Fjällstugan', x: 441, z: 440, hw: 3, hd: 2.2, col: '#8f2a22' },
  { id: 'sjo', name: 'Sjöstugan', x: -172, z: 30, hw: 3, hd: 2.2, col: '#2f5f8a' },
  { id: 'ang', name: 'Ängsstugan', x: -318, z: -292, hw: 3, hd: 2.2, col: '#c9962a' },
];
// Byarna ute i områdena. Varje by har fem hus med samma uppgifter, men husen har ortens egna färger.
export const VILLAGES = [
  { id: 'kust', name: 'Måsvik', area: 'Kusten', x: 60, z: 1330, cols: ['#f4efe2', '#9fc3d8', '#e9d9a6', '#d98a6a', '#f4efe2'] },
  { id: 'fjall', name: 'Snödalen', area: 'Fjällen', x: 102, z: -1400, cols: ['#6b3f2a', '#7a2a22', '#5a4636', '#6b3f2a', '#7a2a22'] },
  { id: 'skog', name: 'Timmerbyn', area: 'Storskogen', x: -1400, z: 40, cols: ['#4f5f3a', '#6b4a2e', '#3f5a48', '#6b4a2e', '#4f5f3a'] },
  { id: 'hed', name: 'Ljungtorp', area: 'Heden', x: 1400, z: -40, cols: ['#c9962a', '#8f2a22', '#f4efe2', '#8a5a8f', '#c9962a'] },
];
export const TRADES = [['tack', 'Sadelmakare'], ['farrier', 'Hovslagare'], ['vet', 'Veterinär'], ['hay', 'Foderbod'], ['wash', 'Tvättstall']];
export const HOUSES = [], VSTATIONS = [];
// Husen står i en oregelbunden ring runt torget och vänder dörren mot det. Varje by vrider mönstret åt sitt håll, och husen är olika stora.
const VPAT = [[-21, 7, 0.25], [-6, 22, -0.2], [14, 17, 0.3], [25, -4, -0.15], [-16, -17, 0.2]];
VILLAGES.forEach((v, vi) => { const rot = vi * 1.3 + 0.2, c0 = Math.cos(rot), s0 = Math.sin(rot);
  VPAT.forEach(([px, pz, jit], i) => { const k = 1 + 0.14 * ((vi + i) % 3), dx = (px * c0 + pz * s0) * k, dz = (-px * s0 + pz * c0) * k, ry = Math.atan2(dx, dz) + jit, cs = Math.cos(ry), sn = Math.sin(ry);
    const h = { id: v.id + i, i, vil: v, style: v.id, trade: TRADES[i][0], name: TRADES[i][1], x: v.x + dx, z: v.z + dz, ry, sc: 1.3, hw0: [3.2, 2.6, 3.8, 3.0, 3.5][(i + vi) % 5], hd0: [2.6, 3.1, 2.4, 2.8, 2.5][(i + 2 * vi) % 5], col: v.cols[i] }; h.hw = h.hw0 * h.sc; h.hd = h.hd0 * h.sc;   // husen byggs i sin grundstorlek och förstoras sedan
    h.loc = (lx, lz) => ({ x: h.x + lx * cs + lz * sn, z: h.z - lx * sn + lz * cs }); h.door = h.loc(0, -h.hd - 1.6);
    h.hitch = h.loc(4.2, -h.hd - 4.6); HOUSES.push(h); VSTATIONS.push({ id: h.trade, name: h.name, vil: v.id, house: h, p: h.door, h: { ...h.loc(4.2, -h.hd - 3.4), yaw: ry + Math.PI / 2 } }); }); });
// Varje by har också ett stall som går att köpa. Grinden står en bit från torget och vänder sig mot det.
export const SGATES = VILLAGES.map((v, vi) => { const rot = vi * 1.3 + 0.2, c0 = Math.cos(rot), s0 = Math.sin(rot), dx = 12 * c0 - 40 * s0, dz = -12 * s0 - 40 * c0, ry = Math.atan2(dx, dz), cs = Math.cos(ry), sn = Math.sin(ry);
  const g = { id: v.id, vil: v, name: v.name, x: v.x + dx, z: v.z + dz, ry }; g.loc = (lx, lz) => ({ x: g.x + lx * cs + lz * sn, z: g.z - lx * sn + lz * cs }); g.spot = { ...g.loc(0, -4.5), yaw: ry + Math.PI }; return g; });
export const villageAt = (x, z, r = 70) => VILLAGES.find(v => Math.hypot(x - v.x, z - v.z) < r) || null;
// Rummen ligger långt utanför kartan. Man flyttas dit när dörren öppnas.
export const ROOMS = [
  { id: 'stable', name: 'Stallet', open: true, out: { x: 1e6, z: 1e6, yaw: 0 }, ox: -12, oz: -25, hw: 17, hd: 8, shop: { x: -23, z: -28.3 } },
  ...CABINS.map((c, i) => ({ id: c.id, name: c.name, out: { x: c.x - 1, z: c.z - c.hd - 1.3, yaw: Math.PI }, ox: 3100 + i * 100, oz: 0, hw: 3.6, hd: 3 })),
];
export const PATHS = [
  [[0, 4], [50, -18], [92, -34]],
  [[0, 4], [-6, 80], [-10, 150], [-10, 190]],
  [[0, 4], [-50, -40], [-94, -72]],
  [[-10, 150], [-90, 141], [-150, 130], [-198, 122]],
  [[50, -18], [120, -66], [180, -110], [236, -181], [292, -252]],
  [[180, -110], [250, -50], [330, 30], [370, 130], [320, 230], [335, 300]],
  [[335, 300], [372, 352], [404, 398], [430, 424]],
  [[-50, -40], [-70, -190], [-210, -290], [-372, -322]],
  [[-50, -40], [-30, -110], [-6, -160], [0, -183]],   // vägen upp till stallgården
  // Stigen genom Djupskogen, förbi Näckrosdammen och Jätteeken.
  [[-210, -290], [-195, -380], [-225, -440], [-275, -490], [-240, -545], [-290, -600], [-350, -640]],
];
// Djupskogen: en riktigt tät skog som bara går att ta sig igenom på stigen.
export const DEEP = { x: -250, z: -520, r: 125 };
// Dammar: grunda vatten att vada i, med näckrosor och vass.
export const PONDS = [{ name: 'Näckrosdammen', x: -312, z: -532, r: 15 }, { name: 'Spegeltjärnen', x: 440, z: -335, r: 21 }];
export const RIVER = [[318, 292], [220, 170], [120, 120], [30, 128], [-70, 105], [-150, 112], [-196, 118]];
// Skogsbäcken: rinner från Näckrosdammen genom blomsterängen ner till sjön. Där vägen korsar den finns ett vadställe.
export const BROOK = [[-312, -516], [-332, -430], [-322, -330], [-300, -220], [-286, -110], [-272, -20], [-264, 62]];
export const BRIDGE = { x: -8, z: 119.3, hw: 2.4, hl: 12, y: 0 };
const pathSegs = [];
for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) pathSegs.push({ x1: p[i][0], z1: p[i][1], x2: p[i + 1][0], z2: p[i + 1][1] });

export const ROADS = [
  [[-10, 190], [-4, 300], [6, 430], [24, 620], [40, 820], [56, 1020], [62, 1180], [60, 1318]],
  [[236, -181], [360, -200], [500, -196], [660, -160], [820, -120], [1000, -84], [1180, -58], [1384, -42]],
  [[-372, -322], [-520, -300], [-700, -246], [-880, -160], [-1040, -84], [-1220, -20], [-1384, 34]],
  [[-350, -640], [-250, -710], [-150, -770], [-30, -820], [80, -860], [165, -920], [222, -1000], [255, -1100], [244, -1200], [192, -1300], [112, -1388]],
];
PATHS.push(...ROADS);
export const roadDist = (x, z) => { let m = 1e9; for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) { const ax = r[i][0], az = r[i][1], bx = r[i + 1][0] - ax, bz = r[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); m = Math.min(m, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return m; };
export function rectDist(x, z, r) {
  const dx = Math.abs(x - r.x) - r.hw, dz = Math.abs(z - r.z) - r.hd;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0);
}
export function trackDist(x, z) {
  const t = Z.track, px = clamp(x - t.x, -t.half, t.half);
  return Math.hypot(x - t.x - px, z - t.z);
}
export function pathDist(x, z) {
  let m = 1e9;
  for (const s of pathSegs) { const d = segDist(x, z, s).d; if (d < m) m = d; }
  return m;
}
// Terrängen utan bäck och gränsberg. Bäcken räknas ut från den här.
function rawAt(x, z, noPond) {
  let h = 1.4 + 24 * Math.pow(fbm(x * 0.0034 + 11.3, z * 0.0034 + 4.7, 4), 1.6) + (noise(x * 0.03, z * 0.03) - 0.5) * 1.6;
  // Kullar och åsar som gör landskapet böljande: breda höjder att rida upp på och mindre knölar emellan.
  // Kullarna planar ut mot ån, så att vattnet rinner i en dal och inte över höjderna.
  let rd = 1e9; for (const RV of [RIVER, BROOK]) for (let i = 0; i < RV.length - 1; i++) { const ax = RV[i][0], az = RV[i][1], bx = RV[i + 1][0] - ax, bz = RV[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); rd = Math.min(rd, Math.hypot(x - ax - bx * t, z - az - bz * t)); }
  h += (17 * smooth(0.4, 0.78, fbm(x * 0.0085 + 3.3, z * 0.0085 + 8.1, 3)) + 5.5 * smooth(0.48, 0.9, noise(x * 0.021 + 1.7, z * 0.021 + 9.2))) * smooth(16, 85, rd);
  const hl = Z.hill, m = Z.mount, dm = Math.hypot(x - m.x, z - m.z);
  h += hl.h * smooth(hl.r, 0, Math.hypot(x - hl.x, z - hl.z));
  h += m.h * Math.pow(smooth(m.r, 0, dm), 1.25);
  h = lerp(h, m.top, smooth(36, 15, dm));
  h += 7 * smooth(70, 0, Math.hypot(x - Z.mill.x, z - Z.mill.z));
  let w = smooth(Z.stable.r + 34, Z.stable.r, Math.hypot(x, z));
  h = lerp(h, Z.stable.h, w);
  w = smooth(30, 0, rectDist(x, z, Z.arena));
  h = lerp(h, Z.arena.h, w);
  const tr = Z.track.r + Z.track.w / 2;
  w = smooth(tr + 34, tr + 2, trackDist(x, z));
  h = lerp(h, Z.track.h, w);
  w = smooth(30, 0, rectDist(x, z, Z.home));
  h = lerp(h, Z.home.h, w);
  w = smooth(34, 0, rectDist(x, z, Z.pasture));
  h = lerp(h, Z.pasture.h + (noise(x * 0.02, z * 0.02) - 0.5) * 1.5, w * 0.85);
  // Dammarna: marken planas ut runt dammen och sänks en bit i mitten.
  if (!noPond) for (const pd of PONDS) { const dp = Math.hypot(x - pd.x, z - pd.z); if (dp > pd.r + 16) continue; if (pd.h0 === undefined) pd.h0 = rawAt(pd.x, pd.z, true);
    h = lerp(h, pd.h0, smooth(pd.r + 16, pd.r + 3, dp)); h = lerp(h, pd.h0 - 1.0, smooth(pd.r, pd.r * 0.45, dp)); }
  const dl = Math.hypot(x - Z.lake.x, z - Z.lake.z);
  w = smooth(Z.lake.r + 46, Z.lake.r - 18, dl);
  return lerp(h, -4.5, w);
}
// Bäcken: provpunkter längs linjen med en botten som bara går nedåt, så att vattnet aldrig rinner uppför.
export const RS = [];
{
  let bed = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [x1, z1] = RIVER[i], [x2, z2] = RIVER[i + 1], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 5);
    for (let k = 0; k < n; k++) { const x = lerp(x1, x2, k / n), z = lerp(z1, z2, k / n); bed = Math.min(bed, rawAt(x, z)); RS.push({ x, z, bed }); }
  }
}
export const RS2 = [];
{ let bed = 1e9;
  for (let i = 0; i < BROOK.length - 1; i++) { const [x1, z1] = BROOK[i], [x2, z2] = BROOK[i + 1], n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 5);
    for (let k = 0; k < n; k++) { const x = lerp(x1, x2, k / n), z = lerp(z1, z2, k / n); bed = Math.min(bed, rawAt(x, z)); RS2.push({ x, z, bed }); } } }
// Närmaste vattendrag. Skogsbäcken är smalare än ån, så avståndet till den räknas upp.
export function riverAt(x, z) {
  if (x > -215 && x < 340 && z > 80 && z < 315) {
    let best = 1e9, bi = 0;
    for (let i = 0; i < RS.length; i++) { const d = (x - RS[i].x) ** 2 + (z - RS[i].z) ** 2; if (d < best) { best = d; bi = i; } }
    return { d: Math.sqrt(best), bed: RS[bi].bed };
  }
  if (x > -380 && x < -225 && z > -535 && z < 80) {
    let best = 1e9, bi = 0;
    for (let i = 0; i < RS2.length; i++) { const d = (x - RS2[i].x) ** 2 + (z - RS2[i].z) ** 2; if (d < best) { best = d; bi = i; } }
    return { d: Math.sqrt(best) * 1.4, bed: RS2[bi].bed + 0.2 };
  }
  return null;
}
// Markens höjd, utan bron.
// ---------- De fyra områdena runt mitten ----------
// Kusten ligger i söder, fjällen i norr, djupskogen i väster och heden med åkrarna i öster. k är hur långt ut ur mitten man är (0 i mitten, 1 ute i området).
export function biomeAt(x, z) { const r = Math.hypot(x, z) || 1, k = smooth(820, 1250, r), dx = x / r, dz = z / r;
  const c = smooth(0.3, 0.8, dz), f = smooth(0.3, 0.8, -dz), s = smooth(0.3, 0.8, -dx), h = smooth(0.3, 0.8, dx), t = c + f + s + h || 1;
  return { k, kust: c / t, fjall: f / t, skog: s / t, hed: h / t, r }; }
function coreAt(x, z) { let h = rawAt(x, z); const rv = riverAt(x, z); if (rv && rv.d < 11) h = lerp(h, rv.bed - 0.7, smooth(11, 3.5, rv.d)); return h; }
function fineAt(x, z, raw) { const core = coreAt(x, z), B = biomeAt(x, z); if (B.k <= 0) return core;
  const base = 5 + 22 * Math.pow(fbm(x * 0.0017 + 40, z * 0.0017 + 9, 3), 1.3);
  const sl = 13 - (z - 1150) * 0.034, kust = Math.max(-16, sl) + (noise(x * 0.02, z * 0.02) - 0.5) * 2.2 * smooth(-2, 4, sl);   // sluttar mot havet: strand vid noll, hav därefter
  const vx = x - 260 * Math.sin(z * 0.0042), valley = smooth(40, 260, Math.abs(vx)), up = smooth(1000, 1750, -z);
  const fjall = lerp(16 + up * 30, base + 40 + 250 * up * Math.pow(fbm(x * 0.0026 + 7, z * 0.0026 + 70, 4), 1.5), valley);   // en dal som slingrar sig in mellan bergen
  // Åsar och sänkor. De planar ut mot byarna, vägarna, floden och de platser som har sin egen form.
  let hm = 0; if (B.skog + B.hed > 0.01) { hm = hillMask(x, z) * lerp(0.12, 1, HILL_RIVER(x, z)); for (const v of VILLAGES) hm *= smooth(85, 230, Math.hypot(x - v.x, z - v.z)); if (hm > 0) hm *= lerp(0.3, 1, smooth(5, 75, roadDist(x, z))); }
  const skog = base + 26 * fbm(x * 0.0045 + 90, z * 0.0045 + 3, 3) + hm * hillsSkog(x, z);
  const hed = 7 + base * 0.45 + 3 * noise(x * 0.008 + 5, z * 0.008) + hm * hillsHed(x, z);
  let h = lerp(core, kust * B.kust + fjall * B.fjall + skog * B.skog + hed * B.hed, B.k);
  { let vd = 1e9; for (const v of VILLAGES) vd = Math.min(vd, Math.hypot(x - v.x, z - v.z)); h += swell(x, z, h, B, roadDist(x, z), vd); }
  if (B.r > EDGE) { const t = Math.min((B.r - EDGE) / 110, 1.25); h += t * t * 62 * (1 - B.kust); }   // världens kant reser sig, utom mot havet
  if (!raw) for (const v of VILLAGES) { const d = Math.hypot(x - v.x, z - v.z); if (d < 110) { if (v.y === undefined) v.y = fineAt(v.x, v.z, true); h = lerp(h, v.y + 7 * (noise(x * 0.021 + v.x, z * 0.021) - 0.5), smooth(110, 60, d)); } }
  if (!raw) h = lerp(h, mereShape(x, z, shape(x, z, h), p => fineAt(p.x, p.z, true)), smooth(822, 836, B.r));   // byarna ligger på jämnare mark, men husen hamnar ändå lite olika högt
  return h; }
// Marken utanför mitten ritas grövre, i rutor om OCELL meter. Höjden man rider på läses ur samma rutnät, så att häst och mark alltid stämmer.
const ON = OUT / OCELL + 1, OH = new Float32Array(ON * ON);
function coarseAt(x, z) { const gx = clamp((x + OUT / 2) / OCELL, 0, ON - 1.001), gz = clamp((z + OUT / 2) / OCELL, 0, ON - 1.001), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * ON + i, a = OH[k], b = OH[k + 1], c = OH[k + ON], d = OH[k + ON + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz); }
function plainAt(x, z) { const m = Math.max(Math.abs(x), Math.abs(z)), H = SIZE / 2; if (m >= H) return coarseAt(x, z); const f = fineAt(x, z); return m > H - 60 ? lerp(f, coarseAt(x, z), smooth(H - 60, H - 2, m)) : f; }
// Där floden, klipporna och de andra platserna ligger delas rutorna om 25 meter i 8 gånger 8 mindre. TILES har rutans nummer och dess 81 höjder.
// Kanten mot en vanlig ruta får grannens höjder, så att det aldrig blir en glipa.
export const FS = 8, FN = FS + 1, TILES = new Map();
const cellOf = v => clamp(Math.floor((v + OUT / 2) / OCELL), 0, ON - 2);
export function terrainAt(x, z) {
  if (x * x + z * z > 640000 && TILES.size) { const i = cellOf(x), j = cellOf(z), T = TILES.get(j * ON + i);
    if (T) { const gx = clamp((x + OUT / 2 - i * OCELL) / OCELL * FS, 0, FS - 1e-4), gz = clamp((z + OUT / 2 - j * OCELL) / OCELL * FS, 0, FS - 1e-4), a = gx | 0, b = gz | 0, fx = gx - a, fz = gz - b, k = b * FN + a, h = T.h;
      return fx + fz <= 1 ? h[k] + (h[k + 1] - h[k]) * fx + (h[k + FN] - h[k]) * fz : h[k + FN + 1] + (h[k + FN] - h[k + FN + 1]) * (1 - fx) + (h[k + 1] - h[k + FN + 1]) * (1 - fz); } }
  return plainAt(x, z); }
export const isFine = (x, z) => TILES.has(cellOf(z) * ON + cellOf(x));
for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) OH[j * ON + i] = fineAt(i * OCELL - OUT / 2, j * OCELL - OUT / 2);
{ const want = new Set(), H = SIZE / 2;
  for (let j = 0; j < ON - 1; j++) for (let i = 0; i < ON - 1; i++) { const x = (i + 0.5) * OCELL - OUT / 2, z = (j + 0.5) * OCELL - OUT / 2, r = Math.hypot(x, z); if (r > 860 && r < LIMIT + 60 && wantsFine(x, z)) want.add(j * ON + i); }
  const st = OCELL / FS, lin = (f, t, n) => { const k = Math.floor(t / n) * n, a = f(k); return t === k ? a : lerp(a, f(k + n), (t - k) / n); };
  for (const id of want) { const i = id % ON, j = (id / ON) | 0, x0 = i * OCELL - OUT / 2, z0 = j * OCELL - OUT / 2, h = new Float32Array(FN * FN), xc = x0 + OCELL / 2, zc = z0 + OCELL / 2;
    for (let b = 0; b < FN; b++) for (let a = 0; a < FN; a++) h[b * FN + a] = fineAt(x0 + a * st, z0 + b * st);
    // n = hur glest grannen är: 2 steg i mitten, 8 i den grova marken
    const nb = (dx, dz) => (Math.max(Math.abs(xc + dx * OCELL), Math.abs(zc + dz * OCELL)) < H ? 2 : FS);
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (want.has((j + dj) * ON + i + di)) continue; const n = nb(di, dj), out = Math.max(Math.abs(xc + di * OCELL), Math.abs(zc + dj * OCELL)) >= H, f = out ? coarseAt : plainAt;
      for (let t = 0; t < FN; t++) { const v = lin(q => (di ? f(di < 0 ? x0 : x0 + OCELL, z0 + q * st) : f(x0 + q * st, dj < 0 ? z0 : z0 + OCELL)), t, n); h[di ? t * FN + (di < 0 ? 0 : FS) : (dj < 0 ? 0 : FS) * FN + t] = v; } }
    TILES.set(id, { x0, z0, h }); } }
for (const d of DECKS) { const e = s => terrainAt(d.x + d.ux * d.hl * s, d.z + d.uz * d.hl * s); d.y = Math.max(e(-1), e(1), d.hang ? -99 : d.top) + 0.12; }
// Markens färg ute i områdena: sand och strandgräs vid kusten, gräs, klippa och snö i fjällen, mörk mossa i skogen, ljung och åkrar på heden.
function biomeColor(x, z, h, steep) { const B = biomeAt(x, z), n = fbm(x * 0.012 + 3, z * 0.012 + 8, 2), mx = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const n3 = noise(x * 0.028 + 9, z * 0.028 + 2), vil = villageAt(x, z, 104), vk = vil ? smooth(102, 86, Math.hypot(x - vil.x, z - vil.z)) : 0;
  // Stranden går över i dyner med strandgräs: ljus sand i sänkorna, grönt på krönen.
  let kc = mx([228 - n * 16, 210 - n * 16, 162 - n * 12], mx([134 + n * 34, 156 + n * 22, 74], [84 + n * 34, 134 + n * 26, 54], smooth(0.35, 0.6, n)), smooth(2.2, 6.0, h + (n3 - 0.5) * 3.4)); if (h < 0.2) kc = mx(kc, [120, 150, 140], smooth(0.2, -3, h));
  if (z > 1250 && h > 5) kc = mx(kc, [222, 204, 154], smooth(0.62, 0.78, n3) * smooth(1250, 1400, z) * 0.85);
  kc = mx(kc, [104 + n * 28, 142 + n * 22, 62], vk * 0.75 * smooth(3, 6, h));
  let fc = mx([74 + n * 26, 118 + n * 26, 56 + n * 10], [128 + n * 20, 142 + n * 18, 72], smooth(0.5, 0.8, n3) * 0.6); { const rk = noise(x * 0.055 + 3, z * 0.055 + 12), ro = [104 + n * 34 + rk * 34, 102 + n * 32 + rk * 31, 98 + n * 30 + rk * 28], hed2 = smooth(0.3, 0.5, n3) * (1 - steep * 0.45) * smooth(170, 120, h);   // fjällheden: olivgröna och rostiga fläckar mellan hällarna
    fc = mx(fc, mx(ro, mx([112, 118, 62], [138, 104, 66], smooth(0.4, 0.7, rk)), hed2 * 0.85), clamp(smooth(55, 105, h + (n - 0.5) * 30) + steep * 0.7, 0, 1)); } fc = mx(fc, [238, 242, 248], smooth(165, 210, h + (n - 0.5) * 40) * (1 - steep * 0.6));
  const sc = mx([40 + n * 24, 80 + n * 28, 42 + n * 12], [86, 112, 48], smooth(0.62, 0.85, n3) * 0.5);
  const fl = fieldAt(x, z); let hc = fl.kind === 'korn' ? [204 + n * 20, 172 + n * 16, 86] : fl.kind === 'vall' ? [104 + n * 26, 150 + n * 22, 60] : mx([138 + n * 24, 104 + n * 16, 118 + n * 18], [118 + n * 24, 138 + n * 20, 70], smooth(0.35, 0.65, fbm(x * 0.02, z * 0.02 + 30, 2)));   // sädesfält, vall och ljunghed
  hc = mx(hc, [110 + n * 24, 140 + n * 20, 62], Math.max(smooth(6.5, 3, fl.edge), vk));   // gröna renar mellan fälten, och gräs runt byn
  let out = [0, 1, 2].map(i => kc[i] * B.kust + fc[i] * B.fjall + sc[i] * B.skog + hc[i] * B.hed), v = villageAt(x, z, 60);
  { const bl = B.skog < 0.5 && h > 3.5 && h < 60 && !(B.hed > 0.5 && fl.kind === 'korn') ? bloomAt(x, z) : null; if (bl) { const c = HUES[bl.hue]; const lj = B.hed > 0.5 && fl.kind === 'ljung' ? 0.3 : 0.16; out = out.map((q, i) => lerp(q, c[i], bl.k * lj * (1 - vk) * (1 - steep))); if (lj < 0.2) out[0] = Math.min(out[0], out[1] * 0.88); } }
  if (v) { const t = smooth(50, 28, Math.hypot(x - v.x, z - v.z)) * 0.08; out[0] = lerp(out[0], 176 + n * 16, t); out[1] = lerp(out[1], 160 + n * 14, t); out[2] = lerp(out[2], 128 + n * 12, t); }
  { const lp = landPaint(x, z, h, steep); if (lp) out = out.map((v, i) => lerp(v, lp[i], lp[3])); }
  return out; }
// Kartans färg i en punkt utanför mitten.
export function mapColor(x, z) { const h = terrainAt(x, z), lv = levelAt(x, z); if (lv !== null && h < (z > 1180 ? 0 : lv)) return '#4f93ad'; const c = biomeColor(x, z, h, 0); return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; }
const onBridge = (x, z) => Math.abs(x - BRIDGE.x) < BRIDGE.hw && Math.abs(z - BRIDGE.z) < BRIDGE.hl;
BRIDGE.y = Math.max(terrainAt(BRIDGE.x, BRIDGE.z - BRIDGE.hl), terrainAt(BRIDGE.x, BRIDGE.z + BRIDGE.hl)) + 0.1;
// Höjden man står på: marken, eller bron där den finns.
// y är höjden man kommer från. Den behövs bara för hängbron, där man kan vara både ovanpå och under.
export function heightAt(x, z, y) {
  if (x > 2900) return 0;
  const h = terrainAt(x, z);
  if (x * x + z * z > 672400) return standAt(x, z, h, y);
  return onBridge(x, z) ? Math.max(h, BRIDGE.y) : h;
}
// Hur djupt vattnet är där man står, och hur högt ytan ligger. 0 på land.
export function waterAt(x, z) { if (x > 2900) return null; if (x * x + z * z > 672400) return levelAt(x, z); return WATER_Y; }
export function depthAt(x, z, h) { const l = waterAt(x, z); return l === null ? 0 : Math.max(0, l - h); }
// Lutningen räknas bara där stupen finns. Resten av världen går att rida överallt, som förut.
export function cliffAt(x, z, dx, dz, h) { if (x * x + z * z < 700000 || !isFine(x, z)) return 0; const q = caveAt(x + dx * 1.4, z + dz * 1.4, h); return ((q ? q.y : terrainAt(x + dx * 1.4, z + dz * 1.4)) - h) / 1.4; }
export function surfaceAt(x, z, h) {
  if (x > 2900 || inStable(x, z)) return 'dirt';
  if (h === undefined) h = heightAt(x, z);
  if (onBridge(x, z)) return 'dirt';
  if (x * x + z * z > 672400) { if (deckAt(x, z, h)) return 'dirt'; const l = levelAt(x, z); if (l !== null && h < l - 0.1) return 'water'; if (caveAt(x, z, h)) return 'dirt'; if (roadDist(x, z) < 2 || laneDist(x, z) < 0) return 'dirt'; const lp = isFine(x, z) ? landPaint(x, z, h, 0) : null; if (lp && lp[3] > 0.6 && lp[1] < lp[0]) return z > 1450 ? 'sand' : 'dirt'; return h > 62 ? 'rock' : z > 1450 && h < 2.6 ? 'sand' : 'grass'; }
  if (h < WATER_Y - 0.1) return 'water';
  for (const pd of PONDS) if (Math.hypot(x - pd.x, z - pd.z) < pd.r * 0.9) return 'water';
  const rv = riverAt(x, z);
  if (rv && rv.d < 3.6) return 'water';
  if (rectDist(x, z, Z.arena) < 0) return 'sand';
  { const lx = x - Z.home.x, lz = z - Z.home.z;   // stallgårdens grusplan och ridbana
    if (Math.abs(lx) < Z.home.hw && Math.abs(lz) < Z.home.hd + 1) { if (lx > 16 && lx < 38 && lz > -16 && lz < 22) return 'sand'; if (Math.hypot(lx, lz - 4) < 13 || (Math.abs(lx) < 17 && lz > -26.5 && lz < -17.5) || (Math.abs(lx) < 3 && lz > 12)) return 'dirt'; } }
  if (Math.abs(trackDist(x, z) - Z.track.r) < Z.track.w / 2) return 'sand';
  if (h < 1.0 && Math.hypot(x - Z.lake.x, z - Z.lake.z) < Z.lake.r + 40) return 'sand';
  if (Math.hypot(x, z) < 20 || pathDist(x, z) < 2.2) return 'dirt';
  if (h > 62) return 'rock';
  return 'grass';
}
export const forestAt = (x, z) => Math.max(fbm(x * 0.006 + 50, z * 0.006 + 20, 3), 0.78 * smooth(DEEP.r, DEEP.r * 0.7, Math.hypot(x - DEEP.x, z - DEEP.z)));

// Hinder: sex i ridhuset (i ordning) och tre stockar längs stigarna.
function mkJump(id, x, z, ang, kind, order, h) {
  return { id, x, z, nx: Math.sin(ang), nz: Math.cos(ang), hw: kind === 'arena' ? 2.5 : 2.3, h, kind, order };
}
export const JUMPS = [
  mkJump(0, 108, -46, Math.PI / 2, 'arena', 1, 0.75), mkJump(1, 136, -46, Math.PI / 2, 'arena', 2, 0.9),
  mkJump(2, 154, -34, 0, 'arena', 3, 0.85), mkJump(3, 140, -22, Math.PI / 2, 'arena', 4, 1.0),
  mkJump(4, 116, -22, Math.PI / 2, 'arena', 5, 0.95), mkJump(5, 101, -34, 0, 'arena', 6, 1.1),
  mkJump(6, 150, -88, Math.atan2(0.8, -0.6), 'log', 0, 0.7),
  mkJump(7, -80, 140, Math.atan2(-0.99, -0.14), 'log', 0, 0.7),
  mkJump(8, 236, -181, Math.atan2(0.62, -0.78), 'log', 0, 0.7),
  mkJump(9, 215, -80, Math.atan2(70, 60), 'hedge', 0, 0.8), mkJump(10, 290, -10, Math.atan2(80, 80), 'wall', 0, 0.7),
  mkJump(11, 350, 80, Math.atan2(40, 100), 'log', 0, 0.7), mkJump(12, 345, 180, Math.atan2(-50, 100), 'hedge', 0, 0.85),
  mkJump(13, GLADE.x + GLADE.dx * GLADE.r, GLADE.z + GLADE.dz * GLADE.r, Math.atan2(GLADE.dx, GLADE.dz), 'log', 0, 0.8),
];
function stadium(R, n) {
  const t = Z.track, pts = [[t.x - t.half, t.z - R], [t.x + t.half, t.z - R]];
  for (let i = 1; i < n; i++) { const a = -Math.PI / 2 + (Math.PI * i) / n; pts.push([t.x + t.half + Math.cos(a) * R, t.z + Math.sin(a) * R]); }
  pts.push([t.x + t.half, t.z + R], [t.x - t.half, t.z + R]);
  for (let i = 1; i < n; i++) { const a = Math.PI / 2 + (Math.PI * i) / n; pts.push([t.x - t.half + Math.cos(a) * R, t.z + Math.sin(a) * R]); }
  return pts;
}
// Staket som polylinjer. Öppningar (grindar) är helt enkelt luckor mellan linjerna.
const A = Z.arena, P = Z.pasture, T = Z.track, RO = T.r + T.w / 2, RI = T.r - T.w / 2;
const outer = stadium(RO, 10), inner = stadium(RI, 8);
export const FENCES = [
  { pts: [[A.x - A.hw, A.z - 7], [A.x - A.hw, A.z - A.hd], [A.x + A.hw, A.z - A.hd], [A.x + A.hw, A.z + A.hd], [A.x - A.hw, A.z + A.hd], [A.x - A.hw, A.z + 7]], h: 1.25 },
  { pts: [[P.x + P.hw, P.z - 7], [P.x + P.hw, P.z - P.hd], [P.x - P.hw, P.z - P.hd], [P.x - P.hw, P.z + P.hd], [P.x + P.hw, P.z + P.hd], [P.x + P.hw, P.z + 7]], h: 1.3 },
  { pts: [[T.x + 8, T.z - RO], ...outer.slice(1), [T.x - T.half, T.z - RO], [T.x - 8, T.z - RO]], h: 1.15 },
  { pts: [...inner, inner[0]], h: 0.95 },
];
// Stationerna i stallet. p är var man själv står, h är var hästen ställs.
const SO = (dx, dz, yaw) => ({ x: -12 + dx, z: -25 + dz, yaw });
export const STATIONS = [
  { id: 'groom', name: 'Putsplatsen', p: SO(0, -1.4), h: SO(0, 0.7, Math.PI / 2) },
  { id: 'wash', name: 'Spolspiltan', p: SO(11, -3), h: SO(14.2, -5.6, 0) },
  { id: 'hay', name: 'Foderbordet', p: SO(8.4, -4.6), h: SO(6.5, -4.9, Math.PI) },
  { id: 'tack', name: 'Sadelkammaren', p: SO(-5, -6.2) },
  { id: 'style', name: 'Stylinghörnan', p: SO(-14.8, -0.6) },
  { id: 'farrier', name: 'Hovslagaren', p: SO(21.5, 3.4), h: SO(24, 5, -Math.PI / 2) },
  { id: 'vet', name: 'Veterinären', p: SO(21.5, -3.6), h: SO(24, -5.2, -Math.PI / 2) },
];
// Personerna i världen. De ger var sitt litet uppdrag varje dag.
export const NPCS = [
  { id: 'owner', name: 'Stallägaren', ...SO(-11, -5.9, 0), look: { top: 'gron', pants: 'gra', hair: 'rod', hairStyle: 'flata', skin: 'a', helmet: 'brun' } },
  { id: 'farrier', name: 'Hovslagaren', ...SO(27, 6.4, -2.2), look: { top: 'svart', pants: 'marin', hair: 'svart', hairStyle: 'kort', skin: 'c', helmet: 'svart', body: 'kille' } },
  { id: 'vet', name: 'Veterinären', ...SO(27, -6.6, -0.9), look: { top: 'vit', pants: 'marin', hair: 'blond', hairStyle: 'svans', skin: 'b', helmet: 'vit' } },
  { id: 'trainer', name: 'Tränaren', x: 88.5, z: -27, yaw: -1.2, look: { top: 'rod', pants: 'vit', hair: 'brun', hairStyle: 'svans', skin: 'd', helmet: 'marin' } },
];
export const inStable = (x, z) => x > -29 && x < 17 && Math.abs(z + 25) < 8;
export const SEGS = [];
for (const f of FENCES) for (let i = 0; i < f.pts.length - 1; i++) SEGS.push({ x1: f.pts[i][0], z1: f.pts[i][1], x2: f.pts[i + 1][0], z2: f.pts[i + 1][1], r: 0.18, fh: f.h });
{
  const b = { x: 0, z: 1e5, hw: 1, hd: 1 }, c = [[b.x - b.hw, b.z - b.hd], [b.x + b.hw, b.z - b.hd], [b.x + b.hw, b.z + b.hd], [b.x - b.hw, b.z + b.hd]];
  for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i][0], z1: c[i][1], x2: c[(i + 1) % 4][0], z2: c[(i + 1) % 4][1], r: 0.3 });
}
for (const s of [-1, 1]) SEGS.push({ x1: BRIDGE.x + s * BRIDGE.hw, z1: BRIDGE.z - BRIDGE.hl + 1, x2: BRIDGE.x + s * BRIDGE.hw, z2: BRIDGE.z + BRIDGE.hl - 1, r: 0.2, fh: 1.1 });   // broräcket går att hoppa, rakt ut i vattnet
const rectSegs = (x, z, hw, hd, r = 0.25) => { const c = [[x - hw, z - hd], [x + hw, z - hd], [x + hw, z + hd], [x - hw, z + hd]]; for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i][0], z1: c[i][1], x2: c[(i + 1) % 4][0], z2: c[(i + 1) % 4][1], r }); };
for (const r of ROOMS) {
  if (r.id !== 'stable') rectSegs(r.ox, r.oz, r.hw + 0.25, r.hd + 0.25);
  if (r.id === 'stable') {
    // Stallets väggar, med den stora öppna porten på östra gaveln.
    const W = (x1, z1, x2, z2) => SEGS.push({ x1, z1, x2, z2, r: 0.3 });
    W(-29.2, -33.2, 17.2, -33.2); W(-29.2, -16.8, 17.2, -16.8); W(-29.2, -33.2, -29.2, -16.8); W(17.2, -33.2, 17.2, -28.5); W(17.2, -21.5, 17.2, -16.8); rectSegs(r.ox, r.oz + 5.95, 17, 2.05); rectSegs(r.ox - 11, r.oz - 4.6, 1.7, 0.45); rectSegs(r.ox + 11.6, r.oz - 5.9, 0.1, 2.1); rectSegs(r.ox + 6.5, r.oz - 7.5, 1.3, 0.4); }
  else { rectSegs(r.ox + 2.4, r.oz + 1.8, 1.1, 1.05); rectSegs(r.ox - 2.1, r.oz + 0.4, 0.75, 0.75); rectSegs(r.ox - 0.3, r.oz + 2.7, 1.1, 0.3); }
}
for (const g of SGATES) { const c = [[-6, 6.4], [6, 6.4], [6, 11.6], [-6, 11.6]].map(([a, d]) => g.loc(a, d)); for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i].x, z1: c[i].z, x2: c[(i + 1) % 4].x, z2: c[(i + 1) % 4].z, r: 0.3 });
  for (const s of [-1, 1]) { const a = g.loc(s * 2.3, 0), b = g.loc(s * 10, 0); SEGS.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z, r: 0.25, fh: 1.1 }); } }
for (const b of HOUSES) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => b.loc(a * b.hw, d * b.hd)); for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i].x, z1: c[i].z, x2: c[(i + 1) % 4].x, z2: c[(i + 1) % 4].z, r: 0.3 }); }
for (const b of CABINS) {
  const c = [[b.x - b.hw, b.z - b.hd], [b.x + b.hw, b.z - b.hd], [b.x + b.hw, b.z + b.hd], [b.x - b.hw, b.z + b.hd]];
  for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i][0], z1: c[i][1], x2: c[(i + 1) % 4][0], z2: c[(i + 1) % 4][1], r: 0.3 });
}
{
  // Stenringen runt gläntan. Öppningen spärras av stocken.
  const a0 = Math.atan2(GLADE.dz, GLADE.dx), n = 22, pt = a => [GLADE.x + Math.cos(a) * GLADE.r, GLADE.z + Math.sin(a) * GLADE.r];
  for (let k = 0; k < n; k++) { const a = a0 + 0.17 + ((Math.PI * 2 - 0.34) * k) / n, b = a0 + 0.17 + ((Math.PI * 2 - 0.34) * (k + 1)) / n, p = pt(a), q2 = pt(b); SEGS.push({ x1: p[0], z1: p[1], x2: q2[0], z2: q2[1], r: 1.1 }); }
}
// Naturhinder utspridda i hela världen: stockar, häckar och stenmurar att hoppa när man rider ut.
{ const JR = rng(2024); let id = JUMPS.length;
  for (let i = 0; i < 6000 && id < 36; i++) {
    const a = JR() * 6.2832, r = 110 + Math.sqrt(JR()) * 560, x = Math.cos(a) * r, z = Math.sin(a) * r, ang = JR() * 6.2832, hh = 0.62 + JR() * 0.3;
    if (!clearOfZones(x, z, 24) || JUMPS.some(j => Math.hypot(j.x - x, j.z - z) < 75)) continue;
    const h = heightAt(x, z); if (h < 2.5 || h > 62 || Math.abs(heightAt(x + 4, z) - h) + Math.abs(heightAt(x, z + 4) - h) > 1.3) continue;
    JUMPS.push(mkJump(id, x, z, ang, ['log', 'hedge', 'wall', 'log'][id % 4], 0, hh)); id++; } }
// Stallgården är helt omgärdad av en hög häck. Man kommer in och ut genom grinden.
// Vad som är byggt där inne skiljer sig mellan spelare, så de väggarna läggs till och tas bort medan spelet körs.
export const HOME = { x: Z.home.x, z: Z.home.z, hw: Z.home.hw, hd: Z.home.hd, gate: { x: Z.home.x, z: Z.home.z + Z.home.hd }, on: { bana: false } };
rectSegs(HOME.x, HOME.z, HOME.hw, HOME.hd, 0.7);
JUMPS.push({ ...mkJump(JUMPS.length, HOME.x + 27, HOME.z - 5, 0, 'home', 0, 0.8), home: true }, { ...mkJump(JUMPS.length + 1, HOME.x + 27, HOME.z + 12, 0, 'home', 0, 0.95), home: true });
// Hindren ute i områdena: Skogsslingans åtta stockar och tjugo fria hinder. De ritas i tracksview.js.
SKOG.jumps.forEach(([x, z, a], i) => JUMPS.push({ ...mkJump(JUMPS.length, x, z, a, 'log', i + 1, 0.7 + (i % 3) * 0.1), wild: true, track: 'skog' }));
for (const [x, z, a, k, h] of WILDJUMPS) JUMPS.push({ ...mkJump(JUMPS.length, x, z, a, k, 0, h), wild: true });
export function setHomeSegs(list) { for (let i = SEGS.length - 1; i >= 0; i--) if (SEGS[i].dyn) SEGS.splice(i, 1); for (const q of list) SEGS.push({ r: 0.2, ...q, dyn: true }); }
for (const j of JUMPS) SEGS.push({ home: j.home, x1: j.x - j.nz * j.hw, z1: j.z + j.nx * j.hw, x2: j.x + j.nz * j.hw, z2: j.z - j.nx * j.hw, r: 0.25, jump: j.id });

function clearOfZones(x, z, pad) {
  if (Math.hypot(x, z) < Z.stable.r + pad) return false;
  if (rectDist(x, z, Z.arena) < pad) return false;
  if (trackDist(x, z) < RO + pad) return false;
  if (rectDist(x, z, Z.pasture) < pad * 0.6) return false;
  if (rectDist(x, z, Z.home) < Math.max(pad, 7)) return false;
  if (Math.hypot(x - Z.mill.x, z - Z.mill.z) < pad + 6 || Math.hypot(x - Z.mount.x, z - Z.mount.z) < 36) return false;
  const rv = riverAt(x, z);
  if (rv && rv.d < 8) return false;
  for (const c of CABINS) if (Math.hypot(x - c.x, z - c.z) < 9) return false;
  for (const pl of PLACES.slice(3, 6)) if (Math.hypot(x - pl.x, z - pl.z) < pl.r + 5) return false;
  for (const pd of PONDS) if (Math.hypot(x - pd.x, z - pd.z) < pd.r + 5) return false;
  for (const j of JUMPS) if (j.id > 13 && Math.hypot(x - j.x, z - j.z) < 7) return false;
  if (Math.hypot(x - GLADE.x, z - GLADE.z) < GLADE.r + 3 || Math.hypot(x - PLACES[1].x, z - PLACES[1].z) < 13) return false;
  return true;
}
// Träden bestäms av ett fast frö, så skogen ser likadan ut för alla.
export function treeList(max) {
  const R = rng(1234), out = [];
  for (let i = 0; i < 40000 && out.length < max - 521; i++) {
    const x = (R() - 0.5) * 1640, z = (R() - 0.5) * 1640, r = Math.hypot(x, z), f = forestAt(x, z), k = R(), s = R(), ty = R();
    if (r > CORE + 30) continue;
    const p = f > 0.53 ? 0.06 + 0.94 * smooth(0.53, 0.6, f) : 0.018;
    if (k > p) continue;
    const h = heightAt(x, z);
    if (h < 1.3 || h > 74) continue;
    if (!clearOfZones(x, z, 10) || pathDist(x, z) < 4.5) continue;
    out.push({ x, z, h, s: 0.72 + s * s * 1.25, pine: false, rot: k * 40 });   // mest vanliga träd, några riktigt stora
  }
  // Djupskogen fylls på så att träden står riktigt tätt. Bara stigen hålls öppen.
  for (let i = 0, n = 0; i < 9000 && n < 520; i++) { const a = R() * 6.283, rr = Math.sqrt(R()) * DEEP.r * 0.92, x = DEEP.x + Math.cos(a) * rr, z = DEEP.z + Math.sin(a) * rr;
    if (pathDist(x, z) < 4.2 || !clearOfZones(x, z, 4) || out.some(o => Math.abs(o.x - x) < 3.4 && Math.abs(o.z - z) < 3.4)) continue;
    out.push({ x, z, h: heightAt(x, z), s: 0.9 + R() * 1.1, pine: false, rot: R() * 40 }); n++; }
  // Jätteeken: ett enda mycket gammalt träd mitt i Djupskogen.
  out.push({ x: -253, z: -553, h: heightAt(-253, -553), s: 3.4, pine: false, rot: 1 });
  return out;
}
export const TREES = treeList(3800);
const GRID = new Map();
for (const t of TREES) {
  const k = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8);
  if (!GRID.has(k)) GRID.set(k, []);
  GRID.get(k).push(t);
}
// En rund sak som inte går att gå igenom, till exempel kvarnen.
function addCollider(x, z, r) {
  const k = Math.floor(x / 8) + ',' + Math.floor(z / 8);
  if (!GRID.has(k)) GRID.set(k, []);
  GRID.get(k).push({ x, z, s: r / 0.3 });
}
// En mur eller gärdsgård: ligger i samma rutnät som träden, så att den bara prövas när någon är nära. fh betyder att den går att hoppa.
function addWall(x1, z1, x2, z2, r, fh) { const sg = { x1, z1, x2, z2, r, fh }, seen = new Set(), n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 3)); for (let i = 0; i <= n; i++) { const k = Math.floor(lerp(x1, x2, i / n) / 8) + ',' + Math.floor(lerp(z1, z2, i / n) / 8); if (seen.has(k)) continue; seen.add(k); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push({ sg }); } }
addCollider(Z.mill.x, Z.mill.z, 2.8);
for (const w of WALLS) SEGS.push({ x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, r: w.r, ...(w.fh ? { fh: w.fh } : {}), ...(w.horse ? { horse: true } : {}) });   // ruinernas murar
for (const b of BLOCKS) if (!b.cave) addCollider(b.x, b.z, b.r);
addCollider(PLACES[1].x, PLACES[1].z, 3.2);
// Äppellunden: träd i rader, med plats att rida emellan.
export const ORCHARD = [];
{ const OR = rng(77), o = PLACES[5];
  for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) { if (!ix && !iz) continue; const x = o.x + ix * 8.5 + (OR() - 0.5) * 1.5, z = o.z + iz * 8.5 + (OR() - 0.5) * 1.5; ORCHARD.push({ x, z, h: heightAt(x, z), s: 0.9 + OR() * 0.3, rot: OR() * 6 }); addCollider(x, z, 0.45); }
  for (const t of KYRKTRAD) { ORCHARD.push({ ...t, h: heightAt(t.x, t.z), s: 1.1 + OR() * 0.35, rot: OR() * 6 }); addCollider(t.x, t.z, 0.5); } }
// Buskar i skogsbrynen och blomtuvor på ängen.
// Skogen på höjderna runt världens kant. Det är samma träd som i resten av världen, så att de är lika fina på nära håll;
// på avstånd ritas de som bilder, precis som de andra, men de slutar aldrig ritas, så att kanten alltid är skogsklädd.
// Gran eller lövträd? Granarna växer i fjällen och i stora delar av Storskogen, i egna bestånd.
const spruceAt = (x, z, h, B, k) => k < B.fjall * (0.55 + 0.4 * smooth(30, 60, h)) + B.skog * (noise(x * 0.0055 + 3, z * 0.0055 + 8) > 0.48 ? 0.85 : 0.1) + B.hed * 0.04;
export const EDGE_TREES = (() => { const R = rng(4471), out = [];
  for (let i = 0; i < 160000 && out.length < 15000; i++) { const a = R() * 6.2832, r = EDGE + 14 + Math.pow(R(), 0.9) * 150, x = Math.cos(a) * r, z = Math.sin(a) * r; if (fbm(x * 0.012 + 3, z * 0.012 - 7, 2) < 0.3 && R() < 0.7) continue; if (biomeAt(x, z).kust > 0.5) continue;   // ingen skog ute i havet
    out.push({ x, z, h: heightAt(x, z), s: 1.3 + R() * 0.9, rot: R() * 6.28, pine: false }); const q = out[out.length - 1]; q.sp = spruceAt(x, z, q.h, biomeAt(x, z), R()); }
  return out; })();
// Fäbodarna: slåtterängar med gärdsgård och hölada. De läggs på jämn och fri mark, nära vägarna så att man får syn på dem.
const vilDist = (x, z) => { let m = 1e9; for (const v of VILLAGES) m = Math.min(m, Math.hypot(x - v.x, z - v.z)); return m; };
const freeAt = (x, z, route, road) => routeDist(x, z) > route && roadDist(x, z) > road && clearLand(x, z) && !deckNear(x, z);
{ const R = rng(8181), want = { kust: 4, fjall: 3, skog: 3, hed: 3 };
  for (const area in want) for (let i = 0, n = 0; i < 24000 && n < want[area]; i++) { const x = (R() - 0.5) * 4200, z = (R() - 0.5) * 4200, ry = R() * 6.283, hw = 22 + R() * 10, hd = 17 + R() * 8, r = Math.hypot(x, z), rd = roadDist(x, z);
    if (r < 900 || r > 2050 || biomeAt(x, z)[area] < 0.8 || rd > (i < 8000 ? 110 : 380) || vilDist(x, z) < 120 || HAYS.some(f => Math.hypot(f.x - x, f.z - z) < 330)) continue;
    const c = Math.cos(ry), s = Math.sin(ry); let lo = 1e9, hi = -1e9, ok = true; for (let a = -3; a <= 3 && ok; a++) for (let b = -3; b <= 3; b++) { const u = a / 3 * (hw + 7), v = b / 3 * (hd + 7), px = x + u * c + v * s, pz = z - u * s + v * c, h = terrainAt(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < 5 || h > 60 || !freeAt(px, pz, 4, 7)) { ok = false; break; } }
    if (!ok || hi - lo > 9) continue; const f = { x, z, hw, hd, c, s, ry, area, at: (u, v) => [x + u * c + v * s, z - u * s + v * c] }; HAYS.push(f); n++;
    // Ladan står i ett hörn, och öppningen i gärdsgården vetter åt det håll där vägen är närmast.
    f.barn = { u: -hw + 7, v: -hd + 6.5, hw: 3.6, hd: 2.7 }; const near = [-1, 1].map(k => { const p = f.at(0, k * (hd + 6)); return roadDist(p[0], p[1]); }); f.gate = near[0] < near[1] ? -1 : 1; } }
export const FENCEP = [], WALLP = [];   // gärdsgårdens och stenmurarnas delar, fyra meter var
for (const f of HAYS) { const W = f.hw, D = f.hd, run = (u1, v1, u2, v2) => { const L = Math.hypot(u2 - u1, v2 - v1), n = Math.max(1, Math.round(L / 4)); for (let i = 0; i < n; i++) { const a = f.at(lerp(u1, u2, i / n), lerp(v1, v2, i / n)), b = f.at(lerp(u1, u2, (i + 1) / n), lerp(v1, v2, (i + 1) / n)); FENCEP.push({ a, b }); } const a = f.at(u1, v1), b = f.at(u2, v2); addWall(a[0], a[1], b[0], b[1], 0.25, 1.05); };
  run(-W, -D, -W, D); run(W, D, W, -D); for (const k of [-1, 1]) { const g = k === f.gate ? 4 : 2.6; run(-W, k * D, -g, k * D); run(g, k * D, W, k * D); }
  const b = f.barn, P4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => f.at(b.u + i * b.hw, b.v + j * b.hd)); P4.forEach((p, i) => addWall(p[0], p[1], P4[(i + 1) % 4][0], P4[(i + 1) % 4][1], 0.3));
  // Hässjorna: hö på tork i rader
  f.racks = [0, 1, 2].map(i => ({ u: W * 0.25 + i * 4.6 - 2, v: D * 0.15 * (i - 1), len: 7 + (i % 2) * 2 })); for (const r of f.racks) { const p = f.at(r.u, r.v - r.len / 2), q = f.at(r.u, r.v + r.len / 2); addWall(p[0], p[1], q[0], q[1], 0.45, 1.5); }
  // Stigen från öppningen till närmaste väg
  let best = null; for (const rr of ROADS) for (let i = 1; i < rr.length; i++) { const g = f.at(0, f.gate * (D + 3)), q = segDist(g[0], g[1], { x1: rr[i - 1][0], z1: rr[i - 1][1], x2: rr[i][0], z2: rr[i][1] }); if (!best || q.d < best.d) best = q; }
  const g0 = f.at(0, f.gate * (D - 6)), g1 = f.at(0, f.gate * (D + 8)), n = Math.max(3, Math.round(best.d / 12)), lane = [g0]; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(t * Math.PI) * Math.sin(t * 7 + f.x) * 5; lane.push([lerp(g1[0], best.cx, t) + f.c * w, lerp(g1[1], best.cz, t) - f.s * w]); }
  if (lane.every(([x, z]) => { const l = levelAt(x, z); return l === null || terrainAt(x, z) > l + 0.3; })) { f.lane = lane; addLane(lane, 2); } const bd = f.at(b.u, b.v + b.hd + 1); addLane([bd, f.at(0, f.gate * (D - 6))], 1.4); f.lane2 = [bd, f.at(0, f.gate * (D - 6))]; }
// Stenmurarna mellan hedens åkrar. De har en lucka på mitten och går att hoppa över, och de lämnar alltid plats där rutterna går.
{ const wall = (x1, z1, x2, z2, seed) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.round(L / 4), gap = (n >> 1) + ((seed * 7) % 5 | 0) - 2; for (let i = 0; i < n; i++) { if (Math.abs(i - gap) < 2) continue;
      const j = t => 1.6 * (noise(lerp(x1, x2, t) * 0.05 + 3, lerp(z1, z2, t) * 0.05) - 0.5), px = Math.abs(z2 - z1) > 1 ? 1 : 0, P2 = t => [lerp(x1, x2, t) + j(t) * px, lerp(z1, z2, t) + j(t) * (1 - px)], a = P2(i / n), b = P2((i + 1) / n), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, r = Math.hypot(mx, mz);
      if (r < 900 || r > 2140 || biomeAt(mx, mz).hed < 0.7 || !freeAt(mx, mz, 5, 7) || vilDist(mx, mz) < 86 || hayAt(mx, mz, 9)) continue; const h1 = terrainAt(...a), h2 = terrainAt(...b); if (Math.min(h1, h2) < 4 || Math.abs(h1 - h2) > 1.8) continue;
      WALLP.push({ a, b }); addWall(a[0], a[1], b[0], b[1], 0.4, 0.85); } };
  for (let i = 6; i < 24; i++) for (let j = -22; j < 22; j++) { const x = i * FX, z = j * FZ, k = fieldAt(x + 9, z + 9).kind, s = noise(i * 3.7, j * 9.1); if (Math.hypot(x, z) > 2300) continue;
    if ((k !== 'ljung' || fieldAt(x - 9, z + 9).kind !== 'ljung') && s < 0.56) wall(x, z + 2, x, z + FZ - 2, s * 50); if ((k !== 'ljung' || fieldAt(x + 9, z - 9).kind !== 'ljung') && s > 0.5) wall(x + 2, z, x + FX - 2, z, s * 50); } }
// Träden ute i områdena: tät skog i väster, dungar i fjälldalen, enstaka träd på heden och nästan inga vid kusten.
export const BIOME_TREES = (() => { const R = rng(7719), out = [];
  for (let i = 0; i < 260000 && out.length < 11000; i++) { const x = (R() - 0.5) * 4500, z = (R() - 0.5) * 4500, k = R(), s = R(), rot = R(), r = Math.hypot(x, z); if (r < 860 || r > EDGE + 10) continue;
    const B = biomeAt(x, z), f = fbm(x * 0.006 + 11, z * 0.006 + 23, 2), p = B.k * (B.skog * (0.25 + 0.75 * smooth(0.3, 0.5, f)) + B.fjall * 0.5 * smooth(0.45, 0.62, f) + B.hed * 0.035 + B.kust * 0.05 * smooth(0.5, 0.7, f));
    if (k > p || villageAt(x, z, 78) || !clearLand(x, z) || roadDist(x, z) < 4.5 || hayAt(x, z, 5) || laneDist(x, z) < 3) continue; const h = terrainAt(x, z); if (h < 3.5 || h > 95) continue;
    out.push({ x, z, h, s: (1.15 + s * 0.9) * (1 + 0.35 * B.skog), rot: rot * 6.28, pine: false, sp: spruceAt(x, z, h, B, rot) }); }
  // 4. Dungar och ensamma stora träd på de öppna ytorna. De delar upp ytan och ger något att rida mot.
  const W = rng(2727), ok = (x, z, pad) => freeAt(x, z, pad, 6) && !villageAt(x, z, 85) && !hayAt(x, z, 4) && laneDist(x, z) > 3.5, big = [];
  const open = (x, z, B) => B.k > 0.4 && B.skog < 0.35 && !(B.hed > 0.5 && fieldAt(x, z).kind === 'korn' && fieldAt(x, z).edge > 3);
  for (let i = 0, n = 0; i < 9000 && n < 150; i++) { const x = (W() - 0.5) * 4300, z = (W() - 0.5) * 4300, r = Math.hypot(x, z), s = W(), rot = W(), B = biomeAt(x, z); if (r < 880 || r > 2120 || !open(x, z, B) || !ok(x, z, 6)) continue;
    const h = terrainAt(x, z); if (h < (z > 1200 ? 6 : 4) || h > 62 || big.some(t => Math.hypot(t.x - x, t.z - z) < 125)) continue; const t = { x, z, h, s: 2.5 + s * 1.1, rot: rot * 6.28, pine: false, sp: false }; big.push(t); out.push(t); n++; }
  for (let i = 0, n = 0; i < 9000 && n < 190; i++) { const cx = (W() - 0.5) * 4300, cz = (W() - 0.5) * 4300, r = Math.hypot(cx, cz), m = 5 + (W() * 9 | 0), B = biomeAt(cx, cz); if (r < 880 || r > 2120 || !open(cx, cz, B)) continue; n++;
    const kind = spruceAt(cx, cz, 30, B, W()); for (let k = 0; k < m; k++) { const a = W() * 6.283, q = 3 + Math.sqrt(W()) * 15, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, s = W(), rot = W(), mix = W(); if (!open(x, z, B) || !ok(x, z, 5)) continue; const h = terrainAt(x, z); if (h < (z > 1200 ? 6 : 4) || h > 75) continue; out.push({ x, z, h, s: 1.0 + s * 1.0, rot: rot * 6.28, pine: false, sp: mix < 0.8 ? kind : !kind }); } }
  // Träd i rad längs murarna, här och där.
  WALLP.forEach((p, i) => { if (i % 5 || W() < 0.45) return; const x = p.a[0] + 1.4, z = p.a[1] + 1.4, s = W(), rot = W(); if (!ok(x, z, 5)) return; out.push({ x, z, h: terrainAt(x, z), s: 1.1 + s * 0.8, rot: rot * 6.28, pine: false, sp: false }); });
  return out; })();
export const BUSHES = [], FLOWERS = [], ROCKS = [], FERNS = [], WILDFL = [];
{
  const R = rng(909), RR = rng(414);
  // Stenar: mest i backar och på fjället, några i skogen. De större går inte att rida igenom.
  for (let i = 0; i < 30000 && ROCKS.length < 460; i++) {
    const x = (RR() - 0.5) * 1500, z = (RR() - 0.5) * 1500, pick = RR(), s = 0.6 + RR() * RR() * 2.6, rot = RR() * 6;
    if (Math.hypot(x, z) > CORE - 15 || !clearOfZones(x, z, 10) || pathDist(x, z) < 6) continue;
    const h = heightAt(x, z), f = forestAt(x, z); if (h < 1.4) continue;
    const steep = Math.abs(heightAt(x + 2, z) - h) + Math.abs(heightAt(x, z + 2) - h);
    if (!((h > 24 && pick < 0.5) || (steep > 1.1 && pick < 0.6) || (f > 0.5 && pick < 0.012))) continue;
    ROCKS.push({ x, z, h, s, rot, k: ROCKS.length % 3 });
    if (s > 1.7) addCollider(x, z, 0.3 * s);
  }
  for (let i = 0; i < 9000 && BUSHES.length < 520; i++) {
    const x = (R() - 0.5) * 1500, z = (R() - 0.5) * 1500, f = forestAt(x, z);
    if (f < 0.47 || f > 0.56 || Math.hypot(x, z) > CORE - 20 || !clearOfZones(x, z, 8) || pathDist(x, z) < 3.5) continue;
    const h = heightAt(x, z); if (h < 1.3 || h > 70) continue;
    BUSHES.push({ x, z, h, s: 1.5 + R() * 1.3, rot: R() * 6 });
  }
  // Buskar utanför staketen, så att banor och hagar växer in i landskapet.
  [Z.arena, Z.pasture, Z.track].forEach((zc, fi) => { const f = FENCES[fi];
    for (let i = 0; i < f.pts.length - 1; i++) { const [x1, z1] = f.pts[i], [x2, z2] = f.pts[i + 1], len = Math.hypot(x2 - x1, z2 - z1);
      for (let d = 5; d < len - 5; d += 6 + R() * 7) { if (R() < 0.45) continue;
        const k = d / len, fx = lerp(x1, x2, k), fz = lerp(z1, z2, k); let nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
        if ((fx + nx - zc.x) ** 2 + (fz + nz - zc.z) ** 2 < (fx - zc.x) ** 2 + (fz - zc.z) ** 2) { nx = -nx; nz = -nz; }
        const x = fx + nx * (1.5 + R()), z = fz + nz * (1.5 + R()), a = f.pts[0], e = f.pts[f.pts.length - 1];
        if (Math.hypot(x - a[0], z - a[1]) < 13 || Math.hypot(x - e[0], z - e[1]) < 13 || pathDist(x, z) < 4) continue;
        BUSHES.push({ x, z, h: heightAt(x, z), s: 0.9 + R() * 0.8, rot: R() * 6 }); } } });
  // Undervegetation i skogen och blomtuvor ute på fälten.
  for (let i = 0; i < 20000 && FERNS.length < 700; i++) { const x = (R() - 0.5) * 1500, z = (R() - 0.5) * 1500; if (forestAt(x, z) < 0.6 || Math.hypot(x, z) > CORE - 20 || !clearOfZones(x, z, 6) || pathDist(x, z) < 2.5) continue; const h = heightAt(x, z); if (h < 1.3 || h > 70) continue; FERNS.push({ x, z, h, s: 0.45 + R() * 0.5, rot: R() * 6 }); }
  for (let i = 0; i < 20000 && FLOWERS.length < 330; i++) { const x = (R() - 0.5) * 1500, z = (R() - 0.5) * 1500, f = forestAt(x, z); if (f > 0.46 || noise(x * 0.012 + 5, z * 0.012 + 3) < 0.55 || Math.hypot(x, z) > CORE - 20 || !clearOfZones(x, z, 8) || pathDist(x, z) < 5) continue; const h = heightAt(x, z); if (h < 1.3 || h > 45) continue; FLOWERS.push({ x, z, h, s: 0.9 + R() * 0.8, rot: R() * 6 }); }
  for (let i = 0; i < 2000 && FLOWERS.length < 590; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * Z.meadow.r, x = Z.meadow.x + Math.cos(a) * r, z = Z.meadow.z + Math.sin(a) * r;
    if (!clearOfZones(x, z, 4)) continue;
    FLOWERS.push({ x, z, h: heightAt(x, z), s: 0.9 + R() * 0.7, rot: R() * 6 });
  }
  // Ängsblommor: tätt på Blomsterängen och i små klungor där det redan växer blommor.
  { const W = rng(4242), M = Z.meadow;
    for (let i = 0; i < 6000 && WILDFL.length < 420; i++) { const a = W() * 6.283, r = Math.sqrt(W()) * (M.r - 4), x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r; if (pathDist(x, z) < 3.5) continue; const h = heightAt(x, z); if (h < 1.3 || surfaceAt(x, z, h) !== 'grass') continue; WILDFL.push({ x, z, h, s: 1.7 + W() * 0.7, rot: W() * 6.28, k: (W() * 3) | 0 }); }
    FLOWERS.forEach((f, n) => { if (n % 3) return; const k = (W() * 3) | 0; for (let c = 0; c < 3; c++) { const x = f.x + (W() - 0.5) * 7, z = f.z + (W() - 0.5) * 7, h = heightAt(x, z); if (h > 1.3 && surfaceAt(x, z, h) === 'grass') WILDFL.push({ x, z, h, s: (tallAt(x, z) ? 1.7 : 1.0) + W() * 0.5, rot: W() * 6.28, k: W() < 0.75 ? k : (W() * 3) | 0 }); } }); }
}
// Stenar och buskar ute i områdena: längs floden, i klyftan, vid klipporna, på öarna och på hedens åsar. De ligger sist i listorna, så att mittens inte ändras.
{ const R = rng(5252), put = (x, z, s) => { if (!clearRamp(x, z) || roadDist(x, z) < 5 || hayAt(x, z, 3) || laneDist(x, z) < 2.5 || villageAt(x, z, 78) || (deckNear(x, z))) return; const h = terrainAt(x, z); if (Math.max(Math.abs(terrainAt(x + 1.5, z) - h), Math.abs(terrainAt(x, z + 1.5) - h)) > 1.3) return; ROCKS.push({ x, z, h, lt: 2.3, s, rot: R() * 6, k: ROCKS.length % 3 }); if (s > 1.7) addCollider(x, z, 0.3 * s); };
  for (const F of FLOWS) for (let i = 6; i < F.length - 8; i += 4 + (R() * 6 | 0)) { const p = F[i]; if (p.ford > 0.02 && p.ford < 0.99) continue; const sd = R() < 0.5 ? -1 : 1, w = p.gorge > 0.4 ? (sd < 0 ? 7 + R() * 5 : 14) : p.hw + R() * 6; if (!p.ford) put(p.x - p.dz * w * sd, p.z + p.dx * w * sd, 0.7 + R() * R() * 2.4); if (p.ford > 0.3) for (const s of [-1, 1]) for (const e of [-1, 1]) put(p.x - p.dz * p.hw * s + p.dx * 8 * e, p.z + p.dx * p.hw * s + p.dz * 8 * e, 1.1 + R() * 0.5); }
  for (let i = 0; i < 70; i++) { const x = -470 + R() * 420, z = 1530 + R() * 170, m = headland(x, z); if (m !== null && m > 7 && m < 24) put(x, z, 1.4 + R() * 2.6); }
  for (const s of ISLES) for (let i = 0; i < (s.id === 'sal' ? 16 : 8); i++) { const a = R() * 6.283, r = s.r * (0.7 + R() * 0.5); put(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, 0.8 + R() * 2); }
  for (let i = 0; i < 9000 && ROCKS.length < 1150; i++) { const x = (R() - 0.5) * 4300, z = (R() - 0.5) * 4300, r = Math.hypot(x, z), B = biomeAt(x, z), k = R(); if (r < 900 || r > 2150 || k > B.hed * 0.5 + B.fjall * 0.5 + B.skog * 0.15 || !clearLand(x, z)) continue; const h = terrainAt(x, z); if (h < 3) continue; put(x, z, 0.8 + R() * R() * 3); }
  for (let i = 0; i < 16000 && BUSHES.length < 1120; i++) { const x = (R() - 0.5) * 4300, z = (R() - 0.5) * 4300, r = Math.hypot(x, z), B = biomeAt(x, z); if (r < 900 || r > 2150 || R() > B.hed + B.skog * 0.3 + B.kust * 0.35 || noise(x * 0.012 + 4, z * 0.012) < 0.5 || !clearLand(x, z) || roadDist(x, z) < 6 || villageAt(x, z, 78)) continue; const h = terrainAt(x, z); if (h < 4 || h > 80) continue; if (hayAt(x, z, 2) || laneDist(x, z) < 2.5) continue; BUSHES.push({ x, z, h, s: 1.3 + R() * 1.4, rot: R() * 6 }); }
  // Block och sten uppe på kalfjället
  for (let i = 0, n = 0; i < 9000 && n < 420; i++) { const x = (R() - 0.5) * 3000, z = -900 - R() * 1200, s = 0.6 + R() * R() * 3.4, rot = R() * 6, r = Math.hypot(x, z); if (r > 2130 || biomeAt(x, z).fjall < 0.6 || noise(x * 0.02 + 5, z * 0.02) < 0.42 || !freeAt(x, z, 4, 8)) continue; const h = terrainAt(x, z); if (h < 55 || h > 165) continue; n++; ROCKS.push({ x, z, h, lt: 1.9, s, rot, k: ROCKS.length % 3 }); if (s > 1.7) addCollider(x, z, 0.3 * s); }
  // Flyttblock: stora stenar som isen har lämnat, ett och ett ute på de öppna markerna.
  for (let i = 0, n = 0; i < 6000 && n < 70; i++) { const x = (R() - 0.5) * 4200, z = (R() - 0.5) * 4200, r = Math.hypot(x, z), B = biomeAt(x, z), s = 4 + R() * 4.5, rot = R() * 6; if (r < 880 || r > 2120 || z > 1430 || B.k < 0.4 || !freeAt(x, z, 8, 9) || villageAt(x, z, 88) || hayAt(x, z, 8) || laneDist(x, z) < 7 || (B.hed > 0.5 && fieldAt(x, z).kind === 'korn')) continue;
    const h = terrainAt(x, z); if (h < 4 || h > 62) continue; n++; ROCKS.push({ x, z, h: h - 0.12 * s, lt: 2.1, s, rot, k: ROCKS.length % 3 }); addCollider(x, z, 0.36 * s); for (let k = 0; k < 3; k++) { const a = R() * 6.28, q = s * (0.55 + R() * 0.5), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; ROCKS.push({ x: px, z: pz, h: terrainAt(px, pz), lt: 2.1, s: 0.7 + R() * 1.1, rot: R() * 6, k: ROCKS.length % 3 }); } }
}
// Sakerna till samlarboken ligger på fasta platser: fjädrar, svampar och blommor.
const FIND_NAMES = { fjader: ['Skatfjäder', 'Duvfjäder', 'Ugglefjäder', 'Hökfjäder', 'Svanfjäder', 'Gökfjäder'], svamp: ['Kantarell', 'Karljohan', 'Flugsvamp', 'Trattkantarell', 'Champinjon', 'Blåsopp'], blomma: ['Blåklocka', 'Prästkrage', 'Smörblomma', 'Vallmo', 'Förgätmigej', 'Midsommarblomster'], snacka: ['Blåmussla', 'Hjärtmussla', 'Strandsnäcka', 'Ostronskal', 'Knivmussla', 'Sjöstjärna'] };
let _finds = null;
export function collectList() {
  if (_finds) return _finds;
  const R = rng(4242), out = [];
  ['fjader', 'svamp', 'blomma'].forEach((kind, ki) => {
    for (let i = 0; i < 6; i++) for (let t = 0; t < 400; t++) {
      const a = R() * 6.28, r = 60 + Math.sqrt(R()) * (CORE - 130), x = Math.cos(a) * r, z = Math.sin(a) * r, h = heightAt(x, z), f = forestAt(x, z);
      if (h < 1.5 || h > 100 || surfaceAt(x, z, h) !== 'grass' || (kind === 'svamp' && f < 0.56) || (kind === 'blomma' && f > 0.48)) continue;
      if (collide({ x, z }, 1) || out.some(o => Math.hypot(o.x - x, o.z - z) < 70)) continue;
      out.push({ id: ki * 6 + i, kind, name: FIND_NAMES[kind][i], x, z, y: h }); break;
    }
  });
  // Snäckorna ligger längs stranden vid Kusten, så långt upp att de syns även vid flod.
  { const S = rng(6363); for (let i = 0; i < 6; i++) for (let t = 0; t < 600; t++) { const x = -820 + i * 285 + S() * 220, z = 1420 + S() * 160, h = terrainAt(x, z); if (h < 1.15 || h > 2.6 || surfaceAt(x, z, h) === 'water' || collide({ x, z }, 1)) continue; const f = flowAt(x, z); if (f && f.d < 40) continue; out.push({ id: 18 + i, kind: 'snacka', name: FIND_NAMES.snacka[i], x, z, y: h }); break; } }
  return (_finds = out);
}
export const hitInfo = { jump: -1, under: false };   // under: man är inne i en grotta, och då tar inget uppe på marken emot
// Skjuter ut en cirkel ur staket, väggar, hinder och träd. Returnerar true om något tog emot.
// lift = hur högt hästen är i luften just nu. Är den högre än ett staket går det att hoppa över.
export function collide(p, rad, skipJumps, lift = 0) {
  let hit = false;
  hitInfo.jump = -1; if (hitInfo.under) return false;
  for (const s of SEGS) {
    if (s.jump !== undefined && skipJumps) continue;
    if (s.home && !HOME.on.bana) continue;
    if (s.horse && rad < 0.5) continue;   // tornens trappor är bara för den som går
    if (s.fh !== undefined && lift > s.fh * 0.55) continue;   // staket går att hoppa: hästen drar upp benen, så det räcker att vara en bra bit över halva höjden
    const q = segDist(p.x, p.z, s), min = rad + s.r;
    if (q.d < min) {
      const d = q.d || 1e-4;
      p.x = q.cx + ((p.x - q.cx) / d) * min; p.z = q.cz + ((p.z - q.cz) / d) * min; hit = true;
      if (s.jump !== undefined) hitInfo.jump = s.jump;
    }
  }
  const gx = Math.floor(p.x / 8), gz = Math.floor(p.z / 8);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const cell = GRID.get(gx + i + ',' + (gz + j));
    if (!cell) continue;
    for (const t of cell) {
      if (t.sg) { const w = t.sg; if (w.fh && lift > w.fh * 0.55) continue; const q = segDist(p.x, p.z, w), min = rad + w.r; if (q.d < min) { const d = q.d || 1e-4; p.x = q.cx + ((p.x - q.cx) / d) * min; p.z = q.cz + ((p.z - q.cz) / d) * min; hit = true; } continue; }
      const d = Math.hypot(p.x - t.x, p.z - t.z) || 1e-4, min = rad + 0.3 * t.s;
      if (d < min) { p.x = t.x + ((p.x - t.x) / d) * min; p.z = t.z + ((p.z - t.z) / d) * min; hit = true; }
    }
  }
  return hit;
}
export function walkable(x, z) {
  const h = heightAt(x, z);
  return h > -1.1 && Math.hypot(x, z) < LIMIT;
}
// Dagens tolv hästskor. Samma platser för alla spelare samma dag.
// Hästskorna för en omgång. De vanliga ligger lite överallt. Ju mer en sko är värd, desto färre finns det och
// desto svårare ligger den: högt upp, långt från vägarna eller på en hemlig plats. Regnbågsskon (50) finns bara ibland.
export function dailyShoes(day) {
  const R = rng(day * 7919 + 17), out = [];
  const ok = (x, z, h) => !(h < 1.2 || h > 125 || surfaceAt(x, z, h) === 'water' || rectDist(x, z, { ...Z.barn, hw: Z.barn.hw + 2, hd: Z.barn.hd + 2 }) < 0 || rectDist(x, z, Z.home) < 4 || collide({ x, z }, 1.2));
  const place = (v, want, gap, test) => { let n = 0; for (let i = 0; i < 9000 && n < want; i++) {
    const a = R() * Math.PI * 2, r = 30 + Math.sqrt(R()) * (CORE - 75), x = Math.cos(a) * r, z = Math.sin(a) * r, h = heightAt(x, z);
    if (!ok(x, z, h) || (test && !test(x, z, h)) || out.some(o => Math.hypot(o.x - x, o.z - z) < gap)) continue;
    out.push({ id: out.length, x, z, y: h, v }); n++; } };
  place(1, 24, 55);
  place(3, 6, 70, (x, z) => pathDist(x, z) > 25);
  place(5, 3, 90, (x, z, h) => h > 28 || forestAt(x, z) > 0.6);
  place(10, 1, 90, (x, z, h) => h > 58 || pathDist(x, z) > 150);
  if (R() < 0.08) {
    const pick = Math.floor(R() * 4), c = PLACES[0], g = PLACES[2];
    if (pick === 0) out.push({ id: out.length, x: c.x, z: c.z, y: heightAt(c.x, c.z), v: 50 });
    else if (pick === 1) out.push({ id: out.length, x: g.x + (R() - 0.5) * 6, z: g.z + (R() - 0.5) * 6, y: heightAt(g.x, g.z), v: 50 });
    else place(50, 1, 40, (x, z, h) => (pick === 2 ? h > 96 : h > 40 && Math.hypot(x, z) > 640));
  }
  // Skorna ute i områdena: sex i varje, fyra värda 1, en värd 3 och en värd 5. De dyrare ligger längre från vägarna.
  // De kommer sist, så att mittens skor har samma nummer och plats som förut. Klyftgrottan har alltid en sko värd 10.
  { const Q = rng(day * 104729 + 31); for (const k of ['kust', 'fjall', 'skog', 'hed']) { const L = SPOTS[k].map((p, i) => ({ p, i, r: Q() })), near = L.filter(q => q.i < 34).sort((a, b) => a.r - b.r), far = L.filter(q => q.i >= 34).sort((a, b) => a.r - b.r);
      [...near.slice(0, 4).map(q => [q, 1]), [near[4], 3], [far[0], 5]].forEach(([q, v]) => out.push({ id: out.length, x: q.p[0], z: q.p[1], y: heightAt(q.p[0], q.p[1]), v })); }
    const c = caveById('klyft').end; out.push({ id: out.length, x: c.x + 2, z: c.z + 1, y: c.y, v: 10, deep: true }); }
  return out;
}

// ---------- Det som syns ----------
const MOB = (g, m, p) => { const o = new THREE.Mesh(g, m); if (p) p.add(o); return o; };

function paintGround(W) {
  if (typeof document === 'undefined') return null;
  const N = 512, base = document.createElement('canvas');
  base.width = base.height = N;
  const bx = base.getContext('2d'), img = bx.createImageData(N, N), d = img.data;
  // Höjderna räknas ut en gång, så att sänkor och branter kan läsas av grannarna.
  const H = new Float32Array(N * N), at = (ix, iy) => H[clamp(iy, 0, N - 1) * N + clamp(ix, 0, N - 1)];
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) H[py * N + px] = terrainAt((px / N - 0.5) * SIZE, (py / N - 0.5) * SIZE);
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = (px / N - 0.5) * SIZE, z = (py / N - 0.5) * SIZE, h = H[py * N + px];
    const n = fbm(x * 0.02, z * 0.02, 3), f = smooth(0.46, 0.64, forestAt(x, z));
    let r = lerp(96, 132, n), g = lerp(138, 164, n), b = lerp(58, 74, n);
    r *= 1 - f * 0.28; g *= 1 - f * 0.2; b *= 1 - f * 0.25;
    // Fläckar: torrare och gulare gräs här, frodigare där, mörkare i sänkor och ljusare på krön, jord i branter.
    const n2 = fbm(x * 0.006 + 31, z * 0.006 + 7, 2), dry = smooth(0.52, 0.72, n2), lush = smooth(0.48, 0.3, n2);
    r += 26 * dry - 12 * lush; g += 8 * dry - 4 * lush; b -= 8 * dry + 6 * lush;
    const hol = clamp(((at(px + 4, py) + at(px - 4, py) + at(px, py + 4) + at(px, py - 4)) / 4 - h) * 0.3, -1, 1), dip = Math.max(hol, 0), top = Math.max(-hol, 0);
    r *= 1 - 0.3 * dip + 0.1 * top; g *= 1 - 0.16 * dip + 0.06 * top; b *= 1 - 0.26 * dip;
    const steep = smooth(2.4, 5.5, Math.abs(at(px + 1, py) - h) + Math.abs(at(px, py + 1) - h));
    r = lerp(r, 124, steep * 0.55); g = lerp(g, 112, steep * 0.55); b = lerp(b, 84, steep * 0.55);
    const md = smooth(Z.meadow.r, Z.meadow.r * 0.5, Math.hypot(x - Z.meadow.x, z - Z.meadow.z));
    r += 16 * md; g += 12 * md;
    if (f < 0.4) { const bl = bloomAt(x, z); if (bl) { const c = HUES[bl.hue], t = bl.k * 0.13; r = lerp(r, c[0], t); g = lerp(g, c[1], t); b = lerp(b, c[2], t); r = Math.min(r, g * 0.88); } }
    const rv = riverAt(x, z);
    if (rv && rv.d < 7) { const k = smooth(7, 3, rv.d); r = lerp(r, 150, k); g = lerp(g, 140, k); b = lerp(b, 110, k); }
    const edgeK = smooth(EDGE - 15, EDGE + 55, Math.hypot(x, z));   // världens kant är skogsklädda åsar, inte kala berg
    r = lerp(r, 34 + n * 26, edgeK * 0.9); g = lerp(g, 62 + n * 30, edgeK * 0.9); b = lerp(b, 42 + n * 16, edgeK * 0.9);
    const rock = smooth(52, 80, h + (n - 0.5) * 20) * (1 - edgeK);
    r = lerp(r, 150 + n * 30, rock); g = lerp(g, 152 + n * 28, rock); b = lerp(b, 158 + n * 26, rock);
    const snow = smooth(86, 108, h + (n - 0.5) * 16) * (1 - edgeK);
    r = lerp(r, 236, snow); g = lerp(g, 238, snow); b = lerp(b, 240, snow);
    const sh = smooth(1.3, 0.5, h), deep = smooth(0, -3, h);
    r = lerp(r, 214, sh); g = lerp(g, 194, sh); b = lerp(b, 142, sh);
    r = lerp(r, 70, deep); g = lerp(g, 96, deep); b = lerp(b, 92, deep);
    { const bk = biomeAt(x, z).k; if (bk > 0) { const bc = biomeColor(x, z, h, steep); r = lerp(r, bc[0], bk); g = lerp(g, bc[1], bk); b = lerp(b, bc[2], bk); } }
    const i = (py * N + px) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  bx.putImageData(img, 0, 0);
  const cv = document.createElement('canvas');
  cv.width = cv.height = W;
  const c = cv.getContext('2d'), X = v => (v / SIZE + 0.5) * W, S = v => (v / SIZE) * W;
  c.imageSmoothingQuality = 'high';
  c.drawImage(base, 0, 0, W, W);
  c.lineJoin = c.lineCap = 'round';
  // Under varje träd: mörkare, skuggad mark med lite förna.
  for (const t of TREES) { const rr = S(5.2 * t.s), gx = X(t.x), gz = X(t.z), gr = c.createRadialGradient(gx, gz, 0, gx, gz, rr);
    gr.addColorStop(0, 'rgba(38,44,22,0.5)'); gr.addColorStop(0.55, 'rgba(44,54,26,0.26)'); gr.addColorStop(1, 'rgba(44,54,26,0)'); c.fillStyle = gr; c.fillRect(gx - rr, gz - rr, rr * 2, rr * 2); }
  // Slitet gräs där det trampas: vid grindar, runt hinder, utanför stalldörren och i ett spår längs ridbanans staket.
  const worn = (x, z, rad, a = 0.55) => { const gx = X(x), gz = X(z), rr = S(rad), gr = c.createRadialGradient(gx, gz, rr * 0.15, gx, gz, rr);
    gr.addColorStop(0, `rgba(132,104,68,${a})`); gr.addColorStop(1, 'rgba(132,104,68,0)'); c.fillStyle = gr; c.fillRect(gx - rr, gz - rr, rr * 2, rr * 2); };
  for (const f of FENCES.slice(0, 3)) { const a = f.pts[0], e = f.pts[f.pts.length - 1]; worn((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, 11, 0.6); }
  for (const j of JUMPS) if (j.kind !== 'arena') { worn(j.x + j.nx * 3, j.z + j.nz * 3, 4.5, 0.5); worn(j.x - j.nx * 3, j.z - j.nz * 3, 4.5, 0.5); }
  worn(20, -25, 13, 0.65); worn(Z.feed.x, Z.feed.z, 7, 0.5);
  { const WR = rng(31); for (let i = 0; i < 26; i++) worn(P.x + (WR() - 0.5) * P.hw * 1.8, P.z + (WR() - 0.5) * P.hd * 1.8, 2.5 + WR() * 4, 0.28); }
  c.strokeStyle = 'rgba(150,128,88,0.16)'; c.lineWidth = S(12); for (const p of PATHS) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), X(q[1])) : c.moveTo(X(q[0]), X(q[1])))); c.stroke(); }
  for (const [wd, col] of [[7, 'rgba(120,104,70,0.35)'], [4.4, '#927651']]) {
    c.strokeStyle = col; c.lineWidth = S(wd);
    for (const p of PATHS) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), X(q[1])) : c.moveTo(X(q[0]), X(q[1])))); c.stroke(); }
  }
  { const H = Z.home; c.fillStyle = '#b3a383'; c.beginPath(); c.arc(X(H.x), X(H.z + 4), S(13.5), 0, 7); c.fill(); c.fillRect(X(H.x - 17.5), X(H.z - 31), S(35), S(14)); c.fillRect(X(H.x - 3.5), X(H.z + 12), S(7), S(H.hd - 9)); }
  let g = c.createRadialGradient(X(0), X(0), S(8), X(0), X(0), S(26));
  g.addColorStop(0, '#927651'); g.addColorStop(1, 'rgba(146,118,81,0)');
  c.fillStyle = g; c.beginPath(); c.arc(X(0), X(0), S(26), 0, 7); c.fill();
  c.fillStyle = 'rgba(120,170,70,0.28)';
  c.fillRect(X(P.x - P.hw), X(P.z - P.hd), S(P.hw * 2), S(P.hd * 2));
  c.fillStyle = '#d8c290';
  c.fillRect(X(A.x - A.hw), X(A.z - A.hd), S(A.hw * 2), S(A.hd * 2));
  c.strokeStyle = 'rgba(176,150,104,0.55)'; c.lineWidth = S(2.6); c.strokeRect(X(A.x - A.hw + 3), X(A.z - A.hd + 3), S(A.hw * 2 - 6), S(A.hd * 2 - 6));
  c.strokeStyle = '#d2bb88'; c.lineWidth = S(T.w); c.lineCap = 'butt';
  c.beginPath();
  c.moveTo(X(T.x - T.half), X(T.z - T.r)); c.lineTo(X(T.x + T.half), X(T.z - T.r));
  c.arc(X(T.x + T.half), X(T.z), S(T.r), -Math.PI / 2, Math.PI / 2);
  c.lineTo(X(T.x - T.half), X(T.z + T.r));
  c.arc(X(T.x - T.half), X(T.z), S(T.r), Math.PI / 2, Math.PI * 1.5);
  c.closePath(); c.stroke();
  c.strokeStyle = '#f4efe2'; c.lineWidth = S(0.5);
  c.beginPath(); c.moveTo(X(T.x + 30), X(T.z - RO)); c.lineTo(X(T.x + 30), X(T.z - RI)); c.stroke();
  // Mjuka mörka fläckar under träd och intill hus. De får sakerna att stå i marken i stället för att sväva,
  // och de kostar ingenting att rita eftersom de är målade i marken. Gräset hämtar sin färg härifrån och mörknar med.
  { const tr = Math.max(S(4.4), 2.2);
    for (const t of TREES.concat(EDGE_TREES)) { const x = X(t.x), y = X(t.z), r = tr * (0.8 + 0.4 * (t.s || 1)), g2 = c.createRadialGradient(x, y, 0, x, y, r); g2.addColorStop(0, 'rgba(18,32,12,0.52)'); g2.addColorStop(0.5, 'rgba(18,32,12,0.24)'); g2.addColorStop(1, 'rgba(22,38,16,0)'); c.fillStyle = g2; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.save(); c.shadowColor = 'rgba(18,28,12,0.6)'; c.shadowBlur = Math.max(3, S(4.5)); c.fillStyle = 'rgba(18,28,12,0.5)';
    c.fillRect(X(Z.barn.x - Z.barn.hw), X(Z.barn.z - Z.barn.hd), S(Z.barn.hw * 2), S(Z.barn.hd * 2));
    for (const b of CABINS) c.fillRect(X(b.x - b.hw), X(b.z - b.hd), S(b.hw * 2), S(b.hd * 2));
    c.beginPath(); c.arc(X(Z.mill.x), X(Z.mill.z), S(3), 0, 7); c.fill(); c.restore(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
// Markens närbild: tre mönster i samma bild. Rött = grässtrån, grönt = grus och småsten, blått = mjuka fläckar.
function detailTexture() {
  if (typeof document === 'undefined') return null;
  const N = 512, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d'), R = rng(77), per = (x, y, f) => { const u = (x / N) * f, v = (y / N) * f, a = noise(u, v), b2 = noise(u - f, v), c2 = noise(u, v - f), d = noise(u - f, v - f), wx = x / N, wy = y / N; return (a * (1 - wx) + b2 * wx) * (1 - wy) + (c2 * (1 - wx) + d * wx) * wy; };
  // Blått och grundton
  const img = c.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, v = 0.5 + (per(x, y, 9) - 0.5) * 0.9 + (per(x, y, 31) - 0.5) * 0.5;
    img.data[i * 4] = 96; img.data[i * 4 + 1] = clamp(0.42 + (per(x, y, 60) - 0.5) * 0.5 + (R() - 0.5) * 0.25, 0, 1) * 255; img.data[i * 4 + 2] = clamp(v, 0, 1) * 255; img.data[i * 4 + 3] = 255; }
  c.putImageData(img, 0, 0);
  // Grässtrån: tusentals korta streck i olika ljushet, ritade så att bilden går att lägga sida vid sida.
  c.globalCompositeOperation = 'lighter';
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 5200; i++) { const x = R() * N, y = R() * N, len = 5 + R() * 11, a = -Math.PI / 2 + (R() - 0.5) * 1.3, v = pass ? 40 + R() * 100 : 0;
    c.strokeStyle = pass ? `rgba(${v | 0},0,0,0.85)` : 'rgba(0,0,0,1)'; c.globalCompositeOperation = pass ? 'lighter' : 'multiply'; if (!pass) c.strokeStyle = `rgba(${150 + R() * 105 | 0},255,255,1)`;
    c.lineWidth = 0.8 + R() * 1.3;
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); c.stroke(); } }
  // Småsten i den gröna kanalen
  for (let i = 0; i < 2600; i++) { const x = R() * N, y = R() * N, r = 0.8 + R() * R() * 4, up = R() > 0.45; c.globalCompositeOperation = up ? 'lighter' : 'multiply'; c.fillStyle = up ? `rgba(0,${30 + R() * 90 | 0},0,1)` : `rgba(255,${120 + R() * 90 | 0},255,1)`;
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { c.beginPath(); c.ellipse(x + ox, y + oy, r, r * (0.6 + R() * 0.4), R() * 3, 0, 6.3); c.fill(); } }
  c.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function buildTerrain(q) {
  const G = 320, n = G + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / G - 0.5) * SIZE, z = (j / G - 0.5) * SIZE, k = j * n + i;
    pos[k * 3] = x; pos[k * 3 + 1] = terrainAt(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = i / G; uv[k * 2 + 1] = 1 - j / G;
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { if (isFine((i + 0.5) / G * SIZE - SIZE / 2, (j + 0.5) / G * SIZE - SIZE / 2)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals(); seamNormals(geo, SIZE / G);
  const map = paintGround(q.tex || 2048), det = detailTexture(); GROUND.map = map; GROUND.det = det; CLOUD.det.value = det; CLOUD.t = WIND;
  const mat = new THREE.MeshLambertMaterial(map ? { map } : { color: '#6f9a46' });
  if (map && det) {
    mat.onBeforeCompile = s => {
      s.uniforms.uDet = { value: det }; s.uniforms.uCl = WIND;
      // Snön: den ligger i fjällen ovanför byn när det har snöat. Samma formel finns i snowMask i life.js.
      s.uniforms.uSnow = SNOW; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnw = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <alphatest_fragment>', `if ( uSnow > 0.004 && vSnw.z < -800.0 ) { float sr = length( vSnw.xz ), sm = max( smoothstep( 1430.0, 1560.0, -vSnw.z ), smoothstep( 36.0, 58.0, vSnw.y ) ) * smoothstep( 0.55, 0.8, -vSnw.z / sr ) * smoothstep( 830.0, 980.0, sr );
  float sn = texture2D( uDet, vMapUv * 61.0 ).b * 0.6 + texture2D( uDet, vMapUv * 9.0 ).b * 0.4, sk = smoothstep( 0.0, 0.35, sm * uSnow * 1.35 - sn * 0.6 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.47, 0.53, 0.63 ) * ( 0.84 + 0.3 * sn ), sk * 0.95 ); }
#include <alphatest_fragment>`)
        .replace('void main() {', 'uniform sampler2D uDet; uniform float uCl, uSnow; varying vec3 vSnw; vec3 gBump;\nvoid main() {')
        .replace('#include <map_fragment>', `#include <map_fragment>
 // Vad är det för mark här? Grönt är gräs, resten är jord, grus och sand. Varje sort får sitt eget mönster och sin egen relief.
 float grassy = smoothstep(0.015, 0.09, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) * 0.96);
 vec2 dU = vMapUv * 760.0, dU2 = vMapUv * 173.0;
 vec3 d1 = texture2D( uDet, dU ).rgb, d2 = texture2D( uDet, dU2 ).rgb; float big = texture2D( uDet, vMapUv * 37.0 ).b;
 float hG = d1.r * 0.65 + d2.r * 0.35, hS = d1.g * 0.6 + d2.g * 0.4, hgt = mix(hS, hG, grassy);
${LITE ? ' gBump = vec3(0.0);   // på svagare enheter hoppas reliefen över, den kostar flera uppslag per bildpunkt' : ` float e = 1.0 / 512.0;
 vec3 dx1 = texture2D( uDet, dU + vec2(e, 0.0) ).rgb, dz1 = texture2D( uDet, dU + vec2(0.0, e) ).rgb;
 float hx = mix(dx1.g, dx1.r, grassy) - mix(d1.g, d1.r, grassy), hz = mix(dz1.g, dz1.r, grassy) - mix(d1.g, d1.r, grassy);
 float nearK = smoothstep(120.0, 12.0, vViewPosition.z > 0.0 ? vViewPosition.z : -vViewPosition.z);
 gBump = vec3(-hx, 0.0, hz) * mix(2.2, 3.4, grassy) * nearK;`}
 float gDist = length(vViewPosition), carpet = grassy * smoothstep(34.0, 82.0, gDist);
 float blades = texture2D( uDet, vMapUv * vec2(2100.0, 640.0) ).r * 0.6 + texture2D( uDet, vMapUv * vec2(520.0, 1400.0) ).r * 0.4, graze = 1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal)));
 float gust = smoothstep(0.35, 1.0, sin(dot(vSnw.xz, vec2(0.052, 0.031)) - uCl * 1.25 + 2.2 * sin(vSnw.z * 0.019 + uCl * 0.17)));   // samma vindvågor som drar genom gräset, så att de syns ända bort över fälten
 float nearTone = mix(0.72 + 0.62 * hS, 0.6 + 0.9 * hG, grassy), farTone = (1.06 + 0.3 * (blades - 0.5) * smoothstep(260.0, 60.0, gDist)) * (1.0 + 0.2 * graze) * (1.0 + 0.15 * gust * smoothstep(420.0, 120.0, gDist));   // ljusare och jämnare, som strån sedda från sidan
 diffuseColor.rgb *= mix(nearTone, farTone, carpet) * (0.86 + 0.28 * big);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.03, 0.84), carpet * 0.5);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.04, 0.72), grassy * smoothstep(0.55, 0.8, texture2D( uDet, vMapUv * 91.0 ).b) * 0.5);   // gulnade fläckar i gräset
 float cs = smoothstep(0.44, 0.6, texture2D( uDet, vMapUv * 0.31 + uCl * vec2(0.0016, 0.0006) ).b * 0.6 + texture2D( uDet, vMapUv * 0.12 - uCl * vec2(0.0004, 0.0009) ).b * 0.4); diffuseColor.rgb *= mix(vec3(1.05, 1.04, 1.0), vec3(0.6, 0.65, 0.76), cs);   // molnskuggor som driver över marken`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gBump, 0.0)).xyz);');
    };
  }
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}
// Marken utanför mitten: ett grövre rutnät med hål där den fina marken ligger, och en egen färgbild över hela världen.
// Den använder samma shader som den fina marken, så att gräsmönster, molnskuggor och dis ser likadana ut över skarven.
// Där den grova marken möter den fina räknas ljuset ur markens verkliga lutning, annars syns skarven som kantiga fält.
function seamNormals(geo, st) {
  const p = geo.attributes.position, n = geo.attributes.normal, H = SIZE / 2;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); if (x * x + z * z < 672400 || Math.max(Math.abs(x), Math.abs(z)) > OUT / 2 - 30) continue; let near = Math.abs(Math.abs(x) - H) < 1 || Math.abs(Math.abs(z) - H) < 1; for (let a = -1; a < 2 && !near; a += 2) for (let b = -1; b < 2; b += 2) if (isFine(x + a * st * 0.5, z + b * st * 0.5)) { near = true; break; } if (!near) continue;
    const gx = (terrainAt(x + 3.125, z) - terrainAt(x - 3.125, z)) / 6.25, gz = (terrainAt(x, z + 3.125) - terrainAt(x, z - 3.125)) / 6.25, l = Math.hypot(gx, 1, gz); n.setXYZ(k, -gx / l, 1 / l, -gz / l); }
}
function buildOuter(inner, q) {
  const N = OUT / OCELL, n = N + 1, H = SIZE / 2, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * OCELL - OUT / 2, z = j * OCELL - OUT / 2, k = j * n + i; pos[k * 3] = x; pos[k * 3 + 1] = OH[k]; pos[k * 3 + 2] = z; uv[k * 2] = x / SIZE + 0.5; uv[k * 2 + 1] = 0.5 - z / SIZE; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = i * OCELL - OUT / 2, z0 = j * OCELL - OUT / 2; if (x0 >= -H && x0 + OCELL <= H && z0 >= -H && z0 + OCELL <= H) continue; if (isFine(x0 + 1, z0 + 1)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); seamNormals(geo, OCELL);
  let map = null;
  if (typeof document !== 'undefined') { const M = q.lite ? 448 : 768, cv = document.createElement('canvas'); cv.width = cv.height = M; const c = cv.getContext('2d'), img = c.createImageData(M, M), d = img.data;
    for (let py = 0; py < M; py++) for (let px = 0; px < M; px++) { const x = ((px + 0.5) / M - 0.5) * OUT, z = ((py + 0.5) / M - 0.5) * OUT, o = (py * M + px) * 4; if (Math.abs(x) < H - 30 && Math.abs(z) < H - 30) { d[o + 3] = 255; continue; }
      const h = coarseAt(x, z), st = smooth(0.22, 0.6, (Math.abs(coarseAt(x + 14, z) - h) + Math.abs(coarseAt(x, z + 14) - h)) / 14), col = biomeColor(x, z, h, st); d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255; }
    c.putImageData(img, 0, 0); map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  const im = inner.material, mat = im.clone(); mat.map = map; if (!map) mat.color.set('#6f9a46');
  mat.onBeforeCompile = (s, r) => { if (im.onBeforeCompile) im.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP\n diffuseColor *= texture2D( map, ( vMapUv - 0.5 ) * ${(SIZE / OUT).toFixed(6)} + 0.5 );\n#endif`); };
  mat.customProgramCacheKey = () => 'outer-ground';
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
// Marken runt en grottas öppning: trianglarna där delas i små bitar, och bara de bitar som skymmer själva gången tas bort.
function cutPatch(cut, pos, nor, uv, ti, mat) {
  const P = [], Q = [], U = [], C = [], n = 14, put = (A, src, sz, t, w) => { for (let k = 0; k < sz; k++) A.push(src[t[0] * sz + k] * w[0] + src[t[1] * sz + k] * w[1] + src[t[2] * sz + k] * w[2]); };
  for (const t of cut) for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) for (const up of [0, 1]) { if (up && i + j > n - 2) continue;
    const w = (up ? [[i + 1, j], [i, j + 1], [i + 1, j + 1]] : [[i, j], [i, j + 1], [i + 1, j]]).map(([a, b]) => { const u = a / n, v = b / n; return [1 - u - v, v, u]; }), at = k => w.reduce((s, q) => s + pos[t[0] * 3 + k] * q[0] + pos[t[1] * 3 + k] * q[1] + pos[t[2] * 3 + k] * q[2], 0) / 3;
    if (caveGap(at(0), at(1), at(2))) continue; for (const q of w) { put(P, pos, 3, t, q); put(Q, nor, 3, t, q); put(U, uv, 2, t, q); put(C, ti, 4, t, q); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(C, 4)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.keep = true; return m;
}
// Den finare marken, i bitar om 200 meter så att bara det som syns ritas. Den har samma material som marken runt om, plus en egen färg per punkt.
function buildFine(scene, inner, outer, lodDist) {
  const tint = (im, key) => { const m = im.clone(); m.map = im.map; m.onBeforeCompile = (s, r) => { im.onBeforeCompile(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec4 vTint; varying float vBr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vBr = ( 1.0 - smoothstep( 0.45, 0.85, normal.y ) ) * aTint.a;'); s.uniforms.uNatt = NIGHT;;
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec4 vTint; varying float vBr; uniform float uNatt;\nvoid main() {').replace(/(#include <map_fragment>|#ifdef USE_MAP\n diffuseColor \*=[^\n]*\n#endif)/, '$1\n diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a);\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.42, 0.33, 0.2) * vBr * (1.0 - uNatt);'); }; m.customProgramCacheKey = () => 'fine-' + key; return m; };
  const mats2 = [tint(inner.material, 'in'), tint(outer.material, 'out')], groups = new Map(), H = SIZE / 2, col = new THREE.Color();
  for (const T of TILES.values()) { const io = Math.max(Math.abs(T.x0 + 12), Math.abs(T.z0 + 12)) < H ? 0 : 1, k = io + ',' + Math.floor(T.x0 / 200) + ',' + Math.floor(T.z0 / 200); if (!groups.has(k)) groups.set(k, { io, L: [] }); groups.get(k).L.push(T); }
  // Färgen tonas ut mot den grova marken, som redan har den i sin bild. Annars syns rutornas kanter som skarpa fält.
  const has = (T, i, j) => isFine(T.x0 + OCELL * (0.5 + i), T.z0 + OCELL * (0.5 + j)), rim = (T, a, b) => { let m = 1; for (const [i, j, d] of [[-1, 0, a], [1, 0, FS - a], [0, -1, b], [0, 1, FS - b], [-1, -1, Math.hypot(a, b)], [1, -1, Math.hypot(FS - a, b)], [-1, 1, Math.hypot(a, FS - b)], [1, 1, Math.hypot(FS - a, FS - b)]]) if (d < 6 && !has(T, i, j)) m = Math.min(m, smooth(0, 6, d)); return m; };
  const st = OCELL / FS, chunks = [];
  for (const { io, L } of groups.values()) { const idx2 = [], nv = L.length * FN * FN, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ti = new Float32Array(nv * 4), idx = [], cut = []; let k = 0;
    for (const T of L) { const b0 = k; for (let b = 0; b < FN; b++) for (let a = 0; a < FN; a++, k++) { const x = T.x0 + a * st, z = T.z0 + b * st, h = T.h[b * FN + a]; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; uv[k * 2] = x / SIZE + 0.5; uv[k * 2 + 1] = 0.5 - z / SIZE;
        const gx = (terrainAt(x + st, z) - terrainAt(x - st, z)) / (2 * st), gz = (terrainAt(x, z + st) - terrainAt(x, z - st)) / (2 * st), l = Math.hypot(gx, 1, gz); nor[k * 3] = -gx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -gz / l;
        const c = landPaint(x, z, h, Math.hypot(gx, gz)); if (c) { col.setRGB(clamp(c[0], 0, 255) / 255, clamp(c[1], 0, 255) / 255, clamp(c[2], 0, 255) / 255, THREE.SRGBColorSpace); c[3] *= rim(T, a, b); ti[k * 4] = col.r; ti[k * 4 + 1] = col.g; ti[k * 4 + 2] = col.b; ti[k * 4 + 3] = c[3]; } }
      for (let b = 0; b < FS; b++) for (let a = 0; a < FS; a++) { const q = b0 + b * FN + a, hx = T.x0 + a * st, hz = T.z0 + b * st; if (!caveHole(hx + st / 3, hz + st / 3)) idx.push(q, q + FN, q + 1); else cut.push([q, q + FN, q + 1]); if (!caveHole(hx + st * 2 / 3, hz + st * 2 / 3)) idx.push(q + 1, q + FN, q + FN + 1); else cut.push([q + 1, q + FN, q + FN + 1]); if (!(a & 1) && !(b & 1)) idx2.push(q, q + 2 * FN, q + 2, q + 2, q + 2 * FN, q + 2 * FN + 2); } }
    if (cut.length) scene.add(cutPatch(cut, pos, nor, uv, ti, mats2[io]));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aTint', new THREE.BufferAttribute(ti, 4)); geo.setIndex(idx); geo.computeBoundingSphere();
    // Långt bort räcker varannan punkt, alltså en fjärdedel av trianglarna. Kanten vid vattenfallet behåller sin form, annars skymmer berget fallet.
    const far = new THREE.BufferGeometry(); for (const k in geo.attributes) far.setAttribute(k, geo.attributes[k]); far.setIndex(idx2); far.boundingSphere = geo.boundingSphere;
    const m = new THREE.Mesh(geo, mats2[io]); m.receiveShadow = true; m.userData.keep = true; scene.add(m); chunks.push({ m, geo, far, c: geo.boundingSphere.center, keep: L.some(T => Math.hypot(T.x0 + 250, T.z0 + 1836) < 40) }); }
  return (x, z) => { for (const c of chunks) { const g = !c.keep && Math.hypot(c.c.x - x, c.c.z - z) > lodDist ? c.far : c.geo; if (c.m.geometry !== g) c.m.geometry = g; } };
}
function buildTrees(scene, max) {
  const list = TREES.slice(0, max), pines = list.filter(t => t.pine), leafy = list.filter(t => !t.pine);
  const prof = [[0, 7.6], [0.95, 5.7], [0.45, 5.7], [1.4, 3.9], [0.62, 3.9], [1.85, 1.9], [0, 1.9]].map(p => new THREE.Vector2(p[0], p[1]));
  const pineGeo = new THREE.LatheGeometry(prof, 7);
  const leafGeo = new THREE.IcosahedronGeometry(1.9, 1);
  { const p = leafGeo.attributes.position, R = rng(5);
    for (let i = 0; i < p.count; i++) { const k = 0.85 + R() * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 1.1 + 4.3, p.getZ(i) * k); }
    leafGeo.computeVertexNormals(); }
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.27, 3.2, 6);
  trunkGeo.translate(0, 1.5, 0);
  const mk = (geo, arr, mat) => {
    const im = new THREE.InstancedMesh(geo, mat, arr.length), o = new THREE.Object3D(), col = new THREE.Color(), R = rng(arr.length + 3);
    arr.forEach((t, i) => {
      o.position.set(t.x, t.h - 0.25, t.z); o.rotation.y = t.rot; o.scale.set(t.s, t.s * (0.9 + R() * 0.3), t.s); o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      const k = R();
      if (mat.userData.kind === 'pine') col.setRGB(0.16 + k * 0.06, 0.36 + k * 0.1, 0.2 + k * 0.06, THREE.SRGBColorSpace);
      else if (mat.userData.kind === 'leaf') col.setRGB(0.36 + k * 0.16, 0.56 + k * 0.12, 0.2 + k * 0.08, THREE.SRGBColorSpace);
      else col.set(t.pine ? '#4a3524' : '#cfc8b8');
      im.setColorAt(i, col);
    });
    im.castShadow = !LITE; im.receiveShadow = false;
    scene.add(im); return im;
  };
  const pm = new THREE.MeshLambertMaterial({ flatShading: true }); pm.userData.kind = 'pine';
  const lm = new THREE.MeshLambertMaterial({ flatShading: true }); lm.userData.kind = 'leaf';
  const tm = new THREE.MeshLambertMaterial(); tm.userData.kind = 'trunk';
  mk(pineGeo, pines, pm);
  { const ep = EDGE_TREES.filter(t => t.pine).map(t => ({ ...t, s: t.s * 1.5 })); const a = mk(pineGeo, ep, pm), b = mk(trunkGeo, ep, tm); a.frustumCulled = false; b.frustumCulled = false; }
  const leafMesh = mk(leafGeo, leafy, lm), trunkMesh = mk(trunkGeo, list, tm);
  return { leafMesh, trunkMesh, list, leafy };
}
// Riktiga modeller (träd, buskar och blommor, fria modeller av Quaternius). De läses in efter start och
// ersätter de enkla träden. Allt delas upp i rutor så att bara det som syns ritas.
const TEXMAP = { 'BirchTree_Leaves.png': 'birch_leaves.png', 'BirchTree_Bark.jpg': 'birch_bark.jpg', 'MapleTree_Leaves.png': 'maple_leaves.png', 'MapleTree_Bark.jpg': 'maple_bark.jpg' };
async function loadModels(scene, base, chunks, q) {
  if (typeof document === 'undefined' || typeof fetch === 'undefined') return;
  const TYPES = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }, SIZE_OF = { SCALAR: 1, VEC2: 2, VEC3: 3 }, loader = new THREE.TextureLoader(), texs = {};
  const tex = u => texs[u] || (texs[u] = (() => { const t = loader.load('assets/' + u); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
  async function model(name) {
    const g = await (await fetch('assets/' + name + '.gltf')).json(), bin = await (await fetch('assets/' + g.buffers[0].uri)).arrayBuffer();
    const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.slice(o, o + a.count * SIZE_OF[a.type] * T.BYTES_PER_ELEMENT)); };
    return g.meshes[0].primitives.map(p => {
      const geo = new THREE.BufferGeometry(), m = g.materials[p.material], ti = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture, uri = g.images[g.textures[ti.index].source].uri, file = TEXMAP[uri] || uri, bark = /Bark|Rock/.test(uri);
      geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
      geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
      const t = tex(file), mat = bark ? new THREE.MeshLambertMaterial({ map: t }) : new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
      // Vind: löv och buskar vajar, mer ju högre upp de sitter.
      if (!bark) mat.onBeforeCompile = s => { s.uniforms.uWind = WIND; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float wph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;\n#else\n float wph = 0.0;\n#endif\n float wk = max(0.0, position.y) * 0.035; transformed.x += sin(uWind * 1.5 + wph + position.y * 0.7) * wk; transformed.z += cos(uWind * 1.1 + wph * 1.3 + position.x) * wk * 0.7;'); };
      if (!bark) backlit(mat, 1);
      return { geo, mat, tint: !bark && !!TEXMAP[uri], depth: bark ? null : new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 }) };
    });
  }
  const o = new THREE.Object3D(), col = new THREE.Color(), R = rng(606);
  // Enklare varianter av ett träd, för träd som står längre bort. Lövverket består av små ytor: en del av dem behålls
  // och görs större, så att kronan ser lika fyllig ut på håll. Av stammen behålls bara själva stammen, inte grenarna.
  function simpler(p, every, grow) {
    const g = p.geo, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index.array, P = [], N = [], U = [], bark = !p.depth;
    let rMax = 0, yMax = 0; for (let i = 0; i < pos.count; i++) { rMax = Math.max(rMax, Math.hypot(pos.getX(i), pos.getZ(i))); yMax = Math.max(yMax, pos.getY(i)); }
    const put = (i, cx, cy, cz, k) => { P.push(cx + (pos.getX(i) - cx) * k, cy + (pos.getY(i) - cy) * k, cz + (pos.getZ(i) - cz) * k); N.push(nor.getX(i), nor.getY(i), nor.getZ(i)); U.push(uv.getX(i), uv.getY(i)); };
    if (bark) { const lim = rMax * (every > 4 ? 0.16 : 0.26);
      for (let t = 0; t < idx.length; t += 3) { let ok = true; for (let k = 0; k < 3; k++) { const i = idx[t + k]; if (Math.hypot(pos.getX(i), pos.getZ(i)) > lim && pos.getY(i) > yMax * 0.22) ok = false; } if (ok) for (let k = 0; k < 3; k++) put(idx[t + k], 0, 0, 0, 1); } }
    else for (let t = 0, n = 0; t + 5 < idx.length; t += 6, n++) { if (n % every) continue; let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 6; k++) { const i = idx[t + k]; cx += pos.getX(i) / 6; cy += pos.getY(i) / 6; cz += pos.getZ(i) / 6; } for (let k = 0; k < 6; k++) put(idx[t + k], cx, cy, cz, grow); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    return { ...p, geo: ng };
  }
  // Ställer ut en modell på många platser. far = hur långt bort den ritas. lod = avstånd där enklare varianter tar över (bara träd).
  // Långt bort ritas ett träd som en bild av sig självt på två korsade skivor: åtta trianglar i stället för flera hundra.
  // Bilden tas en gång när spelet startar, av just den trädmodellen, så att formen stämmer.
  function impostor(prims) {
    const rn = q.renderer; if (!rn) return null;
    try {
      const box = new THREE.Box3(); for (const p of prims) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
      const r = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.02, y0 = box.min.y, y1 = box.max.y * 1.01, rt = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#7d8f6a', Math.PI)); for (const p of prims) { const m = new THREE.InstancedMesh(p.geo, p.mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); if (p.tint) m.setColorAt(0, new THREE.Color(1, 1, 1)); m.frustumCulled = false; sc.add(m); }   // ritas på samma sätt som i världen, så att lövens material beter sig likadant
      const cam = new THREE.OrthographicCamera(-r, r, y1, y0, 0.1, r * 4 + 20); cam.position.set(0, 0, r * 2 + 8); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      // Bilden kan tas först när trädets egna bilder (bark och löv) har lästs in. Till dess prövas det igen varje bildruta.
      const shoot = () => { for (const p of prims) { const im = p.mat.map && p.mat.map.image; if (!im || (im.complete === false) || !(im.width > 0)) return false; }
        const pt = rn.getRenderTarget(), pc = rn.getClearColor(new THREE.Color()), pa = rn.getClearAlpha(), sh = rn.shadowMap.enabled; rn.shadowMap.enabled = false;
        rn.setRenderTarget(rt); rn.setClearColor(0x2c4a20, 0); rn.clear(); rn.render(sc, cam); rn.setRenderTarget(pt); rn.setClearColor(pc, pa); rn.shadowMap.enabled = sh; return true; };
      if (!shoot()) IMP_WAIT.push(shoot);
      const P = [], N = [], U = [], I = [];
      for (const a of [0, Math.PI / 2]) for (const flip of [1, -1]) { const cx = Math.cos(a) * r * flip, cz = Math.sin(a) * r * flip, b = P.length / 3;
        P.push(-cx, y0, -cz, cx, y0, cz, cx, y1, cz, -cx, y1, -cz); U.push(flip > 0 ? 0 : 1, 0, flip > 0 ? 1 : 0, 0, flip > 0 ? 1 : 0, 1, flip > 0 ? 0 : 1, 1); for (let k = 0; k < 4; k++) N.push(0, 1, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
      return [{ geo, mat: new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.38, color: new THREE.Color(q.impTone || 0.72, q.impTone || 0.72, q.impTone || 0.72) }), tint: true, imp: true }];
    } catch (e) { return null; }
  }
  function scatter(prims, items, far, lift, shadow, yellow, lod, cell) {
    if (!items.length) return;
    const cells = new Map(), CS = cell || (lod ? 64 : 200), levels = lod ? [prims, prims.simple || prims.map(p => simpler(p, 3, 1.7)), impostor(prims) || prims.map(p => simpler(p, 8, 2.7))] : [prims];
    const BAND = 14, hh = CS * 0.71, L = lod ? [Math.max(20, lod[0] - 16), lod[1] - 10] : null, cut = lod ? far + 150 - hh - 40 : far + 10;
    const fds = lod ? [new THREE.Vector4(0, L[0], BAND, BAND), new THREE.Vector4(L[0], L[1], BAND, BAND), new THREE.Vector4(L[1], cut, BAND, 40)] : [new THREE.Vector4(0, cut, 1, 34)];
    const lmats = levels.map((lv, li) => lv.map(p => ditherLod(p.mat, fds[li])));
    for (const t of items) { const key = Math.floor(t.x / CS) + ',' + Math.floor(t.z / CS); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(t); }
    for (const arr of cells.values()) {
      const light = arr.some(t => t.lt), sets = levels.map((lv, li) => lv.map((p, pi) => { const m = new THREE.InstancedMesh(p.geo, lmats[li][pi], arr.length); m.castShadow = shadow && !LITE && li === 0; if (p.depth) m.customDepthMaterial = p.depth; m.userData.tint = p.imp ? true : !!prims[pi % prims.length].tint; return m; })), ms = sets.flat();
      let cx = 0, cz = 0;
      arr.forEach((t, i) => {
        o.position.set(t.x, t.h + lift * t.s, t.z); o.rotation.y = t.rot; o.scale.setScalar(t.s); o.updateMatrix();
        const v = R(); if (prims.simple) col.setRGB(0.72 + v * 0.28, 0.78 + v * 0.22, 0.7 + v * 0.2); else if (yellow && v > 0.88) col.setRGB(0.86, 0.78, 0.3, THREE.SRGBColorSpace); else col.setRGB(0.3 + v * 0.2, 0.6 + v * 0.16, 0.22 + v * 0.1, THREE.SRGBColorSpace);
        ms.forEach(m => { m.setMatrixAt(i, o.matrix); if (m.userData.tint) m.setColorAt(i, col); else if (light) m.setColorAt(i, col.setScalar(t.lt || 1)); });
        cx += t.x / arr.length; cz += t.z / arr.length;
      });
      ms.forEach(m => { m.computeBoundingSphere(); scene.add(m); });
      chunks.push({ x: cx, z: cz, ms, far, sets: lod ? sets : null, lod: L, cs: CS, cur: -2, hh, band: BAND });
    }
  }
  try {
    const [birch, maple] = await Promise.all([model('birch'), model('maple')]), spruce = spruceModel(WIND);
    scatter(birch, base.list.filter((t, i) => i % 3 === 0).map(t => ({ ...t, s: t.s * 2.0, h: t.h - 0.15 })), q.treeDist, 0, true, true, q.lod || [150, 340]);
    scatter(maple, base.list.filter((t, i) => i % 3 !== 0).map(t => ({ ...t, s: t.s * 2.4, h: t.h - 0.15 })), q.treeDist, 0, true, false, q.lod || [150, 340]);
    { const el = EDGE_TREES.filter((t, i) => !t.pine && (!LITE || i % 2 === 0)), lod = q.lod || [150, 340];
      scatter(spruce, el.filter(t => t.sp).map(t => ({ ...t, s: t.s * 1.75, h: t.h - 0.3 })), 6000, 0, true, false, lod, 120);
      scatter(birch, el.filter((t, i) => !t.sp && i % 3 === 0).map(t => ({ ...t, s: t.s * 2.1, h: t.h - 0.15 })), 6000, 0, true, true, lod, 120);
      scatter(maple, el.filter((t, i) => !t.sp && i % 3 !== 0).map(t => ({ ...t, s: t.s * 2.5, h: t.h - 0.15 })), 6000, 0, true, false, lod, 120); }
    { const bt = BIOME_TREES.filter((t, i) => !LITE || i % 2 === 0), lod = q.lod || [150, 340], far = LITE ? 800 : 1700;
      scatter(spruce, bt.filter(t => t.sp).map(t => ({ ...t, s: t.s * 1.75, h: t.h - 0.3 })), far, 0, true, false, lod, 120);
      scatter(birch, bt.filter((t, i) => !t.sp && i % 4 === 0).map(t => ({ ...t, s: t.s * 2.1, h: t.h - 0.15 })), far, 0, true, true, lod, 120);
      scatter(maple, bt.filter((t, i) => !t.sp && i % 4 !== 0).map(t => ({ ...t, s: t.s * 2.5, h: t.h - 0.15 })), far, 0, true, false, lod, 120); }
    base.leafMesh.visible = false; base.trunkMesh.visible = false;
    const [bush, bushFl, flower] = await Promise.all([model('Bush'), model('Bush_Flowers'), model('Flower_1_Clump')]);
    scatter(bush, BUSHES.filter((b, i) => i % 3 !== 0), 300, 0.5, true, false);
    scatter(bushFl, BUSHES.filter((b, i) => i % 3 === 0), 300, 0.5, true, false);
    scatter(flower, FLOWERS, 150, 0, false, false);
    // Ängsblommor och bladväxter (ur ett fritt paket av khalifeh-modern): på Blomsterängen, i gläntor och bland ormbunkarna.
    try { const wf = await Promise.all([model('Wildflower_orange'), model('Wildflower_purple'), model('Wildflower_white'), model('Leafplant')]);
      for (let k = 0; k < 3; k++) scatter(wf[k], WILDFL.filter(t => t.k === k), 190, 0, false, false);
      scatter(wf[3], FERNS.filter((f, i) => i % 2 === 0).map(f => ({ ...f, s: f.s * 1.1 })), 150, 0, false, false);
    } catch (e) { /* blommorna är valfria */ }
    scatter(bush, FERNS.filter((f, i) => i % 2 === 1), 130, 0.42, false, false);
    const rocks = await Promise.all([model('Rock_1'), model('Rock_2'), model('Rock_3')]);
    rocks.forEach((r, k) => scatter(r, ROCKS.filter(t => t.k === k), 420, -0.12, true, false));
  } catch (e) { /* modellerna gick inte att läsa: de enkla träden står kvar */ }
}
function buildFences(scene) {
  const posts = [], rails = [];
  for (const f of FENCES) for (let i = 0; i < f.pts.length - 1; i++) {
    const [x1, z1] = f.pts[i], [x2, z2] = f.pts[i + 1], len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 3.2));
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const x = lerp(x1, x2, k / n), z = lerp(z1, z2, k / n), p = new THREE.Vector3(x, heightAt(x, z), z);
      posts.push({ p, h: f.h });
      if (prev) for (const fr of [0.92, 0.5]) rails.push([prev.clone().setY(prev.y + f.h * fr), p.clone().setY(p.y + f.h * fr)]);
      prev = p;
    }
  }
  const mat = new THREE.MeshLambertMaterial({ color: '#f3efe6' }), o = new THREE.Object3D();
  const pim = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 1, 0.13), mat, posts.length);
  const FR = rng(88), fc = new THREE.Color(), tone = () => { const v = 0.74 + FR() * 0.26, wm = FR() * 0.07; return fc.setRGB(v, v - wm * 0.5, v - wm * 1.6); };
  posts.forEach((q, i) => { o.position.set(q.p.x, q.p.y + q.h / 2, q.p.z); o.rotation.set((FR() - 0.5) * 0.07, FR() * 0.3, (FR() - 0.5) * 0.07); o.scale.set(1, q.h + 0.1 + FR() * 0.06, 1); o.updateMatrix(); pim.setMatrixAt(i, o.matrix); pim.setColorAt(i, tone()); });
  const rim = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.11, 1), mat, rails.length);
  rails.forEach(([a, b], i) => { o.position.copy(a).add(b).multiplyScalar(0.5); o.scale.set(1, 1, a.distanceTo(b)); o.lookAt(b); o.updateMatrix(); rim.setMatrixAt(i, o.matrix); rim.setColorAt(i, tone()); });
  pim.castShadow = rim.castShadow = !LITE;
  scene.add(pim, rim);
}
function numberSprite(n) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d');
  c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(48, 48, 44, 0, 7); c.fill();
  c.strokeStyle = '#3a2a1c'; c.lineWidth = 6; c.stroke();
  c.fillStyle = '#3a2a1c'; c.font = 'bold 58px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 48, 52);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }));
  s.scale.set(0.8, 0.8, 1);
  return s;
}
function buildJumps(scene) {
  const cols = ['#c93a2e', '#2f62b8', '#2f8a4a', '#e0a92b', '#8a3fb0', '#d9662b'];
  const white = new THREE.MeshLambertMaterial({ color: '#f7f3ea' }), logM = new THREE.MeshLambertMaterial({ color: '#6b4a2e' });
  const hedgeM = new THREE.MeshLambertMaterial({ color: '#2f6a34', flatShading: true }), stoneM = new THREE.MeshLambertMaterial({ color: '#8f8f8a', flatShading: true });
  const markers = [], fx = [], R = rng(21);
  for (const j of JUMPS) {
    if (j.home || j.wild) continue;
    const g = new THREE.Group(), y = heightAt(j.x, j.z);
    g.position.set(j.x, y, j.z); g.rotation.y = Math.atan2(j.nx, j.nz);
    if (j.kind === 'log') {
      const l = MOB(new THREE.CylinderGeometry(0.36, 0.4, j.hw * 2, 10), logM, g);
      l.rotation.z = Math.PI / 2; l.position.y = 0.34; l.castShadow = true;
      const l2 = MOB(new THREE.CylinderGeometry(0.2, 0.22, j.hw * 1.7, 8), logM, g);
      l2.rotation.z = Math.PI / 2; l2.position.set(0.1, 0.62, 0.05); l2.castShadow = true;
    } else if (j.kind === 'hedge') {
      for (let k = 0; k < 7; k++) {
        const b = MOB(new THREE.IcosahedronGeometry(0.5, 0), hedgeM, g);
        b.position.set(-j.hw + (j.hw * 2 * (k + 0.5)) / 7, j.h * 0.5, (R() - 0.5) * 0.1); b.scale.set(0.8, j.h * 1.05, 0.75); b.rotation.y = R() * 3; b.castShadow = true;
      }
      for (const s of [-1, 1]) { const p = MOB(new THREE.CylinderGeometry(0.09, 0.1, j.h + 0.3, 6), logM, g); p.position.set(s * (j.hw + 0.05), (j.h + 0.3) / 2, 0); }
    } else if (j.kind === 'wall') {
      for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) {
        const b = MOB(new THREE.BoxGeometry((j.hw * 2) / 6 - 0.04, j.h / 2 - 0.03, 0.55 + R() * 0.1), stoneM, g);
        b.position.set(-j.hw + (j.hw * 2 * (k + 0.5 + (row ? 0.25 : -0.05))) / 6.2, j.h * (0.25 + row * 0.5), 0); b.rotation.y = (R() - 0.5) * 0.12; b.castShadow = true;
      }
    } else {
      const cm = new THREE.MeshLambertMaterial({ color: cols[j.order - 1] }), top = new THREE.Group();
      g.add(top);
      for (const s of [-1, 1]) {
        const st = MOB(new THREE.BoxGeometry(0.16, 1.7, 0.16), white, g); st.position.set(s * (j.hw + 0.1), 0.85, 0); st.castShadow = true;
        const ft = MOB(new THREE.BoxGeometry(0.2, 0.1, 0.9), white, g); ft.position.set(s * (j.hw + 0.1), 0.05, 0);
      }
      for (const [py, isTop] of [[j.h, true], [j.h - 0.33, false]]) for (let k = 0; k < 5; k++) {
        const seg = MOB(new THREE.CylinderGeometry(0.055, 0.055, (j.hw * 2) / 5, 8), k % 2 ? white : cm, isTop ? top : g);
        seg.rotation.z = Math.PI / 2; seg.position.set(-j.hw + (j.hw * 2 * (k + 0.5)) / 5, py, 0); seg.castShadow = isTop;
      }
      fx[j.id] = { top, t: -1, drop: j.h - 0.07 };
      const sp = numberSprite(j.order);
      if (sp) { sp.position.set(j.hw + 0.1, 2.15, 0); g.add(sp); }
      const ring = MOB(new THREE.RingGeometry(0.5, 0.72, 24), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), g);
      ring.position.set(0, j.h + 1.5, 0); ring.visible = false;
      markers[j.order] = ring;
    }
    scene.add(g);
  }
  return { markers, fx };
}
// Bäcken som ett band av vatten, bron över den, kvarnen och stugan på fjället.
function buildExtras(scene, waterMat) {
  for (const [SRC, hwid] of [[RS, 4.8], [RS2, 3.4]]) {
  const pos = [], idx = [];
  SRC.forEach((p, i) => {
    const a = SRC[Math.max(0, i - 1)], b = SRC[Math.min(SRC.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    pos.push(p.x + nx * hwid, p.bed - 0.05, p.z + nz * hwid, p.x - nx * hwid, p.bed - 0.05, p.z - nz * hwid);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  const rm = waterMaterial(1); rm.side = THREE.DoubleSide;
  { const rmesh = new THREE.Mesh(rg, rm); scene.add(rmesh); MIRRORS.push({ river: true, mat: rm, mesh: rmesh }); }
  }
  const wood = new THREE.MeshLambertMaterial({ color: '#7a5634' }), B = BRIDGE;
  const deck = MOB(new THREE.BoxGeometry(B.hw * 2 + 0.3, 0.3, B.hl * 2 + 0.6), wood, scene); deck.position.set(B.x, B.y - 0.16, B.z); deck.castShadow = deck.receiveShadow = true;
  for (const s of [-1, 1]) {
    const rail = MOB(new THREE.BoxGeometry(0.12, 0.12, B.hl * 2), wood, scene); rail.position.set(B.x + s * B.hw, B.y + 1.0, B.z); rail.castShadow = true;
    for (let k = -3; k <= 3; k++) { const p = MOB(new THREE.BoxGeometry(0.16, 1.1, 0.16), wood, scene); p.position.set(B.x + s * B.hw, B.y + 0.5, B.z + (k * B.hl) / 3.1); }
    for (const e of [-1, 1]) { const leg = MOB(new THREE.BoxGeometry(0.3, 5, 0.3), wood, scene); leg.position.set(B.x + s * B.hw, B.y - 2.6, B.z + e * 4); }
  }
  const white = new THREE.MeshLambertMaterial({ color: '#f1ede2' }), dark = new THREE.MeshLambertMaterial({ color: '#3a2f2a' }), red = new THREE.MeshLambertMaterial({ color: '#8f2a22' });
  // Väderkvarnen: åttkantigt torn i vit panel på stenfot, en gång runt tornet, hätta med spån och vingar med spjälverk och segelduk
  const BM = mats(), my = terrainAt(Z.mill.x, Z.mill.z), mill = new THREE.Group(), MK = kit(), mw = BM.wall('#efe9dc', my, false, 72), taper = 1.1 / 9.5, face = y => 0.924 * (2.8 - taper * (y - 0.5)), lean = -Math.atan(taper * 0.924);
  mill.position.set(Z.mill.x, my, Z.mill.z); mill.rotation.y = 0.9;
  MK.cyl(2.95, 3.15, 2.0, BM.stone, 0, -0.45, 0, 8, 0, Math.PI / 8); MK.cyl(1.7, 2.8, 9.5, mw, 0, 5.25, 0, 8, 0, Math.PI / 8);
  for (let k = 0; k < 8; k++) { MK.local(0, 0, 0, ((k + 0.5) * Math.PI) / 4, q => q.box(0.16, 9.56, 0.16, BM.trim, 0, 5.25, 2.25, -Math.atan(taper)));   // vita hörnlister
    MK.local(0, 0, 0, (k * Math.PI) / 4, q => { q.box(0.1, 1.25, 0.1, BM.wood, 0, 3.62, 2.9, 0.62); q.box(0.09, 1.0, 0.09, BM.wood, 0, 4.72, 3.42);          // gångens stöttor, stolpar och räcke
      q.box(2.62, 0.06, 0.07, BM.wood, 1.209, 5.2, 2.919, 0, Math.PI / 8); q.box(2.62, 0.04, 0.05, BM.wood, 1.209, 4.78, 2.919, 0, Math.PI / 8); }); }
  MK.cyl(3.6, 3.6, 0.1, BM.woodL, 0, 4.2, 0, 8); MK.cyl(2.05, 2.05, 0.2, BM.trim, 0, 10.05, 0, 12);
  doorAt(MK, 0, 0.5, face(0.5) + 0.03, 0, 1.1, 2.1, BM.door, { rx: lean }); MK.box(1.8, 0.2, 0.9, BM.stone, 0, 0.38, face(0.5) + 0.5); MK.box(2.2, 0.2, 0.5, BM.stone, 0, 0.2, face(0.5) + 1.1);
  lanternAt(MK, 1.0, 1.9, face(2.1) + 0.02, 0); flowerTub(MK, -1.25, 0.25, face(0.5) + 0.45, 2);
  for (const [a, y] of [[0, 6.6], [Math.PI / 2, 2.6], [Math.PI / 2, 6.9], [-Math.PI / 2, 5.9], [Math.PI, 2.5], [Math.PI, 7.3]]) MK.local(0, 0, 0, a, () => windowAt(MK, 0, y, face(y) + 0.03, 0, 0.7, 0.9, { rx: lean, bars: [2, 3] }));
  const capP = [[2.0, 0], [2.02, 0.3], [1.8, 0.95], [1.3, 1.6], [0.7, 2.1], [0.25, 2.5], [0.06, 2.9]].map(([r, y]) => new THREE.Vector2(r, y));
  MK.add(new THREE.LatheGeometry(capP, 14), BM.shingle, 0, 10.1, 0); MK.add(new THREE.SphereGeometry(0.16, 8, 6), BM.iron, 0, 13.1, 0);
  MK.cyl(0.15, 0.15, 1.5, BM.iron, 0, 10.7, 1.75, 8, Math.PI / 2);
  MK.build(mill);
  const blades = new THREE.Group(), BK = kit(); blades.position.set(0, 10.7, 2.5); mill.add(blades);
  BK.cyl(0.3, 0.3, 0.3, BM.iron, 0, 0, -0.05, 10, Math.PI / 2);
  for (let k = 0; k < 4; k++) { BK.M = new THREE.Matrix4().makeRotationZ((k * Math.PI) / 2);
    BK.box(0.15, 7.3, 0.13, BM.dark, 0, 3.65, 0); BK.box(0.05, 5.7, 0.05, BM.dark, 1.45, 4.35, 0); for (const x of [0.5, 0.98]) BK.box(0.03, 5.7, 0.03, BM.dark, x, 4.35, 0);
    for (let y = 1.5; y <= 7.21; y += 0.475) BK.box(1.42, 0.045, 0.045, BM.dark, 0.76, y, 0);
    BK.box(1.34, 3.7, 0.012, BM.cloth, 0.78, 5.3, -0.035); }
  BK.M = null; BK.build(blades);
  scene.add(mill);
  for (const c of CABINS) {
    const cy = terrainAt(c.x, c.z), cab = new THREE.Group(), K = kit(), wall = BM.wall(c.col, cy), hw = c.hw, hd = c.hd, WH = 2.75, RISE = 1.75, F = -hd - 0.01;
    cab.position.set(c.x, cy, c.z);
    K.box(hw * 2 + 0.24, 1.1, hd * 2 + 0.24, BM.stone, 0, -0.2, 0); K.box(hw * 2, WH - 0.35, hd * 2, wall, 0, (WH + 0.35) / 2, 0);
    const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, RISE - 0.08); sh.lineTo(-hd, 0);
    for (const s of [-1, 1]) { K.add(new THREE.ShapeGeometry(sh), BM.wall(c.col, cy, true), s * (hw - 0.005), WH, 0, 0, s * Math.PI / 2); K.box(0.07, 0.16, hd * 2 + 0.2, BM.trim, s * (hw + 0.02), WH, 0);
      for (const t of [-1, 1]) K.box(0.2, WH - 0.35, 0.2, BM.trim, s * hw, (WH + 0.35) / 2, t * hd);
      windowAt(K, s * (hw + 0.01), 1.7, -0.3 * s, s * Math.PI / 2, 0.9, 1.05, { shutters: BM.door }); windowAt(K, s * (hw + 0.01), WH + 0.5, 0, s * Math.PI / 2, 0.36, 0.4); }
    gableRoof(K, 0, WH, hd, RISE, hw * 2 + 0.9, { over: 0.5, rd: 0.36, wallZ: hd, gable: 0.45, pipes: [1], ground: -0.3 });
    chimneyAt(K, 1.6, WH + 0.55, 0.6, 2.15);
    // Framsidan: farstu med tegeltak på två stolpar, stentrappa, brädörr, lykta och fönster med luckor och blomlåda
    doorAt(K, -1, 0.35, F, Math.PI, 0.95, 1.95, BM.door);
    K.box(1.9, 0.22, 1.0, BM.stone, -1, 0.24, -hd - 0.5); K.box(2.3, 0.2, 0.5, BM.stone, -1, 0.05, -hd - 1.2);
    leanRoof(K, -1, 2.72, -hd, Math.PI, 2.2, 1.15, 0.32);
    for (const s of [-1, 1]) { K.box(0.11, 2.05, 0.11, BM.trim, -1 + s * 0.9, 1.37, -hd - 0.92); K.box(0.06, 0.06, 0.9, BM.trim, -1 + s * 0.9, 1.25, -hd - 0.46); }
    K.box(1.9, 0.1, 0.1, BM.trim, -1, 2.38, -hd - 0.92);
    lanternAt(K, -2.35, 1.75, F, Math.PI);
    windowAt(K, 1.35, 1.7, F, Math.PI, 1.0, 1.05, { shutters: BM.door, flowers: true, seed: c.x & 3 });
    // Baksidan: två fönster och en vedtrave
    for (const x of [-1.5, 1.5]) windowAt(K, x, 1.7, hd + 0.01, 0, 0.9, 1.05, { shutters: BM.door });
    woodStack(K, 0, 0.1, hd + 0.02, 0, 1.5, 0.95); flowerTub(K, 0.25, 0.3, -hd - 0.5, c.z & 3);
    K.build(cab); scene.add(cab);
  }
  buildVillages(scene, BM);
  const pole = MOB(new THREE.CylinderGeometry(0.06, 0.08, 7, 6), white, scene); pole.position.set(Z.mount.x + 6, terrainAt(Z.mount.x + 6, Z.mount.z - 4) + 3.5, Z.mount.z - 4);
  const flag = MOB(new THREE.BoxGeometry(1.8, 1.1, 0.04), new THREE.MeshLambertMaterial({ color: '#e0a92b' }), scene); flag.position.set(Z.mount.x + 6.95, pole.position.y + 2.9, Z.mount.z - 4);
  // Vattenfallet vid bäckens källa, med en grotta bakom
  const src = RS[0], fx = 0.63, fz = 0.77, rock = new THREE.MeshLambertMaterial({ color: '#6f7074', flatShading: true }), R2 = rng(88);
  const rk = (x, y, z, s, sy = s) => { const m = MOB(new THREE.IcosahedronGeometry(1, 0), rock, scene); m.position.set(x, y, z); m.scale.set(s, sy, s); m.rotation.set(R2() * 3, R2() * 3, R2() * 3); m.castShadow = true; return m; };
  const by = src.bed, cx = src.x + fx * 5.5, cz = src.z + fz * 5.5;
  for (const s of [-1, 1]) { rk(cx - fz * s * 5.2, by + 3, cz + fx * s * 5.2, 3.6, 5.5); rk(cx - fz * s * 4.4 + fx * 4, by + 4, cz + fx * s * 4.4 + fz * 4, 4, 6); }
  rk(cx + fx * 1.5, by + 10, cz + fz * 1.5, 6.5, 2.6); rk(cx + fx * 8, by + 5, cz + fz * 8, 6, 7);
  for (let k = 0; k < 4; k++) { const cr = MOB(new THREE.ConeGeometry(0.22, 0.9 + k * 0.2, 5), new THREE.MeshBasicMaterial({ color: ['#7fe3ff', '#b08bff', '#7fffd0', '#ffe27a'][k] }), scene); cr.position.set(cx + fx * 3 + (k - 1.5) * 0.7, by + 0.6, cz + fz * 3 + (k % 2) * 0.6); }
  let fall = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = 'rgba(190,225,240,0.55)'; c.fillRect(0, 0, 64, 256);
    for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(255,255,255,${0.25 + R2() * 0.5})`; c.fillRect(R2() * 64, R2() * 256, 1.5 + R2() * 2, 20 + R2() * 50); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    fall = MOB(new THREE.PlaneGeometry(6.4, 11), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }), scene);
    fall.position.set(src.x + fx * 2.2, by + 5.2, src.z + fz * 2.2); fall.rotation.y = Math.atan2(fx, fz);
  }
  // Den övergivna kvarnen: en ruin med fallna vingar
  const ru = PLACES[1], ry = terrainAt(ru.x, ru.z), stone = new THREE.MeshLambertMaterial({ color: '#8d8b84', flatShading: true });
  const tw = MOB(new THREE.CylinderGeometry(2.5, 3.1, 5.5, 9, 1, true), stone, scene); tw.material.side = THREE.DoubleSide; tw.position.set(ru.x, ry + 2.6, ru.z); tw.castShadow = true;
  for (let k = 0; k < 6; k++) rk(ru.x + Math.cos(k * 1.3) * (3.6 + (k % 2)), ry + 0.3, ru.z + Math.sin(k * 1.3) * (3.6 + (k % 2)), 0.6 + (k % 3) * 0.25);
  for (const [dx, dz, rot] of [[5, 2, 0.4], [3.5, -4.5, 1.9]]) { const bl = MOB(new THREE.BoxGeometry(0.2, 0.12, 6.5), dark, scene); bl.position.set(ru.x + dx, ry + 0.15, ru.z + dz); bl.rotation.y = rot; const sl = MOB(new THREE.BoxGeometry(1.2, 0.05, 4.8), new THREE.MeshLambertMaterial({ color: '#b9b2a0' }), scene); sl.position.set(ru.x + dx + 0.5, ry + 0.1, ru.z + dz); sl.rotation.y = rot; }
  for (let k = 0; k < 5; k++) { const iv = MOB(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshLambertMaterial({ color: '#3f7a3a', flatShading: true }), scene); iv.position.set(ru.x + Math.cos(k * 1.4) * 2.7, ry + 1 + (k % 3), ru.z + Math.sin(k * 1.4) * 2.7); }
  // Gläntan: en ring av stora stenar och en lysande sten i mitten
  for (let k = 0; k < 30; k++) { const a = Math.atan2(GLADE.dz, GLADE.dx) + 0.2 + ((Math.PI * 2 - 0.4) * k) / 29, x = GLADE.x + Math.cos(a) * (GLADE.r + 0.6), z = GLADE.z + Math.sin(a) * (GLADE.r + 0.6); rk(x, terrainAt(x, z) + 0.9, z, 1.7 + R2() * 0.8, 2 + R2() * 1.4); }
  const gy = terrainAt(GLADE.x, GLADE.z), gs = MOB(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: '#c9f2ff' }), scene); gs.position.set(GLADE.x, gy + 0.9, GLADE.z);
  for (let k = 0; k < 9; k++) { const a = k * 0.7, m = MOB(new THREE.SphereGeometry(0.16, 7, 5), new THREE.MeshLambertMaterial({ color: k % 2 ? '#c93a2e' : '#f4f1ea' }), scene); m.scale.y = 0.6; m.position.set(GLADE.x + Math.cos(a) * 2.4, terrainAt(GLADE.x + Math.cos(a) * 2.4, GLADE.z + Math.sin(a) * 2.4) + 0.2, GLADE.z + Math.sin(a) * 2.4); }
  // Ledskyltar: en stolpe med färgad skylt och nummer vid varje hållpunkt
  for (const t of TRAILS) t.pts.forEach(([x, z], i) => {
    const sx = x + 3.2, y = heightAt(sx, z), post = MOB(new THREE.BoxGeometry(0.14, 2.4, 0.14), wood, scene); post.position.set(sx, y + 1.2, z); post.castShadow = true;
    const bd = MOB(new THREE.BoxGeometry(1.3, 0.5, 0.08), new THREE.MeshLambertMaterial({ color: t.col }), scene); bd.position.set(sx, y + 2.1, z);
    const sp = numberSprite(i + 1); if (sp) { sp.position.set(sx, y + 2.9, z); scene.add(sp); }
  });
  // Sakerna till samlarboken
  const finds = {};
  for (const f of collectList()) {
    const g = new THREE.Group(); g.position.set(f.x, f.y, f.z);
    if (f.kind === 'svamp') { const st = MOB(new THREE.CylinderGeometry(0.06, 0.08, 0.26, 7), white, g); st.position.y = 0.13; const cp = MOB(new THREE.SphereGeometry(0.2, 9, 6, 0, 6.3, 0, 1.6), new THREE.MeshLambertMaterial({ color: ['#e8a52a', '#8a5a30', '#c93a2e', '#c9a04a', '#f1ede2', '#5a6f9a'][f.id % 6] }), g); cp.position.y = 0.24; }
    else if (f.kind === 'blomma') { const st = MOB(new THREE.CylinderGeometry(0.015, 0.02, 0.5, 5), new THREE.MeshLambertMaterial({ color: '#3f8a3a' }), g); st.position.y = 0.25; const hd = MOB(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshLambertMaterial({ color: ['#5a7fe0', '#f4f1ea', '#f2c230', '#d9362b', '#8fc0ff', '#c95a9a'][f.id % 6] }), g); hd.position.y = 0.52; }
    else if (f.kind === 'snacka') { const c = ['#33456b', '#f0d9b8', '#c98f5a', '#cfc9bd', '#a88d5f', '#e2703a'][f.id % 6], m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), n = f.id % 6;
      if (n === 5) { for (let k = 0; k < 5; k++) { const a = MOB(new THREE.ConeGeometry(0.075, 0.34, 5), m, g); a.position.set(Math.sin(k * 1.2566) * 0.15, 0.06, Math.cos(k * 1.2566) * 0.15); a.rotation.set(Math.PI / 2, 0, 0); a.rotation.order = 'YXZ'; a.rotation.y = k * 1.2566; } }
      else if (n === 2) { for (let k = 0; k < 4; k++) { const a = MOB(new THREE.SphereGeometry(0.17 - k * 0.035, 9, 7), m, g); a.position.set(0, 0.12 + k * 0.1, k * 0.03); } }
      else for (const s of [-1, 1]) { const a = MOB(new THREE.SphereGeometry(0.2, 10, 6, 0, 6.3, 0, 1.5), m, g); a.scale.set(n === 4 ? 0.45 : n === 0 ? 0.65 : 1, 0.5, n === 4 ? 1.8 : 1.1); a.position.set(0, 0.06, s * 0.02); a.rotation.z = s * 0.25; } }
    else { const fe = MOB(new THREE.PlaneGeometry(0.14, 0.5), new THREE.MeshLambertMaterial({ color: ['#2a2a30', '#b9bcc4', '#a8875a', '#6f5a44', '#ffffff', '#8f9aa6'][f.id % 6], side: THREE.DoubleSide }), g); fe.position.y = 0.45; fe.rotation.z = 0.5; }
    const gl = MOB(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff6c9' }), g); gl.position.y = 1.15;
    g.scale.setScalar(1.5); scene.add(g); finds[f.id] = g;
  }
  return { blades, fall, finds };
}
// Ett band av grus som följer marken: stigarna mellan husen i byarna och vägarna ut till dem.
// Vägar och stigar: grus med mjuka, ojämna kanter där gräset växer in, två hjulspår och en grön sträng i mitten på de breda.
function roadMat() { const m = new THREE.MeshLambertMaterial({ color: '#b39c78', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), det = GROUND.det; if (!det) return m;
  m.onBeforeCompile = s => { s.uniforms.uDet = { value: det }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRd; varying vec2 vRd; varying vec3 vRw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRd = aRd; vRw = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet; varying vec2 vRd; varying vec3 vRw;').replace('#include <map_fragment>', `#include <map_fragment>
 vec3 r1 = texture2D(uDet, vRw.xz * 0.38).rgb, r2 = texture2D(uDet, vRw.xz * 0.071).rgb; float e = (1.0 - abs(vRd.x)) * vRd.y, wob = (r2.b - 0.5) * 0.9 + (r1.g - 0.5) * 0.5;   // e: meter in från kanten
 if (e + wob * 0.55 < 0.16) discard;
 diffuseColor.rgb *= 0.66 + 0.62 * r1.g; diffuseColor.rgb *= 0.86 + 0.28 * r2.b;
 float wide = smoothstep(1.4, 1.65, vRd.y), off = abs(vRd.x) * vRd.y, rut = smoothstep(0.42, 0.12, abs(off - 0.78)), mid = smoothstep(0.42, 0.1, off + wob * 0.35);
 diffuseColor.rgb *= 1.0 - 0.2 * rut * wide; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.24, 0.07) * (0.6 + 0.8 * r1.r), mid * wide * 0.75);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.23, 0.08) * (0.6 + 0.8 * r1.r), smoothstep(0.6, 0.15, e + wob * 0.6) * 0.8);`); };
  return m; }
function ribbons(scene, lines) { const pos = [], idx = [], rd = [], LIFT = 0.13;
  for (const [pts, wd0, clip] of lines) { if (!clip) addLane(pts, wd0); const wd = wd0 + 0.7, P = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = i ? 1 : 0; k <= n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
    let prev = -1; for (let i = 0; i < P.length; i++) { const [x, z] = P[i], a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, nx = -dz / d * wd / 2, nz = dx / d * wd / 2;
      if (clip && Math.max(Math.abs(x), Math.abs(z)) < 975) { prev = -1; continue; }
      const k = pos.length / 3; for (const s of [1, 0, -1]) { pos.push(x + nx * s, terrainAt(x + nx * s, z + nz * s) + LIFT, z + nz * s); rd.push(s, wd / 2); } if (prev >= 0) for (const q of [0, 1]) idx.push(prev + q, k + q, prev + 1 + q, prev + 1 + q, k + q, k + 1 + q); prev = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, roadMat()); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
// Byarna: varje ort har sin egen sorts hus. Sjöbodar vid kusten, mörka stugor med snö på taket i fjällen, timmerhus med torvtak i skogen och korsvirke med marknadsstånd på heden.
function buildVillages(scene, BM) { const lanes = ROADS.map(r => [r, 3.4, true]); for (const f of HAYS) { if (f.lane) lanes.push([f.lane, 2, false]); lanes.push([f.lane2, 1.3, false]); }
  for (const c of HOUSES) { const cy = terrainAt(c.x, c.z), cab = new THREE.Group(), K = kit(), st = c.style, hw = c.hw0, hd = c.hd0, F = -hd - 0.01, wall = BM.wall(c.col, cy);
    const WH = { kust: 3.1, fjall: 2.6, skog: 2.5, hed: 2.9 }[st] + (c.i % 2) * 0.3, RISE = { kust: 1.5, fjall: 2.3, skog: 1.15, hed: 1.9 }[st] * (hd / 2.6), tiles = st === 'hed' || (st === 'kust' && c.i % 2 === 0);
    cab.position.set(c.x, cy, c.z); cab.rotation.y = c.ry; cab.scale.setScalar(c.sc);
    K.box(hw * 2 + 0.3, 2.2, hd * 2 + 0.3, BM.stone, 0, -0.7, 0); K.box(hw * 2, WH - 0.4, hd * 2, wall, 0, (WH + 0.4) / 2, 0);
    const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, RISE - 0.08); sh.lineTo(-hd, 0);
    for (const s of [-1, 1]) { K.add(new THREE.ShapeGeometry(sh), BM.wall(c.col, cy, true), s * (hw - 0.005), WH, 0, 0, s * Math.PI / 2); windowAt(K, s * (hw + 0.01), 1.8, 0.2 * s, s * Math.PI / 2, 0.9, 1.05, { shutters: BM.door });
      if (st !== 'skog') for (const t of [-1, 1]) K.box(0.2, WH - 0.4, 0.2, st === 'fjall' ? BM.dark : BM.trim, s * hw, (WH + 0.4) / 2, t * hd); }
    const slab = (mat, th, lift, over) => { const sl = Math.atan2(RISE, hd), L = Math.hypot(RISE, hd) + over; for (const sg of [-1, 1]) K.box(hw * 2 + 0.9, th, L, mat, 0, WH + RISE - (L / 2) * Math.sin(sl) + lift, sg * (L / 2) * Math.cos(sl), sg * sl); };
    if (tiles) gableRoof(K, 0, WH, hd, RISE, hw * 2 + 0.9, { over: 0.5, rd: 0.36, wallZ: hd, gable: 0.45, ground: -0.3 });
    else if (st === 'fjall') { slab(BM.dark, 0.14, 0, 0.55); slab(BM.f3, 0.12, 0.13, 0.42); }
    else if (st === 'skog') { slab(BM.dark, 0.14, 0, 0.65); slab(BM.leaf, 0.18, 0.15, 0.5); }
    else slab(BM.shingle, 0.14, 0, 0.45);
    doorAt(K, 0, 0.4, F, Math.PI, 0.95, 1.95, BM.door); K.box(1.7, 0.5, 1.0, BM.stone, 0, 0.15, -hd - 0.5); lanternAt(K, -0.95, 1.8, F, Math.PI);
    if (hw >= 3) for (const s of [-1, 1]) windowAt(K, s * hw * 0.62, 1.8, F, Math.PI, 0.9, 1.05, { shutters: BM.door, flowers: st !== 'fjall', seed: c.i + s + 1 }); else windowAt(K, hw * 0.6, 1.8, F, Math.PI, 0.8, 1.0, { shutters: BM.door });
    windowAt(K, 0, 1.8, hd + 0.01, 0, 0.9, 1.05, { shutters: BM.door });
    if (st === 'kust') { K.box(hw * 2 + 1.2, 0.14, 2.4, BM.woodL, 0, 0.36, -hd - 1.5); for (const s of [-1, 1]) for (const t of [0.5, 2.5]) K.cyl(0.11, 0.11, 1.6, BM.wood, s * (hw + 0.4), -0.35, -hd - t, 6);
      K.cyl(0.36, 0.3, 0.8, BM.wood, hw - 0.3, 0.83, -hd - 2.0, 10); for (const s of [-1, 1]) K.box(0.09, 1.9, 0.09, BM.wood, -hw + 0.2 + s * 0.9, 1.38, -hd - 2.3); K.box(1.9, 0.07, 0.07, BM.wood, -hw + 0.2, 2.25, -hd - 2.3); K.box(1.7, 1.2, 0.02, BM.cloth, -hw + 0.2, 1.6, -hd - 2.3); }
    if (st === 'fjall') { chimneyAt(K, hw * 0.45, WH + RISE * 0.4, 0.5, 2.0); woodStack(K, -hw * 0.3, 0.4, hd + 0.02, 0, 1.6, 1.0); }
    if (st === 'skog') { chimneyAt(K, -hw * 0.4, WH + RISE * 0.3, 0.4, 1.7); for (const s of [-1, 1]) for (const t of [-1, 1]) for (let y = 0.55; y < WH; y += 0.42) { K.box(0.55, 0.2, 0.2, BM.wood, s * (hw + 0.1), y, t * (hd - 0.02)); K.box(0.2, 0.2, 0.55, BM.wood, s * (hw - 0.02), y + 0.21, t * (hd + 0.1)); } woodStack(K, hw * 0.3, 0.4, hd + 0.02, 0, 1.8, 0.9); }
    if (st === 'hed') { chimneyAt(K, hw * 0.4, WH + RISE * 0.45, -0.4, 1.9); for (const x of [-hw + 0.1, -hw * 0.33, hw * 0.33, hw - 0.1]) K.box(0.16, WH - 0.4, 0.06, BM.dark, x, (WH + 0.4) / 2, F - 0.03); K.box(hw * 2, 0.16, 0.06, BM.dark, 0, WH - 0.1, F - 0.03); K.box(hw * 2, 0.16, 0.06, BM.dark, 0, 2.55, F - 0.03);
      const sx = hw + 1.6, sz = -hd - 1.8; for (const s of [-1, 1]) for (const t of [-1, 1]) K.box(0.09, 2.1, 0.09, BM.wood, sx + s * 1.1, 1.05, sz + t * 0.7); K.box(2.5, 0.06, 1.8, [BM.f4, BM.f2, BM.f1][c.i % 3], sx, 2.2, sz, 0.16); K.box(2.2, 0.1, 1.1, BM.woodL, sx, 0.95, sz); for (let g = 0; g < 4; g++) K.box(0.4, 0.26, 0.4, [BM.f2, BM.f4, BM.leaf, BM.woodL][g], sx - 0.75 + g * 0.5, 1.13, sz); }
    flowerTub(K, 1.2, 0.4, -hd - 0.7, c.i);
    K.build(cab); scene.add(cab);
    const t = signTexture(c.name); if (t) { const s = MOB(new THREE.PlaneGeometry(2.1, 0.525), new THREE.MeshBasicMaterial({ map: t }), cab); s.position.set(0, 2.68, F - 0.08); s.rotation.y = Math.PI; }
    // Bindbommen framför huset: här ställer sig hästen när man använder huset, så att man ser var det händer.
    if (c.trade !== 'tack') { const hg = new THREE.Group(), HK = kit(); hg.position.set(c.hitch.x, terrainAt(c.hitch.x, c.hitch.z), c.hitch.z); hg.rotation.y = c.ry;
      for (const s of [-1, 1]) HK.box(0.16, 1.3, 0.16, BM.wood, s * 1.5, 0.55, 0); HK.box(3.3, 0.14, 0.14, BM.wood, 0, 1.15, 0);
      if (c.trade === 'farrier') { HK.box(0.5, 0.55, 0.5, BM.wood, 2.4, 0.27, 0.3); HK.box(0.75, 0.22, 0.3, BM.iron, 2.4, 0.66, 0.3); }   // städ på en stubbe
      if (c.trade === 'hay') { HK.box(1.3, 0.8, 0.9, BM.f2, -2.5, 0.4, 0.4); HK.box(1.2, 0.7, 0.85, BM.f2, -2.5, 1.15, 0.45, 0, 0.3); }   // höbalar
      if (c.trade === 'wash') { HK.cyl(0.32, 0.27, 0.5, BM.iron, 2.3, 0.25, 0.4, 10); HK.box(0.1, 1.9, 0.1, BM.iron, 2.9, 0.95, 0.4); HK.box(0.5, 0.08, 0.08, BM.iron, 2.7, 1.85, 0.4); }   // hink och vattenpost
      if (c.trade === 'vet') { HK.box(0.7, 0.5, 0.45, BM.f3, 2.4, 0.25, 0.3); HK.box(0.3, 0.08, 0.1, BM.f4, 2.4, 0.52, 0.07); HK.box(0.1, 0.08, 0.3, BM.f4, 2.4, 0.52, 0.07); }   // väska med rött kors
      HK.build(hg); scene.add(hg); }
    lanes.push([[[c.door.x, c.door.z], [c.vil.x + (c.door.x - c.vil.x) * 0.3, c.vil.z + (c.door.z - c.vil.z) * 0.3], [c.vil.x, c.vil.z]], 2.2, false]); }
  for (const v of VILLAGES) { const hs = HOUSES.filter(h => h.vil === v); lanes.push([hs.concat(hs[0]).map(h => { const p = h.loc(0, -h.hd - 3); return [p.x, p.z]; }), 2, false]);   // en stig runt hela byn, förbi alla dörrar
    for (let a = 0; a < 3; a++) lanes.push([[...Array(13)].map((_, i) => [v.x + Math.cos(i / 12 * 6.2832) * (1.8 + a * 2.2), v.z + Math.sin(i / 12 * 6.2832) * (1.8 + a * 2.2)]), 2.4, false]);   // torget
    const y = terrainAt(v.x, v.z), gr = new THREE.Group(), K = kit(); gr.position.set(v.x, y, v.z);
    for (const s of [-1, 1]) K.box(0.16, 3.2, 0.16, BM.trim, s * 1.5 - 5, 1.4, -5);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; K.box(0.62, 1.3, 0.34, BM.stone, Math.cos(a) * 0.95, 0.25, Math.sin(a) * 0.95, 0, -a + Math.PI / 2); }
    for (const s of [-1, 1]) K.box(0.12, 2.6, 0.12, BM.wood, s * 1.05, 1.0, 0); K.box(2.7, 0.12, 1.6, BM.dark, 0, 2.3, 0, 0.12); K.cyl(0.2, 0.17, 0.3, BM.wood, 0.3, 1.05, 0.9, 8);
    K.box(2.2, 0.1, 0.5, BM.woodL, 5, 0.5, 4); for (const s of [-1, 1]) K.box(0.12, 0.9, 0.45, BM.wood, 5 + s * 0.9, 0.05, 4);
    K.build(gr); scene.add(gr);
    const t = signTexture(v.name); if (t) for (const s of [0, 1]) { const p = MOB(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshBasicMaterial({ map: t }), gr); p.position.set(-5, 2.6, -5 + (s ? 0.02 : -0.02)); p.rotation.y = s ? 0 : Math.PI; } }
  // Stallet som går att köpa: en grind med ortens namn, staket åt båda håll och en stallänga med tre boxdörrar bakom.
  for (const g of SGATES) { const y = terrainAt(g.x, g.z), gr = new THREE.Group(), K = kit(), col = g.vil.cols[1], wall = BM.wall(col, y); gr.position.set(g.x, y, g.z); gr.rotation.y = g.ry;
    for (const s of [-1, 1]) { K.box(0.3, 3.9, 0.3, BM.trim, s * 2.3, 1.4, 0); for (let x = 3.4; x <= 10; x += 2.2) K.box(0.14, 1.9, 0.14, BM.trim, s * x, 0.3, 0); for (const yy of [0.55, 1.0]) K.box(7.7, 0.1, 0.07, BM.trim, s * 6.15, yy, 0); }
    K.box(5.4, 0.3, 0.34, BM.trim, 0, 3.3, 0);
    K.box(12.3, 2.2, 5.3, BM.stone, 0, -0.7, 9); K.box(12, 2.4, 5, wall, 0, 1.6, 9);
    { const RISE = 1.5, hd = 2.5, sl = Math.atan2(RISE, hd), L = Math.hypot(RISE, hd) + 0.55; for (const sg of [-1, 1]) K.box(12.9, 0.15, L, g.id === 'skog' ? BM.leaf : g.id === 'fjall' ? BM.f3 : BM.shingle, 0, 2.8 + RISE - (L / 2) * Math.sin(sl), 9 + sg * (L / 2) * Math.cos(sl), sg * sl);
      const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, RISE - 0.06); sh.lineTo(-hd, 0); for (const s of [-1, 1]) K.add(new THREE.ShapeGeometry(sh), BM.wall(col, y, true), s * 5.995, 2.8, 9, 0, s * Math.PI / 2); }
    for (const x of [-4, 0, 4]) { K.box(1.5, 1.2, 0.08, BM.door, x, 1.0, 6.47); K.box(1.5, 0.9, 0.05, BM.dark, x, 2.1, 6.49); K.box(1.7, 0.1, 0.1, BM.trim, x, 1.62, 6.45); for (const s of [-1, 1]) K.box(0.1, 2.2, 0.1, BM.trim, x + s * 0.8, 1.5, 6.45); }
    K.build(gr); scene.add(gr);
    const t = signTexture(g.name + (/[sxz]$/i.test(g.name) ? '' : 's') + ' stall'); if (t) for (const s of [0, 1]) { const p = MOB(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: t }), gr); p.position.set(0, 4.0, s ? 0.03 : -0.03); p.rotation.y = s ? 0 : Math.PI; }
    lanes.push([[[g.x, g.z], [g.vil.x + (g.x - g.vil.x) * 0.5, g.vil.z + (g.z - g.vil.z) * 0.5], [g.vil.x, g.vil.z]], 2.6, false]); const b = g.loc(0, 6); lanes.push([[[g.x, g.z], [b.x, b.z]], 4, false]); }
  ribbons(scene, lanes);
}
export function signTexture(text) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#3a2a1c'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 118);
  c.fillStyle = '#3a2a1c'; c.font = '900 76px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  { const w = c.measureText(text).width; if (w > 480) c.font = `900 ${Math.floor((76 * 480) / w)}px Nunito, sans-serif`; } c.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildStable(scene) {
  const y = Z.stable.h;
  const hay = new THREE.MeshLambertMaterial({ color: '#d9b65a' });
  for (const [dx, dz, dy, rot] of [[0, 0, 0.6, 0], [1.5, 0.3, 0.6, 0.4], [0.7, 0.2, 1.75, 1.2]]) {
    const h = MOB(new THREE.CylinderGeometry(0.62, 0.62, 1.2, 14), hay, scene);
    h.rotation.z = Math.PI / 2; h.rotation.y = rot; h.position.set(Z.feed.x + dx, y + dy, Z.feed.z + dz); h.castShadow = true;
  }
  const crate = MOB(new THREE.BoxGeometry(0.8, 0.5, 0.6), new THREE.MeshLambertMaterial({ color: '#8a5a30' }), scene);
  crate.position.set(Z.feed.x - 1.4, y + 0.25, Z.feed.z + 0.9); crate.castShadow = true;
  const car = MOB(new THREE.BoxGeometry(0.66, 0.12, 0.46), new THREE.MeshLambertMaterial({ color: '#e8802a' }), scene);
  car.position.set(Z.feed.x - 1.4, y + 0.52, Z.feed.z + 0.9);
  const trough = MOB(new THREE.BoxGeometry(2.2, 0.55, 0.8), new THREE.MeshLambertMaterial({ color: '#6f7479' }), scene);
  trough.position.set(-13, y + 0.28, -9); trough.castShadow = true;
  const wat = MOB(new THREE.BoxGeometry(2.0, 0.05, 0.6), new THREE.MeshLambertMaterial({ color: '#4a8aa0' }), scene);
  wat.position.set(-13, y + 0.54, -9);
}
// Målat trä som har stått ute: brädor i lite olika ton, springor emellan och smuts nertill mot marken.
export function weatherWood(mat, base = 0, plank = 0.21) {
  mat.onBeforeCompile = s => {
    s.uniforms.uWB = { value: new THREE.Vector2(base, plank) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw; uniform vec2 uWB;\nfloat wwh(float n){ return fract(sin(n * 91.345) * 47453.5); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float pl = (vWw.x + vWw.z) / uWB.y, pid = floor(pl), ped = abs(fract(pl) - 0.5);
        diffuseColor.rgb *= (0.84 + 0.22 * wwh(pid)) * (1.0 - 0.4 * smoothstep(0.43, 0.5, ped)) * (0.93 + 0.07 * sin(vWw.y * 7.0 + wwh(pid + 3.0) * 20.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.47, 0.43), smoothstep(1.0 + 0.5 * wwh(pid + 7.0), 0.0, vWw.y - uWB.x) * 0.6);`);
  };
  return mat;
}
const GROUND = { map: null, det: null };   // det gräset behöver veta om marken
const WIND = { value: 0 };
const IMP_WAIT = [];   // trädbilder som väntar på att trädens egna bilder ska läsas in   // tiden som driver vinden i löven
// Vatten som speglar himlen: färgen blandas mellan djupet och himlen beroende på vinkeln man ser det ur,
// små vågor rör ytan, solen glittrar och kanten mot stranden tonas ut.
export const SNOW = { value: 0 }, SEAWIND = { value: 0 };   // snön på marken och blåsten till havs
const WU = { uWind: SEAWIND, uTop: { value: new THREE.Color('#2f74c8') }, uHor: { value: new THREE.Color('#c4ddf2') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff6e0') }, uTime: { value: 0 }, uFog: { value: new THREE.Color('#a9c6e6') }, uReflTex: { value: null }, uReflVP: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
const MIRRORS = [];   // allt vatten som kan spegla: sjön, dammarna och ån
function waterMaterial(flat, mirror) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...WU, uFlat: { value: flat }, uDy: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uMirror: { value: mirror ? 1 : 0 } },
    vertexShader: 'attribute float aDepth; uniform float uFlat, uDy; varying vec3 vWp; varying float vDepth; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; vDepth = uFlat > 0.5 ? 1.2 : aDepth + uDy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunCol; uniform vec4 uTint; uniform float uTime, uReflOn, uMirror, uWind; uniform sampler2D uReflTex; uniform mat4 uReflVP; varying vec3 vWp; varying float vDepth;
float wh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  if (vDepth < 0.0) discard;
  vec3 V = normalize(cameraPosition - vWp); vec2 p = vWp.xz * 0.9; float t = uTime;
  vec2 g = vec2(wn(p + vec2(t * 0.5, 0.0)) - wn(p + vec2(-t * 0.4, 3.0)), wn(p.yx * 1.4 + vec2(0.0, t * 0.6)) - wn(p.yx * 1.4 + vec2(5.0, -t * 0.35)));
  g += 0.5 * vec2(wn(p * 3.1 + vec2(t, 2.0)) - 0.5, wn(p.yx * 3.3 - vec2(4.0, t)) - 0.5);
  float ws = uWind * smoothstep(1200.0, 1400.0, vWp.z), swell = 0.0;
  if (ws > 0.01) { float q1 = vWp.z * 0.24 + vWp.x * 0.05 + 2.6 * wn(vWp.xz * 0.035) - t * 1.5; swell = cos(q1) * ws; g.y += swell * 2.4; g += (vec2(wn(p * 0.45 + t * 0.9), wn(p.yx * 0.5 - t * 0.8)) - 0.5) * ws * 2.6; }
  vec3 N = normalize(vec3(g.x * 0.11, 1.0, g.y * 0.11));
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 R = reflect(-V, N); float h = max(R.y, 0.0);
  vec3 sky = mix(uHor, uTop, 1.0 - exp(-h * 3.4));
  if (uReflOn * uMirror > 0.5) { vec4 rc = uReflVP * vec4(vWp + vec3(N.x, 0.0, N.z) * 2.2, 1.0); vec2 ru = rc.xy / rc.w * 0.5 + 0.5; if (rc.w > 0.0 && ru.x > 0.0 && ru.x < 1.0 && ru.y > 0.0 && ru.y < 1.0) sky = mix(sky, texture2D(uReflTex, ru).rgb, 0.9); }   // spegelbilden av världen
  vec3 deep = mix(vec3(0.16, 0.36, 0.34), vec3(0.03, 0.14, 0.2), smoothstep(0.0, 2.6, vDepth)); deep = mix(deep, uTint.rgb, uTint.a);
  float sr = max(dot(R, uSun), 0.0);
  vec3 col = mix(deep, sky, fres) + uSunCol * (pow(sr, 180.0) * 1.4 + pow(sr, 28.0) * 0.22 * step(0.55, wn(p * 6.0 + t * 1.5)));   // solgata med glitter
  col = mix(col, vec3(0.92), smoothstep(0.22, 0.03, vDepth) * 0.3 * (0.6 + 0.4 * sin(vDepth * 46.0 - t * 2.0)));
  if (ws > 0.01) col = mix(col, vec3(0.88, 0.92, 0.94) * (0.35 + 0.65 * uHor.b), smoothstep(0.62, 0.95, sin(vWp.z * 0.24 + vWp.x * 0.05 + 2.6 * wn(vWp.xz * 0.035) - t * 1.5) * 0.6 + wn(vWp.xz * vec2(0.5, 1.4) + t * 0.3) * 0.62) * ws * 0.75);   // vita kammar på vågorna
  col = mix(col, uHor, smoothstep(250.0, 1300.0, length(cameraPosition - vWp)) * 0.8);
  gl_FragColor = vec4(col, smoothstep(0.0, 0.3, vDepth) * mix(0.74, 0.98, fres));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}
const APPLES = [];   // äpplena ritas bara på nära håll
// Platser att upptäcka: Hästskoporten på en kulle och Äppellunden med röda äpplen.
function buildLandmarks(scene) {
  const stone = new THREE.MeshLambertMaterial({ color: '#8d9197' }), a = PLACES[3], ay = heightAt(a.x, a.z);
  const arch = MOB(new THREE.TorusGeometry(4.6, 0.85, 7, 22, Math.PI * 1.3), stone, scene); arch.position.set(a.x, ay + 4.3, a.z); arch.rotation.z = -Math.PI * 0.15; arch.castShadow = true;
  for (let i = 0; i < 9; i++) { const an = (i / 9) * 6.283, s = MOB(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.25, 0), stone, scene); s.position.set(a.x + Math.cos(an) * 9, heightAt(a.x + Math.cos(an) * 9, a.z + Math.sin(an) * 9) + 0.3, a.z + Math.sin(an) * 9); s.rotation.set(i, i * 2, i * 3); s.castShadow = true; }
  // Äppellunden och kyrkogården ritas var för sig, så att träd långt borta inte ritas i onödan.
  for (const list of [ORCHARD.slice(0, -KYRKTRAD.length), ORCHARD.slice(-KYRKTRAD.length)]) { const o = new THREE.Object3D(), n = list.length, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2, 7), new THREE.MeshLambertMaterial({ color: '#6a4a30' }), n),
    cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, 1), new THREE.MeshLambertMaterial({ color: '#4f9440' }), n), ap = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 7, 6), new THREE.MeshLambertMaterial({ color: '#d6282a' }), n * 12), R = rng(5);
  list.forEach((t, i) => { o.rotation.set(0, t.rot, 0); o.scale.setScalar(t.s); o.position.set(t.x, t.h + 1 * t.s, t.z); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    o.position.y = t.h + 3.3 * t.s; o.scale.set(t.s, t.s * 0.8, t.s); o.updateMatrix(); cr.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 12; k++) { const an = R() * 6.283, el = R() * 1.9 - 0.75, rr = 2.05 * t.s; o.scale.setScalar(1); o.position.set(t.x + Math.cos(an) * Math.cos(el) * rr, t.h + 3.3 * t.s + Math.sin(el) * rr * 0.8, t.z + Math.sin(an) * Math.cos(el) * rr); o.updateMatrix(); ap.setMatrixAt(i * 12 + k, o.matrix); } });
  tr.castShadow = cr.castShadow = true; for (const q of [tr, cr, ap]) q.computeBoundingSphere(); scene.add(tr, cr, ap); APPLES.push({ o: ap, x: list[0].x, z: list[0].z }); }
}
// Dammarna: en vattenyta med mjuk kant, näckrosblad och några stenar.
function buildPonds(scene) {
  const pad = new THREE.MeshLambertMaterial({ color: '#3f8a3c', side: THREE.DoubleSide }), fl = new THREE.MeshLambertMaterial({ color: '#f6e9f0' }), R = rng(8);
  for (const pd of PONDS) { const wy = pd.h0 - 0.32, n = 26, g = new THREE.PlaneGeometry((pd.r + 3) * 2, (pd.r + 3) * 2, n, n); g.rotateX(-Math.PI / 2);
    const wp = g.attributes.position, dep = new Float32Array(wp.count); for (let i = 0; i < wp.count; i++) dep[i] = wy - terrainAt(wp.getX(i) + pd.x, wp.getZ(i) + pd.z); g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
    const m = MOB(g, waterMaterial(0), scene); m.position.set(pd.x, wy, pd.z); MIRRORS.push({ x: pd.x, z: pd.z, r: pd.r, y: wy, mat: m.material, mesh: m });
    for (let i = 0; i < 16; i++) { const a = R() * 6.283, rr = Math.sqrt(R()) * pd.r * 0.7, lp = MOB(new THREE.CircleGeometry(0.35 + R() * 0.3, 9, 0.5, 5.6), pad, scene); lp.rotation.x = -Math.PI / 2; lp.rotation.z = R() * 6; lp.position.set(pd.x + Math.cos(a) * rr, wy + 0.02, pd.z + Math.sin(a) * rr);
      if (i % 3 === 0) { const f = MOB(new THREE.ConeGeometry(0.13, 0.16, 7), fl, scene); f.rotation.x = Math.PI; f.position.set(lp.position.x, wy + 0.1, lp.position.z); } } }
}
// Vass i strandkanten runt sjön.
function buildReeds(scene) {
  const R = rng(515), pos = [], col = [], idx = [];
  for (let b = 0; b < 7; b++) { const a = R() * 6.28, r = R() * 0.3, hgt = 1.1 + R() * 0.9, lean = (R() - 0.5) * 0.3, k = pos.length / 3, cx = Math.cos(a) * r, cz = Math.sin(a) * r, wx = Math.cos(a + 1.57) * 0.03, wz = Math.sin(a + 1.57) * 0.03;
    pos.push(cx - wx, 0, cz - wz, cx + wx, 0, cz + wz, cx + lean, hgt, cz + lean * 0.5); col.push(0.2, 0.32, 0.12, 0.2, 0.32, 0.12, 0.62, 0.6, 0.3); idx.push(k, k + 1, k + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const spots = [];
  for (let i = 0; i < 520; i++) { const a = (i / 520) * 6.283 + R() * 0.01; if (noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 4) < 0.46) continue;
    for (let r = Z.lake.r + 30; r > 20; r -= 0.6) { const x = Z.lake.x + Math.cos(a) * r, z = Z.lake.z + Math.sin(a) * r, d = WATER_Y - terrainAt(x, z);
      if (d > 0.05) { for (let k = 0; k < 3; k++) spots.push({ x: x - Math.cos(a) * k * 0.7 + (R() - 0.5), z: z - Math.sin(a) * k * 0.7 + (R() - 0.5) }); break; } } }
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s.x, Math.min(WATER_Y, terrainAt(s.x, s.z)) - 0.05, s.z); o.rotation.y = R() * 6.28; o.scale.setScalar(0.8 + R() * 0.7); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  scene.add(im); return im;
}
// Bergen i fjärran: två ringar av toppar bortom världens kant, med skog nertill, sten högre upp och snö överst.
// De bleknar mot himlens färg, den bortre mer än den närmare.
function buildMountains(scene) {
  const out = [];
  // Närmast står en ring av skogsklädda höjder precis bakom världens kant. Den ritas lika skarpt som fjällen bakom, så att det nära inte ser suddigare ut än det som är långt bort.
  for (const [rad, hmax, haze, seed, kind] of [[2950, 330, 0.3, 3.1, 2], [3700, 520, 0.62, 8.7, 2]]) {
    const SEG = 220, pos = [], kk = [], idx = [];
    for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), per = i % SEG;
      const ridge = hmax * ((kind ? 0.5 : 0.32) + (kind ? 0.5 : 0.68) * Math.pow(fbm(Math.cos((per / SEG) * 6.2832) * 2.6 + seed, Math.sin((per / SEG) * 6.2832) * 2.6 + seed, 4), 1.3)) * (kind ? 0.88 + 0.24 * noise(per * 0.35 + seed, seed) : 0.75 + 0.5 * noise(per * 0.9 + seed, seed));
      // Krönet är byggt lite för högt. Shadern skär sedan ut den riktiga, taggiga kammen ur det, så att silhuetten inte ser ut som raka streck.
      for (const [dr, k] of kind ? [[-64, -0.12], [-46, 0.3], [-24, 0.72], [0, 1.2], [90, 0.5]] : [[-260, -0.1], [-150, 0.3], [-60, 0.72], [0, 1.2], [120, 0.5]]) { pos.push(ca * (rad + dr), ridge * k, sa * (rad + dr)); kk.push(k, ridge / hmax); }
      if (i) { const k = i * 5; for (let j = 0; j < 4; j++) idx.push(k - 5 + j, k - 4 + j, k + j, k - 4 + j, k + 1 + j, k + j); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    // All detalj målas i shadern, utan en enda extra triangel: skog nertill, klippor med raviner, snö som ligger kvar i rännorna,
    // ljus och skugga efter solen, och blått dis som tätnar neråt och med avståndet.
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uHor: WU.uHor, uSun: WU.uSun, uSunCol: WU.uSunCol, uFog: WU.uFog, uHaze: { value: haze }, uSeed: { value: seed }, uH: { value: hmax }, uKind: { value: kind } },
      vertexShader: 'attribute vec2 aK; varying vec3 vN; varying vec3 vP; varying vec2 vK; void main(){ vN = normal; vP = position; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uHor, uSun, uSunCol, uFog; uniform float uHaze, uSeed, uH, uKind; varying vec3 vN; varying vec3 vP; varying vec2 vK;
float hs(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float x1 = mod(i.x + 1.0, per), x0 = mod(i.x, per);
  return mix(mix(hs(vec2(x0, i.y)), hs(vec2(x1, i.y)), f.x), mix(hs(vec2(x0, i.y + 1.0)), hs(vec2(x1, i.y + 1.0)), f.x), f.y); }
float fb(vec2 p, float per){ float s = 0.0, a = 0.5; for (int o = 0; o < 4; o++) { s += a * vn(p, per); p *= 2.0; per *= 2.0; a *= 0.5; } return s / 0.9375; }
void main(){
  float u = atan(vP.z, vP.x) / 6.2832 + 0.5, k = vK.x;
  vec2 p = vec2(u * 96.0, vP.y / 70.0 + uSeed);
  float cut = 1.0 + 0.13 * (fb(vec2(u * 170.0, uSeed), 170.0) - 0.5) + 0.03 * (vn(vec2(u * 900.0, uSeed + 4.0), 900.0) - 0.5);
  if (uKind > 1.5) cut = 1.0 + 0.08 * (fb(vec2(u * 40.0, uSeed), 40.0) - 0.5); else if (uKind > 0.5) cut = 1.0 + 0.1 * (fb(vec2(u * 120.0, uSeed), 120.0) - 0.5) + 0.035 * (vn(vec2(u * 2600.0, uSeed + 4.0), 2600.0) - 0.5);   // trädtoppar längs kammen
  if (k > cut) discard;
  float n = fb(p, 96.0), streak = fb(vec2(u * 330.0, vP.y / 95.0 + uSeed), 330.0), hk = vP.y / uH;
  vec3 tang = vec3(-vP.z, 0.0, vP.x) / length(vP.xz);
  float relief = fb(p + vec2(dot(uSun, tang), uSun.y) * 0.22, 96.0) - n + (fb(vec2(u * 330.0 + dot(uSun, tang) * 0.5, vP.y / 95.0 + uSeed), 330.0) - streak) * 0.6;
  vec3 nn = normalize(vN); float face = max(dot(nn, uSun), dot(-nn, uSun) * 0.35);
  float sunUp = smoothstep(-0.12, 0.18, uSun.y), diff = clamp(0.42 + 0.5 * face + relief * 2.6, 0.0, 1.0) * sunUp;
  vec3 forest = mix(vec3(0.07, 0.13, 0.09), vec3(0.13, 0.21, 0.12), n), rock = mix(vec3(0.2, 0.21, 0.25), vec3(0.4, 0.39, 0.39), streak) * (0.75 + 0.5 * n);
  float tree = smoothstep(0.42, 0.3, hk + (n - 0.5) * 0.22 + (streak - 0.5) * 0.1), snow = smoothstep(0.66, 0.8, hk + (streak - 0.5) * 0.4 + (n - 0.5) * 0.4) * smoothstep(1.02, 0.9, k / cut + (streak - 0.5) * 0.12 - 0.02 * step(0.5, n));
  if (uKind > 0.5 && uKind < 1.5) { float crown = vn(vec2(u * 2600.0, vP.y / 4.5 + uSeed), 2600.0), glade = fb(vec2(u * 60.0, vP.y / 90.0 + uSeed + 3.0), 60.0);
    forest = mix(vec3(0.025, 0.065, 0.04), vec3(0.11, 0.2, 0.08), clamp(n * 0.4 + crown * 0.75 - 0.05, 0.0, 1.0)); forest = mix(forest, vec3(0.15, 0.22, 0.08), smoothstep(0.55, 0.75, glade) * 0.5);   // ljusare lövskog och gläntor här och där
    tree = 1.0 - smoothstep(0.78, 0.95, hk + (n - 0.5) * 0.5) * 0.7; snow = 0.0; relief = fb(p + vec2(dot(uSun, tang), uSun.y) * 0.22, 96.0) - n + (crown - 0.5) * 0.07; diff = clamp(0.4 + 0.45 * face + relief * 2.4, 0.0, 1.0) * sunUp; }
  vec3 alb = mix(mix(rock, forest, tree), vec3(0.93, 0.95, 0.98), snow);
  vec3 sky = uHor * vec3(0.5, 0.58, 0.72);                                   // skuggorna får himlens blå ljus
  vec3 c = alb * (sky * (0.75 + 0.25 * n) + uSunCol * diff * 0.95);
  c += uSunCol * snow * pow(diff, 3.0) * 0.12;                               // snön glittrar till i solen
  float mist = (uKind > 0.5 ? smoothstep(0.13, 0.0, hk) * 0.32 : smoothstep(0.42, -0.02, hk) * 0.55) * (0.7 + 0.6 * vn(vec2(u * 60.0, uSeed + 9.0), 60.0));   // dis i dalarna
  c = mix(c, uFog, clamp(uHaze + mist, 0.0, 0.96));
  if (uKind < 0.5) c = mix(c, uHor, smoothstep(0.05, -0.08, hk)); else c = mix(c, uFog, smoothstep(0.06, -0.04, hk) * 0.7);                             // foten smälter in i horisonten
  // Mjuka blå höjder i dis: bara en lugn silhuett som ger djup, utan detaljer som kan se påklistrade ut.
  if (uKind > 1.5) c = mix(mix(uFog * vec3(0.7, 0.8, 0.98), uFog, smoothstep(0.75, 0.0, hk)), uHor, uHaze);
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = -5; scene.add(m); out.push(m);
  }
  return out;
}

// Himlen ritas helt i en shader: en mjuk övergång från horisont till zenit, sol med dis runt, och moln
// som byggs av brus, driver långsamt och får ljus från solens håll.
function buildSky(scene, detail) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: { OCT: detail ? 5 : 3 },
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uLit: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uTime: { value: 0 }, uCover: { value: 0.5 }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunCol, uLit, uDark; uniform float uTime, uCover, uNight; varying vec3 vDir;
float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++){ s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uTop, 1.0 - exp(-h * 3.4));
  c = mix(c, uHor * 1.04, exp(-h * 14.0) * 0.6);                          // dis vid horisonten
  c += uSunCol * (pow(s, 900.0) * 3.0 + pow(s, 60.0) * 0.28 + pow(s, 6.0) * 0.16);
  float starA = 0.0;
  if (uNight > 0.01 && d.y > 0.0) {   // stjärnor, och ibland ett stjärnfall
    vec2 su = d.xz / (d.y + 0.35) * 150.0, cell = floor(su); float hs = hash(cell);
    starA = step(0.985, hs) * smoothstep(0.45, 0.1, length(fract(su) - 0.5)) * (0.6 + 0.4 * sin(uTime * 2.0 + hs * 90.0)) * smoothstep(0.03, 0.3, d.y);
    float ft = fract(uTime / 27.0), fk = floor(uTime / 27.0); vec2 fa = vec2(hash(vec2(fk, 1.0)) - 0.5, hash(vec2(fk, 7.0)) - 0.5) * 1.6, sv = d.xz / (d.y + 0.35);
    if (ft < 0.035) { float q = ft / 0.035; for (int i = 0; i < 6; i++) { vec2 sp = fa + vec2(0.9, 0.35) * (q - float(i) * 0.02); starA += smoothstep(0.022, 0.0, length(sv - sp)) * (1.0 - float(i) * 0.15) * 1.6; } }
  }
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.14) * 0.9 + uTime * vec2(0.008, 0.003);
    float n = fbm(uv) + 0.22 * fbm(uv * 3.7 - uTime * 0.006) - 0.11;
    float cov = smoothstep(uCover, uCover + 0.2, n);
    float n2 = fbm(uv + normalize(uSun.xz + vec2(1e-4)) * 0.16);
    float lit = clamp(0.62 + (n - n2) * 2.6, 0.0, 1.0) * (1.0 - 0.35 * smoothstep(uCover + 0.1, uCover + 0.45, n));
    vec3 cc = mix(uDark, uLit, lit) + uSunCol * pow(s, 5.0) * 0.22;
    cc += uSunCol * cov * (1.0 - cov) * pow(s, 3.0) * 1.5;                // molnens kanter lyser upp mot solen
    cc = mix(uHor, cc, smoothstep(0.0, 0.22, d.y));                        // molnen bleknar bort mot horisonten
    c = mix(c, cc, cov * smoothstep(0.015, 0.1, d.y) * 0.94);
    starA *= 1.0 - cov;
  }
  c += vec3(0.9, 0.93, 1.0) * starA * uNight;
  gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 20), mat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  scene.add(sky);
  return { sky, mat };
}
function buildTufts(scene, count, dense) {
  if (!count) return null;
  const v = [], R = rng(3);
  for (let b = 0; b < 7; b++) {
    const a = R() * 6.28, r = 0.04 + R() * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.13 + R() * 0.15, w = 0.028, lx = (R() - 0.5) * 0.12, lz = (R() - 0.5) * 0.12;
    v.push(x - w, 0, z, x + w, 0, z, x + lx, h, z + lz, x + w, 0, z, x - w, 0, z, x + lx, h, z + lz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), count);
  const base = [], cols = [], FL = ['#f4f1ea', '#f2c230', '#e58fb0', '#b98be0'].map(c => new THREE.Color(c));
  for (let i = 0; i < count; i++) {
    base.push([R() * 80, R() * 80, R() * 6.28, 0.8 + R() * 0.9, R(), (R() * 4) | 0]);
    const k = R(), col = new THREE.Color().setRGB(0.3 + k * 0.14, 0.5 + k * 0.1, 0.2 + k * 0.08, THREE.SRGBColorSpace); cols.push(col); im.setColorAt(i, col);
  }
  im.frustumCulled = false;
  scene.add(im);
  const o = new THREE.Object3D(); let lx = 1e9, lz = 1e9;
  let skipT = 0;
  return { im, update(px, pz) {
      // Med det täta gräset behövs tuvorna bara för ängens blommor. Långt från ängen görs ingenting alls.
      if (dense) { const far = Math.hypot(px - Z.meadow.x, pz - Z.meadow.z) > Z.meadow.r + 45; im.visible = !far; if (far) return; }
      if ((skipT ^= 1) && dense) return;   // varannan bild räcker
    if (Math.hypot(px - lx, pz - lz) < 3) return;
    lx = px; lz = pz;
    for (let i = 0; i < count; i++) {
      const b = base[i], x = px + ((((b[0] - px) % 80) + 120) % 80) - 40, z = pz + ((((b[1] - pz) % 80) + 120) % 80) - 40, h = heightAt(x, z);
      const fade = smooth(40, 30, Math.hypot(x - px, z - pz));
      const fl = b[4] < 0.5 && Math.hypot(x - Z.meadow.x, z - Z.meadow.z) < Z.meadow.r, ok = fl || !dense ? (surfaceAt(x, z, h) === 'grass' ? 1 : 0) : 0;   // med det täta gräset behövs bara blommorna
      o.position.set(x, h, z); o.rotation.y = b[2]; o.scale.setScalar(Math.max(0.0001, b[3] * fade * ok * (fl ? 1.25 : 1))); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, fl ? FL[b[5]] : cols[i]);
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
  } };
}

// Vad som växer i en punkt: markens höjd, hur högt gräset är, hur tätt det blommar, blommans färg och (utanför mitten) markens färg.
// Läses av grass.js i ett litet rutnät runt ryttaren. s = 0 betyder kal mark. force: strån även där marken inte är grön (säd, ljung och strandgräs).
export function coverAt(x, z, o) { const h = terrainAt(x, z), r2 = x * x + z * z; o.h = h; o.s = 0; o.bloom = 0; o.hue = 0; o.force = 0; const B = r2 > 672400 ? biomeAt(x, z) : null, out = Math.max(Math.abs(x), Math.abs(z)) > SIZE / 2 - 8;
  o.col = null; if (x > 2600) return o;
  if (out) { const st = Math.min(1, (Math.abs(terrainAt(x + 3, z) - h) + Math.abs(terrainAt(x, z + 3) - h)) / 3); o.col = biomeColor(x, z, h, smooth(0.22, 0.6, st)); if (st > 0.85) return o; }
  const tuft = noise(x * 0.045 + 8, z * 0.045 + 3), wide = noise(x * 0.011 + 2, z * 0.011 + 40); let s = 0.7 + 0.75 * smooth(0.45, 0.85, wide) + 0.3 * tuft, bl = bloomAt(x, z);
  if (!B || B.k < 0.02) { if (h < 1.0 || forestAt(x, z) > 0.52) bl = null; o.s = s; if (bl) { o.bloom = bl.k; o.hue = bl.hue; o.s = s + 0.35 * bl.k; } return o; }
  const l = levelAt(x, z); if ((l !== null && h < l + 0.2) || h > (B.fjall > 0.5 ? 160 : 78)) return o; if (roadDist(x, z) < 2.1 || laneDist(x, z) < 0.35) return o; { const c = landPaint(x, z, h, 0); if (c && c[3] > 0.45 && c[1] < c[0] + 8) return o; }
  if (Math.abs(x - 1338) < 14 && Math.abs(z - 14) < 14) return o;
  if (B.kust > 0.5) { if (z > 1250) { if (h < 2.6 || (o.col && o.col[0] > 196)) return o; s *= smooth(2.6, 5, h) * (1.15 + 0.9 * tuft); if (z > 1380) bl = null; } o.force = 1; }
  else if (B.hed > 0.5) { const f = fieldAt(x, z), vd = vilDist(x, z); o.force = 1; if (vd > 88 && f.edge > 3.6) { if (f.kind === 'korn') { s = 2.3 + 0.25 * tuft; bl = null; } else if (f.kind === 'ljung') { s = 0.9 + 0.3 * tuft; bl = { k: 0.35 + 0.6 * smooth(0.65, 0.35, fbm(x * 0.02, z * 0.02 + 30, 2)), hue: 3 }; } else s *= 1.15; } else s = 0.8 + 0.5 * tuft; }
  else if (B.skog > 0.5) { bl = bl && tuft > 0.5 ? { k: bl.k * 0.4, hue: 2 } : null; s *= 0.8; o.force = 1; } else { o.force = 1; const hi = smooth(52, 74, h), pat = smooth(0.32, 0.46, noise(x * 0.028 + 9, z * 0.028 + 2)); s = lerp(s, 0.62 * pat * smooth(160, 130, h), hi); if (hi > 0.5) bl = pat > 0.6 && tuft > 0.45 ? { k: 0.4, hue: tuft > 0.7 ? 3 : 2 } : null; }
  const fa = hayAt(x, z, 0.5); if (fa) { s = 0.75; bl = bl || { k: 0.25, hue: 2 }; const u = (x - fa.x) * fa.c - (z - fa.z) * fa.s - fa.barn.u, v = (x - fa.x) * fa.s + (z - fa.z) * fa.c - fa.barn.v; if (Math.abs(u) < fa.barn.hw + 0.5 && Math.abs(v) < fa.barn.hd + 0.5) return o; }
  if (vilDist(x, z) < 75) { s = Math.min(s, 0.85); if (bl) bl.k *= 0.4; }
  if (bl) { o.bloom = bl.k; o.hue = bl.hue; } o.s = s; return o; }

// Högt gräs på fälten. Det vajar i vinden och viker undan där hästen går.
export function tallAt(x, z) {
  if (Math.abs(x - 1338) < 17 && Math.abs(z - 14) < 17) return false;   // marknadsplatsen i Ljungtorp
  if (Math.hypot(x - Z.meadow.x, z - Z.meadow.z) < Z.meadow.r) return true;
  if (fbm(x * 0.011 + 7, z * 0.011 + 3, 2) < 0.56 || forestAt(x, z) > 0.5 || villageAt(x, z, 78) || hayAt(x, z, 1) || laneDist(x, z) < 1 || (x > 860 && fieldAt(x, z).kind !== 'vall')) return false;
  return Math.hypot(x, z) > 60 && rectDist(x, z, Z.arena) > 12 && trackDist(x, z) > RO + 10 && rectDist(x, z, Z.pasture) > 6 && pathDist(x, z) > 3.5;
}
function buildTall(scene, count) {
  if (!count) return null;
  const v = [], R = rng(31);
  for (let b = 0; b < 10; b++) {
    const a = R() * 6.28, r = R() * 0.42, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.65 + R() * 0.55, w = 0.035, lx = (R() - 0.5) * 0.3, lz = (R() - 0.5) * 0.3, ca = R() * 3.14, wx = Math.cos(ca) * w, wz = Math.sin(ca) * w;
    v.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz, x + wx, 0, z + wz, x - wx, 0, z - wz, x + lx, h, z + lz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const nrm = new Float32Array(v.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const mat = new THREE.MeshLambertMaterial(), uni = { uT: { value: 0 }, uP: { value: new THREE.Vector3() } };
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uni.uT; s.uniforms.uP = uni.uP;
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uT; uniform vec3 uP; varying float vTy;\nvoid main() { vTy = position.y;').replace('#include <begin_vertex>',
      'vec3 transformed = vec3( position );\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz; float sc = length( instanceMatrix[0].xyz ); float hh = position.y;\n float wv = sin( uT * 1.7 + ip.x * 0.35 + ip.z * 0.27 ) * 0.10 + sin( uT * 3.1 + ip.x * 1.3 ) * 0.04 + 0.3 * smoothstep( 0.35, 1.0, sin( dot( ip.xz, vec2( 0.052, 0.031 ) ) - uT * 1.25 + 2.2 * sin( ip.z * 0.019 + uT * 0.17 ) ) );\n vec2 away = ip.xz + position.xz * sc - uP.xz; float dd = max( length( away ), 0.05 ); float push = ( 1.0 - smoothstep( 0.5, 2.0, dd ) ) * 0.8;\n transformed.x += hh * ( wv + push * away.x / dd ); transformed.z += hh * ( wv * 0.6 + push * away.y / dd ); transformed.y -= hh * push * 0.5;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vTy;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.42, 1.12, smoothstep(0.0, 0.85, vTy));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');   // mörkt nere vid roten, ljust i topparna
  };
  const im = new THREE.InstancedMesh(geo, mat, count), base = [], col = new THREE.Color();
  for (let i = 0; i < count; i++) { base.push([R() * 100, R() * 100, 0.8 + R() * 0.6]); const k = R(); col.setRGB(0.36 + k * 0.2, 0.54 + k * 0.12, 0.17 + k * 0.08, THREE.SRGBColorSpace); im.setColorAt(i, col); }
  im.frustumCulled = false; im.receiveShadow = true; scene.add(im);
  const o = new THREE.Object3D(), base0 = Array.from(im.instanceColor.array); let lx = 1e9, lz = 1e9, lk = '';
  return { uni, update(px, pz) {
    if (Math.hypot(px - lx, pz - lz) < 4) return;
    lx = px; lz = pz;
    for (let i = 0; i < count; i++) {
      const b = base[i], x = px + ((((b[0] - px) % 100) + 150) % 100) - 50, z = pz + ((((b[1] - pz) % 100) + 150) % 100) - 50;
      const ok = x < 2900 && tallAt(x, z) && surfaceAt(x, z) === 'grass', fade = smooth(50, 38, Math.hypot(x - px, z - pz));
      o.position.set(x, ok ? heightAt(x, z) : -50, z); o.scale.setScalar(ok ? Math.max(0.001, b[2] * fade) : 0.001); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    // Stråna tar färg efter området: mörkare i Storskogen, blekare vid havet.
    const B = biomeAt(px, pz), w = B.k, kr = lerp(1, B.skog * 0.42 + B.kust * 1.25 + B.fjall * 0.85 + B.hed, w), kg = lerp(1, B.skog * 0.55 + B.kust * 1.1 + B.fjall * 0.85 + B.hed, w), kb = lerp(1, B.skog * 0.6 + B.kust * 1.2 + B.fjall * 0.9 + B.hed, w), key = kr.toFixed(2) + kg.toFixed(2);
    if (key !== lk) { lk = key; const a = im.instanceColor.array; for (let i = 0; i < a.length; i += 3) { a[i] = base0[i] * kr; a[i + 1] = base0[i + 1] * kg; a[i + 2] = base0[i + 2] * kb; } im.instanceColor.needsUpdate = true; }
  } };
}

// På svagare enheter kastar bara hästar, ryttare och enstaka föremål nära ryttaren skugga. Träd och staket gör det inte.
let LITE = false, treesSolid = false;
export function buildWorld(scene, q) {
  LITE = !!q.lite;
  const terrain = buildTerrain(q);
  const outerG = buildOuter(terrain, q); scene.add(terrain); scene.add(outerG); const fineLod = buildFine(scene, terrain, outerG, q.lite ? 260 : q.shadow >= 2048 ? 700 : 420);
  // Träden ute i områdena tar emot, precis som i mitten. På svagare enheter ritas vartannat träd, och då är det bara de som tar emot.
  if (!treesSolid) { treesSolid = true; for (const L of [BIOME_TREES, EDGE_TREES]) L.forEach((t, i) => { if (!LITE || i % 2 === 0) addCollider(t.x, t.z, 0.3 * t.s); }); }
  // Havet söder om kusten: samma vatten som i sjön, i ett glest rutnät som vet djupet i varje punkt.
  // Rutnätet är tätare vid klipporna, öarna och sandbanken.
  let sea; { const fine = LITE ? 16 : 6, line = (a, b, c, d, st) => { const o = []; for (let v = a; v < c; v += Math.min(50, c - v)) o.push(v); for (let v = c; v < d; v += st) o.push(v); for (let v = d; v < b; v += Math.min(50, b - v)) o.push(v); o.push(b); return o; };
    const xs = line(-OUT / 2, OUT / 2, -1200, 1200, fine * 2).concat([]).filter(v => v < -540 || v > 420), xf = []; for (let v = -540; v <= 420; v += fine) xf.push(v); const X = xs.concat(xf).sort((p, q) => p - q), Zs = line(1100, 2600, 1440, 1860, fine), pos = new Float32Array(X.length * Zs.length * 3), dep = new Float32Array(X.length * Zs.length), nor = new Float32Array(pos.length), idx = [], nx = X.length;
    for (let j = 0, k = 0; j < Zs.length; j++) for (let i = 0; i < nx; i++, k++) { pos[k * 3] = X[i]; pos[k * 3 + 2] = Zs[j]; nor[k * 3 + 1] = 1; dep[k] = WATER_Y - terrainAt(X[i], Zs[j]); if (i && j) idx.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); sg.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); sg.setIndex(idx);
    const me = MOB(sg, waterMaterial(0), scene); me.position.set(0, WATER_Y, 0); me.frustumCulled = false; sea = { mesh: me, mirror: { x: 0, z: 2250, r: 760, y: WATER_Y, mat: me.material, mesh: me } }; MIRRORS.push(sea.mirror); }
  // Sjön: ett rutnät som vet hur djupt det är i varje punkt, så att kanten mot stranden blir mjuk.
  const wg = new THREE.PlaneGeometry((Z.lake.r + 30) * 2, (Z.lake.r + 30) * 2, 72, 72); wg.rotateX(-Math.PI / 2);
  { const wp = wg.attributes.position, dep = new Float32Array(wp.count); for (let i = 0; i < wp.count; i++) dep[i] = WATER_Y - terrainAt(wp.getX(i) + Z.lake.x, wp.getZ(i) + Z.lake.z); wg.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); }
  const water = MOB(wg, waterMaterial(0), scene); water.position.set(Z.lake.x, WATER_Y, Z.lake.z); MIRRORS.push({ x: Z.lake.x, z: Z.lake.z, r: Z.lake.r, y: WATER_Y, mat: water.material, mesh: water });
  const land = buildLand(scene, { waterMaterial, MIRRORS, terrainAt, lite: LITE, addCollider, WU, free: clearRamp }), sites = buildSites(scene, { terrainAt, lite: LITE });
  const treeBase = buildTrees(scene, q.trees), treeChunks = [];
  loadModels(scene, treeBase, treeChunks, q);
  const wild = buildWild(scene, { terrainAt, lite: LITE, FENCEP, WALLP, HAYS, dist: q.treeDist }); buildFences(scene); buildStable(scene); buildReeds(scene); buildMountains(scene); buildLandmarks(scene); buildPonds(scene);
  const { markers, fx } = buildJumps(scene), extras = buildExtras(scene, water.material), skyO = buildSky(scene, q.shadow >= 2048), grass = q.grass && GROUND.map && GROUND.det ? buildGrass(scene, { fancy: q.shadow >= 4096, petals: q.shadow >= 2048, map: GROUND.map, det: GROUND.det, cover: coverAt, size: SIZE, waterY: WATER_Y, rng: rng(909), wind: WIND, near: q.grass[0], far: q.grass[1], ponds: PONDS.map(p => ({ x: p.x, z: p.z, r: p.r + 0.6 })) }) : null, tufts = buildTufts(scene, q.tufts, !!grass), tall = buildTall(scene, q.tall);
  const hemi = new THREE.HemisphereLight('#a9c8ff', '#8f8a5a', 2.4), sun = new THREE.DirectionalLight('#ffffff', 2.4);
  scene.add(hemi, sun, sun.target);
  if (q.shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow);
    // Skuggkartan täcker ett mindre område tätt kring ryttaren, så att ben, svans och ryttare får egna, skarpa skuggor.
    const c = sun.shadow.camera, e = q.lite ? 9 : q.shadow >= 4096 ? 36 : 30; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 300; sun.shadow.radius = q.shadow >= 4096 ? 1.6 : 1.3;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
  }
  scene.fog = new THREE.Fog('#cfe3f5', 260, q.fog); WU.uFog.value = scene.fog.color;
  const C = (a, b, t, out) => out.set(a).lerp(_c.set(b), t), _c = new THREE.Color(), _c2 = new THREE.Color(), dir = new THREE.Vector3(), _sf = new THREE.Vector3(), _lx = new THREE.Vector3(), _ly = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  // Himlen som ljuskälla: himlen ritas av till en liten omgivningsbild, som sedan lyser upp och speglas i häst, ryttare och utrustning.
  let pm = null, envRT = null, envScene = null;
  function makeEnv(renderer) { try {
    if (!pm) { pm = new THREE.PMREMGenerator(renderer); envScene = new THREE.Scene(); const sm = skyO.mat, em = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, defines: sm.defines, uniforms: sm.uniforms, vertexShader: sm.vertexShader, fragmentShader: sm.fragmentShader.replace(/\}\s*$/, '  gl_FragColor.rgb *= 0.5;\n}') });
      envScene.add(new THREE.Mesh(skyO.sky.geometry, em)); const gr = new THREE.Mesh(new THREE.CircleGeometry(900, 24), new THREE.MeshBasicMaterial({ color: '#1f3312' })); gr.rotation.x = -Math.PI / 2; gr.position.y = -6; envScene.add(gr); }
    const rt = pm.fromScene(envScene, 0, 1, 20000); scene.environment = rt.texture; if (envRT) envRT.dispose(); envRT = rt; } catch (e) { /* utan omgivningsljus ser det ut som förut */ } }
  // Spegling i sjön: världen ritas en gång till, upp och ner, och läggs i vattnet. Bara nära sjön, och bara där datorn orkar.
  const RF = { rt: null, cam: new THREE.PerspectiveCamera(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y - 0.02), n: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(), v: new THREE.Vector3(), t: new THREE.Vector3(), l: new THREE.Vector3(), m: new THREE.Matrix4() };
  function reflect(renderer, camera) {
    // Spegelbilden gäller en vattenyta i taget: den som ligger närmast kameran. Ån lutar, så där används höjden just där man står.
    const cx = camera.position.x, cz = camera.position.z; let best = null, bd = 260, by = 0;
    for (const b of MIRRORS) { let d, y; if (b.flow) { d = Math.hypot(cx - b.x, cz - b.z); if (d > 110) continue; const fa = flowAt(cx, cz); if (!fa) continue; d = fa.d + 35 + d * 0.01; y = fa.y; } else if (b.river) { const ra = riverAt(cx, cz); if (!ra) continue; d = ra.d + 35; y = ra.bed - 0.05; /* sjö och damm går före ån när båda är nära */ } else { d = Math.hypot(cx - b.x, cz - b.z) - b.r; y = b.y; } if (d < bd && camera.position.y > y + 0.3) { bd = d; best = b; by = y; } }
    for (const b of MIRRORS) b.mat.uniforms.uMirror.value = b === best ? 1 : 0;
    if (!best) { WU.uReflOn.value = 0; return; }
    RF.plane.constant = -by - 0.02;
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); if (!RF.rt) RF.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }); const rw = Math.max(64, Math.floor(sz.x / 2)), rh = Math.max(64, Math.floor(sz.y / 2)); if (RF.rt.width !== rw || RF.rt.height !== rh) RF.rt.setSize(rw, rh);
    const c = RF.cam; RF.p.set(camera.position.x, by, camera.position.z);
    RF.v.subVectors(RF.p, camera.position).reflect(RF.n).negate().add(RF.p);                       // kamerans läge speglat i vattenytan
    RF.l.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position); RF.t.subVectors(RF.p, RF.l).reflect(RF.n).negate().add(RF.p);
    c.position.copy(RF.v); c.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(RF.n); c.lookAt(RF.t); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    WU.uReflVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const sa = renderer.shadowMap.autoUpdate, cp = renderer.clippingPlanes, tg = renderer.getRenderTarget(); for (const b of MIRRORS) b.mesh.visible = false; WU.uReflOn.value = 0; renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [RF.plane];
    renderer.setRenderTarget(RF.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(tg);
    renderer.clippingPlanes = cp; renderer.shadowMap.autoUpdate = sa; for (const b of MIRRORS) b.mesh.visible = true; WU.uReflTex.value = RF.rt.texture; WU.uReflOn.value = 1; }
  return { terrain, water, markers, sun, makeEnv, reflect, lantern: sites.lantern, ringBell: sites.ring,
    knock(id) { if (fx[id]) fx[id].t = 0; },
    hideFind(id) { if (extras.finds[id]) extras.finds[id].visible = false; },
    update(dt, tod, focus, camPos, wx = { cover: 0.3, haze: 0 }) {
      extras.blades.rotation.z += dt * 0.5; land.update(dt, focus, tod, wx.px || 900); sites.update(dt, focus, wx); for (const a of APPLES) a.o.visible = Math.hypot(a.x - focus.x, a.z - focus.z) < 260; fineLod(focus.x, focus.z); wild.update(camPos.x, camPos.z);
      { const l = TIDE.level; sea.mesh.position.y = l; sea.mesh.material.uniforms.uDy.value = l; sea.mirror.y = l; }
      // Träd nära kameran ritas i full detalj, träd längre bort i enklare varianter. Bytet sker ruta för ruta,
      // med lite marginal så att en ruta inte växlar fram och tillbaka.
      for (const c of treeChunks) { const d = Math.hypot(c.x - camPos.x, c.z - camPos.z);
        if (!c.sets) { const v = Math.hypot(c.x - focus.x, c.z - focus.z) < c.far + 150; if (v !== c.cur) { c.cur = v; for (const m of c.ms) m.visible = v; } continue; }
        // En nivå ritas så länge något träd i rutan kan ligga inom dess avstånd. Själva övergången sköter varje träd för sig, i sin shader.
        const a = d - c.hh, b = d + c.hh, v = (a < c.lod[0] + c.band ? 1 : 0) | (b > c.lod[0] && a < c.lod[1] + c.band ? 2 : 0) | (b > c.lod[1] && a < c.far + 150 ? 4 : 0);
        if (v !== c.cur) { c.cur = v; c.sets.forEach((set, k) => { const on = !!(v & (1 << k)); for (const m of set) m.visible = on; }); } }
      if (extras.fall) extras.fall.material.map.offset.y += dt * 0.9;
      for (const k in extras.finds) extras.finds[k].children[extras.finds[k].children.length - 1].position.y = 1.15 + Math.sin(tod * 4000 + k) * 0.08;
      for (const f of fx) if (f && f.t >= 0) {
        f.t += dt;
        const k = Math.min(1, f.t / 0.35);
        f.top.position.set(0, -f.drop * k * k, 0.5 * k); f.top.rotation.y = 0.18 * k;
        if (f.t > 7) { f.t = -1; f.top.position.set(0, 0, 0); f.top.rotation.y = 0; }
      }
      const k = 0.5 - 0.5 * Math.cos(tod * Math.PI * 2), elev = lerp(0.16, 0.84, k), az = 1.6 + tod * 1.25, warm = smooth(0.55, 0.18, elev);
      dir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az));
      // Skuggkartan. Ute följer den ryttaren, inne i stallet ligger den still över hela byggnaden, så att taket skuggar
      // allt där inne och solen bara faller in genom dörren. Den flyttas i hela bildpunkter, sedda från solen, så att
      // skuggornas kanter ligger stilla när man rör sig.
      { const inB = (wx.indoor || 0) > 0.5 && !wx.room, e = inB ? 31 : q.lite ? 9 : q.shadow >= 4096 ? 36 : 30, sc = sun.shadow.camera;
        if (q.shadow && sc.right !== e) { sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.near = 1; sc.far = 300; sc.updateProjectionMatrix(); }
        _sf.copy(focus); if (inB) _sf.set(Z.barn.x, Z.stable.h, Z.barn.z);
        if (q.shadow) { const ts = (2 * e) / q.shadow; _lx.crossVectors(_up, dir).normalize(); _ly.crossVectors(dir, _lx).normalize();
          const a1 = Math.round(_sf.dot(_lx) / ts) * ts, a2 = Math.round(_sf.dot(_ly) / ts) * ts, a3 = _sf.dot(dir);
          _sf.set(0, 0, 0).addScaledVector(_lx, a1).addScaledVector(_ly, a2).addScaledVector(dir, a3); } }
      sun.position.copy(_sf).addScaledVector(dir, 120); sun.target.position.copy(_sf);
      // Varm sol och blåare skuggor: himlens ljus är svalare och svagare, så att skuggorna får färg och djup.
      C('#fff0d2', '#ffc27c', warm, sun.color); sun.intensity = lerp(4.1, 3.4, warm);
      C('#a9c8ff', '#ffd9b8', warm * 0.8, hemi.color); hemi.intensity = lerp(1.95, 1.9, warm);   // himlen lyser upp skuggorna, så att de blir blågrå i stället för svarta
      const u = skyO.mat.uniforms;
      C('#1560d8', '#3f78d4', warm, u.uTop.value); C('#a6d0fb', '#f6dcbc', warm, u.uHor.value);   // klarblå himmel på dagen
      C('#fff6e0', '#ffcf8a', warm, u.uSunCol.value); u.uSun.value.copy(dir);
      if (tod > 0.82) u.uHor.value.lerp(_c.set('#f7965a'), smooth(0.82, 0.97, tod) * 0.7);
      // Natten: en kort stund mellan skymning och gryning med månljus, stjärnor och mörkblå himmel.
      const night = clamp(smooth(0.955, 0.985, tod) + smooth(0.035, 0.008, tod), 0, 1);
      if (night > 0) {
        sun.color.lerp(_c.set('#9db4ff'), night); sun.intensity *= 1 - 0.6 * night; hemi.color.lerp(_c.set('#5570b8'), night); hemi.intensity = lerp(hemi.intensity, 1.25, night);
        u.uTop.value.lerp(_c.set('#040817'), night); u.uHor.value.lerp(_c.set('#1a2748'), night); u.uSunCol.value.lerp(_c.set('#cfdcff'), night);
        u.uLit.value.lerp(_c.set('#3b4668'), night); u.uDark.value.lerp(_c.set('#141a30'), night);
      }
      u.uNight.value = night; NIGHT.value = night;
      if (IMP_WAIT.length) for (let k = IMP_WAIT.length - 1; k >= 0; k--) if (IMP_WAIT[k]()) IMP_WAIT.splice(k, 1); WIND.value += dt;
      scene.fog.color.copy(u.uHor.value).lerp(_c.set('#7fa3d4'), (0.62 - 0.3 * warm) * (1 - night)).multiplyScalar(1 - 0.1 * (1 - night));   // blått dis på avstånd
      WU.uTop.value.copy(u.uTop.value); WU.uHor.value.copy(u.uHor.value); WU.uSun.value.copy(dir); WU.uSunCol.value.copy(u.uSunCol.value); WU.uTime.value += dt;
      // Morgondimma som lättar under förmiddagen.
      { const mist = smooth(0.15, 0.03, tod); scene.fog.near = lerp(170, 25, mist); scene.fog.far = lerp(q.fog, 230, mist); const my = land.myr(focus.x, focus.z); if (my > 0) { scene.fog.near = lerp(scene.fog.near, 18, my); scene.fog.far = Math.min(scene.fog.far, lerp(scene.fog.far, lerp(260, 150, mist), my)); } }
      C('#ffffff', '#ffd9b0', warm, u.uLit.value); C('#9fb2cc', '#b98f8c', warm, u.uDark.value);
      u.uTime.value += dt;
      // Vädret: moln som kommer och går, och ibland ett mjukt dis som lägger sig över landskapet och ger djup.
      { const cv = wx.cover, over = smooth(0.55, 0.95, cv), hz = wx.haze || 0;
        u.uCover.value = lerp(0.62, 0.3, cv);
        sun.intensity *= 1 - 0.5 * over - 0.18 * hz; hemi.intensity *= 1 + 0.4 * over + 0.2 * hz; sun.color.lerp(_c.set('#dfe6ee'), over * 0.5); hemi.color.lerp(_c.set('#c3cbd6'), over * 0.4);
        u.uTop.value.lerp(_c.set('#8a96a6').multiplyScalar(1 - 0.75 * night), over * 0.55); u.uHor.value.lerp(_c.set('#c2cad3').multiplyScalar(1 - 0.75 * night), over * 0.55);
        u.uLit.value.lerp(_c.set('#d3d8de').multiplyScalar(1 - 0.7 * night), over * 0.5); u.uDark.value.lerp(_c.set('#7b8490').multiplyScalar(1 - 0.7 * night), over * 0.45); u.uSunCol.value.multiplyScalar(1 - 0.6 * over);
        // Diset: ljust och lite varmt i solen, tätare ju längre bort man tittar.
        u.uHor.value.lerp(_c.copy(u.uSunCol.value).lerp(_c2.set('#e8eef2'), 0.75).multiplyScalar(1 - 0.8 * night), hz * 0.55); u.uTop.value.lerp(u.uHor.value, hz * 0.3);
        scene.fog.color.lerp(u.uHor.value, Math.max(over * 0.8, hz)); scene.fog.near = lerp(scene.fog.near, 12, hz * 0.9); scene.fog.far = lerp(scene.fog.far, 520, hz * 0.85);
        { const v = wx.veil || 0; if (v > 0.001) { scene.fog.near = lerp(scene.fog.near, 5, v); scene.fog.far = lerp(scene.fog.far, wx.veilFar, v); } }
        WU.uTop.value.copy(u.uTop.value); WU.uHor.value.copy(u.uHor.value); WU.uSunCol.value.copy(u.uSunCol.value); }
      // Inomhus: solen når inte in. Ljuset blir dämpat och varmt, och lamporna gör resten.
      { const ind = wx.indoor || 0; if (ind > 0.001) { if (wx.room) sun.intensity *= 1 - 0.95 * ind;   // stugorna är slutna rum
          hemi.intensity *= 1 - 0.5 * ind; hemi.color.lerp(_c.set('#ffd2a0'), 0.5 * ind); } }
      skyO.sky.position.copy(camPos);
      if (grass) grass.update(focus, focus, [HOME.on.bana ? { x: HOME.x + 27, z: HOME.z + 3, hw: 11, hd: 19 } : null, { x: Z.barn.x, z: Z.barn.z, hw: Z.barn.hw + 0.4, hd: Z.barn.hd + 0.4 }]);
      if (tufts) tufts.update(focus.x, focus.z);
      if (tall) { tall.update(focus.x, focus.z); tall.uni.uT.value += dt; tall.uni.uP.value.copy(focus); }
    } };
}

// Världen: terräng, platser, träd, staket, hinder, himmel och ljus.
import * as THREE from 'three';
import { fjarrSkuggor } from './fjarr.js?v=1798898220';
import { setView, urvalet, thinNya, settle, shadeCull, fuse, thinned, thin, thinAll, tiles } from './urval.js?v=1798898220';
import { kit, mats, NIGHT, gableRoof, leanRoof, windowAt, doorAt, lanternAt, chimneyAt, woodStack, flowerTub, roundBale } from './build.js?v=1798898220';
import { tr, getLang } from './i18n.js?v=1798898220';
import { buildGrass, GRASS_CLR } from './grass.js?v=1798898220';
import { clamp, lerp, smooth, rng, noise, fbm, segDist, touch, andas } from './util.js?v=1798898220';
import { buildDalar } from './dalar.js?v=1798898220';
import { backlit, ditherLod, CLOUD, SHADE, SHADE_GLSL, SNOW } from './fx.js?v=1798898220';
export { SNOW };
import { STENAR, addSten } from './stenar.js?v=1798898220';
import { buildTacke, TACKE } from './tacke.js?v=1798898220';
import { buildSno } from './sno.js?v=1798898220';
import { YTA, SPAR, SPAR_GLSL, loadYta, MARK_PRE, MARK_MAIN, MARK_SPAR, MARK_GLOW, stenMaterial } from './mark.js?v=1798898220';
import { block } from './natur.js?v=1798898220';
import { backe, backeK, iBacke, backeFarg, placera, vaggKrock } from './backar.js?v=1798898220';
import { buildBackar } from './backarview.js?v=1798898220';
import { farTree, shadeCrown, treeShadeMap } from './fartrees.js?v=1798898220';
import { hillsHed, hillsSkog, hillMask, HILL_RIVER, shape, wantsFine, landPaint, levelAt, standAt, deckAt, clearLand, DECKS, TIDE, flowAt, SPANG, FLOWS, FALL, ISLES, headland } from './land.js?v=1798898220';
import { SKOG, WILDJUMPS } from './tracks.js?v=1798898220';
const deckNear = (x, z) => DECKS.some(d => Math.hypot(x - d.x, z - d.z) < d.hl + 5 && Math.abs((x - d.x) * d.uz - (z - d.z) * d.ux) < d.hw + 2.5);
import { buildLand } from './landview.js?v=1798898220';
import { buildSky, waterMat } from './himmel.js?v=1798898220';
import { SPOTS } from './spots.js?v=1798898220';
import { swell, mereShape, routeDist, fieldAt, bloomAt, HUES, FX, FZ, HAYS, addLane, laneDist, hayAt } from './wild.js?v=1798898220';
import { buildWild } from './wildview.js?v=1798898220';
import { loadTrees, treeField, nearFade } from './trad.js?v=1798898220';
import { buildSites } from './sitesview.js?v=1798898220';
import { rampAt } from './land.js?v=1798898220';
import { VILLAGES, MITT, MITTLANES, PUTS, BUTIK, ALLVIL, TRADES, HOUSES, VSTATIONS, SGATES, BLDGS, FARMSEGS, FARMTREES, villageAt, houseAt, buildFarms } from './farms.js?v=1798898220';
import { WALLS, BLOCKS, KYRKTRAD, CAVES, BORG, RING, KYRKA, GLANTA, ISSJO, VRAK, TOWER, TOWERS, caveAt, caveById, caveHole, caveGap, caveDark } from './sites.js?v=1798898220';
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
// Byarna ute i områdena är gårdar. Lägen, mått och utseende finns i farms.js.
for (const [p, w] of MITTLANES) addLane(p, w);
export { VILLAGES, MITT, BUTIK, ALLVIL, TRADES, HOUSES, VSTATIONS, SGATES, BLDGS, villageAt, houseAt };
// Rummen ligger långt utanför kartan. Man flyttas dit när dörren öppnas.
export const ROOMS = [
  ...CABINS.map((c, i) => ({ id: c.id, name: c.name, out: { x: c.x - 1, z: c.z - c.hd - 1.3, yaw: Math.PI }, ox: 3100 + i * 100, oz: 0, hw: 3.6, hd: 3 })),
];
export const PATHS = [
  [[0, 4], [50, -18], [92, -34]],
  [[0, 4], [-6, 80], [-10, 150], [-10, 190]],
  [[0, 4], [-34, -11], [-50, -40], [-94, -72]],   // runt stallets hörn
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
// Ån och skogsbäcken: provpunkter längs linjen. Vattenytan (y) ligger under den lägsta stranden på båda sidor och sjunker hela vägen,
// så att vattnet alltid rinner i en fåra och aldrig uppför. bed är vattenytan plus fem centimeter.
export const RS = [], RS2 = [];
export const KANAL = [{ P: RIVER, S: RS, hw: 4.3, dep: 0.78, box: [-215, 340, 80, 315], seg: [] }, { P: BROOK, S: RS2, hw: 2.7, dep: 0.55, box: [-380, -225, -535, 80], seg: [] }];
for (const K of KANAL) { let y = 1e9; const { P, S } = K;
  for (let i = 0; i < P.length - 1; i++) { const [x1, z1] = P[i], [x2, z2] = P[i + 1], l = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(l / 5), nx = -(z2 - z1) / l, nz = (x2 - x1) / l; K.seg.push({ x: x1, z: z1, dx: x2 - x1, dz: z2 - z1, l2: l * l, s: S.length, n });
    for (let k = 0; k < n; k++) { const x = lerp(x1, x2, k / n), z = lerp(z1, z2, k / n); let lo = rawAt(x, z) + 0.1; for (const d of [3.5, 5.5, 8]) for (const q of [-d, d]) lo = Math.min(lo, rawAt(x + nx * q, z + nz * q)); S.push({ x, z, y: lo - 0.45 }); } }
  // Jämna ut längs strömmen, låt ytan bara sjunka och aldrig under sjöns.
  const Y = S.map((p, i) => { let a = 0, w = 0; for (let k = -2; k <= 2; k++) { const q = S[i + k]; if (q) { a += q.y; w++; } } return Math.min(p.y, a / w); });
  S.forEach((p, i) => { y = Math.min(y, Y[i]); p.y = Math.max(y, WATER_Y); p.bed = p.y + 0.05; }); }
// Fåran i en punkt: avstånd till mitten (med lite slingrande kant), vattenytan, halva bredden och djupet.
const _k = { d: 0, y: 0, hw: 0, dep: 0 };
export function kanalAt(x, z) { for (const K of KANAL) { const b = K.box; if (x < b[0] - 20 || x > b[1] + 20 || z < b[2] - 20 || z > b[3] + 20) continue; let best = 1e9, f = 0;
    for (const g of K.seg) { const t = clamp(((x - g.x) * g.dx + (z - g.z) * g.dz) / g.l2, 0, 1), d = (x - g.x - g.dx * t) ** 2 + (z - g.z - g.dz * t) ** 2; if (d < best) { best = d; f = g.s + t * g.n; } }
    if (best > 1600) continue; const i = Math.min(f | 0, K.S.length - 1), j = Math.min(i + 1, K.S.length - 1); _k.y = lerp(K.S[i].y, K.S[j].y, clamp(f - i, 0, 1)); _k.hw = K.hw; _k.dep = K.dep * (0.8 + 0.4 * noise(x * 0.05 + 3, z * 0.05)); _k.d = Math.sqrt(best) + 2.4 * (noise(x * 0.07 + 31, z * 0.07 + 5) - 0.5) * smooth(0, 3, Math.sqrt(best)); return _k; }
  return null; }
// Fåran skärs ner i marken: botten, en blöt strandkant och en brink som går mjukt över i kullen.
function grav(x, z, h) { const k = kanalAt(x, z); if (!k || k.d > 20) return h; const e = Math.max(0, k.d - k.hw - 1.8);
  h = lerp(h, Math.min(h, k.y + 0.75 + e * 0.75), smooth(20, 11, k.d));
  if (k.d < k.hw + 1.8) h = Math.min(h, lerp(k.y - k.dep, k.y + 0.4, smooth(k.hw * 0.4, k.hw + 1.6, k.d))); return h; }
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
    return { d: Math.sqrt(best) * 1.4, bed: RS2[bi].bed };
  }
  return null;
}
// Markens höjd, utan bron.
// ---------- De fyra områdena runt mitten ----------
// Kusten ligger i söder, fjällen i norr, djupskogen i väster och heden med åkrarna i öster. k är hur långt ut ur mitten man är (0 i mitten, 1 ute i området).
export function biomeAt(x, z) { const r = Math.hypot(x, z) || 1, k = smooth(820, 1250, r), dx = x / r, dz = z / r;
  const c = smooth(0.3, 0.8, dz), f = smooth(0.3, 0.8, -dz), s = smooth(0.3, 0.8, -dx), h = smooth(0.3, 0.8, dx), t = c + f + s + h || 1;
  return { k, kust: c / t, fjall: f / t, skog: s / t, hed: h / t, r }; }
function coreAt(x, z) { return grav(x, z, rawAt(x, z)); }
function fineAt(x, z, raw) { const core = backe(x, z, coreAt(x, z)), B = biomeAt(x, z); if (B.k <= 0) return core;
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
  if (!raw) for (const v of VILLAGES) { const d = Math.hypot(x - v.x, z - v.z); if (d < 130) { if (v.y === undefined) v.y = fineAt(v.x, v.z, true); h = lerp(h, v.y + 2.6 * (noise(x * 0.021 + v.x, z * 0.021) - 0.5), smooth(130, 78, d)); } }   // gårdarna behöver plan mark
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
  if (TILES.size) { const i = cellOf(x), j = cellOf(z), T = TILES.get(j * ON + i);
    if (T) { const S = T.s, M = S + 1, gx = clamp((x + OUT / 2 - i * OCELL) / OCELL * S, 0, S - 1e-4), gz = clamp((z + OUT / 2 - j * OCELL) / OCELL * S, 0, S - 1e-4), a = gx | 0, b = gz | 0, fx = gx - a, fz = gz - b, k = b * M + a, h = T.h;
      return fx + fz <= 1 ? h[k] + (h[k + 1] - h[k]) * fx + (h[k + M] - h[k]) * fz : h[k + M + 1] + (h[k + M] - h[k + M + 1]) * (1 - fx) + (h[k + 1] - h[k + M + 1]) * (1 - fz); } }
  return REL.on ? plainAt(x, z) + svall(x, z) + tuvor(x, z) : plainAt(x, z); }
// Marken som de stora rutorna visar: samma som ovan men utan tuvor och gropar, som är mindre än rutorna.
const grovAt = (x, z) => (isFine(x, z) ? terrainAt(x, z) : plainAt(x, z) + (REL.on ? svall(x, z) : 0));
// ---------- Ojämn mark ----------
// svall: mjuka vågor på 25 till 60 meter i mitten av världen. tuvor: kullar, gropar och tuvor på 2 till 10 meter överallt, högst en dryg meter.
// Båda försvinner mjukt mot vägar, stigar, hus, banor och vatten. De slås på när allt sådant har fått sin plats.
const REL = { on: false }, SVN = 161, SVM = new Float32Array(SVN * SVN).fill(-1), TUN = 1665, TUM = new Uint8Array(TUN * TUN);
// Hur långt det är till närmaste ställe där marken ska vara jämn, i meter.
function friMark(x, z) { const r2 = x * x + z * z, h = plainAt(x, z); if (h < 1.3) return 0;
  let m = Math.min(roadDist(x, z) - 3, laneDist(x, z) - 1.8, (h - 1.3) * 8); if (m <= 0) return 0;
  if (r2 < 800000) { const D = (a, r) => { m = Math.min(m, Math.hypot(x - a.x, z - a.z) - r); };
    m = Math.min(m, pathDist(x, z) - 2, Math.sqrt(r2) - Z.stable.r, rectDist(x, z, Z.arena) - 2, trackDist(x, z) - RO - 2, rectDist(x, z, Z.pasture) - 1, rectDist(x, z, Z.home) - 7); if (m <= 0) return 0;
    D(Z.mill, 7); D(Z.mount, 30); D(GLADE, GLADE.r + 3); D(PLACES[1], 13); for (const c of CABINS) D(c, 10); for (const p of PLACES.slice(3, 6)) D(p, p.r + 5); for (const p of PONDS) D(p, p.r + 5); for (const j of JUMPS) D(j, 7);
    const rv = riverAt(x, z), k = kanalAt(x, z); if (rv) m = Math.min(m, rv.d - 9); if (k) m = Math.min(m, k.d - k.hw - 5); }
  if (r2 > 672400) { const v = villageAt(x, z, 110); if (v) m = Math.min(m, Math.hypot(x - v.x, z - v.z) - 82); if (!clearLand(x, z) || !clearRamp(x, z) || deckNear(x, z)) return 0; const l = levelAt(x, z); if (l !== null) m = Math.min(m, (h - l - 0.5) * 6); const f = hayAt(x, z, 4); if (f) m = Math.min(m, 2); }
  for (const a of [-5, 5]) for (const b of [-5, 5]) if (isFine(x + a, z + b)) return 0;
  return Math.max(0, m); }
function svall(x, z) { const r = Math.hypot(x, z); if (r > 800) return 0; const u = (x + 1000) / 12.5, v = (z + 1000) / 12.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const at = (a, b) => { const k = b * SVN + a; if (SVM[k] < 0) SVM[k] = smooth(5, 42, friMark(a * 12.5 - 1000, b * 12.5 - 1000)); return SVM[k]; }, m = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; if (m < 0.004) return 0;
  return m * smooth(800, 730, r) * (4.6 * (noise(x * 0.021 + 13, z * 0.021 + 5) - 0.42) + 1.9 * (noise(x * 0.045 + 3, z * 0.039 + 31) - 0.5)); }
const tuMask = (x, z) => { const u = (x + OUT / 2) / 3.125, v = (z + OUT / 2) / 3.125, i = clamp(Math.floor(u), 0, TUN - 2), j = clamp(Math.floor(v), 0, TUN - 2), f = u - i, g = v - j;
  const at = (a, b) => { const k = b * TUN + a; if (!TUM[k]) TUM[k] = 1 + Math.round(254 * smooth(0, 7, friMark(a * 3.125 - OUT / 2, b * 3.125 - OUT / 2))); return TUM[k] - 1; }; return ((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g) / 254; };
function tuvor(x, z) { if (Math.abs(x) > 2590 || Math.abs(z) > 2590) return 0; const m = tuMask(x, z); if (m < 0.004) return 0; const k = 0.45 + 0.75 * smooth(0.3, 0.7, noise(x * 0.023 + 50, z * 0.023 + 9));   // en del ställen är jämnare, andra knöligare
  const v = 0.42 + k * (1.25 * (noise(x * 0.13 + 7, z * 0.13 + 2) - 0.5) + 0.26 * smooth(0.5, 0.84, noise(x * 0.43 + 1, z * 0.43 + 17)) - 0.42 * smooth(0.64, 0.88, noise(x * 0.19 + 23, z * 0.19 + 41)));
  return m * 0.5 * (v + Math.sqrt(v * v + 0.03)); }   // groparna får rund botten
export const isFine = (x, z) => TILES.has(cellOf(z) * ON + cellOf(x));
for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) OH[j * ON + i] = fineAt(i * OCELL - OUT / 2, j * OCELL - OUT / 2);
// Bara de rutor i backarna som har en kant delas fint. Resten ritas som vanlig mark.
const backRuta = (x, z) => { if (!iBacke(x, z, 14)) return false; for (let a = -12; a <= 12; a += 4) for (let b = -12; b <= 12; b += 4) { const h = backe(x + a, z + b, 0); if (Math.hypot(backe(x + a + 1.5, z + b, 0) - h, backe(x + a, z + b + 1.5, 0) - h) > 1.05) return true; } return false; };
const nearKanal = (x, z) => { const k = kanalAt(x, z); return !!k && k.d < 27; };
{ const want = new Set(), nara = new Set(), H = SIZE / 2;   // nara: rutorna vid ån, skogsbäcken och backarna, som har små former och därför delas i 16
  
  for (let j = 0; j < ON - 1; j++) for (let i = 0; i < ON - 1; i++) { const x = (i + 0.5) * OCELL - OUT / 2, z = (j + 0.5) * OCELL - OUT / 2, r = Math.hypot(x, z); if ((r > 860 && r < LIMIT + 60 && wantsFine(x, z)) || (r < 700 && (nearKanal(x, z) || backRuta(x, z)))) { want.add(j * ON + i); if (r < 700) nara.add(j * ON + i); } }
  const lin = (f, t, n) => { const k = Math.floor(t / n) * n, a = f(k); return t === k ? a : lerp(a, f(k + n), (t - k) / n); };
  for (const id of want) { const S = nara.has(id) ? 16 : FS, M = S + 1, st = OCELL / S, i = id % ON, j = (id / ON) | 0, x0 = i * OCELL - OUT / 2, z0 = j * OCELL - OUT / 2, h = new Float32Array(M * M), xc = x0 + OCELL / 2, zc = z0 + OCELL / 2;
    for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) h[b * M + a] = fineAt(x0 + a * st, z0 + b * st);
    // n = hur glest grannen är: 2 steg i mitten, 8 i den grova marken
    const nb = (dx, dz) => (Math.max(Math.abs(xc + dx * OCELL), Math.abs(zc + dz * OCELL)) < H ? S / 4 : S);
    for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (want.has((j + dj) * ON + i + di)) continue; const n = nb(di, dj), out = Math.max(Math.abs(xc + di * OCELL), Math.abs(zc + dj * OCELL)) >= H, f = out ? coarseAt : plainAt;
      for (let t = 0; t < M; t++) { const v = lin(q => (di ? f(di < 0 ? x0 : x0 + OCELL, z0 + q * st) : f(x0 + q * st, dj < 0 ? z0 : z0 + OCELL)), t, n); h[di ? t * M + (di < 0 ? 0 : S) : (dj < 0 ? 0 : S) * M + t] = v; } }
    TILES.set(id, { x0, z0, h, s: S }); } }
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
  { const e = smooth(EDGE - 25, EDGE + 25, Math.hypot(x, z)) * (1 - B.kust) * (1 - smooth(120, 170, h)); if (e > 0) out = mx(out, [44 + n * 26, 76 + n * 28, 44 + n * 12], e * 0.92); }   // marken under skogsåsarna
  if (v) { const t = smooth(50, 28, Math.hypot(x - v.x, z - v.z)) * 0.08; out[0] = lerp(out[0], 176 + n * 16, t); out[1] = lerp(out[1], 160 + n * 14, t); out[2] = lerp(out[2], 128 + n * 12, t); }
  { const lp = landPaint(x, z, h, steep); if (lp) out = out.map((v, i) => lerp(v, lp[i], lp[3])); }
  return out; }
// Färgen på lös mark ute i områdena, till dammet från hovarna. Null där marken har sin vanliga färg.
export function markFarg(x, z, h) { if (x * x + z * z < 672400 || roadDist(x, z) < 2 || laneDist(x, z) < 0) return null; const c = isFine(x, z) ? landPaint(x, z, h, 0) : null; return c && c[3] > 0.5 ? [c[0] / 255, c[1] / 255, c[2] / 255] : null; }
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
export function waterAt(x, z) { if (x > 2900) return null; if (x * x + z * z > 672400) return levelAt(x, z); const k = kanalAt(x, z); return k && k.d < k.hw + 2 ? k.y : WATER_Y; }
export function depthAt(x, z, h) { const l = waterAt(x, z); return l === null ? 0 : Math.max(0, l - h); }
// Lutningen räknas bara där stupen finns. Resten av världen går att rida överallt, som förut.
export function cliffAt(x, z, dx, dz, h) { if ((x * x + z * z < 700000 && !iBacke(x, z)) || !isFine(x, z)) return 0; const q = caveAt(x + dx * 1.4, z + dz * 1.4, h); return ((q ? q.y : terrainAt(x + dx * 1.4, z + dz * 1.4)) - h) / 1.4; }
export function surfaceAt(x, z, h) {
  if (x > 2900) return 'dirt';
  if (h === undefined) h = heightAt(x, z);
  if (onBridge(x, z)) return 'dirt';
  if (x * x + z * z > 672400) { if (deckAt(x, z, h)) return 'dirt'; const l = levelAt(x, z); if (l !== null && h < l - 0.1) return 'water'; if (caveAt(x, z, h)) return 'dirt'; if (roadDist(x, z) < 2 || laneDist(x, z) < 0) return 'dirt'; const lp = isFine(x, z) ? landPaint(x, z, h, 0) : null; if (lp && lp[3] > 0.6 && lp[1] < lp[0]) return z > 1450 ? 'sand' : 'dirt'; return h > 62 ? 'rock' : z > 1450 && h < 2.6 ? 'sand' : 'grass'; }
  if (h < WATER_Y - 0.1) return 'water';
  for (const pd of PONDS) if (Math.hypot(x - pd.x, z - pd.z) < pd.r * 0.9) return 'water';
  { const k = kanalAt(x, z); if (k && k.d < k.hw + 2 && h < k.y - 0.06) return 'water'; }
  if (rectDist(x, z, Z.arena) < 0) return 'sand';
  { const lx = x - Z.home.x, lz = z - Z.home.z;   // stallgårdens grusplan och ridbana
    if (Math.abs(lx) < Z.home.hw && Math.abs(lz) < Z.home.hd + 1) { if (lx > 16 && lx < 38 && lz > -16 && lz < 22) return 'sand'; if (Math.hypot(lx, lz - 4) < 13 || (Math.abs(lx) < 17 && lz > -26.5 && lz < -17.5) || (Math.abs(lx) < 3 && lz > 12)) return 'dirt'; } }
  if (Math.abs(trackDist(x, z) - Z.track.r) < Z.track.w / 2) return 'sand';
  if (h < 1.0 && Math.hypot(x - Z.lake.x, z - Z.lake.z) < Z.lake.r + 40) return 'sand';
  if (Math.hypot(x, z) < 20 || pathDist(x, z) < 2.2 || (x * x + z * z < 6400 && laneDist(x, z) < 0)) return 'dirt';
  if (h > 62) return 'rock';
  return 'grass';
}
// Hur brant marken är i backarna, 1 är 45 grader. Resten av mitten räknas som plan.
const backBrant = (x, z) => (iBacke(x, z) ? Math.hypot(terrainAt(x + 1.5, z) - terrainAt(x - 1.5, z), terrainAt(x, z + 1.5) - terrainAt(x, z - 1.5)) / 3 : 0);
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
// Putsplatsen utanför stallet i startbyn. p är var man själv står, h är var hästen ställs. De andra stationerna är husen, se farms.js.
export const STATIONS = [{ id: 'groom', name: 'Putsplatsen', p: { x: PUTS.x, z: PUTS.z + 2.1 }, h: { x: PUTS.x, z: PUTS.z, yaw: Math.PI / 2 } }];
// Personerna i världen. De ger var sitt litet uppdrag varje dag. Hovslagaren och veterinären arbetar vid sina hus i startbyn (trade).
const atDoor = t => { const h = HOUSES.find(q => q.vil === MITT && q.trade === t); return { x: h.door.x, z: h.door.z, yaw: h.ry + Math.PI, trade: t }; };
export const NPCS = [
  { id: 'owner', name: 'Stallägaren', x: BUTIK.x, z: BUTIK.z - 1.1, yaw: 0, look: { top: 'gron', pants: 'gra', hair: 'rod', hairStyle: 'flata', skin: 'a', helmet: 'brun' } },
  { id: 'farrier', name: 'Hovslagaren', ...atDoor('farrier'), look: { top: 'svart', pants: 'marin', hair: 'svart', hairStyle: 'kort', skin: 'c', helmet: 'svart', body: 'kille' } },
  { id: 'vet', name: 'Veterinären', ...atDoor('vet'), look: { top: 'vit', pants: 'marin', hair: 'blond', hairStyle: 'svans', skin: 'b', helmet: 'vit' } },
  { id: 'trainer', name: 'Tränaren', x: 88.5, z: -27, yaw: -1.2, look: { top: 'rod', pants: 'vit', hair: 'brun', hairStyle: 'svans', skin: 'd', helmet: 'marin' } },
];
// Framför stallet i startbyn: här är hästen hemma, och här kan man kratsa hovarna.
export const atStable = (x, z) => x > -24 && x < 12 && z > -21 && z < -8;
export const SEGS = [];
for (const f of FENCES) for (let i = 0; i < f.pts.length - 1; i++) SEGS.push({ x1: f.pts[i][0], z1: f.pts[i][1], x2: f.pts[i + 1][0], z2: f.pts[i + 1][1], r: 0.18, fh: f.h });
{
  const b = { x: 0, z: 1e5, hw: 1, hd: 1 }, c = [[b.x - b.hw, b.z - b.hd], [b.x + b.hw, b.z - b.hd], [b.x + b.hw, b.z + b.hd], [b.x - b.hw, b.z + b.hd]];
  for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i][0], z1: c[i][1], x2: c[(i + 1) % 4][0], z2: c[(i + 1) % 4][1], r: 0.3 });
}
for (const s of [-1, 1]) SEGS.push({ x1: BRIDGE.x + s * BRIDGE.hw, z1: BRIDGE.z - BRIDGE.hl + 1, x2: BRIDGE.x + s * BRIDGE.hw, z2: BRIDGE.z + BRIDGE.hl - 1, r: 0.2, fh: 1.1 });   // broräcket går att hoppa, rakt ut i vattnet
const rectSegs = (x, z, hw, hd, r = 0.25) => { const c = [[x - hw, z - hd], [x + hw, z - hd], [x + hw, z + hd], [x - hw, z + hd]]; for (let i = 0; i < 4; i++) SEGS.push({ x1: c[i][0], z1: c[i][1], x2: c[(i + 1) % 4][0], z2: c[(i + 1) % 4][1], r }); };
for (const r of ROOMS) { rectSegs(r.ox, r.oz, r.hw + 0.25, r.hd + 0.25); rectSegs(r.ox + 2.4, r.oz + 1.8, 1.1, 1.05); rectSegs(r.ox - 2.1, r.oz + 0.4, 0.75, 0.75); rectSegs(r.ox - 0.3, r.oz + 2.7, 1.1, 0.3); }
for (const w of FARMSEGS) SEGS.push({ ...w });   // gårdarnas väggar och staket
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
    if (r > CORE + 30 || backeK(x, z) > 0.02) continue;   // backarna har egna trädgrupper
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
// sten: runt om en sten som har sin riktiga form i stenar.js. Djur och automatisk ridning går runt ringen, men den som rider eller går själv möter stenen som den ser ut.
function addCollider(x, z, r, sten = false) {
  const k = Math.floor(x / 8) + ',' + Math.floor(z / 8);
  if (!GRID.has(k)) GRID.set(k, []);
  GRID.get(k).push({ x, z, s: r / 0.3, sten });
}
// En mur eller gärdsgård: ligger i samma rutnät som träden, så att den bara prövas när någon är nära. fh betyder att den går att hoppa.
function addWall(x1, z1, x2, z2, r, fh) { const sg = { x1, z1, x2, z2, r, fh }, seen = new Set(), n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 3)); for (let i = 0; i <= n; i++) { const k = Math.floor(lerp(x1, x2, i / n) / 8) + ',' + Math.floor(lerp(z1, z2, i / n) / 8); if (seen.has(k)) continue; seen.add(k); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push({ sg }); } }
addCollider(Z.mill.x, Z.mill.z, 2.8);
for (const w of WALLS) SEGS.push({ x1: w.x1, z1: w.z1, x2: w.x2, z2: w.z2, r: w.r, ...(w.fh ? { fh: w.fh } : {}), ...(w.horse ? { horse: true } : {}) });   // ruinernas murar
for (const b of BLOCKS) if (!b.cave) addCollider(b.x, b.z, b.r, b.kind === 'stone');
addCollider(PLACES[1].x, PLACES[1].z, 3.2);
// Äppellunden: träd i rader, med plats att rida emellan.
export const ORCHARD = [], SIMPLE_APPLE = [];   // SIMPLE_APPLE: enkla stammar och kronor som visas tills de riktiga träden har lästs in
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
  FARMTREES.forEach((t, i) => out.splice(i * 2, 0, { x: t.x, z: t.z, h: terrainAt(t.x, t.z), s: t.s, rot: i * 1.7, pine: false, sp: false }));   // varannan plats, för svagare enheter ritar bara vartannat träd
  return out; })();
export const BUSHES = [], FLOWERS = [], ROCKS = [], FERNS = [], WILDFL = [];
{
  const R = rng(909), RR = rng(414);
  // Stenar: mest i backar och på fjället, några i skogen. De större går inte att rida igenom.
  for (let i = 0; i < 30000 && ROCKS.length < 460; i++) {
    const x = (RR() - 0.5) * 1500, z = (RR() - 0.5) * 1500, pick = RR(), s = 0.6 + RR() * RR() * 2.6, rot = RR() * 6;
    if (Math.hypot(x, z) > CORE - 15 || !clearOfZones(x, z, 10) || pathDist(x, z) < 6 || backeK(x, z) > 0.02) continue;
    const h = heightAt(x, z), f = forestAt(x, z); if (h < 1.4) continue;
    const steep = Math.abs(heightAt(x + 2, z) - h) + Math.abs(heightAt(x, z + 2) - h);
    if (!((h > 24 && pick < 0.5) || (steep > 1.1 && pick < 0.6) || (f > 0.5 && pick < 0.012))) continue;
    ROCKS.push({ x, z, h, s, rot, k: ROCKS.length % 3 });
    if (s > 1.7) addCollider(x, z, 0.3 * s, true);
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
{ const R = rng(5252), put = (x, z, s) => { if (!clearRamp(x, z) || roadDist(x, z) < 5 || hayAt(x, z, 3) || laneDist(x, z) < 2.5 || villageAt(x, z, 78) || (deckNear(x, z))) return; const h = terrainAt(x, z); if (Math.max(Math.abs(terrainAt(x + 1.5, z) - h), Math.abs(terrainAt(x, z + 1.5) - h)) > 1.3) return; ROCKS.push({ x, z, h, lt: 2.3, s, rot: R() * 6, k: ROCKS.length % 3 }); if (s > 1.7) addCollider(x, z, 0.3 * s, true); };
  for (const F of FLOWS) for (let i = 6; i < F.length - 8; i += 4 + (R() * 6 | 0)) { const p = F[i]; if (p.ford > 0.02 && p.ford < 0.99) continue; const sd = R() < 0.5 ? -1 : 1, w = p.gorge > 0.4 ? (sd < 0 ? 7 + R() * 5 : 14) : p.hw + R() * 6; if (!p.ford) put(p.x - p.dz * w * sd, p.z + p.dx * w * sd, 0.7 + R() * R() * 2.4); if (p.ford > 0.3) for (const s of [-1, 1]) for (const e of [-1, 1]) put(p.x - p.dz * p.hw * s + p.dx * 8 * e, p.z + p.dx * p.hw * s + p.dz * 8 * e, 1.1 + R() * 0.5); }
  for (let i = 0; i < 70; i++) { const x = -470 + R() * 420, z = 1530 + R() * 170, m = headland(x, z); if (m !== null && m > 7 && m < 24) put(x, z, 1.4 + R() * 2.6); }
  for (const s of ISLES) for (let i = 0; i < (s.id === 'sal' ? 16 : 8); i++) { const a = R() * 6.283, r = s.r * (0.7 + R() * 0.5); put(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, 0.8 + R() * 2); }
  for (let i = 0; i < 9000 && ROCKS.length < 1150; i++) { const x = (R() - 0.5) * 4300, z = (R() - 0.5) * 4300, r = Math.hypot(x, z), B = biomeAt(x, z), k = R(); if (r < 900 || r > 2150 || k > B.hed * 0.5 + B.fjall * 0.5 + B.skog * 0.15 || !clearLand(x, z)) continue; const h = terrainAt(x, z); if (h < 3) continue; put(x, z, 0.8 + R() * R() * 3); }
  for (let i = 0; i < 16000 && BUSHES.length < 1120; i++) { const x = (R() - 0.5) * 4300, z = (R() - 0.5) * 4300, r = Math.hypot(x, z), B = biomeAt(x, z); if (r < 900 || r > 2150 || R() > B.hed + B.skog * 0.3 + B.kust * 0.35 || noise(x * 0.012 + 4, z * 0.012) < 0.5 || !clearLand(x, z) || roadDist(x, z) < 6 || villageAt(x, z, 78)) continue; const h = terrainAt(x, z); if (h < 4 || h > 80) continue; if (hayAt(x, z, 2) || laneDist(x, z) < 2.5) continue; BUSHES.push({ x, z, h, s: 1.3 + R() * 1.4, rot: R() * 6 }); }
  // Block och sten uppe på kalfjället
  for (let i = 0, n = 0; i < 9000 && n < 420; i++) { const x = (R() - 0.5) * 3000, z = -900 - R() * 1200, s = 0.6 + R() * R() * 3.4, rot = R() * 6, r = Math.hypot(x, z); if (r > 2130 || biomeAt(x, z).fjall < 0.6 || noise(x * 0.02 + 5, z * 0.02) < 0.42 || !freeAt(x, z, 4, 8)) continue; const h = terrainAt(x, z); if (h < 55 || h > 165) continue; n++; ROCKS.push({ x, z, h, lt: 1.9, s, rot, k: ROCKS.length % 3 }); if (s > 1.7) addCollider(x, z, 0.3 * s, true); }
  // Flyttblock: stora stenar som isen har lämnat, ett och ett ute på de öppna markerna.
  for (let i = 0, n = 0; i < 6000 && n < 70; i++) { const x = (R() - 0.5) * 4200, z = (R() - 0.5) * 4200, r = Math.hypot(x, z), B = biomeAt(x, z), s = 4 + R() * 4.5, rot = R() * 6; if (r < 880 || r > 2120 || z > 1430 || B.k < 0.4 || !freeAt(x, z, 8, 9) || villageAt(x, z, 88) || hayAt(x, z, 8) || laneDist(x, z) < 7 || (B.hed > 0.5 && fieldAt(x, z).kind === 'korn')) continue;
    const h = terrainAt(x, z); if (h < 4 || h > 62) continue; n++; ROCKS.push({ x, z, h: h - 0.12 * s, lt: 2.1, s, rot, k: ROCKS.length % 3 }); addCollider(x, z, 0.36 * s, true); for (let k = 0; k < 3; k++) { const a = R() * 6.28, q = s * (0.55 + R() * 0.5), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; ROCKS.push({ x: px, z: pz, h: terrainAt(px, pz), lt: 2.1, s: 0.7 + R() * 1.1, rot: R() * 6, k: ROCKS.length % 3 }); } }
}
// Backarna: klippblock, sten, trädgrupper och buskar.
const BACKSAK = placera(terrainAt, (x, z, pad) => clearOfZones(x, z, pad) && pathDist(x, z) > pad, isFine);
for (const t of BACKSAK.KLIPPOR) addCollider(t.x, t.z, Math.max(t.b, t.d) * 0.95, true);
for (const t of BACKSAK.STENAR) if (t.s > 0.4) addCollider(t.x, t.z, t.s, true);
vaggKrock(terrainAt, addWall);
BIOME_TREES.push(...BACKSAK.TRAD); BUSHES.push(...BACKSAK.BUSK);
// Sakerna till samlarboken ligger på fasta platser: fjädrar, svampar och blommor.
const FIND_NAMES = { fjader: ['Skatfjäder', 'Duvfjäder', 'Ugglefjäder', 'Hökfjäder', 'Svanfjäder', 'Gökfjäder'], svamp: ['Kantarell', 'Karljohan', 'Flugsvamp', 'Trattkantarell', 'Champinjon', 'Blåsopp'], blomma: ['Blåklocka', 'Prästkrage', 'Smörblomma', 'Vallmo', 'Förgätmigej', 'Midsommarblomster'], snacka: ['Blåmussla', 'Hjärtmussla', 'Strandsnäcka', 'Ostronskal', 'Knivmussla', 'Sjöstjärna'] };
let _finds = null;
export function collectList() {
  if (_finds) return _finds;
  const R = rng(4242), out = [];
  ['fjader', 'svamp', 'blomma'].forEach((kind, ki) => {
    for (let i = 0; i < 6; i++) for (let t = 0; t < 400; t++) {
      const a = R() * 6.28, r = 60 + Math.sqrt(R()) * (CORE - 130), x = Math.cos(a) * r, z = Math.sin(a) * r, h = heightAt(x, z), f = forestAt(x, z);
      if (h < 1.5 || h > 100 || backBrant(x, z) > 0.6 || surfaceAt(x, z, h) !== 'grass' || (kind === 'svamp' && f < 0.56) || (kind === 'blomma' && f > 0.48)) continue;
      if (collide({ x, z }, 1) || out.some(o => Math.hypot(o.x - x, o.z - z) < 70)) continue;
      out.push({ id: ki * 6 + i, kind, name: FIND_NAMES[kind][i], x, z, y: h }); break;
    }
  });
  // Snäckorna ligger längs stranden vid Kusten, så långt upp att de syns även vid flod.
  { const S = rng(6363); for (let i = 0; i < 6; i++) for (let t = 0; t < 600; t++) { const x = -820 + i * 285 + S() * 220, z = 1420 + S() * 160, h = terrainAt(x, z); if (h < 1.15 || h > 2.6 || surfaceAt(x, z, h) === 'water' || collide({ x, z }, 1)) continue; const f = flowAt(x, z); if (f && f.d < 40) continue; out.push({ id: 18 + i, kind: 'snacka', name: FIND_NAMES.snacka[i], x, z, y: h }); break; } }
  return (_finds = out);
}
export const hitInfo = { jump: -1, under: false, sten: false };   // under: man är inne i en grotta, och då tar inget uppe på marken emot
// Skjuter ut en cirkel ur staket, väggar, hinder och träd. Returnerar true om något tog emot.
// lift = hur högt hästen är i luften just nu. Är den högre än ett staket går det att hoppa över.
// segs: bara de här staketen och väggarna prövas, för den som provar många punkter på samma plats.
export function collide(p, rad, skipJumps, lift = 0, segs = SEGS) {
  let hit = false;
  hitInfo.jump = -1; if (hitInfo.under) return false;
  for (const s of segs) {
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
      if (t.sten && hitInfo.sten && STENAR.length) continue;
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
  const ok = (x, z, h) => !(h < 1.2 || h > 125 || backBrant(x, z) > 0.6 || surfaceAt(x, z, h) === 'water' || houseAt(x, z, 2) || rectDist(x, z, Z.home) < 4 || collide({ x, z }, 1.2));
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
    if (pick === 0) out.push({ id: out.length, x: c.x - 2.6, z: c.z - 2.2, y: heightAt(c.x - 2.6, c.z - 2.2), v: 50 });   // framför bergväggen, inte inne i den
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
  worn(Z.feed.x, Z.feed.z, 7, 0.5);
  { const WR = rng(31); for (let i = 0; i < 26; i++) worn(P.x + (WR() - 0.5) * P.hw * 1.8, P.z + (WR() - 0.5) * P.hd * 1.8, 2.5 + WR() * 4, 0.28); }
  c.strokeStyle = 'rgba(150,128,88,0.16)'; c.lineWidth = S(12); for (const p of PATHS) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), X(q[1])) : c.moveTo(X(q[0]), X(q[1])))); c.stroke(); }
  for (const [wd, col] of [[7, 'rgba(120,104,70,0.35)'], [4.4, '#927651']]) {
    c.strokeStyle = col; c.lineWidth = S(wd);
    for (const p of PATHS) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), X(q[1])) : c.moveTo(X(q[0]), X(q[1])))); c.stroke(); }
  }
  // Startbyns stigar målas som de andra vägarna, så att de ligger i marken och aldrig flimrar mot gräset.
  for (const [ex, col] of [[2.4, 'rgba(120,104,70,0.35)'], [0, '#927651']]) { c.strokeStyle = col; for (const [p, w] of MITTLANES) { c.lineWidth = S(w + ex); c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), X(q[1])) : c.moveTo(X(q[0]), X(q[1])))); c.stroke(); } }
  { const H = Z.home; c.fillStyle = '#b3a383'; c.beginPath(); c.arc(X(H.x), X(H.z + 4), S(13.5), 0, 7); c.fill(); c.fillRect(X(H.x - 17.5), X(H.z - 31), S(35), S(14)); c.fillRect(X(H.x - 3.5), X(H.z + 12), S(7), S(H.hd - 9)); }
  let g = c.createRadialGradient(X(0), X(3), S(15), X(0), X(3), S(27));   // startbyns gårdsplan
  g.addColorStop(0, '#927651'); g.addColorStop(1, 'rgba(146,118,81,0)');
  c.fillStyle = g; c.beginPath(); c.arc(X(0), X(3), S(27), 0, 7); c.fill();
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
    for (const b of BLDGS) if (b.h.vil === MITT) { c.save(); c.translate(X(b.x), X(b.z)); c.rotate(-b.ry); c.fillRect(-S(b.hw), -S(b.hd), S(b.hw * 2), S(b.hd * 2)); c.restore(); }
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
    pos[k * 3] = x; pos[k * 3 + 1] = grovAt(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = i / G; uv[k * 2 + 1] = 1 - j / G;
  }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { if (isFine((i + 0.5) / G * SIZE - SIZE / 2, (j + 0.5) / G * SIZE - SIZE / 2)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals(); seamNormals(geo, SIZE / G);
  const map = paintGround(q.tex || 2048), det = detailTexture(); if (typeof document !== 'undefined') { const t = SHADE.uJord.value = new THREE.TextureLoader().load('assets/mark_jord.webp'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LITE ? 1 : 4; } GROUND.map = map; GROUND.det = det; CLOUD.det.value = det; CLOUD.t = WIND;
  loadYta(LITE ? 0 : q.shadow >= 4096 ? 2 : 1); YTA.uFall.value.set(FALL.x, FALL.bot, FALL.z + 9, 19);
  const mat = new THREE.MeshLambertMaterial(map ? { map } : { color: '#6f9a46' });
  if (map && det) {
    mat.onBeforeCompile = s => {
      s.uniforms.uDet = { value: det }; s.uniforms.uCl = WIND; Object.assign(s.uniforms, SHADE, YTA, SPAR);
      // Snön: den ligger i fjällen ovanför byn när det har snöat. Samma formel finns i snowMask i life.js.
      s.uniforms.uSnow = SNOW; s.uniforms.uWet = WET; s.uniforms.uWetH = WU.uHor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnw = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <alphatest_fragment>', `float fs = dot( vSnw.xz, vSnw.xz ) < 640000.0 ? smoothstep( 91.0, 106.0, vSnw.y ) : vSnw.z < -800.0 ? smoothstep( 168.0, 200.0, vSnw.y ) : 0.0;
 if ( fs > 0.0 || ( uSnow > 0.004 && vSnw.z < -800.0 ) ) { float sr = length( vSnw.xz ), sm = max( smoothstep( 1430.0, 1560.0, -vSnw.z ), smoothstep( 36.0, 58.0, vSnw.y ) ) * smoothstep( 0.55, 0.8, -vSnw.z / sr ) * smoothstep( 830.0, 980.0, sr );
  float sn = texture2D( uDet, vMapUv * 61.0 ).b * 0.6 + texture2D( uDet, vMapUv * 9.0 ).b * 0.4, sk = smoothstep( 0.0, 0.35, max( fs, vSnw.z < -800.0 ? sm * uSnow : 0.0 ) * 1.35 - sn * 0.6 );
  // I branterna ligger snön bara på avsatserna, så att berget sticker fram.
  sk *= mix( 1.0, smoothstep( 0.66, 0.9, gWn.y + gBump.y * 0.42 + ( sn - 0.5 ) * 0.25 ), smoothstep( 0.93, 0.8, gWn.y ) ); sk *= 1.0 - 0.9 * clamp( gBlot / max( uFall.w, 1.0 ) * 1.5, 0.0, 1.0 ); gSnow = sk;
  if ( sk > 0.01 ) { float dr = 0.5; ${LITE ? '' : `if ( gDist < 90.0 ) { vec2 su = vSnw.xz / 6.5, ax = dFdx( vSnw.xz ) / 6.5, ay = dFdy( vSnw.xz ) / 6.5; float q = 1.0 / 256.0, r0 = textureGrad( uRel, su, ax, ay ).b; dr = r0; gBump = mix( gBump, vec3( r0 - textureGrad( uRel, su + vec2( q, 0.0 ), ax, ay ).b, 0.0, r0 - textureGrad( uRel, su + vec2( 0.0, q ), ax, ay ).b ) * 9.0 * smoothstep( 90.0, 20.0, gDist ), sk ); } else`} gBump *= 1.0 - 0.8 * sk;
   diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.47, 0.53, 0.63 ) * ( 0.8 + 0.24 * sn + 0.16 * dr ), sk * 0.95 ); } }
 ${MARK_SPAR(LITE)}
#include <alphatest_fragment>`)
        .replace('void main() {', 'uniform sampler2D uDet; uniform float uCl, uSnow, uWet; uniform vec3 uWetH; varying vec3 vSnw; vec3 gBump; float gPud; vec2 gTr = vec2(0.0);\n' + SHADE_GLSL(OUT, LITE) + MARK_PRE(LITE) + '\nvoid main() {')
        .replace('#include <map_fragment>', `#include <map_fragment>
 // Vad är det för mark här? Grönt är gräs, resten är jord, grus och sand. Varje sort får sitt eget mönster och sin egen relief.
 vec3 bas = diffuseColor.rgb; float grassy = smoothstep(0.015, 0.09, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) * 0.96);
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
 float cs = smoothstep(0.44, 0.6, texture2D( uDet, vMapUv * 0.31 + uCl * vec2(0.0016, 0.0006) ).b * 0.6 + texture2D( uDet, vMapUv * 0.12 - uCl * vec2(0.0004, 0.0009) ).b * 0.4); vec3 cskug = mix(vec3(1.05, 1.04, 1.0), vec3(0.6, 0.65, 0.76), cs); diffuseColor.rgb *= cskug;   // molnskuggor som driver över marken
 ${LITE ? '' : `float korn = step(diffuseColor.g, diffuseColor.r) * smoothstep(0.34, 0.26, diffuseColor.b / max(diffuseColor.r, 0.01)) * smoothstep(0.28, 0.4, diffuseColor.r), kx = abs(fract(vSnw.x / 11.0) - 0.5) * 11.0, kw = fwidth(vSnw.x);   // körspåren i sädesfälten
 diffuseColor.rgb *= 1.0 - korn * 0.26 * (smoothstep(0.35 + kw, 0.1, abs(kx - 0.9))) * smoothstep(900.0, 250.0, gDist) / (1.0 + kw * 1.5);`}
 // Under träden ligger jord, barr och gamla löv, och gräset glesnar. Kartan över kronorna visar var.
 float cano = smoothstep(0.03, 0.5, texture2D(uShM, vSnw.xz / ${OUT.toFixed(1)} + 0.5).r + (big - 0.5) * 0.45) * grassy;
 vec3 jord = vec3(0.0625); vec2 jx = dFdx(vSnw.xz), jy = dFdy(vSnw.xz); if (cano > 0.01 || gDist < 70.0) jord = textureGrad(uJord, vSnw.xz / 3.3, jx / 3.3, jy / 3.3).rgb${q.shadow < 4096 ? '' : ' * 0.62 + textureGrad(uJord, vSnw.zx / 10.7, jx.yx / 10.7, jy.yx / 10.7).rgb * 0.38'}; float jl = dot(jord, vec3(0.3, 0.59, 0.11)) * 16.0;
 float gl0 = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, gl0 * vec3(1.06, 1.1, 0.5), 0.34 * grassy);   // gräsgrönt i stället för neongrönt
 vec3 forna = mix(jord * vec3(3.6, 3.1, 2.3), jl * vec3(0.20, 0.115, 0.045), smoothstep(0.45, 0.75, d1.b) * 0.7);
 diffuseColor.rgb = mix(diffuseColor.rgb, forna, cano * 0.8);
 diffuseColor.rgb *= 1.0 + 0.7 * cano;
 diffuseColor.rgb *= mix(1.0, 0.55 + 0.45 * jl, (1.0 - grassy) * smoothstep(70.0, 15.0, gDist));   // vägar och stigar får korn och småsten
 diffuseColor.rgb *= treeShade(vSnw.xz, gDist);
${MARK_MAIN(LITE)}
 diffuseColor.rgb *= mix(vec3(1.0), cskug, gBerg);
 // Regnet gör marken mörk och lägger pölar i stigarnas sänkor. Pölarna speglar himlen.
 gPud = 0.0; if (uWet > 0.01) { gPud = smoothstep(0.57, 0.64, texture2D( uDet, vMapUv * 143.0 ).b * 0.7 + (1.0 - hS) * 0.3 + (uWet - 1.0) * 0.12) * (1.0 - smoothstep(0.2, 0.7, grassy)) * smoothstep(0.35, 0.9, uWet) * smoothstep(0.985, 0.998, normalize(vNormal * mat3(viewMatrix)).y) * smoothstep(1.3, 1.7, diffuseColor.r / max(diffuseColor.b, 0.01)); gBump *= 1.0 - gPud; diffuseColor.rgb *= mix(1.0, mix(0.55, 0.8, grassy), uWet) * (1.0 - 0.45 * gPud); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if (uWet > 0.01) { float wf = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0); totalEmissiveRadiance += uWetH * (gPud * (0.12 + 0.75 * wf) + (1.0 - grassy) * 0.12 * wf * uWet); }
${MARK_GLOW}`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gBump, 0.0)).xyz);');
    };
  }
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true; m.renderOrder = 1;   // marken ritas sist, så att den inte räknas ut där gräs och träd ändå täcker den
  return m;
}
// Marken utanför mitten: ett grövre rutnät med hål där den fina marken ligger, och en egen färgbild över hela världen.
// Den använder samma shader som den fina marken, så att gräsmönster, molnskuggor och dis ser likadana ut över skarven.
// Där den grova marken möter den fina räknas ljuset ur markens verkliga lutning, annars syns skarven som kantiga fält.
function seamNormals(geo, st) {
  const p = geo.attributes.position, n = geo.attributes.normal, H = SIZE / 2;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); if (x * x + z * z < 672400 || Math.max(Math.abs(x), Math.abs(z)) > OUT / 2 - 30) continue; let near = Math.abs(Math.abs(x) - H) < 1 || Math.abs(Math.abs(z) - H) < 1; for (let a = -1; a < 2 && !near; a += 2) for (let b = -1; b < 2; b += 2) if (isFine(x + a * st * 0.5, z + b * st * 0.5)) { near = true; break; } if (!near) continue;
    const gx = (grovAt(x + 3.125, z) - grovAt(x - 3.125, z)) / 6.25, gz = (grovAt(x, z + 3.125) - grovAt(x, z - 3.125)) / 6.25, l = Math.hypot(gx, 1, gz); n.setXYZ(k, -gx / l, 1 / l, -gz / l); }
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
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}
// Marken runt en grottas öppning: trianglarna där delas i små bitar, och bara de bitar som skymmer själva gången tas bort.
function cutPatch(cut, pos, nor, uv, ti, mat) {
  const P = [], Q = [], U = [], C = [], n = 14, put = (A, src, sz, t, w) => { for (let k = 0; k < sz; k++) A.push(src[t[0] * sz + k] * w[0] + src[t[1] * sz + k] * w[1] + src[t[2] * sz + k] * w[2]); };
  for (const t of cut) for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) for (const up of [0, 1]) { if (up && i + j > n - 2) continue;
    const w = (up ? [[i + 1, j], [i, j + 1], [i + 1, j + 1]] : [[i, j], [i, j + 1], [i + 1, j]]).map(([a, b]) => { const u = a / n, v = b / n; return [1 - u - v, v, u]; }), at = k => w.reduce((s, q) => s + pos[t[0] * 3 + k] * q[0] + pos[t[1] * 3 + k] * q[1] + pos[t[2] * 3 + k] * q[2], 0) / 3;
    if (caveGap(at(0), at(1), at(2))) continue; for (const q of w) { put(P, pos, 3, t, q); put(Q, nor, 3, t, q); put(U, uv, 2, t, q); put(C, ti, 4, t, q); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(C, 4)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.keep = true; return m;
}
// Åns och bäckens stränder: mörkt grus på botten, blöt jord vid kanten och sedan gräs.
function strandFarg(x, z, h) { const k = kanalAt(x, z); if (!k || k.d > k.hw + 5) return null; const q = h - k.y, n = noise(x * 0.35, z * 0.35), a = smooth(0.75 + n * 0.5, 0.12, q); if (a < 0.01) return null;
  const g = smooth(0.1, -0.35, q); return [lerp(92, 104, g) + n * 22, lerp(78, 96, g) + n * 18, lerp(54, 74, g) + n * 14, a * 0.92]; }
// Den finare marken, i bitar om 200 meter så att bara det som syns ritas. Den har samma material som marken runt om, plus en egen färg per punkt.
function buildFine(scene, inner, outer, lodDist) {
  const tint = (im, key) => { const m = im.clone(); m.map = im.map; m.onBeforeCompile = (s, r) => { im.onBeforeCompile(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec4 vTint; varying float vBr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vBr = ( 1.0 - smoothstep( 0.45, 0.85, normal.y ) ) * aTint.a;'); s.uniforms.uNatt = NIGHT;;
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec4 vTint; varying float vBr; uniform float uNatt;\nvoid main() {').replace(/(#include <map_fragment>|#ifdef USE_MAP\n diffuseColor \*=[^\n]*\n#endif)/, '$1\n diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, vTint.a);\n totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.14, 0.11) * vBr * (1.0 - uNatt);'); }; m.customProgramCacheKey = () => 'fine-' + key; return m; };
  const mats2 = [tint(inner.material, 'in'), tint(outer.material, 'out')], groups = new Map(), H = SIZE / 2, col = new THREE.Color();
  for (const T of TILES.values()) { const io = Math.max(Math.abs(T.x0 + 12), Math.abs(T.z0 + 12)) < H ? 0 : 1, k = io + ',' + Math.floor(T.x0 / 200) + ',' + Math.floor(T.z0 / 200); if (!groups.has(k)) groups.set(k, { io, L: [] }); groups.get(k).L.push(T); }
  // Färgen tonas ut mot den grova marken, som redan har den i sin bild. Annars syns rutornas kanter som skarpa fält.
  const has = (T, i, j) => isFine(T.x0 + OCELL * (0.5 + i), T.z0 + OCELL * (0.5 + j)), rim = (T, a, b) => { let m = 1; for (const [i, j, d] of [[-1, 0, a], [1, 0, T.s - a], [0, -1, b], [0, 1, T.s - b], [-1, -1, Math.hypot(a, b)], [1, -1, Math.hypot(T.s - a, b)], [-1, 1, Math.hypot(a, T.s - b)], [1, 1, Math.hypot(T.s - a, T.s - b)]]) if (d < 6 && !has(T, i, j)) m = Math.min(m, smooth(0, 6, d)); return m; };
  const chunks = [];
  for (const { io, L } of groups.values()) { const idx2 = [], nv = L.reduce((a, T) => a + (T.s + 1) ** 2, 0), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ti = new Float32Array(nv * 4), idx = [], cut = []; let k = 0;
    for (const T of L) { const b0 = k, FS = T.s, FN = FS + 1, st = OCELL / FS; for (let b = 0; b < FN; b++) for (let a = 0; a < FN; a++, k++) { const x = T.x0 + a * st, z = T.z0 + b * st, h = T.h[b * FN + a]; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; uv[k * 2] = x / SIZE + 0.5; uv[k * 2 + 1] = 0.5 - z / SIZE;
        const gx = (terrainAt(x + st, z) - terrainAt(x - st, z)) / (2 * st), gz = (terrainAt(x, z + st) - terrainAt(x, z - st)) / (2 * st), l = Math.hypot(gx, 1, gz); nor[k * 3] = -gx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -gz / l;
        const c = x * x + z * z < 600000 ? (iBacke(x, z) ? backeFarg(x, z, Math.hypot(gx, gz)) : strandFarg(x, z, h)) : landPaint(x, z, h, Math.hypot(gx, gz)); if (c) { col.setRGB(clamp(c[0], 0, 255) / 255, clamp(c[1], 0, 255) / 255, clamp(c[2], 0, 255) / 255, THREE.SRGBColorSpace); c[3] *= rim(T, a, b); ti[k * 4] = col.r; ti[k * 4 + 1] = col.g; ti[k * 4 + 2] = col.b; ti[k * 4 + 3] = c[3]; } }
      for (let b = 0; b < FS; b++) for (let a = 0; a < FS; a++) { const q = b0 + b * FN + a, hx = T.x0 + a * st, hz = T.z0 + b * st; if (!caveHole(hx + st / 3, hz + st / 3)) idx.push(q, q + FN, q + 1); else cut.push([q, q + FN, q + 1]); if (!caveHole(hx + st * 2 / 3, hz + st * 2 / 3)) idx.push(q + 1, q + FN, q + FN + 1); else cut.push([q + 1, q + FN, q + FN + 1]); if (!(a & 1) && !(b & 1)) idx2.push(q, q + 2 * FN, q + 2, q + 2, q + 2 * FN, q + 2 * FN + 2); } }
    if (cut.length) scene.add(cutPatch(cut, pos, nor, uv, ti, mats2[io]));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aTint', new THREE.BufferAttribute(ti, 4)); geo.setIndex(idx); geo.computeBoundingSphere();
    // Långt bort räcker varannan punkt, alltså en fjärdedel av trianglarna. Kanten vid vattenfallet behåller sin form, annars skymmer berget fallet.
    const far = new THREE.BufferGeometry(); for (const k in geo.attributes) far.setAttribute(k, geo.attributes[k]); far.setIndex(idx2); far.boundingSphere = geo.boundingSphere;
    const m = new THREE.Mesh(geo, mats2[io]); m.receiveShadow = true; m.renderOrder = 1; m.userData.keep = true; scene.add(m); chunks.push({ m, geo, far, c: geo.boundingSphere.center, keep: L.some(T => Math.hypot(T.x0 + 250, T.z0 + 1836) < 40) }); }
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
// Äpplena flyttas till de riktiga trädens kvistar, längst ut och lågt i kronan där man ser dem.
const APPLE_S = 1.05;
function hangApples(pos) {
  const R = rng(12), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), out = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); if (y > 1.2 && y < 3.6 && Math.hypot(x, z) > 1.1) out.push(i); }
  for (const { o, list } of APPLES) { list.forEach((t, i) => { for (let k = 0; k < 12; k++) { v.fromBufferAttribute(pos, out[(R() * out.length) | 0]).multiplyScalar(0.93 * t.s * APPLE_S).applyAxisAngle(up, t.rot); m.makeScale(0.6, 0.6, 0.6).setPosition(t.x + v.x, t.h - 0.2 + v.y, t.z + v.z); o.setMatrixAt(i * 12 + k, m); } }); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }
}
async function loadModels(scene, base, chunks, fields, q) {
  if (typeof document === 'undefined' || typeof fetch === 'undefined') return;
  const TYPES = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }, SIZE_OF = { SCALAR: 1, VEC2: 2, VEC3: 3 }, loader = new THREE.TextureLoader(), texs = {};
  const tex = u => texs[u] || (texs[u] = (() => { const t = loader.load('assets/' + u); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })());
  async function model(name) {
    const g = await (await fetch('assets/' + name + '.gltf')).json(), bin = await (await fetch('assets/' + g.buffers[0].uri)).arrayBuffer();
    const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.slice(o, o + a.count * SIZE_OF[a.type] * T.BYTES_PER_ELEMENT)); };
    return g.meshes[0].primitives.map(p => {
      const geo = new THREE.BufferGeometry(), m = g.materials[p.material], ti = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture, uri = g.images[g.textures[ti.index].source].uri, bark = /Bark|Rock/.test(uri);
      geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
      geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
      const t = tex(uri), mat = bark ? new THREE.MeshLambertMaterial({ map: t }) : new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
      // Vind: löv och buskar vajar, mer ju högre upp de sitter.
      if (!bark) mat.onBeforeCompile = s => { s.uniforms.uWind = WIND; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float wph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;\n#else\n float wph = 0.0;\n#endif\n float wk = max(0.0, position.y) * 0.035; transformed.x += sin(uWind * 1.5 + wph + position.y * 0.7) * wk; transformed.z += cos(uWind * 1.1 + wph * 1.3 + position.x) * wk * 0.7;'); };
      if (!bark) backlit(mat, 1);
      return { geo, mat, tint: false, depth: bark ? null : new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 }) };
    });
  }
  const o = new THREE.Object3D(), col = new THREE.Color(), R = rng(606);
  // Ställer ut en modell på många platser, ruta för ruta. far = hur långt bort den ritas.
  // nara: [var den här modellen börjar, var den slutar] när två modeller delar på avståndet.
  function scatter(prims, items, far, lift, shadow, sten, nara = null) {
    if (!items.length) return;
    const cells = new Map(), CS = 200, mats = prims.map(p => ditherLod(p.mat, nara ? new THREE.Vector4(nara[0], nara[1] || far + 10, 10, nara[1] ? 10 : 34) : new THREE.Vector4(0, far + 10, 1, 34)));
    for (const t of items) { const key = Math.floor(t.x / CS) + ',' + Math.floor(t.z / CS); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(t); }
    for (const arr of cells.values()) {
      const light = arr.some(t => t.lt), ms = prims.map((p, pi) => { const m = new THREE.InstancedMesh(p.geo, mats[pi], arr.length); m.castShadow = shadow && !LITE; if (p.depth) m.customDepthMaterial = p.depth; return m; });
      let cx = 0, cz = 0;
      arr.forEach((t, i) => {
        o.position.set(t.x, t.h + lift * t.s, t.z); o.rotation.y = t.rot; o.scale.setScalar(t.s); o.updateMatrix(); if (sten) addSten(prims[0].geo, o.matrix);
        ms.forEach(m => { m.setMatrixAt(i, o.matrix); if (light) m.setColorAt(i, col.setScalar(t.lt || 1)); });
        cx += t.x / arr.length; cz += t.z / arr.length;
      });
      ms.forEach(m => { m.computeBoundingSphere(); scene.add(m); thin(m, { far: nara && nara[1] ? nara[1] + 14 : far + 45, fran: nara && nara[0] ? nara[0] - 4 : 0 }); });
      chunks.push({ x: cx, z: cz, ms, far, cur: -2 });
    }
  }
  // Träden på håll ligger i stora rutor för sig: två trianglar per träd och få ritanrop.
  function farField(prims, items, near, far) {
    const ft = q.renderer ? farTree(q.renderer, prims, near) : null; if (!ft) return; if (!ft.shoot()) IMP_WAIT.push(ft.shoot);
    const FS2 = 1320, big = new Map(), mat = ditherLod(ft.mat, new THREE.Vector4(near, far, 10, 120)); for (const t of items) { const key = Math.floor(t.x / FS2) + ',' + Math.floor(t.z / FS2); if (!big.has(key)) big.set(key, []); big.get(key).push(t); }
    for (const arr of big.values()) { const m = new THREE.InstancedMesh(ft.geo, mat, arr.length); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      arr.forEach((t, i) => { o.position.set(t.x, t.h, t.z); o.rotation.y = t.rot; o.scale.setScalar(t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, t.col); x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); });
      m.computeBoundingSphere(); m.userData.still = true; scene.add(m); chunks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ms: [m], far, imp: near, hh: Math.hypot(x1 - x0, z1 - z0) / 2, cur: -2 }); }
  }
  try {
    const T = await loadTrees(WIND, LITE), fd = LITE ? 900 : 2600, lod = q.lod, SR = LITE ? 0 : q.shadow >= 4096 ? 52 : 44;   // fd: så långt syns träden
    // Tre lövträd och granen. Varje träd får sin egen nyans, och några björkar har redan gulnat.
    const green = (t, c) => { const v = R(), w = R(); c.setRGB(1.02 + v * 0.42, 1.14 + v * 0.26, 0.62 + w * 0.24); }, birchCol = (t, c) => { const v = R(); if (v > 0.9) c.setRGB(1.9, 1.15, 0.3); else c.setRGB(1.05 + v * 0.3, 1.1 + v * 0.2, 0.7 + v * 0.2); }, spruceCol = (t, c) => { const v = R(); c.setRGB(0.5 + v * 0.2, 0.64 + v * 0.18, 0.62 + v * 0.18); };
    const plant = (sort, items, far, col2) => { if (!items.length) return; fields.push(treeField(scene, T[sort], items, lod, col2, SR)); farField(T[sort].prims, items, lod[lod.length - 1], far); };
    const kinds = (list, far, apple = []) => { const sp = [], bi = [], ek = apple.map(t => ({ ...t, s: t.s * APPLE_S, h: t.h - 0.1 })), as = []; list.forEach((t, i) => { if (t.sp) sp.push({ ...t, s: t.s * 1.75, h: t.h - 0.2 }); else if (i % 3 === 0) bi.push({ ...t, s: t.s * 2.05, h: t.h - 0.15 }); else if (i % 3 === 1) ek.push({ ...t, s: t.s * 2.45, h: t.h - 0.2 }); else as.push({ ...t, s: t.s * 2.3, h: t.h - 0.2 }); });
      plant('gran', sp, far, spruceCol); plant('bjork', bi, far, birchCol); plant('ek', ek, far, green); plant('ask', as, far, green); };
    kinds(base.list.concat(BIOME_TREES.filter((t, i) => !LITE || i % 2 === 0)), fd, ORCHARD); kinds(EDGE_TREES.filter((t, i) => !t.pine && (!LITE || i % 2 === 0)), 6000);
    base.leafMesh.visible = false; base.trunkMesh.visible = false; for (const m of SIMPLE_APPLE) m.visible = false; hangApples(T.ek.levels[0].leaf.attributes.position);
    fields.push(treeField(scene, T.buske, BUSHES.concat(FERNS.filter((f, i) => i % 6 === 1)).map(b => ({ ...b, s: b.s * 1.15, h: b.h - 0.05 })), LITE ? [22, 90] : lod[0] > 30 ? [18, 60, 240] : [14, 50, 180], green, LITE ? 0 : 30));
    const flower = await model('Flower_1_Clump');
    scatter(flower, FLOWERS, 150, 0, false);
    // Ängsblommor och bladväxter (ur ett fritt paket av khalifeh-modern): på Blomsterängen, i gläntor och bland ormbunkarna.
    try { const wf = await Promise.all([model('Wildflower_orange'), model('Wildflower_purple'), model('Wildflower_white'), model('Leafplant')]);
      for (let k = 0; k < 3; k++) scatter(wf[k], WILDFL.filter(t => t.k === k), 190, 0, false);
      scatter(wf[3], FERNS.filter((f, i) => i % 2 === 0).map(f => ({ ...f, s: f.s * 1.1 })), 150, 0, false);
    } catch (e) { /* blommorna är valfria */ }
    // Stenblocken har samma yta som berget. Måtten följer de gamla modellerna, så att hindren stämmer.
    const rocks = det => [41, 46, 52].map(n => { const geo = block(n, det); geo.scale(0.44, 0.56, 0.44); geo.translate(0, 0.32, 0); geo.setAttribute('aWy', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(-999), 1)); return [{ geo, mat: stenMaterial(LITE), depth: null }]; });
    // Längre bort än 45 meter räcker en enklare form: sprickorna och mossan finns i ytans ljus, inte i formen.
    const fin = LITE ? 2 : 3, N0 = 45; [[fin, [0, N0], true], [fin - 1, [N0, 0], false]].forEach(([det, nara, nr]) => rocks(det).forEach((r, k) => scatter(r, ROCKS.filter(t => t.k === k).map(t => ({ ...t, lt: t.lt ? 1.15 : 0 })), nr ? N0 + 20 : 420, -0.12, nr, nr, nara)));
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
      markers[j.order] = ring; fuse(top);
    }
    fuse(g); scene.add(g);
  }
  return { markers, fx };
}
// Bäcken som ett band av vatten, bron över den, kvarnen och stugan på fjället.
function buildKanaler(scene) {
  // Ån och bäcken, i bitar så att bara det som syns ritas. Nio punkter tvärs över, och djupet i varje punkt ger en mjuk strandkant.
  for (const K of KANAL) { const P = [], U = [-1, -0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8, 1], m = U.length, w = K.hw + 2.6, s0 = [0];
    K.S.forEach((p, i) => { P.push(p); const q = K.S[i + 1]; if (q) P.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: (p.y + q.y) / 2 }); });
    for (let i = 1; i < P.length; i++) s0[i] = s0[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);   // meter nedströms
    for (let a = 0; a < P.length - 1; a += 48) { const pos = [], dep = [], idx = [], fl = [];
      for (let i = a; i <= Math.min(a + 48, P.length - 1); i++) { const p = P[i], b = P[Math.max(0, i - 2)], c = P[Math.min(P.length - 1, i + 2)], dx = c.x - b.x, dz = c.z - b.z, l = Math.hypot(dx, dz) || 1;
        // Där ån rinner ut tonar den bort, så att sjöns yta tar över.
        for (const u of U) { const x = p.x - dz / l * w * u, z = p.z + dx / l * w * u, t = terrainAt(x, z), ut = Math.hypot(x - Z.lake.x, z - Z.lake.z) < Z.lake.r + 30 && t < WATER_Y - 0.02 && p.y < WATER_Y + 0.25; pos.push(x, p.y, z); dep.push(ut ? -0.6 : p.y - t); fl.push(s0[i], w * u, dx / l, dz / l); }
        if (i > a) for (let j = 0; j < m - 1; j++) { const k = (i - a) * m + j; idx.push(k - m, k, k - m + 1, k - m + 1, k, k + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setAttribute('aFl', new THREE.Float32BufferAttribute(fl, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const rm = waterMaterial(0, 0, true); rm.side = THREE.DoubleSide; const o = new THREE.Mesh(g, rm); o.userData.keep = true; scene.add(o); K.bit = (K.bit || []); K.bit.push({ L: P.slice(a, a + 49), u: rm.uniforms.uStn.value }); } }
}
function buildExtras(scene, waterMat) {
  const wood = new THREE.MeshLambertMaterial({ color: '#7a5634' }), B = BRIDGE, br = new THREE.Group();
  const deck = MOB(new THREE.BoxGeometry(B.hw * 2 + 0.3, 0.3, B.hl * 2 + 0.6), wood, br); deck.position.set(B.x, B.y - 0.16, B.z); deck.castShadow = deck.receiveShadow = true;
  for (const s of [-1, 1]) {
    const rail = MOB(new THREE.BoxGeometry(0.12, 0.12, B.hl * 2), wood, br); rail.position.set(B.x + s * B.hw, B.y + 1.0, B.z); rail.castShadow = true;
    for (let k = -3; k <= 3; k++) { const p = MOB(new THREE.BoxGeometry(0.16, 1.1, 0.16), wood, br); p.position.set(B.x + s * B.hw, B.y + 0.5, B.z + (k * B.hl) / 3.1); }
    for (const e of [-1, 1]) { const leg = MOB(new THREE.BoxGeometry(0.3, 5, 0.3), wood, br); leg.position.set(B.x + s * B.hw, B.y - 2.6, B.z + e * 4); }
  } fuse(br); scene.add(br);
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
  const farms = buildFarms(scene, BM, { terrainAt, signTexture, stallOf, roads: ROADS, vis: LITE ? [900, 120] : [1500, 210] }); ribbons(scene, [...ROADS.map(r => [r, 3.4, true]), ...HAYS.flatMap(f => [...(f.lane ? [[f.lane, 2, false]] : []), [f.lane2, 1.3, false]]), ...farms.lanes]); for (const y of farms.yards) paintYard(scene, y);
  const pole = MOB(new THREE.CylinderGeometry(0.06, 0.08, 7, 6), white, scene); pole.position.set(Z.mount.x + 6, terrainAt(Z.mount.x + 6, Z.mount.z - 4) + 3.5, Z.mount.z - 4);
  const flag = MOB(new THREE.BoxGeometry(1.8, 1.1, 0.04), new THREE.MeshLambertMaterial({ color: '#e0a92b' }), scene); flag.position.set(Z.mount.x + 6.95, pole.position.y + 2.9, Z.mount.z - 4);
  // Kristallerna i grottan bakom fallet vid åns källa. Klipporna och vattnet där byggs i natur.js.
  const rock = stenMaterial(LITE), R2 = rng(88), rG = [61, 67, 73].map(n => { const g = block(n, LITE ? 2 : 3); g.setAttribute('aWy', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(-999), 1)); return g; });
  const rk = (x, y, z, s, sy = s) => { const m = MOB(rG[(R2() * 3) | 0], rock, scene); m.position.set(x, y, z); m.scale.set(s, sy, s); m.rotation.set(R2() * 0.5, R2() * 6, R2() * 0.5); m.castShadow = true; m.updateMatrix(); addSten(m.geometry, m.matrix); return m; };
  const fx = 0.63, fz = 0.77, by = RS[0].bed, cx = RS[0].x + fx * 5.5, cz = RS[0].z + fz * 5.5;
  for (let k = 0; k < 4; k++) { const cr = MOB(new THREE.ConeGeometry(0.22, 0.9 + k * 0.2, 5), new THREE.MeshBasicMaterial({ color: ['#7fe3ff', '#b08bff', '#7fffd0', '#ffe27a'][k] }), scene); { const u = (k - 1.5) * 0.75, x = cx + fx * (1.6 - (k % 2) * 0.3) - fz * u, z = cz + fz * (1.6 - (k % 2) * 0.3) + fx * u; cr.position.set(x, terrainAt(x, z) + 0.35, z); } }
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
  for (const t of TRAILS) { const tg = new THREE.Group(), tm = new THREE.MeshLambertMaterial({ color: t.col }); t.pts.forEach(([x, z], i) => {
    const sx = x + 3.2, y = heightAt(sx, z), post = MOB(new THREE.BoxGeometry(0.14, 2.4, 0.14), wood, tg); post.position.set(sx, y + 1.2, z); post.castShadow = true;
    const bd = MOB(new THREE.BoxGeometry(1.3, 0.5, 0.08), tm, tg); bd.position.set(sx, y + 2.1, z);
    const sp = numberSprite(i + 1); if (sp) { sp.position.set(sx, y + 2.9, z); scene.add(sp); }
  }); fuse(tg); scene.add(tg); }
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
  return { blades, finds, farms };
}
// Ett band av grus som följer marken: stigarna mellan husen i byarna och vägarna ut till dem.
// Vägar och stigar: grus med mjuka, ojämna kanter där gräset växer in, två hjulspår och en grön sträng i mitten på de breda.
function roadMat() { const m = new THREE.MeshLambertMaterial({ color: '#b39c78', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), det = GROUND.det; if (!det) return m;
  m.onBeforeCompile = s => { s.uniforms.uDet = { value: det }; s.uniforms.uWet = WET; s.uniforms.uWetH = WU.uHor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRd; varying vec2 vRd; varying vec3 vRw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRd = aRd; vRw = position;').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 mq = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - min( 0.4, 0.17 / max( 0.5, -mvPosition.z ) + 0.004 ) ), 1.0 ); gl_Position.z = mq.z / mq.w * gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet; uniform float uWet; uniform vec3 uWetH; float gWet = 0.0; varying vec2 vRd; varying vec3 vRw;').replace('#include <map_fragment>', `#include <map_fragment>
 vec3 r1 = texture2D(uDet, vRw.xz * 0.38).rgb, r2 = texture2D(uDet, vRw.xz * 0.071).rgb; float e = (1.0 - abs(vRd.x)) * vRd.y, wob = (r2.b - 0.5) * 0.9 + (r1.g - 0.5) * 0.5;   // e: meter in från kanten
 if (e + wob * 0.55 < 0.16) discard;
 diffuseColor.rgb *= 0.66 + 0.62 * r1.g; diffuseColor.rgb *= 0.86 + 0.28 * r2.b;
 float wide = smoothstep(1.4, 1.65, vRd.y), off = abs(vRd.x) * vRd.y, rut = smoothstep(0.42, 0.12, abs(off - 0.78)), mid = smoothstep(0.42, 0.1, off + wob * 0.35);
 diffuseColor.rgb *= 1.0 - 0.2 * rut * wide; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.24, 0.07) * (0.6 + 0.8 * r1.r), mid * wide * 0.75);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.23, 0.08) * (0.6 + 0.8 * r1.r), smoothstep(0.6, 0.15, e + wob * 0.6) * 0.8);
 if (uWet > 0.01) { float pd = smoothstep(0.52, 0.6, r2.b * 0.75 + (1.0 - r1.g) * 0.25) * smoothstep(0.3, 0.9, uWet); diffuseColor.rgb *= mix(1.0, 0.52, uWet) * (1.0 - 0.4 * pd); gWet = pd; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if (uWet > 0.01) { float wf = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0); totalEmissiveRadiance += uWetH * uWet * (gWet * (0.12 + 0.75 * wf) + 0.12 * wf); }`); };
  return m; }
function ribbons(scene, lines) { const pos = [], idx = [], rd = [], LIFT = 0.075;
  let ln = 0; for (const [pts, wd0, clip, plain] of lines) { const up = clip ? 0 : (ln++ % 6) * 0.008; if (!clip) addLane(pts, wd0); const wd = wd0 + 0.7, P = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = i ? 1 : 0; k <= n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
    let prev = -1; for (let i = 0; i < P.length; i++) { const [x, z] = P[i], a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, P.length - 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, nx = -dz / d * wd / 2, nz = dx / d * wd / 2;
      if (clip && Math.max(Math.abs(x), Math.abs(z)) < 975) { prev = -1; continue; }
      const k = pos.length / 3; for (const s of [1, 0, -1]) { pos.push(x + nx * s, terrainAt(x + nx * s, z + nz * s) + LIFT + (plain ? 0.06 : up), z + nz * s); rd.push(plain ? 0 : s, plain ? 1.3 : wd / 2); } if (prev >= 0) for (const q of [0, 1]) idx.push(prev + q, k + q, prev + 1 + q, prev + 1 + q, k + q, k + 1 + q); prev = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRd', new THREE.Float32BufferAttribute(rd, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, roadMat()); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
function yardMat(map) { const m = new THREE.MeshLambertMaterial({ map, color: '#b39c78', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), det = GROUND.det; if (!det) return m;
  m.onBeforeCompile = s => { s.uniforms.uDet = { value: det }; s.uniforms.uWet = WET; s.uniforms.uWetH = WU.uHor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRw = position;').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 mq = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - min( 0.4, 0.17 / max( 0.5, -mvPosition.z ) + 0.004 ) ), 1.0 ); gl_Position.z = mq.z / mq.w * gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet; uniform float uWet; uniform vec3 uWetH; float gWet = 0.0; varying vec3 vRw;').replace('#include <map_fragment>', `
 vec3 r1 = texture2D(uDet, vRw.xz * 0.38).rgb, r2 = texture2D(uDet, vRw.xz * 0.071).rgb; float k = texture2D(map, vMapUv).r + ((r2.b - 0.5) * 0.7 + (r1.g - 0.5) * 0.5) * 0.55;
 float ed = smoothstep(0.3, 0.62, k); if (ed < 0.01) discard;
 diffuseColor.rgb *= (0.66 + 0.62 * r1.g) * (0.86 + 0.28 * r2.b); diffuseColor.rgb = mix(vec3(0.2, 0.23, 0.08) * (0.6 + 0.8 * r1.r), diffuseColor.rgb, smoothstep(0.4, 0.85, k)); diffuseColor.a *= ed;
 if (uWet > 0.01) { float pd = smoothstep(0.52, 0.6, r2.b * 0.75 + (1.0 - r1.g) * 0.25) * smoothstep(0.3, 0.9, uWet); diffuseColor.rgb *= mix(1.0, 0.52, uWet) * (1.0 - 0.4 * pd); gWet = pd; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 if (uWet > 0.01) { float wf = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0); totalEmissiveRadiance += uWetH * uWet * (gWet * (0.12 + 0.75 * wf) + 0.12 * wf); }`); };
  return m; }
// Byarnas gårdsplan och stigar: allt målas i en gemensam mask och läggs som ett enda lager på marken, så att inget överlappar eller flimrar.
function paintYard(scene, { v, R, lanes }) {
  for (const [p, w] of lanes) addLane(p, w); for (let r = 0; r < R; r += 1.4) addLane([...Array(25)].map((_, i) => [v.x + Math.cos(i / 24 * 6.2832) * r, v.z + Math.sin(i / 24 * 6.2832) * r]), 1.6);
  if (typeof document === 'undefined') return;
  let half = R; for (const [p, w] of lanes) for (const [x, z] of p) half = Math.max(half, Math.abs(x - v.x) + w, Math.abs(z - v.z) + w); half += 2;
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d', { willReadFrequently: true }), S = N / (half * 2), X = a => (a - v.x + half) * S, Y = a => (a - v.z + half) * S;
  c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.lineCap = c.lineJoin = 'round';
  for (let k = 0; k <= 8; k++) { const ex = 1.5 - k * 0.25, g = Math.round(255 * (k + 1) / 9); c.strokeStyle = c.fillStyle = `rgb(${g},${g},${g})`;   // mjuk kant: från bred och svag till smal och full
    for (const [p, w] of lanes) { c.lineWidth = (w + ex) * S; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])))); c.stroke(); }
    c.beginPath(); c.arc(X(v.x), Y(v.z), (R + ex / 2) * S, 0, 7); c.fill(); }
  const img = c.getImageData(0, 0, N, N).data, G = Math.ceil(half * 2 / 2.5), st = half * 2 / G, pos = [], uv = [], idx = [], id = new Map();
  const vert = (i, j) => { const q = i * 1000 + j; if (!id.has(q)) { const x = v.x - half + i * st, z = v.z - half + j * st; id.set(q, pos.length / 3); pos.push(x, terrainAt(x, z) + 0.085, z); uv.push(i / G, j / G); } return id.get(q); };
  const used = (i, j) => { const a = Math.max(0, Math.floor(i * N / G) - 1), b = Math.min(N - 1, Math.ceil((i + 1) * N / G) + 1), e = Math.max(0, Math.floor(j * N / G) - 1), f = Math.min(N - 1, Math.ceil((j + 1) * N / G) + 1); for (let y = e; y <= f; y += 2) for (let x = a; x <= b; x += 2) if (img[(y * N + x) * 4]) return true; return false; };
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) if (used(i, j)) { const a = vert(i, j), b = vert(i + 1, j), d = vert(i, j + 1), e = vert(i + 1, j + 1); idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4;
  const m = new THREE.Mesh(g, yardMat(t)); m.name = 'yard'; m.receiveShadow = true; m.renderOrder = -1; scene.add(m); }
// Skyltar i världen, på spelarens språk. Texten är den svenska, eller en funktion som ger texten. Byts språket ritas alla om.
const liveSigns = new Set();
export function redrawSigns() { for (const draw of liveSigns) draw(); }
export function signTexture(text, { h = 128, size = 76, line = 10, upper = false } = {}) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = h;
  const c = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const draw = () => { let s = typeof text === 'function' ? text() : tr(text); if (upper) s = s.toUpperCase();
    c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 512, h); c.strokeStyle = '#3a2a1c'; c.lineWidth = line; c.strokeRect(line / 2, line / 2, 512 - line, h - line);
    c.fillStyle = '#3a2a1c'; c.font = `900 ${size}px "Albert Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(s).width; if (w > 480) c.font = `900 ${Math.floor((size * 480) / w)}px "Albert Sans", sans-serif`;
    c.fillText(s, 256, h / 2 + 4); t.needsUpdate = true; };
  draw(); liveSigns.add(draw); t.addEventListener('dispose', () => liveSigns.delete(draw));
  return t;
}
// "Annas stall" på svenska, och samma sak på de andra språken.
export const stallOf = name => (getLang() === 'sv' ? name + (/[sxz]$/i.test(name) ? '' : 's') + ' stall' : tr(`Stallet hos ${name}`));
function buildFeed(scene) {
  const y = Z.stable.h;
  const hay = mats().hay;
  for (const [dx, dz, dy, rot] of [[0, 0, 0.6, 0], [1.5, 0.3, 0.6, 0.4], [0.7, 0.2, 1.75, 1.2]]) {
    const h = MOB(roundBale(), hay, scene);
    h.rotation.z = Math.PI / 2; h.rotation.y = rot; h.position.set(Z.feed.x + dx, y + dy, Z.feed.z + dz); h.castShadow = true;
  }
  const crate = MOB(new THREE.BoxGeometry(0.8, 0.5, 0.6), new THREE.MeshLambertMaterial({ color: '#8a5a30' }), scene);
  crate.position.set(Z.feed.x - 1.4, y + 0.25, Z.feed.z + 0.9); crate.castShadow = true;
  const car = MOB(new THREE.BoxGeometry(0.66, 0.12, 0.46), new THREE.MeshLambertMaterial({ color: '#e8802a' }), scene);
  car.position.set(Z.feed.x - 1.4, y + 0.52, Z.feed.z + 0.9);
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
export const SEAWIND = { value: 0 }, WET = { value: 0 }, RAIN = { value: 0 };   // blåsten till havs och vätan
const WU = { uWind: SEAWIND, uRain: RAIN, uTop: { value: new THREE.Color('#2f74c8') }, uHor: { value: new THREE.Color('#c4ddf2') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff6e0') }, uTime: { value: 0 }, uFog: { value: new THREE.Color('#a9c6e6') }, uReflTex: { value: null }, uReflVP: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
const MIRRORS = [];   // allt vatten som kan spegla: sjön, dammarna och ån
const waterMaterial = (flat, mirror, flod) => waterMat(WU, flat, mirror, LITE, flod);
const APPLES = [];   // äpplena ritas bara på nära håll
// Platser att upptäcka: Hästskoporten på en kulle och Äppellunden med röda äpplen.
function buildLandmarks(scene) {
  const stone = new THREE.MeshLambertMaterial({ color: '#8d9197' }), a = PLACES[3], ay = heightAt(a.x, a.z);
  const arch = MOB(new THREE.TorusGeometry(4.6, 0.85, 7, 22, Math.PI * 1.3), stone, scene); arch.position.set(a.x, ay + 4.3, a.z); arch.rotation.z = -Math.PI * 0.15; arch.castShadow = true;
  for (let i = 0; i < 9; i++) { const an = (i / 9) * 6.283, s = MOB(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.25, 0), stone, scene); s.position.set(a.x + Math.cos(an) * 9, heightAt(a.x + Math.cos(an) * 9, a.z + Math.sin(an) * 9) + 0.3, a.z + Math.sin(an) * 9); s.rotation.set(i, i * 2, i * 3); s.castShadow = true; s.updateMatrix(); addSten(s.geometry, s.matrix); }
  // Äppellunden och kyrkogården ritas var för sig, så att träd långt borta inte ritas i onödan.
  for (const list of [ORCHARD.slice(0, -KYRKTRAD.length), ORCHARD.slice(-KYRKTRAD.length)]) { const o = new THREE.Object3D(), n = list.length, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2, 7), new THREE.MeshLambertMaterial({ color: '#6a4a30' }), n),
    cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, 1), new THREE.MeshLambertMaterial({ color: '#4f9440' }), n), ap = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 9, 7), nearFade(new THREE.MeshLambertMaterial({ color: '#c4262a' }), 4.5, 8), n * 12), R = rng(5);
  list.forEach((t, i) => { o.rotation.set(0, t.rot, 0); o.scale.setScalar(t.s); o.position.set(t.x, t.h + 1 * t.s, t.z); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
    o.position.y = t.h + 3.3 * t.s; o.scale.set(t.s, t.s * 0.8, t.s); o.updateMatrix(); cr.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 12; k++) { const an = R() * 6.283, el = R() * 1.9 - 0.75, rr = 2.05 * t.s; o.scale.setScalar(1); o.position.set(t.x + Math.cos(an) * Math.cos(el) * rr, t.h + 3.3 * t.s + Math.sin(el) * rr * 0.8, t.z + Math.sin(an) * Math.cos(el) * rr); o.updateMatrix(); ap.setMatrixAt(i * 12 + k, o.matrix); } });
  tr.castShadow = cr.castShadow = true; for (const q of [tr, cr, ap]) q.computeBoundingSphere(); scene.add(tr, cr, ap); SIMPLE_APPLE.push(tr, cr); APPLES.push({ o: ap, list, x: list[0].x, z: list[0].z }); }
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
  const o = new THREE.Object3D(), T = thin(im, { pad: 0.3 }), M = T.at[0].src, K = T.at[1].src; let lx = 1e9, lz = 1e9;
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
      o.position.set(x, h, z); o.rotation.y = b[2]; o.scale.setScalar(Math.max(0.0001, b[3] * fade * ok * (fl ? 1.25 : 1))); o.updateMatrix(); o.matrix.toArray(M, i * 16);
      (fl ? FL[b[5]] : cols[i]).toArray(K, i * 3);
    }
    T.measure();
  } };
}

// Vad som växer i en punkt: markens höjd, hur högt gräset är, hur tätt det blommar, blommans färg och (utanför mitten) markens färg.
// Läses av grass.js i ett litet rutnät runt ryttaren. s = 0 betyder kal mark. force: strån även där marken inte är grön (säd, ljung och strandgräs).
export function coverAt(x, z, o) { const h = terrainAt(x, z), r2 = x * x + z * z; o.h = h; o.s = 0; o.bloom = 0; o.hue = 0; o.force = 0; const B = r2 > 672400 ? biomeAt(x, z) : null, out = Math.max(Math.abs(x), Math.abs(z)) > SIZE / 2 - 8;
  o.col = null; if (x > 2600) return o;
  if (out) { const st = Math.min(1, (Math.abs(terrainAt(x + 3, z) - h) + Math.abs(terrainAt(x, z + 3) - h)) / 3); o.col = biomeColor(x, z, h, smooth(0.22, 0.6, st)); if (st > 0.85) return o; }
  const tuft = noise(x * 0.045 + 8, z * 0.045 + 3), wide = noise(x * 0.011 + 2, z * 0.011 + 40); let s = 0.7 + 0.75 * smooth(0.45, 0.85, wide) + 0.3 * tuft, bl = bloomAt(x, z);
  if (r2 < 600000 && backBrant(x, z) > 0.85) return o;   // inget gräs på klipporna i backarna
  if (r2 < 6400 && (laneDist(x, z) < 0.35 || houseAt(x, z, 0.3))) return o;   // startbyns grus och hus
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
  for (let b = 0; b < 16; b++) {
    const a = R() * 6.28, r = R() * 0.46, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.55 + R() * 0.6, w = LITE ? 0.016 : 0.0115, lx = (R() - 0.5) * 0.3, lz = (R() - 0.5) * 0.3, ca = R() * 3.14, wx = Math.cos(ca) * w, wz = Math.sin(ca) * w;
    v.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const nrm = new Float32Array(v.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), uni = { uT: { value: 0 }, uP: { value: new THREE.Vector3() } };
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uni.uT; s.uniforms.uP = uni.uP; s.uniforms.uClr = GRASS_CLR; Object.assign(s.uniforms, SPAR);
    s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uT; uniform vec3 uP, uClr; varying float vTy; \n' + SPAR_GLSL + '\nvoid main() { vTy = position.y;').replace('#include <begin_vertex>',
      'vec3 transformed = vec3( position );\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz; float sc = length( instanceMatrix[0].xyz ); float hh = position.y;\n float wv = sin( uT * 1.7 + ip.x * 0.35 + ip.z * 0.27 ) * 0.10 + sin( uT * 3.1 + ip.x * 1.3 ) * 0.04 + 0.3 * smoothstep( 0.35, 1.0, sin( dot( ip.xz, vec2( 0.052, 0.031 ) ) - uT * 1.25 + 2.2 * sin( ip.z * 0.019 + uT * 0.17 ) ) );\n vec2 away = ip.xz + position.xz * sc - uP.xz; float dd = max( length( away ), 0.05 ); float push = ( 1.0 - smoothstep( 0.5, 2.0, dd ) ) * 0.8;\n transformed.x += hh * ( wv + push * away.x / dd ); transformed.z += hh * ( wv * 0.6 + push * away.y / dd ); transformed.y -= hh * push * 0.5; { vec2 wp = ip.xz + position.xz * sc; float tk = sparK( wp ); if ( tk > 0.0 ) tk *= textureLod( uTr, wp / uTrO.z, 0.0 ).b; float a = fract( sin( dot( ip.xz, vec2( 12.99, 78.23 ) ) ) * 43758.5 ) * 6.28; transformed.xz += vec2( cos( a ), sin( a ) ) * hh * tk * 0.8; transformed.y -= hh * tk * 0.7; } transformed *= smoothstep( uClr.z * 0.8, uClr.z + 0.01, length( ip.xz - uClr.xy ) );\n#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vTy; \nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.42, 1.12, smoothstep(0.0, 0.85, vTy));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');   // mörkt nere vid roten, ljust i topparna
  };
  const im = new THREE.InstancedMesh(geo, mat, count), base = [], col = new THREE.Color();
  for (let i = 0; i < count; i++) { base.push([R() * 100, R() * 100, 0.8 + R() * 0.6]); const k = R(); if (R() < 0.2) col.setRGB(0.66 + k * 0.1, 0.6 + k * 0.08, 0.34, THREE.SRGBColorSpace); else col.setRGB(0.36 + k * 0.17, 0.5 + k * 0.1, 0.18 + k * 0.08, THREE.SRGBColorSpace); im.setColorAt(i, col); }
  im.frustumCulled = false; im.receiveShadow = true; scene.add(im);
  const o = new THREE.Object3D(), base0 = Array.from(im.instanceColor.array), T = thin(im, { pad: 1.4 }), M = T.at[0].src, sp = base.map(() => ({ x: 1e9, z: 1e9, ok: false, h: 0 })); let lx = 1e9, lz = 1e9, lk = '';
  return { uni, update(px, pz) {
    if (Math.hypot(px - lx, pz - lz) < 4) return;
    lx = px; lz = pz;
    for (let i = 0; i < count; i++) {
      const b = base[i], x = px + ((((b[0] - px) % 100) + 150) % 100) - 50, z = pz + ((((b[1] - pz) % 100) + 150) % 100) - 50, q = sp[i];
      // De flesta tuvorna står kvar sedan sist. Bara de som har flyttat till andra sidan av fältet behöver slå upp marken igen.
      if (Math.abs(q.x - x) + Math.abs(q.z - z) > 0.01) { q.x = x; q.z = z; q.ok = x < 2900 && tallAt(x, z) && surfaceAt(x, z) === 'grass'; q.h = q.ok ? heightAt(x, z) : -50; }
      const ok = q.ok, fade = smooth(50, 38, Math.hypot(x - px, z - pz));
      o.position.set(x, q.h, z); o.scale.setScalar(ok ? Math.max(0.001, b[2] * fade) : 0.001); o.updateMatrix(); o.matrix.toArray(M, i * 16);
    }
    // Stråna tar färg efter området: mörkare i Storskogen, blekare vid havet.
    const B = biomeAt(px, pz), w = B.k, kr = lerp(1, B.skog * 0.42 + B.kust * 1.25 + B.fjall * 0.85 + B.hed, w), kg = lerp(1, B.skog * 0.55 + B.kust * 1.1 + B.fjall * 0.85 + B.hed, w), kb = lerp(1, B.skog * 0.6 + B.kust * 1.2 + B.fjall * 0.9 + B.hed, w), key = kr.toFixed(2) + kg.toFixed(2);
    if (key !== lk) { lk = key; const a = T.at[1].src; for (let i = 0; i < a.length; i += 3) { a[i] = base0[i] * kr; a[i + 1] = base0[i + 1] * kg; a[i + 2] = base0[i + 2] * kb; } }
    T.measure();
  } };
}

// På svagare enheter kastar bara hästar, ryttare och enstaka föremål nära ryttaren skugga. Träd och staket gör det inte.
// Nu finns allt som marken ska vara jämn runt. Det som redan har fått en höjd flyttas med. Träd och stenar får stå lite djupare i tuvorna, det sparar tid vid laddningen.
REL.on = true; for (const L of [TREES, BIOME_TREES, EDGE_TREES, ROCKS, BUSHES, FLOWERS, FERNS, WILDFL, ORCHARD, BACKSAK.STENAR, BACKSAK.KLIPPOR]) for (const t of L) { if (t.rel || isFine(t.x, t.z)) continue; const d = svall(t.x, t.z) + (L === FLOWERS || L === WILDFL || L === FERNS ? tuvor(t.x, t.z) : 0); if (!d) continue; if (t.h !== undefined) t.h += d; if (t.y !== undefined) t.y += d; t.rel = 1; }
let LITE = false, treesSolid = false;
// Byggs i steg med korta pauser emellan, så att sidan lever medan den laddar.
export async function buildWorld(scene, q) {
  LITE = !!q.lite; await andas(0.52);
  const terrain = buildTerrain(q);
  await andas(0.6); const outerG = buildOuter(terrain, q); scene.add(terrain); scene.add(outerG); const fineLod = buildFine(scene, terrain, outerG, q.lite ? 260 : q.shadow >= 2048 ? 700 : 420);
  // Marklagret närmast kameran. r = den riktiga höjden, g = det som de stora rutorna visar.
  const GP = terrain.geometry.attributes.position.array, gHojd = (x, z) => { if (Math.max(Math.abs(x), Math.abs(z)) >= SIZE / 2) return coarseAt(x, z); const u = (x + SIZE / 2) / 6.25, v = (z + SIZE / 2) / 6.25, i = Math.min(319, Math.floor(u)), j = Math.min(319, Math.floor(v)), f = u - i, g = v - j, at = (a, b) => GP[(b * 321 + a) * 3 + 1]; return f + g <= 1 ? at(i, j) + (at(i + 1, j) - at(i, j)) * f + (at(i, j + 1) - at(i, j)) * g : at(i + 1, j + 1) + (at(i, j + 1) - at(i + 1, j + 1)) * (1 - f) + (at(i + 1, j) - at(i + 1, j + 1)) * (1 - g); };
  const tacke = buildTacke(scene, { inne: terrain, ute: outerG, lite: LITE, size: SIZE, fyll: (x, z, ut, k) => { x = clamp(x, -2599, 2599); z = clamp(z, -2599, 2599); const e = 0.01, fin = isFine(x + e, z + e) && isFine(x - e, z - e) && isFine(x + e, z - e) && isFine(x - e, z + e), kn = fin || isFine(x + e, z + e) || isFine(x - e, z - e) || isFine(x + e, z - e) || isFine(x - e, z + e); if (kn) { ut[k] = ut[k + 1] = terrainAt(x, z); ut[k + 2] = fin ? 1 : 0; ut[k + 3] = 0; return; } const g = gHojd(x, z), m = tuMask(x, z); ut[k + 1] = g; ut[k] = m > 0 ? lerp(g, terrainAt(x, z), Math.min(1, m * 1.5)) : g; ut[k + 2] = 0; ut[k + 3] = m; } });
  const sno = typeof document === 'undefined' || !GROUND.det ? null : buildSno(scene, { hojd: terrainAt, det: GROUND.det, lite: LITE, size: SIZE, SNOW, tid: WIND, fri: (x, z) => { const h = terrainAt(x, z), l = x * x + z * z > 672400 ? levelAt(x, z) : null; if ((l !== null && h < l + 0.15) || deckNear(x, z) || caveAt(x, z, h) || houseAt(x, z, 0.8)) return 0; return smooth(1.9, 4.2, roadDist(x, z)) * smooth(0.2, 1.6, laneDist(x, z)) * (x * x + z * z < 672400 ? smooth(1.4, 3.4, pathDist(x, z)) : 1); } });
  const dalar = typeof document === 'undefined' ? null : buildDalar(OH, ON, OUT);
  tiles(terrain, 350, 1, { n: 321, fran: 170, tol: 0.25 }); tiles(outerG, 870);
  await andas(0.68);
  // Träden ute i områdena tar emot, precis som i mitten. På svagare enheter ritas vartannat träd, och då är det bara de som tar emot.
  if (!treesSolid) { treesSolid = true; for (const L of [BIOME_TREES, EDGE_TREES]) L.forEach((t, i) => { if (!LITE || i % 2 === 0) addCollider(t.x, t.z, 0.3 * t.s); }); }
  // Havet söder om kusten: samma vatten som i sjön, i ett glest rutnät som vet djupet i varje punkt.
  // Rutnätet är tätare vid klipporna, öarna och sandbanken.
  let sea; { const fine = LITE ? 16 : 6, line = (a, b, c, d, st) => { const o = []; for (let v = a; v < c; v += Math.min(50, c - v)) o.push(v); for (let v = c; v < d; v += st) o.push(v); for (let v = d; v < b; v += Math.min(50, b - v)) o.push(v); o.push(b); return o; };
    const xs = line(-OUT / 2, OUT / 2, -1200, 1200, fine * 2).concat([]).filter(v => v < -540 || v > 420), xf = []; for (let v = -540; v <= 420; v += fine) xf.push(v); const X = xs.concat(xf).sort((p, q) => p - q), Zs = line(1100, 2600, 1440, 1860, fine), pos = new Float32Array(X.length * Zs.length * 3), dep = new Float32Array(X.length * Zs.length), nor = new Float32Array(pos.length), idx = [], nx = X.length;
    for (let j = 0, k = 0; j < Zs.length; j++) for (let i = 0; i < nx; i++, k++) { pos[k * 3] = X[i]; pos[k * 3 + 2] = Zs[j]; nor[k * 3 + 1] = 1; dep[k] = WATER_Y - terrainAt(X[i], Zs[j]); if (i && j) idx.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); sg.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); sg.setIndex(idx);
    const me = MOB(sg, waterMaterial(0), scene); me.position.set(0, WATER_Y, 0); me.frustumCulled = false; tiles(me, 520, 6); sea = { mesh: me, mirror: { x: 0, z: 2250, r: 760, y: WATER_Y, mat: me.material, mesh: me } }; MIRRORS.push(sea.mirror); }
  // Sjön: ett rutnät som vet hur djupt det är i varje punkt, så att kanten mot stranden blir mjuk.
  const wg = new THREE.PlaneGeometry((Z.lake.r + 30) * 2, (Z.lake.r + 30) * 2, 72, 72); wg.rotateX(-Math.PI / 2);
  { const wp = wg.attributes.position, dep = new Float32Array(wp.count); for (let i = 0; i < wp.count; i++) dep[i] = WATER_Y - terrainAt(wp.getX(i) + Z.lake.x, wp.getZ(i) + Z.lake.z); wg.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); }
  const water = MOB(wg, waterMaterial(0), scene); water.position.set(Z.lake.x, WATER_Y, Z.lake.z); MIRRORS.push({ x: Z.lake.x, z: Z.lake.z, r: Z.lake.r, y: WATER_Y, mat: water.material, mesh: water });
  buildKanaler(scene);
  const land = buildLand(scene, { waterMaterial, MIRRORS, terrainAt, surfaceAt, lake: Z.lake, kanal: KANAL, bro: BRIDGE, lite: LITE, far: q.treeDist, shadow: q.shadow >= 2048 && !LITE, addCollider, WU, free: clearRamp, vag: (x, z) => Math.min(roadDist(x, z), laneDist(x, z) + 2, pathDist(x, z)) }), sites = buildSites(scene, { terrainAt, lite: LITE });
  await andas(0.74); const treeBase = buildTrees(scene, q.trees), treeChunks = [], treeFields = [];
  treeShadeMap([[TREES, t => 2.8 * t.s], [EDGE_TREES, (t, i) => (t.sp ? 2.4 : 2.9) * t.s], [BIOME_TREES, t => (t.sp ? 2.4 : 2.9) * t.s]].map(([l, f], i) => [LITE && i ? l.filter((t, k) => k % 2 === 0) : l, f]), OUT, LITE ? 1024 : q.shadow >= 4096 ? 4096 : 2048);
  loadModels(scene, treeBase, treeChunks, treeFields, q);
  const wild = buildWild(scene, { terrainAt, lite: LITE, FENCEP, WALLP, HAYS, dist: q.treeDist }); buildFences(scene); buildFeed(scene); buildReeds(scene); buildBackar(scene, { ...BACKSAK, hojd: terrainAt, lite: LITE, shadow: q.shadow >= 2048 && !LITE }); buildMountains(scene); buildLandmarks(scene); buildPonds(scene);
  await andas(0.82);
  const { markers, fx } = buildJumps(scene), extras = buildExtras(scene, water.material), skyO = buildSky(scene, q.shadow >= 4096 ? 2 : q.shadow >= 2048 ? 1 : 0), grass = q.grass && GROUND.map && GROUND.det ? buildGrass(scene, { fancy: q.shadow >= 4096, petals: q.shadow >= 2048, map: GROUND.map, det: GROUND.det, cover: coverAt, size: SIZE, waterY: WATER_Y, sno: { lager: sno, gen: () => Math.round(SNOW.value * 20) * 2 + (sno && sno.pa ? 1 : 0) }, rng: rng(909), wind: WIND, near: q.grass[0], far: q.grass[1], bl: q.blade, ponds: PONDS.map(p => ({ x: p.x, z: p.z, r: p.r + 0.6 })) }) : null, tufts = buildTufts(scene, q.tufts, !!grass), tall = buildTall(scene, q.tall);
  await andas(0.88);
  const hemi = new THREE.HemisphereLight('#a9c8ff', '#8f8a5a', 2.4), sun = new THREE.DirectionalLight('#ffffff', 2.4);
  scene.add(hemi, sun, sun.target);
  if (q.shadow) {
    sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow);
    // Skuggkartan täcker ett mindre område tätt kring ryttaren, så att ben, svans och ryttare får egna, skarpa skuggor.
    const c = sun.shadow.camera, e = q.lite ? 9 : q.shadow >= 4096 ? 36 : 30; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 300; sun.shadow.radius = q.shadow >= 4096 ? 1.6 : 1.3;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; shadeCull(sun);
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
  const RF = { rt: null, cam: new THREE.PerspectiveCamera(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y - 0.02), n: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(), v: new THREE.Vector3(), t: new THREE.Vector3(), l: new THREE.Vector3(), m: new THREE.Matrix4(), fr: new THREE.Frustum(), c4: new THREE.Vector4(), q4: new THREE.Vector4(), pv: new THREE.Plane() };
  let GOM = null;   // gräs, blommor och småsten: syns inte i spegelbilden, där ytan ändå krusar sig
  function noReflect() { WU.uReflOn.value = 0; }
  // div: hur många gånger lägre upplösning spegelbilden får än skärmen.
  function reflect(renderer, camera, div = 2, amount = 1) {
    // Spegelbilden gäller en vattenyta i taget: den som ligger närmast kameran. Rinnande vatten speglar inte världen, det har strömmen i stället.
    const cx = camera.position.x, cz = camera.position.z; let best = null, bd = 260, by = 0;
    for (const b of MIRRORS) { const d = Math.hypot(cx - b.x, cz - b.z) - b.r, y = b.y; if (d < bd && camera.position.y > y + 0.3) { bd = d; best = b; by = y; } }
    for (const b of MIRRORS) b.mat.uniforms.uMirror.value = b === best ? 1 : 0;
    if (!best) { WU.uReflOn.value = 0; return; }
    // Syns inte vattnet i bild behövs ingen spegelbild.
    RF.fr.setFromProjectionMatrix(RF.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (best.mesh.frustumCulled && !RF.fr.intersectsObject(best.mesh)) { WU.uReflOn.value = 0; return; }
    RF.plane.constant = -by - 0.02;
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); if (!RF.rt) RF.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }); const rw = Math.max(64, Math.floor(sz.x / div)), rh = Math.max(64, Math.floor(sz.y / div)); if (RF.rt.width !== rw || RF.rt.height !== rh) RF.rt.setSize(rw, rh);
    const c = RF.cam; RF.p.set(camera.position.x, by, camera.position.z);
    RF.v.subVectors(RF.p, camera.position).reflect(RF.n).negate().add(RF.p);                       // kamerans läge speglat i vattenytan
    RF.l.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position); RF.t.subVectors(RF.p, RF.l).reflect(RF.n).negate().add(RF.p);
    c.position.copy(RF.v); c.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(RF.n); c.lookAt(RF.t); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    WU.uReflVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    // Allt under vattenytan klipps bort genom att kamerans främre plan läggs i vattnet. renderer.clippingPlanes skulle ge varje material en egen
    // variant av sin shader, som byts fram och tillbaka varje bild och kostar både ett hack första gången och tid hela vägen.
    { const pv = RF.pv.copy(RF.plane).applyMatrix4(c.matrixWorldInverse), e = c.projectionMatrix.elements, k = RF.c4.set(pv.normal.x, pv.normal.y, pv.normal.z, pv.constant), w = RF.q4;
      w.set((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(w)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1; e[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
    const sa = renderer.shadowMap.autoUpdate, tg = renderer.getRenderTarget(); for (const b of MIRRORS) b.mesh.visible = false; const gom = (GOM || (GOM = [...thinned(), ...(grass ? [grass.near, grass.far] : [])])).filter(o => o.visible); for (const o of gom) o.visible = false; WU.uReflOn.value = 0; renderer.shadowMap.autoUpdate = false;
    WU.uReflTex.value = null;   // floden och ån ritas med i spegelbilden, och får inte läsa samma bild som de ritas i: då hoppar grafikkortet över dem
    renderer.setRenderTarget(RF.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(tg);
    renderer.shadowMap.autoUpdate = sa; for (const b of MIRRORS) b.mesh.visible = true; for (const o of gom) o.visible = true; WU.uReflTex.value = RF.rt.texture; WU.uReflOn.value = amount; }
  // Väljer ut det som syns i den här bilden. Körs sist, när kameran står där den ska.
  const _see = new THREE.Vector3();
  const U = urvalet([cam => { for (const f of treeFields) f.update(cam, _see); }, ...(grass ? [() => grass.near.userData.pick(), () => grass.far.userData.pick()] : []), () => thinAll()]); let trad = 0;
  function see(cam) { U.nya = trad !== treeFields.length; trad = treeFields.length; U.kor(cam, sun); if (U.nya) for (const f of treeFields) f.update(cam, _see); if (thinNya()) { setView(cam, sun, false, U.pad(), U.flytt); thinAll(true); } setView(cam, sun, false); }
  const fjarr = q.shadow ? fjarrSkuggor(scene, { terrainAt, ...(q.lite ? { far: 230, near: 32, size: 1024 } : q.shadow >= 4096 ? { far: 420, near: 46, size: touch ? 1536 : 2048 } : { far: 320, near: 40, size: 1280 }) }) : null;
  settle(scene, [sun, sun.target, water, sea.mesh, skyO.sky, sites.lantern, ...fx.filter(Boolean).map(f => f.top.parent), ...Object.values(extras.finds)]);
  return { sno, tacke, fjarr, natur: land.natur, terrain, water, markers, sun, hemi, makeEnv, reflect, noReflect, see, glom: U.glom, lantern: sites.lantern, ringBell: sites.ring,
    knock(id) { if (fx[id]) fx[id].t = 0; },
    hideFind(id) { if (extras.finds[id]) extras.finds[id].visible = false; },
    update(dt, tod, focus, camPos, wx = { cover: 0.3, haze: 0 }, cam = null) {
      extras.blades.rotation.z += dt * 0.5; extras.farms.update(focus.x, focus.z); land.update(dt, focus, tod, wx.px || 900); sites.update(dt, focus, wx); for (const a of APPLES) a.o.visible = Math.hypot(a.x - focus.x, a.z - focus.z) < 260; fineLod(focus.x, focus.z); tacke.update(focus.x, focus.z); if (sno) { sno.glimt.value.x = Math.min(1, sun.intensity / 3); sno.update(dt, focus.x, focus.z, focus.x < 2900 && (focus.z < -780 || Math.hypot(focus.x - Z.mount.x, focus.z - Z.mount.z) < 260)); } wild.update(camPos.x, camPos.z);
      { const l = TIDE.level; sea.mesh.position.y = l; sea.mesh.material.uniforms.uDy.value = l; sea.mirror.y = l; }
      // Bara de rutor som ligger inom synhåll ritas.
      for (const c of treeChunks) { const d = Math.hypot(c.x - camPos.x, c.z - camPos.z);
        if (c.imp) { const v = d + c.hh > c.imp && d - c.hh < c.far + 120; if (v !== c.cur) { c.cur = v; c.ms[0].visible = v; } continue; }
        const v = Math.hypot(c.x - focus.x, c.z - focus.z) < c.far + 150; if (v !== c.cur) { c.cur = v; for (const m of c.ms) m.visible = v; } }
      _see.copy(focus);
      for (const k in extras.finds) extras.finds[k].children[extras.finds[k].children.length - 1].position.y = 1.15 + Math.sin(tod * 4000 + k) * 0.08;
      for (const f of fx) if (f && f.t >= 0) {
        f.t += dt;
        const k = Math.min(1, f.t / 0.35);
        f.top.position.set(0, -f.drop * k * k, 0.5 * k); f.top.rotation.y = 0.18 * k;
        if (f.t > 7) { f.t = -1; f.top.position.set(0, 0, 0); f.top.rotation.y = 0; }
      }
      const k = 0.5 - 0.5 * Math.cos(tod * Math.PI * 2), elev = lerp(0.16, 0.84, k), az = 1.6 + tod * 1.25, warm = smooth(0.55, 0.18, elev);
      dir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az));
      // Skuggkartan följer ryttaren. Den flyttas i hela bildpunkter, sedda från solen, så att
      // skuggornas kanter ligger stilla när man rör sig.
      { const e = q.lite ? 9 : q.shadow >= 4096 ? 36 : 30, sc = sun.shadow.camera;
        if (q.shadow && sc.right !== e) { sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.near = 1; sc.far = 300; sc.updateProjectionMatrix(); }
        _sf.copy(focus);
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
        sun.color.lerp(_c.set('#9db4ff'), night); sun.intensity *= 1 - 0.48 * night; hemi.color.lerp(_c.set('#5570b8'), night); hemi.intensity = lerp(hemi.intensity, 2.2, night);
        u.uTop.value.lerp(_c.set('#040817'), night); u.uHor.value.lerp(_c.set('#1a2748'), night); u.uSunCol.value.lerp(_c.set('#cfdcff'), night);
      }
      u.uNight.value = night; NIGHT.value = night;
      if (IMP_WAIT.length) for (let k = IMP_WAIT.length - 1; k >= 0; k--) if (IMP_WAIT[k]()) IMP_WAIT.splice(k, 1); WIND.value += dt;
      scene.fog.color.copy(u.uHor.value).lerp(_c.set('#7fa3d4'), (0.62 - 0.3 * warm) * (1 - night)).multiplyScalar(1 - 0.1 * (1 - night));   // blått dis på avstånd
      WU.uTop.value.copy(u.uTop.value); WU.uHor.value.copy(u.uHor.value); WU.uSun.value.copy(dir); WU.uSunCol.value.copy(u.uSunCol.value); WU.uTime.value += dt;
      // Morgondimma som lättar under förmiddagen.
      { const mist = smooth(0.15, 0.03, tod); scene.fog.near = lerp(170, 25, mist); scene.fog.far = lerp(q.fog, 230, mist); { const cy = camPos.y, up = Math.max(smooth(32, 130, cy), 0.55 * smooth(7, 13, cy - terrainAt(camPos.x, camPos.z))) * (1 - mist); scene.fog.near *= 1 + 1.9 * up; scene.fog.far *= 1 + (LITE ? 0.5 : 1.0) * up; }   // uppe på höjden är luften klarare och sikten längre
        const my = land.myr(focus.x, focus.z); if (my > 0) { scene.fog.near = lerp(scene.fog.near, 18, my); scene.fog.far = Math.min(scene.fog.far, lerp(scene.fog.far, lerp(260, 150, mist), my)); } }
      C('#ffffff', '#ffd9b0', warm, u.uLit.value); C('#8fa6c6', '#a5868f', warm, u.uDark.value);
      if (night > 0) { u.uLit.value.lerp(_c.set('#4a5880'), night); u.uDark.value.lerp(_c.set('#10162a'), night); }   // molnen i månljus
      u.uTime.value += dt;
      // Vädret: moln som kommer och går, och ibland ett mjukt dis som lägger sig över landskapet och ger djup.
      { const cv = wx.cover, over = smooth(0.55, 0.95, cv), hz = wx.haze || 0;
        u.uCover.value = lerp(0.62, 0.3, cv);
        sun.intensity *= 1 - 0.5 * over - 0.18 * hz; hemi.intensity *= 1 + 0.4 * over + 0.2 * hz; sun.color.lerp(_c.set('#dfe6ee'), over * 0.5); hemi.color.lerp(_c.set('#c3cbd6'), over * 0.4);
        u.uTop.value.lerp(_c.set('#8a96a6').multiplyScalar(1 - 0.75 * night), over * 0.55); u.uHor.value.lerp(_c.set('#c2cad3').multiplyScalar(1 - 0.75 * night), over * 0.55);
        u.uLit.value.lerp(_c.set('#d3d8de').multiplyScalar(1 - 0.7 * night), over * 0.5); u.uDark.value.lerp(_c.set('#7b8490').multiplyScalar(1 - 0.7 * night), over * 0.45); u.uSunCol.value.multiplyScalar(1 - 0.6 * over);
        // Diset: ljust och lite varmt i solen, tätare ju längre bort man tittar.
        u.uHor.value.lerp(_c.copy(u.uSunCol.value).lerp(_c2.set('#e8eef2'), 0.75).multiplyScalar(1 - 0.8 * night), hz * 0.55); u.uTop.value.lerp(u.uHor.value, hz * 0.3);
        { const rn = RAIN.value; if (rn > 0.01) { sun.intensity *= 1 - 0.45 * rn; hemi.intensity *= 1 - 0.14 * rn; for (const k of ['uTop', 'uHor', 'uLit', 'uDark']) u[k].value.multiplyScalar(1 - 0.3 * rn); } }   // mörkare och mulnare i regnet
        scene.fog.color.lerp(u.uHor.value, Math.max(over * 0.8, hz)); scene.fog.near = lerp(scene.fog.near, 12, hz * 0.9); scene.fog.far = lerp(scene.fog.far, 520, hz * 0.85);
        { const v = wx.veil || 0; if (v > 0.001) { scene.fog.near = lerp(scene.fog.near, 5, v); scene.fog.far = lerp(scene.fog.far, wx.veilFar, v); } }
        WU.uTop.value.copy(u.uTop.value); WU.uHor.value.copy(u.uHor.value); WU.uSunCol.value.copy(u.uSunCol.value); }
      // Dimman i dalarna: tätast tidigt på morgonen, mer på kvällen, och en tunn slöja mitt på dagen.
      if (dalar) { const mo = smooth(0.24, 0.1, tod), kv = smooth(0.66, 0.8, tod) * (1 - 0.4 * night), s = Math.max(0.24, 0.8 * mo, 0.62 * kv) + 0.2 * (wx.haze || 0); dalar.styrka(Math.min(0.85, s) * (1 - 0.6 * RAIN.value) * (1 - (wx.veil || 0)), WU.uTime.value * 0.035, _c.copy(scene.fog.color).lerp(u.uSunCol.value, 0.3 * (1 - night)).multiplyScalar(1 + 0.12 * (1 - night))); }
      { const f = Math.min(2.1, 1 / Math.max(0.12, dir.y)) * 8; SHADE.uShO.value.set(dir.x * f, dir.z * f); SHADE.uShK.value = clamp(sun.intensity / 3.6, 0, 1) * (1 - 0.7 * smooth(0.5, 0.95, wx.cover)); { const l = Math.hypot(dir.x, dir.z) || 1; TACKE.uSol.value.set(dir.x / l, dir.z / l, Math.max(0.1, dir.y) / l, SHADE.uShK.value); } }
      // Inomhus: solen når inte in. Ljuset blir dämpat och varmt, och lamporna gör resten.
      { const ind = wx.indoor || 0; if (ind > 0.001) { if (wx.room) sun.intensity *= 1 - 0.95 * ind;   // stugorna är slutna rum
          hemi.intensity *= 1 - 0.5 * ind; hemi.color.lerp(_c.set('#ffd2a0'), 0.5 * ind); } }
      skyO.sky.position.copy(camPos);
      if (grass) grass.update(focus, cam, focus, [HOME.on.bana ? { x: HOME.x + 27, z: HOME.z + 3, hw: 11, hd: 19 } : null]);
      if (tufts) tufts.update(focus.x, focus.z);
      if (tall) { tall.update(focus.x, focus.z); tall.uni.uT.value += dt; tall.uni.uP.value.copy(focus); }
    } };
}

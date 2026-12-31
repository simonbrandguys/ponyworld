// Gårdarna ute i områdena. Varje by är en gård kring en öppen gårdsplan: mangårdsbyggnad i två våningar, ladugård, stallänga,
// foderlada, smedja, veterinär, bodar och en hage. Överst ligger lägen och mått (utan något som ritas), därunder det som syns.
// Lägena är framtagna med en sökning som håller husen borta från vägar, vagnens spår, uträknade stigar, hinder och hästskornas platser.
import * as THREE from 'three';
import { kit, gableRoof, leanRoof, windowAt, roundWindow, doorAt, lanternAt, chimneyAt, woodStack, flowerTub, benchAt, vaneAt } from './build.js?v=1798723406';

// Putsplatsen och butiken framför stallet i startbyn.
export const PUTS = { x: -14.5, z: -14.8 }, BUTIK = { x: 3.2, z: -15.6 };
export const VILLAGES = [
  { id: 'kust', name: 'Måsvik', area: 'Kusten', x: 60, z: 1330, cols: ['#f4efe2', '#8f2a22', '#e9d9a6', '#9c3b2a', '#9fc3d8'], barn: '#8f2a22' },
  { id: 'fjall', name: 'Snödalen', area: 'Fjällen', x: 102, z: -1400, cols: ['#6b3f2a', '#5a4636', '#7a2a22', '#6b4a34', '#7a2a22'], barn: '#5e3826' },
  { id: 'skog', name: 'Timmerbyn', area: 'Storskogen', x: -1400, z: 40, cols: ['#d2a468', '#b98a55', '#a9b07a', '#bd8b56', '#8fae98'], barn: '#b58450' },
  { id: 'hed', name: 'Ljungtorp', area: 'Heden', x: 1400, z: -40, cols: ['#f4efe2', '#d9b45a', '#f4efe2', '#8f2a22', '#e6c98a'], barn: '#8f2a22' },
];
// Startbyn i mitten av världen, där alla börjar. Den är inte med i VILLAGES: marken är redan plan, och områdenas regler för mark, växter
// och vägar gäller inte här. Ladugården är byns stall, med putsplats och butik utanför. well är var brunnen står, så att vägarna går fria
// över planen. free: tjänsterna kostar inget. Stigarna ligger i MITTLANES och målas i marken av world.js.
export const MITT = { id: 'mitt', style: 'kust', name: 'Solbacka', x: 0, z: 6, core: true, free: true, well: [-9, 9], cols: ['#e9c877', '#8f2a22', '#f4efe2', '#8f2a22', '#a63a2c'], barn: '#8f2a22' };
export const ALLVIL = [...VILLAGES, MITT];
export const TRADES = [['tack', 'Sadelmakare'], ['farrier', 'Hovslagare'], ['vet', 'Veterinär'], ['hay', 'Foderbod'], ['wash', 'Tvättstall']];
// Halva bredden, halva djupet och väggens höjd för varje sorts hus. Stallet i mitten av världen är 23 gånger 8 i samma mått.
const SIZE = { tack: [8.6, 5.4, 5.7], farrier: [7.2, 4.6, 3.5], vet: [7.6, 4.6, 3.6], hay: [9.5, 6, 4.8], wash: [10.5, 4.8, 3.7], barn: [16, 7, 5], bod1: [3, 2.6, 2.7], bod2: [3.2, 2.7, 2.7] };
export const PORCH = 1.0;   // mangårdsbyggnadens mittparti sticker ut så här långt
// Läge från bymitten och riktning. Framsidan är husets egen minus z.
const LAY = {
  kust: { tack: [3.5, 36, 0], farrier: [24.5, -25.5, 1.571], vet: [-24.5, -18.5, -3.142], hay: [36, 1.5, 1.571], wash: [35, 24.5, 0], barn: [-30.5, 16, -1.571], gate: [-24.5, 41.6, 0], bod1: [20, 40, -3.142], bod2: [-16.5, -34, 0], hage: [-57.5, -9.5, -3.142] },
  fjall: { tack: [-39, -15.5, -2.307], farrier: [1.5, 34, -0.736], vet: [34.5, -5, 0.835], hay: [-22, 28.5, -0.736], wash: [-34, 6.5, -2.307], barn: [17, -37.5, 2.406], gate: [-10.3, -41.4, -2.307], bod1: [-49, -23.5, -2.307], bod2: [33.5, 12.5, 2.406], hage: [40, -44, -0.736] },
  skog: { tack: [-35.5, 14.5, -1.224], farrier: [40, 14, 1.918], vet: [12, -33, -2.795], hay: [12.5, 33, 0.347], wash: [-15, 37, -1.224], barn: [-25, -32.5, -2.795], gate: [-42.1, -13.4, -1.224], bod1: [-31, 31.5, -1.224], bod2: [25.5, -23.5, -2.795], hage: [-16.5, -54.5, -2.795] },
  hed: { tack: [40.5, 3.5, 1.521], farrier: [-24.5, 23, -0.05], vet: [-17.5, -24.5, -1.621], hay: [-5.5, 40, -0.05], wash: [25.5, 27.5, 1.521], barn: [17.5, -36, 3.092], gate: [45.1, -24.9, 1.521], bod1: [39, 25.5, -1.621], bod2: [-33, -15.5, -1.621], hage: [10.5, -59, -1.621] },
};
const place = (v, [dx, dz, ry]) => { const cs = Math.cos(ry), sn = Math.sin(ry), x = v.x + dx, z = v.z + dz; return { vil: v, x, z, ry, loc: (lx, lz) => ({ x: x + lx * cs + lz * sn, z: z - lx * sn + lz * cs }) }; };
LAY.mitt = { tack: [18, 33, 0.35], farrier: [38, -34, 2.2], vet: [-19, 30, -0.35], hay: [-37, 3, -1.571], wash: [43, 6, 1.571], barn: [-6, -33, 3.1416], bod1: [33, 26, 0.75] };
export const HOUSES = [], VSTATIONS = [], BARNS = [], YARDS = [];
for (const v of ALLVIL) { const L = LAY[v.id];
  TRADES.forEach(([trade, name], i) => { const h = { id: v.id + i, i, style: v.style || v.id, trade, name, col: v.cols[i], ...place(v, L[trade]) }; [h.hw, h.hd, h.wh] = SIZE[trade];
    h.door = h.loc(0, -h.hd - (trade === 'tack' ? PORCH : 0) - 1.6); h.hitch = h.loc(4.2, -h.hd - 4.6); HOUSES.push(h);
    VSTATIONS.push({ id: trade, name, vil: v.id, house: h, p: h.door, h: { ...h.loc(4.2, -h.hd - 3.4), yaw: h.ry + Math.PI / 2 } }); });
  for (const k of ['barn', 'bod1', 'bod2']) { if (!L[k]) continue; const b = { kind: k, style: v.style || v.id, col: v.barn, i: k === 'bod2' ? 1 : 0, ...place(v, L[k]) }; [b.hw, b.hd, b.wh] = SIZE[k]; BARNS.push(b); }
  if (L.hage) YARDS.push({ hw: 11, hd: 8, ...place(v, L.hage) }); }
// Startbyns stigar: från varje dörr till planen, och en yta framför husen där hästen står. Var och en är punkter och bredd.
export const MITTLANES = [...HOUSES.filter(h => h.vil === MITT).flatMap(h => { const d = Math.hypot(h.door.x - MITT.x, h.door.z - MITT.z), end = h.trade === 'farrier' ? [28, -8] : [MITT.x + (h.door.x - MITT.x) / d * 13, MITT.z + (h.door.z - MITT.z) / d * 13], a = h.loc(-1.5, -h.hd - 3.2), b = h.loc(6.2, -h.hd - 3.2);
  return [[[[h.door.x, h.door.z], end], 2.8], ...(h.trade === 'tack' ? [] : [[[[a.x, a.z], [b.x, b.z]], 4.6]])]; }), [[[-20, -16.5], [8, -16.5]], 6.5], [[[-6, -19], [-4, -4]], 5]];
// Varje by har också ett stall som går att köpa: en grind mot gårdsplanen och en lång stallänga bakom.
export const STALLHUS = { z: 12.4, hw: 13.5, hd: 5.2, wh: 3.8 };
export const SGATES = VILLAGES.map(v => { const g = { id: v.id, name: v.name, ...place(v, LAY[v.id].gate) }; g.spot = { ...g.loc(0, -4.5), yaw: g.ry + Math.PI }; return g; });
export const villageAt = (x, z, r = 78) => VILLAGES.find(v => Math.hypot(x - v.x, z - v.z) < r) || null;
// Vårdträden på gårdsplanen och några mindre träd kring husen: läge från bymitten och storlek. De ritas och krockar som områdets andra träd.
const TREEPOS = {
  kust: [[-17.5, 3, 2.1], [12.5, 15, 1.7], [21.5, -41, 1.26], [12.5, 59.5, 0.91], [8.5, -29, 1.26], [46, 4, 0.99], [-54, -45, 1.47], [-13, -62.5, 1.07], [-8.5, 36, 1.51], [57.5, -19.5, 1.41], [-2, 56, 1.55]],
  fjall: [[23.5, 3.5, 2.1], [11, -11, 1.7], [50.5, -16, 1.32], [-65.5, -4, 1.33], [64.5, -31.5, 1.15], [61.5, 21, 1.15], [-31.5, 43, 0.93], [71, -9, 1.11], [36.5, -44, 1.39], [-18, 49, 1.2], [30.5, -19.5, 1.03]],
  skog: [[-6.5, -16.5, 2.1], [-18, -1, 1.7], [20, -63.5, 0.92], [2, -44, 1.03], [31, 4, 1.45], [-18, 61.5, 1.24], [-46, -55, 1.07], [-29, -42, 1.2], [-35, -2, 1.02], [20.5, -46.5, 1.29], [14, 61, 1.24]],
  hed: [[6.5, 19, 2.1], [-1, -15.5, 1.7], [40, -59, 1.4], [-33.5, 37, 1.48], [-57, -43.5, 1.55], [49, 23.5, 1.07], [49, -30.5, 1.36], [-42, -15, 0.95], [-61.5, -25.5, 1.3], [15.5, 59.5, 1.42], [49.5, 34.5, 1.39]],
};
TREEPOS.mitt = [[-15, 14, 2.1], [27.5, 15.5, 1.5], [-50, -17, 1.2], [53, -3, 1.25], [4, 46, 1.1], [-27, -52, 1.3], [16, -52, 1.35], [-32, 43, 1.3]];
export const FARMTREES = ALLVIL.flatMap(v => TREEPOS[v.id].map(([x, z, s]) => ({ x: v.x + x, z: v.z + z, s })));
// Alla hus som rutor, för väggar man inte kan gå igenom, för kameran och för kartan. top är nockens höjd över marken vid huset.
const RISE = { tack: 3.2, barn: 4.6, hay: 3.8 }, rise = k => RISE[k] || 2.6;
export const BLDGS = [...HOUSES.map(h => ({ h, x: h.x, z: h.z, ry: h.ry, hw: h.hw, hd: h.hd, top: h.wh + rise(h.trade), rise: rise(h.trade), col: h.col })), ...BARNS.map(b => ({ h: b, x: b.x, z: b.z, ry: b.ry, hw: b.hw, hd: b.hd, top: b.wh + (b.kind === 'barn' ? rise('barn') : 1.8), rise: b.kind === 'barn' ? rise('barn') : 1.8, col: b.col })),
  ...SGATES.map(g => ({ h: g, ...g.loc(0, STALLHUS.z), ry: g.ry, hw: STALLHUS.hw, hd: STALLHUS.hd, top: STALLHUS.wh + 2.6, rise: 2.6, col: g.vil.barn }))];
for (const b of BLDGS) { b.cs = Math.cos(b.ry); b.sn = Math.sin(b.ry); }
export const houseAt = (x, z, pad = 0) => BLDGS.find(b => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.cs - dz * b.sn) < b.hw + pad && Math.abs(dx * b.sn + dz * b.cs) < b.hd + pad; }) || null;
// Staketen: hagen, trädgården framför mangårdsbyggnaden och stallgrinden. h är höjden, kind hur det ser ut.
export const GARDEN = 3.6;
export const FARMFENCES = [];
{ const F = (o, pts, h, kind) => { for (let i = 0; i < pts.length - 1; i++) { const a = o.loc(...pts[i]), b = o.loc(...pts[i + 1]); FARMFENCES.push({ x1: a.x, z1: a.z, x2: b.x, z2: b.z, h, kind, vil: o.vil }); } };
  for (const y of YARDS) F(y, [[-2.4, -y.hd], [-y.hw, -y.hd], [-y.hw, y.hd], [y.hw, y.hd], [y.hw, -y.hd], [2.4, -y.hd]], 1.2, 'hage');
  for (const h of HOUSES) if (h.trade === 'tack') for (const s of [-1, 1]) F(h, [[s * 3, -h.hd - 0.4], [s * 3, -h.hd - GARDEN], [s * h.hw, -h.hd - GARDEN], [s * h.hw, -h.hd - 0.4]], 0.85, 'spjal');
  for (const g of SGATES) for (const s of [-1, 1]) F(g, [[s * 2.3, 0], [s * 13.5, 0], [s * 13.5, STALLHUS.z - STALLHUS.hd]], 1.15, 'hage'); }
// Väggar och staket att krocka med.
export const FARMSEGS = [];
for (const b of BLDGS) { const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => ({ x: b.x + a * b.hw * b.cs + d * b.hd * b.sn, z: b.z - a * b.hw * b.sn + d * b.hd * b.cs })); for (let i = 0; i < 4; i++) { const q = p[(i + 1) % 4]; FARMSEGS.push({ x1: p[i].x, z1: p[i].z, x2: q.x, z2: q.z, r: 0.3 }); } }
for (const h of HOUSES) if (h.trade === 'tack') { const p = [[-2.3, -h.hd], [-2.3, -h.hd - PORCH], [2.3, -h.hd - PORCH], [2.3, -h.hd]].map(q => h.loc(...q)); for (let i = 0; i < 3; i++) FARMSEGS.push({ x1: p[i].x, z1: p[i].z, x2: p[i + 1].x, z2: p[i + 1].z, r: 0.3 }); }
for (const f of FARMFENCES) FARMSEGS.push({ x1: f.x1, z1: f.z1, x2: f.x2, z2: f.z2, r: 0.2, fh: f.h });

{ const S = (x1, z1, x2, z2, r) => FARMSEGS.push({ x1, z1, x2, z2, r }), P = PUTS, B = BUTIK; for (const s of [-1, 1]) S(P.x + s * 2.6, P.z - 1.2, P.x + s * 2.6, P.z + 1.2, 0.15); S(B.x - 1.8, B.z, B.x + 1.8, B.z, 0.5); }

// ---- Det som syns ----
const HAS_DOC = typeof document !== 'undefined';
const rnd = s => () => { s = (s * 16807) % 2147483647; return (s & 0xffff) / 0xffff; };
function tex(w, h, draw) { if (!HAS_DOC) return null; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let X = null;
// Material som bara gårdarna har: torvtak, halmtak, snö, putsad vägg och liggtimmer.
function extra() { if (X) return X; const L = (c, map, s) => { const m = new THREE.MeshLambertMaterial({ color: c, map }); m.userData.uv = s; return m; };
  const turf = tex(256, 256, (c, W, H) => { const R = rnd(5); c.fillStyle = '#56782f'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const v = R(); c.fillStyle = `rgba(${60 + v * 80 | 0},${96 + v * 74 | 0},${34 + v * 34 | 0},.7)`; c.fillRect(R() * W, R() * H, 1.5, 4 + R() * 9); } for (let i = 0; i < 60; i++) { c.fillStyle = ['#e8d27a', '#f4f1ea', '#a88d4f'][i % 3]; c.fillRect(R() * W, R() * H, 2.5, 2.5); } });
  const straw = tex(256, 256, (c, W, H) => { const R = rnd(9); c.fillStyle = '#a98f5c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 6000; i++) { const v = R(); c.fillStyle = `rgba(${130 + v * 80 | 0},${108 + v * 70 | 0},${62 + v * 50 | 0},.6)`; c.fillRect(R() * W, R() * H, 1.4, 12 + R() * 26); } for (let r = 0; r < 4; r++) { const g = c.createLinearGradient(0, r * 64, 0, r * 64 + 22); g.addColorStop(0, 'rgba(50,34,14,.5)'); g.addColorStop(1, 'rgba(50,34,14,0)'); c.fillStyle = g; c.fillRect(0, r * 64, W, 22); } });
  const snow = tex(128, 128, (c, W, H) => { const R = rnd(3); c.fillStyle = '#f1f5fa'; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '190,208,230'},.25)`; c.beginPath(); c.arc(R() * W, R() * H, 3 + R() * 9, 0, 7); c.fill(); } });
  const plaster = tex(256, 256, (c, W, H) => { const R = rnd(13); c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '120,104,84'},${0.015 + R() * 0.03})`; c.beginPath(); c.arc(R() * W, R() * H, 3 + R() * 14, 0, 7); c.fill(); } });
  const log = tex(128, 256, (c, W, H) => { const R = rnd(17); for (let r = 0; r < 4; r++) { const g = c.createLinearGradient(0, r * 64, 0, r * 64 + 64); g.addColorStop(0, '#5f5f5f'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(0.72, '#c4c4c4'); g.addColorStop(0.94, '#5a5a5a'); g.addColorStop(1, '#2a2a2a'); c.fillStyle = g; c.fillRect(0, r * 64, W, 64); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(30,20,10,${0.05 + R() * 0.12})`; c.fillRect(R() * W, r * 64 + 6 + R() * 48, 20 + R() * 60, 1.5); } } });
  const walls = new Map();
  X = { turf: L('#ffffff', turf, 1 / 2.6), straw: L('#ffffff', straw, 1 / 2.4), snow: L('#ffffff', snow, 1 / 4),
    face(kind, col) { const k = kind + col; if (!walls.has(k)) { const m = L(col, kind === 'log' ? log : plaster, kind === 'log' ? 1 / 1.3 : 1 / 5); m.side = THREE.DoubleSide; walls.set(k, m); } return walls.get(k); } };
  return X; }
// En gavelspets vars mönster följer väggen under.
function gableGeo(hd, rise, s, y0) { const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, rise); sh.lineTo(-hd, 0); const g = new THREE.ShapeGeometry(sh); if (s) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * s, (p.getY(i) + y0) * s); } return g; }
export function buildFarms(scene, BM, { terrainAt, signTexture, stallOf, roads = [], vis = [1300, 190] }) {
  const EX = extra(), lanes = [], shown = [];
  // Taket efter ort: tegel, torv, snö eller halm.
  function roof(K, st, kind, cx, wh, hd, rs, len, o = {}) { const big = kind !== 'barn' && kind !== 'hay';
    if (st === 'kust' || (st === 'hed' && big)) return gableRoof(K, cx, wh, hd, rs, len, { over: 0.55, rd: 0.42, wallZ: hd, gable: 0.5, ground: -0.4, gutter: !o.small, ...o });
    const m = st === 'fjall' ? EX.snow : st === 'skog' ? EX.turf : EX.straw, th = st === 'hed' ? 0.42 : st === 'skog' ? 0.26 : 0.2, over = 0.7, sl = Math.atan2(rs, hd), L = Math.hypot(rs, hd) + over, cz = o.cz || 0;
    for (const sg of [-1, 1]) { const at = (w, t, l, mat, lift, x = cx) => K.box(w, t, l, mat, x, wh + rs - (L / 2) * Math.sin(sl) + lift, cz + sg * (L / 2) * Math.cos(sl), sg * sl);
      at(len, 0.12, L, BM.dark, 0.02); at(len - (st === 'hed' ? 0 : 0.16), th, L - (st === 'fjall' ? 0.16 : 0.02), m, 0.1 + th / 2);
      for (const e of [-1, 1]) at(0.1, 0.34, L + 0.1, st === 'hed' ? BM.dark : BM.wood, 0.05, cx + e * (len / 2)); 
      if (st === 'skog') K.box(len, 0.22, 0.2, BM.wood, cx, wh + rs - L * Math.sin(sl) + 0.14, cz + sg * L * Math.cos(sl)); }   // stocken som håller torven på plats
    if (st === 'hed') { K.box(len, 0.34, 0.95, EX.straw, cx, wh + rs + 0.42, cz); for (let x = -len / 2 + 0.6; x < len / 2; x += 1.2) for (const s of [-1, 1]) K.box(0.09, 0.09, 1.5, BM.wood, cx + x, wh + rs + 0.42, cz + s * 0.45, s * (sl + 0.1)); }   // ryttare av trä över nocken
    else K.box(len - 0.1, 0.16, 0.5, m, cx, wh + rs + 0.18, cz); }
  // Husets kropp: stenfot, väggar, gavlar, knutar och tak. Ger väggmaterialet tillbaka.
  function body(K, st, kind, col, y, hw, hd, wh, rs) {
    const plank = kind === 'barn' || kind === 'hay' || kind === 'stall' || (st !== 'hed' && st !== 'skog'), face = st === 'skog' && kind !== 'stall' ? EX.face('log', col) : plank ? BM.wall(col, Math.round(y * 2) / 2, true) : EX.face('puts', col), s = face.userData.uv || 0;
    K.box(hw * 2 + 0.34, 3.4, hd * 2 + 0.34, BM.stone, 0, -1.25, 0); K.box(hw * 2, wh - 0.4, hd * 2, face, 0, (wh + 0.4) / 2, 0);
    for (const e of [-1, 1]) K.add(gableGeo(hd, rs - 0.04, s, wh), face, e * (hw - 0.004), wh, 0, 0, e * Math.PI / 2);
    if (st === 'skog' && kind !== 'stall') { for (const a of [-1, 1]) for (const b of [-1, 1]) for (let q = 0.62; q < wh; q += 0.65) { K.box(0.75, 0.27, 0.26, BM.wood, a * (hw + 0.12), q, b * (hd - 0.05)); K.box(0.26, 0.27, 0.75, BM.wood, a * (hw - 0.05), q + 0.32, b * (hd + 0.12)); } }   // knutarna där stockarna korsas
    else if (st === 'hed' && !plank) { const t = 0.2, n = Math.round(hw / 1.25);   // korsvirke: stolpar, band och snedsträvor
      for (const b of [-1, 1]) { const z = b * (hd + 0.02); for (let i = 0; i <= n; i++) K.box(t, wh - 0.4, 0.08, BM.dark, -hw + 0.1 + i * (hw * 2 - t) / n, (wh + 0.4) / 2, z); for (const q of [0.5, wh - 0.1, wh > 5 ? 3.05 : 1.05]) K.box(hw * 2, t, 0.09, BM.dark, 0, q, z);
        for (const e of [-1, 1]) { const w = (hw * 2 - t) / n, H = wh > 5 ? 2.5 : wh - 0.6; K.box(0.17, Math.hypot(w, H), 0.07, BM.dark, e * (hw - 0.1 - w / 2), 0.5 + H / 2, z, 0, 0, e * Math.atan2(w, H)); } }
      for (const e of [-1, 1]) { const x = e * (hw + 0.02); for (const z of [-hd + 0.1, -hd / 3, hd / 3, hd - 0.1]) K.box(0.08, wh - 0.4, t, BM.dark, x, (wh + 0.4) / 2, z); for (const q of [0.5, wh]) K.box(0.09, t, hd * 2, BM.dark, x, q, 0); K.box(0.09, rs - 0.3, t, BM.dark, x, wh + rs / 2 - 0.15, 0); K.box(0.09, t, hd * 1.02, BM.dark, x, wh + rs * 0.48, 0); } }
    else { const c = st === 'fjall' ? BM.dark : BM.trim; for (const a of [-1, 1]) { for (const b of [-1, 1]) K.box(0.28, wh - 0.4, 0.28, c, a * hw, (wh + 0.4) / 2, b * hd); K.box(0.08, 0.2, hd * 2 + 0.2, c, a * (hw + 0.02), wh, 0); } }
    return face; }
  // Stor dubbelport med vita brädor.
  const port = (K, x, y, z, ry, w, h, mat) => { for (const s of [-1, 1]) K.local(x, y, z, ry, q => doorAt(q, s * w / 4, 0, 0, 0, w / 2 - 0.03, h, mat, { ledge: BM.trim, casing: false })); K.local(x, y, z, ry, q => { for (const s of [-1, 1]) q.box(0.2, h + 0.1, 0.13, BM.trim, s * (w / 2 + 0.1), h / 2, 0.03); q.box(w + 0.6, 0.24, 0.16, BM.trim, 0, h + 0.14, 0.04); q.box(w + 0.5, 0.5, 1.5, BM.stone, 0, -0.27, 0.7, 0.07); }); };
  // Halvdörr till en box: nederdörren stängd, överdörren öppen.
  const halfDoor = (K, x, z, ry, mat) => K.local(x, 0, z, ry, q => { q.box(1.5, 2.5, 0.05, BM.dark, 0, 1.65, 0); doorAt(q, 0, 0.42, 0.03, 0, 1.46, 1.25, mat, { ledge: BM.trim, casing: false }); for (const s of [-1, 1]) q.box(0.13, 2.6, 0.1, BM.trim, s * 0.8, 1.7, 0.03); q.box(1.8, 0.15, 0.12, BM.trim, 0, 3.0, 0.03); for (const s of [-1, 1]) q.box(0.05, 1.15, 0.66, mat, s * 0.98, 2.35, 0.27, 0, s * 0.95); });
  // Takryttare med luftspjäll på nocken.
  const cupola = (K, x, y, st) => { K.box(1.2, 1.5, 1.2, BM.trim, x, y + 0.35, 0); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { K.box(0.85, 0.07, 0.06, BM.dark, x, y + 0.45 + i * 0.16, s * 0.61); K.box(0.06, 0.07, 0.85, BM.dark, x + s * 0.61, y + 0.45 + i * 0.16, 0); } K.add(new THREE.ConeGeometry(1.15, 0.95, 4), st === 'fjall' ? EX.snow : BM.dark, x, y + 1.55, 0, 0, Math.PI / 4); };
  const row = (n, w) => Array.from({ length: n }, (_, i) => (n < 2 ? 0 : -w + (i * 2 * w) / (n - 1)));
  function sign(par, text, o, y, lx, ly, lz, w) { const t = signTexture(text); if (!t) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t })), p = o.loc(lx, lz); m.position.set(p.x - o.vil.x, y + ly, p.z - o.vil.z); m.rotation.y = o.ry + Math.PI; par.add(m); }

  for (const v of ALLVIL) { const n0 = lanes.length, y0 = terrainAt(v.x, v.z), st = v.style || v.id, far = new THREE.Group(), near = new THREE.Group(), K = kit(), D = kit(); far.position.set(v.x, 0, v.z); near.position.copy(far.position);
    const T = (o, lx, lz) => { const p = o.loc(lx, lz); return terrainAt(p.x, p.z); };
    // Golvets höjd: marken vid dörren, men aldrig så lågt att huset sjunker ner i en backe bakom.
    const floor = (o, hw, hd, oz = 0) => { const f = T(o, 0, oz - hd - 0.6); let m = f; for (const a of [-1, 0, 1]) for (const b of [-1, 1]) m = Math.max(m, T(o, a * hw, oz + b * hd)); return f + (m - f) * 0.55; };
    const inn = (o, y, fn) => { K.local(o.x - v.x, y, o.z - v.z, o.ry, () => { D.M = K.M; fn(); D.M = null; }); };
    const mossy = st === 'fjall' ? BM.dark : BM.trim, F = Math.PI;
    for (const c of HOUSES) { if (c.vil !== v) continue; const { hw, hd, wh } = c, rs = rise(c.trade), y = floor(c, hw, hd), f = -hd - 0.012, W = (x, q, w = 1.05, h = 1.3, o = {}) => windowAt(K, x, q, f, F, w, h, o), sh = { shutters: st === 'hed' ? BM.dark : BM.door };
      c.ridge = y + wh + rs + (c.trade === 'hay' || c.trade === 'wash' ? 1.95 : 0.35);
      inn(c, y, () => { const wall = body(K, st, c.trade, c.col, y, hw, hd, wh, rs); roof(K, st, c.trade, 0, wh, hd, rs, hw * 2 + 1.1);
        const back = (n, q, w = 1.0, h = 1.2) => { for (const x of row(n, hw - 1.7)) windowAt(K, x, q, hd + 0.012, 0, w, h, {}); }, ends = (q, n = 2, h = 1.2) => { for (const e of [-1, 1]) for (const z of row(n, hd * 0.48)) windowAt(K, e * (hw + 0.012), q, z, e * Math.PI / 2, 1.0, h, {}); };
        if (c.trade === 'tack') {   // mangårdsbyggnaden: två våningar, frontespis med port, balkong och två skorstenar
          const pw = 2.3, pr = 1.9, z1 = -hd - PORCH, face = wall; K.box(pw * 2, wh + 0.2, PORCH + 0.6, face, 0, (wh + 0.6) / 2 + 0.1, -hd - PORCH / 2 + 0.3); K.box(pw * 2 + 0.3, 3.2, PORCH + 0.5, BM.stone, 0, -1.2, -hd - PORCH / 2 + 0.1);
          K.add(gableGeo(pw, pr, face.userData.uv || 0, wh), face, 0, wh + 0.38, z1 - 0.004, 0, Math.PI); for (const s of [-1, 1]) K.box(0.24, wh, 0.24, mossy, s * pw, wh / 2 + 0.4, z1);
          K.local(0, 0, 0, Math.PI / 2, q => roof(q, st, 'tack', (hd + PORCH) / 2 + 0.1, wh + 0.38, pw, pr, hd + PORCH + 0.7, { small: true, over: 0.4 }));
          doorAt(K, 0, 0.42, z1 - 0.012, F, 1.5, 2.45, BM.door); for (const s of [-1, 1]) { windowAt(K, s * 1.45, 1.9, z1 - 0.012, F, 0.5, 1.6, { bars: [1, 4] }); lanternAt(D, s * 0.98, 2.35, z1 - 0.02, F); }
          windowAt(K, 0, 4.6, z1 - 0.012, F, 1.7, 1.5, { bars: [4, 2] }); roundWindow(K, 0, wh + 1.0, z1 - 0.02, F, 0.38); K.box(2.6, 0.24, 0.7, BM.stone, 0, 0.28, z1 - 0.3); K.box(3.2, 0.24, 0.6, BM.stone, 0, 0.08, z1 - 0.65);
          for (const s of [-1, 1]) for (const x of [3.6, 5.5, 7.4]) { W(s * x, 1.95, 1.0, 1.45, { ...sh, flowers: false }); W(s * x, 4.5, 1.0, 1.35, {}); }
          back(6, 1.95, 1.0, 1.4); back(6, 4.5, 1.0, 1.3); ends(1.95, 2, 1.4); ends(4.5, 2, 1.3); for (const e of [-1, 1]) windowAt(K, e * (hw + 0.012), wh + 1.1, 0, e * Math.PI / 2, 0.9, 1.0, {}); K.box(hw * 2 + 0.05, 0.16, hd * 2 + 0.06, mossy, 0, 3.2, 0);
          for (const s of [-1, 1]) { chimneyAt(K, s * 4.6, wh + rs - 0.9, 0.5, 2.3); for (const x of [3.9, 5.1, 6.3, 7.5]) flowerTub(D, s * x, T(c, s * x, -hd - 1) - y, -hd - 0.75, (x * 2 | 0) + s); }
          benchAt(D, -5.5, T(c, -5.5, -hd - 2.4) - y, -hd - 2.0, F); }
        if (c.trade === 'farrier') {   // smedjan: öppen ässja under ett eget tak på gaveln, och en bred skorsten
          doorAt(K, 0, 0.42, f, F, 1.3, 2.2, BM.door); port(K, -4.4, 0.42, f, F, 2.8, 2.6, BM.door); for (const x of [2.4, 5.2]) W(x, 1.95, 1.0, 1.2, sh); back(4, 1.95); ends(1.95);
          K.box(1.7, 3.6, 1.5, BM.brick, 3.6, wh + rs - 1.1, 1.2); K.box(1.95, 0.2, 1.75, BM.brick, 3.6, wh + rs + 0.45, 1.2); K.box(1.0, 0.16, 0.8, BM.iron, 3.6, wh + rs + 0.78, 1.2);
          D.cyl(0.5, 0.5, 0.12, BM.wood, -6.6, 1.1, -hd - 0.25, 12, 1.35); woodStack(D, -1.5, 0.15, hd + 0.05, 0, 3.4, 1.5); }
        if (c.trade === 'vet') { doorAt(K, 0, 0.42, f, F, 1.35, 2.25, BM.door); leanRoof(K, 0, 3.35, -hd, F, 3.6, 1.5, 0.3); for (const s of [-1, 1]) K.box(0.16, 2.6, 0.16, mossy, s * 1.55, 1.35, -hd - 1.25); for (const s of [-1, 1]) for (const x of [3, 5.4]) W(s * x, 2.0, 1.1, 1.4, { ...sh, flowers: s * x === 3 || s * x === -3, seed: 2 }); back(5, 2.0); ends(2.0); chimneyAt(K, -4.2, wh + rs - 0.8, 0.4, 1.9);
          for (const s of [-1, 1]) { const x = s * 4.2, q = wh + 0.35; K.box(1.7, 1.5, 2.4, wall, x, q + 0.55, -hd + 1.5); windowAt(K, x, q + 0.6, -hd + 0.29, F, 1.0, 1.0, {}); K.box(2.1, 0.14, 2.9, st === 'fjall' ? EX.snow : st === 'skog' ? EX.turf : BM.shingle, x, q + 1.45, -hd + 1.35, -0.16); } }
        if (c.trade === 'hay') {   // foderladan: hög port, loftlucka med hissbom och höbalar innanför
          port(K, 0, 0.42, f, F, 4.0, 3.5, wall); for (const s of [-1, 1]) for (const x of [4.2, 7]) W(s * x, 2.9, 1.0, 0.9, {}); back(4, 2.9, 1.0, 0.9);
          for (const e of [-1, 1]) { doorAt(K, e * (hw + 0.012), wh - 0.3, 0, e * Math.PI / 2, 1.9, 2.1, wall, { ledge: BM.trim }); K.box(1.6, 0.2, 0.2, BM.wood, e * (hw + 0.8), wh + 2.6, 0); K.box(0.04, 0.9, 0.04, BM.iron, e * (hw + 1.45), wh + 2.1, 0); }
          cupola(K, 0, wh + rs - 0.1, st); for (const [a, b, q, r] of [[-3.6, -1.1, 0.4, 0], [-5.1, -1.2, 0.4, 0.2], [-4.3, -1.1, 1.15, 0.1], [6.8, -0.9, 0.4, 0.1]]) D.box(1.35, 0.78, 0.9, BM.f2, a, T(c, a, -hd + b) - y + q, -hd + b, 0, r); }
        if (c.trade === 'wash') {   // tvättstallet: en stallänga med halvdörrar och en öppen spolplats
          doorAt(K, 0, 0.42, f, F, 1.35, 2.25, BM.door); for (const x of [-9, -6.4, -3.6, 3.6, 6.4, 9]) halfDoor(K, x, f, F, BM.door); for (const x of [-2, 2]) W(x, 2.1, 0.8, 1.1, {}); back(7, 2.3, 1.0, 0.8); ends(2.2); cupola(K, 0, wh + rs - 0.1, st); for (const e of [-1, 1]) windowAt(K, e * (hw + 0.012), wh + 0.9, 0, e * Math.PI / 2, 0.9, 0.9, {});
          for (const x of [-7.7, 7.7]) D.box(0.5, 0.45, 0.35, BM.iron, x, 1.05, -hd - 0.2); }
        if (c.trade !== 'tack') { lanternAt(D, -1.25, 2.3, f, F); flowerTub(D, 1.35, T(c, 1.35, -hd - 0.9) - y, -hd - 0.7, c.i); } });
      sign(near, c.name, c, y, 0, c.trade === 'tack' ? 3.4 : c.trade === 'hay' ? 4.35 : 3.1, -hd - (c.trade === 'tack' ? PORCH + 0.1 : c.trade === 'vet' ? 1.8 : 0.95), 2.6);
      if (c.trade !== 'tack' && c.trade !== 'vet') inn(c, y, () => { for (const s of [-1, 1]) D.box(0.07, 0.07, 1.0, BM.iron, s * 1.1, c.trade === 'hay' ? 4.35 : 3.1, -hd - 0.44); });   // skylten sitter på järn ut från väggen, så att takfoten inte skymmer den
      // Bindbommen framför huset: här ställer sig hästen när man använder huset, så att man ser var det händer.
      if (c.trade !== 'tack') D.local(c.hitch.x - v.x, terrainAt(c.hitch.x, c.hitch.z), c.hitch.z - v.z, c.ry, q => { for (const s of [-1, 1]) q.box(0.16, 1.3, 0.16, BM.wood, s * 1.5, 0.55, 0); q.box(3.3, 0.14, 0.14, BM.wood, 0, 1.15, 0);
        if (c.trade === 'farrier') { q.box(0.5, 0.55, 0.5, BM.wood, 2.4, 0.27, 0.3); q.box(0.75, 0.22, 0.3, BM.iron, 2.4, 0.66, 0.3); }   // städ på en stubbe
        if (c.trade === 'hay') { q.box(1.3, 0.8, 0.9, BM.f2, -2.5, 0.4, 0.4); q.box(1.2, 0.7, 0.85, BM.f2, -2.5, 1.15, 0.45, 0, 0.3); }   // höbalar
        if (c.trade === 'wash') { q.cyl(0.32, 0.27, 0.5, BM.iron, 2.3, 0.25, 0.4, 10); q.box(0.1, 1.9, 0.1, BM.iron, 2.9, 0.95, 0.4); q.box(0.5, 0.08, 0.08, BM.iron, 2.7, 1.85, 0.4); }   // hink och vattenpost
        if (c.trade === 'vet') { q.box(0.7, 0.5, 0.45, BM.f3, 2.4, 0.25, 0.3); q.box(0.3, 0.08, 0.1, BM.f4, 2.4, 0.52, 0.07); q.box(0.1, 0.08, 0.3, BM.f4, 2.4, 0.52, 0.07); } });   // väska med rött kors
      lanes.push([[[c.door.x, c.door.z], [v.x + (c.door.x - v.x) * 0.3, v.z + (c.door.z - v.z) * 0.3], [v.x, v.z]], 2.6, false]); if (c.trade !== 'tack') { const a = c.loc(-1.5, -hd - 3.6), b = c.loc(6.5, -hd - 3.6); lanes.push([[[a.x, a.z], [b.x, b.z]], 4.2, false]); } }
    for (const c of BARNS) { if (c.vil !== v) continue; const { hw, hd, wh } = c, big = c.kind === 'barn', rs = big ? rise('barn') : 1.8, y = floor(c, hw, hd), f = -hd - 0.012;
      inn(c, y, () => { const wall = body(K, st, big ? 'barn' : 'bod', c.col, y, hw, hd, wh, rs); roof(K, st, big ? 'barn' : 'bod', 0, wh, hd, rs, hw * 2 + (big ? 1.4 : 1), { small: !big });
        if (big) {   // ladugården: stor port mitt på långsidan, boxdörrar åt båda håll, höloft i gavlarna och två takryttare med vindflöjel
          port(K, 0, 0.42, f, F, 4.6, 3.9, wall); for (const s of [-1, 1]) { for (const x of [5, 8.2, 11.4]) halfDoor(K, s * x, f, F, wall); for (const x of [6.6, 9.8, 13.6]) windowAt(K, s * x, 2.6, f, F, 0.9, 0.9, {}); lanternAt(D, s * 2.9, 3.4, f, F);
            port(K, s * (hw + 0.012), 0.42, 0, s * Math.PI / 2, 3.4, 3.4, wall); for (const z of [-4.2, 4.2]) windowAt(K, s * (hw + 0.012), 2.5, z, s * Math.PI / 2, 1.1, 1.0, {}); doorAt(K, s * (hw + 0.012), wh + 0.3, 0, s * Math.PI / 2, 1.9, 2.0, wall, { ledge: BM.trim }); K.box(1.7, 0.22, 0.22, BM.wood, s * (hw + 0.85), wh + 3.0, 0); K.box(0.04, 0.8, 0.04, BM.iron, s * (hw + 1.55), wh + 2.5, 0); cupola(K, s * 7, wh + rs - 0.1, st); }
          for (const x of row(8, hw - 2)) windowAt(K, x, 2.6, hd + 0.012, 0, 1.0, 0.9, {}); vaneAt(K, 7, wh + rs + 1.7, 0);
          for (const [a, q, r] of [[-13.4, 0.4, 0.05], [-14.9, 0.4, -0.1], [-14.1, 1.15, 0.1]]) D.box(1.35, 0.78, 0.9, BM.f2, a, T(c, a, -hd - 1) - y + q, -hd - 0.9, 0, r);
          { const a = 13.6, g = T(c, a, -hd - 1.6) - y; D.box(2.4, 0.5, 1.1, BM.stone, a, g + 0.28, -hd - 0.8); D.box(2.1, 0.04, 0.8, BM.glass, a, g + 0.54, -hd - 0.8); D.box(0.12, 1.2, 0.12, BM.iron, a - 0.9, g + 0.8, -hd - 0.3); } }   // vattenho
        else { doorAt(K, 0, 0.42, f, F, 1.2, 2.0, BM.door); for (const e of [-1, 1]) windowAt(K, e * (hw + 0.012), 1.8, 0, e * Math.PI / 2, 0.7, 0.7, {}); if (c.i) woodStack(D, 0, 0.1, hd + 0.05, 0, 3.6, 1.6); else { D.cyl(0.42, 0.36, 0.9, BM.wood, 2.2, 0.35, -hd - 0.6, 10); D.box(0.9, 0.7, 0.7, BM.woodL, -2.0, 0.3, -hd - 0.6, 0, 0.2); } } });
      if (big && v.core) { sign(near, 'Stallet', c, y, 0, 4.4, -hd - 0.75, 4.4); inn(c, y, () => { for (const s of [-1, 1]) D.box(0.08, 0.08, 0.8, BM.iron, s * 1.9, 4.5, -hd - 0.36); });
        // Putsplatsen: gummimatta, två stolpar med överliggare och en putslåda. Bredvid står butiken, ett litet stånd med tak.
        const P = PUTS, B = BUTIK, yp = terrainAt(P.x, P.z), yb = terrainAt(B.x, B.z);
        D.local(P.x - v.x, yp, P.z - v.z, 0, q => { q.box(4.6, 0.1, 2.8, BM.iron, 0, 0.03, 0); for (const s of [-1, 1]) { q.box(0.2, 2.9, 0.2, BM.trim, s * 2.6, 1.4, -1.2); q.box(0.16, 1.3, 0.16, BM.trim, s * 2.6, 0.6, 1.2); q.box(0.1, 0.1, 2.4, BM.trim, s * 2.6, 1.1, 0); } q.box(5.6, 0.2, 0.24, BM.trim, 0, 2.85, -1.2); q.box(0.7, 0.4, 0.45, BM.f4, -1.9, 0.28, -0.95); q.cyl(0.24, 0.2, 0.36, BM.iron, 1.9, 0.26, -0.95, 10); });
        D.local(B.x - v.x, yb, B.z - v.z, 0, q => { q.box(3.6, 1.0, 0.8, BM.wall('#8f2a22', yb, true), 0, 0.5, 0); q.box(3.9, 0.1, 1.05, BM.woodL, 0, 1.04, 0); for (const s of [-1, 1]) for (const z of [-1.7, 0.45]) q.box(0.14, z < 0 ? 2.5 : 2.9, 0.14, BM.trim, s * 1.85, z < 0 ? 1.25 : 1.45, z); q.box(4.3, 0.12, 3.0, BM.shingle, 0, 2.78, -0.6, -0.18); q.box(4.0, 0.16, 0.12, BM.trim, 0, 2.86, 0.5);
          for (const [x, m] of [[-1.2, BM.f1], [-0.35, BM.f2]]) { q.box(0.72, 0.26, 0.55, BM.wood, x, 1.2, 0); for (let i = 0; i < 6; i++) q.box(0.13, 0.13, 0.3, m, x - 0.2 + (i % 3) * 0.2, 1.37, -0.12 + (i / 3 | 0) * 0.24, 0, i); } q.cyl(0.16, 0.16, 0.34, BM.f2, 0.6, 1.26, 0, 10); q.box(0.6, 0.55, 0.45, BM.woodL, 1.25, 1.36, 0); });
        const at = (o, dz) => ({ loc: (a, b) => ({ x: o.x + a, z: o.z + dz - b }), ry: Math.PI, vil: v }); sign(near, 'Putsplats', at(P, -1.05), yp, 0, 2.45, 0, 2.4); sign(near, 'Butik', at(B, 0.6), yb, 0, 2.5, 0, 2.0); }
      if (big) { const a = c.loc(0, -hd - 1), b = c.loc(0, -hd - 7), e = c.loc(-hw + 1, -hd - 2.4), g = c.loc(hw - 1, -hd - 2.4); lanes.push([[[a.x, a.z], [b.x, b.z], [v.x, v.z]], 4.4, false], [[[e.x, e.z], [g.x, g.z]], 4.4, false]); } }
    // Stallet som går att köpa: grind med ortens namn och en stallänga med sju boxdörrar bakom.
    for (const g of SGATES) { if (g.vil !== v) continue; const yg = terrainAt(g.x, g.z), S = STALLHUS, o = { loc: (a, b) => g.loc(a, b + S.z), x: g.loc(0, S.z).x, z: g.loc(0, S.z).z, ry: g.ry, vil: v }, y = floor(o, S.hw, S.hd), f = -S.hd - 0.012;
      D.local(g.x - v.x, yg, g.z - v.z, g.ry, q => { for (const s of [-1, 1]) q.box(0.34, 4.2, 0.34, mossy, s * 2.3, 1.5, 0); q.box(5.6, 0.34, 0.38, mossy, 0, 3.5, 0); q.box(6.0, 0.12, 0.7, BM.dark, 0, 3.74, 0); });
      inn(o, y, () => { body(K, st, 'stall', v.barn, y, S.hw, S.hd, S.wh, 2.6); roof(K, st, 'stall', 0, S.wh, S.hd, 2.6, S.hw * 2 + 1.2); for (const x of [-11.4, -8, -4.6, 4.6, 8, 11.4]) halfDoor(K, x, f, F, BM.door); port(K, 0, 0.42, f, F, 3.2, 2.9, BM.door); for (const x of [-9.7, -6.3, -2.7, 2.7, 6.3, 9.7]) windowAt(K, x, 2.4, f, F, 0.7, 0.8, {}); for (const x of row(8, S.hw - 1.6)) windowAt(K, x, 2.4, S.hd + 0.012, 0, 1.0, 0.8, {});
        for (const e of [-1, 1]) { doorAt(K, e * (S.hw + 0.012), 0.42, 0, e * Math.PI / 2, 1.5, 2.3, BM.door); windowAt(K, e * (S.hw + 0.012), S.wh + 0.9, 0, e * Math.PI / 2, 0.9, 0.9, {}); lanternAt(D, e * 1.9, 2.9, f, F); cupola(K, e * 6, S.wh + 2.5, st); } });
      const name = () => stallOf(g.name); sign(near, name, g, yg, 0, 4.35, -0.03, 4.4); sign(near, name, { ...g, ry: g.ry + Math.PI }, yg, 0, 4.35, 0.03, 4.4);
      lanes.push([[[g.x, g.z], [v.x + (g.x - v.x) * 0.5, v.z + (g.z - v.z) * 0.5], [v.x, v.z]], 3, false]); const b = g.loc(0, S.z - S.hd - 0.8), l = g.loc(-12, 4), r = g.loc(12, 4); lanes.push([[[g.x, g.z], [b.x, b.z]], 4.4, false], [[[l.x, l.z], [r.x, r.z]], 5, false]); }
    // Staketen följer marken.
    for (const w of FARMFENCES) { if (w.vil !== v) continue; const L = Math.hypot(w.x2 - w.x1, w.z2 - w.z1), sp = w.kind === 'spjal' ? 1.6 : 2.4, n = Math.max(1, Math.round(L / sp)), yaw = Math.atan2(w.x2 - w.x1, w.z2 - w.z1), m = w.kind === 'spjal' ? BM.trim : st === 'kust' || st === 'hed' ? BM.trim : BM.wood;
      for (let i = 0; i <= n; i++) { const x = w.x1 + (w.x2 - w.x1) * i / n, z = w.z1 + (w.z2 - w.z1) * i / n, a = terrainAt(x, z); D.box(0.13, w.h + 0.6, 0.13, m, x - v.x, a + w.h / 2 - 0.25, z - v.z, 0, yaw); if (i === n) break;
        const x2 = w.x1 + (w.x2 - w.x1) * (i + 1) / n, z2 = w.z1 + (w.z2 - w.z1) * (i + 1) / n, b = terrainAt(x2, z2), l = Math.hypot(x2 - x, z2 - z), t = Math.atan2(a - b, l);
        D.local((x + x2) / 2 - v.x, (a + b) / 2, (z + z2) / 2 - v.z, yaw, q => { for (const h of w.kind === 'spjal' ? [0.25, 0.62] : [0.4, 0.75, 1.1]) q.box(0.05, w.kind === 'spjal' ? 0.07 : 0.13, l, m, 0, h, 0, t); if (w.kind === 'spjal') for (let k = 0; k < 7; k++) { const s = -l / 2 + (k + 0.5) * l / 7; q.box(0.035, 0.78, 0.1, m, 0.04, 0.45 - s * Math.tan(t), s); } }); } }
    for (const h of YARDS) { if (h.vil !== v) continue; const p = h.loc(6, 5), a = terrainAt(p.x, p.z); D.local(p.x - v.x, a, p.z - v.z, h.ry, q => { q.box(2.4, 0.5, 0.8, BM.wood, 0, 0.25, 0); q.box(2.2, 0.35, 0.6, BM.f2, 0, 0.5, 0); }); }
    if (!v.core) { let e = null; for (const r of roads) for (const q of [r[0], r[r.length - 1]]) if (!e || Math.hypot(q[0] - v.x, q[1] - v.z) < Math.hypot(e[0] - v.x, e[1] - v.z)) e = q; lanes.push([[e, [v.x, v.z]], 3.4, false]); }   // vägen går ända fram till planen
    // Gårdsplanen: grus i ringar (startbyns är målad i marken, som vägarna dit), brunnen i mitten, bänk, kärra och flaggstång.
    if (!v.core) for (let a = 10; a >= 0; a--) lanes.push([[...Array(49)].map((_, i) => [v.x + Math.cos(i / 48 * 6.2832) * (1.4 + a * 1.2), v.z + Math.sin(i / 48 * 6.2832) * (1.4 + a * 1.2)]), 1.5, false, a < 10]);   // bara den yttersta ringen har mjuk kant
    const [wx, wz] = v.well || [0, 0]; D.local(wx, y0, wz, 0, q => { for (const s of [-1, 1]) q.box(0.16, 3.2, 0.16, BM.trim, s * 1.5 - 5, 1.4, -5);
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; q.box(0.62, 1.3, 0.34, BM.stone, Math.cos(a) * 0.95, 0.25, Math.sin(a) * 0.95, 0, -a + Math.PI / 2); }
      for (const s of [-1, 1]) q.box(0.12, 2.6, 0.12, BM.wood, s * 1.05, 1.0, 0); q.box(2.7, 0.12, 1.6, BM.dark, 0, 2.3, 0, 0.12); q.cyl(0.2, 0.17, 0.3, BM.wood, 0.3, 1.05, 0.9, 8);
      q.box(2.2, 0.1, 0.5, BM.woodL, 5, 0.5, 4); for (const s of [-1, 1]) q.box(0.12, 0.9, 0.45, BM.wood, 5 + s * 0.9, 0.05, 4); });
    for (const s of [0, 1]) sign(near, v.name, { loc: (a, b) => ({ x: v.x + wx + a, z: v.z + wz + b }), ry: s ? Math.PI : 0, vil: v }, y0, -5, 2.6, -5 + (s ? 0.02 : -0.02), 3);
    if (v.core) lanes.length = n0;   // målas i marken i stället
    K.build(far); D.build(near); for (const m of far.children) m.userData.keep = true; scene.add(far, near); shown.push({ x: v.x, z: v.z, far, near }); }
  // Stigarna in mot mitten slutar strax innanför grusplanens kant, så att deras gröna mittsträng inte ligger ovanpå planen.
  for (const L of lanes) for (const v of VILLAGES) { const p = L[0], n = p.length - 1; if (n < 1 || p[n][0] !== v.x || p[n][1] !== v.z) continue; const R = 12.6; let i = n; while (i > 1 && Math.hypot(p[i - 1][0] - v.x, p[i - 1][1] - v.z) < R) i--; const [a, b] = p[i - 1], d = Math.hypot(a - v.x, b - v.z); L[0] = [...p.slice(0, i), [v.x + (a - v.x) / d * R, v.z + (b - v.z) / d * R]]; }
  return { lanes, update(x, z) { for (const s of shown) { const d = Math.hypot(x - s.x, z - s.z); s.far.visible = d < vis[0]; s.near.visible = d < vis[1]; } } };
}

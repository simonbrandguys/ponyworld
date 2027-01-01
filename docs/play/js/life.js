// Livet i områdena: djur, vilda flockar, vagnen, fiskebåtarna, marknaden och vädret i varje område.
// Allt räknas fram ur klockan, så att alla spelare ser samma sak på samma plats utan att servern behöver skicka något.
// Den här filen rör inte skärmen, så den går att testa för sig. Det som ritas finns i lifeview.js.
import { clamp, lerp, smooth, angDiff } from './util.js?v=1798841181';
import { SEGS, heightAt, terrainAt, waterAt, depthAt, collide, biomeAt } from './world.js?v=1798841181';
import { ISLES, LIGHT, TIDE, tideAt } from './land.js?v=1798841181';
import { ROAM, WAGON, WAGON_STOPS } from './routes.js?v=1798841181';
import { SHAPES, ME, inside, yieldTo, detour } from './krock.js?v=1798841181';

const h = n => { let x = Math.imul(n ^ 0x51ed270b, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

// ---------- Vädret i områdena ----------
// Varje område har sitt eget väder, och det tonas in över ungefär 150 meter när man rider in.
export const SKY = { force: null };
const SN = 600e3, MI = 600e3, WI = 480e3, RC = 720e3;
const slotOn = (ms, len, seed, p) => { const n = Math.floor(ms / len), t = (ms - n * len) / 1000, L = len / 1000; return h(n * 13 + seed) < p ? Math.min(1, t / 60, (L - t) / 60) : 0; };
export function areaNow(ms) {
  if (SKY.force) return { snow: 0, cover: 0, mist: 0, wind: 0.15, cell: null, ...SKY.force };
  // Fjällen: det snöar ungefär en tredjedel av tiden. Snön på marken växer till under fyra minuter och smälter på en kvart.
  let cover = 0; const sn = Math.floor(ms / SN);
  for (let k = 0; k < 3; k++) { const n = sn - k; if (h(n * 13 + 5) >= 1 / 3) continue; const a = (ms - n * SN) / 1000; cover = Math.max(cover, Math.min(1, a / 240) * (k ? clamp(1 - (a - SN / 1000) / 900, 0, 1) : 1)); }
  // Storskogen: dimma varje morgon, och dis ungefär var tredje stund däremellan.
  const tod = (ms / 1500e3) % 1, morn = smooth(0.0, 0.03, tod) * smooth(0.2, 0.13, tod);
  const mist = Math.max(morn, 0.85 * slotOn(ms, MI, 71, 0.36));
  // Kusten: blåst i perioder om åtta minuter.
  const gust = slotOn(ms, WI, 211, 0.45), wind = lerp(0.15, 0.6 + 0.4 * h(Math.floor(ms / WI) + 900), gust);
  // Heden: en regnskur drar över från väster till öster på drygt tio minuter.
  const cn = Math.floor(ms / RC), u = (ms - cn * RC) / RC; let cell = null;
  if (h(cn * 13 + 401) < 0.55) cell = { x: lerp(620, 2560, u / 0.92), z: lerp(-520, 520, h(cn + 5000)), r: 230, k: Math.min(1, u / 0.08, (0.95 - u) / 0.05), n: cn };
  if (cell && cell.k <= 0) cell = null;
  return { snow: slotOn(ms, SN, 5, 1 / 3), cover, mist, wind, cell };
}
// Hur mycket man är i vart och ett av de fyra områdena, 0 till 1.
export function areaWeights(x, z) {
  const r = Math.hypot(x, z) || 1, k = x > 2900 ? 0 : smooth(830, 980, r), s = v => k * smooth(0.5, 0.78, v / r);
  return { kust: s(z), fjall: s(-z), skog: s(-x), hed: s(x) };
}
export const rainAt = (c, x, z) => (c ? c.k * smooth(c.r, c.r * 0.55, Math.hypot(x - c.x, z - c.z)) : 0);
export function weatherHere(x, z, ms, A = areaNow(ms)) {
  const w = areaWeights(x, z), c = A.cell, rain = rainAt(c, x, z) * smooth(0, 0.5, w.hed);
  const near = c ? c.k * smooth(c.r * 2.2, c.r * 0.8, Math.hypot(x - c.x, z - c.z)) * w.hed : 0;
  return { snow: A.snow * w.fjall, cover: A.cover, mist: A.mist * w.skog, wind: lerp(0.15, A.wind, w.kust), gust: w.kust * smooth(0.2, 0.7, A.wind), rain, dark: Math.max(near, rain), w, cell: c };
}
// Snön ligger i fjällen ovanför byn. Samma formel finns i markens material i world.js.
export const snowMask = (x, z, y) => { const r = Math.hypot(x, z) || 1; return Math.max(smooth(1430, 1560, -z), smooth(36, 58, y)) * smooth(0.55, 0.8, -z / r) * smooth(830, 980, r); };
export const snowAt = (x, z, y, ms = Date.now()) => (z > -800 ? 0 : snowMask(x, z, y) * areaNow(ms).cover);

// ---------- Vandringar ----------
const chaikin = p => { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(p[p.length - 1]); return o; };
// Punkter med jämnt avstånd, så att en plats längs vägen går att slå upp direkt.
function even(p, step) { const o = [[p[0][0], p[0][1]]]; let left = step;
  for (let i = 1; i < p.length; i++) { let [ax, az] = p[i - 1]; const [bx, bz] = p[i]; let d = Math.hypot(bx - ax, bz - az); while (d >= left) { const t = left / d; ax += (bx - ax) * t; az += (bz - az) * t; o.push([ax, az]); d -= left; left = step; } left -= d; }
  return { p: o, step, len: (o.length - 1) * step }; }
const along = (L, s) => { const f = clamp(s / L.step, 0, L.p.length - 1), i = Math.min(L.p.length - 2, Math.floor(f)), t = f - i, a = L.p[i], b = L.p[i + 1], i0 = L.p[Math.max(0, i - 2)], i1 = L.p[Math.min(L.p.length - 1, i + 3)], dx = i1[0] - i0[0], dz = i1[1] - i0[1], l = Math.hypot(dx, dz) || 1; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: dx / l, dz: dz / l }; };
// En vandring fram och tillbaka med raster. o: n = antal djur, period eller speed, rest = rastens längd i sekunder, spread = hur glest de står när de betar.
export function makeRoam(legs, o) {
  const fw = legs.map(l => even(chaikin(chaikin(l)), 2)), bw = legs.map(l => even(chaikin(chaikin(l)).reverse(), 2)).reverse(), S = [...fw, ...bw], len = S.reduce((a, s) => a + s.len, 0), rest = o.rest;
  const speed = o.speed || len / (o.period - S.length * rest), P = S.map(s => s.len / speed), period = P.reduce((a, b) => a + b, 0) + S.length * rest, walk = o.walk || 9;
  const off = Array.from({ length: o.n }, (_, i) => { const a = i * 2.4 + 0.7, r = o.spread * Math.sqrt((i + 0.6) / o.n); return { lag: o.n > 1 ? i * (o.gap || 2.3) : 0, side: o.n > 1 ? (i % 3 - 1) * (o.side || 1.15) : 0, x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  // En plats som hamnar i vattnet eller i en brant dras in mot rastens mitt.
  const fits = new Map(), fit = (k, i) => { const key = k * 32 + i; if (!fits.has(key)) { const a = along(S[k], S[k].len), y0 = heightAt(a.x, a.z); let m = 1; for (; m > 0.05; m -= 0.1) { const x = a.x + off[i].x * m, z = a.z + off[i].z * m, y = heightAt(x, z); if (depthAt(x, z, y) < 0.15 && Math.abs(y - y0) < 0.5 + 6 * m * 0.5 && !collide({ x, z }, 1)) break; } fits.set(key, Math.max(0, m)); } return fits.get(key); };
  return { n: o.n, len, speed, period, S, off,
    at(i, ms) { const f = off[i]; let t = (ms / 1000 + (o.phase || 0) - f.lag) % period; if (t < 0) t += period;
      for (let k = 0; k < S.length; k++) {
        if (t < P[k]) { const q = along(S[k], t * speed); return { x: q.x - q.dz * f.side, z: q.z + q.dx * f.side, dx: q.dx, dz: q.dz, v: speed, rest: 0, k }; }
        t -= P[k];
        if (t < rest) { const m = fit(k, i), a = along(S[k], S[k].len), b = along(S[(k + 1) % S.length], 0), u = t / rest, w = smooth(0, walk, t) * smooth(rest, rest - walk, t), sx = lerp(-a.dz, -b.dz, u) * f.side, sz = lerp(a.dx, b.dx, u) * f.side;
          return { x: a.x + sx + f.x * w * m, z: a.z + sz + f.z * w * m, dx: 0, dz: 0, v: 0, rest: w > 0.985 ? 1 : 0.5, k }; }
        t -= rest; }
      return this.at(i, 0); } };
}
export const HERDS = [
  { id: 'skog', name: 'Skogsflocken', roam: makeRoam(ROAM.skog, { n: 5, period: 2400, rest: 45, spread: 7 }) },
  { id: 'hed', name: 'Hedflocken', roam: makeRoam(ROAM.hed, { n: 5, period: 2400, rest: 40, spread: 7, phase: 700 }) }];
export const REINDEER = makeRoam(ROAM.ren, { n: 9, speed: 1.15, rest: 210, spread: 12, gap: 1.9, side: 1.5, walk: 16 });
export const MOOSE = ['alga', 'alga', 'algb', 'algc'].slice(1).map((k, i) => makeRoam(ROAM[k], { n: 1, speed: 1.05, rest: 260, spread: 4, phase: i * 333, walk: 12 }));

// En figur som följer sin plats i klockan. Blir den störd går den sin egen väg en stund och kommer sedan ikapp.
export const canStand = (x, z, y0, max = 1.1) => { const y = heightAt(x, z); return depthAt(x, z, y) < 0.35 && Math.abs(y - y0) < max; };
export function walkTo(a, tx, tz, top, dt, turn = 3) {
  const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz), want = a.s ? detour(a, Math.atan2(dx, dz), d, a.s, a) : Math.atan2(dx, dz); a.yaw += clamp(angDiff(a.yaw, want), -turn * dt, turn * dt);
  a.speed += clamp(top - a.speed, -6 * dt, 5 * dt); const p = { x: a.x + Math.sin(a.yaw) * a.speed * dt, z: a.z + Math.cos(a.yaw) * a.speed * dt };
  if (d < a.speed * dt + 0.05) { p.x = tx; p.z = tz; } if (a.s && yieldTo(p, a, a.yaw, a.s, dt, a) && Math.hypot(p.x - a.x, p.z - a.z) < a.speed * dt * 0.4) a.speed = Math.max(0, a.speed - 12 * dt);
  if (collide(p, 0.5, true, 9)) a.yaw += 1.6 * dt; a.x = p.x; a.z = p.z; return d;
}
export function follow(a, T, dt, top) {
  if (a.off) { const d = Math.hypot(T.x - a.x, T.z - a.z); if (d > 160 || walkTo(a, T.x, T.z, Math.max(T.v, Math.min(top, d * 0.8 + T.v)), dt) < 0.4) a.off = false; else return; }
  // Står någon i vägen lämnar djuret sitt spår och går runt.
  if (a.s && a.speed !== undefined && Math.hypot(T.x - a.x, T.z - a.z) < 12 && inside(T.x, T.z, a.yaw, a.s, ME, a)) { a.off = true; walkTo(a, T.x, T.z, Math.max(T.v, 0.8), dt); return; }
  const vx = (T.x - a.x) / Math.max(dt, 1e-3), vz = (T.z - a.z) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz); a.x = T.x; a.z = T.z;
  if (v > 12 || a.speed === undefined) { a.speed = T.v; if (T.v) a.yaw = Math.atan2(T.dx, T.dz); return; }   // nyss kommen hit: ställ dig bara på plats
  a.speed += ((v < 0.06 ? 0 : v) - a.speed) * Math.min(1, dt * 5); if (v > 0.15) a.yaw += clamp(angDiff(a.yaw, Math.atan2(vx, vz)), -2.6 * dt, 2.6 * dt);
}
// Undan från ryttaren. Hittar den ingen väg rakt bort provar den åt sidorna.
export function runAway(a, px, pz, sp, dt, max = 0.35) {
  a.off = true; a.speed += clamp(sp - a.speed, -5 * dt, 7 * dt); const away = Math.atan2(a.x - px, a.z - pz), y = heightAt(a.x, a.z), st = Math.max(0.6, a.speed * 0.25);
  for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const q = away + k, x = a.x + Math.sin(q) * st, z = a.z + Math.cos(q) * st; if (Math.abs(heightAt(x, z) - y) > st * 0.9 || depthAt(x, z, heightAt(x, z)) > max || collide({ x, z }, 0.55)) continue; a.yaw += clamp(angDiff(a.yaw, q), -5 * dt, 5 * dt); break; }
  const p = { x: a.x + Math.sin(a.yaw) * a.speed * dt, z: a.z + Math.cos(a.yaw) * a.speed * dt }; if (Math.abs(heightAt(p.x, p.z) - y) < 1 && depthAt(p.x, p.z, heightAt(p.x, p.z)) < max + 0.1) { if (a.s) yieldTo(p, a, a.yaw, a.s, dt, a); collide(p, 0.5); a.x = p.x; a.z = p.z; } else a.speed *= 0.5;
}

// ---------- Fåren och fållan ----------
export const FOLD = { x: 1470, z: -150, hw: 8, hd: 8, gate: 3, walls: [] };   // öppningen är mot öster, där fåren betar
export const FLOCK = { x: 1534, z: -186 };
{ const f = FOLD, W = (x1, z1, x2, z2) => { const s = { x1: f.x + x1, z1: f.z + z1, x2: f.x + x2, z2: f.z + z2, r: 0.18, fh: 1.1 }; f.walls.push(s); SEGS.push(s); };
  W(-8, -8, 8, -8); W(-8, 8, 8, 8); W(-8, -8, -8, 8); W(8, -8, 8, -f.gate); W(8, f.gate, 8, 8); }
export const inFold = (x, z) => Math.abs(x - FOLD.x) < FOLD.hw && Math.abs(z - FOLD.z) < FOLD.hd;
const sheepHome = (i, ms) => { const t = ms / 1000, a = i * 2.4, r = 3 + 13 * Math.sqrt((i + 0.5) / 14), w = 0.02 + 0.004 * (i % 5); return { x: FLOCK.x + Math.cos(t * 0.004) * 9 + Math.cos(a) * r + Math.sin(t * w + i) * 1.6, z: FLOCK.z + Math.sin(t * 0.005) * 9 + Math.sin(a) * r + Math.cos(t * w * 1.3 + i * 2) * 1.6 }; };

// ---------- Sälarna ----------
export const SEALS = (() => { const i = ISLES[1], out = []; for (const a0 of [0.1, 1.15, 2.15, 3.2, 4.25, 5.3]) { const a = a0, dx = Math.cos(a), dz = Math.sin(a); let r = 10; while (r < 26 && terrainAt(i.x + dx * r, i.z + dz * r) > 1.35) r += 0.5; let w = r; while (w < 80 && terrainAt(i.x + dx * w, i.z + dz * w) > -2.4) w += 1; out.push({ x: i.x + dx * r, z: i.z + dz * r, wx: i.x + dx * w, wz: i.z + dz * w, dx, dz }); } return out; })();

// ---------- Måsarna ----------
export const PIER = { x: 40, z0: 1498, z1: 1554 };
const PERCH = [[40, 1553.4, 'brygga'], [38.6, 1530, 'brygga'], [41.4, 1512, 'brygga']];   // taken fylls på i lifeview.js, som vet hur höga husen är
export const GULLS = Array.from({ length: 12 }, (_, i) => (i < 5 ? { ring: true, i } : { ring: false, i, p: PERCH[i - 5] || null }));

// ---------- Vagnen ----------
const WL = even([...WAGON, WAGON[0]], 2), WN = WL.p.length - 1, WV = 2.1, WREST = 40;
const wAt = s => { let f = (s / 2) % WN; if (f < 0) f += WN; const i = Math.floor(f), t = f - i, a = WL.p[i], b = WL.p[(i + 1) % WN], c = WL.p[(i + 2) % WN], y = WL.p[(i - 1 + WN) % WN]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), yaw: Math.atan2(lerp(b[0] - y[0], c[0] - a[0], t), lerp(b[1] - y[1], c[1] - a[1], t)) }; };
export const WSTOPS = WAGON_STOPS.map(([id, x, z]) => { let b = 0, bd = 1e9; for (let i = 0; i < WN; i++) { const d = Math.hypot(WL.p[i][0] - x, WL.p[i][1] - z); if (d < bd) { bd = d; b = i; } } return { id, s: b * 2 }; }).sort((a, b) => a.s - b.s);
export const WAGONLEN = WN * 2, WPERIOD = WAGONLEN / WV + WSTOPS.length * WREST;
export function wagonS(ms, lag = 0) { let t = (ms / 1000 - lag) % WPERIOD; if (t < 0) t += WPERIOD; let s0 = 0; for (const q of WSTOPS) { const d = (q.s - s0) / WV; if (t < d) return { s: s0 + t * WV, v: WV }; t -= d; if (t < WREST) return { s: q.s, v: 0, stop: q.id }; t -= WREST; s0 = q.s; } return { s: s0 + t * WV, v: WV }; }
// Hästen går längst fram, och vagnen följer i samma spår bakom.
export function wagonAt(ms, lag = 0) { const q = wagonS(ms, lag), a = wAt(q.s), b = wAt(q.s - 4.1); return { ...q, horse: a, cart: { x: b.x, z: b.z, yaw: Math.atan2(a.x - b.x, a.z - b.z) } }; }

// ---------- Fiskebåtarna ----------
// De går ut när havet är högt och ligger vid bryggan när det är lågt. Då står de på sanden och lutar.
const MOOR = [[36, 1546.5], [44, 1545], [35.8, 1536]];
const LOOPS = [[[36, 1546], [22, 1590], [-30, 1660], [-90, 1740], [-60, 1830], [20, 1860], [70, 1790], [60, 1690], [40, 1600], [36, 1546]], [[44, 1545], [56, 1590], [84, 1680], [100, 1780], [130, 1880], [60, 1940], [20, 1850], [36, 1700], [44, 1600], [44, 1545]], [[35.8, 1536], [30, 1580], [10, 1650], [-40, 1700], [-110, 1680], [-130, 1740], [-60, 1790], [10, 1720], [30, 1610], [35.8, 1536]]].map(p => even(chaikin(chaikin(p)), 2));
export const BOATOUT = 0.21;
export function boatAt(i, ms, lvl) { const f = (ms / TIDE.period) % 1, u = ((f + BOATOUT) % 1) / (2 * BOATOUT), level = lvl === undefined ? tideAt(ms) : lvl, L = LOOPS[i];
  let x = MOOR[i][0], z = MOOR[i][1], yaw = [0.05, -0.04, 0.1][i], v = 0, out = false;
  if (u < 1) { const q = along(L, u * L.len); x = q.x; z = q.z; out = u > 0.02 && u < 0.98; const y2 = Math.atan2(q.dx, q.dz), k = smooth(0, 0.03, u) * smooth(1, 0.97, u); yaw += angDiff(yaw, y2) * k; v = L.len / (2 * BOATOUT * TIDE.period / 1000); }
  const g = terrainAt(x, z) + 0.12, w = level - 0.22, dry = clamp((g - w) / 0.3, 0, 1); return { x, z, yaw, v, out, y: Math.max(g, w), dry, tilt: dry * [0.2, -0.22, 0.17][i] }; }
export const BOATS = 3;

// ---------- Marknaden ----------
// Den är öppen den första kvarten i varje timme. Tre saker säljs, och de byts varje vecka.
export const MARKET = { x: 1338, z: 14, open: 900e3, every: 3600e3, force: null };
export const marketOpen = (ms = Date.now()) => (MARKET.force !== null ? MARKET.force : ms % MARKET.every < MARKET.open);
export const marketMin = (ms = Date.now()) => { const t = ms % MARKET.every; return Math.max(1, Math.ceil((t < MARKET.open ? MARKET.open - t : MARKET.every - t) / 60e3)); };
export const marketWeek = (ms = Date.now()) => Math.floor((ms / 864e5 + 3) / 7) % 3;   // byter natten till måndag
export const STALLS = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 + 0.5, x = MARKET.x + Math.cos(a) * 10, z = MARKET.z + Math.sin(a) * 10; return { x, z, ry: Math.atan2(MARKET.x - x, MARKET.z - z), i }; });

// Det som rör sig och tar emot: vagnen, båtarna och marknadsstånden. Cirklar med mitt och radie.
export const DYN = [];
export function dynHit(p, rad) { let hit = false; for (const c of DYN) { const dx = p.x - c.x, dz = p.z - c.z, m = rad + c.r; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz) || 1e-4; if (d < m) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; hit = true; } } return hit; }

// ---------- Allt samlat ----------
// P = spelaren: x, z, speed, ride (sitter på hästen), carrots. ev = det som händer: fold(antal), herd().
export function createLife(ev = {}) {
  const agent = (kind, i) => ({ kind, i, s: SHAPES[kind], x: 0, z: 0, yaw: 0, speed: undefined, off: false, t: 0, near: 0, live: false });
  const L = { ren: REINDEER.off.map((_, i) => agent('ren', i)), alg: MOOSE.map((_, i) => agent('alg', i)), far: Array.from({ length: 14 }, (_, i) => agent('far', i)), sal: SEALS.map((s, i) => ({ ...agent('sal', i), s, u: 0, hide: 0 })), mas: GULLS.map(g => ({ ...agent('mas', g.i), g, y: 0, fly: g.ring ? 1 : 0, flyT: 0 })),
    sheepLoose: false, penned: 0, wagon: null, lag: 0, boats: [], open: false, herdT: 0, herdCool: 0, D: 240 };
  const roamers = (list, at, ms, dt, P, o) => { let any = false; list.forEach((a, i) => { const T = at(i, ms), pd = Math.hypot(T.x - P.x, T.z - P.z); a.live = Math.min(pd, a.speed === undefined ? 1e9 : Math.hypot(a.x - P.x, a.z - P.z)) < L.D; if (!a.live) { a.off = false; a.speed = undefined; a.t = 0; return; } any = true; if (a.speed === undefined) { a.x = T.x; a.z = T.z; a.speed = T.v; a.yaw = T.v ? Math.atan2(T.dx, T.dz) : i * 2.1; }
      const d = Math.hypot(a.x - P.x, a.z - P.z); o(a, d, T, dt); a.graze = !a.off && T.rest === 1; }); return any; };
  L.update = (dt, ms, P) => {
    DYN.length = 0;
    // Renarna: flocken går längs ån och viker undan när någon galopperar nära.
    roamers(L.ren, (i, t) => REINDEER.at(i, t), ms, dt, P, (a, d, T) => { if (d < (P.speed > 6.3 ? 24 : P.speed > 3 ? 11 : 5)) a.t = P.speed > 6.3 ? 4.5 : 2; if (a.t > 0) { a.t -= dt; runAway(a, P.x, P.z, P.speed > 3 || a.speed > 4 ? 8.2 : 2.4, dt); } else if (a.off && d < 26 && P.speed > 3) a.speed = Math.max(0, a.speed - 5 * dt); else follow(a, T, dt, 3.2); });
    // Älgarna: de står kvar längre än rådjuren, tittar, och går sedan lugnt undan.
    roamers(L.alg, (i, t) => MOOSE[i].at(0, t), ms, dt, P, (a, d, T) => { if (d < 16) a.near += dt; else a.near = Math.max(0, a.near - dt * 0.3); a.look = d < 26 && a.near < 5; if (d < 16 && a.near > 5) a.t = 7; if (d < 6) a.t = 7;
      if (a.t > 0) { a.t -= dt; runAway(a, P.x, P.z, 1.9, dt); } else if (d < 26 && (a.near > 0 || a.off)) { a.off = true; a.speed = Math.max(0, a.speed - 3 * dt); if (a.look) a.yaw += clamp(angDiff(a.yaw, Math.atan2(P.x - a.x, P.z - a.z)), -0.8 * dt, 0.8 * dt); } else follow(a, T, dt, 1.9); });
    // Fåren: de betar i flock och går att driva med hästen. Drivna får stannar där de är tills man har ridit långt bort.
    { const pd = Math.min(Math.hypot(P.x - FLOCK.x, P.z - FLOCK.z), Math.hypot(P.x - FOLD.x, P.z - FOLD.z)), on = pd < L.D; if (!on && L.sheepLoose && pd > 260) L.sheepLoose = false;
      if (!on) for (const a of L.far) { a.live = false; if (!L.sheepLoose) a.speed = undefined; }
      else { const R0 = P.ride ? 9.5 : 5.5; if (!L.sheepLoose && L.far.some(a => a.speed !== undefined && Math.hypot(a.x - P.x, a.z - P.z) < R0)) L.sheepLoose = true;
        let cx = 0, cz = 0; for (const a of L.far) { cx += a.x / 14; cz += a.z / 14; } let inn = 0;
        for (const a of L.far) { a.live = true; if (a.speed === undefined || !L.sheepLoose) { const T = sheepHome(a.i, ms), T2 = sheepHome(a.i, ms + 500), v = Math.hypot(T2.x - T.x, T2.z - T.z) * 2; if (a.speed === undefined) a.yaw = a.i * 1.7; else if (v > 0.02) a.yaw += clamp(angDiff(a.yaw, Math.atan2(T2.x - T.x, T2.z - T.z)), -0.6 * dt, 0.6 * dt); a.x = T.x; a.z = T.z; a.speed = v; a.graze = true; continue; }
          const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz) || 1, inf = inFold(a.x, a.z); let fx = 0, fz = 0, thr = smooth(R0, R0 * 0.45, d);
          if (inf && d > 4) thr *= 0.25; if (thr > 0.02) a.t = 1.4; else a.t = Math.max(0, a.t - dt); const act = a.t > 0;
          fx += dx / d * thr * 3; fz += dz / d * thr * 3;
          if (act) { const c = Math.hypot(cx - a.x, cz - a.z) || 1, k = Math.min(1, c / 7) * 0.9; fx += (cx - a.x) / c * k; fz += (cz - a.z) / c * k;
            const gx = FOLD.x + FOLD.hw, gd = Math.hypot(gx - a.x, FOLD.z - a.z) || 1; if (!inf && gd < 20 && a.x > gx - 0.5 && Math.abs(a.z - FOLD.z) < 13) { const m = 1.7 * smooth(20, 5, gd); fx += (gx - 3 - a.x) / gd * m; fz += (FOLD.z - a.z) / gd * m * 1.3; } if (inf) { fx += (FOLD.x - 1.5 - a.x) * 0.25; fz += (FOLD.z - a.z) * 0.08; } }
          for (const b of L.far) if (b !== a) { const ex = a.x - b.x, ez = a.z - b.z, e = Math.hypot(ex, ez); if (e < 1.5 && e > 1e-3) { fx += ex / e * (1.5 - e) * 1.6; fz += ez / e * (1.5 - e) * 1.6; } }
          const f = Math.hypot(fx, fz), top = act ? clamp(f * 1.7, 0, 4.4) : f > 0.5 ? 0.6 : 0; a.speed += clamp(top - a.speed, -5 * dt, 6 * dt); if (f > 0.2 && top > 0.1) a.yaw += clamp(angDiff(a.yaw, Math.atan2(fx, fz)), -5 * dt, 5 * dt);
          const p = { x: a.x + Math.sin(a.yaw) * a.speed * dt, z: a.z + Math.cos(a.yaw) * a.speed * dt }; yieldTo(p, a, a.yaw, a.s, dt, a, false); collide(p, 0.45); const y = heightAt(a.x, a.z); if (depthAt(p.x, p.z, heightAt(p.x, p.z)) < 0.2 && Math.abs(heightAt(p.x, p.z) - y) < 0.8) { a.x = p.x; a.z = p.z; } a.graze = a.speed < 0.2; if (inFold(a.x, a.z)) inn++; }
        if (inn !== L.penned) { L.penned = inn; if (ev.fold) ev.fold(inn); } } }
    // Sälarna: de glider ner i vattnet när man kommer inom femton meter och är tillbaka efter en minut.
    for (const a of L.sal) { const s = a.s, d = Math.hypot(s.x - P.x, s.z - P.z); a.live = d < L.D + 40; if (!a.live) { a.u = 0; a.hide = 0; } if (d < 15 && a.live) { a.hide = 60; } else a.hide = Math.max(0, a.hide - dt); const to = a.hide > 0 ? 1 : 0; a.dir = to; a.u += clamp(to - a.u, -dt / 9, dt / 4.5);
      a.x = lerp(s.x, s.wx, a.u); a.z = lerp(s.z, s.wz, a.u); { const ex = a.x - P.x, ez = a.z - P.z, R = P.ride ? 1.9 : 1.1, f = ex * s.dx + ez * s.dz, q = ex * s.dz - ez * s.dx; if (d > 30) a.sd = 0; if (Math.hypot(f, q) < R) { if (!a.sd) a.sd = q < 0 ? -1 : 1; const o = a.sd * Math.sqrt(R * R - f * f) - q; a.x += s.dz * o; a.z -= s.dx * o; } }   // glider förbi den som står i vägen
      a.yaw = Math.atan2(s.dx, s.dz) + (a.u < 1 && !to && a.u > 0 ? Math.PI : 0) + (a.u === 0 ? [0.5, -0.4, 0.9, -0.8, 0.2, 0.6][a.i] : 0); const l = waterAt(a.x, a.z), g = heightAt(a.x, a.z); a.swim = l !== null && l - g > 0.45; a.y = a.swim ? l - 0.3 : g; }
    // Måsarna: fem cirklar över fyren, resten sitter tills någon kommer nära. Då lyfter de, tar en sväng och landar igen.
    for (const a of L.mas) { const g = a.g, T = ms / 1000; let hx, hz, hy;
      if (g.ring) { const r = 13 + g.i * 3.2, w = (g.i % 2 ? -1 : 1) * (0.34 - g.i * 0.02), an = T * w + g.i * 1.7; hx = LIGHT.x + Math.cos(an) * r; hz = LIGHT.z + Math.sin(an) * r; hy = terrainAt(LIGHT.x, LIGHT.z) + 17 + g.i * 1.8 + Math.sin(T * 0.5 + g.i) * 1.5; a.live = Math.hypot(hx - P.x, hz - P.z) < 420; a.x = hx; a.z = hz; a.y = hy; a.yaw = Math.atan2(-Math.sin(an) * w, Math.cos(an) * w); a.fly = 1; a.bank = w > 0 ? 0.35 : -0.35; continue; }
      if (!g.p) { a.live = false; continue; } hx = g.p[0]; hz = g.p[1]; hy = g.p[3] != null ? g.p[3] : heightAt(hx, hz) + 0.02; const d = Math.hypot(hx - P.x, hz - P.z); a.live = d < L.D; if (!a.live) { a.flyT = 0; a.fly = 0; }
      if (a.flyT <= 0 && d < 9 + Math.min(6, P.speed)) { a.flyT = 1; a.dur = 14 + g.i; } if (a.flyT > 0) { a.flyT = Math.max(0, a.flyT - dt / a.dur); if (a.flyT < 0.25 && d < 11) a.flyT = 0.5; } const k = a.flyT > 0 ? smooth(1, 0.82, a.flyT) * smooth(0, 0.2, a.flyT) : 0, an = T * 0.55 + g.i; a.fly = k > 0.01 ? 1 : 0; const ox = a.x, oz = a.z;
      a.x = hx + Math.cos(an) * 11 * k; a.z = hz + Math.sin(an) * 11 * k; a.y = hy + 8.5 * k + Math.sin(T + g.i) * 0.4 * k; if (a.fly && dt > 0) a.yaw = Math.atan2(a.x - ox, a.z - oz); else a.yaw = g.i * 1.9 + Math.sin(T * 0.2 + g.i) * 0.5; a.bank = 0.3 * k; }
    // Vagnen stannar för den som står i vägen och kör lite fortare efteråt, tills den är ikapp klockan igen.
    { let w = wagonAt(ms, L.lag); const d = Math.hypot(w.horse.x - P.x, w.horse.z - P.z); if (d < 200) { const fx = Math.sin(w.horse.yaw), fz = Math.cos(w.horse.yaw), ax = P.x - w.horse.x, az = P.z - w.horse.z, f = ax * fx + az * fz, sd = Math.abs(ax * fz - az * fx), cd = Math.hypot(w.cart.x - P.x, w.cart.z - P.z); w.held = (f > -0.5 && f < 9 && sd < 2.6) || (!P.ride && Math.min(cd, d) < 4.5) || (P.ride && P.speed < 0.4 && Math.min(cd, d) < 5); if (w.held) L.lag += dt; else L.lag = Math.max(0, L.lag - dt * 0.5); } else if (L.lag > 0) L.lag = Math.max(0, L.lag - dt * 0.5);
      const q = wagonAt(ms, L.lag); q.v = w.held ? 0 : q.v ? (L.lag > 0 ? WV * 1.5 : WV) : 0; q.held = w.held; L.wagon = q; const m = (a, b, r) => DYN.push({ x: a, z: b, r }); m(q.horse.x, q.horse.z, 0.8); m(q.cart.x + Math.sin(q.cart.yaw) * 0.9, q.cart.z + Math.cos(q.cart.yaw) * 0.9, 1.0); m(q.cart.x - Math.sin(q.cart.yaw) * 0.7, q.cart.z - Math.cos(q.cart.yaw) * 0.7, 1.0); }
    for (let i = 0; i < BOATS; i++) { const b = L.boats[i] = boatAt(i, ms, TIDE.level); for (const o of [-1.3, 0, 1.3]) DYN.push({ x: b.x + Math.sin(b.yaw) * o, z: b.z + Math.cos(b.yaw) * o, r: 0.85 }); }
    L.open = marketOpen(ms); if (L.open) for (const s of STALLS) for (const o of [-1, 1]) DYN.push({ x: s.x + Math.cos(s.ry) * o, z: s.z - Math.sin(s.ry) * o, r: 0.95 });
    // Den som rider med en vild flock i en minut får en gladare häst.
    L.herdCool = Math.max(0, L.herdCool - dt); let with_ = false; if (P.ride && P.speed > 0.8) for (const H of HERDS) { const q = H.roam.at(2, ms); if (Math.hypot(q.x - P.x, q.z - P.z) < 20) with_ = true; }
    if (with_ && L.herdCool <= 0) { L.herdT += dt; if (L.herdT > 60) { L.herdT = 0; L.herdCool = 300; if (ev.herd) ev.herd(); } } else L.herdT = Math.max(0, L.herdT - dt * 0.5);
  };
  L.wagonNear = (x, z) => !!L.wagon && Math.min(Math.hypot(L.wagon.cart.x - x, L.wagon.cart.z - z), Math.hypot(L.wagon.horse.x - x, L.wagon.horse.z - z)) < 4.6;
  L.stallNear = (x, z) => L.open && STALLS.some(s => Math.hypot(s.x + Math.sin(s.ry) * 1.4 - x, s.z + Math.cos(s.ry) * 1.4 - z) < 3);
  return L;
}

// Djurens kroppar: gör att man inte kan gå eller rida genom hästar och andra djur, och att djuren går runt en i stället för genom en.
// En kropp är en avlång form längs djurets rygg: a och b är var den börjar och slutar framför djurets mitt, r är halva bredden och h är hur högt man måste hoppa för att komma över.
import { angDiff } from './util.js?v=1798900176';

export const SHAPES = {
  hast: { a: -0.8, b: 1.25, r: 0.37, h: 9 }, fol: { a: -0.45, b: 0.7, r: 0.25, h: 9 }, ren: { a: -0.45, b: 0.9, r: 0.29, h: 9 }, alg: { a: -0.65, b: 1.35, r: 0.4, h: 9 },
  far: { a: -0.2, b: 0.35, r: 0.3, h: 0.9 }, sal: { a: -0.55, b: 0.7, r: 0.3, h: 0.7 }, radjur: { a: -0.35, b: 0.5, r: 0.22, h: 1.1 }, liten: { a: -0.1, b: 0.15, r: 0.15, h: 0.2 }, folk: { a: 0, b: 0, r: 0.28, h: 9 } };
// BODIES är djuren nära spelaren, ME är spelaren själv och den egna hästen. Båda fylls på nytt för varje bildruta i main.js.
// { x, z, yaw, s: formen, o: den som äger kroppen, soft: går att tränga sig förbi }
export const BODIES = [], ME = [];

const _c = { nx: 0, nz: 0, in: 0 };
// Hur djupt en form i (x, z) går in i en kropp, och åt vilket håll ut är.
function into(x, z, yaw, s, B) {
  _c.in = 0; const t = B.s, dx = x - B.x, dz = z - B.z, far = Math.max(-s.a, s.b) + s.r + Math.max(-t.a, t.b) + t.r; if (dx * dx + dz * dz > far * far) return 0;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), gx = Math.sin(B.yaw), gz = Math.cos(B.yaw), m = s.r + t.r, n = Math.max(1, Math.ceil((s.b - s.a) / 0.5));
  for (let i = 0; i <= n; i++) { const k = s.a + (s.b - s.a) * i / n, px = dx + fx * k, pz = dz + fz * k, u = Math.max(t.a, Math.min(t.b, px * gx + pz * gz));
    let ex = px - gx * u, ez = pz - gz * u, d = Math.hypot(ex, ez); if (m - d <= _c.in) continue;
    if (d < 1e-3) { ex = gz; ez = -gx; d = 1; _c.in = m; } else _c.in = m - d;
    _c.nx = ex / d; _c.nz = ez / d; }
  return _c.in;
}
export const inside = (x, z, yaw, s, list, self) => { for (const B of list) if (B.o !== self && !B.soft && into(x, z, yaw, s, B) > 0.01) return B; return null; };
// Flyttar p ut ur kropparna. from är var den som rör sig stod nyss: ut kommer man alltid, men aldrig med ett ryck.
function pushOut(p, from, yaw, s, lists, dt, self, mine, lift) {
  const step = Math.hypot(p.x - from.x, p.z - from.z); let hit = null;
  for (let it = 0; it < 2; it++) for (const list of lists) for (const B of list) {
    if (B.o === self || lift > B.s.h * 0.7) continue; if (!into(p.x, p.z, yaw, s, B)) continue;
    const { nx, nz } = _c, deep = _c.in;
    if (mine && B.soft && (B.o.press > 0.7 || into(from.x, from.z, yaw, s, B) > 0.02)) continue;
    p.x += nx * deep; p.z += nz * deep; hit = B; }
  if (hit) { const dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz), max = step + 2.5 * dt; if (l > max) { p.x = from.x + dx / l * max; p.z = from.z + dz / l * max; } }
  return hit;
}
// Spelaren eller den egna hästen tar ett steg. Svarar med kroppen som tog emot. Trycker man på en stund märker djuret det (press) och flyttar sig.
export function bodyHit(p, from, yaw, s, dt, self, lift = 0) { const B = pushOut(p, from, yaw, s, [BODIES], dt, self, true, lift); if (B) B.o.press = (B.o.press || 0) + 2 * dt; return B; }
// Ett djur tar ett steg: det stannar utanför spelaren och de andra djuren.
export function yieldTo(p, from, yaw, s, dt, self, others = true) { return pushOut(p, from, yaw, s, others ? [ME, BODIES] : [ME], dt, self, false, 0); }
// Åt vilket håll ett djur ska gå för att komma runt den som står i vägen. d är hur långt det är till målet.
export function detour(a, want, d, s, self) {
  for (const list of [ME, BODIES]) for (const B of list) { if (B.o === self) continue;
    const t = B.s, k = (t.a + t.b) / 2, dx = B.x + Math.sin(B.yaw) * k - a.x, dz = B.z + Math.cos(B.yaw) * k - a.z, l = Math.hypot(dx, dz); if (l > 6) continue;
    const to = Math.atan2(dx, dz), R = t.r + s.r + 0.2 + (t.b - t.a) / 2 * Math.abs(Math.sin(to - B.yaw)); if (l > R + 3.2 || d < l - R) continue;
    const half = Math.asin(Math.min(1, R / Math.max(l, R))), off = angDiff(to, want); if (Math.abs(off) >= half) continue;
    if (a.dodge !== B.o) { a.dodge = B.o; a.side = off < 0 ? -1 : 1; } want = to + a.side * half; }
  return want;
}

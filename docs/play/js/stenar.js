// Stenarna som går att stå på, gå in i och kliva över. Formen läses ur samma modell som ritas, så att det man ser är det som tar emot.
// Varje sten får ett rutnät med sin högsta och lägsta punkt. Det räknas fram först när någon kommer i närheten.
const RUTA = 8, KARTA = new Map(), MATT = new WeakMap();
export const STENAR = [];
// Hur högt hästen och den som går kliver utan att hoppa, hur breda de är och hur mycket plats de behöver på höjden.
export const KLIV = { hast: 0.6, fort: 0.75, fot: 0.5, luft: 0.4 }, KROPP = { hast: 0.55, fot: 0.3 }, HOG = { hast: 2.6, fot: 1.8 };

function matt(geo) { let b = MATT.get(geo); if (b) return b; const p = geo.attributes.position; b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; for (let k = 0; k < 3; k++) { if (v[k] < b[k]) b[k] = v[k]; if (v[k] > b[k + 3]) b[k + 3] = v[k]; } } MATT.set(geo, b); return b; }
// geo är modellen och matrix (Matrix4) säger var i världen den står. Samma modell kan användas till många stenar.
export function addSten(geo, matrix) {
  const e = Array.from(matrix.elements), b = matt(geo), s = { geo, e, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, n: 0 };
  for (let i = 0; i < 8; i++) { const x = b[i & 1 ? 3 : 0], y = b[i & 2 ? 4 : 1], z = b[i & 4 ? 5 : 2], X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    s.x0 = Math.min(s.x0, X); s.x1 = Math.max(s.x1, X); s.y0 = Math.min(s.y0, Y); s.y1 = Math.max(s.y1, Y); s.z0 = Math.min(s.z0, Z); s.z1 = Math.max(s.z1, Z); }
  STENAR.push(s);
  for (let i = Math.floor(s.x0 / RUTA); i <= Math.floor(s.x1 / RUTA); i++) for (let j = Math.floor(s.z0 / RUTA); j <= Math.floor(s.z1 / RUTA); j++) { const k = i * 4096 + j; if (!KARTA.has(k)) KARTA.set(k, []); KARTA.get(k).push(s); }
  return s;
}
// Ritar av stenen rakt uppifrån: högsta och lägsta punkten i varje ruta.
function rita(s) {
  const { geo, e } = s, p = geo.attributes.position, ix = geo.index, c = Math.min(0.35, Math.max(0.08, Math.max(s.x1 - s.x0, s.z1 - s.z0) / 28)), W = Math.ceil((s.x1 - s.x0) / c) + 1, H = Math.ceil((s.z1 - s.z0) / c) + 1, T = new Float32Array(W * H).fill(-1e9), B = new Float32Array(W * H).fill(1e9), V = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); V[i * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12] - s.x0) / c; V[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; V[i * 3 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14] - s.z0) / c; }
  const n = ix ? ix.count : p.count;
  for (let t = 0; t < n; t += 3) { const a = (ix ? ix.getX(t) : t) * 3, b = (ix ? ix.getX(t + 1) : t + 1) * 3, d = (ix ? ix.getX(t + 2) : t + 2) * 3, ax = V[a], az = V[a + 2], bx = V[b], bz = V[b + 2], dx = V[d], dz = V[d + 2], q = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz); if (Math.abs(q) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, dx))), i1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, dx))), j0 = Math.max(0, Math.ceil(Math.min(az, bz, dz))), j1 = Math.min(H - 1, Math.floor(Math.max(az, bz, dz)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((bz - dz) * (i - dx) + (dx - bx) * (j - dz)) / q, v = ((dz - az) * (i - dx) + (ax - dx) * (j - dz)) / q, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const y = u * V[a + 1] + v * V[b + 1] + w * V[d + 1], k = j * W + i; if (y > T[k]) T[k] = y; if (y < B[k]) B[k] = y; } }
  s.n = W; s.m = H; s.c = c; s.T = T; s.B = B;
}
const _s = { topp: 0, bott: 0 };
function punkt(s, x, z) {
  if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return null; if (!s.n) rita(s);
  const u = (x - s.x0) / s.c, v = (z - s.z0) / s.c, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; let w = 0, t = 0, b = 0;
  for (let k = 0; k < 4; k++) { const a = i + (k & 1), d = j + (k >> 1); if (a >= s.n || d >= s.m) continue; const q = d * s.n + a; if (s.T[q] < -1e8) continue; const g = (k & 1 ? fu : 1 - fu) * (k >> 1 ? fv : 1 - fv); w += g; t += s.T[q] * g; b += s.B[q] * g; }
  if (w < 0.3) return null; _s.topp = t / w; _s.bott = b / w; return _s;
}
const near = (x, z) => KARTA.get(Math.floor(x / RUTA) * 4096 + Math.floor(z / RUTA));
// Den högsta stenen man kan stå på i punkten, för den som är på höjden y och kliver upp högst kliv. -Infinity om det inte finns någon.
export function stenTopp(x, z, y, kliv) { const L = near(x, z); let h = -Infinity; if (L) for (const s of L) { if (s.y0 > y + kliv) continue; const q = punkt(s, x, z); if (q && q.topp <= y + kliv && q.topp > h) h = q.topp; } return h; }
// Är det en sten i vägen i punkten, för hög att kliva upp på och för låg att gå under?
export function stenVag(x, z, y, kliv, hog) { const L = near(x, z); if (L) for (const s of L) { if (s.y1 < y + kliv || s.y0 > y + hog) continue; const q = punkt(s, x, z); if (q && q.topp > y + kliv && q.bott < y + hog) return true; } return false; }
const RING = Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]);
const trangt = (x, z, r, y, kliv, hog) => { let n = stenVag(x, z, y, kliv, hog) ? 9 : 0; for (const [a, b] of RING) if (stenVag(x + a * r, z + b * r, y, kliv, hog)) n++; return n; };
const SNED = [0.3, 0.6, 0.9, 1.2, 1.45];
// Tar emot den som går in i en sten. p är dit man är på väg och from där man står; p flyttas så att man glider längs stenen.
// Svarar 0 när vägen är fri, annars hur rakt på man gick (1 = tvärstopp).
export function stenStopp(p, from, r, y, kliv, hog, dt) {
  if (!near(p.x, p.z) && !near(p.x + r, p.z + r) && !near(p.x - r, p.z - r) && !near(p.x + r, p.z - r) && !near(p.x - r, p.z + r)) return 0;
  const n = trangt(p.x, p.z, r, y, kliv, hog); if (!n) return 0;
  const now = trangt(from.x, from.z, r, y, kliv, hog), dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz);
  // Står man redan för nära, till exempel efter en landning, trycks man mjukt ut åt det håll där det är fritt.
  if (now) { for (let d = 0.15; d < 9; d += 0.15) for (const [a, b] of RING) if (!trangt(from.x + a * d, from.z + b * d, r, y, kliv, hog)) { const k = Math.min(d, 3 * dt); p.x = from.x + a * k; p.z = from.z + b * k; return 0.5; } return 0; }
  if (l > 1e-6) { const a0 = Math.atan2(dx, dz); for (const q of SNED) for (const s of [1, -1]) { const a = a0 + s * q, k = l * Math.cos(q), x = from.x + Math.sin(a) * k, z = from.z + Math.cos(a) * k; if (!trangt(x, z, r, y, kliv, hog)) { p.x = x; p.z = z; return 1 - Math.cos(q); } } }
  p.x = from.x; p.z = from.z; return 1;
}
// Hur högt kameran måste ligga för att inte hamna inne i en sten. py är marken där man själv är: under ett stentak räknas inte taket.
export function stenKamera(x, z, py) { const L = near(x, z); let h = -Infinity; if (L) for (const s of L) { if (s.y0 > py + 1.5 || s.y1 > py + 6) continue; const q = punkt(s, x, z); if (q && q.topp > h) h = q.topp; } return h; }

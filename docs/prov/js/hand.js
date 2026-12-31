// Ryttarens hand: en ridhandske med manschett och skjortärm. Formen byggs av mjukt sammansmälta kapslar, så att den ser ut som en hand och inte som staplade rör.
// Handen ligger mot hästen: −z är in mot pälsen, y är uppåt längs fingrarna och armen kommer nerifrån mot kameran.
import * as THREE from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function cap(p, a, b, r0, r1) { const pa = sub(p, a), ba = sub(b, a), h = Math.max(0, Math.min(1, dot(pa, ba) / dot(ba, ba))); return Math.hypot(pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h) - (r0 + (r1 - r0) * h); }
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// curl: hur böjda fingrarna är. 0.25 = vilar mot pälsen och kliar, 1 = håller om ett redskap.
function shape(curl, z0) { const F = []; for (let i = 0; i < 4; i++) { const x = -0.031 + i * 0.0205, l = [0.036, 0.043, 0.041, 0.031][i], sp = (i - 1.5) * 0.0035, a = [x, 0.036 - Math.abs(i - 1.4) * 0.003, z0], t1 = 0.25 + curl * 0.75, t2 = t1 + 0.35 + curl * 0.75;
    const b = [x + sp, a[1] + l * Math.cos(t1), a[2] - l * Math.sin(t1)], c = [b[0] + sp * 0.6, b[1] + l * 0.78 * Math.cos(t2), b[2] - l * 0.78 * Math.sin(t2)]; F.push([a, b, 0.0112, 0.0103], [b, c, 0.0103, 0.0088]); }
  const th = [[0.026, -0.03, z0 - 0.002], [0.052, -0.002, z0 - 0.012 - curl * 0.006], [0.056 - curl * 0.012, 0.026, z0 - 0.022 - curl * 0.012]];
  return p => { let d = smin(cap(p, [-0.024, 0.026, z0], [-0.018, -0.034, z0 + 0.002], 0.0165, 0.0165), cap(p, [0.022, 0.028, z0], [0.014, -0.034, z0 + 0.002], 0.0165, 0.0165), 0.03); d = smin(d, cap(p, [0, 0.02, z0 + 0.002], [0, -0.04, z0 + 0.003], 0.017, 0.018), 0.02);
    let f = 9; for (let i = 0; i < 8; i += 2) f = Math.min(f, smin(cap(p, ...F[i]), cap(p, ...F[i + 1]), 0.006)); d = smin(d, f, 0.012); d = smin(d, smin(cap(p, th[0], th[1], 0.015, 0.0125), cap(p, th[1], th[2], 0.0125, 0.0098), 0.008), 0.016);
    const w = cap(p, [0, -0.045, z0 + 0.003], [0, -0.088, z0 + 0.012], 0.0215, 0.0225), cuff = Math.abs(p[1] + 0.083 + (p[2] - z0) * 0.2) < 0.011 ? cap(p, [0, -0.07, z0 + 0.008], [0, -0.1, z0 + 0.015], 0.0265, 0.027) : 9; d = smin(d, w, 0.018); d = Math.min(d, cuff); return smin(d, cap(p, [0, -0.108, z0 + 0.017], [0, -0.3, z0 + 0.13], 0.027, 0.041), 0.004); }; }
// Ytan plockas ut ur formen med "surface nets": en punkt i varje ruta som ytan går igenom.
function mesh(f, lo, hi, s) { const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), P = [], N = new Int32Array(nx * ny * nz).fill(-1), I = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f([lo[0] + i * s, lo[1] + j * s, lo[2] + k * s]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let c = 0, x = 0, y = 0, z = 0; for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, v = (e >> 1) & 1, a = [0, 0, 0], b = [0, 0, 0]; a[(ax + 1) % 3] = b[(ax + 1) % 3] = u; a[(ax + 2) % 3] = b[(ax + 2) % 3] = v; b[ax] = 1; const p = V[id(i + a[0], j + a[1], k + a[2])], q = V[id(i + b[0], j + b[1], k + b[2])]; if (p < 0 === q < 0) continue; const t = p / (p - q); c++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; }
    if (c) { N[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s); } }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = V[id(i, j, k)] < 0; for (let ax = 0; ax < 3; ax++) { const d = [0, 0, 0]; d[ax] = 1; if (v === V[id(i + d[0], j + d[1], k + d[2])] < 0) continue; const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1; const a = N[id(i, j, k)], b = N[id(i - u[0], j - u[1], k - u[2])], c = N[id(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])], e = N[id(i - w[0], j - w[1], k - w[2])]; if (a < 0 || b < 0 || c < 0 || e < 0) continue; if (v) I.push(a, b, c, a, c, e); else I.push(a, c, b, a, e, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const cache = {};
export function buildHand(kind, tone = '') {   // tone 'vet': blå gummihandske och vit rock

  const grip = kind === 'grip', z0 = grip ? 0.082 : 0.036; const key = kind + tone; if (!cache[key]) { const g = mesh(shape(grip ? 0.85 : 0.35, z0), [-0.075, -0.31, z0 - 0.085], [0.085, 0.13, z0 + 0.18], 0.0052), P = g.attributes.position, C = new Float32Array(P.count * 4), leather = new THREE.Color(tone ? '#4f8fc4' : '#7a4a2b'), dark = new THREE.Color(tone ? '#3f7aad' : '#53301b'), cream = new THREE.Color(tone ? '#eef2f4' : '#f3ead8'), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), yy = y + (z - z0) * 0.2; if (yy < -0.096) c.copy(cream); else if (yy < -0.07) c.copy(dark); else { c.copy(leather); const seam = Math.min(...[-0.021, 0, 0.0205].map(q => Math.abs(x - q))); if (y > -0.02 && y < 0.03 && z > z0 && seam < 0.0028) c.lerp(dark, 0.55); } const a = Math.max(0, Math.min(1, (y + 0.295) / 0.1)); C.set([c.r, c.g, c.b, a * a * (3 - 2 * a)], i * 4);   /* ärmen tonar bort, så att armen inte ser avhuggen ut */ }
    g.setAttribute('color', new THREE.BufferAttribute(C, 4)); cache[key] = g; }
  const m = new THREE.Mesh(cache[key], new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.62, emissive: tone ? '#4f7a9a' : '#7a5a40', emissiveIntensity: 0.07 })); m.castShadow = true; return m;
}

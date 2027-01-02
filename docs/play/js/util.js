// Små hjälpfunktioner: matematik, brus och slumptal med frö.
// Telefon och surfplatta styrs med fingrarna, datorn med tangenter. Instruktionerna i spelet väljs efter det här.
export const touch = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function h2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, o = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < o; i++) { s += a * noise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
export function segDist(px, pz, s) {
  const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l2 = dx * dx + dz * dz || 1e-6;
  const t = clamp(((px - s.x1) * dx + (pz - s.z1) * dz) / l2, 0, 1);
  const cx = s.x1 + dx * t, cz = s.z1 + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), cx, cz };
}
export const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
// Släpper fram webbläsaren en kort stund mitt i ett långt arbete, så att laddningsstapeln hinner ritas. p är hur långt laddningen har kommit, 0 till 1, och s hur många sekunder nästa steg brukar ta.
export const andas = (p, s = 1) => { if (typeof window !== 'undefined' && window.pwLadda) { window.pwDel = 1; window.pwLadda(p, s); } return new Promise(r => { let k = 0; const f = () => { if (!k) { k = 1; r(); } }; requestAnimationFrame(() => setTimeout(f)); setTimeout(f, 60); }); };
// Snön ligger i fjällen ovanför byn. Samma formel finns i markens material i world.js.
export const snowMask = (x, z, y) => { const r = Math.hypot(x, z) || 1; return Math.max(smooth(1430, 1560, -z), smooth(36, 58, y)) * smooth(0.55, 0.8, -z / r) * smooth(830, 980, r); };
// Den snö som alltid ligger kvar: på Fjället mitt i världen och högst upp i fjällen.
export const fastSno = (x, z, y) => (y < 86 ? 0 : x * x + z * z < 640000 ? smooth(91, 106, y) : z < -800 ? smooth(168, 200, y) : 0);

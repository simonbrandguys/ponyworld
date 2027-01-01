// Sadel, schabrak, gjord och täcke som följer hästens kropp. Formerna byggs en gång i kod och delas av alla hästar.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js?v=1798806116';

// Hästens mått runt bålen: avståndet från bålens mitt (y = 1,3) ut till pälsen. En rad per decimeter från z = −0,8 till 0,6, och ett tal var 15:e grad från ryggen till magen.
const RZ0 = -0.8, RAD = [[250, 246, 253, 262, 262, 248, 238, 242, 262, 296, 310, 300, 300], [305, 303, 305, 311, 299, 276, 266, 278, 322, 400, 420, 420, 400], [354, 351, 351, 352, 322, 299, 302, 325, 380, 440, 450, 440, 400], [375, 368, 371, 368, 331, 309, 308, 325, 381, 430, 440, 370, 316],
  [375, 365, 362, 347, 312, 287, 277, 287, 326, 380, 390, 330, 320], [370, 358, 343, 320, 290, 264, 252, 254, 276, 300, 290, 290, 309], [366, 355, 334, 313, 291, 269, 254, 252, 266, 280, 270, 270, 280], [362, 351, 329, 311, 296, 283, 276, 275, 286, 296, 299, 298, 300], [358, 347, 324, 306, 296, 288, 285, 292, 314, 338, 349, 354, 352],
  [362, 347, 320, 297, 283, 276, 277, 288, 321, 370, 390, 392, 388], [388, 361, 325, 293, 274, 262, 259, 272, 310, 372, 404, 410, 408], [433, 399, 351, 301, 271, 257, 251, 257, 290, 353, 401, 412, 417], [462, 429, 381, 322, 280, 262, 255, 267, 307, 371, 430, 401, 398], [517, 440, 377, 327, 287, 263, 261, 280, 330, 400, 440, 393, 373], [640, 463, 351, 309, 280, 257, 248, 262, 318, 400, 430, 389, 340]];
export function bodyR(z, th) { const a = Math.min(12, (Math.abs(th) * 12) / Math.PI), f = clamp((z - RZ0) / 0.1, 0, 13.999), i = Math.floor(f), j = Math.min(11, Math.floor(a)), u = f - i, v = a - j; return lerp(lerp(RAD[i][j], RAD[i + 1][j], u), lerp(RAD[i][j + 1], RAD[i + 1][j + 1], u), v) / 1000; }
const on = (z, th, off) => { const r = bodyR(z, th) + off; return [Math.sin(th) * r, 1.3 + Math.cos(th) * r, z]; };

function bag() { const P = [], C = [], I = []; return { P, C, I,
  // Ett rutnät av punkter. f(u, v) ger läget och c(u, v) hur ljus ytan är.
  grid(nu, nv, f, c = () => 1, flip = false) { const o = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv), k = c(i / nu, j / nv); P.push(p[0], p[1], p[2]); C.push(k, k, k); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (flip) I.push(a, d, b, b, d, e); else I.push(a, b, d, b, e, d); } },
  tube(pts, r, k = 1, seg = 6, closed = false) { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal'), g = new THREE.TubeGeometry(cv, Math.max(6, pts.length * 2), r, seg, closed), o = P.length / 3, q = g.attributes.position; for (let i = 0; i < q.count; i++) { P.push(q.getX(i), q.getY(i), q.getZ(i)); C.push(k, k, k); } for (const i of g.index.array) I.push(o + i); g.dispose(); },
  box(w, h, d, x, y, z, k = 1, rx = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); const o = P.length / 3, q = g.attributes.position; for (let i = 0; i < q.count; i++) { P.push(q.getX(i), q.getY(i), q.getZ(i)); C.push(k, k, k); } for (const i of g.index.array) I.push(o + i); g.dispose(); },
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; } }; }
const round = (e, k) => Math.sqrt(Math.max(0, 1 - clamp((e - k) / (1 - k), 0, 1) ** 2));   // 1 fram till k, sedan en kvartscirkel ner till 0

let T = null;
export function tackGeos() {
  if (T) return T; T = {};
  // Schabraket: rundade hörn, vadderade rutor och en ljusare kant.
  { const b = bag(), z0 = -0.4, z1 = 0.27, th = z => 1.8 * (0.86 + 0.14 * round(Math.abs((z - (z0 + z1) / 2) / ((z1 - z0) / 2)), 0.7)), quilt = (u, v) => { const a = Math.abs((((u * 9 + v * 13) % 1) + 1) % 1 - 0.5) * 2, c = Math.abs((((u * 9 - v * 13) % 1) + 1) % 1 - 0.5) * 2; return Math.min(1, 0.72 + 0.6 * Math.min(1 - a, 1 - c) + (Math.max(a, c) < 0.75 ? 0.16 : 0)); };
    b.grid(26, 44, (u, v) => { const z = lerp(z0, z1, u), t = (v * 2 - 1) * th(z); return on(z, t, 0.016 + 0.006 * Math.cos(t) ** 2); }, quilt);
    const edge = []; for (let i = 0; i <= 14; i++) edge.push([lerp(z0, z1, i / 14), 1]); for (let i = 1; i < 18; i++) edge.push([z1, 1 - (i / 18) * 2]); for (let i = 0; i <= 14; i++) edge.push([lerp(z1, z0, i / 14), -1]); for (let i = 1; i < 18; i++) edge.push([z0, -1 + (i / 18) * 2]);
    b.tube(edge.map(([z, s]) => on(z, s * th(z), 0.019)), 0.0075, 1.9, 6, true); T.pad = b.done(); }
  // Sadeln: en stoppad sits med framvalv och bakvalv, kåpor med knästöd, och små kåpor ovanpå.
  { const b = bag();
    const flap = (s, t0, t1, zf, zb, off, bulge, k) => { const f = d => (u, v) => { const t = lerp(t0, t1, v), r = 0.45 + 0.55 * round(v, 0.78), m = (zf(v) + zb(v)) / 2, h = ((zf(v) - zb(v)) / 2) * r, z = m + h * (u * 2 - 1), p = on(z, t, off + d + bulge * Math.exp(-(((u - 0.86) / 0.1) ** 2)) * smooth(0.05, 0.3, v) * smooth(1, 0.7, v)); return [p[0] * s, p[1], p[2]]; };
      b.grid(14, 14, f(0), (u, v) => k * (Math.min(u, 1 - u, 1 - v) < 0.05 ? 0.72 : 1), s < 0);
      const o = f(0), n = f(-0.014), rim = q => (q < 0.4 ? [0, q / 0.4] : q < 0.6 ? [(q - 0.4) / 0.2, 1] : [1, (1 - q) / 0.4]); b.grid(30, 1, (u, v) => (v ? n : o)(...rim(u)), () => k * 0.6, s > 0); };
    for (const s of [1, -1]) { flap(s, 0.42, 1.86, v => 0.12 + 0.12 * Math.sin(Math.min(1, v * 1.15) * 2.4), v => -0.17 + 0.05 * v, 0.036, 0.016, 0.92); flap(s, 0.36, 1.12, v => 0.12 + 0.01 * v, v => -0.2 + 0.07 * v, 0.05, 0, 1.02); }
    const hz = z => (z > -0.06 ? 1.742 + 0.07 * smooth(-0.04, 0.15, z) : 1.742 + 0.095 * smooth(-0.08, -0.3, z)), wz = z => lerp(0.1, 0.17, smooth(0.08, -0.24, z)) * (0.35 + 0.65 * round((z - 0.0) / 0.2, 0.4)) * (0.3 + 0.7 * round(-(z + 0.05) / 0.3, 0.55));
    b.grid(28, 18, (u, v) => { const z = lerp(-0.35, 0.2, u), ph = (v * 2 - 1) * Math.PI / 2, x = wz(z) * Math.sin(ph), cap = round(Math.abs(u * 2 - 1), 0.86), th = Math.atan2(x, 0.36), yb = 1.3 + Math.cos(th) * (bodyR(z, th) + 0.02), h = Math.max(0.03, hz(z) - yb); return [x, yb + h * cap * Math.max(0, Math.cos(ph)) ** 0.42, z]; }, (u, v) => (Math.abs(v - 0.5) > 0.42 ? 0.75 : 1.12)); T.saddle = b.done(); }
  // Stigläder och stigbyglar: nere när man rider, uppdragna när man har suttit av.
  { const iron = (b, x, y, z) => { b.tube([[x, y, z - 0.058], [x, y + 0.045, z - 0.06], [x, y + 0.1, z - 0.035], [x, y + 0.122, z], [x, y + 0.1, z + 0.035], [x, y + 0.045, z + 0.06], [x, y, z + 0.058]], 0.0075); b.box(0.045, 0.01, 0.124, x, y - 0.003, z, 0.8); };
    const d = bag(), dm = bag(), u = bag(), um = bag(); for (const s of [1, -1]) { d.box(0.007, 0.44, 0.026, s * 0.345, 1.27, 0.07, 0.8); iron(dm, s * 0.345, 0.935, 0.07); const p = on(0.05, 0.95, 0.062); u.box(0.012, 0.16, 0.03, s * (p[0] + 0.004), p[1] - 0.03, 0.05, 0.8); iron(um, s * (p[0] + 0.012), p[1] - 0.17, 0.05); }
    T.strapDown = d.done(); T.ironDown = dm.done(); T.strapUp = u.done(); T.ironUp = um.done(); }
  { const b = bag(); b.grid(3, 40, (u, v) => { const t = lerp(1.5, Math.PI * 2 - 1.5, v), z = lerp(0.1, 0.185, u), q = t > Math.PI ? t - Math.PI * 2 : t; return on(z, q, 0.014 + 0.004 * Math.sin(u * Math.PI)); }, u => (u < 0.1 || u > 0.9 ? 0.55 : 0.8)); T.girth = b.done(); }
  // Täcket: faller mjukt över ryggen, med kantband, en rem över bringan och en runt magen.
  { const b = bag(), z0 = -0.84, z1 = 0.5, tm = z => 1.98 + 0.1 * smooth(0.2, 0.5, z) - 0.12 * smooth(-0.6, -0.84, z), of = (z, t) => 0.034 + 0.03 * smooth(1.2, 2, Math.abs(t)) + 0.006 * Math.sin(z * 21 + t * 2) * smooth(0.9, 1.8, Math.abs(t));
    const Q = (z, t) => { const p = on(Math.min(z, 0.5), t, of(z, t)); if (Math.abs(t) > 1.4) { const q = on(z, Math.sign(t) * 1.4, of(z, 1.4)); p[0] = Math.sign(t) * Math.max(Math.abs(p[0]), Math.abs(q[0]) * 0.985); } return p; };
    b.grid(34, 46, (u, v) => { const z = lerp(z0, z1, u), t = (v * 2 - 1) * tm(z); return Q(z, t); }, (u, v) => 0.94 + 0.06 * Math.sin(u * 40));
    const e = []; for (let i = 0; i <= 18; i++) e.push([lerp(z0, z1, i / 18), 1]); for (let i = 1; i < 20; i++) e.push([z1, 1 - i / 10]); for (let i = 0; i <= 18; i++) e.push([lerp(z1, z0, i / 18), -1]); for (let i = 1; i < 20; i++) e.push([z0, -1 + i / 10]);
    b.tube(e.map(([z, s]) => Q(z, s * tm(z))), 0.011, 1.75, 6, true); T.rug = b.done();
    const g = bag(), a = Q(0.46, 1.75); g.grid(2, 20, (u, v) => { const k = (v * 2 - 1) * Math.PI / 2; return [Math.sin(k) * (Math.abs(a[0]) + 0.004), a[1] + (u - 0.5) * 0.045 - 0.03 * Math.cos(k), 0.46 + Math.cos(k) * 0.34]; }, () => 1.6);
    g.grid(2, 40, (u, v) => { const t = lerp(1.7, Math.PI * 2 - 1.7, v), z = lerp(-0.12, -0.075, u), q = t > Math.PI ? t - Math.PI * 2 : t; return on(z, q, 0.03); }, () => 1.6); T.rugStrap = g.done(); }
  return T;
}
// Vad hästen har på sig, som en siffra: varje del är en bit, så att det är litet att spara och skicka.
export const TK = { pad: 1, saddle: 2, bridle: 4, rug: 8, wraps: 16, girth: 32, ALL: 55 };

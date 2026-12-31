// Djurens kroppar och päls. Kropparna dras fram genom ringar längs en ryggrad, så att de får mjuka former i stället för klot och lådor.
// Pälsen är tunna skal utanpå kroppen där bara stråna ritas. Alla skal ligger i samma geometri, så ett djur kostar lika många ritningar som förut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = c => new THREE.Color(c);
const done = (pos, cl, idx, f) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); return hair(g, f); };
// Pälsens längd i meter, i varje punkt: ett tal eller en funktion av läget.
export const hair = (g, f = 0) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i)) : f; g.setAttribute('aF', new THREE.BufferAttribute(a, 1)); return g; };
// En kropp som dras fram genom ringar: [z, y, halv bredd, halv höjd]. col(z, vinkel 0 = upp, y) ger färgen i varje punkt.
export function loft(rings, seg, col, f = 0) {
  const pos = [], cl = [], idx = [], c = new THREE.Color();
  rings.forEach(([z, y, rx, ry, x = 0], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, px = Math.sin(a) * rx + x, py = y + Math.cos(a) * ry; pos.push(px, py, z); c.set(col(z, Math.abs(a > Math.PI ? Math.PI * 2 - a : a) / Math.PI, py, a)); cl.push(c.r, c.g, c.b); if (j && i) { const n = seg + 1, q = j * n + i; idx.push(q, q - n - 1, q - 1, q, q - n, q - n - 1); } } });
  for (const e of [0, rings.length - 1]) { const [z, y, , , x = 0] = rings[e], k = pos.length / 3, b = e * (seg + 1); pos.push(x, y, z); c.set(col(z, 0.5, y, 0)); cl.push(c.r, c.g, c.b); for (let i = 0; i < seg; i++) e ? idx.push(k, b + i, b + i + 1) : idx.push(k, b + i + 1, b + i); }
  return seam(done(pos, cl, idx, f), seg, rings.length);
}
// Skarven under kroppen får samma ljus på båda sidor.
function seam(g, seg, n) { const N = g.attributes.normal, w = seg + 1; for (let j = 0; j < n; j++) { const a = j * w, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } return g; }
// Samma sak längs en böjd linje: [x, y, z, bredd, tjocklek]. col(t 0 till 1, vinkel 0 = upp/bak) ger färgen.
export function spine(P, seg, col, f = 0, sub = 3) { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], p[1], p[2]))), n = (P.length - 1) * sub, pos = [], cl = [], idx = [], c = new THREE.Color(), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), q = new THREE.Vector3();
  for (let j = 0; j <= n; j++) { const t = j / n, k = Math.min(P.length - 2, Math.floor(t * (P.length - 1))), m = t * (P.length - 1) - k, e = m * m * (3 - 2 * m), rx = P[k][3] + (P[k + 1][3] - P[k][3]) * e, ry = P[k][4] + (P[k + 1][4] - P[k][4]) * e; cv.getPoint(t, q); cv.getTangent(t, T); S.set(1, 0, 0).addScaledVector(T, -T.x).normalize(); U.crossVectors(T, S).normalize();
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a) * rx, u = Math.cos(a) * ry; pos.push(q.x + S.x * s + U.x * u, q.y + S.y * s + U.y * u, q.z + S.z * s + U.z * u); c.set(col(t, Math.abs(a > Math.PI ? Math.PI * 2 - a : a) / Math.PI)); cl.push(c.r, c.g, c.b); if (j && i) { const w = seg + 1, z = j * w + i; idx.push(z, z - w - 1, z - 1, z, z - w, z - w - 1); } } }
  return seam(done(pos, cl, idx, f), seg, n + 1); }
export const tint = (g, col, f = 0) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = C(col); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (!g.index) g.setIndex([...Array(n).keys()]); return hair(g, f); };
export const ball = (col, x, y, z, sx, sy = sx, sz = sx, d = 8, f = 0) => { const g = new THREE.SphereGeometry(1, d, Math.max(5, d - 2)); g.scale(sx, sy, sz); g.translate(x, y, z); g.computeVertexNormals(); return tint(g, col, f); };
export const tube = (col, pts, r, n = 8, k = 5) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, k); return tint(g, col); };
export const cone = (col, x, y, z, r, h, rx = 0, rz = 0, n = 5) => { const g = new THREE.ConeGeometry(r, h, n); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return tint(g, col); };
export const eyes = (x, y, z, r = 0.022) => [-1, 1].flatMap(s => [ball('#120d0a', s * x, y, z, r, r, r, 7), ball('#ffffff', s * (x + r * 0.62), y + r * 0.42, z + r * 0.45, r * 0.24, r * 0.24, r * 0.24, 5)]);
export const join = l => mergeGeometries(l, false);
// Ett öra: skålat, med spets och ljusare insida.
export const ear = (x, y, z, l, w, rx, rz, c0, c1, f = 0) => { const pos = [], cl = [], idx = [], a = C(c0), b = C(c1), n = 6; for (const s of [0, 1]) { const o = pos.length / 3; for (let j = 0; j <= n; j++) { const t = j / n, h = Math.sin(Math.min(1, t * 1.12) * Math.PI * 0.94 + 0.12) * w * (1 - t * 0.35) + (j === n ? -w * 0.1 : 0); for (const u of [-1, 0, 1]) { pos.push(u * Math.max(0.001, h), t * l, (u ? 0.35 : -0.25) * h + (s ? 0.004 : 0) - t * t * l * 0.1); const c = s ? b : a; cl.push(c.r, c.g, c.b); } if (j) for (const i of [0, 1]) { const q = o + j * 3 + i; s ? idx.push(q, q - 3, q + 1, q + 1, q - 3, q - 2) : idx.push(q, q + 1, q - 3, q + 1, q - 2, q - 3); } } }
  const g = done(pos, cl, idx, f); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g; };
// Ett ben med fäste i origo: lår, has, skenben och klöv eller tass.
export const leg = (len, r0, r1, c0, c1, hoof, back = 0, f = 0) => join([loft([[0, 0, 0, 0], [0.001, 0, r0 * 0.8, r0 * 1.2], [len * 0.2, -back * 0.2, r0 * 0.78, r0 * 1.15], [len * 0.45, -back * 0.6, r1 * 1.3, r1 * 1.6], [len * 0.55, -back, r1 * 1.25, r1 * 1.6], [len * 0.62, -back * 0.85, r1, r1 * 1.1], [len * 0.88, -back * 0.1, r1 * 0.95, r1], [len * 0.93, 0, r1 * 1.25, r1 * 1.35]], 8, z => (z < len * 0.5 ? c0 : c1), (x, y, z) => f * Math.max(0, 1 - z / len * 1.5)), loft([[len * 0.93, 0, r1 * 1.25, r1 * 1.4], [len * 0.99, r1 * 0.5, r1 * 1.35, r1 * 1.75], [len, r1 * 0.5, r1 * 1.1, r1 * 1.4]], 8, () => hoof)].map(g => g.rotateX(Math.PI / 2)));

// Lägger pälsens skal utanpå. fr: strån per meter.
export function furry(g, layers, fr = 150) { const at = g.attributes, n = at.position.count, F = at.aF.array, ix = g.index.array, L = [...Array(layers).keys()].filter(l => !l || layers > 1), pos = [], nor = [], col = [], aF = [], aS = [], idx = [];
  for (const l of L) { const map = new Int32Array(n).fill(-1), add = i => { if (map[i] < 0) { map[i] = pos.length / 3; pos.push(at.position.getX(i), at.position.getY(i), at.position.getZ(i)); nor.push(at.normal.getX(i), at.normal.getY(i), at.normal.getZ(i)); col.push(at.color ? at.color.getX(i) : 1, at.color ? at.color.getY(i) : 1, at.color ? at.color.getZ(i) : 1); aF.push(F[i]); aS.push(l / Math.max(1, layers - 1), fr); } return map[i]; };
    for (let t = 0; t < ix.length; t += 3) if (!l || F[ix[t]] + F[ix[t + 1]] + F[ix[t + 2]] > 0.002) idx.push(add(ix[t]), add(ix[t + 1]), add(ix[t + 2])); }
  const o = new THREE.BufferGeometry(), S = (k, a, m) => o.setAttribute(k, new THREE.Float32BufferAttribute(a, m)); S('position', pos, 3); S('normal', nor, 3); S('color', col, 3); S('aF', aF, 1); S('aS', aS, 2); o.setIndex(idx); return o; }
export function furShader(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF; attribute vec2 aS; varying vec3 vPb; varying float vSl, vFl;')
    .replace('#include <project_vertex>', 'vPb = position * aS.y; if (aS.y > 60.0) vPb.z *= 0.32; vSl = aS.x; vFl = aF; transformed += normal * aF * aS.x; transformed.y -= aF * aS.x * aS.x * 0.35;\n#include <project_vertex>');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPb; varying float vSl, vFl; float fh(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
    .replace('#include <alphatest_fragment>', `{ vec3 fw = fwidth(vPb); float fm = max(fw.x, max(fw.y, fw.z)), shrt = smoothstep(0.05, 0.035, vFl), lv = clamp(ceil(log2(max(fm, 1e-4) / 0.8)), 0.0, 3.0), sc = exp2(-lv), far = smoothstep(2.6, 4.5, fm); vec3 pb = vPb * sc;   // långt bort blir stråna till större tofsar, så att pälsen syns och inte flimrar
  if (vSl > 0.001) { vec3 c = floor(pb); float h = fh(c), r = length(fract(pb) - 0.5 - (vec3(h, fract(h * 7.3), fract(h * 17.9)) - 0.5) * 0.85); if (far < 0.5 ? (h < vSl * 0.8 || r > 0.66 * (1.0 - vSl * 0.8)) : (vSl > 0.45)) discard; }
  float sh = smoothstep(0.0, 0.004, vFl); diffuseColor.rgb *= mix(1.0, mix(mix(0.58, 0.8, shrt) + mix(0.66, 0.3, shrt) * vSl, 0.94, far), sh); }
#include <alphatest_fragment>`); }
let FM = null;
export const furMat = () => { if (!FM) { FM = new THREE.MeshLambertMaterial({ vertexColors: true }); FM.onBeforeCompile = furShader; FM.customProgramCacheKey = () => 'pals'; } return FM; };

// ---------- Rådjur, hare och räv ----------
const mixc = (a, b, t) => '#' + C(a).lerp(C(b), Math.max(0, Math.min(1, t))).getHexString();
export const WILD = {
  deer: buck => ({ legs: [[0.085, 0.26, 0], [-0.085, 0.26, 0], [0.085, -0.3, 0.05], [-0.085, -0.3, 0.05]], hip: 0.74, body: join([
    loft([[-0.5, 0.86, 0.03, 0.05], [-0.46, 0.85, 0.1, 0.13], [-0.36, 0.84, 0.145, 0.185], [-0.15, 0.81, 0.155, 0.18], [0.08, 0.8, 0.15, 0.185], [0.26, 0.83, 0.135, 0.19], [0.38, 0.88, 0.1, 0.15], [0.43, 0.9, 0.05, 0.08]], 14, (z, a) => (z < -0.44 ? '#f3ede0' : mixc('#8c6140', '#d3b48c', (a - 0.62) * 4)), 0.02),
    spine([[0, 0.86, 0.3, 0.1, 0.15], [0, 0.99, 0.41, 0.062, 0.09], [0, 1.13, 0.5, 0.047, 0.062], [0, 1.23, 0.57, 0.046, 0.056]], 10, (t, a) => mixc('#8c6140', '#c39a6c', (a > 0.5 ? 0 : 1) * 0.6 * t), 0.018),
    ...[loft([[0.44, 1.38, 0.03, 0.04], [0.48, 1.4, 0.062, 0.072], [0.56, 1.41, 0.066, 0.07], [0.64, 1.385, 0.048, 0.052], [0.73, 1.35, 0.034, 0.037], [0.775, 1.335, 0.029, 0.031], [0.79, 1.33, 0.016, 0.018]], 10, (z, a) => (z > 0.765 ? '#1d1613' : z > 0.7 ? (a > 0.5 ? '#efe6d6' : '#5c3d26') : mixc('#85593a', '#d8bd98', (a - 0.6) * 4)), (x, y, z) => (z < 0.66 ? 0.008 : 0)),
    ...eyes(0.055, 1.42, 0.595, 0.0165), ...[-1, 1].map(s => ear(s * 0.045, 1.44, 0.49, 0.155, 0.042, -0.35, -s * 0.75, '#7d4e2b', '#b0906f')),
    ...(buck ? [-1, 1].flatMap(s => [tube('#6d5338', [[s * 0.03, 1.46, 0.53], [s * 0.05, 1.56, 0.52], [s * 0.075, 1.66, 0.55]], 0.0085, 6), tube('#8a6c4a', [[s * 0.05, 1.57, 0.525], [s * 0.05, 1.63, 0.6]], 0.006, 3), tube('#8a6c4a', [[s * 0.07, 1.63, 0.54], [s * 0.085, 1.69, 0.49]], 0.006, 3)]) : [])].map(g => g.translate(0, -0.13, 0.05)),
    ball('#f6f1e6', 0, 0.88, -0.5, 0.06, 0.09, 0.035, 9, 0.03)]),
    leg: b => leg(0.74, b ? 0.075 : 0.055, 0.0175, '#8c6140', '#a8784a', '#1b1613', b ? 0.05 : 0, 0.014) }),
  hare: () => ({ legs: [[0.045, 0.1, 0], [-0.045, 0.1, 0], [0.06, -0.09, 0.03], [-0.06, -0.09, 0.03]], hip: 0.17, body: join([
    loft([[-0.19, 0.19, 0.02, 0.03], [-0.165, 0.19, 0.065, 0.08], [-0.09, 0.2, 0.09, 0.105], [0.0, 0.195, 0.08, 0.09], [0.09, 0.2, 0.062, 0.078], [0.14, 0.22, 0.04, 0.05]], 12, (z, a) => mixc('#8d7454', '#e4d8c2', (a - 0.66) * 4), 0.017),
    loft([[0.08, 0.275, 0.03, 0.04], [0.12, 0.295, 0.05, 0.055], [0.17, 0.3, 0.05, 0.05], [0.215, 0.285, 0.036, 0.038], [0.245, 0.275, 0.02, 0.022]], 10, (z, a) => mixc('#94795a', '#e9ddc8', (a - 0.6) * 3), 0.01),
    ...eyes(0.043, 0.312, 0.178, 0.011), ball('#3a2a24', 0, 0.283, 0.25, 0.008, 0.006, 0.006, 6), ...[-1, 1].map(s => ear(s * 0.022, 0.335, 0.125, 0.15, 0.032, -0.3, -s * 0.2, '#7f6748', '#b8937c')), ball('#f6f1e6', 0, 0.225, -0.2, 0.034, 0.034, 0.034, 9, 0.022)]),
    leg: b => leg(0.17, b ? 0.042 : 0.022, 0.013, '#8d7454', '#cdbb9d', '#e4d8c2', b ? 0.03 : 0, 0.008) }),
  fox: () => ({ legs: [[0.06, 0.19, 0], [-0.06, 0.19, 0], [0.06, -0.19, 0.03], [-0.06, -0.19, 0.03]], hip: 0.31, body: join([
    loft([[-0.31, 0.37, 0.03, 0.04], [-0.27, 0.37, 0.075, 0.085], [-0.14, 0.36, 0.09, 0.1], [0.04, 0.35, 0.088, 0.1], [0.18, 0.37, 0.085, 0.105], [0.28, 0.4, 0.065, 0.085], [0.33, 0.42, 0.03, 0.05]], 12, (z, a) => mixc('#b5592a', '#f2e8da', (a - (z > 0.1 ? 0.58 : 0.7)) * 5), 0.024),
    spine([[0, 0.41, 0.24, 0.07, 0.085], [0, 0.48, 0.32, 0.055, 0.06], [0, 0.525, 0.37, 0.05, 0.055]], 10, (t, a) => mixc('#f2e8da', '#b5592a', (a - 0.35) * 5), 0.022),
    loft([[0.32, 0.53, 0.04, 0.045], [0.36, 0.545, 0.068, 0.062], [0.42, 0.54, 0.058, 0.052], [0.47, 0.52, 0.034, 0.032], [0.53, 0.505, 0.02, 0.02], [0.565, 0.5, 0.013, 0.013]], 10, (z, a) => (z > 0.55 ? '#17120f' : mixc('#ba5d2c', '#f5ede0', (a - 0.52) * 6)), (x, y, z) => (z < 0.46 ? 0.012 : 0)),
    ...eyes(0.037, 0.553, 0.45, 0.0095), ball('#15100e', 0, 0.503, 0.567, 0.012, 0.01, 0.01, 7), ...[-1, 1].map(s => ear(s * 0.04, 0.585, 0.365, 0.085, 0.032, -0.1, -s * 0.28, '#241a15', '#bda68c')),
    spine([[0, 0.38, -0.28, 0.025, 0.025], [0, 0.35, -0.4, 0.05, 0.05], [0, 0.3, -0.56, 0.064, 0.064], [0, 0.28, -0.7, 0.045, 0.045], [0, 0.29, -0.78, 0.008, 0.008]], 10, t => (t > 0.8 ? '#f6f0e6' : '#b05628'), 0.04)]),
    leg: b => leg(0.31, b ? 0.055 : 0.038, 0.0155, '#a94f25', '#2a1d17', '#1c1411', b ? 0.03 : 0, 0.012) }) };
const WG = {};
export function wildGeo(kind, buck, layers) { const k = kind + buck + layers; if (!WG[k]) { const s = WILD[kind](buck), fr = { deer: 120, hare: 190, fox: 130 }[kind]; WG[k] = { legs: s.legs, hip: s.hip, body: furry(s.body, layers, fr), f: furry(s.leg(false), layers, fr), b: furry(s.leg(true), layers, fr) }; } return WG[k]; }

// ---------- Fåglar ----------
const BG = {};
// c: rygg, buk, huvud, vinge, vingspets, näbb, stjärt. duck: längre hals och platt näbb.
export function birdGeo(id, c, duck) { return BG[id] ||= (() => { const n = duck ? [[0.118, 0.15, 0.008, 0.01], [0.13, 0.155, 0.024, 0.026], [0.155, 0.16, 0.031, 0.031], [0.18, 0.16, 0.022, 0.022], [0.195, 0.155, 0.01, 0.01]] : [[0.05, 0.03, 0.035, 0.035], [0.08, 0.046, 0.036, 0.036], [0.11, 0.055, 0.032, 0.032], [0.135, 0.052, 0.014, 0.016]];
  return join([loft([[-0.14, 0.02, 0.008, 0.01], [-0.115, 0.012, 0.03, 0.03], [-0.05, 0.0, 0.055, 0.052], [0.02, 0.0, 0.058, 0.058], [0.075, 0.012, 0.045, 0.048], [0.11, 0.032, 0.022, 0.026], [0.128, 0.04, 0.004, 0.005]].map(r => (duck ? r.map(v => v * 1.35) : r)), 12, (z, a) => (a > 0.55 ? c.buk : c.rygg)), ...(duck ? [spine([[0, 0.02, 0.1, 0.045, 0.05], [0, 0.075, 0.145, 0.028, 0.03], [0, 0.125, 0.15, 0.024, 0.026], [0, 0.155, 0.155, 0.03, 0.03]], 10, t => (t < 0.3 ? c.brost || c.buk : t < 0.45 ? '#f0ece2' : c.huvud))] : []), loft(n, 10, () => c.huvud), ...(duck ? [loft([[0.185, 0.155, 0.014, 0.01], [0.235, 0.147, 0.017, 0.005], [0.245, 0.146, 0.01, 0.003]], 7, () => c.nabb)] : [cone(c.nabb, 0, 0.049, 0.155, 0.009, 0.04, Math.PI / 2)]),
    ...eyes(duck ? 0.023 : 0.027, duck ? 0.163 : 0.06, duck ? 0.168 : 0.112, 0.0055),
    // stjärt av tre pennor och hopfällda vingar längs sidorna
    ...[-1, 0, 1].map(s => { const g = new THREE.BoxGeometry(0.024, 0.004, c.lang || 0.1, 1, 1, 1); g.translate(s * 0.012, 0, -(c.lang || 0.1) / 2); g.rotateY(-s * 0.14); g.translate(0, duck ? 0.03 : 0.02, duck ? -0.16 : -0.12); return tint(g, c.stjart); })]); })(); }
export const foldedWing = (id, c, duck) => BG['v' + id] ||= join([-1, 1].map(s => { const k = duck ? 1.35 : 1, g = loft([[-0.15 * k, 0.012, 0.004, 0.006], [-0.09 * k, 0.012, 0.008, 0.022], [-0.02 * k, 0.012, 0.01, 0.035], [0.045 * k, 0.012, 0.008, 0.028], [0.07 * k, 0.012, 0.003, 0.01]], 8, z => (z < -0.08 * k ? c.spets : c.vinge)); g.rotateZ(s * 0.35); g.translate(s * 0.052 * k, 0.006, 0); return g; }));
// En utfälld vinge längs +x eller -x: rundad framkant och pennor i bakkanten.
export function wingGeo(id, c, s, big) { return BG['w' + id + s] ||= (() => { const pos = [], cl = [], idx = [], L = big ? 0.5 : 0.25, a = C(c.vinge), b = C(c.spets), n = 14; for (let i = 0; i <= n; i++) { const t = i / n, x = s * L * t, lead = 0.055 * Math.sin(Math.min(1, t * 1.6 + 0.35) * Math.PI * 0.6) - t * t * 0.05, w = (0.13 - 0.05 * t) * (i % 2 ? 1 : 0.86) * (t > 0.92 ? 0.45 : 1); for (const [q, y] of [[0, 0], [0.45, 0.012], [1, 0]]) { pos.push(x, y + 0.03 * Math.sin(t * Math.PI) * (big ? 1.4 : 1), lead - w * q); const m = Math.max(q > 0.6 ? 0.8 : 0, t > 0.72 ? 1 : 0); cl.push(a.r + (b.r - a.r) * m, a.g + (b.g - a.g) * m, a.b + (b.b - a.b) * m); } if (i) for (const q of [0, 1]) { const k = i * 3 + q; idx.push(k, k - 3, k + 1, k + 1, k - 3, k - 2); } } return done(pos, cl, idx, 0); })(); }

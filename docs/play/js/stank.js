// Det som yr upp från hovar och fötter: damm, jordkokor, sand, snö, vattenstänk och avslitna grässtrån.
// Vad och hur mycket beror på marken, farten och hur tungt det är som landar. Allt ritas som punkter i ett enda anrop.
import * as THREE from 'three';
import { heightAt } from './world.js?v=1798900611';
import { NIGHT } from './build.js?v=1798900611';

const SOFT = 0, BIT = 1, STRA = 2, DROP = 3;
export function buildStank(scene, lite) {
  const N = lite ? 190 : 760, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), dat = new Float32Array(N * 3), P = Array.from({ length: N }, () => ({ k: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, l: 0, m: 1, s: 0, g: 0, r: 0, w: 0, c: [1, 1, 1], a: 1, f: 0 }));
  const geo = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['aC', col, 4], ['aD', dat, 3]]) geo.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
  const U = { uK: { value: 520 }, uL: { value: 1 }, uF: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'uniform float uK; attribute vec4 aC; attribute vec3 aD; varying vec4 vC; varying vec2 vD; void main(){ vC = aC; vD = aD.yz; vec4 m = modelViewMatrix * vec4(position, 1.0); float d = max(0.3, -m.z); gl_PointSize = min(260.0, aD.x * uK / d); if (aD.y < 0.5) vC.a *= smoothstep(0.6, 2.6, d); gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uL; varying vec4 vC; varying vec2 vD; void main(){ vec2 q = gl_PointCoord - 0.5; float c = cos(vD.y), s = sin(vD.y); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); float a = vC.a, l = 1.0;
 if (vD.x < 0.5) { float an = atan(q.y, q.x), d = length(q) * (1.0 + 0.13 * sin(an * 3.0 + vD.y) + 0.08 * sin(an * 5.0 - vD.y * 2.0)); a *= smoothstep(0.47, 0.05, d); l = 0.92 - gl_PointCoord.y * 0.22; }
 else if (vD.x < 1.5) { float an = atan(q.y, q.x), d = length(q) * (1.0 + 0.22 * sin(an * 2.0 + 1.0) + 0.12 * cos(an * 5.0)); if (d > 0.42) discard; l = 1.15 - gl_PointCoord.y * 0.75; }
 else if (vD.x < 2.5) { if (abs(q.x + q.y * q.y * 0.5) > 0.07 * (1.0 - abs(q.y) * 1.6)) discard; l = 0.8 + q.y; }
 else { float d = length(q * vec2(1.25, 1.0)); if (d > 0.45) discard; l = 1.0 + 0.5 * smoothstep(0.2, 0.0, length(q + vec2(0.1, 0.14))); a *= 0.55 + 0.45 * smoothstep(0.2, 0.44, d); }
 gl_FragColor = vec4(vC.rgb * l * uL, a);
#include <colorspace_fragment>
}` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false; scene.add(pts);
  let i0 = 0, liveN = 0; const rnd = (a, b) => a + Math.random() * (b - a), J = (c, v) => { const k = 1 + rnd(-v, v); return [c[0] * k, c[1] * k, c[2] * k]; };
  const put = (k, x, y, z, vx, vy, vz, l, s, c, a, g, f = 0) => { const p = P[i0++ % N]; p.k = k; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.m = l; p.s = s; p.c = c; p.a = a; p.g = g; p.r = rnd(0, 6.28); p.w = k === SOFT ? rnd(-0.5, 0.5) : rnd(-9, 9); p.f = f; liveN = 1; };
  return { mat, uK: U.uK,
    // x, y, z: där det landar. dx, dz: färdriktningen. v: farten i m/s. s: tyngd (häst 1, människa 0.3, får 0.35). k: hur många partiklar som är rimligt på det här avståndet.
    slag(x, y, z, dx, dz, v, s, yta, ton, k = 1, wet = 0) {
      const f = Math.min(1, v / 11), q = lite ? 0.45 : 1, n = m => { const e = m * q * k, r = Math.floor(e); return r + (Math.random() < e - r ? 1 : 0); }, sd = () => rnd(-0.09, 0.09) * (0.5 + s), back = rnd(0.2, 0.5) * v * 0.35;
      // kast: bakåt och uppåt från hoven, mer ju fortare det går
      const kast = (u, sp, up) => [-dx * back * u + rnd(-sp, sp), rnd(0.35, 1) * up, -dz * back * u + rnd(-sp, sp)];
      if (yta === 'water') { const S0 = 0.4 + s * 0.6; for (let i = n(5 + 16 * f * S0); i > 0; i--) { const a = rnd(0, 6.28), r = rnd(0.4, 1.5 + 2.2 * f) * S0; put(DROP, x + Math.cos(a) * 0.1, y + 0.03, z + Math.sin(a) * 0.1, Math.cos(a) * r + dx * v * 0.22, rnd(1.2, 2.2 + 3.2 * f) * S0, Math.sin(a) * r + dz * v * 0.22, 1.2, rnd(0.02, 0.055) * (0.7 + 0.3 * s), [0.82, 0.92, 0.97], 0.85, 9.8); }
        for (let i = n(1 + 2.5 * f * s); i > 0; i--) put(SOFT, x + sd(), y + 0.1, z + sd(), rnd(-0.5, 0.5), rnd(0.5, 1.2) * (0.5 + f), rnd(-0.5, 0.5), 0.55, rnd(0.25, 0.5) * (0.4 + s * 0.6), [0.88, 0.94, 0.97], 0.34, 1.5, 1.5); return; }
      if (yta === 'snow') { for (let i = n((2.5 + 13 * f) * (0.4 + s)); i > 0; i--) { const [a, b, c] = kast(0.7, 0.55, 1 + 1.7 * f); put(SOFT, x + sd(), y + 0.07, z + sd(), a, b, c, rnd(0.6, 1.15), rnd(0.13, 0.34) * (0.5 + s * 0.6), [0.76, 0.85, 1], 0.34, 0.5, 1.5); }
        for (let i = n((4 + 26 * f) * (0.3 + s)); i > 0; i--) { const [a, b, c] = kast(1, 0.95, 1.5 + 2.9 * f); put(BIT, x + sd(), y + 0.04, z + sd(), a, b, c, 1.3, rnd(0.025, 0.08), [0.86, 0.92, 1], 0.95, 9); } return; }
      if (yta === 'rock') { if (f > 0.25) for (let i = n(1.5); i > 0; i--) { const [a, b, c] = kast(0.8, 0.6, 1); put(BIT, x + sd(), y + 0.03, z + sd(), a, b, c, 0.7, rnd(0.012, 0.026), J(ton, 0.2), 1, 9); } if (!wet) for (let i = n(0.8 * f); i > 0; i--) put(SOFT, x, y + 0.06, z, rnd(-0.2, 0.2), 0.3, rnd(-0.2, 0.2), 0.7, 0.2, ton, 0.16, -0.2, 1.4); return; }
      if (yta === 'grass') { if (f < 0.2 && s < 0.9) return; for (let i = n((0.4 + 5 * f) * s); i > 0; i--) { const [a, b, c] = kast(0.9, 0.7, 1.3 + 2 * f); put(STRA, x + sd(), y + 0.1, z + sd(), a, b, c, rnd(0.8, 1.4), rnd(0.07, 0.14), J([0.33, 0.5, 0.14], 0.25), 1, 4.2, 0.9); }
        if (f > 0.45) for (let i = n(5 * f * s); i > 0; i--) { const [a, b, c] = kast(1.1, 0.6, 1.5 + 2.4 * f); put(BIT, x + sd(), y + 0.05, z + sd(), a, b, c, 1.4, rnd(0.02, 0.055), J([0.24, 0.17, 0.10], 0.25), 1, 9); } return; }
      // Jord, grus och sand: ett moln som växer och driver, och korn som kastas bakåt. I regn blir det kokor i stället för damm.
      const sand = yta === 'sand', dm = 1 - 0.95 * Math.min(1, wet);
      for (let i = n((0.8 + (sand ? 7 : 8) * f) * (0.35 + s) * dm); i > 0; i--) { const [a, b, c] = kast(0.55, 0.3, 0.45 + 0.6 * f); put(SOFT, x + sd(), y + 0.07, z + sd(), a, b, c, rnd(0.9, 2.3) * (0.7 + 0.5 * f), rnd(0.1, 0.34) * (0.4 + s * 0.7) * (0.6 + 0.7 * f), J(ton, 0.07), 0.13 + 0.1 * f, -0.12, 1.4); }
      for (let i = n((1 + (sand ? 24 : 13) * f) * (0.25 + s)); i > 0; i--) { const [a, b, c] = kast(1.1, 0.55, 0.9 + 2.5 * f); put(BIT, x + sd(), y + 0.03, z + sd(), a, b, c, 1.4, sand ? rnd(0.018, 0.045) : rnd(0.025, 0.045 + 0.055 * f * s * (1 + wet)), J(ton.map(q2 => q2 * (sand ? 0.95 : 0.6) * (1 - 0.35 * Math.min(1, wet))), 0.2), 1, 9); }
    },
    // Snö som vinden lyfter från en driva.
    yr(x, y, z, vx, vz) { put(SOFT, x, y, z, vx * rnd(0.7, 1.3), rnd(0.05, 0.5), vz * rnd(0.7, 1.3), rnd(1.2, 2.4), rnd(0.2, 0.5), [0.8, 0.88, 1], 0.2, 0.15, 0.1); },
    update(dt, px, light) {
      if (!liveN) { pts.visible = false; return; } pts.visible = true; liveN = 0; U.uK.value = px; U.uL.value = light * (1 - 0.8 * NIGHT.value);
      for (let i = 0; i < N; i++) { const p = P[i]; if (p.l <= 0) { if (pos[i * 3 + 1] > -900) { pos[i * 3 + 1] = -999; dat[i * 3] = 0; } continue; } p.l -= dt; liveN++;
        const dr = Math.max(0, 1 - p.f * dt); p.vx *= dr; p.vz *= dr; if (p.f) p.vy *= dr; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt;
        if (p.k !== SOFT && p.vy < 0 && !(p.gy > -900)) p.gy = heightAt(p.x, p.z, p.y + 0.5); if (p.k === SOFT || p.vy >= 0) p.gy = -999;
        if (p.gy > -900 && p.y < p.gy + 0.012) { if (p.k === DROP) p.l = 0; else { p.y = p.gy + 0.012; p.vx = p.vz = p.w = 0; p.vy = 0; p.g = 0; p.l = Math.min(p.l, 0.5); } }
        const t = 1 - p.l / p.m, a = p.k === SOFT ? p.a * Math.min(1, t * 9) * (1 - t) * (1 - t * 0.4) : p.a * Math.min(1, p.l * 4);
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = Math.max(0, a); dat[i * 3] = p.k === SOFT ? p.s * (0.6 + 2.3 * Math.sqrt(t)) : p.s; dat[i * 3 + 1] = p.k; dat[i * 3 + 2] = p.r; }
      geo.attributes.position.needsUpdate = geo.attributes.aC.needsUpdate = geo.attributes.aD.needsUpdate = true;
    } };
}

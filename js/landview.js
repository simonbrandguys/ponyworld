// Det som syns av de nya platserna: vattenytor, vattenfallet, broar, spänger, döda träd, fyren, röken, ångan och de konstiga stenarna.
// Formen på marken och reglerna finns i land.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kit, mats, NIGHT } from './build.js';
import { addSten } from './stenar.js';
import { buildNatur } from './natur.js';
import { lerp, smooth, rng, noise, clamp } from './util.js';
import { FLOWS, TARN, FALL, POOL, MYR, VOLC, CRATER, LIGHT, SPRINGS, DECKS, deckY, SPANG, TIDE, mynY, tideTick, flowAt, HANG, inMyr, MEREN } from './land.js';

export const TIDEPOSTS = [{ x: 78, z: 1512 }, { x: -238, z: 1618 }];
export const DEADTREES = (() => { const R = rng(3131), out = []; for (let i = 0; i < 900 && out.length < 60; i++) { const a = R() * 6.283, r = 18 + Math.sqrt(R()) * 165, x = MYR.x + Math.cos(a) * r, z = MYR.z + Math.sin(a) * r, s = 0.8 + R() * 0.8, rot = R() * 6; let near = 1e9; for (const p of SPANG) for (let k = 0; k < p.length - 1; k++) for (let t = 0; t <= 1; t += 0.05) near = Math.min(near, Math.hypot(lerp(p[k][0], p[k + 1][0], t) - x, lerp(p[k][1], p[k + 1][1], t) - z)); const f = flowAt(x, z); if (near < 5 || (f && f.d < 30) || out.some(o => Math.hypot(o.x - x, o.z - z) < 9)) continue; out.push({ x, z, s, rot }); } return out; })();
export const METEORS = Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.4, r = i ? 53 + (i % 3) * 9 : 51; return { x: CRATER.x + Math.cos(a) * r, z: CRATER.z + Math.sin(a) * r, s: i ? 1 + (i % 3) * 0.5 : 3.1 }; });

export function buildLand(scene, W) {
  const { waterMaterial, MIRRORS, terrainAt, lite, addCollider, WU } = W, BM = mats(), R = rng(6161), T = { value: 0 }, add = (g, m, p = scene) => { const o = new THREE.Mesh(g, m); o.userData.keep = true; p.add(o); return o; };
  // Landmärken ska synas på långt håll även på telefon, så de undantas från gallringen i main.js.
  const keep = o => o.traverse(q => { q.userData.keep = true; });
  let poolSten = null; const flodSten = [];
  // ---------- Vatten ----------
  const pond = (x, z, r, y, step, tint) => { const n = Math.max(8, Math.ceil(r * 2 / step)), g = new THREE.PlaneGeometry(r * 2, r * 2, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, d = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), q = Math.hypot(px, pz); d[i] = q > r ? -1 : y - terrainAt(x + px, z + pz); }
    g.setAttribute('aDepth', new THREE.BufferAttribute(d, 1)); const m = add(g, waterMaterial(0)); m.position.set(x, y, z); if (tint) m.material.uniforms.uTint.value.set(...tint); MIRRORS.push({ x, z, r, y, mat: m.material, mesh: m }); return m; };
  pond(TARN.x, TARN.z, TARN.r + 5, TARN.y, 3.2); { const pm0 = pond(POOL.x, POOL.z, POOL.r + 3, POOL.y, 1.6).material.uniforms; pm0.uFo.value.set(FALL.x, FALL.z + 12.6, 3.4, 1); poolSten = pm0.uStn.value; } pond(CRATER.x, CRATER.z, CRATER.lake + 6, CRATER.y, 3);
  pond(MYR.x, MYR.z, 184, MYR.y, lite ? 6 : 4, [0.1, 0.075, 0.035, 0.75]); for (const s of SPRINGS) pond(s.x, s.z, s.r + 1, s.y, 1.2, [0.16, 0.5, 0.5, 0.7]); for (const p of MEREN) pond(p.x, p.z, p.r + 3, p.y, 1.8);
  // Utloppet från fjällsjön fram till fallets kant
  { const g = new THREE.PlaneGeometry(7.4, 24, 6, 6); g.rotateX(-Math.PI / 2); g.setAttribute('aDepth', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.7), 1)); add(g, waterMaterial(0)).position.set(FALL.x, TARN.y + 0.01, FALL.z - 11.5); }
  const mynning = []; let mynL = 9;
  // Floden i bitar, så att bara det som syns ritas. Sju punkter tvärs över ger en mjuk strandkant.
  const X = [-1, -0.72, -0.38, 0, 0.38, 0.72, 1];
  for (const F of FLOWS) { const s0 = [0]; for (let i = 1; i < F.length; i++) s0[i] = s0[i - 1] + Math.hypot(F[i].x - F[i - 1].x, F[i].z - F[i - 1].z); for (let a = 0; a < F.length - 1; a += 40) { const L = F.slice(a, a + 41), pos = [], dep = [], idx = [], fl = [];
    L.forEach((p, i) => { for (const u of X) { const w = u * (p.hw + 2.2), x = p.x - p.dz * w, z = p.z + p.dx * w; pos.push(x, p.y, z); dep.push(p.y - terrainAt(x, z)); fl.push(s0[a + i], w, p.dx, p.dz); } if (i) for (let k = 0; k < 6; k++) { const q = i * 7 + k; idx.push(q - 7, q - 6, q, q - 6, q + 1, q); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeBoundingSphere();
    g.setAttribute('aFl', new THREE.Float32BufferAttribute(fl, 4)); const m = waterMaterial(0, 0, true); m.side = THREE.DoubleSide; const o = add(g, m); if (L[L.length - 1].myn > 0) mynning.push({ L, g, T: dep.map((d, i) => pos[i * 3 + 1] - d) }); flodSten.push({ L, u: m.uniforms.uStn.value }); } }
  // ---------- Vattenfallet ----------
  const fallMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: T, uFog: WU.uFog, uL: { value: 1 }, uTunn: { value: 0 } }, vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uT, uL, uTunn; uniform vec3 uFog; varying vec2 vU; varying float vD; float h(vec2 p){ p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float y = 1.0 - vU.y, fall = y * 5.0 + y * y * 3.0, s1 = n(vec2(vU.x * 16.0 + 0.6 * sin(y * 5.0), fall - uT * 2.5)), s2 = n(vec2(vU.x * 46.0, fall * 1.7 - uT * 4.0)), s3 = n(vec2(vU.x * 9.0, fall * 0.6 - uT * 1.5)), s = s1 * 0.45 + s2 * 0.3 + s3 * 0.25;
 float kant = 0.05 + 0.07 * n(vec2(y * 9.0 - uT * 1.4, 3.0)) + 0.05 * n(vec2(y * 26.0 - uT * 3.0, 7.0)), e = smoothstep(0.0, 0.07, vU.x - kant) * smoothstep(0.0, 0.07, 1.0 - vU.x - kant);
 // Klart och grönblått där vattnet är slätt, vitt där det slits sönder. Nere kokar det.
 float vit = smoothstep(0.32, 0.66, s + 0.17 * smoothstep(0.35, 1.0, y) - 0.12 * smoothstep(0.12, 0.0, y));
 vec3 c = mix(vec3(0.13, 0.33, 0.38), vec3(0.34, 0.58, 0.64), s2); c = mix(c, vec3(0.80, 0.90, 0.94), vit); c = mix(c, vec3(0.60, 0.77, 0.83), vit * smoothstep(0.55, 0.25, s2) * 0.75); c = mix(c, vec3(0.97), smoothstep(0.55, 0.85, s2 * 0.6 + s1 * 0.5) * vit); c *= uL; c = mix(c, uFog, smoothstep(300.0, 1400.0, vD) * 0.7); c *= 1.0 - 0.12 * uTunn; gl_FragColor = vec4(c, e * (0.72 + 0.28 * vit) * smoothstep(1.0, 0.97, y) * mix(1.0, smoothstep(0.0, 0.1, y) * (0.12 + 0.75 * smoothstep(0.38, 0.66, n(vec2(vU.x * 5.0 + sin(y * 9.0), y * 14.0 - uT * 2.2)) * 0.6 + s1 * 0.4)), uTunn));
#include <farg_fragment>
#include <colorspace_fragment>
}` });
  let tunnMat = null;
  { const n = 20, g = new THREE.PlaneGeometry(1, 1, 8, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), t = 0.5 - p.getY(i), w = lerp(6.4, 8.6, t); p.setXYZ(i, FALL.x + u * w, lerp(FALL.top + 0.06, FALL.bot - 0.3, t), FALL.z - 0.4 + 13.4 * Math.pow(t, 0.55) + Math.cos(u * 3.1) * 0.7 * t); } g.computeBoundingSphere(); add(g, fallMat).renderOrder = 3;
    const tunn = fallMat.clone(); tunn.uniforms.uT = T; tunn.uniforms.uFog = WU.uFog; tunn.uniforms.uL = fallMat.uniforms.uL; tunn.uniforms.uTunn.value = 1; tunnMat = tunn;
    // Smala strimmor bredvid, som följer bergets yta hela vägen ner.
    for (const [ox, w0, top] of lite ? [[-6.6, 0.9, 62.5]] : [[-6.6, 0.9, 62.5], [6.9, 1.2, 61], [9.6, 0.55, 57]]) { const nn = 24, sg = new THREE.PlaneGeometry(1, 1, 2, nn), q = sg.attributes.position; let z = FALL.z - 6; for (let i = 0; i <= nn; i++) { const t = i / nn, y = lerp(top, FALL.bot - 0.2, t), x = FALL.x + ox + Math.sin(t * 5 + ox) * 0.35; while (z < FALL.z + 24 && terrainAt(x, z) > y) z += 0.1; for (let k = 0; k < 3; k++) q.setXYZ(i * 3 + k, x + (k / 2 - 0.5) * w0 * (1 + t * 0.9), y + 0.1, z + 0.28); } sg.computeBoundingSphere(); add(sg, tunn).renderOrder = 3; } }
  // ---------- Mjuka moln: stänk, ånga och rök ----------
  const puffs = (list, o) => { const N = list.length, p = new Float32Array(N * 3), a = new Float32Array(N * 4); list.forEach((q, i) => { p.set([q.x, q.y, q.z], i * 3); a.set([q.ph, q.s, q.rise, q.sp], i * 4); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 4)); g.computeBoundingSphere(); g.boundingSphere.radius += o.pad;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: T, uK: { value: 900 }, uC: { value: new THREE.Color(o.col) }, uL: fallMat.uniforms.uL, uA: { value: o.a }, uW: { value: o.wind || 0 } },
      vertexShader: 'attribute vec4 aA; uniform float uT, uK, uW; varying float vA; varying float vR; void main(){ float t = fract(uT * aA.w + aA.x); vec3 p = position + vec3(uW * t * t * aA.z + sin(aA.x * 40.0 + t * 5.0) * aA.y * 0.25, t * aA.z, cos(aA.x * 31.0 + t * 4.0) * aA.y * 0.25); vec4 m = modelViewMatrix * vec4(p, 1.0); vA = smoothstep(0.0, 0.12, t) * (1.0 - t) * smoothstep(1.5, 8.0, -m.z); vR = aA.x * 6.28; gl_PointSize = min(900.0, aA.y * (0.5 + 1.6 * t) * uK / max(1.0, -m.z)); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform vec3 uC; uniform float uA, uL; varying float vA; varying float vR; void main(){ vec2 q = gl_PointCoord - 0.5; float a = atan(q.y, q.x) + vR, d = length(q) * (1.0 + 0.16 * sin(a * 3.0) + 0.09 * sin(a * 7.0 + 1.0)); gl_FragColor = vec4(uC * uL, vA * uA * smoothstep(0.46, 0.05, d));\n#include <colorspace_fragment>\n}' });
    const o2 = new THREE.Points(g, m); o2.renderOrder = 4; scene.add(o2); return m; };
  const pm = [puffs(Array.from({ length: 26 }, (_, i) => ({ x: FALL.x + (R() - 0.5) * 11, y: FALL.bot - 0.4, z: FALL.z + 13.6 + (R() - 0.3) * 5, ph: R(), s: 2.6 + R() * 3, rise: 4.5, sp: 0.26 })).concat(Array.from({ length: 9 }, () => { const q = W.kanal[0].S[0], u = (R() - 0.5) * 5; return { x: q.x - 0.77 * u - 1.3, y: q.y - 0.3, z: q.z + 0.63 * u - 1.6, ph: R(), s: 1.1 + R() * 1.2, rise: 1.6, sp: 0.3 }; })), { col: '#eef6fa', a: 0.34, pad: 12 }),
    puffs(SPRINGS.flatMap(s => Array.from({ length: 9 }, () => ({ x: s.x + (R() - 0.5) * 10, y: s.y + 1.6, z: s.z + (R() - 0.5) * 10, ph: R(), s: 3 + R() * 2.4, rise: 6, sp: 0.11 }))), { col: '#f4f6f4', a: 0.32, pad: 14 }),
    puffs(Array.from({ length: 34 }, () => ({ x: VOLC.x + (R() - 0.5) * 34, y: 137, z: VOLC.z + (R() - 0.5) * 34, ph: R(), s: 30 + R() * 22, rise: 190, sp: 0.028 })), { col: '#6d6766', a: 0.5, pad: 260, wind: 0.5 })];
  // ---------- Glöden i vulkanen ----------
  const lava = new THREE.ShaderMaterial({ uniforms: { uT: T }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform float uT; varying vec2 vP; float h(vec2 p){ p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 p = vP * 0.22 + 50.0; float a = n(p + vec2(uT * 0.05, 0.0)) * 0.6 + n(p * 2.3 - vec2(0.0, uT * 0.07)) * 0.4, c = 1.0 - smoothstep(0.0, 0.14, abs(a - 0.5)); vec3 k = mix(vec3(0.07, 0.03, 0.03), vec3(1.5, 0.42, 0.05), c) + vec3(1.4, 1.0, 0.3) * pow(c, 6.0) + vec3(0.25, 0.04, 0.0) * (0.6 + 0.4 * sin(uT)); gl_FragColor = vec4(k, 1.0);
#include <farg_fragment>
#include <colorspace_fragment>
}` });
  { const g = new THREE.CircleGeometry(22, 32); g.rotateX(-Math.PI / 2); add(g, lava).position.set(VOLC.x, terrainAt(VOLC.x, VOLC.z) + 1.6, VOLC.z); }
  // ---------- Broar ----------
  for (const d of DECKS) { const g = new THREE.Group(), K = kit(); g.position.set(d.x, d.y, d.z); g.rotation.y = d.ang; const L = d.hl, w = d.hw;
    if (d.pier) { for (let z = -L; z <= L; z += 0.5) K.box(w * 2, 0.08, 0.42, (z * 6 | 0) % 3 ? BM.woodL : BM.wood, 0, -0.04, z, 0, (R() - 0.5) * 0.03); for (const s of [-1, 1]) { K.box(0.16, 0.2, L * 2, BM.wood, s * (w - 0.15), -0.18, 0); for (let k = 0; k <= 7; k++) { const z = -L + 0.3 + k * (L * 2 - 0.6) / 7; K.cyl(0.13, 0.15, 5, BM.wood, s * (w + 0.02), -1.75, z, 7); K.cyl(0.17, 0.17, 0.08, BM.trim, s * (w + 0.02), 0.78, z, 7); } }
      K.box(0.5, 0.45, 0.7, BM.woodL, -1.1, 0.22, L - 3); K.box(0.5, 0.45, 0.7, BM.wood, -1.1, 0.22, L - 4); K.cyl(0.22, 0.26, 0.5, BM.wood, 1.15, 0.25, 6, 9); }
    else if (!d.hang) { K.box(w * 2 + 0.3, 0.3, L * 2 + 0.6, BM.wood, 0, -0.16, 0); for (let z = -L; z <= L; z += 0.62) K.box(w * 2 + 0.36, 0.06, 0.52, BM.woodL, 0, 0.0, z);
      for (const s of [-1, 1]) { for (const y of [0.55, 1.05]) K.box(0.12, 0.12, L * 2, BM.wood, s * w, y, 0); for (let k = -5; k <= 5; k++) K.box(0.17, 1.25, 0.17, BM.wood, s * w, 0.5, k * L / 5.1); for (const e of [-1, 1]) K.box(0.4, 6, 0.4, BM.wood, s * (w - 0.1), -3.1, e * (L > 14 ? 8 : 7.6)); }
      for (const e of [-1, 1]) K.box(w * 2 + 0.8, 1.6, 1.4, BM.stone, 0, -1.0, e * (L + 0.1)); }
    else { const Y = u => deckY(d, u) - d.y, rope = new THREE.MeshLambertMaterial({ color: '#b99a66' }); for (let u = -L; u <= L; u += 0.56) K.box(w * 2 + 0.1, 0.09, 0.44, (u * 7 | 0) % 3 ? BM.woodL : BM.wood, 0, Y(u) - 0.05, u, 0, (R() - 0.5) * 0.05);
      for (const s of [-1, 1]) { for (const [y, r] of [[1.15, 0.055], [0.6, 0.03], [-0.12, 0.06]]) K.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map(t => new THREE.Vector3(s * w, (y > 1 ? lerp(2.1, 1.05, 1 - t * t) : y) + Y(t * L), t * L))), 24, r, 5), rope); for (let u = -L + 2; u < L; u += 2) K.cyl(0.02, 0.02, 1.2, rope, s * w, Y(u) + 0.52, u, 4);
        for (const e of [-1, 1]) { K.box(0.36, 4.6, 0.36, BM.wood, s * (w + 0.15), 0.6, e * (L + 0.2)); K.cyl(0.05, 0.05, 5.2, rope, s * (w + 0.15), 0.9, e * (L + 2.2), 5, e * -0.95); } }
      for (const e of [-1, 1]) K.box(w * 2 + 1, 0.25, 0.3, BM.wood, 0, 2.7, e * (L + 0.2)); }
    K.build(g); keep(g); scene.add(g); if (d.hang) d.mesh = g; }
  // ---------- Myren ----------
  { const list = []; for (const p of SPANG) for (let k = 0; k < p.length - 1; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.62), a = Math.atan2(bx - ax, bz - az); for (let i = 0; i < n; i++) list.push([lerp(ax, bx, i / n), lerp(az, bz, i / n), a]); }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.7, 0.1, 0.5), new THREE.MeshLambertMaterial(), list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, z, a], i) => { o.position.set(x, Math.max(MYR.y + 0.5, terrainAt(x, z) + 0.04) + (R() - 0.5) * 0.03, z); o.rotation.set(0, a + (R() - 0.5) * 0.07, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); c.set('#8b7a62').multiplyScalar(0.75 + R() * 0.45); im.setColorAt(i, c); }); im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
    const post = list.filter((q, i) => i % 5 === 0), ip = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 6), BM.wood, post.length * 2); post.forEach(([x, z, a], i) => { for (const s of [0, 1]) { const w = s ? 1.3 : -1.3; o.position.set(x + Math.cos(a) * w, MYR.y - 0.2, z - Math.sin(a) * w); o.rotation.set(0, 0, 0); o.updateMatrix(); ip.setMatrixAt(i * 2 + s, o.matrix); } }); ip.computeBoundingSphere(); scene.add(ip); }
  { const parts = [], tr = new THREE.CylinderGeometry(0.1, 0.34, 7, 7, 5), p = tr.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 0.8) * 0.18); p.setZ(i, p.getZ(i) + Math.cos(y * 0.6) * 0.14); } tr.translate(0, 3.1, 0); parts.push(tr); const Q = rng(17);
    for (let i = 0; i < 9; i++) { const L = 0.9 + Q() * 1.7, g = new THREE.CylinderGeometry(0.015, 0.075, L, 5); g.translate(0, L / 2, 0); g.rotateZ(0.7 + Q() * 0.7); g.rotateY(i * 2.4); g.translate(0, 2.4 + i * 0.44, 0); parts.push(g); }
    const im = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ color: '#8a8378' }), DEADTREES.length), o = new THREE.Object3D(); DEADTREES.forEach((t, i) => { o.position.set(t.x, terrainAt(t.x, t.z) - 0.2, t.z); o.rotation.set((R() - 0.5) * 0.24, t.rot, (R() - 0.5) * 0.24); o.scale.setScalar(t.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); addCollider(t.x, t.z, 0.35 * t.s); }); im.castShadow = !lite; im.computeBoundingSphere(); scene.add(im); }
  const mist = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: T, uC: WU.uFog, uA: { value: 0.3 }, uM: { value: new THREE.Vector4(MYR.x, MYR.z, 130, 200) } }, vertexShader: 'varying vec3 vP; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uT, uA; uniform vec4 uM; uniform vec3 uC; varying vec3 vP; varying float vD; float h(vec2 p){ p = fract(p * vec2(0.1031, 0.103)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 q = vP.xz - uM.xy; float a = n(vP.xz * 0.035 + vP.y * 3.0 + vec2(uT * 0.05, uT * 0.02)) * 0.65 + n(vP.xz * 0.11 - uT * 0.04) * 0.35; a = smoothstep(0.35, 0.8, a) * smoothstep(uM.w, uM.z, length(q)) * smoothstep(9.0, 52.0, vD); gl_FragColor = vec4(uC * 1.12, a * uA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  for (const y of lite ? [0.7, 1.6] : [0.5, 1.0, 1.7, 2.6]) { const g = new THREE.CircleGeometry(200, 40); g.rotateX(-Math.PI / 2); const m = add(g, mist); m.position.set(MYR.x, MYR.y + y, MYR.z); m.renderOrder = 5; }
  // Morgondimma och kvällsdimma: tunna slöjor som driver över sjöarna när luften är kall och vattnet varmt.
  const sjoDimma = [[W.lake.x, W.lake.z, W.lake.r + 34, 0], [TARN.x, TARN.z, TARN.r + 26, TARN.y], [POOL.x, POOL.z + 6, 30, POOL.y]].map(([x, z, r, y]) => { const m = mist.clone(); m.uniforms.uT = T; m.uniforms.uC = WU.uFog; m.uniforms.uM.value.set(x, z, r * 0.55, r);
    const L = (lite ? [0.5, 1.5] : [0.35, 0.8, 1.35, 2.0, 2.9]).map((q, i) => { const g = new THREE.CircleGeometry(r, 40); g.rotateX(-Math.PI / 2); const o = add(g, m); o.position.set(x, y + q, z); o.renderOrder = 5; o.visible = false; return o; }); return { x, z, r, m, L }; });
  const natur = buildNatur(scene, { ...W, R, poolSten, flodSten, fallMat, tunnMat, T });
  // ---------- Fyren ----------
  const ly = terrainAt(LIGHT.x, LIGHT.z), lh = new THREE.Group(), LK = kit(); lh.position.set(LIGHT.x, ly, LIGHT.z); scene.add(lh); addCollider(LIGHT.x, LIGHT.z, 3.4);
  { const white = new THREE.MeshLambertMaterial({ color: '#f3efe6' }), red = new THREE.MeshLambertMaterial({ color: '#b5332a' }); LK.cyl(3.6, 4, 2.4, BM.stone, 0, 0, 0, 16);
    for (let i = 0; i < 5; i++) { const r = y => lerp(2.9, 1.9, y / 15); LK.cyl(r((i + 1) * 3), r(i * 3), 3, i % 2 ? red : white, 0, 2.6 + i * 3, 0, 20); }
    LK.cyl(2.7, 2.5, 0.35, BM.iron, 0, 16.3, 0, 20); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; LK.box(0.07, 1.1, 0.07, BM.iron, Math.cos(a) * 2.55, 17, Math.sin(a) * 2.55); } LK.add(new THREE.TorusGeometry(2.55, 0.05, 5, 28), BM.iron, 0, 17.5, 0, Math.PI / 2);
    LK.cyl(1.35, 1.35, 2.1, BM.glow, 0, 17.6, 0, 12); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; LK.box(0.09, 2.2, 0.09, BM.iron, Math.cos(a) * 1.42, 17.6, Math.sin(a) * 1.42); } LK.add(new THREE.ConeGeometry(1.95, 1.5, 20), red, 0, 19.4, 0); LK.add(new THREE.SphereGeometry(0.2, 8, 6), BM.iron, 0, 20.3, 0);
    LK.box(1.1, 2.1, 0.3, BM.door, 0, 2.2, -3.0); for (const y of [6, 10.4, 13.6]) LK.box(0.6, 0.9, 0.5, BM.glass, 0, y, -(lerp(2.9, 1.9, (y - 1.1) / 15) - 0.12)); LK.build(lh); keep(lh); }
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uN: NIGHT }, vertexShader: 'varying float vL; varying vec3 vN2, vV; void main(){ vL = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.0); vN2 = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float uN; varying float vL; varying vec3 vN2, vV; void main(){ float f = pow(abs(dot(normalize(vN2), normalize(vV))), 2.0); gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * uN * 0.42 * f * vL * vL, 1.0); }' });
  const beam = new THREE.Group(); beam.position.y = 17.6; lh.add(beam); for (const s of [0, Math.PI]) { const g = new THREE.CylinderGeometry(0.7, 13, 170, 20, 1, true); g.translate(0, -85, 0); g.rotateX(-Math.PI / 2 + 0.03); g.rotateY(s); add(g, beamMat, beam); }
  // Vattenmätarna: en randig påle där en röd pil visar hur högt havet står
  const ptr = TIDEPOSTS.map(p => { const y = terrainAt(p.x, p.z), g = new THREE.Group(), K = kit(); g.position.set(p.x, y, p.z); K.box(0.9, 0.5, 0.9, BM.stone, 0, 0, 0); for (let i = 0; i < 6; i++) K.box(0.5, 0.5, 0.16, i % 2 ? BM.f3 : BM.dark, 0, 0.5 + i * 0.5, 0); K.box(0.7, 0.1, 0.3, BM.wood, 0, 3.35, 0); K.build(g); const a = add(new THREE.ConeGeometry(0.17, 0.5, 4), BM.f4, g); a.rotation.z = Math.PI / 2; a.position.x = -0.45; const b = add(new THREE.ConeGeometry(0.17, 0.5, 4), BM.f4, g); b.rotation.z = -Math.PI / 2; b.position.x = 0.45; scene.add(g); addCollider(p.x, p.z, 0.5); return [a, b]; });
  // ---------- De konstiga stenarna i kratern ----------
  const met = new THREE.MeshLambertMaterial({ color: '#33313a', emissive: '#3f8cff', emissiveIntensity: 0.05, flatShading: true });
  METEORS.forEach((m, i) => { const g = new THREE.IcosahedronGeometry(1, i ? 0 : 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const q = 0.78 + 0.42 * noise(p.getX(k) * 3 + i * 5 + 9, p.getY(k) * 3 + p.getZ(k) * 2 + 9); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q * (i ? 1.7 : 0.9), p.getZ(k) * q); } g.computeVertexNormals(); const o = add(g, met); o.scale.setScalar(m.s); o.position.set(m.x, terrainAt(m.x, m.z) + m.s * 0.45, m.z); o.rotation.set(i ? 0.2 : 0.3, i * 1.7, i ? 0.25 * (i % 2 ? 1 : -1) : 0.2); o.castShadow = true; o.updateMatrix(); addSten(g, o.matrix); addCollider(m.x, m.z, m.s * 0.9, true); });
  // Svarta stenblock på vulkanen
  { const n = 150, im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#37322f', flatShading: true }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = R() * 6.283, r = 66 + Math.sqrt(R()) * 270, x = VOLC.x + Math.cos(a) * r, z = VOLC.z + Math.sin(a) * r, s = 0.4 + R() * R() * 2.2, ok = W.free(x, z); o.position.set(x, terrainAt(x, z) + s * 0.25 - (ok ? 0 : 30), z); o.rotation.set(R() * 3, R() * 3, R() * 3); o.scale.set(s, s * 0.75, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (ok) addSten(im.geometry, o.matrix); if (ok && s > 0.9) addCollider(x, z, s * 0.8, true); } im.castShadow = !lite; im.computeBoundingSphere(); scene.add(im); }
  return { natur,
    update(dt, focus, tod, px) { T.value += dt; tideTick(); if (Math.abs(TIDE.level - mynL) > 0.015) { mynL = TIDE.level; for (const q of mynning) { const P = q.g.attributes.position, D = q.g.attributes.aDepth; q.L.forEach((p, i) => { const y = mynY(p), u = mynL > y - 0.02; for (let k = 0; k < 7; k++) { const j = i * 7 + k; P.setY(j, y); D.setX(j, u ? -1 : y - q.T[j]); } }); P.needsUpdate = D.needsUpdate = true; } } fallMat.uniforms.uL.value = 1 - 0.72 * NIGHT.value; for (const m of pm) m.uniforms.uK.value = px * 0.9; beam.rotation.y += dt * 0.5; beam.visible = NIGHT.value > 0.02; met.emissiveIntensity = 0.05 + 0.75 * NIGHT.value;
      for (const p of ptr) for (const a of p) a.position.y = 1.75 + TIDE.level * 1.15;
      const dawn = smooth(0.2, 0.04, tod) + smooth(0.86, 0.98, tod); mist.uniforms.uA.value = 0.3 + 0.28 * Math.min(1, dawn);
      { const k = Math.max(smooth(0.16, 0.07, tod) * smooth(0.0, 0.03, tod), smooth(0.84, 0.9, tod) * smooth(1.0, 0.95, tod) * 0.8, 0.28 * NIGHT.value); for (const d of sjoDimma) { const on = k > 0.02 && Math.hypot(focus.x - d.x, focus.z - d.z) < d.r + 420; for (const o of d.L) o.visible = on; d.m.uniforms.uA.value = 0.42 * k; } }
      natur.update(dt, focus, px);
      if (HANG.mesh) { const near = Math.hypot(focus.x - HANG.x, focus.z - HANG.z) < HANG.hl ? 1 : 0.35; HANG.mesh.rotation.z = Math.sin(T.value * 1.3) * 0.008 * near; } },
    // Hur tät myrens dimma är där man står, 0 till 1
    myr(x, z) { return inMyr(x, z, 230) ? smooth(225, 140, Math.hypot(x - MYR.x, z - MYR.z)) : 0; } };
}

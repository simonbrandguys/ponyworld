// Närbilder: moroten, höet, duschen, hovslagaren och veterinären. Kameran går nära och man ser själva handgreppet, med vatten, gnistor, rök och strån.
// Reglerna finns i game.js. Här finns bara det som syns medan S.react pågår (nb säger vilken närbild det är).
import * as THREE from 'three';
import { buildHand } from './hand.js?v=1798735843';
import { mats, kit } from './build.js?v=1798735843';
import { clamp, lerp, rng, smooth } from './util.js?v=1798735843';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const std = (c, r = 0.7, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });

// ---------- Partiklar: vatten, stänk, gnistor, rök och smulor i ett enda anrop ----------
// Varje partikel är en mjuk prick som dras ut längs sin fart, så att vatten blir strimmor och rök blir rund.
function createParticles(max) {
  const g = new THREE.InstancedBufferGeometry(), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = at('iPos', 3), W = at('iVel', 3), C = at('iCol', 4), Z = at('iSize', 2), L = [];
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: {},
    vertexShader: `attribute vec3 iPos, iVel; attribute vec4 iCol; attribute vec2 iSize; varying vec2 vQ; varying vec4 vC;
void main() { vQ = position.xy; vC = iCol; vec4 mv = viewMatrix * vec4(iPos, 1.0); vec2 w = (viewMatrix * vec4(iVel, 0.0)).xy; float s = length(w); vec2 d = s > 0.01 ? w / s : vec2(1.0, 0.0);
 mv.xy += d * position.x * (iSize.x + s * iSize.y) + vec2(-d.y, d.x) * position.y * iSize.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; void main() { float r = length(vQ), a = vC.a * smoothstep(1.0, 0.15, r); if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; g.instanceCount = 0;
  return { mesh, L,
    // p: läge, v: fart, c: färg, a: täckning, s: storlek, st: hur mycket farten drar ut den, life: sekunder, g: tyngd, gr: hur fort den växer, dr: luftmotstånd
    add(p, v, c, o) { if (L.length >= max) L.shift(); L.push({ x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, c, a: 0.6, s: 0.01, st: 0, life: 0.6, g: 9.8, gr: 0, dr: 0, t: 0, fl: -99, ...o }); },
    update(dt) { for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.t >= q.life || q.y < q.fl) { L.splice(i, 1); if (q.end) q.end(q); continue; } q.vy -= q.g * dt; const k = 1 - Math.min(1, q.dr * dt); q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s += q.gr * dt; }
      const n = Math.min(max, L.length); for (let i = 0; i < n; i++) { const q = L[i], f = Math.min(1, (q.life - q.t) / (q.life * 0.45), q.gr > 0 ? q.t / (q.life * 0.2) : 1); P.setXYZ(i, q.x, q.y, q.z); W.setXYZ(i, q.vx, q.vy, q.vz); C.setXYZW(i, q.c[0], q.c[1], q.c[2], q.a * f); Z.setXY(i, q.s, q.st); }
      g.instanceCount = n; mesh.visible = n > 0; P.needsUpdate = W.needsUpdate = C.needsUpdate = Z.needsUpdate = true; } };
}

// ---------- Sakerna ----------
// Ett knippe böjda strån som ett enda nät. f(i) ger läge, riktning och längd.
function strands(n, seed, f, cols) { const R = rng(seed), pos = [], nrm = [], col = [], idx = [], c = new THREE.Color(), T = V(), S = V(), p = V();
  for (let i = 0; i < n; i++) { const q = f(R, i), b = pos.length / 3, w = (q.w || 0.0022) * (0.7 + R() * 0.6), up = V(R() - 0.5, R() * 0.6 + 0.4, R() - 0.5).normalize(); T.copy(q.d).normalize(); S.copy(T).cross(up).normalize(); c.set(cols[Math.floor(R() * cols.length)]).multiplyScalar(q.k || 0.8 + R() * 0.4); const bend = (R() - 0.3) * (q.b ?? 0.25) * q.l;
    for (let k = 0; k <= 3; k++) { const t = k / 3; p.copy(q.p).addScaledVector(T, q.l * (t - 0.5)); p.y -= bend * (t - 0.5) * (t - 0.5) * 4 - (q.lift || 0); const ww = w * (1 - 0.6 * t); for (const s of [-1, 1]) { pos.push(p.x + S.x * ww * s, p.y + S.y * ww * s, p.z + S.z * ww * s); nrm.push(up.x, up.y, up.z); col.push(c.r, c.g, c.b); } if (k) { const a = b + k * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; }
const HAY = ['#cdb668', '#bfae62', '#a9a75c', '#d8c680', '#93a05a'], hayM = std('#ffffff', 0.85, 0, { vertexColors: true, side: THREE.DoubleSide });

// Moroten ligger längs x med toppen åt −x. Ringar och ojämnheter i ytan, och blast av smala flikiga blad.
function buildCarrot() { const g = new THREE.Group(), pts = [], N = 34; for (let i = 0; i <= N; i++) { const t = i / N, r = 0.0165 * Math.pow(1 - t, 0.55) * (0.9 + 0.1 * Math.cos(t * 5)) * (1 - 0.07 * Math.max(0, Math.sin(t * 46 + Math.sin(t * 17)))) * smooth(-0.04, 0.05, t) + 0.0004; pts.push(new THREE.Vector2(r, t * 0.17)); }
  const ge = new THREE.LatheGeometry(pts, 22), p = ge.attributes.position, C = [], a = new THREE.Color('#ea6a12'), b = new THREE.Color('#f7922e'), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.5 + 0.5 * Math.sin(y * 270 + Math.sin(y * 100) * 2); c.copy(a).lerp(b, k * 0.6).multiplyScalar(0.9 + 0.1 * Math.sin(p.getX(i) * 500)); C.push(c.r, c.g, c.b); p.setX(i, p.getX(i) + Math.sin(y * 24) * 0.0022); } ge.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); ge.computeVertexNormals();
  const root = new THREE.Mesh(ge, std('#ffffff', 0.42, 0, { vertexColors: true })); root.rotation.z = -Math.PI / 2; root.castShadow = true; g.add(root);
  const top = new THREE.Mesh(strands(150, 5, (R, i) => { const s = i % 6, a = s * 1.05, t = R(), d = V(-1, Math.cos(a) * 0.35, Math.sin(a) * 0.35), q = d.clone().normalize().multiplyScalar(0.015 + t * 0.085); return i < 18 ? { p: d.clone().normalize().multiplyScalar(0.045), d, l: 0.095, w: 0.0016, b: 0.1, k: 0.9 } : { p: q, d: V(-0.6, R() - 0.5, R() - 0.5), l: 0.014 + 0.02 * (1 - t), w: 0.0022, b: 0.5 }; }, ['#4c8a2f', '#5f9f38', '#3f7a2a']), std('#ffffff', 0.7, 0, { vertexColors: true, side: THREE.DoubleSide })); g.add(top); g.userData = { root, top }; return g; }

// Foderkrubban: en låda av brädor på ben, rågad med hö.
function buildCrib(K) { const g = new THREE.Group(), w1 = mats().woodL, w2 = mats().wood, B = kit(), b = (w, h, d, m, x, y, z, rx = 0) => B.box(w, h, d, m, x, y, z, rx);
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b(1.16, 0.105, 0.026, i % 2 ? w2 : w1, 0, -0.32 + i * 0.112, s * (0.27 + i * 0.02), s * 0.18); for (let i = 0; i < 3; i++) b(0.026, 0.105, 0.54 + i * 0.04, i % 2 ? w1 : w2, s * 0.565, -0.32 + i * 0.112, 0); for (const z of [-0.27, 0.27]) b(0.06, 0.4, 0.06, w2, s * 0.53, -0.21, z); }
  b(1.12, 0.03, 0.52, w2, 0, -0.38, 0); B.build(g); const M = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, 6.29, 0, 1.6), std('#8f8045', 1)); M.scale.set(0.55, 0.12, 0.27); M.position.y = -0.1; M.receiveShadow = true; g.add(M);
  const h = new THREE.Mesh(strands(K ? 1500 : 700, 9, R => { const x = (R() * 2 - 1), z = (R() * 2 - 1), y = Math.sqrt(Math.max(0, 1 - x * x * 0.8 - z * z * 0.8)); return { p: V(x * 0.55, -0.1 + y * 0.16 * (0.75 + R() * 0.3), z * 0.28), d: V(R() - 0.5, (R() - 0.5) * 0.55, R() - 0.5), l: 0.12 + R() * 0.2, w: 0.0024 }; }, HAY), hayM); h.receiveShadow = true; g.add(h); return g; }

// Hovslagarens tång håller den glödande skon. Skon har samma form som den som sitter på hoven.
function buildSteth() { const g = new THREE.Group(), st = std('#d5dadf', 0.22, 0.9), bell = new THREE.Mesh(new THREE.LatheGeometry([[0.0001, 0], [0.024, 0], [0.0255, 0.003], [0.0245, 0.007], [0.012, 0.011], [0.008, 0.02], [0.0001, 0.021]].map(q => new THREE.Vector2(...q)), 28), st); bell.rotation.x = Math.PI / 2; g.add(bell);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.004, 0.018), V(0.03, 0.02, 0.05), V(0.09, 0.03, 0.12), V(0.15, -0.06, 0.24), V(0.2, -0.26, 0.4), V(0.24, -0.55, 0.6)]), 40, 0.0052, 10), std('#23405f', 0.4)); g.add(tube); g.traverse(o => { o.castShadow = true; }); return g; }

export const NB_DUR = { feed: 4.2, hay: 6, wash: 7, farrier: 7.5, vet: 5 };
export function createNarbild(o) {
  const { scene, horse, camera, sfx } = o, N = { on: false, k: 0, kind: '', t: 0, side: 1, ev: 0, em: 0, hit: 0, lift: null }, fx = createParticles(o.lite ? 260 : 520), W = {}, cam = V(), look = V(), camS = V(), camP = V(), lookS = V(), a = V(), b = V(), c = V(), m = V(), d = V(), X = V(), Y = V(), Z = V(), M4 = new THREE.Matrix4(), mS = V();
  scene.add(fx.mesh); const root = new THREE.Group(); root.visible = false; scene.add(root);
  const get = (k, f) => { if (!W[k]) { W[k] = f(); root.add(W[k]); } return W[k]; }, only = (...ks) => { for (const k in W) if (W[k].parent === root) W[k].visible = ks.includes(k); };
  // Hästens egna mått till världen: x åt den sida man står på, y upp, z framåt.
  const at = (x, y, z, out) => { const S = N.S, s = Math.sin(S.yaw), q = Math.cos(S.yaw); x *= N.side; return out.set(S.x + q * x + s * z, S.y + y, S.z - s * x + q * z); };
  const orient = (ob, yDir, zDir) => { Y.copy(yDir).normalize(); X.copy(Y).cross(zDir).normalize(); Z.copy(X).cross(Y); M4.makeBasis(X, Y, Z); ob.quaternion.setFromRotationMatrix(M4); };
  const water = [0.8, 0.92, 1.0], mist = [0.88, 0.94, 0.98];
  const ACT = {
    feed(dt, t) {
      const hand = get('palm', () => buildHand('flat')), car = get('carrot', buildCarrot); only('palm', 'carrot'); horse.mouthPos(m); if (!N.init) mS.copy(m); mS.lerp(m, Math.min(1, dt * 9)); const tall = o.aspect() < 1;
      at(tall ? 0.95 : 0.82, 1.66, tall ? 2.95 : 2.42, cam); look.copy(mS); look.y += 0.09; a.copy(mS).sub(at(0, 1.2, 0, b)); a.y = 0; a.normalize();
      // Handflatan uppåt, fingrarna mot mulen och armen neråt från kameran.
      const come = smooth(0, 0.2, t), go = smooth(0.62, 0.8, t); at(0.42, 0.62, 2.75, b); d.copy(mS).sub(b).normalize(); d.y = Math.max(-0.1, d.y * 0.55); d.normalize(); c.copy(mS).addScaledVector(d, -0.05 - 0.45 * (1 - come) - 0.6 * go); c.y -= 0.075 + 0.3 * (1 - come) + 0.35 * go;
      hand.position.copy(c); hand.scale.setScalar(1.18); orient(hand, d, V(0, -1, 0)); hand.visible = go < 0.98;
      // Moroten ligger på handen, tas av läpparna och försvinner in bit för bit med blasten sist.
      const take = smooth(0.24, 0.34, t), eat = clamp((t - 0.32) / 0.5, 0, 1), bites = Math.floor(eat * 7) / 7, e = lerp(bites, eat, 0.35); X.set(1, 0, 0).applyQuaternion(hand.quaternion); b.copy(c).addScaledVector(X, -0.075); b.y += 0.012 + 0.02; b.addScaledVector(d, 0.045);
      Y.copy(a).multiplyScalar(-1).add(V(0, 0.16, 0)).normalize(); c.copy(mS).addScaledVector(a, 0.235 - 0.27 * e); c.y -= 0.035 + 0.02 * (1 - e) + 0.004 * Math.sin(N.t * 13) * (eat > 0 && eat < 1 ? 1 : 0);
      car.position.lerpVectors(b, c, take); const q0 = _q1.copy(hand.quaternion), q1 = _q2.setFromUnitVectors(V(1, 0, 0), Y); car.quaternion.copy(q0).slerp(q1, take); car.scale.setScalar(1.15); car.visible = eat < 0.99;
      if (Math.floor(eat * 7) > N.ev && eat < 1) { N.ev++; sfx('crunch1'); for (let i = 0; i < 9; i++) fx.add(b.copy(mS).add(V(rnd(-0.03, 0.03), -0.05, rnd(-0.03, 0.03))), V(rnd(-0.3, 0.3), rnd(-0.1, 0.35), rnd(-0.3, 0.3)).addScaledVector(a, 0.2), N.ev < 5 ? [0.95, 0.42, 0.08] : [0.3, 0.55, 0.16], { a: 0.95, s: rnd(0.0022, 0.005), life: 0.8 }); }
    },
    hay(dt, t) {
      const crib = get('crib', () => buildCrib(!o.lite)), wisp = get('wisp', () => new THREE.Mesh(strands(46, 21, R => ({ p: V((R() - 0.5) * 0.12, -0.03 - R() * 0.04, (R() - 0.5) * 0.03), d: V((R() - 0.5) * 1.6, -0.8 - R(), R() - 0.5), l: 0.1 + R() * 0.12, w: 0.002 }), HAY), hayM)); only('crib', 'wisp'); horse.mouthPos(m); if (!N.init) mS.copy(m); mS.lerp(m, Math.min(1, dt * 8));
      at(0, 0.4, 1.5, crib.position); crib.position.y = o.ground(crib.position.x, crib.position.z) + 0.41; crib.rotation.y = N.S.yaw; const tall = o.aspect() < 1; at(tall ? 1.95 : 1.75, 1.15, tall ? 3.0 : 2.55, cam); at(0, 0.66, 1.12, look);
      wisp.position.copy(mS); wisp.position.y -= 0.03; wisp.rotation.set(Math.sin(N.t * 9) * 0.12, N.S.yaw, Math.sin(N.t * 12) * 0.1); wisp.visible = t > 0.22 && t < 0.88; wisp.scale.setScalar(0.8 + 0.35 * Math.abs(Math.sin(N.t * 1.7)));
      N.em += dt * (t > 0.2 && t < 0.92 ? 16 : 0); while (N.em > 1) { N.em--; fx.add(b.copy(mS).add(V(rnd(-0.08, 0.08), -0.08, rnd(-0.08, 0.08))), V(rnd(-0.25, 0.25), rnd(-0.1, 0.2), rnd(-0.25, 0.25)), [0.72, 0.62, 0.3], { a: 0.9, s: 0.0022, st: 0.035, life: 0.9, g: 2.6, dr: 1.2 }); if (Math.random() < 0.25) fx.add(b, V(rnd(-0.1, 0.1), rnd(0, 0.12), rnd(-0.1, 0.1)), [0.95, 0.88, 0.62], { a: 0.35, s: 0.004, life: 1.6, g: 0, dr: 0.5 }); }
      if (t > 0.2 && t < 0.9 && N.t > N.ev) { N.ev = N.t + 0.62; sfx('crunch1'); }
    },
    wash(dt, t) {
      const hand = get('fist', () => buildHand('grip')), gun = get('gun', () => { const g = new THREE.Group(), br = std('#c79a45', 0.28, 0.85), rb = std('#2f7a55', 0.5), p = (r0, r1, h, m, y) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), m); q.position.y = y; q.castShadow = true; g.add(q); }; p(0.011, 0.017, 0.07, br, 0.125); p(0.0175, 0.0175, 0.02, br, 0.085); p(0.0155, 0.0155, 0.17, rb, 0); const h = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.07, 0), V(0, -0.2, 0.01), V(0.05, -0.42, 0.05), V(0.2, -0.8, 0.05), V(0.3, -1.3, 0.1)]), 40, 0.0135, 12), rb); g.add(h); return g; }), pud = get('puddle', () => { const g = new THREE.CircleGeometry(1.35, 48, 0, 6.2832), q = new THREE.Mesh(g, std('#33291d', 0.06, 0, { transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); q.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <alphamap_fragment>', 'float pr = length(vP) + 0.11 * sin(atan(vP.y, vP.x) * 3.0 + 1.0) + 0.06 * sin(atan(vP.y, vP.x) * 7.0); diffuseColor.a *= smoothstep(1.2, 0.95, pr);'); }; q.rotation.x = -Math.PI / 2; q.receiveShadow = true; return q; }); only('fist', 'gun', 'puddle');
      const tall = o.aspect() < 1, run = t > 0.07 && t < 0.86; at(tall ? 3.3 : 2.75, 1.72, tall ? 2.0 : 1.75, cam); at(0, tall ? 1.25 : 1.2, 0.3, look); const cp = N.init ? camP : cam; Z.copy(cp).sub(N.init ? lookS : look).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.copy(Z).cross(X); const Yc = Y.clone(), Zc = Z.clone(), Xc = X.clone();
      // Strålen går fram och tillbaka från halsen till bakdelen och ner över benen.
      const u = N.t * 1.15, z = 0.15 + 0.78 * Math.sin(u), y = 1.32 + 0.24 * Math.sin(u * 2.3 + 1) - 0.25 * smooth(0.55, 0.8, t), T = at(0.27, y, z, new THREE.Vector3()), inn = smooth(0, 0.08, t) * smooth(1, 0.88, t);
      c.copy(cp).addScaledVector(X, tall ? 0.12 : 0.33).addScaledVector(Y, -0.25 - 0.4 * (1 - inn)).addScaledVector(Z, -0.85); const dist = c.distanceTo(T), tf = 0.12 + dist * 0.085; d.copy(T).sub(c).divideScalar(tf); d.y += 4.9 * tf; a.copy(d).normalize();
      gun.position.copy(c); gun.scale.setScalar(1.15); orient(gun, a, b.copy(Zc)); hand.position.copy(c).addScaledVector(Zc, -0.075).addScaledVector(Yc, -0.02); hand.scale.setScalar(1.05); orient(hand, b.copy(Yc).addScaledVector(Xc, -0.35), Zc);
      a.copy(d).normalize(); b.copy(c).addScaledVector(a, 0.16);
      at(0, 0, 0.1, pud.position); pud.position.y = N.S.y + 0.02; pud.material.opacity = 0.62 * smooth(0.1, 0.5, t); pud.scale.setScalar(0.6 + 0.45 * smooth(0.1, 0.8, t));
      const nrm = at(1, 0, 0, new THREE.Vector3()).sub(at(0, 0, 0, X)).normalize(), fl = N.S.y + 0.02;
      const splash = q => { for (let i = 0; i < 2; i++) fx.add(q, V(rnd(-1.1, 1.1), rnd(-0.3, 1.3), rnd(-1.1, 1.1)).addScaledVector(nrm, rnd(0.4, 1.5)), water, { a: 0.55, s: rnd(0.003, 0.008), st: 0.012, life: rnd(0.35, 0.7), fl, end: Math.random() < 0.12 ? s => fx.add(s, V(0, 0.4, 0), water, { a: 0.4, s: 0.012, life: 0.18, gr: 0.12, g: 0 }) : null }); if (Math.random() < 0.3) fx.add(q, V(rnd(-0.2, 0.2), rnd(0, 0.35), rnd(-0.2, 0.2)).addScaledVector(nrm, rnd(0.1, 0.5)), mist, { a: 0.035, s: 0.06, life: 0.9, g: -0.1, gr: 0.24, dr: 1.4 }); };
      if (run) { N.em += dt * (o.lite ? 170 : 330); while (N.em > 1) { N.em--; const f = (Math.random() - 1) * dt, j = 0.16 + 0.18 * Math.random(); fx.add(V(b.x + d.x * f, b.y + d.y * f, b.z + d.z * f), V(d.x + rnd(-j, j), d.y + rnd(-j, j), d.z + rnd(-j, j)), water, { a: 0.5, s: rnd(0.0045, 0.0095), st: 0.022, life: tf * rnd(0.86, 0.95), end: splash }); } }
      // Vattnet rinner av under magen och från benen.
      N.hit += dt * (t > 0.15 ? 40 : 0); while (N.hit > 1) { N.hit--; at(rnd(-0.2, 0.25), rnd(0.8, 0.98), rnd(-0.6, 0.6), X); fx.add(X, V(0, -0.2, 0), water, { a: 0.5, s: 0.004, st: 0.025, life: 0.6, fl }); }
      horse.soak(smooth(0.06, 0.42, t), smooth(0.12, 0.36, t) * smooth(0.86, 0.5, t));
      if (N.t > N.ev && run) { N.ev = N.t + 0.24; sfx('spray'); }
    },
    farrier(dt, t) {
      const i = N.side > 0 ? 0 : 1, s = o.sole(i); N.lift = { i, k: smooth(0.03, 0.16, t) * smooth(0.98, 0.88, t) }; const tong = get('tong', () => { const g = new THREE.Group(), ir = std('#4b4a4c', 0.45, 0.8); for (const q of [-1, 1]) { const u = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(q * 0.03, 0.0, 0.012), V(q * 0.022, -0.03, 0.03), V(-q * 0.004, -0.06, 0.045), V(-q * 0.016, -0.13, 0.075), V(-q * 0.012, -0.3, 0.14)]), 26, 0.0052, 9), ir); u.castShadow = true; g.add(u); } const h = buildHand('grip'); h.position.set(0, -0.3, 0.09); h.rotation.x = -0.2; h.rotation.z = 0.15; g.add(h); return g; }), ham = get('hammer', () => { const g = new THREE.Group(), q = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0105, 0.26, 14), std('#a9773f', 0.55)), h = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.06, 18), std('#8d9196', 0.3, 0.35)), h2 = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.04, 4), std('#8d9196', 0.3, 0.35)); q.position.y = -0.12; h.rotation.x = h2.rotation.x = Math.PI / 2; h.position.z = -0.012; h2.position.z = 0.036; g.add(q, h, h2); g.traverse(e => { e.castShadow = true; }); const f = buildHand('grip'); f.position.set(0, -0.21, -0.07); g.add(f); return g; }); only('tong', 'hammer'); if (!s) return;
      const r = s.root; r.updateWorldMatrix(true, false); const nz = new THREE.Vector3(0, 0, 1).transformDirection(r.matrixWorld), ny = new THREE.Vector3(0, 1, 0).transformDirection(r.matrixWorld), nx = new THREE.Vector3(1, 0, 0).transformDirection(r.matrixWorld); m.setFromMatrixPosition(r.matrixWorld);
      const tall = o.aspect() < 1; at(1.5, 1.05, 1.0, c); at(0.07, 0, -1, a).sub(at(0, 0, 0, b)).normalize(); cam.copy(m).addScaledVector(a, tall ? 0.58 : 0.46); cam.y += 0.06; look.copy(m); look.y -= 0.02;
      // Skon kommer glödande från ässjan, bränns på plats med rök och spikas sedan fast.
      const come = smooth(0.12, 0.27, t), glow = smooth(0.62, 0.36, t), press = t > 0.27 && t < 0.5; if (s.shoe) { const h = (1 - come) * 0.42; s.shoe.position.set((1 - come) * 0.12, -(1 - come) * 0.25, h); s.shoe.visible = t > 0.1; const sm = s.shoeM; sm.emissive.setRGB(1, 0.2 + 0.18 * glow, 0.03 * glow); sm.emissiveIntensity = 2.6 * glow * glow; }
      const off = smooth(0.46, 0.55, t); a.copy(m).addScaledVector(nz, (1 - come) * 0.42 + off * 0.3 + 0.004).addScaledVector(ny, -s.rz * 0.55 - (1 - come) * 0.25 - off * 0.3).addScaledVector(nx, (1 - come) * 0.12); tong.position.copy(a); orient(tong, ny, nz); tong.visible = t > 0.1 && off < 0.98;
      if (press) { N.em += dt * 46; while (N.em > 1) { N.em--; const an = rnd(-0.6, 3.7); b.copy(m).addScaledVector(nx, Math.cos(an) * s.rx * 0.88).addScaledVector(ny, Math.sin(an) * s.rz * 0.88).addScaledVector(nz, 0.012); const g = rnd(0.7, 0.92); fx.add(b, V(rnd(-0.06, 0.06), rnd(0.18, 0.42), rnd(-0.06, 0.06)).addScaledVector(nz, 0.08), [g, g, g * 1.02], { a: 0.2, s: 0.013, life: 1.5, g: -0.12, gr: 0.075, dr: 0.7 }); } if (!N.ev) { N.ev = 1; sfx('hiss'); } }
      // Fyra slag med hammaren, ett på varje spik.
      const hk = clamp((t - 0.58) / 0.27, 0, 0.999) * 4, n = Math.floor(hk), f = hk - n, on = t > 0.55 && t < 0.88, an = [0.35, 2.8, 0.85, 2.3][n], sw = f < 0.6 ? 1 - smooth(0.25, 0.6, f) : smooth(0.6, 1, f); ham.visible = on; b.copy(m).addScaledVector(nx, Math.cos(an) * s.rx * 0.88).addScaledVector(ny, Math.sin(an) * s.rz * 0.88);
      d.copy(ny).addScaledVector(nz, 0.42 + sw * 0.75).multiplyScalar(1).normalize(); a.copy(b).addScaledVector(nz, 0.052 + sw * 0.15); ham.position.copy(a); orient(ham, d, nz); if (on && f > 0.58 && N.ev < n + 2) { N.ev = n + 2; sfx('tap'); for (let i = 0; i < 20; i++) fx.add(X.copy(b).addScaledVector(nz, 0.016), V(rnd(-1, 1), rnd(-0.2, 1.4), rnd(-1, 1)).addScaledVector(nz, rnd(0.2, 1.1)), [3.6, 1.7 + Math.random(), 0.45], { a: 1, s: 0.0016, st: 0.02, life: rnd(0.18, 0.5) }); }
    },
    vet(dt, t) {
      const st = get('steth', buildSteth), hand = get('vhand', () => buildHand('flat', 'vet')); only('steth', 'vhand'); const tall = o.aspect() < 1, come = smooth(0.02, 0.2, t) * smooth(1, 0.86, t); at(tall ? 1.95 : 1.55, 1.42, tall ? 1.5 : 1.22, cam); at(0.15, tall ? 1.22 : 1.24, tall ? 0.55 : 0.58, look);
      at(1, 0, 0, a).sub(at(0, 0, 0, b)).normalize(); at(0.292 + 0.45 * (1 - come), 1.1 - 0.3 * (1 - come), 0.36, c); c.y += Math.sin(N.t * 1.6) * 0.003; st.position.copy(c); orient(st, V(0, 1, 0), a); hand.position.copy(c).addScaledVector(a, 0.012); hand.position.y -= 0.05; orient(hand, V(0, 1, 0).addScaledVector(at(0, 0, 1, X).sub(at(0, 0, 0, Y)).normalize(), -0.35), a); hand.scale.setScalar(1.05);
      const beat = N.t % 0.95; if (t > 0.2 && t < 0.85 && N.t > N.ev) { N.ev = N.t + 0.95; sfx('heart'); for (let i = 0; i < 72; i++) { const q = i / 72 * 6.283, hx = Math.pow(Math.sin(q), 3), hy = (13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)) / 16; at(0, hy, hx, X).sub(at(0, 0, 0, Y)); fx.add(b.copy(c).addScaledVector(a, 0.03).addScaledVector(X, 0.05), X.multiplyScalar(0.3), [1.6, 0.42, 0.55], { a: 0.38, s: 0.013, life: 0.9, g: 0, dr: 0.9, gr: 0.004 }); } } void beat;
    } };
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  const api = { N, get on() { return N.on; }, get active() { return N.on || N.k > 0; }, get k() { return N.k; }, get lift() { return N.on ? N.lift : null; },
    update(dt, S) { const r = S.react, kind = r && r.nb && !r.other && S.mode === 'foot' ? r.nb : ''; N.S = S;
      if (kind && ACT[kind] && horse.skin) { if (!N.on || N.kind !== kind) { const l = (S.fx - S.x) * Math.cos(S.yaw) - (S.fz - S.z) * Math.sin(S.yaw); Object.assign(N, { on: true, kind, t: 0, init: false, side: l >= 0 ? 1 : -1, ev: 0, em: 0, hit: 0, lift: null }); root.visible = true; if (kind === 'wash' || kind === 'farrier') o.strip(true); }
        N.t += dt; ACT[kind](dt, clamp(r.t, 0, 1)); if (!N.init) { N.init = true; camS.copy(cam); camP.copy(cam); lookS.copy(look); } camS.lerp(cam, Math.min(1, dt * 5)); lookS.lerp(look, Math.min(1, dt * 6)); }
      else if (N.on) { N.on = false; N.lift = null; root.visible = false; if (N.kind === 'wash') horse.soak(0, 0); if (N.kind === 'wash' || N.kind === 'farrier') o.strip(false); if (N.kind === 'farrier') { const s = o.sole(N.side > 0 ? 0 : 1); if (s && s.shoe) { s.shoe.position.set(0, 0, 0); s.shoe.visible = true; s.shoeM.emissiveIntensity = 0; } } o.done(N.kind, N.side); }
      N.k = clamp(N.k + (N.on ? dt * 1.8 : -dt * 2), 0, 1); if (fx.L.length || fx.mesh.visible) fx.update(dt); },
    camera(tgtNow, clampTo) { if (N.k <= 0) { if (camera.near < 0.3) { camera.near = 0.3; camera.updateProjectionMatrix(); } return; } const e = N.k * N.k * (3 - 2 * N.k); a.copy(camS); clampTo(a, N.kind === 'farrier'); camP.copy(a); camera.position.lerp(a, e); tgtNow.lerp(lookS, e); const nr = N.kind === 'farrier' && N.k > 0.02 ? 0.07 : 0.3; if (camera.near !== nr) { camera.near = nr; camera.updateProjectionMatrix(); } camera.lookAt(tgtNow); camera.updateMatrixWorld(); } };
  return api;
}

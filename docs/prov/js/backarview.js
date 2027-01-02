// Klippblocken i backarna (backar.js): kantiga block med raka brottytor, i samma sten som resten av världens berg men ljusare.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise } from './util.js?v=1798900177';
import { stenMaterial } from './mark.js?v=1798900177';
import { thin } from './urval.js?v=1798900177';
import { vaggar } from './backar.js?v=1798900177';
import { addSten } from './stenar.js?v=1798900177';

// Ett brutet block: en kropp som begränsas av raka plan. Planen lutar mest åt sidorna, så att blocket får väggar och en flackare topp.
function klippa(seed, det) { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, R = rng(seed), C = [], v = new THREE.Vector3(), M = new Map(), pos = [], idx = [];
  const a0 = R() * 6.28; for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * 6.283 + (R() - 0.5) * 0.7, y = (R() - 0.3) * 0.5, k = Math.sqrt(1 - y * y); C.push([Math.cos(a) * k, y, Math.sin(a) * k, 0.6 + R() * 0.25]); } C.push([0, -1, 0, 0.7]);
  for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1 + R(), y = 0.6 + R() * 0.38, k = Math.sqrt(1 - y * y); C.push([Math.cos(a) * k, y, Math.sin(a) * k, 0.68 + R() * 0.24]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.35; for (const c of C) { const d = v.x * c[0] + v.y * c[1] + v.z * c[2]; if (d > 0.01) r = Math.min(r, c[3] / d); }
    r *= 1 + (noise(v.x * 3.1 + seed, v.y * 3.1 + v.z * 2.3 + 9) - 0.5) * 0.07; v.multiplyScalar(r); const key = [v.x, v.y, v.z].map(q => Math.round(q * 2000)).join(); let n = M.get(key); if (n === undefined) { n = pos.length / 3; M.set(key, n); pos.push(v.x, v.y, v.z); } idx.push(n); }
  return kantig(pos, idx); }
// Ljuset bryts skarpt där två brottytor möts och är mjukt inom en yta.
function kantig(pos, idx) { const i = new THREE.BufferGeometry(); i.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); i.setIndex(idx); const o = toCreasedNormals(i, 0.42); o.setAttribute('aWy', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count).fill(-999), 1)); o.computeBoundingSphere(); return o; }

export function buildBackar(scene, { KLIPPOR, STENAR, hojd, lite, shadow }) {
  const mat = stenMaterial(lite, 1.35), o = new THREE.Object3D();
  for (const rad of vaggar(hojd, !lite)) { const N = rad[0].K.length, pos = [], idx = []; for (const r of rad) for (const p of r.K) pos.push(p.x, p.y, p.z);
    for (let i = 0; i < rad.length - 1; i++) { if (rad[i].a < 0.02 && rad[i + 1].a < 0.02) continue; for (let j = 0; j < N - 1; j++) { const a = i * N + j, b = a + N; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const m = new THREE.Mesh(kantig(pos, idx), mat); m.castShadow = !!shadow; m.receiveShadow = true; m.userData.keep = true; scene.add(m); }
  const lagg = (list, det, seed, far, satt) => { for (let k = 0; k < 4; k++) { const L = list.filter(t => t.k === k); if (!L.length) continue; const geo = klippa(seed + k * 7, det), im = new THREE.InstancedMesh(geo, mat, L.length);
    L.forEach((t, i) => { o.rotation.set(0, 0, 0); satt(t); o.updateMatrix(); im.setMatrixAt(i, o.matrix); addSten(geo, o.matrix); }); im.castShadow = !!shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); thin(im, { pad: 0.1, far }); } };
  o.rotation.order = 'YXZ';
  lagg(KLIPPOR, lite ? 2 : 4, 301, 900, t => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.ry, 0); o.scale.set(t.b, t.h, t.d); });
  lagg(STENAR, lite ? 1 : 2, 401, lite ? 180 : 300, t => { o.position.set(t.x, t.y + t.s * 0.2, t.z); o.rotation.set((t.x * 7 % 1) * 0.4, t.ry, (t.z * 7 % 1) * 0.4); o.scale.set(t.s, t.s * 0.8, t.s * 0.9); });
}

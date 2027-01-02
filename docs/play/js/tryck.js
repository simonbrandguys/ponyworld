// Marken runt en hov som står: en liten ojämn vall av det som har tryckts undan, med några lösa kokor bredvid.
// Alla vallar ritas på en gång. De reser sig när hoven har stått en kort stund, ligger kvar när hästen går vidare och sjunker sedan undan.
import * as THREE from 'three';
import { rng } from './util.js?v=1798900098';

const KVAR = 14;   // så många sekunder ligger vallen kvar när hoven har lyfts
export function buildTryck(scene, lite) {
  const N = lite ? 24 : 48, SEG = lite ? 16 : 26, R = rng(77), P = [], C = [], I = [];
  // Vallens tvärsnitt: [avstånd från hoven, höjd, ljushet]. Insidan går brant ner längs hoven och utsidan flackt ner under marken.
  const SN = [[0.0, -0.05, 0.6], [0.008, 0.016, 0.8], [0.026, 0.028, 1.08], [0.052, 0.013, 1.0], [0.09, -0.02, 0.92]];
  const hog = [], ut = []; const rund = (v, i) => (v[(i + SEG - 1) % SEG] + 2 * v[i] + v[(i + 1) % SEG]) / 4, h0 = [], u0 = []; for (let i = 0; i < SEG; i++) { h0.push(0.1 + R() * 1.7); u0.push(0.45 + R() * 1.25); } for (let i = 0; i < SEG; i++) { hog.push(rund(h0, i)); ut.push(rund(u0, i)); }
  for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), bak = 1 + 0.25 * Math.max(0, -sa);   // lite mer bakom hoven
    for (const [d, h, l] of SN) { const q = d * ut[i], k = (0.9 + R() * 0.2) * l; P.push(ca * (0.066 + q), h > 0 ? h * hog[i] * bak : h, sa * (0.08 + q)); C.push(k, k, k); }
    const n = SN.length, a0 = i * n, b0 = ((i + 1) % SEG) * n; for (let j = 0; j < n - 1; j++) I.push(a0 + j, b0 + j + 1, a0 + j + 1, a0 + j, b0 + j, b0 + j + 1); }
  // Lösa kokor.
  for (let i = 0; i < (lite ? 5 : 9); i++) { const a = R() * 6.28, r = 0.125 + R() * 0.1, s = 0.005 + R() * 0.008, o = P.length / 3, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.15, k = 0.85 + R() * 0.3;
    for (const [u, v, w] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) { P.push(x + u * s * (0.8 + R() * 0.5), v * s * 1.2 - 0.002, z + w * s * (0.8 + R() * 0.5)); C.push(k, k, k); } I.push(o + 2, o + 3, o, o + 2, o, o + 4, o + 2, o + 4, o + 1, o + 2, o + 1, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), N); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; m.userData.keep = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); scene.add(m);
  const S = Array.from({ length: N }, () => ({ L: null, k: 0, t: 0, on: false })), o = new THREE.Object3D(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), nn = new THREE.Vector3(), q = new THREE.Quaternion(); let lev = 0;
  return { mesh: m,
    // Hoven L står på (x, y, z). hur: { ton: [r, g, b], hog, nx, nz } beskriver marken där. Anropas en gång, när hoven har ställt sig.
    satt(L, x, y, z, yaw, k, hur) { let s = S.find(v => v.k <= 0 && !v.on) || S.filter(v => !v.on).sort((a, b) => a.k - b.k)[0]; if (!s) return null; Object.assign(s, { L, x, y, z, yaw, s: k, hur, on: true, k: 0.001, sp: Math.random() < 0.5 ? -1 : 1 }); lev = 1; return s; },
    update(dt) { if (!lev) return; let n = 0; lev = 0;
      for (const s of S) { if (s.on && (s.sedan = (s.sedan || 0) + dt) > 0.5) s.on = false;   // hoven finns inte längre, till exempel när hästen har ridit ur bild
        if (s.on) s.k = Math.min(1, s.k + dt * 3.5); else s.k -= dt / KVAR; if (s.k <= 0) { s.k = 0; continue; } lev = 1;
        const e = Math.min(1, s.k * 1.6), w = s.hur; o.position.set(s.x, s.y - (1 - e) * 0.03, s.z); q.setFromUnitVectors(up, nn.set(w.nx, 1, w.nz).normalize()); o.quaternion.setFromAxisAngle(up, s.yaw + (s.sp < 0 ? Math.PI : 0)).premultiply(q); o.scale.set(s.s * (0.9 + 0.1 * e), s.s * w.hog * e, s.s * (0.9 + 0.1 * e)); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.setRGB(w.ton[0], w.ton[1], w.ton[2], THREE.SRGBColorSpace)); n++; }
      m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } };
}

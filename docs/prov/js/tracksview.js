// Ritar banorna, hindren och genvägarnas skyltar. Allt som ligger långt bort släcks.
import * as THREE from 'three';
import { JUMPS, heightAt, terrainAt, signTexture } from './world.js?v=1798893897';
import { STRAND, SKOG, CUTS, FJALLPTS } from './tracks.js?v=1798893897';
import { rng } from './util.js?v=1798893897';
import { fuse } from './urval.js?v=1798893897';

const V = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function buildTracks(scene, tr) {
  const M = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }), bark = M('#6b4a2e'), cut = M('#d8b98a'), moss = M('#5d7a3c'), stone = M('#8f8f8a'), stone2 = M('#7d7c74'), bleach = M('#c9bda6'), bleach2 = M('#b3a68d'), post = M('#7a5634'), white = M('#f7f3ea'),
    water = new THREE.MeshLambertMaterial({ color: '#5fa3bd', emissive: '#16323c', side: THREE.DoubleSide });
  const R = rng(515), things = [], mesh = (g, m, p, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const far = (g, x, z, r) => { g.visible = false; scene.add(g); things.push({ g, x, z, r }); return g; };
  // En stock mellan två punkter.
  const beam = (p, m, a, b, r0, r1, n = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = mesh(new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), n), m, p, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, V.copy(B).sub(A).normalize()); return o; };
  const boulder = (p, m, x, y, z, s, h) => { const o = mesh(new THREE.IcosahedronGeometry(1, 0), m, p, x, y, z); o.scale.set(s * (0.85 + R() * 0.3), h, s * (0.8 + R() * 0.3)); o.rotation.y = R() * 6; return o; };
  const sprite = (text, size, bg = '#fffaf0') => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d'); c.fillStyle = bg; c.beginPath(); c.arc(48, 48, 44, 0, 7); c.fill(); c.strokeStyle = '#3a2a1c'; c.lineWidth = 6; c.stroke(); c.fillStyle = '#3a2a1c'; c.font = 'bold 58px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 48, 52);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.setScalar(size); return s; };
  const rings = {};
  for (const j of JUMPS) {
    if (!j.wild) continue;
    const g = far(new THREE.Group(), j.x, j.z, 260), y0 = heightAt(j.x, j.z), w = j.hw, h = j.h;
    g.position.set(j.x, y0, j.z); g.rotation.y = Math.atan2(j.nx, j.nz);
    // marken i hindrets egna mått, så att delarna följer lutningen
    const gy = (x, z) => heightAt(j.x + x * j.nz + z * j.nx, j.z - x * j.nx + z * j.nz) - y0;
    if (j.kind === 'log') {
      const r = Math.min(0.4, h * 0.45), top = Math.max(0.14, (h - r * 2) / 2 + 0.04);
      beam(g, bark, [-w - 0.3, gy(-w, 0) + r, 0], [w + 0.3, gy(w, 0) + r, 0], r * 1.06, r * 0.94, 10);
      for (const s of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(r * 0.88, 10), cut, g, s * (w + 0.31), gy(s * w, 0) + r, 0); e.rotation.y = (s * Math.PI) / 2; }
      if (h > r * 2 + 0.12) beam(g, bark, [-w, gy(-w, 0) + h - top, 0.06], [w, gy(w, 0) + h - top, -0.05], top, top * 0.9);
      for (let k = 0; k < 3; k++) { const x = (R() - 0.5) * w * 1.6; const o = boulder(g, moss, x, gy(x, 0) + r * 1.75, 0.12, 0.4, 0.09); o.castShadow = false; }
      for (const s of [-1, 1]) for (const q of [-0.45, 0.45]) beam(g, post, [s * (w - 0.35), gy(s * w, q) - 0.2, q], [s * (w - 0.35), gy(s * w, q) + r * 1.5, q * 0.9], 0.07, 0.06, 6);
    } else if (j.kind === 'wall') {
      const rows = 3;
      for (let r = 0; r < rows; r++) for (let k = 0; k < 7; k++) { const x = -w + (2 * w * (k + 0.5 + (r % 2 ? 0.3 : 0))) / 7.3, o = mesh(new THREE.BoxGeometry((2 * w) / 7 - 0.03, h / rows - 0.02, 0.6 - r * 0.06 + R() * 0.1), R() > 0.5 ? stone : stone2, g, x, gy(x, 0) + (h * (r + 0.5)) / rows, 0); o.rotation.y = (R() - 0.5) * 0.14; }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) boulder(g, k % 2 ? stone : stone2, s * (w + 0.35 + k * 0.7), gy(s * (w + 0.35 + k * 0.7), 0) + 0.12, (R() - 0.5) * 0.5, 0.5 - k * 0.1, 0.42 - k * 0.1);
    } else if (j.kind === 'back') {
      // En smal bäck som rinner tvärs över, med höga stenkanter där man hoppar och låga där man kan vada.
      const pos = [], idx = [], N = 26, L = 13; for (let i = 0; i <= N; i++) { const x = -L + (2 * L * i) / N, c = Math.sin(x * 0.35) * 0.9 * Math.min(1, Math.max(0, (Math.abs(x) - 2.6) / 3)), b = 0.62 * Math.min(1, (L - Math.abs(x)) / 2.5 + 0.05); for (const s of [-1, 1]) pos.push(x, gy(x, c + s * b) + 0.07, c + s * b); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals(); const wm = mesh(wg, water, g, 0, 0, 0); wm.castShadow = false;
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const x = -w + (2 * w * (k + 0.5)) / 6; boulder(g, (k + s) % 2 ? stone : stone2, x, gy(x, s * 0.86) + h * 0.3, s * 0.86, 0.4, h * 0.6); }
      for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = s * (w + 0.9 + k * 1.15), q = R() > 0.5 ? 1 : -1; boulder(g, stone2, x, gy(x, q) + 0.03, q * (0.95 + R() * 0.5) + Math.sin(x * 0.35) * 0.9 * Math.min(1, Math.max(0, (Math.abs(x) - 2.6) / 3)), 0.2 + R() * 0.14, 0.14); }
    } else {
      // Drivved: vita, krokiga stockar som havet har lagt på hög.
      const n = Math.ceil(h / 0.36), r = h / (2 * n);
      for (let i = 0; i < n; i++) for (let q = 0; q < (i < n - 1 ? 2 : 1); q++) { const y = r * (2 * i + 1), z = i < n - 1 ? (q - 0.5) * r * 2 : 0, a = (R() - 0.5) * 0.16, mx = (R() - 0.5) * 2, m = (i + q) % 2 ? bleach : bleach2, e = w + 0.35 - R() * 0.5, d = (R() - 0.5) * 0.12;
        beam(g, m, [-e, gy(-e, z) + y, z - a], [mx, gy(mx, z) + y, z + d], r * 1.05, r * 1.1); beam(g, m, [mx, gy(mx, z) + y, z + d], [e, gy(e, z) + y, z + a], r * 1.1, r * 0.8); }
      for (let k = 0; k < 5; k++) { const x = (R() - 0.5) * w * 1.8, s = R() > 0.5 ? 1 : -1; beam(g, bleach, [x, gy(x, 0) + h * 0.35, s * 0.1], [x + (R() - 0.5) * 0.9, gy(x, 0) + h * (0.5 + R() * 0.3), s * (0.5 + R() * 0.3)], 0.06, 0.025, 5); }
      for (const s of [-1, 1]) beam(g, bleach2, [s * (w + 0.1), gy(s * w, 0.5) - 0.2, 0.45], [s * (w + 0.3), gy(s * w, 0) + h + 0.35, -0.1], 0.1, 0.05, 6);
    }
    if (j.order) {
      const p = sprite(String(j.order), 0.8); p.position.set(w + 0.75, gy(w + 0.75, 0) + 2.15, 0); beam(g, white, [w + 0.75, gy(w + 0.75, 0) - 0.2, 0], [w + 0.75, gy(w + 0.75, 0) + 1.8, 0], 0.06, 0.05, 6); g.add(p);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.72, 24), new THREE.MeshBasicMaterial({ color: '#ffd34d', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); ring.position.set(0, h + 1.5, 0); ring.visible = false; g.add(ring); rings[j.order] = ring;
    }
  }
  // Skyltar med namn, läsbara från båda håll.
  const signs = [], sign = (g, text, col, x, y, z, w) => { const m = new THREE.MeshBasicMaterial(), o = { m, text, lang: null }; signs.push(o); for (const s of [0, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), m); p.position.set(x, y, z + (s ? 0.05 : -0.05)); p.rotation.y = s ? 0 : Math.PI; g.add(p); } mesh(new THREE.BoxGeometry(w + 0.12, w / 4 + 0.12, 0.07), M(col), g, x, y, z); };
  // En port med två höga stolpar, namnskylt och vimplar. Bredden är måttet mellan stolparna.
  const flags = [], gate = (x, z, yaw, wid, text, col, mark) => {
    const g = far(new THREE.Group(), x, z, 420), y0 = terrainAt(x, z), sx = Math.cos(yaw), sz = -Math.sin(yaw); g.position.set(x, y0, z); g.rotation.y = yaw;
    for (const s of [-1, 1]) { const y = terrainAt(x + (sx * s * wid) / 2, z + (sz * s * wid) / 2) - y0, px = (s * wid) / 2; beam(g, white, [px, y - 0.3, 0], [px, y + 5, 0], 0.11, 0.08);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.95).translate(0.85, 0, 0), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); f.position.set(px, y + 4.4, 0); g.add(f); flags.push(f);
      if (mark) for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if ((a + b) % 2) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.32), new THREE.MeshLambertMaterial({ color: '#fff', side: THREE.DoubleSide })); c.position.set(0.17 + a * 0.34, (b - 1) * 0.32, 0.01); f.add(c); const d = c.clone(); d.position.z = -0.01; f.add(d); } }
    const by = Math.max(terrainAt(x + (sx * wid) / 2, z + (sz * wid) / 2), terrainAt(x - (sx * wid) / 2, z - (sz * wid) / 2)) - y0;
    if (wid < 14) { beam(g, white, [-wid / 2, by + 3.8, 0], [wid / 2, by + 3.8, 0], 0.08, 0.08); } else if (text) { beam(g, post, [-wid / 2 - 2.4, -0.3, 0], [-wid / 2 - 2.4, 2.1, 0], 0.1, 0.1); sign(g, text, col, -wid / 2 - 2.4, 2.5, 0, 3.4); }
    return g;
  };
  const P = STRAND.pts, A = P[0], B = P[P.length - 1];
  gate(A[0], A[1], Math.PI / 2, 26, '', STRAND.col, true); gate(B[0], B[1], Math.PI / 2, 26, STRAND.name, STRAND.col, true);
  gate(SKOG.gate[0], SKOG.gate[1], SKOG.gate[2], 7, SKOG.name, SKOG.col, true);
  // Små stolpar längs vägen med färgat band. Bitar på ungefär hundra meter släcks var för sig.
  const pg = new THREE.CylinderGeometry(0.06, 0.07, 1.15, 6).translate(0, 0.5, 0), bg = new THREE.CylinderGeometry(0.085, 0.085, 0.22, 6).translate(0, 0.92, 0), mm = new THREE.Matrix4();
  const poles = (pts, col, step, off) => { const out = []; let left = step * 0.5; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az) || 1; while (left < l) { const f = left / l, s = out.length % 2 ? 1 : -1; out.push([ax + (bx - ax) * f + ((bz - az) / l) * off * s, az + (bz - az) * f - ((bx - ax) / l) * off * s]); left += step; } left -= l; }
    const bm = M(col); for (let i = 0; i < out.length; i += 6) { const part = out.slice(i, i + 6), g = new THREE.Group(), a = new THREE.InstancedMesh(pg, white, part.length), b = new THREE.InstancedMesh(bg, bm, part.length); part.forEach(([x, z], k) => { mm.makeTranslation(x, heightAt(x, z), z); a.setMatrixAt(k, mm); b.setMatrixAt(k, mm); }); a.computeBoundingSphere(); b.computeBoundingSphere(); g.add(a, b); const c = part[part.length >> 1]; far(g, c[0], c[1], 210); } };
  poles(SKOG.pts, SKOG.col, 30, 2.9); poles(FJALLPTS, '#7a4fb0', 34, 2.6);
  for (const c of CUTS) { poles(c.pts, '#e0a92b', 45, 3);
    for (const [k, n] of [[0, c.to], [c.pts.length - 1, c.from]]) { const a = c.pts[k], b = c.pts[k ? k - 1 : 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, x = a[0] + ux * 7 - uz * 3.4, z = a[1] + uz * 7 + ux * 3.4, g = far(new THREE.Group(), x, z, 260); g.position.set(x, heightAt(x, z), z); g.rotation.y = Math.atan2(ux, uz);
      beam(g, post, [0, -0.3, 0], [0, 1.5, 0], 0.09, 0.08, 6); sign(g, 'Genväg', '#e0a92b', 0, 2.5, 0, 2.4); sign(g, n, '#7a5634', 0, 1.8, 0, 2.4); } }
  for (const t of things) fuse(t.g, [...flags, ...Object.values(rings)]);
  let T = 0, acc = 9;
  return { things, rings,
    update(dt, x, z, next, lang) {
      T += dt; acc += dt; for (const k in rings) rings[k].visible = +k === next;
      for (const f of flags) f.rotation.y = Math.sin(T * 1.7 + f.position.x) * 0.35 + 0.3;
      if (acc < 0.3) return; acc = 0;
      for (const t of things) t.g.visible = Math.hypot(t.x - x, t.z - z) < t.r;
      for (const s of signs) if (s.lang !== lang) { s.lang = lang; if (s.m.map) s.m.map.dispose(); s.m.map = signTexture(tr(s.text)); s.m.needsUpdate = true; }
    } };
}

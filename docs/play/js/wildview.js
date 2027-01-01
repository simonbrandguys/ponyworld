// Det som syns av de levande ytorna: gärdsgårdarna, höladorna, hässjorna och stenmurarna. Formen och reglerna finns i wild.js och world.js.
import * as THREE from 'three';
import { thin } from './urval.js?v=1798815797';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kit, mats } from './build.js?v=1798815797';
import { ditherLod } from './fx.js?v=1798815797';
import { rng } from './util.js?v=1798815797';

// ---------- Gärdsgårdar och stenmurar ----------
// Många likadana delar ritas ihop, ruta för ruta. Nära används den fina delen, längre bort en enkel, och de tonas över i varandra.
function pieces(scene, near, far, mat, items, dn, df, cast) {
  const CS = 160, cells = new Map(), o = new THREE.Object3D(), col = new THREE.Color(), R = rng(items.length + 5), list = [], B = 14, mn = ditherLod(mat, new THREE.Vector4(0, dn, B, B)), mf = ditherLod(mat, new THREE.Vector4(dn, df, B, 40)); o.rotation.order = 'YXZ';
  for (const t of items) { const k = Math.floor(t.x / CS) + ',' + Math.floor(t.z / CS); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
  for (const a of cells.values()) { let cx = 0, cz = 0; const ms = [near, far].map((g, i) => { const m = new THREE.InstancedMesh(g, i ? mf : mn, a.length); m.castShadow = cast && !i; m.receiveShadow = !i; m.visible = false; return m; });
    a.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.pitch || 0, t.ry, 0); o.scale.set(1, t.sy || 1, t.sz || 1); o.updateMatrix(); const v = 0.82 + R() * 0.3; for (const m of ms) { m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setRGB(v, v, v * 0.98)); } cx += t.x / a.length; cz += t.z / a.length; });
    let rr = 0; for (const t of a) rr = Math.max(rr, Math.hypot(t.x - cx, t.z - cz)); ms.forEach((m, i) => { m.computeBoundingSphere(); scene.add(m); thin(m, { far: i ? df + 41 : dn + B + 1, pad: 0.1 }); }); list.push({ ms, x: cx, z: cz, r: rr + 4 }); }
  return (x, z) => { for (const c of list) { const d = Math.hypot(c.x - x, c.z - z); c.ms[0].visible = d - c.r < dn + B; c.ms[1].visible = d + c.r > dn && d - c.r < df + 40; } };
}
const paint = (g, r, gg, b) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const lin = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
// En del av en mur: runda, ojämna stenar i tre varv. Delen är fyra meter lång och ligger längs z.
function wallPiece(simple) {
  const R = rng(404), out = [], stone = (x, y, z, sx, sy, sz) => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const h = Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7 + x * 3 + z * 5) * 0.12; p.setXYZ(i, p.getX(i) * (1 + h), Math.max(-0.75, Math.min(0.72, p.getY(i) * (1 + h))), p.getZ(i) * (1 - h)); } g.rotateY(R() * 6); g.scale(sx, sy, sz); g.translate(x, y, z); g.computeVertexNormals(); const v = 0.3 + R() * 0.2, m = R() > 0.7 && y > 0.4 ? 0.6 : 1; out.push(paint(g, v * m * 1.02, v * (m < 1 ? 0.8 : 1), v * 0.94 * m)); };
  if (simple) { const g = new THREE.BoxGeometry(0.66, 0.85, 4.1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.7); g.translate(0, 0.3, 0); g.computeVertexNormals(); return paint(g, 0.4, 0.41, 0.35); }
  for (let i = 0; i < 6; i++) stone((R() - 0.5) * 0.12, 0.08, -1.7 + i * 0.68, 0.42, 0.34, 0.4); for (let i = 0; i < 6; i++) stone((R() - 0.5) * 0.14, 0.42, -1.95 + i * 0.7 + R() * 0.1, 0.34, 0.25, 0.39); for (let i = 0; i < 5; i++) stone((R() - 0.5) * 0.12, 0.68, -1.6 + i * 0.8, 0.27, 0.17, 0.42);
  return mergeGeometries(out, false);
}
// En del av en gärdsgård: par av störar med sneda slanor emellan, som i en gammal hagmark. Fyra meter lång, längs z.
function polePiece(simple) {
  const out = [], pole = (ax, ay, az, bx, by, bz, r, c) => { const A = new THREE.Vector3(ax, ay, az), B = new THREE.Vector3(bx, by, bz), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r * 0.8, r, L, simple ? 3 : 5, 1, true).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); out.push(paint(g, ...lin(c))); };
  const greys = ['#9a9184', '#8a8174', '#a89d8b', '#7d7568'];
  for (const z of simple ? [-1] : [-2, 0]) for (const s of [-1, 1]) pole(s * 0.1, -0.35, z, s * 0.07, 1.5 + s * 0.06, z + 0.05, simple ? 0.05 : 0.04, greys[s + 1]);
  const n = simple ? 3 : 7; for (let i = 0; i < n; i++) { const z = -2 + (4 * i) / n; pole(0, 0.12, z - 0.6, 0.02 * (i % 2 ? 1 : -1), 1.24, z + 2.0, simple ? 0.075 : 0.042, greys[i % 4]); }
  return mergeGeometries(out, false);
}
export function buildWild(scene, W) {
  const { terrainAt, lite } = W, up = [], y = p => terrainAt(p[0], p[1]);
  const piece = ({ a, b }) => { const ya = y(a), yb = y(b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y: (ya + yb) / 2, ry: Math.atan2(b[0] - a[0], b[1] - a[1]), pitch: -Math.atan2(yb - ya, L), sz: Math.hypot(L, yb - ya) / 4 }; };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), matF = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  up.push(pieces(scene, wallPiece(false), wallPiece(true), mat, W.WALLP.map(piece), lite ? 38 : 75, lite ? 330 : 700, !lite));
  up.push(pieces(scene, polePiece(false), polePiece(true), matF, W.FENCEP.map(piece), lite ? 38 : 75, lite ? 330 : 600, !lite));
  // Höladorna: grånat timmer med glesa väggar och hö i luckan, och hässjor med hö på tork.
  const M = mats(), grey = new THREE.MeshLambertMaterial({ color: '#8b8072' }), grey2 = new THREE.MeshLambertMaterial({ color: '#746a5d' }), hay = mats().hay, farms = [];
  for (const f of W.HAYS) { const g = new THREE.Group(), K = kit(), b = f.barn, p = f.at(b.u, b.v), y0 = terrainAt(p[0], p[1]), hw = b.hw, hd = b.hd, H = 2.5, RISE = 1.6; g.position.set(p[0], y0, p[1]); g.rotation.y = f.ry;
    for (const s of [-1, 1]) for (const t of [-1, 1]) K.box(0.7, 1.7, 0.7, M.stone, s * (hw - 0.3), -0.45, t * (hd - 0.3));
    K.box(hw * 2 - 0.12, H, hd * 2 - 0.12, M.dark, 0, 0.4 + H / 2, 0);
    for (let i = 0; i * 0.27 < H; i++) { const yy = 0.55 + i * 0.27, m = i % 3 ? grey : grey2; for (const s of [-1, 1]) { if (s > 0 && yy < 2.35) { for (const q of [-1, 1]) K.box(hw - 0.85, 0.21, 0.18, m, q * (hw / 2 + 0.52), yy, hd); } else K.box(hw * 2 + 0.5, 0.21, 0.18, m, 0, yy, s * hd); K.box(0.18, 0.21, hd * 2 + 0.5, m, s * hw, yy + 0.12, 0); } }
    K.box(1.9, 1.35, 0.3, hay, 0, 1.1, hd - 0.02); for (let i = 0; i < 7; i++) K.box(0.5, 0.12, 0.2, hay, -0.8 + i * 0.27, 0.5 + (i % 3) * 0.1, hd + 0.16 + (i % 2) * 0.1, 0.3, i, 0.2);
    const sl = Math.atan2(RISE, hd), L = Math.hypot(RISE, hd) + 0.6; for (const s of [-1, 1]) { K.box(hw * 2 + 1.0, 0.13, L, M.shingle, 0, 0.4 + H + RISE - (L / 2) * Math.sin(sl) + 0.08, s * (L / 2) * Math.cos(sl), s * sl); const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, RISE); sh.lineTo(-hd, 0); K.add(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }), grey2, s * (hw - (s > 0 ? 0.05 : -0.05)), 0.4 + H, 0, 0, s * Math.PI / 2); }
    K.box(hw * 2 + 1.1, 0.16, 0.3, grey2, 0, 0.4 + H + RISE + 0.12, 0); K.build(g, !lite); g.traverse(o => { o.userData.keep = true; });
    scene.add(g); const K2 = kit(), g2 = new THREE.Group(); g2.position.copy(g.position); g2.rotation.y = f.ry; const rel = (u, v) => { const q = f.at(u, v); return terrainAt(q[0], q[1]) - y0; };
    for (const r of f.racks) { const n = Math.round(r.len / 1.8); for (let i = 0; i <= n; i++) { const v = r.v - r.len / 2 + (r.len * i) / n, h = rel(r.u, v); K2.box(0.09, 2.1, 0.09, grey, r.u - b.u, h + 0.95, v - b.v, 0, 0, i % 2 ? 0.08 : -0.08); if (i === n) continue; const vm = v + r.len / n / 2, hm = rel(r.u, vm);
        for (let k = 0; k < 3; k++) { const gg = new THREE.CylinderGeometry(0.16 + 0.1 * (k === 2 ? 0 : 1), 0.34 - 0.04 * k, 0.66, 7); gg.scale(1, 1, (r.len / n) * 1.75); K2.add(gg, hay, r.u - b.u + ((i + k) % 2 ? 0.03 : -0.03), hm + 0.55 + k * 0.5, vm - b.v); } } }
    K2.build(g2, !lite); scene.add(g2); farms.push({ g, g2, x: p[0], z: p[1] }); }
  up.push((x, z) => { for (const f of farms) { const d = Math.hypot(f.x - x, f.z - z); f.g.visible = d < (lite ? 520 : 1100); f.g2.visible = d < (lite ? 180 : 320); } });
  return { update(x, z) { for (const u of up) u(x, z); } };
}

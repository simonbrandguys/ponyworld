// Det som syns av de levande ytorna: granarna, gärdsgårdarna, höladorna, hässjorna och stenmurarna. Formen och reglerna finns i wild.js och world.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { kit, mats } from './build.js?v=1798721345';
import { backlit, ditherLod } from './fx.js?v=1798721345';
import { rng, lerp } from './util.js?v=1798721345';

// ---------- Granen ----------
// Kjolar av grenar som hänger ner över varandra. Varje kjol är en kon vars kant är målad som barr, så att silhuetten blir taggig och mjuk.
function boughTex() {
  const W = 512, H = 256, cv = document.createElement('canvas'), R = rng(61); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.clearRect(0, 0, W, H); c.lineCap = 'round';
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#12291a'); gr.addColorStop(0.55, '#1c3d25'); gr.addColorStop(1, '#2a5530'); c.fillStyle = gr; c.fillRect(0, 0, W, H * 0.5);
  // Grenarna: en kvist med korta barr åt båda håll. De bakre är mörka, de främre ljusare mot spetsen.
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 13; i++) { const x0 = ((i + layer * 0.37 + R() * 0.4) / 13) * W, len = H * (0.66 + 0.1 * layer + R() * 0.2), dx = (R() - 0.5) * 26;
    for (const ox of [-W, 0, W]) for (let t = 0.06; t < 1; t += 0.022) { const x = x0 + ox + dx * t, y = len * t, w = (5 + 23 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.18))) * (1 - t * 0.35), k = (layer / 2) * 0.55 + t * 0.45, j = ((i * 7 + t * 100) % 5) * 2;
      c.strokeStyle = `rgb(${26 + k * 50 + j | 0},${58 + k * 74 + j | 0},${36 + k * 30 + j | 0})`; c.lineWidth = 3.1; c.beginPath(); c.moveTo(x - w, y + w * 0.62); c.lineTo(x, y); c.lineTo(x + w, y + w * 0.62); c.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false; return t;
}
function barkTex() { const cv = document.createElement('canvas'), R = rng(9); cv.width = 32; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#5a4436'; c.fillRect(0, 0, 32, 64); for (let i = 0; i < 90; i++) { c.fillStyle = R() > 0.5 ? 'rgba(30,20,14,0.5)' : 'rgba(150,120,96,0.35)'; c.fillRect(R() * 32, R() * 64, 2, 4 + R() * 9); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function spruceModel(wind) {
  const skirts = (n, seg) => { const P = [], N = [], U = [], I = [], R = rng(17), H = 5.4;
    for (let k = 0; k < n; k++) { const f = k / (n - 1), y0 = 0.95 + (H - 0.95) * Math.pow(f, 0.92), r = 1.32 * Math.pow(1 - f, 0.82) + 0.13, drop = (0.62 + 0.5 * r) * (n < 8 ? 1.3 : 1), b = P.length / 3, tw = R() * 6.28, u0 = R();
      for (let i = 0; i <= seg; i++) { const a = tw + (i / seg) * 6.2832, j = i % seg, q = 0.86 + 0.28 * Math.abs(Math.sin(j * 2.4 + k * 1.7)), ca = Math.cos(a), sa = Math.sin(a), sag = 0.12 * Math.sin(j * 3.1 + k);
        const tr = k === n - 1 ? 0.004 : 0.05; P.push(ca * tr, y0 + (k === n - 1 ? 0.42 : 0.16), sa * tr, ca * r * q, y0 - drop * 0.62 + sag, sa * r * q); N.push(ca * 0.5, 0.86, sa * 0.5, ca * 0.86, 0.5, sa * 0.86); const u = u0 + (i / seg) * Math.max(1, Math.round(r * 1.7)); U.push(u, 0.02, u, 1); if (i) { const q2 = b + i * 2; I.push(q2 - 2, q2, q2 - 1, q2, q2 + 1, q2 - 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
  const map = boughTex(), leaf = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide }), bark = new THREE.MeshLambertMaterial({ map: barkTex() });
  leaf.onBeforeCompile = s => { s.uniforms.uWind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float wph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;\n#else\n float wph = 0.0;\n#endif\n float wk = max(0.0, position.y) * 0.018 + length(position.xz) * 0.02; transformed.x += sin(uWind * 1.3 + wph + position.y * 0.6) * wk; transformed.z += cos(uWind * 1.0 + wph * 1.3 + position.x) * wk * 0.7;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= 0.62 + 0.62 * vMapUv.y;'); };   // mörkt in mot stammen, ljust i spetsarna
  leaf.customProgramCacheKey = () => 'gran'; backlit(leaf, 0.5);
  const trunk = new THREE.CylinderGeometry(0.03, 0.15, 5, 7, 1, true); trunk.translate(0, 2.4, 0);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42 }), trunkS = new THREE.CylinderGeometry(0.05, 0.15, 2.4, 4, 1, true); trunkS.translate(0, 1.1, 0);
  const full = [{ geo: trunk, mat: bark, tint: false, depth: null }, { geo: skirts(12, 9), mat: leaf, tint: true, depth }];
  full.simple = [{ geo: trunkS, mat: bark, tint: false, depth: null }, { geo: skirts(7, 7), mat: leaf, tint: true, depth }];
  return full;
}

// ---------- Gärdsgårdar och stenmurar ----------
// Många likadana delar ritas ihop, ruta för ruta. Nära används den fina delen, längre bort en enkel, och de tonas över i varandra.
function pieces(scene, near, far, mat, items, dn, df, cast) {
  const CS = 160, cells = new Map(), o = new THREE.Object3D(), col = new THREE.Color(), R = rng(items.length + 5), list = [], B = 14, mn = ditherLod(mat, new THREE.Vector4(0, dn, B, B)), mf = ditherLod(mat, new THREE.Vector4(dn, df, B, 40)); o.rotation.order = 'YXZ';
  for (const t of items) { const k = Math.floor(t.x / CS) + ',' + Math.floor(t.z / CS); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); }
  for (const a of cells.values()) { let cx = 0, cz = 0; const ms = [near, far].map((g, i) => { const m = new THREE.InstancedMesh(g, i ? mf : mn, a.length); m.castShadow = cast && !i; m.receiveShadow = !i; m.visible = false; return m; });
    a.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.pitch || 0, t.ry, 0); o.scale.set(1, t.sy || 1, t.sz || 1); o.updateMatrix(); const v = 0.82 + R() * 0.3; for (const m of ms) { m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setRGB(v, v, v * 0.98)); } cx += t.x / a.length; cz += t.z / a.length; });
    let rr = 0; for (const t of a) rr = Math.max(rr, Math.hypot(t.x - cx, t.z - cz)); for (const m of ms) { m.computeBoundingSphere(); scene.add(m); } list.push({ ms, x: cx, z: cz, r: rr + 4 }); }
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
  const M = mats(), grey = new THREE.MeshLambertMaterial({ color: '#8b8072' }), grey2 = new THREE.MeshLambertMaterial({ color: '#746a5d' }), hay = new THREE.MeshLambertMaterial({ color: '#c2ab5a' }), farms = [];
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

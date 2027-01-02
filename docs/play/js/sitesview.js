// Det som syns av ruinerna, grottorna, tornen, rastplatserna och de hemliga platserna. Formen och reglerna finns i sites.js.
import * as THREE from 'three';
import { kit, mats, NIGHT } from './build.js?v=1798889464';
import { addSten } from './stenar.js?v=1798889464';
import { clamp, lerp, rng, noise } from './util.js?v=1798889464';
import { WALLS, BLOCKS, STONES, RING, BORG, KYRKA, TOWER, TOWERS, RESTS, CAVES, CHEST, GLANTA, ISSJO, VRAK } from './sites.js?v=1798889464';

export function buildSites(scene, W) {
  const { terrainAt, lite } = W, BM = mats(), R = rng(8181), T = { value: 0 };
  const keep = (o, d) => o.traverse(q => { q.userData.keep = true; if (d) q.userData.far = d; });
  const nearList = [], fr = lite ? 260 : 600;   // det som är smått ritas bara på nära håll
  const place = (x, y, z, fn, far) => { const g = new THREE.Group(), K = kit(); g.position.set(x, y, z); fn(K, g); K.build(g, !lite); keep(g); scene.add(g); if (far) nearList.push({ g, x, z, d: far }); return g; };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const moss = L('#5f7a3c'), old = BM.stone.clone(); old.userData = { ...BM.stone.userData }; old.color.setRGB(1.55, 1.48, 1.36);
  // En lös sten i en grupp som står på (ox, oy, oz). Den blir solid med sin riktiga form.
  const _f = new THREE.Matrix4(), losSten = (K, ox, oy, oz, g, ...a) => { K.add(g, ...a); addSten(g, _f.makeTranslation(ox, oy, oz)); };
  const rockM = L('#a0988b', { flatShading: true }), darkRock = L('#4a423d', { flatShading: true }), sandRock = L('#9c9284', { flatShading: true });
  const lump = (s, seed) => { const g = new THREE.IcosahedronGeometry(s, lite ? 0 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.5 * noise(p.getX(i) / s * 1.7 + seed, p.getY(i) / s * 1.7 + p.getZ(i) / s * 1.3 + seed * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };

  // ---------- Murarna ----------
  // Varje mur byggs av korta bitar med olika höjd, så att krönet ser sönderrasat ut, med mossa på toppen och nedfallna stenar vid foten.
  const wall = (K, w, ox, oy, oz) => { const dx = w.x2 - w.x1, dz = w.z2 - w.z1, len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 1.5)), a = Math.atan2(dx, dz), sm = w.fh || w.rail;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = w.x1 + dx * t, z = w.z1 + dz * t, gy = terrainAt(x, z), v = noise(x * 0.31 + 4, z * 0.31 + 9), h = sm ? w.h * (0.92 + v * 0.16) : w.h * clamp(0.55 + v * 0.75 + (i === 0 || i === n - 1 ? -0.08 : 0), 0.45, 1.12), y = gy - oy;
      K.box(w.r * 2, h + 0.8, len / n + 0.05, old, x - ox, y + h / 2 - 0.4, z - oz, 0, a);
      if (!w.rail && v > 0.42) K.box(w.r * 2 + 0.06, 0.12, len / n * 0.96, moss, x - ox, y + h + 0.02, z - oz, 0, a);
      if (!sm && R() < 0.4) { const sd = R() < 0.5 ? -1 : 1, q = 0.25 + R() * 0.4, ex = x + Math.cos(a) * sd * (w.r + 0.35), ez = z - Math.sin(a) * sd * (w.r + 0.35); losSten(K, ox, oy, oz, lump(q, i + x), rockM, ex - ox, terrainAt(ex, ez) - oy + q * 0.4, ez - oz); } } };
  const near = (o, r) => WALLS.filter(w => !w.horse && !w.bar && Math.hypot((w.x1 + w.x2) / 2 - o.x, (w.z1 + w.z2) / 2 - o.z) < r);
  place(BORG.x, BORG.y, BORG.z, K => { for (const w of near(BORG, 45)) wall(K, w, BORG.x, BORG.y, BORG.z);
    const X = BORG.hx, Z = BORG.hz;
    // Porten: två pelare och en båge av stenar som står kvar
    for (const s of [-1, 1]) K.box(2.4, 7.2, 1.7, old, X, 3, s * 4.1); for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; K.box(2, 1.0, 1.55, old, X, 6 + Math.sin(a) * 2.6, Math.cos(a) * 3.9, a - Math.PI / 2); }
    for (const s of [-1, 1]) K.box(0.1, 2.6, 1.3, BM.f4, X + 1.28, 4.6, s * 4.1);   // två blekta fanor
    // Tornets golv och en rest av en trappa
    for (let i = 0; i < 9; i++) K.box(1.5, 0.35, 0.9, old, X - 5 + Math.cos(-2.2 + i * 0.4) * 3.7, 0.2 + i * 0.55, -Z + 5 + Math.sin(-2.2 + i * 0.4) * 3.7, 0, -(-2.2 + i * 0.4));
    const b = BLOCKS.find(q => q.kind === 'well'), bx = b.x - BORG.x, bz = b.z - BORG.z; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; K.box(0.35, 1.0, 0.72, old, bx + Math.cos(a) * 1.25, 0.45, bz + Math.sin(a) * 1.25, 0, -a); } K.cyl(1.1, 1.1, 0.05, BM.dark, bx, 0.35, bz, 14);
    for (const s of [-1, 1]) K.box(0.16, 2.5, 0.16, BM.wood, bx + s * 1.3, 1.6, bz); K.cyl(0.09, 0.09, 2.6, BM.woodL, bx, 2.5, bz, 7, 0, 0, Math.PI / 2); K.cyl(0.02, 0.02, 1.2, BM.iron, bx, 1.9, bz, 4); K.cyl(0.2, 0.16, 0.3, BM.wood, bx, 1.25, bz, 9);
    // Källarens valv
    { const m = -626 - BORG.z; for (const s of [-1, 1]) K.box(0.7, 5.4, 0.8, old, -1581.7 - BORG.x, -2.3, m + s * 2.6); K.box(0.8, 1.2, 6, old, -1581.7 - BORG.x, 0.35, m); }
    for (let i = 0; i < (lite ? 22 : 46); i++) { const x = (R() - 0.5) * 52, z = (R() - 0.5) * 42, q = 0.2 + R() * R() * 0.8; if (Math.abs(z) < 3.6 && x > 0 || (x < 0 && Math.abs(z + 9) < 5)) continue; if (q > 0.6 && Math.abs(Math.abs(x) - X) > 3) continue; losSten(K, BORG.x, BORG.y, BORG.z, lump(q, i), rockM, x, terrainAt(BORG.x + x, BORG.z + z) - BORG.y + q * 0.25, z); } }, 1100);
  place(KYRKA.x, KYRKA.y, KYRKA.z, K => { for (const w of near(KYRKA, 45)) wall(K, w, KYRKA.x, KYRKA.y, KYRKA.z);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) K.box(1.05, 1.1, 5.4 - i * 1.15, old, s * 10, 5.9 + i * 1.05, 0); for (const t of [-1, 1]) K.box(1.1, 1.4, 0.7, old, s * 10, 4.9, t * 1.75, t * 0.5); K.box(1.1, 0.9, 3.4, old, s * 10, 5.5, 0); }   // gavlarna med valv
    for (const x of [-6.5, -1.5, 3.5]) { K.box(1.3, 0.25, 1.35, BM.dark, x, 2.2, -5); K.box(1.0, 2.4, 1.06, BM.dark, x, 2.9, -5); K.add(new THREE.TorusGeometry(0.62, 0.16, 5, 10, Math.PI), old, x, 4.0, -4.48); K.add(new THREE.TorusGeometry(0.62, 0.16, 5, 10, Math.PI), old, x, 4.0, -5.52); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { K.box(1.9, 0.1, 0.4, BM.wood, -5 + i * 2.6, 0.5, s * 3.2, 0, (R() - 0.5) * 0.4); K.box(0.1, 0.5, 0.3, BM.wood, -5 + i * 2.6, 0.24, s * 3.2); }
    // Klocktornet
    const x = 6, z = -9.2; K.box(5, 10, 5, old, x, 4.5, z); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box(1.1, 3.8, 1.1, old, x + a * 1.95, 11.2, z + b * 1.95); K.box(5.4, 0.5, 5.4, old, x, 13.2, z); K.add(new THREE.ConeGeometry(3.7, 3.6, 4), BM.dark, x, 15.2, z, 0, Math.PI / 4); K.box(0.14, 1.5, 0.14, BM.iron, x, 17.6, z); K.box(0.8, 0.14, 0.14, BM.iron, x, 17.8, z);
    for (const s of [1]) { K.box(1.3, 2.2, 0.2, BM.door, x - 0.4, 1.1, z + s * 2.52); K.box(0.5, 1.2, 0.2, BM.dark, x + 1.2, 6.5, z + 2.45); K.box(0.2, 1.2, 0.5, BM.dark, x - 2.45, 6.5, z); }
    for (let i = 0; i < 9; i++) { const gx = -20 + (i % 5) * 3.4, gz = i > 4 ? 15.8 : -16; losSten(K, KYRKA.x, KYRKA.y, KYRKA.z, new THREE.BoxGeometry(0.7, 0.95, 0.16), old, gx, 0.42, gz, (R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2); K.cyl(0.35, 0.35, 0.16, old, gx, 0.9, gz, 10, Math.PI / 2); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) K.box(0.9, 1.7, 0.9, old, s * 24, 0.7, t * 3); }, 1100);
  // Klockan hänger fritt och svänger när någon rider in
  const bell = new THREE.Group(); { const K = kit(), br = L('#b98a3a'); K.add(new THREE.LatheGeometry([[0, 0], [0.22, -0.02], [0.4, -0.25], [0.48, -0.8], [0.72, -1.2], [0.74, -1.3]].map(p => new THREE.Vector2(...p)), 14), br); K.add(new THREE.SphereGeometry(0.13, 8, 6), BM.iron, 0, -1.3, 0); K.build(bell); br.side = THREE.DoubleSide; bell.position.set(KYRKA.x + 6, KYRKA.y + 12.8, KYRKA.z - 9.2); keep(bell); scene.add(bell); } let swing = 0;

  // ---------- Stencirkeln ----------
  const runes = STONES.map((s, i) => { const y = terrainAt(s.x, s.z), g = new THREE.Group(), m = L('#8f918c', { emissive: '#4fc3ff', emissiveIntensity: 0, flatShading: true }), q = new THREE.BoxGeometry(1.25, s.h + 0.8, 0.7, 3, 6, 2), p = q.attributes.position;
    for (let k = 0; k < p.count; k++) { const yy = (p.getY(k) + s.h / 2) / s.h, w = 1 - 0.28 * yy + 0.3 * (noise(p.getX(k) * 2 + i * 7 + 20, p.getY(k) * 1.6 + 20) - 0.5); p.setX(k, p.getX(k) * w + 0.12 * Math.sin(yy * 3 + i)); p.setZ(k, p.getZ(k) * (w + 0.1)); } q.computeVertexNormals();
    const o = new THREE.Mesh(q, m); o.position.y = s.h / 2 - 0.5; o.castShadow = !lite; g.add(o); const glow = new THREE.MeshBasicMaterial({ color: '#8fe0ff', transparent: true, opacity: 0, depthWrite: false }); for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 4, 4 + k), glow); r.position.set(0, s.h * (0.35 + k * 0.17), 0.42); g.add(r); }
    g.position.set(s.x, y, s.z); g.rotation.y = -s.a - Math.PI / 2; if (s.fallen) { g.rotation.set(Math.PI / 2 - 0.12, 0, s.a); g.position.y = y + 0.3; g.position.x -= Math.cos(s.a) * 1.2; g.position.z -= Math.sin(s.a) * 1.2; } g.updateMatrixWorld(true); addSten(q, o.matrixWorld); keep(g); scene.add(g); return { m, glow, v: 0 }; });

  // ---------- Tornen ----------
  for (const t of TOWERS) place(t.x, t.y, t.z, K => { const { B, O, H } = TOWER; K.box(B * 2, H + 1, B * 2, old, 0, H / 2 - 0.5, 0); K.box(B * 2 + 0.3, 0.18, B * 2 + 0.3, BM.woodL, 0, H - 0.07, 0);
    // Trappan: nio steg på varje sida och en plan avsats i varje hörn
    const c = (B + O) / 2, w = O - B, st = 9, step = (x, z, y, sx, sz) => { K.box(sx, y + 1, sz, old, x, y / 2 - 0.5, z); K.box(sx + 0.04, 0.07, sz + 0.04, BM.woodL, x, y + 0.0, z); };
    for (let s = 0; s < 4; s++) for (let i = 0; i < st; i++) { const f = (i + 0.5) / st, y = H * (s + f) / 4, u = lerp(-B, B, f), d = B * 2 / st; s === 0 ? step(u, -c, y, d, w) : s === 1 ? step(c, u, y, w, d) : s === 2 ? step(-u, c, y, d, w) : step(-c, -u, y, w, d); }
    step(c, -c, H / 4, w, w); step(c, c, H / 2, w, w); step(-c, c, H * 0.75, w, w); step(-c, -c, H, w, w);
    const post = (x, z, y) => { K.box(0.12, 1.15, 0.12, BM.wood, x, y + 0.5, z); };
    const E = O - 0.08; for (let s = 0; s < 4; s++) for (let i = s ? 0 : 3; i <= 6; i++) { const f = i / 6, y = H * (s + f) / 4, u = lerp(-B, B, f); s === 0 ? post(u, -E, y) : s === 1 ? post(E, u, y) : s === 2 ? post(-u, E, y) : post(-E, -u, y); }
    // Ledstången ligger längs trappans lutning
    for (let s = 0; s < 4; s++) { const f0 = s ? 0 : 0.5, y1 = H * (s + f0) / 4, y2 = H * (s + 1) / 4, u1 = lerp(-B, B, f0), len = Math.hypot(B - u1, y2 - y1), a = Math.atan2(y2 - y1, B - u1), mid = (u1 + B) / 2, y = (y1 + y2) / 2 + 1.05; K.local(s === 0 ? mid : s === 1 ? E : s === 2 ? -mid : -E, y, s === 0 ? -E : s === 1 ? mid : s === 2 ? E : -mid, [0, -Math.PI / 2, Math.PI, Math.PI / 2][s], q => q.box(len, 0.09, 0.09, BM.wood, 0, 0, 0, 0, 0, a)); }
    for (const [x, z, sx, sz] of [[c, -E, w, 0.09], [E, -c, 0.09, w], [E, c, 0.09, w], [c, E, w, 0.09], [-c, E, w, 0.09], [-E, c, 0.09, w], [-E, -c, 0.09, w], [-c, -E, w, 0.09]]) { const lv = x > 0 && z < 0 ? H / 4 : x > 0 ? H / 2 : z > 0 ? H * 0.75 : H; K.box(sx, 0.09, sz, BM.wood, x, lv + 1.05, z); }
    for (const [x, z, y] of [[E, -E, H / 4], [E, E, H / 2], [-E, E, H * 0.75], [-E, -E, H]]) post(x, z, y);
    // Räcket och taket uppe på plattformen
    for (const [x, z] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) K.box(0.18, 3, 0.18, BM.wood, x * (B - 0.1), H + 1.5, z * (B - 0.1)); for (const y of [0.55, 1.05]) { K.box(0.08, 0.1, B * 2, BM.wood, B - 0.1, H + y, 0); K.box(B * 2, 0.1, 0.08, BM.wood, 0, H + y, B - 0.1); K.box(B * 2, 0.1, 0.08, BM.wood, 0, H + y, -B + 0.1); K.box(0.08, 0.1, B * 2 - 1.8, BM.wood, -B + 0.1, H + y, 0.9); }
    K.add(new THREE.ConeGeometry(4.4, 2.3, 4), BM.roof || BM.wood, 0, H + 4.1, 0, 0, Math.PI / 4); K.box(0.08, 2.4, 0.08, BM.iron, 0, H + 6.2, 0); K.box(1.3, 0.7, 0.04, BM.f4, 0.7, H + 6.9, 0);
    K.cyl(0.09, 0.13, 1.2, BM.iron, 1.2, H + 0.6, 0, 8); K.cyl(0.11, 0.08, 1.0, BM.iron, 1.35, H + 1.35, 0, 10, 0, 0, -1.35); });   // kikaren
  // ---------- Rastplatserna ----------
  const flames = [], waterM = new THREE.MeshLambertMaterial({ color: '#4f8aa0', transparent: true, opacity: 0.86 }), flameM = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.92, fog: false });
  for (const r of RESTS) place(r.x, r.y, r.z, (K, g) => { const Y = (x, z) => terrainAt(r.x + x, r.z + z) - r.y;
    for (const x of [-3.4, -1.5, 0.4]) K.box(0.16, 1.5, 0.16, BM.wood, x, Y(x, -2.6) + 0.55, -2.6); K.cyl(0.07, 0.07, 4.2, BM.woodL, -1.5, 1.12, -2.6, 8, 0, 0, Math.PI / 2); for (const x of [-2.6, -0.4]) K.add(new THREE.TorusGeometry(0.11, 0.02, 5, 10), BM.iron, x, 0.98, -2.5);
    K.box(1.9, 0.16, 0.8, BM.wood, 3.4, 0.15, -2.2); for (const s of [-1, 1]) { K.box(1.9, 0.6, 0.1, BM.wood, 3.4, 0.45, -2.2 + s * 0.38); K.box(0.1, 0.6, 0.8, BM.wood, 3.4 + s * 0.92, 0.45, -2.2); } K.box(1.72, 0.04, 0.68, waterM, 3.4, 0.64, -2.2); K.box(0.14, 1.5, 0.14, BM.wood, 4.5, 0.75, -2.2); K.box(0.5, 0.08, 0.08, BM.iron, 4.2, 1.2, -2.2);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; K.add(lump(0.24, i), rockM, -0.2 + Math.cos(a) * 0.75, 0.1, 3.4 + Math.sin(a) * 0.75); } for (let i = 0; i < 4; i++) K.cyl(0.07, 0.08, 0.95, BM.wood, -0.2, 0.22, 3.4, 6, 1.25, i * 0.8);
    for (const [x, z, a] of [[-2.6, 3.4, 0], [2.1, 4.2, 0.4]]) K.cyl(0.24, 0.26, 2, BM.woodL, x, 0.24, z, 8, Math.PI / 2, 0, a);
    K.box(0.14, 2.3, 0.14, BM.wood, -5, 1.1, -1); K.box(1.3, 0.5, 0.08, BM.woodL, -5, 2, -0.95); K.add(new THREE.TorusGeometry(0.15, 0.045, 5, 12, 4.6), BM.iron, -5, 2.02, -0.88, 0, 0, -0.75);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.04, 0.75 - i * 0.12, 6), flameM); f.position.set(-0.2 + (i - 1) * 0.13, 0.55, 3.4 + (i % 2) * 0.12); g.add(f); flames.push({ f, p: i * 2 }); } }, fr);

  // ---------- Gläntan, issjön och vraket ----------
  place(GLANTA.x, GLANTA.y, GLANTA.z, K => { K.cyl(0.55, 0.62, 7, BM.wood, -3, 0.45, 5, 10, Math.PI / 2, 0, 1.1); for (let i = 0; i < 14; i++) { const a = i * 0.45; K.add(new THREE.SphereGeometry(0.16, 8, 5, 0, 6.3, 0, 1.5), i % 3 ? BM.f3 : BM.f4, Math.cos(a) * 7.5, terrainAt(GLANTA.x + Math.cos(a) * 7.5, GLANTA.z + Math.sin(a) * 7.5) - GLANTA.y + 0.2, Math.sin(a) * 7.5); }
    // En älg i sten, stor som en riktig
    const s = rockM; K.box(0.9, 1.1, 2.3, s, 0, 2.3, 0); K.box(0.75, 0.8, 0.8, s, 0, 3.0, 1.0); for (const x of [-0.3, 0.3]) for (const z of [-0.9, 0.9]) K.cyl(0.14, 0.12, 1.9, s, x, 0.95, z, 7); K.cyl(0.28, 0.4, 1.1, s, 0, 3.3, 1.5, 8, 0.7); K.box(0.42, 0.5, 1.1, s, 0, 3.7, 2.2, 0.25); for (const x of [-1, 1]) { K.box(1.1, 0.12, 0.6, s, x * 0.8, 4.2, 1.8, 0, 0, x * 0.35); for (let i = 0; i < 3; i++) K.cyl(0.05, 0.09, 0.6, s, x * (0.7 + i * 0.28), 4.55, 1.65 + i * 0.12, 5); } K.box(2.2, 0.6, 3.4, old, 0, 0.1, 0); }, fr);
  { const g = new THREE.CircleGeometry(ISSJO.r + 2, 40); g.rotateX(-Math.PI / 2); const m = new THREE.MeshStandardMaterial({ color: '#b9dcea', roughness: 0.12, metalness: 0.1 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; float ih(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } vec2 iv(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + vec2(ih(i + o), ih(i + o + 7.0)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(sqrt(a), sqrt(b)); }').replace('#include <map_fragment>', '#include <map_fragment>\n vec2 cv = iv(vQ * 0.16 + 9.0); diffuseColor.rgb = mix(vec3(0.95, 0.99, 1.0), diffuseColor.rgb, smoothstep(0.0, 0.05, cv.y - cv.x)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.97, 1.0), smoothstep(10.0, 18.0, length(vQ)) * 0.8);'); };
    const o = new THREE.Mesh(g, m); o.position.set(ISSJO.x, ISSJO.y - 0.3, ISSJO.z); o.receiveShadow = true; scene.add(o); keep(o);
    const im = new THREE.MeshStandardMaterial({ color: '#cfeaf5', roughness: 0.15, flatShading: true, transparent: true, opacity: 0.9 }); place(ISSJO.x, ISSJO.y, ISSJO.z, K => { for (let i = 0; i < 13; i++) { const a = i * 0.483 + 0.2, r = ISSJO.r + 2 + R() * 2.5, h = 1.4 + R() * 3.2; if (i % 4 === 3) continue; for (let k = 0; k < 3; k++) K.add(new THREE.ConeGeometry(0.42 - k * 0.09, h * (1 - k * 0.25), 5), im, Math.cos(a) * r + (R() - 0.5), h * (1 - k * 0.25) / 2 - 0.3, Math.sin(a) * r + (R() - 0.5), (R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4); } }, fr); }
  { const y = terrainAt(VRAK.x, VRAK.z), g = place(VRAK.x, y + 0.1, VRAK.z, K => { const old2 = BM.wood;   // skrovet ligger på sidan i sanden
      const hull = [], hx = [], n = 22, m = 12, W2 = t => 2.3 * Math.pow(1 - Math.pow(Math.abs(t), 2.4) * 0.97, 0.6), P = (i, k) => { const t = i / n * 2 - 1, a = (k / m * 2 - 1) * 1.45; return [Math.sin(a) * W2(t), 2.05 - Math.cos(a) * 2 + Math.abs(t) ** 3 * 0.9, t * 6.6]; };
      for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { if ((k > 8 && noise(i * 0.7 + 3, k * 0.4) > 0.42) || (k < 2 && noise(i * 0.8 + 30, 3) > 0.55) || noise(i * 1.3 + 50, k * 1.7 + 50) > 0.72) continue; const a = P(i, k), b = P(i + 1, k), c = P(i, k + 1), d = P(i + 1, k + 1), o = hull.length / 3; hull.push(...a, ...b, ...c, ...d); hx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(hull.flatMap((v, i) => (i % 3 === 0 ? [hull[i + 2] * 0.3, hull[i + 1] * 0.6] : [])), 2)); hg.setIndex(hx); hg.computeVertexNormals(); const hm = BM.wood.clone(); hm.side = THREE.DoubleSide; K.add(hg, hm);
      for (let i = 1; i < n; i += 3) for (let k = 0; k < m; k++) { const a = P(i, k), b = P(i, k + 1), d = Math.hypot(b[0] - a[0], b[1] - a[1]); K.box(d + 0.06, 0.14, 0.16, BM.woodL, (a[0] + b[0]) / 2 * 0.96, (a[1] + b[1]) / 2 + 0.05, a[2], 0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])); }
      K.box(0.3, 0.4, 13, old2, 0, 0.1, 0); K.cyl(0.13, 0.2, 7.5, old2, 0.2, 4.4, 1.2, 8, 0.16, 0, 0.24); K.cyl(0.07, 0.09, 3.6, old2, -0.4, 6.1, 1.6, 6, 0, 0, Math.PI / 2 + 0.24); K.box(0.12, 2.2, 0.3, old2, 0, 1.6, 6.6, -0.5); }, fr); g.rotation.set(0, VRAK.ang, 0.24, 'YXZ'); }

  // ---------- Grottorna ----------
  // Väggarna får ljus av lyktan, av det som glöder och av dagsljuset vid öppningen. Solen når inte in.
  const U = { uLamp: { value: new THREE.Vector3(0, -999, 0) }, uK: { value: 0 }, uO: { value: new THREE.Vector3() }, uT: T, uDay: { value: 1 } };
  const caveMat = (kind, org) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uO: { value: org }, uKind: { value: kind } }, vertexShader: 'attribute vec4 aGlow; varying highp vec4 vG; varying highp vec3 vW2; void main(){ vG = aGlow; vW2 = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `precision highp float; uniform vec3 uLamp, uO; uniform float uK, uT, uDay; uniform int uKind; varying vec4 vG; varying vec3 vW2; float h3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main(){ vec3 N = normalize(cross(dFdx(vW2), dFdy(vW2))); vec3 V = normalize(cameraPosition - uO - vW2); if (dot(N, V) < 0.0) N = -N; float a = n3(vW2 * 0.9), b = n3(vW2 * 3.1), c = n3(vW2 * 7.0), rough = a * 0.55 + b * 0.33 + c * 0.12 * smoothstep(26.0, 6.0, distance(cameraPosition - uO, vW2));
 vec3 al = uKind == 1 ? mix(vec3(0.3, 0.27, 0.22), vec3(0.62, 0.56, 0.45), rough) : uKind == 2 ? mix(vec3(0.09, 0.075, 0.07), vec3(0.27, 0.22, 0.2), rough) : uKind == 3 ? vec3(0.42, 0.38, 0.33) * (0.7 + 0.5 * b) : mix(vec3(0.17, 0.18, 0.22), vec3(0.42, 0.42, 0.46), rough);
 if (uKind == 3) { float r = vW2.y / 0.34 + 40.0, row = floor(r), q = (vW2.x + vW2.z) / 0.62 + mod(row, 2.0) * 0.5; al *= 0.55 + 0.45 * smoothstep(0.0, 0.1, min(fract(r), 1.0 - fract(r))) * smoothstep(0.0, 0.06, min(fract(q), 1.0 - fract(q))); al *= 0.8 + 0.4 * h3(vec3(floor(q), row, 1.0)); }
 if (N.y > 0.75) al = uKind == 1 ? vec3(0.66, 0.58, 0.42) * (0.8 + 0.35 * rough) : al * 1.1;
 al *= 0.82 + 0.3 * smoothstep(0.2, 0.8, b);
 vec3 lv = uLamp - uO - vW2; float d2 = dot(lv, lv), nd = 0.35 + 0.65 * max(0.0, dot(N, lv) / sqrt(d2 + 0.01)); vec3 li = vec3(0.055, 0.06, 0.08) + uK * vec3(1.5, 1.0, 0.52) * nd * (0.95 + 0.05 * sin(uT * 9.0 + sin(uT * 23.0))) / (1.0 + d2 * 0.075);
 li += vG.rgb + vec3(0.95, 0.98, 1.05) * vG.a * uDay; vec3 col = al * li;
 if (uKind == 2) { float k = abs(n3(vW2 * 0.55 + 3.0) - 0.5), k2 = abs(n3(vW2 * 1.5 + 11.0) - 0.5), s = 0.75 + 0.25 * sin(uT * 1.3 + vW2.x * 0.4); float inn = smoothstep(0.95, 0.5, vG.a); col += inn * s * (vec3(1.5, 0.36, 0.05) * smoothstep(0.03, 0.0, k) + vec3(0.9, 0.18, 0.02) * smoothstep(0.022, 0.0, k2) * 0.6 + vec3(0.22, 0.04, 0.0) * smoothstep(0.14, 0.0, k)); }
 gl_FragColor = vec4(col, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const crystalM = new THREE.MeshBasicMaterial({ color: '#58b8ff', fog: false }), crystalD = new THREE.MeshBasicMaterial({ color: '#2f6fe0', fog: false }), caveG = [];
  const kinds = { klyft: 0, strand: 1, eld: 2, kallare: 3 }, glowC = { klyft: [0.18, 0.5, 1.1], strand: [0, 0, 0], eld: [0.95, 0.32, 0.08], kallare: [0.9, 0.55, 0.22] };
  for (const c of CAVES) { const g = new THREE.Group(), kd = kinds[c.id], gl = [], RR = rng(31 + kd), QL = c.L.filter(q => q.s > c.mouth - 3.2), M = 16, pos = [], glow = [], idx = [];
    // Var det glöder: kristaller, sprickor eller facklor längs gången
    const spots = []; for (let i = 3; i < QL.length; i += kd === 0 ? 3 : 6) if (QL[i].s > c.mouth + 12) { const q = QL[i], sd = (i / 3 | 0) % 2 ? 1 : -1; spots.push({ x: q.x - q.dz * q.w * 0.92 * sd, y: q.y + (kd === 3 ? 2 : 0.3), z: q.z + q.dx * q.w * 0.92 * sd, q, sd }); } if (kd === 1) spots.length = 0;
    QL.forEach((q, i) => { const last = i === QL.length - 1, t = clamp((q.s - (c.len - c.R)) / c.R, 0, 1), H = (c.ch + (kd === 3 ? 0.3 : 0.5 + 1.8 * t)) * (q.w > 3 || q.s < c.len ? 1 : Math.max(0.25, q.w / 3)), w = q.w + 0.45;
      for (let k = 0; k <= M; k++) { const a = Math.PI * k / M, r = 1 + (kd === 3 ? 0 : 0.32 * (noise(q.x * 0.5 + Math.cos(a) * 2 + 40, q.z * 0.5 + Math.sin(a) * 3 + 40) - 0.35)) * (k === 0 || k === M ? 0.4 : 1); let u = Math.cos(a), v = Math.sin(a); if (kd !== 3) { u = Math.sign(u) * Math.pow(Math.abs(u), 0.62); v = Math.pow(v, 0.72); } else { u = Math.sign(u) * Math.pow(Math.abs(u), 0.4); v = Math.pow(v, 0.8); }
        const x = q.x - q.dz * u * w * r, z = q.z + q.dx * u * w * r, y = q.y + v * H * Math.max(0.92, r) - (k === 0 || k === M ? 0.3 : 0); if (last) pos.push(q.x - c.end.x, q.y + 0.8 - c.end.y, q.z - c.end.z); else pos.push(x - c.end.x, y - c.end.y, z - c.end.z); let e = 0; for (const s of spots) e += 1 / (1 + 0.55 * ((x - s.x) ** 2 + (y - s.y) ** 2 + (z - s.z) ** 2)); if (kd === 2 && last) e += 0.2; const G = glowC[c.id], din = q.s - c.mouth; glow.push(G[0] * e, G[1] * e, G[2] * e, din < 0 ? 0.95 : 0.95 * Math.exp(-din / 6.5)); }
      // Golvet: tre punkter till i mitten så att det blir slätt
      for (const u of last ? [0, 0, 0] : [-0.55, 0, 0.55]) { const x = q.x - q.dz * u * w, z = q.z + q.dx * u * w; pos.push(x - c.end.x, q.y + 0.015 - c.end.y, z - c.end.z); let e = 0; for (const s of spots) e += 1 / (1 + 0.55 * ((x - s.x) ** 2 + (q.y - s.y) ** 2 + (z - s.z) ** 2)); const G = glowC[c.id], din = q.s - c.mouth; glow.push(G[0] * e, G[1] * e, G[2] * e, din < 0 ? 0.95 : 0.95 * Math.exp(-din / 6.5)); }
      if (i) { const n = M + 4, A = (i - 1) * n, B2 = i * n; for (let k = 0; k < M; k++) idx.push(A + k, B2 + k, A + k + 1, A + k + 1, B2 + k, B2 + k + 1); const f = [M, M + 1, M + 2, M + 3, 0]; for (let k = 0; k < 4; k++) idx.push(A + f[k], B2 + f[k], A + f[k + 1], A + f[k + 1], B2 + f[k], B2 + f[k + 1]); } });
    // Taket börjar vid öppningen: de första ringarna har bara golv
    const n = M + 4, skip = QL.findIndex(q => q.s >= c.mouth - 0.8), id2 = []; for (let i = 0; i < idx.length; i += 3) { const ring = Math.floor(Math.min(idx[i], idx[i + 1], idx[i + 2]) / n), arch = idx[i] % n <= M && idx[i + 1] % n <= M && idx[i + 2] % n <= M; if (ring < skip && arch) continue; id2.push(idx[i], idx[i + 1], idx[i + 2]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 4)); geo.setIndex(id2); geo.computeBoundingSphere(); { const o = new THREE.Mesh(geo, caveMat(kd, new THREE.Vector3(c.end.x, c.end.y, c.end.z))); o.position.set(c.end.x, c.end.y, c.end.z); g.add(o); }
    const K = kit(), eY = c.end.y;
    if (kd === 0) for (const s of spots) for (let k = 0; k < 6; k++) { const h = 0.5 + RR() * 1.5, a = RR() * 6.3; K.add(new THREE.ConeGeometry(0.1 + h * 0.09, h, 5), k % 3 ? crystalM : crystalD, s.x + Math.cos(a) * 0.45, s.y + h * 0.35 - 0.2, s.z + Math.sin(a) * 0.45, (RR() - 0.5) * 0.9, a, (RR() - 0.5) * 0.9); }
    if (kd === 0) for (let k = 0; k < 9; k++) { const a = k * 0.7, h = 1.2 + RR() * 1.9; K.add(new THREE.ConeGeometry(0.16 + h * 0.1, h, 5), k % 2 ? crystalM : crystalD, c.end.x + Math.cos(a) * 6.2, eY + h * 0.4, c.end.z + Math.sin(a) * 6.2, Math.sin(a) * -0.3, a, Math.cos(a) * 0.3); }
    if (kd === 3) for (const s of spots) { K.cyl(0.05, 0.03, 0.6, BM.wood, s.x, s.y, s.z, 6); const f = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 6), flameM); f.position.set(s.x, s.y + 0.48, s.z); g.add(f); flames.push({ f, p: s.x }); }
    if (kd === 3) for (let k = 0; k < 7; k++) { const a = 0.4 + k * 0.42, x = c.end.x + Math.cos(a + 0.3) * 4.4, z = c.end.z + Math.sin(a + 0.3) * 4.4; K.cyl(0.42, 0.36, 1.05, BM.wood, x, eY + 0.52, z, 11); for (const y of [0.25, 0.8]) K.add(new THREE.TorusGeometry(0.42, 0.025, 4, 14), BM.iron, x, eY + y, z, Math.PI / 2); }
    if (kd === 1) { const ch = CHEST, gold = L('#d8a531', { emissive: '#6a4a10' }); K.box(1.3, 0.6, 0.85, BM.wood, ch.x, ch.y + 0.3, ch.z, 0, 0.75); for (const s of [-1, 1]) K.box(0.12, 0.64, 0.9, gold, ch.x + Math.cos(0.75) * s * 0.5, ch.y + 0.31, ch.z - Math.sin(0.75) * s * 0.5, 0, 0.75); K.cyl(0.42, 0.42, 1.3, BM.woodL, ch.x, ch.y + 0.62, ch.z, 12, 0, 0.75, Math.PI / 2); K.box(0.2, 0.26, 0.1, gold, ch.x + 0.32, ch.y + 0.62, ch.z + 0.34, 0, 0.75); for (let k = 0; k < 14; k++) { const a = RR() * 6.3, r = 2 + RR() * 4; K.add(new THREE.SphereGeometry(0.1, 6, 4), BM.f3, c.end.x + Math.cos(a) * r, eY + 0.05, c.end.z + Math.sin(a) * r); } }
    K.build(g, false);
    if (kd === 2) { const w = new THREE.Mesh(new THREE.CircleGeometry(c.spring, 28), new THREE.ShaderMaterial({ transparent: true, uniforms: U, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uT; varying vec2 vP; void main(){ float r = length(vP), w = sin(r * 5.0 - uT * 2.0) * 0.5 + 0.5, w2 = sin(vP.x * 3.0 + uT) * sin(vP.y * 3.4 - uT * 1.2); vec3 c = mix(vec3(0.05, 0.3, 0.32), vec3(0.2, 0.62, 0.6), w * 0.4 + w2 * 0.25 + 0.2) + vec3(0.7, 0.25, 0.05) * smoothstep(0.6, 1.0, w2) * 0.6; gl_FragColor = vec4(c, smoothstep(3.6, 3.0, r) * 0.9);\n#include <colorspace_fragment>\n}' })); w.rotation.x = -Math.PI / 2; w.position.set(c.end.x, eY + 0.12, c.end.z); g.add(w); }
    g.traverse(o => { o.userData.keep = true; }); scene.add(g); caveG.push({ g, x: (c.L[0].x + c.end.x) / 2, z: (c.L[0].z + c.end.z) / 2 });
    // Öppningen: ett stenblock med valv som täcker hålet i marken, och lösa block runt om
    if (kd !== 3) { const i = c.L.findIndex(q => q.s >= c.mouth - 1.2), q = c.L[i], a = Math.atan2(q.dx, q.dz), mat = [L('#b3a387', { flatShading: true }), sandRock, darkRock][kd];
      // Valvet: tre varv med stenblock runt gången
      place(q.x, q.y, q.z, K2 => { for (let row = 0; row < 3; row++) for (let k = 0; k <= 13; k++) { const an = Math.PI * (k + (row % 2) * 0.5 - 0.25) / 13, r = 1.15 + RR() * 0.75, cu = Math.cos(an), sv = Math.max(0, Math.sin(an)), u = Math.sign(cu) * Math.pow(Math.abs(cu), 0.62) * (c.w + 0.2 + r * 0.82), v = Math.pow(sv, 0.72) * (c.ch + 0.35 + r * 0.82) - 0.1, w = row * 1.35 - 0.2 + (RR() - 0.5) * 0.5; losSten(K2, q.x, q.y, q.z, lump(r, k * 3 + row * 50 + kd * 9), mat, Math.cos(a) * u + Math.sin(a) * w, v, -Math.sin(a) * u + Math.cos(a) * w, RR() * 0.6, RR() * 6, RR() * 0.6); } }, fr);
      place(q.x, q.y, q.z, K2 => { for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1, u = s * (c.w + 2.2 + RR() * 5), v = -1 - RR() * 4.5, r = 0.6 + RR() * 1.4, x = q.x + Math.cos(a) * u + Math.sin(a) * v, z = q.z - Math.sin(a) * u + Math.cos(a) * v; losSten(K2, q.x, q.y, q.z, lump(r, k + kd * 20), mat, x - q.x, terrainAt(x, z) - q.y + r * 0.2, z - q.z); } }, fr); } }
  // Lyktan som tänds på sadeln
  const lantern = new THREE.Group(); { const K = kit(); K.box(0.13, 0.2, 0.13, new THREE.MeshBasicMaterial({ color: '#ffd98a', fog: false }), 0, 0, 0); K.add(new THREE.ConeGeometry(0.13, 0.1, 4), BM.iron, 0, 0.15, 0, 0, Math.PI / 4); K.box(0.16, 0.03, 0.16, BM.iron, 0, -0.11, 0); K.add(new THREE.TorusGeometry(0.06, 0.01, 4, 10), BM.iron, 0, 0.24, 0); K.build(lantern, false); lantern.visible = false; }
  const v = new THREE.Vector3();
  return { lantern, ring() { swing = 6; },
    update(dt, focus, o) { T.value += dt; U.uK.value = o.cave || 0; U.uDay.value = 1 - 0.86 * NIGHT.value; if (lantern.visible && lantern.parent) lantern.getWorldPosition(v), U.uLamp.value.copy(v); else U.uLamp.value.set(focus.x, focus.y + 1.8, focus.z);
      for (const n of nearList) n.g.visible = Math.hypot(n.x - focus.x, n.z - focus.z) < n.d;
      for (const c of caveG) c.g.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < (lite ? 75 : 170);
      for (const f of flames) f.f.scale.set(1 + 0.14 * Math.sin(T.value * 9 + f.p), 1 + 0.25 * Math.sin(T.value * 13 + f.p * 3), 1);
      swing = Math.max(0, swing - dt); bell.rotation.x = Math.sin(T.value * 3.4) * 0.5 * Math.min(1, swing / 3);
      const S = o.stones, dark = NIGHT.value > 0.5; runes.forEach((r, i) => { const show = S && S.lit > 0 ? (i < S.lit ? 1 : i === S.lit ? 0.45 + 0.35 * Math.sin(T.value * 5) : 0.08) : Math.max(0, 1 - Math.abs(((T.value * 1.1) % 12) - i)); r.v = lerp(r.v, dark ? show : 0, Math.min(1, dt * 5)); r.m.emissiveIntensity = r.v * 0.55; r.glow.opacity = r.v; }); } };
}

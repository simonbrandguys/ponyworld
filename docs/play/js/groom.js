// Ryktläget: kameran går nära, putslådan öppnas och man drar redskapet över hästen med fingret eller musen.
// Reglerna för smuts och redskap finns i care.js. Här finns kameran, redskapen i handen, hovarna, dammet och knapparna.
import * as THREE from 'three';
import { brush, status, cleanOf, zoneAt, TOOLS } from './care.js?v=1798722999';
import { icon } from './icons.js?v=1798722999';
import { clamp, lerp, rng } from './util.js?v=1798722999';

const NAMES = { skrapa: 'Skrapa', rotborste: 'Rotborste', mjuk: 'Mjuk borste', svamp: 'Svamp', kam: 'Mankam', hov: 'Hovkrats' };
const TIPS = { skrapa: 'Dra skrapan i små cirklar. Den lossar smutsen.', rotborste: 'Svep bort det lösa dammet med rotborsten, medhårs mot svansen.', mjuk: 'Den mjuka borsten ger glans. Använd den på huvudet också.',
  svamp: 'Den blöta svampen tar blöt lera och svåra fläckar.', kam: 'Red ut man och svans nerifrån och upp, i korta drag nedåt.', hov: 'Stryk nedför benet, så lyfter hästen hoven.' };
const HOOFTIP = 'Dra från trakten ner mot tån. Akta strålen i mitten.';
// Skorna och hovarna går i den här ordningen, runt hästen: vänster fram, vänster bak, höger bak, höger fram.
const ORDER = [0, 2, 3, 1];

export function createGroom(o) {
  const { scene, camera, canvas, horse, sfx, tr, toast } = o, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const G = { on: false, k: 0, side: 1, tool: 'skrapa', yaw: Math.PI / 2, yawT: Math.PI / 2, pitch: 0.1, fz: 0.25, fy: 1.1, zoom: 1, hoof: -1, ptr: null, path: [], last: null, circ: 0, ang: null, work: 0, start: 0, t: 0, sndT: 0, tipT: 0, moodT: 0, calm: 0, stroke: 0, bakeT: 0, doneT: 0, held: 0, tugT: -9, sides: [0, 0], said: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), want = new THREE.Vector3(), tgt = new THREE.Vector3(), bary = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), inv = new THREE.Matrix4();

  // ---------- Nätet man drar över ----------
  // Hästens yta räknas ut i den ställning den står i just nu och läggs i ett vanligt nät. Det går mycket fortare att träffa än modellen med skelett.
  let hitMesh = null;
  function bake() { const m = horse.skin; if (!m) return false; horse.root.updateMatrixWorld(true); const P = m.geometry.attributes.position;
    if (!hitMesh) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.count * 3), 3)); g.setIndex(m.geometry.index); hitMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.FrontSide })); hitMesh.matrixAutoUpdate = false; }
    m.skeleton.update(); const A = hitMesh.geometry.attributes.position; for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v1); A.setXYZ(i, v1.x, v1.y, v1.z); }
    hitMesh.matrixWorld.copy(m.matrixWorld); hitMesh.geometry.computeBoundingSphere(); G.bakeT = 0.4; return true; }
  function aim(x, y) { const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
  function hitAt(x, y) { if (!hitMesh) return null; aim(x, y); const h = ray.intersectObject(hitMesh, false)[0]; if (!h) return null;
    const g = horse.skin.geometry, A = hitMesh.geometry.attributes.position, P = g.attributes.position, K = g.attributes.part, f = h.face;
    v1.fromBufferAttribute(A, f.a); v2.fromBufferAttribute(A, f.b); v3.fromBufferAttribute(A, f.c); const lp = h.point.clone().applyMatrix4(inv.copy(hitMesh.matrixWorld).invert()); THREE.Triangle.getBarycoord(lp, v1, v2, v3, bary);
    const mix = at => at(f.a) * bary.x + at(f.b) * bary.y + at(f.c) * bary.z, part = mix(i => K.getX(i));
    return { p: h.point.clone(), n: f.normal.clone().transformDirection(hitMesh.matrixWorld), x: mix(i => P.getX(i)), y: mix(i => P.getY(i)), z: mix(i => P.getZ(i)), part, hair: part > 0.6 && part < 1.5 }; }

  // Ben är smala på en liten skärm, så en nära miss räknas också.
  function hitNear(x, y) { let h = hitAt(x, y); if (!h) for (const [a, b] of [[-13, 0], [13, 0], [0, -11], [0, 11]]) { h = hitAt(x + a, y + b); if (h) break; } return h; }

  // ---------- Damm, lera, löv och hår som faller ----------
  const PN = 140, pg = new THREE.BufferGeometry(), pP = new Float32Array(PN * 3), pC = new Float32Array(PN * 4), pS = new Float32Array(PN), parts = Array.from({ length: PN }, () => ({ t: 1, l: 1, v: new THREE.Vector3(), g: 0, s: 1, a: 0, y0: 0 })); let pi = 0, live = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pg.setAttribute('aC', new THREE.BufferAttribute(pC, 4)); pg.setAttribute('aS', new THREE.BufferAttribute(pS, 1));
  const pU = { uH: { value: 600 } }, pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pU,
    vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){ vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uH / max(0.15, -m.z); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, soft = vC.a > 1.0 ? smoothstep(1.0, 0.8, d) : smoothstep(1.0, 0.0, d); float a = min(vC.a, 1.0) * soft; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 3; scene.add(pts);
  const col = new THREE.Color();
  function puff(p, n, kind, c) { const q = parts[pi], i = pi; pi = (pi + 1) % PN; const r = () => Math.random() - 0.5, chunk = kind === 'bit';
    q.t = 0; q.chunk = chunk; q.l = chunk ? 0.75 : kind === 'hair' ? 2.4 : 0.9 + Math.random() * 0.6; q.g = chunk ? 7 : kind === 'hair' ? 0.35 : 0.25; q.s = chunk ? 0.006 + Math.random() * 0.012 : kind === 'hair' ? 0.05 : 0.05 + Math.random() * 0.07; q.a = chunk ? 1.5 : kind === 'hair' ? 0.75 : 0.22; q.grow = chunk ? 0 : kind === 'hair' ? 0 : 0.18;
    q.v.set(n.x * (chunk ? 0.7 : 0.35) + r() * 0.5, n.y * 0.4 + (chunk ? 0.5 : 0.12) * Math.random(), n.z * (chunk ? 0.7 : 0.35) + r() * 0.5); pP[i * 3] = p.x + r() * 0.08; pP[i * 3 + 1] = p.y + r() * 0.08; pP[i * 3 + 2] = p.z + r() * 0.08; col.set(c); pC[i * 4] = col.r; pC[i * 4 + 1] = col.g; pC[i * 4 + 2] = col.b; q.y0 = o.ground(); live = 3; }
  function updateParts(dt) { if (live <= 0) { pts.visible = false; return; } live -= dt; pts.visible = true; pU.uH.value = canvas.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    for (let i = 0; i < PN; i++) { const q = parts[i]; if (q.t >= 1) { pC[i * 4 + 3] = 0; continue; } q.t += dt / q.l; q.v.y -= q.g * dt; if (!q.chunk) q.v.multiplyScalar(Math.exp(-dt * 2.2)); pP[i * 3] += q.v.x * dt; pP[i * 3 + 1] += q.v.y * dt; pP[i * 3 + 2] += q.v.z * dt;
      if (pP[i * 3 + 1] < q.y0 + 0.01) { pP[i * 3 + 1] = q.y0 + 0.01; q.v.set(0, 0, 0); } pS[i] = q.s + (q.grow || 0) * q.t; pC[i * 4 + 3] = q.t >= 1 ? 0 : q.chunk ? q.a : q.a * (1 - q.t) * Math.min(1, q.t * 8); }
    pg.attributes.position.needsUpdate = pg.attributes.aC.needsUpdate = pg.attributes.aS.needsUpdate = true; }

  // ---------- Redskapen ----------
  const props = {}, hand = new THREE.Group(); hand.visible = false; scene.add(hand);
  { const M = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m * 0.35, emissive: c, emissiveIntensity: 0.08 }), wood = M('#a9683a', 0.55), box = (w, h, d, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; return q; };
    // Redskapens arbetssida vetter mot −z och greppet ut från hästen.
    const oval = (rx, ry, h, m, z) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, h, 24), m); q.rotation.x = Math.PI / 2; q.scale.set(rx, 1, ry); q.position.z = z; q.castShadow = true; return q; };
    const strap = (rx, c, z) => { const q = new THREE.Mesh(new THREE.TorusGeometry(rx, 0.007, 6, 16, Math.PI), M(c, 0.8)); q.scale.set(1, 0.55, 2.4); q.rotation.x = Math.PI / 2; q.position.z = z; return q; };
    const brushy = (rx, ry, body, hair, hl) => { const g = new THREE.Group(); g.add(oval(rx, ry, 0.028, body, 0.014 + hl)); const n = 90, bm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.005, hl), M(hair, 0.9), n), R = rng(3), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 0.93; m.makeTranslation(Math.cos(a) * r * rx, Math.sin(a) * r * ry, hl / 2); bm.setMatrixAt(i, m); } g.add(bm, strap(rx * 0.8, '#5a341c', 0.03 + hl)); return g; };
    { const g = new THREE.Group(), m = M('#2f6b3c', 0.75); g.add(oval(0.075, 0.055, 0.016, m, 0.02)); for (const k of [1, 0.68, 0.36]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.068 * k, 0.005, 5, 22), m); t.scale.y = 0.74; t.position.z = 0.008; g.add(t); } g.add(strap(0.06, '#234f2d', 0.028)); props.skrapa = g; }
    props.rotborste = brushy(0.095, 0.034, wood, '#d9b36a', 0.04); props.mjuk = brushy(0.088, 0.045, M('#6b1f26', 0.5), '#3a2a20', 0.026);
    { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 2), M('#e8c65a', 0.95)); s.scale.set(1.15, 0.85, 0.6); s.position.z = 0.03; s.castShadow = true; g.add(s); props.svamp = g; }
    { const g = new THREE.Group(), m = M('#b9bcc2', 0.3, 0.8); g.add(box(0.13, 0.02, 0.012, wood, 0, 0.045, 0.02)); for (let i = 0; i < 15; i++) g.add(box(0.0035, 0.05, 0.005, m, -0.058 + i * 0.0083, 0.012, 0.02)); props.kam = g; }
    { const g = new THREE.Group(), m = M('#a9adb3', 0.3, 0.85); g.add(box(0.008, 0.008, 0.05, m, 0, 0, 0.025)); g.add(box(0.012, 0.09, 0.008, m, 0, 0.045, 0.05)); { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.085, 4, 12), M('#b3261e', 0.5)); h.position.set(0, 0.135, 0.05); g.add(h); } props.hov = g; }
    // Handen man kliar med: en handske med böjda fingrar.
    { const g = new THREE.Group(), m = M('#4a3a30', 0.85), cap = (r, l, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = true; g.add(q); return q; }; const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), m); palm.scale.set(1, 1.05, 0.5); palm.position.set(0, -0.01, 0.045); palm.castShadow = true; g.add(palm);
      for (let i = 0; i < 4; i++) { const x = -0.03 + i * 0.02, l = i === 0 || i === 3 ? 0.026 : 0.034; cap(0.0105, l, x * 1.05, 0.045, 0.043, -0.35, -x * 2); cap(0.0098, 0.02, x * 1.15, 0.045 + l * 1.05, 0.018, -1.15, -x * 2); } cap(0.0115, 0.032, 0.046, 0.006, 0.035, -0.5, -0.9); cap(0.026, 0.05, 0, -0.07, 0.066, 0.45); g.scale.setScalar(1.25); props.klia = g; g.visible = false; hand.add(g); }
    for (const k of TOOLS) { props[k].visible = false; hand.add(props[k]); } }

  // ---------- Hovarna ----------
  // Undersidan av hoven byggs första gången den visas: sula, stråle, sko och leran som sitter fast.
  const soles = [null, null, null, null], fly = [];
  function sole(i) { if (soles[i]) return soles[i]; const m = horse.skin; if (!m) return null; const P = m.geometry.attributes.position, K = m.geometry.attributes.part, L = i % 2 === 0, F = i < 2; let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
    for (let q = 0; q < P.count; q++) { const x = P.getX(q), y = P.getY(q), z = P.getZ(q); if (y > 0.022 || (x > 0) !== L || (z > 0) !== F || z < -0.8 || (K.getX(q) > 0.5 && K.getX(q) < 1.5)) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2, rz = (z1 - z0) / 2, g = new THREE.Group(), std = (c, r = 0.85, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, emissive: c, emissiveIntensity: 0.16 }), root = new THREE.Group(); root.position.set(cx, 0, cz); root.rotation.x = Math.PI / 2; g.add(root);   // i root: x åt sidan, y mot tån, z ut från sulan
    const flat = (pts, c, z, h, r) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a * rx, b * rz))), q = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), std(c, r)); q.position.z = z; q.receiveShadow = true; root.add(q); return q; };
    const ring = (k, a0 = 0, a1 = 6.283) => Array.from({ length: 33 }, (_, j) => { const a = a0 + ((a1 - a0) * j) / 32, s = Math.sin(a); return [Math.cos(a) * k * (s < 0 ? 0.97 : 1), s * k]; });
    flat(ring(0.985), '#4a3d33', 0, 0.004); flat(ring(0.9), '#a08a72', 0.003, 0.002, 0.95);
    // Strålen: en kil av mjukare horn med spetsen mot tån och en fåra på var sida.
    flat([[-0.5, -0.86], [0.5, -0.86], [0.1, 0.3], [0, 0.36], [-0.1, 0.3]], '#3a2d25', 0.0045, 0.001, 0.95); flat([[-0.36, -0.84], [-0.07, -0.7], [0, -0.55], [0.07, -0.7], [0.36, -0.84], [0.05, 0.18], [0, 0.24], [-0.05, 0.18]], '#7a6457', 0.005, 0.009, 0.75);
    { const out = ring(1.0, -0.98, Math.PI + 0.98), inn = ring(0.74, -0.98, Math.PI + 0.98).reverse(), sh = flat([...out, ...inn], '#a9a7a2', 0.004, 0.009, 0.38); sh.material.metalness = 0.25; for (const a of [0.1, 0.5, 0.9, 2.24, 2.64, 3.04]) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.003), std('#55534f', 0.5, 0.2)); n.position.set(Math.cos(a) * 0.87 * rx, Math.sin(a) * 0.87 * rz, 0.0145); root.add(n); } }
    const clods = [], R = rng(50 + i), mat = std('#5a3d24', 0.95), grass = std('#6d7a35', 0.9);
    for (const [a, b, s] of [[-0.52, -0.5, 1.1], [0.52, -0.5, 1.1], [-0.42, -0.08, 1.15], [0.42, -0.08, 1.15], [0, 0.42, 1.2], [-0.42, 0.36, 1], [0.42, 0.36, 1], [0, 0.05, 1], [0, -0.42, 1.05]]) { const ge = new THREE.IcosahedronGeometry(1, 2), q = ge.attributes.position; const kk = {}; for (let n = 0; n < q.count; n++) { const id = [q.getX(n), q.getY(n), q.getZ(n)].map(t => t.toFixed(2)).join(); const f = kk[id] || (kk[id] = 0.84 + R() * 0.26); q.setXYZ(n, q.getX(n) * f, q.getY(n) * f, q.getZ(n) * f); } ge.computeVertexNormals();
      const c = new THREE.Mesh(ge, mat); c.scale.set(rx * 0.31 * s, rz * 0.27 * s, 0.013); c.position.set(a * rx, b * rz, 0.012); c.rotation.z = R() * 6; c.castShadow = true; for (let t = 0; t < 2; t++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.12), grass); st.position.set(R() - 0.5, R() - 0.5, 0.9); st.rotation.z = R() * 3; c.add(st); } root.add(c); clods.push({ m: c, u: a * rx, v: b * rz, hp: 0, on: false }); }
    { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.017, 0), std('#a3a5a8', 0.7)); c.scale.z = 0.8; c.position.set(-0.3 * rx, -0.22 * rz, 0.014); root.add(c); clods.push({ m: c, u: -0.3 * rx, v: -0.22 * rz, hp: 0, on: false, stone: true }); }
    const S = soles[i] = { g, root, clods, rx, rz, amount: 0 }; if (!horse.onHoofBone(i, g)) soles[i] = null; return soles[i]; }
  // Lägger ut så mycket lera i hoven som hästen har samlat på sig.
  function fillSole(i) { const s = sole(i), c = o.care(); if (!s) return; const n = Math.round(clamp(c.hoof[i], 0, 1) * 9); s.n = n; s.amount = c.hoof[i]; s.clods.forEach((q, k) => { q.on = q.stone ? !!(c.stone & (1 << i)) : k < n; q.hp = q.stone ? 0.07 : 0.028; q.m.visible = q.on; }); }
  function legAt(h) { return h.y < 0.98 && !h.hair ? (h.z > 0 ? 0 : 2) + (h.x > 0 ? 0 : 1) : -1; }
  function liftHoof(i) { G.hoof = i; G.hoofT = 0; G.side = i % 2 ? -1 : 1; fillSole(i); sfx('gstep'); hand.visible = false; const s = soles[i]; if (s && !s.clods.some(q => q.on)) G.doneT = 1.1; else G.doneT = 0; tip(); }
  function dropHoof() { const i = G.hoof; if (i < 0) return; G.hoof = -1; G.doneT = 0; G.last = null; sfx('gstep'); const nx = nextHoof(); if (G.tool === 'hov' && nx >= 0) face(nx); else if (G.tool === 'hov') pickTool(status(o.care()).next || 'mjuk'); tip(); }
  const nextHoof = () => { const c = o.care(); return ORDER.find(i => c.hoof[i] > 0.12 || c.stone & (1 << i)) ?? -1; };
  function face(i) { setSide(i % 2 ? -1 : 1); G.fz = i < 2 ? 0.42 : -0.5; G.fy = 0.72; }
  function scrape(x, y) { const s = soles[G.hoof]; if (!s) return; aim(x, y); s.root.updateWorldMatrix(true, false); const n = v1.set(0, 0, 1).transformDirection(s.root.matrixWorld).clone(), c = v2.setFromMatrixPosition(s.root.matrixWorld).clone(), d = ray.ray.direction.dot(n); if (Math.abs(d) < 1e-3) return;
    const t = c.addScaledVector(n, 0.02).sub(ray.ray.origin).dot(n) / d, p = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t), l = s.root.worldToLocal(p.clone()), pr = G.last; G.last = { hu: l.x, hv: l.y };
    hand.visible = Math.hypot(l.x / s.rx, l.y / s.rz) < 1.8; hand.position.copy(p); hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(s.root.matrixWorld)); hand.rotateZ(Math.PI); if (!pr || pr.hu === undefined || !G.ptr) return;
    const du = l.x - pr.hu, dv = l.y - pr.hv, len = Math.hypot(du, dv); if (len < 0.0008) return; const k = dv > 0.25 * len ? 1 : 0.4; let hit = false;
    for (const q of s.clods) { if (!q.on) continue; const a = clamp(((q.u - pr.hu) * du + (q.v - pr.hv) * dv) / (len * len), 0, 1), dd = Math.hypot(pr.hu + du * a - q.u, pr.hv + dv * a - q.v); if (dd > 0.03) continue; hit = true; q.hp -= Math.min(len, 0.06) * k; q.m.rotation.x = (Math.random() - 0.5) * 0.35;
      if (q.hp <= 0) { q.on = false; pop(q, n); } }
    G.stroke += len; if (G.sndT <= 0) { sfx(hit ? 'pick' : 'picksoft'); G.sndT = 0.13; }
    if (!hit && Math.abs(l.x) < s.rx * 0.2 && l.y < 0 && G.t - G.tugT > 4 && len > 0.004 && s.clods.some(q => q.on)) { G.tugT = G.t; horse.emote('pinned', 0.9); say('Akta strålen, den är känslig.'); }
    const left = s.clods.filter(q => q.on && !q.stone).length, ca = o.care(); if (s.n) ca.hoof[G.hoof] = (s.amount * left) / s.n; if (!s.clods.some(q => q.on) && G.doneT <= 0) { ca.hoof[G.hoof] = 0; ca.stone &= ~(1 << G.hoof); G.work += 3 + (s.n || 0) * 0.3; G.doneT = 0.75; sfx('soft'); horse.emote('calm', 1.6); } }
  function pop(q, n) { const w = q.m.getWorldPosition(new THREE.Vector3()), m = q.m; m.updateWorldMatrix(true, false); const f = new THREE.Mesh(m.geometry, m.material); m.matrixWorld.decompose(f.position, f.quaternion, f.scale); scene.add(f); m.visible = false;
    fly.push({ f, t: 0, v: new THREE.Vector3(n.x * 0.5 + (Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.4, n.z * 0.5 + (Math.random() - 0.5) * 0.5), r: Math.random() * 8 }); for (let i = 0; i < 4; i++) puff(w, n, 'bit', '#4a321d'); sfx(q.stone ? 'pebble' : 'clod'); if (q.stone) say('Där satt en sten! Bra att du hittade den.'); }

  // ---------- Ett drag med redskapet ----------
  function stroke(h) { const pr = G.last; G.last = h; if (!pr || pr.x === undefined) return; const dx = h.x - pr.x, dy = h.y - pr.y, dz = h.z - pr.z, len = Math.hypot(dx, dy, dz); if (len < 0.004 || len > 0.7) { if (len < 0.004) G.last = pr; return; }
    const c = o.care(), T = G.tool; G.stroke += len; let amt = Math.min(3, len / 0.1), snd = 'stroke';
    if (G.scr) return scratch(h, len);
    if (T === 'hov') { const i = legAt(h); if (i >= 0 && dy < 0) { G.held += -dy; if (G.held > 0.13) { G.held = 0; liftHoof(i); } } return; }
    if (T === 'kam') return comb(h, dy, len, c);
    if (h.hair) { return; }
    // Skrapan gör mest nytta i cirklar, borstarna när man följer hårens riktning bakåt och nedåt.
    const an = Math.atan2(dy, dz); if (G.ang !== null) { let d = Math.abs(an - G.ang); if (d > Math.PI) d = 2 * Math.PI - d; G.circ = lerp(G.circ, d > 0.12 && d < 1.9 ? 1 : 0, 0.18); } G.ang = an;
    if (T === 'skrapa') { amt *= 0.6 + 0.9 * G.circ; snd = 'curry'; } else if (T === 'svamp') snd = 'sponge'; else if (dz * 0.9 - dy * 0.35 > 0.55 * len && h.z < 1.1) amt *= 0.55;
    const r = brush(c, T, h.x > 0 ? 1 : -1, h.z, h.y, amt); G.calm = Math.min(1, G.calm + len * 0.25);
    if (r.dislike && G.t - G.tugT > 2.5) { G.tugT = G.t; G.calm = 0; horse.emote('pinned', 1.2); say('Hästen ogillar hårda borstar i ansiktet. Ta den mjuka.'); }
    if ((T === 'skrapa' || T === 'rotborste') && r.zone === 'mage' && o.nature().dislike === 'mage' && G.t - G.tugT > 5) { G.tugT = G.t; G.calm = 0; horse.emote('pinned', 1.1); say('Hästen är kittlig under magen. Ta den mjuka borsten där.'); }
    if (r.wet && G.t - G.tugT > 3) { G.tugT = G.t; say('Leran är blöt. Skölj med svampen, eller vänta tills den har torkat.'); }
    const dust = r.dust * 5, mud = r.mud * 6; G.acc = (G.acc || 0) + dust; G.accM = (G.accM || 0) + mud; let n = 0; while (G.acc > 1 && n++ < 3) { G.acc -= 1; puff(h.p, h.n, 'dust', '#9a9082'); } n = 0; while (G.accM > 1 && n++ < 3) { G.accM -= 1; puff(h.p, h.n, 'bit', c.wet > 0.35 ? '#3a2716' : '#7a5a36'); } G.acc = Math.min(G.acc, 3); G.accM = Math.min(G.accM, 3);
    if (r.shine > 0.02 && Math.random() < 0.3) o.spark(h.p, h.n);
    // På våren fäller hästen sin vinterpäls. Då lossnar stora tussar.
    if (T === 'skrapa' && G.shed && Math.random() < len * 2.2) puff(h.p, h.n, 'hair', o.coat());
    if (G.sndT <= 0) { sfx(snd); G.sndT = snd === 'curry' ? 0.16 : 0.24; } }
  // Man och svans reds ut nerifrån: topparna först. Drar man uppe vid roten medan det är tovigt rycker det till.
  function comb(h, dy, len, c) { if (!h.hair) return; const k = h.z > 0 ? 'mane' : 'tail', t = c[k], tipk = clamp((h.part - 1) / 0.42, 0, 1); if (G.sndT <= 0) { sfx('comb'); G.sndT = 0.22; } if (t <= 0 || dy > 0) return;
    if (tipk < t - 0.55) { if (G.t - G.tugT > 2.2) { G.tugT = G.t; G.calm = 0; horse.emote('pinned', 0.9); say('Det drar i håret! Börja längst ner i topparna.'); } c[k] = Math.max(0, t - len * 0.12); return; }
    const n0 = Math.floor(t * 7), nt = Math.max(0, t - len * 0.62); c[k] = nt < 0.04 ? 0 : nt; G.calm = Math.min(1, G.calm + len * 0.3); if (Math.floor(c[k] * 7) < n0) { puff(h.p, h.n, 'bit', ['#a8642a', '#c9a24a', '#8a8f3c'][n0 % 3]); puff(h.p, h.n, 'dust', '#9a9082'); } if (c[k] === 0) { sfx('soft'); horse.emote('calm', 1.4); } }

  // ---------- Knapparna ----------
  const ui = el('div'); ui.id = 'groom'; ui.className = 'hide'; const top = el('div', 'gtop'), hint = el('div', 'ghint'), meter = el('div', 'gmeter'), fill = el('b'), mt = el('span'), tools = el('div', 'gtools'), side = el('button', 'gside'), done = el('button', 'gdone'); const bar = el('i'); bar.append(fill); meter.append(mt, bar); top.append(meter, hint);
  const btns = {}; TOOLS.forEach((k, i) => { const b = el('button', 'gt'), w = el('span', 'gi'); w.append(icon('g_' + k)); const l = el('span', 'gl'); b.append(w, l, el('kbd', '', String(i + 1))); b.addEventListener('click', () => pickTool(k, true)); btns[k] = { b, l }; tools.append(b); });
  side.append(icon('swap'), el('span')); side.addEventListener('click', () => { if (G.hoof >= 0) dropHoof(); setSide(-G.side); }); done.addEventListener('click', () => api.end()); ui.append(top, side, done, tools); document.body.append(ui);
  function labels() { for (const k of TOOLS) { btns[k].l.textContent = tr(NAMES[k]); btns[k].b.setAttribute('aria-label', tr(NAMES[k]).replace(/\u00ad/g, '')); } side.lastChild.textContent = tr('Byt sida'); done.textContent = tr('Klar'); mt.textContent = tr('Renhet'); }
  function say(t) { hint.textContent = tr(t); G.tipT = 3.2; hint.classList.remove('bump'); void hint.offsetWidth; hint.classList.add('bump'); }
  function tip() { if (G.tipT > 0) return; const t = tr(G.scr ? (G.hit ? 'Fortsätt så länge ni vill. Tryck på Klar när ni är nöjda.' : 'Klia hästen med handen. Titta på mulen, så ser du var det är skönt.') : G.hoof >= 0 ? HOOFTIP : G.fin ? 'Skinande ren! Tryck på Klar när du är nöjd.' : TIPS[G.tool]); if (hint.textContent !== t) hint.textContent = t; }
  function pickTool(k, user) { if (G.hoof >= 0 && k !== 'hov') dropHoof(); G.tool = k; G.last = null; G.held = 0; for (const q of TOOLS) { btns[q].b.classList.toggle('on', q === k); props[q].visible = q === k; } if (user) { sfx('gtool'); G.tipT = 0; }
    if (k === 'hov') { const n = nextHoof(); if (n >= 0) face(n); else { G.fy = 0.72; } } else if (k === 'kam') { const c = o.care(); if (c.mane >= c.tail || c.tail < 0.12) { G.fz = 0.75; G.fy = 1.5; } else { G.fz = -0.95; G.fy = 1.05; } } else if (user && G.fy < 0.9) { G.fy = 1.1; G.fz = 0.2; } tip(); }
  function setSide(s) { G.side = s; G.yawT = s * (!G.scr ? Math.PI / 2 : o.aspect() < 1 ? 0.92 : 1.3); G.last = null; }

  // ---------- Pekaren ----------
  const live2 = new Map(); let pinch = 0;
  function down(e) { if (!G.on || G.k < 0.5) return; e.stopImmediatePropagation(); e.preventDefault(); o.wake(); live2.set(e.pointerId, [e.clientX, e.clientY]); if (live2.size === 2) { const [a, b] = [...live2.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); G.ptr = null; return; }
    try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt tryck */ } if (G.hoof < 0) bake(); const h = G.hoof >= 0 ? null : hitNear(e.clientX, e.clientY); G.last = null; G.ang = null; G.held = 0; G.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: G.t, brush: G.hoof >= 0 || !!h }; G.path = [[e.clientX, e.clientY]]; }
  function move(e) { if (!G.on) return; e.stopImmediatePropagation(); if (live2.has(e.pointerId)) live2.set(e.pointerId, [e.clientX, e.clientY]); if (live2.size === 2) { const [a, b] = [...live2.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 10) G.zoom = clamp(G.zoom * (pinch / d), 0.6, 1.8); pinch = d; return; }
    const p = G.ptr; if (!p) { if (e.pointerType === 'mouse') G.hover = [e.clientX, e.clientY]; return; } if (p.id !== e.pointerId) return;
    if (p.brush) G.path.push([e.clientX, e.clientY]); else { G.yawT -= (e.clientX - p.x) * 0.006; G.pitch = clamp(G.pitch + (e.clientY - p.y) * 0.004, -0.15, 0.7); G.side = Math.sin(G.yawT) >= 0 ? 1 : -1; } p.x = e.clientX; p.y = e.clientY; }
  function up(e) { live2.delete(e.pointerId); if (!G.on) return; e.stopImmediatePropagation(); const p = G.ptr; if (!p || p.id !== e.pointerId) return; if (G.tool === 'hov' && p.brush && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 9 && G.t - p.t < 0.5) { if (G.hoof < 0) { const h = hitNear(e.clientX, e.clientY), i = h ? legAt(h) : -1; if (i >= 0) { G.path = []; liftHoof(i); } } } else flushPath(); G.ptr = null; G.last = null; if (e.pointerType !== 'mouse') hand.visible = false; }
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move, true); canvas.addEventListener('pointerup', up, true); canvas.addEventListener('pointercancel', up, true);
  canvas.addEventListener('wheel', e => { if (!G.on) return; e.stopImmediatePropagation(); e.preventDefault(); G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.6, 1.5); }, { passive: false, capture: true });
  // Följer pekarens väg i högst fyra steg per bild, så att snabba drag inte hoppar över ställen.
  function flushPath() { const P = G.path; if (!P.length) return; const last = P[P.length - 1]; let n = Math.min(4, P.length); for (let k = 1; k <= n; k++) { const q = P[Math.round((P.length * k) / n) - 1]; if (G.hoof >= 0) { scrape(q[0], q[1]); continue; } const h = hitNear(q[0], q[1]); if (!h) { G.last = null; continue; } place(h); if (G.ptr) { stroke(h); if (G.hoof >= 0) break; } } G.path = G.hoof >= 0 || !G.ptr ? [] : [last]; if (G.path.length === 1 && n === 1) G.path = []; }
  function place(h) { hand.visible = true; hand.position.copy(h.p).addScaledVector(h.n, 0.004); v1.copy(h.n); v2.copy(UP).addScaledVector(v1, -v1.y).normalize(); if (v2.lengthSq() < 0.1) v2.set(1, 0, 0); v3.crossVectors(v2, v1); hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3, v2, v1)); G.at = h; }

  // ---------- Klia med handen ----------
  // Inget på skärmen säger var stället är. Hästen visar det: mulen sträcks ut, huvudet sjunker och den lutar sig mot handen ju närmare man är.
  function scratch(h, len) { const N = o.nature(), s = N.spot, d = Math.hypot(h.z - s.z, h.y - s.y), warm = d < s.r ? 1 : clamp(1 - (d - s.r) / 0.3, 0, 1) * 0.42; G.warm = warm; G.warmT = 0.5; G.stroke += len; G.hx = h.x > 0 ? 1 : -1;
    if (warm > G.itch) G.itch = Math.min(warm, G.itch + len * (warm > 0.9 ? 0.75 : 1.1)); if (G.sndT <= 0) { sfx('scratch'); G.sndT = 0.15; } if (Math.random() < len * 1.4) puff(h.p, h.n, 'dust', '#9a9082');
    const z = zoneAt(h.z, h.y); if (z === N.dislike && (z !== 'mage' || Math.abs(h.z) < 0.5) && warm < 0.2 && G.itch < 0.4 && G.t - G.tugT > 3) { G.ticklish = (G.ticklish || 0) + len; if (G.ticklish > 0.25) { G.ticklish = 0; G.tugT = G.t; G.itch = 0; horse.emote('pinned', 1.3); sfx('snort'); say('Där är hästen kittlig. Prova någon annanstans.'); } }
    if (warm > 0.9 && G.itch > 0.92) { G.found = (G.found || 0) + len; if (G.found > 0.9 && !G.hit) { G.hit = true; G.work = 6; sfx('good'); sfx('sigh'); for (let i = 0; i < 6; i++) o.spark(h.p, h.n); const first = o.foundSpot(N.spot.id); say(first ? 'Där kliar det skönt! Nu vet du var hästen helst vill bli kliad.' : 'Mm, precis där.'); } else if (G.hit && G.lipT <= 0) { G.lipT = 1.6 + Math.random(); sfx('lips'); } } }

  const api = { get on() { return G.on; }, get scr() { return G.on && G.scr; }, get itch() { return G.on && G.scr ? G.itch : 0; }, get hside() { return G.hx || 1; }, get active() { return G.on || G.k > 0; }, get k() { return G.k; }, G,
    lift_: liftHoof, soles, lift() { return G.on && G.hoof >= 0 ? { i: G.hoof, k: 1 } : null; }, get calm() { return G.on ? G.calm : 0; },
    begin(sideNow = 1, scr = false) { if (G.on || !horse.skin) return false; const c = o.care(), s = status(c); Object.assign(G, { on: true, hoof: -1, work: 0, start: cleanOf(c), t: 0, calm: 0, zoom: 1, pitch: 0.1, fz: 0.25, fy: 1.12, ptr: null, path: [], last: null, tugT: -9, tipT: 0, doneT: 0, fin: false, statT: 0, stroke: 0 }); live2.clear(); { const m = new Date().getMonth(); G.shed = m >= 2 && m <= 4; }
      G.scr = scr; G.itch = 0; G.warm = 0; G.found = 0; G.hit = false; G.lipT = 0; G.ticklish = 0; ui.classList.toggle('scr', scr); setSide(sideNow); G.yaw = G.yawT; labels(); pickTool(scr ? 'mjuk' : s.next || 'mjuk'); if (scr) { for (const q of TOOLS) props[q].visible = false; G.pitch = 0.12; G.fz = o.aspect() < 1 ? 0.3 : 0.35; G.fy = o.aspect() < 1 ? 1.36 : 1.32; G.zoom = o.aspect() < 1 ? 1.62 : 1.06; } props.klia.visible = scr; if (!scr && s.next !== 'hov' && s.next !== 'kam') { G.fz = 0.25; G.fy = 1.12; } ui.classList.remove('hide'); document.body.classList.add('grooming'); return true; },
    end() { if (!G.on) return; if (G.hoof >= 0) G.hoof = -1; G.on = false; hand.visible = false; G.ptr = null; G.hover = null; ui.classList.add('hide'); document.body.classList.remove('grooming'); const now = cleanOf(o.care()); if (G.scr) { G.scr = false; props.klia.visible = false; o.scratched({ hit: G.hit, stroke: G.stroke }); return; } o.done({ gain: now - G.start, work: G.work, clean: now, shine: status(o.care()).G, stroke: G.stroke }); },
    key(k) { if (!G.on) return false; if (k === 'escape' || k === 'u' || k === 'enter') { if (G.hoof >= 0 && k === 'escape') dropHoof(); else api.end(); return true; } if (G.scr && k !== 'q' && k !== 'e') return true; if (k >= '1' && k <= '6') { pickTool(TOOLS[+k - 1], true); return true; } if (k === 'q' || k === 'e' || k === 'arrowleft' || k === 'arrowright') { side.click(); return true; } return true; },
    update(dt) { G.t += dt; G.sndT -= dt; if (G.scr) { G.lipT -= dt; G.warmT -= dt; if (!(G.warmT > 0) || G.warm < G.itch) G.itch = Math.max(0, G.itch - dt * (G.warmT > 0 ? 0.5 : 0.28)); } updateParts(dt); for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt; f.v.y -= 6 * dt; f.f.position.addScaledVector(f.v, dt); f.f.rotation.x += f.r * dt; const y = o.ground() + 0.012; if (f.f.position.y < y) { f.f.position.y = y; f.v.set(0, 0, 0); f.r = 0; } if (f.t > 6) { scene.remove(f.f); fly.splice(i, 1); } }
      G.k = clamp(G.k + (G.on ? dt * 2.4 : -dt * 3), 0, 1); if (!G.on) { for (const s of soles) if (s && G.k <= 0) s.g.visible = false; return; } for (let i = 0; i < 4; i++) if (soles[i]) soles[i].g.visible = true;
      G.bakeT -= dt; if (G.hoof < 0 && G.bakeT <= 0 && (G.ptr || G.hover)) bake(); if (G.ptr && G.path.length) flushPath(); else if (!G.ptr && G.hover && G.k > 0.9) { const [x, y] = G.hover; if (G.hoof >= 0) scrape(x, y); else { const h = hitAt(x, y); if (h) place(h); else hand.visible = false; } }
      // Bilden glider mot stället man borstar, så att man når hela hästen utan att flytta kameran själv.
      if (G.ptr && G.ptr.brush && G.at && G.hoof < 0 && !G.scr) { const m = o.aspect() < 1 ? 1.15 : 0.6; G.fz = lerp(G.fz, clamp(G.at.z * (o.aspect() < 1 ? 1 : 0.75), -1.05, 1.35), Math.min(1, dt * m)); G.fy = lerp(G.fy, clamp(G.at.y, 0.55, 1.6), Math.min(1, dt * 0.6)); }
      if (G.hoof >= 0) { G.hoofT += dt; if (G.doneT > 0) { G.doneT -= dt; if (G.doneT <= 0) dropHoof(); } } else G.calm = Math.max(0, G.calm - dt * 0.05);
      G.tipT -= dt; G.statT = (G.statT || 0) - dt; if (G.scr) { if (G.tipT <= 0) tip(); } else if (G.statT <= 0) { G.statT = 0.25; const c = o.care(), s = status(c), cl = cleanOf(c); fill.style.width = cl.toFixed(0) + '%'; for (const q of TOOLS) btns[q].b.classList.toggle('need', s.next === q && q !== G.tool);
        const fin = cl > 98.5 && s.G > 0.4; if (fin && !G.fin) { sfx('good'); horse.emote('proud', 1.8); G.tipT = 0; } G.fin = fin; side.classList.toggle('need', G.hoof < 0 && !fin && s.sides[G.side > 0 ? 0 : 1] < 2.5 && s.sides[G.side > 0 ? 1 : 0] > 9); if (G.tipT <= 0) tip(); } },
    // Kameran läggs ovanpå spelets egen, med mjuk övergång in och ut.
    camera(S, tgtNow, clampTo) { if (G.k <= 0) return; const e = G.k * G.k * (3 - 2 * G.k), dt = o.dt(); G.yaw = lerp(G.yaw, G.yawT, Math.min(1, dt * 5)); const s = G.hoof >= 0 && G.hoofT > 0.15 ? soles[G.hoof] : null; G.hk = lerp(G.hk || 0, s ? 1 : 0, Math.min(1, dt * 5));
      const tall = o.aspect() < 1, dist = (tall ? 3.0 : 2.75) * G.zoom, a = S.yaw + G.yaw, cp = Math.cos(G.pitch); tgt.set(S.x + Math.sin(S.yaw) * G.fz, S.y + G.fy - (tall ? 0.12 : 0.08), S.z + Math.cos(S.yaw) * G.fz); want.set(tgt.x + Math.sin(a) * dist * cp, tgt.y + 0.12 + Math.sin(G.pitch) * dist, tgt.z + Math.cos(a) * dist * cp);
      if (s) G.hs = s; if (G.hk > 0.01 && G.hs) { const r = G.hs.root; r.updateWorldMatrix(true, false); v1.set(0, 0, 1).transformDirection(r.matrixWorld); v2.setFromMatrixPosition(r.matrixWorld); const d = tall ? 0.46 : 0.42; v3.copy(v2).addScaledVector(v1, d); v3.y += 0.1; tgt.lerp(v2, G.hk); want.lerp(v3, G.hk); }
      want.y = Math.max(want.y, S.y + 0.25); clampTo(want); camera.position.lerp(want, e); tgtNow.lerp(tgt, e); camera.lookAt(tgtNow); camera.updateMatrixWorld(); } };
  return api;
}

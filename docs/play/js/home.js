// Stallgården: varje spelares egna stall. Samma plats i världen för alla, men det som står där inne
// byggs upp efter den vars stall man tittar på: stallplatser, färger, inredning, hage, ridbana och hästarna som är hemma.
import * as THREE from 'three';
import { HOME, heightAt, setHomeSegs, signTexture, JUMPS, weatherWood } from './world.js?v=1798561151';
import { STALL } from './data.js?v=1798561151';
import { buildHorse } from './horse.js?v=1798561151';
import { rng, clamp, angDiff } from './util.js?v=1798561151';

// Mått inne på gården, räknat från gårdens mitt. +z är söderut, mot grinden.
export const YARD = { rowZ: -27.2, boxW: 4.2, back: -29.6, front: -24.8, hage: { x: -27, z: 2, hw: 11, hd: 20 }, bana: { x: 27, z: 3, hw: 11, hd: 19 } };
const colOf = (kind, id) => (STALL[kind].find(a => a[0] === id) || STALL[kind][0])[2];
const M = o => new THREE.MeshLambertMaterial(o);
// Små ritade mönster som läggs sida vid sida: grus, löv och takpannor.
function tile(kind, rep) {
  if (typeof document === 'undefined') return null;
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), R = rng(kind.length * 31 + 5);
  const dots = (n, r0, r1, col) => { for (let i = 0; i < n; i++) { const x = R() * N, y = R() * N, r = r0 + R() * (r1 - r0); c.fillStyle = col(R()); for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { c.beginPath(); c.ellipse(x + ox, y + oy, r, r * (0.55 + R() * 0.45), R() * 3, 0, 6.3); c.fill(); } } };
  if (kind === 'grus') { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, N, N); dots(1500, 1, 4.5, v => `rgba(${v > 0.5 ? '255,255,255' : '60,55,48'},${0.25 + v * 0.3})`); dots(500, 0.5, 1.6, () => 'rgba(40,36,30,0.5)'); }
  else if (kind === 'lov') { c.fillStyle = '#7d7d7d'; c.fillRect(0, 0, N, N); dots(260, 6, 16, () => 'rgba(20,30,20,0.45)'); dots(1500, 2.2, 5.5, v => `rgba(${v > 0.45 ? '235,255,215' : '25,45,25'},${0.3 + v * 0.35})`); }
  else { c.fillStyle = '#c4c4c4'; c.fillRect(0, 0, N, N); for (let y = 0; y < N; y += 32) { c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(0, y, N, 4); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(0, y + 4, N, 5); for (let x = (y / 32) % 2 ? 16 : 0; x < N; x += 32) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, y, 2, 32); c.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.12})`; c.fillRect(x + 2, y + 4, 30, 28); } } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const ground = (col, w, d) => M({ color: col, map: tile('grus', [w / 3.2, d / 3.2]) });

export function buildHome(scene) {
  const Y = heightAt(HOME.x, HOME.z), root = new THREE.Group(); root.position.set(HOME.x, Y, HOME.z); scene.add(root);
  const add = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const wood = M({ color: '#6b4a2e' }), white = M({ color: '#f3efe6' }), R = rng(77);

  // ----- Det som alltid står där: häcken, grinden och grusplanen -----
  { const pts = [], hw = HOME.hw, hd = HOME.hd, gap = 4.2;
    for (let x = -hw; x <= hw; x += 2.1) { pts.push([x, -hd, 0]); if (Math.abs(x) > gap) pts.push([x, hd, 0]); }
    for (let z = -hd + 2.1; z < hd; z += 2.1) pts.push([-hw, z, 1], [hw, z, 1]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 1, 1.5), M({ color: '#ffffff', map: tile('lov', [1.6, 1.4]) }), pts.length), o = new THREE.Object3D(), c = new THREE.Color();
    pts.forEach(([x, z, side], i) => { const h = 2.5 + R() * 0.35; o.position.set(x + (R() - 0.5) * 0.15, h / 2, z + (R() - 0.5) * 0.15); o.rotation.set(0, side ? Math.PI / 2 : 0, 0); o.scale.set(1, h, 0.9 + R() * 0.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.setHSL(0.31 + R() * 0.03, 0.5 + R() * 0.1, 0.3 + R() * 0.08)); });
    im.castShadow = true; im.receiveShadow = true; root.add(im);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.5, 4.4, 0.5), wood, s * (gap + 0.2), 2.2, hd).castShadow = true; }
    add(new THREE.BoxGeometry(gap * 2 + 1.6, 0.4, 0.5), wood, 0, 4.4, hd);
    // Grindhalvorna
    for (const s of [-1, 1]) { const leaf = new THREE.Group(); leaf.position.set(s * gap / 2, 0, hd); root.add(leaf);
      for (const y of [0.45, 0.95, 1.45]) add(new THREE.BoxGeometry(gap - 0.25, 0.12, 0.1), white, 0, y, 0, leaf);
      for (const x of [-gap / 2 + 0.2, 0, gap / 2 - 0.2]) add(new THREE.BoxGeometry(0.12, 1.6, 0.12), white, x, 0.8, 0, leaf); }
    const gravel = add(new THREE.CircleGeometry(13, 40), ground('#d6c7a4', 26, 26), 0, 0.03, 4); gravel.rotation.x = -Math.PI / 2; gravel.receiveShadow = true;
    const strip = add(new THREE.PlaneGeometry(34, 9), ground('#d6c7a4', 34, 9), 0, 0.03, -22); strip.rotation.x = -Math.PI / 2; strip.receiveShadow = true;
    const road = add(new THREE.PlaneGeometry(6, 22), ground('#d6c7a4', 6, 22), 0, 0.03, hd - 10); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; }
  // Skylten över grinden, läsbar från båda håll.
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture('Stallgården') });
  add(new THREE.PlaneGeometry(6.4, 1.6), signMat, 0, 5.5, HOME.hd + 0.03); add(new THREE.PlaneGeometry(6.4, 1.6), signMat, 0, 5.5, HOME.hd - 0.03).rotation.y = Math.PI;
  let signText = '';
  const setSign = t => { if (t === signText) return; signText = t; if (signMat.map) signMat.map.dispose(); signMat.map = signTexture(t); signMat.needsUpdate = true; };

  // ----- Det som byggs om efter vems stall det är -----
  let dyn = new THREE.Group(); root.add(dyn);
  const horses = [];   // { h, name, x, z, yaw, box, wander, ... } i gårdens egna mått
  const pool = [];
  const fence = (g, pts, h, segs, fh) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 3));
      for (let k = 0; k <= n; k++) add(new THREE.BoxGeometry(0.13, h + 0.1, 0.13), white, x1 + ((x2 - x1) * k) / n, (h + 0.1) / 2, z1 + ((z2 - z1) * k) / n, g).castShadow = true;
      for (const f of [0.92, 0.5]) { const r = add(new THREE.BoxGeometry(0.05, 0.11, len), white, (x1 + x2) / 2, h * f, (z1 + z2) / 2, g); r.rotation.y = Math.atan2(x2 - x1, z2 - z1); }
      segs.push({ x1: HOME.x + x1, z1: HOME.z + z1, x2: HOME.x + x2, z2: HOME.z + z2, r: 0.18, fh }); } };
  const plate = (g, text, x, y, z, w = 2.2) => { const t = signTexture(text); if (t) add(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t }), x, y, z, g); };

  function apply(view) {
    root.remove(dyn); dyn.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); } });
    dyn = new THREE.Group(); root.add(dyn);
    for (const q of horses) q.h.root.visible = false;
    horses.length = 0;
    const hm = view.home, n = hm.slots, on = id => hm.on.includes(id), built = id => hm.own.includes('build:' + id), segs = [], D = dyn;
    setSign(view.own ? 'Ditt stall' : view.name.slice(0, 12) + (/[sxz]$/i.test(view.name) ? '' : 's') + ' stall');
    const wall = weatherWood(M({ color: colOf('wall', hm.wall) }), 0, 0.19), roof = M({ color: new THREE.Color(colOf('roof', hm.roof)).multiplyScalar(1.5), map: tile('tak', [n * 2.2, 3.5]) }), x0 = -((n - 1) * YARD.boxW) / 2, L = n * YARD.boxW, depth = YARD.front - YARD.back, zc = (YARD.front + YARD.back) / 2;
    // Stallängan: en box per stallplats, med halvdörr så att hästen kan titta ut.
    add(new THREE.BoxGeometry(L + 0.3, 3.1, 0.22), wall, 0, 1.55, YARD.back, D).castShadow = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.2, 3.1, depth), wall, x0 - YARD.boxW / 2 + i * YARD.boxW, 1.55, zc, D).castShadow = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.26, 3.2, 0.26), white, x0 - YARD.boxW / 2 + i * YARD.boxW, 1.6, YARD.front, D);
    const rf = add(new THREE.BoxGeometry(L + 1.4, 0.22, depth + 2.6), roof, 0, 3.45, zc + 0.7, D); rf.rotation.x = 0.16; rf.castShadow = true;
    add(new THREE.BoxGeometry(L + 0.3, 0.5, 0.2), white, 0, 2.95, YARD.front, D);
    const names = [view.active.name, ...view.herd.map(h => h.name)];
    for (let i = 0; i < n; i++) { const x = x0 + i * YARD.boxW;
      add(new THREE.BoxGeometry(YARD.boxW - 0.3, 1.25, 0.12), wall, x, 0.625, YARD.front, D); add(new THREE.BoxGeometry(YARD.boxW - 0.3, 0.1, 0.16), white, x, 1.28, YARD.front, D);
      const straw = add(new THREE.PlaneGeometry(YARD.boxW - 0.3, depth - 0.3), M({ color: '#d8c178' }), x, 0.04, zc, D); straw.rotation.x = -Math.PI / 2;
      plate(D, names[i] || 'Ledig', x, 2.95, YARD.front + 0.12, 2.6);
      if (on('blommor')) { add(new THREE.BoxGeometry(2.2, 0.28, 0.4), wood, x, 1.0, YARD.front + 0.32, D); for (let k = 0; k < 6; k++) add(new THREE.SphereGeometry(0.16, 8, 6), M({ color: ['#e5567a', '#f2c230', '#ffffff', '#b06cf0'][(i + k) % 4] }), x - 0.9 + k * 0.36, 1.22, YARD.front + 0.32, D); } }
    segs.push(...[[x0 - YARD.boxW / 2 - 0.2, YARD.back - 0.2, x0 - YARD.boxW / 2 + L + 0.2, YARD.back - 0.2], [x0 - YARD.boxW / 2 - 0.2, YARD.front + 0.1, x0 - YARD.boxW / 2 + L + 0.2, YARD.front + 0.1], [x0 - YARD.boxW / 2 - 0.2, YARD.back, x0 - YARD.boxW / 2 - 0.2, YARD.front], [x0 - YARD.boxW / 2 + L + 0.2, YARD.back, x0 - YARD.boxW / 2 + L + 0.2, YARD.front]]
      .map(([x1, z1, x2, z2]) => ({ x1: HOME.x + x1, z1: HOME.z + z1, x2: HOME.x + x2, z2: HOME.z + z2, r: 0.3 })));
    // Rosetterna man har vunnit hänger på en tavla bredvid stallet.
    if (view.ros.length) { const bx = x0 + L - YARD.boxW / 2 + 2.6; add(new THREE.BoxGeometry(2.6, 1.7, 0.1), wood, bx, 1.9, YARD.front - 0.6, D); for (const s of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.12, 2.8, 0.12), wood, bx + s, 1.4, YARD.front - 0.6, D);
      view.ros.slice(0, 8).forEach((c, i) => { const rx = bx - 0.9 + (i % 4) * 0.6, ry = 2.3 - Math.floor(i / 4) * 0.75, m = new THREE.MeshBasicMaterial({ color: c }); add(new THREE.CircleGeometry(0.2, 14), m, rx, ry, YARD.front - 0.54, D); add(new THREE.PlaneGeometry(0.1, 0.34), m, rx - 0.07, ry - 0.3, YARD.front - 0.545, D); add(new THREE.PlaneGeometry(0.1, 0.34), m, rx + 0.07, ry - 0.3, YARD.front - 0.545, D);
        add(new THREE.CircleGeometry(0.09, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), rx, ry, YARD.front - 0.53, D); }); }
    // Inredning
    if (on('lyktor')) for (const [x, z] of [[-6, HOME.hd - 2], [6, HOME.hd - 2], [x0 - YARD.boxW / 2 - 1.4, YARD.front + 1], [x0 - YARD.boxW / 2 + L + 1.4, YARD.front + 1]]) { add(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8), M({ color: '#2b2622' }), x, 1.3, z, D); add(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), x, 2.8, z, D); add(new THREE.ConeGeometry(0.32, 0.22, 4), M({ color: '#2b2622' }), x, 3.12, z, D).rotation.y = Math.PI / 4; }
    if (on('vimplar')) { const cols = ['#e5567a', '#f2c230', '#4f9cf0', '#6fbf6a', '#ffffff']; for (let k = 0; k < 22; k++) { const t = k / 21, x = -(L / 2 + 0.6) + t * (L + 1.2), f = add(new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.MeshBasicMaterial({ color: cols[k % 5], side: THREE.DoubleSide }), x, 3.55 - Math.sin(t * Math.PI) * 0.0 - 0.2 * Math.sin(t * Math.PI * (n + 0)) ** 2, YARD.front + 1.85, D); f.rotation.x = Math.PI; f.scale.z = 0.12; }
      for (let k = 0; k < 9; k++) { const x = -3.6 + k * 0.9, f = add(new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.MeshBasicMaterial({ color: cols[k % 5], side: THREE.DoubleSide }), x, 3.95, HOME.hd, D); f.rotation.x = Math.PI; f.scale.z = 0.12; } }
    if (on('ho')) { add(new THREE.BoxGeometry(2.4, 0.7, 1), M({ color: '#7d8388' }), -11, 0.35, -8, D).castShadow = true; add(new THREE.BoxGeometry(2.1, 0.06, 0.74), M({ color: '#5aa0d0' }), -11, 0.68, -8, D); segs.push({ x1: HOME.x - 12, z1: HOME.z - 8, x2: HOME.x - 10, z2: HOME.z - 8, r: 0.6 }); }
    if (on('bank')) { add(new THREE.BoxGeometry(2.2, 0.1, 0.5), wood, 11, 0.5, -21.5, D); add(new THREE.BoxGeometry(2.2, 0.5, 0.08), wood, 11, 0.85, -21.75, D); for (const s of [-0.95, 0.95]) add(new THREE.BoxGeometry(0.1, 0.5, 0.45), wood, 11 + s, 0.25, -21.5, D); segs.push({ x1: HOME.x + 10, z1: HOME.z - 21.5, x2: HOME.x + 12, z2: HOME.z - 21.5, r: 0.4 }); }
    if (on('hobal')) { const hay = M({ color: '#d6b85a' }); for (const [x, y, z] of [[-14, 0.6, -22], [-15.4, 0.6, -22.4], [-14.7, 1.75, -22.2]]) { const b = add(new THREE.CylinderGeometry(0.62, 0.62, 1.2, 14), hay, x, y, z, D); b.rotation.z = Math.PI / 2; b.rotation.y = 0.3; b.castShadow = true; } segs.push({ x1: HOME.x - 15.6, z1: HOME.z - 22.2, x2: HOME.x - 13.8, z2: HOME.z - 22.2, r: 0.8 }); }
    if (on('flagga')) { add(new THREE.CylinderGeometry(0.06, 0.09, 8, 8), white, 9, 4, 22, D); add(new THREE.SphereGeometry(0.13, 8, 6), M({ color: '#e0a92b' }), 9, 8.05, 22, D); const fl = add(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({ color: colOf('wall', hm.wall), side: THREE.DoubleSide }), 10.05, 7.3, 22, D); fl.userData.flag = true; add(new THREE.PlaneGeometry(2, 0.28), new THREE.MeshBasicMaterial({ color: '#fff3c4', side: THREE.DoubleSide }), 10.05, 7.3, 22.01, D); }
    // Hagen: staket med en öppning mot gårdsplanen.
    const hg = YARD.hage, hasHage = built('hage');
    if (hasHage) fence(D, [[hg.x + hg.hw, hg.z - 2], [hg.x + hg.hw, hg.z - hg.hd], [hg.x - hg.hw, hg.z - hg.hd], [hg.x - hg.hw, hg.z + hg.hd], [hg.x + hg.hw, hg.z + hg.hd], [hg.x + hg.hw, hg.z + 2]], 1.3, segs, 1.3);
    // Ridbanan: sand, staket och två hinder.
    const bn = YARD.bana, hasBana = built('bana'); HOME.on.bana = hasBana;
    if (hasBana) { const sand = add(new THREE.PlaneGeometry(bn.hw * 2, bn.hd * 2), ground('#f1e2b6', bn.hw * 2, bn.hd * 2), bn.x, 0.035, bn.z, D); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true;
      fence(D, [[bn.x - bn.hw, bn.z + 3], [bn.x - bn.hw, bn.z + bn.hd], [bn.x + bn.hw, bn.z + bn.hd], [bn.x + bn.hw, bn.z - bn.hd], [bn.x - bn.hw, bn.z - bn.hd], [bn.x - bn.hw, bn.z - 3]], 1.1, segs, 1.1);
      JUMPS.filter(j => j.home).forEach((j, ji) => { const g = new THREE.Group(); g.position.set(j.x - HOME.x, 0, j.z - HOME.z); D.add(g); const cm = M({ color: ['#c93a2e', '#2f62b8'][ji] });
        for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 1.7, 0.16), white, s * (j.hw + 0.1), 0.85, 0, g).castShadow = true;
        for (const py of [j.h, j.h - 0.33]) for (let k = 0; k < 5; k++) { const sg = add(new THREE.CylinderGeometry(0.055, 0.055, (j.hw * 2) / 5, 8), k % 2 ? white : cm, -j.hw + (j.hw * 2 * (k + 0.5)) / 5, py, 0, g); sg.rotation.z = Math.PI / 2; } }); }
    setHomeSegs(segs);
    // Hästarna som är hemma. Box 0 är den häst man rider på just nu.
    const list = view.herd.map((h, i) => ({ ...h, box: i + 1 })); if (view.activeHome) list.unshift({ ...view.active, box: 0, isActive: true });
    list.forEach((hd, i) => { if (!pool[i]) { pool[i] = buildHorse(); scene.add(pool[i].root); } const h = pool[i]; h.root.visible = true; h.setLook({ ...hd.look, rug: hd.look.rug }, false, false);
      const bx = x0 + hd.box * YARD.boxW, out = hasHage && !hd.isActive;
      horses.push({ h, name: hd.name, idx: hd.isActive ? -1 : hd.box - 1, x: out ? hg.x + (R() - 0.5) * 14 : bx, z: out ? hg.z + (R() - 0.5) * 30 : YARD.rowZ, yaw: out ? R() * 6 : 0, out, wait: 1 + R() * 8, speed: 0, tx: 0, tz: 0, look: 0, lt: R() * 5 }); });
    api.view = view;
  }
  function update(dt, px, pz, T) {
    if (Math.hypot(px - HOME.x, pz - HOME.z) > 420) return;
    const hg = YARD.hage;
    for (const q of horses) {
      if (q.out) {
        if (q.wait > 0) { q.wait -= dt; q.speed = Math.max(0, q.speed - 3 * dt); if (q.wait <= 0) { q.tx = hg.x + (R() - 0.5) * (hg.hw * 2 - 4); q.tz = hg.z + (R() - 0.5) * (hg.hd * 2 - 4); } }
        else { const dx = q.tx - q.x, dz = q.tz - q.z; if (Math.hypot(dx, dz) < 1.4) q.wait = 6 + R() * 14; else { q.yaw += clamp(angDiff(q.yaw, Math.atan2(dx, dz)), -1.6 * dt, 1.6 * dt); q.speed = Math.min(1.4, q.speed + 1.5 * dt); q.x += Math.sin(q.yaw) * q.speed * dt; q.z += Math.cos(q.yaw) * q.speed * dt; } }
      }
      q.h.root.position.set(HOME.x + q.x, Y, HOME.z + q.z); q.h.root.rotation.y = q.yaw;
      // Hästen i boxen tittar efter den som går förbi.
      const near = Math.hypot(px - HOME.x - q.x, pz - HOME.z - q.z) < 9;
      const look = !q.out && near ? clamp(angDiff(q.yaw, Math.atan2(px - HOME.x - q.x, pz - HOME.z - q.z)), -0.9, 0.9) : 0;
      q.h.update(dt, { speed: q.speed, steer: 0, jump: -1, mode: q.out && q.wait > 0 && q.speed < 0.1 ? 'graze' : 'idle', react: null, slope: 0, look });
    }
    dyn.traverse(o => { if (o.userData.flag) o.rotation.y = Math.sin(T * 1.7) * 0.18; });
  }
  // Vilken av hästarna hemma står man bredvid? Svarar med hästens plats i listan, eller -1.
  const nearHorse = (x, z) => { let best = null, bd = 3.4; for (const q of horses) { if (q.idx < 0) continue; const d = Math.hypot(x - HOME.x - q.x, z - HOME.z - q.z); if (d < bd) { bd = d; best = q; } } return best; };
  const api = { apply, update, nearHorse, horses, view: null,
    inside: (x, z) => Math.abs(x - HOME.x) < HOME.hw && Math.abs(z - HOME.z) < HOME.hd,
    nearGate: (x, z) => Math.hypot(x - HOME.gate.x, z - HOME.gate.z) < 7.5,
    spotIn: () => ({ x: HOME.x, z: HOME.gate.z - 6, yaw: Math.PI }), spotOut: () => ({ x: HOME.x, z: HOME.gate.z + 6, yaw: 0 }) };
  return api;
}

// Stallgården: varje spelares egna stall. Samma plats i världen för alla, men det som står där inne
// byggs upp efter den vars stall man tittar på: stallplatser, färger, inredning, hage, ridbana och hästarna som är hemma.
import * as THREE from 'three';
import { createSigns, natureOf } from './signs.js?v=1798900611';
import { tr } from './i18n.js?v=1798900611';
import { HOME, heightAt, setHomeSegs, signTexture, stallOf, JUMPS, weatherWood } from './world.js?v=1798900611';
import { STALL } from './data.js?v=1798900611';
import { buildHorse } from './horse.js?v=1798900611';
import { SHAPES, yieldTo, detour } from './krock.js?v=1798900611';
import { arFol, folSkala } from './fol.js?v=1798900611';
import { unpack } from './care.js?v=1798900611';
import { seedOf } from './data.js?v=1798900611';
import { rng, clamp, angDiff } from './util.js?v=1798900611';
import { mats, roundBale, kit, windowAt, doorAt, lanternAt } from './build.js?v=1798900611';
import { hair, furry, furShader } from './pals.js?v=1798900611';

// Mått inne på gården, räknat från gårdens mitt. +z är söderut, mot grinden.
// Lösa saker på gården och var de står från början (mitt på saken).
export const MOVE = { ho: [-11, -8], bank: [11, -21.5], hobal: [-14.7, -22.2], flagga: [9.5, 22], hage: [-27, 2], bana: [27, 3], stall: [0, -27.2] };
export const BIG = { hage: 'Hagen', bana: 'Ridbanan', stall: 'Stallängan' };
export const YARD = { rowZ: -27.2, boxW: 4.2, back: -29.6, front: -24.8, hage: { x: -27, z: 2, hw: 11, hd: 20 }, bana: { x: 27, z: 3, hw: 11, hd: 19 } };
export const GIFT = [3.6, -20];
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
// Markytor som ligger på gräset: var och en får sin egen höjd och dras lite mot kameran i djupled, så att de inte flimrar mot varandra eller mot marken under.
let gLayer = 0;
const ground = (col, w, d) => { gLayer++; return M({ color: col, map: tile('grus', [w / 3.2, d / 3.2]), polygonOffset: true, polygonOffsetFactor: -1 - gLayer, polygonOffsetUnits: -2 - gLayer * 2 }); };

export function buildHome(scene, lite) {
  let stripMat = null;
  const Y = heightAt(HOME.x, HOME.z), root = new THREE.Group(); root.position.set(HOME.x, Y, HOME.z); scene.add(root);
  const add = (geo, mat, x, y, z, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const wood = M({ color: '#6b4a2e' }), white = M({ color: '#f3efe6' }), R = rng(77);

  // ----- Det som alltid står där: häcken, grinden och grusplanen -----
  { const pts = [], hw = HOME.hw, hd = HOME.hd, gap = 4.2;
    for (let x = -hw; x <= hw; x += 2.1) { pts.push([x, -hd, 0]); if (Math.abs(x) > gap) pts.push([x, hd, 0]); }
    for (let z = -hd + 2.1; z < hd; z += 2.1) pts.push([-hw, z, 1], [hw, z, 1]);
    // Häcken är mjuka, knöliga buskar som växer i varandra, mörkare nertill och inåt, i stället för raka lådor.
    const hg = new THREE.IcosahedronGeometry(1, 3); { const p = hg.attributes.position, n = new Float32Array(p.count * 3), cl = new Float32Array(p.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const b = Math.sin(v.x * 5.1 + v.y * 3.3) * Math.sin(v.z * 4.7 - v.y * 2.1) * 0.5 + Math.sin(v.x * 11 + v.z * 9 + v.y * 13) * 0.25, k = 1 + b * 0.16; n.set([v.x, v.y, v.z], i * 3); v.multiplyScalar(k); v.y = Math.max(v.y, -0.92); p.setXYZ(i, v.x * 1.3, v.y * 0.5, v.z * 0.85);
        const sh = (0.5 + 0.5 * Math.min(1, Math.max(0, (v.y + 0.9) / 1.5))) * (0.82 + 0.36 * (b + 0.5)); cl.set([sh, sh, sh], i * 3); }
      hg.setAttribute('normal', new THREE.BufferAttribute(n, 3)); hg.setAttribute('color', new THREE.BufferAttribute(cl, 3)); }
    const im = new THREE.InstancedMesh(hg, M({ color: '#ffffff', map: tile('lov', [6.5, 4.5]), vertexColors: true }), pts.length), o = new THREE.Object3D(), c = new THREE.Color();
    pts.forEach(([x, z, side], i) => { const h = 2.5 + R() * 0.35; o.position.set(x + (R() - 0.5) * 0.15, h / 2, z + (R() - 0.5) * 0.15); o.rotation.set(0, side ? Math.PI / 2 : 0, 0); o.scale.set(1 + R() * 0.15, h, 0.95 + R() * 0.3); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.setHSL(0.31 + R() * 0.03, 0.5 + R() * 0.1, 0.3 + R() * 0.08)); });
    im.castShadow = true; im.receiveShadow = true; root.add(im);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.5, 4.4, 0.5), wood, s * (gap + 0.2), 2.2, hd).castShadow = true; }
    add(new THREE.BoxGeometry(gap * 2 + 1.6, 0.4, 0.5), wood, 0, 4.4, hd);
    // Grindhalvorna
    for (const s of [-1, 1]) { const leaf = new THREE.Group(); leaf.position.set(s * gap / 2, 0, hd); root.add(leaf);
      for (const y of [0.45, 0.95, 1.45]) add(new THREE.BoxGeometry(gap - 0.25, 0.12, 0.1), white, 0, y, 0, leaf);
      for (const x of [-gap / 2 + 0.2, 0, gap / 2 - 0.2]) add(new THREE.BoxGeometry(0.12, 1.6, 0.12), white, x, 0.8, 0, leaf); }
    const gravel = add(new THREE.CircleGeometry(13, 40), ground('#d6c7a4', 26, 26), 0, 0.075, 4); gravel.rotation.x = -Math.PI / 2; gravel.receiveShadow = true;
    stripMat = ground('#d6c7a4', 34, 9);   // gruset framför stallängan läggs ut tillsammans med den, så att det följer med när den flyttas
    const road = add(new THREE.PlaneGeometry(6, hd - 14), ground('#d6c7a4', 6, hd - 14), 0, 0.045, 15 + (hd - 14) / 2); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; }
  // Skylten över grinden, läsbar från båda håll.
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture('Stallgården') });
  add(new THREE.PlaneGeometry(6.4, 1.6), signMat, 0, 5.5, HOME.hd + 0.03); add(new THREE.PlaneGeometry(6.4, 1.6), signMat, 0, 5.5, HOME.hd - 0.03).rotation.y = Math.PI;
  let signText = '';
  const setSign = (key, t = key) => { if (key === signText) return; signText = key; if (signMat.map) signMat.map.dispose(); signMat.map = signTexture(t); signMat.needsUpdate = true; };

  // ----- Det som byggs om efter vems stall det är -----
  let dyn = new THREE.Group(); root.add(dyn);
  const horses = [];   // { h, name, x, z, yaw, box, wander, ... } i gårdens egna mått
  const pool = [];
  const fence = (g, pts, h, segs, fh) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 3));
      for (let k = 0; k <= n; k++) add(new THREE.BoxGeometry(0.13, h + 0.1, 0.13), white, x1 + ((x2 - x1) * k) / n, (h + 0.1) / 2, z1 + ((z2 - z1) * k) / n, g).castShadow = true;
      for (const f of [0.92, 0.5]) { const r = add(new THREE.BoxGeometry(0.05, 0.11, len), white, (x1 + x2) / 2, h * f, (z1 + z2) / 2, g); r.rotation.y = Math.atan2(x2 - x1, z2 - z1); }
      segs.push({ x1: HOME.x + x1, z1: HOME.z + z1, x2: HOME.x + x2, z2: HOME.z + z2, r: 0.18, fh }); } };
  const plate = (g, text, x, y, z, w = 2.2) => { const t = signTexture(text); if (t) add(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t }), x, y, z, g); };

  const movers = {};
  let hageT = (x, z) => [x, z], rowT = (x, z) => [x, z], rowRot = 0;   // var hagen och stallängan står just nu
  // ----- Stallhunden: bor på gården, springer fram och hälsar, följer efter en stund och lägger sig sedan och vilar -----
  const dog = (() => { const g = new THREE.Group(), fur = M({ color: '#c98a4b' }), pale = M({ color: '#f4e6cf' }), dark = M({ color: '#2a2018' }), part = (geo, mat, x, y, z, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
    const body = new THREE.Group(); body.position.y = 0.42; g.add(body);
    const torso = part(new THREE.SphereGeometry(0.2, 10, 8), fur, 0, 0, 0, body); torso.scale.set(0.95, 0.92, 1.9); const chest = part(new THREE.SphereGeometry(0.17, 8, 6), pale, 0, -0.05, 0.2, body); chest.scale.set(0.9, 0.85, 1.1);
    const head = new THREE.Group(); head.position.set(0, 0.16, 0.36); body.add(head);
    part(new THREE.SphereGeometry(0.15, 10, 8), fur, 0, 0.04, 0.02, head); const sn = part(new THREE.BoxGeometry(0.12, 0.1, 0.17), pale, 0, -0.01, 0.16, head); sn.geometry.translate(0, 0, 0); part(new THREE.SphereGeometry(0.035, 6, 5), dark, 0, 0.03, 0.25, head);
    for (const s of [-1, 1]) { part(new THREE.SphereGeometry(0.022, 6, 5), dark, s * 0.065, 0.09, 0.13, head); const ear = part(new THREE.ConeGeometry(0.06, 0.15, 5), fur, s * 0.1, 0.13, -0.02, head); ear.rotation.z = -s * 0.5; ear.rotation.x = -0.2; }
    const legs = []; for (const [x, z] of [[-0.1, 0.24], [0.1, 0.24], [-0.1, -0.24], [0.1, -0.24]]) { const L = new THREE.Group(); L.position.set(x, -0.08, z); body.add(L); const m = part(new THREE.CylinderGeometry(0.045, 0.035, 0.34, 6), fur, 0, -0.17, 0, L); part(new THREE.SphereGeometry(0.045, 6, 4), pale, 0, -0.33, 0.015, L); legs.push(L); m.castShadow = false; }
    const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.36); body.add(tail); const tm = part(new THREE.ConeGeometry(0.04, 0.3, 5), fur, 0, 0.12, -0.05, tail); tm.rotation.x = -0.5;
    g.visible = false; root.add(g);
    const d = { g, body, head, legs, tail, x: 4, z: -6, yaw: 0, speed: 0, tx: 4, tz: -6, wait: 2, mood: 0, greet: 0, ph: 0, U: null };
    // Den riktiga hundmodellen laddas vid sidan av. Den har inget skelett, så benen, svansen och huvudet rörs i shadern efter var på kroppen en punkt sitter.
    fetch('assets/dog.json').then(r => r.json()).then(j => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(j.p, 3)); geo.setIndex(j.i); geo.computeVertexNormals();
      // Pälsen: längst på svans, bröst och buk, kort på nos, ben och öron.
      hair(geo, (x, y, z) => (z > 0.4 || y < 0.16 ? 0 : 0.028 + (z < -0.42 && y > 0.3 ? 0.05 : 0) + (y < 0.6 && y > 0.4 ? 0.014 : 0) + (z > 0.16 && z < 0.34 && y > 0.45 && y < 0.72 ? 0.02 : 0)) * clamp((0.44 - z) / 0.1, 0, 1) * clamp((y - 0.14) / 0.14, 0.15, 1));
      const U = { uPh: { value: 0 }, uSw: { value: 0 }, uRun: { value: 0 }, uWag: { value: 0 }, uWagA: { value: 0.3 }, uHead: { value: 0 } }, mat = M({ color: '#ffffff' });
      mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); furShader(s);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPh, uSw, uRun, uWag, uWagA, uHead; varying vec3 vOp; varying vec3 vOn;')
          .replace('#include <begin_vertex>', `vec3 transformed = vec3(position); vOp = position; vOn = normal;
  { float leg = smoothstep(0.47, 0.3, transformed.y), fr = step(-0.07, transformed.z), sd = step(0.0, transformed.x);
    float off = uRun > 0.5 ? (fr > 0.5 ? 0.0 : 2.6) + sd * 0.5 : (fr == sd ? 0.0 : 3.1416), a = sin(uPh + off) * uSw * leg;
    vec2 piv = vec2(0.47, fr > 0.5 ? 0.23 : -0.34), dd = transformed.yz - piv; float c = cos(a), sn = sin(a); transformed.yz = piv + vec2(dd.x * c - dd.y * sn, dd.x * sn + dd.y * c);
    float tw = smoothstep(-0.475, -0.56, position.z) * step(0.13, position.y); transformed.x += sin(uWag) * uWagA * tw;
    float hw = smoothstep(0.12, 0.3, position.z) * smoothstep(0.62, 0.76, position.y); vec2 hp = vec2(0.68, 0.2), hd = transformed.yz - hp; float hc = cos(uHead * hw), hs = sin(uHead * hw); transformed.yz = hp + vec2(hd.x * hc + hd.y * hs, -hd.x * hs + hd.y * hc); }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp; varying vec3 vOn;')
          .replace('#include <color_fragment>', `{ vec3 gold = vec3(0.78, 0.5, 0.2), pale = vec3(0.96, 0.87, 0.70), n = normalize(vOn);
    float under = smoothstep(0.1, -0.5, n.y) * smoothstep(0.75, 0.5, vOp.y), paw = smoothstep(0.09, 0.03, vOp.y), muzzle = smoothstep(0.47, 0.55, vOp.z) * smoothstep(0.86, 0.78, vOp.y), chest = smoothstep(0.2, 0.34, vOp.z) * smoothstep(0.68, 0.5, vOp.y) * smoothstep(0.3, 0.42, vOp.y);
    vec3 c = mix(gold, pale, clamp(under * 0.45 + paw * 0.8 + muzzle * 0.7 + chest * 0.35, 0.0, 1.0));
    c *= 0.9 + 0.2 * smoothstep(0.3, 0.9, vOp.y);                                  // lite mörkare ben, ljusare rygg
    c = mix(c, vec3(0.62, 0.40, 0.2), smoothstep(0.045, 0.08, abs(vOp.x)) * smoothstep(0.3, 0.2, vOp.z) * smoothstep(0.78, 0.84, vOp.y) * 0.0);
    c = mix(c, vec3(0.08, 0.06, 0.05), smoothstep(0.572, 0.59, vOp.z) * smoothstep(0.7, 0.74, vOp.y) * smoothstep(0.83, 0.79, vOp.y));   // nosen
    diffuseColor.rgb *= c; }`); };
      const m = new THREE.Mesh(furry(geo, lite ? 5 : 11, 105), mat); m.scale.setScalar(0.64); m.castShadow = true; m.frustumCulled = false; g.add(m); body.visible = false; d.U = U; d.mesh = m;
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: '#17110c' })); e.position.set(s * EYE[0], EYE[1], EYE[2]); m.add(e); (d.eyes = d.eyes || []).push(e); }
    }).catch(() => { /* lådhunden får duga */ });
    return d; })();
  const EYE = [0.085, 0.865, 0.43];
  function updateDog(dt, px, pz, T) { const d = dog; if (!d.g.visible) return;
    const lx = px - HOME.x, lz = pz - HOME.z, here = Math.abs(lx) < HOME.hw + 3 && Math.abs(lz) < HOME.hd + 3, dp = Math.hypot(lx - d.x, lz - d.z);
    if (here && !d.was) { d.greet = 9; d.wait = 0; } d.was = here;            // någon kommer hem: spring dit och hälsa
    d.greet = Math.max(0, d.greet - dt); d.pat = Math.max(0, (d.pat || 0) - dt);
    let goal = 0;                                                               // 0 strosar, 1 springer till spelaren
    if (here && (d.greet > 0 || dp < 7) && dp > 1.9) { d.tx = clamp(lx, -HOME.hw + 2, HOME.hw - 2); d.tz = clamp(lz, -HOME.hd + 2, HOME.hd - 2); goal = 1; d.wait = 0; }
    else if (here && dp <= 1.9) { d.wait = Math.max(d.wait, 1.5); }
    if (d.wait > 0 && !goal) { d.wait -= dt; d.speed = Math.max(0, d.speed - 6 * dt); if (d.wait <= 0) { d.tx = (R() - 0.5) * (HOME.hw * 2 - 8); d.tz = (R() - 0.5) * (HOME.hd * 2 - 12) + 2; } }
    else { const dx = d.tx - d.x, dz = d.tz - d.z, dist = Math.hypot(dx, dz); if (dist < (goal ? 1.8 : 0.8)) { d.wait = goal ? 1.5 : 3 + R() * 9; }
      else { d.yaw += clamp(angDiff(d.yaw, Math.atan2(dx, dz)), -5 * dt, 5 * dt); d.speed = Math.min(goal ? 5.2 : 1.5, d.speed + 7 * dt); d.x += Math.sin(d.yaw) * d.speed * dt; d.z += Math.cos(d.yaw) * d.speed * dt; } }
    const still = d.speed < 0.1, happy = here && dp < 4; if (still && happy) d.yaw += clamp(angDiff(d.yaw, Math.atan2(lx - d.x, lz - d.z)), -4 * dt, 4 * dt);
    d.mood += ((still && !happy && d.wait > 3 ? 1 : 0) - d.mood) * Math.min(1, dt * 2);   // lägger sig när inget händer
    d.ph += dt * (4 + d.speed * 3.2); const sw = Math.min(1, d.speed / 2.5), run = d.speed > 2.6;
    d.legs.forEach((L, i) => { const ph = d.ph + (run ? (i < 2 ? 0 : 2.6) + (i % 2) * 0.5 : (i === 0 || i === 3 ? 0 : Math.PI)); L.rotation.x = Math.sin(ph) * 0.75 * sw + (i < 2 ? -1 : 1) * d.mood * 1.25; });
    d.body.position.y = 0.42 - d.mood * 0.22 + Math.abs(Math.sin(d.ph)) * 0.05 * sw + (still && happy ? Math.abs(Math.sin(T * 7)) * 0.05 : 0); d.body.rotation.x = run ? Math.sin(d.ph) * 0.07 : 0;
    d.tail.rotation.z = Math.sin(T * (happy ? 17 : 5)) * (happy ? 0.75 : 0.25); d.tail.rotation.x = happy ? 0.5 : -0.1 - d.mood * 0.6;
    d.head.rotation.x = -d.mood * 0.25 + (still && happy ? -0.3 : 0) + Math.sin(T * 1.3) * 0.05; d.head.rotation.z = still && !happy ? Math.sin(T * 0.6) * 0.12 : 0;
    if (d.U) { d.U.uPh.value = d.ph; d.U.uSw.value = sw * (run ? 0.85 : 0.5); d.U.uRun.value = run ? 1 : 0; d.U.uWag.value = T * (happy ? 16 : 4); d.U.uWagA.value = happy ? 0.07 : 0.025; d.U.uHead.value += ((still && happy ? 0.35 : 0) + Math.sin(T * 1.3) * 0.04 - d.U.uHead.value) * Math.min(1, dt * 5);
      { const a = d.U.uHead.value, dy = EYE[1] - 0.68, dz = EYE[2] - 0.2, c = Math.cos(a), s = Math.sin(a); for (const e of d.eyes || []) { e.position.y = 0.68 + dy * c + dz * s; e.position.z = 0.2 - dy * s + dz * c; } }   // ögonen vrids med huvudet, som shadern vrider det
      d.mesh.position.y = (d.pat > 0 ? Math.abs(Math.sin(T * 11)) * 0.1 : 0) + Math.abs(Math.sin(d.ph)) * 0.03 * sw + (still && happy ? Math.abs(Math.sin(T * 7)) * 0.03 : 0); d.mesh.rotation.x = run ? Math.sin(d.ph) * 0.06 : 0; }
    { const at = { x: HOME.x + d.x, z: HOME.z + d.z }, p = { ...at }; if (yieldTo(p, at, d.yaw, SHAPES.liten, dt + 0.03, d)) { d.x = p.x - HOME.x; d.z = p.z - HOME.z; } }
    d.g.position.set(d.x, 0, d.z); d.g.rotation.y = d.yaw;
  }
  // Presenten till en ny spelare: den första Pony Boxen, som står framför stallet tills den öppnas.
  const gift = (() => { const g = new THREE.Group(), gold = M({ color: '#e0a92b' }), red = M({ color: '#c8452f' }); g.position.set(GIFT[0], 0, GIFT[1]); g.visible = false; root.add(g);
    add(new THREE.BoxGeometry(1.15, 0.85, 1.15), red, 0, 0.43, 0, g).castShadow = true; add(new THREE.BoxGeometry(1.27, 0.2, 1.27), red, 0, 0.94, 0, g).castShadow = true;
    for (const [w, d] of [[1.3, 0.24], [0.24, 1.3]]) { add(new THREE.BoxGeometry(w === 1.3 ? 1.19 : w, 0.86, d === 1.3 ? 1.19 : d), gold, 0, 0.44, 0, g); add(new THREE.BoxGeometry(w, 0.22, d), gold, 0, 0.94, 0, g); }
    for (const s of [-1, 1]) { const b = add(new THREE.TorusGeometry(0.2, 0.065, 8, 20), gold, s * 0.19, 1.18, 0, g); b.scale.set(1.25, 0.8, 1); b.rotation.z = s * 0.5; }
    const beam = add(new THREE.CylinderGeometry(0.75, 0.75, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, 3.5, 0, g); return { g, beam }; })();
  const gateBeam = add(new THREE.CylinderGeometry(2.6, 2.6, 16, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, 8, HOME.hd); gateBeam.visible = false;   // ljuset som visar var man rider ut
  const baseLayer = gLayer;
  function apply(view) {
    gLayer = baseLayer;   // annars dras ridbanans sand närmare kameran för varje ombyggnad
    dog.g.visible = !!(view && view.home && view.home.dog);
    root.remove(dyn); dyn.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); } });
    dyn = new THREE.Group(); root.add(dyn);
    // Hästar som bor kvar på samma ställe står kvar där de är när gården byggs om.
    const stay = new Map(horses.map(q => [q.key, q]));
    for (const q of horses) q.h.root.visible = false;
    horses.length = 0;
    const hm = view.home, n = hm.slots, on = id => hm.on.includes(id), built = id => hm.own.includes('build:' + id), segs = [], D = dyn;
    if (view.own) setSign('Ditt stall'); else { const nm = view.name.slice(0, 12); setSign('hos ' + nm, () => stallOf(nm)); }
    const wall = weatherWood(M({ color: colOf('wall', hm.wall) }), 0, 0.19), roof = M({ color: new THREE.Color(colOf('roof', hm.roof)).multiplyScalar(1.5), map: tile('tak', [n * 2.2, 3.5]) }), x0 = -((n - 1) * YARD.boxW) / 2, L = n * YARD.boxW, depth = YARD.front - YARD.back, zc = (YARD.front + YARD.back) / 2;
    // De stora sakerna (stallängan, hagen, ridbanan) kan flyttas och vridas som allt annat. Var och en byggs i en egen grupp, och staket, hästar och hinder räknas om efter var gruppen står.
    for (const k in movers) delete movers[k];
    const pose = id => (hm.pos && hm.pos[id]) || [MOVE[id][0], MOVE[id][1], 0];
    const tf = id => { const [dx, dz] = MOVE[id], p = pose(id), c = Math.cos(p[2] || 0), s = Math.sin(p[2] || 0); return (x, z) => [p[0] + (x - dx) * c + (z - dz) * s, p[1] - (x - dx) * s + (z - dz) * c]; };
    const big = id => { const [dx, dz] = MOVE[id], p = pose(id), o = new THREE.Group(), g = new THREE.Group(); o.position.set(p[0], 0, p[1]); o.rotation.y = p[2] || 0; g.position.set(-dx, 0, -dz); o.add(g); D.add(o); movers[id] = { o, big: 1 }; return g; };
    const tsegs = (id, list) => { const t = tf(id); for (const q of list) { const [a, b] = t(q.x1 - HOME.x, q.z1 - HOME.z), [c2, d2] = t(q.x2 - HOME.x, q.z2 - HOME.z); segs.push({ ...q, x1: HOME.x + a, z1: HOME.z + b, x2: HOME.x + c2, z2: HOME.z + d2 }); } };
    const RW = big('stall'); { const strip = add(new THREE.PlaneGeometry(34, 9), stripMat, 0, 0.06, -22, RW); strip.rotation.x = -Math.PI / 2; strip.receiveShadow = true; } rowT = tf('stall'); rowRot = pose('stall')[2] || 0; hageT = tf('hage');
    // Stallängan: en box per stallplats, med halvdörr så att hästen kan titta ut.
    add(new THREE.BoxGeometry(L + 0.3, 3.1, 0.22), wall, 0, 1.55, YARD.back, RW).castShadow = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.2, 3.1, depth), wall, x0 - YARD.boxW / 2 + i * YARD.boxW, 1.55, zc, RW).castShadow = true;
    for (let i = 0; i <= n; i++) add(new THREE.BoxGeometry(0.26, 3.2, 0.26), white, x0 - YARD.boxW / 2 + i * YARD.boxW, 1.6, YARD.front, RW);
    const rf = add(new THREE.BoxGeometry(L + 1.4, 0.22, depth + 2.6), roof, 0, 3.45, zc + 0.7, RW); rf.rotation.x = 0.16; rf.castShadow = true;
    add(new THREE.BoxGeometry(L + 0.3, 0.5, 0.2), white, 0, 2.95, YARD.front, RW);
    const names = [view.active.name, ...view.herd.map(h => h.name)];
    for (let i = 0; i < n; i++) { const x = x0 + i * YARD.boxW;
      add(new THREE.BoxGeometry(YARD.boxW - 0.3, 1.25, 0.12), wall, x, 0.625, YARD.front, RW); add(new THREE.BoxGeometry(YARD.boxW - 0.3, 0.1, 0.16), white, x, 1.28, YARD.front, RW);
      const straw = add(new THREE.PlaneGeometry(YARD.boxW - 0.3, depth - 0.3), M({ color: '#d8c178' }), x, 0.04, zc, RW); straw.rotation.x = -Math.PI / 2;
      plate(RW, () => names[i] || tr('Ledig'), x, 2.95, YARD.front + 0.12, 2.6);
      if (on('blommor')) { add(new THREE.BoxGeometry(2.2, 0.28, 0.4), wood, x, 1.0, YARD.front + 0.32, RW); for (let k = 0; k < 6; k++) add(new THREE.SphereGeometry(0.16, 8, 6), M({ color: ['#e5567a', '#f2c230', '#ffffff', '#b06cf0'][(i + k) % 4] }), x - 0.9 + k * 0.36, 1.22, YARD.front + 0.32, RW); } }
    tsegs('stall', [[x0 - YARD.boxW / 2 - 0.2, YARD.back - 0.2, x0 - YARD.boxW / 2 + L + 0.2, YARD.back - 0.2], [x0 - YARD.boxW / 2 - 0.2, YARD.front + 0.1, x0 - YARD.boxW / 2 + L + 0.2, YARD.front + 0.1], [x0 - YARD.boxW / 2 - 0.2, YARD.back, x0 - YARD.boxW / 2 - 0.2, YARD.front], [x0 - YARD.boxW / 2 + L + 0.2, YARD.back, x0 - YARD.boxW / 2 + L + 0.2, YARD.front]]
      .map(([x1, z1, x2, z2]) => ({ x1: HOME.x + x1, z1: HOME.z + z1, x2: HOME.x + x2, z2: HOME.z + z2, r: 0.3 })));
    // Sadelkammaren: ett litet hus i stallets färger bredvid boxarna. Det flyttar utåt när stallet byggs ut.
    const fri = (x, z, r) => { const [a, b] = rowT(x, z); return !(hm.items || []).some(q => Math.hypot(q.x - a, q.z - b) < r + 2); };
    const hx = x0 + L - YARD.boxW / 2 + 7.2, hz = -27.4;
    if (fri(hx, hz, 3)) { const hw = 2.7, hd = 2.1, wh = 2.6, rise = 1.7, over = 0.4, sl = Math.atan2(rise, hd), len = Math.hypot(rise, hd) + over, m = mats(), k = kit();
      add(new THREE.BoxGeometry(hw * 2, wh, hd * 2), wall, hx, wh / 2 + 0.1, hz, RW).castShadow = true;
      { const sh = new THREE.Shape(); sh.moveTo(-hd, 0); sh.lineTo(hd, 0); sh.lineTo(0, rise); const g = new THREE.ExtrudeGeometry(sh, { depth: hw * 2, bevelEnabled: false }), o = add(g, wall, hx - hw, wh + 0.1, hz, RW); o.rotation.y = Math.PI / 2; o.castShadow = true; }
      for (const s of [-1, 1]) { const r = add(new THREE.BoxGeometry(hw * 2 + 0.8, 0.16, len), roof, hx, wh + 0.18 + rise - (len / 2) * Math.sin(sl), hz + s * (len / 2) * Math.cos(sl), RW); r.rotation.x = s * sl; r.castShadow = true; }
      k.box(hw * 2 + 0.16, 0.3, hd * 2 + 0.16, m.stone, hx, 0.15, hz); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.18, wh, 0.18, m.trim, hx + a * hw, wh / 2 + 0.1, hz + b * hd);
      doorAt(k, hx - 1.1, 0.3, hz + hd + 0.03, 0, 1, 2, m.door, { ledge: m.trim }); windowAt(k, hx + 1.1, 1.55, hz + hd + 0.03, 0, 1.05, 1, { flowers: true }); windowAt(k, hx - hw - 0.03, 1.55, hz, -Math.PI / 2, 0.9, 1); lanternAt(k, hx - 0.05, 1.95, hz + hd + 0.03, 0);
      k.box(1.5, 0.16, 0.7, m.stone, hx - 1.1, 0.08, hz + hd + 0.4); k.build(RW);
      tsegs('stall', [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]].map(q => ({ x1: HOME.x + hx + q[0] * hw, z1: HOME.z + hz + q[1] * hd, x2: HOME.x + hx + q[2] * hw, z2: HOME.z + hz + q[3] * hd, r: 0.3 }))); }
    // Det man inte har byggt än är utpinnat med pålar och rep, med en skylt som säger vad som får plats. Syns bara hemma hos en själv.
    if (view.own) { const rope = M({ color: '#e9dcb8' }), peg = M({ color: '#a8743f' });
      const plot = (G, cx, cz, w, d, text, sx, sz, sw) => { const P = [[-w, -d], [w, -d], [w, d], [-w, d]], k = kit();
        P.forEach(([a, b], i) => { const [c, e] = P[(i + 1) % 4], l = Math.hypot(c - a, e - b), nn = Math.max(1, Math.round(l / 5)); for (let j = 0; j < nn; j++) k.cyl(0.07, 0.05, 0.75, peg, cx + a + ((c - a) * j) / nn, 0.37, cz + b + ((e - b) * j) / nn, 7); k.box(a === c ? 0.045 : l, 0.045, a === c ? l : 0.045, rope, cx + (a + c) / 2, 0.58, cz + (b + e) / 2); });
        if (sw) { for (const s of [-1, 1]) k.box(0.1, 1.5, 0.1, peg, sx + s * sw * 0.36, 0.75, sz - 0.06); plate(G, text, sx, 1.45, sz, sw); } k.build(G); };
      if (n < STALL.maxSlots) plot(RW, x0 - YARD.boxW - 0.15, zc, YARD.boxW / 2 - 0.15, depth / 2, () => tr('Plats för en box till'), x0 - YARD.boxW - 0.15, YARD.front + 0.1, 3.4);
      if (!hm.pos || !hm.pos.stall) for (const [id, text, s] of [['hage', 'Plats för en hage', 1], ['bana', 'Plats för en ridbana', -1]]) { const q = YARD[id]; if (built(id) || (hm.items || []).some(t => Math.abs(t.x - q.x) < q.hw + 2 && Math.abs(t.z - q.z) < q.hd + 2)) continue;
        const o = new THREE.Group(); D.add(o); plot(o, q.x, q.z, q.hw, q.hd); const sg = new THREE.Group(); sg.position.set(q.x + s * (q.hw - 1.5), 0, q.z - q.hd + 7); sg.rotation.y = s * 0.55; D.add(sg); for (const e of [-1, 1]) add(new THREE.BoxGeometry(0.14, 2.1, 0.14), peg, e * 1.5, 1.05, -0.08, sg); plate(sg, () => tr(text), 0, 1.9, 0, 4.4); } }
    // Rosetterna man har vunnit hänger på en tavla bredvid stallet.
    if (view.ros.length) { const bx = x0 + L - YARD.boxW / 2 + 2.6; add(new THREE.BoxGeometry(2.6, 1.7, 0.1), wood, bx, 1.9, YARD.front - 0.6, RW); for (const s of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.12, 2.8, 0.12), wood, bx + s, 1.4, YARD.front - 0.6, RW);
      view.ros.slice(0, 8).forEach((c, i) => { const rx = bx - 0.9 + (i % 4) * 0.6, ry = 2.3 - Math.floor(i / 4) * 0.75, m = new THREE.MeshBasicMaterial({ color: c }); add(new THREE.CircleGeometry(0.2, 14), m, rx, ry, YARD.front - 0.54, RW); add(new THREE.PlaneGeometry(0.1, 0.34), m, rx - 0.07, ry - 0.3, YARD.front - 0.545, RW); add(new THREE.PlaneGeometry(0.1, 0.34), m, rx + 0.07, ry - 0.3, YARD.front - 0.545, RW);
        add(new THREE.CircleGeometry(0.09, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), rx, ry, YARD.front - 0.53, RW); }); }
    // Inredning. Lösa saker står i en egen grupp som går att flytta och vrida utan att gården byggs om: läget sparas i hm.pos.
    const slot = id => { const [dx, dz] = MOVE[id], p = (hm.pos && hm.pos[id]) || [dx, dz, 0], o = new THREE.Group(), g = new THREE.Group(), c = Math.cos(p[2] || 0), s = Math.sin(p[2] || 0), small = id === 'flagga';
      o.position.set(p[0], 0, p[1]); o.rotation.y = p[2] || 0; g.position.set(-dx, 0, -dz); o.add(g); D.add(o); movers[id] = { o };
      segs.push({ x1: HOME.x + p[0] - c * (small ? 0.1 : 0.9), z1: HOME.z + p[1] + s * (small ? 0.1 : 0.9), x2: HOME.x + p[0] + c * (small ? 0.1 : 0.9), z2: HOME.z + p[1] - s * (small ? 0.1 : 0.9), r: small ? 0.3 : 0.6 }); return g; };
    if (on('lyktor')) for (const [x, z] of [[-6, HOME.hd - 2], [6, HOME.hd - 2], [x0 - YARD.boxW / 2 - 1.4, YARD.front + 1], [x0 - YARD.boxW / 2 + L + 1.4, YARD.front + 1]]) { add(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8), M({ color: '#2b2622' }), x, 1.3, z, D); add(new THREE.BoxGeometry(0.34, 0.42, 0.34), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), x, 2.8, z, D); add(new THREE.ConeGeometry(0.32, 0.22, 4), M({ color: '#2b2622' }), x, 3.12, z, D).rotation.y = Math.PI / 4; }
    if (on('vimplar')) { const cols = ['#e5567a', '#f2c230', '#4f9cf0', '#6fbf6a', '#ffffff']; for (let k = 0; k < 22; k++) { const t = k / 21, x = -(L / 2 + 0.6) + t * (L + 1.2), f = add(new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.MeshBasicMaterial({ color: cols[k % 5], side: THREE.DoubleSide }), x, 3.55 - Math.sin(t * Math.PI) * 0.0 - 0.2 * Math.sin(t * Math.PI * (n + 0)) ** 2, YARD.front + 1.85, RW); f.rotation.x = Math.PI; f.scale.z = 0.12; }
      for (let k = 0; k < 9; k++) { const x = -3.6 + k * 0.9, f = add(new THREE.ConeGeometry(0.2, 0.42, 3), new THREE.MeshBasicMaterial({ color: cols[k % 5], side: THREE.DoubleSide }), x, 3.95, HOME.hd, D); f.rotation.x = Math.PI; f.scale.z = 0.12; } }
    if (on('ho')) { const G = slot('ho'); add(new THREE.BoxGeometry(2.4, 0.7, 1), M({ color: '#7d8388' }), -11, 0.35, -8, G).castShadow = true; add(new THREE.BoxGeometry(2.1, 0.06, 0.74), M({ color: '#5aa0d0' }), -11, 0.68, -8, G); }
    if (on('bank')) { const G = slot('bank'); add(new THREE.BoxGeometry(2.2, 0.1, 0.5), wood, 11, 0.5, -21.5, G); add(new THREE.BoxGeometry(2.2, 0.5, 0.08), wood, 11, 0.85, -21.75, G); for (const s of [-0.95, 0.95]) add(new THREE.BoxGeometry(0.1, 0.5, 0.45), wood, 11 + s, 0.25, -21.5, G); }
    if (on('hobal')) { const G = slot('hobal'); const hay = mats().hay; for (const [x, y, z] of [[-14, 0.6, -22], [-15.4, 0.6, -22.4], [-14.7, 1.75, -22.2]]) { const b = add(roundBale(), hay, x, y, z, G); b.rotation.z = Math.PI / 2; b.rotation.y = 0.3; b.castShadow = true; } }
    if (on('flagga')) { const G = slot('flagga'); add(new THREE.CylinderGeometry(0.06, 0.09, 8, 8), white, 9, 4, 22, G); add(new THREE.SphereGeometry(0.13, 8, 6), M({ color: '#e0a92b' }), 9, 8.05, 22, G); const fl = add(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({ color: colOf('wall', hm.wall), side: THREE.DoubleSide }), 10.05, 7.3, 22, G); fl.userData.flag = true; add(new THREE.PlaneGeometry(2, 0.28), new THREE.MeshBasicMaterial({ color: '#fff3c4', side: THREE.DoubleSide }), 10.05, 7.3, 22.01, G); }
    // Egna staketdelar: fyra meter långa, ställs ut en och en så att man kan bygga hagar i vilken form man vill.
    (Array.isArray(hm.items) ? hm.items : []).forEach((it, i) => { if (it.k !== 'staket') return; const o = new THREE.Group(), c = Math.cos(it.r), s = Math.sin(it.r); o.position.set(it.x, 0, it.z); o.rotation.y = it.r; D.add(o); movers['i' + i] = { o, item: i };
      for (const e of [-2, 2]) add(new THREE.BoxGeometry(0.14, 1.3, 0.14), white, e, 0.65, 0, o).castShadow = true; for (const y of [0.45, 0.8, 1.15]) add(new THREE.BoxGeometry(4, 0.1, 0.07), white, 0, y, 0, o);
      segs.push({ x1: HOME.x + it.x - c * 2, z1: HOME.z + it.z + s * 2, x2: HOME.x + it.x + c * 2, z2: HOME.z + it.z - s * 2, r: 0.18, fh: 1.2 }); });
    // Hagen: staket med en öppning mot gårdsplanen.
    const hg = YARD.hage, hasHage = built('hage');
    if (hasHage) { const tmp = []; fence(big('hage'), [[hg.x + hg.hw, hg.z - 2], [hg.x + hg.hw, hg.z - hg.hd], [hg.x - hg.hw, hg.z - hg.hd], [hg.x - hg.hw, hg.z + hg.hd], [hg.x + hg.hw, hg.z + hg.hd], [hg.x + hg.hw, hg.z + 2]], 1.3, tmp, 1.3); tsegs('hage', tmp); }
    // Ridbanan: sand, staket och två hinder.
    const bn = YARD.bana, hasBana = built('bana'); HOME.on.bana = hasBana;
    { const t = tf('bana'), r = pose('bana')[2] || 0; JUMPS.filter(j => j.home).forEach((j, ji) => { const [x, z] = t(27, ji ? 12 : -5); j.x = HOME.x + x; j.z = HOME.z + z; j.nx = Math.sin(r); j.nz = Math.cos(r); }); }
    if (hasBana) { const GB = big('bana'), tmp = [], sand = add(new THREE.PlaneGeometry(bn.hw * 2, bn.hd * 2), ground('#f1e2b6', bn.hw * 2, bn.hd * 2), bn.x, 0.09, bn.z, GB); sand.rotation.x = -Math.PI / 2; sand.receiveShadow = true;
      fence(GB, [[bn.x - bn.hw, bn.z + 3], [bn.x - bn.hw, bn.z + bn.hd], [bn.x + bn.hw, bn.z + bn.hd], [bn.x + bn.hw, bn.z - bn.hd], [bn.x - bn.hw, bn.z - bn.hd], [bn.x - bn.hw, bn.z - 3]], 1.1, tmp, 1.1); tsegs('bana', tmp);
      JUMPS.filter(j => j.home).forEach((j, ji) => { const g = new THREE.Group(); g.position.set(27, 0, ji ? 12 : -5); GB.add(g); const cm = M({ color: ['#c93a2e', '#2f62b8'][ji] });
        for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 1.7, 0.16), white, s * (j.hw + 0.1), 0.85, 0, g).castShadow = true;
        for (const py of [j.h, j.h - 0.33]) for (let k = 0; k < 5; k++) { const sg = add(new THREE.CylinderGeometry(0.055, 0.055, (j.hw * 2) / 5, 8), k % 2 ? white : cm, -j.hw + (j.hw * 2 * (k + 0.5)) / 5, py, 0, g); sg.rotation.z = Math.PI / 2; } }); }
    setHomeSegs(segs);
    // Hästarna som är hemma. Box 0 är den häst man rider på just nu.
    const list = view.herd.map((h, i) => ({ ...h, box: i + 1 })); if (view.activeHome) list.unshift({ ...view.active, box: 0, isActive: true });
    list.forEach((hd, i) => { if (!pool[i]) { pool[i] = buildHorse(); scene.add(pool[i].root); } const h = pool[i], ung = arFol(hd), sk = ung ? folSkala(hd) : 1; h.root.visible = true; h.root.scale.setScalar(sk); h.setLook(ung ? { ...hd.look, ras: 'fol' } : hd.look, hd.stats ? (hd.stats.tk || 0) & 8 : 0, false);   // hemma står hästarna osadlade, med täcke om de har fått det på sig
      if (hd.stats) h.setCare(unpack(hd.stats.care, hd.stats.clean), (seedOf(hd.name) % 997) / 40);
      const bx = x0 + hd.box * YARD.boxW, out = hasHage && !hd.isActive;
      const key = [view.name, hd.isActive ? 'rid' : hd.id, hd.box, n, out, pose(out ? 'hage' : 'stall')].join(), old = stay.get(key);
      horses.push({ h, key, name: hd.name, idx: hd.isActive ? -1 : hd.box - 1, ...(([x, z]) => ({ x, z }))(out ? hageT(hg.x + (R() - 0.5) * 14, hg.z + (R() - 0.5) * 30) : rowT(bx, ung ? YARD.front + 2.2 : YARD.rowZ)), yaw: out ? R() * 6 : rowRot, out, fol: ung, sk, s: ung ? SHAPES.fol : SHAPES.hast, wait: 1 + R() * 8, speed: 0, tx: 0, tz: 0, look: 0, lt: R() * 5, sg: createSigns(natureOf(hd.seed || seedOf(hd.name))) });
      if (old) { const q = horses[horses.length - 1]; for (const k of ['x', 'z', 'yaw', 'wait', 'speed', 'tx', 'tz', 'lt', 'patT']) q[k] = old[k]; } });
    api.view = view;
  }
  function update(dt, px, pz, T, foot) {
    if (Math.hypot(px - HOME.x, pz - HOME.z) > 420) return;
    const hg = YARD.hage;
    for (const q of horses) {
      const dp = Math.hypot(px - HOME.x - q.x, pz - HOME.z - q.z); q.go = Math.max(0, (q.go || 0) - dt);
      if (q.out) {
        if (q.press > (foot ? 1.6 : 0.6)) { q.press = 0; q.go = 3; q.wait = 0; const k = 5 / (dp || 1); q.tx = q.x + (q.x - px + HOME.x) * k; q.tz = q.z + (q.z - pz + HOME.z) * k; if (!api.inHage(q.tx, q.tz)) [q.tx, q.tz] = hageT(hg.x, hg.z); }   // någon trycker på: flytta sig
        if (q.react || (foot && dp < 4.5 && !q.go)) q.wait = Math.max(q.wait, 0.8);
        if (q.wait > 0) { q.wait -= dt; q.speed = Math.max(0, q.speed - 3 * dt); if (q.wait <= 0) { q.top = q.fol && R() < 0.6 ? 3.6 : 1.4; [q.tx, q.tz] = hageT(hg.x + (R() - 0.5) * (hg.hw * 2 - 4), hg.z + (R() - 0.5) * (hg.hd * 2 - 4)); } }
        else { const dx = q.tx - q.x, dz = q.tz - q.z; if (Math.hypot(dx, dz) < 1.4) q.wait = (6 + R() * 14) * (q.fol ? 0.4 : 1); else { const at = { x: HOME.x + q.x, z: HOME.z + q.z, dodge: q.dodge, side: q.side }; q.yaw += clamp(angDiff(q.yaw, detour(at, Math.atan2(dx, dz), Math.hypot(dx, dz), q.s, q)), -1.6 * dt, 1.6 * dt); q.dodge = at.dodge; q.side = at.side; q.speed = Math.min(q.top || 1.4, q.speed + 1.5 * dt);
          const p = { x: at.x + Math.sin(q.yaw) * q.speed * dt, z: at.z + Math.cos(q.yaw) * q.speed * dt }; if (yieldTo(p, at, q.yaw, q.s, dt, q) && (q.stuck = (q.stuck || 0) + dt) > 2) { q.stuck = 0; q.wait = 4; } q.x = p.x - HOME.x; q.z = p.z - HOME.z; } }
      }
      q.h.root.position.set(HOME.x + q.x, Y, HOME.z + q.z); q.h.root.rotation.y = q.yaw;
      // Hästen i boxen tittar efter den som går förbi.
      const near = dp < 9;
      const graze = q.out && q.wait > 0 && q.speed < 0.1 && (q.wait % 16) > 5 && !q.react && !(foot && dp < 4.5);   // ibland lyfter den huvudet, står och vilar eller gräver
      const look = (!q.out || (foot && dp < 6)) && near && !q.react ? clamp(angDiff(q.yaw, Math.atan2(px - HOME.x - q.x, pz - HOME.z - q.z)), -0.9, 0.9) : 0;
      q.h.update(dt, { speed: (q.turn ? 0.5 : q.speed) / q.sk, steer: 0, jump: -1, mode: graze ? 'graze' : 'idle', react: q.react || null, slope: 0, look, sign: q.sg.tick(dt, { still: q.speed < 0.1, dist: Math.hypot(px - HOME.x - q.x, pz - HOME.z - q.z), graze, carrots: 0, bond: 1 }) });
    }
    updateDog(dt, px, pz, T);
    if (gift.g.visible) { gift.g.scale.setScalar(1 + Math.max(0, Math.sin(T * 2.4)) ** 6 * 0.09); gift.beam.material.opacity = 0.13 + 0.06 * Math.sin(T * 2.4); }
    dyn.traverse(o => { if (o.userData.flag) o.rotation.y = Math.sin(T * 1.7) * 0.18; });
  }
  // Vilken av hästarna hemma står man bredvid? Svarar med hästens plats i listan, eller -1.
  const nearHorse = (x, z) => { let best = null, bd = 3.4; for (const q of horses) { if (q.idx < 0 || !q.h.root.visible) continue; const d = Math.hypot(x - HOME.x - q.x, z - HOME.z - q.z); if (d < bd) { bd = d; best = q; } } return best; };
  const inHage = (x, z) => { const [cx, cz] = hageT(YARD.hage.x, YARD.hage.z), [ax, az] = hageT(YARD.hage.x + 1, YARD.hage.z), ux = ax - cx, uz = az - cz, dx = x - cx, dz = z - cz; return Math.abs(dx * ux + dz * uz) < YARD.hage.hw - 1.5 && Math.abs(dz * ux - dx * uz) < YARD.hage.hd - 1.5; };
  const api = { apply, update, nearHorse, inHage, horses, dog, movers, root, rowT: (x, z) => rowT(x, z), rowRot: () => rowRot,
    dogNear(x, z) { return dog.g.visible && Math.hypot(root.position.x + dog.x - x, root.position.z + dog.z - z) < 2.6; }, patDog() { dog.pat = 2.2; dog.greet = 6; dog.wait = 3; },
    moveItem(id, x, z, rot) { const q = movers[id]; if (q) { q.o.position.set(x, 0, z); q.o.rotation.y = rot; } },
    pick(x, z) { let best = null, bd = 1; for (const id in movers) { const p = movers[id].o.position, dd = Math.hypot(p.x - x, p.z - z) / (movers[id].big ? 9 : 3.2); if (dd < bd) { bd = dd; best = id; } } return best; },   // de stora sakerna går att ta i en bit från mitten, men en liten sak nära fingret vinner
    view: null, gateLight: on => { gateBeam.visible = on; }, gift: on => { gift.g.visible = on; }, nearGift: (x, z) => gift.g.visible && Math.hypot(x - HOME.x - GIFT[0], z - HOME.z - GIFT[1]) < 6.5, giftPos: () => ({ x: HOME.x + GIFT[0], y: Y, z: HOME.z + GIFT[1] }),
    facesStall: (x, z, yaw) => { const [a, b] = rowT(0, YARD.back); return Math.abs(angDiff(yaw, Math.atan2(HOME.x + a - x, HOME.z + b - z))) < 1.1; },   // bara när man rider mot stallet, inte på väg därifrån
    nearStall: (x, z) => { const [a, b] = rowT(0, -22); return Math.hypot(x - HOME.x - a, z - HOME.z - b) < 9; },
    inside: (x, z) => Math.abs(x - HOME.x) < HOME.hw && Math.abs(z - HOME.z) < HOME.hd,
    nearGate: (x, z) => Math.hypot(x - HOME.gate.x, z - HOME.gate.z) < 7.5,
    spotIn: () => ({ x: HOME.x, z: HOME.gate.z - 6, yaw: Math.PI }), spotOut: () => ({ x: HOME.x, z: HOME.gate.z + 6, yaw: 0 }) };
  return api;
}

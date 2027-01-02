// Urvalet: bara det som kan hamna i bild skickas till grafikkortet. Ingenting i bilden ändras, men telefonen slipper räkna på
// gräs, stenar, blommor och mark som ligger bakom ryttaren. Allt som kastar skugga in i bilden är alltid med.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _v = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
// Vad som syns just nu. all: vattnet speglar världen i den här bilden, och då ser även spegelkameran den. Då är allt med.
export const VY = { P: new Float64Array(24), x: 0, z: 0, all: true, cam: null, sun: new Float64Array(8), dx: 0, dy: -1, dz: 0 };
// pad: så många radianer utanför bilden som också räknas som synligt. flytt: så många meter kameran får röra sig innan urvalet måste göras om.
const _w = new THREE.Matrix4();
export function setView(cam, sun, all, pad = 0, flytt = 0) {
  cam.updateMatrixWorld(); VY.cam = cam; VY.all = all; VY.x = cam.position.x; VY.z = cam.position.z;
  _w.copy(cam.projectionMatrix); if (pad) for (const i of [0, 5]) _w.elements[i] = 1 / Math.tan(Math.min(1.5, Math.atan(1 / _w.elements[i]) + pad));
  _f.setFromProjectionMatrix(_m.multiplyMatrices(_w, cam.matrixWorldInverse)); _f.planes.forEach((p, i) => { VY.P[i * 4] = p.normal.x; VY.P[i * 4 + 1] = p.normal.y; VY.P[i * 4 + 2] = p.normal.z; VY.P[i * 4 + 3] = p.constant + flytt; });
  // Skuggkartans ruta sedd från solen: två axlar, mitten längs dem och halva bredden.
  const s = VY.sun; s[7] = 0; if (sun && sun.castShadow) { const d = _v.subVectors(sun.position, sun.target.position).normalize(), l = Math.hypot(d.x, d.z) || 1, ax = d.z / l, az = -d.x / l, bx = d.y * az, by = d.z * ax - d.x * az, bz = -d.y * ax, t = sun.target.position; s[0] = ax; s[1] = az; s[2] = bx; s[3] = by; s[4] = bz; s[5] = t.x * ax + t.z * az; s[6] = t.x * bx + t.y * by + t.z * bz; s[7] = sun.shadow.camera.right + flytt; VY.dx = -d.x; VY.dy = -d.y; VY.dz = -d.z; }
}
export function seen(x, y, z, r) { const P = VY.P; for (let i = 0; i < 24; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false; return true; }
// Kan skuggan härifrån falla på något som syns? Skuggan följer solens strålar bort från saken. Ligger hela den vägen utanför
// en och samma kant av bilden syns skuggan inte, och då behöver den inte ritas. Marginalen räcker för vind och mjuka skuggkanter.
export function shades(x, y, z, r) { if (VY.all) return true; const P = VY.P, R = r + 1.5;
  for (let i = 0; i < 24; i += 4) { const a = P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3], b = P[i] * VY.dx + P[i + 1] * VY.dy + P[i + 2] * VY.dz; if (a + Math.max(0, b * 300) < -R) return false; } return true; }
const _sp = new THREE.Sphere();
// STILLA.set: sådant som redan har sin skugga i den sparade kartan (se fjarr.js). Börjar det röra sig ritas det här igen.
export const STILLA = { set: null };
// Samma urval för allt som ritas i skuggkartan: hus, staket, hästar och människor.
export function shadeCull(light) { const sh = light.shadow, get = sh.getFrustum.bind(sh);
  const F = { intersectsObject(o) { if (STILLA.set && STILLA.set.has(o) && o.userData.rot.userData.still) return false; if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); _sp.copy(o.boundingSphere); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); _sp.copy(o.geometry.boundingSphere); }
    _sp.applyMatrix4(o.matrixWorld); return get().intersectsSphere(_sp) && shades(_sp.center.x, _sp.center.y, _sp.center.z, _sp.radius); } }; sh.getFrustum = () => F; }
export function casts(x, y, z, r) { const s = VY.sun, e = s[7]; return e > 0 && shades(x, y, z, r) && Math.abs(x * s[0] + z * s[1] - s[5]) < e + r && Math.abs(x * s[2] + y * s[3] + z * s[4] - s[6]) < e + r; }
// De som bara behövs för sin skugga ligger sist i listan: skuggkartan ritar alla, bilden bara de första.
export function splitDraw(im) {
  im.userData.seen = 0; im.userData.all = 0;
  im.onBeforeShadow = () => { im.count = im.userData.all; }; im.onBeforeRender = (r, s, cam) => { im.count = cam === VY.cam ? im.userData.seen : im.userData.all; };
}
export function upload(a, n) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }

// ---------- När urvalet görs om ----------
// Att göra om ett urval betyder att skicka nya listor till grafikkortet, och när man svänger tvärt blev det trettio listor varje bild. Därför väljs
// allt ut med lite marginal runt bilden, och görs inte om förrän kameran har vridits eller flyttats så långt att marginalen snart är slut.
// Ju snabbare man svänger, desto större marginal. grupper: funktioner som väljer ut var sin sak. De turas om, högst en per bild när det går.
export function urvalet(grupper) {
  const L = grupper.map(f => ({ f, q: new THREE.Quaternion(0, 0, 0, 0), p: new THREE.Vector3(1e9, 0, 0), pad: 0 })), q0 = new THREE.Quaternion(), FLYTT = 1.5; let fart = 0, tur = 0, fov = 0;
  const vinkel = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.dot(b))));
  return { pad: () => clampPad(fart), flytt: FLYTT, glom() { fov = 0; }, kor(cam, sun) {
    fart = Math.max(fart * 0.9, Math.min(0.1, vinkel(q0, cam.quaternion))); q0.copy(cam.quaternion); const pf = cam.projectionMatrix.elements[0] + cam.projectionMatrix.elements[5] * 7, allt = Math.abs(pf - fov) > fov * 0.015; if (allt) fov = pf; let gjort = 0, n = L.length;
    for (let i = 0; i < n; i++) { const g = L[(tur + i) % n], v = vinkel(g.q, cam.quaternion), d = g.p.distanceTo(cam.position), maste = allt || !(v + fart * 0.5 < g.pad) || d > FLYTT * 0.8;
      if (!maste && (gjort || (v + fart * 1.5 < g.pad && d < FLYTT * 0.5))) continue;
      g.pad = clampPad(fart); g.q.copy(cam.quaternion); g.p.copy(cam.position); setView(cam, sun, false, g.pad, FLYTT); g.f(cam); gjort++; if (!maste) tur = (tur + i + 1) % n; }
    return gjort; } }; }
const clampPad = f => Math.min(0.22, 0.035 + f * 4.5);

// ---------- Många likadana saker som står stilla ----------
const LIST = [];
// far: där materialet redan har tonat bort saken helt. pad: så mycket vinden kan flytta den.
// fran: närmare än så ritas saken av en finare modell.
export function thin(im, { far = 0, pad = 0.6, fran = 0 } = {}) {
  const n = im.count, geo = im.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); if (!im.boundingSphere && im.frustumCulled) im.computeBoundingSphere();
  const T = { im, n, far, pad, fran, c: geo.boundingSphere.center, r: geo.boundingSphere.radius, S: new Float32Array(n * 4), ids: new Int32Array(n).fill(-1), cur: -1, tmp: new Int32Array(n), sh: new Int32Array(n), at: [] };
  const own = [im.instanceMatrix, im.instanceColor, ...Object.values(geo.attributes).filter(a => a.isInstancedBufferAttribute)].filter(Boolean); T.at = own.map(a => { a.setUsage(THREE.DynamicDrawUsage); return { a, src: a.array.slice(), k: a.itemSize }; });
  T.measure = () => { const M = T.at[0].src; for (let i = 0; i < n; i++) { const o = i * 16, c = T.c; T.S[i * 4] = M[o] * c.x + M[o + 4] * c.y + M[o + 8] * c.z + M[o + 12]; T.S[i * 4 + 1] = M[o + 1] * c.x + M[o + 5] * c.y + M[o + 9] * c.z + M[o + 13]; T.S[i * 4 + 2] = M[o + 2] * c.x + M[o + 6] * c.y + M[o + 10] * c.z + M[o + 14];
      const s = Math.sqrt(Math.max(M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2, M[o + 4] ** 2 + M[o + 5] ** 2 + M[o + 6] ** 2, M[o + 8] ** 2 + M[o + 9] ** 2 + M[o + 10] ** 2)); T.S[i * 4 + 3] = s < 0.0015 ? -1 : T.r * s + pad; } T.cur = -1; T.gen = -1; };   // -1: krympt till ingenting, ritas aldrig
  T.measure(); splitDraw(im); im.userData.still = true; im.userData.seen = im.userData.all = n; LIST.push(T); return T;
}
export const thinned = () => LIST.map(T => T.im);
// bara: tar bara dem som har blivit synliga sedan förra urvalet.
let GEN = 0;
export const thinNya = () => LIST.some(T => T.im.visible && T.gen !== GEN);
export function thinAll(bara = false) { if (!bara) GEN++;
  for (const T of LIST) { const im = T.im; if (!im.visible || T.gen === GEN) continue; T.gen = GEN; if ( (im.frustumCulled && !im.castShadow && !VY.all && !seen(im.boundingSphere.center.x, im.boundingSphere.center.y, im.boundingSphere.center.z, im.boundingSphere.radius + T.pad))) continue;
    const S = T.S, L = T.tmp; let a = 0, b = 0;
    for (let i = 0; i < T.n; i++) { const o = i * 4, r = S[o + 3]; if (r < 0) continue; const x = S[o], y = S[o + 1], z = S[o + 2];
      if (T.far && (x - VY.x) ** 2 + (z - VY.z) ** 2 > (T.far + r) ** 2) continue;
      if (T.fran && !VY.all && (x - VY.x) ** 2 + (z - VY.z) ** 2 < T.fran * T.fran) continue;
      if (VY.all || seen(x, y, z, r)) L[a++] = i; else if (im.castShadow && casts(x, y, z, r)) T.sh[b++] = i; }
    for (let k = 0; k < b; k++) L[a + k] = T.sh[k]; const n = a + b; im.userData.seen = a; im.userData.all = im.count = n; let same = n === T.cur; for (let k = 0; same && k < n; k++) same = L[k] === T.ids[k];
    if (same || !n) continue; T.cur = n; T.ids.set(n === T.n ? L : L.subarray(0, n));
    for (const { a: A, src, k } of T.at) { const d = A.array; for (let q = 0; q < n; q++) { const s = L[q] * k, t = q * k; for (let e = 0; e < k; e++) d[t + e] = src[s + e]; } upload(A, n); } }
}

// ---------- Stora ytor ----------
// Delar en stor yta i rutor som väljs bort var för sig. Punkterna och materialet är desamma, så skarvarna syns inte. Ytan själv finns kvar som förälder.
// grov: { n: punkter per rad, fran: avstånd i meter, tol: största höjdskillnad }. På håll ritas jämna ställen med större trianglar.
// Ljuset räknas fortfarande med de fina formernas riktning, så skillnaden syns inte.
export function tiles(mesh, size, pad = 1, grov = null) {
  const g = mesh.geometry, p = g.attributes.position, ix = g.index.array, cells = new Map();
  for (let i = 0; i < ix.length; i += 3) { const x = (p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2])) / 3, z = (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) / 3, k = Math.floor(x / size) + ',' + Math.floor(z / size); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(ix[i], ix[i + 1], ix[i + 2]); }
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const c of cells.values()) { const q = new THREE.BufferGeometry(), nf = c.length; if (grov) { const l = glesa(g, c, grov); for (const i of l) c.push(i); } for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(p.count > 65535 ? new THREE.Uint32BufferAttribute(c, 1) : new THREE.Uint16BufferAttribute(c, 1));
    box.makeEmpty(); for (const i of c) box.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += pad;
    const m = new THREE.Mesh(q, mesh.material); m.receiveShadow = mesh.receiveShadow;
    if (grov) { q.setDrawRange(0, nf); const nt = c.length - nf, b = q.boundingSphere; m.onBeforeRender = (r, s, cam) => { if (cam.position.distanceTo(b.center) - b.radius > grov.fran) q.setDrawRange(nf, nt); else q.setDrawRange(0, nf); }; } m.castShadow = mesh.castShadow; m.renderOrder = mesh.renderOrder; m.userData.keep = true; mesh.add(m); }
  mesh.layers.mask = 0; mesh.userData.keep = true; return mesh;
}

// Slår ihop fyra, sexton eller sextiofyra rutor till en där marken är nästan plan. Kanterna tar med alla hörn som grannarna använder,
// så att det aldrig blir en glipa där himlen lyser igenom.
function glesa(g, c, { n, tol }) { const Y = g.attributes.position.array, N = g.attributes.normal.array, har = new Map(), ut = [], hela = new Set(), B = [], ar = new Set();   // har: rutans första hörn och var den står
  for (let t = 0; t < c.length;) { if (t + 5 < c.length && c[t + 5] === c[t] + n + 1 && c[t + 2] === c[t] + 1) { har.set(c[t], t); hela.add(c[t]); t += 6; } else { for (let e = 0; e < 3; e++) { ut.push(c[t + e]); ar.add(c[t + e]); } t += 3; } }
  const jamn = (a, s) => { const b = a + s, d = a + s * n, e = d + s; for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) { const k = a + j * n + i, f = i / s, h = j / s, w = f + h <= 1 ? [1 - f - h, f, h, 0] : [0, 1 - h, 1 - f, f + h - 1]; if (Math.abs(Y[a * 3 + 1] * w[0] + Y[b * 3 + 1] * w[1] + Y[d * 3 + 1] * w[2] + Y[e * 3 + 1] * w[3] - Y[k * 3 + 1]) > tol) return false;
      let x = 0, y = 0, z = 0; [a, b, d, e].forEach((q, m) => { x += N[q * 3] * w[m]; y += N[q * 3 + 1] * w[m]; z += N[q * 3 + 2] * w[m]; }); if ((x * N[k * 3] + y * N[k * 3 + 1] + z * N[k * 3 + 2]) / (Math.hypot(x, y, z) || 1) < 0.9945) return false; } return true; };
  for (const s of [8, 4, 2]) for (const a of [...har.keys()]) { if (!har.has(a) || (a % n) % s || Math.floor(a / n) % s) continue; let ok = true; for (let j = 0; j < s && ok; j++) for (let i = 0; i < s && ok; i++) ok = har.has(a + j * n + i); if (!ok || !jamn(a, s)) continue; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) har.delete(a + j * n + i); B.push([a, s]); }
  for (const t of har.values()) for (let e = 0; e < 6; e++) { ut.push(c[t + e]); ar.add(c[t + e]); }
  for (const [a, s] of B) for (const q of [a, a + s, a + s * n, a + s * n + s]) ar.add(q);
  for (const [a, s] of B) { const R = [], lagg = (k, granne) => { if (ar.has(k) || !hela.has(granne)) R.push(k); };   // runt kanten, moturs sett uppifrån
    for (let j = 0; j < s; j++) lagg(a + j * n, a + j * n - 1); for (let i = 0; i < s; i++) lagg(a + s * n + i, a + s * n + i); for (let j = s; j > 0; j--) lagg(a + j * n + s, a + (j - 1) * n + s); for (let i = s; i > 0; i--) lagg(a + i, a - n + i - 1);
    if (R.length === 4) ut.push(a, a + s * n, a + s, a + s, a + s * n, a + s * n + s); else { const m = a + (s / 2) * (n + 1); R.forEach((k, i) => ut.push(m, k, R[(i + 1) % R.length])); } }
  return ut; }

// ---------- Sammanslagning ----------
// Delar som står still och har samma material blir ett enda föremål, och ritas då med ett anrop i stället för tjugo.
// keep: delar som rör sig eller tänds och släcks av annan kod. De rörs inte.
export function fuse(par, keep = []) {
  const bins = new Map();
  for (const o of par.children) { const m = o.material, g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !o.visible || Array.isArray(m) || m.transparent || o.customDepthMaterial || keep.includes(o)) continue;
    const k = [m.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.frustumCulled, o.layers.mask, !!o.userData.keep, Object.keys(g.attributes).sort()].join(); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(o); }
  for (const L of bins.values()) { if (L.length < 2) continue; const gs = L.map(o => { o.updateMatrix(); const g = o.geometry.clone(); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g.applyMatrix4(o.matrix); }), g = mergeGeometries(gs, false); if (!g) continue;
    const a = L[0], m = new THREE.Mesh(g, a.material); m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; m.frustumCulled = a.frustumCulled; Object.assign(m.userData, a.userData);
    for (const o of L) par.remove(o); for (const q of gs) q.dispose(); par.add(m); }
  return par;
}

// ---------- Lägen ----------
// Varje bild räknar three.js om läget för allt i världen, drygt åtta tusen delar, fast nästan alla är hus, staket och stenar som står still.
// De som har byggts med världen (settle) ses över var sextonde bild, och det som är dolt var åttonde. Rör sig något räknas det genast med varje bild igen.
// live: sådant som står still länge och sedan rör sig, som bommarna på hindren. Det räknas alltid.
export function settle(scene, live = []) {
  scene.updateMatrixWorld(true); for (const c of scene.children) c.userData.still = !live.includes(c);
  const old = new Float64Array(16), full = scene.updateMatrixWorld; let n = 0;
  const moved = o => { const m = o.matrix.elements; if (o.matrixAutoUpdate) { for (let i = 0; i < 16; i++) old[i] = m[i]; o.updateMatrix(); for (let i = 0; i < 16; i++) if (old[i] !== m[i]) return true; } for (const c of o.children) if (moved(c)) return true; return false; };
  scene.updateMatrixWorld = function (force) {
    if (force) return full.call(this, true); n++; const L = this.children;
    for (let i = 0; i < L.length; i++) { const c = L[i]; if (c.userData.still) { if ((i + n) & 15) continue; if (moved(c)) c.userData.still = false; } else if (!c.visible && ((i + n) & 7)) continue; c.updateMatrixWorld(); }
  };
}

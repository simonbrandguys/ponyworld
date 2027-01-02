// Hästen: byggd av enkla former i kod, med kodade gångarter.
// Hela modellen ligger bakom buildHorse() så att den kan bytas mot en köpt modell senare.
import * as THREE from 'three';
import { TRAMP } from './mark.js?v=1798900447';
import { buildHovar, MARK } from './hovar.js?v=1798900447';
import { GANG, gung, gangClip, KVAL } from './gang.js?v=1798900447';
import { SUNV } from './fx.js?v=1798900447';
import { hairMaterial, hairDepth, splitHair, tidy, LOCK } from './har.js?v=1798900447';
import { CW, CH, paint } from './care.js?v=1798900447';
import { backlit } from './fx.js?v=1798900447';
import { bodyR, TK } from './tackmesh.js?v=1798900447';
import { utrGeos, utrMat } from './utrustning.js?v=1798900447';
import { RASER, rasModell, grundUtr, trans, haret } from './ras.js?v=1798900447';
import { clamp, lerp, smooth, rng } from './util.js?v=1798900447';
import { colorOf } from './data.js?v=1798900447';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// ---------- Riktig hästmodell med skelett och animationer (assets/horse.glb) ----------
// Modellen har en enda färgkarta. Spelet läser av vilka delar som är päls, man, hov och öga,
// och målar sedan päls, mönster, strumpor, bläs, benskydd och träns själv.
const HEAD0 = new THREE.Vector3(0, 1.87, 1.22), HAX = new THREE.Vector3(0, -0.68, 0.73).normalize();
let horseP = null;
export function loadHorseModel() {
  if (horseP) return horseP;
  if (typeof document === 'undefined') return (horseP = Promise.resolve(null));
  horseP = (async () => {
    // Den detaljerade hästen är standard. Den äldre modellen går att välja under Mer, och används också om den nya inte kan läsas in.
    let want = true; try { want = localStorage.getItem('ponyworld.horse2') !== '0'; } catch (e) { want = true; }
    if (typeof location !== 'undefined' && /[?&]horse=2/.test(location.search)) want = true;
    if (typeof location !== 'undefined' && /[?&]horse=1/.test(location.search)) want = false;
    const old = !want;
    let g = null; if (!old) { for (const fn of ['horse3.glb', 'horse2.glb']) if (!g) try { g = await new GLTFLoader().loadAsync('assets/' + fn); } catch (e) { g = null; } }
    if (!g) g = await new GLTFLoader().loadAsync('assets/horse.glb');
    const sc = g.scene; sc.updateMatrixWorld(true);
    let mesh = null; sc.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
    const geo = mesh.geometry, uv = geo.attributes.uv, img = mesh.material.map.image, n = uv.count, part = new Float32Array(n), ready = geo.attributes._part;
    let detail = null;
    if (ready) { part.set(ready.array); detail = mesh.material.map; }   // delarna är redan utmärkta, och färgkartan är en detaljbild med muskler och päls
    else {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const px = cx.getImageData(0, 0, cv.width, cv.height).data;
    for (let i = 0; i < n; i++) {
      const x = Math.min(cv.width - 1, Math.max(0, Math.floor((uv.getX(i) % 1) * cv.width))), y = Math.min(cv.height - 1, Math.max(0, Math.floor((uv.getY(i) % 1) * cv.height))), o = (y * cv.width + x) * 4;
      const r = px[o], gg = px[o + 1], b = px[o + 2];
      part[i] = r < 45 && gg < 45 ? 3 : r > 200 ? 1 : Math.abs(r - b) < 30 ? 2 : 0;   // öga, man och svans, hov, päls
    } }
    geo.setAttribute('part', new THREE.BufferAttribute(part, 1)); 
    const rest = {};
    sc.traverse(o => { if (o.isBone) { const W = o.getWorldQuaternion(new THREE.Quaternion()); rest[o.name] = { W, Wi: W.clone().invert() }; } });
    const headInv = sc.getObjectByName('head').matrixWorld.clone().invert();
    const nmap = KVAL.namn === 'low' ? null : mesh.material.normalMap || null, nsc = mesh.material.normalScale, eyeD = mesh.userData.eye || null;
    let pals = null; if (eyeD) try { pals = await new THREE.TextureLoader().loadAsync('assets/pals.webp'); pals.wrapS = pals.wrapT = THREE.RepeatWrapping; pals.anisotropy = 4; } catch (e) { pals = null; }
    let bits = [1, -1].map(s => new THREE.Vector3(s * 0.075, 1.575, 1.535).applyMatrix4(headInv)), eyes = null;
    if (ready) {
      // Var sitter mungiporna och ögonen på just den här modellen? Bettet, tyglarna och ögongloberna fästs där.
      const P = geo.attributes.position, N = geo.attributes.normal, v = new THREE.Vector3(), acc = [1, -1].map(() => ({ c: new THREE.Vector3(), n: new THREE.Vector3(), k: 0, r: 0 })); let bx = 0;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const hy = v.y - 1.87, hz = v.z - 1.22, ht = hy * -0.682 + hz * 0.731, hu = hy * 0.731 + hz * 0.682;
        if (Math.abs(ht - 0.35) < 0.03 && Math.abs(hu - 0.045) < 0.03) bx = Math.max(bx, Math.abs(v.x));
        if (part[i] > 2.5) { const a = acc[v.x > 0 ? 0 : 1]; a.c.add(v); a.n.x += N.getX(i); a.n.y += N.getY(i); a.n.z += N.getZ(i); a.k++; } }
      if (bx > 0.02) bits = [1, -1].map(s => new THREE.Vector3(s * (bx + 0.004), 1.87 - 0.682 * 0.35 + 0.731 * 0.045, 1.22 + 0.731 * 0.35 + 0.682 * 0.045).applyMatrix4(headInv));
      if (acc[0].k > 2 && acc[1].k > 2) {
        for (const a of acc) { a.c.multiplyScalar(1 / a.k); a.n.normalize(); }
        for (let i = 0; i < n; i++) if (part[i] > 2.5) { v.fromBufferAttribute(P, i); const a = acc[v.x > 0 ? 0 : 1]; a.r = Math.max(a.r, v.distanceTo(a.c)); }
        const hq = sc.getObjectByName('head').getWorldQuaternion(new THREE.Quaternion()).invert();
        eyes = acc.map(a => { const z = a.n.clone(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
          return { p: a.c.clone().applyMatrix4(headInv), q: hq.clone().multiply(q), r: a.r }; });
      }
    }
    if (ready) { if (eyeD) tailHit(geo, mesh.skeleton.bones); else tidy(geo, mesh.skeleton.bones); splitHair(geo); }
    if (eyeD) { const hq = sc.getObjectByName('head').getWorldQuaternion(new THREE.Quaternion()).invert();
      eyes = [1, -1].map(k => { const z = new THREE.Vector3(k, 0.1, 0.26).normalize(), x = new THREE.Vector3(0, 0.395, -0.919).multiplyScalar(k), y = z.clone().cross(x).normalize(); x.copy(y).cross(z);
        return { p: new THREE.Vector3(k * eyeD[0], eyeD[1], eyeD[2]).applyMatrix4(headInv), q: hq.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))), r: eyeD[3], real: true }; }); }
    const clip = nm => g.animations.find(a => a.name === nm);
    const plats = {}, far = {}; sc.traverse(o => { if (o.isBone) { plats[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); far[o.name] = o.parent && o.parent.name; } });
    const egna = {}; for (const [k, g2] of [['skritt', 1], ['trav', 2], ['galopp', 3]]) egna[k] = gangClip(k, g2, plats, rest, far, clip('Idle'));
    geo.setAttribute('aBas', geo.attributes.position);   // grundhästens mått. Raserna har ett annat läge men samma aBas.
    return { scene: sc, rest, bits, eyes, detail, nmap, nsc, pals, hair: {}, clips: { idle: clip('Idle'), walk: clip('Walk'), run: clip('Run'), ...egna } };
  })().catch(e => { console.warn('Hästmodellen kunde inte läsas in, den enkla hästen används.', e && e.message); return null; });
  return horseP;
}
// Den egna hästen har ingen svans i nätet, eftersom svansen är hårkort. Ryktningen behöver ändå något att känna på:
// ett osynligt rör längs svansen, som splitHair tar bort ur det som ritas.
function tailHit(geo, bones) {
  const pts = [[1.56, -0.86, 0.04, 1], [1.39, -0.965, 0.07, 2], [1.14, -0.98, 0.085, 3], [0.81, -0.985, 0.085, 4], [0.49, -1.0, 0.07, 5], [0.3, -1.01, 0.04, 5]], n0 = geo.attributes.position.count, R = 6, n = pts.length * R;
  const ring = (i, f) => { const [y, z, r, b] = pts[i / R | 0], a = (i % R) / R * Math.PI * 2; return f(Math.cos(a), Math.sin(a), y, z, r, b, (i / R | 0) / (pts.length - 1)); }, bi = k => Math.max(0, bones.findIndex(b => b.name.replace('.', '') === 'tail00' + k));
  const make = { position: (c, s, y, z, r) => [c * r, y, z + s * r], normal: (c, s) => [c, 0, s], uv: () => [0, 0], skinIndex: (c, s, y, z, r, b) => [bi(b), 0, 0, 0], skinWeight: () => [1, 0, 0, 0], part: (c, s, y, z, r, b, k) => [1 + 0.42 * k], _part: (c, s, y, z, r, b, k) => [1 + 0.42 * k] };
  for (const nm of Object.keys(geo.attributes)) { const A = geo.attributes[nm], k = A.itemSize, src = A.isInterleavedBufferAttribute ? A.clone().array : A.array, arr = new src.constructor((n0 + n) * k); arr.set(src); for (let i = 0; i < n; i++) ring(i, (...q) => { const v = make[nm](...q); for (let j = 0; j < k; j++) arr[(n0 + i) * k + j] = v[j] || 0; }); geo.setAttribute(nm, new THREE.BufferAttribute(arr, k, A.normalized)); }
  const I = Array.from(geo.index.array); for (let i = 0; i < n - R; i++) { const a = n0 + i, b = n0 + (i / R | 0) * R + (i + 1) % R; I.push(a, a + R, b, b, a + R, b + R); } geo.setIndex(I);
}
const NOISE3 = `
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const HAIR_T = { value: 0 };   // tiden som får man och svans att röra sig
// Skötselns bild för hästar som inte har någon egen: helt ren.
let _nc = null; const noCare = () => { if (!_nc) { _nc = new THREE.DataTexture(new Uint8Array(4), 1, 1); _nc.needsUpdate = true; } return _nc; };
let _et = null;
function eyeTex() { if (_et) return _et; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#1a0d07'; x.fillRect(0, 0, 256, 256);
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 104); g.addColorStop(0, '#3a1c0c'); g.addColorStop(0.55, '#54290f'); g.addColorStop(0.85, '#2c1409'); g.addColorStop(1, '#0c0604'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 104, 0, 7); x.fill();
  for (let i = 0; i < 150; i++) { const a = i * 2.39, r0 = 46 + (i * 37 % 20), r1 = 78 + (i * 53 % 24); x.strokeStyle = i % 3 ? 'rgba(120,66,28,0.28)' : 'rgba(20,8,3,0.4)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); x.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); x.stroke(); }
  x.filter = 'blur(3px)'; x.fillStyle = '#020101'; x.beginPath(); x.ellipse(128, 128, 62, 32, 0, 0, 7); x.fill(); _et = new THREE.CanvasTexture(c); _et.colorSpace = THREE.SRGBColorSpace; return _et; }
let _eg = null; function eyeGeo() { if (_eg) return _eg; _eg = new THREE.SphereGeometry(1, 24, 18); const p = _eg.attributes.position, u = _eg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 + p.getY(i) * 0.5); return _eg; }
let _em = null; const eyeMat = () => _em || (_em = new THREE.MeshStandardMaterial({ map: eyeTex(), roughness: 0.04, metalness: 0, envMapIntensity: 1.6 }));
// ludd: samma päls en gång till, några millimeter utanför kroppen. Bara stråna längs kanten ritas, så att konturen blir hårig i stället för slät.
function horseMaterial(detail, nmap, nsc, pals, ludd) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 }); if (nmap) { m.normalMap = nmap; m.normalScale.copy(nsc); nmap.anisotropy = 4; }
  const U = { uCoat: { value: new THREE.Color() }, uMane: { value: new THREE.Color() }, uPatCol: { value: new THREE.Color() }, uPat: { value: 0 }, uLegs: { value: 0 }, uBlaze: { value: 0 },
    uWrap: { value: new THREE.Vector4(1, 1, 1, 0) }, uBridle: { value: new THREE.Vector4(0.1, 0.05, 0.03, 0) }, uDirt: { value: 0 }, uFx: { value: new THREE.Vector2(0, 0) }, uDet: { value: detail || null }, uHasDet: { value: nmap ? 2 : detail ? 1 : 0 }, uPals: { value: pals || null }, uEye: { value: new THREE.Vector4(0.0955, 1.87, 1.27, 0.0235) }, uLiv: { value: new THREE.Vector4(0, 0, 0, 0) }, uSv: { value: new THREE.Vector4(0, 0, 0, 0) }, uMus: { value: new THREE.Vector4(0, 0, 0, 0) }, uSunV: SUNV.uSunV, uHT: HAIR_T, uFlow: { value: 0 }, uLips: { value: new THREE.Vector4(0, 0, 0, 0) }, uShine: { value: -9 },
    uCare: { value: noCare() }, uSeed: { value: 0 }, uWet: { value: 0 }, uSoak: { value: new THREE.Vector2() }, uWash: { value: noCare() }, uWashK: { value: 0 }, uSweat: { value: new THREE.Vector2(0, 0) }, uTang: { value: new THREE.Vector2(0, 0) }, uHoof: { value: new THREE.Vector4(0, 0, 0, 0) } };
  if (ludd) Object.assign(U, ludd); m.userData.U = U; if (pals) { m.defines = Object.assign(m.defines || {}, { PALS: 1 }); if (ludd) { m.defines.LUDD = 1; m.transparent = true; m.depthWrite = false; } }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uMus; attribute vec3 aBas; attribute float part; varying float vLudd; varying vec3 vRest; varying vec3 vRN; varying float vPart; varying vec2 vDuv, vHar; varying vec3 vFl;
#ifdef PALS
` + LOCK + `
#endif
 uniform float uHT, uFlow; uniform vec2 uTang; uniform vec4 uLips;`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
#ifdef PALS
 // Åt vilket håll pälsen ligger: bakåt över bålen, neråt på benen och halsen och framåt längs nosen.
 { vHar.x = smoothstep(1.12, 1.2, aBas.z + 0.25 * (aBas.y - 1.75)) * step(1.35, aBas.y); vHar.y = (1.0 - smoothstep(0.78, 1.15, aBas.y)) + smoothstep(0.3, 0.72, aBas.z) * step(0.78, aBas.y); vHar.y = min(1.0, vHar.y);
   vec3 fl = mix(mix(vec3(0.0, -0.42, -0.91), vec3(0.0, -0.98, -0.2), vHar.y), vec3(0.0, -0.682, 0.731), vHar.x); fl -= normal * dot(normal, fl); vFl = mat3(modelViewMatrix) * (skinMatrix * vec4(fl, 0.0)).xyz; }
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = aBas; vRN = normal; vPart = part; vDuv = uv;
#ifdef LUDD
 { vec3 hq = aBas - vec3(0.0, 1.87, 1.22); float nos = dot(hq, vec3(0.0, -0.682, 0.731)) * step(1.15, aBas.z), ho = dot(hq, vec3(0.0, 0.731, 0.682));
   vLudd = 0.0075 + 0.004 * smoothstep(1.2, 1.05, aBas.y) * step(0.9, aBas.y) + 0.005 * smoothstep(0.36, 0.24, aBas.y) * smoothstep(0.2, 0.0, normal.z); if (aBas.z > 1.15) vLudd = 0.0045 * smoothstep(0.4, 0.2, nos) + 0.004 * smoothstep(-0.02, -0.08, ho); vLudd *= step(part, 0.5) * smoothstep(0.16, 0.2, aBas.y); transformed += normal * vLudd; }
#endif
#ifdef PALS
 if (part < 0.5) { if (aBas.z > 1.15) { transformed += lock(aBas, 0.0) - aBas;
   // Näsborren vidgas: kanten flyttas utåt från mitten och ut åt sidan.
   if (uLiv.z > 0.003) { vec3 hq = aBas - vec3(0.0, 1.87, 1.22); vec2 nb = vec2(dot(hq, vec3(0.0, -0.682, 0.731)) - 0.412, dot(hq, vec3(0.0, 0.731, 0.682)) - 0.155); float nd = length(nb), nk = uLiv.z * smoothstep(0.045, 0.012, nd) * step(0.02, abs(aBas.x)); transformed += (vec3(0.0, -0.682, 0.731) * nb.x * 0.25 + vec3(0.0, 0.731, 0.682) * nb.y * 0.75) * nk; transformed.x += sign(aBas.x) * 0.006 * nk * smoothstep(0.004, 0.018, nd); } }
  // Andningen: sidan bakom revbenen och buken häver sig.
  else { float fl = exp(-pow((aBas.z + 0.22) / 0.3, 2.0)) * smoothstep(0.95, 1.1, aBas.y) * smoothstep(1.62, 1.4, aBas.y) * smoothstep(0.06, 0.16, abs(aBas.x)) + 0.5 * exp(-pow((aBas.z + 0.2) / 0.22, 2.0)) * smoothstep(1.16, 1.06, aBas.y) * step(0.93, aBas.y) * smoothstep(0.16, 0.08, abs(aBas.x)); transformed += normal * uLiv.w * fl;
   // Muskeln ovanför ett ben som bär spänns och blir lite större: triceps och bogen fram, låret bak.
   float mf = aBas.x > 0.0 ? uMus.x : uMus.y, mb = aBas.x > 0.0 ? uMus.z : uMus.w; transformed += normal * step(0.05, abs(aBas.x)) * (0.011 * mf * exp(-dot((aBas.yz - vec2(1.28, 0.46)) / vec2(0.15, 0.1), (aBas.yz - vec2(1.28, 0.46)) / vec2(0.15, 0.1))) + 0.007 * mf * exp(-dot((aBas.yz - vec2(0.98, 0.6)) / vec2(0.11, 0.08), (aBas.yz - vec2(0.98, 0.6)) / vec2(0.11, 0.08))) + 0.013 * mb * exp(-dot((aBas.yz - vec2(1.3, -0.64)) / vec2(0.18, 0.13), (aBas.yz - vec2(1.3, -0.64)) / vec2(0.18, 0.13)))); } }
#endif
 // Man och svans: topparna vajar lite, och i fart stryks de bakåt.
 float hairTip = clamp((part - 1.0) / 0.42, 0.0, 1.0) * step(0.5, part) * step(part, 1.5);
 transformed.x += sin(uHT * 2.3 + aBas.z * 9.0 + aBas.y * 5.0) * 0.018 * hairTip * (1.0 + 1.5 * uFlow);
 transformed.z -= uFlow * 0.11 * hairTip; transformed.y += uFlow * 0.07 * hairTip * (0.6 + 0.4 * sin(uHT * 9.0 + aBas.z * 14.0));
 // Tovor: håret spretar i klumpar tills det reds ut.
 float tng = (aBas.z > 0.0 ? uTang.x : uTang.y) * smoothstep(0.1, 0.8, hairTip);
 transformed += tng * vec3(0.045 * sin(aBas.y * 41.0 + aBas.z * 23.0), 0.03 * sin(aBas.z * 57.0 + aBas.y * 19.0), 0.04 * sin(aBas.y * 33.0 - aBas.z * 31.0));
 // Mulen: överläppen sträcks fram (x, y = åt sidan), underläppen hänger (z) och käken öppnas i en gäspning (w). mu går längs nosen, mw tvärs över den.
 if (part < 0.5 && aBas.z > 1.4) { float mu = (aBas.z - 1.22) * 0.731 - (aBas.y - 1.87) * 0.682, mw = (aBas.z - 1.22) * 0.682 + (aBas.y - 1.87) * 0.731, ld = mw - 0.06 - (mu - 0.33) * 0.55;
  float lo = smoothstep(0.006, -0.006, ld), a = lo * smoothstep(0.24, 0.43, mu), b = lo * smoothstep(0.36, 0.43, mu), c = (1.0 - lo) * smoothstep(0.35, 0.43, mu) * smoothstep(0.2, 0.12, mw);
  vec3 ax = vec3(0.0, -0.682, 0.731), up = vec3(0.0, 0.731, 0.682); transformed += ax * (c * uLips.x * 0.05 - a * uLips.w * 0.02) + up * (-c * uLips.x * 0.03 - b * uLips.z * 0.026 - a * uLips.w * 0.06 + c * uLips.w * 0.012); transformed.x += c * uLips.y * 0.024; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLudd; varying vec3 vRest; varying vec3 vRN; varying float vPart;\nuniform vec3 uCoat, uMane, uPatCol; uniform float uPat, uLegs, uBlaze, uDirt; uniform vec4 uWrap, uBridle, uLips; uniform float uShine; uniform vec2 uFx; uniform sampler2D uDet; uniform float uHasDet; varying vec2 vDuv; uniform sampler2D uCare; uniform vec2 uSoak; uniform sampler2D uWash; uniform float uWashK; uniform float uSeed, uWet; uniform vec2 uSweat; uniform vec4 uHoof; float cWet, cMud, cDull, cGloss;' + NOISE3 + `
#ifdef PALS
varying vec2 vHar; varying vec3 vFl; uniform sampler2D uPals; uniform vec3 uSunV; vec3 cFg; float cFt;
// Ett lager päls: q är platsen på ytan, a och d är två riktningar i hästens egna mått, där stråna ligger längs d.
vec3 palsLager(vec3 p, vec3 dx, vec3 dy, vec3 a, vec3 d){ const float K = 1.0 / 0.23; return textureGrad(uPals, vec2(dot(p, a), dot(p, d)) * K, vec2(dot(dx, a), dot(dx, d)) * K, vec2(dot(dy, a), dot(dy, d)) * K).rgb; }
void pals(vec3 p, vec3 n){
  vec3 dx = dFdx(p), dy = dFdy(p), w = pow(abs(normalize(n)), vec3(4.0)); w /= w.x + w.y + w.z; cFg = vec3(0.0); cFt = 0.0; vec3 t, a, d; float k;
  if (w.x > 0.04) { float h = step(0.5, vHar.x), l = max(vHar.y, h);
    if (l > 0.03) { d = h > 0.5 ? vec3(0.0, -0.682, 0.731) : vec3(0.0, -0.98, -0.2); a = vec3(0.0, -d.z, d.y); t = palsLager(p, dx, dy, a, d); k = w.x * l; cFg += k * ((t.r - 0.5) * a + (t.g - 0.5) * d); cFt += k * t.b; }
    if (l < 0.97) { d = vec3(0.0, -0.42, -0.91); a = vec3(0.0, 0.91, -0.42); t = palsLager(p, dx, dy, a, d); k = w.x * (1.0 - l); cFg += k * ((t.r - 0.5) * a + (t.g - 0.5) * d); cFt += k * t.b; } }
  if (w.y > 0.04) { a = vec3(1.0, 0.0, 0.0); d = vec3(0.0, 0.0, 1.0); t = palsLager(p, dx, dy, a, d); cFg += w.y * ((t.r - 0.5) * a + (t.g - 0.5) * d); cFt += w.y * t.b; }
  if (w.z > 0.04) { a = vec3(1.0, 0.0, 0.0); d = vec3(0.0, 1.0, 0.0); t = palsLager(p, dx, dy, a, d); cFg += w.z * ((t.r - 0.5) * a + (t.g - 0.5) * d); cFt += w.z * t.b; }
}
#endif
`)
      .replace('#include <map_fragment>', `
        vec3 p = vRest, cl = uCoat;
#ifdef LUDD
        float lk = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (lk > 0.5 || vLudd < 0.0008) discard;
        // Strån som sticker ut över konturen och lutar åt det håll pälsen ligger. Ju längre ut från kroppen, desto färre når dit.
        { vec3 d = normalize(mix(mix(vec3(0.0, -0.42, -0.91), vec3(0.0, -0.98, -0.2), vHar.y), vec3(0.0, -0.682, 0.731), vHar.x)), a = normalize(cross(d, normalize(vRN)) + 1e-4); float sd = dot(p, d), sa = dot(p, a), fd = fwidth(sd), fa = fwidth(sa), h = 1.0 - clamp(lk / 0.4, 0.0, 1.0), alang = step(fd, fa), u = mix(sa, sd - h * 0.011, alang) / 0.0034, pr = min(fd, fa) / 0.0034, i = floor(u), st = fract(sin(i * 12.99 + alang * 3.7) * 43758.5), x = abs(fract(u) - 0.5) * 2.0, ln = 0.35 + 0.65 * st, k = 1.05 - h / ln;
          diffuseColor.a = mix(smoothstep(0.0, 0.35, k - x * 0.9), (1.0 - h) * (1.0 - h), smoothstep(0.35, 0.9, pr)) * smoothstep(0.5, 0.42, lk) * 0.92; if (diffuseColor.a < 0.03) discard; }
#endif
        if (uPat > 4.5) cl = mix(cl, vec3(1.0), smoothstep(0.8, 0.84, vn3(p * 24.0)));
        else if (uPat > 3.5) { float gn = vn3(p * 2.2) + 0.5 * vn3(p * 5.0);
          cl = mix(vec3(0.02, 0.015, 0.12), vec3(0.3, 0.04, 0.4), smoothstep(0.5, 1.05, gn)); cl = mix(cl, vec3(0.03, 0.3, 0.6), smoothstep(0.95, 1.3, gn)); cl += smoothstep(0.84, 0.88, vn3(p * 38.0)); }
        else if (uPat > 2.5) cl = mix(cl, uPatCol, smoothstep(0.7, 0.76, vn3(p * 17.0)));
        else if (uPat > 1.5) cl = mix(cl, uPatCol, smoothstep(0.52, 0.56, vn3(p * 2.6 + 3.1) * 0.75 + vn3(p * 6.0) * 0.25));
        else if (uPat > 0.5) cl = mix(cl, vec3(1.0), smoothstep(0.5, 0.85, vn3(p * 8.0)) * 0.3);
        cl *= 0.9 + 0.2 * vn3(p * 3.0);                                            // lite liv i pälsen
        cl *= mix(0.72, 1.0, smoothstep(0.95, 1.45, p.y + 0.25 * abs(p.x)));      // mörkare under buken
        float sock = smoothstep(0.5 + 0.06 * vn3(p * 22.0), 0.43, p.y);
        if (uLegs > 1.5) cl = mix(cl, vec3(0.92, 0.9, 0.86), sock); else if (uLegs > 0.5) cl = mix(cl, vec3(0.02, 0.016, 0.014), smoothstep(0.85, 0.5, p.y));
        // Huvudet: bläs eller stjärn, och tränsen som målade remmar.
        vec3 hp = p - vec3(0.0, 1.87, 1.22); float ht = dot(hp, vec3(0.0, -0.682, 0.731)), hu = dot(hp, vec3(0.0, 0.731, 0.682));
        if (p.z > 1.15 && p.y > 1.4) {
          float face = step(0.25, dot(normalize(vRN), vec3(0.0, 0.731, 0.682)));
          if (uBlaze > 1.5) cl = mix(cl, vec3(0.94, 0.92, 0.88), face * smoothstep(mix(0.045 + 0.01 * sin(ht * 40.0), 0.024, smoothstep(0.27, 0.36, ht)), mix(0.03, 0.012, smoothstep(0.27, 0.36, ht)), abs(p.x)) * smoothstep(0.02, 0.07, ht) * smoothstep(0.5, 0.42, ht));
          else if (uBlaze > 0.5) cl = mix(cl, vec3(0.94, 0.92, 0.88), face * smoothstep(0.05, 0.035, length(vec2(p.x, (ht - 0.1) * 0.8))));
        }
        if (uHasDet > 0.5) {
          // Äppelkastning över bakdel och bål, mörkare knän och hasor, och mulen: mörk, mjuk hud kring näsborrar och mun.
          float dap = smoothstep(0.42, 0.7, vn3(p * vec3(11.0, 12.0, 11.0))) * smoothstep(0.95, 1.25, p.y) * smoothstep(0.75, 0.35, p.z);
          cl *= 1.0 + 0.11 * dap;
          cl *= 1.0 - 0.16 * smoothstep(0.2, 0.0, abs(p.y - 0.62)) * step(uLegs, 1.5);
          float mule = smoothstep(0.36, 0.5, ht + 0.04 * vn3(p * 30.0)) * step(1.15, p.z) * step(1.3, p.y);
          cl = mix(cl, vec3(0.055, 0.045, 0.045), mule * 0.82 * (1.0 - step(0.5, uBlaze) * 0.0));
#ifdef PALS
          if (vPart < 0.5) { // Mörkare ben och rygg, ljusare och varmare flanker, mörk näsborre och mörkt inne i örat
            if (uLegs < 0.5) cl *= mix(0.6, 1.0, smoothstep(0.3, 1.0, p.y + 0.08 * vn3(p * 7.0)));
            float lj = smoothstep(0.35, 0.75, vn3(p * vec3(3.0, 4.2, 2.6) + 5.0)); cl *= mix(vec3(0.88, 0.85, 0.82), vec3(1.1, 1.08, 1.03), lj); cl *= mix(1.0, 0.8, smoothstep(1.52, 1.68, p.y) * smoothstep(0.5, 0.2, p.z));
            if (p.z > 1.4) { vec2 nb = vec2(ht - 0.412, hu - 0.155); nb = vec2(nb.x * 0.88 - nb.y * 0.47, nb.x * 0.47 + nb.y * 0.88); cl = mix(cl, vec3(0.012, 0.007, 0.007), smoothstep(1.25, 0.7, length(nb / vec2(0.019, 0.0105))) * smoothstep(0.036, 0.046, abs(p.x))); }
            if (p.y > 2.0 && p.z > 0.9) { float in_ = smoothstep(0.25, 0.75, dot(normalize(vRN), normalize(vec3(0.35 * sign(p.x), 0.0, 1.0)))); cl = mix(cl, cl * 0.35 + 0.01, in_ * 0.8); cl *= mix(1.0, 0.45, smoothstep(2.085, 2.135, p.y)); } }
#endif
        }
        if (uWrap.a > 0.5 && p.y > 0.14 && p.y < 0.43) cl = uWrap.rgb;
        if (uFx.y > 0.5) cl = mix(cl, vec3(1.0, 0.82, 0.35), 0.4 * smoothstep(0.55, 0.9, vn3(p * 32.0)));
        float prt = vPart; if (uHasDet > 0.5 && p.y < 0.16 && p.z > -0.8 && prt > 0.5) prt = 2.0;
        // Man och svans tunnas ut mot topparna: enskilda strån i stället för en rak kant.
        if (uHasDet > 0.5 && prt > 1.0 && prt < 1.5) { float tip = clamp((prt - 1.0) / 0.42, 0.0, 1.0), strand = vn3(p * vec3(85.0, 3.0, 85.0)) * 0.7 + vn3(p * vec3(31.0, 2.0, 31.0)) * 0.3; if (strand < (tip - 0.5) * 0.95) discard; }
        if (prt > 0.5 && prt < 1.5) cl = (uFx.x > 0.5 ? 0.5 + 0.5 * cos(6.283 * (p.z * 0.9 + p.y * 0.7 + vec3(0.0, 0.33, 0.67))) : uMane) * (0.85 + 0.3 * vn3(p * vec3(30.0, 6.0, 30.0))) * (uHasDet > 0.5 ? 0.8 + 0.5 * vn3(p * vec3(90.0, 4.0, 90.0)) : 1.0);
        else if (prt > 1.5 && prt < 2.5) cl = mix(vec3(0.035, 0.028, 0.024), vec3(0.42, 0.34, 0.25), step(1.5, uLegs) * 0.8) * (0.93 + 0.08 * sin(p.y * 420.0)) * (0.85 + 0.3 * vn3(p * vec3(60.0, 8.0, 60.0)));
        else if (vPart > 2.5) cl = vec3(0.004);
        else if (uBridle.a > 0.5 && p.z > 1.1 && p.y > 1.4) {
          float side = step(0.05, abs(p.x));
          float band = step(abs(ht - 0.33), 0.013) + step(0.9, uBridle.a) * step(abs(ht + 0.005), 0.014) * step(hu, 0.13) + side * step(abs(hu - 0.03 - ht * 0.12), 0.011) * step(0.0, ht) * step(ht, 0.33)
            + step(0.9, uBridle.a) * step(abs(hu - 0.115), 0.011) * step(abs(ht - 0.06), 0.06);
          if (band > 0.5) cl = uBridle.rgb;
        }
        if (uHasDet > 0.5 && vPart < 0.5) { float dj = texture2D(uDet, vDuv).g; cl *= uHasDet > 1.5 ? 0.3 + 1.02 * dj : 0.42 + 0.9 * dj; }   // muskler, veck och pälsstruktur
        // Skötseln (se care.js): lortfläckar som växer, löst damm, lera och glans. Varje sida av hästen har sin halva av bilden.
        // Munspringan: en smal mörk linje från mungipan runt mulen. När käken öppnas syns gapet innanför.
        if (vPart < 0.5 && p.z > 1.44) { float mu = (p.z - 1.22) * 0.731 - (p.y - 1.87) * 0.682, ld = (p.z - 1.22) * 0.682 + (p.y - 1.87) * 0.731 - 0.06 - (mu - 0.33) * 0.55, wd = 0.0016 + 0.006 * max(uLips.w, uLips.x * 0.3);
          cl = mix(cl, mix(cl * 0.35, mix(vec3(0.2, 0.05, 0.05), vec3(0.03, 0.008, 0.008), smoothstep(0.43, 0.36, mu)), min(1.0, uLips.w * 1.5)), smoothstep(wd + 0.0022, wd, abs(ld)) * smoothstep(0.325, 0.345, mu)); }
        cMud = 0.0; cDull = 0.0; cGloss = 0.0;
        if (vPart < 0.5) {
          vec2 cu = vec2(clamp((p.z + 1.14) / 2.8 * 24.0, 0.5, 23.5) / 48.0, clamp(p.y / 2.16, 0.03, 0.97));
          vec4 ca = mix(texture2D(uCare, cu + vec2(0.5, 0.0)), texture2D(uCare, cu), smoothstep(-0.05, 0.05, p.x));
          float dS = max(ca.r, uDirt * mix(0.6, 1.0, smoothstep(1.6, 1.2, p.y)));
          float light = dot(cl, vec3(0.3, 0.6, 0.1));
          if (dS > 0.01 || ca.g > 0.01 || ca.b > 0.01) {
            vec3 q = p + uSeed; float n1 = vn3(q * 5.5) * 0.62 + vn3(q * 14.0) * 0.28 + vn3(q * 47.0) * 0.1, fine = vn3(p * 95.0);
            float th = mix(0.73, 0.36, dS), spot = smoothstep(th, th + 0.09, n1) * smoothstep(0.02, 0.16, dS);
            vec3 stain = mix(vec3(0.36, 0.235, 0.125), vec3(0.18, 0.105, 0.045), smoothstep(0.1, 0.34, light));
            cl = mix(cl, stain * (0.75 + 0.5 * fine), spot * (0.5 + 0.34 * smoothstep(th + 0.05, th + 0.2, n1)));
            cl = mix(cl, vec3(0.31, 0.225, 0.135), clamp(ca.b, 0.0, 1.0) * (0.12 + 0.75 * fine) * (0.35 + 0.9 * smoothstep(0.3, 0.65, n1)) * 0.8);
            float n2 = vn3(q * vec3(8.0, 6.0, 8.0)) * 0.6 + vn3(q * 21.0) * 0.4, tm = 0.92 - ca.g * 1.05; cMud = smoothstep(tm, tm + 0.12, n2) * step(0.02, ca.g);
            vec3 mud = mix(vec3(0.23, 0.15, 0.078), mix(vec3(0.085, 0.053, 0.028), vec3(0.052, 0.032, 0.016), smoothstep(0.02, 0.12, light)), uWet) * (0.7 + 0.6 * vn3(p * 34.0));
            cl = mix(cl, mud, cMud * 0.96); cDull = max(spot * 0.7, ca.b);
          }
          // Svettmärket efter sadeln: mörkt medan det är blött, sedan en ljus, torr rand i schabrakets form.
          if (uSweat.x > 0.02) { float wob = (vn3((p + uSeed) * 9.0) - 0.5) * 0.09 + (vn3(p * 31.0) - 0.5) * 0.03, sz = abs(p.z - 0.015) / 0.33, low = 1.2 + 0.12 * smoothstep(0.7, 1.0, sz), ins = min((1.0 - sz) * 0.33, p.y - low) + wob;
            ins = max(ins, 0.055 - abs(p.z - 0.225) + wob * 0.5 - 10.0 * step(low + 0.06, p.y)); float a = smoothstep(0.0, 0.03, ins) * uSweat.x, rim = a * (1.0 - smoothstep(0.03, 0.085, ins)); float salt = 0.35 + 0.65 * vn3(p * 60.0);
            cl = mix(cl, cl * mix(0.72, 0.42, uSweat.y), a * 0.85); cl = mix(cl, vec3(0.6, 0.56, 0.48), (rim * 0.55 + a * 0.14) * salt * (1.0 - uSweat.y)); cDull = max(cDull, a * (1.0 - uSweat.y) * 0.8); }
          cGloss = ca.a * (1.0 - cMud) * (1.0 - cDull); cDull = max(cDull, dS * 0.6);
          cl = mix(cl, cl * cl * 0.35 + cl * 0.86, cGloss * 0.7);   // välryktad päls är lite djupare i färgen
        } else if (prt > 1.5 && prt < 2.5) { float hf = p.x > 0.0 ? (p.z > 0.0 ? uHoof.x : uHoof.z) : (p.z > 0.0 ? uHoof.y : uHoof.w);
          cMud = smoothstep(1.0 - hf * 0.9, 1.15 - hf * 0.9, vn3(p * 26.0) * 0.8 + smoothstep(0.12, 0.0, p.y) * 0.35) * step(0.02, hf); cl = mix(cl, mix(vec3(0.23, 0.15, 0.078), vec3(0.055, 0.034, 0.018), uWet), cMud); }
#ifdef PALS
        cFg = vec3(0.0); cFt = 0.5; if (vPart < 0.5) { pals(p, vRN); float mj = 1.0 - 0.7 * smoothstep(0.38, 0.46, ht) * step(1.3, p.z); cFg *= mj * (1.0 - cMud); float tn = (cFt - 0.5) * mj * (1.0 - cMud); cl = cl * 1.1 * (1.0 + 0.95 * tn) + max(0.0, tn) * 0.035; cl = clamp(cl, vec3(0.02, 0.017, 0.0155), vec3(0.66, 0.645, 0.61)); }
#else
        if (uHasDet > 0.5 && vPart < 0.5) { float ff = smoothstep(0.005, 0.0012, length(fwidth(p))); if (ff > 0.01) cl *= 1.0 + ff * ((vn3(p * vec3(380.0, 75.0, 230.0)) - 0.5) * 0.3 + (vn3(p * vec3(170.0, 30.0, 95.0) + 7.0) - 0.5) * 0.16);   // korta hårstrån som syns på nära håll
          cl = clamp(cl, vec3(0.016, 0.013, 0.012), vec3(0.63, 0.615, 0.585)); }
#endif
        if (uHasDet > 0.5 && vPart > 0.12 && p.z > 1.15 && abs(p.x) > 0.06 && abs(ht - 0.07) < 0.09 && abs(hu - 0.13) < 0.07) cl = mix(cl, vec3(0.022, 0.016, 0.013), smoothstep(0.12, 0.5, vPart));   // mörk hud runt ögat
        // Blöt päls är mörk och blank, och schampot ligger som vitt lödder tills det sköljs av.
        cWet = 0.0; if (vPart < 0.5) { vec2 sk = uSoak; float fl = 0.4, fh = 0.85; if (uWashK > 0.001) { sk = texture2D(uWash, vec2((p.z + 1.14) / 2.8, p.y / 2.16)).rg * vec2(1.0, uWashK); fl = 0.08; fh = 0.3; } float wt = max(uWet * 0.7, sk.x), lg = uWashK > 0.001 ? smoothstep(0.2, 0.5, dot(cl, vec3(0.33))) : 0.0;   /* ljus päls: lödder och blöt päls får större skillnad, så att man ser vad som är kvar */  if (wt > 0.01) { cWet = smoothstep(0.2, 0.75, wt * 1.15 + (vn3(p * vec3(9.0, 3.0, 9.0)) - 0.5) * 0.7 * (1.0 - wt)); cl *= mix(1.0, (1.0 - 0.28 * lg) * (0.56 + 0.12 * vn3(p * vec3(60.0, 9.0, 60.0))), cWet); }
          if (sk.y > 0.01) { float fo = vn3(p * 4.0 + 3.0) * 0.42 + vn3(p * 13.0) * 0.3 + vn3(p * 38.0) * 0.28, ft = 1.0 - sk.y * 0.68, fm = smoothstep(ft - 0.1, ft + 0.14, fo) * smoothstep(fl, fh, p.y), fb = vn3(p * 150.0) * 0.55 + vn3(p * 62.0) * 0.45;
            cl = mix(cl, mix(vec3(0.8, 0.84, 0.88), vec3(0.62, 0.8, 0.96), lg) * (0.5 + 0.55 * fb + 0.12 * smoothstep(0.3, 0.7, vn3(p * 21.0))), fm * (0.75 + 0.22 * fb)); cWet *= 1.0 - fm; } }
        if (uShine > -5.0) { float sh = exp(-pow((p.z + p.y * 0.35 - 0.45 - uShine) / 0.13, 2.0)); cl = mix(cl, cl * 1.7 + 0.16, sh * 0.8); }   // ett ljusstråk som far över pälsen när hästen är klar
        diffuseColor.rgb = cl;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef PALS
 if (vPart < 0.5) { vec3 dx = dFdx(vRest), dy = dFdy(vRest), sx = -dFdx(vViewPosition), sy = -dFdy(vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float de = dot(sx, R1) * faceDirection, k = 0.85 * (1.0 - 0.6 * cWet); normal = normalize(abs(de) * normal - sign(de) * k * (dot(cFg, dx) * R1 + dot(cFg, dy) * R2)); }
#endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#ifdef PALS
 // Pälsens glans ligger tvärs över stråna, som ett mjukt band, i stället för som blänk i plast.
 if (vPart < 0.5) { float bl = max(cWet, 0.35 * cGloss); reflectedLight.directSpecular *= mix(0.3, 1.0, bl); reflectedLight.indirectSpecular *= mix(0.55, 1.0, bl);
   vec3 T = normalize(normalize(vFl) + normal * (cFt - 0.5) * 0.9), H = normalize(uSunV + normalize(vViewPosition)); float th = dot(T, H), sp = sqrt(max(0.0, 1.0 - th * th)); reflectedLight.directSpecular += reflectedLight.directDiffuse * (0.55 + 0.9 * cGloss) * (1.0 - max(cMud, cDull)) * (pow(sp, 26.0) * 0.55 + pow(sp, 110.0) * 0.6) * (0.35 + 1.3 * cFt) * smoothstep(0.0, 0.5, dot(normal, H)); }
#endif`.replace(/\$/g, '$$$$') + '\n if (uHasDet > 0.5 && vPart < 0.5) reflectedLight.directDiffuse *= 1.0 + (0.2 + 0.3 * cGloss) * (1.0 - max(cMud, cDull)) * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);   // pälsens lyster i släpljus')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (vPart > 2.5) roughnessFactor = 0.15; else if (vPart > 1.5) roughnessFactor = 0.32; else if (uHasDet > 0.5 && vPart < 0.5) roughnessFactor = uHasDet > 1.5 ? 0.7 : 0.58; else if (uFx.y > 0.5 && vPart < 0.5) roughnessFactor = 0.3; else if (vPart > 0.5 && vPart < 1.5) roughnessFactor = 0.85;\n if (vPart < 0.5) { roughnessFactor = mix(roughnessFactor, 0.33, cGloss); roughnessFactor = mix(roughnessFactor, 0.92, max(cDull, cMud * (1.0 - uWet))); } if (cMud > 0.01) roughnessFactor = mix(roughnessFactor, mix(0.95, 0.28, uWet), cMud); if (vPart < 0.5) roughnessFactor = mix(roughnessFactor, 0.24, cWet * 0.85);');
  };
  return m;
}
const EYE = { pupil: new THREE.MeshStandardMaterial({ color: '#040303', roughness: 0.05 }), ball: new THREE.MeshStandardMaterial({ color: '#2b1409', roughness: 0.05, metalness: 0.0 }), spark: new THREE.MeshBasicMaterial({ color: '#ffffff' }), dark: new THREE.MeshStandardMaterial({ color: '#0d0907', roughness: 0.8 }),
  lash: new THREE.TorusGeometry(1.02, 0.17, 5, 12, Math.PI * 0.95).rotateZ(0.05), ring: new THREE.TorusGeometry(0.021, 0.004, 6, 14) };
let _bg = null, _bm = null;
// Den runda skuggfläcken under hästen används bara när riktiga skuggor är avstängda.
export const HORSE_OPT = { blob: true };
const HORSE_REST = [-0.45, 0.6, -0.1, 0.7], NOSIGN = { rest: 0, worry: 0, lip: 0, lean: 0, paw: 0, pawA: 0, yawn: 0, nudge: 0, side: 1, leg: 2, look: 0 };
export const HORSE_LIFT = { f: [['upper_arm', -0.45], ['forefoot', 1.85], ['f_toe', 0.45]], h: [['thigh', -0.28], ['lower_leg', 0.5], ['hind_foot', 0.95], ['r_toe', 0.5]] };
const blobGeo = () => _bg || (_bg = new THREE.CircleGeometry(1, 20));
function blobMat() {
  if (_bm) return _bm;
  let map = null;
  if (typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); map = new THREE.CanvasTexture(cv); }
  return (_bm = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.8, color: '#101820' }));
}
const QX = a => new THREE.Quaternion().setFromAxisAngle(AX, a), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), _hq = new THREE.Quaternion(), _he = new THREE.Euler();

const GU = [0, 0, 0, 0];
let G = null;
function geos() {
  if (G) return G;
  const cyl = (rt, rb, h, off, seg = 10) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, off, 0); return g; };
  G = {
    barrel: new THREE.CapsuleGeometry(0.31, 0.8, 6, 14), sphere: new THREE.SphereGeometry(1, 16, 12),
    neck: cyl(0.125, 0.225, 0.82, 0.41), head: cyl(0.075, 0.125, 0.52, 0.26),
    ear: new THREE.ConeGeometry(0.045, 0.15, 6), box: new THREE.BoxGeometry(1, 1, 1),
    upper: cyl(0.105, 0.062, 0.52, -0.26), lower: cyl(0.058, 0.05, 0.48, -0.24), wrap: cyl(0.064, 0.06, 0.3, -0.25),
    hoof: new THREE.CylinderGeometry(0.058, 0.072, 0.1, 10),
    tail1: cyl(0.07, 0.045, 0.35, 0.175, 8), tail2: cyl(0.095, 0.07, 0.4, 0.2, 8), tail3: cyl(0.07, 0.095, 0.42, 0.21, 8),
    ring: new THREE.TorusGeometry(1, 0.1, 6, 18),
    rein: cyl(0.008, 0.008, 1, 0.5, 5),
  };
  return G;
}
const OFF = Object.fromEntries([1, 2, 3].map(g => [g, GANG[g].slag.map(t => (1 - t) % 1)]));
const ST = { 1: 0.62, 2: 0.45, 3: 0.36 }, AMP = { 1: 0.3, 2: 0.4, 3: 0.52 }, FLEX = { 1: 0.65, 2: 0.95, 3: 1.15 };
const TRICK = { stegra: 2, snurra: 1.3, bock: 3.3, dans: 6.3, flin: 3.2 };   // så länge en konst håller på, i sekunder
export const STRIDE = { 1: GANG[1].steg, 2: GANG[2].steg, 3: GANG[3].steg };
function legAng(g, p, out, i) {
  const st = ST[g], a = AMP[g];
  if (p < st) { out[i] = lerp(-a, a, p / st); out[i + 1] = 0; return; }
  const u = (p - st) / (1 - st), s = u * u * (3 - 2 * u);
  out[i] = lerp(a, -a, s); out[i + 1] = FLEX[g] * Math.sin(Math.PI * u);
}
function gaitPose(g, ph, out) {
  out.fill(0);
  if (!g) return out;
  for (let i = 0; i < 4; i++) legAng(g, (ph + OFF[g][i]) % 1, out, i * 2);
  const t = ph * Math.PI * 2;
  if (g === 1) { out[8] = 0.012 * Math.sin(2 * t); out[10] = 0.05 * Math.sin(2 * t); }
  else if (g === 2) { out[8] = 0.035 * Math.sin(2 * t + 1); out[10] = 0.012 * Math.sin(2 * t); }
  else { out[8] = 0.06 * Math.sin(t + 2.2); out[9] = 0.055 * Math.sin(t + 0.6); out[10] = 0.09 * Math.sin(t + 3.4); }
  return out;
}

let UTR = null;
export function buildHorse() {
  const g = geos(), std = o => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.02, ...o });
  const M = { coat: std({}), mane: std({ roughness: 0.8 }), lower: std({}), white: std({ color: '#f4f1ea' }), hoof: std({ color: '#2a2320', roughness: 0.4 }),
    eye: std({ color: '#0d0b0a', roughness: 0.1 }), saddle: utrMat('lader'), pad: utrMat('tyg'),
    bridle: std({ roughness: 0.5 }), wrap: std({ roughness: 0.9 }), metal: std({ color: '#c9ccd1', metalness: 0.8, roughness: 0.3 }) };
  // Pälsen målas på en liten bild, så att hästen kan få fläckar och mönster.
  const cvs = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let coatTex = null;
  if (cvs) { cvs.width = cvs.height = 128; coatTex = new THREE.CanvasTexture(cvs); coatTex.colorSpace = THREE.SRGBColorSpace; coatTex.wrapS = coatTex.wrapT = THREE.RepeatWrapping; M.coat.map = coatTex; }
  function paintCoat(l) {
    if (!cvs) return;
    const c = cvs.getContext('2d'), R = rng(7), base = colorOf('coat', l.coat);
    c.globalAlpha = 1; c.fillStyle = base; c.fillRect(0, 0, 128, 128);
    const blob = (x, y, rx, ry) => { for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { c.beginPath(); c.ellipse(x + ox, y + oy, rx, ry, R() * 3, 0, 7); c.fill(); } };
    if (l.pattern === 'skack') { c.fillStyle = l.coat === 'vit' ? '#5d3418' : '#f4f1ea'; for (let i = 0; i < 6; i++) blob(R() * 128, R() * 128, 14 + R() * 16, 10 + R() * 12); }
    else if (l.pattern === 'tigrerad') { c.fillStyle = l.coat === 'vit' || l.coat === 'skimmel' ? '#2a2320' : '#f4f1ea'; for (let i = 0; i < 70; i++) blob(R() * 128, R() * 128, 1.5 + R() * 3, 1.5 + R() * 3); }
    else if (l.pattern === 'apel') { c.globalAlpha = 0.3; c.fillStyle = '#ffffff'; for (let i = 0; i < 34; i++) blob(R() * 128, R() * 128, 6 + R() * 4, 6 + R() * 4); }
    coatTex.needsUpdate = true;
  }
  const add = (geo, mat, par, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m);
    if (mat === M.coat || mat === M.mane || mat === M.lower || mat === M.white || mat === M.hoof || mat === M.eye || mat === M.wrap) proc.push(m);
    backlit(m, 0.28);   // motljus ger en ljus kant kring man, svans och päls
   return m;
  };
  const proc = [];
  const grp = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const root = new THREE.Group(), tilt = grp(root), body = grp(tilt);
  // En mjuk skugga på marken under hästen, så att den står i världen även utan riktiga skuggor.
  const blob = new THREE.Mesh(blobGeo(), blobMat()); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.04; blob.scale.set(1.5, 2.7, 1); blob.renderOrder = 1; blob.visible = HORSE_OPT.blob; root.add(blob);
  const br = add(g.barrel, M.coat, body, 0, 1.32, -0.02, 1, 1, 1.1); br.rotation.x = Math.PI / 2;
  add(g.sphere, M.coat, body, 0, 1.3, 0.42, 0.313, 0.38, 0.323);
  add(g.sphere, M.coat, body, 0, 1.34, -0.48, 0.353, 0.39, 0.378);
  add(g.sphere, M.coat, body, 0, 1.58, 0.3, 0.1, 0.1, 0.21);
  const neck = grp(body, 0, 1.46, 0.56);
  add(g.neck, M.coat, neck, 0, 0, 0, 0.72, 1, 1);
  add(g.sphere, M.coat, neck, 0, 0.02, 0, 0.18, 0.24, 0.24);
  const maneG = grp(neck), maneBits = [];
  for (let i = 0; i < 8; i++) maneBits.push(add(g.box, M.mane, maneG));
  const head = grp(neck, 0, 0.8, 0);
  add(g.head, M.coat, head, 0, 0, 0, 0.78, 1, 1);
  add(g.sphere, M.coat, head, 0, 0.07, 0.03, 0.1, 0.13, 0.13);
  add(g.sphere, M.coat, head, 0, 0.52, 0, 0.07, 0.082, 0.082);
  const ears = [];
  for (const s of [-1, 1]) {
    add(g.sphere, M.eye, head, s * 0.088, 0.13, -0.035, 0.028);
    const e = add(g.ear, M.coat, head, s * 0.065, -0.04, -0.17); e.rotation.x = -1.87; ears.push(e);
  }
  add(g.box, M.mane, head, 0, 0.05, -0.13, 0.07, 0.15, 0.05);
  const star = add(g.sphere, M.white, head, 0, 0.11, -0.112, 0.035, 0.045, 0.012);
  const blaze = add(g.box, M.white, head, 0, 0.27, -0.097, 0.05, 0.42, 0.012); blaze.rotation.x = 0.096;
  const tail = grp(body, 0, 1.5, -0.83), t1 = add(g.tail1, M.mane, tail), tj2 = grp(tail, 0, 0.35, 0), tj3 = grp(tj2, 0, 0.4, 0);
  add(g.tail2, M.mane, tj2); add(g.tail3, M.mane, tj3); add(g.sphere, M.mane, tj3, 0, 0.42, 0, 0.07, 0.1, 0.07);
  const legs = [];
  for (const [sx, y, z, hind] of [[1, 1.1, 0.4, 0], [-1, 1.1, 0.4, 0], [1, 1.09, -0.5, 1], [-1, 1.09, -0.5, 1]]) {
    const up = grp(body, sx * (hind ? 0.19 : 0.17), y, z);
    add(g.upper, M.coat, up, 0, 0, 0, hind ? 1.15 : 1, 1, hind ? 1.5 : 1.1);
    const lo = grp(up, 0, -0.52, 0);
    add(g.lower, M.lower, lo); add(g.sphere, M.lower, lo, 0, -0.47, 0, 0.055);
    add(g.sphere, M.coat, lo, 0, 0, 0, 0.062);
    add(g.hoof, M.hoof, lo, 0, -0.53, 0.012);
    const wrap = add(g.wrap, M.wrap, lo);
    legs.push({ up, lo, hind, wrap });
  }
  // Utrustning
  const tack = grp(body);
  const UG = UTR || (UTR = utrGeos(bodyR));
  const saddle = grp(tack), padM = add(UG.pad, M.pad, tack), girth = add(UG.girth, M.saddle, tack), sadelM = add(UG.saddle, M.saddle, saddle);
  const stirDown = grp(saddle), stirUp = grp(saddle); const lederNer = add(UG.strapDown, M.saddle, stirDown), lederUpp = add(UG.strapUp, M.saddle, stirUp);
  // Utrustningen formas om efter den modell som hästen får.
  const sadla = u => { padM.geometry = u.pad; girth.geometry = u.girth; sadelM.geometry = u.saddle; lederNer.geometry = u.strapDown; lederUpp.geometry = u.strapUp; seat.position.y = 1.75 + u.sits - 1.744; seat.position.z = (u.sitsZ === undefined ? -0.05 : u.sitsZ); seat.userData.bredd = u.bredd || 1; rugStrap.geometry = u.rugStrap; tackeM.geometry = u.rug; };
  const bridle = grp(head);
  const nb = add(g.ring, M.bridle, bridle, 0, 0.36, 0, 0.074, 0.094, 0.094); nb.rotation.x = Math.PI / 2;
  const hp = add(g.ring, M.bridle, bridle, 0, 0.03, 0.01, 0.105, 0.135, 0.135); hp.rotation.x = Math.PI / 2;
  add(g.box, M.bridle, bridle, 0, 0.06, -0.125, 0.2, 0.022, 0.012);
  for (const s of [-1, 1]) add(g.box, M.bridle, bridle, s * 0.086, 0.2, 0.02, 0.012, 0.34, 0.022);
  M.rein = std({ roughness: 0.55, side: THREE.DoubleSide });
  const reins = [0, 1].map(() => { const q = new THREE.BufferGeometry(), idx = []; q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(11 * 6), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(11 * 6), 3)); for (let i = 0; i < 10; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } q.setIndex(idx); const m = add(q, M.rein, body); m.frustumCulled = false; return m; });
  reins.forEach(r => (r.castShadow = false));
  const seat = grp(body, 0, 1.75, -0.05);
  M.rug = utrMat('tyg');
  const rug = grp(body), rugStrap = add(UG.rugStrap, M.rug, rug), tackeM = add(UG.rug, M.rug, rug);

  const S = { ph: 0, gFrom: 0, gTo: 0, blend: 1, neckX: 0.82, headX: 1.05, t: Math.random() * 10, prev: [0, 0, 0, 0], dirt: 0 };
  const A = new Float32Array(11), B = new Float32Array(11), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), coatBase = new THREE.Color(), mud = new THREE.Color('#5a4630'), mudTint = new THREE.Color('#a08a6c'), dusty = new THREE.Color('#a3947c');
  // Modellen läggs på när den är inläst. De enkla formerna göms, men styr fortfarande takt och hållning.
  let rig = null, lookNow = null, tackNow = true;
  const emo = { kind: '', t: 1, dur: 1 };
  let grund = null, rasNu = '';
  const rasAv = l => (l && RASER[l.ras] ? l.ras : '');
  // Byter kropp när hästen får en annan ras.
  function byt(ras) { rasNu = ras; if (rig) { body.remove(rig.obj); rig.hovar.bort(); rig.mixer.stopAllAction(); rig.mesh.material.dispose(); if (rig.hair) rig.hair.material.dispose(); if (rig.ludd) rig.ludd.material.dispose(); rig.mesh.skeleton.dispose(); rig = null; lit = null; dirty.length = 0; } attach(rasModell(grund, ras)); }
  function attach(MD) {
    if (!MD || rig) return; if (!grund) { grund = MD; rasNu = rasAv(lookNow && lookNow.l); MD = rasModell(MD, rasNu); } const SK = MD.ras ? MD.ras.skala : 1;
    const obj = cloneSkinned(MD.scene); obj.position.set(0, 0, -0.08 * SK); body.add(obj);
    const bones = {}; let mesh = null; obj.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
    const ogon = []; mesh.material = horseMaterial(MD.detail, MD.nmap, MD.nsc, MD.pals); mesh.castShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0.3), 3.2); mesh.frustumCulled = true;   // hästar utanför bild ritas inte. Klotet är väl tilltaget, så att stegring och hopp ryms.
    const mixer = new THREE.AnimationMixer(obj), act = {};
    for (const k of ['idle', 'skritt', 'trav', 'galopp', 'run']) { act[k] = mixer.clipAction(MD.clips[k]); act[k].play(); act[k].setEffectiveWeight(k === 'idle' ? 1 : 0); }
    for (const m of proc) m.visible = false; bridle.visible = false;
    // Riktiga ögon: en blank glob som fångar ljuset, en liten ljuspunkt och en mörk ögonfransrad över. Och bettringar i metall vid mungiporna.
    const bitRings = [];
    if (MD.eyes) {
      for (const e of MD.eyes) { const eg = new THREE.Group(); eg.position.copy(e.p); eg.quaternion.copy(e.q); bones.head.add(eg); const r = Math.max(0.016, Math.min(0.03, e.r));
        if (e.real) { const b = new THREE.Mesh(eyeGeo(), eyeMat()); b.scale.setScalar(r); eg.add(b); const hl = new THREE.Mesh(g.sphere, EYE.spark); hl.scale.set(r * 0.1, r * 0.1, r * 0.04); hl.position.set(r * 0.3, r * 0.34, r * 0.89); eg.add(hl); b.userData.glans = hl; ogon.push(b); continue; }
        const ball = new THREE.Mesh(g.sphere, EYE.ball); ball.scale.set(r * 1.02, r * 0.92, r * 0.72); ball.position.z = -r * 0.12; const pup = new THREE.Mesh(g.sphere, EYE.pupil); pup.scale.set(r * 0.62, r * 0.34, r * 0.2); pup.position.z = r * 0.425; eg.add(pup); eg.add(ball);
        const hl = new THREE.Mesh(g.sphere, EYE.spark); hl.scale.setScalar(r * 0.12); hl.position.set(r * 0.24, r * 0.3, r * 0.52); eg.add(hl);
        const lash = new THREE.Mesh(EYE.lash, EYE.dark); lash.scale.setScalar(r); lash.position.z = r * 0.12; lash.rotation.x = -0.25; eg.add(lash); }
      for (const b of MD.bits) { const ring = new THREE.Mesh(EYE.ring, M.metal); ring.position.copy(b); bones.head.add(ring); ring.quaternion.copy(MD.eyes[0].q); bitRings.push(ring); }
    }
    // Man, lugg och svans är egna hårremsor på samma skelett.
    let hair = null; if (MD.eyes && MD.detail) { hair = new THREE.SkinnedMesh(new THREE.BufferGeometry(), hairMaterial(mesh.material.userData.U)); hair.position.copy(mesh.position); hair.quaternion.copy(mesh.quaternion); hair.scale.copy(mesh.scale); hair.bind(mesh.skeleton, mesh.bindMatrix); hair.customDepthMaterial = hairDepth(); hair.castShadow = hair.receiveShadow = true; hair.boundingSphere = mesh.boundingSphere; mesh.parent.add(hair); }
    let strap = null; if (hair) { strap = new THREE.SkinnedMesh(trans(MD), M.strap || (M.strap = utrMat('lader'))); sadla(grundUtr(MD)); strap.position.copy(mesh.position); strap.quaternion.copy(mesh.quaternion); strap.scale.copy(mesh.scale); strap.bind(mesh.skeleton, mesh.bindMatrix); strap.receiveShadow = true; strap.boundingSphere = mesh.boundingSphere; mesh.parent.add(strap); }
    if (mesh.userData.eye) mesh.material.userData.U.uEye.value.fromArray(mesh.userData.eye); rig = { ogon, eye: mesh.userData.eye || null, hair, strap, bitRings, MD, obj, bones, mesh, U: mesh.material.userData.U, mixer, act, w: { idle: 1, skritt: 0, trav: 0, galopp: 0, run: 0 } }; rig.hovar = buildHovar(root, body, tilt, rig, smuts);
    if (MD.pals && KVAL.namn === 'high') { const ld = rig.ludd = new THREE.SkinnedMesh(mesh.geometry, horseMaterial(MD.detail, MD.nmap, MD.nsc, MD.pals, rig.U)); ld.position.copy(mesh.position); ld.quaternion.copy(mesh.quaternion); ld.scale.copy(mesh.scale); ld.bind(mesh.skeleton, mesh.bindMatrix); ld.receiveShadow = true; ld.boundingSphere = mesh.boundingSphere; ld.visible = false; mesh.parent.add(ld); }
    if (lookNow) api.setLook(lookNow.l, lookNow.t, lookNow.h); if (S.care) { S.careRev = -1; api.setCare(S.care, S.careSeed); }
  }
  // Löv och strån som fastnar i man och svans. De sitter på skelettet och följer med håret. En i taget faller ur när man reder.
  let lit = null;
  function litter(m, t, seed) { if (!lit) { if (m < 0.12 && t < 0.12) return; lit = []; const R = rng(11 + Math.floor(seed * 97));
      const cols = ['#a8642a', '#c9a24a', '#8a8f3c', '#d8c07a'], leaf = new THREE.CircleGeometry(0.03, 5), straw = new THREE.BoxGeometry(0.006, 0.13, 0.006), P = rig.mesh.geometry.attributes.position, K = rig.mesh.geometry.attributes.part, si = rig.mesh.geometry.attributes.skinIndex, sw = rig.mesh.geometry.attributes.skinWeight, v = new THREE.Vector3();
      for (let k = 0; k < 11; k++) { const tail = k >= 6; let i = 0; for (let g2 = 0; g2 < 4000; g2++) { i = Math.floor(R() * P.count); const kk = K.getX(i); if (kk > 1.05 && kk < 1.4 && (P.getZ(i) < -0.6) === tail && Math.abs(P.getX(i)) > (tail ? 0.02 : 0.05)) break; }
        let b = 0; for (let q = 1; q < 4; q++) if (sw.getComponent(i, q) > sw.getComponent(i, b)) b = q; const bi = si.getComponent(i, b), bone = rig.mesh.skeleton.bones[bi]; if (!bone) continue;
        const me = new THREE.Mesh(R() < 0.55 ? leaf : straw, new THREE.MeshStandardMaterial({ color: cols[Math.floor(R() * 4)], roughness: 0.9, side: THREE.DoubleSide })); v.fromBufferAttribute(P, i); v.x += Math.sign(v.x) * 0.012; me.position.copy(v).applyMatrix4(rig.mesh.bindMatrix).applyMatrix4(rig.mesh.skeleton.boneInverses[bi]);
        me.rotation.set(R() * 3, Math.PI / 2 + (R() - 0.5), R() * 3); bone.add(me); lit.push({ me, tail, at: tail ? 0.14 + (k - 6) * 0.14 : 0.14 + k * 0.13 }); } }
    for (const q of lit) q.me.visible = (q.tail ? t : m) > q.at; }
  // Tillägg ovanpå animationen. Animationen skriver bara om ben vars värde ändrats, så varje ben som fått
  // ett tillägg återställs först nästa bildruta. Annars skulle tilläggen läggas på hög.
  const dirty = [], smuts = b => { if (!b.userData.dirty) { b.userData.dirty = true; (b.userData.pre || (b.userData.pre = new THREE.Quaternion())).copy(b.quaternion); dirty.push(b); } };
  const add2 = (name, q) => { const b = rig.bones[name], r = rig.MD.rest[name]; if (!b) return;
    smuts(b);
    b.quaternion.multiply(_hq.copy(r.Wi).multiply(q).multiply(r.W)); };
  const rx = (name, a) => { if (Math.abs(a) > 1e-4) add2(name, QXT.setFromAxisAngle(AX, a)); }, QXT = new THREE.Quaternion();
  const ryz = (name, y, z) => add2(name, QXT.setFromEuler(_he.set(0, y, z)));
  function poseModel(dt, st, g, sp, jt, ft, ht, reach, tailSw) {
    const R = rig, jm = jt >= 0;
    for (const b of dirty) { b.quaternion.copy(b.userData.pre); b.userData.dirty = false; } dirty.length = 0;
    // Animationerna: stå, skritt (används även i trav) och galopp, i takt med stegen.
    const want = { idle: 0, skritt: 0, trav: 0, galopp: 0, run: 0 }, wb = S.blend * S.blend * (3 - 2 * S.blend), key = gg => ['idle', 'skritt', 'trav', 'galopp'][gg];
    want[key(S.gFrom)] += 1 - wb; want[key(S.gTo)] += wb;
    if (jm) { want.idle = 0.25; want.skritt = want.trav = want.galopp = 0; want.run = 0.75; }
    for (const k in want) { R.w[k] = lerp(R.w[k], want[k], Math.min(1, dt * 10)); R.act[k].setEffectiveWeight(R.w[k]); }
    // Stå-animationen sänker huvudet för att beta. Det får bara fria hästar göra, inte en häst med ryttare.
    const graze = st.mode === 'graze';
    R.act.idle.time = graze ? S.t % R.MD.clips.idle.duration : 0.12 + 0.1 * lerp(Math.sin(S.t * 0.9), -1, st.sign ? st.sign.rest : 0);
    // Äter ur krubban: animationen hålls kvar där huvudet är nere. En lyft hov kräver att benen står stilla, annars skrapar hästen med den.
    S.eatK = clamp((S.eatK || 0) + (st.mode === 'hay' ? dt * 0.85 : -dt * 1.1), 0, 1); if (S.eatK > 0) { const e = S.eatK * S.eatK * (3 - 2 * S.eatK); R.act.idle.time = lerp(0.12, 1.95 + 0.13 * Math.sin(S.t * 1.3), e); }
    if (st.lift || S.bow || S.dance || S.grin) S.stillK = 1; else S.stillK = Math.max(0, (S.stillK || 0) - dt * 1.5); if (S.stillK > 0 && !graze) R.act.idle.time = lerp(R.act.idle.time, 0, S.stillK);
    for (const k of ['skritt', 'trav', 'galopp']) R.act[k].time = S.ph; R.act.run.time = (jm ? 0.12 : S.ph) * R.MD.clips.run.duration;
    R.mixer.update(0);
    // Hoppet: frambenen viks upp, bakbenen skjuter ifrån och sträcks sedan bakåt.
    if (S.rear > 0.01) { const pw = Math.sin(S.t * 9) * 0.25 * S.rear; rx('upper_armL', -0.9 * S.rear + pw); rx('upper_armR', -0.9 * S.rear - pw); rx('forefootL', 1.3 * S.rear - pw); rx('forefootR', 1.3 * S.rear + pw); for (const sd of ['L', 'R']) rx('thigh' + sd, 0.5 * S.rear); for (const nn of ['neck001', 'neck002']) rx(nn, 0.2 * S.rear); }
    // Bugningen: ett framben sträcks fram, det andra viks in under och hästen böjer på halsen. Bakbenen står kvar.
    if (S.bow > 0.01) { const e = S.bow; rx('upper_armL', -1.0 * e); rx('forefootL', 0.12 * e); rx('upper_armR', -0.35 * e); rx('forefootR', 1.75 * e); rx('f_toeR', 0.4 * e); for (const sd of ['L', 'R']) rx('thigh' + sd, -0.27 * e); for (const n of ['neck001', 'neck002', 'neck003']) rx(n, 0.2 * e); rx('head', 0.35 * e); }
    // Dansen: benen lyfts parvis över kors, som i trav på stället, och huvudet nickar i takt.
    if (S.dance > 0.01) { const e = S.dance, s = Math.sin(S.danceT * Math.PI); for (const [sd, k] of [['L', 1], ['R', -1]]) { const a = Math.max(0, s * k) * e, b = Math.max(0, -s * k) * e; rx('upper_arm' + sd, -0.75 * a); rx('forefoot' + sd, 1.35 * a); rx('f_toe' + sd, 0.4 * a); rx('thigh' + sd, -0.45 * b); rx('lower_leg' + sd, 0.75 * b); rx('hind_foot' + sd, 0.35 * b); }
      for (const n of ['neck001', 'neck002', 'neck003', 'neck004']) { rx(n, (-0.06 + 0.06 * Math.cos(S.danceT * Math.PI * 2)) * e); ryz(n, 0.07 * s * e, 0.03 * s * e); } tailSw += 0.7 * e; }
    // Flinet: huvudet rakt upp och överläppen vikt bakåt.
    if (S.grin > 0.01) { const e = S.grin; for (const n of ['neck001', 'neck002', 'neck003', 'neck004']) rx(n, -0.1 * e); rx('head', -0.55 * e); ryz('head', 0, 0.16 * Math.sin(S.t * 5) * e); }
    if (jm) for (const sd of ['L', 'R']) {
      rx('upper_arm' + sd, -ft * 0.75 - reach * 0.4); rx('forefoot' + sd, ft * 1.5);
      rx('thigh' + sd, ht * 0.45 - smooth(0, 0.2, jt) * smooth(0.45, 0.25, jt) * 0.45); rx('hind_foot' + sd, -ht * 0.9);
    }
    // Hals och huvud följer samma hållning som förut: beta, äta, bli klappad.
    const dn = graze ? 0 : (S.neckX - 0.82) * (1 - (S.eatK || 0)), dh = graze ? 0 : (S.headX - 1.05) * (1 - (S.eatK || 0)) + (S.eatK > 0.9 ? 0.06 * Math.sin(S.t * 11) : 0), steer = -(st.steer || 0) * 0.07;
    let earBack = 0, earFwd = 0, shake = 0, toss = 0, lift = Math.min(0.5, sp * 0.045); const sg = st.sign || NOSIGN;
    if (st.calm) { earBack += 0.22 * st.calm; }
    if (emo.t < 1) {
      emo.t += dt / emo.dur; const e = Math.sin(Math.PI * clamp(emo.t, 0, 1));
      if (emo.kind === 'proud') { earFwd = e; toss = -0.22 * e * Math.abs(Math.sin(emo.t * 9)); lift += 0.7 * e; }
      else if (emo.kind === 'happy') { earFwd = e; toss = 0.1 * e * Math.sin(emo.t * 16); tailSw += 0.25 * e; }
      else if (emo.kind === 'annoyed') { earBack = e; shake = 0.3 * e * Math.sin(emo.t * 22); tailSw += 0.9 * e; }
      else if (emo.kind === 'pinned') { earBack = e * 0.85; toss = -0.05 * e; tailSw += 0.5 * e; }   // ogillar något: lägger öronen bakåt, men utan att bli arg
      else if (emo.kind === 'alert') { earFwd = e; toss = -0.12 * e; }
    }
    toss += 0.34 * sg.rest - 0.16 * sg.worry - 0.12 * sg.lip - 0.3 * sg.yawn + 0.3 * sg.nudge * (1 + 0.35 * Math.sin(S.t * 9)); earBack += 0.18 * sg.rest + 0.35 * sg.yawn + 0.12 * sg.lip; if (sg.lip > 0.05) shake += 0.06 * sg.lip * Math.sin(S.t * 5.2);
    S.look = lerp(S.look || 0, graze ? 0 : clamp((st.look || 0) * (1 - 0.7 * sg.rest) + sg.look, -1.2, 1.2), Math.min(1, dt * 3));   // hästen vänder huvudet mot den den ser på
    for (const n of ['neck001', 'neck002', 'neck003', 'neck004']) { rx(n, (dn + toss) / 4); ryz(n, steer + S.look / 4, 0); }
    // Rasens hållning: halsen reses vid manken och nacken böjs. Bort när hästen betar eller äter.
    if (R.MD.ras) { const H = R.MD.ras.hallning, e = graze ? 0 : (1 - (S.eatK || 0)) * (1 - 0.45 * R.w.galopp) * (jm ? 0.4 : 1); rx('neck001', H[0] * 0.6 * e); rx('neck002', H[0] * 0.4 * e); rx('neck003', H[1] * 0.3 * e); rx('neck004', H[1] * 0.35 * e); rx('head', H[1] * 0.35 * e); }
    rx('head', dh - 0.2 * sg.lip - 0.22 * sg.yawn + 0.1 * sg.rest); if (shake) ryz('neck004', shake, shake * 0.5);
    const flick = Math.max(0, Math.sin(S.t * 1.3 + 2) - 0.9) * 5, flick2 = Math.max(0, Math.sin(S.t * 0.9) - 0.93) * 6;
    rx('earL', -1.05 * earBack + 0.3 * earFwd - flick * 0.35); rx('earR', -1.05 * earBack + 0.3 * earFwd - flick2 * 0.35);
    rx('tail001', lift * 0.8);
    // Oroliga öron pekar åt var sitt håll och byter. När hästen vilar faller de ut åt sidorna.
    if (sg.worry > 0.02) { const w = Math.sin(S.t * 1.9) > 0 ? 1 : -1; S.earW = lerp(S.earW || 0, w, Math.min(1, dt * 6)); rx('earL', sg.worry * (S.earW > 0 ? 0.3 : -0.85) * Math.abs(S.earW)); rx('earR', sg.worry * (S.earW > 0 ? -0.85 : 0.3) * Math.abs(S.earW)); }
    if (sg.rest > 0.02 || sg.lip > 0.02) { const a = 0.45 * Math.max(sg.rest, sg.lip); ryz('earL', 0, -a); ryz('earR', 0, a); }
    { const gr = S.grin || 0, lp = Math.max(sg.lip, gr); R.U.uLips.value.set(lp, lp * Math.sin(S.t * 6.5), Math.max(0, sg.rest - lp), Math.max(sg.yawn, 0.55 * gr)); }
    if (sg.rest > 0.01) { const sd = sg.leg === 2 ? 'L' : 'R', e = sg.rest; rx('thigh' + sd, HORSE_REST[0] * e); rx('lower_leg' + sd, HORSE_REST[1] * e); rx('hind_foot' + sd, HORSE_REST[2] * e); rx('r_toe' + sd, HORSE_REST[3] * e); }
    // Gräver: frambenet sträcks fram, drar bakåt längs marken och lyfts igen.
    if (sg.paw > 0.01) { const p = sg.pawA, e = sg.paw, sd = sg.side > 0 ? 'L' : 'R', up = Math.max(0, Math.sin(p * 6.283)), fw = p < 0.4 ? smooth(0, 0.4, p) : 1 - smooth(0.4, 0.95, p); rx('upper_arm' + sd, (-0.55 * fw - 0.1 * up) * e); rx('forefoot' + sd, (0.95 * up + 0.08) * e); rx('f_toe' + sd, 0.3 * up * e); }
    // Ett ben lyfts när hoven kratsas: framhoven viks bakåt under armbågen, bakhoven dras upp och bakåt. 0 = vänster fram, 1 = höger fram, 2 = vänster bak, 3 = höger bak.
    { const tl = st.lift ? st.lift.k : 0; S.liftK = lerp(S.liftK || 0, tl, Math.min(1, dt * 6)); if (st.lift) S.liftI = st.lift.i;
      if (S.liftK > 0.01) { const e = S.liftK, sd = S.liftI % 2 ? 'R' : 'L', LP = HORSE_LIFT; if (S.liftI < 2) for (const [n, a] of LP.f) rx(n + sd, a * e); else for (const [n, a] of LP.h) rx(n + sd, a * e); } }
    ['tail001', 'tail002', 'tail003', 'tail004'].forEach((n, i) => ryz(n, 0, Math.sin(S.t * 2.3 - i * 0.7) * tailSw * 0.55));
  }
  // Det som aldrig står still: blinkningar, andning, blicken, och håret som släpar efter kroppen. Räknas i några få tal per häst; grafikkortet gör resten.
  const liv = { bl: 2 + Math.random() * 4, b: [0, 0], puls: 0, an: Math.random() * 6, no: 0, bx: 0, by: 0, bt: 1, yaw: null, y: 0, vy: 0, h: [0, 0, 0, 0], v: [0, 0, 0, 0] };
  function leva(dt, st, sp) { const U = rig.U, L = liv; dt = Math.min(dt, 0.05); if (!rig.eye || dt <= 0) return;
    const sg = st.sign || NOSIGN, vila = Math.max(sg.rest, 0.55 * (st.calm || 0), 0.5 * (S.eatK || 0) * (Math.sin(S.t * 0.6) > 0.3 ? 1 : 0)), arg = emo.t < 1 && (emo.kind === 'annoyed' || emo.kind === 'pinned') ? 0.3 : 0, pigg = emo.t < 1 && (emo.kind === 'alert' || emo.kind === 'proud') ? 1 : 0;
    L.bl -= dt; if (L.bl < -0.3) L.bl = Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 5; const bt = L.bl < 0 ? -L.bl : 1, kn = bt < 0.08 ? bt / 0.08 : bt < 0.12 ? 1 : Math.max(0, 1 - (bt - 0.12) / 0.16);
    for (let i = 0; i < 2; i++) { const m = Math.max(kn, Math.min(0.62, 0.55 * vila + arg)) * (1 - 0.2 * pigg); L.b[i] += (m - L.b[i]) * (1 - Math.exp(-dt * (kn > 0 ? 45 : 7))); }
    L.puls += ((sp > 6 ? 1 : sp > 3 ? 0.45 : sp > 0.5 ? 0.15 : 0) - L.puls) * (1 - Math.exp(-dt * (sp > 3 ? 0.12 : 0.05))); L.an += dt * (1.25 + 5.5 * L.puls); const an = Math.sin(L.an);
    L.no += ((0.16 + 0.75 * L.puls + 0.5 * pigg + 0.3 * sg.lip) * (0.65 - 0.35 * an) - L.no) * (1 - Math.exp(-dt * 9)); U.uLiv.value.set(L.b[0], L.b[1], L.no, (0.5 + 0.5 * an) * (0.007 + 0.010 * L.puls));
    // Blicken hoppar lite då och då och följer med dit hästen tittar.
    L.bt -= dt; if (L.bt < 0) { L.bt = 0.7 + Math.random() * 2.6; L.gx = (Math.random() - 0.5) * 0.34; L.gy = (Math.random() - 0.5) * 0.14; } L.bx += (clamp((L.gx || 0) + 0.2 * (S.look || 0), -0.35, 0.35) - L.bx) * (1 - Math.exp(-dt * 24)); L.by += ((L.gy || 0) - L.by) * (1 - Math.exp(-dt * 24)); rig.ogon.forEach((o, i) => { o.rotation.set(L.by, L.bx, 0); o.userData.glans.visible = L.b[i] < 0.3; });
    // Man och svans: fjädrar som dras av svängar, av kroppens gung och av farten. 0 man åt sidan, 1 man upp, 2 svans åt sidan, 3 svans upp.
    const y = root.position.y + body.position.y, yaw = root.rotation.y, dy = L.yaw === null ? 0 : Math.atan2(Math.sin(yaw - L.yaw), Math.cos(yaw - L.yaw)) / dt, vy = L.yaw === null ? 0 : clamp((y - L.y) / dt, -6, 6), ay = clamp((vy - L.vy) / dt, -40, 40); L.yaw = yaw; L.y = y; L.vy += (vy - L.vy) * 0.6;
    const dra = clamp(dy * (0.6 + sp * 0.16), -3, 3) + 0.25 * sp * 0.1 * Math.sin(S.ph * 6.283), F = [dra * 0.5, clamp(-ay * 0.035, -0.7, 0.7) - vy * 0.10, dra * 0.8, clamp(-ay * 0.03, -0.7, 0.7) - vy * 0.14], w0 = [9, 11, 6.5, 8], z = [0.32, 0.3, 0.26, 0.28];
    const n = dt > 0.02 ? 3 : 1, h = dt / n; for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) { L.v[i] += (w0[i] * w0[i] * (F[i] - L.h[i]) - 2 * z[i] * w0[i] * L.v[i]) * h; L.h[i] = clamp(L.h[i] + L.v[i] * h, -1.6, 1.6); } { const m = U.uMus.value, k = 1 - Math.exp(-dt * 16), Lg = rig.hovar.legs, e = 0.25 + 0.75 * clamp(sp / 7, 0, 1); m.x += (Lg[0].last * e - m.x) * k; m.y += (Lg[1].last * e - m.y) * k; m.z += (Lg[2].last * e - m.z) * k; m.w += (Lg[3].last * e - m.w) * k; } U.uSv.value.set(L.h[0], L.h[1], L.h[2], L.h[3]); }
  const api = { root, body, seat, head,
    // För ryktläget: modellens nät och skelett, och ett sätt att fästa saker på en hov. Det som fästs anges i modellens egna mått, som om hästen stod still.
    get skin() { return rig ? rig.mesh : null; },
    // Rasens storlek mot grundhästen: hela hästen, benen och huvudets höjd. Kamerorna och händerna räknar med dem.
    get skala() { return rig && rig.MD.ras ? rig.MD.ras.skala : 1; }, get benK() { return rig && rig.MD.gang ? rig.MD.gang[1].k : 1; }, get huvudK() { return rig && rig.MD.huvudK ? rig.MD.huvudK : 1; },
    onHoofBone(i, obj) { if (!rig) return false; const b = rig.bones[(i < 2 ? 'f_hoof' : 'r_hoof') + (i % 2 ? 'R' : 'L')], k = rig.mesh.skeleton.bones.indexOf(b); if (k < 0) return false;
      const m = rig.mesh.skeleton.boneInverses[k].clone().multiply(rig.mesh.bindMatrix); obj.matrixAutoUpdate = false; obj.matrix.copy(m); b.add(obj); return true; }, onHoof: null, state: S,
    // Var hov nummer i är i världen just nu: 0 och 1 fram, 2 och 3 bak.
    hoofPos(i, out) { const b = rig && rig.bones[(i < 2 ? 'f_hoof' : 'r_hoof') + (i % 2 ? 'R' : 'L')]; if (!b) return null; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }, headPos(v) { return (rig && rig.bones.head ? rig.bones.head : head).getWorldPosition(v); },
    // Var mulen och ögonen är just nu, i världen. Används när kameran ska visa hästens ansikte.
    mouthPos(v) { if (rig && rig.MD.bits) { v.copy(rig.MD.bits[0]).add(rig.MD.bits[1]).multiplyScalar(0.5); return rig.bones.head.localToWorld(v); } v.set(0, 0.4, 0.04); return head.localToWorld(v); },
    eyePos(v) { if (rig && rig.MD.eyes) { v.copy(rig.MD.eyes[0].p).add(rig.MD.eyes[1].p).multiplyScalar(0.5); return rig.bones.head.localToWorld(v); } v.set(0, 0.13, -0.035); return head.localToWorld(v); },
    // Känslor som syns: 'proud' efter ett fint hopp, 'happy' vid omsorg, 'annoyed' vid rivning, 'alert' när något händer.
    emote(kind, dur = 1.5) { emo.kind = kind; emo.t = 0; emo.dur = dur; },
    shine(v) { if (rig) rig.U.uShine.value = v; },
    // Konster: 'stegra' reser hästen på bakbenen, 'snurra' vänder den ett helt varv, 'bock' bugar, 'dans' travar på stället och 'flin' visar tänderna.
    trick(kind) { S.trick = { kind, t: 0 }; }, untrick() { if (S.trick && S.trick.kind !== 'stegra' && S.trick.kind !== 'snurra') S.trick.t = Math.max(S.trick.t, 1 - 0.35 / TRICK[S.trick.kind]); }, spin() { const k = S.trick; return k && k.kind === 'snurra' ? Math.PI * 2 * (k.t * k.t * (3 - 2 * k.t)) : 0; },
    // withTack: true för full utrustning, false för ingen, eller en siffra med de delar som sitter på (TK i tackmesh.js).
    setLook(l, withTack = true, riderHands = true) { const tk = withTack === true ? TK.ALL : withTack || 0, has = b => (tk & b) !== 0;
      coatBase.set(colorOf('coat', l.coat)); paintCoat(l); M.coat.color.set(coatTex ? '#ffffff' : coatBase);
      M.mane.color.set(colorOf('mane', l.mane));
      if (l.legs === 'strumpor') M.lower.color.set('#f4f1ea'); else if (l.legs === 'morka') M.lower.color.set('#1b1715'); else M.lower.color.copy(coatBase);
      star.visible = l.blaze === 'stjarn'; blaze.visible = l.blaze === 'blas';
      const braid = l.maneStyle === 'flatad', deep = l.maneStyle === 'lang' ? 0.19 : braid ? 0.075 : 0.08;
      maneBits.forEach((m, i) => { const y = 0.05 + i * 0.1, r = 0.225 - (0.1 * y) / 0.82; m.scale.set(braid ? 0.075 : 0.05, braid ? 0.07 : 0.13, deep); m.position.set(0, y, -(r + deep / 2 - 0.03)); });
      rug.visible = has(TK.rug) && !riderHands && !!l.rug && l.rug !== 'inget';
      if (rug.visible) M.rug.color.set(colorOf('rug', l.rug));
      tail.scale.setScalar(l.maneStyle === 'lang' ? 1 : 0.86);
      if (rig) for (const br of rig.bitRings) br.visible = has(TK.bridle);
      tack.visible = !rug.visible; padM.visible = has(TK.pad); saddle.visible = has(TK.saddle); girth.visible = has(TK.girth); stirDown.visible = riderHands; stirUp.visible = !riderHands; bridle.visible = has(TK.bridle); reins.forEach(r => (r.visible = has(TK.bridle) && riderHands));
      M.saddle.color.set(colorOf('saddle', l.saddle)).lerp(dusty, (S.tackDust || 0) * 0.5); M.pad.color.set(colorOf('pad', l.pad)); M.bridle.color.set(colorOf('bridle', l.bridle)); M.rein.color.set(colorOf('bridle', l.bridle)).multiplyScalar(0.6);
      const w = l.wraps;
      legs.forEach(lg => (lg.wrap.visible = has(TK.wraps) && w !== 'inga'));
      if (w === 'match') M.wrap.color.set(colorOf('pad', l.pad)); else if (w !== 'inga') M.wrap.color.set(colorOf('wraps', w));
      lookNow = { l, t: withTack, h: riderHands }; tackNow = withTack; if (grund && rasAv(l) !== rasNu) { byt(rasAv(l)); return; }
      if (rig) {
        const U = rig.U, dark = l.coat === 'vit' || l.coat === 'skimmel';
        U.uCoat.value.copy(coatBase); U.uMane.value.set(colorOf('mane', l.mane)); if (rig.hair) { const st = l.maneStyle === 'lang' || l.maneStyle === 'flatad' ? l.maneStyle : 'kort'; rig.hair.geometry = haret(rig.MD, st); }
        U.uPat.value = l.pattern === 'apel' ? 1 : l.pattern === 'skack' ? 2 : l.pattern === 'tigrerad' ? 3 : l.pattern === 'galax' ? 4 : l.pattern === 'stjarnor' ? 5 : 0;
        U.uFx.value.set(l.mane === 'regnbage' ? 1 : 0, l.coat === 'guld' ? 1 : 0); rig.mesh.material.metalness = l.coat === 'guld' ? 0.55 : 0.02;
        U.uPatCol.value.set(l.pattern === 'skack' ? (l.coat === 'vit' ? '#5d3418' : '#f4f1ea') : dark ? '#2a2320' : '#f4f1ea');
        U.uLegs.value = l.legs === 'strumpor' ? 2 : l.legs === 'morka' ? 1 : 0; U.uBlaze.value = l.blaze === 'blas' ? 2 : l.blaze === 'stjarn' ? 1 : 0;
        const wc = new THREE.Color(w === 'match' ? colorOf('pad', l.pad) : w !== 'inga' ? colorOf('wraps', w) : '#ffffff'); U.uWrap.value.set(wc.r, wc.g, wc.b, has(TK.wraps) && w !== 'inga' ? 1 : 0);
        const bc = new THREE.Color(colorOf('bridle', l.bridle)); U.uBridle.value.set(bc.r, bc.g, bc.b, has(TK.bridle) && !rig.strap ? 1 : 0); if (rig.strap) { rig.strap.visible = has(TK.bridle); M.strap.color.copy(bc); }
        bridle.visible = false; for (const m of proc) m.visible = false;
        const ts = l.maneStyle === 'lang' ? 1 : 0.82; for (const n of ['tail003', 'tail004', 'tail005']) if (rig.bones[n]) rig.bones[n].scale.setScalar(ts);
      }
      api.setDirt(S.dirt);
    },
    // Sadlingen för hand: flyttar en del i sidled, höjdled och längdled medan man drar den på plats. b: 0 inget träns, 0,7 bett och nosgrimma, 1 hela.
    tackPose(o) { const p = (m, v) => (v ? m.position.set(v[0], v[1], v[2]) : m.position.set(0, 0, 0)); p(padM, o && o.pad); padM.scale.setScalar(1); if (o && o.ps) { padM.scale.set(1 + o.ps, 1 + o.ps * 0.3, 1); padM.position.y -= 1.5 * o.ps * 0.3; } p(saddle, o && o.saddle); p(rug, o && o.rug); girth.position.set(0, o && o.girth ? -0.075 * o.girth : 0, 0); rugStrap.visible = !(o && o.open); if (rig && o && o.b !== undefined) { if (rig.strap) rig.strap.visible = o.b > 0; else rig.U.uBridle.value.w = o.b; for (const br of rig.bitRings) br.visible = o.b > 0.5; } },
    get tackDust() { return S.tackDust || 0; }, set tackDust(v) { S.tackDust = v; },
    // Löddret när man tvättar för hand: en bild med blött och skum, ruta för ruta. k: hur mycket skum som har hunnit fram.
    lather(t, k) { if (rig) { rig.U.uWash.value = t || noCare(); rig.U.uWashK.value = t ? Math.max(0.002, k) : 0; } },
    soak(w, f) { if (rig) rig.U.uSoak.value.set(w, f); },
    // Den egna hästens skötsel, ruta för ruta (c från care.js). Bilden målas bara om när något har ändrats.
    setCare(c, seed = 0) { S.care = c; S.careSeed = seed; const T = S.careTex || (S.careTex = (() => { const t = new THREE.DataTexture(new Uint8Array(CW * 2 * CH * 4), CW * 2, CH); t.magFilter = t.minFilter = THREE.LinearFilter; return t; })());
      if (S.careRev !== c.rev || S.careFor !== c) { S.careRev = c.rev; S.careFor = c; paint(c, T.image.data); T.needsUpdate = true; }
      if (!rig) return; const U = rig.U; U.uCare.value = T; U.uSeed.value = seed; U.uWet.value = c.wet; U.uSweat.value.set(c.sweat || 0, c.sweatWet || 0); U.uTang.value.set(c.mane, c.tail); U.uHoof.value.set(c.hoof[0], c.hoof[1], c.hoof[2], c.hoof[3]); litter(c.mane, c.tail, seed); },
    setDirt(d, seed) { S.dirt = d; if (rig) { rig.U.uDirt.value = d; if (seed !== undefined) rig.U.uSeed.value = seed; } if (coatTex) M.coat.color.set('#ffffff').lerp(mudTint, clamp(d, 0, 1) * 0.55); else M.coat.color.copy(coatBase).lerp(mud, clamp(d, 0, 1) * 0.4); },
    // st: { speed, steer, jump (0..1 eller -1), mode: 'ride' | 'idle' | 'graze', react: {kind, t} | null, slope, mounted }
    update(dt, st) {
      if (rig) { HAIR_T.value = performance.now() / 1000; rig.U.uFlow.value += (clamp((st.speed || 0) / 9, 0, 1) - rig.U.uFlow.value) * Math.min(1, dt * 3); }
      S.t += dt;
      const sp = Math.abs(st.speed), g = sp < 0.15 ? 0 : sp < 2.9 ? 1 : sp < 6.3 ? 2 : 3;
      if (g !== S.gTo) { S.gFrom = S.gTo; S.gTo = g; S.blend = 0; }
      S.blend = Math.min(1, S.blend + dt / 0.35);
      const cur = S.gTo || S.gFrom || 1;
      S.ph = (S.ph + (sp / (rig && rig.MD.gang ? rig.MD.gang[cur].steg : STRIDE[cur])) * dt) % 1;
      gaitPose(S.gFrom, S.ph, A); gaitPose(S.gTo, S.ph, B);
      const w = S.blend * S.blend * (3 - 2 * S.blend);
      if (rig) { gung(S.gFrom, S.ph, GU); A[8] = GU[0]; A[9] = GU[1]; A[10] = 0; const r0 = GU[2]; gung(S.gTo, S.ph, GU); B[8] = GU[0]; B[9] = GU[1]; B[10] = 0; S.rull = lerp(r0, GU[2], w); if (rig.MD.gang) { const k = rig.MD.gang[1].k; A[8] *= k; B[8] *= k; } }
      for (let i = 0; i < 11; i++) B[i] = lerp(A[i], B[i], w);
      if (S.gTo && (api.onHoof || TRAMP.hov)) for (let i = 0; i < 4; i++) { const p = (S.ph + OFF[S.gTo][i]) % 1; if (p < S.prev[i] && st.jump < 0) { if (api.onHoof) api.onHoof(i, S.gTo); if (TRAMP.hov) TRAMP.hov(api, i, sp); } S.prev[i] = p; }
      const jt = st.jump, ft = jt >= 0 ? smooth(0, 0.22, jt) * smooth(0.78, 0.5, jt) : 0, ht = jt >= 0 ? smooth(0.28, 0.5, jt) * smooth(1, 0.8, jt) : 0;
      const reach = jt >= 0 ? smooth(0.6, 0.9, jt) : 0, jm = jt >= 0 ? 1 : 0;
      legs.forEach((lg, i) => {
        let u = B[i * 2], f = B[i * 2 + 1];
        if (jm) { u *= 0.15; f *= 0.15; }
        if (!lg.hind) { lg.up.rotation.x = u - f * 0.35 - ft * 1.0 - reach * 0.45; lg.lo.rotation.x = f + ft * 1.7; }
        else { lg.up.rotation.x = 0.3 + u * 0.9 + f * 0.15 + ht * 0.5 - (jm ? smooth(0, 0.2, jt) * smooth(0.45, 0.25, jt) * 0.5 : 0); lg.lo.rotation.x = -0.3 - f * 0.75 - ht * 1.2; }
      });
      const pitchJ = jm ? -0.42 * Math.cos(Math.PI * jt) * Math.pow(Math.sin(Math.PI * jt), 0.4) * (0.4 + 0.6 * clamp(sp / 4, 0, 1)) : 0;   // på stället lyfter hästen rakare
let rear = 0; S.bow = S.dance = S.grin = 0;
      if (S.trick) { const q = S.trick, D = TRICK[q.kind]; q.t += dt / D; const sec = q.t * D, env = q.t < 1 ? smooth(0, 0.35, sec) * smooth(D, D - 0.35, sec) : 0;
        if (q.kind === 'bock') S.bow = q.t < 1 ? smooth(0.5, 1.25, sec) * smooth(3.1, 2.2, sec) : 0; else if (q.kind === 'dans') { S.dance = env; S.danceT = sec * 1.9; } else if (q.kind === 'flin') S.grin = env; }
      if (S.trick) { if (S.trick.t >= 1) S.trick = null; else if (S.trick.kind === 'stegra') rear = Math.min(1, Math.sin(Math.PI * S.trick.t) * 1.6); }
      S.rear = rear; blob.visible = HORSE_OPT.blob && jt < 0;
      body.position.y = B[8] + Math.sin(rear * 0.72) * 0.55; body.position.z = -(1 - Math.cos(rear * 0.72)) * 0.55; body.rotation.x = B[9] + pitchJ - rear * 0.72;
      // Över en sten: fram lyfts först, sedan bak, och benen viks högre.
      if (st.kliv && (st.kliv.f || st.kliv.b)) { body.rotation.x -= st.kliv.lut; const l = st.kliv.lyft * clamp(sp / 2, 0, 1); if (l > 0.01) legs.forEach((lg, i) => { const f = l * (0.5 + 0.5 * Math.sin((S.ph + i * 0.25) * Math.PI * 2)); if (lg.hind) { lg.up.rotation.x += f * 0.22; lg.lo.rotation.x -= f * 0.55; } else { lg.up.rotation.x -= f * 0.5; lg.lo.rotation.x += f * 0.8; } }); }
      if (S.bow) { body.rotation.x += 0.27 * S.bow; body.position.z -= 0.1 * S.bow; body.position.y -= 0.16 * S.bow; }
      if (S.dance) { const s = Math.sin(S.danceT * Math.PI), h = Math.abs(Math.cos(S.danceT * Math.PI)); body.position.y += 0.05 * h * S.dance; body.rotation.x -= 0.05 * S.dance; body.rotation.z = 0.035 * s * S.dance; } else body.rotation.z = jm ? 0 : S.rull || 0;
      tilt.rotation.x = lerp(tilt.rotation.x, clamp(-(st.slope || 0), -0.35, 0.35), Math.min(1, dt * 6));
      tilt.rotation.z = lerp(tilt.rotation.z, clamp((st.steer || 0) * sp * 0.014, -0.16, 0.16) + (st.sign ? 0.045 * st.sign.lean * st.sign.side * -1 + 0.018 * st.sign.rest * (st.sign.leg === 2 ? -1 : 1) : 0), Math.min(1, dt * 5));
      // Hals och huvud
      let nx = 0.82 + B[10] + Math.sin(S.t * 0.7) * 0.02 - (g === 3 ? 0.08 : 0) + jm * 0.25 * Math.sin(Math.PI * jt), hx = 1.05, tailSw = 0.12 + sp * 0.02;
      if (st.mode === 'graze') { nx = 2.2 + Math.sin(S.t * 3) * 0.03; hx = 0.45; }
      const r = st.react;
      if (r) {
        const e = r.nb ? smooth(0, 0.16, r.t) * smooth(1, 0.86, r.t) : Math.sin(Math.PI * clamp(r.t, 0, 1));
        if (r.kind === 'pat') { nx -= e * (0.1 + 0.08 * Math.sin(S.t * 7)); hx += e * 0.15; }
        else if (r.kind === 'feed') { nx += e * (r.low || 0.5); hx -= e * 0.2 + (r.t > 0.3 ? e * 0.09 * Math.sin(S.t * 13) : 0); }
        else if (r.kind === 'brush' || r.kind === 'hoof') { nx += e * 0.28; tailSw += e * 0.35; }
        else if (r.kind === 'hay') { nx += e * 0.62; hx -= e * 0.1 + e * 0.07 * Math.sin(S.t * 12); }
        else if (r.kind === 'wash') { nx += e * 0.15 + Math.sin(S.t * 5) * 0.05 * e; tailSw += e * 0.5; }
      }
      const k = Math.min(1, dt * (st.mode === 'graze' ? 1.5 : 7));
      S.neckX = lerp(S.neckX, nx, k); S.headX = lerp(S.headX, hx, k);
      neck.rotation.x = S.neckX; neck.rotation.z = lerp(neck.rotation.z, -(st.steer || 0) * 0.22, Math.min(1, dt * 5));
      head.rotation.x = S.headX;
      const fl = Math.max(0, Math.sin(S.t * 1.3 + 2) - 0.92) * 6;
      ears[0].rotation.z = fl; ears[1].rotation.z = -Math.max(0, Math.sin(S.t * 0.9) - 0.94) * 7;
      tail.rotation.x = -2.9 + Math.min(0.32, sp * 0.03); tail.rotation.z = Math.sin(S.t * 2.1) * tailSw;
      tj2.rotation.z = Math.sin(S.t * 2.1 - 0.8) * tailSw; tj3.rotation.z = Math.sin(S.t * 2.1 - 1.6) * tailSw * 1.2;
      tj2.rotation.x = -0.12 - Math.min(0.3, sp * 0.03); tj3.rotation.x = -0.1;
      if (rig) { poseModel(dt, st, g, sp, jt, ft, ht, reach, tailSw); rig.hovar.update(dt, st, S, w); leva(dt, st, sp); if (rig.ludd) rig.ludd.visible = !!(MARK.ludd && MARK.ludd(root)); }
      if (reins[0].visible) {
        body.updateMatrixWorld(true);
        reins.forEach((rn, i) => {
          const s = i ? -1 : 1;
          if (rig) { v1.copy(rig.MD.bits[i]); rig.bones.head.localToWorld(v1); body.worldToLocal(v1); }
          else { v1.set(s * 0.07, 0.4, 0.04); head.localToWorld(v1); body.worldToLocal(v1); }
          v2.set(s * 0.1, seat.position.y + 0.11, seat.position.z + 0.27); if (api.hands && api.hands(i, v2)) body.worldToLocal(v2);
          // Tygeln är en rem i en mjuk båge utanför halsen, från bettet till handen.
          const P = rn.geometry.attributes.position, N = rn.geometry.attributes.normal, mx = s * Math.max(0.33 * (rig && rig.MD.ras ? rig.MD.ras.bred[0] * rig.MD.ras.skala : 1), Math.abs(v1.x + v2.x) / 2), my = (v1.y + v2.y) / 2 - 0.07, mz = (v1.z + v2.z) / 2 - 0.02;
          for (let q = 0; q <= 10; q++) { const t = q / 10, a = (1 - t) * (1 - t), b = 2 * t * (1 - t) * 1.0, c = t * t, x = a * v1.x + b * mx + c * v2.x, y = a * v1.y + b * my + c * v2.y, z = a * v1.z + b * mz + c * v2.z; for (const e of [0, 1]) { P.setXYZ(q * 2 + e, x, y + (e ? 0.008 : -0.008), z); N.setXYZ(q * 2 + e, s, 0, 0); } }
          P.needsUpdate = N.needsUpdate = true;
        });
      }
    } };
  loadHorseModel().then(attach);
  return api;
}

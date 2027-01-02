// Ryttaren: byggd av enkla former, med poser för ridning, gång och skötsel.
import * as THREE from 'three';
import { TRAMP } from './mark.js?v=1798900177';
import { lerp, clamp } from './util.js?v=1798900177';
import { colorOf } from './data.js?v=1798900177';
import { newPose, poseEmote, EMOTE } from './emotes.js?v=1798900177';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// ---------- Riktiga figurer (Quaternius Universal Base Characters, CC0) med kläder som spelet målar på ----------
// Kroppen delas in i hud, överdel, ridbyxor, stövlar och handskar utifrån var på kroppen en punkt sitter i viloläget.
const SCALE = 0.93, FEET = -0.9;
const REGION = `
uniform vec4 uReg; uniform vec2 uFit;
float regionOf(vec3 p){
  if (abs(p.x) > uReg.w) return 4.0;
  if (uFit.x > 0.5 && abs(p.x) > uFit.y && p.y > uReg.y) return 0.0;   // herrmodellen: pikétröja med kort ärm
  if (p.y > uReg.x + 0.05 || (p.y > uReg.x - 0.012 && length(p.xz - vec2(0.0, -0.03)) < 0.078) || (p.y > uReg.x + 0.012 && p.z > 0.035)) return 0.0;   // sista ledet är hakan
  if (p.y > uReg.y) return 1.0;
  if (p.y > uReg.z) return 2.0;
  return 3.0;
}`;
// Tygets veck, sömmar och dragkedja som en höjd i meter. Ljuset räknas ur hur höjden ändras, så att kläderna inte ser släta ut.
// uJ: armbågens x, knäts y och fotledens y i viloläget.
const CLOTH = `
uniform vec3 uJ;
float ridge(float a){ a = 0.5 + 0.5 * sin(a); return a * a * (1.6 - 0.6 * a); }
float line(float d, float w){ float f = fwidth(d) * 0.8; float k = w / max(w, f); w = max(w, f); return k * smoothstep(w, w * 0.3, abs(d)); }
float clothH(vec3 p, float rg){
  float ax = abs(p.x), s = sign(p.x), h = 0.0;
  if (rg > 0.5 && rg < 1.5) {
    float sh = uReg.x - 0.055, an = atan(p.z + 0.03, p.y - sh), arm = smoothstep(0.15, 0.2, ax);
    // Ärmen: täta veck i armbågen, glesare upp mot axeln och lite tyg som samlas vid handleden.
    float el = exp(-pow((ax - uJ.x) / 0.05, 2.0)), wr = exp(-pow((ax - uReg.w + 0.055) / 0.035, 2.0)), up = exp(-pow((ax - 0.2) / 0.07, 2.0));
    h += arm * (el * 0.0062 * ridge(ax * 98.0 + 2.2 * sin(an * 1.0 + 0.6) + 0.7 * sin(an * 3.0)) + wr * 0.003 * ridge(ax * 150.0 + 1.6 * sin(an * 2.0 + 1.0)) + 0.0022 * ridge(ax * 74.0 + an * 1.4 + 1.5 * sin(ax * 23.0)));
    h += up * 0.0045 * ridge((p.y - sh) * 92.0 + s * p.x * 66.0 + 0.8 * sin(p.z * 40.0));
    // Bålen: diagonala veck från armhålan och mjuka vågor ner mot midjan.
    float bo = 1.0 - arm, lo = smoothstep(uReg.y + 0.2, uReg.y + 0.03, p.y);
    h += bo * (lo * 0.0055 * ridge(p.y * 105.0 + 1.9 * sin(p.x * 17.0 + p.z * 9.0) + 1.1 * sin(p.x * 41.0 - p.z * 23.0)) + 0.0035 * smoothstep(0.03, 0.13, ax) * ridge(p.y * 48.0 + ax * 62.0 + 0.9 * sin(p.z * 30.0)));
    h -= 0.0005 * line(ax - 0.163, 0.003);                                                    // axelsöm
    h -= 0.0004 * line(p.y - (uReg.x - 0.115) - 0.012 * cos(p.x * 14.0), 0.0025) * bo;          // ok över bröst och rygg
    if (uFit.x < 0.5) { h -= 0.0022 * line(p.y - uReg.y - 0.03, 0.003); if (p.z > 0.0) h += 0.0022 * line(p.x, 0.007) - 0.0015 * line(ax - 0.0095, 0.002) + 0.0008 * line(p.x, 0.0035) * step(0.5, fract(p.y * 230.0)); h -= 0.0014 * line(ax - uReg.w + 0.03, 0.0025); if (p.y < uReg.y + 0.03 || ax > uReg.w - 0.03) h += 0.0009 * sin((ax > uReg.w - 0.03 ? an * 34.0 : atan(p.x, p.z) * 90.0)); }   // dragkedja och resår
  } else if (rg > 1.5 && rg < 2.5) {
    float an = atan(p.z, ax - 0.1), kn = exp(-pow((p.y - uJ.y - 0.01) / 0.055, 2.0)), gr = exp(-pow((p.y - uReg.y + 0.09) / 0.06, 2.0));
    h += kn * 0.0034 * ridge(p.y * 205.0 + 1.8 * sin(an + 0.7) + 0.6 * sin(an * 3.0)) + gr * 0.0042 * ridge((p.y - uReg.y) * 88.0 + ax * 74.0 + sin(an * 2.0)) + 0.0014 * ridge(p.y * 52.0 + an * 1.7);
    h -= 0.0015 * line(ax - (0.085 + 0.045 * smoothstep(uReg.z, uReg.y, p.y)), 0.0025) * step(abs(p.z), 0.05);
  } else if (rg > 2.5 && rg < 3.5) {
    float an = atan(p.z, ax - 0.11), kl = exp(-pow((p.y - uJ.z - 0.03) / 0.035, 2.0));
    h += kl * 0.0042 * ridge(p.y * 185.0 + 1.6 * sin(an * 1.0 + 1.3)) + 0.0008 * ridge(p.y * 60.0 + an * 2.0);
    h -= 0.0016 * line(p.z + 0.055 + 0.02 * smoothstep(0.1, 0.4, p.y), 0.0022) * step(0.05, p.y);
    h += 0.003 * smoothstep(0.03, 0.026, p.y) + 0.002 * smoothstep(uReg.z - 0.026, uReg.z - 0.022, p.y);
  } else if (rg > 3.5) h -= 0.0012 * line(ax - uReg.w - 0.03, 0.002) + 0.0009 * line(ax - uReg.w - 0.075, 0.002);
  return h;
}`;
function bodyMaterial(skinTex, reg, tube, fit, jo) {
  const m = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.8 });
  const U = { uReg: { value: reg }, uTube: { value: tube }, uFit: { value: fit || new THREE.Vector2(0, 9) }, uSkin: { value: new THREE.Color(1, 1, 1) }, uTop: { value: new THREE.Color() }, uPants: { value: new THREE.Color() }, uBoots: { value: new THREE.Color() }, uGlove: { value: new THREE.Color('#2a2422') }, uJ: { value: jo || new THREE.Vector3(0.42, 0.5, 0.09) } };
  m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uTube;' + REGION)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        // Överdelen formas till en ledig tröja: bålen läggs på en mjuk oval i stället för att följa kroppen.
        float rg = regionOf(position);
        float tw = rg > 0.5 && rg < 1.5 ? (1.0 - smoothstep(uTube.z, uTube.z + 0.1, position.y)) * (1.0 - smoothstep(0.15, 0.21, abs(position.x))) : 0.0;
        vec2 td = normalize(position.xz - vec2(0.0, -0.008) + vec2(0.0, 1e-5));
        // Damens tröja smalnar av mot midjan. Herrens tröja hänger rakt.
        vec2 tr2 = uTube.xy * (uFit.x > 0.5 ? 1.0 : mix(0.8, 1.0, smoothstep(uReg.y - 0.02, uReg.y + 0.24, position.y)));
        vec2 tn = vec2(td.x / (tr2.x * tr2.x), td.y / (tr2.y * tr2.y));
        objectNormal = normalize(mix(objectNormal, normalize(vec3(tn.x, -0.12, tn.y)), tw));
        // Stövelns tå: tårna läggs på en rundad kant så foten blir en stövel.
        float fw = smoothstep(0.045, 0.07, position.z) * (1.0 - smoothstep(0.075, 0.1, position.y));
        vec2 fc = vec2(sign(position.x) * 0.113, 0.045), fn = normalize(position.xz - fc + vec2(1e-5, 0.0));
        objectNormal = normalize(mix(objectNormal, normalize(vec3(fn.x, 0.9, fn.y)), fw));`)
      .replace('#include <begin_vertex>', `vec3 transformed = position + normal * (rg < 0.5 ? 0.0 : rg < 1.5 ? (uFit.x > 0.5 ? 0.011 : 0.013 + 0.007 * smoothstep(0.2, 0.3, abs(position.x)) * smoothstep(uReg.w, uReg.w - 0.06, abs(position.x))) * (1.0 - tw) : rg < 2.5 ? (uFit.x > 0.5 ? 0.011 : 0.004) : rg < 3.5 ? 0.012 : 0.004);   // herrmodellen har rakare, ledigare byxor
        transformed.xz = mix(transformed.xz, vec2(0.0, -0.008) + td / sqrt(dot(td * td, 1.0 / (tr2 * tr2))), tw);
        if (fw > 0.0) {
          vec2 fd = position.xz - fc + vec2(1e-5, 0.0);
          float fr = 1.0 / sqrt(fn.x * fn.x / (0.052 * 0.052) + fn.y * fn.y / (0.108 * 0.108));
          transformed.xz = mix(transformed.xz, fc + fn * fr, fw * (1.0 - smoothstep(0.035, 0.06, position.y)));
          transformed.y = mix(transformed.y, clamp(transformed.y, 0.0, 0.05 + 0.03 * smoothstep(0.15, 0.05, position.z)), fw);
        }
        vRest = position;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uSkin, uTop, uPants, uBoots, uGlove;' + REGION + CLOTH)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float rg = regionOf(vRest), clH = 0.0;
        vec3 cl = rg < 0.5 ? diffuseColor.rgb * uSkin : rg < 1.5 ? uTop : rg < 2.5 ? uPants : rg < 3.5 ? uBoots : uGlove;
        if (rg > 0.5 && rg < 1.5) {
          if (uFit.x < 0.5 && (vRest.y < uReg.y + 0.03 || abs(vRest.x) > uReg.w - 0.03)) cl *= 0.8;          // mudd i midja och ärmslut
          if (uFit.x > 0.5) { if (abs(vRest.x) > uFit.y - 0.022) cl *= 0.8;                   // ärmkant
            if (vRest.z > 0.0 && abs(vRest.x) < 0.012 && vRest.y > uReg.x - 0.16) cl *= 0.72;      // knappslå
            if (vRest.y < uReg.y + 0.012) cl *= 0.9; }
          if (vRest.y > uReg.x - 0.03 && length(vRest.xz - vec2(0.0, -0.03)) < 0.098) cl *= 0.8;   // krage
        }
        if (rg > 1.5 && rg < 2.5) {
          // Ridbyxor: skärp med spänne (när tröjan inte hänger över), sidosöm och förstärkt knä på insidan.
          if (uFit.x < 0.5 && vRest.y > uReg.y - 0.04 && vRest.y < uReg.y - 0.006) { cl = vec3(0.16, 0.1, 0.06); if (vRest.z > 0.0 && abs(vRest.x) < 0.017) cl = vec3(0.78, 0.62, 0.25); }
          else { float seam = smoothstep(0.004, 0.0, abs(abs(vRest.x) - (0.085 + 0.045 * smoothstep(uReg.z, uReg.y, vRest.y))) - 0.0) * step(abs(vRest.z), 0.03); cl *= 1.0 - 0.14 * seam;
            float knee = uReg.z + (uReg.y - uReg.z) * 0.36; if (abs(vRest.y - knee) < 0.07 && abs(vRest.x) < 0.1) cl *= 0.9; }
        }
        if (rg > 3.5 && abs(vRest.x) < uReg.w + 0.02) cl *= 0.7;                                // handskens kant
        if (rg > 2.5 && rg < 3.5 && (vRest.y < 0.028 || vRest.y > uReg.z - 0.018)) cl *= 0.55; // sula och stövelkant
        if (rg > 0.5) {
          cl = min(cl, vec3(0.66, 0.655, 0.64));   // rent vitt tyg finns inte, och ljusare än så syns inga veck
          float wx = rg < 1.5 ? 1.0 : 0.0; vec3 q = vRest * (rg < 1.5 ? 1500.0 : 2100.0); float wv = sin(q.x) * sin(q.y) * sin(q.z + q.x * 0.5), nk = smoothstep(1.6, 0.5, length(vViewPosition));
          if (rg < 2.5) cl *= 1.0 + 0.09 * wv * nk;
          if (uFit.x < 0.5 && rg < 1.5 && vRest.z > 0.0) { if (abs(vRest.x) < 0.0042 && vRest.y < uReg.x) cl = vec3(0.5, 0.51, 0.53); vec2 lg = vec2(vRest.x - 0.068, vRest.y - uReg.x + 0.165); float lr = length(lg * vec2(1.12, 1.0)); if (abs(lr - 0.0125) < 0.0034 && lg.y > -0.0085) cl = dot(cl, vec3(0.33)) > 0.35 ? vec3(0.12, 0.16, 0.3) : vec3(0.82, 0.7, 0.42); }   // dragkedja och en broderad hästsko
          if (rg > 1.5 && rg < 2.5) { float inn = smoothstep(0.1, 0.08, abs(vRest.x)) * smoothstep(0.03, 0.0, vRest.z - 0.02); cl *= 1.0 - 0.16 * inn; }   // skinnförstärkning på insidan
          if (rg < 1.5) cl *= 1.0 - 0.3 * max(line(abs(vRest.x) - 0.163, 0.0022), line(vRest.y - (uReg.x - 0.115) - 0.012 * cos(vRest.x * 14.0), 0.002) * step(abs(vRest.x), 0.163));
          clH = clothH(vRest, rg); cl *= 0.8 + 0.2 * smoothstep(-0.001, 0.0045, clH);
        } else { float fz = smoothstep(0.05, 0.1, vRest.z) * step(uReg.x + 0.05, vRest.y); cl *= mix(vec3(1.0), vec3(1.04, 0.985, 0.96), fz); }
        diffuseColor.rgb = cl;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (rg > 0.5) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec2 dh = vec2(dFdx(clH), dFdy(clH)); dh *= smoothstep(9.0, 3.0, length(vViewPosition)) * step(fwidth(clH), 0.006); normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float rim = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0); if (rg > 0.5 && rg < 2.5) totalEmissiveRadiance += diffuseColor.rgb * rim * 0.12; if (rg < 0.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.05, 0.03) * (0.35 + rim); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (rg > 2.5 && rg < 3.5) roughnessFactor = 0.38;');
  };
  return m;
}
const DRIVEN = ['spine_01', 'Head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r'];
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
let modelsP = null;
export function loadRiderModels() {
  if (modelsP) return modelsP;
  modelsP = (async () => {
    const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
    const tex = async u => { const t = await tl.loadAsync(u); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t; };
    const [f, m, hl, hb, hs, sf, sm, eye] = await Promise.all([gl.loadAsync('assets/rider_f.gltf'), gl.loadAsync('assets/rider_m.gltf'),
      gl.loadAsync('assets/hair_long.gltf'), gl.loadAsync('assets/hair_buns.gltf'), gl.loadAsync('assets/hair_short.gltf'),
      tex('assets/rider_f_skin.jpg'), tex('assets/rider_m_skin.jpg'), tex('assets/rider_eye.png')]);
    const body = (g, skin, avg, ta, tb, male) => {
      const sc = g.scene; sc.updateMatrixWorld(true);
      const pos = n => sc.getObjectByName(n).getWorldPosition(new THREE.Vector3());
      const rest = {};
      sc.traverse(o => { if (o.isBone) rest[o.name] = { q: o.quaternion.clone(), W: o.getWorldQuaternion(new THREE.Quaternion()) }; });
      for (const k in rest) rest[k].Wi = rest[k].W.clone().invert();
      // Damen har ledig tröja med lång ärm och höga stövlar. Herren har rak pikétröja som går ner över höften,
      // kort ärm, bredare axlar som får synas, ledigare byxor och korta ridskor.
      const tube = new THREE.Vector3(ta, tb, pos('neck_01').y - (male ? 0.215 : 0.165));
      const reg = new THREE.Vector4(pos('neck_01').y + 0.012, pos('pelvis').y + (male ? -0.045 : 0.012), male ? pos('foot_l').y + 0.11 : pos('calf_l').y - 0.055, pos('hand_l').x - 0.012);
      const elbow = sc.getObjectByName('lowerarm_l'), fit = new THREE.Vector2(male ? 1 : 0, male ? (elbow ? elbow.getWorldPosition(new THREE.Vector3()).x - 0.035 : pos('hand_l').x * 0.55) : 9);
      // Måtten som emotes räknar med, från höften och i spelets storlek.
      const at = n => pos(n).multiplyScalar(SCALE).add(new THREE.Vector3(0, FEET, 0)), len = (a, b) => at(a).distanceTo(at(b)), dim = { sh: at('upperarm_l').toArray(), ua: len('upperarm_l', 'lowerarm_l'), la: len('lowerarm_l', 'hand_l') + 0.07, hip: at('thigh_l').toArray(), th: len('thigh_l', 'calf_l'), ca: len('calf_l', 'foot_l'), an: at('foot_l').toArray(), seat: 0.8 };
      return { dim, scene: sc, rest, reg, tube, fit, jo: new THREE.Vector3(elbow ? elbow.getWorldPosition(new THREE.Vector3()).x : 0.42, pos('calf_l').y, pos('foot_l').y), skin, avg: new THREE.Color(avg), head: pos('Head'), headInv: sc.getObjectByName('Head').matrixWorld.clone().invert(),
        handInv: { 1: sc.getObjectByName('hand_l').matrixWorld.clone().invert(), '-1': sc.getObjectByName('hand_r').matrixWorld.clone().invert() }, handPos: pos('hand_l') };
    };
    const hair = (g, home) => { let geo = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !geo) { geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeVertexNormals(); } }); return { geo, home }; };
    const B = { tjej: body(f, sf, 'rgb(171,123,84)', 0.17, 0.126), kille: body(m, sm, 'rgb(164,116,81)', 0.212, 0.155, true) };
    return { B, eye, hair: { svans: hair(hl, B.tjej.head), flata: hair(hb, B.tjej.head), kort: hair(hs, B.kille.head) } };
  })().catch(e => { console.warn('Figurmodellerna kunde inte läsas in, de enkla figurerna används.', e && e.message); return null; });
  return modelsP;
}
const QZ = a => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
const DOWN = { 1: QZ(-1.42), '-1': QZ(1.42) }, UP = { 1: QZ(1.42), '-1': QZ(-1.42) };
const _q = new THREE.Quaternion(), _d = new THREE.Quaternion(), AXZ = new THREE.Vector3(0, 0, 1), AXY = new THREE.Vector3(0, 1, 0), AXX = new THREE.Vector3(1, 0, 0);

let G = null;
function geos() {
  if (G) return G;
  const cyl = (rt, rb, h, seg = 8) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, -h / 2, 0); return g; };
  G = { torso: new THREE.CapsuleGeometry(0.15, 0.2, 4, 10), sphere: new THREE.SphereGeometry(1, 14, 10), box: new THREE.BoxGeometry(1, 1, 1),
    helmet: new THREE.SphereGeometry(0.122, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    uarm: cyl(0.046, 0.04, 0.28), larm: cyl(0.04, 0.034, 0.26), thigh: cyl(0.078, 0.06, 0.42), shin: cyl(0.056, 0.046, 0.4), tail: cyl(0.035, 0.02, 0.26) };
  return G;
}
let VG = null;
function visorGeo() { if (VG) return VG; const p = [], ix = [], N = 18; for (let i = 0; i <= N; i++) { const a = -1.05 + 2.1 * i / N, s = Math.sin(a), c = Math.cos(a), k = Math.pow(Math.max(0, Math.cos(a * 1.42)), 0.7); for (const [q, y] of [[0, 0.004], [1, -0.004], [1, -0.009], [0, -0.004]]) p.push(s * (0.111 + 0.014 * k * q), y - 0.012 * q * s * s, c * (0.133 + 0.052 * k * q)); if (i) { const b = i * 4; for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; ix.push(b - 4 + j, b + m, b + j, b - 4 + j, b - 4 + m, b + m); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const n = g.toNonIndexed(); n.computeVertexNormals(); return VG = n; }
// Sakerna som hör till några av våra emotes: en blomma, en käpphäst och tre morötter. Byggs första gången de behövs.
let PG = null;
function emoteProps() {
  const m = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o }), part = (par, geo, mt, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
  if (!PG) { const ball = new THREE.SphereGeometry(1, 14, 10), head = new THREE.Shape(); head.moveTo(-0.075, 0); head.bezierCurveTo(-0.1, 0.12, -0.1, 0.24, -0.02, 0.31); head.lineTo(-0.012, 0.38); head.lineTo(0.03, 0.318); head.bezierCurveTo(0.1, 0.28, 0.17, 0.2, 0.215, 0.145); head.bezierCurveTo(0.235, 0.1, 0.2, 0.06, 0.155, 0.075); head.bezierCurveTo(0.11, 0.1, 0.085, 0.11, 0.07, 0.1); head.bezierCurveTo(0.06, 0.06, 0.07, 0.03, 0.075, 0);
    const hg = new THREE.ExtrudeGeometry(head, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments: 4, curveSegments: 10 }); hg.translate(0, 0, -0.025); hg.rotateY(-Math.PI / 2);
    PG = { ball, hg, stick: new THREE.CylinderGeometry(0.014, 0.014, 1, 8), cone: new THREE.ConeGeometry(0.03, 0.2, 9), leaf: new THREE.ConeGeometry(0.035, 0.09, 6), band: new THREE.TorusGeometry(1, 0.09, 6, 20),
      M: { coat: m('#a5622f'), mane: m('#f0dfb8', { roughness: 0.95 }), wood: m('#c99a5b'), red: m('#c93a2e'), dark: m('#1b1715', { roughness: 0.3 }), orange: m('#f0812a'), green: m('#4f9a3a'), stem: m('#4f8a3a'), petal: m('#fbfaf4'), mid: m('#f3b62e') } }; }
  const M = PG.M, kapp = new THREE.Group(), inner = new THREE.Group(); inner.rotation.x = 0.62; inner.position.set(0, 0.2, 0.3); kapp.add(inner);   // käppen går mellan benen, med huvudet framför händerna
  part(inner, PG.stick, M.wood, 0, -0.42, 0, 0, 0, 0, 1, 1.1, 1); const hd = new THREE.Group(); hd.position.set(0, 0.1, 0.01); hd.rotation.x = -0.45; inner.add(hd); part(hd, PG.hg, M.coat, 0, 0, 0);
  for (let i = 0; i < 7; i++) part(hd, PG.ball, M.mane, 0, 0.03 + i * 0.045, -0.088 - 0.012 * Math.sin(i / 6 * Math.PI) + (i > 4 ? (i - 4) * 0.022 : 0), 0.5, 0, 0, 0.026, 0.038, 0.04); part(hd, PG.ball, M.mane, 0, 0.335, 0.03, 0.9, 0, 0, 0.022, 0.05, 0.022);
  for (const s of [1, -1]) { part(hd, PG.ball, M.dark, s * 0.05, 0.235, 0.05, 0, 0, 0, 0.014); part(hd, PG.ball, M.dark, s * 0.04, 0.125, 0.2, 0, 0, 0, 0.008); }
  part(hd, PG.band, M.red, 0, 0.145, 0.145, 0.85, 0, 0, 0.056, 0.062, 0.1); part(hd, PG.band, M.red, 0, 0.27, 0.01, 1.15, 0, 0, 0.056, 0.1, 0.1); part(inner, PG.band, M.red, 0, 0.1, 0.005, Math.PI / 2, 0, 0, 0.05, 0.06, 0.12);
  const morot = [0, 1, 2].map(() => { const g = new THREE.Group(); part(g, PG.cone, M.orange, 0, -0.03, 0, Math.PI); part(g, PG.leaf, M.green, 0, 0.11, 0, Math.PI); g.visible = false; return g; });
  const blomma = new THREE.Group(); blomma.rotation.x = Math.PI / 2; part(blomma, PG.stick, M.stem, 0, 0.06, 0, 0, 0, 0, 0.3, 0.3, 0.3); const fl = new THREE.Group(); fl.position.y = 0.22; fl.rotation.x = -0.9; blomma.add(fl); part(fl, PG.ball, M.mid, 0, 0.008, 0, 0, 0, 0, 0.02, 0.012, 0.02);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(fl, PG.ball, M.petal, Math.sin(a) * 0.042, 0, Math.cos(a) * 0.042, 0, a, 0, 0.012, 0.005, 0.027); } part(blomma, PG.ball, M.stem, 0.02, 0.05, 0, 0, 0, -0.7, 0.03, 0.005, 0.012);
  kapp.visible = blomma.visible = false; return { kapp, morot, blomma };
}
export const HIP = 0.9; // höfternas höjd över marken när ryttaren står

export function buildRider() {
  const g = geos(), mat = o => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const M = { skin: mat({}), top: mat({}), pants: mat({}), boots: mat({ roughness: 0.4 }), helmet: mat({ roughness: 0.35 }), hair: mat({ roughness: 0.9 }), glove: mat({ color: '#2a2422' }) };
  const add = (geo, m, par, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); proc.push(o); return o; };
  const grp = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const proc = [];
  const root = new THREE.Group(), stage = new THREE.Group(), torso = grp(root); root.add(stage);   // stage: saker som hör till en emote och följer kroppen
  add(g.box, M.pants, root, 0, 0, 0, 0.3, 0.16, 0.2);
  add(g.torso, M.top, torso, 0, 0.27, 0, 1.12, 1, 0.9);
  add(g.sphere, M.skin, torso, 0, 0.52, 0, 0.05, 0.06, 0.05);
  const headG = grp(torso, 0, 0.63, 0);
  add(g.sphere, M.skin, headG, 0, 0, 0, 0.105);
  add(g.sphere, M.hair, headG, 0, -0.015, -0.02, 0.108, 0.1, 0.108);
  add(g.helmet, M.helmet, headG, 0, 0.012, 0);
  add(g.box, M.helmet, headG, 0, 0.03, 0.115, 0.17, 0.014, 0.08);
  const pony = add(g.tail, M.hair, headG, 0, -0.05, -0.1); pony.rotation.x = -0.5;
  const braid = add(g.tail, M.hair, headG, 0, -0.06, -0.09, 0.8, 1.7, 0.8); braid.rotation.x = -0.2;
  const arms = [], legs = [];
  let items = null, handG = null;
  for (const s of [1, -1]) {
    const ua = grp(torso, s * 0.2, 0.44, 0); add(g.uarm, M.top, ua);
    const la = grp(ua, 0, -0.28, 0); add(g.larm, M.top, la); add(g.sphere, M.glove, la, 0, -0.28, 0, 0.042);
    arms.push({ ua, la, s });
    if (s === 1) {
      // Det ryttaren håller i handen: en morot eller en borste.
      const hand = grp(la, 0, -0.3, 0.02); handG = hand;
      const car = new THREE.Group(); car.rotation.x = -1.2; hand.add(car);
      const cc = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.24, 8), mat({ color: '#f0812a' })); cc.rotation.x = Math.PI; cc.position.y = 0.12; car.add(cc);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 6), mat({ color: '#4f9a3a' })); top.position.y = -0.04; car.add(top);
      const br = new THREE.Group(); hand.add(br);
      const bb = new THREE.Mesh(g.box, mat({ color: '#8a5a30' })); bb.scale.set(0.09, 0.035, 0.17); br.add(bb);
      const bs = new THREE.Mesh(g.box, mat({ color: '#f1e3b8' })); bs.scale.set(0.085, 0.05, 0.16); bs.position.y = -0.04; br.add(bs);
      const st = new THREE.Mesh(g.box, mat({ color: '#c93a2e' })); st.scale.set(0.1, 0.012, 0.05); st.position.y = 0.025; br.add(st);
      car.visible = br.visible = false; items = { car, br };
    }
    const th = grp(root, s * 0.09, -0.04, 0); add(g.thigh, M.pants, th);
    const sh = grp(th, 0, -0.42, 0); add(g.shin, M.boots, sh); add(g.box, M.boots, sh, 0, -0.42, 0.05, 0.09, 0.075, 0.22);
    legs.push({ th, sh, s });
  }
  let ph = 0, stegN = 0, lykK = 0, holdL = false;
  const emo = { kind: '', t: 0, w: 0, m: false, on: false, P: newPose() };
  // Den riktiga figuren: läggs på när modellerna är inlästa. De enkla lederna ovan styr fortfarande rörelserna.
  let look = null, rig = null, MD = null;
  const hairMat = mat({ roughness: 0.9, side: THREE.DoubleSide }), browMat = mat({ roughness: 0.9 }), helmMat = mat({ roughness: 0.3 });
  function attach() {
    if (!MD || !look) return;
    const kind = look.body === 'kille' ? 'kille' : 'tjej';
    if (!rig || rig.kind !== kind) {
      if (rig) root.remove(rig.obj);
      const b = MD.B[kind], obj = cloneSkinned(b.scene); obj.scale.setScalar(SCALE); obj.position.y = FEET; root.add(obj);
      const bones = {}; obj.traverse(o => { if (o.isBone) bones[o.name] = o; });
      const bm = bodyMaterial(b.skin, b.reg, b.tube, b.fit, b.jo), eyeMat = new THREE.MeshStandardMaterial({ map: MD.eye, roughness: 0.4 });
      let big = 0, bodyMesh = null; obj.traverse(o => { if (o.isSkinnedMesh) { o.castShadow = true; const n = o.geometry.attributes.position.count; if (n > big) { big = n; bodyMesh = o; } } });
      obj.traverse(o => { if (o.isSkinnedMesh) o.material = o === bodyMesh ? bm : o.geometry.attributes.position.count === 556 ? eyeMat : browMat; });
      // Ryttare utanför bild ritas inte. Klotet räcker för alla ställningar: tre meter runt midjan.
      root.updateWorldMatrix(true, false); obj.updateMatrixWorld(true); const inv = new THREE.Matrix4(); obj.traverse(o => { if (o.isSkinnedMesh) o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3).applyMatrix4(inv.copy(o.matrixWorld).invert().multiply(root.matrixWorld)); });
      // Hjälm och hår följer huvudet, det ryttaren håller följer handen.
      const headH = new THREE.Group(); b.headInv.decompose(headH.position, headH.quaternion, headH.scale); bones.Head.add(headH);
      const hy = b.head.y, hz = b.head.z;
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), helmMat); shell.scale.set(0.113, 0.107, 0.137); shell.position.set(0, hy + 0.142, hz + 0.004); shell.rotation.x = -0.16; shell.castShadow = true;
      // Skärmen är en böjd skiva som följer hjälmens framkant. Runt kanten går en list, över hjässan en matt strimma med luftspringor, och under hakan en rem med spänne.
      const visor = new THREE.Mesh(visorGeo(), helmMat);  visor.position.set(0, hy + 0.152, hz + 0.012); visor.rotation.x = 0.13; visor.castShadow = true;
      const darkM = mat({ color: '#17181b', roughness: 0.75, side: THREE.DoubleSide }), rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 36), darkM); rim.rotation.x = Math.PI / 2 - 0.16; rim.scale.set(0.1125, 0.136, 0.11); rim.position.set(0, hy + 0.131, hz + 0.005);
      const band = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 18, Math.PI / 2 - 0.2, 0.4, 0, Math.PI), darkM); band.scale.set(0.1105, 0.1335, 0.1055); band.geometry.rotateX(-Math.PI / 2); band.scale.set(0.1142, 0.1083, 0.1384); band.position.copy(shell.position); band.rotation.x = -0.16;
      const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.093, 0.135, 0.0], [-0.083, 0.07, 0.022], [-0.052, 0.0, 0.052], [0, -0.024, 0.066], [0.052, 0.0, 0.052], [0.083, 0.07, 0.022], [0.093, 0.135, 0.0]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 24, 0.0045, 4), darkM); strap.position.set(0, hy, hz); strap.scale.set(1, 1, 1);
      headH.add(rim, band, strap);
      const hairMesh = new THREE.Mesh(g.box, hairMat); hairMesh.castShadow = true;
      headH.add(shell, visor, hairMesh);
      const handH = new THREE.Group(); b.handInv[1].decompose(handH.position, handH.quaternion, handH.scale); bones.hand_l.add(handH);
      const inner = new THREE.Group(); inner.position.copy(b.handPos).add(new THREE.Vector3(0.085, -0.03, 0.03)); inner.quaternion.copy(UP[1]); handH.add(inner);
      if (handG) { handG.position.set(0, 0, 0); inner.add(handG); }
      for (const o of proc) o.visible = false;
      if (props) inner.add(props.blomma);
      rig = { kind, b, obj, bones, bm, hairMesh, hand: inner };
      pose();   // så att figuren inte står med armarna rakt ut innan nästa uppdatering
    }
    const U = rig.bm.userData.U, sk = new THREE.Color(colorOf('skin', look.skin));
    U.uSkin.value.setRGB(sk.r / rig.b.avg.r, sk.g / rig.b.avg.g, sk.b / rig.b.avg.b);
    U.uTop.value.set(colorOf('top', look.top)); U.uPants.value.set(colorOf('pants', look.pants)); U.uBoots.value.set(colorOf('boots', look.boots));
    hairMat.color.set(colorOf('hair', look.hair)); browMat.color.set(colorOf('hair', look.hair)).multiplyScalar(0.6); helmMat.color.set(colorOf('helmet', look.helmet));
    const h = MD.hair[look.hairStyle] || MD.hair.kort; rig.hairMesh.geometry = h.geo; rig.hairMesh.position.copy(rig.b.head).sub(h.home);
  }
  loadRiderModels().then(m => { MD = m; attach(); });
  const drive = (name, D) => { const b = rig.bones[name], r = rig.b.rest[name]; if (b) b.quaternion.copy(r.q).multiply(r.Wi).multiply(D).multiply(r.W); };
  let grip = 0.5, waving = false;
  // over: det emoten vill med varje led (se emotePose), och hur mycket den får bestämma.
  const over = { w: 0, lw: 0, sp: new THREE.Quaternion(), hd: new THREE.Quaternion(), arm: [0, 1].map(() => ({ on: false, ua: new THREE.Quaternion(), la: new THREE.Quaternion(), ha: new THREE.Quaternion(), curl: 0.5, idx: 0.5, th: 0 })), leg: [0, 1].map(() => ({ th: new THREE.Quaternion(), sh: new THREE.Quaternion(), fo: new THREE.Quaternion() })) };
  const ID = new THREE.Quaternion(), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
  function pose() {
    const w = over.w; drive('spine_01', _q.setFromEuler(torso.rotation).slerp(over.sp, w));
    if (w > 0) { drive('spine_02', _q.copy(ID).slerp(over.sp, w)); drive('spine_03', _q.copy(ID).slerp(over.sp, w)); drive('neck_01', _q.copy(ID).slerp(over.hd, w)); drive('Head', _q.copy(ID).slerp(over.hd, w)); }
    arms.forEach((a, i) => {
      const sd = a.s === 1 ? '_l' : '_r', o = over.arm[i], k = o.on ? w : 0;
      _a.setFromEuler(a.ua.rotation); _b.setFromEuler(a.la.rotation); if (k > 0) { _a.slerp(o.ua, k); _b.slerp(o.la, k); }
      drive('upperarm' + sd, _d.copy(_a).multiply(DOWN[a.s]));
      drive('lowerarm' + sd, _d.copy(UP[a.s]).multiply(_b).multiply(DOWN[a.s]));
      if (w > 0) { drive('hand' + sd, _d.copy(UP[a.s]).multiply(_q.copy(ID).slerp(o.ha, k)).multiply(DOWN[a.s])); drive('thumb_01' + sd, _q.setFromAxisAngle(AXY, -a.s * o.th * k)); }
      for (const f of FINGERS) { _d.setFromAxisAngle(AXZ, -a.s * lerp(grip, f === 'index' ? o.idx : o.curl, k)); for (const n of ['_01', '_02', '_03']) drive(f + n + sd, _d); }
    });
    legs.forEach((l, i) => { const sd = l.s === 1 ? '_l' : '_r', o = over.leg[i], k = over.lw; _a.setFromEuler(l.th.rotation); _b.setFromEuler(l.sh.rotation); if (k > 0) { _a.slerp(o.th, k); _b.slerp(o.sh, k); } drive('thigh' + sd, _a); drive('calf' + sd, _b); if (w > 0) drive('foot' + sd, _q.copy(ID).slerp(o.fo, k)); });
  }
  // Två leder mot en punkt: S är axeln eller höften, H dit handen eller foten ska, pole dit armbågen eller knät pekar.
  // Ger ledernas vridning, räknat från en arm eller ett ben som hänger rakt ner. fwd: knän viks åt andra hållet än armbågar.
  const _n = new THREE.Vector3(), _p = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _S = new THREE.Vector3(), _H = new THREE.Vector3(), _K = new THREE.Vector3(), _R = new THREE.Quaternion(), _e = new THREE.Euler();
  function reach(S, H, pole, L1, L2, knee, q1, q2) {
    _n.subVectors(H, S); const d = clamp(_n.length(), Math.abs(L1 - L2) + 0.03, (L1 + L2) * 0.998); _n.normalize();
    _p.copy(pole).addScaledVector(_n, -pole.dot(_n)); if (_p.lengthSq() < 1e-6) _p.set(0, 0, 1).addScaledVector(_n, -_n.z); _p.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _u.copy(_n).multiplyScalar(a).addScaledVector(_p, h).divideScalar(L1); _f.copy(_n).multiplyScalar(d).addScaledVector(_u, -L1).divideScalar(L2);
    _z.copy(_p).multiplyScalar(knee ? 1 : -1); _z.addScaledVector(_u, -_z.dot(_u)).normalize(); _u.negate(); _x.crossVectors(_u, _z); _m4.makeBasis(_x, _u, _z); q1.setFromRotationMatrix(_m4); _u.negate();
    q2.setFromAxisAngle(AXX, (knee ? 1 : -1) * Math.acos(clamp(_u.dot(_f), -1, 1)));
  }
  let props = null;
  function emotePose(w) {
    const P = emo.P, D = rig.b.dim; if (!poseEmote(P, emo.kind, emo.t, emo.m)) return; emo.on = true; over.w = w; over.lw = w * P.lw;
    over.sp.setFromEuler(_e.set(P.sp[0] / 3, P.sp[1] / 3, P.sp[2] / 3)); over.hd.setFromEuler(_e.set(P.hd[0] / 2, P.hd[1] / 2, P.hd[2] / 2));
    P.h.forEach((h, i) => { const o = over.arm[i], s = i ? -1 : 1; o.on = !!h; if (!h) return;
      reach(_S.set(s * D.sh[0], D.sh[1], D.sh[2]), _H.set(s * h.p[0], h.p[1], h.p[2]), _K.set(s * h.e[0], h.e[1], h.e[2]), D.ua, D.la, false, o.ua, o.la);
      let tw = 0; if (h.palm) { _n.set(s * h.palm[0], h.palm[1], h.palm[2]).applyQuaternion(_R.copy(o.ua).multiply(o.la).invert()); tw = Math.atan2(s * _n.z, -s * _n.x); }
      _q.setFromAxisAngle(AXY, tw / 2); o.la.multiply(_q); o.ha.copy(_q); if (h.w) o.ha.multiply(_R.setFromEuler(_e.set(h.w[0], 0, s * h.w[1])));
      o.curl = h.curl === undefined ? 0.4 : h.curl; o.idx = h.idx === undefined ? o.curl : h.idx; o.th = h.th || 0; });
    // Kroppen flyttas och vrids runt höften. Står fötterna på marken och når inte ner sänks höften lite.
    const Q = _a.setFromEuler(_e.set(P.r[0], P.r[1], P.r[2], 'YXZ')), obj = rig.obj; let y = P.y; const Qi = new THREE.Quaternion().copy(Q).invert(), L = D.th + D.ca - 0.004;
    const ground = emo.m ? D.seat : 0;
    if (!P.fr && P.lw > 0) for (let n = 0; n < 2; n++) P.f.forEach((f, i) => { const s = i ? -1 : 1; _S.set(s * D.hip[0], D.hip[1], D.hip[2]).applyQuaternion(Q); const dx = s * f.p[0] - (P.x + _S.x), dz = f.p[2] + D.an[2] - (P.z + _S.z), h = Math.sqrt(Math.max(0.01, L * L - dx * dx - dz * dz)), ank = D.an[1] + ground + f.p[1]; if (y + _S.y - ank > h) y = ank + h - _S.y; });
    let gy = 0; if (!emo.m && api.ground && (Math.abs(P.x) > 0.3 || Math.abs(P.z) > 0.3)) { root.updateWorldMatrix(true, false); _S.set(0, -HIP, 0).applyMatrix4(root.matrixWorld); _H.set(P.x, -HIP, P.z).applyMatrix4(root.matrixWorld); gy = clamp(api.ground(_H.x, _H.z, _H.y) - api.ground(_S.x, _S.z, _S.y), -0.5, 0.5); }   // följer marken när man rör sig en bit åt sidan
    P.f.forEach((f, i) => { const s = i ? -1 : 1, o = over.leg[i]; _S.set(s * D.hip[0], D.hip[1], D.hip[2]); _H.set(s * f.p[0], D.an[1] + ground + f.p[1], f.p[2] + D.an[2]); _K.set(s * f.k[0], f.k[1], f.k[2]);
      if (!P.fr) { _H.x -= P.x; _H.y -= y; _H.z -= P.z; _H.applyQuaternion(Qi); _K.applyQuaternion(Qi); }
      reach(_S, _H, _K, D.th, D.ca, true, o.th, o.sh); o.fo.copy(o.th).multiply(o.sh).invert(); if (!P.fr) o.fo.multiply(Qi); o.fo.multiply(_R.setFromEuler(_e.set(f.pitch, s * f.yaw, 0, 'YXZ'))); });
    _R.copy(ID).slerp(Q, 1); if (w < 1) { if (w < 1 && Math.abs(P.r[0]) + Math.abs(P.r[1]) + Math.abs(P.r[2]) < 3) _R.copy(ID).slerp(Q, w); }
    stage.quaternion.copy(_R); stage.position.set(P.x * w, (y + gy) * w, P.z * w); obj.quaternion.copy(_R); obj.position.set(0, FEET, 0).applyQuaternion(_R).add(stage.position);
    if (P.prop || props) { if (!props) { props = emoteProps(); stage.add(props.kapp, ...props.morot); if (rig.hand) rig.hand.add(props.blomma); } showProps(P.prop, w); }
  }
  function showProps(p, w) { const k = p ? p.k : '', s = p ? p.s * w : 0; props.kapp.visible = k === 'kapp' && s > 0.01; props.blomma.visible = k === 'blomma' && s > 0.01;
    if (props.kapp.visible) { props.kapp.scale.setScalar(s); props.kapp.rotation.x = p.rx; props.kapp.position.y = p.y; } if (props.blomma.visible) props.blomma.scale.setScalar(s);
    props.morot.forEach((m, i) => { m.visible = k === 'morot' && s > 0.01 && p.c[i].eat > 0.05; if (!m.visible) return; const c = p.c[i]; m.position.set(...c.p); m.scale.set(s, s * c.eat, s); m.rotation.set(c.mouth ? 1.35 : 1.5 + c.spin * Math.PI * 2, 0, 0); }); }
  function emoteOff() { emo.on = false; over.w = over.lw = 0; for (const a of over.arm) a.on = false; rig.obj.position.set(0, FEET, 0); rig.obj.quaternion.identity(); if (props) showProps(null, 0);
    for (const n of ['spine_02', 'spine_03', 'neck_01', 'Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'thumb_01_l', 'thumb_01_r']) if (rig.bones[n]) rig.bones[n].quaternion.copy(rig.b.rest[n].q); }
  const set = (o, x, y, z, k) => { o.rotation.x = lerp(o.rotation.x, x, k); o.rotation.y = lerp(o.rotation.y, y, k); o.rotation.z = lerp(o.rotation.z, z, k); };
  const api = { root, ground: null,
    // Var handen är i världen (0 = vänster), så att tyglarna når fram till den.
    hand(i, out) { const b = rig && rig.bones[i ? 'middle_01_r' : 'middle_01_l']; if (!b || waving || (i === 0 && holdL)) return null; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); },
    // Handen som bär lyktan, i världen.
    lykHand(out) { const b = rig && rig.bones.middle_01_l; if (!b) return null;
      if (emo.w > 0.05 && !emo.m) { root.updateWorldMatrix(true, false); return out.set(-0.55, -HIP + 0.38, 0.15).applyMatrix4(root.matrixWorld); }   // händerna behövs till annat: lyktan står på marken bredvid
      b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); },
    setLook(l) {
      M.skin.color.set(colorOf('skin', l.skin)); M.top.color.set(colorOf('top', l.top)); M.pants.color.set(colorOf('pants', l.pants));
      M.boots.color.set(colorOf('boots', l.boots)); M.helmet.color.set(colorOf('helmet', l.helmet)); M.hair.color.set(colorOf('hair', l.hair));
      pony.visible = l.hairStyle === 'svans' && !rig; braid.visible = l.hairStyle === 'flata' && !rig;
      look = { ...l }; attach();
    },
    // st: { mounted, speed, gait (0-3), stride (0..1), action: {kind, t} | null, wave (0..1 eller -1), jump }
    update(dt, st) {
      const k = Math.min(1, dt * 12), T = performance.now() / 1000;
      let waveArm = st.wave >= 0 ? Math.sin(Math.PI * clamp(st.wave, 0, 1)) : 0;
      waving = waveArm > 0.05; grip = st.mounted && !waveArm ? 1.15 : 0.5;
      if (st.mounted) {
        const post = st.gait === 2 ? Math.max(0, Math.sin(st.stride * Math.PI * 4)) * 0.055 : 0, jm = st.jump >= 0 ? Math.sin(Math.PI * st.jump) : 0;
        root.position.y = lerp(root.position.y, post + jm * 0.08, k);
        set(torso, 0.06 + st.gait * 0.045 + jm * 0.45, 0, 0, k);
        for (const a of arms) { set(a.ua, -0.34 - jm * 0.5, 0, -a.s * 0.1, k); set(a.la, -0.92, 0, -a.s * 0.42, k); }
        const sd = root.parent && root.parent.parent, wd = sd && sd.userData.bredd ? sd.userData.bredd - 1 : 0;   // breda hästar: benen längre isär
        for (const l of legs) { set(l.th, -0.78 + jm * 0.15, 0, l.s * (0.62 + 1.25 * wd), k); set(l.sh, 1.05 + jm * 0.2, 0, -l.s * (0.5 + 0.9 * wd), k); }
      } else {
        const sp = st.speed || 0;
        ph += dt * (3 + Math.min(sp, 2.6) * 2.4 + Math.max(0, sp - 2.6) * 0.75);
        const run = clamp((sp - 2.4) / 3, 0, 1), sw = (clamp(sp / 1.6, 0, 1.4) * 0.5 + run * 0.28), s1 = Math.sin(ph), a = st.action, e = a ? Math.sin(Math.PI * clamp(a.t, 0, 1)) : 0;
        if (sp > 0.3 && TRAMP.fot) { const c = Math.floor(ph / Math.PI); if (c !== stegN) { stegN = c; TRAMP.fot(root, c & 1 ? 1 : -1, sp); } }
        root.position.y = lerp(root.position.y, Math.abs(Math.cos(ph)) * 0.03 * Math.min(1, sp), k);
        set(torso, 0.03 + sp * 0.03 + (a && a.kind === 'feed' ? e * 0.25 : a && a.kind === 'hoof' ? Math.min(1, e * 2) * 0.95 : 0), 0, 0, k);
        legs.forEach((l, i) => { const d = i ? -1 : 1; set(l.th, -s1 * d * sw, 0, 0, k); set(l.sh, Math.max(0, -Math.cos(ph) * d) * sw * 1.5, 0, 0, k); });
        arms.forEach((ar, i) => {
          const d = i ? -1 : 1;
          let ux = s1 * d * sw * 0.9, lx = -0.15 - sw * 0.5 - run * 0.75, uz = -ar.s * 0.08;
          if (i === 0 && a) {
            const hold = Math.min(1, e * 2.2);
            if (a.kind === 'pat') { ux = (-1.5 + Math.sin(T * 4.5) * 0.22) * hold; lx = (-0.35 + Math.sin(T * 4.5 + 1) * 0.2) * hold; }
            else if (a.kind === 'feed') { ux = -1.3 * hold; lx = -0.2 * hold; }
            else if (a.kind === 'hoof') { ux = (-0.5 + Math.sin(T * 9) * 0.15) * hold; lx = -0.3 * hold; }
            else if (a.kind === 'wash') { ux = (-1.2 + Math.sin(T * 2.5) * 0.3) * hold; lx = -0.3 * hold; }
            else if (a.kind === 'brush') { ux = (-1.15 + Math.sin(T * 7) * 0.32) * hold; lx = (-0.45 + Math.cos(T * 7) * 0.3) * hold; uz = -ar.s * 0.08 + Math.sin(T * 3.5) * 0.25 * hold; }
          }
          set(ar.ua, ux, 0, uz, k); set(ar.la, lx, 0, 0, k);
        });
      }
      if (items) {
        const a = !st.mounted && st.action;
        items.car.visible = !!a && a.kind === 'feed' && a.t < 0.78;
        if (items.car.visible) items.car.scale.set(1, Math.max(0.25, 1 - Math.floor(Math.max(0, a.t - 0.3) * 8) * 0.25), 1);
        items.br.visible = !!a && a.kind === 'brush' && a.t > 0.08 && a.t < 0.95;
      }
      if (waveArm > 0.01) { const a = arms[0]; a.ua.rotation.x = lerp(a.ua.rotation.x, -2.7, waveArm); a.ua.rotation.z = -0.3 * waveArm; a.la.rotation.x = -0.4 + Math.sin(T * 11) * 0.5 * waveArm; }
      // Lyktan hålls i vänster hand, lite ut åt sidan, så att ljuset faller på marken framför.
      lykK += ((st.lykta && waveArm < 0.05 && !st.emote && !(st.action && !st.mounted) ? 1 : 0) - lykK) * Math.min(1, dt * 5);
      if (lykK > 0.01) { const a = arms[0], sv = st.mounted ? 0 : Math.sin(ph) * 0.08 * Math.min(1, st.speed || 0); set(a.ua, lerp(a.ua.rotation.x, (st.mounted ? -0.95 : -0.72) + sv, lykK), 0, lerp(a.ua.rotation.z, st.mounted ? 0.62 : 0.34, lykK), 1); set(a.la, lerp(a.la.rotation.x, st.mounted ? -0.5 : -0.95, lykK), 0, lerp(a.la.rotation.z, 0.1, lykK), 1); grip = lerp(grip, 1.3, lykK); } holdL = lykK > 0.3;
      // Emotes: rörelserna räknas i emotes.js och läggs ovanpå hållningen här. Avbryts en rörelse tonas den ut.
      const em = st.emote && EMOTE[st.emote.kind] && st.emote.t < EMOTE[st.emote.kind].dur ? st.emote : null;
      if (em) { if (emo.kind !== em.kind || em.t < emo.t) { emo.kind = em.kind; emo.w = Math.min(emo.w, 0.3); } emo.t = em.t; emo.m = !!st.mounted; }
      const ends = em && em.t > EMOTE[em.kind].dur - 0.28; if (emo.m !== !!st.mounted) emo.w = 0;
      emo.w = clamp(emo.w + (em && !ends ? dt / 0.22 : -dt / (emo.kind === 'sitt' ? 0.5 : 0.28)), 0, 1); if (emo.w > 0) { waving = true; holdL = false; }
      if (rig) { if (emo.w > 0) emotePose(emo.w * emo.w * (3 - 2 * emo.w)); else if (emo.on) emoteOff(); }
      if (rig) pose();
    } };
  return api;
}

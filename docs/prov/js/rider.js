// Ryttaren: byggd av enkla former, med poser för ridning, gång och skötsel.
import * as THREE from 'three';
import { lerp, clamp } from './util.js?v=1798731976';
import { colorOf } from './data.js?v=1798731976';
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
  if (p.y > uReg.x + 0.05 || (p.y > uReg.x - 0.012 && length(p.xz - vec2(0.0, -0.03)) < 0.078)) return 0.0;
  if (p.y > uReg.y) return 1.0;
  if (p.y > uReg.z) return 2.0;
  return 3.0;
}`;
function bodyMaterial(skinTex, reg, tube, fit) {
  const m = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.8 });
  const U = { uReg: { value: reg }, uTube: { value: tube }, uFit: { value: fit || new THREE.Vector2(0, 9) }, uSkin: { value: new THREE.Color(1, 1, 1) }, uTop: { value: new THREE.Color() }, uPants: { value: new THREE.Color() }, uBoots: { value: new THREE.Color() }, uGlove: { value: new THREE.Color('#2a2422') } };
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
      .replace('#include <begin_vertex>', `vec3 transformed = position + normal * (rg < 0.5 ? 0.0 : rg < 1.5 ? 0.011 * (1.0 - tw) : rg < 2.5 ? (uFit.x > 0.5 ? 0.011 : 0.004) : rg < 3.5 ? 0.012 : 0.004);   // herrmodellen har rakare, ledigare byxor
        transformed.xz = mix(transformed.xz, vec2(0.0, -0.008) + td / sqrt(dot(td * td, 1.0 / (tr2 * tr2))), tw);
        if (fw > 0.0) {
          vec2 fd = position.xz - fc + vec2(1e-5, 0.0);
          float fr = 1.0 / sqrt(fn.x * fn.x / (0.052 * 0.052) + fn.y * fn.y / (0.108 * 0.108));
          transformed.xz = mix(transformed.xz, fc + fn * fr, fw * (1.0 - smoothstep(0.035, 0.06, position.y)));
          transformed.y = mix(transformed.y, clamp(transformed.y, 0.0, 0.05 + 0.03 * smoothstep(0.15, 0.05, position.z)), fw);
        }
        vRest = position;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uSkin, uTop, uPants, uBoots, uGlove;' + REGION)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float rg = regionOf(vRest);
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
        diffuseColor.rgb = cl;`)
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
      return { scene: sc, rest, reg, tube, fit, skin, avg: new THREE.Color(avg), head: pos('Head'), headInv: sc.getObjectByName('Head').matrixWorld.clone().invert(),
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
const _q = new THREE.Quaternion(), _d = new THREE.Quaternion(), AXZ = new THREE.Vector3(0, 0, 1);

let G = null;
function geos() {
  if (G) return G;
  const cyl = (rt, rb, h, seg = 8) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, -h / 2, 0); return g; };
  G = { torso: new THREE.CapsuleGeometry(0.15, 0.2, 4, 10), sphere: new THREE.SphereGeometry(1, 14, 10), box: new THREE.BoxGeometry(1, 1, 1),
    helmet: new THREE.SphereGeometry(0.122, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    uarm: cyl(0.046, 0.04, 0.28), larm: cyl(0.04, 0.034, 0.26), thigh: cyl(0.078, 0.06, 0.42), shin: cyl(0.056, 0.046, 0.4), tail: cyl(0.035, 0.02, 0.26) };
  return G;
}
export const HIP = 0.9; // höfternas höjd över marken när ryttaren står

export function buildRider() {
  const g = geos(), mat = o => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const M = { skin: mat({}), top: mat({}), pants: mat({}), boots: mat({ roughness: 0.4 }), helmet: mat({ roughness: 0.35 }), hair: mat({ roughness: 0.9 }), glove: mat({ color: '#2a2422' }) };
  const add = (geo, m, par, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); proc.push(o); return o; };
  const grp = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const proc = [];
  const root = new THREE.Group(), torso = grp(root);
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
  let ph = 0;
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
      const bm = bodyMaterial(b.skin, b.reg, b.tube, b.fit), eyeMat = new THREE.MeshStandardMaterial({ map: MD.eye, roughness: 0.4 });
      let big = 0, bodyMesh = null; obj.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; const n = o.geometry.attributes.position.count; if (n > big) { big = n; bodyMesh = o; } } });
      obj.traverse(o => { if (o.isSkinnedMesh) o.material = o === bodyMesh ? bm : o.geometry.attributes.position.count === 556 ? eyeMat : browMat; });
      // Hjälm och hår följer huvudet, det ryttaren håller följer handen.
      const headH = new THREE.Group(); b.headInv.decompose(headH.position, headH.quaternion, headH.scale); bones.Head.add(headH);
      const hy = b.head.y, hz = b.head.z;
      const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), helmMat); shell.scale.set(0.109, 0.104, 0.132); shell.position.set(0, hy + 0.142, hz + 0.004); shell.rotation.x = -0.16; shell.castShadow = true;
      const visor = new THREE.Mesh(g.box, helmMat); visor.scale.set(0.125, 0.01, 0.05); visor.position.set(0, hy + 0.158, hz + 0.135); visor.rotation.x = 0.2;
      const hairMesh = new THREE.Mesh(g.box, hairMat); hairMesh.castShadow = true;
      headH.add(shell, visor, hairMesh);
      const handH = new THREE.Group(); b.handInv[1].decompose(handH.position, handH.quaternion, handH.scale); bones.hand_l.add(handH);
      const inner = new THREE.Group(); inner.position.copy(b.handPos).add(new THREE.Vector3(0.085, -0.03, 0.03)); inner.quaternion.copy(UP[1]); handH.add(inner);
      if (handG) { handG.position.set(0, 0, 0); inner.add(handG); }
      for (const o of proc) o.visible = false;
      rig = { kind, b, obj, bones, bm, hairMesh };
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
  function pose() {
    drive('spine_01', _q.setFromEuler(torso.rotation));
    for (const a of arms) {
      const sd = a.s === 1 ? '_l' : '_r';
      drive('upperarm' + sd, _d.setFromEuler(a.ua.rotation).multiply(DOWN[a.s]));
      drive('lowerarm' + sd, _d.copy(UP[a.s]).multiply(_q.setFromEuler(a.la.rotation)).multiply(DOWN[a.s]));
      _d.setFromAxisAngle(AXZ, -a.s * grip);
      for (const f of FINGERS) for (const n of ['_01', '_02', '_03']) drive(f + n + sd, _d);
    }
    for (const l of legs) { const sd = l.s === 1 ? '_l' : '_r'; drive('thigh' + sd, _q.setFromEuler(l.th.rotation)); drive('calf' + sd, _q.setFromEuler(l.sh.rotation)); }
  }
  const set = (o, x, y, z, k) => { o.rotation.x = lerp(o.rotation.x, x, k); o.rotation.y = lerp(o.rotation.y, y, k); o.rotation.z = lerp(o.rotation.z, z, k); };
  return { root,
    // Var handen är i världen (0 = vänster), så att tyglarna når fram till den.
    hand(i, out) { const b = rig && rig.bones[i ? 'middle_01_r' : 'middle_01_l']; if (!b || waving) return null; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); },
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
        for (const l of legs) { set(l.th, -0.78 + jm * 0.15, 0, l.s * 0.62, k); set(l.sh, 1.05 + jm * 0.2, 0, -l.s * 0.5, k); }
      } else {
        const sp = st.speed || 0;
        ph += dt * (3 + Math.min(sp, 2.6) * 2.4 + Math.max(0, sp - 2.6) * 0.75);
        const run = clamp((sp - 2.4) / 3, 0, 1), sw = (clamp(sp / 1.6, 0, 1.4) * 0.5 + run * 0.28), s1 = Math.sin(ph), a = st.action, e = a ? Math.sin(Math.PI * clamp(a.t, 0, 1)) : 0;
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
      // Emotes: rörelser man kan visa för andra.
      const em = st.emote;
      if (em && em.t < 1) {
        const e = Math.min(1, Math.sin(Math.PI * clamp(em.t, 0, 1)) * 2.5), kd = em.kind, L = arms[0], Rr = arms[1];
        const arm = (a, ux, lx, uz) => { a.ua.rotation.x = lerp(a.ua.rotation.x, ux, e); a.la.rotation.x = lerp(a.la.rotation.x, lx, e); a.ua.rotation.z = lerp(a.ua.rotation.z, uz, e); };
        if (kd === 'jubel') for (const a of arms) arm(a, -2.75 + Math.sin(T * 11) * 0.18, -0.25, -a.s * 0.3);
        else if (kd === 'dans') { for (const a of arms) arm(a, -1.5 + a.s * Math.sin(T * 8) * 0.9, -0.9, -a.s * 0.2); torso.rotation.z = Math.sin(T * 8) * 0.13 * e; root.position.y += Math.abs(Math.sin(T * 8)) * 0.04 * e; }
        else if (kd === 'klapp') for (const a of arms) arm(a, -1.05, -1.25, a.s * (0.28 + 0.2 * Math.sin(T * 17)));
        else if (kd === 'tumme') arm(Rr, -1.55, -0.5, 0.15);
        else if (kd === 'hjarta') for (const a of arms) arm(a, -2.6, -1.1, a.s * 0.45);
        else if (kd === 'stegra') for (const a of arms) arm(a, -0.9, -1.2, -a.s * 0.1);
        if (kd !== 'dans') torso.rotation.z = lerp(torso.rotation.z, 0, 0.3);
      } else torso.rotation.z = lerp(torso.rotation.z, 0, 0.2);
      if (rig) pose();
    } };
}

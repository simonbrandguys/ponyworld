// Gräs överallt. Två lager strån följer kameran: ett tätt lager nära och ett glesare med bredare strån längre bort.
// Varje strå hämtar sin färg från marken precis under sig och krymper mjukt mot noll i ytterkanten,
// så att gräset smälter ihop med marken och aldrig syns "laddas in". Allt räknas på grafikkortet.
import * as THREE from 'three';
import { backlit } from './fx.js?v=1798642428';

function layer(scene, o, count, S, blades, bw, bh, spread) {
  const R = o.rng, v = [], tip = [];
  for (let b = 0; b < blades; b++) { const a = R() * 6.28, r = R() * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = bh * (0.65 + R() * 0.7), ca = R() * 3.14, wx = Math.cos(ca) * bw, wz = Math.sin(ca) * bw, lx = (R() - 0.5) * h * 0.5, lz = (R() - 0.5) * h * 0.5;
    v.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz); tip.push(0, 0, 1); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  const off = new Float32Array(count * 4); for (let i = 0; i < count; i++) { off[i * 4] = R() * S; off[i * 4 + 1] = R() * S; off[i * 4 + 2] = R() * 6.283; off[i * 4 + 3] = R(); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); geo.instanceCount = count;
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const U = { uS: { value: S }, uCam: o.uCam, uP: o.uP, uT: o.uT, uH: { value: o.height }, uG: { value: o.map }, uDetG: { value: o.det }, uNo: o.uNo, uPonds: { value: o.ponds }, uGW: { value: new THREE.Vector3(o.size, o.grid, o.waterY) } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('void main() {', `attribute vec4 aOff; attribute float aTip;
uniform float uS, uT; uniform vec3 uCam, uP, uGW; uniform vec4 uNo[2]; uniform vec3 uPonds[2]; uniform highp sampler2D uH; uniform sampler2D uG;
varying vec3 vGc; varying float vTip; varying vec2 vGuv; vec3 gPos, gNrm;
void grassCalc(){
  // Stråna ligger i ett rutnät som följer världen och viks runt kameran.
  vec2 w = uCam.xz + mod(aOff.xy - uCam.xz, uS) - 0.5 * uS;
  float dist = length(w - uCam.xz), edge = 1.0 - smoothstep(0.32 * uS, 0.49 * uS, dist);
  // Markens höjd och lutning, läst ur samma rutnät som marken är byggd av.
  vec2 g = (w / uGW.x + 0.5) * uGW.y; vec2 gi = clamp(floor(g), vec2(0.0), vec2(uGW.y - 1.0)), f = g - gi; ivec2 c = ivec2(gi);
  float ha = texelFetch(uH, c, 0).r, hb = texelFetch(uH, c + ivec2(1, 0), 0).r, hc = texelFetch(uH, c + ivec2(0, 1), 0).r, hd = texelFetch(uH, c + ivec2(1, 1), 0).r, cell = uGW.x / uGW.y;
  float h; vec3 n;
  if (f.x + f.y <= 1.0) { h = ha + (hb - ha) * f.x + (hc - ha) * f.y; n = vec3(ha - hb, cell, ha - hc); }
  else { h = hd + (hc - hd) * (1.0 - f.x) + (hb - hd) * (1.0 - f.y); n = vec3(hc - hd, cell, hb - hd); }
  gNrm = normalize(n);
  // Markens färg avgör både stråets färg och om det alls växer gräs här.
  vGuv = vec2(w.x / uGW.x + 0.5, 0.5 - w.y / uGW.x);
  vec3 gc = texture2D(uG, vGuv).rgb; vGc = gc;
  float grassy = smoothstep(0.02, 0.085, gc.g - max(gc.r, gc.b) * 0.96);
  float sc = edge * grassy * (0.75 + 0.6 * aOff.w) * step(uGW.z + 0.12, h) * step(abs(w.x), uGW.x * 0.5) * step(abs(w.y), uGW.x * 0.5);
  for (int k = 0; k < 2; k++) if (length(w - uPonds[k].xy) < uPonds[k].z) sc = 0.0;   // inget gräs i dammarna
  for (int k = 0; k < 2; k++) if (uNo[k].z > 0.0 && abs(w.x - uNo[k].x) < uNo[k].z && abs(w.y - uNo[k].y) < uNo[k].w) sc = 0.0;   // inget gräs inne i hus eller på ridbanan
  float cr = cos(aOff.z), sr = sin(aOff.z); vec3 p = vec3(position.x * cr - position.z * sr, position.y, position.x * sr + position.z * cr) * sc;
  // Vind, och strån som viker undan där hästen går.
  float wv = sin(uT * 1.6 + w.x * 0.33 + w.y * 0.27) * 0.22 + sin(uT * 3.3 + w.x * 1.1 + aOff.w * 6.0) * 0.08;
  vec2 away = w + p.xz - uP.xz; float dd = max(length(away), 0.05), push = (1.0 - smoothstep(0.4, 1.7, dd)) * 0.9;
  p.x += p.y * (wv + push * away.x / dd); p.z += p.y * (wv * 0.6 + push * away.y / dd); p.y *= 1.0 - 0.55 * push;
  gPos = vec3(w.x + p.x, h + p.y, w.y + p.z); vTip = aTip;
}
void main() { grassCalc();`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = gNrm;')
      .replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vGc; varying float vTip; varying vec2 vGuv; uniform sampler2D uDetG; uniform float uT;\nvoid main() {')
      .replace('#include <map_fragment>', `float big = texture2D(uDetG, vGuv * 37.0).b;
 diffuseColor.rgb = vGc * (0.86 + 0.28 * big) * mix(0.62, 1.34, vTip);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.04, 0.72), smoothstep(0.55, 0.8, texture2D(uDetG, vGuv * 91.0).b) * 0.5);
 float cs = smoothstep(0.42, 0.62, texture2D(uDetG, vGuv * 0.31 + uT * vec2(0.0011, 0.0004)).b * 0.6 + texture2D(uDetG, vGuv * 0.12 - uT * vec2(0.0003, 0.0007)).b * 0.4); diffuseColor.rgb *= 1.0 - 0.24 * cs;`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');   // samma ljus på stråets båda sidor
  };
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  backlit(mat, 0.7);
  return m;
}
// o: { map, det, heights (Float32Array n*n), n, size, waterY, rng, wind (delad tidsvärde), near, far }
export function buildGrass(scene, o) {
  const ht = new THREE.DataTexture(o.heights, o.n, o.n, THREE.RedFormat, THREE.FloatType); ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true;
  const d = { rng: o.rng, uCam: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector3() }, uT: o.wind, uNo: { value: [new THREE.Vector4(), new THREE.Vector4()] }, ponds: [0, 1].map(k => (o.ponds && o.ponds[k] ? new THREE.Vector3(o.ponds[k].x, o.ponds[k].z, o.ponds[k].r) : new THREE.Vector3(0, 0, -1))), height: ht, map: o.map, det: o.det, size: o.size, grid: o.n - 1, waterY: o.waterY };
  const near = layer(scene, d, o.near, 56, 7, 0.022, 0.3, 0.32), far = layer(scene, d, o.far, 190, 4, 0.075, 0.42, 0.9);
  return { near, far, update(focus, hoof, no) { d.uCam.value.copy(focus); d.uP.value.copy(hoof); no.forEach((r, k) => { if (r) d.uNo.value[k].set(r.x, r.z, r.hw, r.hd); else d.uNo.value[k].set(0, 0, 0, 0); }); } };
}

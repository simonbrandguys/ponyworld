// Vädret skiftar långsamt mellan klart, växlande molnighet och ett mjukt dis.
// Det räknas fram ur klockan, så att alla spelare har samma väder samtidigt.
// Här finns också det som svävar i luften: små ljusa korn som glittrar till när solen träffar dem.
import * as THREE from 'three';

const SLOT = 7 * 60e3;   // ett nytt väderläge var sjunde minut, med mjuk övergång
const h = n => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const at = n => { const r = h(n), z = h(n + 7777); return { cover: r < 0.5 ? 0.1 + r * 0.6 : 0.4 + (r - 0.5) * 0.9, haze: z > 0.62 ? 0.35 + (z - 0.62) * 1.7 : 0 }; };
// cover: 0 = klarblått, 1 = mycket moln. haze: 0 till 1.
export function weatherAt(ms) {
  const f = ms / SLOT, n = Math.floor(f), t = f - n, k = t * t * (3 - 2 * t), a = at(n), b = at(n + 1);
  return { cover: a.cover + (b.cover - a.cover) * k, haze: a.haze + (b.haze - a.haze) * k };
}
export function buildWeather(scene, count) {
  // Kornen ligger i en låda som följer världen och viks runt kameran. All rörelse räknas på grafikkortet.
  const N = count, seed = new Float32Array(N * 3), rnd = new Float32Array(N), B = 22;
  for (let i = 0; i < N; i++) { seed[i * 3] = Math.random() * B; seed[i * 3 + 1] = Math.random() * B; seed[i * 3 + 2] = Math.random() * B; rnd[i] = Math.random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
  const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uB: { value: B }, uA: { value: 0 }, uCol: { value: new THREE.Color('#fff2d2') }, uPx: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: U,
    vertexShader: `attribute float aR; uniform float uT, uB, uA, uPx; uniform vec3 uCam; varying float vA;
void main(){
  vec3 p = position + vec3(sin(uT * 0.21 + aR * 40.0) * 0.6 + uT * 0.12, sin(uT * 0.33 + aR * 71.0) * 0.45 - uT * 0.035, cos(uT * 0.17 + aR * 23.0) * 0.6 + uT * 0.05);
  p = uCam + mod(p - uCam, uB) - 0.5 * uB;
  vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z;
  // Kornen blinkar till när de vänder sig mot ljuset, och tonar bort alldeles nära kameran och i lådans kant.
  float tw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (1.2 + aR * 2.4) + aR * 90.0), 3.0);
  vA = uA * tw * smoothstep(0.5, 2.2, d) * (1.0 - smoothstep(0.34 * uB, 0.5 * uB, length(p - uCam)));
  gl_PointSize = uPx * (1.4 + 2.0 * aR) * 7.0 / max(1.0, d); gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uCol * vA * smoothstep(0.5, 0.0, d), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const motes = new THREE.Points(geo, mat); motes.frustumCulled = false; motes.renderOrder = 6; scene.add(motes);
  let forced = null;
  return { motes,
    force(w) { forced = w; },
    state() { return forced || weatherAt(Date.now()); },
    // light: 0 i mörker, 1 i fullt dagsljus. Kornen syns bäst i sol och dis.
    update(dt, cam, light, haze, indoors, px, sunCol) {
      motes.visible = !indoors && light > 0.05; if (!motes.visible) return;
      U.uT.value += dt; U.uCam.value.copy(cam); U.uA.value = (0.45 + 0.45 * (haze || 0)) * (light || 0); U.uPx.value = px; if (sunCol) U.uCol.value.copy(sunCol).lerp(WHITE, 0.4);
    } };
}
const WHITE = new THREE.Color('#ffffff');

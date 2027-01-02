// Skuggor från allt som står still. Den vanliga skuggkartan ritas om varje bild och räcker bara ett trettiotal meter. Här finns två kartor till, som
// sparas mellan bilderna:
//  - den grova täcker några hundra meter: kullar, klippor, hus, murar och stenar lägger sina skuggor över landskapet
//  - den fina täcker området kring ryttaren: husens och staketens skuggor ritas där en gång, i stället för sextio gånger i sekunden
// Den vanliga kartan behöver då bara rita det som rör sig, och träden som vajar. Trädens skuggor på håll ligger i marken (se fartrees.js).
// Kartorna ritas om när man har ridit en bit eller solen har flyttat sig, några saker per bild så att det aldrig hackar. Under tiden visas den förra,
// och sedan tonas den nya in. Alla ligger i samma bild: nedre raden är den grova, övre den fina, och i varje rad finns två som turas om.
import * as THREE from 'three';
import { STILLA } from './urval.js?v=1798890127';

const M = [0, 1, 2, 3].map(() => new THREE.Matrix4()), P = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(1, 1, 1, 1)], TEX = [null];
// uFjP[0] = (hur mycket av den grovas högra ruta, styrka, hur mycket av den finas högra ruta, 1 när den fina finns), uFjP[1] = (en bildpunkt, marginal grov, marginal fin, flytt längs ytans normal)
THREE.ShaderChunk.lights_pars_begin += `
uniform sampler2D uFjT[1]; uniform mat4 uFjM[4]; uniform vec4 uFjP[2];
float fjDjup(vec2 u){ return dot(texture2D(uFjT[0], u), vec4(0.99609375 / 16777216.0, 0.99609375 / 65536.0, 0.99609375 / 256.0, 0.99609375)); }
float fjRuta(vec3 c, vec2 off, float b){ vec2 e = abs(c.xy - 0.5); if (max(e.x, e.y) > 0.495) return 1.0; float s = uFjP[1].x, z = c.z - b;
  vec2 q = (c.xy * 0.5 + off) / s - 0.5, f = fract(q), u = (floor(q) + 0.5) * s;
  vec4 t = step(vec4(z), vec4(fjDjup(u), fjDjup(u + vec2(s, 0.0)), fjDjup(u + vec2(0.0, s)), fjDjup(u + s)));
  return mix(mix(t.x, t.y, f.x), mix(t.z, t.w, f.x), f.y); }
float fjKant(vec3 c, float a){ vec2 e = abs(c.xy - 0.5); return smoothstep(0.49, a, max(e.x, e.y)); }
float fjarrSkugga(vec3 vp, vec3 n){ if (uFjP[0].y < 0.01) return 1.0; mat3 R = mat3(viewMatrix); vec4 w = vec4(cameraPosition - vp * R, 1.0), v = vec4(w.xyz + n * R * uFjP[1].w, 1.0);
  float k = uFjP[0].z, nara = 0.0, s = 0.0; vec3 a = (uFjM[2] * v).xyz, b = (uFjM[3] * v).xyz;
  if (uFjP[0].w > 0.5) { nara = fjKant(k < 0.5 ? a : b, 0.44); if (k > 0.001 && k < 0.999) nara = min(nara, fjKant(k < 0.5 ? b : a, 0.44)); }
  if (nara > 0.001) { if (k < 0.999) s += (1.0 - k) * fjRuta(a, vec2(0.0, 0.5), uFjP[1].z); if (k > 0.001) s += k * fjRuta(b, vec2(0.5), uFjP[1].z); s *= nara; }
  if (nara < 0.999) { k = uFjP[0].x; float g = 0.0; a = (uFjM[0] * w).xyz; b = (uFjM[1] * w).xyz;
    if (k < 0.999) g += (1.0 - k) * mix(1.0, fjRuta(a, vec2(0.0), uFjP[1].y), fjKant(a, 0.43)); if (k > 0.001) g += k * mix(1.0, fjRuta(b, vec2(0.5, 0.0), uFjP[1].y), fjKant(b, 0.43)); s += g * (1.0 - nara); }
  return mix(1.0, s, uFjP[0].y); }
`;
const IN = 'getDirectionalLightInfo( directionalLight, directLight );';
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(IN, IN + '\n\t\tdirectLight.color *= fjarrSkugga( vViewPosition, normal );');
for (const k of ['lambert', 'phong', 'standard', 'physical', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, { uFjT: { value: TEX }, uFjM: { value: M }, uFjP: { value: P } });

// far, near: så många meter åt varje håll som den grova och den fina kartan täcker. size: bildpunkter per sida i varje ruta.
export function fjarrSkuggor(scene, { far = 320, near = 40, size = 1280, terrainAt }) {
  const DEPTH = 1000, N = 128, CELL = (far * 2.6) / N, n = N + 1;
  const rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthTexture: new THREE.DepthTexture(size * 2, size * 2, THREE.UnsignedShortType) }); rt.scissorTest = true; TEX[0] = rt.texture;
  P[1].set(1 / (size * 2), 1.1 / DEPTH, 0.14 / DEPTH, (near * 2 / size) * 1.1);
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, blending: THREE.NoBlending }), ps = new THREE.Scene(); ps.matrixWorldAutoUpdate = false;
  // Marken: ett eget glest rutnät som flyttas med. Det ligger en bit under den riktiga marken, så att den inte skuggar sig själv.
  const gp = new Float32Array(n * n * 3), gi = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i; gi.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3).setUsage(THREE.DynamicDrawUsage)); gg.setIndex(gi); gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const mark = new THREE.Mesh(gg, mat); mark.frustumCulled = false; mark.matrixAutoUpdate = mark.matrixWorldAutoUpdate = false;
  const pool = [], _s = new THREE.Sphere(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
  const karta = (half, row, o) => ({ half, row, cam: new THREE.OrthographicCamera(-half, half, half, -half, 1, DEPTH + 1), c: new THREE.Vector3(), d: new THREE.Vector3(), x: 1e9, z: 1e9, side: 0, have: false, fade: 1, set: new Set(), ...o });
  const G = karta(far, 0, { step: 0.16, turn: 0.99995, ton: 0.9, frames: 12 }), F = karta(near, 1, { step: 0.2, turn: 0.99997, ton: 0.35, frames: 8 });
  let job = null, on = false;
  const draw = (r, K, obj, clear) => { ps.children.length = 0; for (const o of obj) ps.children.push(o); const tg = r.getRenderTarget(), ac = r.autoClear, ca = r.getClearAlpha(), cc = r.getClearColor(_c);
    rt.viewport.set(job.side * size, K.row * size, size, size); rt.scissor.copy(rt.viewport); r.autoClear = false; r.setRenderTarget(rt); if (clear) { const h = cc.getHex(THREE.LinearSRGBColorSpace); r.setClearColor(0xffffff, 1); r.clear(); r.setClearColor(_c.setHex(h, THREE.LinearSRGBColorSpace), ca); } if (obj.length) r.render(ps, K.cam); r.setRenderTarget(tg); r.autoClear = ac; };
  // Allt som står still och kastar skugga. Det som rör sig, vajar eller väljs ut för varje bild ligger kvar i den vanliga kartan.
  function collect(K) { const L = [], R = K.half + (K === F ? 90 : 50); let root = null;
    const walk = o => { if (!o.visible) return; const g = o.geometry, m = o.material;
      if (o.isMesh && o.castShadow && o.frustumCulled && !o.isSkinnedMesh && o.userData.seen === undefined && g && !Array.isArray(m) && !m.transparent && !m.alphaTest && !o.customDepthMaterial) {
        if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); _s.copy(o.boundingSphere); } else { if (!g.boundingSphere) g.computeBoundingSphere(); _s.copy(g.boundingSphere); }
        _s.applyMatrix4(o.matrixWorld); if (_s.radius > (K === F ? 0.3 : 0.7) && Math.hypot(_s.center.x - K.c.x, _s.center.z - K.c.z) < R + _s.radius) { o.userData.rot = root; L.push(o); } }
      for (const q of o.children) walk(q); };
    for (const o of scene.children) if (o.userData.still) { root = o; walk(o); } return L; }
  function start(K, focus, dir) { const { c, d, cam } = K;
    d.copy(dir); lx.crossVectors(up, d).normalize(); ly.crossVectors(d, lx).normalize(); const ts = (2 * K.half) / size; c.copy(focus); { const a = Math.round(c.dot(lx) / ts) * ts, b = Math.round(c.dot(ly) / ts) * ts, e = c.dot(d); c.set(0, 0, 0).addScaledVector(lx, a).addScaledVector(ly, b).addScaledVector(d, e); }
    cam.position.copy(c).addScaledVector(d, DEPTH / 2); cam.up.copy(ly); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    K.x = focus.x; K.z = focus.z; job = { K, side: K.have ? 1 - K.side : K.side, k: 0, row: K === G ? 0 : n, list: null, x0: Math.round(c.x / CELL - N / 2) * CELL, z0: Math.round(c.z / CELL - N / 2) * CELL }; }
  // Ett litet steg per bild: markens höjder, sedan marken, sedan husen några i taget.
  function work(r, all) { const K = job.K;
    if (job.row < n) { for (const e = all ? n : Math.min(n, job.row + 9); job.row < e; job.row++) for (let i = 0, j = job.row; i < n; i++) { const o = (j * n + i) * 3, x = job.x0 + i * CELL, z = job.z0 + j * CELL; gp[o] = x; gp[o + 1] = terrainAt(x, z) - 0.9; gp[o + 2] = z; } if (job.row < n) return; gg.attributes.position.needsUpdate = true; if (!all) return; }
    if (!job.list) { job.list = collect(K); job.per = Math.max(6, Math.ceil(job.list.length / K.frames)); if (K === F) mark.matrixWorld.makeTranslation(-K.d.x, -K.d.y, -K.d.z); else mark.matrixWorld.identity(); draw(r, K, [mark], true); if (!all) return; }
    const a = job.list.slice(job.k, all ? undefined : job.k + job.per); job.k += a.length;
    if (a.length) draw(r, K, a.map((o, i) => { let m; if (o.isInstancedMesh) { m = new THREE.InstancedMesh(o.geometry, mat, 0); m.instanceMatrix = o.instanceMatrix; m.count = o.count; m.boundingSphere = o.boundingSphere; } else { m = pool[i] || (pool[i] = new THREE.Mesh(o.geometry, mat)); m.geometry = o.geometry; } m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.matrixWorld.copy(o.matrixWorld); return m; }), false);
    if (job.k < job.list.length) return;
    M[K.row * 2 + job.side].set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(K.cam.projectionMatrix).multiply(K.cam.matrixWorldInverse);
    K.side = job.side; K.fade = K.have && !all ? 0 : 1; K.have = true; K.set = new Set(job.list); job = null; api.count++; }
  const api = { rt, on: true, count: 0, get busy() { return !!job; },
    // dir: mot solen. Anropas en gång per bild, innan världen ritas.
    update(r, dt, focus, dir, inside) {
      on = api.on && !inside; STILLA.set = null; if (!on) return;
      for (const K of [G, F]) { const d = Math.hypot(focus.x - K.x, focus.z - K.z), ny = !K.have || d > K.half * 0.75;   // har man flyttats långt ritas allt på en gång
        if (ny && job && job.K !== K) { while (job) work(r, true); }
        if (!job && (ny || (K.fade >= 1 && (d > K.half * K.step || K.d.dot(dir) < K.turn)))) start(K, focus, dir);
        if (ny) while (job && job.K === K) work(r, true); }
      if (job) work(r, false);
      for (const K of [G, F]) { if (K.fade < 1) K.fade = Math.min(1, K.fade + dt / K.ton); P[0].setComponent(K.row * 2, K.side ? K.fade : 1 - K.fade); }
      P[0].w = 1; STILLA.set = F.set; } };
  // Bara världen har de här skuggorna, inte porträtt och andra små scener med egna ljus.
  const b0 = scene.onBeforeRender, a0 = scene.onAfterRender; scene.onBeforeRender = function (...a) { P[0].y = on ? 1 : 0; b0.apply(this, a); }; scene.onAfterRender = function (...a) { P[0].y = 0; a0.apply(this, a); };
  return api;
}

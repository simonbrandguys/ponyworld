// Byggsats för husen: tegeltak med rader som ligger omlott, panel med lockläkt, stensockel, fönster med spröjs,
// brädörrar med smidda gångjärn och lyktor. Allt på ett hus slås ihop till några få föremål, så att det går fort att rita.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const NIGHT = { value: 0 };   // 0 på dagen, 1 på natten. Tänder ljuset i fönstren.
const HAS_DOC = typeof document !== 'undefined';
function canvasTex(w, h, draw) {
  if (!HAS_DOC) return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffff) / 0xffff; };
// En rad takpannor sedd uppifrån: åtta pannor med rund rygg, ljus kant nertill och skugga där nästa rad tar vid.
const tileTex = () => canvasTex(512, 128, (c, W, H) => {
  const R = rnd(7), n = 8, tw = W / n;
  for (let i = 0; i < n; i++) {
    const v = R(), r = 138 + v * 34, g = 60 + v * 20, b = 44 + v * 14;
    for (let x = 0; x < tw; x++) { const u = x / tw, roll = 0.62 + 0.38 * Math.cos((u - 0.4) * Math.PI * 1.9), k = 0.55 + 0.5 * roll; c.fillStyle = `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`; c.fillRect(i * tw + x, 0, 1, H); }
    c.fillStyle = 'rgba(20,8,4,0.55)'; c.fillRect(i * tw + tw - 3, 0, 3, H);
  }
  let gr = c.createLinearGradient(0, 0, 0, H * 0.3); gr.addColorStop(0, 'rgba(15,6,3,0.75)'); gr.addColorStop(1, 'rgba(15,6,3,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H * 0.3);
  c.fillStyle = 'rgba(255,214,170,0.28)'; c.fillRect(0, H * 0.8, W, H * 0.1);
  c.fillStyle = 'rgba(12,5,3,0.8)'; c.fillRect(0, H * 0.93, W, H * 0.07);
  for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(${R() > 0.5 ? '60,30,20' : '230,170,130'},${0.05 + R() * 0.1})`; c.fillRect(R() * W, R() * H, 2 + R() * 5, 2 + R() * 7); }
});
// Huggen sten i skift, med fogar.
const stoneTex = () => canvasTex(256, 256, (c, W, H) => {
  const R = rnd(21); c.fillStyle = '#5d5a55'; c.fillRect(0, 0, W, H);
  for (let row = 0; row < 4; row++) { let x = -R() * 40; while (x < W) { const w = 46 + R() * 54, v = 118 + R() * 50;
    c.fillStyle = `rgb(${v | 0},${v - 3 | 0},${v - 9 | 0})`; c.fillRect(x + 3, row * 64 + 3, w - 6, 58);
    c.fillStyle = 'rgba(255,255,255,0.13)'; c.fillRect(x + 3, row * 64 + 3, w - 6, 5); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + 3, row * 64 + 54, w - 6, 7);
    for (let k = 0; k < 14; k++) { c.fillStyle = `rgba(${R() > 0.5 ? '0,0,0' : '255,255,255'},0.07)`; c.fillRect(x + 4 + R() * (w - 10), row * 64 + 4 + R() * 52, 3 + R() * 9, 2 + R() * 5); }
    x += w; } }
});
// Trä med ådring längs brädan. Grått, så att materialets egen färg styr.
const grainTex = () => canvasTex(512, 256, (c, W, H) => { const R = rnd(91); c.fillStyle = '#dcdcdc'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) { const y = R() * H, a = 1.5 + R() * 5, f = 6.2832 / W * (1 + (R() * 2 | 0)), p = R() * 6; c.strokeStyle = `rgba(${R() > 0.38 ? '30,26,22' : '255,250,240'},${0.06 + R() * 0.2})`; c.lineWidth = 0.6 + R() * 2.2; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + Math.sin(x * f + p) * a); c.stroke(); }
  for (let i = 0; i < 5; i++) { const x = R() * W, y = R() * H, r = 4 + R() * 5; for (let k = 4; k > 0; k--) { c.strokeStyle = `rgba(40,28,20,${0.35 - k * 0.05})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, r * k * 0.62, r * k * 0.28, 0, 0, 6.29); c.stroke(); } c.fillStyle = 'rgba(40,26,18,0.6)'; c.beginPath(); c.ellipse(x, y, r * 0.5, r * 0.3, 0, 0, 6.29); c.fill(); }
  for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(20,14,10,0.4)'; c.fillRect(R() * W, R() * H, 20 + R() * 90, 1); } });
// Packat hö: tusentals korta strån kors och tvärs.
const hayTex = () => canvasTex(512, 512, (c, W, H) => { const R = rnd(57); c.fillStyle = '#7d6c38'; c.fillRect(0, 0, W, H); const cols = ['#5f5229', '#8d7b41', '#b39e57', '#c9b56c', '#ddcb86', '#a2a059', '#ead9a0'];
  for (let i = 0; i < 5200; i++) { const x = R() * W, y = R() * H, a = (R() - 0.5) * 1.7 + (R() < 0.16 ? 1.5 : 0), l = 14 + R() * 40; c.strokeStyle = cols[Math.min(6, (R() * 3 + i / 5200 * 4.4) | 0)]; c.globalAlpha = 0.5 + R() * 0.5; c.lineWidth = 0.9 + R() * 1.8; const dx = Math.cos(a) * l, dy = Math.sin(a) * l; for (const ox of [0, x + dx > W ? -W : 0]) { c.beginPath(); c.moveTo(x + ox, y); c.quadraticCurveTo(x + ox + dx * 0.5, y + dy * 0.5 + (R() - 0.5) * 8, x + ox + dx, y + dy); c.stroke(); } } c.globalAlpha = 1; });
const brickTex = () => canvasTex(256, 256, (c, W, H) => {
  const R = rnd(33); c.fillStyle = '#b9ad9c'; c.fillRect(0, 0, W, H);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 4; i++) { const x = i * 64 + (row % 2) * 32, v = R();
    c.fillStyle = `rgb(${132 + v * 44 | 0},${62 + v * 22 | 0},${46 + v * 16 | 0})`; c.fillRect(x + 2, row * 32 + 2, 60, 28); c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x + 2, row * 32 + 25, 60, 5); }
});
const NOISE = `varying vec3 vWw;
float wwh(float n){ return fract(sin(n * 91.345) * 47453.5); }
float wn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = wwh(i.x + i.y * 57.0), b = wwh(i.x + 1.0 + i.y * 57.0), c = wwh(i.x + (i.y + 1.0) * 57.0), d = wwh(i.x + 1.0 + (i.y + 1.0) * 57.0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
const worldPos = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWw = (modelMatrix * vec4(transformed, 1.0)).xyz;'); };
// Stående panel med lockläkt: en smal list över varje skarv med skugga intill, brädor i lite olika ton, solblekt upptill och smutsig nertill.
export function panelWood(mat, base = 0, plank = 0.2, around = 0) {   // around: antal brädor runt ett torn, där brädorna följer väggens lutning
  mat.userData.flat = false;
  mat.onBeforeCompile = s => {
    s.uniforms.uWB = { value: new THREE.Vector2(base, plank) }; worldPos(s);
    if (around) s.vertexShader = s.vertexShader.replace('varying vec3 vWw;', 'varying vec3 vWw; varying float vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl = uv.x * ' + around.toFixed(1) + ';');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uWB;\n' + (around ? 'varying float vPl;\n' : '') + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
      float pl = ${around ? 'vPl' : '(vWw.x + vWw.z) / uWB.y'}, pid = floor(pl), pf = fract(pl), bat = smoothstep(0.76, 0.785, pf) * (1.0 - smoothstep(0.975, 1.0, pf)), sh = smoothstep(0.66, 0.76, pf) * (1.0 - bat);
      float hgt = vWw.y - uWB.x, grain = 0.94 + 0.06 * sin(vWw.y * 9.0 + wwh(pid + 3.0) * 20.0);
      diffuseColor.rgb *= (0.86 + 0.2 * wwh(pid)) * (1.0 - 0.34 * sh) * (1.0 + 0.1 * bat) * grain * (0.9 + 0.2 * wn2(vWw.xz * 0.6 + vWw.y * 0.4));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.47, 0.43), smoothstep(1.1 + 0.6 * wwh(pid + 7.0), 0.0, hgt) * 0.6);`);
  };
  return mat;
}
let M = null;
// Materialen delas av alla hus.
// Rum bakom fönster och halvdörrar. Väggen är platt, men för varje bildpunkt räknas ut var blicken skulle träffa inne i rummet,
// så att man ser golv, väggar och bakvägg förskjutas när man rör sig. stall: box med halm och brädväggar. Annars ett rum med gardiner, bakom blankt glas.
function roomMat(stall) { const m = new THREE.MeshBasicMaterial({ color: '#ffffff' }); m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'rum' + stall; m.userData.noCast = true;
  m.onBeforeCompile = s => { s.uniforms.uNt = NIGHT; worldPos(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWn = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNt; varying vec3 vWn;\n' + NOISE).replace('#include <map_fragment>', `
      vec3 N = normalize(vWn), T = normalize(cross(vec3(0.0, 1.0, 0.0), N + vec3(0.0, 0.0, 1e-4))), V = normalize(vWw - cameraPosition); float nt = smoothstep(0.15, 0.7, uNt);
      vec2 sz = ${stall ? 'vec2(1.5, 2.5)' : 'vec2(1.05, 1.3)'}; vec3 o = vec3((vUv - 0.5) * sz, 0.0), d = vec3(dot(V, T), V.y, max(0.02, -dot(V, N))), hs = ${stall ? 'vec3(1.6, 1.35, 3.0)' : 'vec3(1.5, 1.25, 2.6)'};
      vec2 tw = abs((sign(d.xy) * hs.xy - o.xy) / (abs(d.xy) + 1e-4));  float tb = hs.z / d.z, t = min(tb, min(tw.x, tw.y)); vec3 p = o + d * t; float id = floor(dot(vWw, vec3(0.5))) ;
      vec3 col; float dep = p.z / hs.z;
${stall ? `      if (t == tw.y) { float st = wn2(vec2(p.x * 9.0 + p.z * 3.0, p.z * 34.0 + p.x * 11.0)); col = d.y < 0.0 ? vec3(0.62, 0.47, 0.2) * (0.45 + 0.8 * st) : vec3(0.1, 0.065, 0.04); }
      else { float bx = p.y * 5.2, g = smoothstep(0.0, 0.09, fract(bx)) * (0.75 + 0.4 * wwh(floor(bx) + 7.0)); col = vec3(0.36, 0.22, 0.12) * g * (0.75 + 0.5 * wn2(vec2((t == tb ? p.x : p.z) * 1.6, p.y * 26.0))); if (t == tb) { vec2 q = p.xy - vec2(0.55, 0.3); if (max(abs(q.x), abs(q.y)) < 0.32) col = (min(abs(q.x), abs(q.y)) < 0.025 ? vec3(0.4, 0.36, 0.3) : mix(vec3(0.85, 0.95, 1.05), vec3(0.03, 0.05, 0.12), nt)) * 1.5; } }
      vec3 day = vec3(1.0, 0.95, 0.86) * mix(0.75, 0.1, smoothstep(0.0, 0.85, dep)), lamp = vec3(1.0, 0.68, 0.34) * (0.35 + 0.9 * exp(-length(p - vec3(-0.6, 0.9, 1.6)) * 1.1));
      diffuseColor.rgb = col * mix(day * (0.8 + 0.25 * p.y), lamp, nt);` : `      if (t == tw.y) col = d.y < 0.0 ? vec3(0.34, 0.2, 0.11) * (0.8 + 0.3 * wwh(floor(p.x * 7.0))) : vec3(0.5, 0.48, 0.44);
      else { float hue = wwh(floor(vWw.x * 0.11) + floor(vWw.z * 0.13) * 7.0); col = mix(vec3(0.42, 0.36, 0.25), vec3(0.24, 0.32, 0.3), step(0.5, hue)) * (0.92 + 0.1 * step(0.5, fract((t == tb ? p.x : p.z) * 6.0))); if (p.y < -0.55) col = vec3(0.45, 0.43, 0.38); if (t == tb) { vec2 q = abs(p.xy - vec2(-0.3 + hue * 0.7, 0.15)); if (q.x < 0.36 && q.y < 0.27) col = max(q.x - 0.3, q.y - 0.21) > 0.0 ? vec3(0.3, 0.2, 0.08) : vec3(0.3, 0.42, 0.36); } }
      vec3 day = vec3(1.0, 0.96, 0.88) * mix(0.62, 0.16, smoothstep(0.0, 0.8, dep)), lamp = vec3(1.7, 1.12, 0.56) * (0.55 + 0.8 * exp(-length(p - vec3(0.3, 0.8, 1.3)) * 0.9));
      col *= mix(day, lamp, nt);
      // Vita gardiner strax innanför glaset, uppknutna åt sidorna.
      vec2 c = o.xy + d.xy / d.z * 0.09; float cx = abs(c.x) / sz.x * 2.0, ch = c.y / sz.y + 0.5, cw = 0.42 + 0.5 * pow(clamp(ch * 1.15 - 0.15, 0.0, 1.0), 2.2) + 0.1 * smoothstep(0.35, 0.0, ch); 
      float cur = smoothstep(1.0 - cw * 0.62, 1.0 - cw * 0.62 + 0.03, cx), fo = 0.78 + 0.22 * sin(c.x * 78.0 + ch * 3.0);
      col = mix(col, vec3(0.93, 0.9, 0.84) * fo * mix(vec3(0.62, 0.66, 0.7), vec3(1.25, 0.86, 0.5), nt), max(cur, smoothstep(0.86, 0.89, ch)) * 0.94);
      // Glaset speglar himmel, moln och en mörk trädlinje.
      vec3 R = reflect(V, N); float fr = 0.09 + 0.91 * pow(1.0 - d.z, 4.0), sk = smoothstep(-0.02, 0.05, R.y - 0.05 - 0.07 * wn2(vec2(atan(R.x, R.z) * 9.0, 1.0))); vec3 sky = mix(vec3(0.62, 0.78, 0.95), vec3(0.2, 0.42, 0.78), clamp(R.y * 1.6, 0.0, 1.0)); sky = mix(sky, vec3(1.0), smoothstep(0.5, 0.75, wn2(R.xz / (abs(R.y) + 0.25) * 2.2 + 5.0)) * 0.75);
      diffuseColor.rgb = mix(col, mix(vec3(0.09, 0.14, 0.07), sky, sk) * (1.0 - 0.93 * nt), clamp(fr + 0.13, 0.0, 1.0));`}`); };
  return m; }
export function mats() {
  if (M) return M;
  // flat: en enda färg och inget annat. Sådana delar får färgen i sina punkter och delar material, så att de ritas tillsammans.
  const L = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({ color: c, ...o }); m.userData.flat = Object.keys(o).every(k => k === 'side'); return m; }, two = { side: THREE.DoubleSide }, uv = (m, s) => { m.userData.uv = s; return m; };
  const roof = L('#ffffff', { map: tileTex() });
  roof.onBeforeCompile = s => { worldPos(s);   // mossa och väder i stora fläckar, så att taket inte ser nylagt ut
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace('#include <map_fragment>', `#include <map_fragment>
      float rw = wn2(vWw.xz * 0.45), rf = wn2(vWw.xz * 2.3 + 4.0), rm = smoothstep(0.5, 0.85, wn2(vWw.xz * 0.3 + 9.0)) * smoothstep(0.35, 0.75, rf) * 0.42;
      diffuseColor.rgb *= (0.8 + 0.28 * rw) * (0.9 + 0.2 * rf); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.17, 0.08), rm);`); };
  const glass = roomMat(false);
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd98a' }); glow.userData.noCast = true;
  const walls = new Map(), gt = grainTex(), W = (c, o = {}) => { const m = uv(L(c, { map: gt, ...o }), 1 / 1.3); m.userData.grain = true; return m; };
  M = { flat: [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ vertexColors: true, ...two })], trim: L('#f3efe6'), iron: L('#2b2a2c'), roof, under: L('#4a3a2c'), stone: uv(L('#ffffff', { map: stoneTex() }), 1 / 1.7), brick: uv(L('#ffffff', { map: brickTex() }), 1 / 1.1), glass, glow,
    wood: W('#8f6640'), door: W('#38573f'), dark: L('#3a2f2a'), box: roomMat(true), woodL: W('#c79c69'), hay: uv(L('#ffffff', { map: hayTex() }), 1 / 1.1), twine: L('#c8553a'), steel: new THREE.MeshStandardMaterial({ color: '#a4abb0', roughness: 0.38, metalness: 0.75 }), water: new THREE.MeshStandardMaterial({ color: '#2b3f45', roughness: 0.05 }), leaf: L('#3f8a3a', two), f1: L('#e58fb0', two), f2: L('#f2c230', two), f3: L('#f4f1ea', two), f4: L('#c93a2e', two), cloth: L('#e6dfcf', { side: THREE.DoubleSide }), shingle: L('#77706a', { map: tileTex() }),
    wall(col, base = 0, flat = false, around = 0) { const key = col + '|' + base + '|' + flat + '|' + around; if (!walls.has(key)) walls.set(key, panelWood(L(col, flat ? { side: THREE.DoubleSide } : {}), base, 0.2, around)); return walls.get(key); } };
  return M;
}
// En låda vars textur mäts i meter (s varv per meter). Med s = 0 täcker texturen varje sida en gång.
function mbox(w, h, d, s = 0, grain = false) {
  const g = new THREE.BoxGeometry(w, h, d); if (!s) return g;
  const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i, a = uv.getX(k) * dims[f][0] * s, b = uv.getY(k) * dims[f][1] * s; if (grain) { const o = (w * 7.3 + h * 3.1 + d * 5.7 + f * 0.37) % 1; if (dims[f][1] > dims[f][0]) uv.setXY(k, b + o, a * 2 + o); else uv.setXY(k, a + o, b * 2 + o); } else uv.setXY(k, a, b); }
  return g;
}
// Samlar delar per material och slår ihop dem när huset är klart.
export function kit() {
  const bins = new Map(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const k = { M: null,
    add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
      for (const a of Object.keys(geo.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') geo.deleteAttribute(a);
      _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s); if (k.M) _m.premultiply(k.M); geo.applyMatrix4(_m);
      if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(geo); return k; },
    box(w, h, d, mat, x, y, z, rx, ry, rz) { return k.add(mbox(w, h, d, mat.userData.uv || 0, mat.userData.grain), mat, x, y, z, rx, ry, rz); },
    cyl(rt, rb, h, mat, x, y, z, seg = 10, rx, ry, rz) { const g = new THREE.CylinderGeometry(rt, rb, h, seg), s = mat.userData.uv;
      if (s) { const uv = g.attributes.uv, n = (seg + 1) * 2; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * Math.PI * (rt + rb) * s, uv.getY(i) * h * s); }
      return k.add(g, mat, x, y, z, rx, ry, rz); },
    // Ett eget läge och en egen riktning för det som byggs härnäst (till exempel ett fönster på en vägg).
    local(x, y, z, ry = 0, fn, rx = 0) { const prev = k.M, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z); k.M = prev ? prev.clone().multiply(m) : m; fn(k); k.M = prev; return k; },
    build(parent, cast = true) { const out = [], flats = [0, 1].map(s => [...bins.keys()].filter(m => m.userData.flat && m.side === (s ? THREE.DoubleSide : THREE.FrontSide)));
      for (const s of [0, 1]) { const F = flats[s]; if (F.length < 2) continue; const all = []; for (const m of F) for (const g of bins.get(m)) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) m.color.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); all.push(g); }
        for (const m of F) bins.delete(m); bins.set(mats().flat[s], all); }
      for (const [mat, list] of bins) { const g = mergeGeometries(list, false); for (const x of list) x.dispose(); const o = new THREE.Mesh(g, mat); o.castShadow = cast && !mat.userData.noCast; o.receiveShadow = !mat.userData.noCast; parent.add(o); out.push(o); }
      bins.clear(); return out; } };
  return k;
}
// En höbal: lite knölig, med två snören runt och strån som sticker ut.
export function bale(k, x, y, z, ry = 0, w = 1.3, h = 0.75, d = 0.9) { const m = mats(), R = rnd(Math.abs(Math.round(x * 991 + y * 373 + z * 577)) + 11);
  k.local(x, y, z, ry, q => { const g = new THREE.BoxGeometry(w, h, d, 6, 4, 4), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, s = m.hay.userData.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, (ax > 0.5 ? Z : X) * s + 0.3, (ay > 0.5 ? Z : Y) * s + 0.1);
      const e = (Math.abs(X) > w * 0.49) + (Math.abs(Y) > h * 0.49) + (Math.abs(Z) > d * 0.49), c = e > 1 ? 0.955 : 1, j = 0.014 * Math.sin(X * 9 + Y * 13) * Math.sin(Z * 11 + X * 5); p.setXYZ(i, X * c + j, Y * c + j, Z * c + j); if (e > 1) { const L = Math.hypot(X / w, Y / h, Z / d); n.setXYZ(i, n.getX(i) * 0.6 + X / w / L * 0.6, n.getY(i) * 0.6 + Y / h / L * 0.6, n.getZ(i) * 0.6 + Z / d / L * 0.6); } }
    q.add(g, m.hay, 0, 0, 0); for (const e of [-1, 1]) for (const t of [-1, 1]) { q.box(0.012, h + 0.012, 0.012, m.twine, e * w * 0.24, 0, t * (d / 2 + 0.003)); q.box(0.012, 0.012, d + 0.012, m.twine, e * w * 0.24, t * (h / 2 + 0.003), 0); }
    const T = [], N = []; for (let i = 0; i < 90; i++) { const f = (R() * 5) | 0, a = R() - 0.5, b = R() - 0.5, P = f < 2 ? [a * w, h / 2, b * d] : f < 4 ? [a * w, b * h, (f === 2 ? 1 : -1) * d / 2] : [(R() > 0.5 ? 1 : -1) * w / 2, a * h, b * d], D = f < 2 ? [R() - 0.5, 0.5, R() - 0.5] : f < 4 ? [R() - 0.5, R() - 0.6, f === 2 ? 0.5 : -0.5] : [Math.sign(P[0]) * 0.5, R() - 0.6, R() - 0.5], l = 0.07 + R() * 0.13; T.push(P[0] - 0.004, P[1], P[2], P[0] + 0.004, P[1], P[2] + 0.003, P[0] + D[0] * l, P[1] + D[1] * l, P[2] + D[2] * l); for (let r = 0; r < 3; r++) N.push(0, 1, 0); }
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); t.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: T.length / 3 * 2 }, () => R()), 2)); q.add(t, m.hay, 0, 0, 0); }); return k; }
// En rundbal på sidan, med snurran synlig i gaveln.
export function roundBale(r = 0.62, l = 1.2) { const g = new THREE.CylinderGeometry(r, r, l, 28, 1), u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < u.count; i++) if (Math.abs(n.getY(i)) < 0.5) u.setXY(i, u.getX(i) * 3.5, u.getY(i)); return g; }
// En plåthink med vatten, band och handtag.
export function bucket(k, x, y, z, r = 0.2, h = 0.34) { const m = mats(); k.local(x, y, z, 0.6, q => { q.cyl(r, r * 0.76, h, m.steel, 0, h / 2, 0, 24); for (const t of [0.12, 0.98]) q.add(new THREE.TorusGeometry(r * (0.77 + 0.235 * t), 0.008, 6, 28), m.steel, 0, h * t, 0, Math.PI / 2); q.add(new THREE.CircleGeometry(r * 0.96, 24), m.water, 0, h + 0.002, 0, -Math.PI / 2); q.add(new THREE.TorusGeometry(r, 0.007, 6, 20, Math.PI), m.steel, 0, h * 0.96, 0, -1.15); q.add(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 10), m.woodL, 0, h * 0.96 + r * Math.cos(1.15), -r * Math.sin(1.15), 0, 0, Math.PI / 2); }); return k; }
// En rad pannor: tunn skiva vars ovansida visar en rad ur tegelmönstret.
function tileRow(len, depth, flip) {
  const g = new THREE.BoxGeometry(len, 0.05, depth), uv = g.attributes.uv, rep = len / 2.4;
  for (let i = 0; i < uv.count; i++) { const top = i >= 8 && i < 12; uv.setXY(i, uv.getX(i) * rep, top ? (flip ? 1 - uv.getY(i) : uv.getY(i)) : 0.5); }
  return g;
}
// Pulpettak, till exempel över en farstu. Byggs från väggen och lutar ner mot +z.
export function leanRoof(k, x, y, z, ry, w, d, pitch = 0.3) {
  const m = mats(), sn = Math.sin(pitch), cs = Math.cos(pitch), n = Math.max(2, Math.round(d / 0.36)), rd = d / n;
  k.local(x, y, z, ry, q => { q.box(w, 0.07, d + 0.06, m.under, 0, -(d / 2) * sn, (d / 2) * cs, pitch);
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * rd; q.add(tileRow(w, rd + 0.08, false), m.roof, 0, -s * sn + 0.1 * cs, s * cs + 0.1 * sn, pitch - 0.075); }
    q.box(w, 0.14, 0.05, m.trim, 0, -d * sn - 0.02, d * cs + 0.02); for (const e of [-1, 1]) q.box(0.06, 0.18, d + 0.1, m.trim, e * (w / 2 - 0.02), -(d / 2) * sn, (d / 2) * cs, pitch); });
}
// Sadeltak med nocken längs x. y0 är väggens överkant, half är halva husbredden och rise är höjden upp till nocken.
export function gableRoof(k, cx, y0, half, rise, len, o = {}) {
  const m = mats(), over = o.over ?? 0.45, slope = Math.atan2(rise, half), L = Math.hypot(rise, half) + over, sn = Math.sin(slope), cs = Math.cos(slope), top = y0 + rise, cz = o.cz || 0;
  const n = Math.round(L / (o.rd || 0.4)), rd = L / n;
  for (const sg of [-1, 1]) {
    k.box(len, 0.1, L + 0.1, m.under, cx, top - (L / 2) * sn, cz + sg * (L / 2) * cs, sg * slope);
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * rd; k.add(tileRow(len, rd + 0.08, sg < 0), m.roof, cx, top - s * sn + 0.12 * cs, cz + sg * (s * cs + 0.12 * sn), sg * (slope - 0.075)); }
    for (const e of [-1, 1]) k.box(0.07, 0.24, L + 0.16, m.trim, cx + e * (len / 2 - 0.02), top - (L / 2) * sn + 0.02, cz + sg * (L / 2) * cs, sg * slope);   // vindskivor
    k.box(len, 0.18, 0.05, m.trim, cx, top - L * sn - 0.02, cz + sg * (L * cs + 0.02));                                                             // takfotsbräda
    if (o.gutter !== false) {
      k.cyl(0.075, 0.075, len - 0.1, m.iron, cx, top - L * sn - 0.06, cz + sg * (L * cs + 0.1), 7, 0, 0, Math.PI / 2);
      const wz = (o.wallZ ?? half) + 0.09, gy = top - L * sn - 0.1, gz = L * cs + 0.1, yb = (o.ground ?? 0) + 0.2, dl = Math.hypot(gz - wz, 0.5);
      for (const e of o.pipes || [-1, 1]) { const px = cx + e * (len / 2 - (o.gable ?? 0.4) - 0.22);
        k.cyl(0.05, 0.05, dl, m.iron, px, gy - 0.25, cz + sg * (gz + wz) / 2, 6, Math.atan2(sg * (gz - wz), 0.5));
        k.cyl(0.05, 0.05, gy - 0.5 - yb, m.iron, px, (gy - 0.5 + yb) / 2, cz + sg * wz, 6); }
    }
  }
  for (let x = -len / 2 + 0.2; x < len / 2; x += 0.4) k.cyl(0.15, 0.2, 0.45, m.roof, cx + x, top + 0.2, cz, 8, 0, 0, Math.PI / 2);   // nockpannor
}
// Fönster med vita foder, spröjs och fönsterbleck. Byggs med utsidan mot +z; ry vrider det till rätt vägg.
export function windowAt(k, x, y, z, ry, w, h, o = {}) {
  const m = mats();
  k.local(x, y, z, ry, q => {
    q.box(w, h, 0.04, m.glass, 0, 0, 0.0);
    for (const s of [-1, 1]) q.box(0.1, h + 0.1, 0.09, m.trim, s * (w / 2 + 0.05), 0, 0.03);
    q.box(w + 0.34, 0.13, 0.11, m.trim, 0, h / 2 + 0.065, 0.04); q.box(w + 0.44, 0.05, 0.16, m.trim, 0, h / 2 + 0.15, 0.06); q.box(w + 0.3, 0.07, 0.2, m.trim, 0, -h / 2 - 0.035, 0.07);
    const [nx, ny] = o.bars || [2, 2];
    for (let i = 1; i < nx; i++) q.box(i * 2 === nx ? 0.07 : 0.04, h, 0.05, m.trim, -w / 2 + (w * i) / nx, 0, 0.03);
    for (let i = 1; i < ny; i++) q.box(w, 0.04, 0.05, m.trim, 0, -h / 2 + (h * i) / ny, 0.03);
    if (o.shutters) for (const s of [-1, 1]) { const sw = w / 2 + 0.02, sx = s * (w / 2 + 0.12 + sw / 2);
      q.box(sw, h + 0.06, 0.04, o.shutters, sx, 0, 0.02); for (const yy of [-0.3, 0.3]) q.box(sw - 0.06, 0.08, 0.03, m.trim, sx, yy * h, 0.05); }
    if (o.flowers) { q.box(w + 0.2, 0.22, 0.3, m.wood, 0, -h / 2 - 0.22, 0.2);
      const nf = Math.round(w / 0.17); for (let i = 0; i < nf; i++) { const fx = -w / 2 + 0.06 + (i * (w - 0.12)) / (nf - 1), up = (i * 7) % 3 * 0.05;
        leaves(q, fx, -h / 2 - 0.13, 0.2 + ((i * 3) % 2) * 0.06, 0.15, 8); flower(q, [m.f1, m.f2, m.f3, m.f4][(i * 5 + (o.seed || 0)) % 4], fx, -h / 2 + 0.02 + up, 0.24, 0.075, i); flower(q, [m.f1, m.f3][(i + (o.seed || 0)) % 2], fx + 0.05, -h / 2 - 0.03 + up * 0.5, 0.33, 0.055, i + 9); } }
  }, o.rx || 0);
}
// Runt fönster i gaveln.
export function roundWindow(k, x, y, z, ry, r) {
  const m = mats();
  k.local(x, y, z, ry, q => { q.cyl(r, r, 0.04, m.glass, 0, 0, 0, 20, Math.PI / 2); q.add(new THREE.TorusGeometry(r + 0.03, 0.07, 6, 22), m.trim, 0, 0, 0.03); q.box(r * 2, 0.05, 0.05, m.trim, 0, 0, 0.03); q.box(0.05, r * 2, 0.05, m.trim, 0, 0, 0.03); });
}
// Brädörr med reglar, snedsträva, smidda gångjärn och handtag. y är dörrens underkant.
export function doorAt(k, x, y, z, ry, w, h, mat, o = {}) {
  const m = mats();
  k.local(x, y, z, ry, q => {
    const n = Math.max(3, Math.round(w / 0.2)), pw = w / n; for (let i = 0; i < n; i++) q.box(pw - 0.012, h, 0.05, mat, -w / 2 + pw * (i + 0.5), h / 2, 0.01);
    const lg = o.ledge || mat; for (const f of [0.2, 0.8]) q.box(w - 0.06, 0.13, 0.035, lg, 0, h * f, 0.05);
    const dl = Math.hypot(w - 0.2, h * 0.6 - 0.13); q.box(dl, 0.11, 0.03, lg, 0, h * 0.5, 0.048, 0, 0, Math.atan2(h * 0.6 - 0.13, w - 0.2));
    for (const f of [0.2, 0.8]) { q.box(Math.min(0.6, w * 0.6), 0.055, 0.02, m.iron, -w / 2 + Math.min(0.6, w * 0.6) / 2, h * f, 0.075); q.cyl(0.035, 0.035, 0.12, m.iron, -w / 2 + 0.02, h * f, 0.075, 6); }
    q.box(0.05, 0.2, 0.03, m.iron, w / 2 - 0.12, h * 0.47, 0.075); q.add(new THREE.TorusGeometry(0.06, 0.014, 5, 10), m.iron, w / 2 - 0.12, h * 0.42, 0.1);
    if (o.casing !== false) { for (const s of [-1, 1]) q.box(0.12, h + 0.06, 0.09, m.trim, s * (w / 2 + 0.06), h / 2 + 0.03, 0.02); q.box(w + 0.36, 0.14, 0.11, m.trim, 0, h + 0.07, 0.03); q.box(w + 0.46, 0.05, 0.16, m.trim, 0, h + 0.16, 0.05); }
  }, o.rx || 0);
}
// Smidd lykta på en arm ut från väggen.
export function lanternAt(k, x, y, z, ry) {
  const m = mats();
  k.local(x, y, z, ry, q => { q.box(0.04, 0.04, 0.42, m.iron, 0, 0.32, 0.2); q.box(0.03, 0.34, 0.03, m.iron, 0, 0.16, 0.02); q.box(0.03, 0.12, 0.03, m.iron, 0, 0.26, 0.38);
    q.box(0.17, 0.24, 0.17, m.glow, 0, 0.06, 0.38); q.add(new THREE.ConeGeometry(0.17, 0.12, 4), m.iron, 0, 0.24, 0.38, 0, Math.PI / 4); q.box(0.2, 0.03, 0.2, m.iron, 0, -0.07, 0.38);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) q.box(0.02, 0.26, 0.02, m.iron, a * 0.085, 0.06, 0.38 + b * 0.085); });
}
// Skorsten i tegel med krage och två rökrör.
export function chimneyAt(k, x, y, z, h) {
  const m = mats(); k.box(0.72, h, 0.6, m.brick, x, y + h / 2, z); k.box(0.86, 0.12, 0.74, m.brick, x, y + h - 0.2, z); k.box(0.8, 0.07, 0.68, m.stone, x, y + h + 0.035, z);
  for (const s of [-1, 1]) k.cyl(0.09, 0.11, 0.3, m.roof, x + s * 0.16, y + h + 0.2, z, 8);
}
// Vedtrave: kluvna klabbar staplade mot väggen, med ändträet utåt.
export function woodStack(k, x, y, z, ry, w, h) {
  const m = mats(), R = rnd(5 + Math.round(w * 10));
  k.local(x, y, z, ry, q => { for (const s of [-1, 1]) q.box(0.08, h + 0.2, 0.08, m.wood, s * (w / 2 + 0.05), (h + 0.2) / 2, 0.2);
    for (let yy = 0.09; yy < h; yy += 0.17) for (let xx = -w / 2 + 0.1 + (Math.round(yy * 10) % 2) * 0.08; xx < w / 2 - 0.05; xx += 0.18) q.cyl(0.075 + R() * 0.02, 0.085, 0.42, R() > 0.5 ? m.woodL : m.wood, xx, yy, 0.21 + R() * 0.03, 6, Math.PI / 2); });
}
// En blomma med fem kronblad och öga, och en bladtuva med spetsiga blad.
export function flower(k, mat, x, y, z, s = 0.08, seed = 0) { const m = mats(), P = [], N = [], R = rnd(((x * 977 + y * 313 + z * 571 + seed * 37) | 0) + 9), rx = -0.95 + R() * 0.7, ry = R() * 6.28;
  for (let i = 0; i < 5; i++) { const a = i * 1.2566, c = Math.cos(a), n = Math.sin(a), q = (u, v, h) => { P.push((c * u - n * v) * s, (n * u + c * v) * s, h * s); N.push(-(c * u - n * v) * 0.35, -(n * u + c * v) * 0.35, 0.9); }; q(0.1, 0, 0); q(0.72, -0.42, 0.22); q(1.06, 0, 0.12); q(0.1, 0, 0); q(1.06, 0, 0.12); q(0.72, 0.42, 0.22); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  k.add(g, mat, x, y, z, rx, ry); const e = new THREE.SphereGeometry(s * 0.24, 6, 4); k.add(e, mat === m.f2 ? m.f4 : m.f2, x + Math.sin(ry) * s * 0.1, y + s * 0.12, z + Math.cos(ry) * s * 0.1); }
export function leaves(k, x, y, z, r = 0.12, n = 9) { const m = mats(), P = [], N = [], R = rnd(((x * 733 + y * 191 + z * 449) | 0) + 5);
  for (let i = 0; i < n; i++) { const a = R() * 6.28, up = 0.25 + R() * 0.9, c = Math.cos(a), s = Math.sin(a), l = r * (0.8 + R() * 0.6), w = l * 0.3, H = Math.sin(up) * l, O = Math.cos(up) * l; const v = (u, b, h) => { P.push(c * O * u - s * w * b, H * h, s * O * u + c * w * b); N.push(c * 0.4, 0.9, s * 0.4); }; v(0.05, 0, 0); v(0.6, 1, 0.62); v(1.15, 0, 0.8); v(0.05, 0, 0); v(1.15, 0, 0.8); v(0.6, -1, 0.62); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); k.add(g, m.leaf, x, y, z); }
// Tunna med blommor.
export function flowerTub(k, x, y, z, seed = 0) {
  const m = mats(); k.cyl(0.3, 0.25, 0.42, m.wood, x, y + 0.21, z, 10); for (const yy of [0.1, 0.33]) k.add(new THREE.TorusGeometry(0.29, 0.015, 4, 12), m.iron, x, y + yy, z, Math.PI / 2);
  k.add(new THREE.CircleGeometry(0.28, 12), m.under, x, y + 0.4, z, -Math.PI / 2);
  for (let i = 0; i < 12; i++) { const a = i * 2.4 + seed, r = Math.sqrt(i / 12) * 0.27, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r; leaves(k, fx, y + 0.38, fz, 0.2, 8); flower(k, [m.f1, m.f2, m.f3, m.f4][(i * 3 + seed) % 4], fx * 1.0 + Math.cos(a) * 0.03, y + 0.6 - r * 0.45 + (i % 3) * 0.04, fz + Math.sin(a) * 0.03, 0.08, i); }
}
// Brunnen: tre varv huggen sten, vindspel med rep och hink, och ett litet tegeltak på stolpar.
export function wellAt(k, x, y, z, ry = 0) { const m = mats(), R = rnd(77);
  k.local(x, y, z, ry, q => { for (let c = 0; c < 4; c++) for (let i = 0; i < 13; i++) { const a = (i + (c % 2) * 0.5) / 13 * 6.2832, w = 0.47 + R() * 0.03, r = 0.98 + (R() - 0.5) * 0.035, g = new THREE.BoxGeometry(w, 0.262, 0.32, 2, 2, 1), p = g.attributes.position, u = g.attributes.uv; for (let j = 0; j < p.count; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j), e = Math.max(Math.abs(X) / w, Math.abs(Y) / 0.262) > 0.49 && Z > 0; p.setZ(j, Z - (e ? 0.035 : 0) - X * X * 0.5); u.setXY(j, 0.03 + (X / w + 0.5) * 0.1 + ((i * 7 + c * 3) % 9) * 0.1, 0.04 + (Y / 0.262 + 0.5) * 0.15 + (c % 4) * 0.25); } g.computeVertexNormals(); q.add(g, m.stone, Math.sin(a) * r, -0.12 + c * 0.27, Math.cos(a) * r, 0, a); }
    q.add(new THREE.RingGeometry(0.8, 1.17, 40), m.stone, 0, 0.955, 0, -Math.PI / 2); q.add(new THREE.CylinderGeometry(1.17, 1.17, 0.09, 40, 1, true), m.stone, 0, 0.91, 0); q.add(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 24, 1, true).scale(-1, 1, 1), m.dark, 0, 0.35, 0); q.add(new THREE.CircleGeometry(0.8, 24), m.water, 0, 0.15, 0, -Math.PI / 2);
    for (const s of [-1, 1]) { q.box(0.15, 2.2, 0.15, m.wood, s * 1.0, 1.55, 0); for (const t of [-1, 1]) q.box(0.08, 0.62, 0.08, m.wood, s * 1.0, 2.35, t * 0.24, t * 0.75); q.box(0.12, 0.12, 1.3, m.wood, s * 1.0, 2.6, 0); }
    q.cyl(0.1, 0.1, 1.85, m.woodL, 0, 1.75, 0, 14, 0, 0, Math.PI / 2); for (let i = 0; i < 9; i++) q.add(new THREE.TorusGeometry(0.112, 0.017, 5, 14), m.cloth, -0.17 + i * 0.034, 1.75, 0, 0, Math.PI / 2);
    q.box(0.04, 0.34, 0.05, m.iron, 1.13, 1.88, 0); q.cyl(0.022, 0.022, 0.24, m.wood, 1.24, 2.03, 0, 8, 0, 0, Math.PI / 2); q.cyl(0.014, 0.014, 0.55, m.cloth, 0.02, 1.47, 0.11, 6);
    bucket(q, 0.02, 0.86, 0.11, 0.17, 0.28); gableRoof(q, 0, 2.6, 0.62, 0.5, 2.5, { over: 0.22, rd: 0.24, gutter: false }); }); }
// Bänk i trä.
export function benchAt(k, x, y, z, ry) {
  const m = mats(); k.local(x, y, z, ry, q => { for (const dz of [0.08, 0.24, 0.4]) q.box(1.7, 0.04, 0.13, m.woodL, 0, 0.46, dz); for (const dy of [0.72, 0.9]) q.box(1.7, 0.12, 0.035, m.woodL, 0, dy, 0.02);
    for (const s of [-1, 1]) { q.box(0.07, 0.98, 0.07, m.wood, s * 0.78, 0.49, 0.02); q.box(0.07, 0.46, 0.07, m.wood, s * 0.78, 0.23, 0.42); q.box(0.06, 0.06, 0.46, m.wood, s * 0.78, 0.43, 0.22); } });
}
// Vindflöjel med en häst som visar vindens håll.
export function vaneAt(k, x, y, z) {
  const m = mats(); k.cyl(0.025, 0.035, 1.5, m.iron, x, y + 0.75, z, 6); k.add(new THREE.SphereGeometry(0.07, 8, 6), m.iron, x, y + 0.5, z);
  k.box(0.9, 0.025, 0.025, m.iron, x, y + 0.75, z); k.box(0.025, 0.025, 0.9, m.iron, x, y + 0.75, z);
  const s = new THREE.Shape(); [[-0.42, 0.02], [-0.2, 0.06], [-0.26, 0.26], [-0.1, 0.3], [0.12, 0.3], [0.2, 0.44], [0.3, 0.52], [0.34, 0.44], [0.44, 0.36], [0.4, 0.3], [0.3, 0.32], [0.24, 0.2], [0.3, 0.02], [0.24, 0.02], [0.16, 0.16], [-0.08, 0.16], [-0.14, 0.02], [-0.2, 0.02], [-0.2, 0.14], [-0.3, 0.1], [-0.4, 0.14]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  k.add(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), m.iron, x, y + 0.95, z - 0.01, 0, 0.5); k.box(1.0, 0.03, 0.03, m.iron, x, y + 0.95, z, 0, 0.5);
}

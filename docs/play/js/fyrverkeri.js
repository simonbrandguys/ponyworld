// Nyårsfyrverkerier på himlen under ett dygn. När varje raket skjuts räknas fram ur klockan, så att alla spelare ser samma
// raketer samtidigt utan att servern behöver säga något. De slutar av sig själva när tiden är ute.
// Allt som rör sig räknas på grafikkortet: alla raketer ritas med ett anrop, och all rök och allt sken med ett till.
import * as THREE from 'three';
import { cloudTex, FYRLJUS } from './himmel.js?v=1798890353';
import { bang, mortar, loadBooms } from './audio.js?v=1798890353';

export const FYR = { from: Date.UTC(2027, 0, 1, 12, 0), to: Date.UTC(2027, 0, 2, 15, 30) };
export const fyrPa = ms => ms >= FYR.from && ms < FYR.to;

const DAY = 1500e3, SHOW = 24e3, MAX = 44, SMOKE = 11;   // ett dygn i spelet, en omgång raketer, högst så många på en gång, rökens livstid i sekunder
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix32 = n => { let x = Math.imul(n ^ 0x51ed270b, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return x >>> 0; };
const rnd = s => { let a = mix32(s); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// Hur mörk himlen är: 0 på dagen, 1 på natten.
const darkAt = tod => Math.min(1, sm(0.84, 0.965, tod) + sm(0.06, 0.02, tod));

// Sorterna. k: luftens bromsning, life: hur länge de lyser, size: bredd i meter. Hur gnistorna faller (G) och svansens längd i sekunder (T) står i programmet för gnistorna.
const PION = 0, PIL = 1, RING = 2, PALM = 3, DUBBEL = 4, KNASTER = 5, SKO = 6;
const KIND = [
  { k: 1.9, life: 2.5, size: 118 }, { k: 1.25, life: 5.4, size: 122 }, { k: 2.1, life: 2.5, size: 112 },
  { k: 1.5, life: 3.1, size: 120 }, { k: 1.9, life: 2.8, size: 128 }, { k: 1.7, life: 3.3, size: 114 }, { k: 2.3, life: 3.2, size: 100 }];
const GULD = [1, 0.5, 0.11], VIT = [1, 0.86, 0.68];
const COL = [[1, 0.09, 0.07], [0.1, 0.95, 0.22], [0.1, 0.3, 1], [0.72, 0.14, 1], [1, 0.16, 0.5], [0.08, 0.85, 0.95], GULD, [1, 0.3, 0.03], [0.55, 1, 0.08], [1, 0.1, 0.85], [0.3, 0.12, 1], [0.75, 0.86, 1]];

// Omgång nummer n: från vilket håll, när och vilka raketer. Samma nummer ger alltid samma omgång.
const SITES = [0.35, 1.5, 2.45, 3.6, 4.55, 5.6];   // platserna runt horisonten där folk skjuter
function makeShow(n) {
  const R = rnd(n), t0 = n * SHOW, tod = (t0 / DAY) % 1, dark = darkAt(tod), mid = Math.min(tod, 1 - tod) * DAY < SHOW * 1.1, L = [];   // mid: spelets tolvslag
  if (!mid && R() < 0.24 * (1 - dark)) return L;
  const cnt = mid ? 36 : Math.round(3 + R() * 2 + dark * 19), two = mid || R() < 0.35 + dark * 0.5, a = Math.floor(R() * 6), b = (a + 1 + Math.floor(R() * 5)) % 6, burst = R() < 0.4;
  for (let i = 0; i < cnt; i++) {
    const r = R(), kind = mid && i % 6 === 2 ? SKO : r < 0.25 ? PION : r < 0.42 ? PIL : r < 0.54 ? RING : r < 0.68 ? PALM : r < 0.84 ? DUBBEL : r < 0.95 ? KNASTER : SKO, K = KIND[kind];
    const site = mid || dark > 0.5 ? (a + i * (i % 3 ? 1 : 2)) % 6 : two && i % 2 ? b : a, az = SITES[site] + (R() - 0.5) * 0.42, dist = 600 + R() * 340, big = 0.82 + R() * 0.4, c = Math.floor(R() * COL.length);
    const gold = kind === PIL || (kind === PALM && R() < 0.6) || kind === SKO, A = gold ? GULD : COL[c], B = kind === PIL ? (R() < 0.65 ? COL[c] : GULD) : kind === SKO ? GULD : kind === KNASTER ? VIT : COL[(c + 1 + Math.floor(R() * (COL.length - 1))) % COL.length];
    // Ibland skjuts de i en tät salva, annars jämnt utspridda.
    const u = burst && !mid ? 0.1 + 0.16 * i / cnt * 2 + (i > cnt / 2 ? 0.4 : 0) : (i + 0.15 + R() * 0.7) / cnt, rise = 1.9 + R() * 0.7;
    L.push({ id: n * 32 + i, t: t0 + u * SHOW, rise, x: Math.sin(az) * dist, z: Math.cos(az) * dist, y: dist * (0.24 + R() * 0.17), dist, kind, size: K.size * 1.25 * big, life: K.life * (0.92 + R() * 0.16), A, B, seed: R() * 100, whistle: R() < 0.25 });
  }
  return L;
}
const shows = new Map();
function showAt(n) { let s = shows.get(n); if (!s) { if (shows.size > 8) shows.clear(); shows.set(n, s = makeShow(n).filter(r => fyrPa(r.t))); } return s; }
// Alla raketer som är i luften just nu, den äldsta först.
function live(ms, out) { out.length = 0; const n = Math.floor(ms / SHOW); for (let i = n - 1; i <= n; i++) for (const r of showAt(i)) { const age = (ms - r.t) / 1000 - r.rise; if (age >= -r.rise && age < SMOKE) out.push(r); } return out; }

const COMMON = `attribute vec4 iO, iA, iB, iC; uniform float uDark, uHaze;
vec4 proj(vec3 p){ vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.0); return c; }
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
// Lyskraften under en raketexplosions liv: 1 i början, 0 när allt har slocknat.
float glow(float t, float life){ return smoothstep(life, life * 0.5, t); }
`;
export function buildFyrverkeri(scene, lite, touch) {
  const none = { update() {}, mesh: null }; if (Date.now() >= FYR.to) return none;
  const STARS = lite ? 64 : touch ? 100 : 180, SEG = lite ? 5 : 8, R = rnd(4711);
  const inst = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const A = { iO: inst(4), iA: inst(4), iB: inst(4), iC: inst(4) };
  // iO: läge sett från kameran och ålder i sekunder (under noll på väg upp). iA: färg och sort. iB: andra färgen och storlek. iC: livstid, stigtid, frö, bromsning.
  const gS = new THREE.InstancedBufferGeometry(), gR = new THREE.InstancedBufferGeometry();
  { const D = [], Q = [], S = [], ix = [], ga = Math.PI * (3 - Math.sqrt(5)); let v = 0;
    for (let i = 0; i < STARS; i++) { const y = 1 - 2 * (i + 0.5) / STARS, q = Math.sqrt(1 - y * y), d = [Math.cos(i * ga) * q + (R() - 0.5) * 0.16, y + (R() - 0.5) * 0.16, Math.sin(i * ga) * q + (R() - 0.5) * 0.16], r = [R(), R(), R()];
      for (let s = 0; s <= SEG; s++) { for (const e of [-1, 1]) { D.push(...d); Q.push(...r, i); S.push(s / SEG, e); } if (s < SEG) ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 2; } }
    gS.setAttribute('position', new THREE.Float32BufferAttribute(D, 3)); gS.setAttribute('aR', new THREE.Float32BufferAttribute(Q, 4)); gS.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); gS.setIndex(ix); }
  const PUFF = lite ? 2 : touch ? 4 : 6, DIS = 2;   // DIS: skenet i diset framför kullarna, i två lager
  { const P = [], Q = [], ix = []; for (let i = 0; i <= PUFF + DIS; i++) { const r = [R(), R(), R()], v = i * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, i); Q.push(...r); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); }
    gR.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gR.setAttribute('aR', new THREE.Float32BufferAttribute(Q, 3)); gR.setIndex(ix); }
  for (const g of [gS, gR]) { for (const k in A) g.setAttribute(k, A[k]); g.instanceCount = 1; A.iO.array[3] = 1e3; }
  const U = { uDark: { value: 0 }, uHaze: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 }, uAmb: { value: new THREE.Color() }, uFade: { value: 1 }, uN: { value: cloudTex(lite) } };
  // Färgerna läggs på så att de både kan lysa upp mörkret och synas mot en ljus daghimmel: alfa säger hur mycket av himlen som täcks.
  const opt = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U };
  const star = new THREE.ShaderMaterial({ ...opt, vertexShader: COMMON + `attribute vec4 aR; attribute vec2 aS; uniform vec2 uRes; uniform float uPx; varying vec3 vC; varying float vA, vE;
float K, G, T, sp; vec3 dir;
vec3 pos(float t){ float e = 1.0 - exp(-K * t); return dir * sp * e - vec3(0.0, G * (t / K - e / (K * K)), 0.0) + vec3(1.1, 0.0, 0.6) * t; }
// Raketens väg upp: snabb först och långsammare mot toppen, med en liten slingring.
vec3 climb(float u){ float q = 1.0 - pow(1.0 - clamp(u, 0.0, 1.0), 1.8), s = iC.z; vec3 side = normalize(vec3(-iO.z, 0.0, iO.x)); return vec3(0.0, -(1.0 - q) * (iO.y + 12.0), 0.0) + side * ((1.0 - q) * (h1(s) - 0.5) * 70.0 + sin(u * 17.0 + s) * 0.9 * u); }
void main(){
  float age = iO.w, ty = floor(iA.w + 0.5), L = iC.x, i = aR.w, s = aS.x, N = ${STARS}.0; vec3 O = iO.xyz, p0, p1; vec4 cl; float w = 1.0, br = 0.0; vC = iA.rgb; vE = aS.y;
  if (age < 0.0) {
    // På väg upp: en ljus kärna med svans, och gnistor som lossnar och blir efter.
    if (i > 13.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float u = (age + iC.y) / iC.y, lag = i < 0.5 ? 0.0 : (0.1 + 0.9 * aR.x) * 0.34, len = i < 0.5 ? 0.3 : 0.05, a = u - lag - s * len, b = a - len * 0.12; vec3 dr = i < 0.5 ? vec3(0.0) : (vec3(aR.y, 0.0, aR.z) - 0.5) * vec3(26.0, 0.0, 26.0) * lag - vec3(0.0, 34.0 * lag * lag, 0.0);
    p0 = O + climb(a) + dr; p1 = O + climb(b) + dr; if (i > 0.5) p1.y -= 1.2;
    br = (i < 0.5 ? 2.6 * pow(1.0 - s, 1.6) : 1.5 * (1.0 - s) * (1.0 - lag / 0.36) * (0.4 + 0.6 * h1(i + floor(age * 20.0)))) * smoothstep(0.0, 0.08, a) * smoothstep(0.0, -0.12, age); vC = vec3(1.0, 0.62, 0.26); w = i < 0.5 ? 1.25 - 0.6 * s : 0.8;
  } else {
    float life = L * (0.78 + 0.34 * aR.y); if (age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    dir = position; sp = iB.w * (0.9 + 0.16 * aR.x); K = iC.w; G = 6.0; T = 0.42; vec3 c2 = iB.rgb; float gl = 0.0, sw = 0.55;
    if (ty == 1.0) { G = 13.0; T = 1.7; sp *= 0.72 + 0.4 * aR.z; gl = 1.0; sw = 0.5; }
    else if (ty == 2.0) { G = 4.5; T = 0.3; if (i < N * 0.72) { float a = i / (N * 0.72) * 6.28318, q = iC.z; vec3 ax = normalize(vec3(h1(q) - 0.5, 0.9, h1(q + 3.0) - 0.5)), e1 = normalize(cross(ax, vec3(0.3, 0.1, 1.0))), e2 = cross(ax, e1); dir = e1 * cos(a) + e2 * sin(a) + position * 0.02; sp = iB.w * 1.12; sw = 9.0; } else { sp *= 0.42; vC = c2; sw = 9.0; } }
    else if (ty == 3.0) { G = 9.0; T = 1.1; float m = mod(i, 12.0), y = 0.86 - 1.3 * (m + 0.5) / 12.0, q = sqrt(1.0 - y * y), a = m * 2.39996 + iC.z; dir = vec3(cos(a) * q, y, sin(a) * q) + position * 0.075; sp = iB.w * (0.66 + 0.42 * fract(i / 12.0 / 1.618 + aR.x * 0.4)); gl = 0.5; sw = 9.0; }
    else if (ty == 4.0) { G = 5.5; T = 0.36; if (mod(i, 3.0) < 0.5) { sp *= 0.5; vC = c2; c2 = iA.rgb; } sw = 0.6; }
    else if (ty == 5.0) { G = 7.0; T = 0.55; sw = 0.5; }
    else if (ty == 6.0) { G = 2.6; T = 0.07; vec3 rt = normalize(vec3(-O.z, 0.0, O.x)); float row = mod(i, 2.0), a = (floor(i / 2.0) / (N * 0.5 - 1.0) * 2.0 - 1.0) * 2.55, r = row < 0.5 ? 1.0 : 0.74; dir = rt * sin(a) * r * 0.86 + vec3(0.0, cos(a) * r * 1.08, 0.0) + position * 0.012; sp = iB.w; sw = 9.0; }   // en lyckohästsko
    float ts = max(0.0, age - s * min(T, age)), dt = T / ${SEG}.0 * 0.5; p0 = O + pos(ts); p1 = O + (ts > dt ? pos(ts - dt) : pos(ts + dt)); if (ts <= dt) p1 = 2.0 * p0 - p1;
    float q = age / life; br = smoothstep(1.0, 0.55, q) * mix(pow(1.0 - s, 1.15), 1.0 - s, gl) * 2.6;
    vC = mix(vC, c2, smoothstep(sw - 0.06, sw + 0.06, q));
    float hot = exp(-age * 5.0); vC = mix(vC, vec3(1.0, 0.95, 0.86), min(1.0, hot + 0.1 * smoothstep(0.25, 0.0, s))); br *= 1.0 + 1.6 * hot;
    // Glitter: gnistorna i svansen tänds och släcks var för sig.
    if (gl > 0.0) { float tw = h1(i * 7.1 + floor(ts * 16.0) * 3.3 + floor(age * 14.0)); br *= mix(1.0, 0.3 + 1.3 * tw * tw, gl * smoothstep(0.0, 0.25, s) * smoothstep(0.3, 1.2, age)); vC = mix(vC, vec3(0.95, 0.3, 0.06), 0.55 * s * smoothstep(0.3, 1.0, q)); }
    if (ty == 5.0 && q > 0.5) { float c = h1(i * 3.7 + floor(age * 17.0 + aR.z * 5.0)); br = (c > 0.72 ? 3.0 : 0.12) * smoothstep(1.02, 0.85, q) * (1.0 - s); vC = vec3(1.0, 0.9, 0.7); }   // knastret: små vita blixtar på slutet
    w = (1.15 - 0.65 * s) * (0.8 + 0.5 * aR.x) * (ty == 3.0 ? 1.5 : 1.0) * (1.0 - 0.3 * q);
  }
  cl = proj(p0); vec4 c1 = proj(p1); vec2 d = (cl.xy / cl.w - c1.xy / c1.w) * uRes; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0, 1.0);
  float px = max(1.5, uPx * mix(2.9, 2.2, uDark) * w * 800.0 / length(O)); cl.xy += (vec2(-d.y, d.x) * aS.y + d * (s < 0.01 ? 0.8 : 0.0)) * px / uRes * 2.0 * cl.w;
  cl.z = cl.w * 0.99999; if (cl.w < 0.01) cl = vec4(2.0, 2.0, 2.0, 1.0); gl_Position = cl;
  vA = br * smoothstep(-0.005, 0.045, p0.y / length(p0)) * (1.0 - 0.45 * uHaze);
}`, fragmentShader: `uniform float uDark, uFade; varying vec3 vC; varying float vA, vE; void main(){
  float e = exp(-vE * vE * 4.5) - 0.011, a = clamp(e * vA, 0.0, 1.0) * uFade; if (a < 0.003) discard;
  vec3 c = vC * mix(1.15, 1.05, uDark) * mix(1.0, max(1.0, e * vA), 0.32) + vec3(0.2, 0.17, 0.12) * max(0.0, e * vA - 2.6) * uDark;
#ifdef TONE_MAPPING
  c *= mix(1.0, 0.5, uDark);   // utan efterbehandling bleknar starka färger, så där hålls de mörkare
#endif
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * mix(0.9, 0.7, uDark));
}` });
  const rok = new THREE.ShaderMaterial({ ...opt, vertexShader: COMMON + `attribute vec3 aR; uniform vec3 uAmb; varying vec2 vP, vU; varying vec3 vC; varying float vA, vG;
void main(){
  float age = iO.w, L = iC.x, n = position.z; bool dis = n > ${PUFF}.5; if (age < 0.0 || age > ${SMOKE}.0 || ((n < 0.5 || dis) && age > L) || (dis && uDark < 0.02)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 O = iO.xyz, c = O; float r; vP = position.xy; vG = n < 0.5 ? 1.0 : dis ? 2.0 : 0.0; float lit = glow(age, L), fl = exp(-age * 5.0);
  if (n < 0.5) {
    // Skenet: en kort blixt och sedan ett svagt ljus i luften runt gnistorna.
    r = iB.w * (1.7 + 0.8 * uHaze + 0.5 * fl); c.y -= age * 3.0; vC = mix(iA.rgb, vec3(1.0, 0.92, 0.8), 0.25 + 0.6 * fl); vA = (fl * 0.75 + lit * 0.17) * mix(0.3, 1.0, uDark) * smoothstep(0.0, 0.03, age + 0.012);
  } else if (dis) {
    // Ljuset sprids i luften mellan oss och raketen: ett brett sken på riktigt avstånd, så att det lägger sig framför kullar och skog långt bort.
    float far = n < ${PUFF + 1}.5 ? 150.0 : 380.0, k = far / length(O); c = O * k; c.y *= 0.62; r = iB.w * 2.9 * k; vC = mix(iA.rgb, vec3(1.0, 0.9, 0.75), 0.12 + 0.4 * fl); vA = (fl * 0.5 + lit * 0.5) * (0.085 + 0.16 * uHaze) * uDark * uDark;
  } else {
    // Röken: tussar som växer, driver med vinden och lyses upp av raketens färg.
    float q = age / ${SMOKE}.0; vec3 d = normalize(aR - 0.5) * (0.3 + 0.55 * aR.y); c += d * iB.w * (1.0 - exp(-age * 2.2)) + vec3(4.2, -0.9, 2.3) * age * (0.75 + 0.5 * aR.x);
    r = iB.w * (0.3 + 0.22 * aR.z + 0.5 * (1.0 - exp(-age * 0.45))); vC = uAmb + (iA.rgb * 0.75 + 0.1) * lit * lit * mix(0.15, 0.3, uDark); vA = smoothstep(0.0, 0.5, age) * pow(1.0 - q, 1.6) * mix(0.62, 0.42, uDark);
  }
  float an = aR.x * 6.28 + age * 0.03 * (aR.y - 0.5); vU = mat2(cos(an), sin(an), -sin(an), cos(an)) * position.xy * 0.24 + aR.yz + iC.z * 0.37;
  vec4 cl = projectionMatrix * vec4(mat3(viewMatrix) * c + vec3(position.xy * r, 0.0), 1.0); if (!dis) cl.z = cl.w * 0.99999; if (cl.w < 1.0) cl = vec4(2.0, 2.0, 2.0, 1.0); gl_Position = cl;
  if (!dis) vA *= smoothstep(-0.01, 0.08, c.y / length(c));
}`, fragmentShader: `uniform sampler2D uN; uniform float uDark, uFade; varying vec2 vP, vU; varying vec3 vC; varying float vA, vG; void main(){
  float r = length(vP); if (r > 1.0) discard; float a, cov;
  if (vG > 1.5) { float k = 1.0 - r * r; a = k * k * k * vA; cov = 0.0; }
  else if (vG > 0.5) { float k = 1.0 - r; a = (k * k * k * 0.75 + 0.5 * exp(-r * r * 60.0)) * vA; cov = 0.0; }
  else { vec4 n = texture2D(uN, vU); float q = 1.0 - r * r; a = smoothstep(0.12, 0.85, q * (0.1 + 1.35 * n.r) - (1.0 - n.g) * 0.34 * (1.2 - q)) * vA; cov = 1.0; }
  a *= uFade; if (a < 0.002) discard; gl_FragColor = vec4(vC, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * cov);
}` });
  const mR = new THREE.Mesh(gR, rok), mS = new THREE.Mesh(gS, star); mR.renderOrder = -9; mS.renderOrder = -8;   // före vattnet, så att sjön ligger framför
  for (const m of [mR, mS]) { m.frustumCulled = false; m.visible = false; scene.add(m); }
  const L = [], res = new THREE.Vector2(), light = new THREE.Color(), now = new THREE.Color(), top = []; let prev = 0, done = false;
  return { mesh: mS, light, list: L, showAt,
    // hide: 0 ute, 1 inne i en stuga eller grotta. hemi: himlens ljus, som får en svag ton av raketerna när det är mörkt.
    update(camera, renderer, { tod, hide = 0, haze = 0, sound = true, hemi = null, horizon = null, yaw = 0, dt = 0.016 }) {
      if (done) return; const ms = Date.now(); live(ms, L);
      if (ms > FYR.to && !L.length) { done = true; FYRLJUS.on.value = 0; for (const m of [mR, mS]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } return; }
      while (L.length > MAX) L.shift();
      if (sound) loadBooms();
      // Ljudet kommer efter ljuset, som på riktigt. Var fliken gömd hoppas det man missade över.
      if (sound && prev && ms > prev && ms - prev < 1000) for (const r of L) { const dl = r.dist * 1.7, hit = t => t > prev && t <= ms, near = 800 / r.dist, pan = Math.sin(Math.atan2(r.x, r.z) - yaw) * -0.6;
        if (hit(r.t + dl * 0.5)) mortar(near, pan, hide, r.whistle); if (hit(r.t + r.rise * 1000 + dl)) bang(r.kind === KNASTER, near * r.size / 148, pan, hide); }
      prev = ms; const vis = L.length > 0 && hide < 0.5; mR.visible = mS.visible = vis; now.setRGB(0, 0, 0); if (!vis) { light.setRGB(0, 0, 0); FYRLJUS.on.value = 0; gR.instanceCount = gS.instanceCount = 1; return; }
      const dark = darkAt(tod); U.uDark.value = dark; U.uHaze.value = Math.min(1, haze); U.uFade.value = 1 - hide * 2; renderer.getDrawingBufferSize(res); U.uRes.value.copy(res); U.uPx.value = res.y / 900;
      if (horizon) U.uAmb.value.copy(horizon).multiplyScalar(0.9).addScalar(0.02 + 0.2 * (1 - dark));
      const put = (a, i, x, y, z, w) => { const d = a.array, o = i * 4; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; };
      // De som fortfarande lyser ligger först, så att gnistorna bara räknas för dem. Av resten syns bara röken.
      let n = 0; top.length = 0; for (const r of L) { r.age = (ms - r.t) / 1000 - r.rise; r.e = r.age > 0 && r.age < r.life ? Math.min(1, r.age * 10) * (0.25 * sm(r.life, r.life * 0.5, r.age) + 0.75 * Math.exp(-r.age * 1.3)) * dark * dark : 0; if (r.e > 0.01) top.push(r); if (r.age < r.life * 1.13) n++; }
      L.sort((a, b) => (a.age < a.life * 1.13 ? 0 : 1) - (b.age < b.life * 1.13 ? 0 : 1) || a.t - b.t);
      L.forEach((r, i) => { put(A.iO, i, r.x, r.y, r.z, r.age); put(A.iA, i, ...r.A, r.kind); put(A.iB, i, ...r.B, r.size); put(A.iC, i, r.life, r.rise, r.seed, KIND[r.kind].k); now.r += (r.A[0] + 0.12) * r.e; now.g += (r.A[1] + 0.12) * r.e; now.b += (r.A[2] + 0.12) * r.e; });
      for (const k in A) A[k].needsUpdate = true; gR.instanceCount = L.length; gS.instanceCount = Math.max(1, n);
      // De starkaste lyser upp molnen runt sig, och alla tillsammans färgar marken och diset. Ljuset på marken jämnas ut, så att det aldrig blinkar.
      top.sort((a, b) => b.e - a.e); FYRLJUS.on.value = top.length && hide < 0.5 ? 1 : 0; for (let i = 0; i < 4; i++) { const r = top[i], d = FYRLJUS.dir.value[i], c = FYRLJUS.col.value[i]; if (r) { d.set(r.x, r.y, r.z).normalize(); c.setRGB(...r.A).addScalar(0.1).multiplyScalar(r.e * (i === 3 ? sm(0, 0.1, r.e) : 1)); } else c.setRGB(0, 0, 0); }
      const m = Math.max(now.r, now.g, now.b, 1.2); now.multiplyScalar(1 / m * (1 - hide)); light.lerp(now, 1 - Math.exp(-Math.min(0.1, dt) * 5));
      if (hemi) { hemi.color.r += light.r * 0.42; hemi.color.g += light.g * 0.42; hemi.color.b += light.b * 0.42; } if (horizon) { horizon.r += light.r * 0.045; horizon.g += light.g * 0.045; horizon.b += light.b * 0.045; }
    } };
}

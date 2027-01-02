// Himlen och vattnet. Molnen har riktig höjd: varje bildpunkt går en kort väg genom molnlagret, så att molnen får platta
// undersidor, bulliga toppar, skuggsida och ljusa kanter mot solen. Allt brus ligger färdigräknat i två små bilder som kan
// upprepas utan skarv. Det är både snabbare och mer detaljerat än att räkna bruset på nytt i varje bildpunkt.
import * as THREE from 'three';
import './farg.js';
import { clamp } from './util.js?v=1798898220';
import { DAL, DAL_GLSL } from './dalar.js?v=1798898220';

const h2 = (x, y, s) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// Mjukt brus och cellbrus med hela perioder, så att bilden går att lägga kant i kant.
function soft(u, v, px, py, s) { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10);
  const a = i % px, b = (i + 1) % px, c = j % py, d = (j + 1) % py, p = h2(a, c, s), q = h2(b, c, s), r = h2(a, d, s), t = h2(b, d, s); return p + (q - p) * f + (r - p + (p - q - r + t) * f) * g; }
function cells(u, v, p, s) { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
  for (let m = -1; m < 2; m++) for (let n = -1; n < 2; n++) { const ci = (i + n + p) % p, cj = (j + m + p) % p, dx = i + n + h2(ci, cj, s) - x, dy = j + m + h2(ci, cj, s + 57) - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return [Math.sqrt(a), Math.sqrt(b)]; }
function tex(N, f) { const L = [], lo = [1e9, 1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9, -1e9], d = new Uint8Array(N * N * 4);
  for (let y = 0, k = 0; y < N; y++) for (let x = 0; x < N; x++, k++) { const v = f(x / N, y / N, x, y); L.push(v); for (let c = 0; c < 4; c++) { if (v[c] < lo[c]) lo[c] = v[c]; if (v[c] > hi[c]) hi[c] = v[c]; } }
  for (let k = 0; k < L.length; k++) for (let c = 0; c < 4; c++) d[k * 4 + c] = Math.round((L[k][c] - lo[c]) / (hi[c] - lo[c]) * 255);
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.userData = { lo, hi }; return t; }
// Nyårsraketernas ljus på molnen: riktning och färg för de fyra starkaste. Tänds av fyrverkeri.js, och kostar inget när inget lyser.
export const FYRLJUS = { on: { value: 0 }, dir: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 1, 0)) }, col: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) } };
let CT = null, WT = null;
// r: molnens stora form, g: små bulor, b: fjädermoln högt upp, a: var på himlen det är tätt eller glest.
export function cloudTex(lite) { return CT ||= tex(lite ? 256 : 512, (u, v) => {
  const w1 = 1 - cells(u, v, 6, 1)[0], w2 = 1 - cells(u, v, 13, 2)[0], w3 = 1 - cells(u, v, 27, 3)[0], p = soft(u, v, 5, 5, 4) * 0.6 + soft(u, v, 11, 11, 5) * 0.4;
  const g = (1 - cells(u, v, 16, 7)[0]) * 0.5 + (1 - cells(u, v, 33, 8)[0]) * 0.32 + (1 - cells(u, v, 61, 9)[0]) * 0.2;
  let q = 0, a = 0.5; const wu = u + 0.05 * soft(u, v, 4, 4, 11), wv = v + 0.09 * soft(u, v, 3, 3, 12); for (let o = 0; o < 5; o++) { q += a * soft(((wu % 1) + 1) % 1, ((wv % 1) + 1) % 1, 2 << o, 6 << o, 20 + o); a *= 0.62; }
  return [p * 0.62 + w1 * 0.4 + w2 * 0.2 + w3 * 0.1, g, q, soft(u, v, 3, 3, 30) * 0.65 + soft(u, v, 7, 7, 31) * 0.35]; }); }
// rg: vågornas lutning, b: vågornas höjd, a: ljusnätet på botten.
export function waveTex(lite) { if (WT) return WT; const N = lite ? 128 : 256, H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N; let s = 0, a = 1; for (let o = 0; o < 4; o++) { const n = soft(u, v, 5 << o, 4 << o, 40 + o); s += a * (1 - Math.abs(n * 2 - 1)); a *= 0.46; } H[y * N + x] = s; }
  const at = (x, y) => H[((y + N) % N) * N + (x + N) % N], k = N / 14;
  const t = tex(N, (u, v, x, y) => { const c = cells(u, v, 7, 60), e = cells(u, v, 11, 61); return [clamp((at(x + 1, y) - at(x - 1, y)) * k, -1, 1), clamp((at(x, y + 1) - at(x, y - 1)) * k, -1, 1), at(x, y), Math.exp(-(c[1] - c[0]) * 7) * 0.7 + Math.exp(-(e[1] - e[0]) * 8) * 0.4]; });
  t.anisotropy = lite ? 2 : 8; return WT = t; }

// ---------- Himlen ----------
export function buildSky(scene, q) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: { STEPS: q > 1 ? 13 : q ? 8 : 5, ...(q ? { SUNTAP: 1 } : {}) },
    uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
      uLit: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uTime: { value: 0 }, uCover: { value: 0.5 }, uNight: { value: 0 }, uN: { value: cloudTex(!q) }, uFyr: FYRLJUS.on, uFyrD: FYRLJUS.dir, uFyrC: FYRLJUS.col },
    // Himlen läggs längst bak i djupled och ritas efter allt annat, så att molnen bara räknas där de syns.
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.9999999; }',
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunCol, uLit, uDark, uFyrD[4], uFyrC[4]; uniform float uTime, uCover, uNight, uFyr; uniform sampler2D uN; varying vec3 vDir;
float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float cover, wind, wide;
// Molnets täthet i en punkt: h = 0 vid undersidan, 1 vid den högsta toppen.
float dens(vec2 p, float h, float lod){
  float top = (textureLod(uN, p * 0.17, lod).r * 0.72 + wide - cover) * 3.4 - h * h * 0.95; if (top < 0.02) return 0.0;
  float e = textureLod(uN, p * 0.61 + vec2(h * 0.13, -wind * 0.7), lod + 0.6).g;
  return clamp((top - (1.0 - e) * (0.16 + 0.5 * h)) * 2.3, 0.0, 1.0) * smoothstep(-0.02, 0.1, h);
}
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.0), s = max(dot(d, uSun), 0.0);
  vec3 c = mix(uHor, uTop, 1.0 - exp(-h * 3.0));
  c = mix(c, uTop * 0.72, smoothstep(0.35, 1.0, h) * 0.45);               // djupare färg rakt upp
  c = mix(c, uHor * 1.05, exp(-h * 13.0) * 0.6);                          // dis vid horisonten
  c += uSunCol * (pow(s, 6.0) * 0.13 + pow(s, 48.0) * 0.2) * (1.0 - 0.55 * uNight);
  vec3 disc = uSunCol * (smoothstep(0.99972, 0.99987, s) * 5.0 + pow(s, 700.0) * 1.1) * (1.0 - uNight);
  vec3 star = vec3(0.0);
  if (uNight > 0.01 && d.y > 0.0) {
    vec2 sv = d.xz / (d.y + 0.35);
    // Vintergatan: ett ljust stråk med mörka moln i.
    float ax = dot(d, normalize(vec3(0.62, 0.35, -0.7))), mw = exp(-ax * ax * 16.0), dust = textureLod(uN, sv * 0.42, 1.0).b, dg = textureLod(uN, sv * 0.9 + 0.4, 1.0).r;
    star += vec3(0.50, 0.56, 0.86) * mw * (0.05 + 0.34 * smoothstep(0.35, 0.8, dg)) * smoothstep(0.75, 0.35, dust);
    for (int i = 0; i < 2; i++) { vec2 su = sv * (i == 0 ? 95.0 : 210.0), ce = floor(su); float hs = hash(ce + float(i) * 91.0), th = i == 0 ? 0.985 : 0.955 - 0.06 * mw; if (hs > th) {
        vec2 o = vec2(hash(ce + 3.1), hash(ce + 8.7)) * 0.6 + 0.2; float r = length(fract(su) - o), b = pow((hs - th) / (1.0 - th), 2.2);
        star += mix(vec3(1.0, 0.86, 0.7), vec3(0.72, 0.84, 1.0), hash(ce + 5.5)) * (smoothstep(0.2, 0.02, r) * (0.35 + 1.7 * b) + (i == 0 ? smoothstep(0.5, 0.0, r) * b * 0.4 : 0.0)) * (0.7 + 0.3 * sin(uTime * (1.5 + hs * 40.0) + hs * 900.0)); } }
    // Ibland ett stjärnfall.
    float ft = fract(uTime / 27.0), fk = floor(uTime / 27.0); vec2 fa = vec2(hash(vec2(fk, 1.0)) - 0.5, hash(vec2(fk, 7.0)) - 0.5) * 1.6;
    if (ft < 0.035) { float q = ft / 0.035; for (int i = 0; i < 6; i++) { vec2 sp = fa + vec2(0.9, 0.35) * (q - float(i) * 0.02); star += smoothstep(0.012, 0.0, length(sv - sp)) * (1.0 - float(i) * 0.15) * 1.6; } }
    star *= smoothstep(0.02, 0.3, d.y);
    // Månen: ett klot med hav och kratrar, och en mjuk gård runt om.
    vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), uSun)), my = cross(uSun, mx); vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.042; float mr = length(mp);
    if (s > 0.9 && mr < 1.15) { float z = sqrt(max(0.0, 1.0 - mr * mr)), mk = smoothstep(1.02, 0.97, mr); vec2 mt = mp / (1.0 + z) * 0.16 + 0.2;
      float ma = textureLod(uN, mt, 0.0).a, mc = textureLod(uN, mt * 1.7, 0.0).g; disc += vec3(1.0, 0.97, 0.9) * (0.55 + 0.75 * z) * (0.62 + 0.38 * smoothstep(0.62, 0.38, ma)) * (0.8 + 0.3 * mc) * mk * 1.25; star *= 1.0 - mk; }
    disc += vec3(0.5, 0.6, 0.9) * (pow(s, 260.0) * 0.34 + pow(s, 40.0) * 0.1);
    disc *= uNight;
  }
  float A = 0.0; vec3 cc = vec3(0.0);
  if (d.y > 0.012) {
    float ov = clamp((0.62 - uCover) / 0.32, 0.0, 1.0); cover = mix(0.79, 0.45, pow(ov, 0.8)); wind = uTime * 0.0016;
    vec2 b = d.xz / (d.y + 0.13), sx = uSun.xz; float lod = clamp(log2(length(b) * 0.7), 0.0, 3.0);
    // Fjädermoln högt upp, tunna och utdragna.
    vec2 cu = d.xz / (d.y + 0.3); float ci = texture2D(uN, vec2(cu.x * 0.8 + cu.y * 0.5, cu.y - cu.x * 0.45) * 0.16 + uTime * 0.0007).b;
    ci = smoothstep(0.5, 1.0, ci) * smoothstep(0.03, 0.3, d.y) * (0.3 + 0.1 * ov) * (1.0 - 0.6 * uNight); c = mix(c, uLit * 1.02 + uSunCol * pow(s, 8.0) * 0.4, ci);
    star *= 1.0 - ci;
    float jt = (0.2 + 0.4 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))), T = 1.0, silver = pow(s, 10.0) * 0.9 + pow(s, 90.0) * 1.2;
    vec2 pos = b * 0.92 + uTime * vec2(0.008, 0.003), lean = b * 0.46 / (1.0 + length(b) * 0.28);
    wide = textureLod(uN, (pos + lean * 0.4) * 0.047 + 0.31, 0.0).a * 0.5;
    // Tom himmel: titta på tre ställen längs vägen, och gå bara igenom lagret om det finns något där.
    vec4 pr = vec4(textureLod(uN, pos * 0.17, 1.5).r, textureLod(uN, (pos + lean * 0.33) * 0.17, 1.5).r, textureLod(uN, (pos + lean * 0.66) * 0.17, 1.5).r, 0.0);
    if ((max(pr.x, max(pr.y, pr.z)) + 0.07) * 0.72 + wide > cover) for (int i = 0; i < STEPS; i++) {
      float hh = (float(i) + jt) / float(STEPS); vec2 p = pos + lean * hh; float a = dens(p, hh, lod);
      if (a > 0.01) {
#ifdef SUNTAP
        vec2 so = vec2(textureLod(uN, (p + sx * 0.2) * 0.17, lod + 0.5).r, textureLod(uN, (p + sx * 0.46) * 0.17, lod + 1.0).r) * 0.72 + wide - cover;
        vec2 sq = clamp((so * 3.4 - 0.25 - vec2(hh + 0.16, hh + 0.3) * vec2(hh + 0.16, hh + 0.3) * 0.95 - vec2(hh * 0.25)) * 2.3, 0.0, 1.0); float sh = sq.x * 0.65 + sq.y * 0.35;
#else
        float sh = clamp((textureLod(uN, (p + sx * 0.3) * 0.17, lod + 1.0).r * 0.72 + wide - cover) * 3.0 - hh, 0.0, 1.0);
#endif
        float li = exp(-sh * 1.9) * (0.4 + 0.6 * smoothstep(0.0, 0.55, hh));
        vec3 e = mix(uDark, uLit * 1.12, li) + uSunCol * silver * (1.0 - a) * (0.4 + li);
        float k = 1.0 - exp(-a * 9.0 / float(STEPS) * 1.9); cc += e * k * T; T *= 1.0 - k; if (T < 0.03) break;
      }
    }
    A = 1.0 - T; if (A > 0.001) cc /= A;
    cc = mix(uHor * 1.02, cc, smoothstep(0.0, 0.3, d.y) * 0.75 + 0.25 * smoothstep(0.0, 0.08, d.y));   // molnen bleknar bort mot horisonten
    A *= smoothstep(0.012, 0.09, d.y) * 0.97;
  }
  // Raketerna lyser upp molnen runt sig, tydligast där molnet är tätt, och svagt diset vid horisonten.
  if (uFyr > 0.5) { vec3 fl = vec3(0.0), fh = vec3(0.0); for (int i = 0; i < 4; i++) { float q = 1.0 - max(dot(d, uFyrD[i]), 0.0); fl += uFyrC[i] * (exp(-q * 26.0) * 0.5 + exp(-q * 5.0) * 0.12); fh += uFyrC[i] * exp(-q * 9.0); }
    cc += fl * (0.2 + 0.7 * min(0.45, dot(cc, vec3(0.34)))); c += fl * 0.07 + fh * 0.12 * exp(-h * 7.0); }
  c = mix(c + star * uNight + disc, cc + disc * 0.06, A);
  c += (hash(gl_FragCoord.xy * 1.37) - 0.5) / 255.0;                       // tar bort ränder i mjuka toningar
  gl_FragColor = vec4(c, 1.0);
#include <farg_fragment>
#include <colorspace_fragment>
}`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 48, 28), mat);
  sky.renderOrder = 50; sky.frustumCulled = false;
  scene.add(sky);
  return { sky, mat };
}

// ---------- Vattnet ----------
// flod: rinnande vatten. Det speglar bara himlen och strandens färg, men krusningarna och strimmorna följer strömmen (aFl: meter längs, meter tvärs, riktning).
export function waterMat(WU, flat, mirror, lite, flod) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: { ...(lite ? { LITE: 1 } : {}), ...(flod ? { FLOD: 1 } : {}) }, uniforms: { ...WU, ...DAL, uWv: { value: waveTex(lite) }, uN: { value: cloudTex(lite) }, uFlat: { value: flat }, uDy: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) }, uMirror: { value: mirror ? 1 : 0 }, uFo: { value: new THREE.Vector4(0, 0, 1, 0) }, uStn: { value: [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3(0, 0, 0)) } },
    vertexShader: '#ifdef FLOD\nattribute vec4 aFl; varying vec4 vFl;\n#endif\nattribute float aDepth; uniform float uFlat, uDy; varying vec3 vWp; varying float vDepth; void main(){\n#ifdef FLOD\nvFl = aFl;\n#endif\n vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; vDepth = uFlat > 0.5 ? 1.2 : aDepth + uDy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${DAL_GLSL}uniform vec3 uTop, uHor, uSun, uSunCol; uniform vec4 uTint; uniform float uTime, uReflOn, uMirror, uWind, uRain; uniform vec4 uFo; uniform vec3 uStn[8]; uniform sampler2D uReflTex, uWv, uN; uniform mat4 uReflVP; varying vec3 vWp; varying float vDepth;
#ifdef FLOD
varying vec4 vFl;
#endif
// Regndroppar på ytan: en ring i varje ruta som växer och dör ut, i två lager med olika takt.
vec2 drops(vec2 p, float t){ vec2 o = vec2(0.0); for (int i = 0; i < 2; i++) { vec2 q = p * (i == 0 ? 1.5 : 2.3) + float(i) * 7.3, c = floor(q); vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5);
  float a = fract(t * 1.1 + h.z); vec2 d = fract(q) - 0.3 - 0.4 * h.xy; float r = length(d) + 1e-4; o += d / r * sin((r - a * 0.42) * 52.0) * smoothstep(0.07, 0.0, abs(r - a * 0.42)) * (1.0 - a) * smoothstep(0.46, 0.3, r); } return o; }
void main(){
  float t = uTime, dist = length(cameraPosition - vWp); vec3 V = (cameraPosition - vWp) / dist; vec2 p = vWp.xz;
  // Den lilla vågen vid kanten: vattnet drar sig sakta fram och tillbaka över stranden.
  float edge = texture2D(uWv, p * 0.045 + t * 0.006).b, dep = vDepth + (edge - 0.55) * 0.07 + 0.025 * sin(t * 0.9 + edge * 9.0);
  if (dep < 0.0) discard;
  // Krusningar i tre storlekar som glider åt olika håll, med stråk av lugnare vatten emellan.
  float calm = 0.45 + 0.8 * smoothstep(0.3, 0.7, texture2D(uN, p * 0.0032 + t * 0.0011).a);
  vec2 g = (texture2D(uWv, p * 0.027 + t * vec2(0.0065, 0.004)).rg - 0.5) * 0.6 + (texture2D(uWv, p.yx * 0.067 - t * vec2(0.013, 0.006)).rg - 0.5).yx * 0.75;
#ifndef LITE
  g += (texture2D(uWv, p * 0.23 + t * vec2(-0.02, 0.031)).rg - 0.5) * 0.6 * smoothstep(70.0, 6.0, dist);
#endif
  g *= calm * (0.35 + 0.65 * smoothstep(0.0, 0.8, dep));
#ifdef FLOD
  // Strömmen: avlånga krusningar som glider nedströms, fortast i mitten. Två lager med olika fart gör att mönstret aldrig fryser eller upprepas.
  vec2 fd = normalize(vFl.zw), fl = vec2(vFl.y, vFl.x); float str = smoothstep(0.05, 0.9, dep);
  vec2 s1f = texture2D(uWv, vec2(fl.x * 0.085, (fl.y - t * 1.5) * 0.034)).rg - 0.5, s2f = texture2D(uWv, vec2(fl.x * 0.19 + 0.4, (fl.y - t * 2.1) * 0.075)).rg - 0.5;
  vec2 fg = s1f * 1.1 + s2f * 0.6 * smoothstep(70.0, 8.0, dist); g = g * 0.45 + (vec2(-fd.y, fd.x) * fg.x + fd * fg.y) * (0.45 + 0.55 * str);
  float strim = smoothstep(0.5, 0.78, texture2D(uWv, vec2(fl.x * 0.13, (fl.y - t * 1.9) * 0.02)).b * 0.62 + texture2D(uWv, vec2(fl.x * 0.3, (fl.y - t * 2.2) * 0.045)).a * 0.5);
#endif
  if (uRain > 0.01 && dist < 45.0) g += drops(p, t) * uRain * 1.5 * smoothstep(45.0, 15.0, dist);
  float ws = uWind * smoothstep(1200.0, 1400.0, vWp.z), crest = 0.0;
  if (ws > 0.01) { float q1 = vWp.z * 0.24 + vWp.x * 0.05 + 4.0 * texture2D(uN, p * 0.0052).a - t * 1.5; g.y += cos(q1) * ws * 0.55; g *= 1.0 + 0.5 * ws; crest = sin(q1); }
  // Vattenfallets skum: det kokar där vattnet landar, drar ut i strimmor och ringar och löses upp.
  float fa = 0.0; if (uFo.w > 0.5) { vec2 q = p - uFo.xy; q.x = sign(q.x) * max(abs(q.x) - uFo.z, 0.0); float r = length(q * vec2(1.0, q.y < 0.0 ? 1.5 : 0.8)); if (r < 26.0) { float an = atan(p.y - uFo.y, p.x - uFo.x) / 6.28318;
    float s1 = texture2D(uN, vec2(an * 3.0, r * 0.035 - t * 0.045), 0.0).g, s2 = texture2D(uN, p * 0.11 + vec2(t * 0.03, -t * 0.05), 0.0).g, s3 = texture2D(uN, p * 0.31 - t * 0.06, 0.0).r, sk = s1 * 0.5 + s2 * 0.32 + s3 * 0.3;
    fa = smoothstep(0.0, 0.34, sk - 0.16 - 0.048 * r) * smoothstep(20.0, 4.0, r); fa = max(fa, smoothstep(4.2, 1.2, r + s2 * 2.2)); g += q / max(r, 0.4) * sin(r * 2.6 - t * 5.5) * 0.7 * smoothstep(17.0, 2.0, r) + (vec2(s2, s3) - 0.5) * 2.2 * smoothstep(9.0, 1.0, r); } }
  // Skumkragen runt stenar som sticker upp.
  if (uStn[0].z > 0.01 && dist < 90.0) for (int i = 0; i < 8; i++) if (uStn[i].z > 0.01) { float r = (length(p - uStn[i].xy) - uStn[i].z) / clamp(uStn[i].z * 1.5, 0.3, 1.0); if (r < 1.6) { float n = texture2D(uN, p * 0.42 + vec2(t * 0.05, -t * 0.03), 0.0).g; fa = max(fa, smoothstep(0.42, 0.0, r - n * 0.5) * smoothstep(0.1, 0.5, uStn[i].z) * 0.85 + smoothstep(0.1, 0.0, abs(r - 0.62 - 0.16 * sin(t * 1.3 + uStn[i].x))) * smoothstep(0.35, 0.65, n) * 0.5); } }
  vec3 N = normalize(vec3(g.x * 0.2, 1.0, g.y * 0.2));
  float far = smoothstep(40.0, 420.0, dist); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), far * 0.55));
  float fres = 0.025 + 0.975 * pow(1.0 - max(dot(N, V), 0.0), 5.0); fres *= 1.0 - 0.28 * far;   // långt bort lutar vågorna mot en och speglar mindre
  vec3 R = reflect(-V, N); R.y = abs(R.y); float h = R.y;
  vec3 sky = mix(uHor, uTop, 1.0 - exp(-h * 3.0));
  { vec2 q = R.xz / (h + 0.13) * 0.92 + t * vec2(0.008, 0.003); float m = texture2D(uN, q * 0.17, 1.5).r * 0.72 + texture2D(uN, q * 0.047 + 0.31, 1.5).a * 0.5; sky = mix(sky, mix(uHor, vec3(max(uHor.r, max(uHor.g, uHor.b))), 0.6) * 1.05, smoothstep(0.66, 0.9, m) * 0.5 * smoothstep(0.02, 0.2, h)); }   // molnen anas i ytan
  if (uReflOn * uMirror > 0.004) { vec4 rc = uReflVP * vec4(vWp + vec3(N.x, 0.0, N.z) * min(3.4, 0.6 + dist * 0.09), 1.0); vec2 ru = rc.xy / rc.w * 0.5 + 0.5; vec2 rb = smoothstep(vec2(0.0), vec2(0.04), ru) * smoothstep(vec2(1.0), vec2(0.96), ru); if (rc.w > 0.0) sky = mix(sky, texture2D(uReflTex, clamp(ru, 0.002, 0.998)).rgb, 0.92 * uReflOn * rb.x * rb.y); }   // spegelbilden av världen
  float day = clamp(dot(uHor, vec3(0.4)), 0.12, 1.0);
#ifdef FLOD
  sky = mix(vec3(0.13, 0.19, 0.1) * day, sky, 0.3 + 0.7 * smoothstep(0.03, 0.3, h + g.y * 0.05)); fres *= 0.8;   // strandens gröna skugga i ytan, utan att världen ritas en gång till
#endif
  // Ju djupare, desto mer av botten försvinner i vattnets egen färg: klart vid kanten, grönt och sedan djupblått.
  vec3 deep = mix(vec3(0.10, 0.27, 0.24), vec3(0.02, 0.105, 0.15), smoothstep(0.1, 3.0, dep)); deep = mix(deep, uTint.rgb, uTint.a) * day;
  float body = 1.0 - exp(-dep * 1.7);
  // Solgatan: tusentals små blänk, inte en slät fläck.
  vec3 Hv = normalize(uSun + V); float nh = max(dot(N, Hv), 0.0), gl = texture2D(uWv, p * 0.31 + t * 0.021).b * texture2D(uWv, p.yx * 0.27 - t * 0.017).b;
  vec3 spec = uSunCol * (pow(nh, 420.0) * 2.6 + pow(nh, 90.0) * 0.5 * smoothstep(0.24, 0.5, gl) * (1.0 + 2.0 * smoothstep(0.42, 0.6, gl)));
  spec += uSunCol * vec3(0.05, 0.12, 0.08) * pow(max(dot(-V, uSun), 0.0), 3.0) * max(g.y + g.x, 0.0) * body;
#ifndef LITE
  // Ljusnätet på botten där vattnet är grunt.
  float cau = min(texture2D(uWv, p * 0.095 + t * 0.011).a, texture2D(uWv, p * 0.083 - t * vec2(0.012, 0.007)).a);
  vec3 cl = uSunCol * smoothstep(0.12, 0.5, cau) * smoothstep(0.05, 0.3, dep) * smoothstep(1.5, 0.4, dep) * 0.5 * smoothstep(60.0, 15.0, dist);
#else
  vec3 cl = vec3(0.0);
#endif
#ifdef FLOD
  cl *= 0.35;   // lugnare botten där vattnet rinner
#endif
  // Skum: en tunn, trasig rand längst ut och en svagare som följer efter.
  float fn = texture2D(uWv, p * 0.16 + t * 0.009).a, fo = smoothstep(0.075, 0.0, dep) * 0.55 + smoothstep(0.05, 0.0, abs(dep - 0.17 - 0.05 * sin(t * 0.7 + edge * 8.0))) * 0.35 * smoothstep(0.2, 0.55, fn);
  fo *= (0.45 + 0.55 * smoothstep(0.15, 0.6, fn)) * (1.0 - 0.6 * uTint.a);
#ifdef FLOD
  fo = max(fo, strim * 0.16 * smoothstep(0.1, 0.5, dep) * smoothstep(140.0, 20.0, dist));
#endif
  if (ws > 0.01) fo = max(fo, smoothstep(0.55, 0.95, crest * 0.6 + texture2D(uWv, p * vec2(0.05, 0.12) + t * 0.03).b * 0.75) * ws * 0.8);   // vita kammar på vågorna
  fo = max(fo, min(fa, 1.0) * 0.96);
  float al = clamp(body * mix(0.92, 1.0, fres) + fres * (1.0 - body), 0.0, 1.0);
  vec3 col = mix(deep + cl * (1.0 - body), sky, fres) + spec;
  col = mix(col, vec3(0.95, 0.97, 0.98) * (0.15 + 0.85 * day), fo); al = max(al, fo) * smoothstep(0.0, 0.05, dep); al = max(al, clamp(dot(cl, vec3(0.3)), 0.0, 0.3));
  col = mix(col, uHor, smoothstep(300.0, 1500.0, dist) * 0.75);
  { float da = dalen(vWp, dist); col = mix(col, uDalP[1].rgb, da); }
  gl_FragColor = vec4(col, al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
}

// Marklagret: ett finmaskigt rutnät som följer kameran och visar markens små ojämnheter med riktig höjd.
// Den stora marken är gjord av rutor på 6 eller 25 meter. Närmast kameran sänks den undan, och lagret tar över med rutor på drygt en halv meter.
// Höjderna räknas ut i world.js och läggs i en bild som viks runt världen, så att bara de nya raderna räknas när man rider.
import * as THREE from 'three';
import { VY } from './urval.js?v=1798898841';

const mod = (a, n) => ((a % n) + n) % n, STEG = 2.5;
// En nivå: cell är rutans storlek i meter, N antalet rutor per sida. fyll(x, z, ut, k) skriver fyra tal för en punkt.
export function niva(cell, N, fyll) {
  const T = N + 3 + Math.round(2 * STEG / cell), D = new Float32Array(T * T * 4), tag = new Float64Array(T * T).fill(NaN), tex = new THREE.DataTexture(D, T, T, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter;
  const L = { cell, N, T, D, tex, R: N * cell / 2, k: { value: new THREE.Vector4(0, 0, cell, T) }, on: false, row: 0, tx: NaN, tz: NaN,
    // Räknar tills tiden är slut. Den nya platsen visas först när allt är klart. Svarar true när lagret är färdigt.
    till(cx, cz, slut) { const a = Math.round(cx / cell - N / 2), b = Math.round(cz / cell - N / 2); if (a !== L.tx || b !== L.tz) { L.tx = a; L.tz = b; L.row = 0; L.ny = 0; }
      if (L.row > N + 2) return true;
      for (; L.row <= N + 2; L.row++) { const j = b - 1 + L.row, q = mod(j, T) * T; for (let i = a - 1; i <= a + N + 1; i++) { const o = q + mod(i, T), id = (j + 40000) * 100000 + i + 40000; if (tag[o] === id) continue; tag[o] = id; fyll(i * cell, j * cell, D, o * 4); L.ny = 1; } if (L.row < N + 2 && performance.now() > slut) { L.row++; return false; } }
      if (L.ny) tex.needsUpdate = true; L.k.value.set(a, b, cell, T); L.on = true; return true; },
    // Värdet i kanal c, mjukt mellan punkterna. null om platsen inte finns i bilden.
    las(x, z, c) { if (!L.on) return null; const u = x / cell, v = z / cell, i = Math.floor(u), j = Math.floor(v), a = L.k.value.x, b = L.k.value.y; if (i < a || j < b || i >= a + N || j >= b + N) return null; const f = u - i, g = v - j, at = (p, q) => D[(mod(q, T) * T + mod(p, T)) * 4 + c]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; },
    glom() { tag.fill(NaN); L.on = false; L.tx = NaN; } };
  return L;
}
export const mitt = v => Math.round(v / STEG) * STEG;
// ---------- Bara det som syns ----------
// Trianglarna ligger sorterade i sexton tårtbitar runt mitten, två varv efter varandra. Då är de bitar som syns alltid ett sammanhängande stycke,
// och det som ligger bakom kameran hoppas över utan att något skickas till grafikkortet.
const BIT = 16;
function sortera(P, I, r0) { const S = Array.from({ length: BIT }, () => []), K = []; let c = 0; for (let k = 0; k < P.length; k += 3) c = Math.max(c, P[k]); c /= 2;
  for (let t = 0; t < I.length; t += 3) { const x = (P[I[t] * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3 - c, z = (P[I[t] * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3 - c; (Math.hypot(x, z) < r0 ? K : S[Math.min(BIT - 1, Math.floor((Math.atan2(z, x) + Math.PI) / (2 * Math.PI) * BIT))]).push(I[t], I[t + 1], I[t + 2]); }
  const o = [], st = [0]; for (let v = 0; v < 2; v++) for (const s of S) { for (const i of s) o.push(i); st.push(o.length); } return { o, st, K }; }
const _pt = new Float64Array(24), _ut = new Uint8Array(BIT);
// Väljer bitar åt ett rutnät. L = nivån, r0 = innersta radien i meter.
function valj(g, L, st, r0) { const hel = () => g.setDrawRange(0, st[BIT]); return (r, s, cam) => { if (cam !== VY.cam || VY.all) return hel(); const q = L.k.value, h = L.N * L.cell / 2, cx = q.x * L.cell + h, cz = q.y * L.cell + h, r1 = h * 1.45;
  if (L.hx !== q.x || L.hz !== q.y) { L.hx = q.x; L.hz = q.y; let a = 1e9, b = -1e9; const D = L.D; for (let i = 0; i < D.length; i += 28) { const v = D[i]; if (v < a) a = v; if (v > b) b = v; } L.lo = a - 4; L.hi = b + 4; }
  let n = 0; const P = VY.P; for (let k = 0; k < BIT; k++) { for (let e = 0; e < 4; e++) { const a = (k + (e & 1) + (e & 1 ? 0.06 : -0.06)) / BIT * 2 * Math.PI - Math.PI, R = e & 2 ? r1 : r0 * 0.95; for (let y = 0; y < 2; y++) { const o = (e * 2 + y) * 3; _pt[o] = cx + Math.cos(a) * R; _pt[o + 1] = y ? L.hi : L.lo; _pt[o + 2] = cz + Math.sin(a) * R; } }
    let syns = 1; for (let i = 0; i < 24 && syns; i += 4) { let inne = 0; for (let o = 0; o < 24 && !inne; o += 3) if (P[i] * _pt[o] + P[i + 1] * _pt[o + 1] + P[i + 2] * _pt[o + 2] + P[i + 3] >= 0) inne = 1; syns = inne; } _ut[k] = syns; n += syns; }
  if (n === BIT) return hel(); if (!n) return g.setDrawRange(0, 0);
  // Det längsta uppehållet lämnas bort.
  let bL = 0, bE = 0, l = 0; for (let k = 0; k < BIT * 2; k++) { if (_ut[k % BIT]) l = 0; else if (++l > bL && l <= BIT) { bL = l; bE = k; } } const a = (bE + 1) % BIT; g.setDrawRange(st[a], st[a + BIT - bL] - st[a]); }; }
// Gör ett rutnät av nivån L. hal: hålet i mitten i rutor. Har det inget hål ritas mitten för sig.
export function lager(L, hal, mat) { const g = natet(L.N, hal), k0 = hal ? 0 : 9 / L.cell, P = g.attributes.position.array, { o, st, K } = sortera(P, g.index.array, k0); g.setIndex(o); const ut = [];
  const m = new THREE.Mesh(g, mat); m.onBeforeRender = valj(g, L, st, hal ? hal * L.cell / 2 : 9); ut.push(m);
  if (K.length) { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); c.setIndex(K); c.boundingSphere = g.boundingSphere; ut.push(new THREE.Mesh(c, mat)); }
  for (const q of ut) { q.frustumCulled = false; q.receiveShadow = true; q.visible = false; q.userData.keep = true; } return ut; }
// Rutnätet som ritas. hal: så många rutor i mitten som en finare nivå tar hand om. Ytterst sitter en kant som hänger ner och täcker glipan.
export function natet(N, hal = 0) {
  const P = [], I = [], n = N + 1, h0 = (N - hal) / 2, h1 = h0 + hal; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push(i, 0, j);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (i >= h0 && i < h1 && j >= h0 && j < h1) continue; const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const kant = (a, b) => { const o = P.length / 3; for (const q of [a, b]) P.push(P[q * 3], 1, P[q * 3 + 2]); I.push(a, o, b, b, o, o + 1, a, b, o, b, o + 1, o); }; for (let i = 0; i < N; i++) { kant(i, i + 1); kant(N * n + i, N * n + i + 1); kant(i * n, (i + 1) * n); kant(i * n + N, (i + 1) * n + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g;
}

// Fläckar där gräset är glest och jorden syns. Marken och gräset räknar likadant. uv är markens bildläge.
export const BART_GLSL = `float bart(sampler2D s, vec2 uv, float rel, float m){ return smoothstep(0.64, 0.78, textureLod(s, uv * 131.0, 2.0).b * 0.62 + textureLod(s, uv * 47.0, 2.0).b * 0.38 + 0.10 * smoothstep(0.25, 0.0, rel)) * smoothstep(0.35, 0.9, m); }
`;

// ---------- Marken ----------
// r = markens riktiga höjd, g = höjden i den stora marken, b = 1 inne i de finare rutorna som ritas för sig, a = hur ojämn marken får vara här, 0 till 1.
export const TACKE = { uA: { value: null }, uAk: { value: new THREE.Vector4(0, 0, 1, 1) }, uB: { value: null }, uBk: { value: new THREE.Vector4(0, 0, 1, 1) }, uTm: { value: new THREE.Vector4(0, 0, 0, 0) }, uSol: { value: new THREE.Vector4(1, 0, 1, 0) } };   // uTm: mitten, halva sidan och 1 när lagret är på
// Skuggan från tuvor och drivor: fyra steg mot solen. Är marken där högre än solstrålen ligger platsen i skugga. uSol = (riktning mot solen, lutning, styrka).
export const SKUGG_GLSL = `uniform vec4 uSol;
vec2 tkQ(vec4 k, vec2 c, float d){ return mod(floor(clamp(c + uSol.xy * max(d / k.z, 1.0), k.xy, k.xy + k.w - 3.0 - 5.0 / k.z) + 0.5), k.w); }
float tkM(float m){ return smoothstep(0.0, 0.16, m) * uSol.w; }
float tkS(highp sampler2D s, vec4 k, vec2 c, float y){ if (uSol.w < 0.02) return 0.0; float m = -1.0; for (int i = 0; i < 4; i++) { float d = i == 0 ? 1.0 : i == 1 ? 2.0 : i == 2 ? 3.5 : 6.0; m = max(m, (texelFetch(s, ivec2(tkQ(k, c, d)), 0).r - y) / max(d, k.z) - uSol.z); } return tkM(m); }
`;
const LAS = SKUGG_GLSL + `uniform highp sampler2D uA, uB; uniform vec4 uAk, uBk, uTm;
float tkE(vec2 w){ vec2 q = abs(w - uTm.xy); return smoothstep(uTm.z - 13.0, uTm.z - 33.0, max(q.x, q.y)); }
float tkY(vec4 t, vec2 w){ return mix(t.g, t.r, tkE(w)); }
float tkL(highp sampler2D s, vec4 k, vec2 w){ vec2 u = w / k.z, i = floor(u), f = u - i; float e = tkE(w); vec4 m = vec4(0.0);
  m.x = mix(texelFetch(s, ivec2(mod(i, k.w)), 0).g, texelFetch(s, ivec2(mod(i, k.w)), 0).r, e); m.y = mix(texelFetch(s, ivec2(mod(i + vec2(1.0, 0.0), k.w)), 0).g, texelFetch(s, ivec2(mod(i + vec2(1.0, 0.0), k.w)), 0).r, e);
  m.z = mix(texelFetch(s, ivec2(mod(i + vec2(0.0, 1.0), k.w)), 0).g, texelFetch(s, ivec2(mod(i + vec2(0.0, 1.0), k.w)), 0).r, e); m.w = mix(texelFetch(s, ivec2(mod(i + 1.0, k.w)), 0).g, texelFetch(s, ivec2(mod(i + 1.0, k.w)), 0).r, e);
  return f.x + f.y <= 1.0 ? m.x + (m.y - m.x) * f.x + (m.z - m.x) * f.y : m.w + (m.z - m.w) * (1.0 - f.x) + (m.y - m.w) * (1.0 - f.y); }
`;
// Gräset läser samma höjder, så att stråna står på tuvorna och i groparna.
export const TACKE_GRAS = LAS + BART_GLSL + `vec2 tackRel(vec2 w){ if (uTm.w < 0.5) return vec2(0.0); vec2 q = abs(w - uTm.xy); if (max(q.x, q.y) > uTm.z - 3.0) return vec2(0.0); vec2 u = floor(w / uBk.z + 0.5); vec4 t = texelFetch(uB, ivec2(mod(u, uBk.w)), 0); return vec2(t.r - t.g, t.a * tkE(w)); }
// Markens lutning där strået står, så att tuvornas ljusa och mörka sidor syns i gräset.
vec3 tackN(vec2 w){ vec2 u = floor(w / uBk.z), f = w / uBk.z - u; vec4 a = texelFetch(uB, ivec2(mod(u, uBk.w)), 0), b = texelFetch(uB, ivec2(mod(u + vec2(1.0, 0.0), uBk.w)), 0), c = texelFetch(uB, ivec2(mod(u + vec2(0.0, 1.0), uBk.w)), 0), d = texelFetch(uB, ivec2(mod(u + 1.0, uBk.w)), 0); return vec3(mix(a.r - b.r, c.r - d.r, f.y), uBk.z, mix(a.r - c.r, b.r - d.r, f.x)); }
float tackH(vec2 w, float h, float ha){ if (uTm.w < 0.5) return h; vec2 q = abs(w - uTm.xy); float m = max(q.x, q.y); if (m < ha) return tkL(uA, uAk, w); if (m < uTm.z - 3.0) return tkL(uB, uBk, w); return h; }
`;
export function buildTacke(scene, { inne, ute, fyll, lite, size }) {
  const A = niva(0.625, lite ? 72 : 120, fyll), B = niva(2.5, lite ? 72 : 96, fyll), H = size / 2; TACKE.uA.value = A.tex; TACKE.uB.value = B.tex; TACKE.uAk.value = A.k.value; TACKE.uBk.value = B.k.value;
  const ms = [];
  const ny = (im, key, f) => { const m = im.clone(); m.map = im.map; m.onBeforeCompile = (s, r) => { im.onBeforeCompile(s, r); Object.assign(s.uniforms, TACKE); f(s); }; m.customProgramCacheKey = () => 'tacke-' + key; return m; };
  for (const [im, ut] of [[inne.material, 0], [ute.material, 1]]) for (const k of [0, 1]) {
    const mat = ny(im, ut + '-' + k, s => { const S = k ? 'uB' : 'uA', K = k ? 'uBk' : 'uAk';
      s.vertexShader = s.vertexShader.replace('void main() {', LAS + `varying vec3 vRel; vec3 tP, tN;
vec4 tF(vec2 c){ return texelFetch(${S}, ivec2(mod(c, ${K}.w)), 0); }
void tackCalc(){ vec2 c = ${K}.xy + position.xz, w = c * ${K}.z; vec4 t = tF(c); float y = tkY(t, w), s = ${K}.z;
 tN = normalize(vec3(tkY(tF(c - vec2(1.0, 0.0)), w) - tkY(tF(c + vec2(1.0, 0.0)), w), 2.0 * s, tkY(tF(c - vec2(0.0, 1.0)), w) - tkY(tF(c + vec2(0.0, 1.0)), w)));
 ${k ? '' : `vec2 q = abs(w - uTm.xy); float kk = smoothstep(${(A.R - 4).toFixed(2)}, ${(A.R - 0.7).toFixed(2)}, max(q.x, q.y)); if (kk > 0.0) y = mix(y, tkL(uB, uBk, w), kk);`}
 vRel = vec3(t.r - t.g, t.a * tkE(w), tkS(${S}, ${K}, c, t.r) * tkE(w)); float mx = max(abs(w.x), abs(w.y)); y -= 0.6 * t.b + 0.5 * position.y + ${ut ? `step(mx, ${(H - 0.1).toFixed(1)})` : `step(${(H + 0.1).toFixed(1)}, mx)`} * 6.0; tP = vec3(w.x, y, w.y); }
void main() { tackCalc();`)
        .replace('#include <uv_vertex>', `vMapUv = vec2(tP.x / ${size.toFixed(1)} + 0.5, 0.5 - tP.z / ${size.toFixed(1)});`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tN;').replace('#include <begin_vertex>', 'vec3 transformed = tP;').replace('vSnw = ( modelMatrix * vec4( position, 1.0 ) ).xyz;', 'vSnw = tP;');
      // Groparna är lite mörkare och fuktigare, topparna torrare.
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vRel;\n' + BART_GLSL + 'void main() {').replace('// Regnet gör marken mörk', '{ float ba = bart(uDet, vMapUv, vRel.x, vRel.y) * grassy * smoothstep(75.0, 35.0, gDist); diffuseColor.rgb = mix(diffuseColor.rgb, jord * vec3(2.0, 1.85, 1.35), ba * 0.7); }\n diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.66, 0.73, 0.64), vec3(1.2, 1.12, 0.96), smoothstep(0.0, 0.8, vRel.x)), vRel.y * (1.0 - gBerg)) * mix(vec3(1.0), vec3(0.5, 0.57, 0.7), vRel.z);\n // Regnet gör marken mörk'); });
    mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -1;
    for (const m of lager(k ? B : A, k ? A.N / 4 : 0, mat)) { m.renderOrder = 1; scene.add(m); ms.push({ m, ut }); } }
  // Den stora marken sänks där lagret ligger ovanpå.
  const sank = (mesh, c) => { const r = (B.R - c * 1.02).toFixed(2); mesh.material = ny(mesh.material, 'sank' + c, s => { s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec4 uTm;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>\n if (uTm.w > 0.5 && max(abs(position.x - uTm.x), abs(position.z - uTm.y)) < ${r}) transformed.y -= 2.5;`); }); };
  sank(inne, 6.25); sank(ute, 25);
  return { A, B, ha: A.R - 1,
    update(x, z, ms0 = 3) { if (x > 2900) { TACKE.uTm.value.w = 0; for (const q of ms) q.m.visible = false; return; }
      const cx = mitt(x), cz = mitt(z), U = TACKE.uTm.value, far = Math.max(Math.abs(cx - U.x), Math.abs(cz - U.y)) > 4; if (far) U.w = 0;
      if (cx !== U.x || cz !== U.y || U.w < 0.5) { const t = performance.now() + ms0, ka = A.k.value.clone(), a = A.till(cx, cz, t), b = a && B.till(cx, cz, t); if (a && b) U.set(cx, cz, B.R, 1); else if (a) A.k.value.copy(ka); }
      const on = U.w > 0.5, mx = Math.max(Math.abs(U.x), Math.abs(U.y)); for (const q of ms) q.m.visible = on && (q.ut ? mx + B.R > H : Math.min(Math.abs(U.x), Math.abs(U.y)) < H + B.R && mx - B.R < H); } };
}

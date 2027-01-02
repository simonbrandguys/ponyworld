// Gräs överallt. Två lager strån följer den man är: ett tätt lager nära och ett glesare med bredare strån längre bort.
// Varje strå hämtar sin färg från marken precis under sig och krymper mjukt mot noll i ytterkanten,
// så att gräset smälter ihop med marken och aldrig syns "laddas in". Allt räknas på grafikkortet.
// Markens höjd, gräsets längd och blommorna ligger i ett rutnät om 64 x 64 punkter (200 meter) som följer kameran genom hela världen.
// Bara de rutor som är nya räknas ut när man rider, så det kostar nästan ingenting.
import * as THREE from 'three';
import { SPAR, SPAR_GLSL } from './mark.js?v=1798900098';
import { SHADE, SHADE_GLSL, backlit } from './fx.js?v=1798900098';
import { VY, upload } from './urval.js?v=1798900098';
import { TACKE, TACKE_GRAS } from './tacke.js?v=1798900098';

const WN = 64, WC = 3.125;   // rutans storlek är densamma som i den finaste marken, så att stråna står exakt på den
function groundWindow(cover) {
  const A = new Float32Array(WN * WN * 4), C = new Uint8Array(WN * WN * 4), id = new Float64Array(WN * WN).fill(NaN), o = {};
  const tA = new THREE.DataTexture(A, WN, WN, THREE.RGBAFormat, THREE.FloatType); tA.minFilter = tA.magFilter = THREE.NearestFilter;
  const tC = new THREE.DataTexture(C, WN, WN, THREE.RGBAFormat, THREE.UnsignedByteType); tC.minFilter = tC.magFilter = THREE.LinearFilter; tC.wrapS = tC.wrapT = THREE.RepeatWrapping; tC.colorSpace = THREE.SRGBColorSpace;
  let li = NaN, lj = NaN;
  // Lägsta och högsta mark i en ruta, läst ur rutnätet.
  const span = (x0, x1, z0, z1, r) => { let a = 1e9, b = -1e9; const i1 = Math.ceil(x1 / WC), j1 = Math.ceil(z1 / WC); for (let j = Math.floor(z0 / WC); j <= j1; j++) for (let i = Math.floor(x0 / WC); i <= i1; i++) { const h = A[((((j % WN) + WN) % WN) * WN + (((i % WN) + WN) % WN)) * 4]; if (h < a) a = h; if (h > b) b = h; } r[0] = a; r[1] = b; };
  return { tA, tC, span, update(x, z) {
    const i0 = Math.floor(x / WC) - WN / 2 + 1, j0 = Math.floor(z / WC) - WN / 2 + 1; if (i0 === li && j0 === lj) return; li = i0; lj = j0;
    for (let j = j0; j < j0 + WN; j++) for (let i = i0; i < i0 + WN; i++) { const k = (((j % WN) + WN) % WN) * WN + (((i % WN) + WN) % WN), key = (j + 4096) * 8192 + i + 4096; if (id[k] === key) continue; id[k] = key;
      cover(i * WC, j * WC, o); const q = k * 4; A[q] = o.h; A[q + 1] = o.s; A[q + 2] = o.bloom; A[q + 3] = o.hue + (o.force ? 8 : 0) + (o.col ? 16 : 0);
      if (o.col) { C[q] = Math.max(0, Math.min(255, o.col[0])); C[q + 1] = Math.max(0, Math.min(255, o.col[1])); C[q + 2] = Math.max(0, Math.min(255, o.col[2])); } C[q + 3] = 255; }
    tA.needsUpdate = tC.needsUpdate = true; } };
}

// Runt hästen hålls gräset kort i ryktläget, så att benen och hovarna syns: x, z och radie.
export const GRASS_CLR = { value: new THREE.Vector3(0, 0, 0) };
function layer(scene, o, count, S, blades, bw, bh, spread) {
  const R = o.rng, v = [], tip = [], cen = [], side = [];
  for (let b = 0; b < blades; b++) { const a = R() * 6.28, r = R() * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = bh * (0.65 + R() * 0.7), ca = R() * 3.14, wx = Math.cos(ca) * bw, wz = Math.sin(ca) * bw, lx = (R() - 0.5) * h * 0.5, lz = (R() - 0.5) * h * 0.5;
    v.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz); tip.push(0, 0, 1); side.push(0, 1, 0); for (let k = 0; k < 3; k++) cen.push(x, z, h, (b * 0.618 + 0.13) % 1); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1)); geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1)); geo.setAttribute('aCen', new THREE.Float32BufferAttribute(cen, 4));
  // Tuvorna sorteras i rutor, så att de rutor som är utanför bild kan hoppas över (se pick).
  const raw = new Float32Array(count * 4), off = new Float32Array(count * 4), B = 14, bs = S / B, bin = new Int32Array(count), st = new Int32Array(B * B + 1); for (let i = 0; i < count; i++) { raw[i * 4] = R() * S; raw[i * 4 + 1] = R() * S; raw[i * 4 + 2] = R() * 6.283; raw[i * 4 + 3] = R(); bin[i] = Math.min(B - 1, Math.floor(raw[i * 4 + 1] / bs)) * B + Math.min(B - 1, Math.floor(raw[i * 4] / bs)); st[bin[i] + 1]++; }
  for (let k = 0; k < B * B; k++) st[k + 1] += st[k]; { const at = st.slice(), srt = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const t = at[bin[i]]++ * 4; for (let e = 0; e < 4; e++) srt[t + e] = raw[i * 4 + e]; } raw.set(srt); }
  const aOff = new THREE.InstancedBufferAttribute(off, 4); aOff.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aOff', aOff); geo.instanceCount = 0;
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const cut = o.fancy || (o.petals && bw < 0.02);   // utskurna kronblad: överallt på hög nivå, bara nära på mellannivå, eftersom det kostar på mobil
  const stam = cut && bw < 0.02;   // det nära lagret: blommorna har stjälk
  const U = { uS: { value: S }, uCam: o.uCam, uP: o.uP, uT: o.uT, uH: { value: o.win.tA }, uGo: { value: o.win.tC }, uG: { value: o.map }, uFw: { value: (bw < 0.02 ? 0.075 : 0.1) * (cut ? 1.5 : 1) }, uClr: GRASS_CLR, uDetG: { value: o.det }, uNo: o.uNo, uPonds: { value: o.ponds }, uGW: { value: new THREE.Vector3(o.size, WC, o.waterY) } };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, SHADE, SPAR, TACKE);
    s.vertexShader = s.vertexShader.replace('void main() {', `attribute vec4 aOff, aCen; attribute float aTip, aSide;
uniform float uS, uT, uFw; uniform vec3 uCam, uP, uGW, uClr; uniform vec4 uNo[2]; uniform vec3 uPonds[2]; uniform highp sampler2D uH; uniform sampler2D uG, uGo, uDetG;
varying vec3 vGc, vFl, vSh; varying float vTip, vGust, vTon; varying vec2 vGuv, vFq; vec3 gPos, gNrm;
${SHADE_GLSL(5200, false)}${SPAR_GLSL}${TACKE_GRAS}
void grassCalc(){
  // Stråna ligger i ett rutnät som följer världen och viks runt kameran.
  vec2 w = uCam.xz + mod(aOff.xy - uCam.xz, uS) - 0.5 * uS;
  float dist = length(w - uCam.xz), edge = 1.0 - smoothstep(0.32 * uS, 0.49 * uS, dist);
  // Markens höjd och lutning, läst ur samma rutnät som marken är byggd av.
  vec2 g = w / uGW.y, gi = floor(g), f = g - gi; ivec2 c0 = ivec2(mod(gi, 64.0)), c1 = ivec2(mod(gi + 1.0, 64.0));
  vec4 ta = texelFetch(uH, c0, 0), tb = texelFetch(uH, ivec2(c1.x, c0.y), 0), tc = texelFetch(uH, ivec2(c0.x, c1.y), 0), td = texelFetch(uH, c1, 0); float ha = ta.r, hb = tb.r, hc = tc.r, hd = td.r, cell = uGW.y;
  vec4 cv = mix(mix(ta, tb, f.x), mix(tc, td, f.x), f.y); float code = (f.x < 0.5 ? (f.y < 0.5 ? ta.a : tc.a) : (f.y < 0.5 ? tb.a : td.a));
  float h; vec3 n;
  if (f.x + f.y <= 1.0) { h = ha + (hb - ha) * f.x + (hc - ha) * f.y; n = vec3(ha - hb, cell, ha - hc); }
  else { h = hd + (hc - hd) * (1.0 - f.x) + (hb - hd) * (1.0 - f.y); n = vec3(hc - hd, cell, hb - hd); }
  gNrm = normalize(n); h = tackH(w, h, uTm.z * ${o.lite ? '0.24' : '0.3'});
  // Markens färg avgör både stråets färg och om det alls växer gräs här.
  vGuv = vec2(w.x / uGW.x + 0.5, 0.5 - w.y / uGW.x);
  bool outw = code > 15.5; if (outw) code -= 16.0; float force = code > 7.5 ? 1.0 : 0.0, hue = code - 8.0 * force;
  vec3 gc = outw ? texture2D(uGo, (g + 0.5) / 64.0).rgb : texture2D(uG, vGuv).rgb; vGc = gc;
  float grassy = max(smoothstep(0.02, 0.085, gc.g - max(gc.r, gc.b) * 0.96), force) * smoothstep(0.12, 0.5, cv.g);
  float sc = edge * grassy * (0.75 + 0.6 * aOff.w) * step(uGW.z + 0.12, h + force * 100.0), tall = max(cv.g, 0.3);
  for (int k = 0; k < 2; k++) if (length(w - uPonds[k].xy) < uPonds[k].z) sc = 0.0;   // inget gräs i dammarna
  for (int k = 0; k < 2; k++) if (uNo[k].z > 0.0 && abs(w.x - uNo[k].x) < uNo[k].z && abs(w.y - uNo[k].y) < uNo[k].w) sc = 0.0;   // inget gräs inne i hus eller på ridbanan
  float cr = cos(aOff.z), sr = sin(aOff.z); vec3 p = vec3(position.x * cr - position.z * sr, position.y, position.x * sr + position.z * cr) * sc;
  tall *= mix(0.3, 1.0, smoothstep(uClr.z * 0.7, uClr.z + 0.01, length(w - uClr.xy)));   // kort gräs runt hästen medan man ryktar
  // En del av stråna blommar: då blir strået en liten blomma som vaggar strax ovanför gräset.
  vFl = vec3(-1.0); vFq = vec2(0.0); vec3 fo = vec3(0.0); float fz = 0.0, kv, pick = fract(aCen.w + aOff.w * 7.13);
  if (cv.b > 0.02 && pick < cv.b * 0.42) { vec2 q = aCen.xy; vec3 bl = vec3(q.x * cr - q.y * sr, aCen.z * 1.06, q.x * sr + q.y * cr) * sc;
    // Blomman är en liten trekant som vänder sig mot kameran och ligger lite bakåtlutad. Långt bort görs den större, så att fälten behåller sin färg.
    // Nära går trekantens spets ner till roten och blir blommans stjälk, så att ingen blomma svävar. Alla hörn följer först med blommans mitt när strået böjs, och flyttas ut sist.
    float sd = position.x == aCen.x && position.z == aCen.y ? 0.0 : (aTip > 0.5 ? 0.0 : (aSide > 0.5 ? 1.0 : -1.0)); fz = uFw * (0.75 + 0.5 * fract(aCen.w * 5.7 + aOff.w * 3.1)) * mix(0.62, 1.9, smoothstep(4.0, 70.0, dist)) * sc;
    vec2 tc2 = normalize(cameraPosition.xz - w + 1e-3); vFq = aTip > 0.5 ? vec2(0.0, -1.0) : vec2(sd * 0.866, 0.5); p = bl;
    fo = vec3(-tc2.y * vFq.x, vFq.y * 0.72, tc2.x * vFq.x) - vec3(tc2.x, 0.0, tc2.y) * vFq.y * 0.6;
    float hk = fract(aOff.w * 3.7) < 0.16 ? mod(hue + 1.0 + floor(aOff.w * 2.0), 3.0) : hue, v2 = fract(aOff.w * 11.3 + aCen.w);
    vFl = hk < 0.5 ? vec3(0.80, 0.06, 0.03) : hk < 1.5 ? vec3(0.12, 0.14, 0.72) : hk < 2.5 ? (v2 < 0.35 ? vec3(0.95, 0.58, 0.03) : vec3(0.92, 0.9, 0.8)) : vec3(0.5, 0.13, 0.42); vFl *= 0.8 + 0.4 * v2; }
  // Där jorden är bar är gräset glest, och i groparna och på tuvorna är det olika högt.
  vec2 rel = tackRel(w); if (rel.y > 0.02) { float ba = bart(uDetG, vGuv, rel.x, rel.y); kv = 1.0 - step(0.16, aOff.w) * ba; p *= kv; fz *= kv; tall *= mix(1.0, 0.6, ba) * mix(1.0, mix(0.8, 1.3, smoothstep(0.1, 0.75, rel.x)), rel.y); }
  if (rel.y > 0.02) { vec3 tn = tackN(w); gNrm = normalize(mix(gNrm, normalize(vec3(tn.x * 1.7, tn.y, tn.z * 1.7)), rel.y)); vGc *= mix(vec3(1.0), mix(vec3(0.60, 0.70, 0.62), vec3(1.22, 1.14, 0.94), smoothstep(0.05, 0.85, rel.x)), rel.y); }
  // I skuggan under träden är gräset glest och kort. Tuvor i olika höjd gör ängen ojämn.
  float cn = smoothstep(0.06, 0.5, texture2D(uShM, w / 5200.0 + 0.5).r), tuva = fract(sin(dot(floor(w * 1.4), vec2(12.9898, 78.233))) * 43758.5453); kv = (1.0 - cn * step(0.38, aOff.w)) * smoothstep(0.5, 2.2, distance(vec3(w.x, h, w.y), cameraPosition)); p *= kv; fz *= kv; tall *= mix(1.0, 0.7, cn) * (0.72 + 0.5 * tuva); vTon = fract(aCen.w * 9.1 + aOff.w * 5.3);
  // Nedtrampat gräs ligger platt åt sitt eget håll och reser sig sakta.
  float tk = sparK(w); if (tk > 0.0) tk *= textureLod(uTr, w / uTrO.z, 0.0).b; tall *= 1.0 - 0.5 * tk;
  p.y *= tall; p.xz *= mix(1.0, tall, 0.25); vec2 rot = p.xz; { float pl = p.y * tk; p.xz += vec2(cr, sr) * pl * 0.95; p.y -= pl * 0.72; }
  // Vindvågor som drar över fälten. Samma formel finns i markens material.
  vGust = smoothstep(0.35, 1.0, sin(dot(w, vec2(0.052, 0.031)) - uT * 1.25 + 2.2 * sin(w.y * 0.019 + uT * 0.17)));
  // Vind, och strån som viker undan där hästen går.
  float wv = sin(uT * 1.6 + w.x * 0.33 + w.y * 0.27) * 0.22 + sin(uT * 3.3 + w.x * 1.1 + aOff.w * 6.0) * 0.08 + vGust * 0.42;
  vec2 away = w + p.xz - uP.xz; float dd = max(length(away), 0.05), push = (1.0 - smoothstep(0.4, 1.7, dd)) * 0.9 / max(1.0, tall * 0.7);
  p.x += p.y * (wv + push * away.x / dd); p.z += p.y * (wv * 0.6 + push * away.y / dd); p.y *= (1.0 - 0.55 * push) * (1.0 - 0.12 * vGust);
  fz *= clamp(0.35 + 0.45 * tall, 0.45, 0.8); if (fz > 0.0) { ${stam ? 'if (aTip > 0.5) { vFq.y = -max(1.0, length(vec3(p.x - rot.x, p.y, p.z - rot.y)) / fz); p = vec3(rot.x, 0.0, rot.y); } else p += fo * fz;' : 'p += fo * fz;'} }
  gPos = vec3(w.x + p.x, h + p.y, w.y + p.z); vTip = aTip; vSh = treeShade(w, dist) * (1.0 - 0.28 * tk); if (rel.y > 0.02) vSh *= mix(vec3(1.0), vec3(0.5, 0.57, 0.7), rel.y * tkS(uB, uBk, w / uBk.z, h + 0.1));
}
void main() { grassCalc();`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = gNrm;')
      .replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vGc, vFl, vSh; varying float vTip, vGust, vTon; varying vec2 vGuv, vFq; uniform sampler2D uDetG; uniform float uT;\nvoid main() {')
      .replace('#include <map_fragment>', `float big = texture2D(uDetG, vGuv * 37.0).b;
 diffuseColor.rgb = vGc * (0.86 + 0.28 * big) * mix(0.46, 1.42, vTip) * (1.0 + 0.22 * vGust * vTip);
 diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.04, 0.72), smoothstep(0.55, 0.8, texture2D(uDetG, vGuv * 91.0).b) * 0.5);
 { float gl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, gl * mix(vec3(0.98, 1.12, 0.46), vec3(1.5, 1.16, 0.55), step(0.84, vTon)), 0.42); }   // varje strå har sin ton, och några är torra
 if (vFl.r > -0.5) { vec3 gron = diffuseColor.rgb; diffuseColor.rgb = vFl; ${cut ? 'float fr = length(vFq); if (fr > 0.4 + 0.1 * cos(5.0 * atan(vFq.y, vFq.x))) { ' + (stam ? 'if (vFq.y > 0.0 || abs(vFq.x) > max(0.05, fwidth(vFq.x) * 0.6)) discard; diffuseColor.rgb = gron * 0.9;' : 'discard;') + ' } else diffuseColor.rgb = mix(vec3(0.8, 0.5, 0.05), vFl * (0.75 + 0.6 * fr), smoothstep(0.1, 0.16, fr));' : ''} }
 float cs = smoothstep(0.44, 0.6, texture2D(uDetG, vGuv * 0.31 + uT * vec2(0.0016, 0.0006)).b * 0.6 + texture2D(uDetG, vGuv * 0.12 - uT * vec2(0.0004, 0.0009)).b * 0.4); diffuseColor.rgb *= mix(vec3(1.05, 1.04, 1.0), vec3(0.6, 0.65, 0.76), cs) * vSh;`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');   // samma ljus på stråets båda sidor
  };
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
  backlit(mat, 0.7);
  // Stråna viks runt kameran, så en ruta i ytterkanten kan ligga på båda sidor. Då räcker det att den ena syns.
  const on = new Uint8Array(B * B), was = new Uint8Array(B * B).fill(2), hs = new Float32Array(B * B * 2), hk = new Float64Array(B * B * 2).fill(NaN), sp = [0, 0], half = S / 2, lim = (0.49 * S) ** 2, H = 3.2;
  const look = (k, cx, cz, x0, x1, z0, z1, whole) => { const dx = Math.max(x0 - cx, 0, cx - x1), dz = Math.max(z0 - cz, 0, cz - z1); if (dx * dx + dz * dz > lim) return false; if (VY.all) return true;
    if (whole) { if (Math.abs(hk[k * 2] - x0) > 0.01 || Math.abs(hk[k * 2 + 1] - z0) > 0.01 || hk[k * 2] !== hk[k * 2]) { o.win.span(x0, x1, z0, z1, sp); hk[k * 2] = x0; hk[k * 2 + 1] = z0; hs[k * 2] = sp[0]; hs[k * 2 + 1] = sp[1]; } sp[0] = hs[k * 2]; sp[1] = hs[k * 2 + 1]; } else o.win.span(x0, x1, z0, z1, sp);
    if (whole && snoad(k, Math.round(x0 * 16) / 16, x1, Math.round(z0 * 16) / 16, z1)) return false;
    const P = VY.P, a = x0 - spread - 1.6, b = x1 + spread + 1.6, c = z0 - spread - 1.6, d = z1 + spread + 1.6, e = sp[0] - 0.5, f = sp[1] + H; for (let i = 0; i < 24; i += 4) if (P[i] * (P[i] > 0 ? b : a) + P[i + 1] * (P[i + 1] > 0 ? f : e) + P[i + 2] * (P[i + 2] > 0 ? d : c) + P[i + 3] < 0) return false; return true; };
  // Rutor som ligger helt under snön hoppas över. Svaret sparas per ruta tills man har ridit vidare eller snön har ändrats.
  const sk = new Float64Array(B * B * 2).fill(NaN), sv = new Uint8Array(B * B); let sg = -1;
  const snoad = (k, x0, x1, z0, z1) => { const q = o.sno; if (!q || !q.lager) return false; if (sk[k * 2] === x0 && sk[k * 2 + 1] === z0) return sv[k] === 1; const t = q.lager.tackt(x0, x1, z0, z1, 0.14); if (t === null) return false; sk[k * 2] = x0; sk[k * 2 + 1] = z0; sv[k] = t ? 1 : 0; return t; };
  m.userData.pick = () => { const gen = o.sno && o.sno.lager ? o.sno.gen() : 0; if (gen !== sg) { sg = gen; sk.fill(NaN); } const cx = o.uCam.value.x, cz = o.uCam.value.z; let same = true;
    for (let j = 0; j < B; j++) { const v = (((j * bs - cz) % S) + S) % S; for (let i = 0; i < B; i++) { const k = j * B + i, u = (((i * bs - cx) % S) + S) % S, uw = u + bs > S, vw = v + bs > S; let s = false;
      for (let a = 0; a < (uw ? 2 : 1) && !s; a++) for (let b = 0; b < (vw ? 2 : 1) && !s; b++) { const x0 = cx - half + (a ? 0 : u), x1 = cx - half + (a ? u + bs - S : uw ? S : u + bs), z0 = cz - half + (b ? 0 : v), z1 = cz - half + (b ? v + bs - S : vw ? S : v + bs); s = look(k, cx, cz, x0, x1, z0, z1, !uw && !vw); }
      on[k] = s ? 1 : 0; if (on[k] !== was[k]) { was[k] = on[k]; same = false; } } }
    if (same) return; let n = 0; for (let k = 0; k < B * B; k++) if (on[k]) { const a = st[k] * 4, b = st[k + 1] * 4; off.set(raw.subarray(a, b), n * 4); n += st[k + 1] - st[k]; }
    geo.instanceCount = n; m.visible = n > 0; if (n) upload(aOff, n); };
  return m;
}
// o: { map, det, cover (vad som växer i en punkt), size, waterY, rng, wind (delad tidsvärde), near, far }
export function buildGrass(scene, o) {
  const win = groundWindow(o.cover);
  const d = { rng: o.rng, fancy: o.fancy, petals: o.petals, uCam: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector3() }, uT: o.wind, uNo: { value: [new THREE.Vector4(), new THREE.Vector4()] }, ponds: [0, 1].map(k => (o.ponds && o.ponds[k] ? new THREE.Vector3(o.ponds[k].x, o.ponds[k].z, o.ponds[k].r) : new THREE.Vector3(0, 0, -1))), win, map: o.map, det: o.det, size: o.size, waterY: o.waterY, sno: o.sno };
  const near = layer(scene, d, o.near, 56, 8, o.bl[0], 0.33, 0.3), far = layer(scene, d, o.far, 190, 5, o.bl[1], 0.42, 0.9);
  return { near, far, pick() { near.userData.pick(); far.userData.pick(); }, update(focus, cam, hoof, no) {
    // Fältets mitt är där man är, aldrig åt det håll man tittar. Strånas längd och blommornas storlek räknas från mitten, så annars växer och krymper gräset när kameran vrids.
    win.update(focus.x, focus.z); d.uCam.value.copy(focus); d.uP.value.copy(hoof); no.forEach((r, k) => { if (r) d.uNo.value[k].set(r.x, r.z, r.hw, r.hd); else d.uNo.value[k].set(0, 0, 0, 0); }); } };
}

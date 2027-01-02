// Snötäcket: ett lager ovanpå marken runt kameran, med drivor som vinden har format. Det trycks ner där hästar, folk och djur går.
// Spåren kommer ur samma bild som alla andra spår (mark.js). Längre bort målas snön bara på marken, som förut.
// Vinden blåser snett över fjällen, så drivorna ligger på tvären med en lång och en brant sida.
import * as THREE from 'three';
import { noise, smooth, lerp, snowMask, fastSno } from './util.js?v=1798900177';
import { niva, lager, mitt, TACKE, SKUGG_GLSL } from './tacke.js?v=1798900177';
import { SPAR, SPAR_GLSL, YTA, MARK_SPAR } from './mark.js?v=1798900177';

export const VIND = [0.84, 0.54];
// Snöns djup i meter när det är som mest snö.
export function driva(x, z) { const u = x * VIND[0] + z * VIND[1], v = -x * VIND[1] + z * VIND[0], sl = 5 * noise(u * 0.05 + 3, v * 0.05);
  const a = noise(u * 0.095 + 11 + 0.08 * sl, v * 0.05 + 4), b = noise(u * 0.33 + 0.3 * sl, v * 0.13 + 8), c = noise(x * 0.06 + 2, z * 0.06 + 70), lä = noise((u - 1.6) * 0.095 + 11 + 0.08 * sl, v * 0.05 + 4) - a;
  return 0.15 + 0.66 * smooth(0.42, 0.78, a + 1.5 * lä) + 0.24 * smooth(0.46, 0.76, b) * (0.35 + c) + 0.022 * Math.sin(u * 4.6 + 5 * noise(u * 0.4, v * 0.35)) * smooth(0.35, 0.6, c); }

// hojd = marken, fri(x, z) = 0 till 1, hur mycket snö som får ligga på platsen (0 på vägar, i vatten och i hus).
export function buildSno(scene, { hojd, fri, det, lite, size, SNOW, tid }) {
  const LAT = new Map(), fr = (i, j) => { const k = (i + 4096) * 8192 + j + 4096; let m = LAT.get(k); if (m === undefined) { if (LAT.size > 60000) LAT.clear(); const x = i * 2.5, z = j * 2.5, s = Math.hypot(hojd(x + 1.5, z) - hojd(x - 1.5, z), hojd(x, z + 1.5) - hojd(x, z - 1.5)) / 3; m = s > 1 ? 0 : smooth(1, 0.55, s) * fri(x, z); LAT.set(k, m); } return m; };
  const fyll = (x, z, ut, k) => { const u = x / 2.5, v = z / 2.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = hojd(x, z), sm = z < -800 ? snowMask(x, z, h) : 0, st = fastSno(x, z, h);
    ut[k] = h; ut[k + 2] = sm; ut[k + 3] = st; if (sm < 0.05 && st < 0.02) { ut[k + 1] = 0; return; } const m = lerp(lerp(fr(i, j), fr(i + 1, j), f), lerp(fr(i, j + 1), fr(i + 1, j + 1), f), g); ut[k + 1] = m > 0.01 ? m * driva(x, z) : 0; };
  const L = lite ? [niva(0.3125, 64, fyll), niva(0.625, 72, fyll), niva(2.5, 72, fyll)] : [niva(0.15625, 96, fyll), niva(0.625, 112, fyll), niva(2.5, 96, fyll)], R = L[2].R;
  const U = { uSnow: SNOW, uSm: { value: new THREE.Vector3(0, 0, R) }, uDet: { value: det }, uTid: tid, uRel: YTA.uRel, uSol: TACKE.uSol, ...SPAR }, ms = L.flatMap((l, n) => {
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uS: { value: l.tex }, uSk: l.k });
      s.vertexShader = s.vertexShader.replace('void main() {', `uniform highp sampler2D uS; uniform vec4 uSk; uniform vec3 uSm; uniform float uSnow; ${SPAR_GLSL}${SKUGG_GLSL}
varying vec3 vSnw; varying float vDj, vSku; vec3 tP, tN; float cov;
float topp(vec2 c){ vec2 w = c * uSk.z, q = abs(w - uSm.xy); vec4 t = texelFetch(uS, ivec2(mod(c, uSk.w)), 0);
 cov = max(t.a, smoothstep(0.42, 0.95, t.b * uSnow)) * smoothstep(uSm.z - 2.0, uSm.z * 0.72, max(q.x, q.y)); float h = t.g * cov;
 ${n ? '' : `float k = sparK(w) * smoothstep(${(l.R - 0.3).toFixed(2)}, ${(l.R * 0.72).toFixed(2)}, max(q.x, q.y)); if (k > 0.0) { vec2 r = textureLod(uTr, w / uTrO.z, 0.0).rg; h = mix(h, min(h, 0.05), clamp(r.r * 1.25, 0.0, 1.0) * k) + min(h, 0.25) * r.g * 0.42 * k * (1.0 - r.r); }`}
 return t.r + h - 0.6 * (1.0 - smoothstep(0.0, 0.05, t.g * cov)); }
void snoCalc(){ vec2 c = uSk.xy + position.xz; float s = uSk.z, y = topp(c); vDj = cov; vSku = 0.0;
 if (uSol.w > 0.02) { float m = -1.0; for (int i = 0; i < 4; i++) { float d = i == 0 ? 0.6 : i == 1 ? 1.3 : i == 2 ? 2.8 : 5.5; vec4 t = texelFetch(uS, ivec2(tkQ(uSk, c, d)), 0); m = max(m, (t.r + t.g * cov - y) / max(d, s) - uSol.z); } vSku = tkM(m) * cov; }
 tN = normalize(vec3(topp(c - vec2(1.0, 0.0)) - topp(c + vec2(1.0, 0.0)), 2.0 * s, topp(c - vec2(0.0, 1.0)) - topp(c + vec2(0.0, 1.0)))); tP = vec3(c.x * s, y - 0.3 * position.y, c.y * s); vSnw = tP; }
void main() { snoCalc();`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = tN;').replace('#include <begin_vertex>', 'vec3 transformed = tP;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uDet, uRel; uniform float uTid; ${SPAR_GLSL}\nvarying vec3 vSnw; varying float vDj, vSku; vec3 gBump = vec3(0.0); vec2 gTr = vec2(0.0);\nvoid main() {`)
        .replace('#include <map_fragment>', `float gDist = length(vViewPosition), gBerg = 0.0, gSnow = 1.0, grassy = 0.0; vec2 uvm = vec2(vSnw.x / ${size.toFixed(1)} + 0.5, 0.5 - vSnw.z / ${size.toFixed(1)});
 float sn = texture2D(uDet, uvm * 61.0).b * 0.6 + texture2D(uDet, uvm * 9.0).b * 0.4; vec2 su = vSnw.xz / 6.5; float q = 1.0 / 256.0, r0 = texture2D(uRel, su).b;
 ${lite ? '' : 'gBump = vec3(r0 - texture2D(uRel, su + vec2(q, 0.0)).b, 0.0, r0 - texture2D(uRel, su + vec2(0.0, q)).b) * 6.0 * smoothstep(90.0, 20.0, gDist);'}
 diffuseColor.rgb = vec3(0.47, 0.53, 0.63) * (0.8 + 0.24 * sn + 0.16 * r0);
 // Lös snö som vinden drar med sig längs marken.
 vec2 vu = vec2(dot(vSnw.xz, vec2(${VIND[0]}, ${VIND[1]})), dot(vSnw.xz, vec2(${-VIND[1]}, ${VIND[0]}))); float yr = texture2D(uDet, vec2(vu.x * 0.008 - uTid * 0.045, vu.y * 0.045)).b * 0.6 + texture2D(uDet, vec2(vu.x * 0.021 - uTid * 0.10, vu.y * 0.10 + 0.3)).b * 0.4; yr = smoothstep(0.52, 0.72, yr);
 diffuseColor.rgb *= (1.0 + 0.2 * yr) * mix(vec3(1.0), vec3(0.55, 0.63, 0.8), vSku); gBump *= 1.0 - 0.6 * yr;
 ${MARK_SPAR(lite)}`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gBump, 0.0)).xyz);')
        .replace('#include <emissivemap_fragment>', lite ? '#include <emissivemap_fragment>' : `#include <emissivemap_fragment>
 if (gDist < 16.0) { vec2 gc = floor(vSnw.xz * 55.0); float gh = fract(sin(dot(gc, vec2(12.9898, 78.233))) * 43758.5453), gv = fract(gh * 91.7 + dot(normalize(vViewPosition), vec3(3.1, 5.3, 2.7)) * 2.0); totalEmissiveRadiance += vec3(0.55, 0.6, 0.7) * step(0.985, gh) * smoothstep(0.86, 1.0, gv) * smoothstep(16.0, 5.0, gDist) * directGlimt; }`); if (!lite) s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uGlimt;\n#define directGlimt uGlimt.x\nvoid main() {'), s.uniforms.uGlimt = GLIMT; };
    mat.customProgramCacheKey = () => 'sno' + n + (lite ? 1 : 0); return lager(l, n ? Math.round(L[n - 1].N * L[n - 1].cell / l.cell) : 0, mat).map(m => { m.renderOrder = 0.9; scene.add(m); return m; }); });
  const GLIMT = { value: new THREE.Vector3(1, 0, 0) }; let on = false, seT = 0, nagon = false;
  return { L, glimt: GLIMT, get pa() { return on; },
    // Hur högt snön når över marken just här, innan någon har trampat i den.
    topp(x, z) { if (!on) return 0; for (const l of [L[0], L[1]]) { const g = l.las(x, z, 1); if (g === null) continue; return g * Math.max(l.las(x, z, 3), smooth(0.42, 0.95, l.las(x, z, 2) * SNOW.value)); } return 0; },
    // Ligger hela rutan under minst d meter snö? null: det går inte att säga ännu. Gräset där syns inte och behöver inte ritas.
    tackt(x0, x1, z0, z1, d) { if (!on) return false; const l = L[2]; for (let x = x0; x < x1 + 2; x += 2.5) for (let z = z0; z < z1 + 2; z += 2.5) { const a = Math.min(x, x1), b = Math.min(z, z1), h = l.las(a, b, 1); if (h === null) return null; if (h * Math.max(l.las(a, b, 3), smooth(0.42, 0.95, l.las(a, b, 2) * SNOW.value)) < d) return false; } return true; },
    update(dt, x, z, nara, ms0 = 3) { const vis = v => { on = v; for (const m of ms) m.visible = v; }; if (!nara) { if (on) vis(false); return; }
      const cx = mitt(x), cz = mitt(z), S = U.uSm.value, slut = performance.now() + ms0;
      if (cx !== S.x || cz !== S.y || !L[0].on) { const k = L.map(l => l.k.value.clone()); let ok = true; for (let n = 2; n >= 0 && ok; n--) ok = L[n].till(cx, cz, slut); if (ok) { S.set(cx, cz, R); seT = 0; } else { L.forEach((l, n) => l.k.value.copy(k[n])); if (Math.max(Math.abs(cx - S.x), Math.abs(cz - S.y)) > 4) { L[0].on = false; vis(false); return; } } }
      if ((seT -= dt) <= 0) { seT = 0.7; nagon = false; const D = L[2].D, c = SNOW.value; for (let i = 0; i < D.length; i += 4) if (D[i + 1] > 0.05 && (D[i + 3] > 0.05 || D[i + 2] * c > 0.45)) { nagon = true; break; } }
      if (on !== (nagon && L[0].on)) vis(nagon && L[0].on); } };
}

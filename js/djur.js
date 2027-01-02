// De formade djuren: laddar modellerna i assets/djur/, rör dem och ritar dem. Modellerna byggs av tools/djur/bygg.sh.
// Alla djur av samma slag ritas på en gång. Varje djur har ett eget skelett, som räknas ut här och läggs i en liten bild som grafikkortet läser.
// Benen löses så att klövarna står still på marken medan de bär, på samma sätt som hästens, men med mått från varje djurs egna leder.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js';
import { heightAt } from './world.js';

const TAU = Math.PI * 2, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x);
// steg: steglängd mot benlängd och fart. lyft: hur högt foten går. hopp: kroppens gung i språng. boj: hur mycket ryggen böjs i språng. skutt: hoppar fram i alla farter. ton: hur mycket färgen skiljer mellan djuren.
export const ARTER = {
  radjur: { steg: 2.6, lyft: 1, hopp: 0.13, boj: 0.16, ton: 0.10, svans: 0.5, nara: 15 },
  rav: { steg: 2.5, lyft: 0.8, hopp: 0.07, boj: 0.26, ton: 0.06, svans: 0.16, fot: 0.5, nara: 11 },
  alg: { steg: 2.5, lyft: 1, hopp: 0.07, boj: 0.08, ton: 0.10, svans: 0.5, nara: 20 },
  ren: { steg: 2.6, lyft: 0.9, hopp: 0.08, boj: 0.10, ton: 0.14, svans: 0.5, nara: 15 },
  far: { boja: 1.8, steg: 2.5, lyft: 0.8, hopp: 0.10, boj: 0.10, ton: 0.08, svans: 0.5, nara: 11 },
  hare: { steg: 3.4, lyft: 0.8, hopp: 0.22, boj: 0.30, ton: 0.08, svans: 0.5, fot: 0.3, nara: 8, skutt: true },
};
// Gångarterna: när fötterna slår i marken (vänster fram, höger fram, vänster bak, höger bak), hur stor del av steget de bär, och lyftet mot benlängden.
const GANG = [{ slag: [0.75, 0.25, 0.5, 0], bar: 0.62, lyft: 0.12 }, { slag: [0, 0.5, 0.5, 0], bar: 0.44, lyft: 0.18 }, { slag: [0.5, 0.58, 0, 0.07], bar: 0.26, lyft: 0.3 }];

const SKIN = `attribute vec4 ben, vikt; attribute float rad; uniform highp sampler2D uBen; vec4 bR0, bR1, bR2;
void benR(){ ivec4 b = ivec4(ben + 0.5) * 3; int r = int(rad + 0.5); bR0 = bR1 = bR2 = vec4(0.0);
 for (int i = 0; i < 4; i++) { float w = vikt[i]; if (w > 0.0) { bR0 += w * texelFetch(uBen, ivec2(b[i], r), 0); bR1 += w * texelFetch(uBen, ivec2(b[i] + 1, r), 0); bR2 += w * texelFetch(uBen, ivec2(b[i] + 2, r), 0); } } }
`;
const skinna = (sh, tex) => { sh.uniforms.uBen = { value: tex };
  sh.vertexShader = SKIN + sh.vertexShader.replace('#include <begin_vertex>', 'vec4 bp = vec4(position, 1.0); vec3 transformed = vec3(dot(bR0, bp), dot(bR1, bp), dot(bR2, bp));').replace('#include <beginnormal_vertex>', 'benR(); vec3 objectNormal = vec3(dot(bR0.xyz, normal), dot(bR1.xyz, normal), dot(bR2.xyz, normal));'); };
function material(tex, farg, lut, enkel) {
  const m = enkel ? new THREE.MeshLambertMaterial({ map: farg }) : new THREE.MeshStandardMaterial({ map: farg, normalMap: lut, roughness: 0.84, metalness: 0 });
  m.onBeforeCompile = sh => { skinna(sh, tex); if (enkel) { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nbenR();').replace('benR(); vec3 objectNormal', 'vec3 objectNormal'); return; }
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec3 lu = texture2D(normalMap, vNormalMapUv).xyz; float gl = lu.z;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, gl);')
      .replace('#include <normal_fragment_maps>', 'vec2 lv = (lu.xy * 2.0 - 1.0) * normalScale; normal = normalize(tbn * vec3(lv, sqrt(max(0.05, 1.0 - dot(lv, lv)))));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 { float pk = 1.0 - gl, kant = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5); reflectedLight.directSpecular *= mix(0.45, 1.0, gl); reflectedLight.directDiffuse *= 1.0 + 0.32 * pk * kant; reflectedLight.indirectDiffuse *= 1.0 + 0.15 * pk * kant; }   // pälsens lyster i släpljus`); };
  m.customProgramCacheKey = () => 'djur' + (enkel ? 'e' : ''); return m;
}
const djupMat = tex => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = sh => { sh.uniforms.uBen = { value: tex }; sh.vertexShader = SKIN + sh.vertexShader.replace('#include <begin_vertex>', 'benR(); vec4 bp = vec4(position, 1.0); vec3 transformed = vec3(dot(bR0, bp), dot(bR1, bp), dot(bR2, bp));'); }; m.customProgramCacheKey = () => 'djurd'; return m; };

// ---------- Laddning ----------
const MOD = {};
export function laddaDjur(id, enkel) { return MOD[id] ||= (async () => {
  const buf = await (await fetch(`assets/djur/${id}.bin`)).arrayBuffer(), jl = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), o0 = 4 + jl, tl = new THREE.TextureLoader();
  const [farg, lut] = await Promise.all([tl.loadAsync(`assets/djur/${id}_f.webp`), enkel ? null : tl.loadAsync(`assets/djur/${id}_n.webp`)]); farg.colorSpace = THREE.SRGBColorSpace; farg.anisotropy = 4; if (lut) lut.anisotropy = 2;
  const geo = J.nat.map(({ n, i, a }) => { const g = new THREE.BufferGeometry(), at = (k, T, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(new T(buf, o0 + a[k], n * s), s, norm)), q = new Uint16Array(buf, o0 + a.position, n * 3), p = new Float32Array(n * 3);
    for (let k = 0; k < n * 3; k++) p[k] = J.lo[k % 3] + q[k] / 65535 * (J.hi[k % 3] - J.lo[k % 3]); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    at('normal', Int8Array, 4, true); at('uv', Uint16Array, 2, true); at('ben', Uint8Array, 4, false); at('vikt', Uint8Array, 4, true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o0 + a.index, i), 1)); return g; });
  const M = { id, J, geo, farg, lut, art: ARTER[id] }; rigg(M); return M; })(); }

// ---------- Skelettet ----------
// Matriserna är rader om fyra tal: tre rader per ben. rot och fram räknas i viloläget, så att vridningen noll är formen som den byggdes.
const rotTill = (A, o, P, po, p, rx, ry, rz, s = 1) => { // A[o] = P[po] * (vrid runt p)
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);   // Y * X * Z
  const a = (cy * cz + sy * sx * sz) * s, b = (-cy * sz + sy * sx * cz) * s, c = sy * cx * s, d = cx * sz * s, e = cx * cz * s, f = -sx * s, g = (-sy * cz + cy * sx * sz) * s, h = (sy * sz + cy * sx * cz) * s, i = cy * cx * s;
  const tx = p[0] - (a * p[0] + b * p[1] + c * p[2]), ty = p[1] - (d * p[0] + e * p[1] + f * p[2]), tz = p[2] - (g * p[0] + h * p[1] + i * p[2]);
  for (let r = 0; r < 3; r++) { const q = po + r * 4, u = o + r * 4, x = P[q], y = P[q + 1], z = P[q + 2]; A[u] = x * a + y * d + z * g; A[u + 1] = x * b + y * e + z * h; A[u + 2] = x * c + y * f + z * i; A[u + 3] = x * tx + y * ty + z * tz + P[q + 3]; } };
const R2 = (y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [y * c - z * s, y * s + z * c]; }, vin = (y, z) => Math.atan2(z, y), nrm = a => Math.atan2(Math.sin(a), Math.cos(a));
const NOLL = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
// Ställer djuret på marken: kroppen följer lutningen och varje fot får sin egen höjd. k: djurets storlek, pos: får platsen om någon vill ha den.
const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function placera(F, a, d, k = 1, pos = _p) { const M = F.M; pos.set(a.x, heightAt(a.x, a.z), a.z); if (!M) { F.ladda(); return; }
  const s = Math.sin(a.yaw), c = Math.cos(a.yaw), J = M.J, h = (x, z) => heightAt(a.x + c * x + s * z, a.z - s * x + c * z), zf = J.fram[4][1] * k, zb = J.bak[4][1] * k, bx = J.piv[J.ben[0]][0] * k; let lut = 0, y;
  if (d < 40) { const H = [h(bx, zf), h(-bx, zf), h(bx, zb), h(-bx, zb)], f = (H[0] + H[1]) / 2, b = (H[2] + H[3]) / 2; lut = Math.atan2(f - b, zf - zb); y = f - zf * (f - b) / (zf - zb); for (let i = 0; i < 4; i++) a.mark[i] = clamp((H[i] - (i < 2 ? f : b)) * Math.cos(lut) / k, -0.12 * M.hojd, 0.12 * M.hojd); }
  else { const f = h(0, zf), b = h(0, zb); lut = Math.atan2(f - b, zf - zb); y = f - zf * (f - b) / (zf - zb); a.mark.fill(0); }
  pos.y = y; _e.set(-lut, a.yaw, 0); _m.compose(pos, _q.setFromEuler(_e), _s.setScalar(k)); F.add(_m, a, d); }
function rigg(M) { const J = M.J; M.hojd = J.fram[0][0];
  const ben = (L, f) => { const [S, E, K, F, H] = L, l1 = Math.hypot(E[0] - S[0], E[1] - S[1]), l2 = Math.hypot(K[0] - E[0], K[1] - E[1]); return { S, E, K, F, H, l1, l2, f, platt: !f && K[0] < 0.25 * S[0], sida: Math.sign((K[0] - S[0]) * (E[1] - S[1]) - (K[1] - S[1]) * (E[0] - S[0])), a1: vin(E[0] - S[0], E[1] - S[1]), a2: vin(K[0] - E[0], K[1] - E[1]), aL: vin(F[0] - S[0], F[1] - S[1]) }; };
  M.ben = [ben(J.fram, 1), ben(J.fram, 1), ben(J.bak, 0), ben(J.bak, 0)];
  // Betet: hur mycket halsen ska böjas, och kroppen luta, för att nosen ska nå marken.
  const P = J.piv, nos = (k, n) => { const t = [0, n, 0, 0, 0, 0]; let q = [J.nos[1], J.nos[2]]; const v = [[5, 0.95 - 1.35 * k - n], [4, 0.35 * k], [3, k], [0, n]]; for (const [b, a] of v) { const p = P[b], r = R2(q[0] - p[1], q[1] - p[2], a); q = [p[1] + r[0], p[2] + r[1]]; } return q[0]; };
  let k = 0, n = 0; while (nos(k, n) > 0.03 * M.hojd && k < (M.art.boja || 1.35)) k += 0.01; while (nos(k, n) > 0.03 * M.hojd && n < 0.3) n += 0.005; M.bete = { k, n, h: 0.95 - 1.35 * k - n };
}
// Löser ett ben. ty, tz: dit foten ska, i den kroppsdelens mått som benet sitter i. vik: hur mycket benet viks. fot: fotens egen vinkel. Ger vridningen av benets fyra delar.
const ut4 = [0, 0, 0, 0];
function losBen(B, ty, tz, vik, fot) { let q = R2(B.F[0] - B.H[0], B.F[1] - B.H[1], fot); const fy = ty + q[0], fz = tz + q[1], lin = nrm(vin(fy - B.S[0], fz - B.S[1]) - B.aL); let c = lin * 0.9 + vik * (B.f ? 1.5 : 0.75); q = R2(B.K[0] - B.F[0], B.K[1] - B.F[1], c);
  if (B.platt && q[0] < B.K[0] - B.F[0]) { c = 0; q = [B.K[0] - B.F[0], B.K[1] - B.F[1]]; }   // haren går på hela foten: hälen får inte ner i marken
  const ky = fy + q[0] - B.S[0], kz = fz + q[1] - B.S[1], d = clamp(Math.hypot(ky, kz), Math.abs(B.l1 - B.l2) + 1e-3, (B.l1 + B.l2) * 0.9995), a = Math.acos(clamp((B.l1 * B.l1 + d * d - B.l2 * B.l2) / (2 * B.l1 * d), -1, 1)), g = vin(ky, kz), u = g + a * B.sida, ey = Math.cos(u) * B.l1, ez = Math.sin(u) * B.l1, r = d / (Math.hypot(ky, kz) || 1), w = vin(ky * r - ey, kz * r - ez);
  ut4[0] = nrm(u - B.a1); ut4[1] = nrm(w - B.a2); ut4[2] = c; ut4[3] = fot; return ut4; }

const _b = new Float32Array(64 * 12), v = { rx: new Float32Array(64), ry: new Float32Array(64), rz: new Float32Array(64) };
// a: { ph, fart (m/s), ned (0–1 betar), vrid, lyft (huvudet), T, i, mark: [höjd under varje fot], horn }. Fyller raden r i bilden med skelettet.
export function stall(M, a, ut, r) {
  const { J, art, hojd: H } = M, P = J.piv, n = P.length, { rx, ry, rz } = v, u = a.fart / Math.sqrt(9.8 * H), g1 = art.skutt ? 1 : smooth(0.75, 1.0, u), g2 = art.skutt ? 1 : smooth(1.7, 2.1, u), on = smooth(0.02, 0.18, u), ph = a.ph, T = a.T, i0 = a.i * 1.7; rx.fill(0); ry.fill(0); rz.fill(0);
  const G = [(1 - g1), g1 * (1 - g2), g1 * g2], steg = M.stegl(u), c1 = Math.cos(TAU * (ph - 0.25)), c2 = Math.cos(TAU * 2 * (ph - 0.3)), ned = a.ned * (1 - smooth(0.3, 0.6, u));
  let y0 = on * H * (G[0] * 0.012 * Math.cos(TAU * 2 * ph) + G[1] * 0.03 * Math.cos(TAU * 2 * (ph - 0.47)) - G[2] * art.hopp * (0.55 * c2 + 0.2)) - H * 0.012, lut = -on * G[2] * 0.15 * c1 + M.bete.n * ned, bj = on * G[2] * art.boj * Math.cos(TAU * (ph - 0.93));
  rx[0] = lut; rx[1] = -bj; rx[2] = bj * 0.7; rz[1] = on * G[0] * 0.03 * Math.sin(TAU * ph); rz[2] = -rz[1];
  // hals och huvud
  const k = M.bete.k * ned, tugg = ned * 0.05 * Math.sin(T * 2.3 + i0), nick = on * (G[0] * 0.04 * Math.cos(TAU * 2 * ph) - G[2] * 0.12 * c1), spr = on * G[2] * 0.28 - a.lyft * 0.1, vr = a.vrid * (1 - 0.6 * ned);
  rx[3] = k + nick + spr - lut * (1 - ned) * 0.5; rx[4] = 0.35 * k + spr * 0.3 + tugg; rx[5] = M.bete.h * ned - nick * 1.2 - spr * 0.9 + tugg - lut * (1 - ned) * 0.4 - bj * 0.5 + 0.03 * Math.sin(T * 0.9 + i0); ry[3] = vr * 0.3; ry[4] = vr * 0.35; ry[5] = vr * 0.45; rz[5] = -vr * 0.12 * (1 - ned);
  // öron som lyssnar och svans
  for (const s of [0, 1]) { const q = Math.sin(T * (0.53 + s * 0.17) + i0 * 2.1 + s * 2), f = Math.max(0, Math.sin(T * 1.1 + i0 * 3 + s * 1.3) - 0.96) * 25 * Math.sin(T * 38); ry[6 + s] = (s ? -1 : 1) * (0.25 * smooth(0.3, 0.9, q) + 0.25 * f); rx[6 + s] = -0.5 * on * G[2] - 0.25 * smooth(-0.4, -0.9, q) * (1 - on); }
  for (let s = J.svans; s < J.ben[0]; s++) { const q = s - J.svans; ry[s] = (0.10 * Math.sin(T * 1.3 + i0 - q * 0.8) + on * 0.10 * Math.sin(TAU * ph - q * 0.9)) * (art.svans < 0.3 ? 1 : 2); rx[s] = art.svans < 0.3 ? on * (G[2] * 0.30 + G[1] * 0.13) * (q ? 0.3 : 1) + 0.04 * Math.sin(T * 0.7 - q + i0) + on * G[2] * 0.14 * Math.cos(TAU * (ph - 0.2 - q * 0.12)) : (on * G[2] * 0.5 + 0.35 * Math.max(0, Math.sin(T * 0.8 + i0) - 0.9) * 10 * Math.sin(T * 24)); }
  const rot = _b; for (let q = 0; q < 12; q++) ut[r + q] = NOLL[q];
  rotTill(rot, 0, NOLL, 0, P[0], rx[0], 0, 0); rot[7] += y0; for (let b = 1; b < J.ben[0]; b++) rotTill(rot, b * 12, rot, J.par[b] * 12, P[b], rx[b], ry[b], rz[b]);
  // benen
  for (let f = 0; f < 4; f++) { const B = M.ben[f], pr = (f < 2 ? 2 : 1), pa = rx[0] + rx[pr]; let z = 0, y = 0, vik = 0, fot = 0;
    for (let g = 0; g < 3; g++) { const w = G[g]; if (w < 0.01) continue; const Q = GANG[g], bar = Math.min(Q.bar, 1.05 * H / steg), L = steg * bar / 2, p = fr(ph - Q.slag[f]), st = p < bar, t = st ? p / bar : (p - bar) / (1 - bar); let zz, yy = 0, vv = 0, ff;
      if (st) { zz = L * (1 - 2 * t); ff = -0.12 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (g ? 1 : 0.4) + 0.55 * sm((t - 0.75) / 0.25); }
      else { const e = t * t * (3 - 2 * t) - 0.35 * Math.sin(TAU * t) * 0.16; zz = -L + 2 * L * e; yy = Q.lyft * H * art.lyft * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.1) * (B.f ? 1 : 0.8); vv = Math.sin(Math.PI * Math.pow(t, 0.75)) * (g === 2 ? 0.95 : g ? 0.8 : 0.55); ff = lerp(0.55, -0.1, sm(t * 1.25)) + 0.9 * (art.fot || 1) * vv; }
      z += w * zz; y += w * yy; vik += w * vv; fot += w * ff; }
    z *= on; y *= on; vik *= on; fot *= on; const my = a.mark ? a.mark[f] : 0;
    // från marken till den kroppsdel som benet sitter i, sett från sidan
    const ty = B.H[0] + y + my, tz = B.H[1] + z + (B.f ? 0.10 * H * ned * (f ? 1 : -1) : 0), o = pr * 12, m5 = rot[o + 7], m6 = rot[o + 11], q = R2(ty - m5, tz - m6, -pa), a4 = losBen(B, q[0], q[1], vik, fot - pa), b0 = J.ben[f];
    for (let b = 0; b < 4; b++) rotTill(rot, (b0 + b) * 12, rot, (b ? b0 + b - 1 : pr) * 12, P[b0 + b], a4[b] - (b ? a4[b - 1] : 0), 0, 0); }
  if (J.horn >= 0) rotTill(rot, J.horn * 12, rot, 5 * 12, P[J.horn], 0, 0, 0, a.horn ? 1 : 0.001);
  ut.set(rot.subarray(0, n * 12), r);
}

// ---------- En flock ----------
// add(läge, djur) lägger till ett djur i bilden, klar() skickar allt till grafikkortet. o: { enkel: svag telefon, skugga }
export function buildFlock(scene, id, max, o) {
  let M = null, tex = null, D = null, ms = null, n = 0, nn = [0, 0], bedd = false; const art = ARTER[id], farg = new THREE.Color();
  const ladda = () => { if (bedd) return; bedd = true; laddaDjur(id, o.enkel).then(m => { M = m; M.stegl ||= u => Math.max(0.5, art.steg * Math.pow(u, 0.6)) * M.hojd; const nb = M.J.piv.length; D = new Float32Array(nb * 12 * max); tex = new THREE.DataTexture(D, nb * 3, max, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
      const mat = material(tex, M.farg, M.lut, o.enkel), dm = djupMat(tex); ms = M.geo.map(g0 => { const g = new THREE.BufferGeometry(); for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.setIndex(g0.index); g.setAttribute('rad', new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage)); const q = new THREE.InstancedMesh(g, mat, max); q.customDepthMaterial = dm; q.castShadow = !!o.skugga; q.receiveShadow = !o.enkel; q.frustumCulled = false; q.count = 0; q.visible = false; for (let i = 0; i < max; i++) q.setColorAt(i, farg.set('#fff')); scene.add(q); return q; }); }).catch(e => console.warn('djur', id, e)); };
  return { id, ladda, get M() { return M; }, get nat() { return ms; },
    // Stegets läge när djuret har gått dt sekunder i sin fart. Ger numret på foten som just slog i marken, eller -1.
    steg(a, dt) { if (!M) return -1; const u = a.fart / Math.sqrt(9.8 * M.hojd), p0 = a.ph || 0; a.ph = fr(p0 + dt * a.fart / M.stegl(u)); const G = GANG[art.skutt || u > 1.9 ? 2 : u > 0.87 ? 1 : 0]; if (u < 0.1) return -1; for (let f = 0; f < 4; f++) if (fr(a.ph - G.slag[f]) < fr(p0 - G.slag[f])) return f; return -1; },
    add(m, a, avst) { if (!M) { ladda(); return; } if (n >= max) return; const l = o.enkel || avst > art.nara * (o.touch ? 0.65 : 1) ? 1 : 0, q = ms[l], k = nn[l]++; stall(M, a, D, n * M.J.piv.length * 12); q.setMatrixAt(k, m); q.geometry.attributes.rad.array[k] = n++; const t = 1 - art.ton * (0.5 + 0.5 * Math.sin(a.i * 7.3 + 1)); q.instanceColor.setXYZ(k, t * (1 + 0.03 * Math.sin(a.i * 3.1)), t, t); },
    klar() { if (!ms) return; for (let l = 0; l < 2; l++) { const q = ms[l]; q.count = nn[l]; q.visible = nn[l] > 0; if (nn[l]) { q.instanceMatrix.needsUpdate = q.instanceColor.needsUpdate = q.geometry.attributes.rad.needsUpdate = true; } } if (n) tex.needsUpdate = true; n = 0; nn[0] = nn[1] = 0; } };
}

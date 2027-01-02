// Hästens man, lugg och svans: tunna remsor med målade hårstrån som ligger i lager och följer skelettet.
// Manen ligger mot halsens yta i stället för att skära genom den. Formen räknas ut en gång per frisyr och delas av alla hästar.
import * as THREE from 'three';
import { rng, lerp, clamp } from './util.js?v=1798895028';
import { SUNV } from './fx.js?v=1798895028';

let _tex = null;
// Fyra olika hårslingor bredvid varandra. Roten är uppe och tät, topparna glesnar. Den fjärde är tätare och används till det understa lagret.
function hairTex() {
  if (_tex) return _tex;
  const W = 512, H = 512, cv = document.createElement('canvas'), R = rng(71); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.lineCap = 'round';
  for (let k = 0; k < 4; k++) { const x0 = k * 128, n = k === 3 ? 150 : 95;
    for (let i = 0; i < n; i++) { const a = R(), x = 14 + a * 100, edge = Math.abs(a - 0.5) * 2, len = H * (k === 3 ? 0.72 + R() * 0.27 : 0.5 + R() * 0.49) * (1 - edge * edge * 0.3), dx = (R() - 0.5) * 20 + (0.5 - a) * 26, wv = (R() - 0.5) * 10, l = 120 + R() * 125 | 0, w = 1.6 + R() * 2.8;
      for (let s = 0; s < 14; s++) { const p = s / 14, q = (s + 1) / 14, X = t => x0 + clamp(x + dx * t * t + Math.sin(t * 5 + a * 9) * wv * t, 5, 123); c.strokeStyle = `rgb(${l},${l},${l})`; c.lineWidth = Math.max(0.9, w * (1 - 0.75 * p * p)); c.beginPath(); c.moveTo(X(p), p * len - 3); c.lineTo(X(q), q * len - 3); c.stroke(); } } }
  // Färgen fylls ut under de genomskinliga delarna, så att kanterna inte blir mörka.
  const im = c.getImageData(0, 0, W, H), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { const f = d[i + 3] / 255; d[i] = d[i + 1] = d[i + 2] = d[i] * f + 180 * (1 - f); } c.putImageData(im, 0, 0);
  _tex = new THREE.CanvasTexture(cv); _tex.flipY = false; _tex.anisotropy = 4; return _tex;
}

// Kroppens yta utan man och svans, för att kunna lägga håret mot den.
function skinOf(geo, noEars) {
  const P = geo.attributes.position, K = geo.attributes.part, I = geo.index, tri = [], pt = [];
  for (let i = 0; i < P.count; i++) if (K.getX(i) < 0.5 && P.getY(i) > 1.1 && P.getZ(i) > 0.2) pt.push(i);
  for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.some(v => K.getX(v) > 0.5 || P.getY(v) < 1.1 || P.getZ(v) < 0.2 || (noEars && P.getY(v) > 2.072))) continue; tri.push(t.map(v => new THREE.Vector3().fromBufferAttribute(P, v))); }
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  return {
    cast(o, d) { ray.origin.copy(o); ray.direction.copy(d); let best = null, bd = 1e9; for (const t of tri) if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) { const q = hit.distanceToSquared(o); if (q < bd) { bd = q; best = hit.clone(); } } return best; },
    weights(p) { let b = 0, bd = 1e9; for (const i of pt) { const q = (P.getX(i) - p.x) ** 2 + (P.getY(i) - p.y) ** 2 + (P.getZ(i) - p.z) ** 2; if (q < bd) { bd = q; b = i; } } return [[si.getX(b), si.getY(b), si.getZ(b), si.getW(b)], [sw.getX(b), sw.getY(b), sw.getZ(b), sw.getW(b)]]; } };
}

export function buildHair(mesh, style, eye) {
  const geo = mesh.geometry, skin = geo.userData.skin || (geo.userData.skin = skinOf(geo)), bones = mesh.skeleton.bones, R = rng(style === 'lang' ? 5 : 6);
  const pos = [], nrm = [], tan = [], uv = [], tip = [], sort = [], bi = [], bw = [], idx = [], X = new THREE.Vector3(1, 0, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);
  // En remsa: punkter längs håret, utåtriktning och skelettvikter i varje punkt.
  function card(pts, outs, wts, w, col, tip0 = 0, vv = 0.97, so = 0) { const b = pos.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) { const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = t.clone().cross(outs[i]).normalize(), k = i / (n - 1), ww = w * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.1)) - 0.25 * k);
      for (const q of [-1, 1]) { pos.push(pts[i].x + s.x * ww * q, pts[i].y + s.y * ww * q, pts[i].z + s.z * ww * q); const o = outs[i].clone().addScaledVector(s, q * 0.35).normalize(); nrm.push(o.x, o.y, o.z); tan.push(t.x, t.y, t.z); uv.push((col + 0.5 + q * 0.47) / 4, 0.01 + k * vv); sort.push(so); tip.push(lerp(tip0, 1, k)); bi.push(...wts[i][0]); bw.push(...wts[i][1]); }
      if (i) { const a = b + i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } } }
  const crest = z => { const h = skin.cast(v(0.002, 3, z), v(0, -1, 0)); return h ? h.y : 1.8; };
  // ---------- Manen ----------
  const Z0 = 0.46, Z1 = 1.2, braid = style === 'flatad', long = style === 'lang';
  const mane = (z, side, L, off, w, col) => { const y0 = crest(z), N = long ? 8 : 5, pts = [], outs = [], wts = []; let lean = (R() - 0.5) * 0.05;
    for (let i = 0; i <= N; i++) { const k = i / N, s = L * k, zz = z + lean * k - 0.05 * k * k * (long ? 1.6 : 1); let y, x;
      if (s < 0.035) { const a = s / 0.035; x = side * a * 0.03; y = y0 + off * 0.8 + 0.012 * Math.sin(a * Math.PI * 0.5) - 0.006 * a; }
      else { y = y0 + 0.006 - (s - 0.035) * (0.985); const h = skin.cast(v(side * 0.6, Math.min(y, y0 - 0.012), zz), v(-side, 0, 0)); x = side * (Math.max(0.03, h ? Math.abs(h.x) : 0.05) + off + 0.012 * k); }
      const p = v(x, y, zz), prev = pts[i - 1]; if (prev && Math.abs(p.x) < Math.abs(prev.x) - 0.012) p.x = side * (Math.abs(prev.x) - 0.012); pts.push(p); outs.push(v(side * Math.min(1, 0.15 + k * 3), 1 - Math.min(0.85, k * 3), 0).normalize()); wts.push(skin.weights(p)); }
    card(pts, outs, wts, w, col); };
  const n = braid ? 30 : 44;
  for (let lay = 0; lay < 3; lay++) for (let i = 0; i < n; i++) { const f = (i + lay * 0.33 + R() * 0.4) / n, z = lerp(Z0, Z1, f), mid = 0.75 + 0.35 * Math.sin(Math.PI * clamp(f * 1.05, 0, 1));
    const L = (braid ? 0.06 : long ? 0.36 : 0.15) * mid * (0.82 + R() * 0.3) * (1 - lay * 0.08); mane(z, 1, L, 0.004 + lay * 0.008, long ? 0.027 : 0.023, lay ? (R() * 3) | 0 : 3); }
  if (!braid) for (let i = 0; i < 46; i++) mane(lerp(Z0, Z1, (i + R()) / 46), -1, (long ? 0.15 : 0.08) * (0.45 + R() * 0.8) * (0.7 + 0.3 * Math.sin(i * 0.9)), 0.004 + (i % 3) * 0.005, 0.017, (R() * 3) | 0);
  const solid = (g, at, wt) => { const b = pos.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + at.x, P.getY(i) + at.y, P.getZ(i) + at.z); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); tan.push(0, -1, 0); uv.push((3.5 + 0.2 * Math.sin(i * 2.4)) / 4, 0.04 + 0.05 * Math.abs(Math.sin(i * 1.7))); tip.push(0); sort.push(0); const q = wt(i, P); bi.push(...q[0]); bw.push(...q[1]); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(b + i); };
  if (braid) for (let i = 0; i < 9; i++) { const z = lerp(Z0 + 0.03, Z1 - 0.03, i / 8), y = crest(z), p = v(0.034, y - 0.004, z), g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.024, 0.03, 0.026); g.computeVertexNormals(); const q = skin.weights(p); solid(g, p, () => q); }
  // ---------- Luggen: från nacken och ner i pannan ----------
  { const ax = v(0, -0.682, 0.731), up = v(0, 0.731, 0.682), h0 = v(0, 1.87, 1.22), L0 = long ? 0.27 : braid ? 0.1 : 0.17;
    for (let i = 0; i < 14; i++) { const x0 = (R() - 0.5) * 0.05, L = L0 * (0.65 + R() * 0.45), sx = (x0 * 1.3 + (R() - 0.5) * 0.03), off = 0.006 + (i % 3) * 0.006, pts = [], outs = [], wts = [], N = 6;
      for (let k = 0; k <= N; k++) { const f = k / N, s = -0.055 + L * f, o = h0.clone().addScaledVector(ax, s).addScaledVector(up, 0.6); o.x = x0 + sx * f; const h = skin.cast(o, up.clone().negate()), p = h || o.addScaledVector(up, -0.45); p.addScaledVector(up, off + 0.01 * Math.sin(Math.PI * f)); pts.push(p); outs.push(up.clone()); wts.push(skin.weights(h0.clone().addScaledVector(ax, 0.05).addScaledVector(up, 0.13))); }
      card(pts, outs, wts, 0.024, i < 4 ? 3 : (R() * 3) | 0); } }
  // ---------- Svansen ----------
  const TB = [1, 2, 3, 4, 5].map(k => bones.findIndex(b => b.name.replace('.', '') === 'tail00' + k)), hipI = bones.findIndex(b => b.name === 'hip'), line = new THREE.CatmullRomCurve3([v(0, 1.585, -0.75), v(0, 1.55, -0.87), v(0, 1.39, -0.965), v(0, 1.14, -0.98), v(0, 0.81, -0.985), v(0, 0.49, -1.0), v(0, 0.3, -1.01)]);
  const tw = y => { const Y = [1.55, 1.39, 1.14, 0.81, 0.49]; let k = 0; while (k < 4 && y < Y[k + 1]) k++; if (y > 1.55) return [[TB[0], hipI < 0 ? TB[0] : hipI, 0, 0], [0.7, 0.3, 0, 0]]; if (k === 4) return [[TB[4], 0, 0, 0], [1, 0, 0, 0]]; const f = (Y[k] - y) / (Y[k] - Y[k + 1]), g = f * f * (3 - 2 * f); return [[TB[k], TB[k + 1], 0, 0], [1 - g * 0.5 - (f > 0.5 ? (f - 0.5) : 0), g * 0.5 + (f > 0.5 ? (f - 0.5) : 0), 0, 0]]; };
  const full = long ? 1 : 0.86;
  { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.1, 0.2, 0.32, 0.45].map(t => line.getPointAt(t))), 8, 0.03, 7, false), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.floor(i / 8), c0 = line.getPointAt(0.45 * r / 8), s = 1.15 - 0.075 * r; P.setXYZ(i, c0.x + (P.getX(i) - c0.x) * s, c0.y + (P.getY(i) - c0.y) * s, c0.z + (P.getZ(i) - c0.z) * s); } g.computeVertexNormals(); solid(g, v(0, 0, 0), (i, Q) => tw(Q.getY(i))); }
  for (let lay = 0; lay < 3; lay++) { const m = lay === 1 ? 22 : 18; for (let i = 0; i < m; i++) { const t0 = lay * 0.035 + R() * 0.26 * (lay ? 1 : 0.4), t1 = Math.min(1, t0 + (0.62 + R() * 0.42) * full), a = ((i + R() * 0.6) / m) * 6.283, pts = [], outs = [], wts = [], N = 9, wob = R() * 6.28, spread = (0.65 + 0.45 * lay * 0.5 + R() * 0.3);
    for (let k = 0; k <= N; k++) { const f = k / N, t = lerp(t0, t1, f), c = line.getPointAt(Math.min(1, t)), T = line.getTangentAt(Math.min(1, t)), B = X.clone(), Nn = T.clone().cross(B).normalize(), rr = (0.026 + 0.075 * Math.sin(Math.PI * clamp(t * 0.85 + 0.08, 0, 1)) * spread) * Math.min(1, 0.55 + f * 2) + 0.012 * lay * Math.min(1, f * 4), ang = a + 0.25 * Math.sin(f * 3 + wob);
      const o = B.multiplyScalar(Math.cos(ang) * 0.85).addScaledVector(Nn, Math.sin(ang)); pts.push(c.clone().addScaledVector(o, rr)); outs.push(o.clone().normalize()); wts.push(tw(pts[k].y)); }
    card(pts, outs, wts, 0.036, lay ? (R() * 3) | 0 : 3); } }
  // ---------- Det lilla: hår i öronen, ögonfransar och morrhår ----------
  if (eye) { const ben = n => Math.max(0, bones.findIndex(b => b.name.replace('.', '') === n)), fast = n => [[ben(n), 0, 0, 0], [1, 0, 0, 0]], A = v(0, -0.682, 0.731), B = v(0, 0.731, 0.682), O = v(0, 1.87, 1.22), hd = (t, u, x) => O.clone().addScaledVector(A, t).addScaledVector(B, u).add(v(x, 0, 0));
    // Ett strå eller en tofs: från p åt hållet d, böjs mot g.
    const tofs = (p, d, g, L, w, col, so, n, wt, vv) => { const pts = [], outs = [], wts = [], N = 4; for (let i = 0; i <= N; i++) { const k = i / N; pts.push(p.clone().addScaledVector(d, L * k).addScaledVector(g, L * k * k * 0.5)); outs.push(n); wts.push(wt); } card(pts, outs, wts, w, col, so === 2 ? 1 : 0.25, vv || 0.97, so); };
    for (const s of [1, -1]) { const sd = s > 0 ? 'L' : 'R';
      { const e0 = hd(-0.072, 0.155, s * 0.052), e1 = hd(-0.150, 0.255, s * 0.077), up = e1.clone().sub(e0).normalize(), f = v(s * 0.35, 0, 1); f.addScaledVector(up, -f.dot(up)).normalize(); const sx = up.clone().cross(f); for (let i = 0; i < 9; i++) { const k = (i % 3) - 1; tofs(e0.clone().addScaledVector(up, 0.012 + 0.03 * ((i / 3) | 0)).addScaledVector(sx, k * 0.013).addScaledVector(f, 0.004), up.clone().addScaledVector(f, 0.28).addScaledVector(sx, -k * 0.3).normalize(), f.clone().multiplyScalar(-0.35), 0.036 + R() * 0.018, 0.009, i % 3, 3, f.clone(), fast('ear' + sd)); } }
      { const c = v(s * eye[0], eye[1], eye[2]), r = eye[3] * 1.13; for (let i = 0; i < 11; i++) { const t = (i / 10 - 0.5) * 0.043, u = 0.0135 * (1 - (t / 0.027) ** 2) ** 0.6 + 0.36 * t, x = Math.sqrt(Math.max(1e-5, r * r - t * t - u * u)), p = c.clone().addScaledVector(A, t).addScaledVector(B, u).add(v(s * x, 0, 0)); tofs(p, v(s, 0, 0).addScaledVector(A, t * 9).addScaledVector(B, 0.45).normalize(), B.clone().multiplyScalar(-0.5), 0.011 + 0.004 * R(), 0.0016, 3, 2, B.clone(), fast('head'), 0.5); } }
      for (let i = 0; i < 9; i++) { const t = 0.385 + R() * 0.05, u = 0.05 + R() * 0.07, h = skin.cast(hd(t, u, s * 0.3), v(-s, 0, 0)); if (!h) continue; tofs(h, v(s, -0.25, 0).addScaledVector(A, 0.3).normalize(), v(0, -0.5, 0), 0.016 + R() * 0.018, 0.0006, 3, 2, v(0, 1, 0), fast('head'), 0.12); } } }
  const G = new THREE.BufferGeometry(), F = (n2, a, s) => G.setAttribute(n2, new THREE.Float32BufferAttribute(a, s)); F('position', pos, 3); F('normal', nrm, 3); F('aTan', tan, 3); F('uv', uv, 2); F('aTip', tip, 1); F('aSort', sort, 1); G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bi, 4)); F('skinWeight', bw, 4); G.setIndex(idx); return G;
}

// Hårets material. Det delar färg, rörelse och tovor (U) med hästens päls.
export function hairMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ map: hairTex(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.72, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = s => { for (const k of ['uMane', 'uCoat', 'uFx', 'uHT', 'uFlow', 'uTang']) s.uniforms[k] = U[k]; s.uniforms.uSunV = SUNV.uSunV;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTip, aSort; varying float vSo; attribute vec3 aTan; uniform float uHT, uFlow; uniform vec2 uTang; varying vec3 vT, vHp; varying float vTip;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vT = normalize(mat3(modelViewMatrix) * (skinMatrix * vec4(aTan, 0.0)).xyz); vHp = position; vTip = aTip; vSo = aSort;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 float tk = aTip * aTip * step(aSort, 0.5), tail = step(position.z, 0.0);
 transformed.x += sin(uHT * 2.1 + position.z * 9.0 + position.y * 4.0) * 0.014 * tk * (1.0 + 1.6 * uFlow) * (1.0 + tail);
 transformed.z -= uFlow * tk * mix(0.09, 0.14, tail); transformed.y += uFlow * tk * mix(0.05, 0.1, tail) * (0.6 + 0.4 * sin(uHT * 9.0 + position.z * 14.0));
 transformed += mix(uTang.x, uTang.y, tail) * smoothstep(0.05, 0.7, aTip) * step(aSort, 0.5) * vec3(0.045 * sin(position.y * 41.0 + position.z * 23.0), 0.03 * sin(position.z * 57.0 + position.y * 19.0), 0.04 * sin(position.y * 33.0 - position.z * 31.0));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMane, uCoat, uSunV; uniform vec2 uFx; varying float vSo; varying vec3 vT, vHp; varying float vTip;')
      .replace('#include <map_fragment>', `vec4 hs = texture2D(map, vMapUv); diffuseColor.a = hs.a * (1.0 + 0.25 * max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 512.0)));
 vec3 hc = uFx.x > 0.5 ? 0.5 + 0.5 * cos(6.283 * (vHp.z * 0.9 + vHp.y * 0.7 + vec3(0.0, 0.33, 0.67))) : uMane; if (vSo > 2.5) hc = uCoat * 0.55 + 0.02; else if (vSo > 1.5) hc = vec3(0.0); hc = max(hc, vec3(0.012, 0.010, 0.009));
 diffuseColor.rgb = hc * (0.35 + 1.0 * hs.g) * mix(0.62, 1.12, smoothstep(0.0, 0.5, vTip));   // mörkare inne vid roten, slingor i olika ton`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 { vec3 T = normalize(vT + normal * (hs.g - 0.7) * 0.35), H = normalize(uSunV + normalize(vViewPosition)); float th = dot(T, H), sp = sqrt(max(0.0, 1.0 - th * th)); reflectedLight.directSpecular *= 0.3; reflectedLight.directSpecular += (reflectedLight.directDiffuse * 0.8 + 0.03 * dot(reflectedLight.directDiffuse, vec3(1.0))) * (pow(sp, 60.0) + 0.35 * pow(sp, 14.0)) * hs.g * 1.25; }   // glansen ligger tvärs över hårstråna`); };
  m.customProgramCacheKey = () => 'har';
  return m;
}
let _dep = null; export const hairDepth = () => _dep || (_dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: hairTex(), alphaTest: 0.36, side: THREE.DoubleSide }));
// Kroppens nät utan den gamla manen och svansen. Det gamla nätet sparas, för ryktningen känner fortfarande av håret med det.
export function splitHair(geo) {
  const I = geo.index, K = geo.attributes.part, P = geo.attributes.position, keep = [], hair = v => K.getX(v) > 0.5 && K.getX(v) < 1.5 && !(P.getY(v) < 0.16 && P.getZ(v) > -0.8);
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (!(hair(a) && hair(b) && hair(c))) keep.push(a, b, c); }
  geo.userData.hit = I; geo.setIndex(keep);
}

// Städar modellens bakdel: hudfliken mellan bakbenen och skinnet kring svansroten.
export function tidy(geo, bones) {
  const P = geo.attributes.position, I = geo.index, K = geo.attributes.part, key = i => P.getX(i).toFixed(4) + P.getY(i).toFixed(4) + P.getZ(i).toFixed(4), low = i => K.getX(i) < 0.5 && P.getY(i) < 1.03 && P.getY(i) > 0.5 && P.getZ(i) < -0.69 && P.getZ(i) > -0.95 && Math.abs(P.getX(i)) < 0.09, near = new Map(), seen = new Set(), todo = [];
  for (let i = 0; i < I.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = I.getX(i + a), q = I.getX(i + b); if (!low(p) || !low(q)) continue; const kp = key(p), kq = key(q); if (!near.has(kp)) near.set(kp, []); if (!near.has(kq)) near.set(kq, []); near.get(kp).push(kq); near.get(kq).push(kp); }
  for (let i = 0; i < P.count; i++) if (low(i) && Math.abs(P.getX(i)) < 0.012) { const k = key(i); if (!seen.has(k)) { seen.add(k); todo.push(k); } }
  while (todo.length) for (const q of near.get(todo.pop()) || []) if (!seen.has(q)) { seen.add(q); todo.push(q); }
  const hit = []; for (let i = 0; i < P.count; i++) if (low(i) && seen.has(key(i))) hit.push(i);
  const N = geo.attributes.normal;
  // Skinnet under svansroten hängde fast i svansen och drogs ut när den lyftes. Nu följer det bakdelen.
  const tail = new Set(bones.map((b, i) => (/^tail/.test(b.name) ? i : -1))), hip = bones.findIndex(b => b.name === 'hip'), si = geo.attributes.skinIndex; if (hip >= 0) for (let i = 0; i < P.count; i++) if (K.getX(i) < 0.5) for (let q = 0; q < 4; q++) if (tail.has(si.getComponent(i, q))) si.setComponent(i, q, hip);
  const low2 = new Set(bones.map((b, i) => (/^(lower_leg|hind_foot|hind_toe)/.test(b.name) ? i : -1)));
  for (let i = 0; i < P.count; i++) { if (K.getX(i) > 0.5 || P.getZ(i) > -0.42) continue; const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i);
    if (hip >= 0 && x < 0.13 && y > 0.94 && y < 1.3 && z > -0.86) for (let q = 0; q < 4; q++) if (low2.has(si.getComponent(i, q)) || x < 0.03) si.setComponent(i, q, hip);
    if (x < 0.1 && y > 1.5 && y < 1.64 && z < -0.77) P.setZ(i, -0.77 + (z + 0.77) * 0.25); }
  // Klumpen mellan bakbenen följde underbenen och drogs ut till en flik. Den dras ihop till en slät yta i ljumsken.
  if (hip >= 0) for (const i of hit) { P.setXYZ(i, 0, 1.045, -0.72); N.setXYZ(i, 0, -1, 0); si.setXYZW(i, hip, hip, hip, hip); }
}

// Tränset: läderremmar som ligger mot huvudets form. a = hur långt fram på huvudet (0 i pannan, 0,35 vid bettet), th = vinkeln runt det (90° är uppåt).
export function buildBridle(mesh) {
  const geo = mesh.geometry, skin = skinOf(geo, true), pos = [], nrm = [], idx = [], hb = mesh.skeleton.bones.findIndex(b => b.name === 'head'), H = new THREE.Vector3(0, 1.87, 1.22), ax = new THREE.Vector3(0, -0.682, 0.731), up = new THREE.Vector3(0, 0.731, 0.682), D = Math.PI / 180;
  const at = (a, th, c) => { const d = new THREE.Vector3(1, 0, 0).multiplyScalar(Math.cos(th * D)).addScaledVector(up, Math.sin(th * D)), o = H.clone().addScaledVector(ax, a).addScaledVector(up, c), h = skin.cast(o.clone().addScaledVector(d, 0.5), d.clone().negate()); return [h || o.addScaledVector(d, 0.1), d]; };
  // Varje rem har rundade kanter: fyra punkter tvärs över.
  const strap = (list, w, lift = 0.005, closed = false) => { const cv = new THREE.CatmullRomCurve3(list.map(q => new THREE.Vector3(q[0], q[1], q[2])), closed), N = list.length * 5, P = [], O = []; for (let i = 0; i <= N; i++) { const q = cv.getPoint(i / N), [p, d] = at(q.x, q.y * 100, q.z); P.push(p); O.push(d); }
    for (let k = 0; k < 2; k++) for (let i = 1; i < N; i++) P[i].lerp(P[i - 1].clone().add(P[i + 1]).multiplyScalar(0.5), 0.5);
    const b = pos.length / 3; for (let i = 0; i <= N; i++) { const t = P[closed && i === N ? 1 : Math.min(N, i + 1)].clone().sub(P[closed && !i ? N - 1 : Math.max(0, i - 1)]).normalize(), s = t.clone().cross(O[i]).normalize(), n = s.clone().cross(t).normalize(); if (n.dot(O[i]) < 0) n.negate();
      for (const [q, h, sl] of [[-1, -0.004, -0.8], [-0.8, 1, -0.3], [0.8, 1, 0.3], [1, -0.004, 0.8]]) { const p = P[i].clone().addScaledVector(s, q * w).addScaledVector(n, h === 1 ? lift : h), m = n.clone().addScaledVector(s, sl).normalize(); pos.push(p.x, p.y, p.z); nrm.push(m.x, m.y, m.z); }
      if (i) for (let k = 0; k < 3; k++) { const a = b + i * 4 + k, c = a - 4; idx.push(c, c + 1, a, c + 1, a + 1, a); } } };
  // th anges i hundratals grader, så att kurvan blir jämn. Tredje talet är mittpunkten som remmen ses från.
  strap([[0.29, 0.9, 0.1], [0.29, 0.45, 0.1], [0.285, 0, 0.1], [0.28, -0.45, 0.1], [0.28, -0.9, 0.1], [0.28, -1.35, 0.1], [0.285, -1.8, 0.1], [0.29, -2.25, 0.1], [0.29, -2.7, 0.1]], 0.012, 0.007);
  strap([[0.345, -0.32, 0.08], [0.27, -0.2, 0.08], [0.18, -0.1, 0.06], [0.08, -0.1, 0.04], [-0.02, 0.05, 0.03], [-0.09, 0.4, 0.03], [-0.12, 0.7, 0.02], [-0.125, 0.9, 0.02], [-0.12, 1.1, 0.02], [-0.09, 1.4, 0.03], [-0.02, 1.75, 0.03], [0.08, 1.9, 0.04], [0.18, 1.9, 0.06], [0.27, 2.0, 0.08], [0.345, 2.12, 0.08]], 0.0085, 0.006);
  strap([[-0.075, 0.35, 0.03], [-0.03, 0.55, 0.03], [0, 0.72, 0.03], [0.012, 0.9, 0.03], [0, 1.08, 0.03], [-0.03, 1.25, 0.03], [-0.075, 1.45, 0.03]], 0.0095, 0.011);
  const n = pos.length / 3, G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); const bi = new Uint16Array(n * 4), bw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { bi[i * 4] = hb; bw[i * 4] = 1; } G.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4)); G.setIndex(idx); return G;
}

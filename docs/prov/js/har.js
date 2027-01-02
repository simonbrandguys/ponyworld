// Hästens man, lugg och svans: tunna remsor med målade hårstrån som ligger i lager och följer skelettet.
// Manen ligger mot halsens yta i stället för att skära genom den. Formen räknas ut en gång per frisyr och delas av alla hästar.
import * as THREE from 'three';
import { rng, lerp, clamp } from './util.js?v=1798900177';
import { SUNV } from './fx.js?v=1798900177';

// Ögonlocken: huden ovanför ögat glider ner över ögongloben. uEye är ögats mitt och storlek i modellens mått, uLiv.xy hur stängda vänster och höger öga är.
export const LOCK = `uniform vec4 uEye, uLiv, uSv;
vec3 lock(vec3 p, float frans){ float b = p.x > 0.0 ? uLiv.x : uLiv.y; if (b < 0.003) return p; vec3 q = vec3(abs(p.x), p.yz) - uEye.xyz; float t = -0.682 * q.y + 0.731 * q.z, u = 0.731 * q.y + 0.682 * q.z, n = t / 0.0265, s = 1.0 - n * n; if (s <= 0.0 || u > 0.07 || u < -0.03) return p; s = pow(s, 0.65);
  float over = u - 0.0005 - 0.36 * t - 0.0125 * s; if (frans < 0.5 && over < -0.0025) return p; float w = frans > 0.5 ? 1.0 : smoothstep(0.036, 0.0, over), R = uEye.w * 1.16, un = u - b * w * 0.0215 * s, c = R * R * 0.12;
  float dx = (sqrt(max(R * R - t * t - un * un, c)) - sqrt(max(R * R - t * t - u * u, c))) * w; if (frans > 0.5) un -= b * 0.006; p.yz += vec2(0.731, 0.682) * (un - u); p.x += sign(p.x) * (dx + 0.0008 * b * w); return p; }`;
let _tex = null;
// Fyra olika hårslingor bredvid varandra. Roten är uppe och tät, topparna glesnar. Den fjärde är tätare och används till det understa lagret.
function hairTex() {
  if (_tex) return _tex;
  const W = 1024, H = 1024, cv = document.createElement('canvas'), R = rng(71); cv.width = W; cv.height = H; const c = cv.getContext('2d'); c.lineCap = 'round';
  for (let k = 0; k < 4; k++) { const x0 = k * 256, n = k === 3 ? 260 : 150;
    for (let i = 0; i < n; i++) { const a = R(), x = 28 + a * 200, edge = Math.abs(a - 0.5) * 2, len = H * (k === 3 ? 0.72 + R() * 0.27 : 0.5 + R() * 0.49) * (1 - edge * edge * 0.3), dx = (R() - 0.5) * 46 + (0.5 - a) * 60, wv = (R() - 0.5) * 22, l = 105 + R() * 145 | 0, w = 2 + R() * 3.4;
      for (let s = 0; s < 14; s++) { const p = s / 14, q = (s + 1) / 14, X = t => x0 + clamp(x + dx * t * t + Math.sin(t * 5 + a * 9) * wv * t, 8, 248); c.strokeStyle = `rgb(${l},${l},${l})`; c.lineWidth = Math.max(0.9, w * (1 - 0.75 * p * p)); c.beginPath(); c.moveTo(X(p), p * len - 3); c.lineTo(X(q), q * len - 3); c.stroke(); } } }
  // Färgen fylls ut under de genomskinliga delarna, så att kanterna inte blir mörka.
  const im = c.getImageData(0, 0, W, H), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { const f = d[i + 3] / 255; d[i] = d[i + 1] = d[i + 2] = d[i] * f + 180 * (1 - f); } c.putImageData(im, 0, 0);
  _tex = new THREE.CanvasTexture(cv); _tex.flipY = false; _tex.anisotropy = 4; return _tex;
}

// Kroppens yta utan man och svans, för att kunna lägga håret mot den.
export function skinOf(geo, noEars) {
  const P = geo.attributes.position, K = geo.attributes.part, I = geo.index, tri = [], pt = [];
  for (let i = 0; i < P.count; i++) if (K.getX(i) < 0.5 && P.getY(i) > 1.1 && P.getZ(i) > 0.2) pt.push(i);
  for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.some(v => K.getX(v) > 0.5 || P.getY(v) < 1.1 || P.getZ(v) < 0.2 || (noEars && P.getY(v) > 2.072))) continue; tri.push(t.map(v => new THREE.Vector3().fromBufferAttribute(P, v))); }
  // Klot runt varje triangel och punkterna i en rak lista: de flesta kan hoppas över med en billig räkning.
  const kl = new Float32Array(tri.length * 4), pp = new Float32Array(pt.length * 3), m = new THREE.Vector3(); tri.forEach((t, i) => { m.copy(t[0]).add(t[1]).add(t[2]).divideScalar(3); kl.set([m.x, m.y, m.z, Math.max(m.distanceToSquared(t[0]), m.distanceToSquared(t[1]), m.distanceToSquared(t[2])) * 1.02 + 1e-7], i * 4); }); pt.forEach((i, k) => pp.set([P.getX(i), P.getY(i), P.getZ(i)], k * 3));
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  return {
    cast(o, d) { ray.origin.copy(o); ray.direction.copy(d); let best = null, bd = 1e9; const ox = o.x, oy = o.y, oz = o.z, dl = Math.hypot(d.x, d.y, d.z), dx = d.x / dl, dy = d.y / dl, dz = d.z / dl; for (let i = 0, j = 0; i < tri.length; i++, j += 4) { const x = kl[j] - ox, y = kl[j + 1] - oy, z = kl[j + 2] - oz, q0 = x * dx + y * dy + z * dz; if (x * x + y * y + z * z - q0 * q0 > kl[j + 3]) continue; const t = tri[i]; if (ray.intersectTriangle(t[0], t[1], t[2], false, hit)) { const q = hit.distanceToSquared(o); if (q < bd) { bd = q; best = hit.clone(); } } } return best; },
    weights(p) { let b = 0, bd = 1e9; const x = p.x, y = p.y, z = p.z; for (let j = 0, k = 0; j < pp.length; j += 3, k++) { const a = pp[j] - x, c = pp[j + 1] - y, e = pp[j + 2] - z, q = a * a + c * c + e * e; if (q < bd) { bd = q; b = k; } } b = pt[b]; return [[si.getX(b), si.getY(b), si.getZ(b), si.getW(b)], [sw.getX(b), sw.getY(b), sw.getZ(b), sw.getW(b)]]; } };
}

// fin: fler och smalare slingor. Används när kvaliteten är medel eller hög.
// H: rasens hår (se RASER i ras.js). man, lugg och svans är längd gånger grundhästens, tat är hur mycket hår.
export function buildHair(mesh, style, eye, fin, H = {}) {
  const hm = H.man || 1, hl = H.lugg || 1, hs = H.svans || 1, tat = H.tat || 1, vag = H.vag || 0;
  const geo = mesh.geometry, skin = geo.userData.skin || (geo.userData.skin = skinOf(geo)), bones = mesh.skeleton.bones, R = rng(style === 'lang' ? 5 : 6);
  const pos = [], nrm = [], tan = [], uv = [], tip = [], sort = [], ton = [], bi = [], bw = [], idx = [], X = new THREE.Vector3(1, 0, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);
  // En remsa: punkter längs håret, utåtriktning och skelettvikter i varje punkt.
  function card(pts, outs, wts, w, col, tip0 = 0, vv = 0.97, so = 0) { const b = pos.length / 3, n = pts.length, tn = R();
    for (let i = 0; i < n; i++) { const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = t.clone().cross(outs[i]).normalize(), k = i / (n - 1), ww = w * (0.75 + 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.1)) - 0.25 * k);
      for (const q of [-1, 1]) { pos.push(pts[i].x + s.x * ww * q, pts[i].y + s.y * ww * q, pts[i].z + s.z * ww * q); const o = outs[i].clone().addScaledVector(s, q * 0.35).normalize(); nrm.push(o.x, o.y, o.z); tan.push(t.x, t.y, t.z); uv.push((col + 0.5 + q * 0.47) / 4, 0.01 + k * vv); sort.push(so); ton.push(tn); tip.push(lerp(tip0, 1, k)); bi.push(...wts[i][0]); bw.push(...wts[i][1]); }
      if (i) { const a = b + i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } } }
  const crest = z => { const h = skin.cast(v(0.002, 3, z), v(0, -1, 0)); return h ? h.y : 1.8; };
  // ---------- Manen ----------
  const Z0 = 0.46, Z1 = 1.2, braid = style === 'flatad', long = style === 'lang';
  const mane = (z, side, L, off, w, col) => { const y0 = crest(z), N = long ? Math.round(8 * Math.max(1, hm * 0.9)) : 5, pts = [], outs = [], wts = []; let lean = (R() - 0.5) * 0.05;
    for (let i = 0; i <= N; i++) { const k = i / N, s = L * k, zz = z + lean * k - 0.05 * k * k * (long ? 1.6 : 1) + vag * 0.016 * k * Math.sin(k * (7 + hm * 4) + z * 23 + off * 90); let y, x;
      if (s < 0.035) { const a = s / 0.035; x = side * a * 0.03; y = y0 + off * 0.8 + 0.012 * Math.sin(a * Math.PI * 0.5) - 0.006 * a; }
      else { y = y0 + 0.006 - (s - 0.035) * (0.985); const h = skin.cast(v(side * 0.6, Math.min(y, y0 - 0.012), zz), v(-side, 0, 0)); x = side * (Math.max(0.03, h ? Math.abs(h.x) : 0.05) + off + 0.012 * k); }
      const p = v(x, y, zz), prev = pts[i - 1]; if (prev && Math.abs(p.x) < Math.abs(prev.x) - 0.012) p.x = side * (Math.abs(prev.x) - 0.012); pts.push(p); outs.push(v(side * Math.min(1, 0.15 + k * 3), 1 - Math.min(0.85, k * 3), 0).normalize()); wts.push(skin.weights(p)); }
    card(pts, outs, wts, w, col); };
  const n = Math.round((braid ? 30 : fin ? 58 : 44) * (braid ? 1 : Math.min(1.35, 0.5 + 0.5 * tat + 0.15 * (tat > 1)))), sm = fin && !braid ? 0.74 : 1, lager = (fin && !braid ? 4 : 3) + (tat > 1.3 && !braid ? 1 : 0);
  for (let lay = 0; lay < lager; lay++) for (let i = 0; i < n; i++) { const f = (i + lay * 0.33 + R() * 0.4) / n, z = lerp(Z0, Z1, f), mid = 0.75 + 0.35 * Math.sin(Math.PI * clamp(f * 1.05, 0, 1));
    const L = (braid ? 0.06 : long ? 0.36 : 0.15) * mid * (fin ? 0.7 + R() * 0.48 : 0.82 + R() * 0.3) * (1 - lay * 0.07) * (braid ? 1 : hm); mane(z, 1, L, 0.004 + lay * (fin ? 0.0065 : 0.008), (long ? 0.027 : 0.023) * sm * (fin ? 0.75 + R() * 0.5 : 1), lay ? (R() * 3) | 0 : 3); }
  const nv = H.dubbel ? 84 : 46; if (!braid) for (let i = 0; i < nv; i++) mane(lerp(Z0, Z1, (i + R()) / nv), -1, (long ? (H.dubbel ? 0.3 * hm : 0.15) : 0.08) * (0.45 + R() * 0.8) * (0.7 + 0.3 * Math.sin(i * 0.9)), 0.004 + (i % 3) * 0.005, 0.017, (R() * 3) | 0);
  const solid = (g, at, wt) => { const b = pos.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + at.x, P.getY(i) + at.y, P.getZ(i) + at.z); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); tan.push(0, -1, 0); uv.push((3.5 + 0.2 * Math.sin(i * 2.4)) / 4, 0.04 + 0.05 * Math.abs(Math.sin(i * 1.7))); tip.push(0); sort.push(0); ton.push(0.4); const q = wt(i, P); bi.push(...q[0]); bw.push(...q[1]); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(b + i); };
  if (braid) for (let i = 0; i < 9; i++) { const z = lerp(Z0 + 0.03, Z1 - 0.03, i / 8), y = crest(z), p = v(0.034, y - 0.004, z), g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.024, 0.03, 0.026); g.computeVertexNormals(); const q = skin.weights(p); solid(g, p, () => q); }
  // ---------- Luggen: från nacken och ner i pannan ----------
  { const ax = v(0, -0.682, 0.731), up = v(0, 0.731, 0.682), h0 = v(0, 1.87, 1.22), L0 = long ? 0.27 * Math.min(1.45, hl) : braid ? 0.1 : 0.17, nl = braid ? 14 : Math.round(14 * (0.4 + 0.6 * hl) * Math.min(1.3, tat));
    for (let i = 0; i < nl; i++) { const x0 = (R() - 0.5) * 0.05 * Math.min(1.5, hl), L = L0 * (0.65 + R() * 0.45), sx = (x0 * 1.3 + (R() - 0.5) * 0.03), off = 0.006 + (i % 3) * 0.006, pts = [], outs = [], wts = [], N = 6; let hoj = null;
      for (let k = 0; k <= N; k++) { const f = k / N, s = -0.055 + L * f, o = h0.clone().addScaledVector(ax, s).addScaledVector(up, 0.6); o.x = x0 + sx * f; o.x = Math.max(-0.062, Math.min(0.062, o.x)); const h = skin.cast(o, up.clone().negate()), p = h || o.clone(), q = p.clone().sub(h0).dot(up); if (!h || (hoj !== null && q < hoj - 0.035)) p.addScaledVector(up, (hoj === null ? 0.15 : hoj - 0.02) - q); hoj = p.clone().sub(h0).dot(up); p.addScaledVector(up, off + 0.01 * Math.sin(Math.PI * f)); pts.push(p); outs.push(up.clone()); wts.push(skin.weights(h0.clone().addScaledVector(ax, 0.05).addScaledVector(up, 0.13))); }
      card(pts, outs, wts, 0.024, i < 4 ? 3 : (R() * 3) | 0); } }
  // ---------- Svansen ----------
  const TB = [1, 2, 3, 4, 5].map(k => bones.findIndex(b => b.name.replace('.', '') === 'tail00' + k)), hipI = bones.findIndex(b => b.name === 'hip'), line = new THREE.CatmullRomCurve3([v(0, 1.585, -0.75), v(0, 1.55, -0.87), v(0, 1.39, -0.965), v(0, 1.14, -0.98), v(0, 0.81, -0.985), v(0, 0.49, -1.0), v(0, 0.3, -1.01)]);
  const tw = y => { const Y = [1.55, 1.39, 1.14, 0.81, 0.49]; let k = 0; while (k < 4 && y < Y[k + 1]) k++; if (y > 1.55) return [[TB[0], hipI < 0 ? TB[0] : hipI, 0, 0], [0.7, 0.3, 0, 0]]; if (k === 4) return [[TB[4], 0, 0, 0], [1, 0, 0, 0]]; const f = (Y[k] - y) / (Y[k] - Y[k + 1]), g = f * f * (3 - 2 * f); return [[TB[k], TB[k + 1], 0, 0], [1 - g * 0.5 - (f > 0.5 ? (f - 0.5) : 0), g * 0.5 + (f > 0.5 ? (f - 0.5) : 0), 0, 0]]; };
  const full = (long ? 1 : 0.86) * hs, fyll = Math.sqrt(tat);
  { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.1, 0.2, 0.32, 0.45].map(t => line.getPointAt(t))), 8, 0.03, 7, false), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const r = Math.floor(i / 8), c0 = line.getPointAt(0.45 * r / 8), s = 1.15 - 0.075 * r; P.setXYZ(i, c0.x + (P.getX(i) - c0.x) * s, c0.y + (P.getY(i) - c0.y) * s, c0.z + (P.getZ(i) - c0.z) * s); } g.computeVertexNormals(); solid(g, v(0, 0, 0), (i, Q) => tw(Q.getY(i))); }
  for (let lay = 0; lay < 3; lay++) { const m = Math.round(((lay === 1 ? 22 : 18) + (fin ? 9 : 0)) * (0.5 + 0.5 * tat)); for (let i = 0; i < m; i++) { const t0 = lay * 0.035 + R() * 0.26 * (lay ? 1 : 0.4), t1 = Math.min(1, t0 + (0.62 + R() * 0.42) * full), a = ((i + R() * 0.6) / m) * 6.283, pts = [], outs = [], wts = [], N = 9, wob = R() * 6.28, spread = (0.65 + 0.45 * lay * 0.5 + R() * 0.3);
    for (let k = 0; k <= N; k++) { const f = k / N, t = lerp(t0, t1, f), c = line.getPointAt(Math.min(1, t)), T = line.getTangentAt(Math.min(1, t)), B = X.clone(), Nn = T.clone().cross(B).normalize(), rr = (0.026 + 0.075 * Math.sin(Math.PI * clamp(t * 0.85 + 0.08, 0, 1)) * spread * fyll) * Math.min(1, 0.55 + f * 2) + 0.012 * lay * Math.min(1, f * 4), ang = a + 0.25 * Math.sin(f * 3 + wob) + vag * 0.22 * Math.sin(f * 11 + wob);
      const o = B.multiplyScalar(Math.cos(ang) * 0.85).addScaledVector(Nn, Math.sin(ang)); pts.push(c.clone().addScaledVector(o, rr)); outs.push(o.clone().normalize()); wts.push(tw(pts[k].y)); }
    card(pts, outs, wts, fin ? 0.021 + R() * 0.012 : 0.036, lay ? (R() * 3) | 0 : 3); } }
  // ---------- Det lilla: hår i öronen, ögonfransar och morrhår ----------
  if (eye) { const ben = n => Math.max(0, bones.findIndex(b => b.name.replace('.', '') === n)), fast = n => [[ben(n), 0, 0, 0], [1, 0, 0, 0]], A = v(0, -0.682, 0.731), B = v(0, 0.731, 0.682), O = v(0, 1.87, 1.22), hd = (t, u, x) => O.clone().addScaledVector(A, t).addScaledVector(B, u).add(v(x, 0, 0));
    // Ett strå eller en tofs: från p åt hållet d, böjs mot g.
    const tofs = (p, d, g, L, w, col, so, n, wt, vv) => { const pts = [], outs = [], wts = [], N = 4; for (let i = 0; i <= N; i++) { const k = i / N; pts.push(p.clone().addScaledVector(d, L * k).addScaledVector(g, L * k * k * 0.5)); outs.push(n); wts.push(wt); } card(pts, outs, wts, w, col, so === 2 ? 1 : 0.25, vv || 0.97, so); };
    for (const s of [1, -1]) { const sd = s > 0 ? 'L' : 'R';
      { const e0 = hd(-0.072, 0.155, s * 0.052), e1 = hd(-0.150, 0.255, s * 0.077), up = e1.clone().sub(e0).normalize(), f = v(s * 0.35, 0, 1); f.addScaledVector(up, -f.dot(up)).normalize(); const sx = up.clone().cross(f); for (let i = 0; i < 9; i++) { const k = (i % 3) - 1; tofs(e0.clone().addScaledVector(up, 0.012 + 0.03 * ((i / 3) | 0)).addScaledVector(sx, k * 0.013).addScaledVector(f, 0.004), up.clone().addScaledVector(f, 0.28).addScaledVector(sx, -k * 0.3).normalize(), f.clone().multiplyScalar(-0.35), 0.036 + R() * 0.018, 0.009, i % 3, 3, f.clone(), fast('ear' + sd)); } }
      { const c = v(s * eye[0], eye[1], eye[2]), r = eye[3] * 1.13; for (let i = 0; i < 15; i++) { const t = (i / 14 - 0.5) * 0.044, u = 0.0135 * (1 - (t / 0.027) ** 2) ** 0.6 + 0.36 * t, x = Math.sqrt(Math.max(1e-5, r * r - t * t - u * u)), p = c.clone().addScaledVector(A, t).addScaledVector(B, u).add(v(s * x, 0, 0)); tofs(p, v(s, 0, 0).addScaledVector(A, t * 9).addScaledVector(B, 0.45).normalize(), B.clone().multiplyScalar(-0.5), 0.013 + 0.005 * R(), 0.0009, 3, 2, B.clone(), fast('head'), 0.25); } }
      for (let i = 0; i < 9; i++) { const t = 0.385 + R() * 0.05, u = 0.05 + R() * 0.07, h = skin.cast(hd(t, u, s * 0.3), v(-s, 0, 0)); if (!h) continue; tofs(h, v(s, -0.1, 0).addScaledVector(A, 0.35).normalize(), v(0, -0.45, 0), 0.016 + R() * 0.016, 0.0004, 3, 2, v(0, 1, 0), fast('head'), 0.12); } } }
  // ---------- Hovskägget: långt hår från skenans baksida och kotan som faller över hoven ----------
  if (H.skagg && eye) { const P = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, sk = H.skagg;
    for (const sd of [1, -1]) for (const fram of [1, 0]) { const hud = []; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.5 && P.getY(i) > 0.02 && P.getX(i) * sd > 0 && (P.getZ(i) > 0) === !!fram) hud.push(i);
      // Benets yta på höjden y i riktningen a (0 är bakåt): medelvärdet av de närmaste punkterna.
      const matt = (y, a) => { const q = hud.filter(i => Math.abs(P.getY(i) - y) < 0.022); let cx = 0, cz = 0; for (const i of q) { cx += P.getX(i); cz += P.getZ(i); } cx /= q.length || 1; cz /= q.length || 1; const dx = Math.sin(a), dz = -Math.cos(a); let r = 0, k = 0; for (const i of q) { const x = P.getX(i) - cx, z = P.getZ(i) - cz, l = Math.hypot(x, z), c = (x * dx + z * dz) / (l || 1); if (c > 0.8) { const w = (c - 0.8) ** 2; r += l * w; k += w; } } return [cx, cz, Math.min(k ? r / k : 0.045, 0.075), dx, dz]; };
      const tab = []; for (let j = 0; j < 15; j++) for (let i = 0; i < 24; i++) tab.push(matt(0.05 + j * 0.02, (i / 24) * Math.PI * 2));
      const yta = (y, a) => { const j = Math.max(0, Math.min(14, (y - 0.05) / 0.02)), j0 = Math.min(13, Math.floor(j)), i = ((a / (Math.PI * 2)) * 24 + 48) % 24, i0 = Math.floor(i) % 24, i1 = (i0 + 1) % 24, fj = j - j0, fi = i - Math.floor(i), g = k => lerp(lerp(tab[j0 * 24 + i0][k], tab[j0 * 24 + i1][k], fi), lerp(tab[j0 * 24 + 24 + i0][k], tab[j0 * 24 + 24 + i1][k], fi), fj); return [g(0), g(1), g(2), Math.sin(a), -Math.cos(a)]; };
      const vikt = y => { let b = hud[0], d = 9; for (const i of hud) { const e = Math.abs(P.getY(i) - y); if (e < d) { d = e; b = i; } } return [[si.getX(b), si.getY(b), si.getZ(b), si.getW(b)], [sw.getX(b), sw.getY(b), sw.getZ(b), sw.getW(b)]]; };
      const M = Math.round((fin ? 120 : 44) * (0.45 + 0.55 * sk)); for (let i = 0; i < M; i++) { const u = R(), a = ((i + R()) / M - 0.5) * 2 * (1.25 + 1.5 * u), runt = Math.abs(a) / 2.7, y0 = lerp(0.17, 0.235 + 0.085 * sk - 0.07 * runt, Math.sqrt((i * 0.618 + 0.3 * R()) % 1)), L = (0.07 + 0.13 * sk) * (0.6 + 0.6 * R()) * (1 - 0.25 * runt), pts = [], outs = [], wts = [], N = 5; const w0 = vikt(y0);
        for (let k = 0; k <= N; k++) { const f = k / N, y = Math.max(0.012 + 0.02 * R() * f, y0 - L * f), [cx, cz, r, dx, dz] = yta(Math.max(0.05, y), a), ut = r + 0.003 + (0.012 + 0.02 * sk) * Math.sin(Math.PI * Math.min(1, f * 0.62)) + 0.008 * f * R(); pts.push(v(cx + dx * ut, y, cz + dz * ut)); outs.push(v(dx, 0.25, dz).normalize()); wts.push(w0); }
        card(pts, outs, wts, (fin ? 0.007 : 0.012) + 0.006 * R(), i % 4, 0.05, 0.97, 4); } } }
  for (let i = 0; i < nrm.length; i += 3) if (Math.abs(nrm[i]) + Math.abs(nrm[i + 1]) + Math.abs(nrm[i + 2]) < 1e-4) nrm[i + 1] = 1;   // en normal utan längd ger svarta fläckar i bilden
  const G = new THREE.BufferGeometry(), F = (n2, a, s) => G.setAttribute(n2, new THREE.Float32BufferAttribute(a, s)); F('position', pos, 3); F('normal', nrm, 3); F('aTan', tan, 3); F('uv', uv, 2); F('aTip', tip, 1); F('aSort', sort, 1); F('aTon', ton, 1); G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bi, 4)); F('skinWeight', bw, 4); G.setAttribute('aBas', G.attributes.position); G.setIndex(idx); return G;
}

// Hårets material. Det delar färg, rörelse och tovor (U) med hästens päls.
export function hairMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ map: hairTex(), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.72, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = s => { for (const k of ['uLegs', 'uMane', 'uCoat', 'uEye', 'uLiv', 'uSv', 'uFx', 'uHT', 'uFlow', 'uTang']) s.uniforms[k] = U[k]; s.uniforms.uSunV = SUNV.uSunV;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTip, aSort, aTon; varying float vSo, vTon; ' + LOCK + ' attribute vec3 aTan, aBas; uniform float uHT, uFlow; uniform vec2 uTang; varying vec3 vT, vHp; varying float vTip;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vT = normalize(mat3(modelViewMatrix) * (skinMatrix * vec4(aTan, 0.0)).xyz); vHp = aBas; vTip = aTip; vSo = aSort; vTon = aTon;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 float tk = aTip * aTip * step(aSort, 0.5), tail = step(aBas.z, 0.0);
 transformed.x += sin(uHT * 2.1 + aBas.z * 9.0 + aBas.y * 4.0) * 0.014 * tk * (1.0 + 1.6 * uFlow) * (1.0 + tail);
 transformed.z -= uFlow * tk * mix(0.09, 0.14, tail); transformed.y += uFlow * tk * mix(0.05, 0.1, tail) * (0.6 + 0.4 * sin(uHT * 9.0 + aBas.z * 14.0));
 transformed += mix(uTang.x, uTang.y, tail) * smoothstep(0.05, 0.7, aTip) * step(aSort, 0.5) * vec3(0.045 * sin(aBas.y * 41.0 + aBas.z * 23.0), 0.03 * sin(aBas.z * 57.0 + aBas.y * 19.0), 0.04 * sin(aBas.y * 33.0 - aBas.z * 31.0));
 // Håret släpar efter: topparna mest, och varje slinga lite olika mycket. Manen kan lyfta från halsen men inte gå in i den.
 if (aSort < 0.5) { float fas = 0.7 + 0.6 * aTon, sida = mix(uSv.x, uSv.z, tail) * fas, upp = mix(uSv.y, uSv.w, tail) * fas; float ut = tail > 0.5 ? sida : aBas.x > 0.0 ? max(sida, 0.25 * sida) : min(sida, 0.25 * sida);
   transformed.x += ut * tk * mix(0.085, 0.17, tail); transformed.y += upp * tk * mix(0.075, 0.13, tail); transformed.x += sign(aBas.x) * (1.0 - tail) * abs(upp) * tk * 0.035; transformed.z += tail * abs(sida) * tk * 0.03; }
 else if (aSort > 1.5 && aSort < 2.5) transformed += lock(aBas, 1.0) - aBas;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLegs; uniform vec3 uMane, uCoat, uSunV; uniform vec2 uFx; varying float vSo, vTon; varying vec3 vT, vHp; varying float vTip;')
      .replace('#include <map_fragment>', `vec4 hs = texture2D(map, vMapUv); diffuseColor.a = hs.a * (1.0 + 0.25 * max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 1024.0)));
 vec3 hc = uFx.x > 0.5 ? 0.5 + 0.5 * cos(6.283 * (vHp.z * 0.9 + vHp.y * 0.7 + vec3(0.0, 0.33, 0.67))) : uMane; if (vSo > 3.5) hc = uLegs > 1.5 ? vec3(0.86, 0.84, 0.79) : uLegs > 0.5 ? vec3(0.03, 0.025, 0.022) : mix(uCoat * 0.7, uMane, 0.35); else if (vSo > 2.5) hc = uCoat * 0.55 + 0.02; else if (vSo > 1.5) hc = vec3(0.0); hc = max(hc, vec3(0.012, 0.010, 0.009));
 diffuseColor.rgb = hc * (0.30 + 1.05 * hs.g) * mix(0.55, 1.14, smoothstep(0.0, 0.5, vTip)) * (0.78 + 0.42 * vTon) * mix(vec3(1.0), vec3(1.08, 1.0, 0.9), vTon);   // mörkare inne vid roten, slingor i olika ton`)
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


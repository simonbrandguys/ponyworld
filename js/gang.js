// Gångarterna. Skritt, trav och galopp räknas ut ur skelettets egna mått, så att en ponny med korta ben och en stor kallblodshäst får var sin rörelse utan nya animationer.
// För varje hov bestäms när den bär, hur långt den sveper och hur den viks i luften. Sedan löses benet: bogblad, armbåge och knä fram, höft, knäled och has bak.
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Vilken grafiknivå spelet kör på: low, med eller high. main.js fyller i den, och hästen väljer hur mycket som ska ritas.
export const KVAL = { namn: 'med' };

// steg: meter per helt steg. bar: så stor del av steget som varje hov bär. slag: när hovarna slår i marken, 0–1 (vänster fram, höger fram, vänster bak, höger bak).
// lyft: hovens höjd i luften. vik: hur mycket benet viks. tryck: hur mycket kotan sjunker när benet bär.
export const GANG = { 1: { steg: 1.9, bar: 0.62, slag: [0.75, 0.25, 0, 0.5], lyft: 0.085, vik: 0.7, tryck: 0.16, fram: 0.02 },
  2: { steg: 2.8, bar: 0.4, slag: [0, 0.5, 0.5, 0], lyft: 0.19, vik: 1, tryck: 0.3, fram: 0.03 },
  3: { steg: 5.3, bar: 0.27, slag: [0.36, 0.52, 0, 0.14], lyft: 0.34, vik: 1.12, tryck: 0.42, fram: 0.03 } };
// Kroppens gung: [höjd, lutning framåt, rullning åt sidan, halsens nickning]. Samma tal styr kroppen i spelet och benen här.
export function gung(g, ph, ut) {
  const c = (n, p) => Math.cos(TAU * (n * ph - p));
  if (g === 1) { ut[0] = -0.010 * c(2, 0.6); ut[1] = 0.010 * c(2, 0.05); ut[2] = 0.018 * c(1, 0.3); ut[3] = 0.075 * c(2, 0.15); }
  else if (g === 2) { ut[0] = -0.034 * c(2, 0.4); ut[1] = 0.006 * c(2, 0.1); ut[2] = 0.006 * c(1, 0.2); ut[3] = 0.018 * c(2, 0.5); }
  else if (g === 3) { ut[0] = -0.045 * c(1, 0.4) - 0.01; ut[1] = -0.085 * c(1, 0.03); ut[2] = 0; ut[3] = 0.10 * c(1, 0.55); }
  else ut[0] = ut[1] = ut[2] = ut[3] = 0; return ut; }
// Var i steget hoven är: 0 när den slår i, GANG.bar när den lyfts.
export const fas = (g, i, ph) => ((ph - GANG[g].slag[i]) % 1 + 1) % 1;
// [hur mycket hoven bär, hur platt den ligger], 0–1.
export function bar(g, i, ph) { const b = GANG[g].bar, u = fas(g, i, ph), v = u > 0.5 + b / 2 ? u - 1 : u; return [sm((v + 0.045) / 0.045) * sm((b + 0.05 - v) / 0.07), sm((v + 0.02) / 0.05) * sm((b * 0.97 - v) / (b * 0.2))]; }

const pch = (X, Y) => { const n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => { let i = 0; while (i < n - 2 && x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = clamp((x - X[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h * m[i + 1]; }; };
const V = [0, 0.25, 0.55, 0.86, 1], HOJD = pch(V, [0, 1, 0.72, 0.25, 0]), HOVF = pch(V, [0.55, 1.45, 1.0, 0.05, -0.08]), HOVB = pch(V, [0.6, 1.15, 0.7, 0.02, -0.08]), KOTF = pch(V, [0.3, 0.95, 0.75, 0.05, -0.06]), KOTB = pch(V, [0.3, 0.75, 0.5, 0.02, -0.06]);
// Allt räknas från sidan: p = [höjd, framåt]. En positiv vinkel för benets nederdel bakåt.
const rot = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }, add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], ang = p => Math.atan2(p[1], p[0]), len = p => Math.hypot(p[0], p[1]), norm = a => Math.atan2(Math.sin(a), Math.cos(a));

// pos: benens platser i vila (namn till Vector3 i modellens mått). Ger vinklarna för alla ben i steget ph, i radianer från vila. G: gångartens mått, med k = hästens storlek mot grundhästen.
export function steg(g, ph, pos, kropp, G = GANG[g]) {
  const sk = G.k || 1, ut = {}, P = n => [pos[n].y, pos[n].z], b = gung(g, ph, []).map((v, i) => (i ? v : v * sk)), L = G.steg * G.bar / 2;
  for (let i = 0; i < 4; i++) { const sd = i % 2 ? 'R' : 'L', f = i < 2, u = fas(g, i, ph), st = u < G.bar, v = st ? u / G.bar : (u - G.bar) / (1 - G.bar), N = f ? ['shoulder', 'upper_arm', 'forearm', 'forefoot', 'f_toe', 'f_hoof'] : ['pelvis', 'thigh', 'lower_leg', 'hind_foot', 'r_toe', 'r_hoof'], [p0, p1, p2, p3, p4, p5] = N.map(n => P(n + sd));
    // Tån: sveper rakt bakåt medan hoven bär, och svingas fram i en båge.
    const ta0 = [0, p5[1] + 0.075 * sk], mitt = f ? G.fram : G.fram + 0.05 * sk; let z, y = 0, hov, kota;
    if (st) { z = L * (1 - 2 * v); hov = 0.55 * sm((v - 0.78) / 0.22) * (v > 0.78 ? 1 : 0); kota = -G.tryck * Math.pow(Math.sin(Math.PI * clamp(v * 1.08, 0, 1)), 0.9) + 0.28 * sm((v - 0.8) / 0.2); }
    else { const m = -2 * L * (1 - G.bar) / G.bar * 0.55, t2 = v * v, t3 = t2 * v; z = (2 * t3 - 3 * t2 + 1) * -L + (t3 - 2 * t2 + v) * m + (3 * t2 - 2 * t3) * L + (t3 - t2) * m; y = G.lyft * (f ? 1 : 0.62) * HOJD(v); const k = 0.55 + 0.45 * Math.min(1, G.vik); hov = (f ? HOVF : HOVB)(v) * (v < 0.1 ? 1 : 1) * (v > 0 && v < 0.86 ? 1 + (G.vik - 1) * Math.sin(Math.PI * clamp(v / 0.86, 0, 1)) : 1); kota = (f ? KOTF : KOTB)(v) * (1 + (G.vik - 1) * Math.sin(Math.PI * clamp(v, 0, 1))) * (k > 0 ? 1 : 1); }
    // Ner i kroppens mått: gungningen och lutningen räknas bort, så att hoven hamnar rätt i världen.
    let ta = [y - b[0], ta0[1] + mitt + z - kropp]; ta = rot(ta, -b[1]); ta[1] += kropp; hov -= b[1]; kota -= b[1];
    const hl = sub(ta, rot(sub(ta0, p5), hov)), F = sub(hl, rot(sub(p5, p4), kota));
    let d0, d1, d2, d3;
    if (f) { d0 = -0.20 * clamp(z / (0.6 * sk), -1.2, 1.2); const U = add(p0, rot(sub(p1, p0), d0)), l1 = len(sub(p3, p2)), l2 = len(sub(p4, p3)), mx = (l1 + l2) * 0.9985; d1 = d0 - 0.42 * clamp(z / (0.6 * sk), -1.2, 1.2) - (st ? 0 : 0.28 * Math.sin(Math.PI * v)) * G.vik;
      const E = a => add(U, rot(sub(p2, p1), a)); let e = E(d1); for (let k = 0; k < 60 && len(sub(F, e)) > mx; k++) { const s = len(sub(F, E(d1 + 0.01))) < len(sub(F, e)) ? 0.015 : -0.015; d1 += s; e = E(d1); if (Math.abs(d1) > 0.95) break; }
      const r = sub(F, e), D = clamp(len(r), 0.1, mx), A = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), a1 = ang(r) - A, K = add(e, [Math.cos(a1) * l1, Math.sin(a1) * l1]); d2 = norm(a1 - ang(sub(p3, p2))); d3 = norm(ang(sub(F, K)) - ang(sub(p4, p3))); }
    else { d0 = g === 3 ? -0.11 * Math.cos(TAU * (ph - 0.95)) : -0.05 * clamp(z / (0.6 * sk), -1, 1); const H = add(p0, rot(sub(p1, p0), d0)), r = sub(F, H), D = len(r), form = q => add(add(rot(sub(p2, p1), -q * 0.55), rot(sub(p3, p2), q * 0.72)), rot(sub(p4, p3), -q * 0.62)); let lo = -0.34, hi = 1.7; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (len(form(m)) > D) lo = m; else hi = m; }
      const q = (lo + hi) / 2, w = norm(ang(r) - ang(form(q))); d1 = w - q * 0.55; d2 = w + q * 0.72; d3 = w - q * 0.62; }
    [d0, d1, d2, d3, kota, hov].forEach((a, k) => { ut[N[k] + sd] = a; }); }
  return ut;
}
// Gör en animation av en gångart. rest: benens vridning i vila. vila: animationen som halsen och svansen hämtar sin hållning ur.
export function gangClip(namn, g, pos, rest, foralder, vila, n = 32, G = GANG[g]) {
  const X = new THREE.Vector3(1, 0, 0), q = () => new THREE.Quaternion(), T = [], tid = [], W = {}, hals = { neck001: 0.3, neck002: 0.3, neck003: 0.2, neck004: 0.2, head: -0.7 }, lag = g === 3 ? { neck001: 0.25, neck002: 0.13, head: -0.32, tail001: 0.38, tail002: 0.2 } : {};
  for (let k = 0; k <= n; k++) { tid.push(k / n); const a = steg(g, k / n, pos, 0.08 * (G.k || 1), G); for (const b in a) (W[b] || (W[b] = [])).push(a[b]); }
  for (const b in W) { const v = [], f = foralder[b]; for (let k = 0; k <= n; k++) { const qf = q().setFromAxisAngle(X, W[f] ? W[f][k] : 0).multiply(rest[f].W), qb = q().setFromAxisAngle(X, W[b][k]).multiply(rest[b].W), l = qf.invert().multiply(qb); if (k && l.dot(q().fromArray(v, v.length - 4)) < 0) l.set(-l.x, -l.y, -l.z, -l.w); v.push(l.x, l.y, l.z, l.w); } T.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', tid, v)); }
  for (const tr of vila.tracks) { const [b, e] = tr.name.split('.'); if (e !== 'quaternion' || W[b] || !/^(neck|head|ear|tail|spine006)/.test(b)) continue; const l0 = q().fromArray(tr.createInterpolant().evaluate(0.12)), v = []; for (let k = 0; k <= n; k++) { const l = l0.clone(), h = hals[b] || 0; if (h || lag[b]) { const r = rest[b]; l.multiply(r.Wi.clone().multiply(q().setFromAxisAngle(X, h * gung(g, k / n, [])[3] * 2 + (lag[b] || 0))).multiply(r.W)); } v.push(l.x, l.y, l.z, l.w); } T.push(new THREE.QuaternionKeyframeTrack(tr.name, tid, v)); }
  return new THREE.AnimationClip(namn, 1, T);
}

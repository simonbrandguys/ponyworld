// Sadel, schabrak, gjord och stigbyglar för den egna hästen. Allt formas efter mått tagna på hästens egen kropp (matKropp),
// så att samma sadel passar en smal fullblod och en rund shetlandsponny utan att göras om.
// Läderkorn, sömmar, vaddering och metall räknas ut i materialet. Då blir de skarpa på nära håll och kostar inga extra bilder eller ritanrop.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js?v=1798900098';
import { skinOf } from './har.js?v=1798900098';
import { KVAL } from './gang.js?v=1798900098';

export const fin = () => KVAL.namn !== 'low';
const LADER = 1, METALL = 2, MASSING = 3, GUMMI = 4;   // 0 är slätt läder utan söm

// Mäter bålen på en modell som står still, i samma mått som sadeln sitter i (body): avståndet från bålens mitt ut till pälsen, en rad per decimeter och ett tal var 15:e grad.
const Z0 = -0.8, NZ = 15, NT = 13, MITT = 1.3;
export function matKropp(mesh, body, reserv) {
  const g = mesh.geometry, Q = g.attributes.position, K = g.attributes.part, I = g.index, rader = Array.from({ length: NZ }, () => []), ray = new THREE.Ray(), h = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), R = [];
  body.updateWorldMatrix(true, false); body.updateMatrixWorld(true); const M = body.matrixWorld.clone().invert().multiply(mesh.matrixWorld), pos = []; const plats = v => pos[v] || (pos[v] = mesh.getVertexPosition(v, new THREE.Vector3()).applyMatrix4(M));
  for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (t.some(v => K.getX(v) > 0.5 || Q.getY(v) < 0.75)) continue; const q = t.map(plats), z = q.map(v => (v.z - Z0) / 0.1); for (let r = Math.max(0, Math.floor(Math.min(...z))); r <= Math.min(NZ - 1, Math.ceil(Math.max(...z))); r++) rader[r].push(q); }
  const ut = rad => { let b = Infinity; for (const t of rad) if (ray.intersectTriangle(t[0], t[1], t[2], false, h)) b = Math.min(b, h.distanceTo(o)); return 0.75 - b; };
  for (let i = 0; i < NZ; i++) { const rad = []; for (let j = 0; j < NT; j++) { const t = (j / 12) * Math.PI, z = Z0 + i * 0.1, r = [];
    for (const s of [1, -1]) { d.set(Math.sin(t) * s, Math.cos(t), 0); o.set(0.0007 * s, MITT, z + 0.0009).addScaledVector(d, 0.75); ray.set(o, d.clone().negate()); const m = ut(rader[i]); if (m > 0) r.push(m); }
    const b = reserv(z, t); let m = r.length ? Math.min(...r) : b; if (m > b + 0.09 || m < b - 0.09) m = b; rad.push(m); } R.push(rad); }
  // Ett ben eller ett armveck ska inte ge en bula i sadeln.
  const S = R.map((q, i) => q.map((m, j) => { let a = m * 2, n = 2; for (const [p, k] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (R[p] && R[p][k] !== undefined) { a += R[p][k]; n++; } return a / n; }));
  const F = (z, t) => { const a = Math.min(12, (Math.abs(t) * 12) / Math.PI), f = clamp((z - Z0) / 0.1, 0, NZ - 1.001), i = Math.floor(f), j = Math.min(NT - 2, Math.floor(a)), u = f - i, v = a - j; return lerp(lerp(S[i][j], S[i + 1][j], u), lerp(S[i][j + 1], S[i + 1][j + 1], u), v); };
  // brost(y): hur långt fram bringan når på höjden y.
  const fram = {}; for (let i = 0; i < Q.count; i++) if (K.getX(i) < 0.5) { const p = plats(i); if (Math.abs(p.x) < 0.14 && p.y > 0.95 && p.y < 1.35) { const k = Math.round(p.y * 20); fram[k] = Math.max(fram[k] || 0, p.z); } }
  F.brost = y => fram[Math.round(y * 20)] || 0.8; return F;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function pase() {
  const P = [], C = [], S = [], U = [], I = [];
  const put = (p, k, s, u) => { P.push(p.x, p.y, p.z); C.push(k, k, k); S.push(s[0], s[1], s[2], s[3]); U.push(u[0], u[1]); return P.length / 3 - 1; };
  const B = {
    grid(nu, nv, f, { c = () => 1, som = () => [0, 9, 9, 0], uv = (u, v) => [u, v], flip = false } = {}) { const o = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) put(f(i / nu, j / nv), c(i / nu, j / nv), som(i / nu, j / nv), uv(i / nu, j / nv));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (flip) I.push(a, d, b, b, d, e); else I.push(a, b, d, b, e, d); } },
    geo(g, k, slag) { const o = P.length / 3, q = g.attributes.position; for (let i = 0; i < q.count; i++) put(V(q.getX(i), q.getY(i), q.getZ(i)), k, [0, 9, 9, slag], [0, 0]); for (const i of g.index.array) I.push(o + i); g.dispose(); },
    tube(pts, r, k = 1, seg = 5, closed = false, slag = 0, n = 2) { const cv = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'); B.geo(new THREE.TubeGeometry(cv, Math.max(6, pts.length * n), r, seg, closed), k, slag); },
    // En rem längs punkterna, med rundade kanter och söm. nrm pekar ut från hästen.
    rem(pts, nrm, w, tjock, { k = 1, slag = LADER, prick = 0 } = {}) { const o = P.length / 3; let l = 0; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = b.clone().sub(a).normalize(), s = t.clone().cross(nrm[i]).normalize(); if (i) l += pts[i].distanceTo(pts[i - 1]);
        for (const [q, h] of [[-1, 0], [-0.86, 1], [0, 1.12], [0.86, 1], [1, 0]]) put(pts[i].clone().addScaledVector(s, q * w).addScaledVector(nrm[i], h * tjock), k, [q * w, w, prick ? 5 + l : 9, slag], [q * w, l]);
        if (i) for (let j = 0; j < 4; j++) { const a = o + i * 5 + j, c = a - 5; I.push(c, c + 1, a, c + 1, a + 1, a); } } },
    // Ett spänne: en ram med en torn på mitten.
    spanne(p, n, t, w, h, slag = METALL) { const s = t.clone().cross(n).normalize(), q = (x, y, z = 0) => p.clone().addScaledVector(s, x * w).addScaledVector(t, y * h).addScaledVector(n, z), r = Math.min(w, h) * 0.17; B.tube([q(-1, -0.8), q(-1, 0.8), q(-0.8, 1), q(0.8, 1), q(1, 0.8), q(1, -0.8), q(0.8, -1), q(-0.8, -1)], r, 1, 5, true, slag, 1); B.tube([q(0, 1, r), q(0, 0, r * 2), q(0, -1.1, r)], r * 0.7, 1, 4, false, slag); },
    nit(p, n, r, slag = MASSING) { const g = new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.55, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); g.translate(p.x, p.y, p.z); B.geo(g, 1, slag); },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aSom', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; } };
  return B;
}
const rund = (e, k) => Math.sqrt(Math.max(0, 1 - clamp((e - k) / (1 - k), 0, 1) ** 2));

export function utrGeos(bodyR) {
  const T = {}, on = (z, t, off) => { const r = bodyR(z, t) + off; return V(Math.sin(t) * r, MITT + Math.cos(t) * r, z); };
  const ut = (z, t) => { const a = on(z, t + 0.06, 0).sub(on(z, t - 0.06, 0)), b = on(z + 0.03, t, 0).sub(on(z - 0.03, t, 0)), n = a.cross(b).normalize(); if (n.x * Math.sin(t) + n.y * Math.cos(t) < 0) n.negate(); return n; };
  const pa = (z, t, off) => on(z, t, 0).addScaledVector(ut(z, t), off);
  const rygg = z => on(z, 0, 0).y;
  // Schabraket: rundade hörn, svängd framkant, vaddering och kantband.
  { const b = pase(), z0 = -0.42, z1 = 0.27, mz = (z0 + z1) / 2, hz = (z1 - z0) / 2, th = z => 1.8 * (0.84 + 0.16 * rund(Math.abs((z - mz) / hz), 0.66)), fram = (u, t) => 0.035 * u * u * smooth(0.5, 1.7, Math.abs(t));
    const Q = (u, t, o) => on(lerp(z0, z1, u) + fram(u, t), t, o + 0.008 * Math.exp(-((t / 0.14) ** 2)));
    b.grid(28, 48, (u, v) => { const t = (v * 2 - 1) * th(lerp(z0, z1, u)); return Q(u, t, 0.016); }, { uv: (u, v) => [lerp(z0, z1, u), (v * 2 - 1) * th(lerp(z0, z1, u)) * 0.35], som: () => [0, 9, 9, 0] });
    const e = []; for (let i = 0; i <= 14; i++) e.push([i / 14, 1]); for (let i = 1; i < 18; i++) e.push([1, 1 - i / 9]); for (let i = 0; i <= 14; i++) e.push([1 - i / 14, -1]); for (let i = 1; i < 18; i++) e.push([0, -1 + i / 9]);
    const kant = (d, r, k) => b.tube(e.map(([u, s]) => { const t = s * (th(lerp(z0, z1, u)) - d), w = clamp(u, d * 0.5, 1 - d * 0.5); return Q(w, t, 0.0185); }), r, k, 5, true, 5); kant(0, 0.0085, 1.7); if (fin()) kant(0.06, 0.0035, 2.6);
    T.pad = b.done(); }
  // Sadeln.
  { const b = pase(), f2 = fin();
    const kapa = (s, t0, t1, zf, zb, off, bula, k, nu, nv) => { const hw = v => ((zf(v) - zb(v)) / 2) * (0.4 + 0.6 * rund(v, 0.74)), L = (t1 - t0) * 0.34, f = d => (u, v) => { const t = lerp(t0, t1, v), z = (zf(v) + zb(v)) / 2 + hw(v) * (u * 2 - 1), e = Math.min(u, 1 - u, (1 - v) * 1.4), p = pa(z, t, off + d + bula * Math.exp(-(((u - 0.84) / 0.11) ** 2)) * smooth(0.04, 0.3, v) * smooth(1, 0.66, v) - 0.004 * smooth(0.06, 0, e)); p.x *= s; return p; };
      b.grid(nu, nv, f(0), { c: (u, v) => k * (1 - 0.2 * smooth(0.3, 0, v)), som: (u, v) => [(u * 2 - 1) * hw(v), hw(v), (1 - v) * L, LADER], uv: (u, v) => [(u * 2 - 1) * hw(v), v * L], flip: s < 0 });
      const o = f(0), n = f(-0.013), kr = q => (q < 0.4 ? [0, q / 0.4] : q < 0.6 ? [(q - 0.4) / 0.2, 1] : [1, (1 - q) / 0.4]); b.grid(34, 1, (u, v) => (v ? n : o)(...kr(u)), { c: () => k * 0.5, flip: s > 0 }); };
    for (const s of [1, -1]) {
      // Bossorna under sadeln, sedan den stora kåpan med knästöd, sedan den lilla.
      b.grid(16, 6, (u, v) => { const t = lerp(0.13, 0.5, v), z = lerp(-0.345, 0.12, u), m = Math.sin(Math.PI * clamp(v * 0.9 + 0.05, 0, 1)) * rund(Math.abs(u * 2 - 1), 0.8), p = pa(z, t, 0.018 + 0.03 * m); p.x *= s; return p; }, { c: () => 0.62, uv: (u, v) => [u * 0.5, v * 0.17], flip: s < 0 });
      kapa(s, 0.4, 1.86, v => 0.115 + 0.135 * Math.sin(Math.min(1, v * 1.12) * 2.45), v => -0.175 + 0.05 * v, 0.042, 0.017, 0.95, f2 ? 20 : 14, f2 ? 20 : 14);
      kapa(s, 0.33, 1.04, v => 0.125 + 0.012 * v, v => -0.21 + 0.085 * v, 0.056, 0, 1.06, 12, 8);
      for (const [z, t] of [[0.1, 0.44]]) { const n = ut(z, t), p = pa(z, t, 0.0575); n.x *= s; p.x *= s; b.nit(p, n, 0.0085); }
      { const n = ut(0.145, 0.5), p = pa(0.15, 0.5, 0.04); n.x *= s; p.x *= s; b.tube([p.clone().add(V(0, 0.012, 0)), p.clone().add(V(0, 0.006, 0.018)), p.clone().add(V(0, -0.016, 0.02)), p.clone().add(V(0, -0.03, 0.006)), p.clone().add(V(0, -0.02, -0.006))], 0.0032, 1, 5, true, METALL); } }
    // Sitsen: smal i midjan, bred och hög bak. Sidorna rinner ner i kåporna, och en kederkant följer bakvalvet.
    const r0 = rygg(-0.06), topp = z => r0 + (z > -0.05 ? 0.078 + 0.062 * smooth(-0.05, 0.17, z) : 0.078 + 0.088 * smooth(-0.07, -0.32, z)), bred = z => lerp(0.082, 0.168, smooth(0.04, -0.26, z)) * (0.3 + 0.7 * rund(clamp((z - 0.02) / 0.19, 0, 1), 0.35)) * (0.12 + 0.88 * rund(clamp(-(z + 0.1) / 0.275, 0, 1), 0.42));
    const snitt = u => { const z = lerp(-0.375, 0.208, u), w = bred(z), h = topp(z), c = rund(Math.abs(u * 2 - 1), 0.88), bt = clamp(0.3 + w * 1.5, 0.3, 0.52), ner = pa(clamp(z, -0.33, 0.17), bt, 0.061), fall = z < -0.2 ? 0.03 : 0.022, y = q => lerp(ner.y, h - q, c);
      ner.x = Math.max(ner.x * (0.35 + 0.65 * c), w * 0.96); ner.z = z; return new THREE.CatmullRomCurve3([V(-ner.x, ner.y - 0.004, z), V(-w * 1.02, y(fall + 0.02), z), V(-w * 0.93, y(fall * 0.55), z), V(-w * 0.5, y(0.004), z), V(0, y(0.007), z), V(w * 0.5, y(0.004), z), V(w * 0.93, y(fall * 0.55), z), V(w * 1.02, y(fall + 0.02), z), V(ner.x, ner.y - 0.004, z)], false, 'centripetal'); };
    const nu = f2 ? 34 : 24, nv = f2 ? 24 : 16, rad = Array.from({ length: nu + 1 }, (_, i) => snitt(i / nu)); b.grid(nu, nv, (u, v) => rad[Math.round(u * nu)].getPoint(v), { c: (u, v) => (Math.abs(v - 0.5) > 0.4 ? 0.82 : 1.1 - 0.12 * Math.abs(v - 0.5)), uv: (u, v) => [u * 0.58, v * 0.45] });
    const ked = s => { const q = []; for (let i = 0; i <= 12; i++) { const c = snitt(lerp(0.5, 0.012, i / 12)); q.push(c.points[s > 0 ? 7 : 1].clone().add(V(s * 0.001, 0.001, 0))); } return q; }; b.tube([...ked(1), ...ked(-1).reverse()], 0.0042, 0.6, 5, false, 0);
    { const c = snitt(0.03).points, p = c[4].clone().lerp(V(0, c[0].y, c[4].z), 0.45); p.z -= 0.006; for (const s of [-1, 1]) b.nit(V(s * 0.036, p.y, p.z + 0.003), V(0, 0.1, -1).normalize(), 0.0055); }
    T.sits = topp(-0.05); T.saddle = b.done(); }
  // Stigläder med hål och spänne, och stigbyglar med gummisula.
  { const bygel = (b, x, y, z) => { b.tube([V(x, y, z - 0.058), V(x, y + 0.045, z - 0.062), V(x, y + 0.1, z - 0.038), V(x, y + 0.124, z), V(x, y + 0.1, z + 0.038), V(x, y + 0.045, z + 0.062), V(x, y, z + 0.058)], 0.0068, 1, 7, false, METALL, 3);
      for (const [w, h, k, g] of [[0.046, 0.01, 1, METALL], [0.038, 0.014, 1, GUMMI]]) { const q = new THREE.BoxGeometry(w, h, w === 0.046 ? 0.124 : 0.1); q.translate(x, y - 0.003 + (g === GUMMI ? 0.002 : 0), z); b.geo(q, k, g); } };
    const d = pase(), u = pase(); for (const s of [1, -1]) { const x = s * 0.345, n = V(s, 0, 0), ax = [1.49, 1.4, 1.3, 1.2, 1.1, 1.062];
      d.rem(ax.map(y => V(x, y, 0.07)), ax.map(() => n), 0.0135, 0.004, { k: 0.9, prick: 1 }); d.rem(ax.map(y => V(x - s * 0.004, y, 0.07)), ax.map(() => n.clone().negate()), 0.0135, 0.003, { k: 0.8 }); d.spanne(V(x + s * 0.006, 1.385, 0.07), n, V(0, 1, 0), 0.017, 0.013); bygel(d, x, 0.935, 0.07);
      const m = ut(0.05, 0.95), p = pa(0.05, 0.95, 0.066); m.x *= s; p.x *= s; const ned = V(0, -1, 0).addScaledVector(m, m.y).normalize(), q = [0, 0.05, 0.1, 0.15].map(l => p.clone().addScaledVector(ned, l - 0.04)); u.rem(q, q.map(() => m), 0.0135, 0.005, { k: 0.9 }); const e = q[3]; bygel(u, e.x + s * 0.006, e.y - 0.122, 0.05); }
    T.strapDown = d.done(); T.strapUp = u.done(); }
  // Gjorden: vadderad, med två stroppar och spännen på var sida.
  { const b = pase(), n = 40, a0 = 1.5, W = 0.045, zc = 0.142, sm = v => { const t = lerp(a0, Math.PI * 2 - a0, v); return t > Math.PI ? t - Math.PI * 2 : t; };
    b.grid(8, n, (u, v) => on(zc + (u * 2 - 1) * W, sm(v), 0.019 + 0.007 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2))), { c: () => 0.82, som: (u, v) => [(u * 2 - 1) * W, W, 9, LADER], uv: (u, v) => [(u * 2 - 1) * W, v * 1.1] });
    for (const s of [1, -1]) for (const q of [-0.021, 0.021]) { const P = [], N = []; for (let i = 0; i <= 5; i++) { const t = lerp(1.7, 2.06, i / 5), m = ut(zc + q, t), p = pa(zc + q, t, 0.027); m.x *= s; p.x *= s; P.push(p); N.push(m); } b.rem(P, N, 0.011, 0.004, { k: 1.05, prick: 1 }); b.spanne(P[4].clone().addScaledVector(N[4], 0.006), N[4], P[4].clone().sub(P[3]).normalize(), 0.0145, 0.011); }
    T.girth = b.done(); }
  // Täcket: faller mjukt över ryggen, med kantband, en rem över bringan och en runt magen.
  { const b = pase(), z0 = -0.84, z1 = 0.5, tm = z => 1.98 + 0.1 * smooth(0.2, 0.5, z) - 0.12 * smooth(-0.6, -0.84, z), of = (z, t) => 0.036 + 0.03 * smooth(1.2, 2, Math.abs(t)) + 0.016 * smooth(-0.45, -0.8, z) + 0.006 * Math.sin(z * 21 + t * 2) * smooth(0.9, 1.8, Math.abs(t));
    const Q = (z, t) => { const p = on(z, t, of(z, t)); if (Math.abs(t) > 1.4) { const q = on(z, Math.sign(t) * 1.4, of(z, 1.4)); p.x = Math.sign(t) * Math.max(Math.abs(p.x), Math.abs(q.x) * 0.985); } return p; };
    b.grid(38, 50, (u, v) => { const z = lerp(z0, z1, u); return Q(z, (v * 2 - 1) * tm(z)); }, { c: (u, v) => 0.94 + 0.06 * Math.sin(u * 40), som: () => [0, 9, 9, 5] });
    const e = []; for (let i = 0; i <= 18; i++) e.push([lerp(z0, z1, i / 18), 1]); for (let i = 1; i < 20; i++) e.push([z1, 1 - i / 10]); for (let i = 0; i <= 18; i++) e.push([lerp(z1, z0, i / 18), -1]); for (let i = 1; i < 20; i++) e.push([z0, -1 + i / 10]);
    b.tube(e.map(([z, s]) => Q(z, s * tm(z))), 0.011, 1.75, 6, true, 5); T.rug = b.done();
    const g = pase(), a = Q(0.47, 1.75), y = a.y - 0.02, R = Math.max(0.1, (bodyR.brost ? bodyR.brost(y) : 0.78) - 0.008 - 0.47), rem = (P, N) => { g.rem(P, N, 0.022, 0.005, { k: 1.6, slag: 5 }); };
    { const P = [], N = []; for (let i = 0; i <= 24; i++) { const k = (i / 12 - 1) * Math.PI / 2, c = Math.cos(k), q = Math.sign(c) * Math.pow(Math.abs(c), 0.8); P.push(V(Math.sin(k) * (Math.abs(a.x) + 0.004), y, 0.47 + q * R)); N.push(V(Math.sin(k), 0, Math.max(0.05, c)).normalize()); } rem(P, N); g.spanne(P[9].clone().addScaledVector(N[9], 0.007), N[9], V(1, 0, 0), 0.03, 0.022); }
    { const P = [], N = []; for (let i = 0; i <= 36; i++) { let t = lerp(1.7, Math.PI * 2 - 1.7, i / 36); if (t > Math.PI) t -= Math.PI * 2; P.push(on(-0.1, t, 0.026)); N.push(V(Math.sin(t), Math.cos(t), 0)); } rem(P, N); }
    T.rugStrap = g.done(); }
  return T;
}

// Läderkornet: små rundade fält med fina fåror emellan. En liten bild som delas av alla hästar.
let KORN = null;
function korn() {
  if (KORN) return KORN; const n = 128, c = 20, pt = [], d = new Uint8Array(n * n * 4); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < c * c; i++) pt.push([r(), r()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * c, v = (y / n) * c, iu = Math.floor(u), iv = Math.floor(v); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pt[((iv + j + c) % c) * c + ((iu + i + c) % c)], q = Math.hypot(iu + i + p[0] - u, iv + j + p[1] - v); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const h = Math.round(255 * clamp((b - a) * 2.4, 0, 1)), o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = h; d[o + 3] = 255; }
  KORN = new THREE.DataTexture(d, n, n); KORN.wrapS = KORN.wrapT = THREE.RepeatWrapping; KORN.magFilter = THREE.LinearFilter; KORN.minFilter = THREE.LinearMipmapLinearFilter; KORN.generateMipmaps = true; KORN.needsUpdate = true; return KORN;
}
// slag 'lader' eller 'tyg'. Tyget får stickade rutor, lädret får korn, sömmar och blänk.
export function utrMat(slag, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: slag === 'tyg' ? 0.92 : 0.46, metalness: 0, side: THREE.DoubleSide, vertexColors: true, ...o }), F = fin(), tyg = slag === 'tyg';
  m.onBeforeCompile = sh => {
    sh.uniforms.uKorn = { value: korn() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSom; varying vec4 vSom; varying vec2 vLuv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSom = aSom; vLuv = uv;');
    sh.fragmentShader = (F ? '#define FIN\n' : '') + (tyg ? '#define TYG\n' : '') + sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vSom; varying vec2 vLuv; uniform sampler2D uKorn; float gH = 0., gMet = 0., gGlans = 0.;
      vec3 knol(vec3 N, float h) { vec3 p = -vViewPosition, a = dFdx(p), b = dFdy(p), r1 = cross(b, N), r2 = cross(N, a); float det = dot(a, r1) * (gl_FrontFacing ? 1. : -1.); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float slag = floor(vSom.w + .5), px = length(vec2(length(dFdx(vLuv)), length(dFdy(vLuv)))) + 1e-5;
      #ifdef TYG
        if (abs(slag - 2.) < .1) { diffuseColor.rgb = vec3(.5, .52, .55); gMet = 1.; } else if (slag < .5) { vec2 q = vec2(vLuv.x + vLuv.y, vLuv.x - vLuv.y) / .062, f = abs(fract(q) - .5); float k = .5 - max(f.x, f.y), nara = smoothstep(.02, .004, px), tr = f.x > f.y ? q.y : q.x;
          float sick = smoothstep(.035, .012, k), stygn = smoothstep(.5, .3, abs(fract(tr * 9.) - .5) * 1.25);
          diffuseColor.rgb *= 1. + nara * (-.34 * smoothstep(.16, 0., k) + .1 * smoothstep(.1, .4, k)); diffuseColor.rgb += nara * sick * stygn * smoothstep(.006, .002, px) * .16 * (diffuseColor.rgb + .25);
          #ifdef FIN
          float vav = sin(vLuv.x * 2100.) * sin(vLuv.y * 2100.); diffuseColor.rgb *= 1. + .1 * vav * smoothstep(.0012, .0004, px); gH = .0075 * sqrt(clamp(k * 2.6, 0., 1.)) * nara;
          #endif
        }
      #else
        if (slag < 1.5) { float s = vSom.y - abs(vSom.x), d = slag > .5 ? min(s, vSom.z) : 1., l = s < vSom.z ? (vSom.z > 4. ? vLuv.y : vSom.z) : vSom.x, in1 = min(.0095, vSom.y * .3), nara = smoothstep(.006, .0016, px);
          float fara = smoothstep(.0026, .0008, abs(d - in1)), trad = smoothstep(.0013, .0006, abs(d - in1)) * smoothstep(.42, .3, abs(fract(l / .0062) - .5));
          diffuseColor.rgb *= 1. - .4 * smoothstep(.0045, .0005, d) - .38 * fara * nara; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .5 + vec3(.5, .42, .3), trad * nara * .85);
          if (vSom.z > 4.5 && vSom.z < 8.) { float p = length(vec2(vSom.x, (fract((vSom.z - 5.) / .026) - .5) * .026)); diffuseColor.rgb *= 1. - .8 * smoothstep(.0024, .0014, p) * nara; }
          #ifdef FIN
          float g = texture2D(uKorn, vLuv / .052).r, kg = smoothstep(.0035, .0007, px); diffuseColor.rgb *= 1. + (g - .62) * .2 * kg; gGlans = (.62 - g) * .28 * kg; gH = (g * .00022 - fara * .0009 + trad * .0011) * kg;
          #endif
        } else if (slag < 2.5) { diffuseColor.rgb = vec3(.5, .52, .55); gMet = 1.; } else if (slag < 3.5) { diffuseColor.rgb = vec3(.66, .47, .18); gMet = 1.; } else diffuseColor.rgb = vec3(.03) * (.7 + .6 * step(.5, fract(vSom.x * 160.)));
      #endif
        if (!gl_FrontFacing) { diffuseColor.rgb *= .22; }   // insidan ligger mot hästen
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor + gGlans, .1, 1.), .24, gMet);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .45, gMet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef FIN\nnormal = knol(normal, gH);\n#endif');
  };
  m.customProgramCacheKey = () => 'utr-' + slag + F; return m;
}

// Tränset: läderremmar som ligger mot huvudets form. a = hur långt fram på huvudet (0 i pannan, 0,35 vid bettet), th = vinkeln runt det (90° är uppåt).
export function buildBridle(mesh) {
  const skin = skinOf(mesh.geometry, true), hb = mesh.skeleton.bones.findIndex(b => b.name === 'head'), H = V(0, 1.87, 1.22), ax = V(0, -0.682, 0.731), up = V(0, 0.731, 0.682), D = Math.PI / 180, B = pase(), f2 = fin();
  const at = (a, th, c) => { const d = V(1, 0, 0).multiplyScalar(Math.cos(th * D)).addScaledVector(up, Math.sin(th * D)), o = H.clone().addScaledVector(ax, a).addScaledVector(up, c), h = skin.cast(o.clone().addScaledVector(d, 0.5), d.clone().negate()); return [h || o.addScaledVector(d, 0.1), d]; };
  // th anges i hundratals grader, så att kurvan blir jämn. Tredje talet är mittpunkten som remmen ses från. lyft håller remmen ovanför en annan.
  const rem = (list, w, tjock, { lyft = 0, k = 1, slag = LADER, prick = 0 } = {}) => { const cv = new THREE.CatmullRomCurve3(list.map(q => V(q[0], q[1], q[2]))), N = list.length * (f2 ? 7 : 4), P = [], O = []; for (let i = 0; i <= N; i++) { const q = cv.getPoint(i / N), [p, d] = at(q.x, q.y * 100, q.z); P.push(p); O.push(d); }
    for (let n = 0; n < 3; n++) for (let i = 1; i < N; i++) P[i].lerp(P[i - 1].clone().add(P[i + 1]).multiplyScalar(0.5), 0.5);
    const M = P.map((p, i) => { const t = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), n = O[i].clone().addScaledVector(t, -t.dot(O[i])).normalize(); return n; }); P.forEach((p, i) => p.addScaledVector(M[i], lyft - 0.003)); B.rem(P, M, w, tjock + 0.003, { k, slag, prick }); return { P, M, at: q => { const i = Math.round(clamp(q, 0.01, 0.99) * N), t = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); return [P[i].clone().addScaledVector(M[i], tjock + 0.001), M[i], t]; } }; };
  const band = (r, q, w, h) => { const [p, n, t] = r.at(q); B.spanne(p, n, t, w, h); };
  // En smal ögla av läder som håller remänden på plats.
  const ogla = (r, q, w) => { const [p, n, t] = r.at(q); B.rem([-0.005, 0, 0.005].map(l => p.clone().addScaledVector(t, l)), [n, n, n], w, 0.0022, { k: 0.75, slag: 0 }); };
  // Nosgrimman: en bred rem med en smalare, upphöjd rem ovanpå.
  const nos = [[0.29, 0.9, 0.1], [0.29, 0.45, 0.1], [0.285, 0, 0.1], [0.28, -0.45, 0.1], [0.28, -0.9, 0.1], [0.28, -1.35, 0.1], [0.285, -1.8, 0.1], [0.29, -2.25, 0.1], [0.29, -2.7, 0.1]]; rem(nos, 0.0145, 0.005); if (f2) rem([[0.28, -0.1, 0.1], [0.285, 0.1, 0.1], [0.29, 0.5, 0.1], [0.29, 0.9, 0.1], [0.29, 1.3, 0.1], [0.285, 1.7, 0.1], [0.28, 1.9, 0.1]], 0.0072, 0.0035, { lyft: 0.006, k: 1.12 });
  const kind = rem([[0.345, -0.32, 0.08], [0.27, -0.2, 0.08], [0.18, -0.1, 0.06], [0.08, -0.1, 0.04], [-0.02, 0.05, 0.03], [-0.09, 0.4, 0.03], [-0.12, 0.7, 0.02], [-0.125, 0.9, 0.02], [-0.12, 1.1, 0.02], [-0.09, 1.4, 0.03], [-0.02, 1.75, 0.03], [0.08, 1.9, 0.04], [0.18, 1.9, 0.06], [0.27, 2.0, 0.08], [0.345, 2.12, 0.08]], 0.009, 0.0045, { lyft: 0.002 });
  for (const s of [0, 1]) { const q = v => (s ? 1 - v : v); band(kind, q(0.235), 0.0125, 0.0105); ogla(kind, q(0.265), 0.0108); ogla(kind, q(0.2), 0.0108); }
  rem([[-0.075, 0.35, 0.03], [-0.03, 0.55, 0.03], [0, 0.72, 0.03], [0.012, 0.9, 0.03], [0, 1.08, 0.03], [-0.03, 1.25, 0.03], [-0.075, 1.45, 0.03]], 0.0115, 0.008, { lyft: 0.002 });
  const G = B.done(), n = G.attributes.position.count, bi = new Uint16Array(n * 4), bw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { bi[i * 4] = hb; bw[i * 4] = 1; } G.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4)); return G;
}

// Bakar spelets träd och buskar till assets/trad.bin och assets/trad.json.
// Grenverket växer fram med ez-tree (MIT, github.com/dgreenheck/ez-tree). Granen byggs här.
//   npm pack @dgreenheck/ez-tree@1.1.0 three@0.160.0, packa upp, och kör:
//   node tools/trad/bake.mjs <ez-tree/build/ez-tree.es.js> <three/build/three.module.js> assets
import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , ezPath, threePath, out] = process.argv;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const three = pathToFileURL(path.resolve(threePath)).href, tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trad-')), 'ez.mjs');
fs.writeFileSync(tmp, fs.readFileSync(ezPath, 'utf8').replace('from "three"', `from '${three}'`));
const THREE = await import(three), { Tree } = await import(pathToFileURL(tmp).href);
const rnd = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Lövens normaler pekar ut från kronan, så att hela kronan ljussätts som en rund form och inte som lösa skivor.
function roundNormals(L, up, keep) {
  const b = new THREE.Box3().setFromArray(L.p), c = b.getCenter(V()), s = b.getSize(V()).multiplyScalar(0.5);
  for (let i = 0; i < L.p.length; i += 3) { const v = V(L.p[i], L.p[i + 1], L.p[i + 2]).sub(c).divide(s); v.y += up; v.normalize().lerp(V(L.n[i], L.n[i + 1], L.n[i + 2]), keep).normalize(); L.n[i] = v.x; L.n[i + 1] = v.y; L.n[i + 2] = v.z; }
}
function grow(preset, seed, height, o) {
  const t = new Tree(); t.loadPreset(preset); const P = t.options; P.seed = seed; o.tweak(P); t.generate();
  const take = m => { const g = m.geometry, a = g.attributes; return { p: [...a.position.array], n: [...a.normal.array], u: [...a.uv.array], i: [...g.index.array] }; };
  const B = take(t.branchesMesh), L = take(t.leavesMesh); let top = 0; for (let i = 1; i < L.p.length; i += 3) top = Math.max(top, L.p[i]);
  const k = height / top; for (const g of [B, L]) for (let i = 0; i < g.p.length; i++) g.p[i] *= k;
  // Inga löv under kronans nederkant: man ska kunna rida under trädet.
  if (o.low) { const I = []; for (let q = 0; q < L.i.length; q += 6) { let y = 0; for (let j = 0; j < 6; j++) y += L.p[L.i[q + j] * 3 + 1] / 6; if (y > o.low * height) I.push(...L.i.slice(q, q + 6)); } L.i = I; }
  // Rotben: stammen vidgas mot marken, olika mycket åt olika håll.
  if (o.flare) for (let i = 0; i < B.p.length; i += 3) { const y = B.p[i + 1], f = Math.max(0, 1 - y / (height * 0.11)), r = Math.hypot(B.p[i], B.p[i + 2]); if (f > 0 && r < height * 0.09) { const a = Math.atan2(B.p[i + 2], B.p[i]), q = 1 + o.flare * f * f * (0.7 + 0.5 * Math.sin(a * 3 + seed)); B.p[i] *= q; B.p[i + 2] *= q; } }
  for (let i = 0; i < B.u.length; i += 2) { B.u[i] *= o.bu || 1; B.u[i + 1] *= o.bv || 1; }
  roundNormals(L, 0.35, 0.3);
  // Tre detaljnivåer: finaste kvistarna och en del av löven faller bort, och löven som är kvar görs större, så att kronan är lika fyllig.
  const P2 = P.branch, per = l => P2.sections[l] * P2.segments[l] * 6, n1 = P2.children[0] + 1, n2 = n1 * (P2.children[1] + 1), e0 = per(0), e1 = e0 + n1 * per(1), e2 = e1 + n2 * per(2);
  // Kala kvistar under kronan tas bort.
  const cut = (g, n) => { const I = g.i.slice(0, n), lo = (o.low || 0) * height * 1.02, K = []; for (let q = 0; q < I.length; q += 3) if (q < e0 || (I[q] !== undefined && Math.min(g.p[I[q] * 3 + 1], g.p[I[q + 1] * 3 + 1], g.p[I[q + 2] * 3 + 1]) > lo)) K.push(I[q], I[q + 1], I[q + 2]); return { ...g, i: K }; };
  return [{ bark: cut(B, B.i.length), leaf: L }, { bark: cut(B, e2), leaf: thin(L, ...(o.l1 || [2.6, 1.5])) }, { bark: cut(B, e1), leaf: thin(L, ...(o.l2 || [8, 2.35])) }];
}
function thin(L, every, big) {
  const o = { p: [], n: [], u: [], i: [] }; let acc = 0;
  for (let q = 0; q < L.i.length; q += 6) { acc += 1; if (acc < every) continue; acc -= every; const ids = [...new Set(L.i.slice(q, q + 6))], c = [0, 1, 2].map(k => ids.reduce((s, i) => s + L.p[i * 3 + k], 0) / ids.length), b = o.p.length / 3;
    for (const i of ids) { for (let k = 0; k < 3; k++) { o.p.push(c[k] + (L.p[i * 3 + k] - c[k]) * big); o.n.push(L.n[i * 3 + k]); } o.u.push(L.u[i * 2], L.u[i * 2 + 1]); } for (let j = 0; j < 6; j++) o.i.push(b + ids.indexOf(L.i[q + j])); }
  return o;
}
// Granen: kransar av hängande grenar runt en rak stam, tätare och kortare mot toppen.
function spruce(seed, H, N, dens, SG) {
  const R = rnd(seed), B = { p: [], n: [], u: [], i: [] }, L = { p: [], n: [], u: [], i: [] };
  const SS = 6; for (let j = 0; j <= SS; j++) for (let i = 0; i <= SG; i++) { const y = H * 0.97 * j / SS, a = i / SG * 6.2832, r = 0.15 * (1 - j / SS * 0.94) * (j ? 1 : 1.5); B.p.push(Math.cos(a) * r, y, Math.sin(a) * r); B.n.push(Math.cos(a), 0, Math.sin(a)); B.u.push(i / SG, y * 0.8); if (i && j) { const q = j * (SG + 1) + i; B.i.push(q, q - SG - 1, q - 1, q - 1, q - SG - 1, q - SG - 2); } }
  const card = (o, dir, side, len, w, droop, nrm) => { const b = L.p.length / 3; for (let k = 0; k < 3; k++) { const f = k / 2, c = o.clone().addScaledVector(dir, len * f); c.y -= droop * len * f * f; for (const s of [-1, 1]) { const q = c.clone().addScaledVector(side, s * w * 0.5); q.y -= Math.abs(s) * w * 0.05; L.p.push(q.x, q.y, q.z); L.n.push(nrm.x, nrm.y, nrm.z); L.u.push(s * 0.5 + 0.5, f); } } for (const k of [0, 2]) L.i.push(b + k, b + k + 1, b + k + 2, b + k + 1, b + k + 3, b + k + 2); };
  for (let k = 0; k < N; k++) { const f = k / (N - 1), y = 0.62 + (H - 0.95) * Math.pow(f, 0.9), len = (1.5 * Math.pow(1 - f, 0.85) + 0.24) * (0.92 + 0.16 * R()), m = Math.max(3, Math.round((8 - 3 * f) * dens)), a0 = R() * 6.28;
    for (let i = 0; i < m; i++) { const a = a0 + (i + (R() - 0.5) * 0.5) / m * 6.2832, l = len * (0.82 + 0.32 * R()), el = 0.45 * f - 0.18, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = V(-Math.sin(a), 0, Math.cos(a)), o = V(0, y + (R() - 0.5) * 0.1, 0), nr = V(d.x * 0.6, 0.8, d.z * 0.6).normalize();
      card(o, d, s, l, l * 0.92 / dens, 0.34 * (1 - f), nr); if (k < N - 2) card(o, d, V(s.x * 0.35, 0.94, s.z * 0.35), l * 0.92, l * 0.62, 0.42 * (1 - f), nr); } }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; card(V(0, H - 0.75, 0), V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)), 0.8, 0.5, 0, V(0, 1, 0)); }
  return { bark: B, leaf: L };
}
const lv = (c, s) => P => { P.leaves.count = c; P.leaves.size = s; };
const M = {
  ek: grow('Oak Medium', 7, 4.9, { l1: [4.2, 1.85], l2: [13, 2.9], low: 0.29, flare: 0.9, bu: 2, bv: 1.6, tweak: P => { lv(8, 4.4)(P); P.branch.start[1] = 0.46; P.branch.children = { 0: 7, 1: 4, 2: 3 }; P.branch.segments = { 0: 9, 1: 5, 2: 3, 3: 3 }; P.branch.sections = { 0: 9, 1: 4, 2: 2, 3: 1 }; } }),
  ask: grow('Ash Medium', 23, 5.4, { l1: [4.2, 1.85], l2: [13, 2.9], low: 0.3, flare: 0.8, bu: 2, bv: 1.6, tweak: P => { lv(8, 4.9)(P); P.branch.segments = { 0: 8, 1: 5, 2: 3, 3: 3 }; P.branch.sections = { 0: 9, 1: 4, 2: 2, 3: 1 }; } }),
  bjork: grow('Aspen Medium', 11, 5.6, { low: 0.3, flare: 0.6, bu: 1, bv: 1.4, tweak: P => { lv(5, 5.6)(P); P.branch.segments = { 0: 8, 1: 4, 2: 3, 3: 3 }; P.branch.sections = { 0: 10, 1: 4, 2: 2, 3: 1 }; } }),
  buske: grow('Bush 1', 3, 1.0, { tweak: P => { lv(3, 6)(P); P.branch.segments = { 0: 3, 1: 3, 2: 3, 3: 3 }; P.branch.sections = { 0: 2, 1: 2, 2: 1, 3: 1 }; } }),
  gran: [spruce(5, 5.4, 15, 1, 7), spruce(5, 5.4, 10, 0.75, 4), spruce(5, 5.4, 7, 0.55, 3)],
};
// Packning: lägen i 16 bitar, normaler i 8, texturlägen i 16 (skala 1/4096), index i 16.
const head = {}, bufs = []; let at = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = at; bufs.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; };
for (const [name, m] of Object.entries(M)) { head[name] = []; for (const lod of m) { const H = {}; head[name].push(H); for (const part of ['bark', 'leaf']) { const g = lod[part], map = new Map(), idx = [], P = [], N = [], U = [];
  for (const i of g.i) { if (!map.has(i)) { map.set(i, P.length / 3); P.push(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); N.push(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); U.push(g.u[i * 2], g.u[i * 2 + 1]); } idx.push(map.get(i)); }
  let s = 0; for (const v of P) s = Math.max(s, Math.abs(v)); if (P.length / 3 > 65535) throw new Error(name + ' är för stor');
  H[part] = { n: P.length / 3, t: idx.length / 3, s, p: put(Int16Array.from(P, v => Math.round(v / s * 32767))), nr: put(Int8Array.from(N, v => Math.round(v * 127))), u: put(Int16Array.from(U, v => Math.round(v * 4096))), i: put(Uint16Array.from(idx)) }; }
  }
  console.log(name, head[name].map(l => l.bark.t + '+' + l.leaf.t).join('  ')); }
fs.writeFileSync(path.join(out, 'trad.bin'), Buffer.concat(bufs)); fs.writeFileSync(path.join(out, 'trad.json'), JSON.stringify(head)); console.log(at, 'byte');

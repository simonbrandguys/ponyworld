// Hästraserna. Alla raser är samma häst i grunden: samma nät, bilder och skelett, omformade av en mjuk funktion (formare).
// Funktionen flyttar huden, lederna, håret, tränset och sadeln på samma sätt, så allt passar ihop. Inga nya filer behöver laddas ner.
// Mönster, ådror, ögonlock och skötsel räknas fortfarande i grundhästens mått (attributet aBas).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { GANG, gangClip } from './gang.js?v=1798900611';
import { utrGeos, buildBridle, matKropp } from './utrustning.js?v=1798900611';
import { buildHair } from './har.js?v=1798900611';
import { bodyR } from './tackmesh.js?v=1798900611';

// Måtten är gånger grundhästens, om inget annat står. skala: hela hästen. ben: benens längd. skenor, hovar: tjocklek. rygg: bålens längd.
// bred: [bringa, mage, kors]. buk: hur långt buken hänger ner (meter). kors: rundning på låren (meter). bog: bringans djup framåt (meter).
// hals: [längd, tjocklek i sidled, halskammens höjd]. huvud: [storlek, längd på nosen, bredd]. nos: konvex (+) eller inåtböjd (−) nosrygg (meter).
// hallning: halsens resning och nackens böjning (radianer). gang: ändringar i gångarternas mått.
// har: man och svans. man, lugg, svans: längd. tat: hur mycket hår. vag: vågor. dubbel: manen faller åt båda hållen. skagg: hovskäggets längd.
export const RASER = {
  friesian: { skala: 1.0, ben: 1.0, skenor: 1.1, hovar: 1.1, rygg: 0.97, bred: [1.08, 1.05, 1.1], buk: 0.015, kors: 0.02, bog: 0.03, hals: [1.06, 1.18, 1.22], huvud: [0.99, 1.03, 0.97], nos: 0.002, hallning: [-0.30, 0.42],
    gang: { 1: { lyft: 1.25, vik: 1.15 }, 2: { lyft: 1.5, vik: 1.3, steg: 1.04 }, 3: { lyft: 1.1, vik: 1.1, steg: 0.95 } }, har: { man: 1.55, lugg: 1.5, svans: 1.05, tat: 1.45, vag: 1, skagg: 1 } },
  percheron: { skala: 1.08, ben: 0.97, skenor: 1.34, hovar: 1.3, rygg: 1.02, bred: [1.3, 1.22, 1.3], buk: 0.05, kors: 0.055, bog: 0.03, hals: [0.96, 1.34, 1.42], huvud: [1.06, 1.02, 1.06], nos: 0.004, hallning: [-0.14, 0.26],
    gang: { 1: { lyft: 1.1 }, 2: { lyft: 1.15, steg: 1.0 }, 3: { steg: 0.9, lyft: 0.9 } }, har: { man: 1.0, lugg: 1.1, svans: 0.9, tat: 1.15, vag: 0.3, skagg: 0.35 } },
  andalusian: { skala: 0.98, ben: 0.99, skenor: 1.03, hovar: 1.02, rygg: 0.95, bred: [1.1, 1.06, 1.12], buk: 0.015, kors: 0.03, bog: 0.035, hals: [1.0, 1.32, 1.42], huvud: [0.98, 1.05, 0.94], nos: 0.013, hallning: [-0.26, 0.40],
    gang: { 1: { lyft: 1.2, vik: 1.1 }, 2: { lyft: 1.35, vik: 1.2 }, 3: { lyft: 1.1, steg: 0.95 } }, har: { man: 1.5, lugg: 1.6, svans: 1.05, tat: 1.3, vag: 0.7 } },
  haflinger: { skala: 0.92, ben: 0.91, skenor: 1.14, hovar: 1.08, rygg: 1.0, bred: [1.16, 1.14, 1.2], buk: 0.045, kors: 0.035, bog: 0.03, hals: [0.94, 1.3, 1.25], huvud: [0.98, 0.95, 1.03], nos: -0.005, hallning: [-0.08, 0.18],
    gang: {}, har: { man: 1.25, lugg: 1.5, svans: 1.0, tat: 1.4, vag: 0.25, dubbel: 1, skagg: 0.18 } },
  shetland: { skala: 0.78, ben: 0.74, skenor: 1.22, hovar: 1.06, rygg: 1.0, bred: [1.22, 1.3, 1.25], buk: 0.10, kors: 0.04, bog: 0.03, hals: [0.84, 1.45, 1.35], huvud: [1.08, 0.86, 1.1], nos: -0.008, hallning: [-0.05, 0.10],
    gang: { 1: { lyft: 0.9 }, 2: { lyft: 0.85 }, 3: { lyft: 0.8, steg: 0.95 } }, har: { man: 1.35, lugg: 1.7, svans: 1.05, tat: 1.6, vag: 0.35, dubbel: 1, skagg: 0.3 } },
  // Fölet: samma storlek som en vuxen här, för platsen det visas på skalar ner det (js/fol.js). Höga ben, kort hals och nos, liten kropp och kort yvigt hår.
  fol: { skala: 1.0, ben: 1.16, skenor: 1.06, hovar: 1.0, rygg: 0.84, bred: [0.84, 0.86, 0.84], buk: -0.07, kors: -0.01, bog: -0.03, hals: [0.95, 0.9, 0.82], huvud: [1.1, 0.82, 1.08], nos: -0.012, hallning: [-0.16, 0.12],
    gang: { 1: { lyft: 1.2 }, 2: { lyft: 1.3 }, 3: { lyft: 1.2 } }, har: { man: 0.5, lugg: 0.45, svans: 0.4, tat: 0.8, vag: 0.8 } },
};

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, kl = (v, a, b) => Math.max(a, Math.min(b, v)), G = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const A = [-0.682, 0.731], B = [0.731, 0.682], O = [1.87, 1.22];   // huvudets axlar i (y, z): längs nosen och uppåt pannan
const HY = [1.42, 0.42], HD = [0.545, 0.838], HU = [0.838, -0.545];  // halsen: bas, riktning och uppåt mot kammen
// Mjuk ramp: 0 före a, lutning 1 mellan a och b, sedan konstant. Ger förlängningar utan skarvar.
const ramp = (x, a, b) => { const k = 0.05, f = t => k * Math.log1p(Math.exp(kl(t / k, -40, 40))); return x - a > 40 * k ? b - a : f(x - a) - f(x - b); };
const AXF = y => 0.577 + 0.057 * ss(0.23, 0.1, y), AXB = y => (y > 0.62 ? -0.678 + 0.128 * ss(0.62, 1.05, y) : y > 0.28 ? -0.643 - 0.035 * ss(0.28, 0.62, y) : -0.643 + 0.063 * ss(0.28, 0.1, y));   // benens mitt i z

// Ger en funktion (x, y, z, ut) som flyttar en punkt på grundhästen till samma ställe på rasen.
export function formare(r) {
  const [b1, b2, b3] = r.bred, [nl, nx, nk] = r.hals, [hs, hl, hb] = r.huvud, S = r.skala;
  const W = z => b2 + (b1 - b2) * ss(0.05, 0.45, z) + (b3 - b2) * ss(-0.2, -0.55, z);
  return (x0, y0, z0, ut) => {
    let x = x0, y = y0, z = z0; const s = x < 0 ? -1 : 1; x = Math.abs(x);
    // Huvudet: 1 på huvudet, 0 på halsen.
    const ht = (y - O[0]) * A[0] + (z - O[1]) * A[1], hu = (y - O[0]) * B[0] + (z - O[1]) * B[1], ov = ss(1.35, 1.55, y), wh = ss(-0.17, -0.02, ht + 0.25 * Math.max(0, -hu)) * ov * ss(0.95, 1.1, z), oron = ss(0.17, 0.2, hu) * ss(0.03, -0.02, ht);
    // Halsen: n är hur långt upp på halsen punkten ligger, kr hur nära kammen.
    const ny = y - HY[0], nz = z - HY[1], n = ny * HD[0] + nz * HD[1], kr = ny * HU[0] + nz * HU[1], hw = ss(-0.12, 0.42, n) * (1 - wh) * ss(1.05, 1.45, y);
    if (wh > 0) { const nb = G(ht, 0.2, 0.13) * ss(0.1, 0.19, hu) * r.nos, t = ht * hs * (1 + (hl - 1) * ss(0.05, 0.3, ht)), u = (hu + nb) * hs; const Y = O[0] + t * A[0] + u * B[0], Z = O[1] + t * A[1] + u * B[1]; y += (Y - y) * wh; z += (Z - z) * wh; x *= 1 + (hs * (1 + (hb - 1) * (1 - oron)) - 1) * wh; }
    if (hw > 0) { const mitt = 0.02 + 0.02 * Math.sin(Math.PI * kl(n / 0.85, 0, 1)), e = kr - mitt, up = e > 0 ? e * (nk - 1) * 0.72 : e * (1 + (nx - 1) * 0.45 - 1), k = hw * ss(1.02, 0.55, n); y += HU[0] * up * k; z += HU[1] * up * k; x *= 1 + (nx * (1 - 0.35 * ss(0.3, 0.85, n)) + 0.35 * ss(0.3, 0.85, n) - 1) * hw * (1 - 0.55 * ss(0.06, 0.17, e)); }
    { const d = (nl - 1) * ramp(n, 0.12, 0.82) * ss(1.1, 1.35, y0); y += HD[0] * d; z += HD[1] * d; }
    // Bålen och benen.
    const bal = (1 - ss(0.1, 0.4, n) * ss(1.15, 1.4, y0)) * (1 - wh), fr = z0 > 0, ben = ss(1.14, 0.86, y0) * (fr ? ss(0.3, 0.42, z0) * (1 - ss(0.85, 0.95, z0)) : ss(-0.3, -0.42, z0)) * ss(0.02, 0.09, x0 < 0 ? -x0 : x0) * (1 - wh), w = W(z0);
    if (y0 < 1.9 && z0 < 1.05) {
      const bx = x * (1 + (w - 1) * bal), xc = 0.192, hov = ss(0.14, 0.09, y0), tj = 1 + (r.skenor - 1) * (0.55 + 0.45 * ss(0.9, 0.6, y0)), tk = tj + (r.hovar - tj) * hov, ax = fr ? AXF(y0) : AXB(y0);
      const lx = xc * (1 + (w - 1) * 0.72) + (x - xc) * tk, lz = ax + (z - ax) * tk; x = bx + (lx - bx) * ben; z += (lz - z) * ben;
      // Buken, låren och bringan.
      const bb = (1 - ben) * bal; y -= r.buk * bb * ss(1.3, 1.0, y0) * (0.35 + 0.65 * G(z0, -0.06, 0.34)) * ss(-0.62, -0.4, z0) * ss(0.66, 0.5, z0);
      const kg = G(z0, -0.64, 0.24) * ss(0.9, 1.15, y0) * bal; x += r.kors * kg * G(y0, 1.3, 0.24) * ss(0.02, 0.12, x); z -= r.kors * 0.7 * kg * ss(-0.66, -0.84, z0) * G(y0, 1.3, 0.24) * ss(-0.1, 0, 0.3 - Math.max(0, y0 - 1.3)); y += r.kors * 0.75 * kg * ss(1.45, 1.62, y0) * (0.45 + 0.55 * G(x, 0.13, 0.08));
      z += r.bog * ss(0.45, 0.8, z0) * G(y0, 1.16, 0.26) * (1 - ben) * (1 - wh);
    }
    // Benens och ryggens längd flyttar allt ovanför och framför.
    y = y0 < 1.2 || z0 < 1.05 || wh < 1 ? y + (r.ben - 1) * ramp(y0, -0.02, 0.96) : y + (r.ben - 1) * ramp(1.2, -0.02, 0.96);
    z += (r.rygg - 1) * (ramp(z0, -0.34, 0.3) - 0.32);
    return ut.set(s * x * S, y * S, z * S);
  };
}

// Flyttar en geometri. dz: hur långt bak geometrin är ritad jämfört med modellen. Normalerna vrids med.
function flytta(geo, f, dz, S, namn = ['position', 'normal', 'aTan']) {
  const P = geo.attributes.position, N = geo.attributes[namn[1]], T = geo.attributes[namn[2]], n = P.count, p = new Float32Array(n * 3), nn = N && new Float32Array(n * 3), tt = T && new Float32Array(n * 3), a = new THREE.Vector3(), q = [0, 1, 2].map(() => new THREE.Vector3()), c = [0, 1, 2].map(() => new THREE.Vector3()), v = new THREE.Vector3(), e = 0.002;
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i) + dz; f(x, y, z, a); p[i * 3] = a.x; p[i * 3 + 1] = a.y; p[i * 3 + 2] = a.z - dz * S; if (!N) continue;
    f(x + (x < 0 ? -e : e), y, z, q[0]).sub(a).multiplyScalar(x < 0 ? -1 / e : 1 / e); f(x, y + e, z, q[1]).sub(a).multiplyScalar(1 / e); f(x, y, z + e, q[2]).sub(a).multiplyScalar(1 / e);
    c[0].crossVectors(q[1], q[2]); c[1].crossVectors(q[2], q[0]); c[2].crossVectors(q[0], q[1]); v.set(0, 0, 0).addScaledVector(c[0], N.getX(i)).addScaledVector(c[1], N.getY(i)).addScaledVector(c[2], N.getZ(i)); if (v.lengthSq() < 1e-8) v.set(N.getX(i), N.getY(i), N.getZ(i)); if (v.lengthSq() < 1e-8) v.set(0, 1, 0); v.normalize(); nn[i * 3] = v.x; nn[i * 3 + 1] = v.y; nn[i * 3 + 2] = v.z;
    if (T) { v.set(0, 0, 0).addScaledVector(q[0], T.getX(i)).addScaledVector(q[1], T.getY(i)).addScaledVector(q[2], T.getZ(i)); if (v.lengthSq() < 1e-8) v.set(0, 1, 0); v.normalize(); tt[i * 3] = v.x; tt[i * 3 + 1] = v.y; tt[i * 3 + 2] = v.z; } }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); if (T) g.setAttribute('aTan', new THREE.BufferAttribute(tt, 3));
  g.setAttribute('aBas', P); g.setIndex(geo.index); g.userData = { ...geo.userData }; delete g.userData.skin; return g;
}
const natet = sc => { let m = null; sc.traverse(o => { if (o.isSkinnedMesh) m = o; }); return m; };

// Det som byggs en gång för grundhästen: sadeln efter kroppens mått, tränset och håret.
export function grundUtr(MD) { if (MD.utr) return MD.utr;
  const kropp = new THREE.Group(), obj = cloneSkinned(MD.scene); obj.position.z = -0.08; kropp.add(obj); const mx = new THREE.AnimationMixer(obj), a = mx.clipAction(MD.clips.idle); a.play(); mx.update(0);
  return (MD.utr = utrGeos(matKropp(natet(obj), kropp, bodyR))); }
export const trans = MD => MD.strap || (MD.strap = MD.ras ? flytta(trans(MD.grund), MD.form, 0, MD.ras.skala) : buildBridle(natet(MD.scene)));
export function haret(MD, stil) { if (MD.hair[stil]) return MD.hair[stil]; const m = natet((MD.grund || MD).scene), h = buildHair(m, stil, m.userData.eye || null, !!MD.nmap, MD.ras ? MD.ras.har : undefined);
  return (MD.hair[stil] = MD.ras ? flytta(h, MD.form, 0, MD.ras.skala) : h); }

// Gör om grundhästens modell till en ras. Resultatet sparas och delas av alla hästar av samma ras.
export function rasModell(MD, namn) {
  const r = RASER[namn]; if (!MD || !r || !MD.eyes || !MD.detail) return MD; if (!MD.raser) MD.raser = {}; if (MD.raser[namn]) return MD.raser[namn];
  const f = formare(r), scene = cloneSkinned(MD.scene), mesh = natet(scene), v = new THREE.Vector3(), w = new THREE.Vector3(), S = r.skala;
  mesh.geometry = flytta(natet(MD.scene).geometry, f, 0, S);
  // Lederna flyttas dit huden hamnar. Vridningarna är desamma, så alla animationer fungerar.
  MD.scene.updateMatrixWorld(true); const gamla = {}, nya = {}, lokal = {}; MD.scene.traverse(o => { if (o.isBone) { gamla[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); nya[o.name] = f(gamla[o.name].x, gamla[o.name].y, gamla[o.name].z, new THREE.Vector3()); lokal[o.name] = o.position.clone(); } });
  scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isBone) return; o.parent.updateWorldMatrix(true, false); o.position.copy(nya[o.name]).applyMatrix4(v0m.copy(o.parent.matrixWorld).invert()); o.updateMatrixWorld(true); });
  const sk = mesh.skeleton; sk.boneInverses = sk.bones.map(b => b.matrixWorld.clone().invert()); mesh.bindMatrixInverse.copy(mesh.bindMatrix).invert();
  const ny = {}; scene.traverse(o => { if (o.isBone) ny[o.name] = o.position.clone(); });
  // Stå och hoppa: ledernas lägen byts mot rasens, och det som rör sig behåller sin rörelse.
  const klipp = c => { const u = c.clone(); u.tracks = c.tracks.map(t => { const [b, e] = t.name.split('.'); if (e !== 'position' || !ny[b]) return t; const q = t.clone(), L = lokal[b], M = ny[b], k = L.length() > 0.01 ? M.length() / L.length() : S; for (let i = 0; i < q.values.length; i += 3) { q.values[i] = M.x + (q.values[i] - L.x) * k; q.values[i + 1] = M.y + (q.values[i + 1] - L.y) * k; q.values[i + 2] = M.z + (q.values[i + 2] - L.z) * k; } return q; }); return u; };
  const far = {}; scene.traverse(o => { if (o.isBone) far[o.name] = o.parent && o.parent.name; });
  const gang = {}; for (const g of [1, 2, 3]) { const q = (r.gang || {})[g] || {}, l = S * r.ben; gang[g] = { ...GANG[g], steg: GANG[g].steg * l * (q.steg || 1), lyft: GANG[g].lyft * l * (q.lyft || 1), vik: GANG[g].vik * (q.vik || 1), fram: GANG[g].fram * l, k: l }; }
  const clips = { idle: klipp(MD.clips.idle), run: klipp(MD.clips.run) }; for (const [k, g] of [['skritt', 1], ['trav', 2], ['galopp', 3]]) clips[k] = gangClip(k, g, nya, MD.rest, far, clips.idle, 32, gang[g]);
  const hv = (p, ut) => { ut.copy(p).applyQuaternion(MD.rest.head.W).add(gamla.head); f(ut.x, ut.y, ut.z, ut); return ut.sub(nya.head).applyQuaternion(MD.rest.head.Wi); };   // en punkt fäst i huvudet
  const M = { ...MD, ras: r, namn, grund: MD, form: f, scene, raser: null, hair: {}, strap: null, utr: null, clips, gang, huvudK: nya.head.y / gamla.head.y, bits: MD.bits.map(p => hv(p, new THREE.Vector3())), eyes: MD.eyes.map(e => ({ ...e, p: hv(e.p, new THREE.Vector3()), r: e.r * r.huvud[0] * S })) };
  const g0 = grundUtr(MD), u = {}; for (const k in g0) u[k] = k === 'sits' ? 0 : flytta(g0[k], f, 0.08, S); f(0, g0.sits, 0.03, w); u.sits = w.y; u.sitsZ = w.z - 0.08 * S; u.bredd = (r.bred[1] * 0.6 + r.bred[0] * 0.4) * S; M.utr = u;
  return (MD.raser[namn] = M);
}
const v0m = new THREE.Matrix4();

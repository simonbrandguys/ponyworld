// Hovarna mot marken. Animationen bestämmer hur benen rör sig, men varje hov som bär sätts ner precis på den mark eller sten som finns där,
// och står sedan stilla på samma fläck tills den lyfts. Det är benet som anpassar sig: knä och has böjs, och kroppen sjunker bara när ett ben inte räcker ner.
import * as THREE from 'three';
import { bar } from './gang.js?v=1798900098';

// at(x, z, y): markens höjd i världen för en hov nära höjden y, eller null om hästen är för långt bort. Sätts av main.js.
export const MARK = { at: null, nara: null, ludd: null, sta: null };   // sta(hov, x, y, z, riktning, skala, dt): hoven står still här. Svarar hur djupt den sjunker, i meter
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4();
const Ri = M4(), m1 = M4(), p1 = V(), p2 = V(), pH = V(), ta = V(), ha = V(), v = V(), s0 = V(), d1 = Q(), d2 = Q(), dz = Q(), qH = Q(), qF = Q(), q1 = Q(), q2 = Q(), X = new THREE.Vector3(1, 0, 0), ZZ = new THREE.Vector3(0, 0, 1);

// Skuggan alldeles intill hoven: mörk när hoven står, borta när den är i luften. Solens skugga börjar en bit ifrån, och då ser hoven ut att sväva.
let _sm = null; function skuggMat() { if (_sm) return _sm; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.45, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (_sm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, vertexColors: true, color: '#0a0d08', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); }
function skuggor(root) { const g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(64), 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [0, 0, 1, 0, 0, 1, 1, 1]), 2)); for (let i = 0; i < 4; i++) I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); g.setIndex(I);
  const m = new THREE.Mesh(g, skuggMat()); m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.userData.keep = true; root.add(m); return m; }

export function buildHovar(root, body, tilt, rig, mark) {
  const sk = rig.mesh.skeleton, P = rig.mesh.geometry.attributes.position, K = rig.mesh.geometry.attributes.part;
  const legs = [0, 1, 2, 3].map(i => { const sd = i % 2 ? 'R' : 'L', f = i < 2, n = f ? ['upper_arm', 'forefoot', 'f_hoof'] : ['thigh', 'hind_foot', 'r_hoof'], [j1, j2, h] = n.map(k => rig.bones[k + sd]);
    let z0 = 9, z1 = -9, x = 0, c = 0; for (let k = 0; k < P.count; k++) { const a = P.getX(k), b = P.getZ(k); if (P.getY(k) > 0.03 || K && K.getX(k) > 0.9 && K.getX(k) < 1.5 || (b > 0) !== f || (a > 0) !== !(i % 2)) continue; z0 = Math.min(z0, b); z1 = Math.max(z1, b); x += a; c++; }
    const inv = sk.boneInverses[sk.bones.indexOf(h)], pt = z => new THREE.Vector3(x / c, 0, z).applyMatrix4(rig.mesh.bindMatrix).applyMatrix4(inv), l = z1 - z0;
    return { i, f, j1, j2, h, rest: rig.MD.rest[h.name].W, toe: pt(z1 - l * 0.06), heel: pt(z0 + l * 0.06), len: l * 0.88, on: false, px: 0, pz: 0, g: 0, ga: 0, pit: 0, ox: 0, oz: 0, sx: 1e9, sz: 1e9, ny: true, last: 0 }; });
  let w = 0, sank = 0, lut = 0, hoj = 0, nick = 0; const sk2 = skuggor(root), SP = sk2.geometry.attributes.position, SC = sk2.geometry.attributes.color;
  return { legs, get sank() { return sank; },
    // S: hästens tillstånd, blandning 0–1 från gången S.gFrom till S.gTo. S.af och S.ah är var i steget fram- och bakbenen är.
    update(dt, st, S, blandning) {
      const pa = MARK.at && MARK.nara && MARK.nara(root) && !st.sim; if (!pa) { w = 0; sank = 0; for (const L of legs) { L.ny = true; L.on = false; L.ox = L.oz = 0; } lut = hoj = nick = 0; sk2.visible = false; return; }
      w = clamp(w + (st.jump >= 0 ? -dt * 9 : dt * 7), 0, 1); if (w < 0.01) { for (const L of legs) { L.ny = true; L.on = false; L.ox = L.oz = 0; } sank = 0; sk2.visible = false; return; }
      body.position.y -= (sank - hoj) * w;
      // I en sluttning står benen rakt ner och inte vinkelrätt mot backen: hovarna hamnar under bogarna, och kroppen flyttas lite bakåt mot backen.
      lut += (Math.tan(tilt.rotation.x) * 1.1 - lut) * (1 - Math.exp(-dt * 8)); const sz = lut * w; body.position.z -= sz * 0.5; body.rotation.x -= nick * w; const fri = [9, 9];
      root.updateWorldMatrix(true, true); Ri.copy(root.matrixWorld).invert();
      const k = root.matrixWorld.getMaxScaleOnAxis(), ry = root.matrixWorld.elements[13], tt = Math.tan(tilt.rotation.x), sp = Math.abs(st.speed || 0) / k; let brist = -1;
      for (const L of legs) {
        p1.setFromMatrixPosition(m1.multiplyMatrices(Ri, L.j1.matrixWorld)); p2.setFromMatrixPosition(m1.multiplyMatrices(Ri, L.j2.matrixWorld));
        m1.multiplyMatrices(Ri, L.h.matrixWorld); m1.decompose(pH, qH, s0); ta.copy(L.toe).applyMatrix4(m1); ha.copy(L.heel).applyMatrix4(m1);
        const a = Math.max(0, Math.min(ta.y + tt * ta.z, ha.y + tt * ha.z)), fas = S.ph;
        const still = [sm(0.07, 0.035, a), sm(0.035, 0.015, a)], A = S.gFrom ? bar(S.gFrom, L.i, fas) : still, B = S.gTo ? bar(S.gTo, L.i, fas) : still; let c = A[0] + (B[0] - A[0]) * blandning, fl = A[1] + (B[1] - A[1]) * blandning; L.last = S.gTo ? c * w : 0;
        // Hovens vinkel: platt mot marken när den bär, som i animationen när den rullar över tån och svingar.
        qF.copy(L.rest).premultiply(q1.setFromAxisAngle(X, -L.pit)); q2.copy(qH).slerp(qF, fl * w);
        ta.copy(L.toe).multiplyScalar(s0.x).applyQuaternion(q2); ha.copy(L.heel).multiplyScalar(s0.x).applyQuaternion(q2); const cx = (ta.x + ha.x) / 2, cz = (ta.z + ha.z) / 2;
        // Var hoven står. Den låses vid fläcken där den tog i marken.
        const bx = pH.x + cx, bz = pH.z + cz + sz; if (c > 0.5 && S.gTo) { if (!L.on) { L.on = true; v.set(bx + L.ox, 0, bz + L.oz).applyMatrix4(root.matrixWorld); L.px = v.x; L.pz = v.z; L.sx = 1e9; } v.set(L.px, ry, L.pz).applyMatrix4(Ri); const ex = v.x - bx, ez = v.z - bz; if (Math.abs(ex) > 0.3 || Math.abs(ez) > 0.5) { L.on = false; } else { L.ox = clamp(ex, -0.14, 0.14); L.oz = clamp(ez, -0.3, 0.3); } }
        else { L.on = false; const e = Math.exp(-dt * (S.gTo ? 11 : 5)); L.ox *= e; L.oz *= e; }
        // Markens höjd under hoven. I luften räknas även det som kommer strax framför, så att hoven går över en sten och inte igenom den.
        v.set(bx + L.ox, 0, bz + L.oz).applyMatrix4(root.matrixWorld); const wx = v.x, wz = v.z;
        if (Math.abs(wx - L.sx) + Math.abs(wz - L.sz) > 0.012 || L.ry === undefined || Math.abs(ry - L.ry) > 0.05) { L.sx = wx; L.sz = wz; L.ry = ry; const e = root.matrixWorld.elements, fx = e[8] / k, fz = e[10] / k, h = L.len * k * 0.5, G = (x, z) => MARK.at(x, z, ry), t = G(wx + fx * h, wz + fz * h), b = G(wx - fx * h, wz - fz * h), m = G(wx, wz);
          L.pw = clamp(Math.atan2(t - b, h * 2), -0.38, 0.38); L.gw = Math.max((t + b) / 2, m); if (c < 0.3 && sp > 0.3) for (const q of [0.14, 0.3]) { const r = (q + sp * 0.03) * k; L.gw = Math.max(L.gw, G(wx + fx * r, wz + fz * r)); } }
        const gl = (L.gw - ry) / k; if (gl < -0.6) { L.ny = true; L.on = false; for (let q = 0; q < 4; q++) SC.setXYZW(L.i * 4 + q, 1, 1, 1, 0); continue; }   // inget under hoven, till exempel vid en kant eller i vattnet
        if (L.ny) { L.ny = false; L.g = gl; L.pit = L.pw; } else { const r = c > 0.3 ? 32 : gl > L.g ? 20 : 9; L.g += (gl - L.g) * (1 - Math.exp(-dt * r)); L.pit += (L.pw - L.pit) * (1 - Math.exp(-dt * 20)); }
        // Står hästen still sjunker hoven lite i mjuk mark, och marken trycks upp runt den.
        { const star = MARK.sta && c > 0.6 && sp < 0.35 && fl > 0.5 && Math.abs(wx - L.vx) + Math.abs(wz - L.vz) < 0.1 * dt + 0.0005; L.vx = wx; L.vz = wz; L.still = star ? (L.still || 0) + dt : 0; const e = root.matrixWorld.elements, dj = L.still > 0.18 ? MARK.sta(L, wx, ry + L.g * k, wz, Math.atan2(e[8], e[10]), k, L.still) / k : 0; if (L.still === 0) L.vall = null; L.sj = (L.sj || 0) + (dj - (L.sj || 0)) * (1 - Math.exp(-dt * 7)); }
        const tp = Math.tan(L.pit) * fl, lag = Math.min(ta.y - tp * (ta.z - cz), ha.y - tp * (ha.z - cz));
        v.set(pH.x + L.ox, clamp(L.g, -0.5, 0.75) - L.sj + a * (1 - c) - lag, pH.z + L.oz + sz).lerp(pH, 1 - w);
        { const hj = a * (1 - c), al = w * clamp(1 - hj / 0.16, 0, 1), rx = 0.095 + hj * 0.3, rz = 0.125 + hj * 0.3, kx = pH.x + L.ox + cx, kz = pH.z + L.oz + cz + sz; for (let q = 0; q < 4; q++) { const qx = q & 1 ? rx : -rx, qz = q > 1 ? rz : -rz; SP.setXYZ(L.i * 4 + q, kx + qx, L.g + 0.012 + Math.tan(L.pit) * qz, kz + qz); SC.setXYZW(L.i * 4 + q, 1, 1, 1, al); } }
        // Två leder: benet vrids i bog eller höft och böjs i knä eller has, så att hoven når dit den ska.
        const l1 = Math.hypot(p2.y - p1.y, p2.z - p1.z), l2 = Math.hypot(pH.y - p2.y, pH.z - p2.z), dy = v.y - p1.y, dzz = v.z - p1.z, D = Math.hypot(dy, dzz); if (c > 0.5) fri[L.f ? 0 : 1] = Math.min(fri[L.f ? 0 : 1], Math.hypot(pH.y - p1.y, pH.z - p1.z) - D); if (c > 0.5) brist = Math.max(brist, D - (l1 + l2) * 0.998);
        const d = clamp(D, Math.abs(l1 - l2) + 0.08, (l1 + l2) * 0.9995), th = Math.atan2(dzz, dy), o1 = Math.atan2(p2.z - p1.z, p2.y - p1.y), o2 = Math.atan2(pH.z - p2.z, pH.y - p2.y), al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
        const n1 = th + (L.f ? -al : al), ey = p1.y + Math.cos(th) * d - (p1.y + Math.cos(n1) * l1), ez = Math.sin(th) * d - Math.sin(n1) * l1, n2 = Math.atan2(ez, ey);
        d1.setFromAxisAngle(X, n1 - o1); d2.setFromAxisAngle(X, n2 - o2); dz.setFromAxisAngle(ZZ, clamp((v.x - pH.x) / d, -0.16, 0.16)); d1.premultiply(dz); d2.premultiply(dz);
        const kvat = (b, out) => m1.multiplyMatrices(Ri, b.matrixWorld).decompose(s0, out, ha);
        kvat(L.j1.parent, q1); kvat(L.j1, qF); mark(L.j1); L.j1.quaternion.copy(q1.invert()).multiply(d1).multiply(qF);
        kvat(L.j2.parent, q1); kvat(L.j2, qF); mark(L.j2); L.j2.quaternion.copy(q1.premultiply(d1).invert()).multiply(d2).multiply(qF);
        kvat(L.h.parent, q1); mark(L.h); L.h.quaternion.copy(q1.premultiply(d2).invert()).multiply(q2);
      }
      SP.needsUpdate = SC.needsUpdate = true; sk2.visible = true;
      // Står benen mer böjda än de ska reser sig kroppen, fram och bak var för sig, så att hästen inte ser hopkrupen ut. I fart sköter gången det själv.
      { const lugn = st.jump >= 0 ? 0 : sm(3.2, 1.2, sp), d = v => (v > 8 ? 0 : Math.sign(v) * Math.max(0, Math.abs(v) - 0.012)), F = d(fri[0]), B = d(fri[1]), e = 1 - Math.exp(-dt * 3.5); hoj += (clamp(hoj + (F + B) / 2, 0, 0.3) * lugn - hoj) * e; nick += (clamp(nick + (F - B) / 1.3, -0.2, 0.2) * lugn - nick) * e; }
      sank += (clamp(sank + (brist > -1 ? brist : 0), 0, 0.14) - sank) * (1 - Math.exp(-dt * 12));
    } };
}

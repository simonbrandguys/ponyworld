// Det som syns av sakerna att upptäcka: ugglorna, silverskon, glasflötet, hovspåren och norrskenet. Reglerna finns i upptack.js.
import * as THREE from 'three';
import { heightAt, terrainAt } from './world.js';
import { KYRKA, ISSJO } from './sites.js';
import { join, ball, cone, loft, tube, wingGeo } from './pals.js';
import { STOLPAR, ugglaStolpe, ugglaUte, UGGLESTEN, FLOTE, SPARLED, skuggSpets } from './upptack.js';

const LOOK = {
  uggla: { rygg: '#6d5138', buk: '#b99c76', ans: '#a98a66', ring: '#5a402a', vinge: '#7b5d41', spets: '#3d2a1b' },
  vituggla: { rygg: '#ebe8e0', buk: '#fbfaf6', ans: '#ffffff', ring: '#dcd7cb', vinge: '#f3f1ea', spets: '#8d8677' },
};
// En sittande uggla, 0,42 meter hög: upprätt kropp, stort runt huvud med ansiktsskiva och ögon som tittar rakt fram.
export function ugglaGeo(id) {
  const c = LOOK[id], fl = (x, y) => Math.sin(x * 61 + y * 97) * Math.sin(y * 143 + x * 31) > 0.35;
  const body = loft([[0, 0, 0.02, 0.02], [0.03, 0.005, 0.07, 0.065], [0.11, 0.01, 0.1, 0.095], [0.2, 0.008, 0.098, 0.09], [0.28, 0, 0.075, 0.07], [0.32, 0, 0.04, 0.04]], 16, (z, a, y, v) => { const fram = Math.cos(v) > 0.25; return fl(z, v) ? (fram ? c.ring : c.spets) : fram ? c.buk : c.rygg; });
  body.rotateX(-Math.PI / 2); body.scale(1, 1, -1);   // loft går längs z. Här reses den upp, med framsidan mot +z
  { const ix = body.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } body.computeVertexNormals(); }
  const vinge = [-1, 1].map(s => ball(c.vinge, s * 0.092, 0.155, -0.02, 0.026, 0.125, 0.07, 10)), skiva = [-1, 1].flatMap(s => [ball(c.ring, s * 0.036, 0.352, 0.048, 0.047, 0.052, 0.022, 12), ball(c.ans, s * 0.036, 0.352, 0.053, 0.04, 0.045, 0.021, 12), ball('#1a120c', s * 0.034, 0.357, 0.07, 0.0155, 0.0155, 0.01, 10), ball('#ffffff', s * 0.034 + 0.005, 0.362, 0.0785, 0.0035, 0.0035, 0.003, 5)]);
  return join([body, ball(c.rygg, 0, 0.352, 0, 0.085, 0.078, 0.07, 14), ...vinge, ...skiva, cone(id === 'uggla' ? '#c9a45a' : '#3a342c', 0, 0.333, 0.08, 0.009, 0.032, 2.5), ball(c.spets, 0, 0.01, -0.07, 0.04, 0.07, 0.016, 8), ...[-1, 1].map(s => tube('#8d7350', [[s * 0.035, 0.02, 0.05], [s * 0.035, -0.004, 0.085]], 0.011, 2, 5))]);
}
const MB = () => new THREE.MeshLambertMaterial({ vertexColors: true }), MV = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

export function buildUpptack(scene, o) {
  const shade = !!o.shadow, near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r;
  const glod = () => { const s = new THREE.Sprite(o.glow.clone()); s.material.color.set('#fff0c0'); s.scale.setScalar(1.5); return s; };
  // ---------- Ugglorna ----------
  function uggla(id) { const g = new THREE.Group(), sit = new THREE.Mesh(ugglaGeo(id), MB()), w = [], fly = new THREE.Group(); sit.castShadow = shade; const kropp = new THREE.Mesh(sit.geometry, sit.material); kropp.rotation.x = 1.25; kropp.position.set(0, 0.05, -0.16); fly.add(kropp);
    for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.06, 0.06, 0.03); const m = new THREE.Mesh(wingGeo(id, LOOK[id], s, true), MV()); m.scale.set(1.05, 1, 1.7); p.add(m); fly.add(p); w.push(p); }
    g.add(sit, fly); g.scale.setScalar(id === 'uggla' ? 1.15 : 1.4); fly.visible = false; g.visible = false; scene.add(g); return { id, g, sit, fly, w, t: 0, away: 0, vx: 0, vz: 0, x: 0, y: 0, z: 0 }; }
  const ugglor = {};
  // Flyger ljudlöst när någon kommer för nära, och är borta tills den ska komma nästa gång.
  function stegUggla(id, on, at, dt, P, T) { let u = ugglor[id]; if (!u) { if (!on || !near(at, P.x, P.z, 200)) return null; u = ugglor[id] = uggla(id); }
    if (u.key !== at.key) { u.key = at.key; u.borta = false; u.away = 0; }
    const d = Math.hypot(at.x - P.x, at.z - P.z);
    if (u.away > 0) { u.away += dt; const k = u.away; u.x += u.vx * dt; u.z += u.vz * dt; u.y += (k < 0.5 ? -0.5 : 1.9) * dt; u.y = Math.max(u.y, heightAt(u.x, u.z) + 1.2); u.g.position.set(u.x, u.y, u.z); u.g.rotation.set(0, Math.atan2(u.vx, u.vz), 0); const f = Math.sin(k * 9) * (Math.sin(k * 1.7) > -0.2 ? 0.7 : 0.12); u.w[0].rotation.z = -f; u.w[1].rotation.z = f; if (k > 7) { u.away = 0; u.borta = true; } }
    const sitter = on && !u.borta && !u.away; u.g.visible = (sitter || u.away > 0) && d < 200; u.sit.visible = !u.away; u.fly.visible = u.away > 0; if (!sitter) return u.away > 0 ? u : null;
    u.x = at.x; u.y = at.y; u.z = at.z; u.g.position.set(at.x, at.y, at.z); const mot = Math.atan2(P.x - at.x, P.z - at.z);
    u.g.rotation.set(Math.sin(T * 0.8) * 0.02, d < 40 ? mot + Math.sin(T * 0.5) * 0.15 : at.x + Math.sin(T * 0.2) * 0.9, d < 20 ? Math.sin(T * 0.7) * 0.12 : 0);
    u.kvar = d < 20 ? (u.kvar || 0) + dt : 0;
    if (d < 4.5 || (d < 8 && P.speed > 4.5) || (d < 9 && u.kvar > 14)) { u.away = 0.01; const a = mot + Math.PI + 0.5; u.vx = Math.sin(a) * 5.5; u.vz = Math.cos(a) * 5.5; if (o.flyg) o.flyg(); }
    return u; }
  // Stolparna står alltid kvar. En gammal grindstolpe med platt topp.
  const stolpY = STOLPAR.map(([x, z]) => heightAt(x, z) + 1.62);
  { const g = new THREE.InstancedMesh(join([loft([[0, 0, 0.1, 0.1], [1.0, 0.01, 0.088, 0.09], [1.95, 0, 0.082, 0.084]], 9, (z, a) => (Math.sin(z * 9 + a * 23) > 0.5 ? '#6d5a45' : '#85705a')), ball('#7c9a52', 0.03, 0.02, 0.5, 0.085, 0.09, 0.1, 8)]), MB(), STOLPAR.length), m = new THREE.Object3D(); STOLPAR.forEach(([x, z], i) => { m.position.set(x, heightAt(x, z) - 0.33, z); m.rotation.set(-Math.PI / 2, 0, i * 1.3); m.updateMatrix(); g.setMatrixAt(i, m.matrix); }); g.castShadow = shade; g.computeBoundingSphere(); scene.add(g); }

  // ---------- Silverskon och glasflötet ----------
  let sko = null, flote = null;
  function mkSko() { const g = new THREE.Group(), p = skuggSpets(), m = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.038, 8, 26, Math.PI * 1.45), new THREE.MeshStandardMaterial({ color: '#e4e9f0', metalness: 0.75, roughness: 0.25, emissive: '#7f8ea3', emissiveIntensity: 0.35 })); m.rotation.set(-1.15, 0, -Math.PI * 0.225 + Math.PI / 2 - 0.5); m.scale.z = 0.5; m.position.y = 0.17; m.name = 'sko'; m.castShadow = shade; const s = glod(); s.position.y = 0.2; g.add(m, s); g.scale.setScalar(1.5); g.position.set(p.x, heightAt(p.x, p.z) + 0.6, p.z); g.userData.y = g.position.y; scene.add(g); return { g, s }; }
  function mkFlote() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), new THREE.MeshStandardMaterial({ color: '#2f9c7c', metalness: 0.05, roughness: 0.08, emissive: '#0f5a46', emissiveIntensity: 0.55, transparent: true, opacity: 0.86 })); m.position.y = 0.19; m.castShadow = shade; const nat = new THREE.MeshLambertMaterial({ color: '#b79c6a' }); for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.243, 0.011, 5, 26), nat); r.rotation.set(i ? 0 : Math.PI / 2, i * Math.PI / 3, 0.2); r.position.y = 0.19; g.add(r); } const s = glod(); s.position.y = 0.35; s.material.color.set('#9ff0d0'); g.add(m, s); g.position.set(FLOTE.x, heightAt(FLOTE.x, FLOTE.z), FLOTE.z); scene.add(g); return { g, s }; }

  // ---------- Hovspåren ----------
  let spar = null;
  function mkSpar() { const P = []; for (let i = 1; i < SPARLED.length; i++) { const [ax, az] = SPARLED[i - 1], [bx, bz] = SPARLED[i], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.62), dx = (bx - ax) / L, dz = (bz - az) / L; for (let k = 0; k < n; k++) { const s = (P.length % 2 ? 1 : -1) * 0.17, w = Math.sin((az + dz * L * k / n) * 0.11) * 1.3; P.push([ax + dx * L * k / n - dz * s + w, az + dz * L * k / n + dx * s, Math.atan2(dx, dz)]); } }
    const geo = new THREE.RingGeometry(0.062, 0.108, 14, 1, -Math.PI / 2 + 0.55, Math.PI * 2 - 1.1); geo.scale(1, 1.15, 1); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);
    const mat = new THREE.MeshBasicMaterial({ color: '#4a3a22', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }), m = new THREE.InstancedMesh(geo, mat, P.length), q = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), R = new THREE.Quaternion();
    P.forEach(([x, z, yaw], i) => { const e = 0.3, y = terrainAt(x, z); N.set(terrainAt(x - e, z) - terrainAt(x + e, z), 2 * e, terrainAt(x, z - e) - terrainAt(x, z + e)).normalize(); q.position.set(x, y + 0.025, z); q.quaternion.setFromUnitVectors(up, N).multiply(R.setFromAxisAngle(up, yaw + Math.PI)); q.scale.setScalar(1.25); q.updateMatrix(); m.setMatrixAt(i, q.matrix); });
    m.computeBoundingSphere(); scene.add(m); return m; }

  // ---------- Norrskenet ----------
  // Tre band av ljus högt över Issjön. Allt räknas på grafikkortet, och inget ritas när det inte syns.
  let norr = null; const UN = { uT: { value: 0 }, uA: { value: 0 } };
  function mkNorr() { const pos = [], uv = [], idx = [], n = 90; for (let b = 0; b < 3; b++) for (let i = 0; i <= n; i++) { const t = i / n, x = (t - 0.5) * 1500, z = -260 - b * 190 + Math.sin(t * 7 + b * 2.1) * 90 + Math.sin(t * 17 + b) * 26, k = pos.length / 3; for (const v of [0, 1]) { pos.push(x, 190 + b * 45 + v * (230 - b * 25), z); uv.push(t + b * 3, v); } if (i) idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: UN,
      vertexShader: 'varying vec2 vU; uniform float uT; void main(){ vU = uv; vec3 p = position; float b = floor(uv.x / 3.0), t = uv.x - b * 3.0; p.z += sin(t * 9.0 + uT * 0.16 + b) * 46.0 + sin(t * 23.0 - uT * 0.23) * 15.0; p.x += sin(t * 5.0 + uT * 0.11) * 30.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform float uT, uA; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
void main(){ float b = floor(vU.x / 3.0), t = vU.x - b * 3.0, v = vU.y; float ray = 0.45 + 0.55 * n(t * 120.0 + b * 40.0 + uT * 0.35) * (0.6 + 0.4 * n(t * 300.0 - uT * 0.5)), sv = smoothstep(0.15, 0.75, n(t * 7.0 + b * 9.0 - uT * 0.07));
  float a = smoothstep(0.0, 0.1, v) * pow(1.0 - v, 1.5) * ray * (0.25 + 0.75 * sv) * smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.84, t); vec3 c = mix(vec3(0.16, 1.0, 0.5), vec3(0.2, 0.72, 0.85), smoothstep(0.1, 0.45, v)); c = mix(c, vec3(0.66, 0.28, 0.9), smoothstep(0.4, 0.95, v)); gl_FragColor = vec4(c * a * uA * (0.95 - b * 0.2), 1.0); }` }));
    m.position.set(ISSJO.x, 0, ISSJO.z); m.frustumCulled = false; m.renderOrder = 2;
    // Skenet på isen: samma ljus som glider över sjön.
    const is = new THREE.Mesh(new THREE.CircleGeometry(ISSJO.r + 1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { ...UN, uR: { value: ISSJO.r } }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uT, uA, uR; void main(){ float x = vP.x * 0.16, y = vP.y * 0.1, w = sin(x * 1.3 + uT * 0.21) * 0.7 + sin(x * 2.9 - uT * 0.17) * 0.3; float a = pow(0.5 + 0.5 * sin((y + w) * 3.2 + uT * 0.13), 3.0), b = pow(0.5 + 0.5 * sin((y * 1.3 - w * 0.8) * 2.6 - uT * 0.1 + 2.0), 4.0);
  vec3 c = vec3(0.1, 0.95, 0.5) * a + vec3(0.45, 0.25, 0.9) * b * 0.8; gl_FragColor = vec4(c * uA * 0.42 * smoothstep(uR, uR * 0.72, length(vP)), 1.0); }` })); is.position.y = ISSJO.y + 0.05; is.renderOrder = 3; m.add(is); scene.add(m); return m; }

  let T = 0, hoT = 3, slag = -1;
  return { ugglor,
    // v: { ms, tod, px, pz, speed, hem (det som redan är hittat), yaw (kamerans riktning) }, k: det som pågår just nu
    update(dt, v, k, inne) {
      T += dt; const P = { x: v.px, z: v.pz, speed: v.speed };
      // Kattugglan på nattens stolpe
      const i = ugglaStolpe(v.ms), [sx, sz] = STOLPAR[i], u = stegUggla('uggla', ugglaUte(v.tod) && !inne, { x: sx, y: stolpY[i], z: sz, key: 'u' + Math.floor(v.ms / 1500e3 + 0.5) }, dt, P, T);
      if (u && !u.away && (hoT -= dt) < 0) { hoT = 7 + Math.random() * 9; const d = Math.hypot(sx - v.px, sz - v.pz); if (d < 130) o.ho(1 - d / 130, o.pan(sx, sz, v)); }
      // Dimman vid kyrkan: klockan slår var nionde sekund, och på gravstenen sitter den vita ugglan
      stegUggla('vituggla', k.klocka > 0.4 && !inne, { x: UGGLESTEN.x, y: KYRKA.y + 1.24, z: UGGLESTEN.z, key: 'v' + Math.floor(v.ms / 600e3) }, dt, P, T);
      const n = Math.floor(v.ms / 9000); if (n !== slag) { slag = n; const d = Math.hypot(KYRKA.x + 6 - v.px, KYRKA.z - 9.2 - v.pz); if (k.klocka > 0.4 && d < 650 && !inne) o.klocka(Math.pow(1 - d / 650, 1.6), o.pan(KYRKA.x + 6, KYRKA.z - 9.2, v)); }
      const sp = skuggSpets(), s1 = k.skugga > 0.02 && !v.hem.includes('skugga') && near(sp, v.px, v.pz, 180); if (s1 && !sko) sko = mkSko(); if (sko) { sko.g.visible = s1; sko.g.rotation.y = T * 0.9; sko.g.position.y = sko.g.userData.y + Math.sin(T * 1.6) * 0.1; sko.s.material.opacity = k.skugga * (0.35 + 0.25 * Math.sin(T * 2.3)); }
      const s2 = !v.hem.includes('spar') && near(FLOTE, v.px, v.pz, 180); if (s2 && !flote) flote = mkFlote(); if (flote) { flote.g.visible = s2 && k.spar > 0.02; flote.s.material.opacity = k.spar * (0.3 + 0.2 * Math.sin(T * 1.9)); }
      const s3 = k.spar > 0.01 && v.pz > 1250 && Math.abs(v.px - 190) < 400; if (s3 && !spar) spar = mkSpar(); if (spar) { spar.visible = s3; spar.material.opacity = 0.62 * k.spar; }
      const a = inne ? 0 : k.norrsken; if (a > 0.01 && !norr) norr = mkNorr(); UN.uT.value = (v.ms / 1000) % 5000; UN.uA.value = a; if (norr) norr.visible = a > 0.01;
    } };
}

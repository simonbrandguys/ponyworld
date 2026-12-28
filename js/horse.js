// Hästen: byggd av enkla former i kod, med kodade gångarter.
// Hela modellen ligger bakom buildHorse() så att den kan bytas mot en köpt modell senare.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from './util.js';
import { colorOf } from './data.js';

let G = null;
function geos() {
  if (G) return G;
  const cyl = (rt, rb, h, off, seg = 10) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, off, 0); return g; };
  G = {
    barrel: new THREE.CapsuleGeometry(0.31, 0.8, 6, 14), sphere: new THREE.SphereGeometry(1, 16, 12),
    neck: cyl(0.125, 0.225, 0.82, 0.41), head: cyl(0.075, 0.125, 0.52, 0.26),
    ear: new THREE.ConeGeometry(0.045, 0.15, 6), box: new THREE.BoxGeometry(1, 1, 1),
    upper: cyl(0.105, 0.062, 0.52, -0.26), lower: cyl(0.058, 0.05, 0.48, -0.24), wrap: cyl(0.064, 0.06, 0.3, -0.25),
    hoof: new THREE.CylinderGeometry(0.058, 0.072, 0.1, 10),
    tail1: cyl(0.07, 0.045, 0.35, 0.175, 8), tail2: cyl(0.095, 0.07, 0.4, 0.2, 8), tail3: cyl(0.07, 0.095, 0.42, 0.21, 8),
    pad: new THREE.CylinderGeometry(0.325, 0.325, 0.62, 20, 1, true, Math.PI - 1.7, 3.4),
    rug: new THREE.CylinderGeometry(0.375, 0.375, 1.5, 22, 1, true, Math.PI - 2.25, 4.5),
    girth: new THREE.TorusGeometry(0.335, 0.018, 6, 24), ring: new THREE.TorusGeometry(1, 0.1, 6, 18),
    rein: cyl(0.008, 0.008, 1, 0.5, 5),
  };
  return G;
}
const OFF = { 1: [0.25, 0.75, 0, 0.5], 2: [0, 0.5, 0.5, 0], 3: [0.2, 0.42, 0, 0.2] };
const ST = { 1: 0.62, 2: 0.45, 3: 0.36 }, AMP = { 1: 0.3, 2: 0.4, 3: 0.52 }, FLEX = { 1: 0.65, 2: 0.95, 3: 1.15 };
export const STRIDE = { 1: 1.9, 2: 2.8, 3: 4.4 };
function legAng(g, p, out, i) {
  const st = ST[g], a = AMP[g];
  if (p < st) { out[i] = lerp(-a, a, p / st); out[i + 1] = 0; return; }
  const u = (p - st) / (1 - st), s = u * u * (3 - 2 * u);
  out[i] = lerp(a, -a, s); out[i + 1] = FLEX[g] * Math.sin(Math.PI * u);
}
function gaitPose(g, ph, out) {
  out.fill(0);
  if (!g) return out;
  for (let i = 0; i < 4; i++) legAng(g, (ph + OFF[g][i]) % 1, out, i * 2);
  const t = ph * Math.PI * 2;
  if (g === 1) { out[8] = 0.012 * Math.sin(2 * t); out[10] = 0.05 * Math.sin(2 * t); }
  else if (g === 2) { out[8] = 0.035 * Math.sin(2 * t + 1); out[10] = 0.012 * Math.sin(2 * t); }
  else { out[8] = 0.06 * Math.sin(t + 2.2); out[9] = 0.055 * Math.sin(t + 0.6); out[10] = 0.09 * Math.sin(t + 3.4); }
  return out;
}

export function buildHorse() {
  const g = geos(), std = o => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.02, ...o });
  const M = { coat: std({}), mane: std({ roughness: 0.8 }), lower: std({}), white: std({ color: '#f4f1ea' }), hoof: std({ color: '#2a2320', roughness: 0.4 }),
    eye: std({ color: '#0d0b0a', roughness: 0.1 }), saddle: std({ roughness: 0.45 }), pad: std({ roughness: 0.9, side: THREE.DoubleSide }),
    bridle: std({ roughness: 0.5 }), wrap: std({ roughness: 0.9 }), metal: std({ color: '#c9ccd1', metalness: 0.8, roughness: 0.3 }) };
  // Pälsen målas på en liten bild, så att hästen kan få fläckar och mönster.
  const cvs = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let coatTex = null;
  if (cvs) { cvs.width = cvs.height = 128; coatTex = new THREE.CanvasTexture(cvs); coatTex.colorSpace = THREE.SRGBColorSpace; coatTex.wrapS = coatTex.wrapT = THREE.RepeatWrapping; M.coat.map = coatTex; }
  function paintCoat(l) {
    if (!cvs) return;
    const c = cvs.getContext('2d'), R = rng(7), base = colorOf('coat', l.coat);
    c.globalAlpha = 1; c.fillStyle = base; c.fillRect(0, 0, 128, 128);
    const blob = (x, y, rx, ry) => { for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { c.beginPath(); c.ellipse(x + ox, y + oy, rx, ry, R() * 3, 0, 7); c.fill(); } };
    if (l.pattern === 'skack') { c.fillStyle = l.coat === 'vit' ? '#5d3418' : '#f4f1ea'; for (let i = 0; i < 6; i++) blob(R() * 128, R() * 128, 14 + R() * 16, 10 + R() * 12); }
    else if (l.pattern === 'tigrerad') { c.fillStyle = l.coat === 'vit' || l.coat === 'skimmel' ? '#2a2320' : '#f4f1ea'; for (let i = 0; i < 70; i++) blob(R() * 128, R() * 128, 1.5 + R() * 3, 1.5 + R() * 3); }
    else if (l.pattern === 'apel') { c.globalAlpha = 0.3; c.fillStyle = '#ffffff'; for (let i = 0; i < 34; i++) blob(R() * 128, R() * 128, 6 + R() * 4, 6 + R() * 4); }
    coatTex.needsUpdate = true;
  }
  const add = (geo, mat, par, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; par.add(m); return m;
  };
  const grp = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const root = new THREE.Group(), tilt = grp(root), body = grp(tilt);
  const br = add(g.barrel, M.coat, body, 0, 1.32, -0.02, 1, 1, 1.1); br.rotation.x = Math.PI / 2;
  add(g.sphere, M.coat, body, 0, 1.3, 0.42, 0.313, 0.38, 0.323);
  add(g.sphere, M.coat, body, 0, 1.34, -0.48, 0.353, 0.39, 0.378);
  add(g.sphere, M.coat, body, 0, 1.58, 0.3, 0.1, 0.1, 0.21);
  const neck = grp(body, 0, 1.46, 0.56);
  add(g.neck, M.coat, neck, 0, 0, 0, 0.72, 1, 1);
  add(g.sphere, M.coat, neck, 0, 0.02, 0, 0.18, 0.24, 0.24);
  const maneG = grp(neck), maneBits = [];
  for (let i = 0; i < 8; i++) maneBits.push(add(g.box, M.mane, maneG));
  const head = grp(neck, 0, 0.8, 0);
  add(g.head, M.coat, head, 0, 0, 0, 0.78, 1, 1);
  add(g.sphere, M.coat, head, 0, 0.07, 0.03, 0.1, 0.13, 0.13);
  add(g.sphere, M.coat, head, 0, 0.52, 0, 0.07, 0.082, 0.082);
  const ears = [];
  for (const s of [-1, 1]) {
    add(g.sphere, M.eye, head, s * 0.088, 0.13, -0.035, 0.028);
    const e = add(g.ear, M.coat, head, s * 0.065, -0.04, -0.17); e.rotation.x = -1.87; ears.push(e);
  }
  add(g.box, M.mane, head, 0, 0.05, -0.13, 0.07, 0.15, 0.05);
  const star = add(g.sphere, M.white, head, 0, 0.11, -0.112, 0.035, 0.045, 0.012);
  const blaze = add(g.box, M.white, head, 0, 0.27, -0.097, 0.05, 0.42, 0.012); blaze.rotation.x = 0.096;
  const tail = grp(body, 0, 1.5, -0.83), t1 = add(g.tail1, M.mane, tail), tj2 = grp(tail, 0, 0.35, 0), tj3 = grp(tj2, 0, 0.4, 0);
  add(g.tail2, M.mane, tj2); add(g.tail3, M.mane, tj3); add(g.sphere, M.mane, tj3, 0, 0.42, 0, 0.07, 0.1, 0.07);
  const legs = [];
  for (const [sx, y, z, hind] of [[1, 1.1, 0.4, 0], [-1, 1.1, 0.4, 0], [1, 1.09, -0.5, 1], [-1, 1.09, -0.5, 1]]) {
    const up = grp(body, sx * (hind ? 0.19 : 0.17), y, z);
    add(g.upper, M.coat, up, 0, 0, 0, hind ? 1.15 : 1, 1, hind ? 1.5 : 1.1);
    const lo = grp(up, 0, -0.52, 0);
    add(g.lower, M.lower, lo); add(g.sphere, M.lower, lo, 0, -0.47, 0, 0.055);
    add(g.sphere, M.coat, lo, 0, 0, 0, 0.062);
    add(g.hoof, M.hoof, lo, 0, -0.53, 0.012);
    const wrap = add(g.wrap, M.wrap, lo);
    legs.push({ up, lo, hind, wrap });
  }
  // Utrustning
  const tack = grp(body);
  const pad = add(g.pad, M.pad, tack, 0, 1.32, -0.02, 1.03, 1, 1.13); pad.rotation.x = Math.PI / 2;
  add(g.sphere, M.saddle, tack, 0, 1.685, -0.05, 0.2, 0.06, 0.26);
  add(g.sphere, M.saddle, tack, 0, 1.735, -0.27, 0.17, 0.07, 0.06);
  add(g.sphere, M.saddle, tack, 0, 1.725, 0.17, 0.1, 0.07, 0.06);
  add(g.girth, M.saddle, tack, 0, 1.32, 0.2, 1, 1.1, 1);
  for (const s of [-1, 1]) {
    const fl = add(g.box, M.saddle, tack, s * 0.318, 1.44, 0.04, 0.025, 0.4, 0.3); fl.rotation.z = -s * 0.12;
    add(g.box, M.saddle, tack, s * 0.345, 1.22, 0.08, 0.015, 0.42, 0.03);
    const ir = add(g.ring, M.metal, tack, s * 0.345, 0.98, 0.08, 0.05); ir.rotation.y = Math.PI / 2;
  }
  const bridle = grp(head);
  const nb = add(g.ring, M.bridle, bridle, 0, 0.36, 0, 0.074, 0.094, 0.094); nb.rotation.x = Math.PI / 2;
  const hp = add(g.ring, M.bridle, bridle, 0, 0.03, 0.01, 0.105, 0.135, 0.135); hp.rotation.x = Math.PI / 2;
  add(g.box, M.bridle, bridle, 0, 0.06, -0.125, 0.2, 0.022, 0.012);
  for (const s of [-1, 1]) add(g.box, M.bridle, bridle, s * 0.086, 0.2, 0.02, 0.012, 0.34, 0.022);
  const reins = [add(g.rein, M.bridle, body), add(g.rein, M.bridle, body)];
  reins.forEach(r => (r.castShadow = false));
  const seat = grp(body, 0, 1.75, -0.05);
  M.rug = std({ roughness: 0.95, side: THREE.DoubleSide });
  const rug = add(g.rug, M.rug, body, 0, 1.33, -0.05, 1.02, 1, 1.12); rug.rotation.x = Math.PI / 2;

  const S = { ph: 0, gFrom: 0, gTo: 0, blend: 1, neckX: 0.82, headX: 1.05, t: Math.random() * 10, prev: [0, 0, 0, 0], dirt: 0 };
  const A = new Float32Array(11), B = new Float32Array(11), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), coatBase = new THREE.Color(), mud = new THREE.Color('#5a4630'), mudTint = new THREE.Color('#a08a6c');
  const api = { root, body, seat, head, onHoof: null, state: S,
    setLook(l, withTack = true, riderHands = true) {
      coatBase.set(colorOf('coat', l.coat)); paintCoat(l); M.coat.color.set(coatTex ? '#ffffff' : coatBase);
      M.mane.color.set(colorOf('mane', l.mane));
      if (l.legs === 'strumpor') M.lower.color.set('#f4f1ea'); else if (l.legs === 'morka') M.lower.color.set('#1b1715'); else M.lower.color.copy(coatBase);
      star.visible = l.blaze === 'stjarn'; blaze.visible = l.blaze === 'blas';
      const braid = l.maneStyle === 'flatad', deep = l.maneStyle === 'lang' ? 0.19 : braid ? 0.075 : 0.08;
      maneBits.forEach((m, i) => { const y = 0.05 + i * 0.1, r = 0.225 - (0.1 * y) / 0.82; m.scale.set(braid ? 0.075 : 0.05, braid ? 0.07 : 0.13, deep); m.position.set(0, y, -(r + deep / 2 - 0.03)); });
      // Täcket ligger på när ryttaren har suttit av. Då göms sadeln under det.
      rug.visible = withTack && !riderHands && l.rug && l.rug !== 'inget';
      if (rug.visible) M.rug.color.set(colorOf('rug', l.rug));
      tail.scale.setScalar(l.maneStyle === 'lang' ? 1 : 0.86);
      tack.visible = withTack && !rug.visible; bridle.visible = withTack; reins.forEach(r => (r.visible = withTack && riderHands));
      M.saddle.color.set(colorOf('saddle', l.saddle)); M.pad.color.set(colorOf('pad', l.pad)); M.bridle.color.set(colorOf('bridle', l.bridle));
      const w = l.wraps;
      legs.forEach(lg => (lg.wrap.visible = withTack && w !== 'inga'));
      if (w === 'match') M.wrap.color.set(colorOf('pad', l.pad)); else if (w !== 'inga') M.wrap.color.set(colorOf('wraps', w));
      api.setDirt(S.dirt);
    },
    setDirt(d) { S.dirt = d; if (coatTex) M.coat.color.set('#ffffff').lerp(mudTint, clamp(d, 0, 1) * 0.55); else M.coat.color.copy(coatBase).lerp(mud, clamp(d, 0, 1) * 0.4); },
    // st: { speed, steer, jump (0..1 eller -1), mode: 'ride' | 'idle' | 'graze', react: {kind, t} | null, slope, mounted }
    update(dt, st) {
      S.t += dt;
      const sp = Math.abs(st.speed), g = sp < 0.15 ? 0 : sp < 2.9 ? 1 : sp < 6.3 ? 2 : 3;
      if (g !== S.gTo) { S.gFrom = S.gTo; S.gTo = g; S.blend = 0; }
      S.blend = Math.min(1, S.blend + dt / 0.35);
      const cur = S.gTo || S.gFrom || 1;
      S.ph = (S.ph + (sp / STRIDE[cur]) * dt) % 1;
      gaitPose(S.gFrom, S.ph, A); gaitPose(S.gTo, S.ph, B);
      const w = S.blend * S.blend * (3 - 2 * S.blend);
      for (let i = 0; i < 11; i++) B[i] = lerp(A[i], B[i], w);
      if (S.gTo && api.onHoof) for (let i = 0; i < 4; i++) { const p = (S.ph + OFF[S.gTo][i]) % 1; if (p < S.prev[i] && st.jump < 0) api.onHoof(i, S.gTo); S.prev[i] = p; }
      const jt = st.jump, ft = jt >= 0 ? smooth(0, 0.22, jt) * smooth(0.78, 0.5, jt) : 0, ht = jt >= 0 ? smooth(0.28, 0.5, jt) * smooth(1, 0.8, jt) : 0;
      const reach = jt >= 0 ? smooth(0.6, 0.9, jt) : 0, jm = jt >= 0 ? 1 : 0;
      legs.forEach((lg, i) => {
        let u = B[i * 2], f = B[i * 2 + 1];
        if (jm) { u *= 0.15; f *= 0.15; }
        if (!lg.hind) { lg.up.rotation.x = u - f * 0.35 - ft * 1.0 - reach * 0.45; lg.lo.rotation.x = f + ft * 1.7; }
        else { lg.up.rotation.x = 0.3 + u * 0.9 + f * 0.15 + ht * 0.5 - (jm ? smooth(0, 0.2, jt) * smooth(0.45, 0.25, jt) * 0.5 : 0); lg.lo.rotation.x = -0.3 - f * 0.75 - ht * 1.2; }
      });
      const pitchJ = jm ? -0.42 * Math.cos(Math.PI * jt) * Math.pow(Math.sin(Math.PI * jt), 0.4) : 0;
      body.position.y = B[8]; body.rotation.x = B[9] + pitchJ;
      tilt.rotation.x = lerp(tilt.rotation.x, clamp(-(st.slope || 0), -0.35, 0.35), Math.min(1, dt * 6));
      tilt.rotation.z = lerp(tilt.rotation.z, clamp((st.steer || 0) * sp * 0.014, -0.16, 0.16), Math.min(1, dt * 5));
      // Hals och huvud
      let nx = 0.82 + B[10] + Math.sin(S.t * 0.7) * 0.02 - (g === 3 ? 0.08 : 0) + jm * 0.25 * Math.sin(Math.PI * jt), hx = 1.05, tailSw = 0.12 + sp * 0.02;
      if (st.mode === 'graze') { nx = 2.2 + Math.sin(S.t * 3) * 0.03; hx = 0.45; }
      const r = st.react;
      if (r) {
        const e = Math.sin(Math.PI * clamp(r.t, 0, 1));
        if (r.kind === 'pat') { nx -= e * (0.1 + 0.08 * Math.sin(S.t * 7)); hx += e * 0.15; }
        else if (r.kind === 'feed') { nx += e * 0.5; hx -= e * 0.2 + (r.t > 0.3 ? e * 0.09 * Math.sin(S.t * 13) : 0); }
        else if (r.kind === 'brush' || r.kind === 'hoof') { nx += e * 0.28; tailSw += e * 0.35; }
        else if (r.kind === 'hay') { nx += e * 0.62; hx -= e * 0.1 + e * 0.07 * Math.sin(S.t * 12); }
        else if (r.kind === 'wash') { nx += e * 0.15 + Math.sin(S.t * 5) * 0.05 * e; tailSw += e * 0.5; }
      }
      const k = Math.min(1, dt * (st.mode === 'graze' ? 1.5 : 7));
      S.neckX = lerp(S.neckX, nx, k); S.headX = lerp(S.headX, hx, k);
      neck.rotation.x = S.neckX; neck.rotation.z = lerp(neck.rotation.z, -(st.steer || 0) * 0.22, Math.min(1, dt * 5));
      head.rotation.x = S.headX;
      const fl = Math.max(0, Math.sin(S.t * 1.3 + 2) - 0.92) * 6;
      ears[0].rotation.z = fl; ears[1].rotation.z = -Math.max(0, Math.sin(S.t * 0.9) - 0.94) * 7;
      tail.rotation.x = -2.9 + Math.min(0.32, sp * 0.03); tail.rotation.z = Math.sin(S.t * 2.1) * tailSw;
      tj2.rotation.z = Math.sin(S.t * 2.1 - 0.8) * tailSw; tj3.rotation.z = Math.sin(S.t * 2.1 - 1.6) * tailSw * 1.2;
      tj2.rotation.x = -0.12 - Math.min(0.3, sp * 0.03); tj3.rotation.x = -0.1;
      if (reins[0].visible) {
        body.updateMatrixWorld(true);
        reins.forEach((rn, i) => {
          const s = i ? -1 : 1;
          v1.set(s * 0.07, 0.4, 0.04); head.localToWorld(v1); body.worldToLocal(v1);
          v2.set(s * 0.1, 1.86, 0.22);
          rn.position.copy(v1); rn.scale.set(1, v1.distanceTo(v2), 1);
          rn.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, v2.clone().sub(v1).normalize());
        });
      }
    } };
  return api;
}

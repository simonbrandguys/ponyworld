// Ryttaren: byggd av enkla former, med poser för ridning, gång och skötsel.
import * as THREE from 'three';
import { lerp, clamp } from './util.js';
import { colorOf } from './data.js';

let G = null;
function geos() {
  if (G) return G;
  const cyl = (rt, rb, h, seg = 8) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(0, -h / 2, 0); return g; };
  G = { torso: new THREE.CapsuleGeometry(0.15, 0.2, 4, 10), sphere: new THREE.SphereGeometry(1, 14, 10), box: new THREE.BoxGeometry(1, 1, 1),
    helmet: new THREE.SphereGeometry(0.122, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    uarm: cyl(0.046, 0.04, 0.28), larm: cyl(0.04, 0.034, 0.26), thigh: cyl(0.078, 0.06, 0.42), shin: cyl(0.056, 0.046, 0.4), tail: cyl(0.035, 0.02, 0.26) };
  return G;
}
export const HIP = 0.9; // höfternas höjd över marken när ryttaren står

export function buildRider() {
  const g = geos(), mat = o => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const M = { skin: mat({}), top: mat({}), pants: mat({}), boots: mat({ roughness: 0.4 }), helmet: mat({ roughness: 0.35 }), hair: mat({ roughness: 0.9 }), glove: mat({ color: '#2a2422' }) };
  const add = (geo, m, par, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; par.add(o); return o; };
  const grp = (par, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const root = new THREE.Group(), torso = grp(root);
  add(g.box, M.pants, root, 0, 0, 0, 0.3, 0.16, 0.2);
  add(g.torso, M.top, torso, 0, 0.27, 0, 1.12, 1, 0.9);
  add(g.sphere, M.skin, torso, 0, 0.52, 0, 0.05, 0.06, 0.05);
  const headG = grp(torso, 0, 0.63, 0);
  add(g.sphere, M.skin, headG, 0, 0, 0, 0.105);
  add(g.sphere, M.hair, headG, 0, -0.015, -0.02, 0.108, 0.1, 0.108);
  add(g.helmet, M.helmet, headG, 0, 0.012, 0);
  add(g.box, M.helmet, headG, 0, 0.03, 0.115, 0.17, 0.014, 0.08);
  const pony = add(g.tail, M.hair, headG, 0, -0.05, -0.1); pony.rotation.x = -0.5;
  const braid = add(g.tail, M.hair, headG, 0, -0.06, -0.09, 0.8, 1.7, 0.8); braid.rotation.x = -0.2;
  const arms = [], legs = [];
  let items = null;
  for (const s of [1, -1]) {
    const ua = grp(torso, s * 0.2, 0.44, 0); add(g.uarm, M.top, ua);
    const la = grp(ua, 0, -0.28, 0); add(g.larm, M.top, la); add(g.sphere, M.glove, la, 0, -0.28, 0, 0.042);
    arms.push({ ua, la, s });
    if (s === 1) {
      // Det ryttaren håller i handen: en morot eller en borste.
      const hand = grp(la, 0, -0.3, 0.02);
      const car = new THREE.Group(); car.rotation.x = -1.2; hand.add(car);
      const cc = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.24, 8), mat({ color: '#f0812a' })); cc.rotation.x = Math.PI; cc.position.y = 0.12; car.add(cc);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 6), mat({ color: '#4f9a3a' })); top.position.y = -0.04; car.add(top);
      const br = new THREE.Group(); hand.add(br);
      const bb = new THREE.Mesh(g.box, mat({ color: '#8a5a30' })); bb.scale.set(0.09, 0.035, 0.17); br.add(bb);
      const bs = new THREE.Mesh(g.box, mat({ color: '#f1e3b8' })); bs.scale.set(0.085, 0.05, 0.16); bs.position.y = -0.04; br.add(bs);
      const st = new THREE.Mesh(g.box, mat({ color: '#c93a2e' })); st.scale.set(0.1, 0.012, 0.05); st.position.y = 0.025; br.add(st);
      car.visible = br.visible = false; items = { car, br };
    }
    const th = grp(root, s * 0.09, -0.04, 0); add(g.thigh, M.pants, th);
    const sh = grp(th, 0, -0.42, 0); add(g.shin, M.boots, sh); add(g.box, M.boots, sh, 0, -0.42, 0.05, 0.09, 0.075, 0.22);
    legs.push({ th, sh, s });
  }
  let ph = 0;
  const set = (o, x, y, z, k) => { o.rotation.x = lerp(o.rotation.x, x, k); o.rotation.y = lerp(o.rotation.y, y, k); o.rotation.z = lerp(o.rotation.z, z, k); };
  return { root,
    setLook(l) {
      M.skin.color.set(colorOf('skin', l.skin)); M.top.color.set(colorOf('top', l.top)); M.pants.color.set(colorOf('pants', l.pants));
      M.boots.color.set(colorOf('boots', l.boots)); M.helmet.color.set(colorOf('helmet', l.helmet)); M.hair.color.set(colorOf('hair', l.hair));
      pony.visible = l.hairStyle === 'svans'; braid.visible = l.hairStyle === 'flata';
    },
    // st: { mounted, speed, gait (0-3), stride (0..1), action: {kind, t} | null, wave (0..1 eller -1), jump }
    update(dt, st) {
      const k = Math.min(1, dt * 12), T = performance.now() / 1000;
      let waveArm = st.wave >= 0 ? Math.sin(Math.PI * clamp(st.wave, 0, 1)) : 0;
      if (st.mounted) {
        const post = st.gait === 2 ? Math.max(0, Math.sin(st.stride * Math.PI * 4)) * 0.055 : 0, jm = st.jump >= 0 ? Math.sin(Math.PI * st.jump) : 0;
        root.position.y = lerp(root.position.y, post + jm * 0.08, k);
        set(torso, 0.06 + st.gait * 0.045 + jm * 0.45, 0, 0, k);
        for (const a of arms) { set(a.ua, -0.5 - jm * 0.4, 0, -a.s * 0.12, k); set(a.la, -1.0, 0, 0, k); }
        for (const l of legs) { set(l.th, -0.78 + jm * 0.15, 0, l.s * 0.62, k); set(l.sh, 1.05 + jm * 0.2, 0, -l.s * 0.5, k); }
      } else {
        const sp = st.speed || 0;
        ph += dt * (3 + sp * 2.4);
        const sw = clamp(sp / 1.6, 0, 1.4) * 0.5, s1 = Math.sin(ph), a = st.action, e = a ? Math.sin(Math.PI * clamp(a.t, 0, 1)) : 0;
        root.position.y = lerp(root.position.y, Math.abs(Math.cos(ph)) * 0.03 * Math.min(1, sp), k);
        set(torso, 0.03 + sp * 0.03 + (a && a.kind === 'feed' ? e * 0.25 : a && a.kind === 'hoof' ? Math.min(1, e * 2) * 0.95 : 0), 0, 0, k);
        legs.forEach((l, i) => { const d = i ? -1 : 1; set(l.th, -s1 * d * sw, 0, 0, k); set(l.sh, Math.max(0, -Math.cos(ph) * d) * sw * 1.5, 0, 0, k); });
        arms.forEach((ar, i) => {
          const d = i ? -1 : 1;
          let ux = s1 * d * sw * 0.9, lx = -0.15 - sw * 0.5, uz = -ar.s * 0.08;
          if (i === 0 && a) {
            const hold = Math.min(1, e * 2.2);
            if (a.kind === 'pat') { ux = (-1.5 + Math.sin(T * 4.5) * 0.22) * hold; lx = (-0.35 + Math.sin(T * 4.5 + 1) * 0.2) * hold; }
            else if (a.kind === 'feed') { ux = -1.3 * hold; lx = -0.2 * hold; }
            else if (a.kind === 'hoof') { ux = (-0.5 + Math.sin(T * 9) * 0.15) * hold; lx = -0.3 * hold; }
            else if (a.kind === 'wash') { ux = (-1.2 + Math.sin(T * 2.5) * 0.3) * hold; lx = -0.3 * hold; }
            else if (a.kind === 'brush') { ux = (-1.15 + Math.sin(T * 7) * 0.32) * hold; lx = (-0.45 + Math.cos(T * 7) * 0.3) * hold; uz = -ar.s * 0.08 + Math.sin(T * 3.5) * 0.25 * hold; }
          }
          set(ar.ua, ux, 0, uz, k); set(ar.la, lx, 0, 0, k);
        });
      }
      if (items) {
        const a = !st.mounted && st.action;
        items.car.visible = !!a && a.kind === 'feed' && a.t < 0.78;
        if (items.car.visible) items.car.scale.set(1, Math.max(0.25, 1 - Math.floor(Math.max(0, a.t - 0.3) * 8) * 0.25), 1);
        items.br.visible = !!a && a.kind === 'brush' && a.t > 0.08 && a.t < 0.95;
      }
      if (waveArm > 0.01) { const a = arms[0]; a.ua.rotation.x = lerp(a.ua.rotation.x, -2.7, waveArm); a.ua.rotation.z = -0.3 * waveArm; a.la.rotation.x = -0.4 + Math.sin(T * 11) * 0.5 * waveArm; }
    } };
}

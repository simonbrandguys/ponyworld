// Fåglar: småflockar som går på marken och lyfter när man kommer nära, och rovfåglar som kretsar högt upp.
import * as THREE from 'three';
import { rng, clamp } from './util.js?v=1798715624';
import { heightAt, surfaceAt, CORE as LIMIT } from './world.js?v=1798715624';

const KINDS = [
  { body: '#7a5a3c', wing: '#5a4028', s: 1 },     // sparv
  { body: '#1c1c20', wing: '#f1f1ee', s: 1.5 },   // skata
  { body: '#e9e7e1', wing: '#c9c7c2', s: 1.3 },   // duva
];
function makeBird(kind, big) {
  const g = new THREE.Group(), bm = new THREE.MeshLambertMaterial({ color: kind.body }), wm = new THREE.MeshLambertMaterial({ color: kind.wing, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), bm); body.scale.set(0.06, 0.06, 0.13); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), bm); head.position.set(0, 0.04, 0.12); g.add(head);
  const wings = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.03, 0.02, 0);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(big ? 0.5 : 0.26, 0.13), wm); w.rotation.x = -Math.PI / 2; w.position.x = s * (big ? 0.25 : 0.13);
    p.add(w); g.add(p); wings.push(p);
  }
  g.scale.setScalar(kind.s * (big ? 2.6 : 1));
  return { g, wings };
}
function spot(R, near, min, max) {
  for (let i = 0; i < 40; i++) {
    const a = R() * 6.28, d = min + R() * (max - min), x = (near ? near.x : 0) + Math.cos(a) * d, z = (near ? near.z : 0) + Math.sin(a) * d;
    if (Math.hypot(x, z) < LIMIT - 40 && surfaceAt(x, z) === 'grass') return { x, z };
  }
  return near || { x: 30, z: 30 };
}
export function buildBirds(scene, flocks = 9) {
  const R = rng(99), list = [], soar = [];
  for (let f = 0; f < flocks; f++) {
    const c = spot(R, null, 40, LIMIT - 120), kind = KINDS[f % 3], n = 3 + ((R() * 3) | 0), fl = { c, state: 'ground', t: 0, birds: [] };
    for (let i = 0; i < n; i++) {
      const b = makeBird(kind, false);
      Object.assign(b, { ox: (R() - 0.5) * 4, oz: (R() - 0.5) * 4, ph: R() * 6, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: R() * 6 });
      scene.add(b.g); fl.birds.push(b);
    }
    list.push(fl);
  }
  for (let i = 0; i < 4; i++) { const b = makeBird({ body: '#3a2f28', wing: '#4a3c30', s: 1 }, true); b.cx = (R() - 0.5) * 900; b.cz = (R() - 0.5) * 900; b.r = 50 + R() * 60; b.h = 70 + R() * 50; b.ph = R() * 6; scene.add(b.g); soar.push(b); }
  let T = 0;
  return { update(dt, px, pz, speed, onFlee) {
    T += dt;
    for (const b of soar) {
      const a = T * 0.12 + b.ph;
      b.g.position.set(b.cx + Math.cos(a) * b.r, heightAt(b.cx, b.cz) + b.h, b.cz + Math.sin(a) * b.r);
      b.g.rotation.set(0, -a, 0.25); b.wings[0].rotation.z = 0.08 + Math.sin(T * 0.8 + b.ph) * 0.06; b.wings[1].rotation.z = -b.wings[0].rotation.z;
    }
    for (const fl of list) {
      const d = Math.hypot(fl.c.x - px, fl.c.z - pz);
      // Fåglarna följer med ut i hela världen: en flock som har hamnat långt bort flyttas till fri mark en bit framför ryttaren, utom synhåll för något så litet.
      if (d > 260 && fl.state === 'ground') { fl.mv = (fl.mv || 0) - dt; if (fl.mv > 0) continue; fl.mv = 4 + Math.random() * 6; const a = Math.random() * 6.283, q = 110 + Math.random() * 90, x = px + Math.cos(a) * q, z = pz + Math.sin(a) * q; if (Math.hypot(x, z) < 2150 && x < 2600 && surfaceAt(x, z) === 'grass') { fl.c = { x, z }; fl.t = 0; } continue; }
      fl.t += dt;
      if (fl.state === 'ground' && d < 8 + speed * 0.7) {
        fl.state = 'fly'; fl.t = 0; onFlee && onFlee();
        const ax = (fl.c.x - px) / (d || 1), az = (fl.c.z - pz) / (d || 1);
        for (const b of fl.birds) { const sp = 7 + Math.random() * 3, j = (Math.random() - 0.5) * 1.2; b.vx = (ax * Math.cos(j) - az * Math.sin(j)) * sp; b.vz = (az * Math.cos(j) + ax * Math.sin(j)) * sp; b.vy = 3.5 + Math.random() * 2; }
        fl.next = null; for (let i = 0; i < 30 && !fl.next; i++) { const a = Math.random() * 6.28, q = 45 + Math.random() * 45, x = px + Math.cos(a) * q, z = pz + Math.sin(a) * q; if (surfaceAt(x, z) === 'grass') fl.next = { x, z }; } fl.next = fl.next || { x: fl.c.x + ax * 20, z: fl.c.z + az * 20 };
      } else if (fl.state === 'fly' && fl.t > 4) { fl.state = 'land'; fl.t = 0; fl.c = fl.next; }
      for (const b of fl.birds) {
        if (fl.state === 'ground') {
          const hop = Math.max(0, Math.sin(T * 5 + b.ph)) * 0.05, wx = fl.c.x + b.ox + Math.sin(T * 0.3 + b.ph) * 0.6, wz = fl.c.z + b.oz + Math.cos(T * 0.25 + b.ph) * 0.6;
          b.x = wx; b.z = wz; b.y = heightAt(wx, wz) + 0.07 + hop;
          b.g.rotation.set(Math.sin(T * 6 + b.ph) > 0.6 ? 0.6 : 0, b.yaw + Math.sin(T * 0.4 + b.ph), 0);
          b.wings[0].rotation.z = 1.3; b.wings[1].rotation.z = -1.3;
        } else {
          if (fl.state === 'land') {
            const tx = fl.c.x + b.ox, tz = fl.c.z + b.oz, ty = heightAt(tx, tz) + 0.07, k = Math.min(1, dt * 0.9);
            b.vx = (tx - b.x) * 0.8; b.vz = (tz - b.z) * 0.8; b.vy = (ty - b.y) * 0.8;
            if (Math.hypot(tx - b.x, tz - b.z) < 0.6 && Math.abs(ty - b.y) < 0.5) b.landed = true;
          } else b.vy = clamp(b.vy - dt * 0.6, 0.6, 6);
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          b.y = Math.max(b.y, heightAt(b.x, b.z) + 0.07);
          b.g.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
          const fp = Math.sin(T * 22 + b.ph) * 0.9; b.wings[0].rotation.z = fp; b.wings[1].rotation.z = -fp;
        }
        b.g.position.set(b.x, b.y, b.z);
      }
      if (fl.state === 'land' && (fl.t > 9 || fl.birds.every(b => b.landed))) { fl.state = 'ground'; fl.t = 0; fl.birds.forEach(b => (b.landed = false)); }
    }
  } };
}

// Vilda djur: rådjur och harar som springer undan, ankor på sjön och en räv som bara visar sig i skymningen.
export function buildAnimals(scene) {
  const R = rng(55), L = c => new THREE.MeshLambertMaterial({ color: c }), list = [], ducks = [];
  const mk = (kind) => {
    const g = new THREE.Group(), part = (geo, c, x, y, z, sx = 1, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, L(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
    const sph = new THREE.SphereGeometry(1, 10, 8), legs = [];
    const P = { deer: { c: '#a9774a', h: 0.85, len: 0.5, r: 0.2, leg: 0.75, sp: 11, d: 24 }, hare: { c: '#9a8468', h: 0.2, len: 0.16, r: 0.1, leg: 0.16, sp: 8.5, d: 10 }, fox: { c: '#c9632a', h: 0.34, len: 0.3, r: 0.12, leg: 0.3, sp: 9, d: 16 } }[kind];
    part(sph, P.c, 0, P.h, 0, P.r, P.r * 1.05, P.len);
    if (kind === 'deer') { const n = part(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 7), P.c, 0, 1.2, 0.42); n.rotation.x = 0.5; part(sph, P.c, 0, 1.45, 0.6, 0.08, 0.09, 0.15); part(sph, '#f4f1ea', 0, 0.95, -0.5, 0.07); for (const s of [-1, 1]) part(new THREE.ConeGeometry(0.04, 0.14, 5), P.c, s * 0.07, 1.58, 0.52); }
    else if (kind === 'hare') { part(sph, P.c, 0, 0.3, 0.16, 0.07); for (const s of [-1, 1]) part(sph, P.c, s * 0.03, 0.44, 0.13, 0.02, 0.09, 0.03); part(sph, '#f4f1ea', 0, 0.22, -0.17, 0.045); }
    else { part(sph, P.c, 0, 0.46, 0.32, 0.09, 0.09, 0.12); part(new THREE.ConeGeometry(0.04, 0.12, 5), '#2a2320', 0, 0.44, 0.47).rotation.x = Math.PI / 2; for (const s of [-1, 1]) part(new THREE.ConeGeometry(0.04, 0.1, 4), P.c, s * 0.06, 0.58, 0.28); const t = part(sph, P.c, 0, 0.36, -0.42, 0.07, 0.07, 0.2); part(sph, '#f4f1ea', 0, 0.36, -0.6, 0.05); }
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const lp = new THREE.Group(); lp.position.set(x * P.r * 0.6, P.h, z * P.len * 0.7); const lm = new THREE.Mesh(new THREE.CylinderGeometry(P.r * 0.22, P.r * 0.16, P.leg, 5), L(P.c)); lm.position.y = -P.leg / 2; lp.add(lm); g.add(lp); legs.push(lp); }
    scene.add(g);
    return { g, legs, P, kind, x: 0, z: 0, yaw: R() * 6, run: 0, ph: R() * 6 };
  };
  const place = (a, near, min, max) => { const s = spot(R, near, min, max); a.x = s.x; a.z = s.z; };
  for (let i = 0; i < 6; i++) { const a = mk('deer'); place(a, i % 2 ? list[list.length - 1] : null, i % 2 ? 3 : 150, i % 2 ? 8 : LIMIT - 120); list.push(a); }
  for (let i = 0; i < 6; i++) { const a = mk('hare'); place(a, null, 60, LIMIT - 150); list.push(a); }
  for (let i = 0; i < 2; i++) { const a = mk('fox'); place(a, null, 120, LIMIT - 200); list.push(a); }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), L(i % 2 ? '#7a5a3c' : '#e9e7e1')); b.scale.set(0.11, 0.09, 0.19); g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), L(i % 2 ? '#2f6a4a' : '#e9e7e1')); h.position.set(0, 0.13, 0.15); g.add(h);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 4), L('#e0a92b')); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.12, 0.24); g.add(bk);
    scene.add(g); ducks.push({ g, a: R() * 6, r: 18 + R() * 40, sp: 0.02 + R() * 0.03 });
  }
  let T = 0;
  return { update(dt, px, pz, speed, tod, lake) {
    T += dt;
    for (const d of ducks) { const a = d.a + T * d.sp; d.g.position.set(lake.x + Math.cos(a) * d.r, 0.02 + Math.sin(T * 2 + d.a) * 0.015, lake.z + Math.sin(a) * d.r); d.g.rotation.y = -a + Math.PI; }
    for (const a of list) {
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz);
      a.g.visible = a.kind !== 'fox' || tod > 0.8;
      if (d > 260 || !a.g.visible) continue;
      if (a.run <= 0 && d < a.P.d + speed) { a.run = 4 + Math.random() * 2; a.yaw = Math.atan2(dx, dz) + (Math.random() - 0.5); }
      if (a.run > 0) {
        a.run -= dt;
        const nx = a.x + Math.sin(a.yaw) * a.P.sp * dt, nz = a.z + Math.cos(a.yaw) * a.P.sp * dt, h = heightAt(nx, nz);
        if (h < 0.3 || Math.hypot(nx, nz) > LIMIT - 30 || nx > 1500) a.yaw += 1.4; else { a.x = nx; a.z = nz; }
        const sw = Math.sin(T * 16 + a.ph) * 0.9; a.legs[0].rotation.x = a.legs[1].rotation.x = sw; a.legs[2].rotation.x = a.legs[3].rotation.x = -sw;
        a.g.position.y = heightAt(a.x, a.z) + Math.abs(Math.sin(T * 16 + a.ph)) * a.P.h * 0.35;
      } else { for (const l of a.legs) l.rotation.x = 0; a.g.position.y = heightAt(a.x, a.z); a.yaw += Math.sin(T * 0.3 + a.ph) * dt * 0.2; }
      a.g.position.x = a.x; a.g.position.z = a.z; a.g.rotation.y = a.yaw;
    }
  } };
}

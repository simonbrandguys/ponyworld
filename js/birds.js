// Fåglar: småflockar som går på marken och lyfter när man kommer nära, och rovfåglar som kretsar högt upp.
import * as THREE from 'three';
import { rng, clamp } from './util.js';
import { heightAt, surfaceAt, LIMIT } from './world.js';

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
      if (d > 220 && fl.state === 'ground') continue;
      fl.t += dt;
      if (fl.state === 'ground' && d < 8 + speed * 0.7) {
        fl.state = 'fly'; fl.t = 0; onFlee && onFlee();
        const ax = (fl.c.x - px) / (d || 1), az = (fl.c.z - pz) / (d || 1);
        for (const b of fl.birds) { const sp = 7 + Math.random() * 3, j = (Math.random() - 0.5) * 1.2; b.vx = (ax * Math.cos(j) - az * Math.sin(j)) * sp; b.vz = (az * Math.cos(j) + ax * Math.sin(j)) * sp; b.vy = 3.5 + Math.random() * 2; }
        fl.next = spot(Math.random, { x: px, z: pz }, 45, 90);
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

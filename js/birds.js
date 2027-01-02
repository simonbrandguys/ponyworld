// Fåglar: småflockar som går på marken och lyfter när man kommer nära, och rovfåglar som kretsar högt upp.
import * as THREE from 'three';
import { rng, clamp } from './util.js';
import { heightAt, surfaceAt, CORE as LIMIT } from './world.js';
import { SHAPES, yieldTo } from './krock.js';
import { buildFlock } from './djur.js';
import { wildGeo, birdGeo, wingGeo, foldedWing, furMat, furry } from './pals.js';

const KINDS = [
  { id: 'sparv', rygg: '#7a5a3c', buk: '#cfc2ac', huvud: '#6b4a30', vinge: '#7d5a3a', spets: '#3d2c1e', nabb: '#3a3028', stjart: '#4a3626', s: 1 },
  { id: 'skata', rygg: '#16161a', buk: '#f1f1ee', huvud: '#131316', vinge: '#eceae4', spets: '#16233a', nabb: '#17171a', stjart: '#17303a', lang: 0.2, s: 1.5 },
  { id: 'duva', rygg: '#a9adb4', buk: '#b9bcc2', huvud: '#6e7f8c', vinge: '#b4b8bf', spets: '#4d5157', nabb: '#4a4442', stjart: '#5d626a', s: 1.35 },
];
const HOK = { id: 'hok', rygg: '#4a3626', buk: '#c9b18e', huvud: '#5a4230', vinge: '#5e4631', spets: '#241a13', nabb: '#d9a62e', stjart: '#6d5238', s: 1 };
const VM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
function makeBird(kind, big) {
  const g = new THREE.Group(), wings = []; g.add(new THREE.Mesh(birdGeo(kind.id, kind), VM));
  const fold = big ? null : new THREE.Mesh(foldedWing(kind.id, kind), VM); if (fold) g.add(fold);
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.03, 0.025, 0.01); p.add(new THREE.Mesh(wingGeo(kind.id, kind, s, big), VM)); g.add(p); wings.push(p); }
  g.scale.setScalar(kind.s * (big ? 2.6 : 1));
  return { g, wings, fold };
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
  for (let i = 0; i < 4; i++) { const b = makeBird(HOK, true); b.cx = (R() - 0.5) * 900; b.cz = (R() - 0.5) * 900; b.r = 50 + R() * 60; b.h = 70 + R() * 50; b.ph = R() * 6; scene.add(b.g); soar.push(b); }
  let T = 0;
  return { flocks: list, update(dt, px, pz, speed, onFlee) {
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
          b.fold.visible = true; b.wings[0].visible = b.wings[1].visible = false;
        } else {
          if (fl.state === 'land') {
            const tx = fl.c.x + b.ox, tz = fl.c.z + b.oz, ty = heightAt(tx, tz) + 0.07, k = Math.min(1, dt * 0.9);
            b.vx = (tx - b.x) * 0.8; b.vz = (tz - b.z) * 0.8; b.vy = (ty - b.y) * 0.8;
            if (Math.hypot(tx - b.x, tz - b.z) < 0.6 && Math.abs(ty - b.y) < 0.5) b.landed = true;
          } else b.vy = clamp(b.vy - dt * 0.6, 0.6, 6);
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          b.y = Math.max(b.y, heightAt(b.x, b.z) + 0.07);
          b.g.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
          b.fold.visible = false; b.wings[0].visible = b.wings[1].visible = true; const fp = Math.sin(T * 22 + b.ph) * 0.9; b.wings[0].rotation.z = fp; b.wings[1].rotation.z = -fp;
        }
        b.g.position.set(b.x, b.y, b.z);
      }
      if (fl.state === 'land' && (fl.t > 9 || fl.birds.every(b => b.landed))) { fl.state = 'ground'; fl.t = 0; fl.birds.forEach(b => (b.landed = false)); }
    }
  } };
}

// Vilda djur: rådjur och harar som springer undan, ankor på sjön och en räv som bara visar sig i skymningen.
export function buildAnimals(scene, lite, o = {}) {
  const R = rng(55), list = [], ducks = [], LAY = lite ? 4 : 9, FL = {}, flock = (k, id, n) => (FL[k] = buildFlock(scene, id, n, { enkel: lite, skugga: !lite, touch: o.touch })); flock('deer', 'radjur', 6); flock('fox', 'rav', 2);
  const mk = (kind, buck = false) => {
    if (FL[kind]) { const g = new THREE.Group(); scene.add(g); return { g, F: FL[kind], P: { deer: { h: 0.85, sp: 11, d: 24 }, fox: { h: 0.34, sp: 9, d: 16 } }[kind], kind, horn: buck, i: list.length, x: 0, z: 0, yaw: R() * 6, run: 0, ph: R(), fart: 0, ned: 0, vrid: 0, lyft: 0, mark: [0, 0, 0, 0], T: 0, ga: 0, vila: R() * 8 }; }
    const g = new THREE.Group(), G = wildGeo(kind, buck, LAY), legs = [], P = { hare: { h: 0.2, sp: 8.5, d: 10 } }[kind], part = (geo, par) => { const m = new THREE.Mesh(geo, furMat()); m.castShadow = !lite; par.add(m); };
    part(G.body, g); G.legs.forEach(([x, z, b], i) => { const lp = new THREE.Group(); lp.position.set(x, G.hip, z); part(b ? G.b : G.f, lp); g.add(lp); legs.push(lp); });
    scene.add(g);
    return { g, legs, P, kind, x: 0, z: 0, yaw: R() * 6, run: 0, ph: R() * 6 };
  };
  const place = (a, near, min, max) => { const s = spot(R, near, min, max); a.x = s.x; a.z = s.z; };
  for (let i = 0; i < 6; i++) { const a = mk('deer', i % 2 === 0); place(a, i % 2 ? list[list.length - 1] : null, i % 2 ? 3 : 150, i % 2 ? 8 : LIMIT - 120); list.push(a); }
  for (let i = 0; i < 6; i++) { const a = mk('hare'); place(a, null, 60, LIMIT - 150); list.push(a); }
  for (let i = 0; i < 2; i++) { const a = mk('fox'); place(a, null, 120, LIMIT - 200); list.push(a); }
  for (let i = 0; i < 6; i++) {
    const c = i % 2 ? { rygg: '#8d8a84', buk: '#cfccc4', huvud: '#1f5a3c', brost: '#5a3a28', vinge: '#9a958c', spets: '#3d3a38', nabb: '#d9b22e', stjart: '#26221f' } : { rygg: '#8a6a48', buk: '#b89a72', huvud: '#7a5c3e', vinge: '#7d5f40', spets: '#40301f', nabb: '#c8832e', stjart: '#6b5038' }, id = 'and' + i % 2;
    const g = new THREE.Group(); g.add(new THREE.Mesh(birdGeo(id, c, true), VM), new THREE.Mesh(foldedWing(id, c, true), VM)); g.scale.setScalar(1.35);
    scene.add(g); ducks.push({ g, a: R() * 6, r: 18 + R() * 40, sp: 0.02 + R() * 0.03 });
  }
  let T = 0;
  // De formade djuren: betar, går några steg, lyssnar när någon närmar sig och springer undan. Varje fot ställs på marken.
  const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), ETT = new THREE.Vector3(1, 1, 1);
  function rora(a, dt, d, px, pz) {
    a.T = T; const vill = a.run > 0 ? a.P.sp : a.ga > 0 ? (a.kind === 'fox' ? 0.9 : 1.0) : 0; a.fart += clamp(vill - a.fart, -14 * dt, 16 * dt); if (Math.abs(a.fart) < 0.01) a.fart = 0;
    const vaksam = d < a.P.d * 1.9 + 6; if (a.run <= 0) { if (a.ga > 0) { a.ga -= dt; a.yaw += a.sv * dt; } else if ((a.vila -= dt) < 0) { a.vila = 5 + Math.random() * 9; if (!vaksam) { a.ga = 2 + Math.random() * 3; a.sv = (Math.random() - 0.5) * 0.7; } } }
    if (a.fart > 0) { const nx = a.x + Math.sin(a.yaw) * a.fart * dt, nz = a.z + Math.cos(a.yaw) * a.fart * dt; if (heightAt(nx, nz) < 0.3 || Math.hypot(nx, nz) > LIMIT - 30 || nx > 1500) { a.yaw += a.run > 0 ? 1.4 : 0.5; a.ga = Math.min(a.ga, 1); } else { a.x = nx; a.z = nz; } }
    const bet = a.run <= 0 && a.ga <= 0 && !vaksam && Math.sin(T * 0.21 + a.i * 2.3) > (a.kind === 'fox' ? 0.5 : -0.35) ? 1 : 0; a.ned += (bet - a.ned) * Math.min(1, dt * 1.8);
    let mot = vaksam && a.run <= 0 ? Math.atan2(px - a.x, pz - a.z) - a.yaw : Math.sin(T * 0.31 + a.i * 1.9) * 0.7 * (a.run > 0 ? 0 : 1); mot = Math.atan2(Math.sin(mot), Math.cos(mot)); a.vrid += (clamp(mot, -1.25, 1.25) - a.vrid) * Math.min(1, dt * 3); a.lyft += ((vaksam ? 1 : 0) - a.lyft) * Math.min(1, dt * 4);
    a.F.steg(a, dt);
  }
  function rita(a, d) { const M = a.F.M; if (!M) { a.F.ladda(); a.g.position.y = heightAt(a.x, a.z); return; } const s = Math.sin(a.yaw), c = Math.cos(a.yaw), J = M.J, h = (x, z) => heightAt(a.x + c * x + s * z, a.z - s * x + c * z), zf = J.fram[4][1], zb = J.bak[4][1], bx = J.piv[J.ben[0]][0]; let lut = 0, y;
    if (d < 40) { const H = [h(bx, zf), h(-bx, zf), h(bx, zb), h(-bx, zb)], f = (H[0] + H[1]) / 2, b = (H[2] + H[3]) / 2; lut = Math.atan2(f - b, zf - zb); y = f - zf * (f - b) / (zf - zb); for (let i = 0; i < 4; i++) a.mark[i] = clamp((H[i] - (i < 2 ? f : b)) * Math.cos(lut), -0.12 * M.hojd, 0.12 * M.hojd); }
    else { const f = h(0, zf), b = h(0, zb); lut = Math.atan2(f - b, zf - zb); y = f - zf * (f - b) / (zf - zb); a.mark.fill(0); }
    a.g.position.set(a.x, y, a.z); _e.set(-lut, a.yaw, 0); _m.compose(a.g.position, _q.setFromEuler(_e), ETT); a.F.add(_m, a, d); }
  return { list, ducks, FL, update(dt, px, pz, speed, tod, lake) {
    T += dt;
    for (const d of ducks) { const a = d.a + T * d.sp, x = lake.x + Math.cos(a) * d.r, z = lake.z + Math.sin(a) * d.r, ex = x - px, ez = z - pz, e = Math.hypot(ex, ez) || 1, w = Math.max(0, 3 - e), k = Math.min(1, dt * 5); d.ox = (d.ox || 0) + (ex / e * w - (d.ox || 0)) * k; d.oz = (d.oz || 0) + (ez / e * w - (d.oz || 0)) * k;   // ankorna simmar undan för den som kommer simmande
      d.g.position.set(x + d.ox, 0.05 + Math.sin(T * 2 + d.a) * 0.015, z + d.oz); d.g.rotation.y = -a + Math.PI; }
    for (const a of list) {
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz);
      a.g.visible = a.kind !== 'fox' || tod > 0.8 || tod < 0.12;   // samma tider som ravUte i upptack.js
      if (d > (a.F ? 220 : 260) || !a.g.visible) continue;
      if (a.run <= 0 && d < a.P.d + speed) { a.run = 4 + Math.random() * 2; a.yaw = Math.atan2(dx, dz) + (Math.random() - 0.5); }
      if (a.F) { if (a.run > 0) a.run -= dt; rora(a, dt, d, px, pz); if (d < 8) { const p = { x: a.x, z: a.z }; if (yieldTo(p, a, a.yaw, a.kind === 'deer' ? SHAPES.radjur : SHAPES.liten, dt + 0.05, a)) { a.x = p.x; a.z = p.z; } } rita(a, d); continue; }
      if (a.run > 0) {
        a.run -= dt;
        const nx = a.x + Math.sin(a.yaw) * a.P.sp * dt, nz = a.z + Math.cos(a.yaw) * a.P.sp * dt, h = heightAt(nx, nz);
        if (h < 0.3 || Math.hypot(nx, nz) > LIMIT - 30 || nx > 1500) a.yaw += 1.4; else { a.x = nx; a.z = nz; }
        const sw = Math.sin(T * 16 + a.ph) * 0.9; a.legs[0].rotation.x = a.legs[1].rotation.x = sw; a.legs[2].rotation.x = a.legs[3].rotation.x = -sw;
        a.g.position.y = heightAt(a.x, a.z) + Math.abs(Math.sin(T * 16 + a.ph)) * a.P.h * 0.35;
      } else { for (const l of a.legs) l.rotation.x = 0; a.g.position.y = heightAt(a.x, a.z); a.yaw += Math.sin(T * 0.3 + a.ph) * dt * 0.2; }
      if (d < 8) { const p = { x: a.x, z: a.z }; if (yieldTo(p, a, a.yaw, a.kind === 'deer' ? SHAPES.radjur : SHAPES.liten, dt + 0.05, a)) { a.x = p.x; a.z = p.z; } }
      a.g.position.x = a.x; a.g.position.z = a.z; a.g.rotation.y = a.yaw;
    }
    for (const k in FL) FL[k].klar();
  } };
}

// Inredningen i stugorna. Rummen byggs en gång och ligger långt utanför kartan.
import * as THREE from 'three';
import { ROOMS, CABINS } from './world.js?v=1798884292';

const L = c => new THREE.MeshLambertMaterial({ color: c });
const GLOW = c => new THREE.MeshBasicMaterial({ color: c });

export function buildInteriors(scene) {
  const fires = [];
  const light = new THREE.PointLight('#ffcf8f', 0, 30, 1.6), lamp2 = new THREE.PointLight('#ffd9a0', 0, 19, 1.4);
  scene.add(light, lamp2);
  for (const r of ROOMS) {
    const g = new THREE.Group(), H = 2.9;
    g.position.set(r.ox, 0, r.oz);
    const box = (w, h, d, m, x, y, z, par = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; };
    const cyl = (rt, rb, h, m, x, y, z, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const plane = (w, h, c, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), L(c)); o.position.set(x, y, z); g.add(o); return o; };
    {
      // Stugans skal syns bara inifrån, så kameran kan stå utanför väggen och ändå se in.
      const shell = new THREE.Mesh(new THREE.BoxGeometry(r.hw * 2, H, r.hd * 2), new THREE.MeshLambertMaterial({ color: '#d8b98c', side: THREE.BackSide }));
      shell.position.y = H / 2; shell.receiveShadow = true; g.add(shell);
      box(r.hw * 2, 0.1, r.hd * 2, '#9a7350', 0, 0.0, 0).castShadow = false;
      for (let x = -r.hw + 1; x < r.hw; x += 1) box(0.03, 0.02, r.hd * 2, '#6f5338', x, 0.055, 0).castShadow = false;
      for (let x = -r.hw + 2; x < r.hw; x += 2.4) box(0.22, 0.26, r.hd * 2, '#6b4a2e', x, H - 0.16, 0);
      box(r.hw * 2, 0.9, 0.06, '#a9804f', 0, 0.45, r.hd - 0.04); box(0.06, 0.9, r.hd * 2, '#a9804f', -r.hw + 0.04, 0.45, 0); box(0.06, 0.9, r.hd * 2, '#a9804f', r.hw - 0.04, 0.45, 0);
      plane(1.0, 2.0, '#3a2a1c', 0, 1.0, -r.hd + 0.03); plane(1.3, 0.16, '#f3efe6', 0, 2.1, -r.hd + 0.04);
      box(1.4, 0.03, 1.1, '#7a8f5a', 0, 0.065, -r.hd + 0.9).castShadow = false;
    }
    {
      const c = CABINS.find(k => k.id === r.id), quilt = c.col;
      // Öppen spis med eld
      box(2.2, 2.9, 0.6, '#8f8f8a', -0.3, 1.45, 2.72); box(1.2, 1.0, 0.3, '#2a2320', -0.3, 0.6, 2.5); box(2.4, 0.12, 0.8, '#6b4a2e', -0.3, 1.5, 2.65);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 7), GLOW('#ff9a3c')); fire.position.set(-0.3, 0.5, 2.38); g.add(fire); fires.push(fire);
      const fire2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 6), GLOW('#ffe08a')); fire2.position.set(-0.22, 0.42, 2.34); g.add(fire2); fires.push(fire2);
      for (const dx of [-0.2, 0.15]) { const lg = cyl(0.07, 0.07, 0.7, '#4a3524', -0.3 + dx, 0.2, 2.4 - Math.abs(dx)); lg.rotation.z = Math.PI / 2; lg.rotation.y = dx * 3; }
      cyl(0.1, 0.12, 0.2, '#3b3a3d', 0.5, 1.66, 2.6); box(0.3, 0.4, 0.04, quilt, -0.9, 1.8, 2.45);
      // Säng med täcke och kudde
      box(2.0, 0.4, 1.9, '#7a5634', 2.4, 0.3, 1.8); box(2.0, 0.22, 1.9, '#f1ede2', 2.4, 0.6, 1.8); box(1.3, 0.1, 1.94, quilt, 2.75, 0.74, 1.8); box(0.5, 0.14, 1.0, '#ffffff', 1.75, 0.76, 1.8); box(0.12, 1.1, 1.9, '#6b4a2e', 1.38, 0.55, 1.8);
      // Bord, två stolar, matta, bokhylla, fönster och tavla
      cyl(0.62, 0.62, 0.07, '#a9804f', -2.1, 0.78, 0.4, 16); cyl(0.08, 0.12, 0.76, '#6b4a2e', -2.1, 0.38, 0.4);
      cyl(0.07, 0.05, 0.12, '#f1ede2', -2.25, 0.87, 0.3); cyl(0.1, 0.1, 0.04, quilt, -1.9, 0.83, 0.55);
      for (const [x, z] of [[-2.1, -0.75], [-0.95, 0.4]]) { box(0.45, 0.06, 0.45, '#8f6a42', x, 0.48, z); box(0.06, 0.48, 0.06, '#6b4a2e', x - 0.18, 0.24, z - 0.18); box(0.06, 0.48, 0.06, '#6b4a2e', x + 0.18, 0.24, z + 0.18); box(0.45, 0.5, 0.05, '#8f6a42', x, 0.76, z + (z < 0 ? -0.2 : 0)); }
      const rug = cyl(1.3, 1.3, 0.03, quilt, 0.1, 0.065, 0.2, 20); rug.castShadow = false; cyl(0.95, 0.95, 0.035, '#f1ede2', 0.1, 0.068, 0.2, 20).castShadow = false;
      box(0.35, 1.9, 1.3, '#7a5634', -3.4, 0.95, -1.7); for (const y of [0.5, 1.05, 1.6]) for (let k = 0; k < 5; k++) box(0.22, 0.34, 0.16, ['#b3261e', '#2f6b3c', '#1f2f55', '#e0a92b', '#6d4aa8'][(k + y * 10 | 0) % 5], -3.36, y + 0.17, -2.2 + k * 0.24);
      box(0.05, 1.0, 1.3, GLOW('#cfe6f8'), 3.57, 1.6, -0.8); box(0.08, 0.1, 1.5, '#f3efe6', 3.55, 2.14, -0.8); box(0.08, 0.1, 1.5, '#f3efe6', 3.55, 1.06, -0.8); box(0.08, 1.0, 0.08, '#f3efe6', 3.55, 1.6, -0.8);
      box(0.05, 1.1, 0.4, quilt, 3.5, 1.6, -1.75); box(0.05, 1.1, 0.4, quilt, 3.5, 1.6, 0.15);
      box(0.04, 0.6, 0.8, '#f1ede2', -3.57, 1.9, 1.0); box(0.05, 0.44, 0.64, '#7fb0c9', -3.55, 1.9, 1.0); box(0.06, 0.2, 0.64, '#5d8a3a', -3.54, 1.78, 1.0);
      const lm = box(0.24, 0.3, 0.24, GLOW('#ffd98a'), 0.1, 2.3, 0.2); lm.castShadow = false; cyl(0.01, 0.01, 0.5, '#3b3a3d', 0.1, 2.65, 0.2, 4);
      box(0.5, 0.5, 0.5, '#8a5a30', 3.1, 0.3, -2.4); cyl(0.14, 0.1, 0.3, '#3f6a4a', 3.1, 0.7, -2.4);
    }
    g.userData.still = true; scene.add(g);
  }
  let t = 0;
  return { update(dt, room, px = 0, pz = 0, indoor = 0) {
    t += dt;
    if (!room) { light.intensity = 0; lamp2.intensity = 0; return; }
    light.position.set(room.ox - 0.3, 1.4, room.oz + 1.6); light.distance = 30; light.decay = 1.6;
    light.intensity = 26 * (0.9 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23) * 0.04);
    lamp2.position.set(room.ox + 0.1, 2.2, room.oz + 0.2); lamp2.distance = 12; lamp2.decay = 1.5; lamp2.intensity = 9;   // taklampan
    for (const f of fires) { f.scale.y = 1 + Math.sin(t * 11 + f.position.x * 9) * 0.18; f.scale.x = 1 + Math.sin(t * 7) * 0.1; }
  } };
}

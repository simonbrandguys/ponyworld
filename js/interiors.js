// Inredningen i stallet och stugorna. Rummen byggs en gång och ligger långt utanför kartan.
import * as THREE from 'three';
import { ROOMS, CABINS } from './world.js';
import { buildHorse } from './horse.js';
import { defaultSave } from './data.js';

const L = c => new THREE.MeshLambertMaterial({ color: c });
const GLOW = c => new THREE.MeshBasicMaterial({ color: c });

export function buildInteriors(scene) {
  const horses = [], fires = [];
  const light = new THREE.PointLight('#ffcf8f', 0, 30, 1.6);
  scene.add(light);
  for (const r of ROOMS) {
    const g = new THREE.Group(), stable = r.id === 'stable', H = stable ? 4.6 : 2.9;
    g.position.set(r.ox, 0, r.oz);
    const box = (w, h, d, m, x, y, z, par = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; };
    const cyl = (rt, rb, h, m, x, y, z, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    // Skalet syns bara inifrån, så kameran kan stå utanför väggen och ändå se in.
    const shell = new THREE.Mesh(new THREE.BoxGeometry(r.hw * 2, H, r.hd * 2), new THREE.MeshLambertMaterial({ color: stable ? '#c9a57a' : '#d8b98c', side: THREE.BackSide }));
    shell.position.y = H / 2; shell.receiveShadow = true; g.add(shell);
    const floor = box(r.hw * 2, 0.1, r.hd * 2, stable ? '#8a6a48' : '#9a7350', 0, 0.0, 0); floor.castShadow = false;
    for (let x = -r.hw + 1; x < r.hw; x += 1) box(0.03, 0.02, r.hd * 2, '#6f5338', x, 0.055, 0).castShadow = false;
    for (let x = -r.hw + 2; x < r.hw; x += stable ? 3.6 : 2.4) box(0.22, 0.26, r.hd * 2, '#6b4a2e', x, H - 0.16, 0);
    box(r.hw * 2, 0.9, 0.06, stable ? '#8a5f3a' : '#a9804f', 0, 0.45, r.hd - 0.04); box(0.06, 0.9, r.hd * 2, stable ? '#8a5f3a' : '#a9804f', -r.hw + 0.04, 0.45, 0); box(0.06, 0.9, r.hd * 2, stable ? '#8a5f3a' : '#a9804f', r.hw - 0.04, 0.45, 0);
    // Dörren ut och en matta innanför
    // Dörren är en plan yta som bara syns inifrån, så att den inte skymmer när kameran står utanför väggen.
    const plane = (w, h, c, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), L(c)); o.position.set(x, y, z); g.add(o); return o; };
    plane(stable ? 3.2 : 1.0, stable ? 3.6 : 2.0, '#3a2a1c', 0, stable ? 1.8 : 1.0, -r.hd + 0.03);
    plane(stable ? 3.6 : 1.3, 0.16, '#f3efe6', 0, stable ? 3.7 : 2.1, -r.hd + 0.04);
    box(stable ? 3 : 1.4, 0.03, 1.1, '#7a8f5a', 0, 0.065, -r.hd + 0.9).castShadow = false;
    if (stable) {
      // Sex boxar längs bortre väggen, två med hästar
      for (let i = 0; i <= 6; i++) { const x = -10.8 + i * 3.6; box(0.14, 2.3, 4.1, '#7a5634', x, 1.15, 3.9); }
      for (let i = 0; i < 6; i++) {
        const x = -9 + i * 3.6;
        box(1.5, 1.3, 0.1, '#7a5634', x - 0.95, 0.65, 1.85); box(0.9, 1.3, 0.1, '#8f6a42', x + 0.85, 0.65, 1.85);
        for (let k = 0; k < 6; k++) cyl(0.02, 0.02, 0.9, '#3b3a3d', x - 1.55 + k * 0.24, 1.75, 1.85, 5);
        box(3.5, 0.1, 0.12, '#5a3f26', x, 2.25, 1.85);
        box(0.9, 0.28, 0.05, '#f3efe6', x - 0.9, 1.0, 1.79);
        box(3.2, 0.16, 3.6, '#d9b65a', x, 0.1, 3.9).castShadow = false;
        cyl(0.22, 0.18, 0.3, '#3f6f8f', x + 1.2, 0.3, 2.3);
        const lm = box(0.2, 0.3, 0.2, GLOW('#ffd98a'), x, 3.2, 1.9); lm.castShadow = false; cyl(0.01, 0.01, 1.1, '#3b3a3d', x, 3.9, 1.9, 4);
      }
      const looks = [{ coat: 'skimmel', mane: 'gra', blaze: 'ingen', legs: 'pals' }, { coat: 'svart', mane: 'svart', blaze: 'stjarn', legs: 'strumpor' }, { coat: 'isabell', mane: 'ljus', blaze: 'blas', legs: 'pals' }];
      [[-5.4, 0.5], [1.8, -0.4], [9, 0.2]].forEach(([x, rot], i) => {
        const h = buildHorse(); h.setLook({ ...defaultSave().look, ...looks[i], maneStyle: 'kort' }, false, false);
        h.root.position.set(x, 0.18, 4.1); h.root.rotation.y = Math.PI + rot; g.add(h.root); horses.push(h);
      });
      // Butiksdisken med hyllor, morötter, äpplen och fodersäckar
      box(3.4, 1.05, 0.9, '#8a5a30', -8, 0.52, -1.6); box(3.6, 0.08, 1.05, '#d9c7a3', -8, 1.08, -1.6);
      box(0.7, 0.3, 0.5, '#a06a3a', -8.9, 1.27, -1.6); box(0.6, 0.1, 0.4, '#e8802a', -8.9, 1.44, -1.6);
      box(0.7, 0.3, 0.5, '#a06a3a', -7.9, 1.27, -1.6); for (let k = 0; k < 5; k++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), L(k % 2 ? '#c93a2e' : '#7fb04a')); a.position.set(-8.15 + (k % 3) * 0.2, 1.47, -1.7 + ((k / 3) | 0) * 0.2); g.add(a); }
      cyl(0.12, 0.12, 0.28, '#e0a92b', -6.9, 1.26, -1.6);
      box(0.3, 3, 3.6, '#7a5634', -10.75, 1.5, -3.6); for (const y of [0.9, 1.7, 2.5]) box(0.5, 0.06, 3.4, '#8f6a42', -10.55, y, -3.6);
      for (let k = 0; k < 6; k++) box(0.34, 0.5, 0.4, ['#c9b08a', '#b98a4e', '#d9c7a3'][k % 3], -10.5, 1.2 + ((k / 3) | 0) * 0.8, -4.8 + (k % 3) * 1.1);
      for (let k = 0; k < 3; k++) { const sk = box(0.7, 0.9, 0.45, '#c9b08a', -9.6 + k * 0.85, 0.48, -5.2); sk.rotation.z = (k - 1) * 0.08; }
      // Sadelhängare, träns, höbalar, bänk och skottkärra
      for (let k = 0; k < 3; k++) {
        const x = 3.2 + k * 1.5; box(0.1, 0.1, 0.6, '#5a3f26', x, 1.6, -5.65);
        const sd = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), L(['#5a341c', '#1c1a19', '#a06a3a'][k])); sd.scale.set(0.26, 0.12, 0.3); sd.position.set(x, 1.72, -5.5); g.add(sd);
        box(0.5, 0.5, 0.04, ['#1f2f55', '#b3261e', '#2f6b3c'][k], x, 1.3, -5.9);
        const br = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 5, 14), L('#4d2c17')); br.position.set(x + 0.75, 2.2, -5.9); g.add(br);
      }
      for (const [x, y, z, rz] of [[9.2, 0.45, -4.6, 0], [9.9, 0.45, -3.8, 0.5], [9.5, 1.3, -4.3, 1.1], [8.4, 0.45, -4.9, 0.2]]) { const hb = box(1.2, 0.8, 0.8, '#d9b65a', x, y, z); hb.rotation.y = rz; }
      box(2.4, 0.1, 0.5, '#8f6a42', 5.6, 0.5, -5.5); box(0.1, 0.5, 0.4, '#6b4a2e', 4.6, 0.25, -5.5); box(0.1, 0.5, 0.4, '#6b4a2e', 6.6, 0.25, -5.5);
      box(1.0, 0.4, 0.7, '#3f6a4a', -3.6, 0.55, -4.9); cyl(0.26, 0.26, 0.08, '#2a2320', -3.6, 0.26, -4.45).rotation.x = Math.PI / 2;
      for (const x of [-2.2, 2.2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), GLOW('#cfe6f8')); w.position.set(x * 3, 2.9, -r.hd + 0.03); g.add(w); plane(1.7, 0.1, '#f3efe6', x * 3, 2.26, -r.hd + 0.04); plane(0.08, 1.2, '#f3efe6', x * 3, 2.9, -r.hd + 0.045); }
    } else {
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
    scene.add(g);
  }
  let t = 0;
  return { update(dt, room) {
    t += dt;
    if (!room) { light.intensity = 0; return; }
    const stable = room.id === 'stable';
    light.position.set(room.ox + (stable ? 0 : -0.3), stable ? 3.6 : 1.4, room.oz + (stable ? 0 : 1.6));
    light.intensity = (stable ? 55 : 22) * (stable ? 1 : 0.9 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23) * 0.04);
    for (const f of fires) { f.scale.y = 1 + Math.sin(t * 11 + f.position.x * 9) * 0.18; f.scale.x = 1 + Math.sin(t * 7) * 0.1; }
    if (stable) for (const h of horses) h.update(dt, { speed: 0, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 });
  } };
}

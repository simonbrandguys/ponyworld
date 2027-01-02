// Den handhållna lyktan: en stallykta i mässing som hänger i handen och svänger med när man rör sig.
// Ljuset räknas i materialen (se mark.js), så att det lyser upp mark, gräs, hästar och träd utan extra lampor i scenen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LYKTA } from './mark.js?v=1798888220';
import { NIGHT } from './build.js?v=1798888220';

export const LYKT_COST = 15;
export function buildLyktor(scene) {
  const brass = new THREE.MeshStandardMaterial({ color: '#b98a3c', metalness: 0.55, roughness: 0.38 }), iron = new THREE.MeshStandardMaterial({ color: '#3a322b', metalness: 0.3, roughness: 0.6 });
  const glass = new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.55, depthWrite: false }), flame = new THREE.MeshBasicMaterial({ color: '#fff0c2', fog: false });
  const T = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; }, C = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
  // Mått i meter. Nollpunkten är handtagets topp, där handen håller.
  const Y = -0.27, met = [T(C(0.062, 0.074, 0.028), 0, Y - 0.098), T(C(0.05, 0.062, 0.02), 0, Y - 0.074), T(C(0.03, 0.066, 0.04), 0, Y + 0.094), T(C(0.022, 0.03, 0.03), 0, Y + 0.126), T(C(0.034, 0.034, 0.008), 0, Y + 0.143), T(new THREE.TorusGeometry(0.052, 0.0045, 5, 18), 0, Y + 0.07, 0, Math.PI / 2), T(new THREE.TorusGeometry(0.056, 0.0045, 5, 18), 0, Y - 0.062, 0, Math.PI / 2), T(new THREE.TorusGeometry(0.06, 0.0035, 5, 18), 0, Y + 0.004, 0, Math.PI / 2)];
  const jar = []; for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.785; jar.push(T(C(0.0035, 0.0035, 0.14, 5), Math.cos(a) * 0.058, Y + 0.004, Math.sin(a) * 0.058)); } jar.push(T(new THREE.TorusGeometry(0.108, 0.0042, 5, 22, Math.PI), 0, Y + 0.108), T(C(0.009, 0.009, 0.07, 8), 0, Y + 0.216, 0, 0, 0, Math.PI / 2));
  const gm = mergeGeometries(met), gj = mergeGeometries(jar), gg = new THREE.SphereGeometry(0.052, 14, 10); gg.scale(1, 1.24, 1); gg.translate(0, Y + 0.004, 0); const gf = new THREE.SphereGeometry(0.014, 8, 8); gf.scale(1, 2.1, 1); gf.translate(0, Y, 0);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,140,0.85)'); g.addColorStop(0.18, 'rgba(255,186,96,0.36)'); g.addColorStop(0.5, 'rgba(255,150,60,0.09)'); g.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); } const ht = new THREE.CanvasTexture(cv);
  const L = Array.from({ length: 4 }, () => { const g = new THREE.Group(), m = [new THREE.Mesh(gm, brass), new THREE.Mesh(gj, iron), new THREE.Mesh(gf, flame), new THREE.Mesh(gg, glass)]; m[0].castShadow = m[1].castShadow = true; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ht, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.position.y = Y; s.scale.setScalar(1); g.add(...m, s); g.visible = false; scene.add(g); return { g, s, k: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), ax: 0, az: 0, wx: 0, wz: 0, who: null, f: 0 }; });
  const _a = new THREE.Vector3(); let t = 0;
  return { L,
    // list: [{ who, hand }] med den egna lyktan först. hand är handens plats i världen.
    update(dt, list, mork) { t += dt;
      for (let i = 0; i < 4; i++) { const l = L[i], o = list[i], U = LYKTA.uLyk.value[i]; if (!o || !o.hand) { l.k = Math.max(0, l.k - dt * 4); if (l.k <= 0) { l.g.visible = false; l.who = null; U.w = 0; continue; } } else { if (l.who !== o.who) { l.who = o.who; l.p.copy(o.hand); l.v.set(0, 0, 0); l.ax = l.az = l.wx = l.wz = 0; } l.k = Math.min(1, l.k + dt * 3);
          // Gungar som en pendel efter handens rörelser.
          if (dt > 0) { _a.copy(o.hand).sub(l.p).divideScalar(dt); if (_a.length() > 30) _a.copy(l.v); const gx = (_a.x - l.v.x) / dt, gz = (_a.z - l.v.z) / dt, cl = q => Math.max(-14, Math.min(14, q)), h = Math.min(dt, 0.033); l.wz += (-cl(gx) * 0.9 - l.az * 34 - l.wz * 2.6) * h; l.wx += (cl(gz) * 0.9 - l.ax * 34 - l.wx * 2.6) * h; l.az = Math.max(-0.6, Math.min(0.6, l.az + l.wz * h)); l.ax = Math.max(-0.6, Math.min(0.6, l.ax + l.wx * h)); l.v.lerp(_a, 0.5); l.p.copy(o.hand); } l.yaw = o.yaw || 0; }
        l.g.visible = true; l.g.position.copy(l.p); l.g.rotation.set(l.ax, l.yaw || 0, l.az, 'XZY'); const fl = 1 + 0.045 * Math.sin(t * 11 + i) + 0.035 * Math.sin(t * 17.3 + i * 2); const ljus = l.k * fl * (0.1 + 0.9 * mork);
        l.s.scale.setScalar((0.5 + 1.15 * mork) * fl); l.s.material.opacity = l.k * (0.3 + 0.7 * mork); l.g.scale.setScalar(0.4 + 0.6 * l.k); U.set(l.p.x, l.p.y + Y, l.p.z, 2.9 * ljus); } },
    mork: () => NIGHT.value };
}

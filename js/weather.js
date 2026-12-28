// Vädret skiftar långsamt mellan klart, växlande molnighet, mulet och duggregn.
// Det räknas fram ur klockan, så att alla spelare har samma väder samtidigt.
import * as THREE from 'three';

const SLOT = 7 * 60e3;   // ett nytt väderläge var sjunde minut, med mjuk övergång
const h = n => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const at = n => { const r = h(n), wet = h(n + 7777); return { cover: r < 0.45 ? 0.1 + r * 0.6 : r < 0.78 ? 0.45 + (r - 0.45) * 0.9 : 0.8 + (r - 0.78) * 0.9, rain: r > 0.8 && wet > 0.35 ? 0.5 + wet * 0.5 : 0 }; };
// cover: 0 = klarblått, 1 = helt mulet. rain: 0 till 1.
export function weatherAt(ms) {
  const f = ms / SLOT, n = Math.floor(f), t = f - n, k = t * t * (3 - 2 * t), a = at(n), b = at(n + 1);
  return { cover: a.cover + (b.cover - a.cover) * k, rain: a.rain + (b.rain - a.rain) * k };
}
export function buildWeather(scene, count) {
  // Regnet är korta streck i en låda runt kameran. Strecken faller och börjar om uppifrån.
  const N = count, pos = new Float32Array(N * 6), seed = new Float32Array(N * 3), R = 15, H = 16;
  for (let i = 0; i < N; i++) { seed[i * 3] = (Math.random() - 0.5) * 2 * R; seed[i * 3 + 1] = Math.random() * H; seed[i * 3 + 2] = (Math.random() - 0.5) * 2 * R; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: '#b9c6d6', transparent: true, opacity: 0, depthWrite: false, fog: false });
  const rain = new THREE.LineSegments(geo, mat); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 5; scene.add(rain);
  let t = 0, forced = null;
  return { rain,
    force(w) { forced = w; },
    state() { return forced || weatherAt(Date.now()); },
    update(dt, cam, amount) {
      rain.visible = amount > 0.02; if (!rain.visible) return;
      t += dt; mat.opacity = 0.2 + 0.12 * amount;
      const n = Math.floor(N * Math.min(1, 0.35 + amount * 0.65)), fall = 19, cx = cam.x, cy = cam.y, cz = cam.z;
      for (let i = 0; i < n; i++) { const sx = seed[i * 3], sz = seed[i * 3 + 2];
        let y = (seed[i * 3 + 1] - t * fall) % H; if (y < 0) y += H;
        // Strecken ligger i ett rutnät som följer världen, så att regnet inte ser ut att sitta fast på skärmen.
        let x = sx - (cx % (2 * R)), z = sz - (cz % (2 * R)); if (x < -R) x += 2 * R; else if (x > R) x -= 2 * R; if (z < -R) z += 2 * R; else if (z > R) z -= 2 * R;
        const k = i * 6; pos[k] = cx + x; pos[k + 1] = cy - 7 + y; pos[k + 2] = cz + z; pos[k + 3] = cx + x + 0.04; pos[k + 4] = cy - 7 + y + 0.34; pos[k + 5] = cz + z + 0.02; }
      geo.setDrawRange(0, n * 2); geo.attributes.position.needsUpdate = true;
    } };
}

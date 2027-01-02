// Vägen över öppen mark till en punkt som inte ligger vid någon väg, till exempel en annan ryttare.
// Söker på ett rutnät runt staket, hus och träd (A*). Kommer man inte ända fram leder vägen så nära det går.
import { SEGS, collide, heightAt, waterAt, cliffAt } from './world.js?v=1798893305';
import { iBacke } from './backar.js?v=1798893305';

// Går det att gena från en punkt mot en annan utan att hamna vid en klippkant? Kollar de första sex metrarna.
export function friGenvag(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az); if (d < 0.1 || !iBacke(ax, az)) return true; const ux = (bx - ax) / d, uz = (bz - az) / d;
  for (let t = 0; t < Math.min(d, 6); t += 0.7) { const x = ax + ux * t, z = az + uz * t, g = cliffAt(x, z, ux, uz, heightAt(x, z)); if (g > 1.05 || g < -1.2) return false; } return true; }

const C = 2, RAD = 1.1, MARGIN = 140, MAXN = 40000;   // rutans storlek, hästens bredd, hur långt utanför man letar, och högsta antal rutor
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
export function findPath(sx, sz, tx, tz) {
  const x0 = Math.min(sx, tx) - MARGIN, z0 = Math.min(sz, tz) - MARGIN, W = Math.ceil((Math.abs(sx - tx) + 2 * MARGIN) / C), H = Math.ceil((Math.abs(sz - tz) + 2 * MARGIN) / C);
  const x1 = x0 + W * C, z1 = z0 + H * C, segs = SEGS.filter(s => Math.max(s.x1, s.x2) > x0 - 4 && Math.min(s.x1, s.x2) < x1 + 4 && Math.max(s.z1, s.z2) > z0 - 4 && Math.min(s.z1, s.z2) < z1 + 4);
  const px = i => x0 + (i % W + 0.5) * C, pz = i => z0 + (Math.floor(i / W) + 0.5) * C, cell = (x, z) => Math.floor((z - z0) / C) * W + Math.floor((x - x0) / C);
  const state = new Uint8Array(W * H), hs = new Float32Array(W * H), g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), tmp = { x: 0, z: 0 };
  // 1 = fri, 2 = stängd, 3 = vatten där hästen måste simma
  const look = i => { if (state[i]) return state[i]; const x = px(i), z = pz(i); tmp.x = x; tmp.z = z; const h = (hs[i] = heightAt(x, z)), w = waterAt(x, z);
    return (state[i] = Math.hypot(x - sx, z - sz) > 3 && collide(tmp, RAD, false, 0, segs) ? 2 : w !== null && w - h > 0.95 ? 3 : 1); };
  // Klippkanterna är smalare än rutorna. Kolla en hästbredd åt båda sidorna, så att vägen inte går precis längs en kant.
  const kant = (x, z, ux, uz) => { for (const o of Math.hypot(x - sx, z - sz) > 3 ? [0, -0.9, 0.9] : [0]) { const a = x - uz * o, b = z + ux * o; if (Math.abs(cliffAt(a, b, ux, uz, heightAt(a, b))) > 0.9) return true; } return false; };
  // Bara rutor med något brant i närheten behöver kollas noga.
  const br = new Uint8Array(W * H), brant = i => { if (!br[i]) { const x = px(i), z = pz(i); br[i] = 1; if (iBacke(x, z)) { const h = heightAt(x, z); for (const [a, b] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) if (Math.abs(heightAt(x + a, z + b) - h) > 1) { br[i] = 2; break; } } } return br[i] === 2; };
  const hd = i => Math.hypot(px(i) - tx, pz(i) - tz);
  const heap = [], push = (i, f) => { let k = heap.push([f, i]) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1][0] < heap[m][0]) m++; if (heap[k][0] <= heap[m][0]) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
  const s = cell(sx, sz); let best = s, n = 0; look(s); g[s] = 0; push(s, 0);
  while (heap.length && n < MAXN) { const i = pop(); if (done[i]) continue; done[i] = 1; n++; if (hd(i) < hd(best)) best = i; if (hd(i) < 3) break;
    const cx = i % W, cz = Math.floor(i / W);
    for (const [dx, dz, L] of DIRS) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue; const j = nz * W + nx; if (done[j]) continue; const st = look(j); if (st === 2) continue;
      if (dx && dz && (look(cz * W + nx) === 2 || look(nz * W + cx) === 2)) continue;
      if (st === 1 && Math.abs(hs[j] - hs[i]) > L * C * 0.8) continue;   // för brant
      if (brant(i) || brant(j)) { const x = i === s ? sx : px(i), z = i === s ? sz : pz(i), ux = dx / L, uz = dz / L; if (kant(x, z, ux, uz) || kant(x + ux, z + uz, ux, uz)) continue; }
      const c = g[i] + L * C * (st === 3 ? 4 : 1); if (c < g[j]) { g[j] = c; from[j] = i; push(j, c + hd(j) * 1.2); } } }
  const ids = []; for (let i = best; i >= 0; i = from[i]) ids.unshift(i);
  // Räta ut: hoppa över punkter så länge det är fritt rakt fram.
  const clear = (a, b) => { const ax = a === s ? sx : px(a), az = a === s ? sz : pz(a), d = Math.hypot(ax - px(b), az - pz(b)) || 1, m = Math.ceil(d / 0.9); let h = hs[a]; for (let k = a === s ? 0 : 1; k <= m; k++) { const f = k / m, i = cell(ax + (px(b) - ax) * f, az + (pz(b) - az) * f); if ((k && look(i) === 2) || (look(i) === 3 && state[a] !== 3) || Math.abs(hs[i] - h) > 2.2) return false; if (iBacke(px(i), pz(i))) { const x = ax + (px(b) - ax) * f, z = az + (pz(b) - az) * f; tmp.x = x; tmp.z = z; if ((brant(i) && kant(x, z, (px(b) - ax) / d, (pz(b) - az) / d)) || (Math.hypot(x - sx, z - sz) > 3 && collide(tmp, RAD, false, 0, segs))) return false; } h = hs[i]; } return true; };
  const pts = []; let a = 0; while (a < ids.length - 1) { let b = Math.min(ids.length - 1, a + 40); while (b > a + 1 && !clear(ids[a], ids[b])) b--; pts.push({ x: px(ids[b]), z: pz(ids[b]), fine: true }); a = b; }
  return { pts, left: hd(best), n };
}

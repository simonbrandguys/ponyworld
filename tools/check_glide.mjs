// Kontrollerar att andra ryttare rör sig jämnt fast lägena kommer ojämnt. Kör: node tools/check_glide.mjs
import { makeTrack } from '../js/glide.js';
import { rng, lerp } from '../js/util.js';
const FPS = 60, r2 = v => Math.round(v * 100) / 100;
// move(t) ger spelarens riktiga läge vid sekunden t. Returnerar hur mycket farten på skärmen ryckte, jämfört med den riktiga farten.
function run(move, { secs = 20, jitter = 60, old = false, foot = false, seed = 1, from = 2 } = {}) {
  const R = rng(seed), msgs = []; let arr = 0;
  for (let t = 0; t < secs * 1000; t += 167) { arr = Math.max(arr, t + 40 + R() * 130 + R() * jitter); const s = move(t / 1000); for (const k in s) s[k] = r2(s[k]); msgs.push({ at: arr, d: { ...s, ts: 5e6 + t } }); }
  const tr = makeTrack(), P = []; let g = null, d = null, rt = 0, lag = 0, n = 0, jt = [];
  for (let now = 0; now < secs * 1000; now += 1000 / FPS) {
    while (msgs.length && msgs[0].at <= now) { d = msgs.shift().d; rt = now; tr.push(d, now); }
    if (!d) continue; const dt = 1 / FPS; let x, z;
    if (old) { const k = dt * 6, age = d.m ? Math.min(0.4, (now - rt) / 1000) + 0.14 : 0, l = d.sp * age, tx = foot ? d.fx : d.x + Math.sin(d.yaw) * l, tz = foot ? d.fz : d.z + Math.cos(d.yaw) * l; g = g ? { x: lerp(g.x, tx, k), z: lerp(g.z, tz, k) } : { x: tx, z: tz }; x = g.x; z = g.z; }
    else { const p = tr.at(now, dt); x = foot ? p.fx : p.x; z = foot ? p.fz : p.z; jt.push([p.jt, p.fs]); }
    if (now > from * 1000) { const q = move(now / 1000); P.push([x, z]); lag += Math.hypot(x - (foot ? q.fx : q.x), z - (foot ? q.fz : q.z)); n++; }
  }
  const v = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) * FPS), m = v.reduce((a, b) => a + b, 0) / v.length;
  return { fart: r2(m), ryck: r2(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) / m), min: r2(Math.min(...v)), max: r2(Math.max(...v)), efter: r2(lag / n), jt };
}
const base = { y: 0, jt: -1, jp: 0, jd: 0, fj: -1, fx: 0, fz: 0, fyaw: 0, x: 0, z: 0, yaw: 0, sp: 0, m: 1 };
const gallop = t => ({ ...base, x: 40 * Math.sin(t / 5), z: 40 * Math.cos(t / 5), yaw: t / 5 + Math.PI / 2, sp: 8 });
const walk = t => ({ ...base, m: 0, fx: t * 5, fz: 0, fyaw: Math.PI / 2 });
let bad = 0; const ok = (name, c, info) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FEL ', name, info); };
const strip = ({ jt, ...o }) => JSON.stringify(o);
for (const [n, f, foot] of [['galopp i båge', gallop, false], ['löpning till fots', walk, true]]) for (const jitter of [20, 150]) {
  const a = run(f, { jitter, foot, old: true }), b = run(f, { jitter, foot }); ok(`${n}, ojämnt nät ${jitter} ms`, b.ryck < 0.06 && b.ryck < a.ryck / 3, `förut ${strip(a)} nu ${strip(b)}`); }
{ const b = run(walk, { foot: true }); ok('benen går i rätt takt', Math.abs(b.jt.at(-1)[1] - 5) < 0.3, b.jt.at(-1)[1]); }
{ const stop = t => ({ ...base, m: 0, fx: t < 4 ? 0 : (t - 4) * 5, fyaw: 1 }), R = []; const tr = makeTrack(); let sent = null, ts = 0; for (let now = 0; now < 6000; now += 1000 / 60) { if (now % 167 < 16.6) { const s = stop(now / 1000), j = JSON.stringify(s); if (j !== sent) { sent = j; ts = now + 1; } tr.push({ ...s, ts }, now + 1); } const p = tr.at(now + 2, 1 / 60); if (p) R.push([now, p.fx]); }
  ok('börjar gå efter en paus utan att glida iväg eller hoppa', R.every(([t, x], i) => (t > 4000 || x < 0.01) && (!i || x - R[i - 1][1] < 0.2)), R.at(-1)[1]); }
{ const jump = t => { const k = (t - 5) / 0.8; return { ...base, z: t * 8, sp: 8, jt: k >= 0 && k < 1 ? k : -1, jp: 1.4, jd: 0.8 }; }, R = run(jump, { jitter: 80 }).jt.map(q => q[0]), on = R.filter(v => v >= 0), step = Math.max(...on.map((v, i) => (i ? v - on[i - 1] : v)));
  ok('ett hopp blir en jämn båge', on.length > 25 && step < 0.045 && on.every((v, i) => !i || v >= on[i - 1]) && on.at(-1) > 0.9, `${on.length} bilder, största steg ${r2(step)}`); }
{ const tp = t => ({ ...base, x: t < 5 ? 0 : 500 }), tr = makeTrack(); let mid = 0; for (let now = 0; now < 8000; now += 16) { if (now % 160 < 16) tr.push({ ...tp(now / 1000), ts: now + 1 }, now + 1); const p = tr.at(now + 2, 0.016); if (p && p.x > 1 && p.x < 499) mid++; } ok('en flytt hem sker direkt', mid === 0, mid); }
process.exit(bad ? 1 : 0);

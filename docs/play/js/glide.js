// Andra ryttares rörelse. Lägena kommer ungefär sex gånger i sekunden och olika tätt, så de läggs i en kort kö och
// spelas upp med en liten fördröjning. Då rör sig den andra ryttaren jämnt i varje bildruta, i stället för i ryck.
import { clamp, lerp, angDiff } from './util.js?v=1798899208';

const STEP = 170, LEAD = 0.2, HOP = 0.55;   // normalt avstånd mellan lägen (ms), så långt före en ryttare ritas (s), hopp till fots (s)
export function makeTrack() {
  const Q = []; let off = null, lastArr = 0, need = 320, play = null, out = null, leap = null, hop = null, foot = 0, seen = 0;
  // Ett hopp beskrivs av när det började, så att bågen kan räknas ut för varje bildruta.
  const note = (old, t, dur, top) => (old && Math.abs(t - old.t) < 350 ? old : { t, dur, top, at: 0 });
  const arc = (j, time, dt) => { if (!j || j.at >= 1) return -1; const goal = (time - j.t) / 1000 / j.dur; if (goal <= 0) return -1;
    j.at = Math.min(1, j.at + Math.min(Math.max(0, goal - j.at), (dt / j.dur) * 1.6)); return j.at >= 1 ? -1 : j.at; };   // upptäcks hoppet sent hinner det i kapp mjukt
  return {
    push(d, now) {
      const t = d.ts || now, o = now - t, e = Q[Q.length - 1];
      if (off === null || Math.abs(o - off) > 3000) { off = o; Q.length = 0; play = null; } else { if (e && t <= e.t) return; off = Math.min(off + (now - lastArr) * 0.002, o); }
      lastArr = now;
      const s = { t, x: d.x, z: d.z, y: d.y, yaw: d.yaw, sp: d.sp, m: d.m, fx: d.fx, fz: d.fz, fyaw: d.fyaw, ja: d.ja }, p = Q[Q.length - 1];
      if (p) { let gap = t - p.t;
        if (gap > 600) { Q.push({ ...p, t: t - STEP, sp: 0 }); gap = STEP; }   // stod still: börja röra sig nu, i stället för att glida sakta över hela pausen
        if (Math.hypot(s.x - p.x, s.z - p.z) > 14 || (!s.m && !p.m && Math.hypot(s.fx - p.fx, s.fz - p.fz) > 14)) { Q.length = 0; out = null; }   // flyttad, till exempel hem till stallet
        const want = gap + Math.max(0, o - off) + 25; need = want > need ? want : lerp(need, want, 0.03); need = clamp(need, 200, 800); }
      Q.push(s); if (Q.length > 14) Q.shift();
      if (d.jt >= 0 && !d.ja) leap = note(leap, t - d.jt * (d.jd || 0.75) * 1000, d.jd || 0.75, d.jp || 1);
      if (d.fj >= 0) hop = note(hop, t - d.fj * HOP * 1000, HOP, 0);
    },
    // Läget just nu. Anropas en gång per bildruta.
    at(now, dt) {
      if (!Q.length) return null;
      if (dt > 0) dt = clamp((now - seen) / 1000, 0.001, 0.25); seen = now;   // verklig tid, även när spelet går trögt
      const goal = now - off - need; play = play === null || Math.abs(goal - play) > 1000 ? goal : play + dt * 1000 + clamp(goal - play - dt * 1000, -dt * 120, dt * 120);   // fördröjningen ändras långsamt, så att farten inte märkbart ändras
      while (Q.length > 2 && Q[1].t <= play) Q.shift();
      const a = Q[0], b = Q[1] || a, span = b.t - a.t, u = span > 0 ? clamp((play - a.t) / span, 0, 1 + 200 / span) : 0, v = Math.min(1, u), same = a.m === b.m, m = v < 0.5 ? a.m : b.m;   // är nästa läge sent fortsätter rörelsen en kort stund
      const yaw = a.yaw + angDiff(a.yaw, b.yaw) * v, sp = lerp(a.sp, b.sp, v), lead = m ? sp * LEAD : 0;
      const w = { x: lerp(a.x, b.x, u) + Math.sin(yaw) * lead, z: lerp(a.z, b.z, u) + Math.cos(yaw) * lead, yaw, sp, m, y: v < 0.5 ? a.y : b.y,
        fx: same ? lerp(a.fx, b.fx, u) : b.m ? a.fx : b.fx, fz: same ? lerp(a.fz, b.fz, u) : b.m ? a.fz : b.fz, fyaw: same ? a.fyaw + angDiff(a.fyaw, b.fyaw) * v : b.m ? a.fyaw : b.fyaw };
      const walk = same && !m && span > 0 && u < 1 + 200 / span ? Math.min(8, Math.hypot(b.fx - a.fx, b.fz - a.fz) / span * 1000) : 0; foot = lerp(foot, walk, 1 - Math.exp(-dt * 9));
      const k = 1 - Math.exp(-dt * 14);
      if (!out) out = { ...w };
      else { out.x = lerp(out.x, w.x, k); out.z = lerp(out.z, w.z, k); out.yaw += angDiff(out.yaw, w.yaw) * k; out.sp = lerp(out.sp, w.sp, k); out.y = w.y;
        if (out.m !== m) { out.fx = w.fx; out.fz = w.fz; out.fyaw = w.fyaw; } else { out.fx = lerp(out.fx, w.fx, k); out.fz = lerp(out.fz, w.fz, k); out.fyaw += angDiff(out.fyaw, w.fyaw) * k; } out.m = m; }
      out.fs = foot < 0.05 ? 0 : foot; out.jt = arc(leap, play + LEAD * 1000, dt); out.jp = leap ? leap.top : 1; out.fj = arc(hop, play, dt);
      // Faller hästen fritt från en kant följer höjden de skickade lägena i stället för hoppets båge.
      out.air = !!(a.ja || b.ja) && u < 1 + 200 / (span || 1); const ay = lerp(a.y ?? 0, b.y ?? 0, v); out.ay = out.air && out.was ? lerp(out.ay, ay, k) : ay; out.was = out.air; if (out.air) out.jt = 0.62;
      return out;
    } };
}

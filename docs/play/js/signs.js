// Hästens språk: vad kroppen visar, och de vanor som gör varje häst till sin egen.
// Naturen räknas ut från hästens frö, så att samma häst alltid är likadan. Inget av detta påverkar fart, ork eller humör.
import { clamp, lerp } from './util.js?v=1798721153';

const hash = n => { let h = (n ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
// Kliställen i hästens egna mått: z framåt, y uppåt, r = hur stort stället är.
export const SPOTS = [{ id: 'manken', z: 0.42, y: 1.62, r: 0.2 }, { id: 'bringan', z: 0.68, y: 1.2, r: 0.2 }, { id: 'halsen', z: 0.9, y: 1.62, r: 0.21 }, { id: 'svansroten', z: -0.55, y: 1.52, r: 0.21 }, { id: 'bogen', z: 0.36, y: 1.22, r: 0.19 }];
export function natureOf(seed) { const h = hash(seed >>> 0), f = k => ((h >>> k) & 0xff) / 256;
  return { spot: SPOTS[h % SPOTS.length], dislike: ['mage', 'ben', ''][(h >>> 5) % 3], wait: ['graver', 'vilar', 'tittar'][(h >>> 8) % 3], yawns: f(11) < 0.55, nudges: f(15) < 0.7, puddles: f(19) < 0.4, side: f(3) < 0.5 ? 1 : -1, pace: 0.8 + f(21) * 0.5 }; }

// Svarar med hur kroppen ska se ut just nu. Allt är 0 till 1, utom look som är en vinkel.
// c: still (står den stilla?), ridden, dist (hur långt bort är människan), worry 0–1, carrots, bond, wet, busy (någon håller på med den).
export function createSigns(N, on = () => {}) {
  const s = { rest: 0, worry: 0, lip: 0, lean: 0, paw: 0, pawA: 0, yawn: 0, nudge: 0, side: N.side, leg: 2, look: 0 }; let t = 0, wait = 6, act = '', at = 0, len = 1, sinceRide = 999, wasRidden = false, yawned = true, nudgeT = 8, wasWet = false, fear = 0, scr = 0;
  const start = (a, l) => { act = a; at = 0; len = l; scr = 0; };
  return { s, N, get act() { return act; }, scare(k = 1) { fear = Math.max(fear, k * 5); },
    tick(dt, c) {
      t = c.still && !c.busy ? t + dt : 0; if (c.ridden) { sinceRide = 0; wasRidden = true; } else { if (wasRidden) { wasRidden = false; yawned = false; } sinceRide += dt; } nudgeT -= dt; fear = Math.max(0, fear - dt);
      if (c.ridden && c.wet && !wasWet && N.puddles && c.slow) { fear = Math.max(fear, 1.6); on('snort'); } wasWet = !!c.wet;
      const worry = Math.max(c.worry || 0, Math.min(1, fear)); if (act) { at += dt / len; if (at >= 1 || !c.still || c.busy || worry > 0.6) { act = ''; wait = (7 + Math.random() * 12) * N.pace; } }
      else if (t > 1.5 && !c.ridden && worry < 0.3) { wait -= dt;
        if (c.dist < 2.3 && c.carrots > 0 && N.nudges && c.bond >= 2 && nudgeT < 0) { nudgeT = 45; start('nudge', 2.4); on('nudge'); }
        else if (!yawned && N.yawns && sinceRide > 5) { yawned = true; start('yawn', 3.2); on('yawn'); }
        else if (wait < 0 && !c.graze) { if (N.wait === 'graver' && c.dist > 2 && c.dist < 30) start('paw', 2.7); else if (N.wait === 'tittar') { s.lookT = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4); start('look', 3.4); } else if (N.yawns && Math.random() < 0.35) { start('yawn', 3.2); on('yawn'); } else wait = 8; } }
      // Vilar: ett bakben avlastas, huvudet sjunker och underläppen hänger. Den som gärna vilar gör det snabbare. Benet byts då och då.
      const lag = N.wait === 'vilar' ? 5 : 16, wantRest = c.still && !c.ridden && !c.graze && !act && worry < 0.25 && t > lag && (t - lag) % 38 < 31 ? 1 : 0; if (s.rest < 0.02 && wantRest) s.leg = Math.floor(t / 38) % 2 === (N.side > 0 ? 0 : 1) ? 2 : 3;
      const go = (k, v, sp) => { s[k] = lerp(s[k], v, 1 - Math.exp(-dt * sp)); }, e = act ? Math.sin(Math.PI * clamp(at, 0, 1)) : 0, hold = Math.min(1, e * 1.8);
      go('rest', c.still && !c.ridden ? wantRest : 0, wantRest ? 0.9 : 3.5); go('worry', worry, 5); go('paw', act === 'paw' ? hold : 0, 8); go('yawn', act === 'yawn' ? hold : 0, 7); go('nudge', act === 'nudge' ? hold : 0, 6); go('look', act === 'look' ? s.lookT : 0, 2.2); go('lip', c.lip || 0, 5); go('lean', c.lip || 0, 2.5); if (c.lip && c.side) s.side = c.side;
      if (act === 'paw') { const p = at * 3; s.pawA = p % 1; if (Math.floor(p + 0.45) > scr && scr < 3) { scr++; on('scrape'); } }
      return s; } }; }

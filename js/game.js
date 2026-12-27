// Spelreglerna: ridning, hopp, gång till fots, skötsel, banor, hästskor och hästens mående.
// Den här filen rör inte skärmen. Den räknar bara, så att den går att testa för sig.
import { clamp, lerp, angDiff, dayNumber } from './util.js';
import { Z, LIMIT, JUMPS, heightAt, surfaceAt, collide, trackDist, rectDist, dailyShoes } from './world.js';
import { bondLevel } from './data.js';

export const GAITS = ['Halt', 'Skritt', 'Trav', 'Galopp'];
const SPEED = [0, 1.8, 4.6, 9.2], TURN = [1.3, 1.7, 1.25, 0.95];
export const fmtTime = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(1) + (m ? '' : ' s'); };

export function createGame(save, cb) {
  const S = { mode: 'ride', x: save.pos.x, z: save.pos.z, y: 0, yaw: save.pos.yaw, speed: 0, gait: 0, steer: 0, jump: null, slope: 0, surface: 'grass',
    fx: 0, fz: 0, fy: 0, fyaw: 0, fspeed: 0, called: false, callT: 0, react: null, wave: -1, time: 0,
    course: { active: false, next: 1, t: 0 }, lap: { active: false, cp: false, t: 0 }, shoes: [], prevX: save.pos.x, distAcc: 0, dayT: 0 };
  const msgT = {}, careT = {}, st = save.stats;
  const say = (key, msg, cool = 4) => { if (S.time - (msgT[key] ?? -99) < cool) return; msgT[key] = S.time; cb.toast(msg); };
  { // Startplatsen måste vara giltig, annars börjar vi vid stallet.
    const p = { x: S.x, z: S.z };
    if (!(Math.hypot(S.x, S.z) < LIMIT - 5) || heightAt(S.x, S.z) < 0.2 || collide(p, 0.8)) { S.x = 2; S.z = 9; S.yaw = 0.4; }
    S.y = heightAt(S.x, S.z);
    if (Date.now() - save.lastSeen > 8 * 3600e3) { st.energy = 100; st.mood = Math.max(40, st.mood - 10); }
  }
  function refreshShoes() {
    const day = dayNumber();
    if (save.day !== day) { save.day = day; save.collected = []; }
    S.shoes = dailyShoes(day).filter(s => !save.collected.includes(s.id));
    cb.shoes(S.shoes);
  }
  function addXp(n) {
    const before = bondLevel(save.bondXp);
    save.bondXp += n * (st.mood > 70 ? 1.5 : 1);
    const after = bondLevel(save.bondXp);
    if (after > before) { save.shoes += 2; cb.sfx('good'); say('lvl' + after, `Bandet till ${save.horseName} nådde nivå ${after}. +2 hästskor`, 0); cb.saveSoon(); }
  }
  const nearHorse = () => Math.hypot(S.fx - S.x, S.fz - S.z) < 2.9;
  const nearFeed = () => S.mode === 'foot' && Math.hypot(S.fx - Z.feed.x, S.fz - Z.feed.z) < 4.4;
  function blockedAt(x, z, fromH) {
    const h = heightAt(x, z);
    if (Math.hypot(x, z) > LIMIT) return 'edge';
    if (h < -1.1) return 'deep';
    return null;
  }
  function jumpDone(id) {
    save.jumps++; addXp(1);
    const j = JUMPS[id], c = S.course;
    if (j.kind !== 'arena') return;
    if (j.order === 1) { c.active = true; c.next = 2; c.t = 0; say('cstart', 'Banan är startad. Hoppa hindren i nummerordning.', 0); }
    else if (c.active && j.order === c.next) {
      c.next++;
      if (c.next > 6) {
        c.active = false;
        const t = Math.round(c.t * 10) / 10, best = save.best.course;
        if (!best || t < best) { save.best.course = t; save.shoes += 3; cb.sfx('good'); say('cdone', `Nytt rekord på hinderbanan: ${fmtTime(t)}. +3 hästskor`, 0); }
        else say('cdone', `Banan klar på ${fmtTime(t)}. Rekordet är ${fmtTime(best)}.`, 0);
        addXp(5); cb.saveSoon();
      }
    } else if (c.active) say('cwrong', `Fel hinder. Nästa är nummer ${c.next}.`, 2);
  }
  function ride(dt, input) {
    if (st.energy < 5 && S.gait > 2) { S.gait = 2; say('tired', `${save.horseName} är trött. Skritta en stund eller ge en morot.`, 10); }
    if (S.jump) {
      const j = S.jump;
      j.t += dt / j.dur;
      S.x += Math.sin(S.yaw) * j.v * dt; S.z += Math.cos(S.yaw) * j.v * dt; S.speed = j.v;
      S.y = heightAt(S.x, S.z) + Math.sin(Math.PI * clamp(j.t, 0, 1)) * j.peak;
      if (j.t >= 1) { S.jump = null; S.y = heightAt(S.x, S.z); cb.sfx('land'); jumpDone(j.id); }
      return;
    }
    const h0 = heightAt(S.x, S.z), surf = surfaceAt(S.x, S.z, h0), fx = Math.sin(S.yaw), fz = Math.cos(S.yaw);
    S.surface = surf;
    S.slope = Math.atan2(heightAt(S.x + fx * 1.2, S.z + fz * 1.2) - h0, 1.2);
    let target = SPEED[S.gait] * clamp(1 - S.slope * 0.7, 0.55, 1.1);
    if (surf === 'water') target *= 0.55;
    S.speed += clamp(target - S.speed, -5.5 * dt, 3.2 * dt);
    S.steer = lerp(S.steer, input.steer, Math.min(1, dt * 8));
    const g = S.speed < 0.15 ? 0 : S.speed < 2.9 ? 1 : S.speed < 6.3 ? 2 : 3;
    S.yaw -= S.steer * TURN[g] * dt;
    if (S.speed > 0.5) for (const j of JUMPS) {
      const rx = S.x - j.x, rz = S.z - j.z, along = rx * j.nx + rz * j.nz, dA = Math.abs(along);
      if (dA > 7) continue;
      const lat = Math.abs(rx * j.nz - rz * j.nx), toward = -(fx * j.nx + fz * j.nz) * Math.sign(along);
      if (lat < j.hw - 0.35 && toward > 0.8 && dA < S.speed * 0.42 + 1.0 && dA > 0.3) {
        if (S.speed >= 4.0) {
          const dur = clamp((2 * dA + 0.6) / S.speed, 0.62, 1.1);
          S.jump = { id: j.id, t: 0, dur, v: Math.max(S.speed, (2 * dA + 0.6) / dur), peak: j.h + 0.55 };
          return;
        }
        if (dA < 2.2) say('slow', 'För långsamt. Rid mot hindret i trav eller galopp.', 5);
      } else if (lat < j.hw + 0.3 && dA < 2.4 && toward > 0.3 && toward <= 0.8 && S.speed > 2) say('angle', 'Kom rakare mot hindret, så hoppar hästen.', 5);
    }
    const p = { x: S.x + Math.sin(S.yaw) * S.speed * dt, z: S.z + Math.cos(S.yaw) * S.speed * dt };
    if (collide(p, 0.75)) S.speed -= S.speed * Math.min(1, dt * 3);
    const b = blockedAt(p.x, p.z);
    if (b) {
      p.x = S.x; p.z = S.z; S.speed = Math.min(S.speed, 0.6);
      say(b, b === 'deep' ? 'Vattnet är för djupt här.' : 'Här tar bergen vid. Vänd tillbaka mot dalen.', 6);
    }
    const d = Math.hypot(p.x - S.x, p.z - S.z);
    save.dist += d; S.distAcc += d;
    if (S.distAcc > 50) { S.distAcc -= 50; addXp(1); }
    S.x = p.x; S.z = p.z; S.y = heightAt(S.x, S.z);
  }
  function foot(dt, input, camYaw) {
    const len = Math.hypot(input.mx, input.my), busy = !!S.react;
    const sp = len > 0.1 && !busy ? (input.run ? 3.6 : 1.7) * Math.min(1, len) : 0;
    S.fspeed = lerp(S.fspeed, sp, Math.min(1, dt * 10));
    if (sp > 0) {
      const s = Math.sin(camYaw), c = Math.cos(camYaw), dx = s * input.my - c * input.mx, dz = c * input.my + s * input.mx;
      S.fyaw += angDiff(S.fyaw, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      const p = { x: S.fx + Math.sin(S.fyaw) * S.fspeed * dt, z: S.fz + Math.cos(S.fyaw) * S.fspeed * dt };
      collide(p, 0.35);
      const hd = Math.hypot(p.x - S.x, p.z - S.z);
      if (hd < 1.0) { p.x = S.x + ((p.x - S.x) / (hd || 1)) * 1.0; p.z = S.z + ((p.z - S.z) / (hd || 1)) * 1.0; }
      if (!blockedAt(p.x, p.z)) { S.fx = p.x; S.fz = p.z; }
    }
    S.fy = heightAt(S.fx, S.fz);
    // Hästen står still, eller kommer när man ropar.
    S.steer = lerp(S.steer, 0, Math.min(1, dt * 6));
    if (S.called) {
      const dx = S.fx - S.x, dz = S.fz - S.z, d = Math.hypot(dx, dz);
      S.callT += dt;
      if (d < 2.7 || S.callT > 25) { S.called = false; }
      else {
        const turn = angDiff(S.yaw, Math.atan2(dx, dz));
        S.yaw += clamp(turn, -2.4 * dt, 2.4 * dt);
        S.speed += clamp(Math.min(4.6, d * 0.9) * (Math.abs(turn) < 1 ? 1 : 0.3) - S.speed, -5 * dt, 3 * dt);
        const p = { x: S.x + Math.sin(S.yaw) * S.speed * dt, z: S.z + Math.cos(S.yaw) * S.speed * dt };
        collide(p, 0.75);
        if (!blockedAt(p.x, p.z)) { S.x = p.x; S.z = p.z; }
      }
    }
    if (!S.called) S.speed = Math.max(0, S.speed - 6 * dt);
    S.y = heightAt(S.x, S.z); S.slope = 0;
    S.surface = surfaceAt(S.fx, S.fz, S.fy);
  }
  function activities(dt) {
    const c = S.course, l = S.lap, T = Z.track, ri = T.r - T.w / 2, ro = T.r + T.w / 2;
    if (c.active) {
      c.t += dt;
      if (rectDist(S.x, S.z, Z.arena) > 40 || c.t > 300) { c.active = false; say('ccancel', 'Banan avbröts.', 0); }
    }
    if (S.mode === 'ride') {
      const inX = S.x > T.x - T.half && S.x < T.x + T.half, south = inX && S.z < T.z - ri && S.z > T.z - ro, north = inX && S.z > T.z + ri && S.z < T.z + ro, L = T.x + 30;
      if (south && S.prevX < L && S.x >= L) {
        if (l.active && l.cp) {
          const t = Math.round(l.t * 10) / 10, best = save.best.lap;
          if (!best || t < best) { save.best.lap = t; save.shoes += 3; cb.sfx('good'); say('ldone', `Nytt varvrekord: ${fmtTime(t)}. +3 hästskor`, 0); }
          else say('ldone', `Varvet tog ${fmtTime(t)}. Rekordet är ${fmtTime(best)}.`, 0);
          addXp(5); cb.saveSoon();
        } else if (!l.active) say('lstart', 'Varvet är startat. Rid ett helt varv runt banan.', 0);
        l.active = true; l.cp = false; l.t = 0;
      }
      if (l.active && north && S.prevX > T.x && S.x <= T.x) l.cp = true;
    }
    if (l.active) {
      l.t += dt;
      if (Math.abs(trackDist(S.x, S.z) - T.r) > T.w / 2 + 14 || l.t > 400) { l.active = false; say('lcancel', 'Varvet avbröts.', 0); }
    }
    S.prevX = S.x;
  }
  function tickStats(dt) {
    const g = S.speed < 0.15 ? 0 : S.speed < 2.9 ? 1 : S.speed < 6.3 ? 2 : 3, moving = S.mode === 'ride' && g > 0;
    st.energy = clamp(st.energy + [0.45, 0.12, -0.07, -0.36][g] * dt, 0, 100);
    st.mood = clamp(st.mood - 0.012 * dt, 0, 100);
    const surf = S.mode === 'ride' ? S.surface : 'grass';
    st.clean = clamp(st.clean + (surf === 'water' ? 1.5 : moving ? (surf === 'dirt' ? -0.07 : -0.03) : 0) * dt, 0, 100);
  }
  function pickups() {
    const px = S.mode === 'ride' ? S.x : S.fx, pz = S.mode === 'ride' ? S.z : S.fz;
    for (let i = S.shoes.length - 1; i >= 0; i--) {
      const s = S.shoes[i];
      if (Math.hypot(px - s.x, pz - s.z) < 2.6) {
        S.shoes.splice(i, 1); save.collected.push(s.id); save.shoes++;
        cb.sfx('shoe'); say('shoe' + s.id, S.shoes.length ? `En gyllene hästsko! ${S.shoes.length} kvar att hitta i dag.` : 'Du har hittat alla dagens hästskor. Nya göms i morgon.', 0);
        cb.shoes(S.shoes); cb.saveSoon();
      }
    }
  }
  refreshShoes();
  return { S, nearHorse, nearFeed,
    gaitUp() {
      if (S.mode !== 'ride' || S.jump) return;
      const max = st.energy < 5 ? 2 : 3;
      if (S.gait >= max && max === 2) say('tired', `${save.horseName} är trött. Skritta en stund eller ge en morot.`, 10);
      S.gait = Math.min(max, S.gait + 1);
    },
    gaitDown() { if (S.mode === 'ride' && !S.jump) S.gait = Math.max(0, S.gait - 1); },
    halt() { if (S.mode === 'ride' && !S.jump) S.gait = 0; },
    action(kind) {
      if (kind === 'wave') { S.wave = 0; return true; }
      if (kind === 'toggle') {
        if (S.mode === 'ride') {
          if (S.jump || S.speed > 0.4) { S.gait = 0; say('stop', 'Hästen stannar. Tryck igen för att sitta av.', 3); return false; }
          const p = { x: S.x + Math.cos(S.yaw) * 1.25, z: S.z - Math.sin(S.yaw) * 1.25 };
          collide(p, 0.35);
          S.mode = 'foot'; S.gait = 0; S.speed = 0; S.fx = p.x; S.fz = p.z; S.fy = heightAt(p.x, p.z); S.fyaw = S.yaw; S.fspeed = 0;
          S.course.active = false; S.lap.active = false;
          return true;
        }
        if (!nearHorse()) { say('far', 'Gå närmare hästen, eller ropa på den.', 3); return false; }
        S.mode = 'ride'; S.called = false; S.react = null; S.speed = 0; S.gait = 0;
        return true;
      }
      if (S.mode !== 'foot') return false;
      if (kind === 'call') { if (!nearHorse()) { S.called = true; S.callT = 0; cb.sfx('whistle'); } return true; }
      if (kind === 'carrots') {
        if (!nearFeed()) return false;
        save.carrots = 5; cb.sfx('soft'); say('car', 'Du har fem morötter med dig.', 0); cb.saveSoon(); return true;
      }
      if (!['pat', 'feed', 'brush'].includes(kind) || S.react) return false;
      if (!nearHorse()) { say('far', 'Gå närmare hästen, eller ropa på den.', 3); return false; }
      if (kind === 'feed' && save.carrots < 1) { say('nocar', 'Morötterna är slut. Hämta fler vid höbalarna utanför stallet.', 3); cb.sfx('no'); return false; }
      S.react = { kind, t: 0, dur: 2.4 }; S.called = false;
      S.fyaw = Math.atan2(S.x - S.fx, S.z - S.fz);
      if (kind === 'pat') st.mood = clamp(st.mood + 12, 0, 100);
      if (kind === 'feed') { save.carrots--; st.energy = clamp(st.energy + 28, 0, 100); st.mood = clamp(st.mood + 6, 0, 100); }
      if (kind === 'brush') { st.clean = clamp(st.clean + 40, 0, 100); st.mood = clamp(st.mood + 8, 0, 100); }
      if (S.time - (careT[kind] ?? -99) > 40) { careT[kind] = S.time; addXp(4); }
      cb.sfx(kind === 'pat' ? 'snort' : 'soft'); cb.care(kind); cb.saveSoon();
      return true;
    },
    update(dt, input, camYaw) {
      S.time += dt;
      if (S.mode === 'ride') ride(dt, input); else foot(dt, input, camYaw);
      tickStats(dt); activities(dt); pickups();
      if (S.react) { S.react.t += dt / S.react.dur; if (S.react.t >= 1) S.react = null; }
      if (S.wave >= 0) { S.wave += dt / 1.6; if (S.wave > 1) S.wave = -1; }
      S.dayT += dt;
      if (S.dayT > 30) { S.dayT = 0; if (save.day !== dayNumber()) refreshShoes(); }
    },
    syncSave() { save.pos = { x: Math.round(S.x * 10) / 10, z: Math.round(S.z * 10) / 10, yaw: Math.round(S.yaw * 100) / 100 }; },
  };
}

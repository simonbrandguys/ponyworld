// Spelreglerna: ridning, hopp, gång till fots, skötsel, banor, hästskor och hästens mående.
// Den här filen rör inte skärmen. Den räknar bara, så att den går att testa för sig.
import { clamp, lerp, angDiff, dayNumber, touch } from './util.js?v=1798900098';
import { currentAt, tooStrong, inMyr, spangDist, inSpring, rails, deckAt, VOLC, tideInfo } from './land.js?v=1798900098';
import { caveAt, caveDark, caveSpring, towerAt, nearTower, restAt, TOWERS, STONES, RING, CHEST, inChurch } from './sites.js?v=1798900098';
import { NIGHT } from './build.js?v=1798900098';
import { dynHit } from './life.js?v=1798900098';
import { SHAPES, bodyHit } from './krock.js?v=1798900098';
import { waterAt, depthAt, cliffAt, Z, LIMIT, JUMPS, ROOMS, STATIONS, VSTATIONS, NPCS, PLACES, TRAILS, collectList, atStable, houseAt, BUTIK, heightAt, surfaceAt, collide, hitInfo, SEGS, HOME, trackDist, rectDist, dailyShoes } from './world.js?v=1798900098';
import { stenTopp, stenVag, stenStopp, KLIV, KROPP, HOG } from './stenar.js?v=1798900098';
import { STRAND, SKOG, trackAway } from './tracks.js?v=1798900098';
import { unpack, pack, cleanOf, setClean, grow } from './care.js?v=1798900098';
import { riderLevel, bondLevel, BOX, boxPool, horseTraits, SKILLS, skillLevel } from './data.js?v=1798900098';

export const SHOE_NAME = { 1: 'En hästsko', 3: 'En gyllene hästsko', 5: 'En blå hästsko', 10: 'En lila hästsko', 50: 'En regnbågshästsko' };
export const GAITS = ['Halt', 'Skritt', 'Trav', 'Galopp'];
const SPEED = [0, 1.8, 4.6, 9.2], TURN = [1.3, 1.7, 1.25, 0.95];
// Hoppet laddas genom att hålla in knappen. Mitt i ringen ger högst hopp.
export const CHARGE_T = 0.9;
export function chargePower(c) {
  const u = c / CHARGE_T;
  if (c < 0.12 || u > 1) return 0.12;
  return clamp(1 - Math.abs(u - 0.5) * 2.3, 0.12, 1);
}
export const fmtTime = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(1) + (m ? '' : ' s'); };

export function createGame(save, cb) {
  const S = { mode: 'ride', x: save.pos.x, z: save.pos.z, y: 0, yaw: save.pos.yaw, speed: 0, gait: 0, steer: 0, jump: null, slope: 0, surface: 'grass',
    fx: 0, fz: 0, fy: 0, fyaw: 0, fspeed: 0, called: false, callT: 0, react: null, wave: -1, time: 0,
    streak: 0, streakT: 0, charge: -1, inside: null, ret: null, ft: null, hmove: null, fj: -1, goMount: null, swim: false, tr: { sjo: 0, terrang: 0, fjall: 0, fjallstig: 0 }, tk: { id: null, next: 1, t: 0, faults: 0, from: 0 }, finds: collectList().filter(f => !save.found.includes(f.id)), course: { active: false, next: 1, t: 0, faults: 0 }, lap: { active: false, cp: false, t: 0 }, shoes: [], cave: 0, ring: { lit: 0, t: 0 }, prevX: save.pos.x, distAcc: 0, dayT: 0 };
  const msgT = {}, careT = {}, st = save.stats;
  const say = (key, msg, cool = 4) => { if (S.time - (msgT[key] ?? -99) < cool) return; msgT[key] = S.time; cb.toast(msg); };
  // Hästens skötsel, ruta för ruta. st.clean är bara summan av den, och höjs den någon annanstans (borsten, duschen, en vän) blir hela hästen renare.
  let care = null, careN = 0, careT0 = 0, careRev = 0; function loadCare() { care = unpack(st.care, st.clean); careN = st.clean = cleanOf(care); } loadCare();
  function syncCare() { if (st.clean > careN + 0.02) setClean(care, st.clean); careN = st.clean = cleanOf(care); }
  function tickCare(dt, moving, g, surf) { careT0 += dt; if (careT0 < 0.25) return; const d = careT0; careT0 = 0; syncCare(); if (S.mode !== 'ride' && !care.wet) return;
    const wet = S.wetF = S.mode === 'ride' && (S.swim || surf === 'water'), mire = moving && inMyr(S.x, S.z) && spangDist(S.x, S.z) >= 1.6, w = care.wet;
    grow(care, d, { gait: moving ? g : 0, surf, rain: S.cave ? 0 : S.rain || 0, wood: S.wood, mire, depth: S.swim ? 1.35 : wet ? Math.max(0.2, depthAt(S.x, S.z, S.y)) : 0 });
    careRev += d; if (careRev > (care.wet > w || wet ? 0.7 : 4)) { careRev = 0; care.rev++; } careN = st.clean = cleanOf(care); }
  { // Startplatsen måste vara giltig, annars börjar vi vid stallet.
    const p = { x: S.x, z: S.z }, glow = (x, z) => Math.hypot(x - VOLC.x, z - VOLC.z) < VOLC.rim + 6;
    if (!(Math.hypot(S.x, S.z) < LIMIT - 5) || depthAt(S.x, S.z, heightAt(S.x, S.z)) > 0.5 || glow(S.x, S.z) || houseAt(S.x, S.z, 0.6) || collide(p, 0.8)) {
      // Den som sparade där det nu är vatten, sten, träd eller ett hus flyttas till närmaste torra mark. Hittas ingen börjar man vid stallet.
      let ok = null; if (Math.hypot(S.x, S.z) < LIMIT - 5) for (let r = 2; r < 160 && !ok; r += 2) for (let a = 0; a < 6.28 && !ok; a += 0.4) { const q = { x: S.x + Math.cos(a) * r, z: S.z + Math.sin(a) * r }; const h = heightAt(q.x, q.z); if (Math.hypot(q.x, q.z) < LIMIT - 5 && h > 0.2 && !glow(q.x, q.z) && depthAt(q.x, q.z, h) < 0.05 && !houseAt(q.x, q.z, 1) && !collide({ ...q }, 0.9) && Math.abs(heightAt(q.x + 2, q.z) - h) < 1.4 && Math.abs(heightAt(q.x, q.z + 2) - h) < 1.4) ok = q; }
      if (ok) { S.x = ok.x; S.z = ok.z; } else { S.x = 2; S.z = 9; S.yaw = 0.4; } }
    S.y = heightAt(S.x, S.z);
    if (Date.now() - save.lastSeen > 8 * 3600e3) { st.energy = 100; st.mood = Math.max(40, st.mood - 10); }
  }
  function refreshShoes() {
    // Hästskorna flyttar sig: var femtonde minut göms en ny omgång på nya ställen.
    const day = Math.floor(Date.now() / 900e3);
    if (save.day !== day) { save.day = day; save.collected = []; }
    S.shoes = dailyShoes(day).filter(s => !save.collected.includes(s.id));
    cb.shoes(S.shoes);
  }
  // Ryttarens erfarenhet hör till kontot. Den kommer från ridning, skötsel och köp.
  function riderXp(n) { if (!(n > 0)) return; const rb = riderLevel(save.rxp || 0); save.rxp = (save.rxp || 0) + n; const ra = riderLevel(save.rxp);
    if (ra > rb) { save.shoes += 5; save.keys = (save.keys || 0) + (ra - rb); cb.sfx('boxpop'); say('rlvl' + ra, `Du nådde ryttarnivå ${ra}! +5 hästskor och en boxnyckel`, 0); cb.saveSoon(); } }
  // Köp ger erfarenhet, och mer ju dyrare köpet är.
  const buyXp = cost => riderXp(Math.max(2, Math.round(cost * 0.6)));
  function addXp(n, rider = n) {
    riderXp(rider);
    const before = bondLevel(save.bondXp);
    save.bondXp += n * (st.mood > 70 ? 1.5 : 1);
    const after = bondLevel(save.bondXp);
    if (after > before) { save.shoes += 2; cb.sfx('good'); say('lvl' + after, `Bandet till ${save.horseName} nådde nivå ${after}. +2 hästskor`, 0); cb.saveSoon(); }
  }
  const nearHorse = () => Math.hypot(S.fx - S.x, S.fz - S.z) < 2.9;
  const nearFeed = () => S.mode === 'foot' && !S.inside && Math.hypot(S.fx - Z.feed.x, S.fz - Z.feed.z) < 4.4;
  // Dörren man står vid: utanför ett hus, eller dörren ut när man är inne.
  const nearDoor = () => {
    if (S.mode !== 'foot') return null;
    if (S.inside) return Math.hypot(S.fx - S.inside.ox, S.fz - (S.inside.oz - S.inside.hd + 0.6)) < 2 ? S.inside : null;
    return ROOMS.find(r => !r.open && Math.hypot(S.fx - r.out.x, S.fz - r.out.z) < 2.4) || null;
  };
  const nearStation = () => (S.mode !== 'foot' || S.inside ? null : [...STATIONS, ...VSTATIONS].find(s => Math.hypot(S.fx - s.p.x, S.fz - s.p.z) < 2.8) || null);
  // Hästen går själv till en station, och sedan händer det som hör till stationen.
  function sendHorse(st, then) { if (Math.hypot(S.x - S.fx, S.z - S.fz) > 45) { say('nohorse', 'Din häst är för långt bort. Ropa på den eller rid in i stallet.', 3); return false; } S.hmove = { ...st.h, then }; S.react = null; return true; }
  function pickHooves() { syncCare(); care.hoof.fill(0); care.stone = 0; care.rev++; careN = st.clean = cleanOf(care); }
  const vcostOf = stn => (stn.house && stn.house.vil.free ? 0 : VCOST[stn.id] || 0);   // i startbyn är tjänsterna gratis
  const VCOST = { wash: 1, hay: 1, farrier: 2, vet: 2 }; let sendHorseV = null;
  const nearShop = () => S.mode === 'foot' && !S.inside && Math.hypot(S.fx - BUTIK.x, S.fz - BUTIK.z - 1.5) < 2.4;
  const nearNpc = () => (S.mode === 'foot' && !S.inside ? NPCS.find(n => Math.hypot(S.fx - n.x, S.fz - n.z) < 2.8) || null : null);
  // Dagens uppdrag: ett från varje person. Räknarna börjar om varje dag.
  const QUESTS = {
    owner: { text: 'hitta tre gyllene hästskor', need: 3, now: () => save.shoesFound - (save.q.sf || 0), pay: 3 },
    trainer: { text: 'hoppa fem hinder felfritt', need: 5, now: () => save.cleanJumps - save.q.cj, pay: 4 },
    farrier: { text: 'rida två kilometer', need: 2000, now: () => save.dist - save.q.dist, pay: 3, unit: v => (v / 1000).toFixed(1).replace('.', ',') + ' km' },
    vet: { text: 'sköta om din häst fyra gånger', need: 4, now: () => save.cares - save.q.cares, pay: 3 },
  };
  function ensureQ() { const d = dayNumber(); if (!save.q || save.q.day !== d) save.q = { day: d, cj: save.cleanJumps, dist: save.dist, cares: save.cares, sf: save.shoesFound, done: [] }; }
  ensureQ();
  // ---------- Luftfärd ----------
  // Ett hopp på plan mark följer en båge. Sjunker marken undan flyger hästen vidare fritt från den höjd den hade, tills marken eller vattnet tar emot.
  const TYNGD = 17, FALLMAX = 14, PLUMSMAX = 20;   // så här många meter vågar hästen hoppa ner, på land och i djupt vatten
  const deepAt = (x, z, h) => { const l = waterAt(x, z); return l !== null && l - h > 0.95; }, topAt = (x, z, h) => (deepAt(x, z, h) ? waterAt(x, z) - 1 : h);
  // Ett steg i luften. top är underlaget rakt under, steep säger om det är ett stup åt det håll man far. Svarar true när hästen har landat.
  function airStep(j, top, steep, dt) {
    if (!j.slide) j.air += dt;
    if (!j.fall) {
      j.t += dt / j.dur; if (top > j.base) j.base = top;
      const t = clamp(j.t, 0, 1), k = t < 0.5 ? 0 : (t - 0.5) * 2, y = j.base - (j.base - top) * k * k + Math.sin(Math.PI * t) * j.peak;
      if (t > 0.5 && top < j.base - 0.45) { j.fall = true; j.vy = -Math.PI * j.peak / j.dur * Math.sin(Math.PI * (t - 0.5)); } else { j.y = y; return j.t >= 1; }
    }
    j.vy = Math.max(j.vy - TYNGD * dt, -24); j.y += j.vy * dt;
    if (j.y <= top) {
      if (!steep || j.v < 1) { j.y = top; return true; }
      j.slide = true; j.vy = -4; j.y = top; }   // landar man mitt i ett stup glider hästen vidare ner till nästa fasta mark
    else if (j.y > top + 0.6) j.slide = false;
    const d = Math.max(0, j.y - top), tl = (j.vy + Math.sqrt(j.vy * j.vy + 2 * TYNGD * d)) / TYNGD, want = j.slide ? 0.62 : clamp(1 - tl / Math.max(0.7, j.dur), 0.5, 0.98);
    j.t = clamp(j.t + clamp(want - j.t, -1.5 * dt, 3.5 * dt), 0, 0.99); return false;
  }
  // Landar hästen på en sten? Bara på väg ner, och bara om den kom högt nog.
  const paSten = (j, x, z) => { if (hitInfo.under || (j.fall ? j.vy > 0 : j.t < 0.5)) return false; const t = stenTopp(x, z, j.y, KLIV.luft); if (t < j.y - 0.02) return false; j.y = t; return true; };
  // Räknar ut i förväg var ett hopp slutar: hur långt ner det är och om det är vatten eller glöd där.
  function flight(j0, x, z, yaw, v, h) {
    const j = { ...j0, v }, dx = Math.sin(yaw), dz = Math.cos(yaw), y0 = h, dt = 1 / 30;
    for (let i = 0; i < 180; i++) { const nx = x + dx * v * dt, nz = z + dz * v * dt; if (!blockedAt(nx, nz)) { x = nx; z = nz; } h = heightAt(x, z, h); const j0y = j.y;
      if (i > 3 && j.y <= j0y && paSten(j, x, z)) break; if (airStep(j, topAt(x, z, h), steepAt(x, z, dx, dz, h) < 0, dt)) break; }
    return { drop: y0 - j.y, air: j.air, deep: deepAt(x, z, h), lava: Math.hypot(x - VOLC.x, z - VOLC.z) < VOLC.rim + 2 };
  }
  const daring = f => !f.lava && f.drop <= (f.deep ? PLUMSMAX : FALLMAX);
  const newJump = (power, h) => ({ t: 0, dur: 0.54 + 0.29 * power, v: S.speed, peak: (0.5 + 1.4 * power) * (0.92 + 0.035 * (lv('hopp') - 1)) * (0.91 + 0.03 * tl('hopp')), power, crossed: false, base: h, y: h, from: h, vy: 0, air: 0, fall: false, slide: false });
  // Galopperar man ut över en kant följer hästen inte marken ner, utan lämnar den. Håller man på att ladda ett hopp görs det just där.
  function edge(h0) {
    if (S.auto || S.spook || S.speed < 5.5) return false;
    const dx = Math.sin(S.yaw), dz = Math.cos(S.yaw), g1 = (sta(S.x + dx * 1.4, S.z + dz * 1.4, h0, KLIV.fort) - h0) / 1.4; if (g1 > -0.45) return false;
    const g0 = clamp((h0 - sta(S.x - dx * 1.4, S.z - dz * 1.4, h0, KLIV.fort)) / 1.4, -2, 0.5); if (g1 > g0 - 0.35) return false;
    const j = S.charge >= 0 ? newJump(chargePower(S.charge), h0) : { ...newJump(0, h0), fall: true, edge: true, vy: clamp(g0, -0.4, 0.25) * S.speed, t: 0.4 }, f = flight(j, S.x, S.z, S.yaw, S.speed, h0);
    if (!daring(f) || (j.edge && (f.drop < 0.7 || f.drop > 5 || f.air < 0.35))) return false;
    S.charge = -1; S.jump = j; S.jy = h0; cb.jumped(j.power); return true;
  }
  // I trav och galopp tar hästen ett litet skutt över en sten som är för hög att bara kliva över.
  function skutt(h0) {
    if (S.speed < 4 || S.charge >= 0) return false; const q = stenFram(h0, 0.9, 1 + S.speed * 0.13, 0.42, 1.0); if (!q || q.h > 0.95 || q.l > 2.4) return false;
    const dur = clamp((q.d * 2 + q.l + 0.6) / S.speed, 0.42, 0.8), j = { ...newJump(0, h0), dur, peak: q.h + 0.22, skutt: true, edge: true };
    if (!daring(flight(j, S.x, S.z, S.yaw, S.speed, h0))) return false; S.jump = j; S.jy = h0; cb.sfx('snort'); return true;
  }
  // Hur långt det är till närmaste staket eller hinder rakt fram, högst 2,6 meter. Annars 0.
  function nearBar() {
    const dx = Math.sin(S.yaw), dz = Math.cos(S.yaw); let best = 0;
    for (const s of SEGS) {
      if ((s.fh === undefined && s.jump === undefined) || (s.home && !HOME.on.bana)) continue;
      const ex = s.x2 - s.x1, ez = s.z2 - s.z1, q = dx * ez - dz * ex; if (Math.abs(q) < 0.35 * Math.hypot(ex, ez)) continue;
      const ax = s.x1 - S.x, az = s.z1 - S.z, d = (ax * ez - az * ex) / q, u = (ax * dz - az * dx) / q;
      if (d > 0 && d < 2.6 && u >= 0 && u <= 1 && (!best || d < best)) best = d;
    }
    return best;
  }
  function doJump(power) {
    if (S.mode !== 'ride' || S.jump) return false;
    if (S.swim) return false;
    const h = sta(S.x, S.z, hov(), KLIV.hast), j = newJump(power, h);
    // Står eller skrittar hästen hoppar den på stället. Är det ett staket eller hinder precis framför tar den sats och hoppar över.
    if (S.speed < 3.6) { if (S.react || S.free) return false; const d = nearBar(); j.sta = true; const q = d ? null : stenFram(h, 0.6, 2.2, 0.45, 2.2); if (q) { j.v = clamp((q.d + 0.7) / (j.dur * 0.62), 2.4, 5); j.peak = Math.max(j.peak, Math.min(q.h + 0.2, 1.75)); } else if (d) j.v = clamp((d + 0.3) / (j.dur * 0.5), 3.4, 5); else j.peak *= 0.8; }
    if (!daring(flight(j, S.x, S.z, S.yaw, j.v, h))) { S.speed = Math.min(S.speed, 0.5); S.gait = 0; cb.sfx('snort'); say('hogt', `${save.horseName} vägrar. Det är för högt att hoppa här.`, 3); return false; }
    S.jump = j; S.jy = h;
    cb.jumped(power);
    return true;
  }
  // ---------- Stenarna ----------
  // Väggar, staket och träd tar emot som förut. Stenarna tar emot med sin riktiga form, se stenar.js.
  const slog = (...a) => { hitInfo.sten = true; const r = collide(...a); hitInfo.sten = false; return r; };
  // Höjden man står på när stenarna räknas med. y är höjden man kommer från.
  const sta = (x, z, y, kliv) => { const h = heightAt(x, z, y); return hitInfo.under ? h : Math.max(h, stenTopp(x, z, y, kliv)); };
  const stopp = (p, from, y, kliv, r, hog, dt) => (hitInfo.under ? 0 : stenStopp(p, from, r, y, kliv, hog, dt));
  // Höjden hästen har under hovarna. S.y är höjden den syns på, som följer mjukt efter när den kliver.
  const hov = () => (S.gy !== undefined && S.gx === S.x && S.gz === S.z && S.gv === S.y ? S.gy : S.y);
  const hovKvar = h => { S.gy = h; S.gx = S.x; S.gz = S.z; S.gv = S.y; };
  // Kliver över och upp på stenar: frambenen lyfts först och bakbenen sedan. Ger hur mycket högre än marken hästen ska synas.
  function kliv(dt, h, mark) {
    const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), sp = Math.abs(S.speed), K = sp > 4 ? KLIV.fort : KLIV.hast, far = sp * 0.05, P = S.kliv || (S.kliv = { f: Math.max(0, h - mark), b: Math.max(0, h - mark), lut: 0, lyft: 0 });
    const upp = (a, b) => { let m = 0; if (!hitInfo.under) for (let u = a; u <= b + 0.01; u += 0.2) for (const s of [0, 0.22, -0.22]) { const x = S.x + fx * u + fz * s, z = S.z + fz * u - fx * s, t = stenTopp(x, z, h, K); if (t > -1e8) m = Math.max(m, t - heightAt(x, z, h)); } return m; };
    const f = upp(0.35, 0.85 + far), b = upp(-0.95, -0.35), up = 1 - Math.exp(-dt * (9 + sp * 1.6)), ner = 1 - Math.exp(-dt * (7 + sp * 0.9));
    P.f = lerp(P.f, f, f > P.f ? up : ner); P.b = lerp(P.b, b, b > P.b ? up : ner); if (P.f < 1e-3 && P.b < 1e-3) P.f = P.b = 0;
    // Låga stenar tar benen hand om själva (hovar.js). Kroppen höjs bara lite, och mer först när stenen är hög.
    const kr = v => 0.25 * Math.min(v, 0.3) + Math.max(0, v - 0.3), kf = kr(P.f), kb = kr(P.b), r = kf - kb; P.lut = clamp(Math.atan2(r, 1.5), -0.32, 0.32); P.lyft = clamp(Math.max(f, b) * 2.2, 0, 1);
    // Hästen är två meter lång och bärs av alla fyra benen. Kroppen följer markens medelhöjd, så att den glider över tuvorna i stället för att studsa på dem.
    let m = mark; if (!hitInfo.under) { let t = mark * 1.5, w = 1.5; for (const [u, k] of [[0.6, 1.4], [-0.6, 1.4], [1.2, 1.1], [-1.2, 1.1], [1.8, 0.6], [-1.8, 0.6]]) { const g = heightAt(S.x + fx * u, S.z + fz * u, h); t += k * clamp(g, mark - 0.5 * Math.abs(u) - 0.1, mark + 0.5 * Math.abs(u) + 0.1); w += k; } m = mark + clamp(t / w - mark, -0.16, 0.16); }
    return m + (kf + kb) / 2;   // en låg sten mitt under magen lyfter inte hästen, det är hovarna som räknas
  }
  // En sten rakt fram: hur långt dit och hur hög den är över marken där man står. Annars null.
  function stenFram(y, a, b, lag, hog) { const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw); if (hitInfo.under) return null;
    for (let d = a; d <= b; d += 0.2) { const t = stenTopp(S.x + fx * d, S.z + fz * d, y, hog); if (t - y > lag) { let m = t, e = d; while (e < d + 4) { const q = stenTopp(S.x + fx * e, S.z + fz * e, y, 9); if (q - heightAt(S.x + fx * e, S.z + fz * e, y) < 0.25) break; m = Math.max(m, q); e += 0.2; } return { d, h: m - y, l: e - d }; } } return null; }
  function blockedAt(x, z, noSwim) {
    const h = heightAt(x, z, noSwim ? (S.mode === 'foot' ? S.fy : S.y) : S.y);
    if (Math.hypot(x, z) > LIMIT + (noSwim ? 0 : 18)) return 'edge';   // till häst går det att klättra en bit upp i bergen
    if (depthAt(x, z, h) > 1.1 && noSwim) return 'deep';
    return null;
  }
  // Färdigheter: hästen blir bättre på det man tränar med den.
  const lv = k => skillLevel(save.skills[k]), tl = k => (save.tal && save.tal[k]) || 3;   // tl: hästens medfödda talang, 1–5 stjärnor
  function train(k, n) {
    const before = lv(k); save.skills[k] += n; const after = lv(k);
    if (after > before) { const s = SKILLS.find(q => q[0] === k); msgT['skill' + k] = -99; say('skill' + k, `${save.horseName} har nått nivå ${after} i ${s[1].toLowerCase()} och ${s[3]}.`, 0); cb.sfx('good'); if (cb.skillUp) cb.skillUp(k, after); cb.saveSoon(); }
  }
  function addPoints(n) {
    const before = Math.floor(save.points / 100);
    save.points += n;
    const got = Math.floor(save.points / 100) - before;
    if (got > 0) { save.shoes += got; say('p100_' + save.points, `Hundra hoppoäng till! +${got} hästsko`, 0); }
  }
  // Ett hinder har passerats i luften. Felfritt ger poäng, och flera felfria i rad ger mer.
  function scoreJump(j, clean, t) {
    save.jumps++; S.jump.crossed = true; train('hopp', clean ? (S.jump.power >= 0.9 ? 3 : 2) : 1);
    if (clean) { S.jump.clean = true;
      S.streak++; S.streakT = 0; save.cleanJumps++;
      const perfect = S.jump.power >= 0.9, mult = Math.min(3, 1 + 0.25 * (S.streak - 1));
      const pts = Math.round((10 + (perfect ? 8 : S.jump.power >= 0.6 ? 3 : 0) + Math.round((j.h - 0.6) * 20)) * mult);
      addPoints(pts); addXp(1);
      if (S.streak > save.bestStreak) save.bestStreak = S.streak;
      cb.sfx(perfect ? 'good' : 'shoe'); cb.points(pts, perfect, S.streak);
    } else {
      S.streak = 0; S.jump.v *= 0.6; cb.sfx('no'); cb.knock(j.id);
      say('knock', j.kind === 'arena' ? 'Rivning! Ladda hoppet närmare mitten av ringen för att komma högre.' : 'Hästen slog i hindret. Ladda hoppet närmare mitten av ringen.', 2);
    }
    const c = S.course;
    if (j.track && S.tk.id === j.track) {
      const k = S.tk;
      if (j.order === k.next) { k.next++; if (!clean) k.faults++; if (k.next > SKOG.jumps.length) say('tklast', 'Sista stocken! Rid i mål genom porten.', 0); }
      else if (j.order > k.next) say('cwrong', `Fel hinder. Nästa är nummer ${k.next}.`, 2);
    }
    if (j.kind !== 'arena') return;
    if (j.order === 1) { c.active = true; c.next = 2; c.t = 0; c.faults = clean ? 0 : 1; say('cstart', 'Banan är startad. Hoppa hindren i nummerordning.', 0); }
    else if (c.active && j.order === c.next) {
      c.next++; if (!clean) c.faults++;
      if (c.next > 6) {
        c.active = false;
        const t2 = Math.round((c.t + c.faults * 4) * 10) / 10, best = save.best.course, f = c.faults ? ` med ${c.faults} rivning${c.faults > 1 ? 'ar' : ''}` : ', felfritt';
        train('smid', 5);
        if (!best || t2 < best) { save.best.course = t2; save.shoes += 3; cb.sfx('good'); say('cdone', `Nytt rekord på hinderbanan: ${fmtTime(t2)}${f}. +3 hästskor`, 0); }
        else say('cdone', `Banan klar på ${fmtTime(t2)}${f}. Rekordet är ${fmtTime(best)}.`, 0);
        if (!c.faults) addPoints(30);
        addXp(5); cb.saveSoon();
      }
    } else if (c.active) say('cwrong', `Fel hinder. Nästa är nummer ${c.next}.`, 2);
  }
  function crossings(x0, z0, x1, z1, lift, t) {
    for (const j of JUMPS) {
      if (j.home && !HOME.on.bana) continue;
      const a0 = (x0 - j.x) * j.nx + (z0 - j.z) * j.nz, a1 = (x1 - j.x) * j.nx + (z1 - j.z) * j.nz;
      if (Math.abs(a1) > 6 || a0 > 0 === a1 > 0) continue;
      if (Math.abs((x1 - j.x) * j.nz - (z1 - j.z) * j.nx) > j.hw + 0.15) continue;
      scoreJump(j, lift >= j.h + 0.1, t);
    }
  }
  function move(p) {
    const d = Math.hypot(p.x - S.x, p.z - S.z);
    save.dist += d; S.distAcc += d;
    if (S.distAcc > 50) { S.distAcc -= 50; addXp(1); }
    if (S.speed > 6.3) train('fart', d / 60); if (S.speed > 2.9) train('kond', d / 120);
    S.x = p.x; S.z = p.z;
  }
  // ---------- Loss ur branten ----------
  // Får hästen ta ett steg åt det hållet? Samma regel som stoppar den vid stup, uppifrån och nerifrån. h är höjden den står på.
  const steepAt = (x, z, dx, dz, h) => { const g = cliffAt(x, z, dx, dz, h), ax = x + dx * 1.4, az = z + dz * 1.4; return (g > 1.15 || (g < -1.3 && Math.max(0, depthAt(ax, az, h + g * 1.4)) < 0.5)) && !deckAt(ax, az, h) ? g : 0; };
  const canStep = (x, z, dx, dz, h) => { const l = waterAt(x, z); return (l !== null && l - h > 0.95) || !!deckAt(x, z, h) || !steepAt(x, z, dx, dz, h); };
  const DIRS = Array.from({ length: 16 }, (_, i) => [Math.sin(i * Math.PI / 8), Math.cos(i * Math.PI / 8)]);
  const freeDirs = (x, z, h) => DIRS.reduce((n, d) => n + (canStep(x, z, d[0], d[1], h) ? 1 : 0), 0);
  // Går det att rida 20 meter härifrån? Letar utåt i steg om en meter.
  function canLeave(x0, z0, h0) {
    const seen = new Set(['0,0']), open = [[0, 0, h0]];
    for (let n = 0; open.length && n < 900; n++) { let b = 0; for (let i = 1; i < open.length; i++) if (Math.hypot(open[i][0], open[i][1]) > Math.hypot(open[b][0], open[b][1])) b = i;
      const [i, j, h] = open.splice(b, 1)[0]; if (Math.hypot(i, j) > 20) return true;
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]) { const k = (i + a) + ',' + (j + c); if (seen.has(k)) continue;
        const L = Math.hypot(a, c), x = x0 + i, z = z0 + j, mx = x + a / 2, mz = z + c / 2, X = x + a, Z = z + c; if (!canStep(x, z, a / L, c / L, h)) continue; const hm = heightAt(mx, mz, h); if (!canStep(mx, mz, a / L, c / L, hm) || blockedAt(X, Z) || collide({ x: X, z: Z }, 0.75, true)) continue;
        seen.add(k); open.push([i + a, j + c, heightAt(X, Z, hm)]); } }
    return false;
  }
  // Närmaste plats där hästen står bra och kan rida vidare. Hellre nedåt än uppåt, hellre land än vatten, och aldrig ner i glöden.
  function wayOut() {
    const L = []; for (let r = 1; r <= 60; r++) { const n = Math.max(16, Math.round(r * 3)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r, h = heightAt(x, z); L.push([r + Math.max(0, h - S.y) + (depthAt(x, z, h) > 0.5 ? 8 : 0), x, z, h]); } }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, x, z, h] of L) if (!blockedAt(x, z) && Math.hypot(x - VOLC.x, z - VOLC.z) > VOLC.rim + 3 && freeDirs(x, z, h) >= 10 && !collide({ x, z }, 0.9, true) && canLeave(x, z, h)) return { x, z };
    return null;
  }
  // Hästen har stångat mot branten en stund utan att komma någonstans. Sitter den verkligen fast tar den sig loss själv.
  function stupStuck(dt) {
    const a = S.stup; if (!a || Math.hypot(S.x - a.x, S.z - a.z) > 3) { S.stup = { x: S.x, z: S.z, t: 0 }; return; }
    if ((a.t += dt) < 1.2) return; a.t = 0;
    if (S.cave || (freeDirs(S.x, S.z, S.y) > 5 && canLeave(S.x, S.z, S.y))) return;
    S.free = wayOut(); if (S.free) { S.stup = null; msgT.loss = -99; say('loss', `${save.horseName} letar sig försiktigt loss från branten.`, 0); }
  }
  function getFree(dt) {
    const f = S.free, dx = f.x - S.x, dz = f.z - S.z, d = Math.hypot(dx, dz); if (d < 0.15 || d > 70) { S.free = null; return; }   // långt bort: man har flyttats någon annanstans
    const k = Math.min(1, 2.4 * dt / d); S.speed = 1.8; S.gait = 1; S.steer = lerp(S.steer, 0, Math.min(1, dt * 8)); S.yaw += clamp(angDiff(S.yaw, Math.atan2(dx, dz)), -3 * dt, 3 * dt);
    move({ x: S.x + dx * k, z: S.z + dz * k }); const h = heightAt(S.x, S.z), l = waterAt(S.x, S.z); S.swim = l !== null && l - h > 0.95; S.y = lerp(S.y, S.swim ? l - 1 : h, Math.min(1, dt * 12));
    S.slope = Math.atan2(heightAt(S.x + Math.sin(S.yaw) * 1.2, S.z + Math.cos(S.yaw) * 1.2) - h, 1.2);
  }
  function ride(dt, input) {
    if (S.free) { getFree(dt); return; }
    if (S.auto && st.energy < 12) st.energy = 12;   // på automatisk resa orkar hästen hela vägen
    if (st.energy < 5 && S.gait > 2) { S.gait = 2; say('tired', `${save.horseName} är trött. Skritta en stund eller ge en morot.`, 10); }
    if (S.jump) {
      const j = S.jump;
      S.steer = lerp(S.steer, input.steer * 0.4, Math.min(1, dt * 8)); S.yaw -= S.steer * 0.5 * dt;
      const p = { x: S.x + Math.sin(S.yaw) * j.v * dt, z: S.z + Math.cos(S.yaw) * j.v * dt };
      const lift = Math.max(0, j.y - topAt(S.x, S.z, S.jy));
      rails(p, S.jy);
      if (bodyHit(p, S, S.yaw, SHAPES.hast, dt, S, lift)) j.v *= Math.max(0, 1 - dt * 5);
      if (slog(p, 0.75, true, lift) && !j.sta) j.v *= Math.max(0, 1 - dt * 5);
      { const k = stopp(p, S, j.y, KLIV.luft, KROPP.hast, HOG.hast, dt); if (k && !j.sta) j.v *= Math.max(0, 1 - dt * 7 * k); }
      if (blockedAt(p.x, p.z)) { p.x = S.x; p.z = S.z; j.v = 0; }
      // Ett staket som passeras i luften ger några poäng, en gång per hopp.
      if (!j.fence) for (const f of SEGS) {
        if (f.fh === undefined) continue;
        const ex = f.x2 - f.x1, ez = f.z2 - f.z1, a0 = (S.x - f.x1) * ez - (S.z - f.z1) * ex, a1 = (p.x - f.x1) * ez - (p.z - f.z1) * ex;
        if (a0 > 0 === a1 > 0) continue;
        const u = ((p.x - f.x1) * ex + (p.z - f.z1) * ez) / (ex * ex + ez * ez);
        if (u < 0 || u > 1) continue;
        j.fence = true; save.jumps++; train('hopp', 1); addPoints(6); cb.points(6, false, S.streak); cb.sfx('shoe');
        say('fence1', 'Snyggt, rakt över staketet!', 30); break;
      }
      crossings(S.x, S.z, p.x, p.z, lift, j.t);
      move(p); S.speed = j.v;
      S.jy = heightAt(S.x, S.z, S.jy);
      const ner = (j.t > 0.05 && paSten(j, S.x, S.z)) || airStep(j, topAt(S.x, S.z, S.jy), !j.fall ? false : steepAt(S.x, S.z, Math.sin(S.yaw), Math.cos(S.yaw), S.jy) < 0, dt); S.y = j.y;
      // Landar man efter ett klarat hinder eller staket får hästen extra fart en kort stund.
      if (ner) { const deep = deepAt(S.x, S.z, S.jy), hard = -j.vy > 9 && !deep; let ok = j.clean || j.fence; S.jump = null; S.jy = undefined; hovKvar(j.y); S.kliv = null; cb.sfx(deep ? 'plask' : 'land'); if (cb.landed) cb.landed(j.fall ? clamp(-j.vy / 14, 0, 1) : 0, deep);
        if (hard) S.speed *= 0.8;
        // Längre i luften än ett vanligt hopp ger poäng, mer ju längre man svävar.
        if (j.air > 1) { const pts = Math.min(40, Math.round(6 + (j.air - 1) * 25)), forr = save.bestAir || 0, rek = forr > 0 && j.air >= forr + 0.05; if (j.air > forr) save.bestAir = Math.round(j.air * 100) / 100;   // det första hoppet är inget rekord, och några hundradelar räknas inte heller
          addPoints(pts); train('hopp', 1); cb.air(pts, j.air, rek); ok = !hard; } if (ok && !j.sta) { S.boost = 1.6; S.speed = Math.min(12.5, S.speed + 1.6); cb.sfx('boost'); } }
      return;
    }
    const up = S.speed > 4 ? KLIV.fort : KLIV.hast, m0 = heightAt(S.x, S.z, hov()), h0 = S.swim ? m0 : Math.max(m0, sta(S.x, S.z, hov(), up)), surf = h0 > m0 + 0.04 || (S.kliv && S.kliv.f > 0.08) ? 'rock' : surfaceAt(S.x, S.z, m0), fx = Math.sin(S.yaw), fz = Math.cos(S.yaw);
    S.surface = surf;
    S.slope = S.swim ? 0 : Math.atan2(heightAt(S.x + fx * 1.2, S.z + fz * 1.2, h0) - m0, 1.2);
    let target = SPEED[S.gait] * clamp(1 - S.slope * 0.7, 0.55, 1.1) * (S.gait === 3 ? (1 + 0.012 * (lv('fart') - 1)) * (0.955 + 0.015 * tl('fart')) : 1);
    if (surf === 'water') target *= 0.55;
    if (S.swim) target = Math.min(target, 2.6);
    // Myren suger tag i hovarna: utanför spängerna går det bara att skritta, och på spängerna går det att trava.
    if (inMyr(S.x, S.z)) { const on = spangDist(S.x, S.z) < 1.6; target = Math.min(target, on ? 4.8 : 1.3); if (!on && S.gait > 1) say('myr', 'Marken är blöt och tung här. Håll dig på spängerna.', 25); }
    // Hängbron är för smal för galopp.
    const dk = deckAt(S.x, S.z, h0), da = dk ? null : deckAt(S.x + fx * 3.5, S.z + fz * 3.5, h0);
    if (dk && dk.d.hang) target = Math.min(target, 3.6); if (da && da.d.hang && S.speed > 6.3) { S.speed = 0.4; S.gait = 0; target = 0; cb.sfx('snort'); say('hang', `${save.horseName} vägrar galoppera ut på hängbron. Ta den i skritt eller trav.`, 6); }
    // Full fart: håller man spaken längst ut, eller W eller Shift, i två sekunder sträcker hästen ut.
    { const pa = input.full && S.gait === 3 && !S.auto && !S.spook && target > 6; S.fullT = pa ? (S.fullT || 0) + dt : 0; const f = S.fullT > 2; if (f && !S.full) { cb.sfx('boost'); if (cb.full) cb.full(); } S.full = f; if (f) target *= 1.43; }
    if (S.boost > 0) { S.boost -= dt; if (S.gait >= 2 && !S.full) target *= 1.28; }
    target = Math.min(target, 14);
    S.speed += clamp(target - S.speed, -5.5 * dt, 3.2 * dt);
    // Uppe i bergen ylar vargarna. Då blir hästen rädd, vänder och galopperar ner mot dalen av sig själv,
    // och först en bit ner går den att styra igen.
    const rr = Math.hypot(S.x, S.z);
    if (!S.spook && rr > LIMIT) { S.wolfT = (S.wolfT || 0) + dt; if (rr > LIMIT + 26 || S.wolfT > 5) { S.spook = { t: 0 }; S.wolfT = 0; S.streak = 0; cb.sfx('wolf'); if (cb.spook) cb.spook(); msgT.wolf = -99; say('wolf', `Vargar ylar uppe i bergen! ${save.horseName} blir rädd och vänder.`, 0); } }
    else if (!S.spook) S.wolfT = Math.max(0, (S.wolfT || 0) - dt);
    let steerIn = input.steer;
    if (S.spook) { S.spook.t += dt; S.gait = 3; S.boost = Math.max(S.boost, 0.3);
      steerIn = clamp(-angDiff(S.yaw, Math.atan2(-S.x, -S.z)) * 1.8, -1, 1);
      if (rr < LIMIT - 70 || S.spook.t > 14) { S.spook = null; S.gait = 2; msgT.calm = -99; say('calm', `${save.horseName} lugnar sig. Du styr igen.`, 0); } }
    S.steer = lerp(S.steer, steerIn, Math.min(1, dt * 8));
    const g = S.speed < 0.15 ? 0 : S.speed < 2.9 ? 1 : S.speed < 6.3 ? 2 : 3;
    S.yaw -= S.steer * TURN[g] * (S.full ? 0.9 : 1) * (1 + 0.03 * (lv('smid') - 1)) * (0.88 + 0.04 * tl('smid')) * dt;
    if (S.speed > 2.9 && Math.abs(S.steer) > 0.35) train('smid', Math.abs(S.steer) * dt / 6);
    const p = { x: S.x + Math.sin(S.yaw) * S.speed * dt, z: S.z + Math.cos(S.yaw) * S.speed * dt };
    // Strömmen i floden för hästen med sig när den simmar.
    if (S.swim) { const c = currentAt(S.x, S.z); if (c) { p.x += c.x * dt; p.z += c.z * dt; } if (tooStrong(p.x, p.z, fx, fz)) { p.x = S.x; p.z = S.z; S.speed = Math.min(S.speed, 0.4); say('strom', 'Strömmen är för stark här vid högvatten. Vänta på ebben.', 8); } }
    if (!S.swim && !dk && (edge(h0) || skutt(h0))) return;
    rails(p, h0); ebbStop(p, S, h0);
    // Stup stoppar hästen både uppifrån och nerifrån.
    { const mx = p.x - S.x, mz = p.z - S.z, ml = Math.hypot(mx, mz); if (ml > 1e-5 && !S.swim && !dk) { const g = steepAt(S.x, S.z, mx / ml, mz / ml, m0);
      if (g) { p.x = S.x; p.z = S.z; S.speed = Math.min(S.speed, 0.5); if (S.gait > 1) { S.gait = 1; cb.sfx('snort'); } stupStuck(dt);
        const vd = Math.hypot(S.x - VOLC.x, S.z - VOLC.z); if (g < 0 && vd < VOLC.rim + 12) say('glod', `${save.horseName} vägrar gå ner i glöden.`, 8); else say('stup', g < 0 ? (daring(flight(newJump(0.6, h0), S.x, S.z, S.yaw, 8, h0)) ? `${save.horseName} stannar vid kanten. Ta fart och hoppa om du vill ner.` : `${save.horseName} stannar vid kanten. Det är för högt att hoppa här.`) : 'Det är för brant här. Leta efter en annan väg.', 8); } } }
    if (dynHit(p, 0.8)) S.speed -= S.speed * Math.min(1, dt * 4);
    // Djur går det inte att rida igenom. Snuddar man vid ett glider hästen förbi, men rakt på tvärstannar den.
    { const mx = p.x - S.x, mz = p.z - S.z, ml = Math.hypot(mx, mz), B = bodyHit(p, S, S.yaw, SHAPES.hast, dt, S);
      if (B && ml > 1e-5) { const k = ((p.x - S.x) * mx + (p.z - S.z) * mz) / (ml * ml); if (k < 0.45) { if (S.speed > 2.9) { cb.sfx('snort'); S.gait = Math.min(S.gait, 1); } S.speed = Math.min(S.speed, 0.7); } else S.speed -= S.speed * Math.min(1, dt * 2); } }
    // En sten som är för hög att kliva upp på. Rakt på tvärstannar hästen, snett på glider den längs med.
    { const k = stopp(p, S, S.swim ? S.y : h0, up, KROPP.hast, HOG.hast, dt); if (k > 0.3) { if (S.speed > 3.5) cb.sfx('snort'); S.speed = Math.min(S.speed, k > 0.85 ? 0.4 : 2.5); if (k > 0.85 && S.gait > 1) S.gait = 1; } else if (k) S.speed -= S.speed * Math.min(1, dt * 3 * k); }
    if (slog(p, 0.75)) {
      if (hitInfo.jump >= 0 && S.speed > 1.2) {
        S.speed = 0; S.gait = 0; S.streak = 0; cb.sfx('snort');
        say('refuse', touch ? 'Hästen stannade framför hindret. Håll in hoppa och släpp strax innan ni är framme.' : 'Hästen stannade framför hindret. Håll in mellanslag och släpp strax innan ni är framme.', 4);
      } else S.speed -= S.speed * Math.min(1, dt * 3);
    }
    const b = blockedAt(p.x, p.z);
    if (b) {
      p.x = S.x; p.z = S.z; S.speed = Math.min(S.speed, 0.6);
      if (b === 'deep') say(b, 'Vattnet är för djupt här.', 6);
    }
    move(p);
    // I djupt vatten simmar hästen, med bara huvud och rygg över ytan.
    const mk = heightAt(S.x, S.z, h0), hh = S.swim && stenTopp(S.x, S.z, S.y, 0.3) < S.y ? mk : sta(S.x, S.z, h0, up), wl = waterAt(S.x, S.z), sw = wl !== null && wl - hh > 0.95;
    if (sw && !S.swim) say('swim', `${save.horseName} simmar!`, 20);
    // Ut över kanten på en sten: hästen hoppar ner i stället för att sjunka rakt ner.
    if (!sw && !S.swim && h0 > m0 + 0.3 && h0 - hh > 0.9) { const j = { ...newJump(0, h0), fall: true, edge: true, vy: 0, t: 0.5, v: clamp(S.speed, 2.4, 12.5) }; S.jump = j; S.jy = mk; S.charge = -1; return; }
    S.swim = sw; if (sw) { S.y = lerp(S.y, wl - 1.0, Math.min(1, dt * 4)); S.kliv = null; } else { S.y = kliv(dt, hh, mk); hovKvar(hh); }
    if ((inSpring(S.x, S.z) || caveSpring(S.x, S.z, S.y)) && S.speed < 1.5) { S.springT = (S.springT || 0) + dt; if (S.springT > 2) { st.energy = clamp(st.energy + (S.cave ? 25 : 9) * dt, 0, 100); st.clean = clamp(st.clean + 7 * dt, 0, 100); say('kalla', `${save.horseName} njuter i det varma vattnet och får nya krafter.`, 60); } } else S.springT = 0;
  }
  // Strandgrottan: när havet står högt slår vågorna mot öppningen, och då kommer man inte in. Ut kommer man alltid.
  function ebbStop(p, o, y) { const q = caveAt(p.x, p.z, y); if (!q || !q.c.ebb || tideInfo().level < q.c.ebb || q.s < q.c.mouth - 2.5 || q.s > q.c.mouth + 2) return; const a = caveAt(o.x, o.z, y); if (a && a.s >= q.s) return;
    p.x = o.x; p.z = o.z; if (S.mode === 'ride') S.speed = Math.min(S.speed, 0.4); say('ebbgrotta', 'Vågorna slår in i grottan. Vänta på ebben.', 8); }
  // Tornens trappor: ett steg får inte vara för högt, varken upp eller ner. Går det inte rakt fram glider man längs kanten.
  function climb(p) { const ok = (x, z) => Math.abs(heightAt(x, z, S.fy) - S.fgy) < 0.85, x = p.x, z = p.z; if (S.fgy === undefined) S.fgy = S.fy; if (ok(x, z)) return; if (ok(x, S.fz)) { p.z = S.fz; return; } if (ok(S.fx, z)) { p.x = S.fx; return; } p.x = S.fx; p.z = S.fz; }
  // Det som händer på platserna ute i områdena.
  function sites(dt) {
    const rd = S.mode === 'ride', x = rd ? S.x : S.fx, z = rd ? S.z : S.fz, y = rd ? S.y : S.fy; S.cave = S.inside ? 0 : caveDark(x, z, y); if (S.inside) return;
    // Rastplatserna: hästen blir pigg av att stå still. Från tom till full på tio sekunder.
    if (S.speed < 0.3) { const r = restAt(S.x, S.z); if (r) { if (st.energy < 99) say('rast', `${save.horseName} vilar, dricker och blir pigg igen.`, 60); st.energy = clamp(st.energy + 10 * dt, 0, 100); } }
    if (!rd && nearTower(x, z)) { const t = towerAt(x, z); if (t && t.top && !save.towers.includes(t.t.id)) { save.towers.push(t.t.id); cb.sfx('good'); cb.tower(t.t); cb.saveSoon(); } }
    if (y < 8 && !save.chests.includes('strand') && Math.hypot(x - CHEST.x, z - CHEST.z) < 3.4 && caveAt(x, z, y)) { save.chests.push('strand'); cb.chest(); cb.saveSoon(); }
    { const c = inChurch(x, z); if (c && !S.church) cb.bell(1); S.church = c; }
    // Stencirkeln på natten: stenarna tänds i tur och ordning, och den som rider samma varv får hästskor en gång om dagen.
    const g = S.ring, dr = Math.hypot(x - RING.x, z - RING.z);
    if (NIGHT.value < 0.5 || dr > 45 || !rd) { g.lit = 0; g.t = 0; }
    else { if (dr < 24) say('ringtips', 'Stenarna lyser i tur och ordning. Rid förbi dem i samma ordning.', 90); if (g.lit > 0) { g.t += dt; if (g.t > 25) { g.lit = 0; g.t = 0; } }
      const s = STONES[g.lit]; if (s && Math.hypot(x - s.x, z - s.z) < 5.6) { g.lit++; g.t = 0; cb.sfx('stone' + g.lit);
        if (g.lit === STONES.length) { if (!save.q.ring) { save.q.ring = 1; save.shoes += 10; cb.sfx('good'); addXp(6); cb.saveSoon(); say('ringok' + S.time, 'Stenarna sjunger! Du red hela varvet i rätt ordning. +10 hästskor', 0); } else say('ringigen', 'Hela varvet i rätt ordning! Du har redan fått dagens hästskor.', 5); g.done = 4; } }
      if (g.done > 0) { g.done -= dt; if (g.done <= 0) { g.lit = 0; g.t = 0; } } }
  }
  // ---------- Gå fram till hästen och sitt upp ----------
  // Kan den som går ta steget från (x, z) på höjden h till (X, Z)? Ger höjden där, eller null om något är i vägen.
  let walls = SEGS;   // väggar och staket i närheten medan en väg räknas ut
  function footStep(x, z, h, X, Z2) {
    if (stenVag(X, Z2, h, KLIV.fot, HOG.fot)) return null;
    const dx = X - x, dz = Z2 - z, l = Math.hypot(dx, dz) || 1, p = { x: X, z: Z2 }, H = sta(X, Z2, h, KLIV.fot);
    if (slog(p, 0.42, false, 0, walls) || Math.hypot(X, Z2) > LIMIT || depthAt(X, Z2, H) > 1.1) return null;
    p.x = X; p.z = Z2; if (rails(p, h, 0.55) && Math.hypot(p.x - X, p.z - Z2) > 0.05) return null;
    if (nearTower(X, Z2)) return Math.abs(H - h) < 0.85 ? H : null;
    if (!deckAt(x, z, h)) { const g = cliffAt(x, z, dx / l, dz / l, h); if ((g > 1.2 || g < -1.5) && !deckAt(x + dx / l * 1.4, z + dz / l * 1.4, h)) return null; }
    return H;
  }
  // Avstånd i sidled och längs med hästen, så att vägen går runt den och inte genom den.
  const inHorse = (x, z) => { const dx = x - S.x, dz = z - S.z, s = Math.sin(S.yaw), c = Math.cos(S.yaw); return Math.abs(dx * c - dz * s) < 0.7 && Math.abs(dx * s + dz * c - 0.22) < 1.7; };
  function footLine(a, b) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 0.45)), from = inHorse(a.x, a.z); let x = a.x, z = a.z, h = a.h;
    for (let i = 1; i <= n; i++) { const X = lerp(a.x, b.x, i / n), Z2 = lerp(a.z, b.z, i / n); if (!from && inHorse(X, Z2)) return null; h = footStep(x, z, h, X, Z2); if (h === null) return null; x = X; z = Z2; }
    return { x, z, h };
  }
  // Vägen fram till hästens sida: rakt fram om det går, annars runt staket och hus. Hittas ingen väg blir svaret null.
  function pathToHorse() {
    const R = 140; walls = SEGS.filter(w => Math.min(w.x1, w.x2) < S.fx + R && Math.max(w.x1, w.x2) > S.fx - R && Math.min(w.z1, w.z2) < S.fz + R && Math.max(w.z1, w.z2) > S.fz - R);
    const a = { x: S.fx, z: S.fz, h: S.fy }, c = Math.cos(S.yaw), s = Math.sin(S.yaw);
    const goals = [1, -1].map(k => ({ x: S.x + c * 1.1 * k, z: S.z - s * 1.1 * k })).filter(g => !slog({ ...g }, 0.35)).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z));
    if (goals[0] && footLine(a, goals[0])) return [goals[0]];
    const G = 0.75, key = (i, j) => i * 4096 + j, seen = new Map(), open = [], left = (x, z) => Math.max(0, Math.hypot(x - S.x, z - S.z) - 1.1);
    const push = n => { let i = open.push(n) - 1; while (i) { const u = (i - 1) >> 1; if (open[u].f <= n.f) break; open[i] = open[u]; i = u; } open[i] = n; };
    const pop = () => { const top = open[0], n = open.pop(); if (open.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= open.length) break; if (k + 1 < open.length && open[k + 1].f < open[k].f) k++; if (open[k].f >= n.f) break; open[i] = open[k]; i = k; } open[i] = n; } return top; };
    const first = { ...a, i: 0, j: 0, g: 0, f: left(a.x, a.z), up: null }; push(first); seen.set(key(0, 0), 0);
    const straighten = all => {
      const out = []; let at = a;   // räta ut vägen: hoppa över punkter som det går att gå rakt förbi
      for (let i = 0; i < all.length;) { let k = Math.min(all.length - 1, i + 24); while (k > i && !footLine(at, all[k])) k--; at = { ...all[k], h: all[k].h === undefined ? S.y : all[k].h }; out.push({ x: at.x, z: at.z }); i = k + 1; }
      return out;
    };
    const trail = q => { const all = []; for (let w = q; w.up; w = w.up) all.unshift(w); return all; };
    let close = null, cd = 2.6;   // går det inte att komma ända fram, till exempel för ett staket, räcker det att nå hästen därifrån
    for (let n = 0; open.length && n < 20000; n++) {
      const q = pop(); if (q.g > seen.get(key(q.i, q.j))) continue;
      const end = goals.find(g => Math.hypot(g.x - q.x, g.z - q.z) < 1.2 && footLine(q, g));
      if (end) return straighten([...trail(q), end]);
      const dh = Math.hypot(q.x - S.x, q.z - S.z); if (q.up && dh < cd) { cd = dh; close = q; }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue; const i = q.i + di, j = q.j + dj, g = q.g + G * Math.hypot(di, dj), k = key(i, j), was = seen.get(k); if (was !== undefined && was <= g) continue;
        const x = a.x + i * G, z = a.z + j * G; if (Math.abs(x - a.x) > R - 2 || Math.abs(z - a.z) > R - 2) continue; if (inHorse(x, z) && !inHorse(q.x, q.z)) continue;
        const h = footStep(q.x, q.z, q.h, x, z); if (h === null) continue;
        seen.set(k, g); push({ x, z, h, i, j, g, f: g + left(x, z), up: q });
      }
    }
    return close && straighten(trail(close));
  }
  // Utrustningen som sitter på hästen är st.tk (siffrorna finns i tackmesh.js). Sitter man upp på en osadlad häst sadlas den i samma stund.
  const FULL = 55; if (st.tk === undefined) st.tk = FULL;
  const atHome = () => atStable(S.x, S.z) || (Math.abs(S.x - HOME.x) < HOME.hw && Math.abs(S.z - HOME.z) < HOME.hd);
  let tackT = 0, girthT = 0;
  function tickTack(dt, moving, g) { tackT += dt; if (S.mode === 'ride') { if (moving) { st.td = Math.min(1, (st.td || 0) + (dt * g) / 5400); if (st.gl) { girthT += dt; if (girthT > 14 && girthT < 900) { girthT = 1000; S.girth = true; cb.sfx('leather'); say('gjord', `${save.horseName} blåste upp sig när du sadlade. Spänn gjorden ett hål till.`, 0); } } } return; }
    S.girth = false; if (tackT < 1) return; tackT = 0;   // går man ifrån hästen hemma sadlas den av och får vila
    if (st.tk === FULL && atHome() && !S.called && !S.hmove && (S.inside || Math.hypot(S.fx - S.x, S.fz - S.z) > 24)) { st.tk = save.look.rug && save.look.rug !== 'inget' ? 8 : 0; st.gl = 0; cb.tack(); cb.saveSoon(); } }
  function mountUp() { if (st.tk !== FULL) { st.tk = FULL; st.gl = 0; cb.sfx('leather'); } girthT = 0; S.mode = 'ride'; S.called = false; S.react = null; S.hmove = null; S.goMount = null; S.speed = 0; S.gait = 0; }
  const cantReach = () => { S.goMount = null; say('far', 'Gå närmare hästen, eller ropa på den.', 3); };
  // Ett steg på väg mot hästen. Ger riktning och fart, eller null när man är framme eller har gett upp.
  function mountWalk(dt) {
    const m = S.goMount, near = nearHorse();
    if (!m.pts || Math.hypot(S.x - m.hx, S.z - m.hz) > 0.6) { m.pts = pathToHorse(); m.hx = S.x; m.hz = S.z; m.i = 0; m.best = 1e9; m.still = 0; if (!m.pts) { if (near) mountUp(); else cantReach(); return null; } }
    let p = m.pts[m.i], d = Math.hypot(p.x - S.fx, p.z - S.fz);
    if (d < (m.i < m.pts.length - 1 ? 0.3 : 0.25)) { if (++m.i >= m.pts.length) { mountUp(); return null; } p = m.pts[m.i]; d = Math.hypot(p.x - S.fx, p.z - S.fz); m.best = 1e9; }
    // Står man och stångar mot något räknas vägen om en gång. Hjälper inte det ger man upp.
    if (d < m.best - 0.05) { m.best = d; m.still = 0; } else if ((m.still += dt) > 1) { if (near) { mountUp(); return null; } if (m.again) { cantReach(); return null; } m.again = true; m.pts = null; return null; }
    return { dx: p.x - S.fx, dz: p.z - S.fz, sp: Math.hypot(S.x - S.fx, S.z - S.fz) > 7 ? 5 : 1.9 };   // långt bort springer man, nära går man
  }
  function foot(dt, input, camYaw) {
    const len = Math.hypot(input.mx, input.my), busy = !!S.react;
    // Styr man själv avbryts promenaden till hästen. Höll man redan i spaken när man klickade räknas det först när man har släppt.
    if (S.goMount) { if (S.inside || S.hmove) S.goMount = null; else if (len <= 0.1) S.goMount.held = false; else if (!S.goMount.held) S.goMount = null; }
    const go = S.goMount && !busy ? mountWalk(dt) : null; if (S.mode === 'ride') return;
    if (busy && S.ft) { const k = Math.min(1, dt * 7); S.fx = lerp(S.fx, S.ft.x, k); S.fz = lerp(S.fz, S.ft.z, k); S.fyaw += angDiff(S.fyaw, S.ft.yaw) * k; }
    // Gång och löpning: Shift på datorn, eller hur långt man drar spaken på mobilen. Inomhus springer man lugnare.
    const rk = input.runK !== undefined ? input.runK : input.run ? 1 : 0, top = S.inside ? 3.4 : 6.4;
    const sp = go ? go.sp : len > 0.1 && !busy && !S.goMount ? lerp(1.9, top, rk) * Math.min(1, len * 2) : 0;
    S.fspeed = lerp(S.fspeed, sp, Math.min(1, dt * (sp > S.fspeed ? 5 : 10)));
    if (sp > 0) {
      const s = Math.sin(camYaw), c = Math.cos(camYaw), dx = go ? go.dx : s * input.my - c * input.mx, dz = go ? go.dz : c * input.my + s * input.mx;
      S.fyaw += angDiff(S.fyaw, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      const p = { x: S.fx + Math.sin(S.fyaw) * S.fspeed * dt, z: S.fz + Math.cos(S.fyaw) * S.fspeed * dt };
      rails(p, S.fy, 0.55); ebbStop(p, { x: S.fx, z: S.fz }, S.fy); if (!S.inside && nearTower(p.x, p.z)) climb(p); else { const mx = p.x - S.fx, mz = p.z - S.fz, ml = Math.hypot(mx, mz); if (!S.inside && ml > 1e-5 && !deckAt(S.fx, S.fz, S.fy)) { const g = cliffAt(S.fx, S.fz, mx / ml, mz / ml, S.fy); if ((g > 1.2 || g < -1.5) && !deckAt(S.fx + mx / ml * 1.4, S.fz + mz / ml * 1.4, S.fy)) { p.x = S.fx; p.z = S.fz; } } }
      if (!S.inside) { dynHit(p, 0.35); bodyHit(p, { x: S.fx, z: S.fz }, S.fyaw, SHAPES.folk, dt, null); stopp(p, { x: S.fx, z: S.fz }, S.fgy === undefined ? S.fy : S.fy, KLIV.fot, KROPP.fot, HOG.fot, dt); } slog(p, 0.35);   // den egna hästen och alla andra djur tar emot
      if (S.inside || !blockedAt(p.x, p.z, true)) { S.fx = p.x; S.fz = p.z; }
    }
    if (S.fj >= 0) { S.fj += dt / 0.55; if (S.fj > 1) S.fj = -1; }
    { const los = S.fgy === undefined || Math.abs(S.fgy - S.fy) > 6, y0 = los ? S.fy : S.fgy, hopp = S.fj >= 0 ? Math.sin(Math.PI * S.fj) * 0.6 : 0, ny = S.inside ? heightAt(S.fx, S.fz, y0) : sta(S.fx, S.fz, y0, KLIV.fot + hopp), steg = ny - y0;
      // Ett steg upp på eller ner från en sten tas mjukt.
      S.fsl = los || S.inside ? 0 : clamp((S.fsl || 0) - (Math.abs(steg) > 0.12 ? steg : 0), -4, 4) * Math.exp(-dt * 11); S.fgy = ny; S.fy = ny + S.fsl + hopp; }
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
        rails(p, S.y); dynHit(p, 0.8); bodyHit(p, S, S.yaw, SHAPES.hast, dt, S); stopp(p, S, hov(), KLIV.hast, KROPP.hast, HOG.hast, dt); slog(p, 0.75);
        if (!blockedAt(p.x, p.z, true)) { S.x = p.x; S.z = p.z; }
      }
    }
    if (S.hmove) {
      const m = S.hmove, dx = m.x - S.x, dz = m.z - S.z, d = Math.hypot(dx, dz);
      if (d < 0.2) {
        const t = angDiff(S.yaw, m.yaw); S.yaw += clamp(t, -3 * dt, 3 * dt); S.speed = Math.abs(t) > 0.1 ? 0.6 : 0;
        if (Math.abs(t) <= 0.1) { S.x = m.x; S.z = m.z; S.hmove = null; if (m.then) m.then(); }
      } else { S.yaw += clamp(angDiff(S.yaw, Math.atan2(dx, dz)), -3.5 * dt, 3.5 * dt); const sp = d > 6 ? 4.4 : 1.7; S.speed = sp; const k = Math.min(1, (sp * dt) / d); S.x += dx * k; S.z += dz * k; }   // långt bort travar hästen dit, nära går den
    }
    if (!S.called && !S.hmove) S.speed = Math.max(0, S.speed - 6 * dt);
    { const h = S.inside ? heightAt(S.x, S.z, S.y) : sta(S.x, S.z, hov(), KLIV.hast); S.y = S.inside ? h : kliv(dt, h, heightAt(S.x, S.z, h)); hovKvar(h); } S.slope = 0;
    S.surface = surfaceAt(S.fx, S.fz, S.fy);
  }
  // Banorna ute i områdena. Strandgaloppen går mellan två flaggor åt valfritt håll, Skogsslingan börjar och slutar i samma port.
  function trackDone(t) {
    const k = S.tk, tid = Math.round((k.t + k.faults * 4) * 10) / 10, best = save.best[t.id], f = k.faults ? ` med ${k.faults} rivning${k.faults > 1 ? 'ar' : ''}` : '';
    k.id = null;
    if (!best || tid < best) { save.best[t.id] = tid; save.shoes += t.pay; cb.sfx('good'); say('tkdone', `Nytt rekord på ${t.name}: ${fmtTime(tid)}${f}! Du får ${t.pay} hästskor.`, 0); }
    else say('tkdone', `${t.name} klar på ${fmtTime(tid)}${f}. Rekordet är ${fmtTime(best)}.`, 0);
    addXp(5); cb.saveSoon();
  }
  function trackStop() { if (S.tk.id) { S.tk.id = null; say('ccancel', 'Banan avbröts.', 0); } }
  function tracks(dt) {
    const k = S.tk, x0 = S.tkx, z0 = S.tkz, x = S.x, z = S.z; S.tkx = x; S.tkz = z;
    if (S.mode !== 'ride' || S.auto || S.inside) { trackStop(); return; }
    if (k.id) { const t = k.id === 'skog' ? SKOG : STRAND; k.t += dt; if (k.t > 480 || trackAway(t, x, z) > (t === SKOG ? 60 : 110)) trackStop(); }
    if (x0 === undefined || Math.hypot(x - x0, z - z0) > 6) return;
    const start = (t, from) => { Object.assign(k, { id: t.id, next: 1, t: 0, faults: 0, from }); cb.sfx('soft'); };
    if (z > 1400 && x > 0 && x < 900) {
      const P = STRAND.pts;
      [P[0], P[P.length - 1]].forEach((p, i) => {
        if (x0 > p[0] === x > p[0] || z < p[1] - 26 || z > p[1] + 95) return;
        const ut = i ? x > p[0] : x < p[0];
        if (!ut) { start(STRAND, i); say('tkstart', 'Strandgaloppen är startad. Galoppera längs stranden till flaggorna.', 0); }
        else if (k.id === 'strand') { if (k.from !== i) trackDone(STRAND); else trackStop(); }
      });
    } else {
      const g = SKOG.gate, nx = Math.sin(g[2]), nz = Math.cos(g[2]), a0 = (x0 - g[0]) * nx + (z0 - g[1]) * nz, a1 = (x - g[0]) * nx + (z - g[1]) * nz;
      if (Math.abs(a1) > 6 || a0 > 0 || a1 <= 0 || Math.abs((x - g[0]) * nz - (z - g[1]) * nx) > 3.6) return;
      if (k.id === 'skog' && k.next > SKOG.jumps.length) trackDone(SKOG);
      else if (k.id === 'skog' && k.next > 1) say('tkmiss', `Stock nummer ${k.next} är kvar.`, 2);
      else { start(SKOG, 0); say('tkstart', 'Skogsslingan är startad. Hoppa de åtta stockarna i nummerordning.', 0); }
    }
  }
  function activities(dt) {
    tracks(dt);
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
    st.energy = clamp(st.energy + [0.45, 0.12, -0.07, S.full ? -0.5 : -0.36][g] * (g >= 2 ? (1 - 0.035 * (lv('kond') - 1)) * (1.12 - 0.04 * tl('kond')) : 1) * dt, 0, 100);
    st.mood = clamp(st.mood - 0.012 * dt, 0, 100);
    const surf = S.mode === 'ride' ? S.surface : 'grass';
    tickCare(dt, moving, g, surf); tickTack(dt, moving, g);
  }
  function pickups() {
    if (S.inside) return;
    {
      const qx = S.mode === 'ride' ? S.x : S.fx, qz = S.mode === 'ride' ? S.z : S.fz;
      for (let i = S.finds.length - 1; i >= 0; i--) {
        const f = S.finds[i];
        if (Math.hypot(qx - f.x, qz - f.z) > 2.3) continue;
        S.finds.splice(i, 1); save.found.push(f.id); save.shoes++;
        const all = save.found.length >= collectList().length; if (all) save.shoes += 5;
        cb.sfx('good'); cb.find(f.id); cb.saveSoon();
        say('find' + f.id, all ? `${f.name}! Samlarboken är full. +6 hästskor` : `Nytt i samlarboken: ${f.name}. +1 hästsko`, 0);
      }
      const qy = S.mode === 'ride' ? S.y : S.fy;
      for (const p of PLACES) if (!save.places.includes(p.id) && Math.hypot(qx - p.x, qz - p.z) < p.r && (p.y === undefined || Math.abs(qy - p.y) < 3)) { save.places.push(p.id); save.shoes += 5; cb.sfx('good'); cb.saveSoon(); say('pl' + p.id, `Du har hittat en hemlig plats: ${p.name}. +5 hästskor`, 0); }
      if (S.mode === 'ride') for (const t of TRAILS) {
        const i = S.tr[t.id], pt = t.pts[i];
        if (Math.hypot(qx - pt[0], qz - pt[1]) > 12) continue;
        if (i + 1 < t.pts.length) { S.tr[t.id] = i + 1; cb.sfx('soft'); say('tr' + t.id + i, `${t.name}: skylt ${i + 1} av ${t.pts.length}. Rid vidare till nästa skylt.`, 0); }
        else {
          S.tr[t.id] = 0; save.stamps[t.id] = (save.stamps[t.id] || 0) + 1;
          const d = dayNumber(), first = save.stampDay[t.id] !== d; save.stampDay[t.id] = d; if (first) save.shoes += t.pay;
          cb.sfx('good'); addXp(6); cb.saveSoon(); say('trd' + t.id + S.time, `${t.name} är riden! Du fick en stämpel i ridboken${first ? ` och ${t.pay} hästskor` : ''}.`, 0);
        }
      }
    }
    const px = S.mode === 'ride' ? S.x : S.fx, pz = S.mode === 'ride' ? S.z : S.fz;
    // Äppellunden: en gång om dagen kan man plocka äpplen till hästen.
    { const o = PLACES[5]; if (o && !save.q.apples && Math.hypot(px - o.x, pz - o.z) < o.r - 4) { save.q.apples = 1; save.carrots = Math.min(10, save.carrots + 4); st.mood = Math.min(100, st.mood + (horseTraits(save).treat === 'Äpplen' ? 30 : 10)); cb.sfx('good'); say('apples', 'Du plockade äpplen till hästen. +4 godbitar', 0); cb.saveSoon(); } }
    for (let i = S.shoes.length - 1; i >= 0; i--) {
      const s = S.shoes[i];
      if (Math.hypot(px - s.x, pz - s.z) < 2.6 && (!s.deep || Math.abs((S.mode === 'ride' ? S.y : S.fy) - s.y) < 3)) {
        S.shoes.splice(i, 1); save.collected.push(s.id); save.shoes += s.v; save.shoesFound++;
        cb.sfx(s.v >= 10 ? 'good' : 'shoe'); cb.pick(s);
        say('shoe' + s.id, `${SHOE_NAME[s.v] || 'En hästsko'}! +${s.v}`, 0);
        cb.shoes(S.shoes); cb.saveSoon();
      }
    }
  }
  refreshShoes();
  return { S, buyXp, riderXp, bond: addXp, nearHorse, nearFeed,
    gaitUp() {
      if (S.mode !== 'ride' || S.jump) return;
      const max = st.energy < 5 ? 2 : 3;
      if (S.gait >= max && max === 2) say('tired', `${save.horseName} är trött. Skritta en stund eller ge en morot.`, 10);
      S.gait = Math.min(max, S.gait + 1);
    },
    gaitDown() { if (S.mode === 'ride' && !S.jump) S.gait = Math.max(0, S.gait - 1); },
    halt() { if (S.mode === 'ride' && !S.jump) S.gait = 0; },
    // Öppnar en Pony Box. Slumpen avgör nivån, och saker man redan har kommer inte igen.
    openBox(free = false, rnd = Math.random) {
      // Pony Box öppnas med en boxnyckel. Nycklar går bara att tjäna i spelet och kan aldrig köpas, varken för hästskor eller pengar.
      // Den allra första är en present och kostar ingen nyckel.
      if (!free && !(save.keys >= 1)) return null;
      if (!free) save.keys--; save.boxes++; save.pity++; riderXp(15);
      let r = rnd() * 100, tier = 'c';
      for (const t of BOX.tiers) { if (r < t[2]) { tier = t[0]; break; } r -= t[2]; }
      if (save.pity >= BOX.pity && (tier === 'c' || tier === 'u')) tier = 'r';
      if (tier !== 'c' && tier !== 'u') save.pity = 0;
      const T = BOX.tiers.find(t => t[0] === tier), pool = boxPool(tier).filter(o => !save.owned.includes(o.key + ':' + o.it.id));
      let res;
      if (tier === 'c' && (rnd() < 0.4 || !pool.length)) { const n = 3 + Math.floor(rnd() * 4); save.carrots += n; res = { tier, T, kind: 'carrots', n }; }
      else if (!pool.length) { save.shoes += T[4]; res = { tier, T, kind: 'shoes', n: T[4] }; }
      else { const o = pool[Math.floor(rnd() * pool.length)]; save.owned.push(o.key + ':' + o.it.id); res = { tier, T, kind: 'item', key: o.key, it: o.it }; }
      cb.saveSoon(); return res;
    },
    // En sko som någon annan plockat och som nu har hunnit försvinna.
    expireShoe(id) { const i = S.shoes.findIndex(s => s.id === id); if (i >= 0) { S.shoes.splice(i, 1); save.collected.push(id); cb.shoes(S.shoes); } },
    nearDoor, nearShop, nearStation, vcost: vcostOf,
    nearNpc,
    chargeStart() { if (S.mode === 'foot') { if (S.fj < 0 && !S.react) S.fj = 0; return; } if (S.mode === 'ride' && !S.jump && S.charge < 0) S.charge = 0; },
    chargeRelease() { if (S.charge < 0) return false; const c = S.charge; S.charge = -1; return doJump(chargePower(c)); },
    jump(power = 1) { return doJump(power); },
    // Klick på den egna hästen: ryttaren går fram till den och sitter upp.
    goMount(held) {
      if (S.mode !== 'foot' || S.inside || S.hmove) return false;
      if (Math.hypot(S.fx - S.x, S.fz - S.z) > 60) { cantReach(); return false; }
      S.called = false; S.goMount = { pts: null, held: !!held, again: false }; return true;
    },
    action(kind) {
      if (kind === 'wave') { S.wave = 0; return true; }
      // Avbryt en pågående bana eller ett varv.
      if (kind === 'abort') { trackStop(); if (S.course.active) { S.course.active = false; say('ccancel', 'Banan avbröts.', 0); } if (S.lap.active) { S.lap.active = false; say('lcancel', 'Varvet avbröts.', 0); } return true; }
      if (kind === 'toggle') {
        if (S.mode === 'ride') {
          if (S.swim) { say('swimoff', 'Rid upp på land innan du sitter av.', 3); return false; }
          if (S.jump || S.speed > 0.4) { S.gait = 0; say('stop', 'Hästen stannar. Tryck igen för att sitta av.', 3); return false; }
          const p = { x: S.x + Math.cos(S.yaw) * 1.25, z: S.z - Math.sin(S.yaw) * 1.25 };
          slog(p, 0.35); const fh = sta(p.x, p.z, hov(), KLIV.fot);
          S.mode = 'foot'; S.gait = 0; S.speed = 0; S.fx = p.x; S.fz = p.z; S.fy = S.fgy = fh; S.fsl = 0; S.fyaw = S.yaw; S.fspeed = 0;
          S.course.active = false; S.lap.active = false;
          return true;
        }
        if (S.inside) { say('noride', 'Led ut hästen ur stallet innan du sitter upp.', 3); return false; }
        if (!nearHorse()) { say('far', 'Gå närmare hästen, eller ropa på den.', 3); return false; }
        mountUp();
        return true;
      }
      if (S.mode !== 'foot') return false;
      if (kind === 'door') {
        const r = nearDoor();
        if (!r) return false;
        if (S.inside) {
          S.fx = S.ret.x; S.fz = S.ret.z; S.fyaw = S.ret.yaw; S.inside = null; cb.enter(null);
        } else {
          // Hästen följer med in i stallet om den står nära porten. In i stugorna följer den aldrig med.
          S.ret = { x: r.out.x, z: r.out.z, yaw: r.out.yaw }; S.inside = r; S.fx = r.ox; S.fz = r.oz - r.hd + 1.4; S.fyaw = 0; S.called = false; S.react = null; cb.enter(r);
        }
        S.fy = heightAt(S.fx, S.fz, S.y); S.fspeed = 0;
        return true;
      }
      if (kind === 'shop') {
        if (!nearShop()) return false;
        if (save.carrots >= 10) { say('shopfull', 'Du har redan tio morötter med dig.', 2); return false; }
        if (save.shoes < 1) { say('shoppoor', 'Fem morötter kostar en hästsko. Leta efter hästskor ute i världen.', 2); cb.sfx('no'); return false; }
        save.shoes--; buyXp(1); save.carrots = Math.min(10, save.carrots + 5); cb.sfx('good'); say('shopok' + save.carrots, 'Du köpte fem morötter för en hästsko.', 0); cb.saveSoon();
        return true;
      }
      const stn = nearStation();
      if (kind === 'station' && stn) {
        if (stn.id === 'tack' || stn.id === 'style') { cb.menu(stn.id === 'tack' ? 'tack' : 'horse'); return true; }
        if (S.react || S.hmove) return false;
        // I byarna kostar tjänsterna några hästskor. Man får direkt besked om att hästen är på väg, och betalar först när den är framme.
        if (stn.vil) { const cost = vcostOf(stn); if (save.shoes < cost) { say('vpoor' + S.time, `${stn.name}: priset är ${cost} hästskor. Du har ${save.shoes}.`, 0); cb.sfx('no'); return false; }
          const real = sendHorse, d0 = Math.hypot(S.x - stn.h.x, S.z - stn.h.z); if (d0 > 45) return real(stn, null);
          say('vgo' + S.time, `${save.horseName} går fram till bommen vid huset. ${stn.name} börjar när hästen står där.`, 0); sendHorseV = then => real(stn, () => { save.shoes -= cost; then(); }); }
        else sendHorseV = null;
        if (stn.id === 'groom') return sendHorse(stn, () => cb.groom());
        if (stn.id === 'wash') return (sendHorseV || (t => sendHorse(stn, t)))(() => { if (cb.wash()) { S.react = { kind: 'wash', nb: 'hand', t: 0.3, dur: Infinity }; return; } S.react = { kind: 'wash', t: 0, dur: 4.5 }; this.washed(true); cb.sfx('wash'); say('washed', `${save.horseName} är nyduschad och skinande ren.`, 0); });
        if (stn.id === 'farrier') return (sendHorseV || (t => sendHorse(stn, t)))(() => { S.react = { kind: 'hoof', nb: 'farrier', t: 0, dur: 7.5 }; pickHooves(); st.mood = clamp(st.mood + 5, 0, 100); save.cares++; addXp(4); cb.care('farrier'); cb.saveSoon(); say('farr', `Hovslagaren har verkat och sett över ${save.horseName}s hovar.`, 0); });
        if (stn.id === 'vet') return (sendHorseV || (t => sendHorse(stn, t)))(() => { S.react = { kind: 'pat', nb: 'vet', t: 0, dur: 5 }; st.energy = 100; st.mood = clamp(st.mood + 8, 0, 100); save.cares++; addXp(3, 8); cb.sfx('good'); cb.care('vet'); cb.saveSoon(); say('vet', `Veterinären: ${save.horseName} är frisk och pigg.`, 0); });
        if (stn.id === 'hay') return (sendHorseV || (t => sendHorse(stn, t)))(() => { S.react = { kind: 'hay', nb: 'hay', t: 0, dur: 6 }; st.energy = 100; st.mood = clamp(st.mood + 4, 0, 100); cb.care('hay'); cb.saveSoon(); say('hay', `${save.horseName} äter hö och får tillbaka all energi.`, 0); });
      }
      if (kind === 'hoof') {
        if (!atStable(S.x, S.z) || !nearHorse() || S.react || S.hmove) return false;
        save.cares++;
        S.react = { kind: 'hoof', t: 0, dur: 3.2 };
        const f = { x: Math.sin(S.yaw), z: Math.cos(S.yaw) }, l = { x: Math.cos(S.yaw), z: -Math.sin(S.yaw) }, x = S.x + f.x * 0.5 + l.x * 0.8, z = S.z + f.z * 0.5 + l.z * 0.8;
        S.ft = { x, z, yaw: Math.atan2(S.x + f.x * 0.4 - x, S.z + f.z * 0.4 - z) };
        pickHooves(); st.mood = clamp(st.mood + 5, 0, 100);
        if (S.time - (careT.hoof ?? -99) > 40) { careT.hoof = S.time; addXp(5, 8); }
        cb.sfx('brush'); cb.care('brush'); cb.saveSoon();
        return true;
      }
      if (kind === 'talk') {
        const n = nearNpc();
        if (!n) return false;
        ensureQ();
        const q = QUESTS[n.id], v = Math.max(0, q.now()), done = save.q.done.includes(n.id);
        if (done) say('q' + n.id + S.time, `${n.name}: Tack för hjälpen i dag! Kom tillbaka i morgon för ett nytt uppdrag.`, 0);
        else if (v >= q.need) { save.q.done.push(n.id); save.shoes += q.pay; cb.sfx('good'); cb.saveSoon(); say('q' + n.id + S.time, `${n.name}: Bra jobbat! Här är ${q.pay} hästskor.`, 0); }
        else say('q' + n.id + S.time, `${n.name}: Dagens uppdrag är att ${q.text}. Hittills: ${q.unit ? q.unit(v) : v} av ${q.unit ? q.unit(q.need) : q.need}.`, 0);
        return true;
      }
      if (S.inside) return false;
      if (S.hmove) return false;
      if (kind === 'call') { if (S.inside) return false; if (!nearHorse()) { S.called = true; S.callT = 0; cb.sfx('whistle'); } return true; }
      if (kind === 'carrots') {
        if (!nearFeed()) return false;
        save.carrots = 5; cb.sfx('soft'); say('car', 'Du har fem morötter med dig.', 0); cb.saveSoon(); return true;
      }
      if (!['pat', 'feed', 'brush'].includes(kind) || S.react) return false;
      if (!nearHorse()) { say('far', 'Gå närmare hästen, eller ropa på den.', 3); return false; }
      if (kind === 'feed' && save.carrots < 1) { say('nocar', 'Morötterna är slut. Köp fler i Butiken i menyn.', 3); cb.sfx('no'); return false; }
      S.react = { kind, nb: kind === 'feed' ? 'feed' : '', t: 0, dur: kind === 'brush' ? 3.2 : kind === 'feed' ? 4.2 : 2.8 }; S.called = false;
      {
        // Ryttaren ställer sig på rätt plats: framför mulen, vid halsen eller vid sidan.
        const f = { x: Math.sin(S.yaw), z: Math.cos(S.yaw) }, l = { x: Math.cos(S.yaw), z: -Math.sin(S.yaw) };
        const [a, b, c] = kind === 'feed' ? [2.25, 0.3, 1.6] : kind === 'pat' ? [1.0, 0.85, 0.85] : [-0.1, 0.95, -0.1];
        const x = S.x + f.x * a + l.x * b, z = S.z + f.z * a + l.z * b;
        S.ft = { x, z, yaw: Math.atan2(S.x + f.x * c - x, S.z + f.z * c - z) };
      }
      save.cares++;
      if (kind === 'pat') st.mood = clamp(st.mood + 12, 0, 100);
      if (kind === 'feed') { save.carrots--; st.energy = clamp(st.energy + 28, 0, 100); st.mood = clamp(st.mood + 6, 0, 100); }
      if (kind === 'brush') { st.clean = clamp(st.clean + 40, 0, 100); st.mood = clamp(st.mood + 8, 0, 100); }
      if (S.time - (careT[kind] ?? -99) > 40) { careT[kind] = S.time; addXp(4, 8); }
      cb.sfx(kind === 'pat' ? 'snort' : kind === 'feed' ? 'lips' : 'brush'); cb.care(kind); cb.saveSoon();
      return true;
    },
    update(dt, input, camYaw) {
      S.time += dt; { const rd = S.mode === 'ride', q = S.inside ? null : caveAt(rd ? S.x : S.fx, rd ? S.z : S.fz, rd ? S.y : S.fy); hitInfo.under = !!q && q.s > q.c.mouth - 0.8; }
      if (S.charge >= 0) { S.charge += dt; if (S.mode !== 'ride' || S.jump) S.charge = -1; else if (S.charge > CHARGE_T * 1.5) { S.charge = -1; doJump(0.12); } }
      if (S.mode === 'ride') {
        ride(dt, input);
        if (ROOMS.some(r => !r.open && Math.hypot(S.x - r.out.x, S.z - r.out.z) < 3.2)) say('doorride', 'Sitt av för att gå in. Hästen väntar utanför.', 25);
      } else foot(dt, input, camYaw);
      tickStats(dt); activities(dt); pickups(); sites(dt);
      if (S.react) { S.react.t += dt / S.react.dur; if (S.react.t >= 1) S.react = null; }
      if (S.wave >= 0) { S.wave += dt / 1.6; if (S.wave > 1) S.wave = -1; }
      if (S.streak > 0) { S.streakT += dt; if (S.streakT > 30) S.streak = 0; }
      S.dayT += dt;
      // Nya hästskor kommer utan meddelande: de syns ute i världen ändå.
      if (S.dayT > 30) { S.dayT = 0; if (save.day !== Math.floor(Date.now() / 900e3)) refreshShoes(); }
    },
    get care() { return care; }, loadCare, syncCare,
    // När man har skött om hästen för hand. Bandet växer efter hur mycket man faktiskt gjorde, och mer än med snabbknapparna.
    cared(r) { careN = st.clean = cleanOf(care); if (!r.quick && r.stroke < 1.5 && r.work <= 0) return 0; let n = Math.min(25, Math.round((r.quick ? 0 : Math.max(0, r.gain) * 0.3) + r.work * 0.9 + (r.gain > 8 && r.shine > 0.4 ? 3 : 0)));
      if (n < 4 && S.time - (careT.brush ?? -99) > 40) { n = 4; careT.brush = S.time; } save.cares++; st.mood = clamp(st.mood + 6 + n * 0.5, 0, 100); if (n > 0) addXp(n, n + 4); return n; },
    // Klar med att sadla på eller av. För hand ger lite band, snabbknappen inget.
    tacked(r) { if (!r.ok) return; st.tk = r.mask; st.gl = 0; if (r.mode === 'on') { girthT = 0; if (r.byHand && r.blower) st.gl = 1; } if (r.byHand && S.time - (careT[r.mode] ?? -999) > 150) { careT[r.mode] = S.time; save.cares++; st.mood = clamp(st.mood + 4, 0, 100); addXp(r.mode === 'on' ? 7 : 5, 8); } cb.saveSoon(); },
    // Klar med tvätten. Har man styrt slangen själv växer bandet lite mer.
    washed(quick) { syncCare(); setClean(care, 100); careN = st.clean = 100; care.sweat = 0; care.wet = Math.max(care.wet || 0, 0.8); care.rev++; st.mood = clamp(st.mood + 6, 0, 100); save.cares++; addXp(quick ? 3 : 7, 8); if (S.react && S.react.nb === 'hand') S.react = null; cb.care('wash'); cb.saveSoon(); },
    // Första strykningarna med handen räknas som en klapp.
    patted() { save.cares++; st.mood = clamp(st.mood + 12, 0, 100); if (S.time - (careT.pat ?? -99) > 40) { careT.pat = S.time; addXp(4, 8); } cb.sfx('soft'); cb.care('pat'); cb.saveSoon(); },
    // Klar med att klia. Första gången man hittar stället ger mer band.
    scratched(r) { if (!r.hit || S.time - (careT.scratch ?? -999) < 120) return; careT.scratch = S.time; save.cares++; st.mood = clamp(st.mood + 6, 0, 100); addXp(5, 8); cb.saveSoon(); },
    girthUp() { if (!S.girth) return; S.girth = false; st.gl = 0; cb.sfx('buckle'); addXp(2); say('gjordok', 'Nu sitter sadeln som den ska.', 0); cb.saveSoon(); },
    wipeTack() { st.td = 0; cb.sfx('sponge'); addXp(3); save.cares++; cb.tack(); cb.care('brush'); say('torkad', 'Sadeln och tränset är torkade och blänker igen.', 0); cb.saveSoon(); },
    syncSave() { syncCare(); st.care = pack(care); save.pos = { x: Math.round(S.x * 10) / 10, z: Math.round(S.z * 10) / 10, yaw: Math.round(S.yaw * 100) / 100 }; },
  };
}

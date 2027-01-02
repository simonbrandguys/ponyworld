// Startar spelet och kopplar ihop värld, häst, ryttare, spelregler, konto, ljud och skärmens knappar.
import * as THREE from 'three';
import { fargTon } from './farg.js?v=1798900611';
import { clamp, lerp, angDiff, rng, smooth, touch, andas } from './util.js?v=1798900611';
import { tallAt, HOME, HOME as YARDPOS, hitInfo } from './world.js?v=1798900611';
import { buildHome, YARD, MOVE, BIG } from './home.js?v=1798900611';
import { buildWorld, heightAt, Z, PATHS, TREES, RIVER, MAPW, VILLAGES, MITT, HOUSES, BLDGS, SGATES, BIOME_TREES, mapColor, ROOMS, NPCS, PLACES, TRAILS, SEGS, collectList, atStable, collide, redrawSigns } from './world.js?v=1798900611';
import { findPath, friGenvag } from './pathfind.js?v=1798900611';
import { SHAPES, BODIES, ME, inside as bodyAt, yieldTo, detour } from './krock.js?v=1798900611';
import { buildHorse, HORSE_OPT, loadHorseModel } from './horse.js?v=1798900611';
import { GRASS_CLR } from './grass.js?v=1798900611';
import { createGroom } from './groom.js?v=1798900611';
import { createTacking } from './tacking.js?v=1798900611';
import { createFinale } from './finale.js?v=1798900611';
import { createWash } from './wash.js?v=1798900611';
import { VSTATIONS } from './world.js?v=1798900611';
import { createNarbild } from './narbild.js?v=1798900611';
import { createSigns, natureOf } from './signs.js?v=1798900611';
import { unpack, pack, setClean } from './care.js?v=1798900611';
import { buildRider, HIP, loadRiderModels } from './rider.js?v=1798900611';
import { createGame, fmtTime, CHARGE_T } from './game.js?v=1798900611';
import { buildInteriors } from './interiors.js?v=1798900611';
import { buildBirds, buildAnimals } from './birds.js?v=1798900611';
import { OPTIONS, VALJRAS, colorOf, TABS, defaultSave, normalizeSave, normalizeHome, STABLES, bondLevel, bondNext, riderLevel, riderNext, BOX, boxPool, horseTraits, STALL, HORSE_KEYS, rosettes, homeSig, SKILLS, TAL, rollTalents, talSum, isStar, stars, seedOf, skillLevel, skillPart, SKILL_MAX } from './data.js?v=1798900611';
import { initAccount, claimUsername, saveGame, accountMode, validName, serverAuth, logout, getAuth, fetchHome, onSaved, onGift, cheatBonus, onInvite, INVITE } from './save.js?v=1798900611';
{ const q = new URLSearchParams(location.search).get('inv'); if (q && /^[\p{L}\p{N}_]{3,16}$/u.test(q)) { try { localStorage.setItem('ponyworld.inv', q); } catch (e) { /* ingen lagring */ } } }
onInvite((names, by) => { const fresh = names.filter(n => !(save.inv || []).includes(n)), mine = by && save.invBy !== by ? by : '', k = fresh.length + (mine ? 1 : 0); if (!k) return;
  save.inv = [...(save.inv || []), ...fresh]; if (mine) save.invBy = mine; save.shoes += INVITE.shoes * k; game.riderXp(INVITE.xp * k);
  for (const n of [...fresh, mine]) if (n && !save.friends.some(f => f.toLowerCase() === n.toLowerCase()) && save.friends.length < 50) save.friends.push(n);
  sfx('boxbig'); confetti(90); hudT = 0; toast(mine ? `${tr('Välkommen! Du gick med via')} ${mine}: +${INVITE.xp} XP` : `${fresh.join(', ')} ${tr('gick med via din länk!')} +${INVITE.xp * fresh.length} XP`, 6000); });
// Kortet "Bjud in en vän": en egen länk att dela. Ligger överst bland uppdragen och bland vännerna.
const DOG_COST = 1500;
// Hästskötaren: anställs en vecka i taget. Hästarna som står hemma hålls mätta, rena och glada, och tränas lite varje timme,
// så att de långsamt blir bättre även när man rider en annan häst.
const GROOM = { cost: 60, days: 7, xp: 0.35 };
let groomNpc = null, groomT = 0, groomS = null;
// Hästskötaren går runt på gården och gör sysslor: borstar och matar hästarna i tur och ordning, hämtar hö och krattar gruset.
function updateGroom(dt) { const G = groomS; if (!G || !groomNpc || !groomNpc.visible) return; const n = save.home.slots || 1, x0 = -((n - 1) * YARD.boxW) / 2, P = home.root.position;
  let sp = 0;
  if (G.wait > 0) { G.wait -= dt; G.yaw += angDiff(G.yaw, G.face) * Math.min(1, dt * 5); if (G.act) { G.act.t += dt / 1.7; if (G.act.t >= 1) G.act.t = 0; }
    if (G.wait <= 0) { G.act = null; const k = Math.floor(Math.random() * (n + 2));   // nästa syssla
      if (k < n) { [G.tx, G.tz] = home.rowT(x0 + k * YARD.boxW + (Math.random() - 0.5), YARD.front + 1.5); G.next = Math.random() < 0.5 ? 'brush' : 'feed'; G.nface = Math.PI + home.rowRot(); }
      else if (k === n) { G.tx = -13; G.tz = -20.3; G.next = 'feed'; G.nface = Math.PI; } else { const a = Math.random() * 6.28, r = 3 + Math.random() * 8; G.tx = Math.cos(a) * r; G.tz = 4 + Math.sin(a) * r; G.next = 'brush'; G.nface = a; } } }
  else { const dx = G.tx - G.x, dz = G.tz - G.z, d = Math.hypot(dx, dz); if (d < 0.25) { G.wait = 5 + Math.random() * 5; G.face = G.nface; G.act = { kind: G.next, t: 0 }; } else { sp = 1.45; G.yaw += angDiff(G.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6); G.x += (dx / d) * sp * dt; G.z += (dz / d) * sp * dt; } }
  G.g.position.set(P.x + G.x, P.y + HIP, P.z + G.z); G.g.rotation.y = G.yaw; G.tag.position.set(P.x + G.x, P.y + 2.25, P.z + G.z);
  G.r.update(dt, { mounted: false, speed: sp, gait: 0, stride: 0, action: G.act, wave: -1, jump: -1 }); }
function groomTick() { if (!save) return; const now = Date.now(), end = save.groom || 0;
  for (const h of save.herd) { const from = h.gt || now, to = Math.min(now, end), hrs = Math.max(0, Math.min(24 * GROOM.days, (to - from) / 3600e3)); h.gt = now;
    if (hrs > 0) { for (const [k] of SKILLS) h.skills[k] = Math.min(2000, (h.skills[k] || 0) + hrs * GROOM.xp); h.bondXp = (h.bondXp || 0) + hrs * 0.5; }
    if (end > now) { h.stats.energy = 100; h.stats.mood = Math.max(h.stats.mood, 90); if (h.stats.clean < 90) { if (h.stats.care) { const c = unpack(h.stats.care, h.stats.clean); setClean(c, 90); h.stats.care = pack(c); } h.stats.clean = 90; } h.t = now; } }
  const show = end > now && homeS.in && !homeS.visit;
  if (show && !groomNpc) { const r = buildRider(), g = new THREE.Group(), tag = nameTag(tr('Hästskötaren')); r.setLook({ ...defaultSave().look, top: 'gron', helmet: 'ingen', hairStyle: 'kort' }); g.add(r.root); tag.scale.set(3, 0.75, 1);
    groomNpc = new THREE.Group(); groomNpc.add(g, tag); scene.add(groomNpc); groomS = { r, g, tag, x: 7, z: -17, yaw: 0.6, tx: 7, tz: -17, wait: 1, act: null, face: 0 }; }
  if (groomNpc) groomNpc.visible = show; }
function groomCard() { const left = Math.max(0, ((save.groom || 0) - Date.now()) / 864e5), on = left > 0, b = el('button', 'shelf dogc' + (on ? ' own' : save.shoes < GROOM.cost ? ' poor' : '')), bi = el('span', 'si'); bi.append(icon('brush')); const pr = el('em'); pr.append(ic('shoe'), document.createTextNode(`${GROOM.cost} · ${tr('en vecka')}`));
  b.append(bi, el('b', '', tr('Hästskötare')), el('span', '', on ? `${tr('Anställd i')} ${left < 1 ? tr('mindre än en dag') : Math.ceil(left) + ' ' + tr('dagar till')}. ${tr('Tryck för att förlänga en vecka.')}` : tr('Tar hand om hästarna som står hemma: mat, borstning och lite träning varje dag, så att de blir bättre även när du rider en annan.')), pr);
  let sure = 0; b.addEventListener('click', () => { if (!homeS.in) { toast('Rid hem till ditt stall för att handla i stallshopen.'); return; } if (save.shoes < GROOM.cost) { toast(`${tr('Du behöver')} ${GROOM.cost} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); return; }
    if (Date.now() - sure > 4000) { sure = Date.now(); pr.textContent = tr('Tryck igen för att köpa'); return; }
    const from = b.getBoundingClientRect(), x0 = save.rxp || 0; groomTick(); save.shoes -= GROOM.cost; game.buyXp(GROOM.cost); save.groom = Math.max(Date.now(), save.groom || 0) + GROOM.days * 864e5; groomTick(); cb.saveSoon(); celebrate((save.rxp || 0) - x0, from, tr('Hästskötaren')); renderPanel(); }); return b; }
// Staketdelar: köps fem åt gången och ställs ut fritt när man möblerar gården.
function fenceCard() { const cost = 10, b = el('button', 'shelf' + (save.shoes < cost ? ' poor' : '')), bi = el('span', 'si'); bi.append(icon('stable')); const pr = el('em'); pr.append(ic('shoe'), document.createTextNode(`${cost} · ${tr('5 delar')}`));
  b.append(bi, el('b', '', tr('Staket')), el('span', '', `${tr('Bygg hagar i vilken form du vill. Du har')} ${save.home.fence || 0} ${tr('delar')}.`), pr);
  b.addEventListener('click', () => { if (!homeS.in) { toast('Rid hem till ditt stall för att handla i stallshopen.'); return; } if (save.shoes < cost) { toast(`${tr('Du behöver')} ${cost} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); return; } if ((save.home.fence || 0) >= 200) { toast('Du har redan så många staketdelar som får plats.'); return; }
    const from = b.getBoundingClientRect(), x0 = save.rxp || 0; save.shoes -= cost; game.buyXp(cost); save.home.fence = (save.home.fence || 0) + 5; cb.saveSoon(); celebrate((save.rxp || 0) - x0, from, tr('Staket')); renderPanel(); }); return b; }
// Stallhunden: dyr, köps i stallshopen hemma på gården och bor sedan där.
function dogCard() { const has = !!save.home.dog, poor = save.shoes < DOG_COST, b = el('button', 'shelf dogc' + (has ? ' own' : poor ? ' poor' : '')), bi = el('span', 'si'); bi.append(icon('dog')); const pr = el('em'); if (has) pr.textContent = tr('Bor på din gård'); else pr.append(ic('shoe'), document.createTextNode(String(DOG_COST)));
      b.append(bi, el('b', '', tr('Stallhund')), el('span', '', has ? tr('Den väntar på dig hemma.') : tr('En egen hund som springer runt på din stallgård och blir glad när du kommer hem.')), pr); if (!has) b.append(el('u', '', `+${Math.round(DOG_COST * 0.6)} XP`));
      let sure = 0; b.addEventListener('click', () => { if (!has && !homeS.in) { toast('Rid hem till ditt stall för att handla i stallshopen.'); return; } if (has) { toast('Din hund bor på stallgården. Gå hem och hälsa på!'); return; } if (save.shoes < DOG_COST) { toast(`${tr('Du behöver')} ${DOG_COST} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); return; }
        if (Date.now() - sure > 4000) { sure = Date.now(); pr.textContent = tr('Tryck igen för att köpa'); return; }
        const from = b.getBoundingClientRect(), x0 = save.rxp || 0; save.shoes -= DOG_COST; game.buyXp(DOG_COST); save.home.dog = 1; refreshHome(); cb.saveSoon(); celebrate((save.rxp || 0) - x0, from, tr('Stallhunden')); confetti(120); renderPanel(); }); return b; }
function inviteCard() {
  const c = el('div', 'invite'), a = el('span', 'ia'), t = el('span', 'it'), ok = accountMode() === 'server' && save.username, n = (save.inv || []).length;
  a.append(icon('friends')); t.append(el('b', '', 'Bjud in en vän'), el('span', '', `${tr('Skicka din länk. När din vän går med får ni båda')} ${INVITE.xp} XP ${tr('och')} ${INVITE.shoes} ${tr('hästskor')}. ${tr('Du kan bjuda in hur många du vill.')}`));
  const rw = el('span', 'irw'); rw.append(el('u', '', `+${INVITE.xp} XP`)); { const u = el('u'); u.append(document.createTextNode('+' + INVITE.shoes), ic('shoe')); rw.append(u); } if (n) rw.append(el('i', '', `${tr('Vänner som gått med')}: ${n}`)); t.append(rw);
  const b = el('button', 'sm go', ok ? 'Dela min länk' : 'Logga in för att bjuda in'); b.disabled = !ok;
  b.addEventListener('click', async () => { const url = `${location.origin}${siteHome()}?inv=${encodeURIComponent(save.username)}`, text = tr('Kom och rid med mig i Ponyria!');   // länken går till hemsidan, där Spela nu finns
    try { if (navigator.share) { await navigator.share({ title: 'Ponyria', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Länken är kopierad. Skicka den till en vän!', 4000); } catch (e) { b.textContent = url; b.style.fontSize = '13px'; b.style.userSelect = 'text'; } });
  c.append(a, t, b); return c;
}
onGift((n, id) => { if ((save.gifts || []).includes(id)) return; save.shoes += n; save.gifts = [...(save.gifts || []), id]; sfx('good'); toast(`Du fick ${n} hästskor att testa med.`); });
import { buildUpptack } from './upptackview.js?v=1798900611';
import { ISSJO } from './sites.js?v=1798900611';
import { FOL, ARV, nastaMorgon, vuxit, arFol, folSkala, folSteg, dagarKvar, kanFaFol, nyttFol } from './fol.js?v=1798900611';
import { RARE, rareSedd, rareTam, vildSpar, tryckSpar } from './vildhast.js?v=1798900611';
import { DJUR, HEMLIGT, TANKAR, TANKAR_PA, UGGLESTEN, FLOTE, ISSJO_R, skuggSpets, kyrkDimma, pagar, ravUte, nastaTanke } from './upptack.js?v=1798900611';
import { initAudio, resumeAudio, setSound, klockslag, ugglerop, hoof, sfx, emoteSound, ambience, bell, horn, tuneBeat, critter, setVolume, getVolume, musicState } from './audio.js?v=1798900611';
import { createNet } from './net.js?v=1798900611';
import { buildAlive } from './alive.js?v=1798900611';
import { buildStank } from './stank.js?v=1798900611';
import { VIND } from './sno.js?v=1798900611';
import { MARK } from './hovar.js?v=1798900611';
import { KVAL } from './gang.js?v=1798900611';
import { stenTopp } from './stenar.js?v=1798900611';
import { buildLyktor, LYKT_COST } from './lykta.js?v=1798900611';
import { buildSpar, TRAMP, HOV, KANGA, KLOV, TUFS, PLOG } from './mark.js?v=1798900611';
import { buildPost } from './post.js?v=1798900611';
import { buildForbered } from './forbered.js?v=1798900611';
import { MATNING, mat, matRuta } from './matning.js?v=1798900611';
import { SUNV } from './fx.js?v=1798900611';
import { BUILD } from './config.js?v=1798900611';
import { buildWeather } from './weather.js?v=1798900611';
import { buildFyrverkeri } from './fyrverkeri.js?v=1798900611';
import { WET, waterAt, terrainAt, markFarg, forestAt, riverAt, JUMPS, surfaceAt } from './world.js?v=1798900611';
import { bloomAt } from './wild.js?v=1798900611';
import { LINKS } from './spots.js?v=1798900611';
import { TRACKS, SKOG, STRAND, WILDJUMPS, CUTS } from './tracks.js?v=1798900611';
import { stenVag, stenKamera } from './stenar.js?v=1798900611';
import { buildTracks } from './tracksview.js?v=1798900611';
import { createLife, HERDS, follow as trail, walkTo, weatherHere, areaNow as areaSky, snowAt, SKY, FOLD, FLOCK, MARKET, marketOpen, marketMin, marketWeek, STALLS, BOATS, boatAt, wagonAt, REINDEER, MOOSE, SEALS, WSTOPS, WPERIOD } from './life.js?v=1798900611';
import { buildLife } from './lifeview.js?v=1798900611';
import { TOWERS, RESTS, BORG, RING, KYRKA, inChurch, caveAt, towerAt, nearTower, caveDark } from './sites.js?v=1798900611';
import { TIDE, rampAt, inMyr, FLOWS, DECKS, SPANG, TARN, POOL, FALL, MYR, VOLC, CRATER, LIGHT, ISLES, SPRINGS, GORGE, flowAt, tideInfo } from './land.js?v=1798900611';
import { askHorse, loadTalk, horseKnows } from './talk.js?v=1798900611';
import { buildWheel } from './wheel.js?v=1798900611';
import { startDay, questList, claimQuests, streakPay, TIERS, achList, achReady, claimAch, achNext, tipFor, dayNow } from './goals.js?v=1798900611';
import { icon } from './icons.js?v=1798900611';
import { tr, setLang, getLang, LANGS, trDom, loadLang, autoLang } from './i18n.js?v=1798900611';
import { EMOTES, EMOTE, canEmote, ownsEmote } from './emotes.js?v=1798900611';
import { SOUNDS } from './emoljud.js?v=1798900611';
import { QUICK, cleanChat, makeBubble, initSocialUI } from './social.js?v=1798900611';

const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = tr(text); return e; };
document.body.classList.toggle('touch', touch);
const ic = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('class', 'ic'); u.setAttribute('href', name === 'car' ? '#iCar' : '#iShoe'); s.append(u); return s; };
// Konfetti när något är värt att fira: ett köp, ett klart uppdrag, en ny nivå.
function confetti(n = 26) { for (let i = 0; i < n; i++) { const c = document.createElement('i'), a = Math.random() * 6.283, d = 120 + Math.random() * 190; c.className = 'conf'; c.style.background = ['#e0a92b', '#5b8a3a', '#d8452f', '#5a8fd6', '#e58fb0', '#fff'][i % 6];
  c.style.setProperty('--x', (Math.cos(a) * d).toFixed(0) + 'px'); c.style.setProperty('--y', (Math.sin(a) * d * 0.8 + 90).toFixed(0) + 'px'); c.style.setProperty('--r', ((Math.random() - 0.5) * 900).toFixed(0) + 'deg'); document.body.append(c); setTimeout(() => c.remove(), 1200); } }
// Öppningen av en Pony Box. Boxen skakar, spricker upp, och saken svävar fram så att man ser precis vad det är:
// vad den heter, vad den sitter på och hur sällsynt den är. Ju sällsyntare, desto längre spänning och större fyrverkeri.
let boxBack = 'shop', boxBusy = false;
// Öppna en Pony Box i två steg. Först ute i världen, där alla i närheten ser lådan dimpa ner, skaka och spricka upp i sin färg.
// Sedan visas saken stort för en själv, med hästen bredvid som har den på sig.
function openBoxFlow(gift) {
  gift = gift === true; if (boxBusy || (gift && !save.gava)) return; if (!gift && !(save.keys >= 1)) { toast(tr('Du har ingen boxnyckel. Du får nycklar av dagens uppdrag, nya nivåer, svåra uppdrag och regnbågens skatt.'), 6000); return; }
  const r = game.openBox(gift); if (!r) return; boxBusy = true; if (gift) { save.gava = 0; home.gift(false); cb.saveSoon(); } hudT = 0; if (menuOpen) closeMenu(); { const o = $('#boxOv'); if (o) o.remove(); document.body.classList.remove('boxing'); }
  const ti = BOX.tiers.findIndex(t => t[0] === r.tier), label = r.kind === 'item' ? `${tr(r.T[1])}: ${tr(r.it.n)}` : r.kind === 'carrots' ? tr(`${r.n} morötter`) : tr('Hästskor') + ' +' + r.n, col = r.kind === 'item' && r.it.c ? r.it.c : '', S = game.S;
  playBox(gift ? home.giftPos : () => { const rd = S.mode === 'ride', x0 = rd ? S.x : S.fx, z0 = rd ? S.z : S.fz, yw = rd ? S.yaw : S.fyaw, x = x0 + Math.sin(yw) * 3.6 + Math.cos(yw) * 1.2, z = z0 + Math.cos(yw) * 3.6 - Math.sin(yw) * 1.2; return { x, y: heightAt(x, z), z }; }, ti, label, col, true);
  boxStamp = Date.now(); boxSend = { bt: ti, bl: label.slice(0, 30), bc: col };
  setTimeout(() => { boxBusy = false; if (playing) boxReveal(r, true); }, 2900 + ti * 450);
}
function boxReveal(r, quick) {
  if (!document.querySelector('#boxOv') && !document.body.classList.contains('boxing')) boxBack = curTab === 'box' ? 'box' : 'shop';
  const ti = BOX.tiers.findIndex(t => t[0] === r.tier), col = r.T[3], ov = el('div'), stage = el('div', 'bxs'), box = el('div', 'bxbox'), rays = el('div', 'bxrays'), flash = el('div', 'bxflash');
  ov.id = 'boxOv'; ov.className = 't' + ti; ov.style.setProperty('--tc', col); box.append(boxArt()); stage.append(rays, box); ov.append(flash, stage); document.body.append(ov);
  const wait = quick ? 0 : [900, 1150, 1600, 2300, 3200][ti]; box.style.animationDuration = [0.5, 0.42, 0.34, 0.26, 0.2][ti] + 's'; if (quick) ov.classList.add('open', 'hint'); else sfx('boxroll');
  if (ti >= 2 && !quick) setTimeout(() => { ov.classList.add('hint'); sfx('boxroll'); }, wait * 0.45);   // färgen börjar läcka ut ur boxen
  if (ti >= 4 && !quick) setTimeout(() => sfx('boxroll'), wait * 0.75);
  setTimeout(() => {
    ov.classList.add('open'); if (!quick) sfx(ti >= 2 ? 'boxbig' : 'boxpop'); else sfx('good'); if (ti >= 4) setTimeout(() => sfx('boxbig'), 350); confetti([12, 26, 54, 96, 170][ti]); if (ti >= 3) setTimeout(() => confetti(80), 500);
    const side = r.kind === 'item' ? (TABS.rider.includes(r.key) ? 'rider' : 'horse') : '', orb = el('div', 'bxorb'), tag = el('div', 'bxtag', tr(r.T[1])), name = el('div', 'bxname'), what = el('div', 'bxwhat'), btns = el('div', 'bxbtns');
    if (r.kind === 'item') { orb.append(thumb(r.key, r.it.id));
      name.textContent = tr(r.it.n); what.textContent = `${tr(OPTIONS[r.key].label)} · ${side === 'rider' ? tr('till ryttaren') : tr('till hästen')}`; }
    else if (r.kind === 'carrots') { orb.append(icon('carrot')); name.textContent = `${r.n} ${tr('morötter')}`; what.textContent = tr('Godis till hästen. De ligger i din ficka.'); }
    else { orb.append(ic('shoe')); name.textContent = `+${r.n} ${tr('hästskor')}`; what.textContent = tr('Du har redan allt av den här sällsyntheten, så du får hästskor tillbaka.'); }
    stage.append(orb, tag, name, what, btns);
    // Saken sitter på direkt, och hästen visas bredvid så att man ser precis hur den ser ut. Väljer man inte "Ta på nu" tas den av igen.
    let prev = null; const wide = innerWidth >= 700 && r.kind === 'item';
    if (r.kind === 'item') { prev = save.look[r.key]; save.look[r.key] = r.it.id; applyLook(); }
    if (wide) { ov.classList.add('show3d'); document.body.classList.add('boxing'); curTab = 'horse'; }
    const back = keep => { document.body.classList.remove('boxing'); if (prev !== null && !keep) { save.look[r.key] = prev; applyLook(); } };
    const done = () => { back(false); ov.classList.add('bye'); setTimeout(() => ov.remove(), 260); if (menuOpen) openMenu(boxBack); };
    if (r.kind === 'item') { const w = el('button', 'sm go', tr('Ta på nu')); w.addEventListener('click', () => { back(true); cb.saveSoon(); ov.remove(); shop.side = side; catSel[side] = r.key; openMenu(side); }); btns.append(w); }
    if (save.keys >= 1) { const a = el('button', 'sm alt'); a.append(document.createTextNode(tr('Öppna en till') + ' · ' + save.keys + ' '), icon('key')); a.addEventListener('click', () => { back(false); ov.remove(); openBoxFlow(); }); btns.append(a); }
    { const c = el('button', 'sm alt', tr('Klar')); c.addEventListener('click', done); btns.append(c); }
    if (ti >= 3 && horse) horse.emote('proud', 2.5);
  }, wait);
}
function celebrate(xp, from, name) {
  sfx('boxpop'); confetti(34); if (horse) horse.emote('happy', 2); toast(`${name} ${tr('är din!')} +${xp} XP`); hudT = 0;
  const f = document.createElement('div'), to = $(menuOpen ? '#mPurse' : '#lvl').getBoundingClientRect(); f.className = 'flyxp'; f.textContent = `+${xp} XP`; f.style.left = (from.left + from.width / 2) + 'px'; f.style.top = from.top + 'px'; document.body.append(f);
  requestAnimationFrame(() => { f.style.transform = `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px, ${to.top + to.height / 2 - from.top}px) scale(.6)`; f.style.opacity = '0.2'; });
  setTimeout(() => { f.remove(); const l = $('#lvl'); l.classList.add('hit'); setTimeout(() => l.classList.remove('hit'), 500); }, 850);
}
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
// Hemsidans startsida på spelets språk: engelskan ligger i roten, de andra i var sin mapp.
const siteHome = () => location.pathname.replace(/play\/(index\.html)?$/, '') + (/\/play\/(index\.html)?$/.test(location.pathname) && getLang() !== 'en' ? getLang() + '/' : '');
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ingen lagring */ } };
// Språket: det man valt, annars webbläsarens. Engelska om spelet inte finns på det.
// Språkfilen hämtas innan något ritas, så att skärmen inte först visar engelska och sedan byter.
{ const L0 = pref('ponyworld.lang', autoLang()); setLang(await loadLang(L0) ? L0 : 'en'); trDom(document.body); }

// Kontot hämtas medan världen byggs.
const kontoP = initAccount();

// ---------- Grafiknivå ----------
const QUAL = {
  low: { pr: 1.5, shadow: 1024, lite: true, lod: [24, 80], blade: [0.0155, 0.05], grass: [10500, 9000], treeDist: 330, tall: 2200, tufts: 1400, fog: 760, tex: 2048, aa: false },
  med: { pr: 1.5, shadow: 2048, lod: [26, 70, 150], blade: [0.0122, 0.041], grass: [19500, 19000], treeDist: 520, tall: 4500, tufts: 2600, fog: 1250, tex: 2048, aa: true },
  high: { pr: 2, shadow: 4096, lod: [32, 90, 210], blade: [0.0102, 0.034], grass: [36000, 38000], treeDist: 950, tall: 8000, tufts: 4200, fog: 1600, tex: 4096, aa: true },
};
let qPref = pref('ponyworld.quality', 'auto');
// På automatiskt läge minns spelet vad enheten klarade förra gången, och börjar där nästa gång.
const qHint = pref('ponyworld.qhint', '');
const qName = QUAL[qPref] ? qPref : QUAL[qHint] ? qHint : !touch ? 'high' : (navigator.deviceMemory || 4) <= 4 || (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'med';
const q = QUAL[qName]; KVAL.namn = qName;
let soundOn = pref('ponyworld.sound', '1') === '1';
setSound(soundOn);
for (const k of ['music', 'amb', 'horse', 'fx']) { const v = parseFloat(pref('ponyworld.vol.' + k, '')); if (v >= 0 && v <= 1) setVolume(k, v); }

// ---------- Scen ----------
const canvas = $('#c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: q.aa && touch && qName !== 'high', stencil: false, powerPreference: 'high-performance' }); }
catch (e) { $('#acctLoading').textContent = getLang() === 'sv' ? 'Den här enheten kan inte visa 3D-grafik i webbläsaren.' : 'This device can’t show 3D graphics in the browser.'; throw e; }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; fargTon(renderer);
renderer.shadowMap.enabled = !!q.shadow; renderer.shadowMap.type = q.lite ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
let pixelRatio = Math.min(devicePixelRatio || 1, q.pr);
// Upplösningen anpassar sig: går det trögt i en tung scen sänks den några procent en stund, och höjs igen när det flyter.
const dyn = { k: 1, acc: 0, n: 0, upT: 0, fps0: 0, capped: false, last: 0, fx: 0, fps: 0, good: 0, bad: 0, wait: 3, upAt: 0, refl: 1, fine: 1, show: pref('ponyworld.fps', '') === '1' }, effPR = () => Math.round(pixelRatio * dyn.k * 100) / 100;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.3, 6400);
// Ritytan följer alltid den yta sidan faktiskt har, även när mobilen vrids.
let vw = 0, vh = 0, post = null;
function resize() {
  const w = Math.max(1, canvas.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || innerHeight);
  if (w === vw && h === vh && renderer.getPixelRatio() === effPR()) return;
  vw = w; vh = h;
  renderer.setPixelRatio(effPR()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (post) post.setSize(w, h, effPR());
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
resize();

// Efterbehandlingen kostar en del, så den körs på datorer och på mobiler som klarar högsta grafiknivån.
if (!touch || qName === 'high') { post = buildPost(renderer, scene, camera); if (post) post.setSize(vw, vh, pixelRatio); }
// Ljuset uppdateras en gång per bild: solens riktning sedd från kameran (för motljus i löv, gräs och hår), himlen som ljuskälla,
// speglingen i sjön och solstrålarna.
const _sd = new THREE.Vector3(), _sp = new THREE.Vector3(); let envT = 0, fxSpeed = 0, reflN = 0;
const _cq = new THREE.Quaternion(), _cp = new THREE.Vector3();
function lightFx(dt) {
  world.see(camera);
  // Bara skuggor som kan synas ritas, så vrids kameran måste de räknas om även när man står still.
  { const sm = renderer.shadowMap; if (!sm.needsUpdate && (Math.abs(_cq.dot(camera.quaternion)) < 0.999998 || _cp.distanceToSquared(camera.position) > 0.0025)) sm.needsUpdate = sm.enabled; if (sm.needsUpdate) { _cq.copy(camera.quaternion); _cp.copy(camera.position); } }
  const sun = world.sun; _sd.subVectors(sun.position, sun.target.position).normalize(); const up = clamp((_sd.y + 0.05) / 0.3, 0, 1), inside = !!(game && game.S.inside);
  if (world.fjarr) world.fjarr.update(renderer, dt, focus, _sd, inside);
  SUNV.uSunV.value.copy(_sd).transformDirection(camera.matrixWorldInverse); SUNV.uSunC.value.copy(sun.color).multiplyScalar(inside ? 0 : up * Math.min(1, sun.intensity / 3.4) * 0.9);
  envT -= dt; if (envT <= 0) { envT = q.lite ? 120 : touch ? 45 : 9; world.makeEnv(renderer); }
  // Speglingen ritar världen en gång till. På mobil räcker det varannan bild och i lägre upplösning: vattnet krusar sig ändå.
  // Effekterna tonas in och ut när spelet anpassar sig till datorn, så att ljuset aldrig hoppar.
  const ease = (v, on) => clamp(v + (on ? dt : -dt) / 2, 0, 1); dyn.refl = ease(dyn.refl, dyn.fx < 1); dyn.fine = ease(dyn.fine, dyn.fx < 2); if (post) post.setFine(dyn.fine);
  if (post && !q.lite && !inside && dyn.refl > 0) { if (!touch || (reflN++ & 1) === 0) world.reflect(renderer, camera, touch ? 3 : 2, dyn.refl); } else world.noReflect();
  if (post && post.light) { const u = post.light.uniforms; _sp.copy(camera.position).addScaledVector(_sd, 800).project(camera); const front = _sp.z < 1 ? 1 : 0, off = Math.max(Math.abs(_sp.x), Math.abs(_sp.y));
    u.uSun.value.set(_sp.x * 0.5 + 0.5, _sp.y * 0.5 + 0.5); u.uRays.value = inside ? 0 : dyn.fine * front * up * clamp(1.9 - off, 0, 1) * 0.55 * (1 + 1.5 * (wHere ? wHere.mist : 0)); u.uRayCol.value.copy(sun.color);
    const S = game ? game.S : null, sp = S && S.mode === 'ride' && playing && !menuOpen ? clamp((S.speed - 9.5) / 5, 0, 1) * 0.5 + (S.jump && !S.jump.skutt ? 0.1 : 0) : 0; fxSpeed += (sp - fxSpeed) * Math.min(1, dt * 3); u.uBlur.value = fxSpeed * dyn.fine; }
  if (post && post.air) { post.air.fog.copy(scene.fog.color); post.air.far = scene.fog.far; post.air.haze = inside ? 0 : up; } }
const draw = () => (post ? post.render() : renderer.render(scene, camera));
// Färgton efter tid på dygnet: ett tunt färgat lager över bilden (gyllene på kvällen, rosa i gryningen, blått i skymning och natt)
// och en mjuk mörkning mot kanterna. Det ritas av webbläsaren ovanpå spelet och kostar nästan ingenting.
const grade = (() => { const g = document.createElement('div'), v = document.createElement('div'); g.style.cssText = v.style.cssText = 'position:fixed;inset:0;pointer-events:none';
  if (!touch) g.style.mixBlendMode = 'soft-light'; v.style.background = 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 58%, rgba(20,14,8,' + (post ? 0.1 : 0.26) + ') 100%)';
  canvas.insertAdjacentElement('afterend', v); canvas.insertAdjacentElement('afterend', g); return { g, key: '' }; })();
function updateGrade(tod, indoors) {
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, k = touch ? 0.55 : 1;
  const gold = sm(0.66, 0.8, tod) * (1 - sm(0.86, 0.93, tod)), dusk = sm(0.86, 0.94, tod) * (1 - sm(0.955, 0.985, tod)), dawn = sm(0.03, 0.07, tod) * (1 - sm(0.12, 0.2, tod)), night = clamp(sm(0.955, 0.985, tod) + (1 - sm(0.008, 0.035, tod)), 0, 1);
  const r = 255 * gold + 255 * dawn + 150 * dusk + 70 * night, g = 176 * gold + 150 * dawn + 110 * dusk + 100 * night, b = 84 * gold + 170 * dawn + 220 * dusk + 210 * night, w = Math.max(gold + dawn + dusk + night, 0.001);
  const a = Math.min(1, gold * 0.34 + dawn * 0.26 + dusk * 0.3 + night * 0.2) * k * (indoors ? 0.3 : 1), key = `rgba(${Math.round(r / w)},${Math.round(g / w)},${Math.round(b / w)},${a.toFixed(2)})`;
  if (key !== grade.key) { grade.key = key; grade.g.style.background = a < 0.01 ? 'none' : key; }
}
const weather = buildWeather(scene, touch ? 500 : 1100);
const fyrverkeri = buildFyrverkeri(scene, !!q.lite, touch);   // bara nyårsdygnet
let wHere = null;   // vädret där spelaren är just nu
HORSE_OPT.blob = !q.shadow;
q.renderer = renderer;
const world = await buildWorld(scene, q), interiors = buildInteriors(scene), birds = buildBirds(scene, touch ? 6 : 10), animals = buildAnimals(scene, !!q.lite);
const horse = buildHorse(), rider = buildRider(), riderHolder = new THREE.Group();
world.lantern.position.set(0.42, 1.32, 0.42); horse.root.add(world.lantern);   // lyktan på sadeln, tänds i grottorna
riderHolder.add(rider.root); scene.add(horse.root); horse.seat.add(riderHolder); horse.hands = (i, out) => (riderHolder.parent === horse.seat && riderHolder.visible ? rider.hand(i, out) : null);
let save = defaultSave(), game = null, playing = false, menuOpen = false, net = null;
let ryk = null, sad = null, fin = null, duscha = null, nb = null, tkShown = 55;   // ryktläget och sadlingen, skapas längre ner
const nearOn = () => !!((ryk && ryk.on) || (sad && sad.on) || (fin && fin.on) || (duscha && duscha.on));
// Vad hästen har på sig. Till häst är den alltid sadlad. I butiken och utrustningsmenyn visas det man tittar på.
function tackMask() { if (!game || game.S.mode === 'ride') return 55; const show = document.body.classList.contains('boxing') || (menuOpen && (curTab === 'horse' || curTab === 'tack' || curTab === 'shop')); return show ? (catSel.horse === 'rug' && save.look.rug !== 'inget' ? 8 : 55) : save.stats.tk ?? 55; }
const dress = (lk = save.look) => { horse.tackDust = game ? save.stats.td || 0 : 0; tkShown = tackMask(); horse.setLook(lk, tkShown, game ? game.S.mode === 'ride' : true); };
const applyLook = (lk = save.look) => { if (!nearOn()) dress(lk); rider.setLook(lk); };
// Utseendemenyn: hästen eller ryttaren visas mitt i den fria delen av skärmen och går att snurra på.
const studio = { yaw: 0.75, pitch: 0.12, k: 0, ox: 0, oy: 0 }, STUDIO_TABS = ['horse', 'tack', 'rider', 'hub'];
// Kameran vrids mot hästen eller ryttaren i Häst och ryttare, och på menyns första sida om hästen redan står stilla.
let studioOn = false;
// Hästen rider vidare med menyn och kartan öppna. Den stannar bara när man provar utseende eller bygger på sin gård, för då visar bilden något annat.
const menuStill = () => menuOpen && (studioOn || (curTab === 'home' && homeS.in));
const inStudio = () => menuOpen && studioOn && STUDIO_TABS.includes(curTab);
// Fågelvy över den egna stallgården när man bygger och inreder: snett uppifrån, och man kan vrida och zooma.
const birdS = { yaw: 0.55, pitch: 0.72, dist: 88, was: false, keep: 0 };
const layoutS = { on: false, sel: null, drag: null };
const birdOn = () => ((menuOpen && curTab === 'home') || layoutS.on) && homeS.in && !homeS.visit && !!game && !game.S.inside;
applyLook();
let blob = null;
if (!q.shadow) {
  blob = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.26, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.scale.set(0.75, 1.45, 1); scene.add(blob);
}
// Hästarna i hagen
const NPC_NAMES = ['Bella', 'Bruno', 'Silver', 'Saga'], FOAL_NAMES = ['Freja', 'Molly', 'Pepp', 'Kola', 'Nova'];
const npcs = [];
{
  const R = rng(42), coats = ['brun', 'morkbrun', 'skimmel', 'isabell'], manes = ['svart', 'brun', 'gra', 'ljus'];
  for (let i = 0; i < 4; i++) {
    const h = buildHorse();
    h.setLook({ ...defaultSave().look, coat: coats[i], mane: manes[i], blaze: i % 2 ? 'stjarn' : 'ingen', legs: i % 2 ? 'pals' : 'morka', maneStyle: 'kort' }, false, false);
    scene.add(h.root);
    npcs.push({ h, R, s: SHAPES.hast, name: NPC_NAMES[i], zx: Z.pasture.x, zz: Z.pasture.z, zw: 96, zd: 64, x: Z.pasture.x + (R() - 0.5) * 80, z: Z.pasture.z + (R() - 0.5) * 55, yaw: R() * 6, tx: 0, tz: 0, wait: 2 + R() * 10, speed: 0 });
  }
  // Sällsynta vildhästar: var och en finns bara på en plats, och bara en kort stund varje dygn i spelet. Tiden är densamma för alla spelare.
  RARE.forEach((q, i) => { const h = buildHorse(); scene.add(h.root); h.root.visible = false;
    npcs.push({ h, R, s: SHAPES.hast, wild: true, rare: q, hidden: true, wslot: 10 + i, wid: 'r' + i, zx: q.x, zz: q.z, zw: 46, zd: 46, x: q.x + (R() - 0.5) * 20, z: q.z + (R() - 0.5) * 20, yaw: R() * 6, tx: 0, tz: 0, wait: 2 + R() * 6, speed: 0 }); });
  // En liten vild flock på blomsterängen
  for (let i = 0; i < 3; i++) {
    const h = buildHorse();
    h.setLook({ ...defaultSave().look, coat: ['black', 'svart', 'vit'][i], mane: ['ljus', 'svart', 'vit'][i], blaze: 'ingen', legs: 'pals', maneStyle: 'lang' }, false, false);
    scene.add(h.root);
    npcs.push({ h, R, s: SHAPES.hast, wild: true, wslot: i, wid: 'w' + i, zx: Z.meadow.x, zz: Z.meadow.z, zw: 150, zd: 120, x: Z.meadow.x + (R() - 0.5) * 100, z: Z.meadow.z + (R() - 0.5) * 80, yaw: R() * 6, tx: 0, tz: 0, wait: 2 + R() * 10, speed: 0 });
  }
}
// Fölhagen: två ston och tre föl som leker. Fölen är små, nyfikna och springer ibland ikapp.
{ const R = rng(99), f = PLACES[4];
  for (let i = 0; i < 5; i++) { const foal = i >= 2, h = buildHorse();
    h.setLook({ ...defaultSave().look, coat: ['brun', 'skimmel', 'fux', 'isabell', 'morkbrun'][i], mane: ['svart', 'gra', 'rod', 'ljus', 'svart'][i], blaze: i % 2 ? 'blas' : 'stjarn', legs: i % 2 ? 'strumpor' : 'pals', maneStyle: 'kort', ...(foal ? { ras: 'fol' } : {}) }, false, false);
    if (foal) h.root.scale.setScalar(0.56); scene.add(h.root);
    npcs.push({ h, R, s: foal ? SHAPES.fol : SHAPES.hast, foal, name: FOAL_NAMES[i], zx: f.x, zz: f.z, zw: 44, zd: 44, x: f.x + (R() - 0.5) * 36, z: f.z + (R() - 0.5) * 36, yaw: R() * 6, tx: 0, tz: 0, wait: 1 + R() * 6, speed: 0, top: foal ? 3.4 : 1.4, rest: foal ? 0.35 : 1 }); } }
// De två vilda flockarna följer sin rutt efter klockan. Hästarna skapas först när man är i närheten.
const lifeClock = { off: 0 }, lifeMs = () => Date.now() + lifeClock.off, herdMade = new Set();
function updateWildHerds(dt, px, pz) { const ms = lifeMs();
  for (const H of HERDS) { const c = H.roam.at(0, ms), near = Math.hypot(c.x - px, c.z - pz) < 280;
    if (near && !herdMade.has(H.id)) { herdMade.add(H.id); const k = HERDS.indexOf(H) * 5, R = rng(610 + k); for (let i = 0; i < 5; i++) { const h = buildHorse(), T = H.roam.at(i, ms); scene.add(h.root); const n = { h, R, s: SHAPES.hast, wild: true, herd: H, i, wslot: 20 + k + i, wid: 'h' + (k + i), zx: T.x, zz: T.z, zw: 90, zd: 90, x: T.x, z: T.z, yaw: 0, tx: T.x, tz: T.z, wait: 0, speed: undefined, off: false }; h.setLook(wildLook(n), false, false); n.hidden = Date.now() < wildOf(n).until; npcs.push(n); } } }
  for (const n of npcs) { if (!n.herd) continue; if (n === wildS.ride) { n.off = true; continue; } if (n.hidden) { n.h.root.visible = false; continue; }
    const T = n.herd.roam.at(n.i, ms), d = Math.hypot(n.x - px, n.z - pz), far = Math.min(d, Math.hypot(T.x - px, T.z - pz)) > 270;
    if (far) { n.h.root.visible = false; n.off = false; n.speed = undefined; n.wait = 0; n.fleeT = 0; n.x = T.x; n.z = T.z; continue; }
    npcPressed(n, px, pz); n.h.root.visible = true; if (n.speed === undefined) { n.speed = T.v; n.yaw = T.v ? Math.atan2(T.dx, T.dz) : n.i * 1.9; } n.zx = T.x; n.zz = T.z;
    if (n.fleeT > 0) { n.fleeT -= dt; n.off = true; walkTo(n, n.tx, n.tz, n.calm ? 2.2 : 7.5, dt); }
    else if (n.wait > 0) { n.wait -= dt; n.off = true; n.speed = Math.max(0, n.speed - 4 * dt); }
    else if (d < 5 && game && game.S.mode === 'foot' && (n.off || T.v === 0) && wildOf(n).trust >= 100) { n.off = true; n.speed = Math.max(0, n.speed - 4 * dt); }   // en häst som litar på en väntar
    else trail(n, T, dt, 7.8);
    n.h.root.position.set(n.x, heightAt(n.x, n.z), n.z); n.h.root.rotation.y = n.yaw; n.h.root.rotation.x = 0;
    n.h.update(dt, { speed: n.speed, steer: 0, jump: -1, mode: n.speed < 0.1 && (T.rest === 1 || n.off) && !n.react ? 'graze' : 'idle', react: n.react || null, slope: 0 }); }
}
// Den som trycker på mot en häst får den att flytta sig några steg, så att den aldrig spärrar vägen.
const onFoot = () => !!game && playing && game.S.mode === 'foot' && !game.S.inside && !wildS.ride;
function npcPressed(n, px, pz) { if (!(n.press > (onFoot() ? 1.6 : 0.6)) || n.react) return; n.press = 0; n.go = 3; n.wait = 0; const d = Math.hypot(n.x - px, n.z - pz) || 1, side = n.R() < 0.5 ? 0.6 : -0.6, ux = (n.x - px) / d, uz = (n.z - pz) / d;
  n.tx = n.x + (ux - uz * side) * 5; n.tz = n.z + (uz + ux * side) * 5; if (n.herd) { n.fleeT = 2; n.calm = true; } else if (Math.abs(n.tx - n.zx) > n.zw / 2 || Math.abs(n.tz - n.zz) > n.zd / 2) { n.tx = n.zx; n.tz = n.zz; } }
function updateNpcs(dt, fx, fz) {
  const foot = onFoot();
  updateWildHerds(dt, fx, fz);
  for (const n of npcs) {
    if (n === wildS.ride || (n.herd && !n.hidden)) continue;
    if (n.wild && n.hidden) { if (!n.rare && Date.now() > wildOf(n).until) refreshWild(); continue; }
    const dp = Math.hypot(n.x - fx, n.z - fz), rt = n.h.root; if (dp > 260) { if (!n.set) { n.set = true; rt.position.set(n.x, heightAt(n.x, n.z), n.z); rt.rotation.y = n.yaw; } else rt.userData.still = true; continue; } n.set = true; rt.userData.still = false;   // långt bort står hästen still, och då räcker det att den ses över ibland. Innan den har varit framme ska den ändå stå på sin plats, inte under marken mitt i byn
    n.go = Math.max(0, (n.go || 0) - dt); npcPressed(n, fx, fz);
    const see = foot && dp < 4.5 && !n.go && !(n.fleeT > 0) && petable(n); if (n.react || see) n.wait = Math.max(n.wait, 0.8);   // en tam häst stannar och tittar på den som kommer fram
    if (n.wait > 0) {
      n.wait -= dt; n.speed = Math.max(0, n.speed - 3 * dt);
      if (n.wait <= 0) { n.tx = n.zx + (n.R() - 0.5) * n.zw; n.tz = n.zz + (n.R() - 0.5) * n.zd; }
    } else {
      const dx = n.tx - n.x, dz = n.tz - n.z;
      if (Math.hypot(dx, dz) < 1.5) n.wait = (6 + n.R() * 14) * (n.rest || 1);
      else { const fl = n.fleeT > 0; n.fleeT = Math.max(0, (n.fleeT || 0) - dt);   // en skrämd vildhäst galopperar undan
        n.yaw += clamp(angDiff(n.yaw, detour(n, Math.atan2(dx, dz), Math.hypot(dx, dz), n.s, n)), -(fl ? 3 : 1.6) * dt, (fl ? 3 : 1.6) * dt); n.speed = fl ? Math.min(7.5, n.speed + 6 * dt) : Math.max(Math.min(n.top || 1.5, n.speed + 1.5 * dt), Math.min(n.speed, n.speed - 4 * dt)); const p = { x: n.x + Math.sin(n.yaw) * n.speed * dt, z: n.z + Math.cos(n.yaw) * n.speed * dt };
        if (yieldTo(p, n, n.yaw, n.s, dt, n) && (n.stuck = (n.stuck || 0) + dt) > 2) { n.stuck = 0; n.wait = 3; n.fleeT = 0; } n.x = p.x; n.z = p.z; }
    }
    if (!playing) { const dx = n.x - DX, dz = n.z - DZ, d = Math.hypot(dx, dz) || 1; if (d < 13) { n.x = DX + dx / d * 13; n.z = DZ + dz / d * 13; } }   // ingen häst går in framför bilden på startskärmen
    n.h.root.position.set(n.x, heightAt(n.x, n.z), n.z); n.h.root.rotation.y = n.yaw; n.h.root.rotation.x = 0;
    n.h.update(dt, { speed: n.turn ? 0.5 : n.speed, steer: 0, jump: -1, mode: n.wait > 0 && n.speed < 0.1 && !see && !n.react ? 'graze' : 'idle', react: n.react || null, slope: 0, look: see && !n.react ? clamp(angDiff(n.yaw, Math.atan2(fx - n.x, fz - n.z)), -1.1, 1.1) : 0 });
  }
}
// Kropparna som spelaren kan stöta emot, för varje bildruta: alla djur i närheten, och andra ryttares hästar när de står still.
const wagonO = {};
function gatherBodies(dt) {
  BODIES.length = ME.length = 0; if (!playing || game.S.inside) return; const S = game.S, ride = S.mode === 'ride', px = ride ? S.x : S.fx, pz = ride ? S.z : S.fz, py = ride ? S.y : S.fy;
  const add = (x, z, yaw, s, o, soft) => { if (o.press > 0) o.press -= dt; const d = Math.abs(x - px) + Math.abs(z - pz); if (d > 70 || (d < 12 && Math.abs(heightAt(x, z, py) - py) > 3)) return; BODIES.push({ x, z, yaw, s, o, soft }); };
  if (ride) ME.push({ x: S.x, z: S.z, yaw: S.yaw, s: SHAPES.hast, o: S }); else { if (!wildS.ride) ME.push({ x: S.fx, z: S.fz, yaw: S.fyaw, s: SHAPES.folk, o: input }); ME.push({ x: S.x, z: S.z, yaw: S.yaw, s: SHAPES.hast, o: S }); add(S.x, S.z, S.yaw, SHAPES.hast, S); }
  for (const n of npcs) if (n !== wildS.ride && !n.hidden && n.h.root.visible) add(n.x, n.z, n.yaw, n.s, n);
  if (moon.on) add(moon.x, moon.z, moon.yaw, SHAPES.hast, moon);
  for (const q of home.horses) if (q.h.root.visible) add(YARDPOS.x + q.x, YARDPOS.z + q.z, q.yaw, q.s, q);
  if (folS.on) add(folS.x, folS.z, folS.yaw, SHAPES.fol, folS, true);
  for (const a of [...life.ren, ...life.alg, ...life.far, ...life.sal]) if (a.live && !a.swim && (a.kind === 'sal' || a.speed !== undefined)) add(a.x, a.z, a.yaw, a.s, a);
  for (const a of animals.list) if (a.kind === 'deer') add(a.x, a.z, a.yaw, SHAPES.radjur, a);
  if (life.wagon) { const w = life.wagon.horse; add(w.x, w.z, w.yaw, SHAPES.hast, wagonO); }
  if (net) for (const [id, g] of ghosts) { const d = net.peers.get(id); if (d && d.sp < 0.3) add(g.x, g.z, g.yaw, SHAPES.hast, g, true); }   // går att tränga sig förbi, så att ingen kan spärra vägen för andra
}
// Vildhästar: man kan sitta upp på dem. De försöker kasta av en, men vänjer sig för varje ritt.
// En häst som har vant sig tar emot morötter, och efter två till fyra morötter finns en chans att den blir tam och flyttar hem.
let rareT = 0;
function updateRare(dt) { rareT -= dt; if (rareT > 0 || !game) return; rareT = 1.5; const wx = weather.state(), S = game.S, px = S.mode === 'ride' ? S.x : S.fx, pz = S.mode === 'ride' ? S.z : S.fz, A = areaSky(lifeMs()), e = { sno: A.cover, mist: A.mist, regn: A.cell ? A.cell.k : 0, niva: TIDE.level };
  for (const n of npcs) { if (!n.rare || wildS.ride === n) continue; const on = n.rare.when(tod, wx, e) && seedOf(n.rare.id + dayNow()) % 7 < (n.rare.dagar || 2) && Date.now() > wildOf(n).until;   // bara två eller tre dagar i veckan
    if (on && n.hidden) { n.hidden = false; n.h.setLook(wildLook(n), false, false); n.h.root.visible = true; n.x = n.zx + (n.R() - 0.5) * 20; n.z = n.zz + (n.R() - 0.5) * 20; n.spar = null; if (n.rare.tip && playing && !menuOpen && Math.hypot(px - n.x, pz - n.z) < 420) toast(n.rare.tip, 6000); }
    else if (!on && !n.hidden && (Date.now() < wildOf(n).until || Math.hypot(px - n.x, pz - n.z) > 90)) { n.hidden = true;   // försvinner aldrig framför ögonen på den som har hittat den
      n.h.root.visible = false; } } }
const WILD_NAMES = ['Storm', 'Dimma', 'Ljung', 'Bris', 'Skugga', 'Regn', 'Vilde', 'Tuva', 'Frost', 'Ask', 'Lo', 'Myr'];
const wildS = { ride: null, t: 0, bal: 0, steer: 0, feedT: 0, bar: null, tip: false };
const wildOf = n => { const w = save.wild && typeof save.wild === 'object' ? save.wild : (save.wild = {}); const o = w[n.wid] && typeof w[n.wid] === 'object' ? w[n.wid] : (w[n.wid] = {});
  for (const k of ['gen', 'trust', 'car', 'until']) if (!Number.isFinite(o[k])) o[k] = 0; return o; };
function wildLook(n) { if (n.rare) return { ...defaultSave().look, blaze: 'ingen', legs: 'pals', maneStyle: 'lang', ...n.rare.look };
  const R = rng(700 + n.wslot * 37 + wildOf(n).gen * 101), pick = a => a[Math.floor(R() * a.length)];
  return { ...defaultSave().look, coat: pick(OPTIONS.coat.items.filter(c => c.cost < 999)).id, mane: pick(OPTIONS.mane.items.filter(c => c.cost === 0)).id, pattern: 'ingen', blaze: pick(['ingen', 'stjarn', 'blas']), legs: pick(['pals', 'morka', 'strumpor']), maneStyle: 'lang' }; }
const wildTal = n => rollTalents(seedOf('wild' + n.wid + ':' + wildOf(n).gen + ':' + (save.username || '')), !!n.rare && seedOf('st' + n.wid + wildOf(n).gen + (save.username || '')) % 5 === 0);
function refreshWild() { rareT = 0; for (const n of npcs) if (n.wild && !n.rare) { n.h.setLook(wildLook(n), false, false); n.hidden = Date.now() < wildOf(n).until; n.h.root.visible = !n.hidden; } }
const wildNear = () => { const S = game.S; if (S.mode !== 'foot' || S.inside || homeS.in) return null; for (const n of npcs) if (n.wild && !n.hidden && Math.hypot(n.x - S.fx, n.z - S.fz) < 3.4) return n; return null; };
const wildRun = (n, t) => { n.calm = false; n.fleeT = t; n.wait = 0; n.tx = n.zx + (n.R() - 0.5) * n.zw; n.tz = n.zz + (n.R() - 0.5) * n.zd; };
function wildBar(on) {
  if (!wildS.bar && on) { const b = wildS.bar = el('div'); b.style.cssText = 'position:fixed;left:50%;top:max(150px,27%);transform:translateX(-50%);width:min(300px,62vw);z-index:6;pointer-events:none;text-align:center;font-weight:800;color:#fff;text-shadow:0 1px 3px rgba(40,28,18,.9)';
    const tr2 = el('div'); tr2.style.cssText = 'position:relative;height:8px;border-radius:4px;background:linear-gradient(90deg,#e06a55 0,#FFD873 24%,#9be07a 42%,#9be07a 58%,#FFD873 76%,#e06a55 100%);box-shadow:0 0 0 3px rgba(13,24,18,.54)';
    const mk = el('div'); mk.style.cssText = 'position:absolute;top:-8px;width:6px;height:24px;margin-left:-3px;border-radius:3px;background:#fff;box-shadow:0 0 0 2px #12201A'; tr2.append(mk);
    const tx = el('div'); tx.style.marginTop = '8px'; b.append(tr2, tx); b.mk = mk; b.tx = tx; document.body.append(b); }
  if (wildS.bar) wildS.bar.style.display = on ? 'block' : 'none';
}
function wildOn(n) {
  if (n.speed === undefined) n.speed = 0;
  wildS.ride = n; wildS.t = 0; wildS.bal = 0; n.wait = 0; n.fleeT = 0; n.h.seat.add(riderHolder); riderHolder.position.set(0, 0, 0); riderHolder.rotation.y = 0;
  const calm = wildOf(n).trust >= 100; wildBar(!calm); sfx('whinny');
  if (calm) toast('Hästen står lugnt och låter dig sitta upp.'); else { toast(wildS.tip ? 'Håll balansen!' : 'Håll balansen! Styr åt vänster och höger så att markören stannar i det gröna.'); wildS.tip = true; }
}
function wildOff(thrown) {
  const n = wildS.ride, S = game.S, w = wildOf(n); if (!n) return; wildS.ride = null; wildBar(false); scene.add(riderHolder); n.h.root.rotation.x = 0;
  const side = wildS.bal < 0 ? 1 : -1; S.fx = n.x + Math.cos(n.yaw) * 1.7 * side; S.fz = n.z - Math.sin(n.yaw) * 1.7 * side; S.fy = heightAt(S.fx, S.fz); S.fyaw = n.yaw; S.fspeed = 0;
  if (thrown) { w.trust = Math.max(0, w.trust - 4); sfx('land'); sfx('snort'); camShake = 0.9; wildRun(n, 4.5); toast(`Du blev avkastad! Hästen har vant sig till ${Math.round(w.trust)} %. Försök igen.`); }
  else { n.wait = 6; n.speed = 0; }
  cb.saveSoon();
}
function tameWild(n) {
  const w = wildOf(n), L = wildLook(n), look = {}; for (const k of HORSE_KEYS) look[k] = L[k];
  const free = WILD_NAMES.filter(x => x !== save.horseName && !save.herd.some(h => h.name === x)), name = free.length ? free[Math.floor(Math.random() * free.length)] : 'Vilde';
  save.herd.push({ id: Math.max(save.hid, 0, ...save.herd.map(o => o.id)) + 1, name, look, stats: { energy: 100, mood: 85, clean: 60 }, bondXp: 40, skills: { hopp: 0, fart: 0, kond: 0, smid: 0 }, tal: wildTal(n), born: Date.now(), t: Date.now() });
  save.tamed = (save.tamed || 0) + 1; w.gen++; w.trust = 0; w.car = 0; w.until = Date.now() + 3 * 3600e3; game.riderXp(60); sfx('boxbig'); n.h.emote('happy', 2.5);
  { const t = wildTal(n); toast(`${name} ${tr('litar på dig och följer med hem!')} ${isStar(t) ? tr('Det är en stjärnhäst!') + ' ' : ''}${TAL.map(k => tr(SKILLS.find(s => s[0] === k)[1]) + ' ' + stars(t[k])).join(' · ')}`, 9000); } setTimeout(() => { refreshWild(); refreshHome(); }, 2600); saveNow();
}
function wildAct(id) {
  if (id !== 'wride' && id !== 'wfeed') return false;
  if (id === 'wride') { if (wildS.ride) wildOff(false); else { const n = wildNear(); if (n) wildOn(n); } return true; }
  const n = wildNear(); if (!n || wildS.feedT > 0) return true; const w = wildOf(n);
  if (w.trust < 100) { toast('Hästen är för skygg för att äta ur handen. Rid den tills den har vant sig vid dig.'); return true; }
  if (ledigaBoxar() < 1) { toast('Du behöver en ledig stallplats hemma innan du kan tämja en häst.'); return true; }
  if (save.carrots < 1) { toast('Morötterna är slut. Köp fler i Butiken i menyn.'); sfx('no'); return true; }
  wildS.feedT = 1.8; save.carrots--; w.car++; sfx('crunch'); n.h.emote('happy', 1.6); n.wait = Math.max(n.wait, 8); n.speed = 0;
  // Efter den andra moroten finns en chans att hästen blir tam, och chansen växer för varje morot.
  if (w.car >= 2 && Math.random() < [0, 0, 0.35, 0.6, 0.85][Math.min(4, w.car)]) tameWild(n);
  else if (w.car >= 4) { w.car = 0; w.trust = 70; wildRun(n, 5); sfx('snort'); toast('Hästen blev skygg och sprang iväg. Rid den en stund till och försök igen.'); }
  else toast(w.car < 2 ? 'Hästen äter moroten ur din hand. Ge den en till.' : 'Hästen tvekar. Ge den en morot till.');
  cb.saveSoon(); return true;
}
function updateWild(dt) {
  if (wildS.feedT > 0) wildS.feedT -= dt;
  const n = wildS.ride; if (!n) return; const S = game.S, w = wildOf(n), calm = w.trust >= 100, k = calm ? 0 : lerp(1, 0.35, w.trust / 100);
  wildS.t += dt;
  if (calm) n.speed = Math.max(0, n.speed - 4 * dt);
  else { n.speed = Math.min(7.5, n.speed + 5 * dt);
    const far = Math.hypot(n.x - n.zx, n.z - n.zz) > Math.min(n.zw, n.zd) * 0.5, back = angDiff(n.yaw, Math.atan2(n.zx - n.x, n.zz - n.z));
    n.yaw += (far ? clamp(back, -1, 1) * 1.8 : Math.sin(wildS.t * 1.3) * 1.2 + Math.sin(wildS.t * 3.1) * 0.8) * dt; }
  { const p = { x: n.x + Math.sin(n.yaw) * n.speed * dt, z: n.z + Math.cos(n.yaw) * n.speed * dt }, hit = yieldTo(p, n, n.yaw, n.s, dt, n); if (collide(p, 0.7) || hit) n.yaw += 2.2 * dt; n.x = p.x; n.z = p.z; }
  const buck = Math.sin(wildS.t * 8.5) * k;
  n.h.root.position.set(n.x, heightAt(n.x, n.z) + Math.max(0, buck) * 0.16, n.z); n.h.root.rotation.y = n.yaw; n.h.root.rotation.x = buck * 0.13;
  n.h.update(dt, { speed: n.speed, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 });
  // Balansen: hästen kastar en åt sidorna, och man parerar genom att styra emot.
  if (calm) wildS.bal *= Math.max(0, 1 - dt * 4);
  else { const push = (Math.sin(wildS.t * 1.9 + 1) + 0.7 * Math.sin(wildS.t * 4.3)) * 0.72 * k * Math.min(1, 0.25 + wildS.t / 3);   // de första sekunderna är hästen lite lugnare
    wildS.bal += (push + wildS.steer * 1.45 + wildS.bal * 0.4) * dt;
    w.trust = Math.min(100, w.trust + dt * 2.4);
    if (w.trust >= 100) { wildBar(false); sfx('good'); n.h.emote('happy', 2); toast('Hästen har vant sig vid dig! Hoppa av och bjud den på morötter.'); cb.saveSoon(); } }
  S.fx = n.x; S.fz = n.z; S.fy = heightAt(n.x, n.z); S.fyaw = n.yaw; S.fspeed = 0;
  if (wildS.bar) { wildS.bar.mk.style.left = (50 + clamp(wildS.bal, -1, 1) * 50) + '%'; wildS.bar.tx.textContent = `${tr('Vana')} ${Math.round(w.trust)} %`; }
  if (Math.abs(wildS.bal) > 1) wildOff(true);
  if (menuOpen || S.mode !== 'foot') wildOff(false);
}
// Någon annans häst: man kan klappa, borsta och ge den en morot. Ägaren ser det hos sig, och hästen blir gladare.
const careOut = { to: '', k: 0, s: 0, xpT: 0 }, CARE_KINDS = ['pat', 'brush', 'feed'];
const ghostNear = () => { const S = game.S; if (S.mode !== 'foot' || S.inside || !net) return null; for (const [id, g] of ghosts) { const d = net.peers.get(id); if (d && Math.hypot(g.x - S.fx, g.z - S.fz) < 2.9) return { g, d }; } return null; };
function ghostAct(id) {
  const k = ['gpat', 'gbrush', 'gfeed'].indexOf(id); if (k < 0) return false;
  const q = ghostNear(), S = game.S; if (!q || S.react) return true; const hn = q.d.hn || tr('hästen');
  if (k === 2) { if (save.carrots < 1) { toast('Morötterna är slut. Köp fler i Butiken i menyn.'); sfx('no'); return true; } save.carrots--; }
  S.fyaw = Math.atan2(q.g.x - S.fx, q.g.z - S.fz); S.ft = { x: S.fx, z: S.fz, yaw: S.fyaw }; S.react = { kind: CARE_KINDS[k], t: 0, dur: 2.6, other: true };
  q.g.h.emote('happy', 2.2); sfx(k === 0 ? 'snort' : k === 1 ? 'brush' : 'crunch'); careOut.to = q.d.n; careOut.k = k; careOut.s = Date.now();
  if (Date.now() - careOut.xpT > 40000) { careOut.xpT = Date.now(); game.riderXp(4); }
  toast([`Du klappar ${hn}.`, `Du borstar ${hn}.`, `${hn} äter moroten ur din hand.`][k]); cb.saveSoon(); return true;
}
// Hästarna ute i världen och i någon annans stall: man kan klappa dem och ge dem en morot. En vildhäst måste först lita på en.
const petS = { o: null, kind: '' };
const petable = n => !n.wild || (!n.hidden && wildOf(n).trust >= 100);
function petNear() {
  if (!onFoot()) return null; const S = game.S; let best = null, bd = 3.3;
  const see = (o, x, z, name, box) => { const d = Math.hypot(x - S.fx, z - S.fz); if (d < bd) { bd = d; best = { o, x, z, name, box, d }; } };
  for (const n of npcs) if (n.h.root.visible && petable(n)) see(n, n.x, n.z, n.name || 'vildhästen');
  if (homeS.visit) for (const q of home.horses) see(q, YARDPOS.x + q.x, YARDPOS.z + q.z, q.name, !q.out);
  if (best) best.first = !game.nearHorse() || Math.hypot(S.x - S.fx, S.z - S.fz) > best.d; return best;   // first: närmare än den egna hästen
}
const petKey = k => { const q = petNear(); return !!q && q.first && (k === 'f' || (!q.o.wild && !game.nearShop())); };
function petStart(q, kind) {
  const S = game.S, o = q.o; if (S.react) return false;
  if (kind === 'feed') { if (save.carrots < 1) { toast('Morötterna är slut. Köp fler i Butiken i menyn.'); sfx('no'); return false; } save.carrots--; }
  // Man ställer sig framför mulen eller vid halsen, på den sida där man redan står. Hästen vänder sig mot den som har en morot.
  const k = o.foal ? 0.56 : 1, dx = S.fx - q.x, dz = S.fz - q.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw), sd = dx * c - dz * s < 0 ? -1 : 1, d = Math.hypot(dx, dz) || 1, r = o.foal ? 1.3 : 1.95, g = o.foal ? 0.68 : 0.85;
  let ft = q.box ? { x: S.fx, z: S.fz } : kind === 'feed' ? { x: q.x + dx / d * r, z: q.z + dz / d * r } : { x: q.x + s * k + c * g * sd, z: q.z + c * k - s * g * sd };
  if (collide({ ...ft }, 0.3)) ft = { x: S.fx, z: S.fz };
  const a = kind === 'feed' ? 0 : 0.85 * k; S.ft = { ...ft, yaw: Math.atan2(q.x + s * a - ft.x, q.z + c * a - ft.z) }; S.goMount = null;
  S.react = { kind, t: 0, dur: kind === 'feed' ? 3.6 : 2.8, other: true }; petS.o = o; petS.kind = kind; petS.turn = kind === 'feed' && !q.box; petS.ate = false; o.press = 0;
  o.h.emote('happy', 2.4); sfx(kind === 'feed' ? 'lips' : 'snort'); spawnFx(kind, { x: q.x, z: q.z, yaw: petS.turn ? Math.atan2(dx, dz) : o.yaw, y: heightAt(q.x, q.z), k });
  if (Date.now() - careOut.xpT > 40000) { careOut.xpT = Date.now(); game.riderXp(4); }
  cb.saveSoon(); return true;
}
function updatePet(dt) { const o = petS.o; if (!o) return; const S = game.S, r = S.react;
  if (!r || !r.other) { o.react = null; o.turn = false; petS.o = null; return; }
  o.react = { kind: petS.kind, t: r.t, low: o.foal ? 0.35 : 1.05 }; if (petS.kind === 'feed' && r.t > 0.4 && !petS.ate) { petS.ate = true; sfx('crunch'); }
  o.turn = false; if (petS.turn) { const h = o.h.root.position, e = angDiff(o.yaw, Math.atan2(S.fx - h.x, S.fz - h.z)); o.turn = Math.abs(e) > 0.12; o.yaw += clamp(e, -3 * dt, 3 * dt); } }
function petAct(id) { if (id !== 'npat' && id !== 'nfeed') return false; const q = petNear(), f = id === 'nfeed'; if (!q || (f && q.o.wild)) return true; const n = tr(q.name); if (petStart(q, f ? 'feed' : 'pat')) toast(f ? `${n} äter moroten ur din hand.` : `Du klappar ${n}.`); return true; }
// Prata med hästen: hästen gnäggar, och under står vad den menar. Man svarar med ett förslag eller egna ord.
// Replikerna är färdigskrivna och ligger i js/talk_xx.js, en fil per språk. js/talk.js väljer bland dem.
const _tv = new THREE.Vector3(), _tv2 = new THREE.Vector3();
const talkS = { open: false, busy: false, el: null, nextT: 200 + Math.random() * 160, pend: false, turns: 0, xp: [], typeT: 0, seq: 0 };
const canTalk = () => playing && !!game && !game.S.inside && !wildS.ride && (game.S.mode === 'ride' || !!game.nearHorse());
// Hur hästen har det just nu. Biblioteket väljer helst ämnen som passar in.
function talkNow() {
  const S = game.S, st = save.stats, T = horseTraits(save), w = wHere || {}, riding = S.mode === 'ride';
  return { riding, energy: st.energy, clean: st.clean, mood: st.mood, jumps: save.jumps || 0, bond: bondLevel(save.bondXp), carrots: save.carrots || 0, tod, treat: T.treat, place: T.place, quirk: T.quirk,
    rain: (w.rain || 0) > 0.3, snow: (w.snow || 0) > 0.3, water: S.surface === 'water', forest: forestAt(S.x, S.z) > 0.58 };
}
// Det hästen säger står fritt över dess huvud, utan ruta. Svarsförslagen ligger som små brickor längst ner.
function talkPanel() {
  if (talkS.el) return talkS.el;
  const p = talkS.el = el('div'); p.id = 'talk';
  const box = el('div', 'tbox');
  const sub = el('em');
  const say = el('div', 'tsay');
  box.append(sub, say);
  const low = el('div', 'tlow');
  const rp = el('div', 'trow');
  const fm = el('form'); fm.style.display = 'none'; const inp = el('input'); inp.maxLength = 120; inp.autocomplete = 'off';
  const go = el('button', '', tr('Säg')); go.type = 'submit'; go.className = 'sm'; fm.append(inp, go);
  fm.addEventListener('submit', e => { e.preventDefault(); const raw = inp.value.slice(0, 120).trim(), t = cleanChat(raw, 120).trim(); inp.value = ''; fm.style.display = 'none'; if (!raw) return; /* texten stannar i webbläsaren, så ordfiltret behövs bara för ord som hästen inte känner igen */ if ((t && !t.includes('♥♥♥')) || horseKnows(raw)) horseSay({ text: raw }); else toast('Säg något snällt till din häst.'); });
  low.append(rp, fm); p.append(box, low); Object.assign(p, { box, sub, say, rp, fm, inp }); document.body.append(p); return p;
}
function talkReplies(list, picker, extras = true) {
  const p = talkPanel(); p.rp.replaceChildren(); p.fm.style.display = 'none';
  const pill = (t, fn, dim) => { const b = el('button', dim ? 'dim' : '', t); b.addEventListener('click', fn); p.rp.append(b); return b; };
  list.forEach((t, i) => pill(t, () => picker(t, i)));
  if (extras) { if (chatOn) pill(tr('Skriv själv …'), () => { p.fm.style.display = 'flex'; p.inp.focus(); }, true); pill(tr('Hej då'), () => closeTalk(), true); }
}
function openTalk() {
  if (!canTalk()) { toast('Gå fram till din häst för att prata med den.'); return; }
  if (menuOpen) closeMenu(); const p = talkPanel(); p.style.display = 'block'; talkS.open = true; talkS.turns = 0; talkS.asked = []; loadTalk(getLang());
  p.inp.placeholder = tr('Skriv till din häst …');
  if (talkS.pend) { talkS.pend = false; horseSay({}); }
  else { sfx('nicker'); p.sub.textContent = `${save.horseName} ${tr('spetsar öronen och lyssnar')}`; p.say.textContent = '';
    talkReplies(TALK_ASK.map(q => tr(q[1])), (t, i) => askTalk(TALK_ASK[i][0])); }
}
const TALK_ASK = [['how', 'Hur mår du i dag?'], ['any', 'Vad tänker du på?'], ['go', 'Vart vill du rida?']];
const askTalk = ask => { talkS.asked.push(ask); horseSay({ ask }); };
function closeTalk() { if (!talkS.open) return; talkS.open = false; talkS.seq++; talkS.busy = false; if (talkS.el) { talkS.el.style.display = 'none'; talkS.el.inp.blur(); } canvas.focus(); }
// said: { ask } en av frågorna i TALK_ASK, { pick } ett av de tre svaren, { text } egna ord, eller {} om hästen börjar.
async function horseSay(said) {
  if (talkS.busy || !talkS.open) return; talkS.busy = true; const seq = ++talkS.seq, p = talkPanel(), spoke = !!said.ask || said.pick >= 0 || !!said.text;
  p.rp.replaceChildren(); p.fm.style.display = 'none'; p.sub.textContent = `${save.horseName} ${tr('tänker efter …')}`; p.say.textContent = '';
  const [res] = await Promise.all([askHorse(getLang(), said, talkNow()).catch(() => null), new Promise(r => setTimeout(r, 450))]);   // en liten tankepaus
  if (seq !== talkS.seq || !talkS.open) return; talkS.busy = false;
  if (!res) { p.sub.textContent = ''; p.say.textContent = tr('Hästen frustar bara. Försök igen om en stund.'); talkReplies([], null); return; }
  talkS.turns++;
  // Gnägget först, sedan vad hästen menar.
  sfx(res.feel === 'trott' ? 'snort' : res.feel === 'orolig' ? 'neigh2' : res.feel === 'nyfiken' || res.feel === 'lugn' ? 'nicker' : 'whinny'); horse.emote(res.feel === 'orolig' ? 'alert' : res.feel === 'stolt' ? 'proud' : 'happy', 2);
  p.sub.textContent = save.horseName + ' ' + tr({ glad: 'gnäggar glatt', orolig: 'gnäggar oroligt', stolt: 'gnäggar stolt', trott: 'frustar trött', nyfiken: 'gnäggar nyfiket' }[res.feel] || 'gnäggar');
  p.say.textContent = ''; let k = 0; clearInterval(talkS.typeT); talkS.typeT = setInterval(() => { k += 2; p.say.textContent = res.say.slice(0, k); if (k >= res.say.length) clearInterval(talkS.typeT); }, 22);
  // Ett vänligt svar stärker bandet. Högst sex gånger per tio minuter, så att det inte går att tjata sig till nivåer.
  if (spoke) save.talks = (save.talks || 0) + (talkS.turns === 1 ? 1 : 0);
  if (spoke) { const now = Date.now(); talkS.xp = talkS.xp.filter(t => now - t < 600e3); if (talkS.xp.length < 6) { talkS.xp.push(now); game.bond(3, 3); save.stats.mood = clamp(save.stats.mood + 2, 0, 100); cb.saveSoon(); } }
  // Mitt i ett ämne: tre svar att välja på. Är ämnet slut kan man be om mer, eller ställa en fråga man inte har ställt än.
  if (res.replies.length) return talkReplies(res.replies, (t, i) => horseSay({ pick: i }));
  if (talkS.turns >= 8) return talkReplies([], null);
  const q = TALK_ASK.find(x => x[0] !== 'any' && !talkS.asked.includes(x[0]));
  talkReplies([tr('Berätta mer.'), ...(q ? [tr(q[1])] : [])], (t, i) => (i ? askTalk(q[0]) : horseSay({ ask: 'any' })));
}
function updateTalk(dt) {
  if (talkS.open && (!canTalk() || menuOpen)) closeTalk();
  if (!talkS.open && !talkS.pend && canTalk() && game.S.speed < 4 && (talkS.nextT -= dt) < 0) { talkS.nextT = 300 + Math.random() * 240; talkS.pend = true; sfx('whinny'); horse.emote('alert', 1.6); toast(!touch ? `${save.horseName} vill säga något. Tryck N för att lyssna.` : actionList().length > 1 ? `${save.horseName} vill säga något. Tryck på Mer och välj Prata för att lyssna.` : `${save.horseName} vill säga något. Tryck på Prata för att lyssna.`); }
}
// Dricka: står hästen vid vatten kan den sänka huvudet och dricka. Det ger energi.
const drinkS = { t: 0, last: -99, gras: null };   // gras: fläcken hästen äter av, när den betar i stället för att dricka
const atWater = () => { const S = game.S; if (S.inside || S.swim) return false; if (S.surface === 'water') return true;
  for (const d of [1.2, 2.4, 3.6]) { const x = S.x + Math.sin(S.yaw) * d, z = S.z + Math.cos(S.yaw) * d; if (surfaceAt(x, z, heightAt(x, z)) === 'water') return true; } return false; };
const canDrink = () => playing && !wildS.ride && drinkS.t <= 0 && game.S.speed < 0.6 && (game.S.mode === 'ride' || !!game.nearHorse()) && atWater();
function drinkAct() {
  if (!canDrink()) return; drinkS.t = 3.6; drinkS.gras = null; game.S.gait = 0; sfx('drink');
  const st = save.stats, fresh = T - drinkS.last > 60; drinkS.last = T;
  if (fresh) { save.drinks = (save.drinks || 0) + 1; st.energy = clamp(st.energy + 22, 0, 100); st.mood = clamp(st.mood + 3, 0, 100); game.bond(1, 2); cb.saveSoon(); }
  toast(fresh ? `${save.horseName} dricker och blir piggare.` : `${save.horseName} smuttar lite på vattnet.`);
}
// Äta gräs: där gräset är högt får hästen sänka huvudet och beta. Det ger energi så länge den äter, och rider man iväg slutar den.
// Det höga gräset tar slut på stället, så sedan får man rida några steg till nästa. k = hur mycket som är uppätet, 0 till 1.
const BETE = { tid: 10, energi: 25, r: 2.5, vila: 600 }, beten = [], betad = { q: null, r: 0 };
const mule = () => { const S = game.S; return { x: S.x + Math.sin(S.yaw) * 1.1, z: S.z + Math.cos(S.yaw) * 1.1 }; };
const betet = m => beten.find(q => T - q.at < BETE.vila && Math.hypot(q.x - m.x, q.z - m.z) < BETE.r);
function canGraze() { const S = game.S; if (!playing || wildS.ride || drinkS.t > 0 || S.speed > 0.6 || S.jump || S.inside || S.swim || S.cave || S.hmove || S.react || !(S.mode === 'ride' || game.nearHorse()) || atWater()) return false;
  const m = mule(), q = betet(m); return !(q && q.k >= 1) && tallAt(m.x, m.z) && surfaceAt(m.x, m.z, heightAt(m.x, m.z)) === 'grass'; }
function grazeAct() {
  if (!canGraze()) return; const m = mule(); let q = betet(m); if (!q) { beten.unshift(q = { ...m, k: 0, at: T }); beten.length = Math.min(beten.length, 12); }
  drinkS.gras = q; drinkS.t = BETE.tid * (1 - q.k); drinkS.ljud = 0.4; game.S.gait = 0; game.S.called = false; toast(`${save.horseName} äter av det höga gräset och blir piggare.`);
}
// Körs före ridningen, så att hästen går i samma stund som man ber den.
function updateGraze(dt) {
  const q = drinkS.gras, S = game.S; if (!q) return;
  if (drinkS.t <= 0 || S.jump || S.called || S.hmove || S.react || (S.mode === 'ride' && (S.gait > 0 || Math.abs(input.steer) > 0.3 || input.my > 0.3))) { drinkS.t = 0; drinkS.gras = null; cb.saveSoon(); return; }
  const st = save.stats, d = Math.min(dt, drinkS.t) / BETE.tid; q.k = Math.min(1, q.k + d); q.at = T; st.energy = clamp(st.energy + BETE.energi * d, 0, 100);
  if ((drinkS.ljud -= dt) < 0) { drinkS.ljud = 2.1; sfx('crunch'); }
  if (drinkS.t <= dt) { q.k = 1; st.mood = clamp(st.mood + 4, 0, 100); game.bond(1, 2); toast(`${save.horseName} har ätit upp här. Lite längre bort finns mer högt gräs.`); }
}
// Gräset blir kort där hästen har ätit. Bara den senaste fläcken syns, och den växer upp mjukt innan nästa visas.
function betesFlack(dt) { const b = betad, q = beten[0] && (drinkS.gras || b.q || beten[0]); if (q !== b.q) { b.r -= dt * 1.5; if (b.r <= 0) { b.r = 0; b.q = q; } } else if (q) b.r += (1.5 * Math.sqrt(q.k) - b.r) * Math.min(1, dt * 2); return b; }
// Gyllene hästskor
const shoeGroup = new THREE.Group(); scene.add(shoeGroup);
// Hästskor i fem värden. Färgen visar värdet: silver 1, guld 3, blå 5, lila 10 och regnbåge 50.
// Hästskorna: riktiga skor med sömhål som svävar, snurrar och omges av ett mjukt sken som syns på håll.
const shoeGeo = (() => { const sh = new THREE.Shape(), a0 = -Math.PI / 2 + 0.62, a1 = Math.PI * 1.5 - 0.62, R = 0.34, r = 0.2;
  sh.absarc(0, 0, R, a0, a1, false); sh.absarc(0, 0, r, a1, a0, true); sh.closePath();
  for (let i = 0; i < 6; i++) { const a = a0 + 0.35 + (i < 3 ? i * 0.42 : (a1 - a0) - 0.7 - (5 - i) * 0.42), h = new THREE.Path(); h.moveTo(Math.cos(a) * 0.27 + 0.022, Math.sin(a) * 0.27); for (let k = 1; k <= 6; k++) h.lineTo(Math.cos(a) * 0.27 + Math.cos(-k * Math.PI / 3) * 0.022, Math.sin(a) * 0.27 + Math.sin(-k * Math.PI / 3) * 0.022); sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -0.035); g.scale(1, 1.14, 1); return g; })();
const beamGeo = new THREE.CylinderGeometry(0.32, 0.32, 9, 12, 1, true);
const glowTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.25, 'rgba(255,255,255,0.35)'); g.addColorStop(0.6, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
const SHOE_COL = { 1: ['#e3e7ee', '#8a93a0'], 3: ['#f6c935', '#c98a00'], 5: ['#5aa6ff', '#1558c0'], 10: ['#bb7bff', '#6a22c8'], 50: ['#ff7ac0', '#e0248a'] }, shoeMats = {}, beamMats = {}, glowMats = {};
for (const v in SHOE_COL) { shoeMats[v] = new THREE.MeshStandardMaterial({ color: SHOE_COL[v][0], emissive: SHOE_COL[v][1], emissiveIntensity: v > 1 ? 1.1 : 0.7, metalness: 0.75, roughness: 0.28 });
  beamMats[v] = new THREE.MeshBasicMaterial({ color: SHOE_COL[v][0], transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
  glowMats[v] = new THREE.SpriteMaterial({ map: glowTex, color: SHOE_COL[v][0], transparent: true, opacity: v > 1 ? 0.75 : 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }); }
function shoeMesh(s) {
  const g = new THREE.Group(), k = s.v >= 50 ? 1.9 : s.v >= 10 ? 1.5 : s.v >= 5 ? 1.25 : s.v >= 3 ? 1.1 : 0.95; g.position.set(s.x, s.y + 1.15, s.z); g.userData.id = s.id; g.userData.v = s.v; g.userData.k = k;
  const m = new THREE.Mesh(shoeGeo, shoeMats[s.v] || shoeMats[1]); m.scale.setScalar(k); m.rotation.x = -0.18; g.add(m);
  const gl = new THREE.Sprite(glowMats[s.v] || glowMats[1]); gl.scale.setScalar(2.4 * k); g.add(gl);
  if (s.v >= 10) { const b = new THREE.Mesh(beamGeo, beamMats[s.v]); b.position.y = 4.2; b.scale.set(k, s.v >= 50 ? 2.4 : 1.4, k); g.add(b); }   // bara de sällsynta har en ljuspelare
  return g;
}
function showShoes(list) { shoeGroup.clear(); for (const s of list) shoeGroup.add(shoeMesh(s)); }
// En upplockad sko glittrar och krymper bort under åtta sekunder. Så länge hinner andra ryttare också ta den.
const FADE = 8, fades = new Map(), fadeGroup = new THREE.Group(); scene.add(fadeGroup);
let pickStamp = 0, pickId = 0, lastPick = null;
function startFade(s, mine) {
  if (fades.has(s.id)) return;
  let mesh = null; if (mine) { mesh = shoeMesh(s); fadeGroup.add(mesh); }
  fades.set(s.id, { t: FADE, mine, mesh });
}
function updateFades(dt, T) {
  for (const [id, f] of fades) {
    f.t -= dt;
    const g = f.mesh || shoeGroup.children.find(c => c.userData.id === id);
    if (g) { const k = Math.max(0, f.t / FADE); g.children[0].scale.setScalar(g.userData.k * (0.25 + 0.75 * k) * (1 + 0.15 * Math.sin(T * 14))); g.children[1].scale.setScalar(g.userData.k * 2.3 * k); g.children[0].rotation.y = T * 7; }
    if (f.t <= 0 || (!f.mine && !g)) { if (f.mesh) fadeGroup.remove(f.mesh); else if (game) game.expireShoe(id); fades.delete(id); }
  }
}
// Hjärtan när hästen blir omskött
const hearts = [];
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); c.fillStyle = '#ff6f91'; c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(4, 34, 8, 10, 22, 10); c.bezierCurveTo(28, 10, 32, 15, 32, 20); c.bezierCurveTo(32, 15, 36, 10, 42, 10); c.bezierCurveTo(56, 10, 60, 34, 32, 56); c.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 64;
  const c2 = cv2.getContext('2d'); c2.fillStyle = '#fffbe6'; c2.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, r = k % 2 ? 7 : 30; c2.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  c2.fill();
  const tex2 = new THREE.CanvasTexture(cv2); tex2.colorSpace = THREE.SRGBColorSpace;
  hearts.tex = { heart: tex, spark: tex2 };
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; s.scale.setScalar(0.4); scene.add(s); hearts.push({ s, t: 1 }); }
}
// Klappa ger hjärtan vid halsen, mata ger några hjärtan vid mulen och borsta ger glitter längs kroppen.
function spawnFx(kind, at) {
  const S = at || game.S, big = S.k || 1, spark = kind === 'brush' || kind === 'wash', n = kind === 'feed' ? 3 : 7, delay = kind === 'feed' ? 1.2 : 0.3;
  hearts.forEach((h, i) => {
    if (i >= n) { h.t = 1; return; }
    const along = (spark ? -0.7 + Math.random() * 1.5 : kind === 'feed' ? 1.7 : 0.9) * big, side = spark ? 0.38 : 0;
    h.s.material.map = spark ? hearts.tex.spark : hearts.tex.heart; h.s.scale.setScalar(spark ? 0.28 : 0.4); h.s.material.color.set(kind === 'wash' ? '#9fd8ff' : '#ffffff');
    h.t = -(delay + i * (spark ? 0.36 : 0.22)) / 1.5;
    h.x = S.x + Math.sin(S.yaw) * along + Math.cos(S.yaw) * side + (Math.random() - 0.5) * 0.4; h.z = S.z + Math.cos(S.yaw) * along - Math.sin(S.yaw) * side + (Math.random() - 0.5) * 0.4;
    h.y = S.y + (spark ? 1.2 + Math.random() * 0.5 : 1.9) * big;
  });
}

roleTags = [];
// Personerna i världen står på sina platser med namnskylt över huvudet.
for (const n of NPCS) {
  if (n.trade) continue;   // hovslagaren och veterinären står vid sina hus i startbyn, se makeVillagers
  const r = buildRider(), h = new THREE.Group();
  r.setLook({ ...defaultSave().look, ...n.look }); h.add(r.root); h.position.set(n.x, heightAt(n.x, n.z) + HIP, n.z); h.rotation.y = n.yaw;
  r.update(1, { mounted: false, speed: 0, gait: 0, stride: 0, action: null, wave: -1, jump: -1 });
  const tag = nameTag(tr(n.name)); roleTags.push([tag, n.name]); tag.position.set(n.x, heightAt(n.x, n.z) + 2.25, n.z); tag.scale.set(3, 0.75, 1);
  tag.visible = n.id !== 'owner';   // står bakom disken, där skylten Butik redan hänger framför
  scene.add(h, tag);
}

// Hovslagaren och veterinären i startbyn: de ger dagens uppdrag, står vid sin dörr och går bara fram till bommen när hästen blir omskött.
const villagers = [];
function makeVillagers() { for (const npc of NPCS) { if (!npc.trade) continue; const h = HOUSES.find(q => q.vil === MITT && q.trade === npc.trade), r = buildRider(), g = new THREE.Group(), tag = nameTag(tr(npc.name));
  r.setLook({ ...defaultSave().look, ...npc.look }); g.add(r.root); roleTags.push([tag, npc.name]); tag.scale.set(3, 0.75, 1); scene.add(g, tag);
  const home = h.loc(0, -h.hd - 1.8); villagers.push({ r, g, tag, v: MITT, h, npc, home, x: home.x, z: home.z, yaw: h.ry + Math.PI, wait: 0, act: null }); } }
function updateVillagers(dt) { if (!game) return; const S = game.S, px = S.mode === 'foot' ? S.fx : S.x, pz = S.mode === 'foot' ? S.fz : S.z;
  if (!villagers.length && Math.hypot(px - MITT.x, pz - MITT.z) < 260) makeVillagers();
  // Vilket hus hästen är på väg till eller står vid just nu.
  const busy = S.hmove || (S.react && S.mode === 'foot'), bx = S.hmove ? S.hmove.x : S.x, bz = S.hmove ? S.hmove.z : S.z;
  for (const V of villagers) { const on = Math.hypot(px - V.v.x, pz - V.v.z) < 230; if (!on) { if (V.g.visible) V.g.visible = V.tag.visible = false; continue; } let sp = 0;
    // En person långt bort är bara några bildpunkter hög: då ritas den inte, och skuggan bara när man är nära.
    { const d = Math.hypot(px - V.x, pz - V.z), vis = d < 85, sh = d < 32; if (V.g.visible !== vis) V.g.visible = V.tag.visible = vis; if (V.sh !== sh) { V.sh = sh; V.g.traverse(o => { if (!o.isMesh) return; if (o.userData.cs === undefined) o.userData.cs = o.castShadow; o.castShadow = sh && o.userData.cs; }); } }
    // Medan man tvättar hästen går ingen fram till den, och skylten över huvudet är inte i vägen.
    const tv = duscha && duscha.on; V.tag.visible = V.g.visible && !tv; if (tv && V.wait <= 0.5 && Math.hypot(V.x - S.x, V.z - S.z) > 2.6) V.wait = 0.5;
    const st = busy && !horse.skin && Math.hypot(bx - V.h.hitch.x, bz - V.h.hitch.z) < 3.5;
    if (st) { // gå fram till hästens sida och arbeta medan hästen blir omskött
      const t = V.h.loc(4.2 - 1.3, -V.h.hd - 2.2), dx = t.x - V.x, dz = t.z - V.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { sp = 1.9; V.yaw += angDiff(V.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); V.x += (dx / d) * sp * dt; V.z += (dz / d) * sp * dt; V.act = null; }
      else { V.yaw += angDiff(V.yaw, Math.atan2(S.x - V.x, S.z - V.z)) * Math.min(1, dt * 6); if (S.react) { V.act = V.act || { kind: 'brush', t: 0 }; V.act.t += dt / 1.5; if (V.act.t >= 1) V.act.t = 0; } else V.act = null; }
      V.wait = 1.5; }
    else { V.act = null;
      if (V.wait > 0) V.wait -= dt;
      else { const dx = V.home.x - V.x, dz = V.home.z - V.z, d = Math.hypot(dx, dz), far = d > 0.25; V.yaw += angDiff(V.yaw, far ? Math.atan2(dx, dz) : V.h.ry + Math.PI) * Math.min(1, dt * 6); if (far) { sp = 1.3; V.x += (dx / d) * sp * dt; V.z += (dz / d) * sp * dt; } } }
    V.npc.x = V.x; V.npc.z = V.z;   // man pratar med personen där den går
    const y = heightAt(V.x, V.z); V.g.position.set(V.x, y + HIP, V.z); V.g.rotation.y = V.yaw; V.tag.position.set(V.x, y + 2.25, V.z);
    V.r.update(dt, { mounted: false, speed: sp, gait: 0, stride: 0, action: V.act, wave: -1, jump: -1 }); } }

// Livet i områdena: djur, vagn, båtar, marknad och väder. Reglerna finns i life.js och det som ritas i lifeview.js.
const life = createLife({
  fold(n) { if (!playing || !game) return; if (n >= 10 && !save.q.sheep) { save.q.sheep = 1; save.shoes += 3; sfx('good'); game.riderXp(8); toast('Fåren är i fållan! +3 hästskor', 6000); cb.saveSoon(); } else if (n > (life.told || 0) && !save.q.sheep) toast(`${n} av 10 får i fållan`, 2500); life.told = n; },
  herd() { save.stats.mood = Math.min(100, save.stats.mood + 12); horse.emote('happy', 2.5); sfx('whinny'); toast(`${save.horseName} blev på gott humör av att springa med flocken!`, 6000); cb.saveSoon(); } });
const lifeView = buildLife(scene, { lite: !!q.lite, touch, shadow: q.shadow && !q.lite, buildHorse, buildRider, baseLook: () => defaultSave().look, HIP });
const lifeP = { x: 0, z: 0, speed: 0, ride: false }; let hornAt = 0, beatAt = 0, critT = 4, sheepTip = 0;
function updateLife(dt, px, pz, wx, indoors) { const ms = lifeMs(), S = playing ? game.S : null; lifeP.x = px; lifeP.z = pz; lifeP.ride = !S || S.mode === 'ride'; lifeP.speed = !S ? 0 : S.mode === 'ride' ? S.speed : S.fspeed;
  life.update(dt, ms, lifeP); wHere = weatherHere(px, pz, ms); const W = wHere;
  // Områdets väder läggs ovanpå det vanliga: moln, dis och hur långt man ser.
  if (W.w.kust + W.w.fjall + W.w.skog + W.w.hed > 0) { wx.cover = Math.max(wx.cover, 0.95 * W.dark, 0.85 * W.snow); wx.haze = Math.max(wx.haze, 0.7 * W.mist, 0.35 * W.snow); const a = W.mist * 0.92, b = W.snow * 0.66, c = W.rain * 0.6; wx.veil = Math.max(a, b, c); wx.veilFar = (a * 165 + b * 420 + c * 380) / (a + b + c || 1); }
  { const d = kyrkDimma(px, pz, ms); if (d > 0) { wx.haze = Math.max(wx.haze, 0.7 * d); wx.cover = Math.max(wx.cover, 0.6 * d); if (d * 0.94 > (wx.veil || 0)) { wx.veil = d * 0.94; wx.veilFar = 75; } } }   // dimman vid Gamla kyrkan, se upptack.js
  tracksView.update(dt, lifeP.x, lifeP.z, game && game.S.tk.id === 'skog' ? game.S.tk.next : 0, getLang());
  life.bow = lifeView.update(dt, life, lifeP, W, camera.position, renderer.domElement.height, Math.min(1, world.sun.intensity / 3), indoors);
  if (!S || S.inside) return;
  if (!(S.react && S.react.nb)) { const w = WET.value * 0.7; if (Math.abs(w - (life.wetH || 0)) > 0.02 || (w === 0 && life.wetH)) horse.soak(life.wetH = w, 0); }   // pälsen blir blöt i regnet
  { const d = Math.hypot(px - LIGHT.x, pz - LIGHT.z), n = Math.floor(ms / 40e3); if (n !== hornAt) { hornAt = n; if (wx.haze > 0.4 && d < 900) horn(1 - d / 900); } }
  { const d = Math.hypot(px - MARKET.x, pz - MARKET.z), n = Math.floor(ms / 230); if (n !== beatAt) { beatAt = n; if (life.open && d < 130) tuneBeat(n, smooth(130, 15, d) * 0.9); } }
  if ((critT -= dt) < 0) { critT = 3 + Math.random() * 6; const pick = [['mas', life.mas], ['far', life.far], ['sal', life.sal]][Math.floor(Math.random() * 3)]; let d = 1e9; for (const a of pick[1]) if (a.live) d = Math.min(d, Math.hypot(a.x - px, a.z - pz)); if (d < 70) critter(pick[0], 1 - d / 75); }
  if (lifeP.ride && !save.q.sheep && !menuOpen && ms - sheepTip > 600e3 && Math.hypot(px - FLOCK.x, pz - FLOCK.z) < 45) { sheepTip = ms; toast('Rid lugnt bakom fåren och driv in dem i fållan med de röda stolparna.', 7000); }
}
// Vagnen och marknaden: det man kan köpa ute i världen.
const lifePos = () => { const S = game.S; return S.mode === 'ride' ? [S.x, S.z] : [S.fx, S.fz]; }, wagonNear = () => !!game && !game.S.inside && life.wagonNear(...lifePos()), stallNear = () => !!game && !game.S.inside && life.stallNear(...lifePos());
const mktItems = () => Object.keys(OPTIONS).flatMap(key => OPTIONS[key].items.filter(it => it.mkt === marketWeek(lifeMs()) + 1).map(it => ({ key, it })));
function buyCarrots() { if (save.carrots >= 10) { toast('Du kan bära högst 10 morötter.'); return; } if (save.shoes < 1) { toast('Du har inga hästskor.'); sfx('no'); return; } save.shoes--; game.buyXp(1); save.carrots = Math.min(10, save.carrots + 5); sfx('shoe'); toast('Kusken räcker dig fem morötter.'); cb.saveSoon(); hudT = 0; }

// ---------- Saker att upptäcka ----------
// Djuren i samlarboken, de fyra hemligheterna och hästens tankar. Reglerna finns i upptack.js och det som syns i upptackview.js.
const _up = new THREE.Vector3(), uppPan = (x, z) => { camera.getWorldDirection(_up); const dx = x - camera.position.x, dz = z - camera.position.z, l = Math.hypot(dx, dz) * Math.hypot(_up.x, _up.z) || 1; return 0.85 * (dz * _up.x - dx * _up.z) / l; };
const upptack = buildUpptack(scene, { shadow: !!q.shadow, glow: new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), pan: uppPan, klocka: klockslag, ho: ugglerop });
const uppS = { t: 0, syns: {}, ko: [], vila: 0, lek: 0, tankeT: 0, upp: 0, k: pagar({ ms: 0, tod: 0.3, moln: 0, niva: 0, sno: 0 }) };
// Syns punkten i bild just nu?
const iBild = (x, y, z) => { _up.set(x, y, z).project(camera); return _up.z < 1 && Math.abs(_up.x) < 0.92 && Math.abs(_up.y) < 0.92; };
// Alla djur som finns i närheten, med sitt id i samlarboken.
function* djurNara() {
  const V = { deer: 'radjur', hare: 'hare', fox: 'rav' }; for (const a of animals.list) if (V[a.kind] && (a.kind !== 'fox' || ravUte(tod))) yield [V[a.kind], a.x, a.g.position.y + 0.5, a.z];
  for (const d of animals.ducks) yield ['and', d.g.position.x, d.g.position.y + 0.2, d.g.position.z];
  for (let i = 0; i < birds.flocks.length; i++) { const b = birds.flocks[i].birds[0]; yield [['sparv', 'skata', 'duva'][i % 3], b.x, b.y, b.z]; }
  for (const k of ['ren', 'alg', 'far', 'sal']) for (const a of life[k]) if (a.live) yield [k, a.x, heightAt(a.x, a.z) + 0.6, a.z];
  for (const a of life.mas) if (a.live && !a.ring) yield ['mas', a.x, a.y, a.z];
  for (const u of Object.values(upptack.ugglor)) if (u.g.visible) yield [u.id, u.x, u.y + 0.2, u.z];
}
function hittaHemlighet(id) { const h = HEMLIGT.find(q => q.id === id); save.hemligt.push(id); save.shoes += 25; game.riderXp(60); showArea(h.n, 'Hemlighet upptäckt'); areaHold = -6; sfx('good'); cb.saveSoon(); if (id === 'norrsken') { uppS.upp = 5; if (!save.owned.includes('emote:hastdans')) save.owned.push('emote:hastdans'); } }   // norrskenet låser upp emoten Hästdans
function visaTanke(q) { save.tanke.t = Date.now(); save.tanke.ids.push(q.id); cb.saveSoon(); const e = $('#tanke'); e.replaceChildren(el('q', '', q.t), el('span', '', save.horseName)); e.classList.add('on'); uppS.tankeT = 9; }
function updateUpptack(dt, px, pz, speed) {
  if (!playing || !game) return; const ms = lifeMs(), inne = !!game.S.inside || homeS.in, k = uppS.k = pagar({ ms, tod, moln: weather.state().cover, niva: TIDE.level, sno: wHere ? wHere.cover : 0 });
  upptack.update(dt, { ms, tod, px, pz, speed, hem: save.hemligt }, k, inne);
  // Kameran lyfter blicken mot norrskenet en stund när man hittar det, om man inte själv tittar runt.
  if (uppS.upp > 0) { uppS.upp = cam.drag || menuOpen || photo ? 0 : uppS.upp - dt; const mal = uppS.upp > 1.4 ? -0.2 : 0.24; cam.pitch += (mal - cam.pitch) * Math.min(1, dt * 1.8); }
  if (uppS.tankeT > 0 && ((uppS.tankeT -= dt) <= 0 || menuOpen || photo)) { uppS.tankeT = 0; $('#tanke').classList.remove('on'); }
  if (inne || photo) return; uppS.vila -= dt; if (speed > 0.5) uppS.lek += dt;
  const lugnt = !menuOpen && !talkS.open && toastT <= 0 && areaT <= 0 && uppS.tankeT <= 0 && !$('#pop').classList.contains('on');
  // Hovspår i marken leder fram till de sällsynta vildhästarna.
  for (const n of npcs) if (n.rare && !n.hidden && Math.hypot(n.zx - px, n.zz - pz) < 300) { if (!n.spar) n.spar = { P: vildSpar(n.x, n.z, seedOf('spar' + n.rare.id + dayNow())) }; tryckSpar(n.spar, px, pz, vildTryck); }
  if (uppS.ko.length && uppS.vila <= 0 && lugnt) { uppS.vila = 7; toast(`${tr('Ny i samlarboken')}: ${tr(uppS.ko.shift())}`); }
  if ((uppS.t -= dt) > 0) return; uppS.t = 0.25;
  // Ett djur räknas när det har synts i bild på nära håll i en halv sekund.
  const sett = {}; for (const [id, x, y, z] of djurNara()) { if (sett[id] || save.djur.includes(id)) continue; const r = DJUR.find(d => d.id === id).r; if (Math.hypot(x - px, z - pz) < r && iBild(x, y, z)) sett[id] = 1; }
  for (const d of DJUR) { uppS.syns[d.id] = sett[d.id] ? (uppS.syns[d.id] || 0) + 1 : 0; if (uppS.syns[d.id] >= 3) { uppS.syns[d.id] = 0; save.djur.push(d.id); uppS.ko.push(d.n); game.riderXp(10); cb.saveSoon(); } }
  // En sällsynt vildhäst får sin sida i ridboken när man har sett den.
  npcs.forEach(n => { if (!n.rare || n.hidden || n === wildS.ride || save.vilda.includes(n.rare.id)) return; const s = Math.hypot(n.x - px, n.z - pz) < 42 && iBild(n.x, heightAt(n.x, n.z) + 1.3, n.z); n.sedd = s ? (n.sedd || 0) + 1 : 0;
    if (n.sedd >= 4 && areaT <= 0 && !menuOpen) { save.vilda.push(n.rare.id); showArea(n.rare.name, 'Ny sida i ridboken'); areaHold = -6; game.riderXp(30); cb.saveSoon(); } });
  const nara = (p, r) => Math.hypot(p.x - px, p.z - pz) < r, ny = id => !save.hemligt.includes(id);
  if (!menuOpen && areaT <= 0) { if (ny('skugga') && k.skugga > 0.25 && nara(skuggSpets(), 3.2)) hittaHemlighet('skugga'); else if (ny('klocka') && k.klocka > 0.5 && nara(UGGLESTEN, 12)) hittaHemlighet('klocka'); else if (ny('spar') && k.spar > 0.25 && nara(FLOTE, 3.4)) hittaHemlighet('spar'); else if (ny('norrsken') && k.norrsken > 0.5 && nara(ISSJO, ISSJO_R)) hittaHemlighet('norrsken'); }
  // Hästens tankar: högst en var tredje dag, och bara när det är lugnt.
  if (lugnt && !uppS.ko.length && uppS.lek > 240 && save.tut > 4 && speed < 7) { const q = nastaTanke(save, Date.now()); if (q) visaTanke(q); }
}
const vildTryck = (x, z, yaw) => { const g = heightAt(x, z), sno = snowAt(x, z, g, lifeMs()) > 0.35, yta = sno ? 'snow' : surfaceAt(x, z, g), s = { snow: 0.9, sand: 0.95, dirt: 0.8, grass: 0.8 }[yta]; if (!s) return; spar.stamp(x, z, yaw, HOV, 0.2, 0.21, s, 0.2); if (sno) spar.stamp(x, z, yaw, PLOG, 0.32, 0.5, 0.6); if (yta === 'grass') spar.stamp(x, z, yaw, TUFS, 0.3, 0.38, 0.9); };
const vildKort = (q, i) => { const har = rareSedd(save, i); return box('vildk' + (har ? '' : ' no'), thumb('vild', q.id), box('', el('b', '', har ? q.name : '?'), har ? el('span', '', q.bok) : null, rareTam(save, i) ? el('i', '', 'Har flyttat hem till dig') : null)); };
const djurKort = d => { const har = save.djur.includes(d.id), b = box('djur' + (har ? '' : ' no'), thumb('djur', d.id), el('span', '', har ? d.n : '?')); return b; };

// ---------- Ljud och återkoppling ----------
const alive = buildAlive(scene);
horse.onHoof = (i, g) => { if (!playing) return; const S = game.S, snowy = snowAt(S.x, S.z, S.y, lifeMs()) > 0.4, sf = snowy ? 'snow' : S.surface; if (!(S.swim && i % 2)) hoof(S.swim ? 'swim' : snowy ? 'sand' : sf, g, snowy ? 0.45 : 1); };
// ---------- Lyktan ----------
// Man köper den en gång. När det mörknar kommer en knapp fram för att ta fram den. Den syns för andra genom utseendet som ändå skickas.
const lyktor = buildLyktor(scene), _lh = new THREE.Vector3(), _gh = [0, 1, 2].map(() => new THREE.Vector3()); let lyktaPa = false, morkN = 0;
const lyktMork = () => Math.max(lyktor.mork(), caveK, smooth(0.86, 0.95, tod) * 0.8, smooth(0.055, 0.012, tod) * 0.8);
function lyktaVaxla(on = !lyktaPa) { if (!save.lykta) return; lyktaPa = on; sfx(on ? 'step' : 'soft'); hudT = 0; }
function updateLyktor(dt) { const S = game && game.S, m = lyktMork(), L = [], inne = S && S.inside, bar = playing && lyktaPa && save.lykta && !S.swim && !nearOn() && !wildS.ride && !inne;
  if (playing && lyktaPa && m < 0.02 && (morkN += dt) > 20) { lyktaPa = false; toast('Det är ljust igen, så du hänger undan lyktan.'); } else if (m >= 0.02) morkN = 0;
  L.push(bar && riderHolder.visible && rider.lykHand(_lh) ? { who: 'jag', hand: _lh, yaw: S.mode === 'ride' ? S.yaw : S.fyaw } : null);
  let n = 0; for (const [id, g] of ghosts) { if (n >= 3) break; const d = net && net.peers.get(id); if (!d || !d.look || !d.look.lykta || Math.hypot(g.x - camera.position.x, g.z - camera.position.z) > 90) continue; if (g.r.lykHand(_gh[n])) { L.push({ who: id, hand: _gh[n], yaw: d.m ? g.yaw : g.fyaw }); n++; } }
  lyktor.update(dt, L, m); }
// ---------- Spår och stänk ----------
// Varje hov, fot och klöv i närheten lämnar ett avtryck och rör upp det som ligger på marken: egen häst, andra spelare, vilda flockar, folket i byarna och djuren.
const spar = buildSpar(renderer, qName === 'high' ? { px: 2048, size: 56 } : { px: 1024, size: q.lite ? 32 : 40 }), stank = buildStank(scene, !!q.lite);
const _tp = new THREE.Vector3(), TON = { sand: [0.80, 0.70, 0.50], dirt: [0.52, 0.41, 0.28], rock: [0.5, 0.48, 0.45] };
function landar(x, y, z, yaw, v, tung, sort, hw, hl) {
  if (!playing || x > 2900) return; const d = Math.hypot(x - camera.position.x, z - camera.position.z); if (d > 42 || !spar.near(x, z)) return;
  const g = heightAt(x, z, y), sno = snowAt(x, z, g, lifeMs()) > 0.35, yta = sno ? 'snow' : surfaceAt(x, z, g), wet = WET.value, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const brygga = g - terrainAt(x, z) > 0.1, c = yta === 'dirt' || yta === 'sand' ? markFarg(x, z, g) : null, ton = c || TON[yta] || TON.dirt, nog = d < 14 ? 1 : d < 26 ? 0.55 : 0.25;
  if (!brygga && yta !== 'water') { const sno2 = sno ? 1.2 : yta === 'sand' ? 1.25 : 1, s = { snow: 0.9, sand: 0.95, dirt: 0.62 + 0.3 * Math.min(1, wet), grass: 0.55 + 0.35 * Math.min(1, wet), rock: 0 }[yta] * Math.min(1, 0.72 + tung * 0.3);
    spar.stamp(x, z, yaw + (Math.random() - 0.5) * 0.14, sort, hw * sno2, hl * sno2, s, Math.min(1, v / 9) * 0.9); if (sno) spar.stamp(x, z, yaw, PLOG, hw * 1.9, hl * (tung > 0.5 ? 2.5 : 1.7), 0.6); if (yta === 'grass') spar.stamp(x, z, yaw, TUFS, 0.16 + 0.24 * tung, 0.2 + 0.3 * tung, 0.5 + 0.5 * Math.min(1, tung + v * 0.05)); }
  if (brygga && yta !== 'water') { if (v > 4 && wet < 0.3) stank.slag(x, g, z, fx, fz, v * 0.3, tung * 0.4, 'dirt', TON.sand, nog); return; }
  let y2 = g; if (yta === 'water') { const w = waterAt(x, z); if (w !== null && w > g) y2 = w; if (y2 - g > 1.6) return; }
  if (sno && world.sno) y2 += 0.7 * world.sno.topp(x, z);
  stank.slag(x, y2, z, fx, fz, v, tung, yta, ton, nog, wet);
}
// Vinden lyfter lite snö från drivornas krön runt omkring.
let yrT = 0; function snoYr(dt) { if (!world.sno || (yrT -= dt) > 0) return; yrT = q.lite ? 0.16 : 0.05; const a = Math.random() * 6.28, r = 3 + Math.random() * 17, x = camera.position.x + Math.cos(a) * r, z = camera.position.z + Math.sin(a) * r, t = world.sno.topp(x, z); if (t < 0.38) return; const v = 2.2 + Math.random() * 2; stank.yr(x, heightAt(x, z) + t + 0.05, z, VIND[0] * v, VIND[1] * v); }
MARK.ludd = r => Math.hypot(r.position.x - camera.position.x, r.position.z - camera.position.z) * camera.fov < 300; MARK.nara = r => r.visible && Math.abs(r.position.x - camera.position.x) < 32 && Math.abs(r.position.z - camera.position.z) < 32;
MARK.at = (x, z, y) => { const h = heightAt(x, z, y); return hitInfo.under ? h : Math.max(h, stenTopp(x, z, y, 0.65)); };
TRAMP.hov = (h, i, v) => { const r = h.root; if (!r.visible || Math.abs(r.position.x - camera.position.x) > 44 || Math.abs(r.position.z - camera.position.z) > 44) return; const k = r.scale.x || 1, yaw = r.rotation.y;
  if (!h.hoofPos(i, _tp)) { const o = i > 1 ? -0.55 : 0.5, sd = i % 2 ? -0.2 : 0.2; _tp.set(r.position.x + Math.sin(yaw) * o + Math.cos(yaw) * sd, r.position.y, r.position.z + Math.cos(yaw) * o - Math.sin(yaw) * sd); }
  if (h === horse && game.S.swim) return; landar(_tp.x, r.position.y, _tp.z, yaw, v, k, HOV, 0.155 * k, 0.16 * k); };
TRAMP.fot = (r, s, v) => { r.updateWorldMatrix(true, false); const e = r.matrixWorld.elements; if (Math.abs(e[12] - camera.position.x) > 44 || Math.abs(e[14] - camera.position.z) > 44) return; const yaw = Math.atan2(e[8], e[10]), f = 0.12 + v * 0.05;
  landar(e[12] + Math.cos(yaw) * s * 0.1 + Math.sin(yaw) * f, e[13] - HIP, e[14] - Math.sin(yaw) * s * 0.1 + Math.cos(yaw) * f, yaw, v, 0.3, KANGA, 0.078, 0.155); };
TRAMP.klov = (x, y, z, yaw, v, hip) => landar(x, y, z, yaw, v, Math.min(0.9, hip * 0.6), KLOV, 0.05 + hip * 0.035, 0.05 + hip * 0.045);
// Platsnamn som tonas fram när man rider in i ett nytt område.
// Namngivna platser som ovaler: [namn, x, z, halv bredd, halvt djup]. Den plats man är djupast inne i vinner.
const AREAS = [['Stallet', 0, -8, 52, 46], ['Hinderbanan', Z.arena.x, Z.arena.z, Z.arena.hw + 14, Z.arena.hd + 14], ['Travbanan', Z.track.x, Z.track.z, Z.track.half + Z.track.r + 22, Z.track.r + 24], ['Hagen', Z.pasture.x, Z.pasture.z, Z.pasture.hw + 14, Z.pasture.hd + 14], ['Sjön', Z.lake.x, Z.lake.z, Z.lake.r + 30, Z.lake.r + 30],
  ['Utsikten', Z.hill.x, Z.hill.z, 60, 60], ['Fjället', Z.mount.x, Z.mount.z, 150, 150], ['Kvarnen', Z.mill.x, Z.mill.z, 50, 50], ['Blomsterängen', Z.meadow.x, Z.meadow.z, Z.meadow.r, Z.meadow.r], ['Hästskoporten', 60, -430, 40, 40], ['Fölhagen', -560, -60, 45, 45], ['Äppellunden', -120, 470, 40, 40], ['Djupskogen', -250, -520, 125, 125], ['Spegeltjärnen', 440, -335, 40, 40], ['Stallgården', YARDPOS.x, YARDPOS.z, YARDPOS.hw + 12, YARDPOS.hd + 14],
  ['Fjällsjön', TARN.x, TARN.z, 105, 90], ['Vattenfallet', POOL.x, POOL.z + 20, 50, 45], ['Klyftan', GORGE.x, GORGE.z, 85, 85], ['Dimmyren', MYR.x, MYR.z, 185, 185], ['Vulkanen', VOLC.x, VOLC.z, 300, 300], ['Varma källorna', SPRINGS[0].x, SPRINGS[0].z, 62, 62], ['Meteoritkratern', CRATER.x, CRATER.z, 140, 140], ['Fyren', LIGHT.x, LIGHT.z - 50, 80, 95], ...ISLES.map(i => [i.name, i.x, i.z, i.r + 6, i.r + 6]),
  ['Borgruinen', BORG.x, BORG.z, 38, 34], ['Stencirkeln', RING.x, RING.z, 28, 28], ['Gamla kyrkan', KYRKA.x, KYRKA.z, 34, 30], ...RESTS.map(r => [r.name, r.x, r.z, 14, 14]), ...TOWERS.map(t => [t.name, t.x, t.z, 18, 18])];
let areaNow = '', areaT = 0, areaCand = '', areaHold = 0;
// Upptäcktskartan: världen är delad i rutor som tänds när man har varit i närheten.
const FG = 28, fogCell = v => clamp(Math.floor((v / MAPW + 0.5) * FG), 0, FG - 1);
let fogT = 0;
function reveal(px, pz) {
  const cx = fogCell(px), cz = fogCell(pz); let ch = false;
  for (let j = cz - 2; j <= cz + 2; j++) for (let i = cx - 2; i <= cx + 2; i++) { if (i < 0 || j < 0 || i >= FG || j >= FG || (i - cx) ** 2 + (j - cz) ** 2 > 5) continue; const b = 1 << i; if (!((save.fog[j] || 0) & b)) { save.fog[j] = ((save.fog[j] || 0) | b) >>> 0; ch = true; } }
  if (ch) cb.saveSoon();
}
// Utsikten från ett torn tänder kartan inom 500 meter.
function revealFar(t) { for (let j = 0; j < FG; j++) for (let i = 0; i < FG; i++) { const x = ((i + 0.5) / FG - 0.5) * MAPW, z = ((j + 0.5) / FG - 0.5) * MAPW; if (Math.hypot(x - t.x, z - t.z) < 500 + MAPW / FG * 0.45) save.fog[j] = ((save.fog[j] || 0) | (1 << i)) >>> 0; } cb.saveSoon(); }
// Platser man har sett från ett torn men inte besökt.
function spotted() { const out = []; for (const t of TOWERS) { if (!save.towers.includes(t.id)) continue; for (const a of AREAS) if (!save.seen.includes(a[0]) && Math.hypot(a[1] - t.x, a[2] - t.z) < 500) out.push([a[1], a[2]]); for (const p of PLACES) if (!save.places.includes(p.id) && Math.hypot(p.x - t.x, p.z - t.z) < 500 && !out.some(o => Math.hypot(o[0] - p.x, o[1] - p.z) < 40)) out.push([p.x, p.z]); } return out; }
function explored() { let n = 0, t = 0; for (let j = 0; j < FG; j++) for (let i = 0; i < FG; i++) { const x = ((i + 0.5) / FG - 0.5) * MAPW, z = ((j + 0.5) / FG - 0.5) * MAPW; if (Math.hypot(x, z) > 2240) continue; t++; if ((save.fog[j] || 0) & (1 << i)) n++; } return Math.round((n / t) * 100); }
// Rekordskyltar vid banorna: ditt bästa resultat står uppsatt där.
function board() { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.set(5.2, 1.3, 1); scene.add(s);
  return { s, sig: '', draw(title, line) { const sig = title + line; if (sig === this.sig) return; this.sig = sig; const c = cv.getContext('2d'); c.clearRect(0, 0, 512, 128); c.fillStyle = '#5a3d24'; c.beginPath(); c.roundRect(4, 4, 504, 120, 16); c.fill(); c.fillStyle = '#f4ead6'; c.beginPath(); c.roundRect(12, 12, 488, 104, 10); c.fill();
    c.fillStyle = '#3a2a1c'; c.textAlign = 'center'; c.font = '900 34px "Albert Sans", sans-serif'; c.fillText(title, 256, 52); c.font = '800 30px "Albert Sans", sans-serif'; c.fillStyle = '#8f2a22'; c.fillText(line, 256, 96); t.needsUpdate = true; } }; }
const boardA = board(), boardT = board(), boardK = TRACKS.map(() => board());
{ const [a, b] = [STRAND.pts[0], SKOG.gate]; boardK[0].s.position.set(a[0] - 3, heightAt(a[0] - 3, a[1] - 20) + 3.4, a[1] - 20); boardK[1].s.position.set(b[0], heightAt(b[0], b[1]) + 5.1, b[1]); }
const tracksView = buildTracks(scene, tr);
boardA.s.position.set(Z.arena.x - Z.arena.hw - 3, heightAt(Z.arena.x - Z.arena.hw - 3, Z.arena.z + 11) + 3.1, Z.arena.z + 11);
boardT.s.position.set(Z.track.x + 30, heightAt(Z.track.x + 30, Z.track.z - Z.track.r - 12) + 3.1, Z.track.z - Z.track.r - 12);
function updateBoards() { const who = save.username ? ' · ' + save.username : '';
  TRACKS.forEach((t, i) => boardK[i].draw(tr(t.name), save.best[t.id] ? tr('Rekord') + ' ' + fmtTime(save.best[t.id]) + who : tr('Inte riden än')));
  boardA.draw(tr('Hinderbanan'), save.best.course ? tr('Rekord') + ' ' + fmtTime(save.best.course) + who : tr('Inte riden än'));
  boardT.draw(tr('Travbanan'), save.best.lap ? tr('Rekord') + ' ' + fmtTime(save.best.lap) + who : tr('Inte riden än')); }
// Månhästen: en vit häst som bara visar sig i skymning och natt, på en ny plats varje dag.
const moon = { h: buildHorse(), on: false, x: 0, z: 0, yaw: 0, flee: 0, day: -1 };
moon.h.setLook({ ...defaultSave().look, coat: 'vit', mane: 'ljus', pattern: 'stjarnor', blaze: 'ingen', legs: 'pals', maneStyle: 'lang' }, false, false); moon.h.root.visible = false; scene.add(moon.h.root);
const MOON_SPOTS = [[-300, -330], [250, -190], [-205, 185], [465, -60], [-90, 425], [120, -330], [-470, 40]];
function updateMoon(dt, px, pz) {
  const dayN = Math.floor(Date.now() / 864e5), dark = tod > 0.8 || tod < 0.03;
  if (moon.day !== dayN) { moon.day = dayN; const s = MOON_SPOTS[dayN % MOON_SPOTS.length]; moon.x = s[0]; moon.z = s[1]; moon.yaw = dayN; moon.flee = 0; }
  moon.on = dark && !save.q.moon && moon.flee <= 0; if (moon.flee > 0) moon.flee -= dt;
  moon.h.root.visible = moon.on; if (!moon.on) return;
  const d = Math.hypot(px - moon.x, pz - moon.z); if (d > 300) return;
  moon.h.root.position.set(moon.x, heightAt(moon.x, moon.z), moon.z); moon.h.root.rotation.y = moon.yaw;
  moon.h.update(dt, { speed: 0, steer: 0, jump: -1, mode: d < 30 ? 'idle' : 'graze', react: null, slope: 0, look: d < 30 ? clamp(angDiff(moon.yaw, Math.atan2(px - moon.x, pz - moon.z)), -1.1, 1.1) : 0 });
  if (d < 7) {
    if (bondLevel(save.bondXp) >= 2) { save.q.moon = 1; save.moons++; save.shoes += 10; sfx('good'); sfx('whinny'); moon.h.emote('happy', 2); spawnFx('brush'); toast('Du mötte Månhästen, och den lät dig komma nära. +10 hästskor'); cb.saveSoon(); }
    else { moon.flee = 90; sfx('snort'); toast('Månhästen är skygg och försvann. Stärk bandet till din häst, så vågar den stanna nästa gång.'); }
  }
}
let greetT = 0, wasFar = true;
// Pony Box öppnas ute i världen, så att alla i närheten ser och hör det: lådan skakar, spricker upp i en ljuspelare
// i nivåns färg, och saken svävar över ryttaren en stund innan den försvinner.
const boxFx = [], boxGeo = new THREE.BoxGeometry(0.7, 0.55, 0.7), lidGeo = new THREE.BoxGeometry(0.76, 0.14, 0.76), TIERC = BOX.tiers.map(t => t[3]);
let boxStamp = 0, boxSend = { bt: 0, bl: '', bc: '' };
function playBox(pos, tier, label, color, near) {
  const g = new THREE.Group(), tc = new THREE.Color(TIERC[tier] || '#ffffff'), p0 = pos();
  const body = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: '#b8742a', roughness: 0.5, emissive: tc, emissiveIntensity: 0 })), lid = new THREE.Mesh(lidGeo, new THREE.MeshStandardMaterial({ color: '#e0a92b', metalness: 0.5, roughness: 0.35 }));
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.57, 0.16), new THREE.MeshStandardMaterial({ color: '#e0a92b', metalness: 0.5, roughness: 0.35 })); body.add(band);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.45, 22, 16, 1, true), new THREE.MeshBasicMaterial({ color: tc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); beam.position.y = 11;
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: tc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); wave.rotation.x = -Math.PI / 2; wave.position.y = 0.12;
  const prize = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), new THREE.MeshStandardMaterial({ color: color || tc, emissive: tc, emissiveIntensity: 0.45, roughness: 0.3 })); prize.visible = false;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color: tc })), ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 28), new THREE.MeshBasicMaterial({ color: '#fff3c4' })); prize.add(ring, ring2);
  // Konfetti: fler bitar ju finare sak.
  const N = 70 + tier * 45, cp = new Float32Array(N * 3), cc = new Float32Array(N * 3), vel = new Float32Array(N * 3), c2 = new THREE.Color();
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * (3 + tier), up = 4 + Math.random() * (4 + tier * 1.2); vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = up; vel[i * 3 + 2] = Math.sin(a) * sp;
    (i % 3 === 0 ? c2.set('#fff3c4') : i % 3 === 1 ? c2.copy(tc) : c2.setHSL(Math.random(), 0.8, 0.62)); cc[i * 3] = c2.r; cc[i * 3 + 1] = c2.g; cc[i * 3 + 2] = c2.b; cp[i * 3 + 1] = -50; }
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const conf = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 0.3, vertexColors: true, transparent: true, depthWrite: false })); conf.frustumCulled = false;
  const tag = makeBubble(); g.add(body, lid, beam, wave, prize, conf, tag.sprite); g.position.set(p0.x, p0.y, p0.z); scene.add(g);
  boxFx.push({ g, body, lid, beam, wave, prize, ring, ring2, conf, cp, vel, N, tag, t: 0, tier, label, burst: false, near });
  if (near) sfx('boxroll');
}
// Regnbågen: då och då, på dagen, står en regnbåge över landskapet i tio minuter. Den är på samma plats för alla,
// och där den slutar står en liten skatt i varje ände som var och en får öppna en gång.
const RB_SLOT = 1200e3, RB_CHANCE = 0.004;
const RB = { slot: -1, on: false, g: null, ends: [], told: false, t: 0 };
function rainbowAt(slot) { const R = rng(9100 + slot * 7); if (R() > RB_CHANCE) return null;   // ungefär två gånger i veckan, tjugo minuter åt gången
  for (let k = 0; k < 12; k++) { const a = R() * 6.283, d = R() * 330, cx = Math.cos(a) * d, cz = Math.sin(a) * d, dir = R() * 3.1416, rad = 120 + R() * 60, e = [[cx + Math.cos(dir) * rad, cz + Math.sin(dir) * rad], [cx - Math.cos(dir) * rad, cz - Math.sin(dir) * rad]];
    if (e.every(([x, z]) => Math.hypot(x, z) < 690 && heightAt(x, z) > 0.8 && !home.inside(x, z))) return { cx, cz, dir, rad, e }; }
  return null; }
function updateRainbow(dt) { RB.t -= dt; if (RB.g && RB.on) { { const u = RB.g.children[0].material.uniforms.opacity; u.value += ((tod > 0.16 && tod < 0.84 ? 0.5 : 0) - u.value) * Math.min(1, dt); } for (const c of RB.ends) { c.m.rotation.y += dt * 1.2; c.m.position.y = 0.9 + Math.sin(T * 2 + c.i) * 0.15; } }
  if (RB.t > 0 || !game) return; RB.t = 0.5; const slot = Math.floor(Date.now() / RB_SLOT);
  if (slot !== RB.slot) { RB.slot = slot; if (RB.g) { scene.remove(RB.g); RB.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); RB.g = null; } RB.ends = []; RB.on = false; RB.told = false;
    const r = rainbowAt(slot); if (r) { const g = new THREE.Group(), y0 = Math.min(heightAt(r.e[0][0], r.e[0][1]), heightAt(r.e[1][0], r.e[1][1])) - 2;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r.rad, 10, 3, 64, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { opacity: { value: 0 }, uR: { value: r.rad } },
        vertexShader: 'varying float vD; uniform float uR; void main(){ vD = (length(position.xy) - uR) / 10.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'varying float vD; uniform float opacity; void main(){ float t = clamp((vD + 0.5) / 1.5, 0.0, 1.0); float h = (1.0 - t) * 0.76; vec3 c = clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); c = mix(c, vec3(1.0), 0.22); float a = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.82, t); gl_FragColor = vec4(c, a * opacity); }' }));
      arc.position.set(r.cx, y0, r.cz); arc.rotation.y = -r.dir; arc.frustumCulled = false; arc.renderOrder = 3; g.add(arc);
      r.e.forEach(([x, z], i) => { const key = slot + ':' + i, m = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: '#c8862e', emissive: '#e0a92b', emissiveIntensity: 0.5, metalness: 0.4, roughness: 0.4 })), glow = new THREE.Sprite(glowMats[1].clone()); glow.scale.setScalar(4); m.add(box, glow);
        m.position.set(x, 0.9, z); const holder = new THREE.Group(); holder.position.y = heightAt(x, z); holder.add(m); g.add(holder); m.visible = !(save.rb || []).includes(key); RB.ends.push({ x, z, i, key, m }); });
      scene.add(g); RB.g = g; RB.on = true; } }
  if (!RB.on || !playing) return; const S = game.S, px = S.mode === 'ride' ? S.x : S.fx, pz = S.mode === 'ride' ? S.z : S.fz;
  if (!RB.told && !menuOpen) { RB.told = true; toast('En regnbåge! Det sägs att det finns en skatt där den slutar.', 7000); sfx('good'); }
  for (const c of RB.ends) if (c.m.visible && Math.hypot(px - c.x, pz - c.z) < 4.5) { c.m.visible = false; save.rb = [...(save.rb || []), c.key].slice(-8); const n = 12 + Math.floor(Math.random() * 9); save.shoes += n; save.keys = (save.keys || 0) + 1; game.riderXp(40); save.rbFound = (save.rbFound || 0) + 1;
    sfx('boxbig'); confetti(70); spawnFx('brush'); toast(`${tr('Regnbågens skatt!')} +${n} ${tr('hästskor')}, ${tr('en boxnyckel')} ${tr('och')} +40 XP`, 6000); hudT = 0; cb.saveSoon(); }
}
function updateBoxFx(dt, T) {
  for (let i = boxFx.length - 1; i >= 0; i--) { const f = boxFx[i]; f.t += dt; const p = f.g.position, t = f.t;
    if (t < 1.7) { // lådan dimper ner, studsar och skakar allt mer
      const drop = Math.min(1, t / 0.32), bounce = t > 0.32 ? Math.abs(Math.sin((t - 0.32) * 9)) * 0.35 * Math.max(0, 1 - (t - 0.32) * 1.6) : 0, k = t / 1.7, sc = 1.7 + k * 0.5;
      const y = (1 - drop) * 7 + 0.5 * sc * 0.55 + bounce + (k > 0.5 ? (k - 0.5) * 1.6 : 0), sh = Math.sin(T * 42) * 0.14 * k * k;
      f.body.position.y = y; f.lid.position.y = y + 0.345 * sc; f.body.rotation.z = f.lid.rotation.z = sh; f.body.rotation.y = f.lid.rotation.y = k * k * 2.2; f.body.scale.setScalar(sc); f.lid.scale.setScalar(sc);
      f.body.material.emissiveIntensity = k * k * 0.35; f.beam.material.opacity = k * k * 0.18; f.topY = y; }
    else { const u = t - 1.7;
      if (!f.burst) { f.burst = true; f.prize.visible = true; f.tag.show(f.label, false, 6.5); for (let k = 0; k < f.N; k++) { f.cp[k * 3] = 0; f.cp[k * 3 + 1] = f.topY; f.cp[k * 3 + 2] = 0; }
        if (f.near) { sfx(f.tier >= 3 ? 'boxbig' : 'boxpop'); camKick = f.tier >= 2 ? 1 : 0.5; } for (let k = 0; k < 8; k++) alive.puff(p.x, p.y + 1, p.z, 'dust'); }
      f.lid.position.y += dt * 9; f.lid.rotation.x = u * 11; f.lid.scale.setScalar(Math.max(0.001, 2.2 * (1 - u * 1.1))); f.body.scale.setScalar(Math.max(0.001, 2.2 * (1 - u * 3.2))); f.body.visible = u < 0.31; f.lid.visible = u < 0.9;
      for (let k = 0; k < f.N; k++) { f.vel[k * 3 + 1] -= 9 * dt; f.cp[k * 3] += f.vel[k * 3] * dt; f.cp[k * 3 + 1] = Math.max(0.05, f.cp[k * 3 + 1] + f.vel[k * 3 + 1] * dt); f.cp[k * 3 + 2] += f.vel[k * 3 + 2] * dt; if (f.cp[k * 3 + 1] <= 0.06) { f.vel[k * 3] *= 0.85; f.vel[k * 3 + 2] *= 0.85; } }
      f.conf.geometry.attributes.position.needsUpdate = true; f.conf.material.opacity = Math.max(0, Math.min(1, (5 - u) / 1.5));
      f.wave.scale.setScalar(1 + u * (7 + f.tier * 3)); f.wave.material.opacity = Math.max(0, 0.8 - u * 0.9);
      f.beam.material.opacity = Math.max(0, 0.6 * (1 - u / 6)) * (0.8 + 0.2 * Math.sin(T * 20)); f.beam.scale.x = f.beam.scale.z = 1 + f.tier * 0.45;
      const fade = Math.max(0, Math.min(1, (7 - u) / 0.9)), pop = Math.min(1, u * 3), over = 1 + Math.max(0, 0.35 - u) * 1.2; f.prize.position.y = f.topY + pop * 0.9 + Math.sin(T * 2.4) * 0.1; f.prize.rotation.y = T * 2.2; f.ring.rotation.x = T * 1.7; f.ring2.rotation.z = T * 1.3; f.ring2.rotation.x = 1.2; f.prize.scale.setScalar((1.25 + f.tier * 0.28) * fade * over * pop);
      f.tag.sprite.position.y = f.topY + 2.0 + f.tier * 0.12; f.tag.update(dt); }
    if (t > 9) { scene.remove(f.g); f.conf.geometry.dispose(); boxFx.splice(i, 1); } }
}
// ---------- Ditt stall ----------
// Stallgården ligger på samma plats för alla, men innanför grinden är man i sitt eget stall.
// Där syns bara de som är i samma stall. På spelets egen server är det dessutom en egen värld som servern vaktar.
const home = buildHome(scene, !!q.lite);
const homeS = { in: false, owner: '', visit: null, ask: 0 };
// ---------- Föl ----------
// Två vuxna hästar som litar på en får ett föl ihop. Det föds till nästa morgon, växer i fem dagar och går att ta med ut på ridturer.
const folS = { on: false, h: null, x: 0, y: 0, z: 0, yaw: 0, speed: 0, t: 0, hopp: -1, graze: 0, ox: 1.7, key: '', tick: 0, val: [] };
const folHemma = () => save.herd.find(h => arFol(h)) || null;
const ridDjur = () => ({ id: save.hid, name: save.horseName, look: Object.fromEntries(HORSE_KEYS.map(k => [k, save.look[k]])), tal: save.tal, bondXp: save.bondXp, fol: save.fol });
const ledigaBoxar = () => save.home.slots - 1 - save.herd.length - (save.folv ? 1 : 0);   // boxen till ett föl som väntas är upptagen
function folStart(a, b) { const f = nyttFol(a, b, nastaMorgon(Date.now())), upptagna = [save.horseName, ...save.herd.map(h => h.name)], fri = FOL.namn.filter(n => !upptagna.includes(n));
  save.folv = { id: 0, name: fri[Math.floor(Math.random() * fri.length)] || 'Lilja', ...f, stats: { energy: 100, mood: 90, clean: 95 }, bondXp: 0, skills: { hopp: 0, fart: 0, kond: 0, smid: 0 }, born: f.fol.f, t: f.fol.f };
  folS.val = []; sfx('good'); saveNow(); }
// Klockan: föder fölet när morgonen har kommit, och säger till när det har vuxit klart.
function folTick() { const now = Date.now(), v = save.folv;
  if (v && now >= v.fol.f && save.herd.length < save.home.slots - 1) { v.id = Math.max(save.hid, 0, ...save.herd.map(q => q.id)) + 1; v.t = v.gt = now; save.herd.push(v); save.folv = null; saveNow(); refreshHome(); if (!homeS.in) toast('Ditt föl är fött! Det väntar hemma i stallet.', 8000); }
  const nytt = save.herd.find(h => h.fol && !h.fol.v); if (nytt && homeS.in && !homeS.visit && !menuOpen && !photo && !designS.on && !$('#boxOv')) { nytt.fol.v = 1; cb.saveSoon(); setTimeout(() => folVisa(nytt), 1400); }
  for (const h of save.herd) if (h.fol && h.fol.v && !h.fol.s && !arFol(h)) { h.fol.s = 1; if (save.folMed === h.id) save.folMed = 0; cb.saveSoon(); refreshHome(); toast(`${h.name} ${tr('är fullvuxen nu och går att rida!')}`, 9000); sfx('good'); } }
const folEfter = (h, k) => (h.fol.arv[k] === 2 ? tr(TAL.includes(k) ? 'bättre än båda' : 'alldeles egen') : `${tr('efter')} ${h.fol.arv[k] ? h.fol.b : h.fol.a}`);
const folRad = (namn, vad, st) => { const r = el('div', 'talrow folr' + (st ? ' fols' : '')), a = el('span'), v = el('em'); a.textContent = namn; v.textContent = vad; r.append(a, v); if (st) r.append(el('s', '', stars(st))); return r; };
const folArv = h => [...ARV.map(([k, n]) => folRad(tr(n), folEfter(h, k))), ...TAL.map(k => folRad(tr(SKILLS.find(s => s[0] === k)[1]), folEfter(h, k), h.tal[k]))];
const folNamn = (h, efter) => { const i = el('input'); i.maxLength = 16; i.value = h.name; i.setAttribute('aria-label', tr('Fölets namn')); const klar = () => { const n = i.value.replace(/[<>]/g, '').trim().slice(0, 16); if (n && n !== h.name) { h.name = n; refreshHome(); cb.saveSoon(); if (efter) efter(); } }; i.addEventListener('change', klar); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); i.klar = klar; return i; };
// Första mötet: fölet visas upp med vad det har fått av vem, och man ger det ett namn.
function folVisa(h) { if (!homeS.in || $('#boxOv')) { h.fol.v = 0; return; } const ov = el('div'), st = el('div', 'bxs'), orb = el('div', 'bxorb'), rows = el('div', 'talrows'), inp = folNamn(h), c = el('button', 'sm go', tr('Klar')), f = box('field', inp, c);
  ov.id = 'boxOv'; ov.className = 't1 open hint folv'; ov.style.setProperty('--tc', '#4f9a5c'); orb.append(face({ ...defaultSave().look, ...h.look }));
  c.addEventListener('click', () => { inp.klar(); ov.remove(); }); st.append(el('div', 'bxrays'), orb, el('div', 'bxname', tr('Ditt föl är här!')), rows, el('div', 'bxwhat', tr('Vad ska fölet heta?')), f); ov.append(el('div', 'bxflash'), st); document.body.append(ov); sfx('boxpop'); confetti(60);
  folArv(h).forEach((r, i) => { r.style.animationDelay = 0.5 + i * 0.22 + 's'; rows.append(r); }); }
function folUt(h) { save.folMed = save.folMed === h.id ? 0 : h.id; cb.saveSoon(); toast(save.folMed ? `${h.name} ${tr('följer med dig ut när du lämnar gården.')}` : `${h.name} ${tr('stannar hemma.')}`); }
// Fölet följer med på ridturen: det springer bredvid, hoppar över det som är i vägen och betar när man står still.
function updateFol(dt, px, pz) {
  if (!game || !playing) return; const L = folS; if ((L.tick -= dt) < 0) { L.tick = 1; folTick(); }
  const S = game.S, ride = S.mode === 'ride', o = save.folMed && !homeS.in && !S.inside && !(S.cave > 0.3) ? save.herd.find(h => h.id === save.folMed && arFol(h)) : null;
  if (!o) { if (L.on) { L.on = false; L.h.root.visible = false; } return; }
  if (!L.h) { L.h = buildHorse(); scene.add(L.h.root); }
  const k = o.id + o.name; if (L.key !== k) { L.key = k; L.h.setLook({ ...o.look, ras: 'fol' }, 0, false); }
  const sk = folSkala(o), y0 = ride ? S.yaw : S.fyaw, v = ride ? S.speed : S.fspeed, fart = Math.abs(v), fx = Math.sin(y0), fz = Math.cos(y0), py = ride ? S.y : S.fy;
  let tx = px - fx * 1.6 + fz * L.ox, tz = pz - fz * 1.6 - fx * L.ox, dx = tx - L.x, dz = tz - L.z, d = Math.hypot(dx, dz);
  if (!L.on || d > 60) { L.on = true; L.x = px - fx * 5 + fz * L.ox; L.z = pz - fz * 5 - fx * L.ox; L.y = heightAt(L.x, L.z, py); L.yaw = y0; L.speed = 0; L.h.root.visible = true; dx = tx - L.x; dz = tz - L.z; d = Math.hypot(dx, dz); }
  // Står man still går det fram till en, tittar sig omkring och betar. Annars håller det jämna steg, med små språng.
  L.t += dt; const vila = fart < 0.4 && d < (L.stod ? 6 : 2.2); L.stod = vila; L.graze = vila ? L.graze + dt : 0;
  const mal = vila ? 0 : Math.min(16, fart + (d - 0.6) * (fart < 0.4 ? 0.6 : 1.1) + (fart > 2 ? Math.sin(L.t * 0.9) * 0.9 : 0)); L.speed += clamp(Math.max(0, mal) - L.speed, -9 * dt, 7 * dt); if (L.speed < 0.05) L.speed = 0;
  if (L.speed > 0) { const will = d > 1.2 ? Math.atan2(dx, dz) : y0; L.yaw += clamp(angDiff(L.yaw, will), -3.4 * dt, 3.4 * dt);
    const p = { x: L.x + Math.sin(L.yaw) * L.speed * dt, z: L.z + Math.cos(L.yaw) * L.speed * dt };
    if (L.hopp < 0) { const a = { x: L.x + Math.sin(L.yaw) * (0.8 + L.speed * 0.16), z: L.z + Math.cos(L.yaw) * (0.8 + L.speed * 0.16) }; if (collide(a, 0.25, false)) { L.hopp = 0; L.speed = Math.max(L.speed, 4); } yieldTo(p, L, L.yaw, SHAPES.fol, dt, L); }
    L.x = p.x; L.z = p.z; }
  if (L.hopp >= 0 && (L.hopp += dt / 0.6) >= 1) L.hopp = -1;
  const g = heightAt(L.x, L.z, py), w = waterAt(L.x, L.z), sim = w !== null && w - g > 0.95 * sk, mark = sim ? w - 1 * sk : g; L.y = Math.abs(mark - L.y) > 3 ? mark : lerp(L.y, mark, Math.min(1, dt * 12));
  L.h.root.position.set(L.x, L.y + (L.hopp >= 0 ? Math.sin(L.hopp * Math.PI) * 1.1 : 0), L.z); L.h.root.rotation.y = L.yaw; L.h.root.scale.setScalar(sk);
  const slope = sim ? 0 : Math.atan2(heightAt(L.x + Math.sin(L.yaw), L.z + Math.cos(L.yaw), g) - g, 1), betar = vila && L.graze % 14 > 7;
  L.h.update(dt, { speed: L.speed / sk, steer: 0, jump: L.hopp, mode: betar ? 'graze' : 'idle', react: null, slope, look: vila && !betar ? clamp(angDiff(L.yaw, Math.atan2(px - L.x, pz - L.z)), -0.9, 0.9) : 0 });
  // Varje ny plats man visar fölet blir ett minne, och gör att det litar lite mer på en när det är stort.
  if (areaNow && areaNow === areaCand && areaT <= 0 && o.fol.m.length < 60 && !o.fol.m.includes(areaNow)) { o.fol.m.push(areaNow); o.bondXp += 8; if (o.fol.m.length > 1) toast(`${tr(areaNow)}: ${tr('en ny plats för')} ${o.name}!`); L.h.emote('happy', 1.8); cb.saveSoon(); }
}
// Sidan i stallets meny: välj två hästar, vänta till morgonen, och följ sedan fölet medan det växer.
function folKids() {
  const k = [], v = save.folv, h = folHemma();
  if (v) { k.push(el('p', 'note', v.fol.f > Date.now() ? 'Fölet föds i natt och är här i morgon bitti.' : 'Fölet är fött, men det behöver en ledig box. Bygg en stallplats till, så flyttar det in.')); k.push(box('sec', el('h3', '', 'Föräldrar'), folPar(v))); return k; }
  if (h) { const m = h.fol.m, med = save.folMed === h.id, bar = el('div', 'bar folb'), i = el('i'), b = el('b'); b.style.width = Math.round(4 + vuxit(h) * 96) + '%'; i.append(b); const kvar = dagarKvar(h), rub = el('span'); rub.textContent = `${tr(folSteg(h))} · ${kvar === 1 ? tr('1 dag kvar tills det är stort') : `${kvar} ${tr('dagar kvar tills det är stort')}`}`; bar.append(rub, i);
    k.push(box('folt', face({ ...defaultSave().look, ...h.look }), box('field', folNamn(h, renderPanel))), bar, el('p', 'note', 'Fölet växer av sig självt och har det bra hemma även när du är borta.'), box('brow', button(med ? 'Låt det stanna hemma' : 'Ta med på ridturen', () => { folUt(h); renderPanel(); }, 'sm')));
    k.push(box('sec', el('h3', '', 'Det här har det fått'), ...folArv(h))); if (m.length) k.push(box('sec', el('h3', '', `Platser ni har sett · ${m.length}`), box('chips', ...m.map(n => el('span', '', n))))); return k; }
  const alla = [ridDjur(), ...save.herd], kan = alla.filter(kanFaFol); folS.val = folS.val.filter(id => kan.some(q => q.id === id));
  k.push(el('p', 'note', 'Välj två av dina hästar. Fölet får något av var och en: päls, man, tecken och anlag. Det föds till i morgon och är stort efter fem dagar.'));
  const row = el('div', 'folp'); for (const q of alla) { const ok = kan.includes(q), b = el('button', 'hh' + (folS.val.includes(q.id) ? ' on' : '') + (ok ? '' : ' poor')); const n = el('span'); n.textContent = q.name; const s = el('small'); s.textContent = `${tr('Band')} ${bondLevel(q.bondXp)}`; b.append(face({ ...defaultSave().look, ...q.look }), n, s);
    b.addEventListener('click', () => { if (!ok) { toast(`${q.name} ${tr('behöver lita mer på dig först. Rid tills ni har band')} ${FOL.band}.`); return; } const ix = folS.val.indexOf(q.id); if (ix >= 0) folS.val.splice(ix, 1); else { folS.val.push(q.id); if (folS.val.length > 2) folS.val.shift(); } sfx('soft'); renderPanel(); }); row.append(b); } k.push(row);
  const par = folS.val.map(id => alla.find(q => q.id === id)), plats = ledigaBoxar() > 0;
  if (alla.length < 2) k.push(el('p', 'note', 'Du behöver två hästar. Köp en till, eller tämj en vildhäst.'));
  else if (!plats) k.push(el('p', 'note', save.home.slots < STALL.maxSlots ? 'Fölet behöver en ledig box. Bygg en stallplats till först.' : 'Alla boxar är upptagna, så det finns ingen plats för ett föl i det här stallet.'));
  else if (par.length === 2) k.push(box('brow', button('Låt dem få ett föl', () => { folStart(par[0], par[1]); renderPanel(); }, 'sm')), box('sec', ...TAL.map(t => { const r = el('div', 'talrow folr'); r.append(el('span', '', tr(SKILLS.find(s => s[0] === t)[1])), el('s', '', stars(par[0].tal[t])), el('s', '', stars(par[1].tal[t]))); return r; })));
  return k; }
const folPar = h => { const r = el('div', 'folp'); for (const n of [h.fol.a, h.fol.b]) { const q = [ridDjur(), ...save.herd].find(x => x.name === n), b = el('div', 'hh'), s = el('span'); s.textContent = n; if (q) b.append(face({ ...defaultSave().look, ...q.look })); b.append(s); r.append(b); } return r; };
const ownView = () => ({ name: save.username, own: true, home: save.home, herd: save.herd.slice(0, Math.max(0, save.home.slots - 1)).map(h => ({ ...h, seed: natSeed(h.id, h.born) })), active: { name: save.horseName, look: save.look }, activeHome: false, ros: rosettes(save) });
const refreshHome = () => { home.apply(homeS.visit || ownView()); home.gift(homeS.in && !homeS.visit && save.gava === 1); };
const myHm = () => (homeS.in ? homeS.owner.toLowerCase() : '');
function movePlayer(p) { const S = game.S; S.x = p.x; S.z = p.z; S.yaw = p.yaw; S.speed = 0; S.gait = 0; S.jump = null; S.y = heightAt(p.x, p.z); S.fx = p.x + 1.7; S.fz = p.z; S.fyaw = p.yaw; S.hmove = null; S.called = false; S.goMount = null; auto = null; if (follow) setFollow(null); cb.enter(); }
const visitView = (raw, owner) => { const v = normalizeSave(raw); return { name: String(raw.name || owner).slice(0, 16), own: false, home: v.home, herd: v.herd, active: { name: v.horseName, look: v.look }, activeHome: true, ros: rosettes(v), sig: homeSig(v) }; };
// Stallet live: den som bygger hemma skickar med ett tal för hur stallet ser ut, så fort servern har sparat det.
// Ser en besökare ett nytt tal hämtas stallet på nytt, och gården byggs om på plats.
let homeV = 0; onSaved(d => { homeV = homeSig(d); });
const homeCompany = () => homeS.in && !homeS.visit && !!net && [...net.peers.values()].some(d => d.hm === myHm());
const liveS = { visit: null, hv: 0, at: 0, busy: false, fails: 0 };
async function updateVisit(hv) { const L = liveS, cur = homeS.visit;
  if (L.visit !== cur) { L.visit = cur; L.hv = 0; L.fails = 0; }
  if (!hv || hv === L.hv || L.busy || Date.now() - L.at < 700 + L.fails * 4000) return;
  L.busy = true; L.at = Date.now(); const r = await fetchHome(homeS.owner); L.busy = false;
  if (homeS.visit !== cur) return;                       // besökaren har hunnit gå därifrån
  if (!r.ok) { if (++L.fails > 3) { L.hv = hv; L.fails = 0; } return; }
  L.hv = hv; L.fails = 0; const v = visitView(r.view, homeS.owner); if (v.sig === cur.sig) return;
  v.activeHome = cur.activeHome; homeS.visit = L.visit = v; refreshHome();
}
async function enterHome(owner) {
  if (!game || game.S.inside || Date.now() - homeS.ask < 900) return; homeS.ask = Date.now();
  const mine = !owner || owner.toLowerCase() === save.username.toLowerCase();
  if (!mine) { const r = await fetchHome(owner); if (!r.ok) { toast(r.reason); return; } homeS.visit = visitView(r.view, owner); } else homeS.visit = null;
  homeS.in = true; homeS.owner = mine ? save.username : homeS.visit.name; refreshHome(); movePlayer(home.spotIn()); if (menuOpen) closeMenu();
  if (net && accountMode() === 'server') net.join('h-' + homeS.owner.toLowerCase());
  // Att gå in i ett stall är att komma till en egen plats, så där visas titeln varje gång.
  setTimeout(() => { if (homeS.in) showArea(mine ? 'Ditt stall' : `${homeS.owner}${/[sxz]$/i.test(homeS.owner) ? '' : 's'} stall`, mine ? 'Välkommen hem' : 'På besök'); }, 700);
}
function leaveHome(msg) { if (!homeS.in) return; homeS.in = false; homeS.owner = ''; homeS.visit = null; refreshHome(); movePlayer(homeS.ret || home.spotOut()); homeS.ret = null; if (net && accountMode() === 'server') net.join(''); if (msg) toast(msg); }
// Genvägen hem: flyttar en direkt in i det egna stallet, var i världen man än är. Hästen följer alltid med.
// Utan id gäller det stall man var i senast. När man sedan lämnar gården kommer man ut vid just det stallets grind.
const atOwnHome = () => homeS.in && !homeS.visit;
function goHome(id = save.homeId || 'main') {
  if (!playing || !game || photo || nearOn() || atOwnHome() || Date.now() - homeS.ask < 900) return;
  const S = game.S, g = SGATES.find(q => q.id === id);
  closeTalk(); if (wildS.ride) wildOff(false);
  if (S.course.active || S.lap.active || S.tk.id) game.action('abort');
  S.inside = null; S.react = null; S.charge = -1; S.fspeed = 0;
  useStable(id); homeS.ret = g ? g.spot : null; enterHome();
}
// Byta ridhäst: hästen man red ställs in i stallet och den man valde blir ens ridhäst.
function swapHorse(q) {
  groomTick();
  const i = q.idx, o = save.herd[i], S = game.S; if (!o) return; if (arFol(o)) { toast(`${o.name} ${tr('är för liten för att ridas än.')}`); return; }
  game.syncSave(); const cur = { id: save.hid, name: save.horseName, look: {}, stats: { ...save.stats }, bondXp: save.bondXp, skills: { ...save.skills }, tal: { ...save.tal }, born: save.hborn || save.created, t: Date.now(), ...(save.fol ? { fol: save.fol } : {}) }; save.fol = o.fol || null; for (const k of HORSE_KEYS) cur.look[k] = save.look[k];
  cur.stats.tk = save.look.rug !== 'inget' ? 8 : 0; cur.stats.gl = 0;
  const hrs = (Date.now() - o.t) / 3600e3;   // hästen har vilat medan den stod hemma
  save.hid = o.id; save.horseName = o.name; save.hborn = o.born; save.bondXp = o.bondXp; for (const [k] of SKILLS) save.skills[k] = (o.skills && o.skills[k]) || 0; save.tal = { ...(o.tal || rollTalents(seedOf(o.name + ':' + o.id))) }; for (const k of HORSE_KEYS) save.look[k] = o.look[k];
  Object.assign(save.stats, { energy: Math.min(100, o.stats.energy + hrs * 40), mood: Math.max(35, o.stats.mood - hrs * 1.5), clean: o.stats.clean, care: o.stats.care, td: o.stats.td || 0, tk: (o.stats.tk || 0) & 8, gl: 0 }); game.loadCare();
  save.herd[i] = cur;
  const out = q.out, x0 = -((save.home.slots - 1) * YARD.boxW) / 2;
  { const rp = home.rowT(x0 + (i + 1) * YARD.boxW, YARD.front + 2.6); S.x = YARDPOS.x + (out ? q.x : rp[0]); S.z = YARDPOS.z + (out ? q.z : rp[1]); S.yaw = out ? q.yaw : home.rowRot(); } S.speed = 0; S.gait = 0; S.y = heightAt(S.x, S.z); S.hmove = null; S.called = false;
  applyLook(); $('#horseName').textContent = save.horseName; refreshHome(); saveNow(); sfx('whinny'); horse.emote('happy', 2.2);
  toast(`Nu är ${save.horseName} din ridhäst. ${cur.name} vilar i stallet.`);
}
function patHerd(q, feed) { const o = save.herd[q.idx]; if (!o || !petStart({ o: q, x: YARDPOS.x + q.x, z: YARDPOS.z + q.z, box: !q.out }, feed ? 'feed' : 'pat')) return;
  if (feed) o.stats.energy = Math.min(100, o.stats.energy + 28); if (feed || performance.now() - (q.patT || -1e9) > 6000) { if (!feed) q.patT = performance.now(); o.stats.mood = Math.min(100, o.stats.mood + 6); }
  toast(feed ? `${o.name} äter moroten ur din hand.` : `${o.name} blir glad av att du hälsar på.`); cb.saveSoon(); }
// Stallen i byarna. Det stall man går in i blir det som visas på gården, och de andra sparas undan så länge.
const vgateNear = () => { if (!game || game.S.inside) return null; const [x, z] = footPos(); return SGATES.find(g => Math.hypot(x - g.x, z - g.z) < 8) || null; };
const stableOf = id => STABLES.find(s => s.id === id), ownsStable = id => (save.stables || []).includes(id);
function useStable(id) { const cur = save.homeId || 'main'; if (cur === id) return; save.homes = save.homes || {}; save.homes[cur] = save.home; save.home = save.homes[id] || normalizeHome({ slots: (stableOf(id) || { slots: 1 }).slots }); delete save.homes[id]; save.homeId = id; cb.saveSoon(); }
let buyAsk = { id: '', t: 0 };
function stableGate(g) { const st = stableOf(g.id);
  if (ownsStable(g.id)) { useStable(g.id); homeS.ret = g.spot; enterHome(); return; }
  if (save.shoes < st.cost) { toast(`${tr('Stallet kostar')} ${st.cost} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); sfx('no'); return; }
  if (buyAsk.id !== g.id || Date.now() - buyAsk.t > 6000) { buyAsk = { id: g.id, t: Date.now() }; gateBtn.cur = null; return; }   // första trycket frågar, andra köper
  buyAsk = { id: '', t: 0 }; save.shoes -= st.cost; save.stables = [...(save.stables || []), g.id]; sfx('good'); cb.saveSoon(); gateBtn.cur = null;
  showArea(`${g.name}${/[sxz]$/i.test(g.name) ? '' : 's'} ${tr('stall')}`, tr('Stallet är ditt!')); toast(`${tr('Du äger nu stallet i')} ${g.name}. ${st.slots} ${tr('boxar från början.')}`); }
const footPos = () => { const S = game.S; return S.mode === 'ride' ? [S.x, S.z] : [S.fx, S.fz]; };
const herdNear = () => { const S = game.S; return homeS.in && !homeS.visit && S.mode === 'foot' && !game.nearHorse() ? home.nearHorse(S.fx, S.fz) : null; };
function homeAct(id) {
  if (id === 'home') { const g = !homeS.in && vgateNear(); if (homeS.in) leaveHome(); else if (g) stableGate(g); else { if (home.nearGate(...footPos())) { useStable('main'); homeS.ret = null; } enterHome(); } return true; }
  const mine = id === 'hpat' || id === 'hfeed' || id === 'hswap', q = mine && herdNear(); if (!q) return mine;
  if (id !== 'hswap') patHerd(q, id === 'hfeed'); else if (arFol(save.herd[q.idx])) folUt(save.herd[q.idx]); else swapHorse(q);
  return true;
}
let homeChk = 0;
function updateHome(dt, px, pz, T) {
  home.update(dt, px, pz, T, onFoot());
  // På besök: ägarens ridhäst står hemma så länge ägaren själv inte är där.
  if (homeS.visit && (homeChk += dt) > 0.25) { homeChk = 0; const boss = net ? [...net.peers.values()].find(d => d.n.toLowerCase() === homeS.owner.toLowerCase() && d.hm === myHm()) : null, here = !!boss; if (boss) updateVisit(boss.hv); if (homeS.visit.activeHome === here) { homeS.visit.activeHome = !here; refreshHome(); } }
}
// Rida till en plats via kartan: hästen följer vägarna dit av sig själv. Egen styrning avbryter.
const TRAVEL = [['Stallet', 10, 14], ['Hinderbanan', Z.arena.x - Z.arena.hw - 7, Z.arena.z], ['Travbanan', -10, 190], ['Hagen', -94, -72], ['Sjön', -198, 122], ['Utsikten', 292, -252], ['Fjället', 430, 424], ['Kvarnen', Z.mill.x + 16, Z.mill.z - 12],
  ['Blomsterängen', -372, -322], ['Hästskoporten', 60, -416], ['Fölhagen', -528, -60], ['Äppellunden', -120, 440], ['Djupskogen', -240, -545], ['Spegeltjärnen', 440, -305], ['Stallgården', YARDPOS.gate.x, YARDPOS.gate.z + 9],
  ...LINKS.map(([n, p]) => [n, p[p.length - 1][0], p[p.length - 1][1]])];   // platserna ute i områdena
const NODES = [], ADJ = [];
{ const link = (a, b) => { const d = Math.hypot(NODES[a].x - NODES[b].x, NODES[a].z - NODES[b].z); ADJ[a].push([b, d]); ADJ[b].push([a, d]); };
  for (const path of [...PATHS, ...LINKS.map(l => l[1])]) { let prev = -1; const wild = !PATHS.includes(path); for (let i = 0; i < path.length; i++) { const steps = i ? Math.max(1, Math.round(Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) / 22)) : 1;
    for (let k = 1; k <= steps; k++) { const t = k / steps, x = i ? lerp(path[i - 1][0], path[i][0], t) : path[0][0], z = i ? lerp(path[i - 1][1], path[i][1], t) : path[0][1]; NODES.push({ x, z }); ADJ.push([]); const id = NODES.length - 1; NODES[id].wild = wild; if (prev >= 0) link(prev, id); else if (wild) { let b = 0, bd = 1e9; NODES.forEach((n, q) => { const d = Math.hypot(n.x - x, n.z - z); if (!n.wild && d < bd) { bd = d; b = q; } }); link(b, id); } prev = id; } } }
  for (let a = 0; a < NODES.length; a++) for (let b = a + 1; b < NODES.length; b++) if (!ADJ[a].some(e => e[0] === b) && Math.hypot(NODES[a].x - NODES[b].x, NODES[a].z - NODES[b].z) < 3) link(a, b); }
function routeTo(fx, fz, tx, tz) {
  const near = (x, z) => { let b = 0, bd = 1e9; NODES.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = i; } }); return b; };
  const a = near(fx, fz), b = near(tx, tz), dist = NODES.map(() => 1e9), prev = NODES.map(() => -1), done = new Set(); dist[a] = 0;
  for (;;) { let u = -1; for (let i = 0; i < NODES.length; i++) if (!done.has(i) && dist[i] < 1e9 && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0 || u === b) break; done.add(u); for (const [v, d] of ADJ[u]) if (dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; } }
  const pts = []; for (let u = b; u >= 0; u = prev[u]) pts.unshift(NODES[u]); pts.push({ x: tx, z: tz }); return pts;
}
// Till en ryttare: vägarna så långt de räcker, och sedan över öppen mark. Är det nära tas marken direkt.
function routeToRider(fx, fz, tx, tz) {
  if (Math.hypot(tx - fx, tz - fz) < 220) { const p = findPath(fx, fz, tx, tz); if (p.pts.length) return p.pts; }
  const road = routeTo(fx, fz, tx, tz), a = road[0]; road.pop(); const e = road[road.length - 1];
  return [...(Math.hypot(a.x - fx, a.z - fz) > 8 ? findPath(fx, fz, a.x, a.z).pts : []), ...road, ...(Math.hypot(tx - e.x, tz - e.z) > 5 ? findPath(e.x, e.z, tx, tz).pts : [])];
}
let auto = null, pendingTravel = null;
function startTravel(t) { const S = game.S; if (S.mode !== 'ride') { toast('Sitt upp på hästen först.'); return; } follow = null; auto = { name: t[0], pts: (t[3] ? routeToRider : routeTo)(S.x, S.z, t[1], t[2]), i: 0, tx: t[1], tz: t[2], stuck: 0, peer: t[3] || null }; closeMenu(); toast(`${save.horseName} rider till ${t[0]}. Styr själv för att avbryta.`); }
// Små föremål långt bort ritas inte alls. Världen har många hundra små delar (staketstolpar, bommar, skyltar),
// och var och en kostar en egen ritning även när den bara är någon bildpunkt stor. De flyttas till ett eget lager
// som kameran inte ser, i stället för att göras osynliga, så att annan kod som visar och gömmer saker inte störs.
const cull = { list: [], skin: [], at: 0, scanT: 0, px: 0, pz: 0, dist: qName === 'low' ? 230 : qName === 'med' ? 380 : 650, v: new THREE.Vector3() };
function updateCull(dt) {
  if ((cull.scanT -= dt) <= 0) { cull.scanT = 3; cull.list.length = 0; cull.skin.length = 0;
    scene.traverse(o => { if (o.isSkinnedMesh) cull.skin.push(o); if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry || o.geometry.isInstancedBufferGeometry || !o.frustumCulled || o.userData.keep) return;   // keep: mark, vatten och landmärken som ska synas på långt håll
      const g = o.geometry, n = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0; if (n > 1800 || n === 0) return;
      if (!g.boundingSphere) g.computeBoundingSphere(); cull.list.push(o); }); }
  const L = cull.list, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, hop = Math.hypot(cx - cull.px, cz - cull.pz) > 40 && (scene.updateMatrixWorld(true), true);   // hop: kameran har flyttat till en annan plats, då går allt igenom på en gång
  const n = hop ? L.length : Math.min(L.length, 170); cull.px = cx; cull.pz = cz;
  // Hästar och personer är de dyraste figurerna. Långt bort, där de bara är några bildpunkter, ritas de inte.
  for (const o of cull.skin) { const e = o.matrixWorld.elements, far = Math.hypot(e[12] - cx, e[13] - cy, e[14] - cz) > cull.dist * 0.75; if (far !== (o.layers.mask === 2)) o.layers.set(far ? 1 : 0); }
  for (let k = 0; k < n; k++) { const o = L[(cull.at = (cull.at + 1) % L.length)], bs = o.geometry.boundingSphere, v = cull.v.copy(bs.center).applyMatrix4(o.matrixWorld);
    const far = Math.hypot(v.x - cx, v.y - cy, v.z - cz) - bs.radius * Math.max(o.matrixWorld.elements[0], 1) > cull.dist;
    if (far !== (o.layers.mask === 2)) o.layers.set(far ? 1 : 0); }
}
const _ap = { x: 0, z: 0 };
// Smala stigar, spänger och klyftans botten rids i trav.
function narrowAt(x, z) { const r = rampAt(x, z), f = flowAt(x, z); return (r && r.d < 30) || inMyr(x, z, 210) || (f && f.d < 40); }
// I grottorna och vid tornen dras kameran in, så att den aldrig hamnar i berget eller i muren.
// Hur långt det är upp till det buktiga taket i grottan, rakt ovanför en punkt.
function roomAt(q, y) { const f = (q.w - q.m) / (0.88 * (q.w + 0.45)); if (f >= 1) return -1; const c = Math.pow(f, 1.61); return q.y + Math.pow(1 - c * c, 0.36) * q.c.ch * 0.92 - y; }
function camFree(x, y, z, py, inC) { if (inC) { const q = caveAt(x, z, py); return !!q && (q.s < q.c.mouth - 1 || roomAt(q, y) > 0.3) && y > q.y + 0.35; } if (nearTower(x, z)) { const t = towerAt(x, z); if (t && y < t.y + 0.3) return false; } return y > heightAt(x, z, py) + 0.3 || !nearTower(x, z); }
let siteTurn = 0;
function siteCam(w, t, px, pz, py, turn) {
  const q = caveAt(px, pz, py), inC = !!q && q.s > q.c.mouth - 0.5; if (!inC && !nearTower(px, pz)) { siteTurn = 0; if (q || caveK > 0.01) { const o = caveAt(w.x, w.z, py); if (o && o.s > o.c.mouth - 1) w.y = Math.min(w.y, o.y + o.c.ch - 0.4); } return; }
  const reach = (x, y, z) => { let k = 0; for (let i = 1; i <= 26; i++) { const f = i / 26; if (!camFree(lerp(t.x, x, f), lerp(t.y, y, f), lerp(t.z, z, f), py, inC)) break; k = f; } return k; };
  let k = reach(w.x, w.y, w.z); const dx = w.x - t.x, dz = w.z - t.z, D = Math.hypot(dx, dz);
  // Finns det inte plats bakom ryggen vrids kameran åt sidan tills den får plats.
  if (turn) { const need = Math.min(D, 3.2); let best = 0, bk = k; if (k * D < need) for (const a of [0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2]) { const c = Math.cos(a), s = Math.sin(a), q = reach(t.x + dx * c + dz * s, w.y, t.z + dz * c - dx * s); if (q > bk + 0.04) { bk = q; best = a; } if (q * D >= need) break; }
    siteTurn += (best - siteTurn) * 0.08; if (Math.abs(siteTurn) > 0.02) { const c = Math.cos(siteTurn), s = Math.sin(siteTurn); w.x = t.x + dx * c + dz * s; w.z = t.z + dz * c - dx * s; k = reach(w.x, w.y, w.z); } }
  w.set(lerp(t.x, w.x, k), lerp(t.y, w.y, k), lerp(t.z, w.z, k)); if (k * D < 1) w.y = Math.max(w.y, py + 2.4);
}
// Kameran går aldrig in i ett hus: den dras fram till väggen, eller stannar ovanför taket om den kommer högt uppifrån.
function houseCam(w, t) { for (const b of BLDGS) { if (Math.abs(b.x - t.x) > 45 || Math.abs(b.z - t.z) > 45) continue; const y0 = heightAt(b.x, b.z), hw = b.hw + 0.7, hd = b.hd + 0.9, L = p => { const dx = p.x - b.x, dz = p.z - b.z; return [dx * b.cs - dz * b.sn, dx * b.sn + dz * b.cs]; }, [ax, az] = L(t), [bx, bz] = L(w);
    if (Math.abs(ax) < b.hw && Math.abs(az) < b.hd) continue; let k0 = 0, k1 = 1; for (const [a, d, h] of [[ax, bx - ax, hw], [az, bz - az, hd]]) { if (Math.abs(d) < 1e-5) { if (Math.abs(a) > h) k0 = 2; continue; } const p = (-h - a) / d, q = (h - a) / d; k0 = Math.max(k0, Math.min(p, q)); k1 = Math.min(k1, Math.max(p, q)); }
    if (k0 >= k1 || k0 > 1) continue; const wall = b.top - b.rise, roofAt = k => y0 + wall + b.rise * Math.max(0, 1 - Math.abs(az + (bz - az) * k) / b.hd) + 0.6; let hit = -1; for (let i = 0; i <= 8; i++) { const k = k0 + (k1 - k0) * i / 8; if (t.y + (w.y - t.y) * k < roofAt(k)) { hit = k; break; } }
    if (hit < 0) continue; const k = Math.max(0.06, hit - 0.02); w.set(t.x + (w.x - t.x) * k, t.y + (w.y - t.y) * k + (1 - k) * 0.9, t.z + (w.z - t.z) * k); } }
function driveAuto() {
  const S = game.S; if (!auto) return;
  if (S.mode !== 'ride' || Math.abs(input.steer) > 0.3) { auto = null; toast('Du styr själv igen.'); return; }
  // På väg till en annan ryttare: den flyttar på sig, så vägen räknas om när den har kommit en bit bort från målet.
  if (auto.peer) { const p = riderAt(auto.peer);
    if (!p) { toast(`${auto.name} är inte kvar här.`); auto = null; S.gait = 0; return; }
    const near = Math.hypot(p.x - S.x, p.z - S.z), moved = Math.hypot(p.x - auto.tx, p.z - auto.tz);
    if (near < 12) { S.gait = 0; toast(`Framme vid ${auto.name}.`); sfx('good'); auto = null; return; }
    auto.peerT = (auto.peerT || 0) + 1 / 60;
    if (auto.peerT > 2.5 && moved > Math.min(40, 5 + near * 0.15)) { const t0 = performance.now(); auto.i = 0; auto.tx = p.x; auto.tz = p.z; auto.pts = routeToRider(S.x, S.z, p.x, p.z); auto.peerT = (t0 - performance.now()) * 0.05;   // tog sökningen lång tid dröjer det längre till nästa
      } }
  let t = auto.pts[auto.i]; const last = () => auto.i >= auto.pts.length - 1;
  while (!last() && Math.hypot(t.x - S.x, t.z - S.z) < (t.fine ? 3 : 7) && (!t.fine || Math.hypot(t.x - S.x, t.z - S.z) < 1.5 || friGenvag(S.x, S.z, auto.pts[auto.i + 1].x, auto.pts[auto.i + 1].z))) t = auto.pts[++auto.i];
  const dx = t.x - S.x, dz = t.z - S.z, d = Math.hypot(dx, dz), ang = angDiff(S.yaw, Math.atan2(dx, dz));
  if (last() && d < 5) { S.gait = 0; if (auto.peer) toast(`Hästen kommer inte närmare ${auto.name} än så här.`); else { toast(`Framme vid ${auto.name}.`); sfx('good'); } auto = null; return; }
  // Står något i vägen? Hästen känner av en bit framför sig och väljer den närmaste fria riktningen runt hindret.
  let go = ang, blocked = false, tight = false;
  if (!S.jump) { const want = S.yaw + ang, free = a => { for (const L of (S.speed > 6 ? [2.2, 4.4, 6.6, 9, 11.5] : [2.2, 4.4, 6.6])) { if (t.fine && L > Math.max(2.2, d)) break; _ap.x = S.x + Math.sin(a) * L; _ap.z = S.z + Math.cos(a) * L; if (collide(_ap, 0.75, S.speed > 4.2) || stenVag(_ap.x, _ap.z, heightAt(_ap.x, _ap.z, S.y), 0.6, 2.6) || (L < 7 && bodyAt(_ap.x, _ap.z, a, SHAPES.folk, BODIES, S))) return false; } return true; };   // i låg fart går hästen runt hinder i stället för att hoppa
    if (!free(want)) { blocked = true; const first = auto.side || 1; let found = false;
      for (const k of [0.25, 0.5, 0.8, 1.1, 1.5, 1.9]) { for (const s of [first, -first]) if (free(want + s * k)) { go = ang + s * k; auto.side = s; auto.sideT = 1.2; found = true; tight = k > 0.8; break; } if (found) break; }
      if (!found) { go = ang + (auto.side || 1) * 2.2; tight = true; } }
    else if (auto.sideT > 0) auto.sideT -= 1 / 60; else auto.side = 0; }
  // Har den ändå kört fast backar den ur och tar en ny riktning.
  if (auto.back > 0) { auto.back -= 1 / 60; go = auto.backDir * 1.6; }
  input.steer = clamp(-go * 1.7, -1, 1);
  // Jämn galopp hela vägen. Hästen saktar bara in för tvära svängar, trånga passager och de sista metrarna.
  if (!S.jump) { const want = auto.back > 0 ? 1 : (t.wild && narrowAt(S.x, S.z)) || tight || Math.abs(go) > (t.fine ? 0.6 : 1.25) || (t.fine && d < 12) ? 2 : last() && d < 9 ? 1 : last() && d < 22 ? 2 : 3;
    if (want < 3) auto.slowT = 0.5; else if (auto.slowT > 0) auto.slowT -= 1 / 60;
    S.gait = want < 3 ? want : auto.slowT > 0 && S.gait < 3 ? S.gait : 3; }
  // Hinder på vägen hoppar hästen själv.
  if (!S.jump && S.speed > 4) for (const j of JUMPS) { const ax = j.x - S.x, az = j.z - S.z, f = ax * Math.sin(S.yaw) + az * Math.cos(S.yaw), sd = Math.abs(ax * Math.cos(S.yaw) - az * Math.sin(S.yaw)); if (f > 2.6 && f < 5.2 && sd < j.hw + 0.4) { game.jump(0.9); break; } }
  // Kör den fast? Det mäts på hur långt hästen faktiskt har kommit, inte på farten.
  auto.pt = (auto.pt || 0) + 1 / 60; if (auto.px === undefined) { auto.px = S.x; auto.pz = S.z; }
  if (auto.pt > 1.5) { auto.stuck = Math.hypot(S.x - auto.px, S.z - auto.pz) < 1.2 ? 2 : 0; auto.px = S.x; auto.pz = S.z; auto.pt = 0; }
  if (auto.stuck > 1.2 && !(auto.back > 0)) { auto.back = 1.4; auto.backDir = (auto.backDir || 1) * -1; auto.tries = (auto.tries || 0) + 1; auto.stuck = 0; }
  if (auto.tries > 6) { auto = null; S.gait = 0; toast('Hästen hittar inte fram härifrån. Rid en bit själv och försök igen.'); }
}
function showArea(name, sub = '') { const e = $('#area'); e.replaceChildren(el('b', '', name), el('span', '', sub)); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); areaT = 3.6; }
function updateArea(dt, px, pz) {
  let name = '', best = 1, edge = 9; for (const [n, x, z, rx, rz] of AREAS) { const d = Math.hypot((px - x) / rx, (pz - z) / rz); if (d < best) { best = d; name = n; } edge = Math.min(edge, d); }
  // Skogen visas bara när man är en bra bit från alla namngivna platser och verkligen inne bland träden.
  if (!name && edge > 1.35 && forestAt(px, pz) > 0.7) name = 'Skogen';
  // Namnet ska ha gällt en stund innan det visas, och får aldrig krocka med tips eller meddelanden.
  if (name !== areaCand) { areaCand = name; areaHold = 0; } else areaHold += dt;
  const busy = (toastT > 0 && areaT <= 0) || (save.tut <= 4 && document.body.classList.contains('touch')) || $('#pop').classList.contains('on');
  if (busy && areaT > 0) { areaT = 0; $('#area').classList.remove('on'); }
  if (areaHold < (name === 'Skogen' ? 2.5 : 0.8) || busy) name = '';
  if (name && name !== areaNow) { const first = !save.seen.includes(name);
    // Titeln visas bara första gången man kommer till en plats. Sedan är den bekant.
    if (first) { if (!homeS.in) showArea(name, 'Ny plats upptäckt'); save.seen.push(name); cb.saveSoon(); }
    if (name === horseTraits(save).place && !save.q.fav) { save.q.fav = 1; save.stats.mood = Math.min(100, save.stats.mood + 15); horse.emote('happy', 2.5); setTimeout(() => { sfx('whinny'); toast(`${save.horseName} älskar ${name}. Humöret stiger.`); }, 1800); cb.saveSoon(); } }
  if (name) areaNow = name; else if (!areaCand && areaHold > 6) areaNow = '';
  if (areaT > 0) { areaT -= dt; if (areaT <= 0) $('#area').classList.remove('on'); }
}
// Flodens ljud i områdena runt mitten. Fallet, havet och vulkanen har egna ljud.
function placeEnv(x, z, S) { const e = placeEnv0(x, z, S), q = 1 - 0.8 * S.cave, w = wHere; if (w && !S.inside) { e.wind = Math.max(0, w.wind - 0.15) * 1.2 * q; e.rain = w.rain * q; e.hush = w.snow; } return e; }
function placeEnv0(x, z, S) { if (x > 2900 || S.inside || x * x + z * z < 640000) return {}; const k = 1 - 0.75 * S.cave;
  return { fall: smooth(230, 12, Math.hypot(x - POOL.x, z - POOL.z)) * k, sea: smooth(1330, 1530, z) * k, lava: Math.max(smooth(330, 60, Math.hypot(x - VOLC.x, z - VOLC.z)) * k, S.cave > 0.3 && x > 1100 && z < -900 ? S.cave * 0.8 : 0), cave: S.cave }; }
function landWater(x, z) {
  if (x > 2900 || x * x + z * z < 640000) return 0; const f = flowAt(x, z); return f ? 1 - smooth(5, 42, f.d) : 0;
}
// Tidvattnet står i en rad överst på skärmen när man är nära havet.
let tideTxt = '';
function tideHud(x, z) {
  let t = ''; if (z > 1400 && x < 2900 && !game.S.inside && !photo) { const i = tideInfo(); t = tr(i.low && i.falling ? `Ebb, vänder om ${i.turn} min` : i.high && !i.falling ? `Flod, vänder om ${i.turn} min` : i.falling ? `Havet sjunker, ebb om ${i.turn} min` : `Havet stiger, flod om ${i.turn} min`); }
  if (t !== tideTxt) { tideTxt = t; const e = $('#tide'); e.textContent = t; e.classList.toggle('hide', !t); }
}
let toastT = 0, saveSoonT = -1;
function toast(msg, ms) { const t = $('#toast'); t.textContent = tr(msg); t.classList.add('on'); toastT = ms ? ms / 1000 : 4; }
let popT = 0;
function pop(pts, perfect, streak) {
  const e = $('#pop'); e.classList.remove('liten');
  e.textContent = `+${pts}` + tr(perfect ? ' Perfekt!' : ' Felfritt') + (streak > 1 ? ' · ' + tr(`${streak} i rad`) : '');
  e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); popT = 1.6;
  // Ett fint hopp ska kännas: hästen blir stolt, kameran ger en liten knuff och det gnistrar.
  horse.emote(perfect ? 'proud' : 'happy', perfect ? 1.6 : 1.1); camKick = perfect ? 1 : 0.55; if (perfect) { spawnFx('brush'); sfx('good'); }
}
let camKick = 0, camShake = 0, wasWalking = false, leanS = 0;
// ---------- Ryktläget ----------
let rykDt = 0.016; const careSeed = () => (seedOf(save.horseName) % 997) / 40;
const stripTack = () => horse.setLook({ ...save.look, rug: 'inget', wraps: 'inga' }, false, false);   // sadel, träns och täcke hängs undan så att hela pälsen syns
// Hästens natur: var den helst blir kliad, vad den ogillar och vad den gör när den väntar. Den följer hästen, inte namnet.
const natSeed = (hid, born) => seedOf((save.username || 'x') + ':' + (hid ? hid : 0) + ':' + Math.floor((born || 0) / 864e5));
let natKey = '', signs = null; function mySigns() { const k = save.hid + ':' + (save.hborn || save.created); if (k !== natKey || !signs) { natKey = k; signs = createSigns(natureOf(natSeed(save.hid, save.hid ? save.hborn || save.created : save.created)), signSound); } return signs; }
function signSound(n) { if (!playing || game.S.inside) return; const S = game.S, d = S.mode === 'ride' ? 0 : Math.hypot(S.fx - S.x, S.fz - S.z); if (d < 14) sfx(n === 'nudge' ? 'lips' : n); }
ryk = createGroom({ scene, nature: () => mySigns().N, foundSpot() { const f = !save.stats.spot; if (f) { save.stats.spot = 1; game.riderXp(5); } return f; },
  patted() { game.patted(); }, scratched(r) { const x0 = save.bondXp; game.scratched(r); dress(); nearDone(r.hit ? tr('Er vänskap växer') : '', x0, r.side); saveNow(); }, camera, canvas, horse, sfx, tr, care: () => game.care, ground: () => game.S.y, aspect: () => vw / vh, dt: () => rykDt, wake() { initAudio(); resumeAudio(); },
  coat: () => ((OPTIONS.coat.items.find(i => i.id === save.look.coat) || {}).c || '#8a5a34'), spark(p) { const h = hearts.find(q => q.t >= 1); if (!h) return; h.t = 0.25; h.x = p.x; h.y = p.y - 0.1; h.z = p.z; h.s.material.map = hearts.tex.spark; h.s.material.color.set('#ffffff'); h.s.scale.setScalar(0.13); },
  done(r) { const x0 = save.bondXp; dress(); if (game.cared(r)) { cb.care('brush'); saveNow(); } nearDone(r.all ? tr('Ren och blank!') : '', x0, r.side); } });
// När man är klar med ett moment: ett fint avslut om man gick i mål, annars tillbaka till spelet direkt.
const bondPart = x => { const l = bondLevel(x), a = bondNext(l - 1); return { l, k: clamp((x - a) / (bondNext(l) - a), 0, 1) }; };
function nearDone(title, x0, side = 1, shine = true, stay = false) { if (title) { const a = bondPart(x0), b = bondPart(save.bondXp); fin.play({ title, xp: Math.round(save.bondXp - x0), b0: a.k, b1: b.k, up: b.l > a.l, side, shine, stay }); } else { $('#hud').classList.remove('hide'); hudT = 0; } }
fin = createFinale({ horse, sfx, camera, aspect: () => vw / vh, spark(z) { _tv.set(0.3, 1.05 + Math.random() * 0.45, z); ryk.spark(horse.body.localToWorld(_tv)); }, done() { $('#hud').classList.remove('hide'); hudT = 0; } });
// Närbilderna när hästen får morot, hö, dusch, nya skor eller undersöks.
nb = createNarbild({ scene, horse, camera, sfx, lite: qName === 'low', aspect: () => vw / vh, ground: (x, z) => heightAt(x, z), sole: i => ryk.sole(i), strip: on => (on ? stripTack() : dress()),
  done(kind, side) { $('#hud').classList.remove('hide'); } });
// Tvätten: man styr slangen själv.
duscha = createWash({ scene, camera, canvas, horse, sfx, tr, lite: qName === 'low', aspect: () => vw / vh, care: () => game.care, probe: (x, y) => ryk.probe(x, y), strip: on => (on ? stripTack() : dress()), clampTo: w => rykClamp(w), wake() { initAudio(); resumeAudio(); },
  done(r) { const x0 = save.bondXp; game.washed(r.quick); saveNow(); nearDone(!menuOpen && game.S.mode === 'foot' ? tr('Ren och blank!') : '', x0, r.side, true, true); } });
// Kameran får inte hamna inne i ett hus. Det mäts från hästen, som står still. Mäts det från bildens mitt, som rör sig med bildtakten, börjar kameran hoppa.
const atHorse = new THREE.Vector3(), horseMid = () => atHorse.set(game.S.x, game.S.y + 1.2, game.S.z);
function nbClamp(w, low) { const S = game.S; houseCam(w, horseMid()); w.y = Math.max(w.y, heightAt(w.x, w.z, S.y) + (low ? 0.1 : 0.4)); }
function rykClamp(w) { const S = game.S; houseCam(w, horseMid()); w.y = Math.max(w.y, heightAt(w.x, w.z, S.y) + 0.22); }
// Sadla på och av, och lägga på och ta av täcket.
const blower = () => seedOf(save.horseName + ':' + (save.hid || 0)) % 3 === 0;   // en häst av tre blåser upp sig när gjorden spänns
sad = createTacking({ scene, bridle: () => colorOf('bridle', save.look.bridle), camera, canvas, horse, sfx, tr, aspect: () => vw / vh, dt: () => rykDt, wake() { initAudio(); resumeAudio(); }, blower, sweat: () => game.care.sweat, dress: m => horse.setLook(save.look, m, false),
  done(r) { const x0 = save.bondXp, wet = game.care.sweat > 0.15; game.tacked({ ...r, blower: blower() }); dress(); nearDone(!r.ok || r.quick || r.mode === 'unrug' ? '' : tr(r.mode === 'on' ? 'Redo att ridas!' : r.mode === 'rug' ? 'Varm och skön!' : wet ? 'Skönt! Borsta bort svetten sedan.' : 'Skönt att vila ryggen!'), x0, 1, r.mode !== 'off'); if (r.ok) saveNow(); } });
const closeReady = () => { const S = game.S; return !(nearOn() || S.mode !== 'foot' || S.inside || S.hmove || S.react || photo || wildS.ride || !game.nearHorse() || !horse.skin); };
function scratchBegin() { const S = game.S; if (!closeReady()) return; closeTalk(); drinkS.t = 0; S.called = false; S.speed = 0; if (document.pointerLockElement) document.exitPointerLock(); game.syncCare(); const left = (S.fx - S.x) * Math.cos(S.yaw) - (S.fz - S.z) * Math.sin(S.yaw) >= 0; if (ryk.begin(left ? 1 : -1, true)) { $('#hud').classList.add('hide'); wheel.close(); sfx('soft'); } }
function tackBegin(mode) { const S = game.S; if (!closeReady()) return; closeTalk(); drinkS.t = 0; S.called = false; S.speed = 0; if (document.pointerLockElement) document.exitPointerLock(); game.syncCare(); if (sad.begin(mode, save.stats.tk ?? 55)) { $('#hud').classList.add('hide'); wheel.close(); sfx('gtool'); } }
function groomBegin(tab) { const S = game.S; if (nearOn() || S.mode !== 'foot' || S.inside || S.hmove || S.react || photo || wildS.ride || !game.nearHorse() || !horse.skin) return; closeTalk(); drinkS.t = 0; S.called = false; S.speed = 0; if (document.pointerLockElement) document.exitPointerLock();
  const left = (S.fx - S.x) * Math.cos(S.yaw) - (S.fz - S.z) * Math.sin(S.yaw) >= 0; game.syncCare(); if (ryk.begin(left ? 1 : -1, false, tab)) { stripTack(); $('#hud').classList.add('hide'); wheel.close(); sfx('gtool'); } }
const cb = { toast, wash() { const S = game.S; if (nearOn() || S.mode !== 'foot' || !horse.skin) return false; closeTalk(); if (menuOpen) closeMenu(); if (document.pointerLockElement) document.exitPointerLock(); /* man står mellan hästen och huset, för på andra sidan är bommen i vägen */ const v = VSTATIONS.find(s => s.id === 'wash' && Math.hypot(s.h.x - S.x, s.h.z - S.z) < 3), x = v ? v.p.x : S.fx, z = v ? v.p.z : S.fz, left = (x - S.x) * Math.cos(S.yaw) - (z - S.z) * Math.sin(S.yaw) >= 0; if (!duscha.begin(S, left ? 1 : -1, v && v.vil !== MITT.id ? 0.085 : 0)) return false; $('#hud').classList.add('hide'); wheel.close(); return true; }, groom() { groomBegin(); }, tack() { dress(); }, spook() { horse.emote('alert', 3); horse.scared = 1; camShake = 0.9; auto = null; }, skillUp() { horse.emote('proud', 2.4); camKick = 0.4; }, sfx(n) { sfx(n); if (n === 'boost') camKick = 0.5; if (n === 'whistle') setTimeout(() => sfx('whinny'), 750); if (n === 'snort') { horse.emote('annoyed', 1.6); camShake = 0.5; } }, shoes: showShoes, pick(s) { fades.delete(s.id); startFade(s, true); pickId = s.id; pickStamp = Date.now(); lastPick = { id: s.id, v: s.v }; if (s.v >= 5) spawnFx('brush'); }, saveSoon() { saveSoonT = homeCompany() ? (saveSoonT > 0 ? Math.min(saveSoonT, 0.5) : 0.5) : 1.2; }, points: pop, knock(id) { world.knock(id); horse.emote('annoyed', 1.5); camShake = 1; },
  care(kind) { if (!(['farrier', 'vet', 'hay', 'wash', 'feed'].includes(kind) && horse.skin)) spawnFx(kind === 'hay' ? 'feed' : kind === 'vet' ? 'pat' : kind === 'farrier' ? 'brush' : kind); horse.emote('happy', 2.2); if (save.tut === 3) { save.tut = 4; tutT = 0; } },
  jumped() { sfx('hop'); }, landed(k, deep) { camShake = Math.max(camShake, k * (deep ? 0.3 : 0.7)); },
  full() { setPref('ponyworld.fullfart', '1'); if (save.full) return; save.full = 1; cb.saveSoon(); toast('Full fart! Nu springer hästen så fort den kan.'); },
  // Bara ett rekord får den stora texten mitt i bilden. Annars räcker en liten rad längre upp.
  air(pts, sec, rek) { const e = $('#pop'), t = `${sec.toFixed(1).replace('.', getLang() === 'en' ? '.' : ',')} s`; e.textContent = `+${pts} ${tr('Luftfärd')} ${t}${rek ? ' · ' + tr('Rekord!') : ''}`; e.classList.remove('on'); e.classList.toggle('liten', !rek); void e.offsetWidth; e.classList.add('on'); popT = 2; horse.emote(rek ? 'proud' : 'happy', 1.4); camKick = rek ? 1 : 0.4; if (rek) sfx('good'); },
  find(id) { world.hideFind(id); },
  bell(k) { bell(k); world.ringBell(); },
  tower(t) { revealFar(t); showArea(t.name, 'Kartan tänds runt tornet'); toast('Du ser långt härifrån. Platser du inte har varit på är märkta med frågetecken på kartan.', 7000); },
  chest() { save.keys++; sfx('boxbig'); toast('En skattkista! Du fick en Pony Box.'); setTimeout(openBoxFlow, 900); },
  menu(tab) { openMenu(tab); },
  enter() { sfx('door'); cam.pos.set(0, 0, 0); cam.tgt.set(0, 0, 0); cam.pitch = Math.max(cam.pitch, 0.34); const f = $('#fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); hudT = 0; } };

// ---------- Styrning ----------
let tipFull = 0;
const keys = {}, input = { steer: 0, mx: 0, my: 0, run: false }, joy = { x: 0, y: 0, id: null, up: false, down: false };
const cam = { mode: +pref('ponyworld.cam', '0') || 0, yaw: 0, off: 0, pitch: 0.24, zoom: 1, idle: 9, drag: null, pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
function feedOrCarrots() { return game.nearFeed() && (!game.nearHorse() || save.carrots < 1) ? 'carrots' : 'feed'; }
function act(id) { if (!playing || menuOpen || nearOn()) return; if (id === 'lykta') { lyktaVaxla(); return; } game.S.goMount = null; if (id === 'groom') { groomBegin(); return; } if (closeReady()) { if (id === 'pat') { scratchBegin(); return; } if (id === 'brush' || id === 'hoof') { groomBegin(id === 'hoof' ? 'hov' : ''); return; } } if (id === 'saddle') { tackBegin(save.stats.tk & 2 ? 'off' : 'on'); return; } if (id === 'rug') { tackBegin(save.stats.tk & 8 ? 'unrug' : 'rug'); return; } if (id === 'girth') { game.girthUp(); hudT = 0; return; } if (id === 'wipe') { game.wipeTack(); hudT = 0; return; } initAudio(); resumeAudio(); if (id === 'wshop') { if (wagonNear()) buyCarrots(); return; } if (id === 'mshop') { if (stallNear()) openMenu('market'); return; } if (id === 'dogpat') { home.patDog(); sfx('soft'); spawnFx('brush'); game.riderXp(1); toast('Hunden viftar på svansen och hoppar av glädje.'); return; } if (wildS.ride && id !== 'wride') return; if (id === 'talk2') { if (talkS.open) closeTalk(); else openTalk(); } else if (id === 'drink') drinkAct(); else if (id === 'graze') grazeAct(); else if (!petAct(id) && !wildAct(id) && !ghostAct(id) && !homeAct(id)) game.action(id); hudT = 0; }
function fullscreen() { try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => toast('Helskärm går inte att slå på här.')); } catch (e) { toast('Helskärm går inte att slå på här.'); } }
addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; }
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (e.repeat) return;
  keys[k] = true;
  if (!playing) return;
  initAudio(); resumeAudio();
  if (photo) { if (k === 'escape' || k === 'k') exitPhoto(); return; }
  if (fin.on) { if (fin.F.t > 0.5) fin.end(); return; } if (duscha.on) { duscha.key(k); return; } if (ryk.on) { ryk.key(k); return; } if (sad.on) { sad.key(k); return; }
  if (k === 'escape' && talkS.open) return closeTalk();
  if (k === 'escape') return menuOpen ? closeMenu() : openMenu();
  if (k === 'm') return menuOpen && curTab === 'map' ? closeMenu() : openMenu('map');
  if (menuOpen) return;
  const ride = game.S.mode === 'ride';
  if (ride && (k === 'w' || k === 'arrowup')) game.gaitUp();
  else if (ride && (k === 's' || k === 'arrowdown')) game.gaitDown();
  else if (k === ' ') game.chargeStart();
  else if (k === 'x') game.halt();
  else if (k === 'z') act('abort');
  else if (k === 'n') act('talk2');
  else if (k === 'j') act(canGraze() ? 'graze' : 'drink');
  else if (talkS.open && !talkS.busy && (k === '1' || k === '2' || k === '3')) { const b = talkS.el.rp.children[+k - 1]; if (b) b.click(); }
  else if (talkS.open && k === 'enter' && chatOn) { e.preventDefault(); talkS.el.fm.style.display = 'flex'; talkS.el.inp.focus(); }
  else if (k === 'e' && (wildS.ride || (wildNear() && !game.nearHorse()))) act('wride');
  else if (k === 'g' && wildNear() && wildOf(wildNear()).trust >= 100) act('wfeed');
  else if (k === 'e') act(game.nearDoor() && !(game.nearHorse() && !game.S.inside) ? 'door' : !game.nearHorse() && game.nearNpc() ? 'talk' : 'toggle');
  else if (k === 'q') wheel.tap();                                    // samma som att trycka på den runda knappen
  else if (k === 'o') (gateBtn.cur && ['gift', 'build'].includes(gateBtn.mode)) ? gateUse() : act(gateBtn.mode === 'station' && gateBtn.cur ? 'station' : !game.S.inside && (home.nearGate(...footPos()) || vgateNear()) ? 'home' : 'door');
  else if ((k === 'f' || k === 'g') && petKey(k)) act(k === 'f' ? 'npat' : 'nfeed');
  else if (k === 'g' && herdNear()) act('hfeed');
  else if ((k === 'f' || k === 'b' || k === 'g') && ghostNear() && !game.nearHorse() && !herdNear() && !game.nearShop()) act(k === 'f' ? 'gpat' : k === 'b' ? 'gbrush' : 'gfeed');
  else if (k === 'f') act(homeS.in && game.S.mode === 'foot' && !game.nearHorse() && home.dogNear(game.S.fx, game.S.fz) ? 'dogpat' : herdNear() ? 'hpat' : 'pat');
  else if (k === 'g') act(game.nearShop() ? 'shop' : feedOrCarrots());
  else if (k === 'y') act(wagonNear() ? 'wshop' : stallNear() ? 'mshop' : herdNear() ? 'hswap' : 'station');
  else if (k === 'p') act('talk');
  else if (k === 'h') act('hoof');
  else if (k === 'u') act(ride && game.S.girth ? 'girth' : 'groom');
  else if (k === 'l') act(!ride && game.nearHorse() && horse.skin ? 'saddle' : 'lykta');
  else if (k === 'i' && save.look.rug !== 'inget' && !(save.stats.tk & 2)) act('rug');
  else if (k === 'b') act('brush');
  else if (k === 'r') act('call');
  else if (k === 'v') doEmote('hej');
  else if (k === '1') social.openAt('emotes');
  else if (k === 'enter' || k === 't') { e.preventDefault(); social.openAt('chatt'); const i = $('#social input'); if (i) { i.value = ''; i.focus(); } }
  else if (k === 'c') nextCam();
  else if (k === 'k') enterPhoto();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (e.key === ' ' && playing) game.chargeRelease(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput() {
  const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), ky = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  if (menuStill() || nearOn()) { input.steer = input.mx = input.my = 0; input.run = false; return; }
  input.full = false;
  const hands = !menuOpen;   // med menyn öppen styr man inte själv, men följa efter och rida till en plats fortsätter
  input.steer = input.mx = hands ? clamp(kx + joy.x, -1, 1) : 0; input.my = hands ? clamp(ky - joy.y, -1, 1) : 0;
  // På pekskärm bestämmer spaken farten: lite är skritt, mer är trav och ända ut i kanten är galopp. Släpper man stannar hästen.
  driveAuto(); game.S.auto = !!auto;
  if (hands && touch && game.S.mode === 'ride' && !game.S.jump && !follow && !auto) {
    const mag = Math.hypot(joy.x, joy.y);
    input.full = mag > (game.S.full ? 0.9 : 0.96);
    game.S.gait = joy.id == null ? 0 : joy.y > 0.55 && Math.abs(joy.x) < 0.5 ? 0 : mag > 0.85 ? 3 : mag > 0.5 ? 2 : mag > 0.18 ? 1 : 0;
  }
  // Följ efter: hästen styr själv mot den man följer och håller samma fart. Egen styrning avbryter.
  const S = game.S, fd = follow && net ? net.peers.get(follow) : null;
  if (follow && (!fd || Math.abs(input.steer) > 0.3 || S.mode !== 'ride')) { if (fd && S.mode === 'ride') toast('Du följer ingen längre.'); follow = null; }
  else if (fd) {
    const dx = (fd.m ? fd.x : fd.fx) - S.x, dz = (fd.m ? fd.z : fd.fz) - S.z, dist = Math.hypot(dx, dz);
    input.steer = dist > 3 ? clamp(-angDiff(S.yaw, Math.atan2(dx, dz)) * 1.6, -1, 1) : 0;
    input.full = dist > 32;
    if (!S.jump) S.gait = dist > 26 ? 3 : dist > 11 ? 2 : dist > 4.5 ? 1 : 0;
  }
  if (hands && (keys.w || keys.arrowup || keys.shift)) input.full = true;
  // På dator syns det inte att man kan hålla in tangenten, så det berättas en gång, när man har galopperat en stund utan att göra det.
  if (!touch && S.mode === 'ride' && S.speed > 8.5 && !S.full && !input.full && !auto && !follow && (tipFull += 1) === 600 && pref('ponyworld.fullfart', '') !== '1') { setPref('ponyworld.fullfart', '1'); toast('Håll in W i galopp, så springer hästen ännu fortare.'); }
  if (!hands) { input.run = false; input.runK = 0; return; }
  { const jl = Math.hypot(joy.x, joy.y); input.runK = keys.shift ? 1 : clamp((jl - 0.5) / 0.4, 0, 1); input.run = input.runK > 0.5; }   // Shift springer; på mobil springer man när spaken dras långt
  if (game.S.mode === 'ride') {
    if (joy.y < -0.75 && !joy.up) { joy.up = true; game.gaitUp(); } else if (joy.y > -0.4) joy.up = false;
    if (joy.y > 0.75 && !joy.down) { joy.down = true; game.gaitDown(); } else if (joy.y < 0.4) joy.down = false;
  }
}
{
  const j = $('#joy'), knob = $('#knob');
  const move = e => {
    const r = j.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy), m = 46, k = d > m ? m / d : 1;
    joy.x = (dx * k) / m; joy.y = (dy * k) / m; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  };
  const end = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  j.addEventListener('pointerdown', e => { joy.id = e.pointerId; j.setPointerCapture(e.pointerId); initAudio(); resumeAudio(); move(e); e.preventDefault(); });
  j.addEventListener('pointermove', e => { if (e.pointerId === joy.id) move(e); });
  j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  const gj = $('#gJump'), rel = e => { if (game) game.chargeRelease(); e.preventDefault(); };
  gj.addEventListener('pointerdown', e => { initAudio(); resumeAudio(); gj.setPointerCapture(e.pointerId); game && game.chargeStart(); e.preventDefault(); });
  gj.addEventListener('pointerup', rel); gj.addEventListener('pointercancel', rel);
  gj.addEventListener('contextmenu', e => e.preventDefault());
  // Till fots på dator: ett klick i bilden låter musen styra kameran direkt, utan att man håller in knappen. Esc släpper musen.
  // Musen låses inte längre till spelet: pekaren ska alltid synas, även i helskärm. Man drar med musen för att se sig omkring.
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas && !cam.lockTip) { cam.lockTip = true; toast('Musen styr kameran. Tryck Esc för att släppa musen.'); } });
  document.addEventListener('mousemove', e => { if (document.pointerLockElement !== canvas) return; cam.yaw -= e.movementX * 0.0026; cam.pitch = clamp(cam.pitch + e.movementY * 0.0022, menuOpen || game.S.inside ? LOW : UPP, 1.1); cam.idle = 0; });
  canvas.addEventListener('pointerdown', e => { if (!playing) return; cam.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); initAudio(); resumeAudio(); });
  canvas.addEventListener('pointermove', e => {
    const d = cam.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (photo) { photo.yaw += dx * 0.006; photo.pitch = clamp(photo.pitch + dy * 0.004, -0.12, 1.25); return; }
    if (inStudio() || designOn()) { studio.yaw -= dx * 0.009; studio.pitch = clamp(studio.pitch + dy * 0.004, -0.06, 0.7); return; }
    if (birdOn()) { birdS.yaw -= dx * 0.006; birdS.pitch = clamp(birdS.pitch + dy * 0.004, 0.32, 1.25); return; }
    if (menuOpen) cam.free = true;   // har man själv vridit vyn i menyn får den stå kvar där
    if (game.S.mode === 'ride') cam.off += dx * 0.006; else cam.yaw += dx * 0.006;
    cam.pitch = clamp(cam.pitch + dy * 0.004, menuOpen || game.S.inside ? LOW : UPP, 1.1); cam.idle = 0;
  });
  const up = e => { if (cam.drag && cam.drag.id === e.pointerId) cam.drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (birdOn()) { birdS.dist = clamp(birdS.dist * (e.deltaY > 0 ? 1.1 : 0.9), 30, 120); e.preventDefault(); return; } if (photo) photo.dist = clamp(photo.dist * (e.deltaY > 0 ? 1.1 : 0.9), 2, 30); cam.zoom = clamp(cam.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.6, 1.9); e.preventDefault(); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

// Längst ner går kameran nära marken (LOW). Drar man vidare uppåt stannar den kvar där och vinklas i stället upp mot himlen, till UPP.
const LOW = -0.05, UPP = -1.2; let upS = 0;
const CAMS = ['Vy: långt', 'Vy: nära', 'Vy: ryttarens ögon'];
function nextCam() {
  cam.mode = (cam.mode + 1) % 3; setPref('ponyworld.cam', String(cam.mode));
  // Byte av vy ställer också tillbaka kameran rakt bakom ryttaren.
  cam.off = 0; cam.pitch = 0.24; cam.zoom = 1; cam.idle = 9; if (game && game.S.mode === 'foot') cam.yaw = game.S.fyaw;
  cam.pos.set(0, 0, 0); toast(CAMS[cam.mode]);
}
// Hästikonen uppe till vänster: tryck för att se hur hästen mår. En röd prick visar att något behöver ses till.
// Ett uppdrag: tryck på det för att läsa en kort ledtråd. Strecket visar hur långt man har kommit.
function questCard(title, k, have, need, done, right, unit, small) {
  const r = el('div', 'q' + (right.querySelector && right.querySelector('button') ? ' get' : '') + (small ? ' s' : '') + (done ? ' done' : '')), l = el('div', 'l'), m = el('div', 'm'), t = el('div', 't'), num = have % 1 ? (Math.floor(have * 10) / 10).toFixed(1).replace('.', ',') : Math.floor(have);
  t.append(el('span', '', title), el('span', '', `${num} ${tr('av')} ${need}${unit ? ' ' + unit : ''}`)); m.append(t, xpBar(Math.min(have, need) / need)); if (done) right.replaceChildren(icon('check'));
  l.append(m, right); r.append(l, el('div', 'tip', tipFor(k))); r.addEventListener('click', e => { if (e.target.closest('button')) return; r.classList.toggle('open'); }); return r;
}
// Nya hästskor flyger in i ryttarikonen uppe i hörnet, så att man ser var de hamnar och var man hittar dem sedan.
let shoesSeen = null;
function flyShoes(n) {
  const to = $(menuOpen ? '#mPurse' : '#lvl').getBoundingClientRect(), tx = to.left + to.width / 2 - 14, ty = to.top + to.height / 2 - 14, k = Math.min(7, Math.max(1, Math.round(Math.sqrt(n))));
  for (let i = 0; i < k; i++) { const f = el('div', 'flyshoe'); f.append(ic('shoe')); const x0 = innerWidth * (0.42 + Math.random() * 0.16), y0 = innerHeight * (0.5 + Math.random() * 0.14); f.style.left = x0 + 'px'; f.style.top = y0 + 'px'; document.body.append(f);
    setTimeout(() => { f.style.transform = `translate(${tx - x0}px, ${ty - y0}px) scale(.55) rotate(${200 + i * 40}deg)`; f.style.opacity = '.85'; }, 60 + i * 90); setTimeout(() => f.remove(), 900 + i * 90); }
  setTimeout(() => { const l = $('#lvl'), p = el('i', 'plus', '+' + n); l.append(p); l.classList.add('hit'); setTimeout(() => l.classList.remove('hit'), 500); setTimeout(() => p.remove(), 1500); }, 760 + k * 90);
}
function lvlCard(show) {
  const c = $('#lvlCard'); if (!show) { c.classList.add('hide'); return; }
  const rl = riderLevel(save.rxp || 0), lo = riderNext(rl - 1), hi = riderNext(rl), lr = el('div', 'lvlrow'), purse = el('div', 'purse'), part = (i, n) => { const s = el('span'); s.append(i, document.createTextNode(String(n))); return s; };
  lr.append(el('b', '', `${tr('Ryttarnivå')} ${rl}`), el('span', '', `${Math.floor((save.rxp || 0) - lo)} / ${hi - lo} XP`)); purse.append(part(ic('shoe'), save.shoes), part(icon('carrot'), save.carrots), part(icon('key'), save.keys || 0), button('Butik', () => openMenu('shop'), 'sm mini'));
  const n = achReady(save), all = button(n ? `${n} ${tr('uppdrag att hämta')}` : 'Alla uppdrag', () => openMenu('quests'), n ? 'sm' : 'sm alt'), h = el('h3', '', 'Dagens uppdrag'), xb = xpBar(((save.rxp || 0) - lo) / (hi - lo)); h.style.margin = '1.6rem 0 .4rem';
  c.replaceChildren(purse, lr, xb, h, ...dayCards(true), all); c.classList.remove('hide'); $('#stats').classList.add('hide');
  if (save.daily && !save.daily.seen) { save.daily.seen = true; cb.saveSoon(); } hudT = 0;
}
$('#lvl').addEventListener('click', e => { e.stopPropagation(); if (playing) lvlCard($('#lvlCard').classList.contains('hide')); });
document.addEventListener('pointerdown', e => { if (!$('#lvlCard').classList.contains('hide') && !e.target.closest('#lvlCard, #lvl')) lvlCard(false); });
{ const tips = { bEnergy: 'Energi: ge hästen en morot eller hö, låt den dricka eller äta högt gräs, eller skritta en stund.', bMood: 'Humör: klappa hästen, prata med den och sköt om den.', bClean: 'Renhet: sitt av och borsta hästen, eller duscha den i stallet.' };
  for (const id in tips) $('#' + id).closest('.bar').addEventListener('click', () => toast(tips[id]));
  for (const k of ['hopp', 'fart', 'kond', 'smid']) $('#sk_' + k).addEventListener('click', () => toast({ hopp: 'Hoppning: hoppa över hinder, så hoppar hästen högre med tiden.', fart: 'Snabbhet: galoppera långa sträckor.', kond: 'Kondition: rid länge i trav och galopp.', smid: 'Smidighet: sväng mycket i fart, till exempel på hinderbanan.' }[k])); }
for (const [id, n] of [['btnHome', 'home'], ['btnMap', 'map'], ['btnMenu', 'menu'], ['mGear', 'gear'], ['menuClose', 'x']]) $('#' + id).append(icon(n));
$('#gJump .mi').append(icon('jump'));
{ const sb = $('#statsBtn'), box = $('#stats'), set = on => { box.classList.toggle('hide', !on); sb.setAttribute('aria-expanded', on ? 'true' : 'false'); };
  sb.addEventListener('click', e => { e.stopPropagation(); set(box.classList.contains('hide')); });
  canvas.addEventListener('pointerdown', () => set(false)); }

// ---------- Skärmens paneler ----------
let hudT = 0, actSig = '', tutT = 0;
const HINTS = touch
  ? ['Dra spaken lite för skritt, mer för trav och ända ut för galopp. Släpp för att stanna.', 'Dra spaken ända ut i kanten för galopp.', 'Håll in Hoppa i trav eller galopp och släpp när ringen är halvfull. Då hoppar hästen högst.', 'Stanna och tryck Sitt av. Sedan kan du klappa, mata och borsta din häst.', 'Hästskor dyker upp överallt i världen. Färgen visar värdet. Samla dem och byt mot en Pony Box.']
  : ['Tryck W för att börja skritta. Styr med A och D.', 'Tryck W igen för trav, och en gång till för galopp. S saktar ner.', 'Håll in mellanslag i trav eller galopp och släpp när ringen är halvfull. Då hoppar hästen högst.', 'Stanna och tryck E för att sitta av. Sedan kan du klappa, mata och borsta din häst.', 'Hästskor dyker upp överallt i världen. Färgen visar värdet. Samla dem och byt mot en Pony Box.'];
let gardT = 0, gardTurn = false, tutShow = false, tutOf = -1, tutHold = 0;
// Tipsen om hur man styr väntar. Först när spelaren inte har kommit på något själv på en stund visas tipset om just det, en kort stund.
function tutTip() { if (save.tut !== tutOf) { tutOf = save.tut; tutHold = 0; } if (save.tut > 4) return ''; if (!menuOpen && !game.S.inside && !nearOn() && !talkS.open) tutHold += 0.12; if (tutHold > 64) tutHold = -60; tutShow = tutHold > (save.tut ? 45 : 12); return tutShow ? HINTS[save.tut] : ''; }
const GARDTIPS = [touch ? 'Det här är din egen gård. Dra spaken för att rida fram till presenten vid stallet.' : 'Det här är din egen gård. Tryck W för att rida fram till presenten vid stallet. Styr med A och D.',
  'Där borta går du ut och upptäcker världen.'];
const wheel = buildWheel($('#actions'), id => act(id), tr);
// Knappen bredvid "Välj": alltid samma plats. Sitt av när man rider, Sitt upp när hästen står bredvid, annars Ropa.
const mountBtn = (() => { const b = el('button'); b.id = 'btnMount'; const i = el('span', 'mi'), l = el('span', 'ml'), k = el('kbd'); b.append(i, k, l); $('#dock').append(b); b.addEventListener('click', () => { if (b.dataset.act) act(b.dataset.act); }); return { b, i, l, k, cur: '' }; })();
// Lyktans knapp sitter ovanför Sitt av och syns bara när det är mörkt, eller så länge lyktan är framme.
const lyktBtn = (() => { const b = el('button', 'hide'); b.id = 'btnLykta'; const i = el('span', 'mi'), l = el('span', 'ml'), k = el('kbd', '', 'L'); i.append(icon('lykta')); b.append(i, k, l); $('#dock').append(b); b.addEventListener('click', () => act('lykta')); return { b, l, k, cur: '' }; })();
function updateLyktBtn() { const S = game.S, show = playing && !menuOpen && !S.inside && !wildS.ride && !!save.lykta && !layoutS.on && (lyktaPa || lyktMork() > 0.3), near = S.mode !== 'ride' && game.nearHorse() && horse.skin, key = show ? (lyktaPa ? 'a' : 'b') + (near ? 1 : 0) + getLang() : ''; if (key === lyktBtn.cur) return; lyktBtn.cur = key;
  lyktBtn.b.classList.toggle('hide', !show); lyktBtn.b.classList.toggle('on', lyktaPa); const t = tr(lyktaPa && !touch ? 'Lägg undan' : 'Lykta'); lyktBtn.l.textContent = t; lyktBtn.b.setAttribute('aria-label', tr(lyktaPa ? 'Lägg undan lyktan' : 'Ta fram lyktan')); lyktBtn.b.setAttribute('aria-pressed', lyktaPa ? 'true' : 'false'); lyktBtn.k.style.display = near ? 'none' : ''; }
// Vid grinden till den egna stallgården kommer en stor knapp fram: Gå in, eller Lämna gården när man är på väg ut.
// Stall man inte äger än ska i stället visa Köp med priset, så att det syns att man inte kommer in förrän man har köpt det.
function gateUse() { const m = gateBtn.mode; if (m === 'gift') { openBoxFlow(true); return; } if (m === 'build') { const ny = !save.home.own.length && save.home.slots < 2; openMenu('home'); if (ny) { homeTab = 'farg'; freshTab = true; renderPanel(); } return; } act(m === 'station' ? 'station' : 'home'); }
const gateBtn = (() => { const b = el('button'); b.id = 'btnGate'; b.className = 'hide'; const i = el('span', 'gi'), l = el('span'), k = el('kbd', '', 'O'); i.append(icon('home')); b.append(i, l, k); $('#hud').append(b); b.addEventListener('click', gateUse); return { b, l, cur: '', mode: 'home' }; })();
function updateGate() { const S = game.S, ok = playing && !menuOpen && !layoutS.on && !wildS.ride && !S.inside, near = ok && home.nearGate(...footPos()), g = ok && !homeS.in && !near ? vgateNear() : null, st = g && stableOf(g.id);
  // Vid ett hus i byn står det på en stor knapp vad huset gör och vad det kostar. Medan hästen går dit visar samma knapp hur långt den har kvar.
  const stn = ok && !near && !g ? game.nearStation() : null, vs = stn && stn.vil ? stn : null, going = ok && S.mode === 'foot' && S.hmove && !homeS.in, cost = vs ? game.vcost(vs) : 0;
  const what = { tack: 'välj sadel och utrustning', farrier: 'verka och se över hovarna', vet: 'hälsokontroll', hay: 'ge hästen hö', wash: 'duscha hästen' };
  const mine = ok && !near && homeS.in && !homeS.visit && !boxBusy, gift = mine && home.nearGift(...footPos()), build = mine && !gift && save.gard === 3 && S.mode === 'ride' && home.nearStall(...footPos()) && home.facesStall(S.x, S.z, S.yaw);
  const t = gift ? tr('Öppna din första Pony Box') : build ? tr('Bygg på ditt stall') : near ? tr(homeS.in ? 'Lämna gården' : 'Gå in i ditt stall') : g ? (ownsStable(g.id) ? `${tr('Gå in i ditt stall i')} ${g.name}` : buyAsk.id === g.id && Date.now() - buyAsk.t < 6000 ? `${tr('Tryck igen för att köpa')} · ${st.cost}` : `${tr('Köp stallet')} · ${st.cost} ${tr('hästskor')}`)
    : going ? `${save.horseName} ${tr('är på väg')} · ${Math.max(1, Math.round(Math.hypot(S.hmove.x - S.x, S.hmove.z - S.z)))} m` : vs && !S.react ? `${tr(vs.name)}: ${tr(what[vs.id])}${cost ? ` · ${cost} ${tr('hästskor')}` : ''}` : '';
  if (t === gateBtn.cur) return; gateBtn.cur = t; gateBtn.mode = gift ? 'gift' : build ? 'build' : vs || going ? 'station' : 'home'; gateBtn.b.classList.toggle('hide', !t); gateBtn.b.classList.toggle('buy', (!!g && !ownsStable(g.id)) || (!!vs && !going)); gateBtn.b.classList.toggle('dim', (!!g && !ownsStable(g.id) && save.shoes < st.cost) || !!going || (!!vs && save.shoes < cost)); if (t) gateBtn.l.textContent = t; }
function updateMount() { const S = game.S, mb = mountBtn; let a = null;
  if (!wildS.ride) { if (S.mode === 'ride') a = ['toggle', 'Sitt av', 'dismount', 'E', S.speed > 0.4]; else if (!S.inside) a = game.nearHorse() && !S.hmove ? ['toggle', 'Sitt upp', 'saddle', 'E', false] : ['call', 'Ropa', 'call', 'R', false]; }
  const key = a ? a.join() : ''; if (key === mb.cur) return; mb.cur = key; mb.b.style.display = a ? '' : 'none'; if (!a) return;
  mb.b.dataset.act = a[0]; mb.i.replaceChildren(icon(a[2])); mb.l.textContent = tr(a[1]); mb.k.textContent = a[3]; mb.b.classList.toggle('dim', a[4]); mb.b.setAttribute('aria-label', tr(a[1])); }
function actionList() {
  const S = game.S;
  if (wildS.ride) return [{ id: 'wride', label: 'Hoppa av vildhästen', key: 'E' }];
  const gate = [...(wagonNear() ? [{ id: 'wshop', label: 'Köp 5 morötter av kusken · 1 hästsko', key: 'Y', dim: save.shoes < 1 }] : []), ...(stallNear() ? [{ id: 'mshop', label: 'Se vad marknaden säljer', key: 'Y' }] : [])];   // grinden till stallgården har en egen, tydlig knapp mitt på skärmen
  if (S.mode === 'ride') return [...gate, ...(S.girth ? [{ id: 'girth', label: 'Spänn gjorden', key: 'U' }] : []), ...(S.course.active || S.lap.active || S.tk.id ? [{ id: 'abort', label: S.course.active || S.tk.id ? 'Avbryt banan' : 'Avbryt varvet', key: 'Z' }] : []), ...(canDrink() ? [{ id: 'drink', label: 'Låt hästen dricka', key: 'J' }] : canGraze() ? [{ id: 'graze', label: 'Låt hästen äta gräs', key: 'J' }] : []), { id: 'talk2', label: talkS.open ? 'Sluta prata' : `Prata med ${save.horseName}`, key: 'N' }];
  const out = [...gate], door = game.nearDoor(), hq = herdNear();
  if (hq) out.push({ id: 'hswap', label: hq.fol ? (save.folMed === (save.herd[hq.idx] || {}).id ? 'Låt det stanna hemma' : 'Ta med på ridturen') : `Rid ${hq.name} i stället`, key: 'Y' }, { id: 'hpat', label: `Klappa ${hq.name}`, key: 'F' }, { id: 'hfeed', label: `Ge ${hq.name} en morot`, key: 'G', dim: save.carrots < 1 });
  if (door) out.push({ id: 'door', label: S.inside ? 'Gå ut' : `Öppna dörren till ${door.name.toLowerCase()}`, key: 'O' });
  if (S.inside) return out;
  { const gq = ghostNear(); if (gq && !game.nearHorse() && !herdNear()) { const hn = gq.d.hn || tr('hästen'); out.push({ id: 'gpat', label: `Klappa ${hn}`, key: 'F' }, { id: 'gbrush', label: `Borsta ${hn}`, key: 'B' }, { id: 'gfeed', label: `Ge ${hn} en morot`, key: 'G', dim: save.carrots < 1 }); } }
  { const pq = petNear(); if (pq) { const n = tr(pq.name); out.push({ id: 'npat', label: `Klappa ${n}`, key: pq.first ? 'F' : '' }); if (!pq.o.wild) out.push({ id: 'nfeed', label: `Ge ${n} en morot`, key: pq.first ? 'G' : '', dim: save.carrots < 1 }); } }
  { const wq = wildNear(); if (wq && !game.nearHorse()) { const w = wildOf(wq); out.push({ id: 'wride', label: w.trust >= 100 ? 'Sitt upp på vildhästen' : `Försök rida vildhästen · ${tr('Vana')} ${Math.round(w.trust)} %`, key: 'E' }); if (w.trust >= 100) out.push({ id: 'wfeed', label: `Ge en morot · ${w.car} av 4`, key: 'G', dim: save.carrots < 1 }); } }
  if (homeS.in && !game.nearHorse() && home.dogNear(S.fx, S.fz)) out.push({ id: 'dogpat', label: 'Klappa hunden', key: 'F' });
  const npc = game.nearNpc(), stn = game.nearStation(), near = game.nearHorse();
  if (stn && stn.id === 'tack' && (save.stats.td || 0) > 0.2) out.push({ id: 'wipe', label: 'Torka av sadel och träns', key: '' });
  if (npc) out.push({ id: 'talk', label: `Prata med ${npc.name.toLowerCase()}`, key: 'P' });
  if (game.nearShop()) out.push({ id: 'shop', label: 'Köp 5 morötter · 1 hästsko', key: 'G', dim: save.shoes < 1 });
  // I byarna står det på knappen vad huset gör och vad det kostar. Är hästen på väg dit syns det i stället, med hur långt den har kvar.
  if (S.hmove && S.mode === 'foot') out.push({ id: 'wait', key: '', dim: true, label: `${save.horseName} ${tr('är på väg')} · ${Math.max(1, Math.round(Math.hypot(S.hmove.x - S.x, S.hmove.z - S.z)))} m` });
  else if (stn && stn.vil) out.push({ id: 'station', key: 'Y', dim: save.shoes < game.vcost(stn), label: `${tr(stn.name)}: ${tr({ tack: 'välj sadel och utrustning', farrier: 'verka och se över hovarna', vet: 'hälsokontroll', hay: 'ge hästen hö', wash: 'duscha hästen' }[stn.id])}${game.vcost(stn) ? ` · ${game.vcost(stn)} ${tr('hästskor')}` : ''}` });
  else if (stn) out.push({ id: 'station', key: 'Y', label: { groom: 'Ställ hästen på putsplatsen', wash: 'Duscha hästen', hay: 'Ge hästen hö', tack: 'Byt utrustning', style: 'Ändra hästens utseende', farrier: 'Låt hovslagaren se över hovarna', vet: 'Hälsokontroll hos veterinären' }[stn.id] });
  if (near && !S.hmove) { out.push({ id: 'talk2', label: talkS.open ? 'Sluta prata' : `Prata med ${save.horseName}`, key: 'N' }); if (canDrink()) out.push({ id: 'drink', label: 'Låt hästen dricka', key: 'J' }); else if (canGraze()) out.push({ id: 'graze', label: 'Låt hästen äta gräs', key: 'J' }); }
  if (near && !S.hmove) {
    out.push({ id: 'pat', label: 'Klappa', key: 'F' }, { id: 'feed', label: `Mata (${save.carrots})`, key: 'G', dim: save.carrots < 1 }, ...(horse.skin ? [{ id: 'groom', label: 'Rykta', key: 'B' }, { id: 'saddle', label: save.stats.tk & 2 ? 'Sadla av' : 'Sadla på', key: 'L' }] : [{ id: 'brush', label: 'Borsta', key: 'B' }]), ...(horse.skin && save.look.rug !== 'inget' && !(save.stats.tk & 2) ? [{ id: 'rug', label: save.stats.tk & 8 ? 'Ta av täcke' : 'Lägg på täcke', key: 'I' }] : []));
    if (!horse.skin && atStable(S.x, S.z)) out.push({ id: 'hoof', label: 'Kratsa hovarna', key: 'H' });
  }
  if (game.nearFeed()) out.push({ id: 'carrots', label: 'Hämta morötter', key: near && save.carrots > 0 ? '' : 'G' });
  return out;
}
function updateHud(dt) {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on'); }
  if (popT > 0) { popT -= dt; if (popT <= 0) $('#pop').classList.remove('on'); }
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.12;
  const S = game.S, st = save.stats, lvl = bondLevel(save.bondXp);
  for (const [k] of SKILLS) { const xp = save.skills[k], e = $('#sk_' + k); const tk = Math.floor(xp * 4) + ':' + ((save.tal && save.tal[k]) || 3) + save.horseName; if (e && e.dataset.x !== tk) { e.dataset.x = tk; const l = skillLevel(xp); e.querySelector('em').textContent = l >= SKILL_MAX ? 'max' : String(l); let st = e.querySelector('s'); if (!st) { st = document.createElement('s'); e.querySelector('span').after(st); } st.textContent = stars((save.tal && save.tal[k]) || 3); e.querySelector('b').style.width = Math.round(skillPart(xp) * 100) + '%'; } }
  { // Hästskorna i hörnet, med ett streck under som fylls tills nästa ryttarnivå är nådd.
    const rl = riderLevel(save.rxp || 0), lo = riderNext(rl - 1), part = clamp(((save.rxp || 0) - lo) / (riderNext(rl) - lo), 0, 1), b = $('#lvl'), key = rl + ':' + Math.round(part * 100);
    if (b.dataset.k !== key) { b.dataset.k = key; b.querySelector('.lx b').style.width = Math.round(part * 100) + '%'; b.title = `${tr('Din ryttarnivå')}: ${rl} · ${Math.round(part * 100)} %`; } }
  { // Porträttet: ringen är energin, och raden under namnet säger hur hästen mår just nu.
    const low = st.energy < 35 ? 'Trött och hungrig' : st.clean < 45 ? 'Vill bli borstad' : st.mood < 40 ? 'Vill ha sällskap' : st.mood > 75 ? 'Pigg och glad' : 'Mår bra', r = $('#statsBtn .ring'); r.classList.toggle('svag', st.energy < 35); r.querySelector('.fg').setAttribute('stroke-dashoffset', (144.5 * (1 - st.energy / 100)).toFixed(1)); const f = $('#horseFeel'); if (f.textContent !== tr(low)) f.textContent = tr(low);
    const lk = FACE_H.map(k => save.look[k]).join(); if (r.dataset.k !== lk) { r.dataset.k = lk; const n = face(save.look); n.id = 'myFace'; $('#myFace').replaceWith(n); } updateFaces(); }
  $('#statsDot').classList.toggle('on', st.energy < 35 || st.clean < 45 || st.mood < 40);
  $('#bEnergy').style.width = st.energy + '%'; $('#bMood').style.width = st.mood + '%'; $('#bClean').style.width = st.clean + '%';
  $('#nShoes').textContent = save.shoes; if (menuOpen) $('#mPurse span').textContent = save.shoes;
  if (shoesSeen !== null && save.shoes > shoesSeen && playing) flyShoes(save.shoes - shoesSeen); shoesSeen = save.shoes;
  { // Dagens uppdrag: klara uppdrag betalas ut direkt, och rutan visar alltid nästa sak att sikta på.
    { const sn = startDay(save); if (sn > 0) { const pay = streakPay(sn); save.shoes += pay; cb.saveSoon(); setTimeout(() => { toast(sn > 1 ? `${tr('Dag')} ${sn} ${tr('i rad')}! +${pay} ${tr('hästskor')}` : `${tr('Dagens gåva')}: +${pay} ${tr('hästskor')}`); sfx('good'); }, 5000); } }
    for (const q of claimQuests(save)) { save.shoes += q.pay; game.riderXp(15); sfx('boxpop'); confetti(); toast(`${tr('Uppdrag klart')}: ${tr(q.t)}! +${q.pay} ${tr('hästskor')}`); cb.saveSoon(); }
    if (save.daily && !save.daily.key && questList(save).length && questList(save).every(q => q.got)) { save.daily.key = true; save.keys = (save.keys || 0) + 1; sfx('boxbig'); toast('Alla dagens uppdrag klara! Du får en boxnyckel.', 6000); cb.saveSoon(); }
    // Nivåbrickan lyser när det finns nya uppdrag för dagen som man inte har tittat på, eller en belöning att hämta.
    $('#btnMenu').classList.toggle('shine', !!(save.daily && !save.daily.seen) || achReady(save) > 0); if (menuOpen) lvlCard(false); }
  $('#bond').textContent = tr(`Band nivå ${lvl} · ${Math.floor(save.bondXp)}/${bondNext(lvl)}`);
  $('#pts').textContent = tr(`Hoppoäng ${save.points}`) + (S.streak > 1 ? ' · ' + tr(`${S.streak} i rad`) : '');
  $('#dock').classList.toggle('ride', S.mode === 'ride');
  const c = S.course, l = S.lap, tm = $('#timer');
  tm.classList.toggle('hide', !(c.active || l.active || S.tk.id));
  if (c.active) { $('#timerT').textContent = fmtTime(c.t); $('#timerL').textContent = tr(`Hinder ${c.next} av 6`) + (c.faults ? ' · ' + tr(`${c.faults} rivn.`) : ''); }
  else if (S.tk.id) { const k = S.tk; $('#timerT').textContent = fmtTime(k.t); $('#timerL').textContent = (k.id === 'strand' ? tr('Strandgaloppen') : k.next > SKOG.jumps.length ? tr('Rid i mål') : tr(`Stock ${k.next} av 8`)) + (k.faults ? ' · ' + tr(`${k.faults} rivn.`) : ''); }
  else if (l.active) { $('#timerT').textContent = fmtTime(l.t); $('#timerL').textContent = tr('Varvtid'); }
  world.markers.forEach((m, i) => { if (m) m.visible = c.active && i === c.next; });
  const list = actionList();
  // Det hästen behöver mest just nu lyser, så att man ser vad man ska göra.
  { const st = save.stats; for (const a of list) a.need = (a.id === (horse.skin ? 'groom' : 'brush') && st.clean < 45) || a.id === 'girth' || (a.id === 'feed' && st.energy < 35 && save.carrots > 0) || (a.id === 'pat' && st.mood < 40) || ((a.id === 'drink' || a.id === 'graze') && st.energy < 35); }
  wheel.set(list); $('#actions').classList.toggle('hide', !list.length); updateMount(); updateLyktBtn(); updateGate(); $('#btnHome').classList.toggle('hide', atOwnHome()); updateCalm(list);
  // Kom igång-tips
  if (save.tut === 0 && S.speed > 1) save.tut = 1;
  else if (save.tut === 1 && S.speed > 6.5) save.tut = 2;
  else if (save.tut === 2 && S.jump && !S.jump.edge) save.tut = 3;
  else if (save.tut === 4 && tutShow) { tutT += 0.12; if (tutT > 14) { save.tut = 5; cb.saveSoon(); } }
  // En ny spelare börjar hemma: öppna presenten, och sedan vänder hästen sig mot grinden. Efter det är det tyst, så att spelaren får upptäcka själv.
  if (save.gard < 3) { const g0 = save.gard; if (!homeS.in) save.gard = 3; else if (!homeS.visit) { if (save.gard === 0 && !save.gava && !boxBusy && !$('#boxOv') && !menuOpen) { save.gard = 1; gardT = 0; gardTurn = S.mode === 'ride'; for (const f of boxFx) f.t = Math.max(f.t, 9); } else if (save.gard === 1 && !menuOpen && (gardT += 0.12) > 14) save.gard = 3; home.gateLight(save.gard === 1); } if (save.gard === 3) home.gateLight(false); if (save.gard !== g0) cb.saveSoon(); }
  const h = $('#hint'), tip = save.gard < 3 ? GARDTIPS[save.gard ? 1 : 0] : tutTip();
  h.classList.toggle('hide', !tip || menuOpen || !!gateBtn.cur || boxBusy || !!$('#boxOv'));   // den stora knappen har samma plats som tipset
  if (tip && h.textContent !== tr(tip)) h.textContent = tr(tip);
}
// ---------- Lugn skärm ----------
// När man bara rider ska skärmen vara nästan tom. Allt annat tonar fram när det händer något och försvinner sedan igen.
// På mobilen är knapparna nere till höger alltid framme, för där finns inga tangenter.
const calm = { t: {}, now: 0, on: new Map(), place: null, quest: null, shoes: null, need: '', tide: '', mount: '', lamp: '', still: true, jumping: false, wheel: false, lart: null };
// Hur många gånger man har hoppat, suttit av och öppnat valen. Tangenterna visas tills man kan dem.
const LART = { jump: 3, mount: 2, wheel: 2 }, kan = k => calm.lart[k] >= LART[k];
function larde(k) { if (!calm.lart || kan(k)) return; calm.lart[k]++; setPref('ponyworld.lart', JSON.stringify(calm.lart)); }
function calmShow(sel, on) { if (calm.on.get(sel) === on) return; calm.on.set(sel, on); const e = $(sel); e.classList.toggle('av', !on); if (on) e.classList.remove('borta'); else setTimeout(() => { if (calm.on.get(sel) === false) e.classList.add('borta'); }, 400); }
// Finns det ett hinder framför hästen som man hinner fram till om ett par sekunder?
function fenceAhead(S) { const far = Math.min(34, 9 + S.speed * 2.4), sn = Math.sin(S.yaw), cs = Math.cos(S.yaw);
  for (const j of JUMPS) { const ax = j.x - S.x, az = j.z - S.z; if (Math.abs(ax) > far || Math.abs(az) > far) continue; const f = ax * sn + az * cs; if (f > 0.5 && f < far && Math.abs(ax * cs - az * sn) < j.hw + 1.5) return true; } return false; }
function updateCalm(list) {
  const S = game.S, c = calm, T = c.t, ride = S.mode === 'ride', st = save.stats, now = (c.now += 0.12), hold = (k, s) => { T[k] = now + s; }, live = k => T[k] > now;
  if (!c.lart) { try { c.lart = JSON.parse(localStorage.getItem('ponyworld.lart')); } catch (e) { c.lart = null; } if (!c.lart) c.lart = save.tut > 4 ? { ...LART } : { jump: 0, mount: 0, wheel: 0 }; hold('still', 6); }
  // Platsen: bara när man kommer dit. Första gången visas den stora titeln i stället.
  const place = S.inside ? '' : areaNow; if (place !== c.place) { c.place = place; if (place && areaT <= 0) { $('#goalA').textContent = tr(place); hold('place', 4); } else T.place = 0; }
  // Uppdraget: när det börjar och när man kommer framåt. Sträckan räknas i meter, så den visas bara vid varje fjärdedel.
  const q = questList(save).find(x => !x.done), qk = q ? q.id + Math.floor(q.unit ? q.have / q.need * 4 : q.have) : ''; if (qk !== c.quest) { c.quest = qk; if (q) { $('#goalQ').textContent = `${tr(q.t)}, ${Math.floor(q.have)} ${tr('av')} ${q.need}`; hold('quest', 5); } else T.quest = 0; }
  calmShow('#goalA', live('place')); calmShow('#goalQ', live('quest'));
  // Hästskorna: när man tjänar eller handlar, och medan rutan under dem är öppen.
  if (save.shoes !== c.shoes) { if (c.shoes !== null) hold('shoes', 4.5); c.shoes = save.shoes; } calmShow('#lvl', live('shoes') || !$('#lvlCard').classList.contains('hide'));
  // Hästens namn: när den behöver något, och medan man tittar på hur den mår. Pricken på bilden sitter kvar så länge behovet finns.
  const need = st.energy < 35 ? 'e' : st.clean < 45 ? 'c' : st.mood < 40 ? 'm' : ''; if (need !== c.need) { c.need = need; if (need) hold('need', 7); else T.need = 0; } calmShow('#statsBtn .who', live('need') || !$('#stats').classList.contains('hide'));
  // Tidvattnet: när man kommer till havet och när det vänder.
  const tide = tideTxt.replace(/\d+/g, ''); if (tide !== c.tide) { c.tide = tide; if (tide) hold('tide', 7); } calmShow('#tide', live('tide'));
  // Knapparna nere till höger.
  if (S.jump && !S.jump.edge && !c.jumping) larde('jump'); c.jumping = !!S.jump; if (wheel.open && !c.wheel) larde('wheel'); c.wheel = wheel.open;
  const still = S.speed < 0.15; if (still && !c.still) hold('still', 4); c.still = still || (c.still && S.speed < 0.6);
  if (mountBtn.cur.split(',')[1] !== c.mount) { if (c.mount === 'Sitt av' || c.mount === 'Sitt upp') { if (!S.called) larde('mount'); } c.mount = mountBtn.cur.split(',')[1]; hold('mount', 4); }
  if (lyktBtn.cur !== c.lamp) { c.lamp = lyktBtn.cur; hold('lamp', 5); }
  const more = list.length > 0 && (!ride || list.some(a => a.id !== 'talk2' || a.need));
  calmShow('#gJump', touch || (ride && (!kan('jump') || S.charge >= 0 || (S.speed > 3 && !S.jump && fenceAhead(S)))));
  calmShow('#btnMount', touch || !kan('mount') || live('still') || live('mount') || c.mount === 'Sitt upp');
  calmShow('#btnLykta', touch || live('lamp')); calmShow('#actions', touch || more || wheel.open || !kan('wheel') || live('still'));
}
// ---------- Menyn ----------
// Hela skärmen används. Överst ligger avdelningarna som text, och bakom syns världen, hästen eller gården.
const TABROW = [['style', 'Häst och ryttare'], ['shop', 'Butik'], ['home', 'Stall'], ['map', 'Karta'], ['quests', 'Uppdrag'], ['friends', 'Vänner']];
let curTab = 'hub', pendingBuy = null, setTab = 'snd', homeTab = '', allGoals = false, openFriend = '', freshTab = true;
// side är om man tittar på hästen eller ryttaren i Häst och ryttare. page är vilken hylla som är öppen i butiken.
const shop = { page: 'front', side: 'horse' }, GROUPS = { horse: { t: 'Hästens utseende', keys: TABS.horse, side: 'horse' }, tack: { t: 'Utrustning', keys: TABS.tack, side: 'horse' }, rider: { t: 'Ryttarkläder', keys: TABS.rider.filter(k => k !== 'body' && k !== 'skin'), side: 'rider' } };
const catSel = { horse: 'coat', rider: 'helmet' };
let friendWorlds = {}, friendAsk = 0;
const owned = (key, it) => !it.cost || save.owned.includes(key + ':' + it.id) || save.look[key] === it.id;
const add = (e, ...c) => { e.append(...c.filter(x => x !== null && x !== undefined && x !== false)); return e; };
const box = (cls, ...c) => add(el('div', cls), ...c);
function button(label, fn, cls = 'sm', icn) { const b = el('button', cls); b.type = 'button'; if (icn) b.append(icon(icn)); if (label) b.append(document.createTextNode(tr(label))); b.addEventListener('click', e => { e.stopPropagation(); fn(b); }); return b; }
function priced(label, cost, fn, cls = 'sm mini') { const b = button(label, fn, cls); b.append(ic('shoe'), document.createTextNode(String(cost))); return b; }
function catRow(list, sel, pick, cls = 'cats') { const c = el('div', cls); c.dataset.s = cls + curTab; for (const [id, label] of list) { const b = el('button', id === sel ? 'on' : '', label); b.addEventListener('click', () => pick(id)); c.append(b); } return c; }
function xpBar(part) { const p = el('span', 'pbar'), b = el('b'); b.style.width = Math.round(clamp(part, 0, 1) * 100) + '%'; p.append(b); return p; }
const noPreview = () => { if (pendingBuy) { pendingBuy = null; applyLook(); } };
function openMenu(tab = 'hub') {
  if (!playing) return;
  const was = menuOpen ? curTab : ''; menuOpen = true; document.body.classList.add('menu'); wheel.close(); social.close(); lvlCard(false); noPreview();
  if (tab === 'tack') { tab = 'horse'; catSel.horse = 'saddle'; } if (tab === 'style') tab = shop.side;
  if (tab === 'horse' || tab === 'rider') shop.side = tab; if (tab === 'shop') shop.page = 'front'; if (tab === 'home' && was !== 'home') homeTab = ''; if (tab !== 'map') mapS.sel = null; if (tab === 'quests') allGoals = false;
  if (tab !== 'home') designS.on = false;
  curTab = tab; freshTab = true;
  // Hästen visas framifrån i Häst och ryttare, och på första sidan om den redan står stilla. Annars rider den vidare bakom menyn.
  studioOn = tab === 'horse' || tab === 'rider' || (tab === 'hub' && game.S.speed < 0.5); if (studioOn && !['hub', 'horse', 'rider'].includes(was)) { studio.yaw = 0.75; studio.pitch = 0.1; }
  if (menuStill()) game.halt(); applyLook();
  $('#menu').classList.remove('hide'); renderPanel();
}
function closeMenu() { menuOpen = false; studioOn = false; cam.free = false; designS.on = false; document.body.classList.remove('menu'); noPreview(); applyLook(); $('#menu').classList.add('hide'); $('#panel').replaceChildren(); mapS.el = null; canvas.focus(); }
function renderTabs() {
  const act = curTab === 'horse' || curTab === 'rider' ? 'style' : curTab === 'market' || curTab === 'box' ? 'shop' : curTab === 'book' ? 'quests' : curTab, t = $('#tabs'), sl = t.scrollLeft;
  t.replaceChildren(...TABROW.map(([id, label]) => { const b = el('button', (id === act ? 'on' : '') + (id === 'quests' && id !== act && achReady(save) ? ' new' : ''), label); if (id === act) b.setAttribute('aria-current', 'page'); b.addEventListener('click', () => openMenu(id)); return b; }));
  t.scrollLeft = sl; if (freshTab) { const on = t.querySelector('.on'); if (on && t.scrollWidth > t.clientWidth) t.scrollLeft = on.offsetLeft - t.clientWidth / 2 + on.offsetWidth / 2; }
  $('#mPurse span').textContent = save.shoes;
}
const MODES = { hub: 'hub', horse: 'view', rider: 'view', map: 'map', shop: 'blur', market: 'blur', box: 'blur', more: 'blur', quests: 'blur', book: 'blur', friends: 'blur' };
function renderPanel() {
  const p = $('#panel'), keep = {}; for (const e of p.querySelectorAll('[data-s]')) keep[e.dataset.s] = [e.scrollLeft, e.scrollTop];
  $('#menu').className = MODES[curTab] || (curTab === 'home' && homeS.in && !homeS.visit ? 'view' : ''); renderTabs();
  if (curTab !== 'map') mapS.el = null;
  p.replaceChildren(...PAGES[curTab]().filter(Boolean));
  for (const e of p.querySelectorAll('[data-s]')) { const k = keep[e.dataset.s]; if (k && !freshTab) { e.scrollLeft = k[0]; e.scrollTop = k[1]; } else { const on = e.querySelector(':scope > .on'); if (on && e.scrollWidth > e.clientWidth) e.scrollLeft = on.offsetLeft - e.clientWidth / 2 + on.offsetWidth / 2; } }
  freshTab = false;
}
function scroll(cls, key, ...kids) { const d = box('scroll ' + cls, ...kids); d.dataset.s = key; return d; }
function row(a, b) { const r = el('div', 'row'); r.append(el('span', '', a), b instanceof Node ? b : el('span', '', b)); return r; }

// ---------- Bilder ----------
// Bilderna på allt man kan köpa är gjorda ur spelets egna modeller (tools/ting/bilder.mjs).
function thumb(key, id) { const i = new Image(); i.loading = 'lazy'; i.decoding = 'async'; i.draggable = false; i.alt = ''; i.src = `assets/ting/${key}_${id}.webp`; return i; }
// Porträtt av just den häst eller ryttare det gäller, med rätt päls, man och kläder. De ritas ett i taget i bakgrunden och sparas så länge spelet är öppet.
const faces = { done: new Map(), wait: new Map(), rig: null };
const FACE_H = ['ras', 'coat', 'pattern', 'mane', 'maneStyle', 'blaze'], FACE_R = ['body', 'helmet', 'top', 'hair', 'hairStyle', 'skin'];
function face(look, kind = 'horse', cls = 'face') {
  const s = el('span', cls), im = new Image(), key = kind + (kind === 'horse' ? FACE_H : FACE_R).map(k => look[k]).join(); im.alt = ''; im.draggable = false; s.append(im);
  if (faces.done.has(key)) im.src = faces.done.get(key); else { im.src = kind === 'horse' ? `assets/ting/coat_${look.coat}.webp` : `assets/ting/helmet_${look.helmet}.webp`; const w = faces.wait.get(key); if (w) w.ims.push(im); else faces.wait.set(key, { look: { ...look }, kind, ims: [im] }); }
  return s; }
function updateFaces() {
  const first = faces.wait.entries().next(); if (first.done) return;
  if (faces.ok !== true) { if (!faces.ok) { faces.ok = 1; const go = () => { faces.ok = true; }; Promise.all([loadHorseModel(), loadRiderModels()]).then(go, go); } return; }   // de riktiga modellerna måste vara hämtade
  const [key, w] = first.value, N = 128; faces.wait.delete(key);
  try {
    let r = faces.rig; if (!r) { faces.wait.set(key, w); const sc = new THREE.Scene(), h = buildHorse(), hold = new THREE.Group(); h.seat.add(hold); sc.add(h.root, new THREE.HemisphereLight('#eaf2ff', '#a08a68', 1.1)); for (const [c, i, x, y, z] of [['#fff1d8', 1.7, -3, 6, 6], ['#cfe2ff', 0.8, 6, 3, -2]]) { const d = new THREE.DirectionalLight(c, i); d.position.set(x, y, z); sc.add(d); }
      r = faces.rig = { sc, h, hold, rd: null, cam: new THREE.PerspectiveCamera(26, 1, 0.05, 50), rt: new THREE.WebGLRenderTarget(N, N, { samples: 4 }), px: new Uint8Array(N * N * 4) }; r.rd = buildRider(); hold.add(r.rd.root); return; }   // kropparna fästs först i nästa bildruta
    const person = w.kind === 'rider'; r.hold.visible = person;
    r.h.setLook({ ...w.look, rug: 'inget' }, person ? 55 : 0, person); if (person) r.rd.setLook(w.look);
    for (let i = 0; i < 12; i++) { r.h.update(1 / 20, { speed: 0, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 }); if (person) r.rd.update(1 / 20, { mounted: true, speed: 0, gait: 0, stride: 0, action: null, wave: -1, jump: -1, emote: null }); }
    r.h.root.traverse(o => { if (!o.isMesh) return; let q = o, mine = false; while (q) { if (q === r.hold) mine = true; q = q.parent; } if (o.userData.fm === undefined) o.userData.fm = o.layers.mask; o.layers.mask = person && !mine ? 0 : o.userData.fm; });
    const [pos, at, fov] = person ? [[0.5, 2.5, 1.7], [0, 2.4, -0.05], 17] : [[2.1, 2, 2.7], [0, 1.9, 1.06], 27]; r.cam.fov = fov; r.cam.updateProjectionMatrix(); const hk = person ? 1 : r.h.huvudK; r.cam.position.set(...pos).multiplyScalar(hk); r.cam.lookAt(at[0], at[1] * hk, at[2] * hk); r.sc.updateMatrixWorld(true);
    const rt0 = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(), ac = renderer.autoClear;
    renderer.setRenderTarget(r.rt); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.clear(); renderer.render(r.sc, r.cam); renderer.readRenderTargetPixels(r.rt, 0, 0, N, N, r.px); renderer.setRenderTarget(rt0); renderer.setClearColor(col, al); renderer.autoClear = ac;
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = N; const d = c.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, al2 = r.px[a + 3]; d.data[b + 3] = al2; for (let k = 0; k < 3; k++) d.data[b + k] = al2 ? 255 * Math.pow(Math.min(1, r.px[a + k] / al2), 1 / 2.2) : 0; }
    c.putImageData(d, 0, 0); const u = cv.toDataURL('image/png'); faces.done.set(key, u); if (faces.done.size > 80) faces.done.delete(faces.done.keys().next().value); for (const i of w.ims) i.src = u;
  } catch (e) { /* porträttet blir kvar som den färdiga bilden */ }
}
const BOXART = '<svg class="bart" viewBox="0 0 120 104" aria-hidden="true"><ellipse cx="60" cy="97" rx="50" ry="6" fill="rgba(0,0,0,.28)"/><path d="M14 42h92v46a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z" fill="#8A3B2E"/><path d="M14 42h92v9H14z" fill="rgba(0,0,0,.2)"/><path d="M8 20a7 7 0 0 1 7-7h90a7 7 0 0 1 7 7v22H8z" fill="#A84A39"/><path d="M8 20a7 7 0 0 1 7-7h90a7 7 0 0 1 7 7v3H8z" fill="rgba(255,255,255,.16)"/><path d="M26 13h11v81H26zM83 13h11v81H83z" fill="#FFD873"/><path d="M26 42h11v9H26zM83 42h11v9H83z" fill="rgba(0,0,0,.2)"/><svg x="44" y="48" width="32" height="32" viewBox="0 0 100 100" style="color:#fff"><use href="#emblem"/></svg></svg>';
function boxArt() { const t = document.createElement('template'); t.innerHTML = BOXART; return t.content.firstChild; }

// ---------- Första sidan ----------
function pageHub() {
  const ready = achReady(save), pals = ridersHere().filter(p => p.pal).length, l = box('hubl');
  for (const [id, label, n] of [['style', 'Häst och ryttare'], ['shop', 'Butik', save.keys ? tr(save.keys === 1 ? '1 nyckel till Pony Box' : `${save.keys} nycklar till Pony Box`) : ''], ['home', 'Mitt stall', save.herd.length ? `${save.herd.length + 1} ${tr('hästar')}` : ''], ['map', 'Karta'], ['quests', 'Uppdrag', ready ? tr(ready === 1 ? '1 belöning att hämta' : `${ready} belöningar att hämta`) : ''], ['friends', 'Vänner', pals ? tr(pals === 1 ? '1 är ute och rider' : `${pals} är ute och rider`) : '']]) {
    const b = el('button', '', label); if (n) b.append(el('small', '', n)); b.addEventListener('click', () => openMenu(id)); l.append(b); }
  const f = box('hubf', button('Inställningar', () => openMenu('more'), 'tl', 'gear'), button('Fotoläge', enterPhoto, 'tl', 'camera'), button('Byt vy', nextCam, 'tl', 'view'), document.fullscreenEnabled && button('Helskärm', fullscreen, 'tl', 'full'), button('Fortsätt rida', closeMenu));
  return [l, f];
}

// ---------- Häst och ryttare ----------
// Allt ligger i samma rad: det man äger tas på direkt, det andra provas på hästen innan man köper.
function wear(key, it) {
  if (owned(key, it)) { pendingBuy = null; save.look[key] = it.id; applyLook(); cb.saveSoon(); } else { pendingBuy = { key, it }; applyLook({ ...save.look, [key]: it.id }); }
  sfx('soft'); renderPanel(); }
function tryOn(key, it) { const side = TABS.rider.includes(key) ? 'rider' : 'horse'; catSel[side] = key; openMenu(side); wear(key, it); freshTab = true; renderPanel(); }
function buyPending(from) { const { key, it } = pendingBuy; if (save.shoes < it.cost) return; const xp = Math.max(2, Math.round(it.cost * 0.6)), r = from.getBoundingClientRect();
  save.shoes -= it.cost; game.buyXp(it.cost); save.owned.push(key + ':' + it.id); save.look[key] = it.id; pendingBuy = null; applyLook(); cb.saveSoon(); celebrate(xp, r, tr(it.n)); renderPanel(); }
function pageStyle() {
  const side = shop.side, keys = side === 'horse' ? [...TABS.horse, ...TABS.tack, 'om'] : TABS.rider; if (!keys.includes(catSel[side])) catSel[side] = keys[0];
  const key = catSel[side], seg = catRow([['horse', save.horseName], ['rider', save.username || tr('Ryttaren')]], side, id => openMenu(id), 'seg'), pick = box('pick', seg);
  const cats = catRow(keys.map(k => [k, k === 'om' ? `Om ${save.horseName}` : OPTIONS[k].label]), key, k => { noPreview(); catSel[side] = k; applyLook(); renderPanel(); });
  if (key === 'om') { pick.append(el('h1', '', save.horseName), box('s', document.createTextNode(`${tr('Band nivå')} ${bondLevel(save.bondXp)}`))); return [pick, aboutHorse(), box('low', cats)]; }
  const it = pendingBuy && pendingBuy.key === key ? pendingBuy.it : OPTIONS[key].items.find(i => i.id === save.look[key]) || OPTIONS[key].items[0], has = owned(key, it), s = box('s', document.createTextNode(tr(OPTIONS[key].label))); pick.append(el('h1', '', it.n), s);
  if (has) s.append(document.createTextNode(' · ' + tr('Används')));
  else if (it.box) pick.append(box('note', document.createTextNode(tr('Finns bara i Pony Box. Den går inte att köpa.'))), box('brow', button('Pony Box', () => openMenu('box'), 'sm', 'gift')));
  else { const miss = it.cost - save.shoes, b = priced('Köp', it.cost, buyPending, 'sm'); if (miss > 0) { b.disabled = true; s.append(document.createTextNode(` · ${miss} ${tr('kvar att samla')}`)); } pick.append(box('brow', b, button('Ångra', () => { noPreview(); renderPanel(); }, 'sm alt'))); }
  const strip = el('div', 'strip'); strip.dataset.s = 'strip' + key;
  for (const o of OPTIONS[key].items) { const mine = owned(key, o); if (o.mkt && !mine && o !== it) continue; const on = o === it, b = el('button', 'item' + (on ? ' on' : '') + (!mine && !o.box && save.shoes < o.cost ? ' poor' : '')), cap = el('span', 'cap'); b.setAttribute('aria-label', tr(o.n));
    if (mine) { if (save.look[key] === o.id) cap.append(icon('check')); cap.append(el('span', '', o.n)); } else if (o.box) cap.append(icon('gift'), el('span', '', o.n)); else cap.append(ic('shoe'), el('span', '', String(o.cost)));
    b.append(thumb(key, o.id), cap); b.addEventListener('click', () => wear(key, o)); strip.append(b); }
  return [pick, box('low', cats, strip)];
}
function aboutHorse() {
  const t = horseTraits(save), inp = el('input'); inp.maxLength = 16; inp.value = save.horseName; inp.setAttribute('aria-label', tr('Hästens namn'));
  const nm = button('Byt namn', () => { const v = inp.value.trim().slice(0, 16); if (!v) return; save.horseName = v; $('#horseName').textContent = v; cb.saveSoon(); toast(`Din häst heter nu ${v}.`); renderPanel(); });
  const sk = SKILLS.map(([k, n]) => { const r = row(n, ''), v = r.lastChild, s = el('s', '', stars((save.tal && save.tal[k]) || 3)); r.classList.add('tl2'); v.append(s, document.createTextNode(`  ${tr('Nivå')} ${skillLevel(save.skills[k])}`)); return r; });
  return scroll('aboutc', 'om', box('sec', row('Ni har känt varandra', t.days + (t.days === 1 ? ' dag' : ' dagar')), row('Favoritgodis', t.treat), row('Älskar', t.place), row('Egenhet', t.quirk), ...sk), box('sec', el('h3', '', 'Hästens namn'), box('field', inp, nm)));
}

// ---------- Butiken ----------
function gcard(key, it) {
  const poor = !it.box && save.shoes < it.cost, b = el('button', 'gcard' + (poor ? ' poor' : '')), p = el('span', 'p'); b.append(thumb(key, it.id), el('span', 'n', it.n), el('span', 'k', OPTIONS[key].label));
  if (owned(key, it)) p.append(icon('check'), document.createTextNode(tr('Din'))); else if (it.box) p.append(icon('gift')); else p.append(ic('shoe'), document.createTextNode(String(it.cost))); b.append(p); b.addEventListener('click', () => tryOn(key, it)); return b; }
function carrotCard() { const b = el('button', 'gcard' + (save.carrots >= 10 || save.shoes < 1 ? ' poor' : '')), i = el('span', 'big'), p = el('span', 'p'); i.append(icon('carrot')); p.append(ic('shoe'), document.createTextNode('1')); b.append(i, el('span', 'n', '5 morötter'), el('span', 'k', `${tr('Du har')} ${save.carrots}`), p);
  b.addEventListener('click', () => { if (save.carrots >= 10) { toast('Du kan bära högst 10 morötter.'); return; } if (save.shoes < 1) { toast('Du har inga hästskor.'); return; } const from = b.getBoundingClientRect(); save.shoes--; game.buyXp(1); save.carrots = Math.min(10, save.carrots + 5); cb.saveSoon(); celebrate(2, from, tr('Morötter')); toast('Du köpte fem morötter för en hästsko.'); renderPanel(); }); return b; }
// Dagens urval: fyra saker man inte har, olika varje dag, från olika hyllor.
function todayItems() { const day = dayNow(), all = Object.values(GROUPS).flatMap(G => G.keys).flatMap(key => OPTIONS[key].items.filter(it => it.cost && !it.box && !it.mkt && !owned(key, it)).map(it => ({ key, it, r: seedOf(day + key + it.id) }))).sort((a, b) => a.r - b.r), out = []; for (const o of all) if (out.length < 4 && !out.some(q => q.key === o.key)) out.push(o); return out; }
const keyLine = () => (save.keys ? tr(save.keys === 1 ? 'Du har 1 nyckel. Nycklar tjänar du i spelet, de går inte att köpa.' : `Du har ${save.keys} nycklar. Nycklar tjänar du i spelet, de går inte att köpa.`) : tr('Öppnas med en boxnyckel. Nycklar tjänar du i spelet och de går inte att köpa.'));
function pageShop() {
  const head = box('phead', el('h1', '', shop.page === 'front' ? 'Dagens urval' : GROUPS[shop.page].t), catRow([['front', 'Dagens urval'], ...Object.entries(GROUPS).map(([k, G]) => [k, G.t])], shop.page, k => { shop.page = k; freshTab = true; renderPanel(); }));
  if (shop.page === 'front') { const g = box('today', carrotCard(), ...todayItems().map(o => gcard(o.key, o.it)));
    return [box('page', head, g, box('pbox', boxArt(), box('t', el('b', '', 'Pony Box'), document.createTextNode(keyLine())), button('Se chanserna', () => openMenu('box'), 'tl'), save.keys >= 1 && button('Öppna', openBoxFlow)))]; }
  const s = scroll('', 'shop' + shop.page); let any = false; if (shop.page === 'tack') { s.append(lyktRow()); any = true; }
  for (const key of GROUPS[shop.page].keys) { const list = OPTIONS[key].items.filter(it => !it.mkt && !owned(key, it)).sort((a, b) => (a.box ? 1 : 0) - (b.box ? 1 : 0) || a.cost - b.cost); if (!list.length) continue; any = true; s.append(box('sec', el('h2', '', OPTIONS[key].label), box('grid', ...list.map(it => gcard(key, it))))); }
  if (!any) s.append(el('p', 'note', 'Du äger allt på den här hyllan. Snyggt!')); return [box('page', head, s)];
}
// Lyktan är en egen sak och inget man har på sig, så den ligger överst bland utrustningen.
function lyktRow() {
  const has = !!save.lykta, b = has ? button(lyktaPa ? 'Lägg undan' : 'Ta fram', () => { lyktaVaxla(); renderPanel(); }, 'sm mini alt') : priced('Köp', LYKT_COST, e => {
    if (save.shoes < LYKT_COST) { toast(`${tr('Du behöver')} ${LYKT_COST} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); return; }
    const from = e.getBoundingClientRect(), x0 = save.rxp || 0; save.shoes -= LYKT_COST; game.buyXp(LYKT_COST); save.lykta = 1; lyktaPa = true; morkN = 0; cb.saveSoon(); celebrate((save.rxp || 0) - x0, from, tr('Lykta')); renderPanel(); });
  if (!has && save.shoes < LYKT_COST) b.classList.add('poor'); return buyRow('lykta', 'Lykta', has ? 'Knappen kommer fram när det blir mörkt.' : 'Håll den i handen och lys upp vägen när det är natt.', b, has);
}
function pageMarket() { return [box('page', box('phead', el('h1', '', 'Marknaden')), el('p', 'note', 'Det här säljs bara här på marknaden. På måndag kommer nya saker.'), box('today', ...mktItems().map(({ key, it }) => gcard(key, it))))]; }
function pageBox() {
  const can = save.keys >= 1, art = boxArt(); art.style.width = '16rem'; art.style.marginBottom = '1.4rem';
  const open = button(can ? 'Öppna en box' : 'Du har ingen boxnyckel', openBoxFlow, 'sm'); open.disabled = !can;
  const odds = BOX.tiers.map(t => { const n = boxPool(t[0]), have = n.filter(o => save.owned.includes(o.key + ':' + o.it.id)).length, r = row(t[1], `${String(t[2]).replace('.', ',')} % · ${have} ${tr('av')} ${n.length}`), d = el('i', 'dot'); d.style.cssText = `background:${t[3]};margin-right:1rem;width:1.1rem;height:1.1rem`; r.firstChild.prepend(d); return r; });
  return [box('page', box('two eq', box('', art, el('h1', '', 'Pony Box'), el('p', 'note', keyLine()), box('brow', open)), scroll('', 'odds', el('h2', '', 'Chanser'), box('', ...odds, row('Öppnade boxar', String(save.boxes))), el('p', 'note', 'Boxnycklar får du när du klarar alla dagens uppdrag, når en ny ryttarnivå, hämtar ett svårt uppdrag eller hittar regnbågens skatt. De går inte att köpa. Saker du redan har kommer aldrig igen, och var tionde box ger minst något sällsynt.'))))];
}
let newName = ''; const newLook = { ras: 'varmblod', coat: 'fux' };
// När en ny häst har flyttat in visas vad den är född till, en gren i taget.
function talentReveal(name, tal, look) {
  const ov = el('div'), st = el('div', 'bxs'), star = isStar(tal), orb = el('div', 'bxorb'); ov.id = 'boxOv'; ov.className = 't' + (star ? 4 : talSum(tal) >= 15 ? 2 : 1) + ' open hint'; ov.style.setProperty('--tc', star ? '#FFD873' : '#4f9a5c');
  orb.append(face({ ...defaultSave().look, pattern: 'ingen', ...look }));
  const rows = el('div', 'talrows'); st.append(el('div', 'bxrays'), orb, el('div', 'bxname', name), el('div', 'bxwhat', tr('Det här är din nya häst född till:')), rows); ov.append(el('div', 'bxflash'), st); document.body.append(ov); sfx('boxroll');
  TAL.forEach((k, i) => setTimeout(() => { const r = el('div', 'talrow'); r.append(el('span', '', tr(SKILLS.find(s => s[0] === k)[1])), el('s', 't' + tal[k], stars(tal[k]))); rows.append(r); sfx(tal[k] >= 4 ? 'good' : 'boxpop'); }, 700 + i * 650));
  setTimeout(() => { if (star) { st.append(el('div', 'bxtag', tr('Stjärnhäst'))); sfx('boxbig'); confetti(170); } else confetti(40); const b = el('div', 'bxbtns'), c = el('button', 'sm go', tr('Klar')); c.addEventListener('click', () => ov.remove()); b.append(c); st.append(b); }, 700 + 4 * 650 + 300);
}
// Möblera gården: gården ses snett uppifrån, och man tar tag i en sak och drar den dit man vill ha den. Som att bygga om en bas.
const layoutBar = (() => { const b = el('div'); b.id = 'layoutBar'; b.className = 'hide'; document.body.append(b); return b; })();
const layoutRing = (() => { const r = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 40), new THREE.MeshBasicMaterial({ color: '#ffd257', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.renderOrder = 9; r.visible = false; scene.add(r); return r; })();
const _lr = new THREE.Raycaster(), _lp = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _lv = new THREE.Vector3(), _ln = new THREE.Vector2();
function layoutPoint(e) { const r = canvas.getBoundingClientRect(); _ln.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); _lr.setFromCamera(_ln, camera); _lp.constant = -home.root.position.y; return _lr.ray.intersectPlane(_lp, _lv) ? [_lv.x - home.root.position.x, _lv.z - home.root.position.z] : null; }
function layoutPos(id) { const p = home.movers[id].o; return [p.position.x, p.position.z, p.rotation.y]; }
const layoutItem = id => (home.movers[id] && home.movers[id].item !== undefined ? home.movers[id].item : -1), fenceLeft = () => (save.home.fence || 0) - (save.home.items || []).length;
function layoutKeep(id) { const p = layoutPos(id).map(v => +v.toFixed(2)), ix = layoutItem(id); if (ix >= 0) { const it = save.home.items[ix]; if (it) { it.x = p[0]; it.z = p[1]; it.r = p[2]; } } else save.home.pos = { ...(save.home.pos || {}), [id]: p }; cb.saveSoon(); }
function layoutDraw() { const b = layoutBar, L = layoutS; b.classList.toggle('hide', !L.on); document.body.classList.toggle('layout', L.on); layoutRing.visible = L.on && !!L.sel && !!home.movers[L.sel]; if (!L.on) return;
  const mk = (t, fn, cls = 'sm alt') => { const x = el('button', cls, t); x.addEventListener('click', fn); return x; }, name = id => (layoutItem(id) >= 0 ? tr('Staket') : tr(BIG[id] || (STALL.decor.find(q => q[0] === id) || [0, id])[1])), kids = [];
  kids.push(el('b', '', L.sel ? name(L.sel) : tr('Tryck på en sak och dra den dit du vill ha den')));
  if (L.sel) kids.push(mk(tr('Vrid'), () => { const [x, z, r] = layoutPos(L.sel); home.moveItem(L.sel, x, z, r + Math.PI / 4); layoutKeep(L.sel); })); if (L.sel && !BIG[L.sel]) kids.push(mk(tr('Lägg undan'), () => { const ix = layoutItem(L.sel); if (ix >= 0) save.home.items.splice(ix, 1); else save.home.on = save.home.on.filter(q => q !== L.sel); L.sel = null; refreshHome(); cb.saveSoon(); layoutDraw(); }));
  const stored = STALL.decor.filter(q => save.home.own.includes('decor:' + q[0]) && !save.home.on.includes(q[0]));
  for (const q of stored) kids.push(mk('＋ ' + tr(q[1]), () => { save.home.on = [...save.home.on, q[0]]; if (home.movers && MOVE[q[0]]) save.home.pos = { ...(save.home.pos || {}), [q[0]]: [0, 8, 0] }; refreshHome(); L.sel = MOVE[q[0]] ? q[0] : null; cb.saveSoon(); layoutDraw(); }));
  if (fenceLeft() > 0) kids.push(mk(`＋ ${tr('Staket')} (${fenceLeft()})`, () => { const n = save.home.items.length, last = save.home.items[n - 1]; save.home.items.push(last ? { k: 'staket', x: clamp(last.x + Math.cos(last.r) * 4, -HOME.hw + 3, HOME.hw - 3), z: clamp(last.z - Math.sin(last.r) * 4, -HOME.hd + 3, HOME.hd - 3), r: last.r } : { k: 'staket', x: 0, z: 10, r: 0 }); refreshHome(); L.sel = 'i' + n; cb.saveSoon(); layoutDraw(); }));
  kids.push(mk(tr('Börja om'), () => { save.home.pos = {}; refreshHome(); cb.saveSoon(); layoutDraw(); toast('Allt står där det stod från början.'); }), mk(tr('Rensa gården'), () => { save.home.on = []; save.home.items = []; L.sel = null; refreshHome(); cb.saveSoon(); layoutDraw(); toast('Allt är undanlagt. Sakerna finns kvar och går att ställa ut igen.'); }),
    mk(tr('Klar'), () => { L.on = false; L.sel = null; refreshHome(); layoutDraw(); }, 'sm go'));
  b.replaceChildren(...kids); }
function layoutStart() { if (!Array.isArray(save.home.items)) save.home.items = []; closeMenu(); layoutS.on = true; layoutS.sel = null; birdS.dist = Math.min(birdS.dist, 58); layoutDraw(); }
{ const down = e => { if (!layoutS.on) return; const p = layoutPoint(e), id = p && home.pick(p[0], p[1]); if (!id) { if (layoutS.sel) { layoutS.sel = null; layoutDraw(); } return; }
    e.stopImmediatePropagation(); e.preventDefault(); const q = layoutPos(id); layoutS.sel = id; layoutS.drag = { id, pid: e.pointerId, ox: q[0] - p[0], oz: q[1] - p[1] }; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt */ } layoutDraw(); },
  move = e => { const d = layoutS.drag; if (!d || d.pid !== e.pointerId) return; e.stopImmediatePropagation(); const p = layoutPoint(e); if (!p) return; home.moveItem(d.id, clamp(p[0] + d.ox, -HOME.hw + 2.5, HOME.hw - 2.5), clamp(p[1] + d.oz, -HOME.hd + 2.5, HOME.hd - 2.5), layoutPos(d.id)[2]); },
  up = e => { const d = layoutS.drag; if (!d || d.pid !== e.pointerId) return; e.stopImmediatePropagation(); layoutS.drag = null; { const q = layoutPos(d.id); home.moveItem(d.id, Math.round(q[0] * 2) / 2, Math.round(q[1] * 2) / 2, q[2]); } layoutKeep(d.id); sfx('soft'); };
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move, true); canvas.addEventListener('pointerup', up, true); canvas.addEventListener('pointercancel', up, true); }
function updateLayout() { if (!layoutS.on) return; if (!homeS.in || homeS.visit) { layoutS.on = false; layoutDraw(); return; } const q = layoutS.sel && home.movers[layoutS.sel]; if (q) layoutRing.position.set(home.root.position.x + q.o.position.x, home.root.position.y + 0.12, home.root.position.z + q.o.position.z); }
// Designa sin nya häst: en egen sida där hästen står framför en medan man väljer, så att man ser precis hur den blir.
const designS = { on: false, h: null, x: 0, z: 0, yaw: 0 };
const designOn = () => designS.on && menuOpen && curTab === 'home';
function showDesign() { const d = designS; if (!d.h) { d.h = buildHorse(); scene.add(d.h.root); }
  const S = game.S, fx = S.mode === 'ride' ? S.x : S.fx, fz = S.mode === 'ride' ? S.z : S.fz, fy = S.mode === 'ride' ? S.yaw : S.fyaw; if (!d.h.root.visible || Math.hypot(d.x - fx, d.z - fz) > 14) { d.x = fx + Math.sin(fy + 0.5) * 6; d.z = fz + Math.cos(fy + 0.5) * 6; d.yaw = fy + 2.2; }
  const look = {}; for (const k of HORSE_KEYS) look[k] = defaultSave().look[k]; Object.assign(look, { pattern: 'ingen' }, newLook); d.h.setLook(look, false, false); d.h.root.visible = true; }
function updateDesign(dt) { const d = designS; if (!d.h) return; if (!designOn()) { if (d.h.root.visible) { d.h.root.visible = false; d.on = false; } return; }
  d.h.root.position.set(d.x, heightAt(d.x, d.z), d.z); d.h.root.rotation.y = d.yaw; d.h.update(dt, { speed: 0, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 }); }
// ---------- Stallet ----------
const HOMETABS = [['fol', 'Föl'], ['bygg', 'Bygg ut'], ['farg', 'Färger'], ['inred', 'Inredning'], ['shop', 'Stallshop'], ['besok', 'Besök']];
const homePay = c => { if (save.shoes < c) { toast('Du har inte tillräckligt med hästskor.'); return false; } save.shoes -= c; game.buyXp(c); sfx('good'); return true; };
const homeRedo = () => { refreshHome(); cb.saveSoon(); renderPanel(); };
function buyRow(icn, title, text, b, on) { const i = el('span', 'bi'); i.append(icon(icn)); return box('buy' + (on ? ' on' : ''), i, box('bt', el('b', '', title), text ? document.createTextNode(tr(text)) : null), b); }
function herdRow(extra) { const h = el('div', 'herd'); h.dataset.s = 'herd'; const one = (look, name, on, fn) => { const b = el('button', 'hh' + (on ? ' on' : '')); b.append(face(look), el('span', '', name)); b.addEventListener('click', fn); h.append(b); };
  one(save.look, save.horseName, true, () => { catSel.horse = 'om'; openMenu('horse'); }); for (const o of save.herd) one({ ...save.look, ...o.look }, o.name, false, () => toast('Gå fram till en häst i ditt stall för att klappa den eller byta ridhäst.')); if (extra) h.append(extra); return h; }
function whoMayEnter() { const r = el('div', 'radios'); STALL.open.forEach((n, i) => { const b = el('button', save.home.open === i ? 'on' : '', n); b.addEventListener('click', () => { save.home.open = i; saveNow(); renderPanel(); }); r.append(b); });
  return box('sec', el('h3', '', 'Vem får komma in'), r, el('p', 'note', accountMode() === 'server' ? 'Stallkompisar är de du har lagt till under Vänner. De besöker dig från sin vänlista.' : 'Besök mellan spelare fungerar när spelet körs på den egna servern. Här är stallet bara ditt.')); }
function visitForm() { if (accountMode() !== 'server') return null; const i = el('input'); i.maxLength = 16; i.placeholder = tr('Användarnamn'); i.setAttribute('aria-label', tr('Användarnamn')); return box('sec', el('h3', '', 'Besök ett stall'), box('field', i, button('Besök', () => { const v = i.value.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16); if (v) enterHome(v); }))); }
function rosetteNote() { const n = rosettes(save).length; return box('sec', el('h3', '', 'Rosetter'), el('p', 'note', n ? `Du har ${n} av 7 rosetter. De hänger på tavlan bredvid stallet.` : 'Rosetter får du för hinderbanan, travbanan, Månhästen, hemliga platser, samlarboken, felfria hopp och öppnade boxar. De hängs upp bredvid stallet.')); }
function pageHome() {
  const hm = save.home;
  if (homeS.visit) return [box('pick', el('h1', '', homeS.owner), el('p', 'note', `Du är på besök i stallet hos ${homeS.owner}.`), box('brow', button('Till mitt stall', () => { closeMenu(); goHome(); }), button('Lämna gården', () => { closeMenu(); leaveHome(); }, 'sm alt')))];
  if (!homeS.in) {
    // En knapp för varje stall man äger. Har man bara ett behövs inget namn på knappen.
    const mine = ['main', ...(save.stables || [])], go = mine.map((id, i) => { const g = SGATES.find(q => q.id === id); return button(tr('Till mitt stall') + (mine.length > 1 ? ' · ' + (g ? g.name : tr('Stallgården')) : ''), () => { closeMenu(); goHome(id); }, i ? 'sm alt' : 'sm'); });
    return [box('page', box('two eq', scroll('', 'hl', el('h1', '', 'Mitt stall'), el('p', 'note', 'Du kommer hem på en gång, var du än är, och hästen följer med.'), box('brow', ...go, button('Rid till Stallgården', () => { closeMenu(); startTravel(TRAVEL.find(t => t[0] === 'Stallgården')); }, 'sm alt')), box('sec', el('h3', '', `Hästar · ${1 + save.herd.length} av ${hm.slots} stallplatser`), herdRow()), el('p', 'note', 'Köpa hästar, bygga och inreda gör du på plats i ditt stall. Då ser du gården uppifrån medan du bygger.')), scroll('', 'hr', whoMayEnter(), visitForm(), rosetteNote())))]; }
  if (designS.on) return [drawer('Designa din nya häst', designKids(), () => { designS.on = false; renderPanel(); })];
  const out = [], free = ledigaBoxar(), has = id => hm.own.includes('build:' + id), at = (id, h) => { const m = home.movers && home.movers[id], p = m ? [m.o.position.x, m.o.position.z] : MOVE[id]; return [home.root.position.x + p[0], home.root.position.y + h, home.root.position.z + p[1]]; };
  if (!homeTab) { for (const [id, title, sub, h] of [['stall', 'Boxarna', `${hm.slots} av ${STALL.maxSlots} byggda`, 5], ['hage', 'Hagen', has('hage') ? '' : 'Bygg ut', 1.6], ['bana', 'Ridbanan', has('bana') ? '' : 'Bygg ut', 1.6]]) { const b = el('button', 'pin', title); if (sub) b.append(el('small', '', sub)); b.addEventListener('click', () => { homeTab = 'bygg'; freshTab = true; renderPanel(); }); b.at = at(id, h); out.push(b); }
    let plus = null; if (free > 0) { plus = el('button', 'hh'); const f = el('span', 'face add'); f.append(icon('plus')); plus.append(f, el('span', '', 'Köp en häst')); plus.style.width = 'auto'; plus.addEventListener('click', startDesign); }
    out.push(box('stallf', herdRow(plus), box('acts', button('Föl', () => { homeTab = 'fol'; freshTab = true; renderPanel(); }, 'sm alt', 'heart'), button('Bygg ut', () => { homeTab = 'bygg'; freshTab = true; renderPanel(); }, 'sm alt', 'build'), button('Möblera', layoutStart, 'sm alt', 'move'), button('Klar', closeMenu)))); return out; }
  const k = [];
  if (homeTab === 'fol') k.push(...folKids());
  else if (homeTab === 'bygg') {
    k.push(buyRow('horse', 'Köp en häst', free > 0 ? 'Du bestämmer själv hur hästen ska se ut och ser den framför dig medan du väljer.' : hm.slots < STALL.maxSlots ? 'Alla stallplatser är upptagna. Bygg en stallplats till för att kunna köpa en häst.' : 'Stallet är fullt utbyggt.', free > 0 && priced('', STALL.horseCost, startDesign)));
    if (hm.slots < STALL.maxSlots) { const c = STALL.slotCost[hm.slots]; k.push(buyRow('stable', `Stallplats ${hm.slots + 1}`, '', priced('', c, () => { if (!homePay(c)) return; hm.slots++; toast('En ny stallplats är byggd.'); homeRedo(); }))); }
    for (const [id, n, cost, text] of STALL.build) k.push(buyRow(has(id) ? 'check' : id === 'bana' ? 'flag' : 'build', n, text, has(id) ? el('span', '', 'Byggd') : priced('', cost, () => { if (!homePay(cost)) return; hm.own.push('build:' + id); toast(`${n} är byggd.`); homeRedo(); }), has(id)));
  } else if (homeTab === 'farg') for (const [kind, title] of [['wall', 'Stallets färg'], ['roof', 'Takets färg']]) { const g = el('div', 'sws'); for (const [id, n, col, cost] of STALL[kind]) { const own = cost === 0 || hm.own.includes(kind + ':' + id), b = el('button', 'swb' + (hm[kind] === id ? ' on' : '')), i = el('i'), s = el('span', '', n); i.style.background = col; if (!own) s.append(document.createTextNode(' '), ic('shoe'), document.createTextNode(String(cost))); b.append(i, s);
      b.addEventListener('click', () => { if (!own) { if (!homePay(cost)) return; hm.own.push(kind + ':' + id); } hm[kind] = id; homeRedo(); }); g.append(b); } k.push(box('sec', el('h3', '', title), g)); }
  else if (homeTab === 'inred') { for (const [id, n, cost] of STALL.decor) { const own = hm.own.includes('decor:' + id), on = hm.on.includes(id); k.push(buyRow(on ? 'check' : own ? 'gift' : 'plus', n, '', own ? button(on ? 'Ta bort' : 'Ställ ut', () => { if (on) hm.on.splice(hm.on.indexOf(id), 1); else hm.on.push(id); homeRedo(); }, 'sm alt mini') : priced('', cost, () => { if (!homePay(cost)) return; hm.own.push('decor:' + id); hm.on.push(id); homeRedo(); }), on)); }
    k.push(box('sec', el('p', 'note', 'Flytta, vrid och lägg undan sakerna på gården. Du ser gården uppifrån och drar sakerna dit du vill.'), button('Möblera gården', layoutStart, 'sm', 'move'))); }
  else if (homeTab === 'shop') k.push(fenceCard(), groomCard(), dogCard());
  else k.push(whoMayEnter(), visitForm(), rosetteNote());
  return [drawer((HOMETABS.find(t => t[0] === homeTab) || ['', ''])[1], k, () => { homeTab = ''; renderPanel(); }, catRow(HOMETABS, homeTab, id => { homeTab = id; freshTab = true; renderPanel(); }))];
}
function drawer(title, kids, close, cats) { $('#menu').classList.add('dr'); const x = button('', close, 'close', 'left'); x.setAttribute('aria-label', tr('Stäng')); return scroll('drawer', 'dr' + homeTab + designS.on, box('dh', x, el('h1', '', title)), cats, ...kids); }
function startDesign() { designS.on = true; freshTab = true; showDesign(); renderPanel(); }
function designKids() {
  const k = [el('p', 'note', 'Bestäm hur din nya häst ska se ut. Vad den är född till – hoppning, snabbhet, kondition och smidighet – får du veta först när den har flyttat in. Varje häst är särskilt bra på något.')];
  for (const key of [...(VALJRAS ? ['ras'] : []), 'coat', 'mane', 'maneStyle', 'blaze', 'legs']) { const items = OPTIONS[key].items.filter(c => !c.box && (c.cost || 0) < 999); if (!items.some(c => c.id === newLook[key])) newLook[key] = items[0].id;
    const s = el('div', 'strip'); s.dataset.s = 'n' + key; s.style.padding = '.3rem'; for (const it of items) { const b = el('button', 'item' + (newLook[key] === it.id ? ' on' : '')), cap = el('span', 'cap'); cap.append(el('span', '', it.n)); b.append(thumb(key, it.id), cap); b.addEventListener('click', () => { newLook[key] = it.id; showDesign(); renderPanel(); }); s.append(b); } k.push(box('sec', el('h3', '', OPTIONS[key].label), s)); }
  const inp = el('input'); inp.maxLength = 16; inp.placeholder = tr('Hästens namn'); inp.setAttribute('aria-label', tr('Hästens namn')); inp.value = newName; inp.addEventListener('input', () => { newName = inp.value; });
  const buy = priced('Köp', STALL.horseCost, () => { const name = inp.value.replace(/[<>]/g, '').trim().slice(0, 16); if (!name) { toast('Ge hästen ett namn först.'); inp.focus(); return; } if (!homePay(STALL.horseCost)) return;
    const look = {}; for (const q of HORSE_KEYS) look[q] = defaultSave().look[q]; Object.assign(look, { pattern: 'ingen' }, newLook);
    const star = Math.random() < 0.03, tal = rollTalents((Math.random() * 4294967296) >>> 0, star);
    save.herd.push({ id: Math.max(save.hid, 0, ...save.herd.map(q => q.id)) + 1, name, look, stats: { energy: 100, mood: 85, clean: 95 }, bondXp: 0, skills: { hopp: 0, fart: 0, kond: 0, smid: 0 }, tal, born: Date.now(), t: Date.now() });
    newName = ''; designS.on = false; refreshHome(); cb.saveSoon(); closeMenu(); talentReveal(name, tal, look); }, 'sm');
  k.push(box('sec', el('h3', '', 'Hästens namn'), box('field', inp, buy))); return k;
}
// Skyltarna över gården följer med när man vrider vyn.
const _pv = new THREE.Vector3();
function updatePins() { if (curTab !== 'home') return; for (const b of document.querySelectorAll('#panel .pin')) { _pv.set(...b.at).project(camera); const x = (_pv.x * 0.5 + 0.5) * innerWidth, y = (-_pv.y * 0.5 + 0.5) * innerHeight; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,calc(-100% - 2.1rem))`; b.style.visibility = _pv.z > 1 || x < 0 || x > innerWidth || y < 100 ? 'hidden' : ''; } }

// ---------- Kartan ----------
// Bilden är tagen rakt uppifrån ur spelets egen värld (assets/karta.webp) och täcker hela MAPW. Skyltarna ligger ovanpå och är lika stora hur mycket man än zoomar.
const mapS = { el: null, w: null, rv: null, s: 0, x: 0, z: 0, pins: [], sel: null, me: null, pals: new Map(), t: 0 };
const mapMe = () => { const S = game.S, f = S.mode === 'foot' && !S.inside; return [f ? S.fx : S.x, f ? S.fz : S.z, f ? S.fyaw : S.yaw]; };
const mapMin = () => Math.max(innerWidth, innerHeight) / MAPW;
const fogLit = (x, z) => !!((save.fog[fogCell(z)] || 0) & (1 << fogCell(x)));
function mapPlace() {
  const m = mapS, W = innerWidth, H = innerHeight; if (!m.el) return; m.s = clamp(m.s, mapMin(), 0.9); m.x = clamp(m.x, -MAPW / 2 + W / 2 / m.s, MAPW / 2 - W / 2 / m.s); m.z = clamp(m.z, -MAPW / 2 + H / 2 / m.s, MAPW / 2 - H / 2 / m.s);
  const X = x => W / 2 + (x - m.x) * m.s, Y = z => H / 2 + (z - m.z) * m.s; m.w.style.transform = `translate(${X(-MAPW / 2).toFixed(1)}px,${Y(-MAPW / 2).toFixed(1)}px) scale(${((MAPW * m.s) / 1000).toFixed(5)})`;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), [ux, uz] = mapMe(), used = [{ l: X(ux) - 2.2 * rem, r: X(ux) + 2.2 * rem, t: Y(uz) - 5.2 * rem, b: Y(uz) - 0.6 * rem }], zoom = m.s / mapMin();
  for (const p of m.pins) { const x = X(p.x), y = Y(p.z), out = x < -90 || y < 6.4 * rem || x > W + 30 || y > H + 30 || (p.min && zoom < p.min && !p.b.classList.contains('on')); p.b.style.display = out ? 'none' : ''; if (out) continue; p.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    if (p.lab) { const r = { l: x - 10, t: y - 13, r: x + p.wd, b: y + 13 }, hit = !p.b.classList.contains('on') && used.some(u => r.l < u.r && r.r > u.l && r.t < u.b && r.b > u.t); p.b.classList.toggle('nolab', hit); if (!hit) used.push(r); else if (p.txt) p.b.style.display = 'none'; } }
  const [mx, mz, my] = mapMe(); m.me.style.transform = `translate(${X(mx).toFixed(1)}px,${Y(mz).toFixed(1)}px)`; m.me.querySelector('.dir').style.transform = `rotate(${(Math.PI - my).toFixed(3)}rad)`;
  // Övriga ryttare, genvägar och hinder i skogen ritas på ett eget lager.
  const k = Math.min(2, devicePixelRatio || 1), cv = m.rv; if (cv.width !== Math.round(W * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); } const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
  if (zoom > 1.8) { c.strokeStyle = 'rgba(255,216,115,.9)'; c.lineWidth = 2; c.setLineDash([3, 5]); for (const q of CUTS) { if (!fogLit(...q.pts[0])) continue; c.beginPath(); q.pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.stroke(); } c.setLineDash([]); c.strokeStyle = '#fff'; c.lineWidth = 2.5; for (const [x, z, a] of WILDJUMPS) { if (!fogLit(x, z)) continue; c.beginPath(); c.moveTo(X(x) - Math.cos(a) * 4, Y(z) + Math.sin(a) * 4); c.lineTo(X(x) + Math.cos(a) * 4, Y(z) - Math.sin(a) * 4); c.stroke(); } }
  const list = ridersHere(), groups = []; m.hits = list.map(p => ({ id: p.id, x: X(p.x), y: Y(p.z) }));
  for (const p of list) { if (p.pal) continue; const x = X(p.x), y = Y(p.z), g = groups.find(g2 => Math.hypot(g2.x - x, g2.y - y) < 16); if (g) g.n++; else groups.push({ x, y, n: 1 }); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; for (const g of groups) { c.beginPath(); c.arc(g.x, g.y, g.n > 1 ? 11 : 6, 0, 7); c.fillStyle = '#bfe3ff'; c.strokeStyle = 'rgba(8,20,14,.8)'; c.lineWidth = 2.5; c.fill(); c.stroke(); if (g.n > 1) { c.font = '700 12px "Albert Sans", sans-serif'; c.fillStyle = '#12201A'; c.fillText(String(g.n), g.x, g.y + 0.5); } }
  const seen = new Set(); for (const p of list) { if (!p.pal) continue; seen.add(p.id); let b = m.pals.get(p.id); if (!b) { const d = net.peers.get(p.id); b = el('button', 'mp pal'); b.append(face(d.look || save.look, 'rider'), el('span', '', p.n)); b.addEventListener('click', e => { e.stopPropagation(); mapPick({ r: p.id }); }); m.el.append(b); m.pals.set(p.id, b); } b.style.transform = `translate(${X(p.x).toFixed(1)}px,${Y(p.z).toFixed(1)}px)`; }
  for (const [id, b] of m.pals) if (!seen.has(id)) { b.remove(); m.pals.delete(id); }
}
const km = d => (d < 950 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`);
function mapSide() {
  const s = mapS.sel, l = el('div', 'mapl'), [mx, mz] = mapMe();
  if (s && s.many) { l.append(el('h1', '', 'Vem vill du rida till?'), box('radios', ...s.many.map(riderAt).filter(Boolean).slice(0, 8).map(p => button(p.n, () => mapPick({ r: p.id }), 'sm alt mini')))); return l; }
  const p = s && (s.r ? riderAt(s.r) : { n: s.t[0], x: s.t[1], z: s.t[2] });
  if (!p) { l.append(el('h1', '', `${explored()} % ${tr('utforskat')}`), el('p', '', 'Tryck på en plats du har varit på, så rider hästen dit på vägarna.')); const M = marketMin(lifeMs()); if (marketOpen(lifeMs())) l.append(el('p', '', `Marknaden i Ljungtorp är öppen i ${M} minuter till.`)); return l; }
  const near = s.t ? ridersHere().filter(q => q.pal && Math.hypot(q.x - p.x, q.z - p.z) < 160)[0] : null;
  l.append(el('h1', '', p.n), el('p', '', `${km(Math.hypot(p.x - mx, p.z - mz))} ${tr('bort')}.` + (near ? ` ${near.n} ${tr('rider i närheten')}.` : ''))); l.append(button('Rid dit', () => startTravel([p.n, p.x, p.z, ...(s.r ? [s.r] : [])]))); return l;
}
function mapPick(s) { mapS.sel = s; for (const p of mapS.pins) p.b.classList.toggle('on', !!(s && s.t && p.t === s.t)); const o = $('.mapl'); if (o) o.replaceWith(mapSide()); mapPlace(); }
function pageMap() {
  const m = mapS, v = el('div'), w = el('div'), im = new Image(), fog = document.createElement('canvas'), rv = el('canvas'); v.id = 'mapV'; w.id = 'mapW'; rv.id = 'mapR'; im.src = 'assets/karta.webp'; im.alt = tr('Karta'); im.draggable = false;
  { const F = FG + 2; fog.width = fog.height = F; const c = fog.getContext('2d'), d = c.createImageData(F, F); for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) { const on = i && j && i <= FG && j <= FG && (save.fog[j - 1] || 0) & (1 << (i - 1)), o = (j * F + i) * 4; d.data[o] = 24; d.data[o + 1] = 38; d.data[o + 2] = 30; d.data[o + 3] = on ? 0 : 236; } c.putImageData(d, 0, 0); const e = 100 / FG; fog.style.cssText = `left:${-e}%;top:${-e}%;width:${100 + 2 * e}%;height:${100 + 2 * e}%`; }
  w.append(im, fog); v.append(w, rv); Object.assign(m, { el: v, w, rv, pins: [], pals: new Map() });
  const pin = (x, z, label, cls, o = {}) => { const b = el(o.txt ? 'div' : 'button', 'mp ' + (cls || '')); if (o.icn) { b.append(icon(o.icn)); b.title = tr(label); b.setAttribute('aria-label', tr(label)); if (o.col) b.querySelector('.ico').style.color = o.col; } else b.append(el('span', '', label)); if (!o.txt) b.addEventListener('click', e => { e.stopPropagation(); if (m.moved) return; if (o.t) mapPick({ t: o.t }); else toast(label); }); v.append(b); m.pins.push({ b, x, z, lab: !o.icn, min: o.min, t: o.t, txt: o.txt }); };
  const big = new Set([MITT.name, 'Stallgården', 'Stallet', ...VILLAGES.map(q => q.name)]), seen = TRAVEL.filter(t => t[0] === 'Stallet' || save.seen.includes(t[0])).sort((a, b) => big.has(b[0]) - big.has(a[0]));
  for (const t of seen) pin(t[1], t[2], t[0], big.has(t[0]) ? 'v' : '', { t });
  for (const [x, z] of spotted()) pin(x, z, 'Något du har sett men inte besökt', 'ic2', { icn: 'target', col: '#FFD873' });
  for (const t of TRACKS) if (fogLit(...t.pts[0])) pin(t.pts[0][0], t.pts[0][1], t.name, 'ic2', { icn: 'flag', min: 1.5 });
  for (const t of TRAILS) if (fogLit(...t.pts[0])) pin(t.pts[0][0], t.pts[0][1], t.name, 'ic2', { icn: 'quests', col: t.col, min: 2 });
  for (const t of TOWERS) if (fogLit(t.x, t.z)) pin(t.x, t.z, t.name, 'ic2', { icn: 'tower', min: 1.5, col: save.towers.includes(t.id) ? '#FFD873' : '' });
  pin(MARKET.x, MARKET.z, marketOpen(lifeMs()) ? `Marknaden i Ljungtorp är öppen i ${marketMin(lifeMs())} minuter till.` : `Marknaden i Ljungtorp öppnar om ${marketMin(lifeMs())} minuter.`, 'ic2', { icn: 'shop', min: 1.5, col: marketOpen(lifeMs()) ? '#FFD873' : '' });
  for (const [t, x, z] of [['Kusten', -520, 1250], ['Fjällen', -420, -1640], ['Storskogen', -1560, -480], ['Heden', 1560, 520], ['Havet', 0, 1960]]) pin(x, z, t, 'txt', { txt: true });
  m.me = el('div', 'mp me'); { const r = el('span', 'ring'), d = el('i', 'dir'); r.append(ringSvg(1), face(save.look)); m.me.append(d, r); } v.append(m.me);
  const zoom = (f, cx = innerWidth / 2, cy = innerHeight / 2) => { const s0 = m.s, s1 = clamp(s0 * f, mapMin(), 0.9); m.x += (cx - innerWidth / 2) * (1 / s0 - 1 / s1); m.z += (cy - innerHeight / 2) * (1 / s0 - 1 / s1); m.s = s1; mapPlace(); }, pt = new Map(); let d0 = 0;
  v.addEventListener('pointerdown', e => { pt.set(e.pointerId, [e.clientX, e.clientY]); m.moved = false; m.far = 0; d0 = 0; });
  addMapMove(e => { const q = pt.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; m.far += Math.hypot(dx, dy); if (m.far > 7) { m.moved = true; v.classList.add('drag'); } if (pt.size === 1) { m.x -= dx / m.s; m.z -= dy / m.s; mapPlace(); } else if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) zoom(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); d0 = d; } }, e => { pt.delete(e.pointerId); d0 = 0; v.classList.remove('drag'); });
  v.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 0.87 : 1.15, e.clientX, e.clientY); }, { passive: false });
  v.addEventListener('click', e => { if (m.moved) return; const hit = (m.hits || []).filter(h => Math.hypot(h.x - e.clientX, h.y - e.clientY) < 24).map(h => h.id); if (hit.length) { mapPick(hit.length > 1 ? { many: hit } : { r: hit[0] }); return; } const near = m.pins.filter(p => p.t && p.b.style.display !== 'none').map(p => [p, Math.hypot(innerWidth / 2 + (p.x - m.x) * m.s - e.clientX, innerHeight / 2 + (p.z - m.z) * m.s - e.clientY)]).sort((a, b) => a[1] - b[1])[0]; mapPick(near && near[1] < 46 ? { t: near[0].t } : null); });
  { const [x, z] = mapMe(); m.x = x - innerWidth * 0.1 / (mapMin() * 2.6); m.z = z; m.s = Math.max(m.s, mapMin() * 2.6); }
  const zb = box('mapz', button('', () => zoom(1.5), '', 'plus'), button('', () => zoom(1 / 1.5), '', 'minus')); zb.children[0].setAttribute('aria-label', tr('Zooma in')); zb.children[1].setAttribute('aria-label', tr('Zooma ut'));
  requestAnimationFrame(() => { for (const p of m.pins) p.wd = p.b.offsetWidth; mapPlace(); for (const p of m.pins) if (m.sel && p.t === m.sel.t) p.b.classList.add('on'); });
  return [v, mapSide(), zb];
}
let mapMove = null, mapUp = null; const addMapMove = (a, b) => { mapMove = a; mapUp = b; };
addEventListener('pointermove', e => { if (mapMove && mapS.el) mapMove(e); }); addEventListener('pointerup', e => { if (mapUp) mapUp(e); }); addEventListener('pointercancel', e => { if (mapUp) mapUp(e); }); addEventListener('resize', () => { if (menuOpen && mapS.el) mapPlace(); });
function ringSvg(part, low) { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 50 50" aria-hidden="true"><circle class="bg" cx="25" cy="25" r="23"/><circle class="fg" cx="25" cy="25" r="23" stroke-dasharray="144.5" stroke-dashoffset="${(144.5 * (1 - part)).toFixed(1)}"/></svg>`; return t.content.firstChild; }
// Anropas varje bildruta: gårdens skyltar följer kameran, och ryttarna på kartan rör sig.
function updateMenu(dt) { if (!menuOpen || !game) return; updatePins(); if (mapS.el && (mapS.t += dt) > 0.4) { mapS.t = 0; mapPlace(); } }
// Var en annan ryttare är, om den är i samma värld och på samma ställe (ute, eller i samma stall).
function riderAt(id) { const d = net && net.peers.get(id); return d && d.n && d.hm === myHm() ? { id, n: d.n, x: d.m ? d.x : d.fx, z: d.m ? d.z : d.fz, pal: save.friends.includes(d.n) } : null; }
const ridersHere = () => (net ? [...net.peers.keys()].map(riderAt).filter(Boolean) : []);

// ---------- Uppdragen och ridboken ----------
const payOf = n => { const r = el('span', 'r'); r.append(ic('shoe'), document.createTextNode(String(n))); return r; };
function goalCard(a, small) { let right; if (a.done && !a.got) { right = el('span', 'r'); right.append(button(`${tr('Hämta')} ${a.xp} XP`, () => { const c = claimAch(save, a.id); if (!c) return; save.shoes += c.pay; if (a.tier >= 2) save.keys = (save.keys || 0) + 1; game.riderXp(c.xp); sfx('boxbig'); confetti(34); toast(`${tr(c.t)}: +${c.xp} XP ${tr('och')} +${c.pay} ${tr('hästskor')}`); hudT = 0; cb.saveSoon(); renderPanel(); })); } else right = el('span', 'r', a.got ? '' : `${a.xp} XP`); return questCard(a.t, a.k, a.have, a.n, a.got, right, '', small); }
function dayCards(small) { return questList(save).map(q => questCard(q.t, q.k, q.have, q.need, q.done, payOf(q.pay), q.unit, small)); }
function pageQuests() {
  if (save.daily && !save.daily.seen) { save.daily.seen = true; cb.saveSoon(); }
  const all = achList(save), ready = all.filter(a => a.done && !a.got), n = (save.streak && save.streak.n) || 1;
  if (allGoals) { const s = scroll('', 'goals'); TIERS.forEach((name, ti) => { const list = all.filter(a => a.tier === ti); s.append(box('sec', el('h2', '', `${tr(name)} · ${list.filter(a => a.got).length} ${tr('av')} ${list.length}`), box('cols2', ...list.sort((x, y) => (x.got - y.got) || ((y.done ? 2 : y.have / y.n) - (x.done ? 2 : x.have / x.n))).map(a => goalCard(a, true))))); });
    return [box('page', box('phead', el('h1', '', 'Långa mål'), button('Tillbaka', () => { allGoals = false; freshTab = true; renderPanel(); }, 'tl', 'left')), s)]; }
  const next = all.filter(a => !a.done).sort((x, y) => y.have / y.n - x.have / x.n).slice(0, ready.length ? 2 : 4);
  const key = save.daily && save.daily.key;
  return [box('page', box('two', scroll('', 'q1', box('phead', el('h1', '', 'Idag'), el('span', '', `${tr('Dagar i rad')}: ${n}`)), ...dayCards(), el('p', 'note', key ? 'Alla dagens uppdrag är klara. Nya kommer i morgon.' : 'Klara alla så får du en nyckel till Pony Box. Tryck på ett uppdrag för en ledtråd.')),
    scroll('', 'q2', el('h2', '', 'Långa mål'), ...ready.slice(0, 3).map(a => goalCard(a, true)), ...next.map(a => goalCard(a, true)), button('Visa alla mål', () => { allGoals = true; freshTab = true; renderPanel(); }, 'tl', 'target'), el('br'), button('Öppna ridboken', () => openMenu('book'), 'tl', 'book'))))];
}
function pageBook() {
  const rl = riderLevel(save.rxp || 0), lo = riderNext(rl - 1), hi = riderNext(rl), no = 'Inte riden än', chips = list => box('chips', ...list.map(([n, has]) => el('span', has ? '' : 'no', has ? n : '?')));
  return [box('page', box('phead', el('h1', '', 'Ridboken'), button('Tillbaka', () => openMenu('quests'), 'tl', 'left')), scroll('', 'book', box('cols2',
    box('sec', el('h2', '', 'Rekord'), row('Hinderbanan', save.best.course ? fmtTime(save.best.course) : no), row('Travbanan, ett varv', save.best.lap ? fmtTime(save.best.lap) : no), ...TRACKS.map(t => row(t.name, save.best[t.id] ? fmtTime(save.best[t.id]) : no)), row('Flest felfria i rad', String(save.bestStreak)), row('Möten med Månhästen', String(save.moons))),
    box('sec', el('h2', '', 'Du och hästen'), row('Din ryttarnivå', `${rl} · ${Math.floor((save.rxp || 0) - lo)} / ${hi - lo} XP`), row('Band till hästen', tr('Nivå') + ' ' + bondLevel(save.bondXp)), row('Riden sträcka', (save.dist / 1000).toFixed(1).replace('.', ',') + ' km'), row('Hopp över hinder', String(save.jumps)), row('Hoppoäng', String(save.points)), row('Utforskat', explored() + ' %'))),
    el('p', 'note', 'Strandgaloppen går längs stranden öster om Måsvik, och Skogsslingan ligger öster om Timmerbyn. En rivning ger fyra sekunders tillägg. Du får hästskor för varje nytt rekord.'),
    box('sec', el('h2', '', `Djur · ${save.djur.length} av ${DJUR.length}`), box('djurs', ...DJUR.map(djurKort)), el('p', 'note', 'Djur hamnar här när du har sett dem på nära håll. Några är bara ute när det är mörkt.')),
    box('sec', el('h2', '', `Vildhästar · ${RARE.filter((q, i) => rareSedd(save, i)).length} av ${RARE.length}`), box('vildg', ...RARE.map(vildKort)), el('p', 'note', 'Var och en visar sig bara ibland. Hovspår i marken leder fram till dem.')),
    box('sec', el('h2', '', `Hemligheter · ${save.hemligt.length} av ${HEMLIGT.length}`), ...HEMLIGT.map(h => { const har = save.hemligt.includes(h.id); return box('hem' + (har ? '' : ' no'), el('b', '', har ? h.n : '?'), el('span', '', har ? h.t : 'Händer bara ibland.')); })),
    TANKAR_PA && save.tanke.ids.length ? box('sec', el('h2', '', 'Hästens tankar'), ...TANKAR.filter(q => save.tanke.ids.includes(q.id)).map(q => el('p', 'tankar', q.t))) : null,
    box('sec', el('h2', '', 'Ridleder'), box('cols2', ...TRAILS.map(t => row(`${t.name} · ${t.pts.length} skyltar`, save.stamps[t.id] ? `${save.stamps[t.id]} stämpl${save.stamps[t.id] > 1 ? 'ar' : 'el'}` : no))), el('p', 'note', 'Rid förbi skyltarna i nummerordning. Första skylten för varje led syns på kartan som en färgad prick.')),
    box('sec', el('h2', '', `Hemliga platser · ${save.places.length} av ${PLACES.length}`), chips(PLACES.map(p => [p.name, save.places.includes(p.id)]))),
    box('sec', el('h2', '', `Samlarbok · ${save.found.length} av ${collectList().length}`), chips(collectList().map(f => [f.name, save.found.includes(f.id)])), el('p', 'note', 'Fjädrar, svampar, blommor och snäckor ligger gömda i världen. Svampar växer i skogen, blommor på öppna fält och snäckor längs stranden vid Kusten. Leta efter en liten ljus prick som svävar.'))))];
}

// ---------- Vänner och chatt ----------
function pageFriends() {
  const here = net ? [...net.peers.entries()].filter(([, d]) => d.n) : [], srv = accountMode() === 'server', list = scroll('', 'fr', box('phead', el('h1', '', 'Vänner'), net && net.online() ? el('span', '', tr(`${net.online()} online`)) : null));
  const line = (name, id) => { const pal = save.friends.includes(name), d = id && net.peers.get(id), at = id && riderAt(id), w = friendWorlds[name], other = !id && w && net && net.world() !== w, f = box('fr' + (id || other ? '' : ' away')), l = el('div', 'l'), nm = el('span', 'n'); nm.append(el('b', '', name), document.createTextNode(tr(at ? 'Ute och rider här' : id ? 'I ett stall' : other ? 'I en annan värld' : 'Inte inne just nu')));
    const av = d && d.look ? face(d.look, 'rider') : el('span', 'face', name.slice(0, 1).toUpperCase());
    l.append(av, nm); if (at) l.append(button('Rid dit', () => startTravel([at.n, at.x, at.z, id]), 'tl y')); else if (other) l.append(button('Rid till samma värld', () => { net.join(w); closeMenu(); toast(`Du rider över till ${name}.`); }, 'tl y')); else if (srv && pal) l.append(button('Besök stall', () => { closeMenu(); enterHome(name); }, 'tl y'));
    if (!pal) l.append(button('Bli kompis', () => { toggleList('friends', name); renderPanel(); }, 'tl')); const mo = icon('down'); l.append(mo); l.addEventListener('click', () => { openFriend = openFriend === name ? '' : name; renderPanel(); }); f.append(l);
    if (openFriend === name) f.append(box('x', id && button(follow === id ? 'Sluta följa' : 'Följ', () => { setFollow(follow === id ? null : id); closeMenu(); }, 'sm alt mini'), srv && pal && at && button('Besök stall', () => { closeMenu(); enterHome(name); }, 'sm alt mini'), button(save.muted.includes(name) ? 'Sluta tysta' : 'Tysta', () => { toggleList('muted', name); renderPanel(); }, 'sm alt mini'), pal && button('Ta bort', () => { toggleList('friends', name); renderPanel(); }, 'sm alt mini')));
    return f; };
  for (const n of [...save.friends].sort((a, b) => !!peerByName(b) - !!peerByName(a) || !!friendWorlds[b] - !!friendWorlds[a])) list.append(line(n, peerByName(n)));
  if (!save.friends.length) list.append(el('p', 'note', 'Tryck på en ryttare ute i världen och välj Bli stallkompis, eller skriv ett användarnamn här.'));
  const inp = el('input'); inp.maxLength = 16; inp.placeholder = tr('Användarnamn'); inp.setAttribute('aria-label', tr('Användarnamn')); const fm = box('field', inp, button('Lägg till', () => { const v = inp.value.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16); if (v && v !== save.username && !save.friends.includes(v)) { toggleList('friends', v); renderPanel(); } }, 'sm', 'invite')); fm.style.margin = '1.2rem 0 1.6rem'; list.append(fm, inviteCard());
  const others = here.filter(([, d]) => !save.friends.includes(d.n)).slice(0, 30); if (others.length) list.append(box('sec', el('h3', '', 'Här just nu'), ...others.map(([id, d]) => line(d.n, id)))); else if (!net) list.append(el('p', 'note', 'Du är inte uppkopplad mot andra spelare just nu.'));
  if (net && save.friends.length && Date.now() - friendAsk > 8000) { friendAsk = Date.now(); net.where(save.friends).then(r => { friendWorlds = r || {}; if (menuOpen && curTab === 'friends' && !$('#panel').contains(document.activeElement)) renderPanel(); }); }
  const hist = el('div', 'hist scroll'), tg = button('', () => { chatOn = !chatOn; setPref('ponyworld.chat', chatOn ? '1' : '0'); social.build(chatOn); renderPanel(); }, 'tog' + (chatOn ? ' on' : '')); tg.setAttribute('aria-label', tr(chatOn ? 'Fri chatt: på' : 'Fri chatt: av')); social.show(hist, save.username);
  const th = el('span'); th.style.cssText = 'display:flex;align-items:center;gap:1rem;font-size:1.4rem'; th.append(document.createTextNode(tr('Fri chatt')), tg);
  const qk = box('qks', ...QUICK.map((q, i) => button(q, () => sayChat(q, i), 'qk'))), chat = box('chat', box('phead', el('h2', '', 'Chatt'), th), hist, qk); chat.firstChild.style.margin = '0'; qk.dataset.s = 'qk';
  if (chatOn) { const f = el('form', 'field'), i = el('input'), go = el('button', 'send'); i.maxLength = 80; i.autocomplete = 'off'; i.placeholder = tr('Skriv något snällt'); i.setAttribute('aria-label', tr('Meddelande')); go.append(icon('send')); go.setAttribute('aria-label', tr('Skicka')); f.append(i, go); f.addEventListener('submit', e => { e.preventDefault(); const v = i.value.trim(); if (v) sayChat(v, -1); i.value = ''; }); chat.append(f); }
  const tip = el('p', 'note', 'Alla som spelar kan läsa. Berätta aldrig var du bor eller vad du heter på riktigt.'); tip.title = tr('Fula ord, telefonnummer, länkar och namn på andra appar tas bort automatiskt. Berätta aldrig var du bor eller vad du heter på riktigt. Emotes och färdiga hälsningar fungerar även när chatten är av.'); chat.append(tip);
  return [box('page', box('two eq', list, chat))];
}

// ---------- Inställningar ----------
async function setLanguage(v) { setPref('ponyworld.lang', v); await loadLang(v); setLang(v); trDom(document.body); redrawSigns(); redrawTags(); social.build(chatOn); wheel.redo(); mountBtn.cur = gateBtn.cur = ''; hudT = 0; }
function slider(k, t) { const r = el('label', 'vol'), i = el('input'), o = el('output'), show = () => { i.style.setProperty('--v', i.value + '%'); o.textContent = i.value; }; i.type = 'range'; i.min = 0; i.max = 100; i.step = 5; i.value = Math.round(getVolume(k) * 100); i.setAttribute('aria-label', tr(t)); show();
  i.addEventListener('input', () => { show(); setVolume(k, i.value / 100); setPref('ponyworld.vol.' + k, String(i.value / 100)); }); i.addEventListener('change', () => { if (k === 'horse') hoof('dirt', 2); else if (k === 'fx') sfx('soft'); }); r.append(el('span', '', t), i, o); return r; }
function toggle(on, label, fn) { const b = button('', fn, 'tog' + (on ? ' on' : '')); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', tr(label)); return row(label, b); }
function pageSettings() {
  const radios = (list, sel, fn) => box('radios', ...list.map(([v, t]) => { const b = el('button', v === sel ? 'on' : '', t); b.addEventListener('click', () => fn(v)); return b; })), k = [];
  if (setTab === 'snd') k.push(...[['music', 'Musik'], ['amb', 'Natur: vind, vatten och fåglar'], ['horse', 'Hästar: din egen och andras'], ['fx', 'Övriga ljud']].map(a => slider(...a)), toggle(soundOn, 'Allt ljud', () => { soundOn = !soundOn; setPref('ponyworld.sound', soundOn ? '1' : '0'); setSound(soundOn); renderPanel(); }));
  else if (setTab === 'gfx') { k.push(box('sec', el('h3', '', 'Grafik'), radios([['auto', 'Automatisk'], ['low', 'Låg'], ['med', 'Medel'], ['high', 'Hög']], qPref, v => { qPref = v; setPref('ponyworld.quality', v); toast('Grafiknivån ändras nästa gång spelet öppnas.'); renderPanel(); }), el('p', 'note', 'På automatisk grafik håller spelet bildfrekvensen jämn av sig självt: det sänker upplösning och effekter när det går trögt och höjer dem igen när det flyter.')),
      toggle(dyn.show, 'Visa bildfrekvens', () => { dyn.show = !dyn.show; setPref('ponyworld.fps', dyn.show ? '1' : '0'); fpsBox.style.display = dyn.show ? '' : 'none'; renderPanel(); }), row('Bilder per sekund', dyn.fps ? `${Math.round(dyn.fps)} · ${tr('upplösning')} ${Math.round(dyn.k * 100)} %` : '–'));
    const on = pref('ponyworld.horse2', '1') !== '0'; k.push(toggle(on, 'Detaljerad hästmodell', () => { setPref('ponyworld.horse2', on ? '0' : '1'); saveNow(); setTimeout(() => location.reload(), 500); }), el('p', 'note', 'Spelet laddas om när du byter.')); }
  else if (setTab === 'keys') { if (touch) k.push(...['Dra spaken lite för skritt, mer för trav och ända ut för galopp. Släpp för att stanna.', 'Håll in Hoppa i trav eller galopp och släpp när ringen är halvfull. Då hoppar hästen högst.', 'Till fots: dra spaken lite för att gå och långt för att springa.', 'Dra på skärmen för att se dig omkring.'].map(t => row(t, '')));
    else k.push(box('keys', ...[['W / S', 'Fortare och saktare'], ['A / D', 'Styr'], ['Mellanslag', 'Håll in och släpp för att hoppa'], ['X', 'Stanna hästen'], ['Z', 'Avbryt en bana eller ett varv'], ['E', 'Sitt av och sitt upp'], ['F', 'Klappa'], ['G', 'Mata'], ...(horse.skin ? [['B', 'Rykta'], ['L', 'Sadla på · Lykta'], ['I', 'Lägg på täcke']] : [['B', 'Borsta'], ['H', 'Kratsa hovarna']]),
      ['N', 'Prata med din häst'], ['J', 'Låt hästen dricka vid vatten'], ['R', 'Ropa på hästen'], ['Q', 'Öppna valknappen (det du kan göra just nu)'], ['O', 'Öppna dörrar och grinden hem'], ['Y', 'Använd en station i stallet'], ['P', 'Prata med personer'], ['V', 'Vinka'], ['1', 'Emotes'], ['T', 'Chatt'], ['C', 'Byt kameravy'], ['K', 'Fotoläge'], ['M', 'Karta'], ['Shift', 'Spring till fots'], ['Mus', 'Dra för att se dig omkring, rulla för att zooma'], ['Esc', 'Öppna och stäng menyn']].map(([q, t]) => row(t, el('kbd', '', q))))); }
  else if (setTab === 'lang') k.push(radios(LANGS, getLang(), async v => { await setLanguage(v); renderPanel(); toast('Språket är bytt.'); }));
  else { k.push(row('Användarnamn', save.username), row('Spelet sparas', accountMode() === 'cloud' || accountMode() === 'server' ? 'På ditt konto' : 'I den här webbläsaren'), row('Version', BUILD), net && net.kind !== 'claude' && row('Värld', String(net.world() || '1')));
    const b = []; if (/\/play\/(index\.html)?$/.test(location.pathname)) b.push(button('Lämna spelet', () => { saveNow(); setTimeout(() => { location.href = siteHome(); }, 350); }, 'sm alt', 'leave')); if (accountMode() === 'server') b.push(button('Logga ut', () => { saveNow(); setTimeout(() => { logout(); location.reload(); }, 600); }, 'sm alt')); k.push(box('brow', ...b)); }
  const l = box('setl', el('h1', '', 'Inställningar'), ...[['snd', 'Ljud'], ['gfx', 'Grafik'], ['keys', 'Knappar'], ['lang', 'Språk'], ['acc', 'Konto']].map(([id, t]) => { const b = el('button', setTab === id ? 'on' : '', t); b.addEventListener('click', () => { setTab = id; freshTab = true; renderPanel(); }); return b; }));
  const r = scroll('setr', 'set' + setTab, ...k.filter(Boolean)), g = box('two', l, r); g.style.gridTemplateColumns = '1fr 1.7fr'; return [box('page', g)];
}
const PAGES = { hub: pageHub, horse: pageStyle, rider: pageStyle, shop: pageShop, market: pageMarket, box: pageBox, home: pageHome, map: pageMap, quests: pageQuests, book: pageBook, friends: pageFriends, more: pageSettings };
$('#online').addEventListener('click', () => openMenu('friends'));
$('#btnMenu').addEventListener('click', () => openMenu());
// Om helskärmen inte gick igång vid start, eller har lämnats, försöker spelet igen vid nästa tryck på skärmen.
if (touch) canvas.addEventListener('pointerup', () => { const de = document.documentElement; if (playing && de.requestFullscreen && !document.fullscreenElement && !(navigator.standalone || matchMedia('(display-mode: fullscreen)').matches)) { try { const pr = de.requestFullscreen({ navigationUI: 'hide' }); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* stöds inte */ } } });
$('#mPurse').addEventListener('click', () => openMenu('shop')); $('#mGear').addEventListener('click', () => openMenu('more'));
$('#btnMap').addEventListener('click', () => openMenu('map'));
$('#btnHome').addEventListener('click', () => goHome());
$('#menuClose').addEventListener('click', closeMenu);

// ---------- Fotoläge ----------
let photo = null;
function enterPhoto() {
  if (!playing) return;
  closeMenu(); game.halt();
  photo = { yaw: cam.yaw + 2.6, pitch: 0.18, dist: 6 };
  $('#hud').classList.add('hide'); $('#photoBar').classList.remove('hide');
}
function exitPhoto() { photo = null; $('#hud').classList.remove('hide'); $('#photoBar').classList.add('hide'); cam.pos.set(0, 0, 0); }
$('#photoDone').addEventListener('click', exitPhoto);
$('#photoSave').addEventListener('click', () => {
  draw();
  canvas.toBlob(async b => {
    try {
      const d = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      // Utanför Claude: på mobil öppnas delningsrutan, där bilden kan sparas bland fotona. Annars laddas den ner som en vanlig fil.
      if (!d && b) { const file = new File([b], 'ponyria.jpg', { type: 'image/jpeg' });
        if (touch && navigator.canShare && navigator.canShare({ files: [file] })) { $('#photoMsg').textContent = ''; try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        const a = document.createElement('a'), url = URL.createObjectURL(b); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
        $('#photoMsg').textContent = tr('Bilden är sparad.'); return; }
      if (!d || !b) { $('#photoMsg').textContent = tr('Det går inte att spara här. Ta en skärmbild i stället.'); return; }
      await d.save({ filename: 'ponyworld.jpg', data: b });
      $('#photoMsg').textContent = tr('Bilden är sparad.');
    } catch (e) { $('#photoMsg').textContent = tr('Bilden sparades inte. Ta en skärmbild i stället.'); }
  }, 'image/jpeg', 0.92);
});

// ---------- Andra ryttare ----------
// ---------- Tillsammans: emotes, hälsningar, chatt, följa och stallkompisar ----------
let chatOn = pref('ponyworld.chat', '1') !== '0', myEmote = null, emoteStamp = 0, chatStamp = 0, chatText = '', chatQ = -1, lastChat = 0, follow = null;
const myBubble = makeBubble(); scene.add(myBubble.sprite);
const social = initSocialUI($('#hud') || document.body, { tr,
  onEmote: id => doEmote(id), onTry: id => doEmote(id, true), onBuy: buyEmote, owns: e => ownsEmote(e, save), purse: () => save.shoes, shoe: () => ic('shoe'), canDo: e => !!game && canEmote(e, onSaddle(), horseBy()), onQuick: i => sayChat(QUICK[i], i), onChat: v => sayChat(v, -1), onName: n => { if (n === save.username) return false; showCard(peerByName(n), n); return true; } });
social.build(chatOn);
// Emotes: rörelserna ligger i emotes.js. Här bestäms när de får göras och när de avbryts. Kameran rörs inte.
const HORSE_BY = 12;
const onSaddle = () => game.S.mode === 'ride' || !!wildS.ride;
const horseBy = () => { const S = game.S; return S.mode === 'foot' && !S.inside && !wildS.ride && S.speed < 0.2 && !S.hmove && Math.hypot(S.fx - S.x, S.fz - S.z) < HORSE_BY; };   // står hästen stilla bredvid?
// prov: man provar en emote man inte har än. Då ser och hör bara man själv den.
function doEmote(id, prov = false) {
  if (!playing || menuOpen) return false;
  const S = game.S, E = EMOTE[id], up = onSaddle(), by = horseBy(); if (!E || S.swim || S.react || nearOn()) return false;
  if (!canEmote(E, up, by)) { toast(E.on === 'foot' ? 'Sitt av hästen först.' : E.on === 'ride' ? 'Sitt upp på hästen först.' : 'Hästen behöver stå bredvid dig.'); return false; }
  if (E.still && (up ? S.speed > 1 || S.jump || wildS.ride : S.fspeed > 1.2 || S.fj >= 0)) { toast(up ? 'Stanna hästen först.' : 'Stå stilla först.'); return false; }
  if (S.inside && (id === 'hjulning' || id === 'kapphast')) { toast('Det är för trångt här inne.'); return false; }
  if (id === 'hej') game.action('wave');
  if (E.horse && !wildS.ride && (up || by)) horse.trick(E.horse);
  myEmote = { kind: id, t: 0, mode: S.mode, n: 0, prov }; if (!prov) emoteStamp = Date.now();
}
function buyEmote(id, from) {
  const E = EMOTE[id]; if (!E.cost || ownsEmote(E, save)) return false; if (save.shoes < E.cost) { toast(`${tr('Du behöver')} ${E.cost} ${tr('hästskor')}. ${tr('Du har')} ${save.shoes}.`); sfx('no'); return false; }
  const r = from.getBoundingClientRect(), x0 = save.rxp || 0; save.shoes -= E.cost; game.buyXp(E.cost); save.owned.push('emote:' + id); emoKnown.add(id); cb.saveSoon(); celebrate((save.rxp || 0) - x0, r, tr(E.name)); return true;
}
// Har man hittat en ny emote ute i världen? Meddelandet väntar tills andra meddelanden är borta.
const emoKnown = new Set(); let emoWho = null, emoT = 0;
function foundEmotes(dt) {
  if (!playing || (emoT -= dt) > 0) return; emoT = 1;
  if (emoWho !== save) { emoWho = save; emoKnown.clear(); for (const e of EMOTES) if (ownsEmote(e, save)) emoKnown.add(e.id); return; }
  if (toastT > 0 || menuOpen) return; const e = EMOTES.find(q => !emoKnown.has(q.id) && ownsEmote(q, save)); if (e) { emoKnown.add(e.id); sfx('good'); toast(`Ny emote: ${tr(e.name)}`, 6000); }
}
function updateEmote(dt) {
  const S = game && game.S, E = myEmote && EMOTE[myEmote.kind], up = E && onSaddle(); foundEmotes(dt);
  if (E) {
    myEmote.t += dt; const snd = SOUNDS[E.id] || []; while (myEmote.n < snd.length && myEmote.t >= snd[myEmote.n][0]) emoteSound(snd[myEmote.n++][1]);
    const moved = S.mode !== myEmote.mode || S.swim || S.react || nearOn() || (E.still && (up ? S.speed > 0.6 || S.jump : S.fspeed > 0.6 || S.fj >= 0));
    if (moved || myEmote.t >= E.dur) { if (moved) horse.untrick(); myEmote = null; }
  }
}
function sayChat(text, q) {
  if (!playing) return;
  // Fuskkod för testning: skrivs i chatten, syns inte för andra.
  if (q < 0 && String(text).trim().toLowerCase() === '/motherload') { save.shoes += 10000; cheatBonus(10000); sfx('boxbig'); toast('Motherload! +10 000 hästskor'); hudT = 0; saveNow(); return; }
  const now = Date.now(); if (now - lastChat < 2000) { toast('Vänta lite mellan meddelandena.'); return; }
  const t = q >= 0 ? QUICK[q] : cleanChat(text); if (!t) return;
  if (q < 0 && !chatOn) return;
  lastChat = now; chatStamp = now; chatText = q >= 0 ? '' : t; chatQ = q; myBubble.show(tr(t)); social.line(save.username || tr('Du'), tr(t));
}
// Det andra säger, var de än är i spelet.
function hearChat(m) { const t = m.q >= 0 ? QUICK[m.q] : chatOn ? m.c : ''; if (t && !save.muted.includes(m.n)) social.line(m.n || tr('Ryttare'), tr(t)); }
const peerByName = n => { if (net) for (const [id, d] of net.peers) if (d.n === n) return id; return null; };
function toggleList(key, name) { const a = save[key], i = a.indexOf(name); if (i >= 0) a.splice(i, 1); else if (a.length < 60) a.push(name); cb.saveSoon(); }
function setFollow(id) { follow = id; const d = id && net && net.peers.get(id); toast(d ? `Du följer ${d.n}. Styr själv för att sluta.` : 'Du följer ingen längre.'); }
// Kortet som visas när man trycker på en annan ryttare.
const pcard = el('div', 'hide'); pcard.id = 'pcard'; ($('#hud') || document.body).append(pcard);
function showCard(id, name) {   // name: någon som har skrivit i chatten men som är i en annan värld eller i ett stall
  const d = (id && net && net.peers.get(id)) || (name && { n: name }); if (!d || !d.n) { pcard.classList.add('hide'); return; }
  const b = (label, fn, alt) => { const x = el('button', 'sm' + (alt ? ' alt' : ''), label); x.addEventListener('click', () => { fn(); pcard.classList.add('hide'); }); return x; };
  pcard.replaceChildren(el('b', '', d.n),
    ...(id ? [b(follow === id ? 'Sluta följa' : 'Följ efter', () => setFollow(follow === id ? null : id))] : []),
    b(save.friends.includes(d.n) ? 'Ta bort stallkompis' : 'Bli stallkompis', () => { toggleList('friends', d.n); toast(save.friends.includes(d.n) ? `${d.n} är nu din stallkompis.` : `${d.n} är borttagen.`); }, true),
    b(save.muted.includes(d.n) ? 'Sluta tysta' : 'Tysta', () => toggleList('muted', d.n), true), b('Stäng', () => {}, true));
  pcard.classList.remove('hide');
}
{ let dn = null; const rc = new THREE.Raycaster(), v = new THREE.Vector2(), c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), hit = new THREE.Vector3();
  const aim = e => { const r = canvas.getBoundingClientRect(); v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); rc.setFromCamera(v, camera); };
  // Den egna hästen som tre stavar: ben, kropp och hals med huvud. Ger avståndet till hästen om man pekar på den, annars 0.
  // Långt bort är hästen liten på skärmen, så då räcker det att träffa nära, och ett finger får lite mer marginal än en mus.
  const BODY = [[-0.8, 0.35, 0.7, 0.35, 0.35], [-0.8, 1.2, 0.8, 1.25, 0.45], [0.8, 1.4, 1.5, 2.1, 0.35]];
  // Husväggar skymmer. Staket och hinder gör det inte, och inte heller en vägg som man ser över.
  const seesPast = (p, q) => !SEGS.some(w => { if (w.fh !== undefined || w.jump !== undefined || w.horse || w.dyn || w.r > 0.3) return false;
    const dx = q.x - p.x, dz = q.z - p.z, ex = w.x2 - w.x1, ez = w.z2 - w.z1, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) return false;
    const t = ((w.x1 - p.x) * ez - (w.z1 - p.z) * ex) / D, u = ((w.x1 - p.x) * dz - (w.z1 - p.z) * dx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) return false;
    const x = p.x + dx * t, z = p.z + dz * t; return lerp(p.y, q.y, t) < heightAt(x, z, q.y) + 3; });
  const onHorse = finger => {
    const S = game.S; if (S.mode !== 'foot' || S.inside || S.hmove || wildS.ride || menuOpen || photo || layoutS.on) return 0;
    const s = Math.sin(S.yaw), k = Math.cos(S.yaw), far = camera.position.distanceTo(a.set(S.x, S.y + 1.2, S.z)), px = (2 * far * Math.tan(camera.fov * Math.PI / 360)) / vh; if (far > 75) return 0;
    if (!BODY.some(([z0, y0, z1, y1, r]) => Math.sqrt(rc.ray.distanceSqToSegment(a.set(S.x + s * z0, S.y + y0, S.z + k * z0), b.set(S.x + s * z1, S.y + y1, S.z + k * z1), hit)) < Math.max(r, px * (finger ? 24 : 10)))) return 0;
    // Står hästen bakom en kulle eller ett hus syns den inte, och då går det inte att klicka på den.
    a.set(S.x, S.y + 1.7, S.z); for (let i = 1; i < 12; i++) { c.lerpVectors(camera.position, a, i / 12); if (heightAt(c.x, c.z, c.y) > c.y + 0.3) return 0; }
    return seesPast(camera.position, a) ? far : 0; };
  canvas.addEventListener('pointerdown', e => { dn = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!dn || !playing || menuOpen || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8 || performance.now() - dn.t > 450) return;
    aim(e); const mine = onHorse(e.pointerType !== 'mouse');
    let best = null, bd = 1.7;
    // Står en annan ryttare framför hästen, precis där man trycker, gäller trycket den ryttaren.
    if (net) for (const [id, g] of ghosts) { c.copy(g.tag.position); c.y -= 1.3; const dd = rc.ray.distanceToPoint(c); if (mine && (dd > 0.6 || camera.position.distanceTo(c) > mine)) continue; if (dd < bd) { bd = dd; best = id; } }
    if (best) { showCard(best); return; }
    pcard.classList.add('hide'); if (mine && game.goMount(Math.hypot(input.mx, input.my) > 0.1)) sfx('soft');
  });
  // Pekaren blir en hand över hästen, så att det syns att den går att klicka på.
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !playing) return; aim(e); const cur = !e.buttons && onHorse(false) ? 'pointer' : ''; if (canvas.style.cursor !== cur) canvas.style.cursor = cur; }); }
const ghosts = new Map(), ghostPool = [];
// Så många andra ryttare ritas samtidigt: de närmaste. Var halv sekund väljs de om. Den man följer är alltid med.
const GHOSTS = { low: 6, med: 10, high: 14 }[qName], GHOST_R = 420;
let ghostT = 0, ghostSel = new Set();
function pickGhosts(hmNow) {
  const S = game.S, ride = S.mode === 'ride', px = ride ? S.x : S.fx, pz = ride ? S.z : S.fz, a = [];
  for (const [id, d] of net.peers) { if (d.hm !== hmNow || d.far) continue;
    const m = Math.hypot((d.m ? d.x : d.fx) - px, (d.m ? d.z : d.fz) - pz) * (ghosts.has(id) ? 0.8 : 1); if (id === follow) a.push([-1, id]); else if (m < GHOST_R) a.push([m, id]); }
  a.sort((p, q) => p[0] - q[0]); ghostSel = new Set(a.slice(0, GHOSTS).map(p => p[1]));
}
// Namnskylt över en ryttare: en bricka med ryttarnivån, användarnamnet stort, och under det i liten text vilken häst hen rider.
function drawTag(s, name, sub, lv = 0) {
  const cv = s.userData.cv, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.textBaseline = 'middle'; c.strokeStyle = 'rgba(40,28,18,.8)';
  c.font = '800 34px "Albert Sans", sans-serif'; const y = sub ? 30 : 48, nw = c.measureText(name).width, bw = lv ? 46 : 0, x0 = 192 - (nw + bw) / 2;
  if (lv) { const t = String(lv); c.fillStyle = '#e0a92b'; c.beginPath(); c.arc(x0 + 17, y, 19, 0, 6.3); c.fill(); c.lineWidth = 3; c.strokeStyle = '#3a2a1c'; c.stroke();
    c.font = `800 ${t.length > 2 ? 17 : 22}px "Albert Sans", sans-serif`; c.textAlign = 'center'; c.fillStyle = '#3a2a1c'; c.fillText(t, x0 + 17, y + 1); c.font = '800 34px "Albert Sans", sans-serif'; c.strokeStyle = 'rgba(40,28,18,.8)'; }
  c.textAlign = 'left'; c.lineWidth = 7; c.strokeText(name, x0 + bw, y); c.fillStyle = '#fff'; c.fillText(name, x0 + bw, y);
  if (sub) { c.textAlign = 'center'; c.font = '700 21px "Albert Sans", sans-serif'; c.lineWidth = 5; c.strokeText(sub, 192, 68); c.fillStyle = '#ffe9b8'; c.fillText(sub, 192, 68); }
  s.material.map.needsUpdate = true; s.userData.key = name + '|' + sub + '|' + lv;
}
// Namnskyltarna med yrken byter språk tillsammans med resten av spelet.
var roleTags;
function redrawTags() { for (const [t, n] of roleTags || []) drawTag(t, tr(n), ''); }
function nameTag(name, sub = '') {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 96;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set(3.6, 0.9, 1); s.userData.cv = cv;
  drawTag(s, name, sub); return s;
}
function updateGhosts(dt) {
  if (!net) return;
  const hmNow = myHm();
  if (follow && !net.peers.has(follow)) follow = null;
  if ((ghostT -= dt) <= 0) { ghostT = 0.5; pickGhosts(hmNow); }
  // Hästar som inte längre visas sparas och återanvänds, för det tar tid att bygga en ny.
  for (const [id, g] of ghosts) { const d = net.peers.get(id); if (!d || d.hm !== hmNow || !ghostSel.has(id)) { if (follow === id && d && d.hm !== hmNow) follow = null; scene.remove(g.h.root, g.holder, g.tag, g.bub.sprite); g.bub.sprite.visible = false; ghosts.delete(id); ghostPool.push(g); } }
  let made = false;
  for (const [id, d] of net.peers) {
    if (d.hm !== hmNow || d.far || !ghostSel.has(id)) continue;   // bara de som är i samma stall, eller ute i världen som en själv
    let g = ghosts.get(id);
    if (!g) {
      if (ghosts.size >= GHOSTS || made) continue;
      made = true;   // högst en ny per bildruta, så att det inte hackar när många kommer på en gång
      const old = ghostPool.pop();
      g = Object.assign(old || { h: buildHorse(), r: buildRider(), holder: new THREE.Group(), tag: nameTag(d.n || 'Ryttare'), bub: makeBubble() }, { et: EMOTES[d.em] && EMOTES[d.em].hold ? -1 : d.et, ct: d.ct, st: d.st, bx: d.bx, cs: d.cs, jt: -1, emote: null, foot: 0, x: d.x, z: d.z, yaw: d.yaw, fx: d.fx, fz: d.fz, fyaw: d.fyaw, name: d.n, lookSig: '', wt: d.wt, wave: -1, church: null });
      if (!old) { const gg = g; gg.h.onHoof = (i, gt) => { const d = Math.hypot(gg.x - game.S.x, gg.z - game.S.z); if (playing && d < 45) hoof('grass', gt, 0.8 / (1 + d * d * 0.02)); }; }   // andra spelares hästar hörs när de är nära
      g.r.ground = heightAt; g.holder.rotation.x = 0; g.holder.add(g.r.root); scene.add(g.h.root, g.tag, g.bub.sprite); ghosts.set(id, g);
    }
    const sig = JSON.stringify(d.look) + d.tk;
    if (sig !== g.lookSig) { g.lookSig = sig; g.h.setLook(d.look, d.m ? 55 : d.tk, !!d.m); g.r.setLook(d.look); }
    if (d.wt !== g.wt) { g.wt = d.wt; g.wave = 0; }
    const muted = save.muted.includes(d.n);
    if (d.et !== g.et) { const old = g.et < 0; g.et = d.et; const E = EMOTES[d.em]; if (E && !muted && (!old || E.hold)) { g.emote = { kind: E.id, t: old ? 3 : 0, m: d.m, n: old ? 999 : 0 }; if (E.horse && !old && (d.m || Math.hypot(d.fx - d.x, d.fz - d.z) < HORSE_BY)) g.h.trick(E.horse); } }
    if (d.ct !== g.ct) { g.ct = d.ct; const t = d.q >= 0 ? QUICK[d.q] : chatOn ? d.c : ''; if (t && !muted) g.bub.show(tr(t)); }   // raden i chatten kommer från hearChat, även för den som är långt bort
    if (d.st !== g.st) { g.st = d.st; const s = d.sr === save.day && game.S.shoes.find(q => q.id === d.sh); if (s) startFade(s, false); }
    if (d.bx !== g.bx) { g.bx = d.bx; const S = game.S, near = Math.hypot(g.x - (S.mode === 'ride' ? S.x : S.fx), g.z - (S.mode === 'ride' ? S.z : S.fz)) < 45; playBox(() => { const x = g.x + Math.sin(g.yaw) * 3.4 + Math.cos(g.yaw) * 2.6, z = g.z + Math.cos(g.yaw) * 3.4 - Math.sin(g.yaw) * 2.6; return { x, y: heightAt(x, z), z }; }, d.bt, d.bl, d.bc, near); }
    if (d.cs && d.cs !== g.cs) { g.cs = d.cs;
      if (d.cn && d.cn.toLowerCase() === save.username.toLowerCase()) { const kd = CARE_KINDS[d.ck] || 'pat'; horse.emote('happy', 2.2); spawnFx(kd === 'feed' ? 'feed' : kd); sfx(kd === 'pat' ? 'snort' : kd === 'feed' ? 'crunch' : 'brush');
        const st = save.stats; st.mood = clamp(st.mood + 4, 0, 100); if (kd === 'brush') st.clean = clamp(st.clean + 10, 0, 100); if (kd === 'feed') st.energy = clamp(st.energy + 10, 0, 100);
        toast([`${d.n} klappar ${save.horseName}.`, `${d.n} borstar ${save.horseName}.`, `${d.n} ger ${save.horseName} en morot.`][d.ck] || ''); cb.saveSoon(); } }
    if (g.emote) { const E = EMOTE[g.emote.kind], snd = SOUNDS[E.id] || []; g.emote.t += dt;
      // Andras emotes hörs när man är nära, och svagare ju längre bort de är.
      while (g.emote.n < snd.length && g.emote.t >= snd[g.emote.n][0]) { const S = game.S, r = S.mode === 'ride', k = 1 - Math.hypot(g.x - (r ? S.x : S.fx), g.z - (r ? S.z : S.fz)) / 28; if (k > 0 && !S.inside) emoteSound(snd[g.emote.n][1], 0.6 * k * k); g.emote.n++; }
      if (g.emote.t >= E.dur || d.m !== g.emote.m || (E.hold && d.em < 0) || (E.still && g.emote.t > 0.4 && (d.m ? d.sp : g.foot || 0) > 0.6)) { if (g.emote.t < E.dur) g.h.untrick(); g.emote = null; } }
    g.bub.update(dt);
    if (g.wave >= 0) { g.wave += dt / 1.6; if (g.wave > 1) g.wave = -1; }
    // Läget spelas upp jämnt ur kön av lägen, se glide.js.
    const p = d.track.at(performance.now(), dt); if (!p) continue;
    g.x = p.x; g.z = p.z; g.yaw = p.yaw; g.fx = p.fx; g.fz = p.fz; g.fyaw = p.fyaw; g.jt = p.jt; g.foot = p.m ? 0 : p.fs;
    { const c = inChurch(g.x, g.z); if (c && !g.church) { const S = game.S, k = 1 - Math.hypot(g.x - (S.mode === 'ride' ? S.x : S.fx), g.z - (S.mode === 'ride' ? S.z : S.fz)) / 150; if (k > 0) { bell(k * k); world.ringBell(); } } g.church = c; }   // kyrkklockan hörs när andra rider in också
    const y = p.air ? Math.max(p.ay, heightAt(g.x, g.z, p.y)) : heightAt(g.x, g.z, p.y) + (g.jt >= 0 ? Math.sin(Math.PI * g.jt) * p.jp : 0);
    g.h.root.position.set(g.x, y, g.z); g.h.root.rotation.y = g.yaw + g.h.spin();
    g.h.setDirt(d.dr || 0, (seedOf(d.hn || '') % 997) / 40); g.h.update(dt, { speed: p.sp, steer: 0, jump: g.jt >= 0 ? g.jt : -1, mode: 'idle', react: null, slope: 0, sign: (g.sg || (g.sg = createSigns(natureOf(seedOf(d.hn || d.n || ''))))).tick(dt, { still: p.sp < 0.15, ridden: !!p.m, dist: 9, carrots: 0, bond: 1 }) });
    if (p.m) { if (g.holder.parent !== g.h.seat) { g.h.seat.add(g.holder); g.holder.position.set(0, 0, 0); g.holder.rotation.y = 0; } }
    else { if (g.holder.parent !== scene) scene.add(g.holder);
      const hop = p.fj >= 0 ? Math.sin(Math.PI * p.fj) : 0; g.holder.position.set(g.fx, heightAt(g.fx, g.fz, p.y) + HIP + hop * 0.6, g.fz); g.holder.rotation.y = g.fyaw; g.holder.rotation.x = -hop * 0.25; }
    g.r.update(dt, { mounted: !!p.m, speed: p.m ? p.sp : p.fs, gait: g.h.state.gTo, stride: g.h.state.ph, action: null, lykta: !!(d.look && d.look.lykta), wave: g.wave, jump: -1, emote: g.emote });
    g.bub.sprite.position.set(p.m ? g.x : g.fx, (p.m ? y : heightAt(g.fx, g.fz, p.y)) + (p.m ? 3.9 : 3.0), p.m ? g.z : g.fz);
    { const nm = d.n || 'Ryttare', sub = d.hn ? `${tr(p.m ? 'rider på' : 'med hästen')} ${d.hn}` : ''; if (g.tag.userData.key !== nm + '|' + sub + '|' + (d.lv || 0)) drawTag(g.tag, nm, sub, d.lv || 0); }
    g.tag.position.set(p.m ? g.x : g.fx, (p.m ? y : heightAt(g.fx, g.fz, p.y)) + (p.m ? 3.1 : 2.2), p.m ? g.z : g.fz);
  }
}
let waveStamp = 0, onlineKey = '';
// Hur många som är online, uppe till höger. Syns bara när man är uppkopplad.
function showOnline() {
  const n = net ? net.online() : 0, key = n + getLang(); if (key === onlineKey) return; onlineKey = key;
  $('#online').classList.toggle('hide', !n); $('#nOnline').textContent = tr(`${n} online`); $('#online').setAttribute('aria-label', tr(`Online just nu: ${n}`));
}
function sendPresence() {
  showOnline();
  if (!net) return;
  const S = game.S, r = v => Math.round(v * 100) / 100;
  if (S.wave >= 0 && S.wave < 0.1) waveStamp = Math.floor(S.time * 10);
  net.send({ x: r(S.x), y: r(S.mode === 'ride' ? S.y : S.fy), z: r(S.z), yaw: r(S.yaw), sp: r(S.speed), m: S.mode === 'ride' ? 1 : 0, fx: r(S.inside ? S.ret.x : S.fx), fz: r(S.inside ? S.ret.z : S.fz), fyaw: r(S.fyaw), wt: waveStamp, jt: S.jump ? r(S.jump.t) : -1, fj: S.mode === 'foot' && S.fj >= 0 ? r(S.fj) : -1, jp: S.jump ? r(S.jump.peak) : 0, ja: S.jump && S.jump.fall ? 1 : 0, jd: S.jump ? r(S.jump.dur) : 0, cn: careOut.to, ck: careOut.k, cs: careOut.s, n: save.username, hn: save.horseName, lv: riderLevel(save.rxp || 0), dr: r(1 - save.stats.clean / 100), tk: save.stats.tk ?? 55, l: lyktaPa && save.lykta && !S.inside ? { ...save.look, lykta: 1 } : save.look, e: myEmote && !myEmote.prov ? EMOTE[myEmote.kind].old : 0, em: myEmote && !myEmote.prov ? EMOTE[myEmote.kind].i : -1, et: emoteStamp, q: chatQ, c: chatText, ct: chatStamp, sh: pickId, sr: save.day, st: pickStamp, bx: boxStamp, ...boxSend, hm: myHm(), hv: homeS.in && !homeS.visit ? homeV : 0 });
}

// ---------- Bildruta för bildruta ----------
// Startskärmen: hästen och ryttaren väntar på Blomsterängen. De har det utseende som är sparat.
const DX = -352, DZ = -240, demo = { mode: 'ride', x: DX, z: DZ, y: heightAt(DX, DZ), yaw: 0.9, speed: 0, steer: 0, jump: null, slope: 0, react: null, wave: -1, fx: 0, fz: 0, fy: 0, fyaw: 0, fspeed: 0 };
let chargeOn = false, careK = 0;
const chargeArc = $('#chargeArc');
let indoorK = 0, caveK = 0;
let todTest = null;   // bara för testbilder: en påtvingad tid
let T = 0, tod = (Date.now() / 1500e3) % 1, lastMode = 'ride', fpsAcc = 0, fpsN = 0, fpsDone = false, saveT = 0;
const focus = new THREE.Vector3(), want = new THREE.Vector3();
let shadowN = 0;
function tick(dt) {
  // Står man still eller rör sig sakta räcker det att räkna om skuggorna varannan bild.
  if (renderer.shadowMap.enabled) { const S0 = game && game.S, slow = !S0 || (S0.mode === 'ride' ? S0.speed : S0.fspeed) < 2.5; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !slow || ro.on || (shadowN++ & 1) === 0; }
  if (photo) dt = 0;
  // Tiden på dygnet följer klockan, så att alla spelare har dag och natt samtidigt. Ett dygn i spelet är 25 minuter.
  T += dt; tod = todTest === null ? (Date.now() / 1500e3) % 1 : (todTest = (todTest + dt / 1500) % 1);
  if (playing && wHere) { game.S.rain = wHere.rain; game.S.wood = game.S.mode === 'ride' && forestAt(game.S.x, game.S.z) > 0.58; }
  if (playing && !photo) { readInput(); if (wildS.ride) { wildS.steer = input.mx; input.mx = input.my = input.steer = 0; } gatherBodies(dt); updateGraze(dt); game.update(dt, input, cam.yaw); updatePet(dt); updateWild(dt); updateTalk(dt); if (drinkS.t > 0) { drinkS.t -= dt; if (game.S.mode === 'ride') { game.S.gait = 0; } if (game.S.speed > 1) drinkS.t = 0; } }
  const S = playing ? game.S : demo, ride = S.mode === 'ride';
  if (S.mode !== lastMode) {
    lastMode = S.mode;
    if (ride) { horse.seat.add(riderHolder); riderHolder.position.set(0, 0, 0); riderHolder.rotation.y = 0; cam.off = angDiff(S.yaw, cam.yaw); }
    else scene.add(riderHolder);
    if (ryk.on) ryk.end(); if (sad.on) sad.end(); if (duscha.on) duscha.end(); if (fin.on) fin.end(); dress();
  }
  horse.root.position.set(S.x, S.y, S.z); horse.root.rotation.y = S.yaw + horse.spin();
  // Hästen ser på dig när du står nära, och på andra hästar som kommer förbi.
  let lookA = 0, sign = null;
  if (playing) {
    if (!ride && !S.inside) { const dd = Math.hypot(S.fx - S.x, S.fz - S.z); if (dd < 9) lookA = clamp(angDiff(S.yaw, Math.atan2(S.fx - S.x, S.fz - S.z)), -1.15, 1.15);
      if (dd < 5 && wasFar && greetT <= 0) { horse.emote('happy', 1.8); sfx(bondLevel(save.bondXp) >= 3 ? 'nicker' : 'soft'); greetT = 25; }   // vid högre band mumlar hästen när man kommer
      wasFar = dd > 12 ? true : dd < 5 ? false : wasFar; }
    else if (S.speed < 1) for (const g of ghosts.values()) { const dd = Math.hypot(g.x - S.x, g.z - S.z); if (dd < 14) { lookA = clamp(angDiff(S.yaw, Math.atan2(g.x - S.x, g.z - S.z)), -0.9, 0.9); break; } }
    greetT -= dt;
    const G = mySigns(), still = S.speed < 0.15 && !S.hmove && !S.jump; if (horse.scared) { G.scare(horse.scared); horse.scared = 0; }
    sign = G.tick(dt, { still, ridden: ride, slow: S.speed < 3.5, dist: ride ? 0 : S.inside ? 60 : Math.hypot(S.fx - S.x, S.fz - S.z), carrots: save.carrots, bond: bondLevel(save.bondXp), wet: S.wetF, busy: !!S.react || nearOn(), graze: drinkS.t > 0, lip: ryk.itch, side: ryk.hside, worry: !ride && !S.inside && (tod > 0.93 || tod < 0.04) && Math.hypot(S.fx - S.x, S.fz - S.z) > 18 && !atStable(S.x, S.z) ? 0.7 : 0 });
  }
  horse.update(dt, { speed: S.speed, steer: S.steer, jump: S.jump ? S.jump.t : -1, mode: drinkS.t > 0 ? 'hay' : nb.on && nb.N.kind === 'hay' && S.react && S.react.t < 0.86 ? 'hay' : 'idle', react: S.react && S.react.other ? null : S.react, slope: S.slope, kliv: S.jump ? null : S.kliv, sign, look: nearOn() || nb.on || drinkS.t > 0 ? 0 : lookA, lift: nb.lift || ryk.lift(), calm: ryk.calm || sad.calm });
  if (!ride && !wildS.ride) { riderHolder.position.set(S.fx, S.fy + HIP, S.fz); riderHolder.rotation.y = S.fyaw; }
  if (!ride && S.fj >= 0) rider.root.rotation.x = -Math.sin(Math.PI * S.fj) * 0.25; else rider.root.rotation.x = 0;
  rider.update(dt, { mounted: ride || !!wildS.ride, speed: S.fspeed, gait: (wildS.ride ? wildS.ride.h : horse).state.gTo, stride: (wildS.ride ? wildS.ride.h : horse).state.ph, action: S.react, lykta: lyktaPa && !!save.lykta && !S.swim && !nearOn() && !S.inside, wave: S.wave, jump: S.jump ? S.jump.t : -1, emote: myEmote });
  updateEmote(dt);
  myBubble.update(dt); social.update(dt); myBubble.sprite.position.set(ride ? S.x : S.fx, (ride ? S.y + 3.9 : S.fy + 3.0), ride ? S.z : S.fz);
  if (playing) horse.setCare(game.care, careSeed());
  if (blob) { blob.position.set(S.x, (S.jump ? heightAt(S.x, S.z, S.y) : S.y) + 0.04, S.z); blob.rotation.z = S.yaw; blob.visible = !S.jump; }
  // Kamera
  // Till fots styr man kameran själv, som i andra spel i tredje person: den vrider sig aldrig av sig själv,
  // och personen springer åt det håll man styr i förhållande till kameran.
  let dist, pitch = Math.max(cam.pitch, LOW);
  if (!playing) { cam.yaw = demo.yaw + Math.PI + 0.72 + Math.sin(T * 0.1) * 0.16; dist = vh > vw ? 9 : 6.4; pitch = 0.02; }
  else if (ride) {
    cam.idle += dt;
    if (gardTurn) { const d = angDiff(S.yaw, Math.atan2(YARDPOS.gate.x - S.x, YARDPOS.gate.z - S.z)); if (S.speed > 0.3 || S.mode !== 'ride' || Math.abs(d) < 0.02) gardTurn = false; else S.yaw += clamp(d * 2.2, -1.5, 1.5) * dt; }   // hästen vänder sig mot grinden
    const ms = menuOpen && studioOn, home = ms ? 2.45 : 0;
    if (!cam.drag && ((ms && !cam.free) || (!menuOpen && cam.idle > 1.8 && S.speed > 0.5))) cam.off += angDiff(cam.off, home) * Math.min(1, dt * 2);
    if (!cam.drag && cam.idle > 1.8 && S.speed > 0.5 && cam.pitch < LOW) cam.pitch = Math.min(LOW, cam.pitch + (LOW + 0.02 - cam.pitch) * Math.min(1, dt * 2));   // rider man vidare sänks blicken till vägen igen
    cam.yaw = S.yaw + cam.off; dist = (ms ? 5.4 : (cam.mode ? 3.7 : 6.6) * cam.zoom) + S.speed * (cam.mode ? 0.05 : 0.1);
  } else if (S.inside) { dist = 3.4 * cam.zoom; pitch = Math.max(pitch, 0.3); }
  else dist = (menuOpen && studioOn ? 5 : (cam.mode ? 2.6 : 3.9) * cam.zoom);
  // I menyn för hästens utseende och utrustning visas hästen, även när man står bredvid den.
  const showHorse = ((menuOpen && studioOn && curTab !== 'rider') || document.body.classList.contains('boxing')) && !ride && Math.hypot(S.fx - S.x, S.fz - S.z) < 60;
  if (showHorse) { cam.yaw += angDiff(cam.yaw, S.yaw + 2.3) * Math.min(1, dt * 3); dist = 5.6; }
  if (ride && document.body.classList.contains('boxing')) { cam.yaw += angDiff(cam.yaw, S.yaw + 2.3) * Math.min(1, dt * 3); dist = 5.2; }   // Pony Box: visa hästen från sidan
  const dsg = designOn() ? designS : null;
  const px = !playing ? demo.x : dsg ? dsg.x : ride || showHorse ? S.x : S.fx, pz = !playing ? demo.z : dsg ? dsg.z : ride || showHorse ? S.z : S.fz, py = !playing ? demo.y : dsg ? heightAt(dsg.x, dsg.z) : ride || showHorse ? S.y : S.fy;
  focus.set(px, py, pz);
  let tgtY = ride ? 1.9 : showHorse ? 1.3 : 1.45;
  const st = playing && (inStudio() || !!dsg);
  if (st) { const person = !dsg && (curTab === 'rider' || !(ride || showHorse));
    cam.yaw = (dsg ? dsg.yaw : ride || showHorse ? S.yaw : S.fyaw) + Math.PI + studio.yaw; pitch = studio.pitch; const hub = curTab === 'hub' && !dsg; dist = (person ? (ride ? 4.3 : 3.5) : hub ? 5.4 : 5.9) * (vh > vw ? 1.35 : 1); tgtY = person ? (ride ? 2.05 : 0.95) : hub ? 1.55 : 1.2; }
  const bird = playing && birdOn() && !dsg;
  if (bird !== birdS.was) { if (bird) birdS.keep = cam.yaw; else cam.yaw = birdS.keep; birdS.was = bird; }
  let bx = px, by = py, bz = pz;
  const onFoot = playing && !ride && !showHorse && !menuOpen && !photo;
  if (onFoot) { const so = S.inside ? 0.22 : 0.42; bx -= Math.cos(cam.yaw) * so; bz += Math.sin(cam.yaw) * so; tgtY = 1.55; }   // kameran sitter snett bakom höger axel
  if (bird) { bx = YARDPOS.x; bz = YARDPOS.z - 4; by = heightAt(bx, bz); tgtY = 0; cam.yaw = birdS.yaw; pitch = birdS.pitch; dist = birdS.dist * (vh > vw && !layoutS.on ? 1.65 : 1); }
  // I utseendemenyn flyttas bilden så att häst eller ryttare hamnar mitt i den fria ytan bredvid menyn.
  { let ox = 0, oy = 0; if (!playing) { if (vh > vw) oy = vh * 0.24; else ox = -vw * 0.22; } else if (document.body.classList.contains('boxing')) ox = vw * 0.27; else if ((st || bird) && !layoutS.on) { const por = vh > vw, dr = $('.drawer'); if (dr) { if (por) oy = vh * 0.3; else ox = dr.offsetWidth / 2; } else if ($('.aboutc')) { if (por) oy = vh * 0.24; else ox = vw * 0.11; } else if (curTab === 'hub') { if (por) oy = vh * 0.24; else ox = -vw * 0.2; } else if (bird) oy = vh * 0.05; else if (por) oy = vh * 0.1; else { ox = -vw * 0.1; oy = vh * 0.13; } }
    studio.ox += (ox - studio.ox) * Math.min(1, dt * 8); studio.oy += (oy - studio.oy) * Math.min(1, dt * 8);
    if (Math.abs(studio.ox) > 0.5 || Math.abs(studio.oy) > 0.5) camera.setViewOffset(vw, vh, studio.ox, studio.oy, vw, vh); else if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
  cam.tgt.lerp(want.set(bx, by + tgtY, bz), cam.tgt.lengthSq() ? 1 - Math.exp(-dt * (bird || birdS.t > 0 ? 5 : onFoot ? 22 : 14)) : 1);
  birdS.t = bird ? 1 : Math.max(0, (birdS.t || 0) - dt);
  want.set(cam.tgt.x - Math.sin(cam.yaw) * dist * Math.cos(pitch), cam.tgt.y + dist * Math.sin(pitch) + 0.4, cam.tgt.z - Math.cos(cam.yaw) * dist * Math.cos(pitch));
  want.y = Math.max(want.y, nearTower(px, pz) || (caveK > 0 && caveAt(px, pz, py)) ? -99 : Math.max(heightAt(want.x, want.z, py), stenKamera(want.x, want.z, py)) + 0.7);
  siteCam(want, cam.tgt, px, pz, py, true); houseCam(want, cam.tgt);
  cam.pos.lerp(want, cam.pos.lengthSq() ? 1 - Math.exp(-dt * (bird || birdS.t > 0 ? 4 : onFoot ? 18 : 10)) : 1);
  siteCam(cam.pos, cam.tgt, px, pz, py); houseCam(cam.pos, cam.tgt);
  if (document.pointerLockElement === canvas && !onFoot) document.exitPointerLock();
  camera.position.copy(cam.pos); camera.lookAt(cam.tgt);
  // Kameran lutar sig lite in i svängen och gungar med i hästens steg.
  if (playing && ride && !menuOpen) { leanS = lerp(leanS, clamp(S.steer * Math.min(S.speed, 9) * 0.0032, -0.028, 0.028), Math.min(1, dt * 1.6)); camera.rotateZ(leanS); camera.position.y += horse.body.position.y * 0.6; }
  // Närbild över axeln när man klappar, matar eller borstar.
  const care = playing && !ride && S.react && !S.react.other && !menuOpen && !(S.react.nb && horse.skin);
  if (care) {
    const k = S.react.kind, a = k === 'feed' ? 1.65 : k === 'pat' ? 0.85 : 0, fy = k === 'feed' ? 1.5 : k === 'pat' ? 1.65 : 1.35;
    const tx = S.x + Math.sin(S.yaw) * a, tz = S.z + Math.cos(S.yaw) * a, dx = tx - S.fx, dz = tz - S.fz, dl = Math.hypot(dx, dz) || 1;
    want.set(S.fx - (dx / dl) * 0.5 + (dz / dl) * 0.8, S.fy + 1.78, S.fz - (dz / dl) * 0.5 - (dx / dl) * 0.8);
    careK = Math.min(1, careK + dt * 3);
    camera.position.lerp(want, careK); cam.tgt.lerp(want.set(tx, S.y + fy, tz), careK); camera.lookAt(cam.tgt);
  } else careK = Math.max(0, careK - dt * 3);
  // När man pratar med hästen, och den står still eller går sakta, flyttar kameran fram så att man ser dess ansikte och mun.
  { const on = playing && talkS.open && S.speed < 2 && !menuOpen && !care; talkS.camK = clamp((talkS.camK || 0) + (on ? dt * 2.2 : -dt * 3), 0, 1);
    if (talkS.camK > 0) { const e = talkS.camK * talkS.camK * (3 - 2 * talkS.camK), mo = horse.mouthPos(_tv), ey = horse.eyePos(_tv2), fx = Math.sin(S.yaw), fz = Math.cos(S.yaw);
      const mx = (mo.x + ey.x) / 2, my = (mo.y + ey.y) / 2, mz = (mo.z + ey.z) / 2;   // mitt i ansiktet, mellan ögon och mule
      want.set(mx + fx * 1.55 - fz * 1.25, my + 0.12, mz + fz * 1.55 + fx * 1.25); want.y = Math.max(want.y, heightAt(want.x, want.z, py) + 0.5);
      camera.position.lerp(want, e); cam.tgt.lerp(want.set(mx, my - 0.05, mz), e); camera.lookAt(cam.tgt); }
    if (talkS.open && talkS.el) { camera.updateMatrixWorld(); const hp = horse.eyePos(_tv); hp.y += 0.4; hp.project(camera); const bx = clamp((hp.x * 0.5 + 0.5) * vw, 170, vw - 170), by = clamp((-hp.y * 0.5 + 0.5) * vh, 150, vh - 200);
      talkS.el.box.style.left = bx.toFixed(0) + 'px'; talkS.el.box.style.top = (hp.z < 1 ? by : vh * 0.3).toFixed(0) + 'px'; } }
  if (playing && ryk.active) { rykDt = dt; ryk.camera(S, cam.tgt, rykClamp); } if (playing && sad.active) { rykDt = dt; sad.camera(S, cam.tgt, rykClamp); } { const kk = Math.max(ryk.k, sad.k, fin.k, nb.k, duscha.k), b = betesFlack(dt); if (kk > 0 || !b.q) GRASS_CLR.value.set(S.x, S.z, kk * 4.2); else GRASS_CLR.value.set(b.q.x, b.q.z, b.r); } if (playing && duscha.active) duscha.camera(S, cam.tgt, rykClamp); duscha.update(dt); nb.update(dt, S); if (playing) nb.camera(cam.tgt, nbClamp); if (playing && fin.active) fin.camera(S, cam.tgt, rykClamp); ryk.update(dt); sad.update(dt); fin.update(dt); if (playing && !nearOn() && !nb.on && tkShown !== tackMask()) dress();
  const pov = playing && !ryk.active && !sad.active && !fin.active && !nb.active && !duscha.active && cam.mode === 2 && !menuOpen && !care && careK === 0;
  riderHolder.visible = !pov && !nearOn() && Math.max(ryk.k, sad.k, fin.k, nb.k, duscha.k) < 0.3;
  if (pov) {
    const lp = 0.24 - cam.pitch, cy = Math.cos(lp);
    camera.position.set(px + Math.sin(ride ? S.yaw : cam.yaw) * 0.12, py + (ride ? 2.62 + horse.body.position.y : 1.58), pz + Math.cos(ride ? S.yaw : cam.yaw) * 0.12);
    cam.tgt.set(camera.position.x + Math.sin(cam.yaw) * cy, camera.position.y + Math.sin(lp) - (ride ? 0.12 : 0), camera.position.z + Math.cos(cam.yaw) * cy);
    camera.lookAt(cam.tgt); cam.pos.copy(camera.position);
  }
  // Blicken mot himlen. I menyer, närbilder och inomhus styr spelet kameran, och då sänks den.
  if (!playing || menuOpen || photo || st || bird || showHorse || care || talkS.open || S.inside || ryk.active || sad.active || fin.active || nb.active || duscha.active) cam.pitch = Math.max(cam.pitch, LOW);
  upS = pov ? 0 : lerp(upS, Math.max(0, LOW - cam.pitch), 1 - Math.exp(-dt * 18));
  if (upS > 0.001) camera.rotateX(upS);
  const fov = 55 + (ride ? S.speed * 0.9 : 0);
  camKick = Math.max(0, camKick - dt * 2.2); camShake = Math.max(0, camShake - dt * 2.5);
  const fovK = fov - Math.sin(camKick * Math.PI) * 3.5;
  if (Math.abs(camera.fov - fovK) > 0.05) { camera.fov = lerp(camera.fov, fovK, Math.min(1, dt * (camKick ? 14 : 3))); camera.updateProjectionMatrix(); }
  if (camShake > 0) { camera.position.x += Math.sin(performance.now() * 0.06) * 0.05 * camShake; camera.position.y += Math.cos(performance.now() * 0.075) * 0.04 * camShake; }
  if (photo) {
    const c = Math.cos(photo.pitch);
    camera.position.set(px - Math.sin(photo.yaw) * photo.dist * c, py + 1.4 + photo.dist * Math.sin(photo.pitch), pz - Math.cos(photo.yaw) * photo.dist * c);
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z, py) + 0.4);
    camera.lookAt(px, py + 1.3, pz); riderHolder.visible = true;
  }
  // Kameran nickar lite i hoppet: uppåt i avstampet och nedåt i landningen.
  if (playing && S.jump && !care) { camera.rotateX(0.06 * Math.cos(Math.PI * S.jump.t) * Math.sin(Math.PI * Math.min(1, S.jump.t * 1.2))); camera.position.y += Math.sin(Math.PI * S.jump.t) * 0.12; }
  const indoorNow = !!(game && game.S.inside); indoorK += ((indoorNow ? 1 : 0) - indoorK) * Math.min(1, dt * 2.2); caveK += ((playing ? game.S.cave : 0) - caveK) * Math.min(1, dt * 4);
  world.lantern.visible = caveK > 0.04 && !(lyktaPa && save.lykta);
  const wx = { ...weather.state(), px: renderer.domElement.height, indoor: Math.max(indoorK, caveK), room: caveK > indoorK || !!(game && game.S.inside), cave: caveK, stones: playing ? game.S.ring : null }, indoors = Math.max(indoorK, caveK) > 0.5;
  updateLife(dt, px, pz, wx, indoors);
  world.update(dt, tod, focus, camera.position, wx, camera); updateGrade(tod, !!S.inside); weather.update(dt, camera.position, Math.min(1, world.sun.intensity / 3), wx.haze, indoors, renderer.getPixelRatio() * vh / 620, world.sun.color);
  if (!photo) fyrverkeri.update(camera, renderer, { tod, hide: Math.max(indoorK, caveK), haze: wx.haze + (wx.veil || 0), sound: playing, hemi: world.hemi, horizon: scene.fog.color, yaw: cam.yaw, dt });
  interiors.update(dt, playing ? S.inside : null);
  {
    const ch = playing ? S.charge : -1, ring = $('#charge');
    if ((ch >= 0) !== chargeOn) { chargeOn = ch >= 0; ring.classList.toggle('on', chargeOn); }
    if (chargeOn) { const u = Math.min(1, ch / CHARGE_T); chargeArc.style.strokeDasharray = `${276.5 * u} 276.5`; chargeArc.style.stroke = Math.abs(u - 0.5) < 0.045 ? '#7bd35a' : u >= 1 ? '#e06a4a' : '#ffffff'; ring.classList.toggle('hit', Math.abs(u - 0.5) < 0.045); }
  }
  updateNpcs(dt, px, pz); updateLyktor(dt); updateUpptack(dt, px, pz, ride ? S.speed : S.fspeed); updateFol(dt, px, pz);
  animals.update(dt, px, pz, ride ? S.speed : S.fspeed, tod, Z.lake);
  if (!playing || !S.inside) birds.update(dt, px, pz, ride ? S.speed : S.fspeed, () => playing && sfx('flutter'));
  shoeGroup.children.forEach((g, i) => { const bob = Math.sin(T * 1.8 + i) * 0.14; g.children[0].rotation.y = T * 1.5 + i; g.children[0].position.y = bob; g.children[1].position.y = bob; g.children[1].scale.setScalar(g.userData.k * (2.3 + 0.35 * Math.sin(T * 3.1 + i * 1.7))); });
  groomT -= dt; if (groomT < 0) { groomT = 20; groomTick(); }
  updateDesign(dt); updateLayout(); updateGroom(dt); updateVillagers(dt); updateMenu(dt);
  updateFades(dt, T); updateBoxFx(dt, T); updateRare(dt); updateRainbow(dt);
  for (const h of hearts) { h.t += dt / 1.5; const v = h.t > 0 && h.t < 1; h.s.visible = v; if (v) { h.s.position.set(h.x, h.y + h.t * 1.3, h.z); h.s.material.opacity = 1 - h.t * h.t; } }
  if (playing) {
    if (!photo) updateHud(dt); { const px = ride ? S.x : S.fx, pz = ride ? S.z : S.fz, rv = S.inside ? null : riverAt(px, pz), dusk = smooth(0.8, 0.93, tod), fo = forestAt(px, pz);
      const wat = S.inside ? 0 : Math.max(1 - smooth(Z.lake.r - 5, Z.lake.r + 45, Math.hypot(px - Z.lake.x, pz - Z.lake.z)), rv ? 1 - smooth(4, 40, rv.d) : 0, landWater(px, pz));
      tideHud(px, pz); ambience(dt, ride ? S.speed : 0, { water: wat * (1 - S.cave), dusk, forest: fo > 0.58, ...placeEnv(px, pz, S) });
      updateHome(dt, px, pz, T);
      updateCull(dt);
      alive.uK.value = renderer.domElement.height * 0.42; spar.update(dt, camera.position.x, camera.position.z); snoYr(dt); stank.update(dt, renderer.domElement.height * 0.5 / Math.tan(camera.fov * Math.PI / 360), 0.35 + 0.65 * Math.min(1, world.sun.intensity / 3));
      if (!S.inside) { alive.update(dt, camera.position, { forest: fo, dusk, water: Math.min(1, wat), meadow: Math.hypot(px - Z.meadow.x, pz - Z.meadow.z) < Z.meadow.r + 20 || !!bloomAt(px, pz) }, T); if (!photo) updateArea(dt, px, pz); updateMoon(dt, px, pz); fogT -= dt; if (fogT <= 0) { fogT = 0.6; reveal(px, pz); updateBoards(); } } }
    updateGhosts(dt); sendPresence();
    saveT += dt;
    if (saveSoonT > 0) { saveSoonT -= dt; if (saveSoonT <= 0) saveNow(); }
    if (saveT > 20) saveNow();
    if (!fpsDone && !ro.on && T > 3) { fpsAcc += dt; fpsN++; if (fpsN > 240) { fpsDone = true; if (fpsN / fpsAcc < 27 && (pixelRatio > 1 || q.shadow)) { HORSE_OPT.blob = true; pixelRatio = Math.min(pixelRatio, 1); resize(); world.sun.castShadow = false; } else if (fpsN / fpsAcc < 22) { pixelRatio = 0.75; resize(); } } }
  }
}
function saveNow() { if (!game) return; saveT = 0; saveSoonT = -1; game.syncSave(); saveGame(save); }
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
addEventListener('pagehide', saveNow);
let last = performance.now(), loop = true, mater = false;
function adaptRes(now) {
  // Spelet mäter sin egen bildfrekvens i verklig tid och håller den jämn i tre steg: först sänks upplösningen, sedan tonas vattnets spegling bort,
  // sist de dyra effekterna (kontaktskuggor, sken och solstrålar). Ljus och färgton är desamma i alla stegen. Går det bra länge nog kommer allt tillbaka i omvänd ordning,
  // men orkar datorn inte med det väntar spelet längre och längre innan det provar igen. Den som ändå ligger under 30 bilder
  // per sekund får ännu lite lägre upplösning. Efterbehandlingen stängs aldrig av helt: då måste grafikkortet bygga om alla sina program, och spelet stannar i flera sekunder. Hjälper inget (till exempel när
  // skärmen själv är låst till 30 bilder per sekund) går allt tillbaka och anpassningen stängs av.
  const d = now - dyn.last; dyn.last = now; if (!playing || ro.on || document.hidden || d <= 0 || d > 250) { dyn.acc = dyn.n = 0; return; }
  dyn.acc += d; dyn.n++; if (dyn.acc < 1500) return; const fps = (dyn.n * 1000) / dyn.acc; dyn.acc = dyn.n = 0; dyn.fps = fps;
  if (dyn.show) fpsBox.textContent = `${Math.round(fps)} fps · ${Math.round(dyn.k * 100)} % · ${qName}${dyn.fx ? ' −' + dyn.fx : ''}`;
  if (navigator.webdriver) return;
  // Har anpassningen gett upp men spelet sedan blir klart trögare, till exempel för att telefonen har blivit varm, tas den i bruk igen.
  if (dyn.capped) { if (fps > dyn.fps0 - 6 || fps >= 43) return; dyn.capped = false; dyn.k = 0.72; dyn.fx = 2; dyn.upT = 0; dyn.wait = 48; resize(); return; }
  if (fps < 43) { dyn.upT = 0; dyn.good = 0; dyn.bad++; if (dyn.upAt && now - dyn.upAt < 40000) { dyn.upAt = 0; dyn.wait = dyn.wait < 48 ? dyn.wait * 4 : Infinity; }
    if (dyn.k > 0.72) { if (dyn.k === 1 && !dyn.fx) dyn.fps0 = fps; dyn.k = Math.max(0.72, dyn.k - 0.07); resize(); }
    else if (dyn.fx < 2) dyn.fx++;
    else if (dyn.fx === 2) { if (fps >= 28 && Math.abs(fps - dyn.fps0) < 3) { dyn.capped = true; dyn.k = 1; dyn.fx = 0; resize(); } else if (fps < 30) { dyn.fx = 3; dyn.k = 0.6; resize(); } }
    // Går det trögt länge på automatiskt läge börjar spelet ett steg lägre nästa gång.
    // Är det riktigt trögt väntar det inte lika länge, och säger till: då hjälper det att ladda om. Den nivå man har valt själv ändras aldrig.
    if (fps < 24) dyn.slow = (dyn.slow || 0) + 1; else dyn.slow = 0;
    if ((dyn.bad === 14 || dyn.slow === 9) && !QUAL[qPref] && qName !== 'low') setPref('ponyworld.qhint', qName === 'high' ? 'med' : 'low');
    if (dyn.slow === 9 && !dyn.sagt && qName !== 'low' && !QUAL[qPref]) { dyn.sagt = true; toast('Grafiken är för tung för den här enheten. Ladda om sidan, så startar spelet med lättare grafik.', 7000); } }
  else if (fps > 57) { dyn.bad = 0; if ((dyn.fx || dyn.k < 1) && ++dyn.upT >= dyn.wait) { dyn.upT = 0; dyn.upAt = now; if (dyn.fx > 0) { if (dyn.fx-- === 3) { dyn.k = 0.72; resize(); } } else if (dyn.k < 1) { dyn.k = Math.min(1, dyn.k + 0.07); resize(); } }
    // Flyter det på i full upplösning i två minuter på automatiskt läge provar spelet ett steg högre nästa gång.
    if (dyn.k === 1 && !dyn.fx && ++dyn.good === 80 && !QUAL[qPref] && qName !== 'high') setPref('ponyworld.qhint', qName === 'low' ? 'med' : 'high'); }
  else dyn.upT = 0;
}
// Lugnt är det när hästen och ryttaren står still, kameran inte rör sig och ingen har rört skärmen på en stund. I menyerna räcker en kort stund.
const ro = { act: 0, on: false, p: new THREE.Vector3(), q: new THREE.Quaternion() };
for (const e of ['pointerdown', 'pointermove', 'keydown', 'keyup', 'wheel', 'touchstart', 'touchmove']) addEventListener(e, () => { ro.act = performance.now(); ro.on = false; }, { passive: true, capture: true });
function lugn(now) {
  const S = playing && game ? game.S : null; if (!S) return ro.on = false;
  if (!menuOpen && ((S.mode === 'ride' ? S.speed : S.fspeed) > 0.05 || S.jump || S.auto || photo || input.mx || input.my)) ro.act = now;
  const c = camera; if (!menuOpen && (ro.p.distanceToSquared(c.position) > 4e-5 || Math.abs(ro.q.dot(c.quaternion)) < 0.9999995)) ro.act = now;
  ro.p.copy(c.position); ro.q.copy(c.quaternion); return ro.on = now - ro.act > (menuOpen ? 400 : 1500);
}
const fpsBox = (() => { const b = el('div'); b.id = 'fpsBox'; b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:60;padding:4px 8px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;font:700 12px/1.2 monospace;pointer-events:none'; b.style.display = dyn.show ? '' : 'none'; document.body.append(b); return b; })();
function frame(now) {
  if (!loop) { adaptRes(now); return; }
  requestAnimationFrame(frame); if (mater) return;
  // Telefoner med 120 Hz-skärm vill ha dubbelt så många bilder som andra. Det syns knappt, men gör telefonen varm, så där ritas varannan: 60 bilder per sekund, som på alla andra.
  if (touch && now - last < 10.6) return;
  // Händer inget räcker 30 bilder per sekund: då ritas hälften så många bilder, och telefonen får vila. Vid minsta beröring är det 60 igen.
  if (lugn(now) && now - last < 28) return;
  adaptRes(now);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (dt > 0) { tick(dt); lightFx(dt); forbered.step(dt, playing); draw(); }
}
// Programmen för det man inte har sett än byggs bakom startskärmen, så att spelet inte hackar till när det dyker upp.
const forbered = buildForbered(renderer, scene, camera, () => (post ? post.target : null));
// Mättestet (?test=grafik): väntar tills man har ridit in och grafiken är förberedd, och mäter sedan på platsen där man står.
function startMatning() {
  const visa = matRuta(() => `${qName} ${renderer.domElement.width}x${renderer.domElement.height} · ${renderer.info.programs.length} program`), k0 = dyn.k, fx0 = dyn.fx, vanta = setInterval(() => { if (!playing || forbered.left) return; clearInterval(vanta); mater = true; dyn.k = 1; dyn.fx = 0; dyn.fine = dyn.refl = 1; resize();
    const ett = () => { tick(1 / 60); renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled; lightFx(1 / 60); draw(); };
    mat({ renderer, scene, frame: ett, scale: v => { dyn.k = v; resize(); }, effects: on => { dyn.fx = on ? 0 : 2; dyn.fine = on ? 1 : 0; dyn.refl = 1; }, far: on => { if (world.fjarr) world.fjarr.on = on; }, mirror: on => { dyn.fx = on ? 0 : 1; dyn.refl = on ? 1 : 0; }, onStep: visa })
      .then(ut => visa(ut, '')).catch(e => visa([], 'fel ' + e.message)).finally(() => { dyn.k = k0; dyn.fx = fx0; resize(); mater = false; last = performance.now(); }); }, 500);
}
if (MATNING) startMatning();
// Den första bilden ritas när startskärmen syns och grafikkortet har byggt det som behövs. Förut stod allt stilla under tiden.
let redo = false, kortet = () => {}; const kortP = new Promise(r => { kortet = r; setTimeout(r, 2500); });
const forstaBilden = (async () => { await kortP; await andas(0.95, 3); canvas.style.opacity = 0; tick(1 / 60); lightFx(1 / 60); await forbered.forst(); last = performance.now(); redo = true; canvas.style.transition = 'opacity .5s'; canvas.style.opacity = 1; requestAnimationFrame(frame); setTimeout(() => ryk.hander(), 700); })();

// ---------- Konto och start ----------
// Trycker man innan världen är klar visas stapeln igen, och man kommer in så fort det går.
function begin(data) {
  if (redo) return rid(data);
  helskarm(); initAudio(); resumeAudio(); for (const id of ['#acctBack', '#acctNew']) $(id).classList.add('hide'); $('#acctLoading').classList.remove('hide'); forstaBilden.then(() => rid(data));
}
// På mobil ska spelet fylla hela skärmen. Android går i helskärm direkt, men bara i samma stund som man trycker.
function helskarm() {
  const de = document.documentElement, standalone = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if (touch && de.requestFullscreen && !document.fullscreenElement && !standalone) { try { const pr = de.requestFullscreen({ navigationUI: 'hide' }); if (pr && pr.then) pr.then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* stöds inte */ } }).catch(() => {}); } catch (e) { /* stöds inte */ } }
}
function rid(data) {
  save = data; if (!save.tal) save.tal = rollTalents(seedOf(save.horseName + ':' + (save.username || '') + ':' + (save.hid || 0))); applyLook(); refreshWild(); groomTick();
  // På mobil ska spelet fylla hela skärmen. Android går i helskärm direkt. På iPhone tillåter webbläsaren inte det,
  // så där visas ett tips om att lägga spelet på hemskärmen, vilket öppnar det utan webbläsarens fält.
  if (touch) {
    const de = document.documentElement, standalone = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    helskarm();
    if (!de.requestFullscreen && !standalone && pref('ponyworld.a2hs', '') !== '1') { setPref('ponyworld.a2hs', '1'); setTimeout(() => toast('För helskärm på iPhone: tryck på Dela och välj Lägg till på hemskärmen.'), 6000); }
  }
  game = createGame(save, cb); playing = true; cam.pos.set(0, 0, 0); cam.tgt.set(0, 0, 0); studio.ox = studio.oy = 0;
  if (home.inside(game.S.x, game.S.z)) { homeS.in = true; homeS.owner = save.username; } refreshHome();
  setTimeout(() => { sfx('whinny'); horse.emote('happy', 2.2); }, 900);   // hästen hälsar när du kommer lastMode = 'ride'; cam.off = 0; cam.idle = 9;
  $('#start').classList.add('hide'); $('#hud').classList.remove('hide');
  $('#horseName').textContent = save.horseName;
  initAudio(); resumeAudio(); canvas.focus(); saveNow();
  createNet({ friends: save.friends, auth: () => getAuth() }).then(n => { net = n; if (net && homeS.in && accountMode() === 'server') net.join('h-' + homeS.owner.toLowerCase()); if (net) net.onSay(hearChat); if (net) net.onEvent(ev => {
    if (ev.t === 'closed' && homeS.in) { leaveHome('Stallet är stängt för besök just nu.'); return; }
    // Servern säger nej till en hästsko som någon annan redan hunnit ta, eller som inte fanns.
    if (ev.t === 'nopick' && lastPick && lastPick.id === ev.id) { save.shoes = Math.max(0, save.shoes - lastPick.v); lastPick = null; toast('Någon annan hann före till den hästskon.'); cb.saveSoon(); } }); });
  for (const id of save.found) world.hideFind(id);
  toast(`Välkommen, ${save.username}! ${save.horseName} väntar på dig.`);
}
async function boot(hotData) {
  const inName = $('#inName'), inHorse = $('#inHorse'), msg = $('#startMsg'), note = $('#modeNote');
  if (hotData && hotData.n) inName.value = hotData.n;
  if (hotData && hotData.h) inHorse.value = hotData.h;
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ n: inName.value, h: inHorse.value }));
  // Språket går att byta redan här. Den som inte kan svenska ska inte behöva leta i en meny först.
  { const ls = el('select'); for (const [v, t] of LANGS) { const o = document.createElement('option'); o.textContent = t; o.value = v; ls.append(o); } ls.value = getLang(); ls.setAttribute('aria-label', tr('Språk')); ls.addEventListener('change', () => setLanguage(ls.value)); $('#startLang').replaceChildren(icon('globe'), ls); $('#btnSwap').prepend(icon('invite')); }
  const acct = await kontoP;
  $('#acctLoading').classList.add('hide'); setTimeout(kortet);
  // Med egen server sparas allt på kontot. Den som inte har valt konto än behöver ingen text.
  note.textContent = acct.mode === 'server' && !(acct.data && acct.data.username) ? '' : tr(acct.mode === 'local' ? 'Du är inte inloggad. Spelet sparas därför bara i den här webbläsaren.' : 'Din häst och allt du gör sparas på ditt konto.');
  if (acct.data && acct.data.username) {
    if (acct.data.look) { horse.setLook(acct.data.look, 55, true); rider.setLook(acct.data.look); }
    $('#acctBack').classList.remove('hide');
    $('#welcome').textContent = tr(`Välkommen tillbaka, ${acct.data.username}!`);
    $('#btnContinue').addEventListener('click', () => begin(acct.data));
    if (acct.mode !== 'server') return;
    // Byt konto: samma formulär som för den som är ny. Det gamla kontot är kvar tills man har loggat in på ett annat.
    const swap = on => { $('#acctBack').classList.toggle('hide', on); $('#acctNew').classList.toggle('hide', !on); msg.textContent = ''; if (on) $('#tabLogin').click(); };
    $('#btnSwap').classList.remove('hide'); $('#btnSwap').addEventListener('click', () => swap(true));
    $('#btnSwapBack').classList.remove('hide'); $('#btnSwapBack').addEventListener('click', () => swap(false));
  } else $('#acctNew').classList.remove('hide');
  // Med egen server: konto med användarnamn och lösenord, så att hästen följer med mellan enheter.
  let loginMode = false; const srv = acct.mode === 'server', inPass = $('#inPass');
  // Två tydliga lägen: nytt konto eller logga in. Rubriker, fält och knapp byts efter läget.
  if (srv) { $('#passRow').classList.remove('hide'); $('#acctTabs').classList.remove('hide');
    const setMode = login => { loginMode = login; $('#tabNew').classList.toggle('on', !login); $('#tabLogin').classList.toggle('on', login); $('#horseRow').classList.toggle('hide', login); $('#okRow').classList.toggle('hide', login);
      $('#lblName').textContent = tr(login ? 'Ditt användarnamn' : 'Välj ett användarnamn'); $('#lblPass').textContent = tr(login ? 'Ditt lösenord' : 'Välj ett lösenord'); inName.placeholder = login ? '' : tr('3–16 tecken'); inPass.placeholder = login ? '' : tr('Minst 6 tecken'); inPass.autocomplete = login ? 'current-password' : 'new-password';
      $('#btnCreate').textContent = tr(login ? 'Logga in' : 'Skapa konto'); msg.textContent = ''; };
    $('#tabNew').addEventListener('click', () => setMode(false)); $('#tabLogin').addEventListener('click', () => setMode(true)); setMode(false); }
  $('#acctNew').addEventListener('submit', async e => {
    e.preventDefault();
    if (!loginMode && !$('#inOk').checked) { msg.textContent = tr('Kryssa i rutan först: du behöver vara 13 år eller ha en förälders godkännande.'); return; }
    if (srv) { const name = inName.value.trim(), pass = inPass.value, btn = $('#btnCreate');
      if (!validName(name)) { msg.textContent = tr('Användarnamnet ska vara 3–16 tecken: bokstäver, siffror eller _.'); return; }
      if (pass.length < 6) { msg.textContent = tr('Lösenordet ska vara minst 6 tecken.'); return; }
      btn.disabled = true; msg.textContent = ''; const res = await serverAuth(loginMode ? 'login' : 'register', name, pass); btn.disabled = false;
      if (!res.ok) { msg.textContent = tr(res.reason); return; }
      const data = res.save || acct.local || defaultSave(); data.username = name; if (!res.save) data.horseName = inHorse.value.trim().slice(0, 16) || 'Stjärna';
      begin(data); return; }
    const name = inName.value.trim(), hn = inHorse.value.trim().slice(0, 16) || 'Stjärna', btn = $('#btnCreate');
    if (!validName(name)) { msg.textContent = tr('Användarnamnet ska vara 3–16 tecken: bokstäver, siffror eller _.'); return; }
    btn.disabled = true; msg.textContent = '';
    const res = await claimUsername(name);
    btn.disabled = false;
    if (!res.ok) { msg.textContent = res.reason; return; }
    const data = acct.local || defaultSave();
    data.username = name; data.horseName = hn;
    begin(data);
  });
}
{
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(d => boot(d || {})); else boot((hot && hot.data) || {});
}
// För test: stega spelet utan att vänta på riktiga bildrutor.
window.__pw = { goHome, folS, folTick, folStart, ridDjur, RARE, vildSpar, upptack, uppS, visaTanke, nastaTanke, world, ro, lugn, spar, stank, lyktaVaxla, lyktaPa: () => lyktaPa, swapHorse, nature: () => mySigns().N, get signs() { return mySigns(); }, get sad() { return sad; }, get ryk() { return ryk; }, get wash() { return duscha; }, tracksView, life, lifeView, lifeClock, get wHere() { return wHere; }, lifeLib: { WET, HERDS, SKY, MARKET, areaNow: areaSky, weatherHere, FOLD, FLOCK, STALLS, boatAt, BOATS, wagonAt, REINDEER, MOOSE, SEALS, WSTOPS, WPERIOD, marketWeek }, openMenu, act, actionList, villagers, scene, camera, THREE, heightAt, renderer, musicState, get net() { return net; }, npcs, wildS, Zlake: Z.lake, tagTest(x, z, y, n, s, lv) { const t = nameTag(n, s); drawTag(t, n, s, lv); t.position.set(x, heightAt(x, z) + y, z); scene.add(t); return t; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, q: qName, pr: pixelRatio }), ghosts, horse, home, shoeGroup, studio, startTravel, TRAVEL, get auto() { return auto; }, applyLook, get game() { return game; }, get save() { return save; }, cam, begin, openMenu, closeMenu,
  RB, rainbowAt, lightFx, rare: () => npcs.filter(n => n.rare), stop() { loop = false; }, step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); }, render() { world.see(camera); draw(); }, weather, setTod(v) { tod = todTest = v; } };
Object.assign(window.__pw, { dyn, adaptRes, forbered, fyrverkeri });

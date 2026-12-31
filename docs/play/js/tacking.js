// Sadla på och av för hand. Varje handgrepp är ett drag: man följer pilen på skärmen, och saken följer med på plats.
// Man står på hästens vänstra sida, som på riktigt. Ordningen är schabrak, sadel, gjord i tre hål och sedan träns. Av går det i omvänd ordning.
import * as THREE from 'three';
import { TK } from './tackmesh.js?v=1798720788';
import { icon } from './icons.js?v=1798720788';
import { clamp, lerp, smooth } from './util.js?v=1798720788';

const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const svg = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const SIDE = { yaw: 1.42, y: 1.36, z: -0.02, d: 2.35, h: 0.45 }, LOW = { yaw: 1.4, y: 1.24, z: 0.1, d: 1.85, h: 0.1 }, HEAD = { yaw: 1.12, head: true, d: 1.45, h: 0.08 }, FRONT = { yaw: 0.75, y: 1.3, z: 0.25, d: 2.7, h: 0.2 };
// a och b: var draget börjar och slutar på hästen. set(P, k): hur sakerna ligger när draget är k klart, 0 till 1.
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), arc = (from, k) => { const e = smooth(0, 1, k); return [from[0] * (1 - e), from[1] * (1 - e) + Math.sin(Math.PI * e) * 0.16, from[2] * (1 - e)]; };
const STEPS = {
  pad: { t: 'Lägg schabraket på manken, lite för långt fram.', cam: SIDE, a: [0.75, 1.0, 0.32], b: [0.12, 1.74, 0.16], on: TK.pad, set: (P, k) => { P.pad = mix(arc([0.62, -0.5, 0.16], k), [0, 0, 0.17], smooth(0.3, 1, k)); if (k < 1) P.pad = mix(P.pad, [P.pad[0], P.pad[1] + 0.03, 0.17], k); P.ps = 0.16; }, snd: 'soft2' },
  slide: { t: 'Dra det bakåt på plats, så att håren ligger åt rätt håll.', cam: SIDE, a: [0.3, 1.52, 0.3], b: [0.3, 1.52, -0.16], set: (P, k) => { P.pad = [0, 0.03 * (1 - k * k), 0.17 * (1 - k)]; P.ps = 0.16 * (1 - k * k); }, snd: 'stroke' },
  saddle: { t: 'Lyft på sadeln och lägg ner den mjukt.', cam: SIDE, a: [0.8, 1.05, -0.05], b: [0.1, 1.82, -0.05], on: TK.saddle, set: (P, k) => { P.saddle = arc([0.72, -0.45, 0], k); }, snd: 'saddle' },
  g1: { t: 'Spänn gjorden ett hål. Den ska dras åt i omgångar.', cam: LOW, a: [0.3, 0.98, 0.14], b: [0.32, 1.42, 0.12], on: TK.girth, set: (P, k) => { P.girth = 1 - k * 0.45; }, snd: 'buckle' },
  g2: { t: 'Ett hål till. Vänta in hästen.', cam: LOW, a: [0.3, 0.98, 0.14], b: [0.32, 1.42, 0.12], set: (P, k) => { P.girth = 0.55 - k * 0.35; }, snd: 'buckle' },
  g3: { t: 'Känn efter att två fingrar får plats, och dra sista hålet.', cam: LOW, a: [0.3, 0.98, 0.14], b: [0.32, 1.42, 0.12], set: (P, k) => { P.girth = 0.2 * (1 - k); }, snd: 'buckle' },
  bit: { t: 'För upp bettet till mulen. Hästen öppnar munnen själv.', cam: HEAD, a: 'under', b: 'mouth', set: (P, k) => { P.b = k > 0.8 ? 0.7 : 0; P.hang = k <= 0.8; }, snd: 'bit' },
  poll: { t: 'Dra nackstycket upp bakom öronen.', cam: HEAD, a: 'mouth', b: 'poll', on: TK.bridle, set: (P, k) => { P.b = k > 0.85 ? 1 : 0.7; }, snd: 'leather' },
  lock: { t: 'Dra fram pannluggen så att den inte ligger i kläm.', cam: HEAD, a: 'poll', b: 'brow', set: P => { P.b = 1; }, snd: 'stroke' },
  offb: { t: 'Dra nackstycket framåt över öronen, så släpper hästen bettet.', cam: HEAD, a: 'poll', b: 'mouth', off: TK.bridle | TK.wraps, set: (P, k) => { P.b = k > 0.85 ? 0 : k > 0.35 ? 0.7 : 1; }, snd: 'bit' },
  offg: { t: 'Lossa gjorden.', cam: LOW, a: [0.32, 1.42, 0.12], b: [0.3, 0.98, 0.14], off: TK.girth, set: (P, k) => { P.girth = k; }, snd: 'buckle' },
  offs: { t: 'Lyft av sadeln mot dig.', cam: SIDE, a: [0.12, 1.8, -0.05], b: [0.8, 1.1, -0.05], off: TK.saddle, set: (P, k) => { P.saddle = arc([0.72, -0.45, 0], 1 - k); }, snd: 'leather' },
  offp: { t: 'Ta av schabraket.', cam: SIDE, a: [0.2, 1.66, -0.05], b: [0.8, 1.05, -0.05], off: TK.pad, set: (P, k) => { P.pad = arc([0.62, -0.5, 0], 1 - k); }, snd: 'stroke' },
  rug: { t: 'Sväng upp täcket över ryggen.', cam: FRONT, a: [0.8, 0.95, 0.3], b: [0.1, 1.76, 0.2], on: TK.rug, set: (P, k) => { P.rug = arc([0.7, -0.5, 0], k); P.rug[2] += 0.16; P.open = 1; }, snd: 'soft2' },
  rugs: { t: 'Dra det bakåt så att håren ligger rätt.', cam: FRONT, a: [0.34, 1.5, 0.36], b: [0.34, 1.5, -0.2], set: (P, k) => { P.rug = [0, 0, 0.16 * (1 - k)]; P.open = 1; }, snd: 'stroke' },
  buck: { t: 'Knäpp remmen över bringan.', cam: FRONT, a: [0.34, 1.1, 0.44], b: [0, 1.1, 0.8], set: (P, k) => { P.open = k < 0.85 ? 1 : 0; }, snd: 'buckle' },
  offr: { t: 'Knäpp upp täcket och dra av det bakåt.', cam: FRONT, a: [0.3, 1.5, 0.3], b: [0.5, 1.3, -0.95], off: TK.rug, set: (P, k) => { P.open = 1; P.rug = [0.25 * k, 0.05 * Math.sin(3 * k) - 0.3 * k * k, -0.75 * k]; }, snd: 'stroke' } };
const LIST = { on: ['pad', 'slide', 'saddle', 'g1', 'g2', 'g3', 'bit', 'poll', 'lock'], off: ['offb', 'offg', 'offs', 'offp'], rug: ['rug', 'rugs', 'buck'], unrug: ['offr'] };

export function createTacking(o) {
  const { camera, canvas, horse, sfx, tr } = o, G = { on: false, k: 0, t: 0, mode: 'on', list: [], i: 0, prog: 0, back: 0, wait: 0, mask: 0, start: 0, ptr: null, cy: 1.42, cd: 2.3, zoom: 1, hint: 0, A: [0, 0], B: [0, 0] };
  const tgt = new THREE.Vector3(), want = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), C = { x: 0, y: 1.4, z: 0, d: 2.3, h: 0.4, yaw: 1.4, init: false };
  const ui = el('div', 'hide'); ui.id = 'tacking'; const top = el('div', 'gtop'), title = el('div', 'gmeter'), ttl = el('span'), dots = el('i', 'tdots'), hint = el('div', 'ghint'), quick = el('button', 'gside'), done = el('button', 'gdone'); title.append(ttl, dots); top.append(title, hint);
  const S = svg('svg', { class: 'tarrow' }), line = svg('path', { class: 'tl' }), tip = svg('path', { class: 'th' }), dot = svg('circle', { r: 21, class: 'td' }), ring = svg('circle', { r: 27, class: 'tr' }); S.append(line, tip, ring, dot);
  quick.append(icon('bolt'), el('span')); ui.append(S, top, quick, done); document.body.append(ui); quick.addEventListener('click', () => api.quick()); done.addEventListener('click', () => api.end());

  // Tränset som man håller i handen: bett med ringar, sidstycken och nackstycke.
  const hang = new THREE.Group(), hangM = new THREE.MeshStandardMaterial({ roughness: 0.55 }), steel = new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 0.7, roughness: 0.3 }), w2 = new THREE.Vector3();
  { const tube = (p, r, m) => hang.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), 28, r, 6), m)); tube([[0.085, 0, 0], [0.1, 0.2, -0.05], [0.075, 0.42, -0.1], [0, 0.5, -0.12], [-0.075, 0.42, -0.1], [-0.1, 0.2, -0.05], [-0.085, 0, 0]], 0.0095, hangM); tube([[0.093, 0.1, -0.02], [0.06, 0.12, 0.09], [0, 0.125, 0.12], [-0.06, 0.12, 0.09], [-0.093, 0.1, -0.02]], 0.0085, hangM); tube([[0.09, 0.34, -0.08], [0.05, 0.36, 0], [0, 0.365, 0.02], [-0.05, 0.36, 0], [-0.09, 0.34, -0.08]], 0.0085, hangM); tube([[-0.085, 0, 0], [0, 0, 0.018], [0.085, 0, 0]], 0.007, steel);
    for (const x of [-0.09, 0.09]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 18), steel); r.position.set(x, 0, 0); r.rotation.y = Math.PI / 2; hang.add(r); } hang.visible = false; o.scene.add(hang); }

  // Punkter på hästen, i världen. Huvudets punkter följer med när hästen rör sig.
  function point(p, out) { if (typeof p !== 'string') return horse.body.localToWorld(out.set(p[0], p[1], p[2]));
    horse.mouthPos(out); if (p === 'mouth') return out; const e = horse.eyePos(w), dx = e.x - out.x, dy = e.y - out.y, dz = e.z - out.z; if (p === 'poll') return out.set(e.x + dx * 0.55, e.y + dy * 0.55 + 0.02, e.z + dz * 0.55); if (p === 'brow') return out.set(e.x - dx * 0.25, e.y - dy * 0.1 + 0.05, e.z - dz * 0.25); return out.set(out.x - dx * 0.35, out.y - 0.3, out.z - dz * 0.35); }
  function screen(p, out) { point(p, v).project(camera); const r = canvas.getBoundingClientRect(); out[0] = r.left + (v.x * 0.5 + 0.5) * r.width; out[1] = r.top + (-v.y * 0.5 + 0.5) * r.height; return out; }
  const step = () => STEPS[G.list[G.i]];
  function pose(k) { const P = { girth: 0, b: G.mask & TK.bridle ? 1 : 0 }; if (G.list[G.i] === 'g1' && k === 0) P.girth = 1; const s = step(); if (s) s.set(P, k); horse.tackPose(P); hang.visible = !!P.hang;
    if (P.hang) { point('under', w2); point('mouth', v); hang.position.lerpVectors(w2, v, Math.min(1, k * 1.15)); hang.rotation.set(0, horse.root.rotation.y, 0); hangM.color.set(o.bridle()); } }
  function look(m) { if (m === G.shown) return; G.shown = m; o.dress(m); }
  function enter() { const s = step(); G.prog = 0; G.ptr = null; if (!s) return finish(); hint.textContent = tr(s.t); ttl.textContent = tr({ on: 'Sadla på', off: 'Sadla av', rug: 'Lägg på täcke', unrug: 'Ta av täcke' }[G.mode]); dots.replaceChildren(...G.list.map((_, i) => el('u', i < G.i ? 'd' : i === G.i ? 'n' : ''))); look(G.mask); }
  function finish() { G.fin = 1.1; hang.visible = false; quick.style.display = 'none'; done.textContent = tr('Klar'); horse.tackPose(null); look(G.mask); S.style.display = 'none'; hint.textContent = tr(G.mode === 'on' ? 'Klart! Hästen är redo att ridas.' : G.mode === 'off' ? (o.sweat() > 0.15 ? 'Titta, där har sadeln legat. Borsta bort svetten sedan.' : 'Klart! Hästen får vila ryggen.') : 'Klart!'); dots.replaceChildren(...G.list.map(() => el('u', 'd'))); sfx('good'); horse.emote(G.mode === 'on' ? 'proud' : 'happy', 1.8); if (G.mode === 'off') G.fin = 2.4; }
  function complete() { const s = step(); if (s.on) G.mask |= s.on; if (s.off) G.mask &= ~s.off; sfx(s.snd); const id = G.list[G.i]; if (id === 'g1' && o.blower()) { horse.emote('pinned', 1); } else if (id === 'offb' || id === 'offg') horse.emote('calm', 1.2); G.hands++; G.i++; G.wait = 0.22; enter(); }

  function down(e) { if (!G.on || G.k < 0.6) return; e.stopImmediatePropagation(); e.preventDefault(); o.wake(); if (G.fin || !step()) return; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt tryck */ } G.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, k0: G.prog }; }
  // Draget räknas längs pilen, var på skärmen man än börjar. Då fungerar det lika bra med ett litet finger på en liten skärm.
  function move(e) { if (!G.on) return; e.stopImmediatePropagation(); const p = G.ptr; if (!p || p.id !== e.pointerId || G.wait > 0) return; const dx = G.B[0] - G.A[0], dy = G.B[1] - G.A[1], L2 = dx * dx + dy * dy || 1; G.prog = clamp(p.k0 + ((e.clientX - p.x) * dx + (e.clientY - p.y) * dy) / L2, 0, 1); if (G.prog > 0.93) complete(); }
  function up(e) { if (!G.on) return; e.stopImmediatePropagation(); if (G.ptr && G.ptr.id === e.pointerId) G.ptr = null; }
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move, true); canvas.addEventListener('pointerup', up, true); canvas.addEventListener('pointercancel', up, true);
  canvas.addEventListener('wheel', e => { if (!G.on) return; e.stopImmediatePropagation(); e.preventDefault(); G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.7, 1.4); }, { passive: false, capture: true });

  const api = { G, get on() { return G.on; }, get active() { return G.on || G.k > 0; }, get k() { return G.k; }, get calm() { return G.on ? 0.2 : 0; },
    // mode: 'on' sadla på, 'off' sadla av, 'rug' lägg på täcket, 'unrug' ta av det. Ligger täcket på tas det av först.
    begin(mode, mask) { if (G.on || !horse.skin) return false; Object.assign(G, { on: true, mode, mask, start: mask, i: 0, hands: 0, fin: 0, wait: 0, t: 0, shown: -1, zoom: 1, list: mode === 'on' && mask & TK.rug ? ['offr', ...LIST.on] : LIST[mode].slice() }); C.init = false; quick.lastChild.textContent = tr('Gör det snabbt'); quick.style.display = ''; done.textContent = tr('Avbryt'); S.style.display = ''; ui.classList.remove('hide'); document.body.classList.add('grooming'); enter(); return true; },
    quick() { if (!G.on || G.fin) return; G.mask = G.mode === 'on' ? TK.ALL : G.mode === 'rug' ? TK.rug : 0; G.i = G.list.length; G.hands = 0; sfx('leather'); finish(); G.fin = 0.5; },
    end() { if (!G.on) return; const ok = G.i >= G.list.length; G.on = false; G.ptr = null; hang.visible = false; horse.tackPose(null); ui.classList.add('hide'); document.body.classList.remove('grooming'); if (ok && G.mode === 'on') G.mask |= TK.wraps; o.done({ ok, mode: G.mode, mask: ok ? G.mask : G.start, byHand: ok && G.hands >= G.list.length }); },
    key(k) { if (!G.on) return false; if (k === 'escape' || k === 'l') api.end(); else if (k === 'enter') api.quick(); return true; },
    update(dt) { G.t += dt; G.k = clamp(G.k + (G.on ? dt * 2.4 : -dt * 3), 0, 1); if (!G.on) return; if (G.fin > 0) { G.fin -= dt; if (G.fin <= 0) api.end(); return; } if (G.wait > 0) { G.wait -= dt; } if (!G.ptr && G.prog > 0) G.prog = Math.max(0, G.prog - dt * 3);
      const s = step(); if (!s) return; pose(G.prog); if (s.on && !(G.shown & s.on)) look(G.mask | (G.prog > 0.02 ? s.on : 0)); else if (s.on && !(G.mask & s.on) && G.prog <= 0.02) look(G.mask);
      camera.updateMatrixWorld(); horse.root.updateMatrixWorld(true); screen(s.a, G.A); screen(s.b, G.B); { const x = G.B[0] - G.A[0], y = G.B[1] - G.A[1], l = Math.hypot(x, y) || 1; if (l < 96) { G.B[0] = G.A[0] + (x / l) * 96; G.B[1] = G.A[1] + (y / l) * 96; } }   // aldrig kortare än en tumme, även på en liten skärm
      const [ax, ay] = G.A, [bx, by] = G.B, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, show = G.wait <= 0 && G.k > 0.95; S.style.opacity = show ? 1 : 0;
      const demo = G.ptr ? G.prog : smooth(0.1, 0.8, (G.t * 0.62) % 1), cx = ax + dx * demo, cy = ay + dy * demo; line.setAttribute('d', `M${ax} ${ay}L${bx - ux * 12} ${by - uy * 12}`); tip.setAttribute('d', `M${bx - ux * 22 - uy * 13} ${by - uy * 22 + ux * 13}L${bx} ${by}L${bx - ux * 22 + uy * 13} ${by - uy * 22 - ux * 13}`); for (const c of [dot, ring]) { c.setAttribute('cx', cx); c.setAttribute('cy', cy); } },
    camera(S0, tgtNow, clampTo) { if (G.k <= 0) return; const s = step(), c = s ? s.cam : G.mode === 'on' ? SIDE : FRONT, dt = o.dt(), tall = o.aspect() < 0.8, k = C.init ? 1 - Math.exp(-dt * 4.5) : 1; C.init = true;
      let tx = 0, ty = c.y, tz = c.z, d = c.d * (tall ? 1.22 : 1); if (c.head) { horse.mouthPos(v); const e = horse.eyePos(w); v.lerp(e, 0.55); horse.root.worldToLocal(v); tx = v.x; ty = v.y; tz = v.z; d = c.d * (tall ? 1.15 : 1); }
      C.x = lerp(C.x, tx, k); C.y = lerp(C.y, ty, k); C.z = lerp(C.z, tz, k); C.d = lerp(C.d, d, k); C.h = lerp(C.h, c.h, k); C.yaw = lerp(C.yaw, c.yaw, k); const sn = Math.sin(S0.yaw), cs = Math.cos(S0.yaw), e = G.k * G.k * (3 - 2 * G.k), a = S0.yaw + C.yaw, D = C.d * G.zoom;
      tgt.set(S0.x + C.x * cs + C.z * sn, S0.y + C.y, S0.z - C.x * sn + C.z * cs); want.set(tgt.x + Math.sin(a) * D, tgt.y + C.h, tgt.z + Math.cos(a) * D); clampTo(want); camera.position.lerp(want, e); tgtNow.lerp(tgt, e); camera.lookAt(tgtNow); camera.updateMatrixWorld(); } };
  return api;
}

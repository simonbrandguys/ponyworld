// Sadla på och av för hand. Varje handgrepp är ett drag: man följer pilen på skärmen, och saken följer med på plats.
// Man står på hästens vänstra sida, som på riktigt. Ordningen är schabrak, sadel, gjord i två hål och sedan träns. Av går det i omvänd ordning.
// Man behöver inte pricka något: ett tryck gör hela rörelsen, och släpper man efter halva vägen går den klart av sig själv.
import * as THREE from 'three';
import { TK } from './tackmesh.js?v=1798735692';
import { icon } from './icons.js?v=1798735692';
import { buildHand } from './hand.js?v=1798735692';
import { clamp, lerp, smooth } from './util.js?v=1798735692';

const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const svg = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const SIDE = { yaw: 1.42, y: 1.36, z: -0.02, d: 2.35, h: 0.45 }, LOW = { yaw: 1.4, y: 1.24, z: 0.1, d: 1.85, h: 0.1 }, HEAD = { yaw: 1.12, head: true, d: 1.45, h: 0.08 }, FRONT = { yaw: 0.75, y: 1.3, z: 0.25, d: 2.7, h: 0.2 };
// h: vilken sak handen håller i och var på den, så att handen, pilen och saken följer samma båge. a och b används när handen går rakt.
// set(P, k): hur sakerna ligger när draget är k klart, 0 till 1. mask(m, k): vad som syns på vägen, om det skiljer sig.
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), arc = (from, k) => { const e = smooth(0, 1, k); return [from[0] * (1 - e), from[1] * (1 - e) + Math.sin(Math.PI * e) * 0.2, from[2] * (1 - e)]; };
const STEPS = {
  pad: { t: 'Lägg på schabraket och dra det bakåt på plats.', cam: SIDE, h: ['pad', [0.29, 1.5, 0.02]], on: TK.pad, set: (P, k) => { const q = Math.min(1, k / 0.72), e = smooth(0.72, 1, k); P.pad = arc([0.6, -0.42, 0.06], q); P.pad[1] += 0.03 * (1 - e); P.pad[2] += 0.17 * (1 - e); P.ps = 0.16 * (1 - e); }, snd: 'soft2', land: 'pad' },
  saddle: { t: 'Lyft på sadeln.', cam: SIDE, h: ['saddle', [0.3, 1.6, -0.05]], on: TK.saddle, set: (P, k) => { P.saddle = arc([0.66, -0.42, 0], k); }, snd: 'saddle', land: 'saddle' },
  g1: { t: 'Spänn gjorden.', cam: LOW, a: [0.3, 1.0, 0.13], b: [0.33, 1.4, 0.12], on: TK.girth, set: (P, k) => { P.girth = 1 - k * 0.5; }, snd: 'buckle' },
  g2: { t: 'Ett hål till, så sitter den.', cam: LOW, a: [0.3, 1.0, 0.13], b: [0.33, 1.4, 0.12], set: (P, k) => { P.girth = 0.5 * (1 - k); }, snd: 'buckle' },
  bridle: { t: 'För bettet till mulen och dra tränset över öronen.', cam: HEAD, a: 'under', m: 'mouth', b: 'poll', on: TK.bridle, mask: (m, k) => (k > 0.45 ? m : m & ~TK.bridle), set: (P, k) => { P.hang = k <= 0.45; P.hk = Math.min(1, k / 0.45); P.b = k > 0.86 ? 1 : k > 0.45 ? 0.7 : 0; }, snd: 'leather', mid: [0.45, 'bit'] },
  offb: { t: 'Dra tränset framåt över öronen.', cam: HEAD, a: 'poll', m: 'mouth', b: 'under', off: TK.bridle | TK.wraps, mask: (m, k) => (k < 0.6 ? m : m & ~TK.bridle), set: (P, k) => { P.b = k > 0.6 ? 0 : k > 0.22 ? 0.7 : 1; P.hang = k > 0.6; P.hk = 1 - Math.max(0, (k - 0.6) / 0.4); }, snd: 'leather', mid: [0.6, 'bit'] },
  offs: { t: 'Lossa gjorden och lyft av sadeln.', cam: SIDE, h: ['saddle', [0.3, 1.6, -0.05]], off: TK.saddle | TK.girth, mask: (m, k) => (k < 0.24 ? m : m & ~TK.girth), set: (P, k) => { P.girth = Math.min(1, k / 0.22); P.saddle = arc([0.66, -0.42, 0], 1 - Math.max(0, (k - 0.24) / 0.76)); }, snd: 'leather', mid: [0.24, 'buckle'] },
  offp: { t: 'Ta av schabraket.', cam: SIDE, h: ['pad', [0.29, 1.5, 0]], off: TK.pad, set: (P, k) => { P.pad = arc([0.6, -0.42, 0], 1 - k); }, snd: 'stroke' },
  rug: { t: 'Sväng upp täcket och dra det bakåt.', cam: FRONT, h: ['rug', [0.33, 1.42, 0.25]], on: TK.rug, set: (P, k) => { const q = Math.min(1, k / 0.72), e = smooth(0.72, 1, k); P.rug = arc([0.62, -0.42, 0], q); P.rug[2] += 0.16 * (1 - e); P.open = 1; }, snd: 'soft2', land: 'rug' },
  buck: { t: 'Knäpp remmen över bringan.', cam: FRONT, a: [0.32, 1.12, 0.46], b: [0.02, 1.12, 0.8], set: (P, k) => { P.open = k < 0.85 ? 1 : 0; }, snd: 'buckle' },
  offr: { t: 'Dra av täcket bakåt.', cam: FRONT, h: ['rug', [0.33, 1.42, 0.25]], off: TK.rug, set: (P, k) => { P.open = 1; P.rug = [0.25 * k, 0.05 * Math.sin(3 * k) - 0.3 * k * k, -0.75 * k]; }, snd: 'stroke' } };
const LIST = { on: ['pad', 'saddle', 'g1', 'g2', 'bridle'], off: ['offb', 'offs', 'offp'], rug: ['rug', 'buck'], unrug: ['offr'] }, HEADS = { on: 'Sadla på', off: 'Sadla av', rug: 'Lägg på täcke', unrug: 'Ta av täcke' };

export function createTacking(o) {
  const { camera, canvas, horse, sfx, tr } = o, G = { on: false, k: 0, t: 0, mode: 'on', list: [], i: 0, prog: 0, back: 0, wait: 0, mask: 0, start: 0, ptr: null, cy: 1.42, cd: 2.3, zoom: 1, hint: 0, A: [0, 0], B: [0, 0] };
  const tgt = new THREE.Vector3(), want = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), C = { x: 0, y: 1.4, z: 0, d: 2.3, h: 0.4, yaw: 1.4, init: false };
  const ui = el('div', 'hide'); ui.id = 'tacking'; const top = el('div', 'gtop'), title = el('div', 'gmeter'), ttl = el('span'), dots = el('i', 'tdots'), hint = el('div', 'ghint'), quick = el('button', 'gside'), done = el('button', 'gdone'); title.append(ttl, dots); top.append(title, hint);
  const S = svg('svg', { class: 'tarrow' }), line = svg('path', { class: 'tl' }), tip = svg('path', { class: 'th' }); S.append(line, tip);
  quick.append(icon('bolt'), el('span')); ui.append(S, top, quick, done); document.body.append(ui); quick.addEventListener('click', () => api.quick()); done.addEventListener('click', () => api.end());

  // Tränset som man håller i handen: bett med ringar, sidstycken och nackstycke.
  const hang = new THREE.Group(), hangM = new THREE.MeshStandardMaterial({ roughness: 0.55 }), steel = new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 0.7, roughness: 0.3 }), w2 = new THREE.Vector3();
  { const tube = (p, r, m) => hang.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), 28, r, 6), m)); tube([[0.085, 0, 0], [0.1, 0.2, -0.05], [0.075, 0.42, -0.1], [0, 0.5, -0.12], [-0.075, 0.42, -0.1], [-0.1, 0.2, -0.05], [-0.085, 0, 0]], 0.0095, hangM); tube([[0.093, 0.1, -0.02], [0.06, 0.12, 0.09], [0, 0.125, 0.12], [-0.06, 0.12, 0.09], [-0.093, 0.1, -0.02]], 0.0085, hangM); tube([[0.09, 0.34, -0.08], [0.05, 0.36, 0], [0, 0.365, 0.02], [-0.05, 0.36, 0], [-0.09, 0.34, -0.08]], 0.0085, hangM); tube([[-0.085, 0, 0], [0, 0, 0.018], [0.085, 0, 0]], 0.007, steel);
    for (const x of [-0.09, 0.09]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 18), steel); r.position.set(x, 0, 0); r.rotation.y = Math.PI / 2; hang.add(r); } hang.visible = false; o.scene.add(hang); }
  let glove = null; const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Zv = new THREE.Vector3(), M4 = new THREE.Matrix4();

  // Punkter på hästen, i världen. Huvudets punkter följer med när hästen rör sig.
  function point(p, out) { if (typeof p !== 'string') return horse.body.localToWorld(out.set(p[0], p[1], p[2]));
    horse.mouthPos(out); if (p === 'mouth') return out; const e = horse.eyePos(w), dx = e.x - out.x, dy = e.y - out.y, dz = e.z - out.z; if (p === 'poll') return out.set(e.x + dx * 0.55, e.y + dy * 0.55 + 0.02, e.z + dz * 0.55); if (p === 'brow') return out.set(e.x - dx * 0.25, e.y - dy * 0.1 + 0.05, e.z - dz * 0.25); return out.set(out.x - dx * 0.35, out.y - 0.3, out.z - dz * 0.35); }
  function screen(p, out) { point(p, v).project(camera); const r = canvas.getBoundingClientRect(); out[0] = r.left + (v.x * 0.5 + 0.5) * r.width; out[1] = r.top + (-v.y * 0.5 + 0.5) * r.height; return out; }
  const step = () => STEPS[G.list[G.i]], hb = [0, 0, 0], mid = new THREE.Vector3(), end3 = new THREE.Vector3();
  // Var handen är när draget är k klart, i världen.
  function grip(s, k, out) { if (s.h) { const P = {}; s.set(P, k); const q = P[s.h[0]] || [0, 0, 0]; for (let i = 0; i < 3; i++) hb[i] = s.h[1][i] + q[i]; return point(hb, out); }
    point(s.a, out); point(s.b, end3); if (!s.m) return out.lerp(end3, k); const c = s.a === 'under' ? 0.45 : 0.6; point(s.m, mid); return k < c ? out.lerp(mid, k / c) : out.copy(mid).lerp(end3, (k - c) / (1 - c)); }
  function toScreen(p, out) { p.project(camera); const r = canvas.getBoundingClientRect(); out[0] = r.left + (p.x * 0.5 + 0.5) * r.width; out[1] = r.top + (-p.y * 0.5 + 0.5) * r.height; return out; }
  function pose(k) { const P = { girth: 0, b: G.mask & TK.bridle ? 1 : 0 }, s = step(); if (s) s.set(P, k);
    // Det som nyss lades på fjädrar till en gång när det landar.
    if (G.land && G.landT > 0) { const u = 1 - G.landT / 0.42, q = P[G.land] || (P[G.land] = [0, 0, 0]); q[1] += Math.sin(u * Math.PI * 3) * 0.022 * (1 - u); }
    horse.tackPose(P); hang.visible = !!P.hang;
    if (P.hang) { point('under', w2); point('mouth', v); hang.position.lerpVectors(w2, v, P.hk); hang.rotation.set(0, horse.root.rotation.y, 0); hangM.color.set(o.bridle()); } }
  function look(m) { if (m === G.shown) return; G.shown = m; o.dress(m); }
  function enter() { const s = step(); G.prog = 0; G.ptr = null; G.auto = 0; G.idle = 0; G.midOk = false; if (!s) return finish(); const t = tr(s.t); if (hint.textContent !== t) { hint.textContent = t; hint.classList.remove('bump'); void hint.offsetWidth; hint.classList.add('bump'); } dots.replaceChildren(...G.list.map((_, i) => el('u', i < G.i ? 'd' : i === G.i ? 'n' : ''))); }
  function finish() { G.fin = 0.4; hang.visible = false; if (glove) glove.visible = false; quick.style.display = done.style.display = 'none'; look(G.mask); S.style.opacity = 0; hint.textContent = ''; hint.classList.add('gone'); dots.replaceChildren(...G.list.map(() => el('u', 'd'))); }
  function complete() { const s = step(); if (s.on) G.mask |= s.on; if (s.off) G.mask &= ~s.off; sfx(s.snd); sfx(G.i < G.list.length - 1 ? 'step' : 'soft'); const id = G.list[G.i]; G.land = s.land || ''; G.landT = s.land ? 0.42 : 0; if (id === 'g1' && o.blower()) { horse.emote('pinned', 1); } else if (id === 'offb' || id === 'offs') horse.emote('calm', 1.2); G.hands++; G.i++; G.wait = 0.32; enter(); }

  function down(e) { if (!G.on || G.k < 0.6) return; e.stopImmediatePropagation(); e.preventDefault(); o.wake(); if (G.fin || !step() || G.auto) return; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt tryck */ } G.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, k0: G.prog }; }
  // Draget räknas längs pilen, var på skärmen man än börjar. Då fungerar det lika bra med ett litet finger på en liten skärm.
  function move(e) { if (!G.on) return; e.stopImmediatePropagation(); const p = G.ptr; if (!p || p.id !== e.pointerId) return; if (G.wait > 0) { p.x = e.clientX; p.y = e.clientY; return; } const dx = G.B[0] - G.A[0], dy = G.B[1] - G.A[1], L2 = dx * dx + dy * dy || 1; G.prog = clamp(p.k0 + ((e.clientX - p.x) * dx + (e.clientY - p.y) * dy) / L2, 0, 1); if (G.prog > 0.95) complete(); }
  function up(e) { if (!G.on) return; e.stopImmediatePropagation(); const p = G.ptr; if (!p || p.id !== e.pointerId) return; G.ptr = null; if (e.type === 'pointerup' && (G.prog > 0.4 || Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10)) G.auto = 1; }
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move, true); canvas.addEventListener('pointerup', up, true); canvas.addEventListener('pointercancel', up, true);
  canvas.addEventListener('wheel', e => { if (!G.on) return; e.stopImmediatePropagation(); e.preventDefault(); G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.7, 1.4); }, { passive: false, capture: true });

  const api = { G, get on() { return G.on; }, get active() { return G.on || G.k > 0; }, get k() { return G.k; }, get calm() { return G.on ? 0.2 : 0; },
    // mode: 'on' sadla på, 'off' sadla av, 'rug' lägg på täcket, 'unrug' ta av det. Ligger täcket på tas det av först.
    begin(mode, mask) { if (G.on || !horse.skin) return false; Object.assign(G, { on: true, mode, mask, start: mask, i: 0, hands: 0, fin: 0, wait: 0, t: 0, shown: -1, zoom: 1, auto: 0, land: '', landT: 0, quick: false, list: mode === 'on' && mask & TK.rug ? ['offr', ...LIST.on] : LIST[mode].slice() }); C.init = false; quick.lastChild.textContent = tr('Gör det snabbt'); quick.style.display = done.style.display = ''; hint.classList.remove('gone'); ttl.textContent = tr(HEADS[mode]); done.textContent = tr('Avbryt'); if (!glove) { glove = buildHand('grip'); o.scene.add(glove); } look(mask); ui.classList.remove('hide'); document.body.classList.add('grooming'); enter(); return true; },
    quick() { if (!G.on || G.fin) return; G.mask = G.mode === 'on' ? TK.ALL : G.mode === 'rug' ? TK.rug : 0; G.i = G.list.length; G.hands = 0; G.quick = true; sfx('leather'); finish(); },
    end() { if (!G.on) return; const ok = G.i >= G.list.length; G.on = false; G.ptr = null; hang.visible = false; if (glove) glove.visible = false; horse.tackPose(null); ui.classList.add('hide'); document.body.classList.remove('grooming'); if (ok && G.mode === 'on') G.mask |= TK.wraps; o.done({ ok, quick: G.quick, mode: G.mode, mask: ok ? G.mask : G.start, byHand: ok && G.hands >= G.list.length }); },
    key(k) { if (!G.on) return false; if (k === 'escape' || k === 'l') api.end(); else if ((k === 'enter' || k === ' ') && !G.auto && !G.fin && step()) G.auto = 1; return true; },
    update(dt) { G.t += dt; G.k = clamp(G.k + (G.on ? dt * 2.4 : -dt * 3), 0, 1); if (!G.on) return; G.landT = Math.max(0, G.landT - dt); if (G.wait > 0) G.wait -= dt;
      const s = step(); if (!s || G.fin > 0) { pose(0); G.fin -= dt; if (G.fin <= 0) api.end(); return; }
      if (G.auto && G.wait <= 0 && G.k > 0.9) { G.prog = Math.min(1, G.prog + dt / 0.62); if (G.prog >= 1) { complete(); return; } } else if (!G.ptr && G.prog > 0) G.prog = Math.max(0, G.prog - dt * 3);
      if (s.mid && !G.midOk && G.prog > s.mid[0]) { G.midOk = true; sfx(s.mid[1]); }
      // Medan man väntar rycker saken lite åt rätt håll, så att man ser vart den vill.
      const busy = G.ptr || G.auto || G.prog > 0; G.idle = busy ? 0 : G.idle + dt; const ph = (G.idle * 0.7) % 1, nud = busy || G.wait > 0 ? 0 : smooth(0.25, 0.55, ph) * (1 - smooth(0.62, 0.95, ph)) * 0.13, k = Math.max(G.prog, nud); G.kk = lerp(G.kk || 0, k, G.prog > 0 ? Math.min(1, dt * 24) : Math.min(1, dt * 14)); if (G.i !== G.ki) { G.ki = G.i; G.kk = 0; }
      const held = s.on && G.wait <= 0.1 ? G.mask | s.on : G.mask; look(s.mask ? s.mask(held, G.kk) : held); pose(G.kk);
      camera.updateMatrixWorld(); horse.root.updateMatrixWorld(true);
      // Handsken håller i saken hela vägen.
      grip(s, G.kk, glove.position); { const y = horse.root.rotation.y; if (s.cam.head) Zv.copy(camera.position).sub(glove.position).setY(0).normalize(); else Zv.set(Math.cos(y), 0.12, -Math.sin(y)).normalize(); X.crossVectors(Y, Zv).normalize(); M4.makeBasis(X, end3.crossVectors(Zv, X), Zv); glove.quaternion.setFromRotationMatrix(M4); glove.position.addScaledVector(Zv, s.cam.head ? 0.07 : -0.045); glove.visible = G.wait <= 0.1; glove.scale.setScalar(o.aspect() < 0.8 ? 1.25 : 1.12); }
      // Den prickade bågen är sakens riktiga väg, avläst på tio ställen.
      const pts = []; for (let i = 0; i <= 10; i++) pts.push(toScreen(grip(s, i / 10, v), [0, 0])); G.A = pts[0].slice(); G.B = pts[10].slice(); { const x = G.B[0] - G.A[0], y = G.B[1] - G.A[1], l = Math.hypot(x, y) || 1; if (l < 96) { G.B[0] = G.A[0] + (x / l) * 96; G.B[1] = G.A[1] + (y / l) * 96; } }   // aldrig kortare än en tumme, även på en liten skärm
      S.style.opacity = G.wait <= 0 && G.k > 0.95 && !G.auto ? (G.ptr ? 0.45 : 1) : 0;
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`; for (let i = 1; i < 10; i++) d += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1)} ${((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1)}`; line.setAttribute('d', d);
      const [bx, by] = pts[10], ux0 = bx - pts[8][0], uy0 = by - pts[8][1], L = Math.hypot(ux0, uy0) || 1, ux = ux0 / L, uy = uy0 / L; tip.setAttribute('d', `M${bx - ux * 18 - uy * 12} ${by - uy * 18 + ux * 12}L${bx + ux * 4} ${by + uy * 4}L${bx - ux * 18 + uy * 12} ${by - uy * 18 - ux * 12}`); },
    camera(S0, tgtNow, clampTo) { if (G.k <= 0) return; const s = step(), c = s ? s.cam : G.mode === 'on' ? SIDE : FRONT, dt = o.dt(), tall = o.aspect() < 0.8, k = C.init ? 1 - Math.exp(-dt * 4.5) : 1; C.init = true;
      let tx = 0, ty = c.y, tz = c.z, d = c.d * (tall ? 1.22 : 1); if (c.head) { horse.mouthPos(v); const e = horse.eyePos(w); v.lerp(e, 0.55); horse.root.worldToLocal(v); tx = v.x; ty = v.y; tz = v.z; d = c.d * (tall ? 1.15 : 1); }
      C.x = lerp(C.x, tx, k); C.y = lerp(C.y, ty, k); C.z = lerp(C.z, tz, k); C.d = lerp(C.d, d, k); C.h = lerp(C.h, c.h, k); C.yaw = lerp(C.yaw, c.yaw, k); const sn = Math.sin(S0.yaw), cs = Math.cos(S0.yaw), e = G.k * G.k * (3 - 2 * G.k), a = S0.yaw + C.yaw, D = C.d * G.zoom;
      tgt.set(S0.x + C.x * cs + C.z * sn, S0.y + C.y, S0.z - C.x * sn + C.z * cs); want.set(tgt.x + Math.sin(a) * D, tgt.y + C.h, tgt.z + Math.cos(a) * D); clampTo(want); camera.position.lerp(want, e); tgtNow.lerp(tgt, e); camera.lookAt(tgtNow); camera.updateMatrixWorld(); } };
  return api;
}

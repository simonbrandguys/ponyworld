// Tvätten: hästen är full av lödder och man styr slangen själv tills allt är avsköljt. Löddret som är kvar visar var man inte har varit än.
// Kameran står still intill hästen och räknas bara från hästens plats, så att bilden aldrig hoppar.
import * as THREE from 'three';
import { buildHand } from './hand.js?v=1798806623';
import { createParticles } from './narbild.js?v=1798806623';
import { washMap, rinse, washLeft, washPaint, washNeed, CW, CH } from './care.js?v=1798806623';
import { icon } from './icons.js?v=1798806623';
import { clamp, lerp, smooth } from './util.js?v=1798806623';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), WATER = [0.8, 0.92, 1.0], MIST = [0.88, 0.94, 0.98], FOAM = [0.95, 0.97, 1.0];
function buildGun() { const g = new THREE.Group(), std = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), br = std('#c79a45', 0.28, 0.85), rb = std('#2f7a55', 0.5), p = (r0, r1, h, m, y) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), m); q.position.y = y; q.castShadow = true; g.add(q); };
  p(0.011, 0.017, 0.07, br, 0.125); p(0.0175, 0.0175, 0.02, br, 0.085); p(0.0155, 0.0155, 0.17, rb, 0); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.07, 0), V(0, -0.2, 0.01), V(0.05, -0.42, 0.05), V(0.2, -0.8, 0.05), V(0.3, -1.3, 0.1)]), 40, 0.0135, 12), rb)); return g; }
// Pölen under hästen: en mörk, blank fläck med ojämn kant.
function buildPuddle() { const q = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshStandardMaterial({ color: '#33291d', roughness: 0.06, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  q.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <alphamap_fragment>', 'float pr = length(vP) + 0.11 * sin(atan(vP.y, vP.x) * 3.0 + 1.0) + 0.06 * sin(atan(vP.y, vP.x) * 7.0); diffuseColor.a *= smoothstep(1.2, 0.95, pr);'); };
  q.rotation.x = -Math.PI / 2; q.receiveShadow = true; return q; }

export function createWash(o) {
  const { scene, camera, canvas, horse, sfx, tr } = o, G = { on: false, k: 0, t: 0, side: 1, ptr: null, hover: null, run: false, spray: 0, left: 1, fin: 0, fz: 0.25, zoom: 1, em: 0, drip: 0, snd: 0, quick: false, hit: null };
  const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; }, ui = el('div', 'hide'), top = el('div', 'gtop'), meter = el('div', 'gmeter'), bar = el('i'), fill = el('u'), hint = el('div', 'ghint'), quick = el('button', 'gside'); ui.id = 'washing'; bar.append(fill); meter.append(icon('drink'), bar); top.append(meter, hint); quick.append(icon('bolt'), el('span')); ui.append(top, quick); document.body.append(ui); quick.addEventListener('click', () => api.quick());
  const fx = createParticles(o.lite ? 260 : 520); scene.add(fx.mesh); let root = null, gun, hand, pud, tex = null, W = null;
  const aim = V(), aimT = V(), pos = V(), look = V(), X = V(), Y = V(), Z = V(), a = V(), b = V(), c = V(), d = V(), n = V(), M4 = new THREE.Matrix4(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function build() { root = new THREE.Group(); gun = buildGun(); hand = buildHand('grip'); pud = buildPuddle(); gun.scale.setScalar(1.15); hand.scale.setScalar(1.05); root.add(gun, hand, pud); scene.add(root); tex = new THREE.DataTexture(new Uint8Array(CW * CH * 4), CW, CH); tex.magFilter = tex.minFilter = THREE.LinearFilter; }
  // Hästens egna mått till världen: x åt den sida man står på, y upp, z framåt.
  const at = (x, y, z, out) => { const S = G.S, s = Math.sin(S.yaw), q = Math.cos(S.yaw); x *= G.side; return out.set(S.x + q * x + s * z, S.y + y, S.z - s * x + q * z); };
  const orient = (ob, yDir, zDir) => { Y.copy(yDir).normalize(); X.copy(Y).cross(zDir).normalize(); Z.copy(X).cross(Y); ob.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, Z)); };
  function spot(out) { const tall = o.aspect() < 0.8; return at((tall ? 3.35 : 2.95) * G.zoom, (tall ? 1.55 : 1.62) + G.lift * 2, G.fz + (tall ? 0.35 : 0.5), out); }

  // Ett finger skymmer det man siktar på, så vattnet träffar en bit ovanför det.
  const down = e => { if (!G.on) return; e.stopImmediatePropagation(); e.preventDefault(); o.wake(); if (G.ptr && G.ptr.id !== e.pointerId) return; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt tryck */ } G.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY - (e.pointerType === 'mouse' ? 0 : 36) }; };
  const move = e => { if (!G.on) return; e.stopImmediatePropagation(); if (G.ptr) { if (G.ptr.id === e.pointerId) { G.ptr.x = e.clientX; G.ptr.y = e.clientY - (e.pointerType === 'mouse' ? 0 : 36); } } else if (e.pointerType === 'mouse') G.hover = { x: e.clientX, y: e.clientY }; };
  const up = e => { if (!G.on) return; e.stopImmediatePropagation(); if (G.ptr && G.ptr.id === e.pointerId) { if (e.pointerType === 'mouse') G.hover = { x: G.ptr.x, y: G.ptr.y }; G.ptr = null; } };
  canvas.addEventListener('pointerdown', down, true); canvas.addEventListener('pointermove', move, true); canvas.addEventListener('pointerup', up, true); canvas.addEventListener('pointercancel', up, true);
  canvas.addEventListener('wheel', e => { if (!G.on) return; e.stopImmediatePropagation(); e.preventDefault(); G.zoom = clamp(G.zoom * (e.deltaY > 0 ? 1.06 : 0.94), 0.8, 1.25); }, { passive: false, capture: true });

  // Var strålen hamnar: på hästen om man siktar på den, annars i luften strax bakom.
  function target(p) { G.hit = o.probe(p.x, p.y); if (G.hit) return aimT.copy(G.hit.p); const r = canvas.getBoundingClientRect(); ndc.set(((p.x - r.left) / r.width) * 2 - 1, -((p.y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); at(-0.2, 1, 0, a); at(1, 0, 0, n).sub(at(0, 0, 0, b)); const q = ray.ray.direction.dot(n), t = a.sub(ray.ray.origin).dot(n) / (Math.abs(q) < 0.05 ? -0.05 : q); aimT.copy(ray.ray.origin).addScaledVector(ray.ray.direction, clamp(t, 1, 6)); aimT.y = Math.max(aimT.y, G.S.y + 0.02); return aimT; }
  function splash(q, on) { for (let i = 0; i < 2; i++) fx.add(q, V(rnd(-1.1, 1.1), rnd(-0.3, 1.3), rnd(-1.1, 1.1)).addScaledVector(n, rnd(0.4, 1.5)), on && Math.random() < 0.3 ? FOAM : WATER, { a: 0.55, s: rnd(0.003, 0.008), st: 0.012, life: rnd(0.35, 0.7), fl: G.S.y + 0.02 }); if (Math.random() < 0.3) fx.add(q, V(rnd(-0.2, 0.2), rnd(0, 0.35), rnd(-0.2, 0.2)).addScaledVector(n, rnd(0.1, 0.5)), MIST, { a: 0.016, s: 0.05, life: 0.6, g: -0.1, gr: 0.2, dr: 1.4 }); }

  // Gårdsplanen i byarna ritas annars ovanpå hovarna när man tittar så här nära.
  const yards = on => { for (const m of scene.children) if (m.name === 'yard') m.material.polygonOffset = on; };
  const api = { G, fx, get map() { return W; }, get on() { return G.on; }, get active() { return G.on || G.k > 0; }, get k() { return G.k; },
    begin(S, side, lift = 0) { if (G.on || !horse.skin) return false; if (!root) build(); W = washMap(); Object.assign(G, { on: true, S, lift, t: 0, side, ptr: null, hover: null, run: false, spray: 0, left: 1, fin: 0, fz: 0.25, zoom: 1, em: 0, drip: 0, snd: 0, quick: false, hit: null, idle: 0, init: false });
      // Står det ett hus i vägen på den sidan man står, tvättar man från den andra.
      { const loss = s => { G.side = s; spot(a); b.copy(a); o.clampTo(b); return a.distanceTo(b); }, l0 = loss(side); if (l0 > 1.1 && loss(-side) < l0 - 0.3) G.side = -side; else G.side = side; }
      at(0.28, 1.3, 0.3, aim); root.visible = true; pud.material.opacity = 0; o.strip(true); yards(false); washPaint(W, tex.image.data); tex.needsUpdate = true; horse.lather(tex, 0); hint.textContent = tr('Håll in och styr vattnet över hästen.'); hint.classList.remove('gone'); quick.lastChild.textContent = tr('Gör det snabbt'); fill.style.width = '0%'; ui.classList.remove('hide'); document.body.classList.add('grooming'); return true; },
    quick() { if (!G.on || G.fin) return; G.quick = true; G.fin = 0.01; },
    end() { if (!G.on) return; G.on = false; G.ptr = null; root.visible = false; ui.classList.add('hide'); document.body.classList.remove('grooming'); horse.lather(null, 0); o.strip(false); yards(true); o.done({ quick: G.quick, side: G.side }); },
    key(k) { if (k === 'escape' || k === 'enter') api.quick(); },
    update(dt) { G.k = clamp(G.k + (G.on ? dt * 2 : -dt * 2.4), 0, 1); if (fx.L.length || fx.mesh.visible) fx.update(dt); if (!G.on) return; G.t += dt; const tall = o.aspect() < 0.8, p = G.ptr || G.hover, care = o.care();
      // Siktet och slangen följer mjukt efter fingret eller musen.
      if (p) target(p); else { G.hit = null; at(0.28, 1.3 + 0.03 * Math.sin(G.t * 1.7), G.fz + 0.06 * Math.sin(G.t * 1.1), aimT); } aim.lerp(aimT, 1 - Math.exp(-dt * 20)); G.run = !!G.ptr && G.t > 0.7 && !G.fin; if (G.run) { G.spray += dt; G.idle = 0; } else G.idle += dt;
      if (G.spray > 1.6) hint.classList.add('gone');
      // Allt utgår från kamerans lugna läge, inte från bilden just nu.
      Z.copy(pos).sub(look).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.copy(Z).cross(X); const Yc = Y.clone(), Zc = Z.clone(), Xc = X.clone(), inn = smooth(0.1, 0.7, G.t) * (G.fin ? smooth(0.5, 0.1, G.fin) : 1), kick = G.run ? Math.sin(G.t * 47) * 0.0012 : 0;
      c.copy(pos).addScaledVector(Xc, tall ? 0.13 : 0.33).addScaledVector(Yc, -0.25 - 0.4 * (1 - inn) + kick).addScaledVector(Zc, -0.85); const tf = 0.12 + c.distanceTo(aim) * 0.085; d.copy(aim).sub(c).divideScalar(tf); d.y += 4.9 * tf; a.copy(d).normalize();
      gun.position.copy(c); orient(gun, a, Zc); hand.position.copy(c).addScaledVector(Zc, -0.075).addScaledVector(Yc, -0.02); b.copy(Yc).addScaledVector(Xc, -0.35); orient(hand, b, Zc); a.copy(d).normalize(); b.copy(c).addScaledVector(a, 0.16);
      at(1, 0, 0, n).sub(at(0, 0, 0, X)).normalize(); const on = !!G.hit;
      if (G.run) { G.em += dt * (o.lite ? 170 : 330); while (G.em > 1) { G.em--; const f = (Math.random() - 1) * dt, j = 0.16 + 0.18 * Math.random(); fx.add(V(b.x + d.x * f, b.y + d.y * f, b.z + d.z * f), V(d.x + rnd(-j, j), d.y + rnd(-j, j), d.z + rnd(-j, j)), WATER, { a: 0.5, s: rnd(0.0045, 0.0095), st: 0.022, life: tf * rnd(0.86, 0.95), fl: G.S.y + 0.01, end: on ? q => splash(q, true) : null }); } if (G.t > G.snd) { G.snd = G.t + 0.24; sfx('spray'); } } else G.em = 0;
      if (G.run && on) { rinse(care, W, G.hit.z, G.hit.y, dt); G.drip += dt * 34; } else G.drip += G.spray > 0 ? dt * 9 * smooth(3, 0, G.idle) : 0;
      // Vatten och skum rinner av under magen och från benen.
      while (G.drip > 1) { G.drip--; at(rnd(-0.2, 0.25), rnd(0.8, 0.98), on ? G.hit.z - 0.08 + rnd(-0.18, 0.18) : rnd(-0.6, 0.6), X); fx.add(X, V(0, -0.2, 0), Math.random() < 0.4 ? FOAM : WATER, { a: 0.5, s: 0.004, st: 0.025, life: 0.6, fl: G.S.y + 0.02 }); }
      G.left = washLeft(W); const nog = 0.1 + clamp((G.spray - 18) * 0.012, 0, 0.15), pr = clamp(1 - (G.left - nog) / (1 - nog), 0, 1);   // den som har spolat länge behöver inte leta efter den sista fläcken
      fill.style.width = (G.fin ? 100 : pr * 100).toFixed(1) + '%'; at(0, 0, 0.1, pud.position); pud.position.y = G.S.y + 0.02 + G.lift; pud.material.opacity = 0.62 * smooth(0, 0.5, pr); pud.scale.setScalar(0.6 + 0.45 * pr);
      // Nästan allt borta: resten rinner av för sig själv, och sedan är hästen klar.
      if (!G.fin && G.left < nog) { G.fin = 0.01; sfx('step'); horse.emote('happy', 1.2); } if (G.fin) { G.fin += dt; const k = Math.exp(-dt * 6); for (let i = 0; i < W.f.length; i++) { W.f[i] *= k; W.w[i] = 1 - (1 - W.w[i]) * k; } W.rev++; }
      if (W.rev !== W.shown) { W.shown = W.rev; washPaint(W, tex.image.data); tex.needsUpdate = true; } horse.lather(tex, smooth(0, 0.8, G.t));
      // Bilden glider lugnt dit man spolar, och till löddret som är kvar när man vilar.
      const need = G.idle > 0.9 || (G.run && !on) ? washNeed(W) : null, zt = G.run && on ? G.hit.z : need ? need.z : G.fz, lim = tall ? 0.85 : 0.35; G.fz = lerp(G.fz, clamp(zt * (tall ? 0.9 : 0.5), -lim, lim + 0.15), 1 - Math.exp(-dt * 0.9));
      if (G.fin > 0.95) api.end(); },
    camera(S, tgtNow, clampTo) { if (G.k <= 0) return; G.S = S; const tall = o.aspect() < 0.8, e = G.k * G.k * (3 - 2 * G.k); if (G.lift) horse.root.position.y += G.lift * 2 * e; /* byarnas gårdsplan ligger en bit ovanpå marken: lyft hästen så att hovarna syns i vattnet */ spot(pos); at(0, (tall ? 1.12 : 1.16) + G.lift * 2, G.fz, look); clampTo(pos); camera.position.lerp(pos, e); tgtNow.lerp(look, e); camera.lookAt(tgtNow); camera.updateMatrixWorld(); } };
  return api;
}

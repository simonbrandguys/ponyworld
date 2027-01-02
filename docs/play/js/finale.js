// Avslutet: när hästen är färdigryktad eller sadlad glider kameran ut till en fin bild, pälsen glänser till, hästen sträcker på sig och bandet växer på ett kort.
import * as THREE from 'three';
import { icon } from './icons.js?v=1798892175';
import { clamp, lerp } from './util.js?v=1798892175';

export function createFinale(o) {
  const F = { on: false, k: 0, t: 0, dur: 3.4, side: 1, shine: false }, tgt = new THREE.Vector3(), want = new THREE.Vector3(), el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const ui = el('div', 'hide'), card = el('div', 'fcard'), h = el('b'), row = el('div', 'frow'), ic = el('span', 'fi'), bar = el('i'), fill = el('u'), num = el('em'); ui.id = 'finale'; ic.append(icon('heart')); bar.append(fill); row.append(ic, bar, num); card.append(h, row); ui.append(card); document.body.append(ui);
  // Bilden tas alltid från vänster, där manen ligger. Kommer man från höger går kameran över ryggen.
  // Ett tryck hoppar över resten.
  ui.addEventListener('pointerdown', e => { e.stopPropagation(); if (F.t > 0.5) api.end(); });
  const api = { F, get on() { return F.on; }, get active() { return F.on || F.k > 0; }, get k() { return F.k; },
    // b0 och b1: hur full bandmätaren var före och efter, 0 till 1. up: bandet gick upp en nivå.
    play({ title, xp = 0, b0 = 0, b1 = 0, up = false, shine = true, side = 1, stay = false }) { Object.assign(F, { on: true, t: 0, side: stay ? 1 : side, stay, mir: stay && side < 0 ? -1 : 1, shine, xp, b0, b1, up, spark: 0, dur: up ? 4.2 : 3.4 }); h.textContent = title; num.textContent = xp > 0 ? '+' + xp : ''; row.classList.toggle('hide', xp <= 0); fill.style.transition = 'none'; fill.style.width = b0 * 100 + '%'; ui.classList.remove('hide'); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); fill.style.transition = ''; o.horse.emote('proud', 2.6); o.sfx('finale'); setTimeout(() => { if (F.on) fill.style.width = (up ? 1 : b1) * 100 + '%'; }, 650); },
    end() { if (!F.on) return; F.on = false; o.horse.shine(-9); ui.classList.add('hide'); o.done(); },
    update(dt) { F.k = clamp(F.k + (F.on ? dt * 1.5 : -dt * 2.2), 0, 1); if (!F.on) return; F.t += dt; o.horse.shine(F.shine && F.t < 1.9 ? 1.9 - F.t * 1.75 : -9); F.spark -= dt; if (F.shine && F.t > 0.25 && F.t < 1.9 && F.spark <= 0) { F.spark = 0.1; o.spark(1.75 - F.t * 1.6); } if (F.t > F.dur) api.end(); },
    camera(S, tgtNow, clampTo) { if (F.k <= 0) return; const tall = o.aspect() < 0.8, e = F.k * F.k * (3 - 2 * F.k), a = S.yaw + ((tall && F.stay ? 0.56 : 0.98) - F.t * 0.07) * (F.mir || 1), d = tall ? 4.9 : 3.7; tgt.set(S.x + Math.sin(S.yaw) * 0.28, S.y + (tall ? 1.0 : 1.12), S.z + Math.cos(S.yaw) * 0.28); want.set(tgt.x + Math.sin(a) * d, tgt.y + 0.25, tgt.z + Math.cos(a) * d); clampTo(want); o.camera.position.lerp(want, e); if (F.side < 0) o.camera.position.y += Math.sin(Math.PI * e) * 1.5; tgtNow.lerp(tgt, e); o.camera.lookAt(tgtNow); o.camera.updateMatrixWorld(); } };
  return api;
}

// Det som gör världen levande runt ryttaren: pollen som svävar i solen, löv som faller i skogen, fjärilar på ängen,
// eldflugor i skymningen, och damm eller vattenstänk från hovarna. Allt ritas som små punkter nära kameran.
import * as THREE from 'three';
import { heightAt } from './world.js?v=1798893897';

export function buildAlive(scene) {
  const N = 220, D = 48, T = N + D, pos = new Float32Array(T * 3), col = new Float32Array(T * 4), size = new Float32Array(T), P = [];
  for (let i = 0; i < T; i++) P.push({ k: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, ph: Math.random() * 6.28, r: 1, g: 1, b: 1 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const uK = { value: 520 };   // partiklarnas storlek följer skärmens höjd, så att de inte blir klumpar på små skärmar
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK },
    vertexShader: 'uniform float uK; attribute vec4 aCol; attribute float aSize; varying vec4 vC; void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uK / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.15, d));\n#include <colorspace_fragment>\n}' });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let dustI = 0;
  function spawn(p, cx, cz, env) {
    const a = Math.random() * 6.283, r = 5 + Math.random() * 20; p.x = cx + Math.cos(a) * r; p.z = cz + Math.sin(a) * r;
    const gy = heightAt(p.x, p.z), q = Math.random();
    p.vx = p.vy = p.vz = 0; p.ph = Math.random() * 6.28;
    if (env.dusk > 0.4 && q < 0.75 * env.dusk) { p.k = 3; p.y = gy + 0.4 + Math.random() * 2.2; p.max = 5 + Math.random() * 5; p.r = 1; p.g = 0.95; p.b = 0.45; }
    else if (env.water > 0.35 && q < 0.35) { p.k = 6; p.y = gy + 0.5 + Math.random() * 1.2; p.max = 6 + Math.random() * 5; p.r = 0.25; p.g = 0.75; p.b = 0.95; }
    else if (env.forest > 0.56 && q < 0.5) { p.k = 1; p.y = gy + 4 + Math.random() * 5; p.max = 7; const y = Math.random(); p.r = 0.5 + y * 0.45; p.g = 0.62 + y * 0.1; p.b = 0.16; p.vy = -0.7 - Math.random() * 0.5; }
    else if (env.meadow && q < 0.4) { p.k = 2; p.y = gy + 0.5 + Math.random() * 1.2; p.max = 8 + Math.random() * 6; const w = Math.random() < 0.5; p.r = 1; p.g = w ? 1 : 0.85; p.b = w ? 1 : 0.3; }
    else { p.k = 0; p.y = gy + 0.3 + Math.random() * 3.5; p.max = 6 + Math.random() * 6; p.r = 1; p.g = 0.98; p.b = 0.85; }
    p.life = p.max;
  }
  return { uK,
    // Damm från hovarna på grus och sand, stänk i vatten.
    puff(x, y, z, kind) {
      const n = kind === 'water' ? 5 : 3;
      for (let i = 0; i < n; i++) { const p = P[N + (dustI++ % D)]; p.k = kind === 'water' ? 5 : 4; p.x = x + (Math.random() - 0.5) * 0.3; p.y = y + 0.1; p.z = z + (Math.random() - 0.5) * 0.3;
        p.vx = (Math.random() - 0.5) * (kind === 'water' ? 2.2 : 0.8); p.vz = (Math.random() - 0.5) * (kind === 'water' ? 2.2 : 0.8); p.vy = kind === 'water' ? 2 + Math.random() * 1.8 : 0.5 + Math.random() * 0.5; p.max = p.life = kind === 'water' ? 0.55 : 0.9;
        if (kind === 'water') { p.r = 0.9; p.g = 0.96; p.b = 1; } else if (kind === 'grass') { p.r = 0.45; p.g = 0.42; p.b = 0.25; } else { p.r = 0.78; p.g = 0.68; p.b = 0.5; } }
    },
    update(dt, cam, env, T) {
      for (let i = 0; i < N + D; i++) {
        const p = P[i]; p.life -= dt;
        if (i < N && (p.life <= 0 || Math.hypot(p.x - cam.x, p.z - cam.z) > 30)) spawn(p, cam.x, cam.z, env);
        let a = 0, s = 0.05;
        const f = Math.min(1, p.life / 1.2) * Math.min(1, (p.max - p.life) / 1.2);
        if (p.k === 0) { p.x += (0.25 + Math.sin(T * 0.4 + p.ph) * 0.15) * dt; p.y += Math.sin(T * 0.7 + p.ph) * 0.06 * dt; a = 0.5 * f * (1 - env.dusk); s = 0.035; }
        else if (p.k === 1) { p.y += p.vy * dt; p.x += Math.sin(T * 1.7 + p.ph) * 0.9 * dt; p.z += Math.cos(T * 1.3 + p.ph) * 0.6 * dt; if (p.y < heightAt(p.x, p.z) + 0.05) p.life = 0; a = 0.9 * f; s = 0.09; }
        else if (p.k === 2) { p.x += Math.sin(T * 0.9 + p.ph) * 1.2 * dt; p.z += Math.cos(T * 0.7 + p.ph * 2) * 1.2 * dt; p.y += Math.sin(T * 6 + p.ph) * 0.5 * dt; a = 0.95 * f; s = 0.07 * (0.6 + 0.4 * Math.abs(Math.sin(T * 14 + p.ph))); }
        else if (p.k === 3) { p.x += Math.sin(T * 0.6 + p.ph) * 0.5 * dt; p.z += Math.cos(T * 0.5 + p.ph * 1.7) * 0.5 * dt; p.y += Math.sin(T * 0.9 + p.ph) * 0.2 * dt; a = f * Math.max(0, Math.sin(T * 2.2 + p.ph * 3)) * env.dusk; s = 0.075; }
        else if (p.k === 6) { const dart = Math.sin(T * 0.9 + p.ph) > 0.6 ? 4 : 0.6; p.x += Math.sin(T * 2.3 + p.ph * 3) * dart * dt; p.z += Math.cos(T * 1.9 + p.ph * 2) * dart * dt; a = 0.9 * f; s = 0.055; }
        else if (p.life > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.k === 5) p.vy -= 9 * dt; else p.vy *= 1 - 2 * dt; const k = p.life / p.max; a = (p.k === 5 ? 0.8 : 0.4) * k; s = p.k === 5 ? 0.05 : 0.12 + (1 - k) * 0.3; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = a > 0 ? p.y : -999; pos[i * 3 + 2] = p.z;
        col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = a; size[i] = s;
      }
      geo.attributes.position.needsUpdate = geo.attributes.aCol.needsUpdate = geo.attributes.aSize.needsUpdate = true;
    } };
}

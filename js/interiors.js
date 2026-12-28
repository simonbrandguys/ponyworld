// Inredningen i stallet och stugorna. Rummen byggs en gång och ligger långt utanför kartan.
import * as THREE from 'three';
import { ROOMS, CABINS, signTexture, weatherWood, Z } from './world.js';
import { buildHorse } from './horse.js';
import { defaultSave } from './data.js';

const L = c => new THREE.MeshLambertMaterial({ color: c });
const GLOW = c => new THREE.MeshBasicMaterial({ color: c });

export function buildInteriors(scene) {
  const horses = [], fires = [];
  const light = new THREE.PointLight('#ffcf8f', 0, 30, 1.6), lamp2 = new THREE.PointLight('#ffd9a0', 0, 19, 1.4);
  scene.add(light, lamp2);
  for (const r of ROOMS) {
    const g = new THREE.Group(), stable = r.id === 'stable', H = stable ? 5 : 2.9;
    g.position.set(r.ox, stable ? 6 : 0, r.oz);
    const box = (w, h, d, m, x, y, z, par = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; par.add(o); return o; };
    const cyl = (rt, rb, h, m, x, y, z, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof m === 'string' ? L(m) : m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const plane = (w, h, c, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), L(c)); o.position.set(x, y, z); g.add(o); return o; };
    if (!stable) {
      // Stugans skal syns bara inifrån, så kameran kan stå utanför väggen och ändå se in.
      const shell = new THREE.Mesh(new THREE.BoxGeometry(r.hw * 2, H, r.hd * 2), new THREE.MeshLambertMaterial({ color: '#d8b98c', side: THREE.BackSide }));
      shell.position.y = H / 2; shell.receiveShadow = true; g.add(shell);
      box(r.hw * 2, 0.1, r.hd * 2, '#9a7350', 0, 0.0, 0).castShadow = false;
      for (let x = -r.hw + 1; x < r.hw; x += 1) box(0.03, 0.02, r.hd * 2, '#6f5338', x, 0.055, 0).castShadow = false;
      for (let x = -r.hw + 2; x < r.hw; x += 2.4) box(0.22, 0.26, r.hd * 2, '#6b4a2e', x, H - 0.16, 0);
      box(r.hw * 2, 0.9, 0.06, '#a9804f', 0, 0.45, r.hd - 0.04); box(0.06, 0.9, r.hd * 2, '#a9804f', -r.hw + 0.04, 0.45, 0); box(0.06, 0.9, r.hd * 2, '#a9804f', r.hw - 0.04, 0.45, 0);
      plane(1.0, 2.0, '#3a2a1c', 0, 1.0, -r.hd + 0.03); plane(1.3, 0.16, '#f3efe6', 0, 2.1, -r.hd + 0.04);
      box(1.4, 0.03, 1.1, '#7a8f5a', 0, 0.065, -r.hd + 0.9).castShadow = false;
    } else {
      // Stallet står i världen som ett riktigt hus: 46 meter långt, med en stor öppen port på östra gaveln.
      const X1 = -17, X2 = 29, CX = (X1 + X2) / 2, LEN = X2 - X1, WH = 5.2, RISE = 3.6, red = weatherWood(L('#8f2a22'), Z.stable.h), wood = L('#c9a57a'), white = L('#f3efe6'), roofM = L('#3b3a3d');
      const fl = box(LEN, 0.12, 16, '#8a6a48', CX, 0.0, 0); fl.castShadow = false;
      for (let x = X1 + 1; x < X2; x += 1) box(0.03, 0.02, 16, '#6f5338', x, 0.066, 0).castShadow = false;
      const wall = (w, h, d, x, y, z, out) => { box(w, h, d, wood, x, y, z); box(w + (out.x ? 0 : 0.3), h, d + (out.z ? 0 : 0.3), red, x + out.x * 0.13, y, z + out.z * 0.13); };
      wall(LEN, WH, 0.12, CX, WH / 2, -8.06, { x: 0, z: -1 }); wall(LEN, WH, 0.12, CX, WH / 2, 8.06, { x: 0, z: 1 });
      wall(0.12, WH, 16, X1 - 0.06, WH / 2, 0, { x: -1, z: 0 });
      wall(0.12, WH, 4.6, X2 + 0.06, WH / 2, -5.7, { x: 1, z: 0 }); wall(0.12, WH, 4.6, X2 + 0.06, WH / 2, 5.7, { x: 1, z: 0 }); wall(0.12, 0.8, 6.8, X2 + 0.06, WH - 0.4, 0, { x: 1, z: 0 });
      for (const sgn of [-1, 1]) {
        box(0.3, 4.5, 0.3, white, X2 + 0.2, 2.25, sgn * 3.4); const lm = box(0.3, 0.45, 0.3, GLOW('#ffd98a'), X2 + 0.45, 3.3, sgn * 4.1); lm.castShadow = false;
        const slope = Math.atan2(RISE, 8.6), len = Math.hypot(RISE, 8.6) + 0.6;
        const rf = box(LEN + 1.6, 0.24, len, roofM, CX, WH + RISE / 2, sgn * 4.3); rf.rotation.x = sgn * slope;
        const sh = new THREE.Shape(); sh.moveTo(-8.2, 0); sh.lineTo(8.2, 0); sh.lineTo(0, RISE - 0.2); sh.lineTo(-8.2, 0);
        const gb = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: '#8f2a22', side: THREE.DoubleSide })); gb.rotation.y = Math.PI / 2; gb.position.set(sgn < 0 ? X1 - 0.2 : X2 + 0.2, WH, 0); g.add(gb);
      }
      box(0.3, 0.3, 7.1, white, X2 + 0.2, 4.5, 0);
      for (let x = X1 + 2; x < X2; x += 3.6) box(0.22, 0.26, 16, '#6b4a2e', x, WH - 0.16, 0);
      const st = signTexture('STALLET');
      if (st) {
        const sm = new THREE.MeshBasicMaterial({ map: st });
        const s1 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), sm); s1.position.set(X2 + 0.36, 5.6, 0); s1.rotation.y = Math.PI / 2; g.add(s1);
        const s2 = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), sm); s2.position.set(CX, 4.3, 8.36); g.add(s2);
      }
      // Fönster med blomlådor på långsidan mot gårdsplanen
      for (let x = X1 + 4; x < X2 - 2; x += 6) {
        if (Math.abs(x - CX) < 2.5) continue;
        box(1.7, 1.4, 0.06, '#2f4a63', x, 2.6, 8.36); box(2, 0.14, 0.1, white, x, 3.36, 8.38); box(2, 0.14, 0.1, white, x, 1.84, 8.38); box(0.1, 1.4, 0.1, white, x, 2.6, 8.38);
        box(1.9, 0.3, 0.36, '#6b4a2e', x, 1.56, 8.55);
        for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), L(['#e58fb0', '#f2c230', '#f4f1ea', '#c93a2e'][k % 4])); f.position.set(x - 0.72 + k * 0.36, 1.8, 8.57); g.add(f); }
      }
      // Hovslagaren: städ, ässja och hästskor på väggen
      const sg2 = (t, x, z, ry) => { const tx = signTexture(t); if (!tx) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshBasicMaterial({ map: tx })); m.position.set(x, 3.1, z); m.rotation.y = ry; g.add(m); };
      sg2('HOVSLAGARE', 23, 7.9, Math.PI); sg2('VETERINÄR', 23, -7.9, 0);
      cyl(0.32, 0.36, 0.6, '#6b4a2e', 21, 0.3, 6.6); box(0.7, 0.22, 0.3, '#3b3a3d', 21, 0.72, 6.6); box(0.3, 0.14, 0.2, '#3b3a3d', 21.45, 0.74, 6.6);
      box(1.4, 1.1, 1.0, '#8f8f8a', 18.6, 0.55, 7.2); const em = box(0.9, 0.12, 0.6, GLOW('#ff8a3c'), 18.6, 1.12, 7.2); em.castShadow = false; fires.push(em);
      for (let k = 0; k < 5; k++) { const hs = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 5, 12, Math.PI * 1.3), L('#9a9da3')); hs.position.set(24.2 + k * 0.6, 2.2, 7.92); hs.rotation.z = Math.PI * 0.85; g.add(hs); }
      box(4.6, 0.04, 2.6, '#4a4f55', 24, 0.075, 5).castShadow = false;
      // Veterinären: skåp med grönt kors, undersökningsbord och väska
      box(1.6, 2.2, 0.5, '#f1f1ee', 19, 1.1, -7.7); box(0.5, 0.16, 0.04, '#2f8a4a', 19, 1.6, -7.43); box(0.16, 0.5, 0.04, '#2f8a4a', 19, 1.6, -7.43);
      box(1.6, 0.08, 0.8, '#dfe6ea', 21.4, 0.95, -7.4); box(0.08, 0.95, 0.08, '#9a9da3', 20.7, 0.47, -7.4); box(0.08, 0.95, 0.08, '#9a9da3', 22.1, 0.47, -7.4);
      box(0.5, 0.3, 0.3, '#b3261e', 21.4, 1.14, -7.4); cyl(0.05, 0.05, 0.25, '#7fb0c9', 21.9, 1.1, -7.3);
      box(4.6, 0.04, 2.6, '#a9bfcc', 24, 0.075, -5.2).castShadow = false;
    }
    if (stable) {
      const sign = (text, x, y, z, ry = 0) => {
        if (typeof document === 'undefined') return;
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const c = cv.getContext('2d');
        c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 512, 96); c.strokeStyle = '#3a2a1c'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 88);
        c.fillStyle = '#3a2a1c'; c.font = '900 54px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 51);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.49), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m);
      };
      // Nio boxar längs bortre väggen, tre med hästar
      const n = 9, x0 = -16.2;
      for (let i = 0; i <= n; i++) box(0.14, 2.3, 4.1, '#7a5634', x0 + i * 3.6, 1.15, 5.95);
      for (let i = 0; i < n; i++) {
        const x = x0 + 1.8 + i * 3.6;
        box(1.5, 1.3, 0.1, '#7a5634', x - 0.95, 0.65, 3.9); box(0.9, 1.3, 0.1, '#8f6a42', x + 0.85, 0.65, 3.9);
        for (let k = 0; k < 6; k++) cyl(0.02, 0.02, 0.9, '#3b3a3d', x - 1.55 + k * 0.24, 1.75, 3.9, 5);
        box(3.5, 0.1, 0.12, '#5a3f26', x, 2.25, 3.9); box(0.9, 0.28, 0.05, '#f3efe6', x - 0.9, 1.0, 3.84);
        box(3.2, 0.16, 3.6, '#d9b65a', x, 0.1, 5.95).castShadow = false; cyl(0.22, 0.18, 0.3, '#3f6f8f', x + 1.2, 0.3, 4.4);
        if (i % 2 === 0) { const lm = box(0.2, 0.3, 0.2, GLOW('#ffd98a'), x, 3.4, 3.2); lm.castShadow = false; cyl(0.01, 0.01, 1.3, '#3b3a3d', x, 4.2, 3.2, 4); }
      }
      const looks = [{ coat: 'skimmel', mane: 'gra', blaze: 'ingen', legs: 'pals', pattern: 'apel' }, { coat: 'svart', mane: 'svart', blaze: 'stjarn', legs: 'strumpor' }, { coat: 'isabell', mane: 'ljus', blaze: 'blas', legs: 'pals' }];
      [[1, 0.5], [4, -0.4], [7, 0.2]].forEach(([si, rot], i) => {
        const h = buildHorse(); h.setLook({ ...defaultSave().look, ...looks[i], maneStyle: 'kort' }, false, false);
        h.root.position.set(x0 + 1.8 + si * 3.6, 0.18, 6.1); h.root.rotation.y = Math.PI + rot; g.add(h.root); horses.push(h);
      });
      // Putsplatsen mitt i gången: gummimatta och två stolpar med rep
      box(4.4, 0.04, 2.6, '#4a4f55', 0, 0.07, 0.7).castShadow = false; sign('PUTSPLATS', 0, 3.2, 3.86, Math.PI);
      for (const s of [-1, 1]) { cyl(0.09, 0.1, 2.4, '#6b4a2e', s * 2.7, 1.2, 0.7); const rp = cyl(0.015, 0.015, 1.5, '#c9b08a', s * 1.95, 1.75, 0.7, 4); rp.rotation.z = Math.PI / 2 - s * 0.25; }
      box(0.6, 0.35, 0.4, '#b3261e', -2.9, 0.2, -0.6); box(0.5, 0.06, 0.3, '#8a5a30', -2.9, 0.42, -0.6);
      // Butiken
      sign('BUTIK', -11, 3.0, -7.9);
      box(3.4, 1.05, 0.9, '#8a5a30', -11, 0.52, -4.6); box(3.6, 0.08, 1.05, '#d9c7a3', -11, 1.08, -4.6);
      box(0.7, 0.3, 0.5, '#a06a3a', -11.9, 1.27, -4.6); box(0.6, 0.1, 0.4, '#e8802a', -11.9, 1.44, -4.6);
      box(0.7, 0.3, 0.5, '#a06a3a', -10.9, 1.27, -4.6); for (let k = 0; k < 5; k++) { const a = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), L(k % 2 ? '#c93a2e' : '#7fb04a')); a.position.set(-11.15 + (k % 3) * 0.2, 1.47, -4.7 + ((k / 3) | 0) * 0.2); g.add(a); }
      cyl(0.12, 0.12, 0.28, '#e0a92b', -9.9, 1.26, -4.6);
      box(4.4, 3, 0.3, '#7a5634', -11, 1.5, -7.8); for (const y of [0.9, 1.7, 2.5]) box(4.2, 0.06, 0.5, '#8f6a42', -11, y, -7.6);
      for (let k = 0; k < 9; k++) box(0.4, 0.5, 0.34, ['#c9b08a', '#b98a4e', '#d9c7a3', '#b3261e', '#2f6b3c'][k % 5], -12.7 + (k % 5) * 0.85, 1.2 + ((k / 5) | 0) * 0.8, -7.55);
      for (let k = 0; k < 3; k++) { const sk = box(0.7, 0.9, 0.45, '#c9b08a', -14.6 + k * 0.85, 0.48, -7.2); sk.rotation.z = (k - 1) * 0.08; }
      // Sadelkammaren: sadlar, schabrak och träns på väggen
      sign('SADELKAMMARE', -5, 3.0, -7.9);
      for (let k = 0; k < 4; k++) {
        const x = -7.2 + k * 1.5; box(0.1, 0.1, 0.6, '#5a3f26', x, 1.6, -7.65);
        const sd = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), L(['#5a341c', '#1c1a19', '#a06a3a', '#6b1f26'][k])); sd.scale.set(0.26, 0.12, 0.3); sd.position.set(x, 1.72, -7.5); g.add(sd);
        box(0.5, 0.5, 0.04, ['#1f2f55', '#b3261e', '#2f6b3c', '#e58fb0'][k], x, 1.3, -7.9);
        const br = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 5, 14), L('#4d2c17')); br.position.set(x + 0.75, 2.2, -7.9); g.add(br);
      }
      box(2.6, 0.1, 0.5, '#8f6a42', -5, 0.5, -7.5); box(0.1, 0.5, 0.4, '#6b4a2e', -6.1, 0.25, -7.5); box(0.1, 0.5, 0.4, '#6b4a2e', -3.9, 0.25, -7.5);
      // Foderbordet med hö
      sign('FODER', 6.5, 3.0, -7.9);
      box(2.6, 0.9, 0.8, '#7a5634', 6.5, 0.45, -7.5); box(2.4, 0.3, 0.6, '#d9b65a', 6.5, 1.0, -7.5); cyl(0.3, 0.24, 0.4, '#3f6f8f', 8.4, 0.2, -7.3);
      for (const [x, y, z, rz] of [[4.2, 0.45, -7.3, 0], [3.6, 0.45, -6.5, 0.5], [4, 1.25, -7, 1.1]]) { const hb = box(1.2, 0.8, 0.8, '#d9b65a', x, y, z); hb.rotation.y = rz; }
      // Spolspiltan: klinkergolv, halvvägg, slang och dusch
      sign('SPOLSPILTA', 14.3, 3.0, -7.9);
      box(5.3, 0.05, 4.3, '#a9bfcc', 14.3, 0.075, -5.85).castShadow = false; for (let k = 1; k < 5; k++) box(0.03, 0.01, 4.3, '#8aa2b0', 11.65 + k * 1.06, 0.105, -5.85).castShadow = false;
      box(0.14, 1.8, 4.2, '#7a8f9c', 11.6, 0.9, -5.9); cyl(0.3, 0.3, 0.02, '#3b3a3d', 14.3, 0.11, -5.6, 14);
      cyl(0.03, 0.03, 2.6, '#c9ccd1', 16.7, 1.4, -7.6); const sh = cyl(0.16, 0.06, 0.14, '#c9ccd1', 16.2, 2.7, -7.2); sh.rotation.z = 0.5;
      const hose = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 16), L('#3f8a5a')); hose.position.set(16.9, 1.3, -5.2); hose.rotation.y = Math.PI / 2; g.add(hose);
      cyl(0.2, 0.16, 0.3, '#e0a92b', 12.4, 0.25, -7.3); box(0.22, 0.1, 0.14, '#f2c230', 12.4, 0.46, -7.3);
      // Stylinghörnan: spegel, putslåda, rosetter och borstar
      sign('STYLING', -16.86, 3.0, -0.6, Math.PI / 2);
      const mir = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), new THREE.MeshStandardMaterial({ color: '#cfe6f8', roughness: 0.1, metalness: 0.6 })); mir.position.set(-16.9, 1.5, -0.6); mir.rotation.y = Math.PI / 2; g.add(mir);
      box(0.08, 2.4, 0.12, '#e0a92b', -16.88, 1.5, -1.45); box(0.08, 2.4, 0.12, '#e0a92b', -16.88, 1.5, 0.25); box(0.08, 0.12, 1.8, '#e0a92b', -16.88, 2.66, -0.6);
      box(0.8, 0.5, 0.5, '#6d4aa8', -16.2, 0.3, 0.9); box(0.7, 0.06, 0.4, '#e58fb0', -16.2, 0.58, 0.9);
      for (let k = 0; k < 5; k++) { const rs = cyl(0.12, 0.12, 0.03, ['#c93a2e', '#2f62b8', '#e0a92b', '#2f8a4a', '#e58fb0'][k], -16.88, 2.1 - (k % 2) * 0.4, -2.2 - k * 0.32, 12); rs.rotation.z = Math.PI / 2; }
      box(0.5, 0.9, 1.4, '#8f6a42', -16.6, 0.45, -2.9); for (let k = 0; k < 4; k++) box(0.14, 0.06, 0.2, ['#8a5a30', '#c93a2e', '#2f62b8', '#f1e3b8'][k], -16.5, 0.95, -3.4 + k * 0.32);
      // Bänk, skottkärra, höbalar och fönster
      for (const [x, y, z, rz] of [[15.6, 0.45, 2.6, 0], [16.2, 0.45, 1.6, 0.5], [15.8, 1.3, 2.2, 1.1]]) { const hb = box(1.2, 0.8, 0.8, '#d9b65a', x, y, z); hb.rotation.y = rz; }
      box(1.0, 0.4, 0.7, '#3f6a4a', 9.6, 0.55, 2.6); cyl(0.26, 0.26, 0.08, '#2a2320', 9.6, 0.26, 3.05).rotation.x = Math.PI / 2;
      for (const x of [-14, -8, 9.5, 14.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), GLOW('#cfe6f8')); w.position.set(x, 4.1, -r.hd + 0.03); g.add(w); plane(1.7, 0.1, '#f3efe6', x, 3.56, -r.hd + 0.04); plane(0.08, 1.0, '#f3efe6', x, 4.1, -r.hd + 0.045); }
    } else {
      const c = CABINS.find(k => k.id === r.id), quilt = c.col;
      // Öppen spis med eld
      box(2.2, 2.9, 0.6, '#8f8f8a', -0.3, 1.45, 2.72); box(1.2, 1.0, 0.3, '#2a2320', -0.3, 0.6, 2.5); box(2.4, 0.12, 0.8, '#6b4a2e', -0.3, 1.5, 2.65);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 7), GLOW('#ff9a3c')); fire.position.set(-0.3, 0.5, 2.38); g.add(fire); fires.push(fire);
      const fire2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 6), GLOW('#ffe08a')); fire2.position.set(-0.22, 0.42, 2.34); g.add(fire2); fires.push(fire2);
      for (const dx of [-0.2, 0.15]) { const lg = cyl(0.07, 0.07, 0.7, '#4a3524', -0.3 + dx, 0.2, 2.4 - Math.abs(dx)); lg.rotation.z = Math.PI / 2; lg.rotation.y = dx * 3; }
      cyl(0.1, 0.12, 0.2, '#3b3a3d', 0.5, 1.66, 2.6); box(0.3, 0.4, 0.04, quilt, -0.9, 1.8, 2.45);
      // Säng med täcke och kudde
      box(2.0, 0.4, 1.9, '#7a5634', 2.4, 0.3, 1.8); box(2.0, 0.22, 1.9, '#f1ede2', 2.4, 0.6, 1.8); box(1.3, 0.1, 1.94, quilt, 2.75, 0.74, 1.8); box(0.5, 0.14, 1.0, '#ffffff', 1.75, 0.76, 1.8); box(0.12, 1.1, 1.9, '#6b4a2e', 1.38, 0.55, 1.8);
      // Bord, två stolar, matta, bokhylla, fönster och tavla
      cyl(0.62, 0.62, 0.07, '#a9804f', -2.1, 0.78, 0.4, 16); cyl(0.08, 0.12, 0.76, '#6b4a2e', -2.1, 0.38, 0.4);
      cyl(0.07, 0.05, 0.12, '#f1ede2', -2.25, 0.87, 0.3); cyl(0.1, 0.1, 0.04, quilt, -1.9, 0.83, 0.55);
      for (const [x, z] of [[-2.1, -0.75], [-0.95, 0.4]]) { box(0.45, 0.06, 0.45, '#8f6a42', x, 0.48, z); box(0.06, 0.48, 0.06, '#6b4a2e', x - 0.18, 0.24, z - 0.18); box(0.06, 0.48, 0.06, '#6b4a2e', x + 0.18, 0.24, z + 0.18); box(0.45, 0.5, 0.05, '#8f6a42', x, 0.76, z + (z < 0 ? -0.2 : 0)); }
      const rug = cyl(1.3, 1.3, 0.03, quilt, 0.1, 0.065, 0.2, 20); rug.castShadow = false; cyl(0.95, 0.95, 0.035, '#f1ede2', 0.1, 0.068, 0.2, 20).castShadow = false;
      box(0.35, 1.9, 1.3, '#7a5634', -3.4, 0.95, -1.7); for (const y of [0.5, 1.05, 1.6]) for (let k = 0; k < 5; k++) box(0.22, 0.34, 0.16, ['#b3261e', '#2f6b3c', '#1f2f55', '#e0a92b', '#6d4aa8'][(k + y * 10 | 0) % 5], -3.36, y + 0.17, -2.2 + k * 0.24);
      box(0.05, 1.0, 1.3, GLOW('#cfe6f8'), 3.57, 1.6, -0.8); box(0.08, 0.1, 1.5, '#f3efe6', 3.55, 2.14, -0.8); box(0.08, 0.1, 1.5, '#f3efe6', 3.55, 1.06, -0.8); box(0.08, 1.0, 0.08, '#f3efe6', 3.55, 1.6, -0.8);
      box(0.05, 1.1, 0.4, quilt, 3.5, 1.6, -1.75); box(0.05, 1.1, 0.4, quilt, 3.5, 1.6, 0.15);
      box(0.04, 0.6, 0.8, '#f1ede2', -3.57, 1.9, 1.0); box(0.05, 0.44, 0.64, '#7fb0c9', -3.55, 1.9, 1.0); box(0.06, 0.2, 0.64, '#5d8a3a', -3.54, 1.78, 1.0);
      const lm = box(0.24, 0.3, 0.24, GLOW('#ffd98a'), 0.1, 2.3, 0.2); lm.castShadow = false; cyl(0.01, 0.01, 0.5, '#3b3a3d', 0.1, 2.65, 0.2, 4);
      box(0.5, 0.5, 0.5, '#8a5a30', 3.1, 0.3, -2.4); cyl(0.14, 0.1, 0.3, '#3f6a4a', 3.1, 0.7, -2.4);
    }
    scene.add(g);
  }
  let t = 0;
  return { update(dt, room, px = 0, pz = 0, indoor = 0) {
    t += dt;
    if (!room) { light.intensity = 0; lamp2.intensity = 0; return; }
    const stable = room.id === 'stable';
    if (stable) {
      // Stallet: två varma lampor som lyser upp gången där man står. Utifrån syns bara ett svagt sken genom dörren.
      const lx = Math.round((px - 1) / 9) * 9 + 1, x1 = Math.max(room.ox - 15, Math.min(room.ox + 27, lx)), x2 = Math.max(room.ox - 15, Math.min(room.ox + 27, lx + (px > lx ? 9 : -9)));
      light.position.set(x1, 6 + 3.5, room.oz); lamp2.position.set(x2, 6 + 3.5, room.oz);
      light.distance = lamp2.distance = 19; light.decay = lamp2.decay = 1.4;
      light.intensity = 26 + 44 * indoor; lamp2.intensity = (26 + 44 * indoor) * 0.8;
    } else {
      light.position.set(room.ox - 0.3, 1.4, room.oz + 1.6); light.distance = 30; light.decay = 1.6;
      light.intensity = 26 * (0.9 + Math.sin(t * 9) * 0.07 + Math.sin(t * 23) * 0.04);
      lamp2.position.set(room.ox + 0.1, 2.2, room.oz + 0.2); lamp2.distance = 12; lamp2.decay = 1.5; lamp2.intensity = 9;   // taklampan
    }
    for (const f of fires) { f.scale.y = 1 + Math.sin(t * 11 + f.position.x * 9) * 0.18; f.scale.x = 1 + Math.sin(t * 7) * 0.1; }
    if (stable) for (const h of horses) h.update(dt, { speed: 0, steer: 0, jump: -1, mode: 'idle', react: null, slope: 0 });
  } };
}

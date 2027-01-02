// Markens ytor och spår. Här ligger två saker som hela världens mark delar på:
//  1. Ytorna: berg med sprickor, skuggor och mossa, jord med kokor, sand med vindränder och snö med drivor.
//     Vad som är vad läses ur markens egen färg och lutning, så att det stämmer överallt utan nya kartor.
//  2. Spåren: en bild som följer ryttaren och visar var hovar, fötter och tassar har trampat. Marken läser den som
//     fördjupningar med en upptryckt kant, och gräset läser den som nedtrampat. Spåren bleknar sakta bort.
// Marken flyttas aldrig på riktigt. Allt är ljus, skugga och färg, så hästen går precis som förut.
import * as THREE from 'three';
import { SNOW, SNO_GLSL } from './fx.js?v=1798894025';

const load = (u, ani) => { const t = new THREE.TextureLoader().load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ani; return t; };
export const YTA = { uSten: { value: null }, uRel: { value: null }, uFall: { value: new THREE.Vector4(0, 0, 0, 0) } };
export const SPAR = { uTr: { value: null }, uTrO: { value: new THREE.Vector4(0, 0, 48, 0) } };   // xy = mitten, z = bildens storlek i meter, w = 1 när den används
export const LYKTA = { uLyk: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) } };   // lyktorna: plats och styrka
export function loadYta(niva) { if (typeof document === 'undefined' || YTA.uSten.value) return; YTA.uSten.value = load('assets/mark_sten.webp', [1, 2, 8][niva]); YTA.uRel.value = load('assets/mark_rel.webp', [1, 2, 8][niva]); }

// Lyktornas ljus: varmt, mjukt och starkast nära. Det läggs in i alla material som tar emot ljus, så att mark, gräs, hästar, träd
// och hus lyses upp på samma sätt. Platserna delas av alla material, och när ingen lykta är tänd hoppas allt över.
THREE.ShaderChunk.lights_pars_begin += `
uniform vec4 uLyk[4];
vec3 lyktLjus(vec3 vp, vec3 n){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { if (uLyk[i].w < 0.01) continue; vec3 d = (viewMatrix * vec4(uLyk[i].xyz, 1.0)).xyz + vp; float l = length(d); if (l > 20.0) continue; float a = 1.0 / (1.9 + l * l * 0.13) * smoothstep(20.0, 7.0, l); c += uLyk[i].w * a * (0.22 + 0.78 * max(dot(n, d / max(l, 0.05)), 0.0)) * vec3(1.0, 0.57, 0.23); } return c; }
`;
THREE.ShaderChunk.lights_fragment_end += `
 if (uLyk[0].w + uLyk[1].w + uLyk[2].w + uLyk[3].w > 0.01) reflectedLight.directDiffuse += diffuseColor.rgb * lyktLjus(vViewPosition, normal);
`;
for (const k of ['lambert', 'phong', 'standard', 'physical', 'toon']) THREE.ShaderLib[k].uniforms.uLyk = { value: LYKTA.uLyk.value };

// Spårbilden: rött = hur djupt, grönt = upptryckt kant, blått = nedtrampat gräs.
export const SPAR_GLSL = `uniform sampler2D uTr; uniform vec4 uTrO;
float sparK(vec2 w){ vec2 q = abs(w - uTrO.xy); return uTrO.w * smoothstep(0.49, 0.4, max(q.x, q.y) / uTrO.z); }
`;

const BERG_GLSL = `// Berget läses från sidan, så att lodräta väggar inte blir utdragna. Svaret är lutningen i världen och höjden i w.
vec4 bergYta(vec3 w, vec3 n, float s, vec3 dx, vec3 dy){
  vec3 b = pow(abs(n), vec3(4.0)); b /= b.x + b.y + b.z; vec3 p = w / s; dx /= s; dy /= s; vec4 o = vec4(0.0);
  if (b.x > 0.04) { vec3 t = textureGrad(uSten, p.zy, dx.zy, dy.zy).rgb; o += b.x * vec4(0.0, t.g * 2.0 - 1.0, t.r * 2.0 - 1.0, t.b); }
  if (b.z > 0.04) { vec3 t = textureGrad(uSten, p.xy + 0.37, dx.xy, dy.xy).rgb; o += b.z * vec4(t.rg * 2.0 - 1.0, 0.0, t.b); }
  if (b.y > 0.04) { vec3 t = textureGrad(uSten, p.xz + 0.71, dx.xz, dy.xz).rgb; o += b.y * vec4(t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0, t.b); }
  return o; }
`;
export const MARK_PRE = lite => `uniform sampler2D uSten, uRel; uniform vec4 uFall; ${SPAR_GLSL}
float gBerg, gSnow = 0.0, gBlot; vec3 gWn;
${BERG_GLSL}`;
// Körs efter att markens vanliga färg är satt. bas = färgen ur kartan innan något mönster lagts på.
export const MARK_MAIN = lite => ` {
 gWn = normalize(vNormal * mat3(viewMatrix)); vec3 wx = dFdx(vSnw), wy = dFdy(vSnw);
 float mx = max(bas.r, max(bas.g, bas.b)), mn = min(bas.r, min(bas.g, bas.b)), sat = (mx - mn) / max(mx, 0.01);
 float stup = smoothstep(0.80, 0.62, gWn.y + (d2.b - 0.5) * 0.16), gra = smoothstep(0.42, 0.24, sat) * (1.0 - grassy) * smoothstep(0.62, 0.45, mx);
 gBerg = max(stup, gra * 0.85) * (1.0 - smoothstep(0.985, 0.999, gWn.y) * 0.35);
 gBlot = uFall.w * smoothstep(uFall.w, uFall.w * 0.35, length((vSnw - uFall.xyz) * vec3(1.15, 0.42, 1.0)));
 float fine = smoothstep(90.0, 12.0, gDist);
 if (gBerg > 0.01) {
  vec4 a = bergYta(vSnw, gWn, 7.5, wx, wy);
  ${lite ? 'vec4 b = vec4(0.0, 0.0, 0.0, 0.5);' : 'vec4 b = gDist < 70.0 ? bergYta(vSnw + 3.1, gWn, 2.1, wx, wy) : vec4(0.0, 0.0, 0.0, 0.5); b = mix(vec4(0.0, 0.0, 0.0, 0.5), b, smoothstep(70.0, 45.0, gDist));'}
  vec4 c = ${lite ? 'vec4(0.0, 0.0, 0.0, 0.2 + 0.6 * big)' : 'bergYta(vSnw + 11.0, gWn, 41.0, wx, wy)'};   // stora block och skrevor som syns på långt håll
  float h = a.w * 0.5 + b.w * 0.2 + c.w * 0.3, hal = smoothstep(0.24, 0.52, a.w) * mix(1.0, smoothstep(0.12, 0.42, b.w), 0.5 * fine) * (0.55 + 0.45 * smoothstep(0.2, 0.5, c.w));
  float gl = dot(bas, vec3(0.3, 0.59, 0.11)), band = 0.5 + 0.5 * sin(vSnw.y * 0.9 + c.w * 7.0 + vSnw.x * 0.03);
  // Gräskulörta branter blir sten. Gråa behåller sin egen ton, så att vulkanen är svart och fjället grått.
  vec3 ton = mix(bas, vec3(gl) * vec3(1.06, 1.0, 0.93), 0.4); ton = mix(ton, mix(vec3(0.17, 0.155, 0.135), vec3(0.25, 0.235, 0.21), band), smoothstep(0.02, 0.10, grassy + (sat - 0.3) * 0.2));
  vec3 st = ton * (0.42 + 1.25 * h) * mix(0.28, 1.0, hal) * mix(vec3(1.04, 1.0, 0.95), vec3(0.93, 0.98, 1.06), smoothstep(0.35, 0.65, c.w));
  // Mossa och gräs på avsatserna, lavfläckar på de torra ytorna.
  float mos = smoothstep(0.34, 0.75, gWn.y + (a.y * 0.55 + b.y * 0.3) * 0.9 + (c.w - 0.5) * 0.5 + (big - 0.5) * 0.4) * smoothstep(150.0, 95.0, vSnw.y) * smoothstep(0.045, 0.1, gl);
  st = mix(st, mix(vec3(0.045, 0.085, 0.02), vec3(0.115, 0.165, 0.04), b.w * 0.6 + big * 0.4) * (0.55 + 0.8 * hal), mos * 0.78 * (1.0 - 0.5 * gBlot / max(uFall.w, 1.0)));
  st = mix(st, vec3(0.34, 0.33, 0.25) * (0.6 + 0.6 * h), smoothstep(0.66, 0.74, d2.b) * 0.3 * hal * (1.0 - mos));
  float bl = clamp(gBlot / max(uFall.w, 1.0) * 1.3, 0.0, 1.0); st *= mix(vec3(1.0), vec3(0.3, 0.32, 0.35), bl);
  diffuseColor.rgb = mix(diffuseColor.rgb, st, gBerg);
  gBump = mix(gBump, (a.xyz * 1.15 + b.xyz * 0.75 * fine + c.xyz * 0.9) * smoothstep(900.0, 200.0, gDist), gBerg);
 }
 // Jord, grus och sand på nära håll. Sanden är ljus och gul, jorden mörkare.
 float los = (1.0 - grassy) * (1.0 - gBerg);
 ${lite ? 'if (los > 0.02 && gDist < 30.0)' : 'if (los > 0.02 && gDist < 60.0)'} {
  float sa = smoothstep(0.3, 0.46, mx) * smoothstep(0.95, 0.7, bas.b / max(bas.r, 0.01)), rip = smoothstep(1180.0, 1260.0, vSnw.z) * (0.45 + 0.55 * smoothstep(0.35, 0.7, big)), nk = smoothstep(${lite ? '30.0, 8.0' : '60.0, 12.0'}, gDist) * los;
  vec2 u1 = vSnw.xz / 2.6, u2 = vSnw.xz / 3.4 + (d2.b - 0.5) * 0.25;
  float e1 = 1.0 / 256.0, sr = sa * rip, j0 = 0.5, s0 = 0.5; vec2 jg = vec2(0.0), sg = vec2(0.0);   // bara det som syns på platsen läses
  if (sr < 0.98) { vec2 ax = wx.xz / 2.6, ay = wy.xz / 2.6; j0 = textureGrad(uRel, u1, ax, ay).r;${lite ? '' : ' jg = j0 - vec2(textureGrad(uRel, u1 + vec2(e1, 0.0), ax, ay).r, textureGrad(uRel, u1 + vec2(0.0, e1), ax, ay).r);'} }
  if (sr > 0.02) { vec2 ax = wx.xz / 3.4, ay = wy.xz / 3.4; s0 = textureGrad(uRel, u2, ax, ay).g;${lite ? '' : ' sg = s0 - vec2(textureGrad(uRel, u2 + vec2(e1, 0.0), ax, ay).g, textureGrad(uRel, u2 + vec2(0.0, e1), ax, ay).g);'} }
${lite ? '' : `  gBump += nk * mix(vec3(jg.x, 0.0, jg.y) * mix(3.4 - 1.6 * smoothstep(0.0, 0.01, bas.g - bas.r), 2.6, sa), vec3(sg.x, 0.0, sg.y) * 3.6, sr);`}
  diffuseColor.rgb *= mix(1.0, mix(mix(0.72 + 0.62 * j0, 0.84 + 0.36 * j0, sa), 0.86 + 0.3 * s0, sa * rip), nk);
 }
 }`;
// Spåren läggs sist, så att de syns i snön också.
export const MARK_SPAR = lite => `// Spåren efter hovar och fötter.
 float sk = sparK(vSnw.xz) * (1.0 - gBerg * (1.0 - gSnow)) * smoothstep(${lite ? '22.0, 12.0' : '30.0, 16.0'}, gDist);
 if (sk > 0.01) { vec2 tu = vSnw.xz / uTrO.z; float te = 1.3 / float(textureSize(uTr, 0).x); vec3 t0 = texture2D(uTr, tu).rgb; float mjuk = mix(mix(1.0, 0.4, grassy), 1.0, gSnow);
  vec2 h = vec2(-1.0, 0.55); float th = dot(t0.rg, h), tx = (dot(texture2D(uTr, tu + vec2(te, 0.0)).rg, h) - th) * 1.7, tz = (dot(texture2D(uTr, tu + vec2(0.0, te)).rg, h) - th) * 1.7;
  gBump += vec3(-tx, 0.0, -tz) * 2.7 * mjuk * sk; gTr = vec2(t0.r, t0.g) * mjuk * sk;
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.34, 0.31, 0.29), vec3(0.50, 0.61, 0.80), gSnow), gTr.x) * (1.0 + 0.3 * gTr.y) * (1.0 - 0.2 * grassy * (1.0 - gSnow) * t0.b * sk); }`;
// Bergets blöta glans vid fallet.
export const MARK_GLOW = ` { float bl = clamp(gBlot / max(uFall.w, 1.0) * 1.3, 0.0, 1.0) * gBerg; if (bl > 0.01) { vec3 vv = normalize(vViewPosition); float f = pow(1.0 - max(dot(vv, normal), 0.0), 3.0), s = pow(max(normal.y * 0.5 + 0.5, 0.0), 9.0); totalEmissiveRadiance += uWetH * bl * (0.008 + 0.12 * f + 0.03 * s); } }`;

// ---------- Spårbilden ----------
// Alla hästar, ryttare och djur ropar hit när en hov, fot eller klöv landar. main.js bestämmer vad som händer där.
export const TRAMP = { hov: null, fot: null, klov: null };
export const HOV = 0, KANGA = 1, KLOV = 2, TUFS = 3, PLOG = 4;
// Bilden ligger fast i världen och viks runt, så att inget behöver flyttas när man rider. Bara remsorna som kommer in i kanten suddas.
export function buildSpar(renderer, { px, size }) {
  const rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const MAX = 160, P = new Float32Array(MAX * 4 * 2), U = new Float32Array(MAX * 4 * 2), K = new Float32Array(MAX * 4 * 3), idx = []; for (let i = 0; i < MAX; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 2).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aU', new THREE.BufferAttribute(U, 2).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aK', new THREE.BufferAttribute(K, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const base = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false, side: THREE.DoubleSide };
  const stamp = new THREE.ShaderMaterial({ ...base, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute vec2 aU; attribute vec3 aK; varying vec2 vU; varying vec3 vK; void main(){ vU = aU; vK = aK; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vU; varying vec3 vK;   // vK: sort, styrka, hur hårt det sparkas bakåt
float el(vec2 p, vec2 c, vec2 r){ return length((p - c) / r); }
void main(){ vec2 p = vU; float d = 0.0, rim = 0.0, t = vK.x;
 if (t > 3.5) { float l = length(p); gl_FragColor = vec4(smoothstep(0.78, 0.25, l) * vK.y, smoothstep(0.55, 0.8, l) * smoothstep(1.0, 0.82, l) * 0.8 * vK.y, 0.0, 1.0); return; }
 if (t > 2.5) { gl_FragColor = vec4(0.0, 0.0, smoothstep(1.0, 0.25, length(p)) * vK.y, 1.0); return; }
 float e;   // avstånd där 1 är avtryckets kant
 if (t < 0.5) { e = el(p, vec2(0.0), vec2(0.60, 0.66)); float in1 = smoothstep(1.0, 0.86, e), fr = smoothstep(0.17, 0.05, abs(p.x) + max(p.y, -0.5) * 0.3) * smoothstep(0.34, 0.1, p.y); d = in1 * mix(0.62, 1.0, smoothstep(0.52, 0.72, e)); d *= 1.0 - 0.5 * fr * in1; d *= 1.0 - 0.45 * smoothstep(-0.38, -0.6, p.y) * smoothstep(0.24, 0.1, abs(p.x)); }
 else if (t < 1.5) { float a = el(p, vec2(0.0, 0.24), vec2(0.40, 0.48)), b = el(p, vec2(0.0, -0.48), vec2(0.32, 0.26)); e = min(a, b); d = smoothstep(1.0, 0.8, e) * (0.8 + 0.2 * step(0.0, sin(p.y * 42.0))); }
 else { float a = el(p, vec2(-0.27, 0.0), vec2(0.24, 0.62)), b = el(p, vec2(0.27, 0.0), vec2(0.24, 0.62)); e = min(a, b); d = smoothstep(1.0, 0.75, e); }
 rim = smoothstep(0.92, 1.08, e) * smoothstep(1.62, 1.12, e) * (0.62 + vK.z * smoothstep(0.3, -0.7, p.y));
 gl_FragColor = vec4(d * vK.y, rim * vK.y, 0.0, 1.0); }` });
  const fade = new THREE.ShaderMaterial({ ...base, uniforms: { uC: { value: new THREE.Vector3() } }, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 0.0); }' });
  const wipe = new THREE.ShaderMaterial({ ...base, transparent: false, blending: THREE.NoBlending, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }' });
  const cam = new THREE.Camera(), mk = (g, m) => { const o = new THREE.Mesh(g, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); return s; };
  const wg = new THREE.BufferGeometry(), WP = new Float32Array(4 * 4 * 3); wg.setAttribute('position', new THREE.BufferAttribute(WP, 3)); wg.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11, 12, 13, 14, 14, 13, 15]);
  const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  for (const g of [geo, full, wg]) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  const sS = mk(geo, stamp), sF = mk(full, fade), sW = mk(wg, wipe), sA = mk(full, wipe);
  let n = 0, cx = NaN, cz = NaN, ft = 0, live = 0; const ST = 2, H = size / 2, mod = (a, b) => ((a % b) + b) % b;
  SPAR.uTr.value = rt.texture; SPAR.uTrO.value.set(0, 0, size, 0);
  const quad = (x, z, hw, hl, yaw, k, s, b) => { if (n >= MAX) return; const c = Math.cos(yaw), q = Math.sin(yaw);
    for (let i = 0; i < 4; i++) { const u = i & 1 ? 1 : -1, v = i & 2 ? 1 : -1, px2 = x - c * u * hw + q * v * hl, pz2 = z + q * u * hw + c * v * hl, o = (n * 4 + i); P[o * 2] = px2 / size * 2 - 1; P[o * 2 + 1] = pz2 / size * 2 - 1; U[o * 2] = u; U[o * 2 + 1] = v; K[o * 3] = k; K[o * 3 + 1] = s; K[o * 3 + 2] = b; } n++; };
  const run = (sc) => { const a = renderer.autoClear, t = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(t); renderer.autoClear = a; renderer.shadowMap.autoUpdate = sh; };
  return { rt, size, near(x, z) { return Math.max(Math.abs(x - cx), Math.abs(z - cz)) < H - 2; },
    // Ett avtryck: plats, riktning, sort, halva bredden och längden, styrka 0 till 1 och hur mycket som sparkas bakåt.
    stamp(x, z, yaw, kind, hw, hl, s, back = 0) { if (!(s > 0.02) || !this.near(x, z)) return; const X = mod(x, size), Z = mod(z, size), r = Math.hypot(hw, hl);
      for (const dx of X < r ? [0, size] : X > size - r ? [0, -size] : [0]) for (const dz of Z < r ? [0, size] : Z > size - r ? [0, -size] : [0]) quad(X + dx, Z + dz, hw, hl, yaw, kind, Math.min(1, s), back); live = 130; },
    clear() { cx = NaN; n = 0; },
    update(dt, x, z) {
      const nx = Math.round(x / ST) * ST, nz = Math.round(z / ST) * ST;
      if (nx !== cx || nz !== cz) {
        if (live > 0 || !(cx === cx)) { if (!(Math.abs(nx - cx) < H && Math.abs(nz - cz) < H)) run(sA);
          else { WP.fill(0); let q = 0; const strip = (a0, a1, ver) => { const L = a1 - a0; let s = mod(a0, size); const put = (u0, u1) => { const A = u0 / size * 2 - 1, B = u1 / size * 2 - 1, o = q++ * 12; const pts = ver ? [A, -1, B, -1, A, 1, B, 1] : [-1, A, 1, A, -1, B, 1, B]; for (let i = 0; i < 4; i++) { WP[o + i * 3] = pts[i * 2]; WP[o + i * 3 + 1] = pts[i * 2 + 1]; } }; if (s + L > size) { put(s, size); put(0, s + L - size); } else put(s, s + L); };
            if (nx !== cx) nx > cx ? strip(cx + H, nx + H, 1) : strip(nx - H, cx - H, 1); if (nz !== cz) nz > cz ? strip(cz + H, nz + H, 0) : strip(nz - H, cz - H, 0); wg.attributes.position.needsUpdate = true; run(sW); } }
        cx = nx; cz = nz; SPAR.uTrO.value.set(cx, cz, size, 1); }
      // Hov- och fotspåren bleknar på två minuter. Gräset reser sig på en halv.
      live -= dt; if (live > 0 && (ft += dt) > 0.46) { const k = Math.min(20, Math.round(ft / 0.46)); ft = 0; fade.uniforms.uC.value.set(k / 255, k / 255, k * 4 / 255); run(sF); }
      if (n) { geo.setDrawRange(0, n * 6); geo.attributes.position.needsUpdate = geo.attributes.aU.needsUpdate = geo.attributes.aK.needsUpdate = true; run(sS); n = 0; } } };
}

// Lösa stenar med samma yta som berget. aWy är vattenytans höjd där stenen ligger: strax ovanför den är stenen blöt och mörk.
// ljus: hur mycket ljusare stenen är än det vanliga berget.
export function stenMaterial(lite, ljus = 1) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, YTA); s.uniforms.uSnT = SNOW;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWy; varying vec3 vSw, vSn; varying float vWy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { mat4 im = modelMatrix;\n#ifdef USE_INSTANCING\n im = modelMatrix * instanceMatrix;\n#endif\n vSw = (im * vec4(position, 1.0)).xyz; vSn = normalize(mat3(im) * normal); vWy = aWy; }');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vSw, vSn; varying float vWy; uniform sampler2D uSten; vec3 gB;\n${SNO_GLSL}${BERG_GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', `vec3 wn = normalize(vSn), wx = dFdx(vSw), wy = dFdy(vSw); vec4 a = bergYta(vSw, wn, 2.6, wx, wy), b = ${lite ? 'vec4(0.0, 0.0, 0.0, 0.5)' : 'bergYta(vSw + 1.7, wn, 0.8, wx, wy)'}; float h = a.w * 0.65 + b.w * 0.35, hal = smoothstep(0.2, 0.5, a.w);
 vec3 st = mix(vec3(0.16, 0.155, 0.145), vec3(0.27, 0.26, 0.235), a.w) * (0.45 + 1.2 * h) * mix(0.4, 1.0, hal) * vec3(${ljus.toFixed(2)}, ${ljus.toFixed(2)}, ${(ljus === 1 ? 1 : ljus * 1.07).toFixed(2)}); float mos = smoothstep(0.55, 0.95, wn.y + a.y * 0.5 + (b.w - 0.5) * 0.4) * smoothstep(0.3, 0.7, vSw.y - vWy); st = mix(st, mix(vec3(0.05, 0.09, 0.02), vec3(0.12, 0.17, 0.04), b.w), mos * 0.85);
 float blot = smoothstep(0.42, 0.12, vSw.y - vWy + (a.w - 0.5) * 0.25); st *= mix(1.0, 0.36, blot);
 { float sp = snoP(vSw); if (sp > 0.0) { sp *= smoothstep(0.12, 0.5, wn.y + (b.w - 0.5) * 0.5) * (1.0 - blot); st = mix(st, vec3(0.50, 0.56, 0.66), sp); a.xyz *= 1.0 - 0.8 * sp; } } diffuseColor.rgb = st; gB = a.xyz * 1.0 + b.xyz * 0.6;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gB, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float f = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0); totalEmissiveRadiance += vec3(0.5, 0.6, 0.7) * blot * f * 0.16; }'); };
  m.customProgramCacheKey = () => 'sten' + (lite ? 1 : 0) + ljus; return m;
}

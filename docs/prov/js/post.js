// Efterbehandling av bilden: ljusa ytor får ett mjukt sken, och färgerna får en lätt filmisk ton
// med varmare ljus, svalare skuggor och mörkare hörn. Används på datorer och starka mobiler.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SUNV } from './fx.js?v=1798893897';
import { FARG_GLSL, GYLLENE } from './farg.js?v=1798893897';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Sista steget: solstrålar genom dis och trädkronor, oskärpa ut mot kanterna i hög fart, sedan skärmens färger och den filmiska tonen.
// Allt görs i ett enda steg rakt på skärmen. Varje extra steg är en hel bild till att skriva och läsa, och det är det som kostar mest på en telefon.
const SLUT = `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uRays, uBlur, uAspect; uniform vec3 uRayCol; uniform float uVig, uSat, uWarm;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
${GYLLENE ? FARG_GLSL : 'vec3 farg(vec3 c){ return c; }'}
vec3 stralar(vec3 c){
  if (uBlur > 0.01) { vec2 d = vUv - 0.5; float k = uBlur * smoothstep(0.16, 0.72, length(d)) * 0.02; vec3 a = c; for (int i = 1; i <= 6; i++) a += texture2D(tDiffuse, vUv - d * k * float(i)).rgb; c = a / 7.0; }
  if (uRays > 0.01) { vec2 dl = uSun - vUv; float dist = length(dl * vec2(uAspect, 1.0)); vec2 st = dl / 22.0 * 0.92, q = vUv; float w = 1.0, acc = 0.0;
    for (int i = 0; i < 22; i++) { q += st; vec3 s = texture2D(tDiffuse, clamp(q, 0.001, 0.999)).rgb; acc += smoothstep(0.62, 1.5, dot(s, vec3(0.2126, 0.7152, 0.0722))) * w; w *= 0.95; }
    c += uRayCol * (acc / 22.0) * uRays * smoothstep(1.25, 0.05, dist); }
  return c;
}
vec3 ton(vec3 c){
  c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0)).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);                                   // lite mer färg
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12); c = pow(c, vec3(0.9));                   // mjuk kontrastkurva
  c += uWarm * (vec3(0.034, 0.012, -0.03) * smoothstep(0.42, 1.0, l) + vec3(-0.02, 0.002, 0.034) * smoothstep(0.5, 0.0, l));   // varma högdagrar, svala skuggor
  c = farg(clamp(c, 0.0, 1.0));
  vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.35, 0.95, length(q * vec2(1.15, 1.0)) * 1.25);   // mörkare hörn
  return clamp(c, 0.0, 1.0);
}
`;
const slutU = () => ({ uSun: { value: new THREE.Vector2(0.5, 0.8) }, uRays: { value: 0 }, uBlur: { value: 0 }, uAspect: { value: 1.6 }, uRayCol: { value: new THREE.Color(1, 0.9, 0.7) }, uVig: { value: 0.2 }, uSat: { value: 1.08 }, uWarm: { value: 1 }, toneMappingExposure: { value: 1 } });
const FS = 'precision highp float; varying vec2 vUv;\n', VR = 'precision highp float; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Djupet i bilden: mjuka skuggor där saker möts (under löv, i gräset, mellan hov och mark) och solljus som sprids i diset.
// Skuggorna räknas i halv upplösning och jämnas ut utan att flyta över kanter.
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', LIN = 'uniform sampler2D tDepth; uniform mat4 uI; float lin(vec2 u){ vec4 p = uI * vec4(0.0, 0.0, texture2D(tDepth, u).r * 2.0 - 1.0, 1.0); return -p.z / p.w; }\n';
class DepthPass {
  constructor(camera, slut) {
    this.cam = camera; this.fog = new THREE.Color(); this.far = 1600; this.haze = 1; this.fine = 1; this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType });
    const U = { tDepth: { value: null }, uI: { value: new THREE.Matrix4() }, uPr: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2() } };
    this.m1 = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `uniform sampler2D tDepth; uniform mat4 uI; uniform vec2 uPr, uR; varying vec2 vUv;
vec3 vp(vec2 u){ u = (floor(u / uR) + 0.5) * uR; vec4 p = uI * vec4(vec3(u, texture2D(tDepth, u).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){ if (texture2D(tDepth, vUv).r > 0.99999) { gl_FragColor = vec4(1.0); return; }
 vec2 B = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uR; vec3 P = vp(B), a = vp(B + vec2(uR.x, 0.0)) - P, b = P - vp(B - vec2(uR.x, 0.0)), c = vp(B + vec2(0.0, uR.y)) - P, e = P - vp(B - vec2(0.0, uR.y));
 vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e)); vec2 g = mod(gl_FragCoord.xy, 4.0); float ph = (g.x + floor(g.y) * 4.0) / 16.0 * 6.2832, d = -P.z, occ = 0.0, n = 0.0;
 for (int i = 0; i < 12; i++) { float k = (float(i) + 0.5) / 12.0, an = ph + float(i) * 2.4, rad = i < 6 ? 0.4 : 1.8; vec2 o = vec2(cos(an), sin(an)) * sqrt(fract(k * 2.0) + 0.03) * rad * uPr * 0.5 / d; o *= min(1.0, 0.18 / max(length(o), 1e-4)); vec2 u = B + o; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) continue; n += 1.0;   // utanför bilden finns inget djup att läsa
  vec3 Q = vp(u) - P; float l = length(Q); occ += max(0.0, dot(N, Q / max(l, 1e-3)) - 0.13) * smoothstep(rad * 1.7, rad * 0.3, l); }
 gl_FragColor = vec4(1.0 - clamp(occ / max(n, 6.0) * 2.2, 0.0, 0.8) * smoothstep(220.0, 60.0, d)); }` });
    // Diset och kontaktskuggorna läggs på världens bild. Finns båda i två former: som eget steg före skenet, och utan skuggor direkt i sista steget.
    const LUFT = `uniform vec3 uSunV, uSunC; uniform vec2 uPr; uniform float uFar, uHz;
vec3 dis(vec3 c, float d, float A){ c *= mix(vec3(0.86, 0.92, 1.0) * A, vec3(1.0), A);
 vec3 V = normalize(vec3((vUv * 2.0 - 1.0) / uPr, -1.0)); float g = max(dot(V, uSunV), 0.0), hz = 1.0 - exp(-max(0.0, d - 8.0) / uFar * 5.0); return c + uSunC * uHz * hz * (0.10 * pow(g, 3.0) + 0.24 * pow(g, 16.0)); }
`, UL = { ...U, tDiffuse: { value: null }, uSunV: SUNV.uSunV, uSunC: SUNV.uSunC, uFar: { value: 1600 }, uHz: { value: 1 } };
    this.m2 = new THREE.RawShaderMaterial({ uniforms: { ...UL, tAo: { value: this.ao.texture }, uAo: { value: 1 }, uA: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: VR, fragmentShader: FS + LIN + LUFT + `uniform sampler2D tDiffuse, tAo; uniform vec2 uA; uniform float uAo;
void main(){ vec4 c = texture2D(tDiffuse, vUv); if (texture2D(tDepth, vUv).r > 0.99999) { gl_FragColor = c; return; }
 float d = lin(vUv), s = 0.0, w = 0.0; for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec2 u = vUv + (vec2(float(x), float(y)) - 1.5) * uA; float k = exp(-abs(lin(u) - d) / (0.04 * d + 0.05)) + 1e-4; s += texture2D(tAo, u).r * k; w += k; }
 gl_FragColor = vec4(dis(c.rgb, d, mix(1.0, s / w, uAo)), c.a); }` });
    this.m3 = new THREE.RawShaderMaterial({ uniforms: { ...UL, ...slut }, depthTest: false, depthWrite: false, vertexShader: VR, fragmentShader: FS + LIN + LUFT + SLUT + `void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (texture2D(tDepth, vUv).r <= 0.99999) c = dis(c, lin(vUv), 1.0); gl_FragColor = vec4(ton(c), 1.0); }` });
    this.q3 = new FullScreenQuad(this.m3);
    this.q1 = new FullScreenQuad(this.m1); this.q2 = new FullScreenQuad(this.m2);
  }
  setSize(w, h) { const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.ao.setSize(a, b); this.m2.uniforms.uA.value.set(1 / a, 1 / b); this.m1.uniforms.uR.value.set(1 / w, 1 / h); }
  // ut: bilden att rita i, eller null för att gå direkt till skärmen utan de dyra effekterna
  render(rn, W, ut) { const u = this.m1.uniforms, v = this.m2.uniforms, c = this.cam; u.tDepth.value = W.depthTexture; u.uI.value.copy(c.projectionMatrixInverse); u.uPr.value.set(c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]); v.uFar.value = this.far; v.uHz.value = this.haze; v.tDiffuse.value = W.texture;
    if (!ut) { rn.setRenderTarget(null); this.q3.render(rn); return; }
    v.uAo.value = this.fine; rn.setRenderTarget(this.ao); this.q1.render(rn); rn.setRenderTarget(ut); this.q2.render(rn); }
}

export function buildPost(renderer, scene, camera) {
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()), w0 = size.x, h0 = size.y;
    // Världen ritas med kantutjämning och djup. De andra stegen täcker hela bilden och har inga kanter att jämna ut, så deras bild är enkel.
    const W = new THREE.WebGLRenderTarget(w0, h0, { type: THREE.HalfFloatType, samples: 4 }), A = new THREE.WebGLRenderTarget(w0, h0, { type: THREE.HalfFloatType, depthBuffer: false });
    W.depthTexture = new THREE.DepthTexture(w0, h0, THREE.UnsignedIntType);
    const U = slutU(), air = new DepthPass(camera, U), bloom = new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.24, 0.6, 1.0); bloom.renderToScreen = false;
    const slut = new THREE.RawShaderMaterial({ uniforms: { ...U, tDiffuse: { value: A.texture } }, depthTest: false, depthWrite: false, vertexShader: VR, fragmentShader: FS + SLUT + 'void main(){ gl_FragColor = vec4(ton(stralar(texture2D(tDiffuse, vUv).rgb)), 1.0); }' }), qs = new FullScreenQuad(slut); let klar = false;
    return { target: W,
      render() { const tg = renderer.getRenderTarget(), ac = renderer.autoClear; U.toneMappingExposure.value = renderer.toneMappingExposure;
        renderer.autoClear = true; renderer.setRenderTarget(W); renderer.render(scene, camera);   // autoClear: en telefon slipper då läsa in den förra bilden före varje steg
        if (!klar) { klar = true; air.render(renderer, W, null); air.render(renderer, W, A); bloom.render(renderer, null, A); }   // båda vägarna byggs i första bilden, så att det inte hackar när spelet byter
        if (air.fine > 0) { air.render(renderer, W, A); bloom.render(renderer, null, A); renderer.setRenderTarget(null); qs.render(renderer); } else air.render(renderer, W, null);
        renderer.autoClear = ac; renderer.setRenderTarget(tg); },
      // 1: alla effekter. 0: bara ljus, dis och färgton, i ett enda steg.
      setFine(k) { air.fine = k; bloom.strength = 0.24 * k; },
      setSize(w, h, pr) { const a = Math.floor(w * pr), b = Math.floor(h * pr); W.setSize(a, b); A.setSize(a, b); air.setSize(a, b); bloom.setSize(a, b); U.uAspect.value = w / h; }, bloom, light: { uniforms: U }, air };
  } catch (e) { console.warn('Efterbehandlingen kunde inte startas.', e && e.message); return null; }
}

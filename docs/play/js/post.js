// Efterbehandling av bilden: ljusa ytor får ett mjukt sken, och färgerna får en lätt filmisk ton
// med varmare ljus, svalare skuggor och mörkare hörn. Används på datorer och starka mobiler.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SUNV } from './fx.js?v=1798815797';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Grade = { uniforms: { tDiffuse: { value: null }, uVig: { value: 0.2 }, uSat: { value: 1.08 }, uWarm: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uWarm; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);                                   // lite mer färg
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12); c = pow(c, vec3(0.9));                   // mjuk kontrastkurva
  c += uWarm * (vec3(0.034, 0.012, -0.03) * smoothstep(0.42, 1.0, l) + vec3(-0.02, 0.002, 0.034) * smoothstep(0.5, 0.0, l));   // varma högdagrar, svala skuggor
  vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.35, 0.95, length(q * vec2(1.15, 1.0)) * 1.25);   // mörkare hörn
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}` };

// Solstrålar genom dis och trädkronor, och oskärpa ut mot kanterna i hög fart. Körs i ett steg, innan färgerna görs om för skärmen.
const Light = { uniforms: { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.8) }, uRays: { value: 0 }, uBlur: { value: 0 }, uAspect: { value: 1.6 }, uRayCol: { value: new THREE.Color(1, 0.9, 0.7) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uRays, uBlur, uAspect; uniform vec3 uRayCol; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  if (uBlur > 0.01) { vec2 d = vUv - 0.5; float k = uBlur * smoothstep(0.16, 0.72, length(d)) * 0.02; vec3 a = c; for (int i = 1; i <= 6; i++) a += texture2D(tDiffuse, vUv - d * k * float(i)).rgb; c = a / 7.0; }
  if (uRays > 0.01) { vec2 dl = uSun - vUv; float dist = length(dl * vec2(uAspect, 1.0)); vec2 st = dl / 22.0 * 0.92, q = vUv; float w = 1.0, acc = 0.0;
    for (int i = 0; i < 22; i++) { q += st; vec3 s = texture2D(tDiffuse, clamp(q, 0.001, 0.999)).rgb; acc += smoothstep(0.62, 1.5, dot(s, vec3(0.2126, 0.7152, 0.0722))) * w; w *= 0.95; }
    c += uRayCol * (acc / 22.0) * uRays * smoothstep(1.25, 0.05, dist); }
  gl_FragColor = vec4(c, 1.0);
}` };

// Djupet i bilden: mjuka skuggor där saker möts (under löv, i gräset, mellan hov och mark) och solljus som sprids i diset.
// Skuggorna räknas i halv upplösning och jämnas ut utan att flyta över kanter.
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', LIN = 'uniform sampler2D tDepth; uniform mat4 uI; float lin(vec2 u){ vec4 p = uI * vec4(0.0, 0.0, texture2D(tDepth, u).r * 2.0 - 1.0, 1.0); return -p.z / p.w; }\n';
class DepthPass extends Pass {
  constructor(camera) {
    super(); this.cam = camera; this.fog = new THREE.Color(); this.far = 1600; this.haze = 1; this.fine = 1; this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType });
    const U = { tDepth: { value: null }, uI: { value: new THREE.Matrix4() }, uPr: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2() } };
    this.m1 = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `uniform sampler2D tDepth; uniform mat4 uI; uniform vec2 uPr, uR; varying vec2 vUv;
vec3 vp(vec2 u){ u = (floor(u / uR) + 0.5) * uR; vec4 p = uI * vec4(vec3(u, texture2D(tDepth, u).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){ if (texture2D(tDepth, vUv).r > 0.99999) { gl_FragColor = vec4(1.0); return; }
 vec2 B = (floor(gl_FragCoord.xy) * 2.0 + 0.5) * uR; vec3 P = vp(B), a = vp(B + vec2(uR.x, 0.0)) - P, b = P - vp(B - vec2(uR.x, 0.0)), c = vp(B + vec2(0.0, uR.y)) - P, e = P - vp(B - vec2(0.0, uR.y));
 vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e)); vec2 g = mod(gl_FragCoord.xy, 4.0); float ph = (g.x + floor(g.y) * 4.0) / 16.0 * 6.2832, d = -P.z, occ = 0.0, n = 0.0;
 for (int i = 0; i < 12; i++) { float k = (float(i) + 0.5) / 12.0, an = ph + float(i) * 2.4, rad = i < 6 ? 0.4 : 1.8; vec2 o = vec2(cos(an), sin(an)) * sqrt(fract(k * 2.0) + 0.03) * rad * uPr * 0.5 / d; o *= min(1.0, 0.18 / max(length(o), 1e-4)); vec2 u = B + o; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) continue; n += 1.0;   // utanför bilden finns inget djup att läsa
  vec3 Q = vp(u) - P; float l = length(Q); occ += max(0.0, dot(N, Q / max(l, 1e-3)) - 0.13) * smoothstep(rad * 1.7, rad * 0.3, l); }
 gl_FragColor = vec4(1.0 - clamp(occ / max(n, 6.0) * 2.2, 0.0, 0.8) * smoothstep(220.0, 60.0, d)); }` });
    this.m2 = new THREE.ShaderMaterial({ uniforms: { ...U, tDiffuse: { value: null }, tAo: { value: this.ao.texture }, uSunV: SUNV.uSunV, uSunC: SUNV.uSunC, uFar: { value: 1600 }, uHz: { value: 1 }, uAo: { value: 1 }, uA: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: LIN + `uniform sampler2D tDiffuse, tAo; uniform vec2 uA, uPr; uniform vec3 uSunV, uSunC; uniform float uFar, uHz, uAo; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); if (texture2D(tDepth, vUv).r > 0.99999) { gl_FragColor = c; return; }
 float d = lin(vUv), s = 0.0, w = 0.0; if (uAo > 0.0) for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec2 u = vUv + (vec2(float(x), float(y)) - 1.5) * uA; float k = exp(-abs(lin(u) - d) / (0.04 * d + 0.05)) + 1e-4; s += texture2D(tAo, u).r * k; w += k; }
 float A = uAo > 0.0 ? mix(1.0, s / w, uAo) : 1.0; c.rgb *= mix(vec3(0.86, 0.92, 1.0) * A, vec3(1.0), A);
 vec3 V = normalize(vec3((vUv * 2.0 - 1.0) / uPr, -1.0)); float g = max(dot(V, uSunV), 0.0), hz = 1.0 - exp(-max(0.0, d - 8.0) / uFar * 5.0); c.rgb += uSunC * uHz * hz * (0.10 * pow(g, 3.0) + 0.24 * pow(g, 16.0));
 gl_FragColor = c; }` });
    this.q1 = new FullScreenQuad(this.m1); this.q2 = new FullScreenQuad(this.m2);
  }
  setSize(w, h) { const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.ao.setSize(a, b); this.m2.uniforms.uA.value.set(1 / a, 1 / b); this.m1.uniforms.uR.value.set(1 / w, 1 / h); }
  render(rn, wb, rb) { const u = this.m1.uniforms, v = this.m2.uniforms, c = this.cam; u.tDepth.value = rb.depthTexture; u.uI.value.copy(c.projectionMatrixInverse); u.uPr.value.set(c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]); v.uFar.value = this.far; v.uHz.value = this.haze; v.tDiffuse.value = rb.texture;
    v.uAo.value = this.fine; if (this.fine > 0) { rn.setRenderTarget(this.ao); this.q1.render(rn); } rn.setRenderTarget(this.renderToScreen ? null : wb); this.q2.render(rn); }
}

export function buildPost(renderer, scene, camera) {
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.renderTarget2.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);   // den bild som världen ritas i
    const air = new DepthPass(camera); composer.addPass(air);
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.24, 0.6, 1.0); composer.addPass(bloom);
    const light = new ShaderPass(Light); composer.addPass(light);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(Grade); composer.addPass(grade);
    return { target: composer.renderTarget2, render() { composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(); },   // världen ska alltid ritas i bilden med djup, även när antalet steg är udda
      // 1: alla effekter. 0: bara ljus, dis och färgton, som nästan inte kostar något.
      setFine(k) { air.fine = k; bloom.strength = 0.24 * k; bloom.enabled = light.enabled = k > 0; }, setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); light.uniforms.uAspect.value = w / h; }, bloom, grade, light, air };
  } catch (e) { console.warn('Efterbehandlingen kunde inte startas.', e && e.message); return null; }
}

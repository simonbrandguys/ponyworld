// Efterbehandling av bilden: ljusa ytor får ett mjukt sken, och färgerna får en lätt filmisk ton
// med varmare ljus, svalare skuggor och mörkare hörn. Används på datorer och starka mobiler.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Grade = { uniforms: { tDiffuse: { value: null }, uVig: { value: 0.2 }, uSat: { value: 1.1 }, uWarm: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat, uWarm; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);                                   // lite mer färg
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12); c = pow(c, vec3(0.94));                   // mjuk kontrastkurva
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

export function buildPost(renderer, scene, camera) {
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.2, 0.55, 1.0); composer.addPass(bloom);
    const light = new ShaderPass(Light); composer.addPass(light);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(Grade); composer.addPass(grade);
    return { render() { composer.render(); }, setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); light.uniforms.uAspect.value = w / h; }, bloom, grade, light };
  } catch (e) { console.warn('Efterbehandlingen kunde inte startas.', e && e.message); return null; }
}

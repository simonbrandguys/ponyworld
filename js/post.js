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
  c += uWarm * (vec3(0.022, 0.008, -0.02) * smoothstep(0.45, 1.0, l) + vec3(-0.012, 0.0, 0.02) * smoothstep(0.5, 0.0, l));   // varma högdagrar, svala skuggor
  vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.35, 0.95, length(q * vec2(1.15, 1.0)) * 1.25);   // mörkare hörn
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}` };

export function buildPost(renderer, scene, camera) {
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.2, 0.55, 1.0); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass(Grade); composer.addPass(grade);
    return { render() { composer.render(); }, setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); }, bloom, grade };
  } catch (e) { console.warn('Efterbehandlingen kunde inte startas.', e && e.message); return null; }
}

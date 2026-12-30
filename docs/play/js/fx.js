// Ljus genom tunna saker: löv, gräs och hästhår lyser upp när solen står bakom dem.
// Alla material delar samma två värden, som spelet uppdaterar en gång per bild.
import * as THREE from 'three';
export const SUNV = { uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0, 0, 0) } };
export function backlit(mat, k = 1) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => { if (prev) prev.call(mat, s, r); s.uniforms.uSunV = SUNV.uSunV; s.uniforms.uSunC = SUNV.uSunC;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunV, uSunC;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n  { vec3 sV = normalize(vViewPosition); float sB = pow(max(dot(-sV, uSunV), 0.0), 3.0) * 0.85 + max(dot(-normal, uSunV), 0.0) * 0.3; reflectedLight.directDiffuse += diffuseColor.rgb * uSunC * sB * ${k.toFixed(2)}; }`); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|bl' + k; mat.needsUpdate = true; return mat;
}

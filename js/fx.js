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
// Molnskuggorna: samma mönster och tid som i markens och gräsets material, så att ett träd mörknar samtidigt som marken under det.
export const CLOUD = { t: { value: 0 }, det: { value: null } };
// Mjuka övergångar i stället för att saker "poppar": varje träd, buske och sten tonas in och ut med ett fint prickmönster
// efter sitt eget avstånd till kameran. Två detaljnivåer som byter av varandra använder samma mönster, så att den ena fyller precis där den andra släpper.
// fd = (tonas in från, tonas ut från, längd in, längd ut), i meter.
export function ditherLod(base, fd) {
  const nm = base.clone(), bk = base.customProgramCacheKey; nm.userData = { ...base.userData };
  nm.onBeforeCompile = (s, r) => { if (base.onBeforeCompile) base.onBeforeCompile.call(base, s, r); s.uniforms.uFd = { value: fd }; s.uniforms.uCsT = CLOUD.t; s.uniforms.uCsD = CLOUD.det;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFd, vCs; uniform sampler2D uCsD; uniform float uCsT;').replace('#include <project_vertex>', '#include <project_vertex>\n vCs = 0.0;\n#ifdef USE_INSTANCING\n { vec2 cw = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz / 2000.0; cw = vec2(cw.x + 0.5, 0.5 - cw.y); vCs = smoothstep(0.44, 0.6, texture2D(uCsD, cw * 0.31 + uCsT * vec2(0.0016, 0.0006)).b * 0.6 + texture2D(uCsD, cw * 0.12 - uCsT * vec2(0.0004, 0.0009)).b * 0.4); }\n vFd = distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz, cameraPosition.xz);\n#else\n vFd = 0.0;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFd, vCs; uniform vec4 uFd;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.03), vec3(0.62, 0.67, 0.78), vCs);')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n { float fIn = uFd.x > 0.0 ? smoothstep(uFd.x, uFd.x + uFd.z, vFd) : 1.0, fOut = 1.0 - smoothstep(uFd.y, uFd.y + uFd.w, vFd);\n   if (fIn < 0.999 || fOut < 0.999) { float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (th >= fOut || th < 1.0 - fIn) discard; } }`); };
  nm.customProgramCacheKey = () => (bk ? bk.call(base) : '') + '|lod'; return nm;
}

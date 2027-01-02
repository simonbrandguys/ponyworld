// Ljus genom tunna saker: löv, gräs och hästhår lyser upp när solen står bakom dem.
// Alla material delar samma två värden, som spelet uppdaterar en gång per bild.
import * as THREE from 'three';
// Diset i luften: ett tunt lager börjar redan nära och tätnar mjukt, så att trädrader på olika avstånd skiljs åt. Gäller alla material som har dimma.
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );', 'float fogFactor = max( smoothstep( fogNear, fogFar, vFogDepth ), 0.62 * ( 1.0 - exp( - max( vFogDepth - 10.0, 0.0 ) / fogFar * 3.2 ) ) );');
export const SUNV = { uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0, 0, 0) } };
export function backlit(mat, k = 1) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => { if (prev) prev.call(mat, s, r); s.uniforms.uSunV = SUNV.uSunV; s.uniforms.uSunC = SUNV.uSunC;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunV, uSunC;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n  { vec3 sV = normalize(vViewPosition); float sB = pow(max(dot(-sV, uSunV), 0.0), 3.0) * 0.85 + max(dot(-normal, uSunV), 0.0) * 0.3; reflectedLight.directDiffuse += diffuseColor.rgb * uSunC * sB * ${k.toFixed(2)}; }`); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|bl' + k; mat.needsUpdate = true; return mat;
}
// Hur mycket snö som ligger i områden där det snöar, 0 till 1.
export const SNOW = { value: 0 };
// Snö på träd och stenar. snoP räknar samma sak som snowMask och fastSno i util.js: hur snöig platsen p är just nu.
export const SNO_GLSL = `uniform float uSnT;
float snoP(vec3 p){ float r2 = dot(p.xz, p.xz), r = sqrt(r2) + 0.001; if (r2 < 640000.0) return smoothstep(91.0, 106.0, p.y); if (p.z > -800.0) return 0.0;
 return max(smoothstep(168.0, 200.0, p.y), smoothstep(0.15, 0.8, uSnT) * max(smoothstep(1430.0, 1560.0, -p.z), smoothstep(36.0, 58.0, p.y)) * smoothstep(0.55, 0.8, -p.z / r) * smoothstep(830.0, 980.0, r)); }
`;
// Molnskuggorna: samma mönster och tid som i markens och gräsets material, så att ett träd mörknar samtidigt som marken under det.
export const CLOUD = { t: { value: 0 }, det: { value: null } };
// Trädens skuggor på marken, lästa ur en karta över alla kronor (se fartrees.js). uShO är hur långt skuggan faller åt solens håll till, uShK hur stark den är.
// Nära ryttaren finns riktiga skuggor, så där tonas de här bort.
export const SHADE = { uShM: { value: null }, uShO: { value: new THREE.Vector2() }, uShK: { value: 0 }, uJord: { value: null } };
export const SHADE_GLSL = (size, lite) => `uniform sampler2D uShM, uJord; uniform vec2 uShO; uniform float uShK;
vec3 treeShade(vec2 w, float d){ vec2 u = w / ${size.toFixed(1)} + 0.5, o = uShO / ${size.toFixed(1)}; ${lite ? 'float s = texture2D(uShM, u + o * 0.7).r;' : 'float s = max(max(texture2D(uShM, u + o * 0.5).r, texture2D(uShM, u + o * 0.75).r), texture2D(uShM, u + o).r);'}
  float c = texture2D(uShM, u).r, far = smoothstep(${lite ? '8.0, 20.0' : '22.0, 46.0'}, d); return mix(vec3(1.0), vec3(0.62, 0.68, 0.74), s * uShK * far) * (1.0 - 0.3 * c * step(1000.0, max(abs(w.x), abs(w.y)))); }`;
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

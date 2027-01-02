// Dimman i dalarna: den lägger sig lågt, i sänkor och över vatten, så att kullarna sticker upp ur den. Gäller alla material som har dis.
// En liten karta över landskapets medelhöjd talar om vad som är lågt just där. Räknas per hörn och inte per bildpunkt, så den kostar nästan ingenting.
import * as THREE from 'three';

export const DAL = { uDalT: { value: null }, uDalP: { value: null } };
const TEX = [null], P = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 1, 1, 0)];   // P[0] = (styrka, tid, kartans sida i meter, antal punkter), P[1] = dimmans färg
DAL.uDalT.value = TEX; DAL.uDalP.value = P;
// Hur tät dimman är i punkten w på avståndet d.
export const DAL_GLSL = `uniform sampler2D uDalT[1]; uniform vec4 uDalP[2];
float dalen(vec3 w, float d){ if (uDalP[0].x < 0.01 || d < 30.0) return 0.0; float b = textureLod(uDalT[0], (w.xz / uDalP[0].z + 0.5) * (1.0 - 1.0 / uDalP[0].w) + 0.5 / uDalP[0].w, 0.0).r, t = uDalP[0].y;
 float n = sin(w.x * 0.019 + t) * sin(w.z * 0.023 - t * 0.7) + 0.5 * sin(w.x * 0.051 - w.z * 0.037 + t * 1.3);
 return uDalP[0].x * smoothstep(1.5, -7.0, w.y - b - 1.6 * n) * smoothstep(30.0, 190.0, d); }
`;
const C = THREE.ShaderChunk;
C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth, vDal;\n' + DAL_GLSL);
C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vDal = dalen(cameraPosition + mvPosition.xyz * mat3(viewMatrix), vFogDepth);');
C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth, vDal; uniform vec4 uDalP[2];');
C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', 'gl_FragColor.rgb = mix( mix( gl_FragColor.rgb, fogColor, fogFactor ), uDalP[1].rgb, vDal );');
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms.fogColor) Object.assign(THREE.ShaderLib[k].uniforms, { uDalT: { value: TEX }, uDalP: { value: P } });

// H = höjderna i ett rutnät med n punkter per sida, size = sidan i meter.
export function buildDalar(H, n, size) {
  const R = 5, a = new Float32Array(n * n), b = new Float32Array(n * n), cl = v => Math.max(0, Math.min(n - 1, v)), M = Float32Array.from(H, v => Math.max(0, Math.min(v, 220)));
  for (const [s, d, dx, dy] of [[M, a, 1, 0], [a, b, 0, 1], [b, a, 1, 0], [a, b, 0, 1]]) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let t = 0; for (let k = -R; k <= R; k++) t += s[cl(j + dy * k) * n + cl(i + dx * k)]; d[j * n + i] = t / (2 * R + 1); }
  const h = new Uint16Array(n * n); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(b[i]);
  const t = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true; TEX[0] = t; P[0].z = size; P[0].w = n;
  return { styrka(s, tid, farg) { P[0].x = s; P[0].y = tid; P[1].set(farg.r, farg.g, farg.b, 0); } };
}

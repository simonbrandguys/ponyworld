// Spelets färgsättning: "Gyllene timme". Gräs och löv dras åt gulgrönt, himlen blir lite mjukare och högdagrarna varma, som en sensommarkväll.
// Den läggs på den färdiga bilden. Med efterbehandling (post.js) sker det i sista steget, annars i varje material genom three.js tonkurva.
// För att jämföra: lägg till ?farg=gammal i adressen, så syns spelet med de tidigare färgerna.
import * as THREE from 'three';
export const GYLLENE = !(typeof location !== 'undefined' && /[?&]farg=gammal\b/.test(location.search));
const ton = (r, g, b) => { const l = r * 0.2126 + g * 0.7152 + b * 0.0722; return `vec3(${[r, g, b].map(v => (v / l).toFixed(4)).join(', ')})`; };
// c är färgen som den visas på skärmen, mellan 0 och 1.
export const FARG_GLSL = `#ifndef FARG
#define FARG
vec3 farg(vec3 c){
  const vec3 L = vec3(0.2126, 0.7152, 0.0722); float l = dot(c, L), hi = max(c.r, max(c.g, c.b)) + 1e-4, lo = min(c.r, min(c.g, c.b)), m = min(1.0, (hi - lo) / hi * 1.7);
  float gr = smoothstep(0.0, 0.3, (c.g - max(c.r * 0.93, c.b)) / hi), bl = smoothstep(0.04, 0.35, (c.b - c.r) / hi) * smoothstep(0.15, 0.4, l) * (1.0 - gr);
  c = mix(c, l * mix(vec3(1.0), ${ton(1.14, 1.02, 0.42)}, m), gr * 0.62); c = mix(c, l * mix(vec3(1.0), ${ton(0.98, 1.0, 1.06)}, m), bl * 0.5);
  c = clamp(mix(vec3(l), c, 1.04), 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22 * smoothstep(0.1, 0.4, l)); l = dot(c, L);
  return clamp(c + vec3(0.07, 0.022, -0.085) * smoothstep(0.35, 1.0, l) + vec3(0.018, -0.008, 0.012) * smoothstep(0.55, 0.0, l) * smoothstep(0.02, 0.3, l), 0.0, 1.0); }
#endif
`;
// För himlen och annat som inte går genom tonkurvan: samma färger, men bara när det ritas rakt på skärmen.
THREE.ShaderChunk.farg_fragment = '#if defined( FARG ) && defined( TONE_MAPPING )\n gl_FragColor.rgb = pow( farg( pow( clamp( gl_FragColor.rgb, 0.0, 1.0 ), vec3( 0.454545 ) ) ), vec3( 2.2 ) );\n#endif\n';
// Utan efterbehandling: samma färger direkt i materialen.
export function fargTon(renderer) {
  if (!GYLLENE) return; const A = 'vec3 CustomToneMapping( vec3 color ) { return color; }', C = THREE.ShaderChunk;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(A, '\n' + FARG_GLSL + 'vec3 CustomToneMapping( vec3 color ) { return pow( farg( pow( ACESFilmicToneMapping( color ), vec3( 0.454545 ) ) ), vec3( 2.2 ) ); }'); renderer.toneMapping = THREE.CustomToneMapping;
}

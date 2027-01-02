// Träden på håll och trädens skuggor över landskapet.
// Ett träd långt bort ritas som en enda skiva som alltid vänder sig mot kameran. Bilden på den väljs efter varifrån man tittar:
// åtta håll runt trädet och fyra höjder, så att trädet ser rätt ut även ovanifrån. Bredvid färgen sparas lövverkets lutning,
// så att solen lyser på rätt sida av kronan även på en kilometers håll.
import * as THREE from 'three';
import { SHADE, SNOW, SNO_GLSL } from './fx.js?v=1798898220';
const COLS = 8, ROWS = 4, ELEV = [0, 0.35, 0.75, 1.2], PAD = 1.06;
const SNOF = 'vec3(0.50, 0.56, 0.66)';   // snöns färg, samma som på marken
const v3 = v => `vec3(${[v.x, v.y, v.z].map(k => k.toFixed(4)).join(', ')})`;

// Kronans egen skugga: mörkare inåt och nedåt, ljusare i toppen och ytterst. Samma formel används för träden nära.
export function crown(geo) { geo.computeBoundingBox(); const c = new THREE.Vector3(), s = new THREE.Vector3(); geo.boundingBox.getCenter(c); geo.boundingBox.getSize(s).multiplyScalar(0.5); return { c, s }; }
const crownGlsl = k => `{ vec3 cE = (position - ${v3(k.c)}) / ${v3(k.s)}; vCrown = mix(0.72, 1.14, smoothstep(0.3, 0.95, length(cE))) * mix(0.84, 1.14, smoothstep(-0.9, 0.7, cE.y)); }`;
export function shadeCrown(mat, geo) {
  const k = crown(geo), prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey, id = [k.c.y, k.s.x, k.s.y].map(v => v.toFixed(2)).join();
  mat.onBeforeCompile = (s, r) => { if (prev) prev.call(mat, s, r); s.uniforms.uSnT = SNOW; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCrown, vSnoT;\n' + SNO_GLSL).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + crownGlsl(k) + `\n vSnoT = 0.0;\n#ifdef USE_INSTANCING\n { float sp = snoP(instanceMatrix[3].xyz); if (sp > 0.0) vSnoT = sp * (0.25 + 0.75 * clamp(normal.y, -0.4, 1.0) + 0.3 * smoothstep(-0.6, 0.8, (position.y - ${k.c.y.toFixed(3)}) / ${k.s.y.toFixed(3)})); }\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCrown, vSnoT;').replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= vCrown;\n if (vSnoT > 0.0) { vec3 sf = ${SNOF}; float fl = fract(vMapUv.x * 3.0 + vMapUv.y * 2.0);\n#ifdef USE_COLOR\n sf /= max(vColor, vec3(0.05));\n#endif\n diffuseColor.rgb = mix(diffuseColor.rgb, sf * (0.82 + 0.25 * vCrown), smoothstep(0.34, 0.62, vSnoT + 0.16 * (fl - 0.5)) * 0.95); }`); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|krona' + id; return mat;
}

// Tar bilderna av ett träd. Ger skivan och materialet, och en funktion som tar bilderna när trädets egna texturer har lästs in.
export function farTree(rn, prims, near) {
  const box = new THREE.Box3(); for (const p of prims) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  let r = 0; for (const p of prims) { const a = p.geo.attributes.position; for (let i = 0; i < a.count; i++) r = Math.max(r, Math.hypot(a.getX(i), a.getZ(i))); }
  const y0 = Math.min(0, box.min.y), y1 = box.max.y, cy = (y0 + y1) / 2, hh = (y1 - y0) / 2, rows = ELEV.map(e => (Math.cos(e) * hh + Math.sin(e) * r) * PAD), rw = r * PAD, C = 128;
  const mk = () => new THREE.WebGLRenderTarget(COLS * C, ROWS * C, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), alb = mk(), nor = mk();
  const sets = [0, 1].map(pass => { const sc = new THREE.Scene(); { const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `void main(){ gl_FragColor = vec4(${pass ? '0.5, 0.9, 0.5, 1.0' : '0.55, 0.62, 0.42, 0.0'}); }` })); bg.frustumCulled = false; bg.renderOrder = -1; sc.add(bg); }   // bakgrunden har lövens färg, så att kanterna inte får en mörk rand
    for (const p of prims) { const leaf = p.tint, k = leaf ? crown(p.geo) : null;
    const m = new THREE.Mesh(p.geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: null } },
      vertexShader: `varying vec2 vU; varying vec3 vN; varying float vCrown; void main(){ vU = uv; vN = normal; vCrown = 1.0; ${leaf && !prims.simple ? crownGlsl(k) : ''} ${leaf ? `vN = normalize(normalize(normal) * 0.5 + normalize((position - ${v3(k.c)}) / ${v3(k.s)} + vec3(0.0, 0.25, 0.0)));` : ''} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vN; varying float vCrown; void main(){ vec4 t = texture2D(map, vU); ${leaf ? 'if (t.a < 0.45) discard;' : ''} ${prims.simple && leaf ? 't.rgb *= 0.62 + 0.62 * vU.y;' : ''} ${pass ? `gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, ${leaf ? '1.0' : '0.0'});` : 'gl_FragColor = vec4(sqrt(clamp(t.rgb * vCrown, 0.0, 1.0)), 1.0);'} }` }));
    m.frustumCulled = false; m.userData.src = p.mat; sc.add(m); } return sc; });
  const cam = new THREE.OrthographicCamera(-rw, rw, 1, -1, 0.1, 60);
  const shoot = () => { for (const p of prims) { const im = p.mat.map && p.mat.map.image; if (!im || im.complete === false || !(im.width > 0)) return false; }
    const pt = rn.getRenderTarget(), pc = rn.getClearColor(new THREE.Color()), pa = rn.getClearAlpha(), ac = rn.autoClear, sh = rn.shadowMap.enabled; rn.shadowMap.enabled = false; rn.autoClear = false;
    [alb, nor].forEach((rt, pass) => { const sc = sets[pass]; sc.children.forEach(m => { if (m.userData.src) m.material.uniforms.map.value = m.userData.src.map; });
      rt.scissorTest = false; rt.viewport.set(0, 0, COLS * C, ROWS * C); rn.setRenderTarget(rt); rn.setClearColor(0x000000, 0); rn.clear();
      rt.scissorTest = true; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const a = (i / COLS) * Math.PI * 2, e = ELEV[j], D = 25; cam.top = rows[j]; cam.bottom = -rows[j]; cam.updateProjectionMatrix();
        cam.position.set(Math.sin(a) * Math.cos(e) * D, cy + Math.sin(e) * D, Math.cos(a) * Math.cos(e) * D); cam.lookAt(0, cy, 0); cam.updateMatrixWorld(); rt.viewport.set(i * C, j * C, C, C); rt.scissor.set(i * C, j * C, C, C);
        rt.texture.generateMipmaps = (!i && !j) || (i === COLS - 1 && j === ROWS - 1); rn.setRenderTarget(rt); rn.render(sc, cam); } rt.texture.generateMipmaps = true; });
    rn.setRenderTarget(pt); rn.setClearColor(pc, pa); rn.autoClear = ac; rn.shadowMap.enabled = sh; for (const sc of sets) sc.children.forEach(m => m.material.dispose()); return true; };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), Math.hypot(rw, hh)); geo.computeBoundingSphere = () => {};
  const mat = new THREE.MeshLambertMaterial({ map: alb.texture, alphaTest: 0.42 });
  mat.onBeforeCompile = s => { s.uniforms.uNorm = { value: nor.texture }; s.uniforms.uSnT = SNOW;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vYaw; varying float vSnoT;\n' + SNO_GLSL)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(0.0); {
  vec3 tT = instanceMatrix[3].xyz; float tS = length(instanceMatrix[1].xyz), hs = fract(sin(dot(tT.xz, vec2(12.9898, 78.233))) * 43758.5453); vec2 yw = vec2(instanceMatrix[0].x, instanceMatrix[2].x) / tS; vYaw = yw; vSnoT = snoP(tT);
  vec3 tC = tT + vec3(0.0, ${cy.toFixed(4)} * tS, 0.0), tV = cameraPosition - tC; float tD = length(tV.xz);
  if (tD > ${(near - 1).toFixed(1)}) {   // närmare än så ritas trädet av de fina modellerna
    tV = normalize(tV); float el = asin(clamp(tV.y, -1.0, 1.0)) + (hs - 0.5) * 0.12, az = atan(tV.x, tV.z) - atan(yw.y, yw.x) + (hs - 0.5) * 0.3;
    float col = mod(floor(az / 6.2831853 * ${COLS}.0 + 0.5), ${COLS}.0), row = el < 0.175 ? 0.0 : el < 0.55 ? 1.0 : el < 0.97 ? 2.0 : 3.0, hy = row < 0.5 ? ${rows[0].toFixed(4)} : row < 1.5 ? ${rows[1].toFixed(4)} : row < 2.5 ? ${rows[2].toFixed(4)} : ${rows[3].toFixed(4)};
    vMapUv = (uv + vec2(col, row)) / vec2(${COLS}.0, ${ROWS}.0);
    vec3 rt = normalize(vec3(tV.z, 0.0, -tV.x)), up = cross(tV, rt), wp = vec3(0.0, ${cy.toFixed(4)}, 0.0) + rt * position.x * ${rw.toFixed(4)} + up * position.y * hy;
    transformed = vec3(yw.x * wp.x - yw.y * wp.z, wp.y, yw.y * wp.x + yw.x * wp.z); } }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNorm; varying vec2 vYaw; varying float vSnoT;')
      .replace('#include <map_fragment>', `vec4 tA = texture2D(map, vMapUv), tN = texture2D(uNorm, vMapUv); vec2 fw = fwidth(vMapUv) * vec2(${COLS * C}.0, ${ROWS * C}.0); float mip = max(0.0, log2(max(fw.x, fw.y)));
 diffuseColor = vec4(tA.rgb * tA.rgb, tA.a * (1.0 + mip * 0.28));   // tunna kvistar försvinner inte på håll
#ifdef USE_COLOR
 diffuseColor.rgb *= mix(1.0 / max(vColor, vec3(0.05)), vec3(1.0), tN.a);   // bara löven får trädets egen färg
#endif
 if (vSnoT > 0.0) { vec3 sf = ${SNOF};
#ifdef USE_COLOR
 sf /= max(vColor, vec3(0.05));
#endif
 diffuseColor.rgb = mix(diffuseColor.rgb, sf, smoothstep(0.34, 0.66, vSnoT * (0.3 + 0.95 * (tN.y * 2.0 - 1.0)) * tN.a + 0.5 * (tA.g - 0.35)) * 0.9); }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n { vec3 oN = tN.xyz * 2.0 - 1.0; normal = normalize((viewMatrix * vec4(vYaw.x * oN.x + vYaw.y * oN.z, oN.y, -vYaw.y * oN.x + vYaw.x * oN.z, 0.0)).xyz); }'); };
  const id = Math.round(cy * 1000) + '-' + near; mat.customProgramCacheKey = () => 'traed' + id;
  return { geo, mat, shoot };
}

// En karta över trädens kronor sedda uppifrån. Marken och gräset läser den för att lägga trädens skuggor, hela vägen till horisonten.
export function treeShadeMap(lists, size, M) {
  const a = new Uint8Array(M * M), k = M / size;
  for (const [list, f] of lists) for (const t of list) { const r = f(t); if (!r) continue; const x = (t.x / size + 0.5) * M, y = (t.z / size + 0.5) * M, q = r * k + 0.6, x0 = Math.max(0, Math.floor(x - q)), x1 = Math.min(M - 1, Math.ceil(x + q)), y1 = Math.min(M - 1, Math.ceil(y + q));
    for (let j = Math.max(0, Math.floor(y - q)); j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i + 0.5 - x, j + 0.5 - y) / q; if (d >= 1) continue; const v = 255 * Math.min(1, (1 - d) * 2.2), o = j * M + i; if (v > a[o]) a[o] = v; } }
  const t = new THREE.DataTexture(a, M, M, THREE.RedFormat); t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  SHADE.uShM.value = t; return t;
}

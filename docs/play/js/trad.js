// Träden och buskarna: riktiga grenverk med bark, kvistar och löv i tre detaljnivåer. Modellerna är bakade av tools/trad/bake.mjs.
// Varje bild väljs vilka träd som syns, och varje träd ritas i den nivå som passar dess avstånd. Det gör att fina träd nära kostar
// mindre än när hela rutor av skogen ritades. Längre bort tar bilderna i fartrees.js över.
import * as THREE from 'three';
import { backlit, ditherLod } from './fx.js?v=1798841181';
import { shadeCrown } from './fartrees.js?v=1798841181';
import { shades, splitDraw, upload } from './urval.js?v=1798841181';

const SORT = {   // bark, löv, hur mycket ljus löven släpper igenom, vindens styrka
  ek: ['bark_ek', 'lov_ek', 1.25, 1], ask: ['bark_ek', 'lov_ask', 1.25, 1.1], bjork: ['bark_bjork', 'lov_bjork', 1.35, 1.3], gran: ['bark_ek', 'lov_gran', 0.5, 0.6], buske: ['bark_ek', 'lov_ask', 1.1, 1.5],
};
// Det som hamnar mellan kameran och hästen tonas bort prick för prick, så att inget skymmer ritten.
const skym = (a, b) => `{ float nd = length(vViewPosition); if (nd < ${b.toFixed(1)} && smoothstep(${a.toFixed(1)}, ${b.toFixed(1)}, nd) <= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; }`;
export function nearFade(mat, a, b) { mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + skym(a, b)); }; mat.customProgramCacheKey = () => 'nara' + a + b; return mat; }
export async function loadTrees(wind, lite, V = '') {
  const [H, bin] = await Promise.all([fetch('assets/trad.json' + V).then(r => r.json()), fetch('assets/trad.bin' + V).then(r => r.arrayBuffer())]);
  const ld = new THREE.TextureLoader(), texs = {}, tex = (n, col = true) => texs[n] || (texs[n] = (() => { const t = ld.load('assets/' + n + '.webp'); if (col) t.colorSpace = THREE.SRGBColorSpace; t.flipY = !/^bark/.test(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = lite ? 2 : 6; return t; })());
  const geo = g => { const G = new THREE.BufferGeometry(), n = g.n * 3, p = new Int16Array(bin, g.p, n), P = new Float32Array(n), u = new Int16Array(bin, g.u, g.n * 2), U = new Float32Array(g.n * 2); for (let i = 0; i < n; i++) P[i] = p[i] / 32767 * g.s; for (let i = 0; i < U.length; i++) U[i] = u[i] / 4096;
    G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin, g.nr, n), 3, true)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, g.i, g.t * 3), 1)); return G; };
  const out = {};
  for (const [name, [bk, lf, thru, sway]] of Object.entries(SORT)) {
    const levels = H[name].map(l => ({ bark: geo(l.bark), leaf: geo(l.leaf) })), crown0 = levels[0].leaf;
    const bark = [0, 1, 2].map(l => { const near = l === 0 && !lite, m = near ? new THREE.MeshStandardMaterial({ map: tex(bk), normalMap: tex(bk + '_n', false), roughness: 0.92, metalness: 0, normalScale: new THREE.Vector2(1.5, 1.5), envMapIntensity: 0.5 }) : new THREE.MeshLambertMaterial({ map: tex(bk) });
      // Stammen är mörkare och mossig nere vid marken.
      m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTy;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTy = position.y;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTy;').replace('#include <map_fragment>', `#include <map_fragment>\n ${skym(2.5, 5.5)}
 diffuseColor.rgb *= ${name === 'bjork' ? '1.0' : '1.45'} * mix(vec3(0.5, 0.56, 0.4), vec3(1.0), smoothstep(0.0, ${name === 'buske' ? '0.2' : '0.75'}, vTy));`); };
      m.customProgramCacheKey = () => 'stam' + name + near; return m; });
    const leaf = new THREE.MeshLambertMaterial({ map: tex(lf), alphaTest: 0.4, side: THREE.DoubleSide });
    leaf.onBeforeCompile = s => { s.uniforms.uWind = wind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 float wph = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.17;
#else
 float wph = 0.0;
#endif
 float wk = max(0.0, position.y) * ${(0.014 * sway).toFixed(4)}; transformed.x += sin(uWind * 1.5 + wph + position.y * 0.7) * wk; transformed.z += cos(uWind * 1.1 + wph * 1.3 + position.x) * wk * 0.7;
 float fl = uv.y * ${(0.03 * sway).toFixed(4)}; transformed += fl * vec3(sin(uWind * 4.1 + position.x * 9.0 + wph), sin(uWind * 3.3 + position.z * 11.0 + wph) * 0.6, cos(uWind * 3.7 + position.y * 8.0 + wph));   // kvistarna darrar för sig`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
        .replace('#include <map_fragment>', `#include <map_fragment>
 ${name === 'buske' ? skym(1.5, 3.5) : skym(4.5, 8)}
 { vec2 td = fwidth(vMapUv) * 512.0; diffuseColor.a *= 1.0 + 0.22 * max(0.0, log2(max(td.x, td.y))); }`); };   // löven tunnas inte ut på håll
    leaf.customProgramCacheKey = () => 'lov' + name; backlit(leaf, thru); shadeCrown(leaf, crown0);
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex(lf), alphaTest: 0.4, side: THREE.DoubleSide });
    out[name] = { levels, bark, leaf, depth, prims: [{ geo: levels[0].bark, mat: bark[0], tint: false, depth: null }, { geo: crown0, mat: leaf, tint: true, depth }] };
  }
  return out;
}

const BAND = 10, GRID = 32, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _f = new THREE.Frustum(), _sp = new THREE.Sphere();
// Ett fält av träd av samma sort. dist = var varje nivå slutar, i meter. col(t) = trädets egen färg.
export function treeField(scene, sort, items, dist, col, shadowR) {
  const n = items.length, L = dist.length, mats = new Float32Array(n * 16), cols = new Float32Array(n * 3), grid = new Map(), c = new THREE.Color(), rad = sort.prims[1].geo; rad.computeBoundingSphere(); const br = rad.boundingSphere;
  items.forEach((t, i) => { _m.compose(_p.set(t.x, t.h, t.z), _q.setFromAxisAngle(_up, t.rot), _s.setScalar(t.s)); _m.toArray(mats, i * 16); col(t, c); t.col = c.clone(); c.toArray(cols, i * 3); const k = Math.floor(t.x / GRID) * 4096 + Math.floor(t.z / GRID); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const start = 3 - L, lv = dist.map((d, k) => { const li = start + k, fd = new THREE.Vector4(k ? dist[k - 1] : 0, d, BAND, BAND); let cap = 32;
    const make = (g, m, leaf) => { const im = new THREE.InstancedMesh(g, ditherLod(m, fd), cap); im.frustumCulled = false; im.count = 0; im.visible = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (leaf) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.customDepthMaterial = sort.depth; } im.castShadow = shadowR > 0 && k === 0; im.userData.keep = im.userData.still = true; splitDraw(im); scene.add(im); return im; };
    const b = make(sort.levels[li].bark, sort.bark[li], false), l = make(sort.levels[li].leaf, sort.leaf, true); return { b, l, n: 0, cur: -1, ids: [], get cap() { return cap; },
      // Trädet k läggs in i listan. Stod det redan på samma plats förra bilden behövs ingenting skickas.
      put(k) { if (this.n >= cap) this.grow(); const o = this.n++; if (this.ids[o] === k) return; this.ids[o] = k; this.cur = -1; for (let e = 0; e < 16; e++) b.instanceMatrix.array[o * 16 + e] = l.instanceMatrix.array[o * 16 + e] = mats[k * 16 + e]; for (let e = 0; e < 3; e++) l.instanceColor.array[o * 3 + e] = cols[k * 3 + e]; },
      grow() { cap *= 2; this.cur = -1; for (const im of [b, l]) { const a = new Float32Array(cap * 16); a.set(im.instanceMatrix.array); im.dispose(); im.instanceMatrix = new THREE.InstancedBufferAttribute(a, 16); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (im.instanceColor) { const q = new Float32Array(cap * 3); q.set(im.instanceColor.array); im.instanceColor = new THREE.InstancedBufferAttribute(q, 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); } } } }; });
  const far = dist[L - 1] + BAND, bak = [];   // bak: träd utanför bild som ändå kastar skugga in i den
  return { update(cam, focus) {
    for (const l of lv) l.n = 0; bak.length = 0; const cx = cam.position.x, cz = cam.position.z; _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const i0 = Math.floor((cx - far) / GRID), i1 = Math.floor((cx + far) / GRID), j0 = Math.floor((cz - far) / GRID), j1 = Math.floor((cz + far) / GRID);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = grid.get(i * 4096 + j); if (!a) continue;
      for (const k of a) { const t = items[k], d = Math.hypot(t.x - cx, t.z - cz); if (d > far) continue;
        // Träd utanför bild ritas bara om deras skugga kan falla in i bilden.
        _sp.center.set(t.x, t.h + br.center.y * t.s, t.z); _sp.radius = br.radius * t.s + 3; const seen = _f.intersectsSphere(_sp); if (!seen && !(shadowR && Math.hypot(t.x - focus.x, t.z - focus.z) < shadowR && shades(_sp.center.x, _sp.center.y, _sp.center.z, _sp.radius))) continue;
        for (let q = 0; q < L; q++) { if (d > dist[q] + BAND || (q && d < dist[q - 1])) continue; const l = lv[q]; if (seen) l.put(k); else if (!q) bak.push(k); } } }
    for (const l of lv) l.seen = l.n; for (const k of bak) lv[0].put(k);
    for (const l of lv) { const ny = l.n > 0 && l.cur !== l.n && (l.cur < 0 || l.n > l.cur); for (const im of [l.b, l.l]) { im.count = im.userData.all = l.n; im.userData.seen = l.seen; im.visible = l.n > 0; if (ny) { upload(im.instanceMatrix, l.n); if (im.instanceColor) upload(im.instanceColor, l.n); } } if (l.n) l.cur = ny ? l.n : l.cur; }
  } };
}

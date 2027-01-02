// Förbereder grafiken i förväg. Första gången en ny sorts yta syns måste grafikkortet bygga dess program och ta emot dess bilder,
// och då stannar spelet till. Här görs det i små steg bakom startskärmen, innan man har ridit dit. Inget av det syns.
import * as THREE from 'three';

const LAG = 30;   // eget lager: den kameran ser bara det som förbereds just nu
// target: ger ytan som världen ritas i (null = skärmen). Programmen är olika beroende på den.
export function buildForbered(renderer, scene, camera, target) {
  const cam = camera.clone(), done = new Set(), progs = new Set(), first = [], build = [], draw = [], list = []; cam.layers.set(LAG);
  let scanT = 0, n = 4, quiet = 0, off = false;
  const key = (o, m) => m.uuid + (o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : '') + (o.isSkinnedMesh ? 's' : '') + (o.geometry.morphAttributes.position ? 'm' : '') + (o.castShadow ? 'k' : '');
  const prog = m => renderer.properties.get(m).currentProgram;
  function scan() { const ny = new Map();   // av allt som delar material väljs det med minst form, så att lite minne går åt
    scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.position.count) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m || !m.visible) continue; const k = key(o, m), e = ny.get(k), n = o.geometry.attributes.position.count; if (e) { if (n < e.n) { e.o = o; e.n = n; } } else if (!done.has(k)) { done.add(k); const q = { o, m, n }; ny.set(k, q); build.push(q); } } });
  }
  // Ritar några få trianglar av varje sak i en enda bildpunkt, som sedan målas över av den riktiga bilden.
  function paint(L) {
    const keep = [], rt = target(), set = (o, k, v) => { keep.push([o, k, o[k]]); o[k] = v; }, lights = [];
    scene.traverseVisible(o => { if (o.isLight) lights.push(o); });
    const tg = renderer.getRenderTarget(), sc = new THREE.Vector4(), st = renderer.getScissorTest(); renderer.getScissor(sc);
    try {
      for (const l of lights) set(l.layers, 'mask', l.layers.mask | (1 << LAG));
      for (const { o } of L) { for (let p = o; p; p = p.parent) if (!p.visible) set(p, 'visible', true);
        set(o.layers, 'mask', 1 << LAG); set(o, 'frustumCulled', false); set(o.geometry.drawRange, 'count', 3);
        if (o.isInstancedMesh) { set(o, 'count', 1); if ('seen' in o.userData) { set(o.userData, 'seen', 1); set(o.userData, 'all', 1); } } }
      cam.position.copy(camera.position); cam.quaternion.copy(camera.quaternion); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      if (rt) { keep.push([rt, 'scissorTest', rt.scissorTest]); rt.scissor.set(0, 0, 1, 1); rt.scissorTest = true; } else { renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); }
      renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, cam);
    } finally {
      for (let i = keep.length - 1; i >= 0; i--) keep[i][0][keep[i][1]] = keep[i][2];
      if (rt) rt.scissor.set(0, 0, rt.width, rt.height); else { renderer.setScissor(sc); renderer.setScissorTest(st); }
      renderer.setRenderTarget(tg); renderer.shadowMap.needsUpdate = true;   // skuggorna ritas om till den riktiga bilden
    }
  }
  return {
    // Innan den allra första bilden: bygger programmen för det som syns utan att sidan stannar, och väntar tills de är klara.
    async forst(max = 6000) { const t0 = performance.now(), L = []; scene.traverseVisible(o => { if (o.material && o.geometry && (o.isMesh || o.isSprite || o.isPoints || o.isLine)) L.push(o); });
      try { const ms = new Set(); for (let i = 0; i < L.length; i += 40) { const D = L.slice(i, i + 40), tg = renderer.getRenderTarget(); renderer.setRenderTarget(target()); renderer.compile({ traverse: f => D.forEach(f), traverseVisible() {} }, camera, scene); renderer.setRenderTarget(tg);
          for (const o of D) for (const m of Array.isArray(o.material) ? o.material : [o.material]) ms.add(m); await new Promise(r => setTimeout(r)); }
        while (performance.now() - t0 < max && [...ms].some(m => { const p = prog(m); return p && !p.isReady(); })) await new Promise(r => setTimeout(r, 30)); } catch (e) { /* då byggs de när de behövs */ } },
    get left() { return build.length + first.length + draw.length; },
    // Körs precis före den riktiga bilden. playing: man rider redan, och då får det bara ta ett par millisekunder.
    step(dt, playing) {
      if (off) return; const t0 = performance.now(), max = playing ? 2 : 10;
      try {
        if ((scanT -= dt) <= 0) { scanT = playing ? 4 : 1; scan(); if (!build.length && !first.length && !draw.length) { if (playing && ++quiet > 5) off = true; } else quiet = 0; }
        if (build.length) { const tg = renderer.getRenderTarget(); renderer.setRenderTarget(target());
          while (build.length && performance.now() - t0 < max) { const L = build.splice(0, playing ? 4 : 16); renderer.compile({ traverse: f => L.forEach(e => f(e.o)), traverseVisible() {} }, camera, scene);
            for (const e of L) { const p = prog(e.m); if (p && !progs.has(p)) { progs.add(p); first.push(e); } else draw.push(e); } }
          renderer.setRenderTarget(tg); return; }
        // Det som har ett eget program är det som hackar mest, så det ritas först. Har man redan börjat rida ritas bara det.
        if (playing) draw.length = 0;
        const Q = first.length ? first : draw; if (!Q.length) return;
        list.length = 0; for (let i = 0; i < Q.length && list.length < n; i++) { const p = prog(Q[i].m); if (!p || p.isReady()) { list.push(Q[i]); Q.splice(i--, 1); } }
        if (!list.length) return; const t1 = performance.now(); paint(list); const ms = performance.now() - t1;
        n = ms > max * 1.5 ? Math.max(1, n >> 1) : ms < max ? Math.min(playing ? 4 : 32, n + 2) : n;
      } catch (e) { off = true; }   // går det inte förbereds grafiken när den behövs, som förut
    },
  };
}

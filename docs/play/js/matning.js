// Mättest för grafiken: öppna spelet med ?test=grafik och rid in. Då mäts hur lång tid en bild tar, med en sak i taget avstängd,
// så att det syns vad som är tungt på just den telefonen. Resultatet visas i en ruta. Vanliga spelare märker ingenting.
export const MATNING = typeof location !== 'undefined' && /[?&]test=grafik\b/.test(location.search);

// frame(): räknar och ritar en hel bild. set: { scale(k), fine(k) } ändrar upplösning och effekter. Ger rader med namn och millisekunder.
export async function mat({ renderer, scene, frame, scale, effects, mirror, far, onStep }) {
  const gl = renderer.getContext(), px = new Uint8Array(4), sm = renderer.shadowMap, paus = ms => new Promise(r => setTimeout(r, ms));
  const klar = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };   // väntar tills grafikkortet är färdigt
  const mid = a => a.sort((x, y) => x - y)[a.length >> 1];
  const hide = test => { const L = []; scene.traverse(o => { if (o.layers.mask && (o.isMesh || o.isSprite || o.isPoints) && test(o)) { L.push([o, o.layers.mask]); o.layers.mask = 0; } }); return () => { for (const [o, m] of L) o.layers.mask = m; }; };
  const gras = o => !!o.geometry.attributes.aOff, trad = o => o.isInstancedMesh && !o.frustumCulled && !!o.userData.still;
  const skugga = on => { const r = sm.render; sm.render = on ? r : () => {}; return () => { sm.render = r; }; };
  const prov = [['Allt', () => () => {}], ['Halva upplösningen', () => { scale(0.5); return () => scale(1); }], ['Utan effekter', () => { effects(false); return () => effects(true); }], ['Utan skuggritning', () => skugga(false)],
    ['Utan fjärrskuggor', () => { far(false); return () => far(true); }], ['Utan gräs', () => hide(gras)], ['Utan träd', () => hide(trad)], ['Utan vattenspegling', () => { mirror(false); return () => mirror(true); }], ['Ingenting ritat', () => hide(() => true)], ['Allt igen', () => () => {}]];
  const ut = [];
  for (const [namn, pa] of prov) { onStep(ut, namn); const av = pa(), cpu = [], all = []; await paus(150);
    try { for (let i = 0; i < 34; i++) { const t0 = performance.now(); frame(); const t1 = performance.now(); klar(); const t2 = performance.now(); if (i > 9) { cpu.push(t1 - t0); all.push(t2 - t0); } await paus(0); } } finally { av(); }
    ut.push({ namn, cpu: mid(cpu), ms: mid(all) }); }
  return ut;
}
export function matRuta(info) {
  const b = document.createElement('pre'); b.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;margin:0;padding:14px 16px;border-radius:12px;background:rgba(0,0,0,.88);color:#fff;font:600 13px/1.5 ui-monospace,monospace;white-space:pre;pointer-events:none'; document.body.append(b);
  const rad = r => r.namn.padEnd(21) + r.ms.toFixed(1).padStart(6) + r.cpu.toFixed(1).padStart(7);
  return (ut, nu) => { b.textContent = ['Mättest för grafiken', info(), '', 'ms per bild'.padEnd(21) + 'totalt'.padStart(6) + 'cpu'.padStart(7), ...ut.map(rad), '', nu ? 'Mäter: ' + nu + ' …' : 'Klart! Ta en skärmbild.'].join('\n'); };
}

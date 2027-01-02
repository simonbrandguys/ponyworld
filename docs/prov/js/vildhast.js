// Sällsynta vildhästar: var och en finns på en plats och bara ibland. Tiden är densamma för alla spelare.
// Här finns reglerna och spåren som leder fram till dem. Själva hästarna går bland de andra i main.js.
import { rng } from './util.js?v=1798900177';
import { heightAt, surfaceAt, collide } from './world.js?v=1798900177';

// when(t, wx, e): t är tiden på dygnet, wx vädret, e det som händer i områdena: { sno, mist, regn } 0 till 1 och havets nivå -1 till 1.
// dagar: hur många dagar av sju den kan visa sig. Ordningen får inte ändras, för sparade spel räknar i den. Nya läggs sist.
export const RARE = [
  { id: 'dim', name: 'Dimhästen', x: 480, z: -305, look: { coat: 'silver', mane: 'vit', pattern: 'apel' }, when: (t, wx) => (t > 0.03 && t < 0.16) || wx.haze > 0.45, tip: 'Något silvergrått rör sig i dimman vid Spegeltjärnen.', bok: 'Går vid Spegeltjärnen när det är dimma.' },
  { id: 'natt', name: 'Natthästen', x: 494, z: -100, look: { coat: 'natt', mane: 'svart', pattern: 'stjarnor' }, when: t => t > 0.945 || t < 0.04, tip: 'Det glimmar som stjärnor mellan träden vid den hemliga gläntan.', bok: 'Vilar i den hemliga gläntan mitt i natten.' },
  { id: 'guld', name: 'Solhästen', x: -150, z: -142, look: { coat: 'palomino', mane: 'ljus', pattern: 'ingen' }, when: t => t > 0.82 && t < 0.93, tip: 'I kvällssolen står en gyllene häst på kullen norr om hagen.', bok: 'Står på kullen norr om hagen i kvällssol.' },
  { id: 'frost', name: 'Frosthästen', x: -120, z: -1620, dagar: 3, look: { coat: 'vit', mane: 'vit', pattern: 'apel' }, when: (t, wx, e) => e.sno > 0.4, bok: 'Kommer fram i fjällen när det har snöat.' },
  { id: 'vag', name: 'Våghästen', x: -37, z: 1473, dagar: 3, look: { coat: 'skimmel', mane: 'bla', pattern: 'ingen' }, when: (t, wx, e) => e.niva < -0.25, bok: 'Går på stranden när havet har dragit sig undan.' },
  { id: 'ask', name: 'Åskhästen', x: 1495, z: -296, dagar: 3, look: { coat: 'svart', mane: 'vit', pattern: 'ingen', blaze: 'blas' }, when: (t, wx, e) => e.regn > 0.3, bok: 'Springer över heden när det regnar där.' },
  { id: 'moss', name: 'Mosshästen', x: -1178, z: -258, dagar: 3, look: { coat: 'black', mane: 'svart', pattern: 'tigrerad', legs: 'morka' }, when: (t, wx, e) => e.mist > 0.45, bok: 'Smyger i Storskogen när dimman ligger tät.' },
  { id: 'glod', name: 'Glödhästen', x: 1084, z: -860, dagar: 3, look: { coat: 'rodskimmel', mane: 'rod', pattern: 'ingen' }, when: t => t > 0.9 || t < 0.06, bok: 'Håller sig varm nära vulkanen på natten.' }];
export const rareSedd = (save, i) => save.vilda.includes(RARE[i].id) || rareTam(save, i);
export const rareTam = (save, i) => !!(save.wild && save.wild['r' + i] && save.wild['r' + i].gen > 0);

// Spåren: en slingrande rad av hovspår som börjar ett par hundra meter bort och slutar där hästen står.
// Var och en blir [x, z, riktning]. fro ger samma väg hela dagen. Spåren hoppar över vatten, hus och branter.
export function vildSpar(x, z, fro, L = 190) {
  const R = rng(fro); let best = null;
  for (let f = 0; f < 14; f++) { const a0 = R() * 6.283, s1 = R() * 6, s2 = R() * 6, P = []; let px = x, pz = z, a = a0, ok = 0, n = 0;
    for (let s = 0; s < L; s += 0.62) { a = a0 + 0.55 * Math.sin(s * 0.031 + s1) + 0.28 * Math.sin(s * 0.083 + s2); px += Math.sin(a) * 0.62; pz += Math.cos(a) * 0.62; n++;
      const yt = surfaceAt(px, pz), fri = yt !== 'water' && !(s % 1.86 < 0.62 && collide({ x: px, z: pz }, 0.4)) && Math.abs(heightAt(px + 1, pz) - heightAt(px - 1, pz)) < 1.5; if (fri) ok++;
      const sd = n % 2 ? 0.15 : -0.15; P.push(fri && yt !== 'rock' ? [px + Math.cos(a) * sd, pz - Math.sin(a) * sd, a + Math.PI] : null); }
    const k = ok / n; if (!best || k > best.k) best = { k, P }; if (k > 0.985) break; }
  return best.P.filter(Boolean);
}
// Trycker spåren i marken runt spelaren, några i taget. Avtrycken bleknar av sig själva och fylls därför på.
export function tryckSpar(t, px, pz, stamp) {
  const P = t.P; for (let k = 0; k < 40; k++) { t.i = (t.i || 0) + 1; if (t.i >= P.length) t.i = 0; const q = P[t.i], d = Math.hypot(q[0] - px, q[1] - pz); if (d > 27) { t.i += Math.min(40, Math.floor((d - 27) / 0.8)); continue; } stamp(q[0], q[1], q[2]); }
}
export const sparStart = t => t.P[t.P.length - 1];

// Saker att upptäcka: djuren i samlarboken, fyra hemligheter som bara händer ibland, och hästens tankar som leder dit.
// Här finns bara regler, så att de går att testa för sig. Det som syns och hörs finns i upptackview.js.
// Allt räknas fram ur klockan, vädret och tidvattnet, så att alla spelare ser samma sak samtidigt.
import { clamp, lerp, smooth } from './util.js?v=1798897786';
import { heightAt, PLACES } from './world.js?v=1798897786';
import { KYRKA, ISSJO } from './sites.js?v=1798897786';
import { ISLES, BANK } from './land.js?v=1798897786';

// ---------- Djuren ----------
// r: så nära man ska vara, i meter. Djuret måste också synas i bild en liten stund.
export const DJUR = [
  { id: 'sparv', n: 'Gråsparv', r: 15 }, { id: 'skata', n: 'Skata', r: 17 }, { id: 'duva', n: 'Duva', r: 16 }, { id: 'and', n: 'Gräsand', r: 26 },
  { id: 'hare', n: 'Hare', r: 18 }, { id: 'radjur', n: 'Rådjur', r: 36 }, { id: 'rav', n: 'Räv', r: 30 }, { id: 'far', n: 'Får', r: 16 },
  { id: 'alg', n: 'Älg', r: 32 }, { id: 'ren', n: 'Fjällren', r: 34 }, { id: 'sal', n: 'Säl', r: 32 }, { id: 'mas', n: 'Fiskmås', r: 20 },
  { id: 'uggla', n: 'Kattuggla', r: 20 }, { id: 'vituggla', n: 'Vit uggla', r: 20 },
];
export const djurById = id => DJUR.find(d => d.id === id);
// Räven är ute i skymningen, på natten och en stund på morgonen. Ugglan ropar bara när det är mörkt.
export const ravUte = tod => tod > 0.8 || tod < 0.12;
export const ugglaUte = tod => tod > 0.87 || tod < 0.07;
// Stolparna som ugglan sitter på. Den byter plats varje natt i spelet.
export const STOLPAR = [[-240, -532], [-156, 134], [6, -172], [27, -250], [334, 75], [-185, -383]];
const h = n => { let x = Math.imul(n ^ 0x2f6b1a3d, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const DYGN = 1500e3;
export const natt = ms => Math.floor(ms / DYGN + 0.5);   // samma tal hela natten, även efter midnatt
export const ugglaStolpe = ms => Math.floor(h(natt(ms) * 17 + 3) * STOLPAR.length);

// ---------- Hemligheterna ----------
// x, z: där den hittas. r: hur nära man ska vara.
// Solens riktning. Samma formel som solen i world.js.
export function solDir(tod) { const k = 0.5 - 0.5 * Math.cos(tod * Math.PI * 2), e = lerp(0.16, 0.84, k), a = 1.6 + tod * 1.25; return { x: Math.cos(e) * Math.cos(a), y: Math.sin(e), z: Math.cos(e) * Math.sin(a) }; }
// Där skuggan av Hästskoportens topp slutar när solen står lågt på kvällen.
export const SKUGGA_TOD = 0.86;
let _sk = null;
export function skuggSpets() { if (_sk) return _sk; const a = PLACES.find(p => p.id === 'arch'), d = solDir(SKUGGA_TOD), y0 = heightAt(a.x, a.z) + 9.2; let t = 4; while (t < 90 && y0 - d.y * t > heightAt(a.x - d.x * t, a.z - d.z * t)) t += 0.25; return (_sk = { x: a.x - d.x * t, z: a.z - d.z * t }); }
export const UGGLESTEN = { x: KYRKA.x - 6.4, z: KYRKA.z - 16 };   // gravstenen där den vita ugglan sitter
const E = ISLES[0];
export const FLOTE = { x: E.x - 4, z: E.z - 12 };   // glasflötet på Ebbön
// Hovspåren: från stranden, ut över sandbanken och upp på ön.
export const SPARLED = [[168, 1478], [184, 1502], [BANK.x1, BANK.z1 + 6], [198, 1560], [BANK.x2, BANK.z2 - 14], [FLOTE.x + 1, FLOTE.z - 3]];
export const HEMLIGT = [
  { id: 'skugga', n: 'Skuggan som pekar', t: 'I kvällssol pekar skuggan av Hästskoporten på en silversko i gräset.' },
  { id: 'klocka', n: 'Den som ringer i dimman', t: 'Ingen människa stod vid klockan. Bara en vit uggla, på en gravsten.' },
  { id: 'spar', n: 'Spåren ut i havet', t: 'Vid ebb leder hovspår över sandbanken till Ebbön. Där låg ett flöte av grönt glas.' },
  { id: 'norrsken', n: 'Norrskenet över Issjön', t: 'När det har snöat i fjällen dansar ljuset över isen på natten.' },
];
// Dimman vid Gamla kyrkan: tio minuter åt gången, ungefär en gång av fyra.
const DI = 600e3;
export const KLOCKDIMMA = { force: null };
export function klockDimma(ms) { if (KLOCKDIMMA.force !== null) return KLOCKDIMMA.force; const n = Math.floor(ms / DI), t = (ms - n * DI) / 1000; return h(n * 31 + 7) < 0.26 ? clamp(Math.min(t / 50, (DI / 1000 - t) / 50), 0, 1) : 0; }
export const kyrkDimma = (x, z, ms) => klockDimma(ms) * smooth(330, 120, Math.hypot(x - KYRKA.x, z - KYRKA.z));
// Hur mycket av varje hemlighet som pågår just nu, 0 till 1. v: { ms, tod, moln, niva (havets nivå), sno (snön som ligger i fjällen) }
export function pagar(v) {
  const mork = Math.min(1, smooth(0.87, 0.93, v.tod) + smooth(0.07, 0.03, v.tod));
  return {
    skugga: smooth(0.79, 0.82, v.tod) * smooth(0.93, 0.9, v.tod) * smooth(0.7, 0.55, v.moln),
    klocka: klockDimma(v.ms),
    spar: smooth(-0.3, -0.5, v.niva),
    norrsken: mork * smooth(0.2, 0.4, v.sno),
  };
}
export const ISSJO_R = ISSJO.r + 22;

// ---------- Hästens tankar ----------
// En tanke kommer högst var tredje dag, aldrig samma två gånger, och aldrig om något man redan har hittat.
// djur och hem säger vad den handlar om. Tanken om antalet djur gäller tills alla är sedda.
export const TANKAR = [
  { id: 'djur', t: 'Undrar hur många djur jag inte har sett än.' },
  { id: 'skugga', hem: 'skugga', t: 'Skuggan vid Hästskoporten såg konstig ut när solen gick ner.' },
  { id: 'uggla', djur: 'uggla', t: 'Någon ropar i mörkret. Det låter som en uggla.' },
  { id: 'spar', hem: 'spar', t: 'När havet drog sig undan såg jag hovspår på stranden. De gick rakt ut i vattnet.' },
  { id: 'rav', djur: 'rav', t: 'Det luktar räv här. Fast aldrig mitt på dagen.' },
  { id: 'klocka', hem: 'klocka', t: 'Ibland, när det är dimma vid Gamla kyrkan, är det någon som ringer i klockan.' },
  { id: 'sal', djur: 'sal', t: 'Långt ute på en ö i havet är det några som bara ligger och latar sig.' },
  { id: 'norrsken', hem: 'norrsken', t: 'Uppe vid Issjön kan natten byta färg. Men bara när det har snöat.' },
];
export const TANKAR_PA = false;   // avstängt tills vidare: inga tankar visas, varken ute eller i ridboken
export const TANKE_VILA = 3 * 864e5;
export function nastaTanke(save, now) {
  if (!TANKAR_PA) return null; const s = save.tanke; if (now - s.t < TANKE_VILA && now >= s.t) return null;
  return TANKAR.find(q => !s.ids.includes(q.id) && !(q.hem && save.hemligt.includes(q.hem)) && !(q.djur && save.djur.includes(q.djur)) && !(q.id === 'djur' && save.djur.length >= DJUR.length)) || null;
}

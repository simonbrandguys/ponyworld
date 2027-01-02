import { normalizeCare } from './care.js?v=1798900611';
// Allt som går att välja på häst, utrustning och ryttare. cost = pris i hästskor (0 = ingår).
// mkt = säljs bara på marknaden i Ljungtorp, den veckan i tur (1 till 3).
// Raserna går bara att välja när VALJRAS är true. Provsidan slår på det (prov/grafik.patch).
export const VALJRAS = false;
export const OPTIONS = {
  ras: { label: 'Ras', items: [ { id: 'varmblod', n: 'Varmblod', cost: 0 }, ...(VALJRAS ? [{ id: 'friesian', n: 'Friesian', cost: 0 }, { id: 'percheron', n: 'Percheron', cost: 0 }, { id: 'andalusian', n: 'Andalusian', cost: 0 }, { id: 'haflinger', n: 'Haflinger', cost: 0 }, { id: 'shetland', n: 'Shetland', cost: 0 }] : [])] },
  coat: { label: 'Päls', items: [
    { id: 'fux', n: 'Fux', c: '#8d4b25', cost: 0 }, { id: 'brun', n: 'Brun', c: '#5d3418', cost: 0 },
    { id: 'morkbrun', n: 'Mörkbrun', c: '#3a2416', cost: 0 }, { id: 'svart', n: 'Svart', c: '#1f1c1b', cost: 8 },
    { id: 'skimmel', n: 'Skimmel', c: '#c8c5bf', cost: 8 }, { id: 'isabell', n: 'Isabell', c: '#d3aa62', cost: 12 },
    { id: 'black', n: 'Gulbrun', c: '#b98a4e', cost: 12 }, { id: 'vit', n: 'Vit', c: '#ece8df', cost: 20 },
    { id: 'palomino', n: 'Palomino', c: '#e0b25a', cost: 999, box: 'r' }, { id: 'silver', n: 'Silver', c: '#8f949b', cost: 999, box: 'r' }, { id: 'rodskimmel', n: 'Rödskimmel', c: '#b98a7a', cost: 999, box: 'r' }, { id: 'natt', n: 'Nattblå', c: '#1d2a52', cost: 999, box: 'e' }, { id: 'guld', n: 'Guld', c: '#d9a520', cost: 999, box: 'l' } ] },
  pattern: { label: 'Mönster', items: [ { id: 'ingen', n: 'Enfärgad', cost: 0 }, { id: 'apel', n: 'Apelkastad', cost: 10 }, { id: 'skack', n: 'Skäck', cost: 15 }, { id: 'tigrerad', n: 'Tigrerad', cost: 15 },
    { id: 'stjarnor', n: 'Stjärnor', cost: 999, box: 'e' }, { id: 'galax', n: 'Galax', cost: 999, box: 'l' } ] },
  mane: { label: 'Man och svans', items: [
    { id: 'svart', n: 'Svart', c: '#191513', cost: 0 }, { id: 'brun', n: 'Brun', c: '#4a2b16', cost: 0 },
    { id: 'rod', n: 'Rödbrun', c: '#7a3e1c', cost: 0 }, { id: 'ljus', n: 'Ljus', c: '#e6d3a4', cost: 0 },
    { id: 'gra', n: 'Grå', c: '#9a9895', cost: 0 }, { id: 'vit', n: 'Vit', c: '#f1eee7', cost: 6 },
    { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 999, box: 'r' }, { id: 'bla', n: 'Blå', c: '#3f78d0', cost: 999, box: 'r' }, { id: 'lila', n: 'Lila', c: '#8b5fd0', cost: 999, box: 'r' }, { id: 'regnbage', n: 'Regnbåge', c: '#ff7ab8', cost: 999, box: 'l' } ] },
  maneStyle: { label: 'Manens längd', items: [ { id: 'kort', n: 'Kort', cost: 0 }, { id: 'lang', n: 'Lång', cost: 0 }, { id: 'flatad', n: 'Flätad', cost: 0 } ] },
  blaze: { label: 'Tecken i ansiktet', items: [ { id: 'ingen', n: 'Inget', cost: 0 }, { id: 'stjarn', n: 'Stjärn', cost: 0 }, { id: 'blas', n: 'Bläs', cost: 0 } ] },
  legs: { label: 'Ben', items: [ { id: 'pals', n: 'Som pälsen', cost: 0 }, { id: 'morka', n: 'Mörka', cost: 0 }, { id: 'strumpor', n: 'Vita strumpor', cost: 0 } ] },
  saddle: { label: 'Sadel', items: [
    { id: 'brun', n: 'Brun', c: '#5a341c', cost: 0 }, { id: 'svart', n: 'Svart', c: '#1c1a19', cost: 0 },
    { id: 'ljus', n: 'Ljusbrun', c: '#a06a3a', cost: 6 }, { id: 'vinrod', n: 'Vinröd', c: '#6b1f26', cost: 14 },
    { id: 'vit', n: 'Vit', c: '#eeeae0', cost: 999, box: 'u' }, { id: 'guld', n: 'Guld', c: '#c99a2e', cost: 999, box: 'e' },
    { id: 'kastanj', n: 'Kastanj', c: '#7a3b22', cost: 40, mkt: 2 } ] },
  pad: { label: 'Schabrak', items: [
    { id: 'vit', n: 'Vit', c: '#f2efe8', cost: 0 }, { id: 'marin', n: 'Marin', c: '#1f2f55', cost: 0 },
    { id: 'rod', n: 'Röd', c: '#b3261e', cost: 5 }, { id: 'gron', n: 'Grön', c: '#2f6b3c', cost: 5 },
    { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 8 }, { id: 'lila', n: 'Lila', c: '#6d4aa8', cost: 8 },
    { id: 'gul', n: 'Gul', c: '#e8b92e', cost: 8 }, { id: 'turkos', n: 'Turkos', c: '#2aa7a1', cost: 10 },
    { id: 'orange', n: 'Orange', c: '#e8802a', cost: 999, box: 'c' }, { id: 'ljusbla', n: 'Ljusblå', c: '#8fc3ea', cost: 999, box: 'c' }, { id: 'gra', n: 'Grå', c: '#7d8087', cost: 999, box: 'c' }, { id: 'mint', n: 'Mint', c: '#9fe0c4', cost: 999, box: 'u' }, { id: 'korall', n: 'Korall', c: '#f47c6c', cost: 999, box: 'u' }, { id: 'guld', n: 'Guld', c: '#d9a520', cost: 999, box: 'e' },
    { id: 'ljung', n: 'Ljunglila', c: '#9a5f8f', cost: 24, mkt: 1 }, { id: 'mossa', n: 'Mossgrön', c: '#5f7a3a', cost: 24, mkt: 2 }, { id: 'honung', n: 'Honungsgul', c: '#d99a2b', cost: 24, mkt: 3 } ] },
  rug: { label: 'Täcke', items: [ { id: 'inget', n: 'Inget', cost: 0 }, { id: 'bla', n: 'Blått', c: '#27498f', cost: 5 }, { id: 'rott', n: 'Rött', c: '#a8262a', cost: 5 }, { id: 'gront', n: 'Grönt', c: '#2f6b3c', cost: 5 }, { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 8 },
    { id: 'skymning', n: 'Skymningsblått', c: '#3a3f73', cost: 32, mkt: 1 }, { id: 'tegel', n: 'Tegelrött', c: '#a4532f', cost: 32, mkt: 3 } ] },
  bridle: { label: 'Träns', items: [ { id: 'brun', n: 'Brun', c: '#4d2c17', cost: 0 }, { id: 'svart', n: 'Svart', c: '#1a1817', cost: 0 } ] },
  wraps: { label: 'Benskydd', items: [
    { id: 'inga', n: 'Inga', cost: 0 }, { id: 'vita', n: 'Vita', c: '#f2efe8', cost: 5 },
    { id: 'svarta', n: 'Svarta', c: '#1c1a19', cost: 5 }, { id: 'match', n: 'Som schabraket', cost: 10 },
    { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 999, box: 'u' }, { id: 'lila', n: 'Lila', c: '#6d4aa8', cost: 999, box: 'u' }, { id: 'turkos', n: 'Turkos', c: '#2aa7a1', cost: 999, box: 'u' } ] },
  helmet: { label: 'Hjälm', items: [
    { id: 'svart', n: 'Svart', c: '#1b1b1d', cost: 0 }, { id: 'marin', n: 'Marin', c: '#1f2f55', cost: 0 },
    { id: 'brun', n: 'Brun', c: '#4d2c17', cost: 4 }, { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 8 }, { id: 'vit', n: 'Vit', c: '#ecebe6', cost: 8 },
    { id: 'gron', n: 'Grön', c: '#2f6b3c', cost: 999, box: 'c' }, { id: 'rod', n: 'Röd', c: '#b3261e', cost: 999, box: 'c' }, { id: 'guld', n: 'Guld', c: '#d9a520', cost: 999, box: 'e' },
    { id: 'havsbla', n: 'Havsblå', c: '#2a6f8f', cost: 22, mkt: 2 } ] },
  top: { label: 'Överdel', items: [
    { id: 'vit', n: 'Vit', c: '#f2efe8', cost: 0 }, { id: 'marin', n: 'Marin', c: '#22335e', cost: 0 },
    { id: 'rod', n: 'Röd', c: '#b3261e', cost: 0 }, { id: 'gron', n: 'Grön', c: '#2f6b3c', cost: 4 },
    { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 6 }, { id: 'lila', n: 'Lila', c: '#6d4aa8', cost: 6 },
    { id: 'gul', n: 'Gul', c: '#e8b92e', cost: 6 }, { id: 'svart', n: 'Svart', c: '#1c1a19', cost: 6 },
    { id: 'orange', n: 'Orange', c: '#e8802a', cost: 999, box: 'c' }, { id: 'turkos', n: 'Turkos', c: '#2aa7a1', cost: 999, box: 'c' }, { id: 'ljusbla', n: 'Ljusblå', c: '#8fc3ea', cost: 999, box: 'c' }, { id: 'mint', n: 'Mint', c: '#9fe0c4', cost: 999, box: 'u' }, { id: 'korall', n: 'Korall', c: '#f47c6c', cost: 999, box: 'u' },
    { id: 'lingon', n: 'Lingonröd', c: '#a01f35', cost: 20, mkt: 1 }, { id: 'ull', n: 'Ullvit', c: '#e4d9c2', cost: 20, mkt: 3 } ] },
  pants: { label: 'Ridbyxor', items: [
    { id: 'beige', n: 'Beige', c: '#d8c6a3', cost: 0 }, { id: 'vit', n: 'Vita', c: '#f0ede6', cost: 0 },
    { id: 'gra', n: 'Grå', c: '#6f7278', cost: 0 }, { id: 'marin', n: 'Marin', c: '#22335e', cost: 4 }, { id: 'svart', n: 'Svarta', c: '#1c1a19', cost: 4 },
    { id: 'brun', n: 'Bruna', c: '#6a4a2e', cost: 999, box: 'c' }, { id: 'rosa', n: 'Rosa', c: '#e9a9c0', cost: 999, box: 'u' } ] },
  boots: { label: 'Stövlar', items: [ { id: 'svart', n: 'Svarta', c: '#17161a', cost: 0 }, { id: 'brun', n: 'Bruna', c: '#4d2c17', cost: 0 },
    { id: 'vit', n: 'Vita', c: '#e9e6df', cost: 999, box: 'r' } ] },
  hair: { label: 'Hårfärg', items: [
    { id: 'brun', n: 'Brunt', c: '#4a2e1b', cost: 0 }, { id: 'blond', n: 'Blont', c: '#d9b96a', cost: 0 },
    { id: 'svart', n: 'Svart', c: '#17130f', cost: 0 }, { id: 'rod', n: 'Rött', c: '#a3471d', cost: 0 },
    { id: 'rosa', n: 'Rosa', c: '#e58fb0', cost: 999, box: 'u' }, { id: 'bla', n: 'Blått', c: '#3f78d0', cost: 999, box: 'u' } ] },
  body: { label: 'Figur', items: [ { id: 'tjej', n: 'Tjej', cost: 0 }, { id: 'kille', n: 'Kille', cost: 0 } ] },
  hairStyle: { label: 'Frisyr', items: [ { id: 'kort', n: 'Kort', cost: 0 }, { id: 'svans', n: 'Långt', cost: 0 }, { id: 'flata', n: 'Knutar', cost: 0 } ] },
  skin: { label: 'Hudton', items: [
    { id: 'a', n: 'Ljus', c: '#f1cdb0', cost: 0 }, { id: 'b', n: 'Mellan', c: '#d9a67e', cost: 0 },
    { id: 'c', n: 'Brun', c: '#a8744f', cost: 0 }, { id: 'd', n: 'Mörk', c: '#6b4630', cost: 0 } ] },
};
// Pony Box: köps för hästskor som man hittar i världen. Chanserna visas öppet i spelet.
// Går aldrig att köpa för riktiga pengar. Var tionde box ger minst något sällsynt.
export const BOX = { cost: 25, pity: 10,
  tiers: [['c', 'Vanlig', 55, '#8a8f98', 3], ['u', 'Ovanlig', 28, '#3f9a4a', 5], ['r', 'Sällsynt', 12, '#2f6fd0', 10], ['e', 'Episk', 4.4, '#8b46c9', 20], ['l', 'Legendarisk', 0.6, '#e0a92b', 50]] };
export const boxPool = tier => Object.keys(OPTIONS).flatMap(key => OPTIONS[key].items.filter(it => it.box === tier).map(it => ({ key, it })));
export const TABS = {
  horse: [...(VALJRAS ? ['ras'] : []), 'coat', 'pattern', 'mane', 'maneStyle', 'blaze', 'legs'],
  tack: ['saddle', 'pad', 'bridle', 'wraps', 'rug'],
  rider: ['body', 'helmet', 'top', 'pants', 'boots', 'hair', 'hairStyle', 'skin'],
};
export const colorOf = (key, id) => {
  const it = OPTIONS[key].items.find(i => i.id === id) || OPTIONS[key].items[0];
  return it.c;
};
// Det hästen blir bättre på med träning. Varje häst har sina egna färdigheter.
// [id, namn, vad som tränar den, vad den ger]
export const SKILLS = [['hopp', 'Hoppning', 'Hoppa över hinder', 'hoppar högre'], ['fart', 'Snabbhet', 'Galoppera', 'galopperar fortare'], ['kond', 'Kondition', 'Rid långt i trav och galopp', 'orkar längre'], ['smid', 'Smidighet', 'Sväng i fart och rid banor', 'svänger snävare']];
export const SKILL_MAX = 10;
export const skillLevel = xp => Math.min(SKILL_MAX, Math.floor(Math.pow(Math.max(0, xp || 0) / 10, 1 / 1.7)) + 1);
export const skillNeed = lvl => 10 * Math.pow(lvl, 1.7);   // så mycket träning krävs för att nå nivån efter lvl
export const skillPart = xp => { const l = skillLevel(xp); if (l >= SKILL_MAX) return 1; const a = l > 1 ? skillNeed(l - 1) : 0; return Math.min(1, Math.max(0, ((xp || 0) - a) / (skillNeed(l) - a))); };
// Talanger: det hästen är född med. En till fem stjärnor i varje gren; tre är en vanlig häst.
// Träningen (färdigheterna ovan) lägger sig ovanpå, så en häst med få stjärnor blir också bättre, men aldrig lika bra som en med många.
export const TAL = ['hopp', 'fart', 'kond', 'smid'];
const rnd32 = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const seedOf = str => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function rollTalents(seed, star) { const R = rnd32(seed), one = () => { const r = R(); return r < 0.14 ? 1 : r < 0.44 ? 2 : r < 0.76 ? 3 : r < 0.94 ? 4 : 5; }, t = {}; for (const k of TAL) t[k] = one();
  const best = TAL[Math.floor(R() * 4)]; t[best] = Math.max(t[best], 4);                          // varje häst är särskilt bra på något
  if (star) { for (const k of TAL) t[k] = Math.max(4, t[k]); t[best] = 5; t[TAL[(TAL.indexOf(best) + 1 + Math.floor(R() * 3)) % 4]] = 5; }   // stjärnhäst: nästan max på allt
  return t; }
export const normalizeTal = (raw, seed) => (raw && TAL.every(k => Number.isInteger(raw[k]) && raw[k] >= 1 && raw[k] <= 5) ? Object.fromEntries(TAL.map(k => [k, raw[k]])) : rollTalents(seed));
export const talSum = t => TAL.reduce((s, k) => s + ((t && t[k]) || 3), 0), isStar = t => !!t && TAL.every(k => t[k] >= 4) && talSum(t) >= 18;
export const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
export const normalizeSkills = raw => { const o = {}; for (const [id] of SKILLS) { const v = raw && raw[id]; o[id] = typeof v === 'number' && isFinite(v) ? Math.min(2000, Math.max(0, v)) : 0; } return o; };
// Det egna stallet. Hästens egna delar av utseendet följer med hästen när man byter häst.
export const HORSE_KEYS = ['ras', 'coat', 'pattern', 'mane', 'maneStyle', 'blaze', 'legs', 'rug', 'saddle', 'pad', 'bridle', 'wraps'];
// Stallen i byarna. De kostar mer ju längre bort de ligger, och har fler boxar från början.
export const STABLES = [{ id: 'kust', cost: 800, slots: 3 }, { id: 'skog', cost: 1200, slots: 4 }, { id: 'hed', cost: 1600, slots: 5 }, { id: 'fjall', cost: 2500, slots: 6 }];
export const STALL = {
  maxSlots: 6, slotCost: [0, 40, 90, 160, 250, 360], horseCost: 500,
  open: ['Bara jag', 'Stallkompisar', 'Alla'],
  wall: [['rod', 'Faluröd', '#9c2f25', 0], ['vit', 'Vit', '#efe9dc', 6], ['gul', 'Gul', '#e3b84f', 6], ['bla', 'Blå', '#3f6e9c', 8], ['gron', 'Grön', '#4d7a4a', 8], ['rosa', 'Rosa', '#e39ab4', 12], ['svart', 'Tjärsvart', '#2b2622', 12]],
  roof: [['svart', 'Svart', '#2c2a2a', 0], ['tegel', 'Tegel', '#a4532f', 6], ['gron', 'Grön', '#3f6b4c', 8], ['bla', 'Blå', '#34557a', 8]],
  decor: [['blommor', 'Blomlådor', 10], ['lyktor', 'Lyktor', 15], ['vimplar', 'Vimplar', 12], ['ho', 'Vattenho', 8], ['bank', 'Bänk', 8], ['hobal', 'Höbalar', 6], ['flagga', 'Flaggstång', 14]],
  build: [['hage', 'Hage', 60, 'Hästarna som är hemma går ute och betar.'], ['bana', 'Ridbana', 120, 'En egen ridbana med två hinder att träna på.']],
};
const HEX = /^[a-z]{1,12}$/;
export function normalizeHome(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, ids = arr => arr.map(a => a[0]);
  const own = Array.isArray(r.own) ? r.own.filter(s => typeof s === 'string' && /^[a-z]{1,8}:[a-z]{1,12}$/.test(s)).slice(0, 60) : [];
  const pick = (kind, v) => (ids(STALL[kind]).includes(v) && (STALL[kind].find(a => a[0] === v)[3] === 0 || own.includes(kind + ':' + v)) ? v : STALL[kind][0][0]);
  return { slots: Number.isInteger(r.slots) ? Math.min(STALL.maxSlots, Math.max(1, r.slots)) : 1, open: [0, 1, 2].includes(r.open) ? r.open : 0, own, wall: pick('wall', r.wall), roof: pick('roof', r.roof),
    dog: r.dog ? 1 : 0, fence: Number.isFinite(r.fence) ? Math.max(0, Math.min(200, Math.floor(r.fence))) : 0,
    items: Array.isArray(r.items) ? r.items.filter(q => q && q.k === 'staket' && [q.x, q.z, q.r].every(Number.isFinite)).slice(0, 200).map(q => ({ k: 'staket', x: Math.max(-70, Math.min(70, q.x)), z: Math.max(-70, Math.min(70, q.z)), r: q.r % 6.2832 })) : [],
    pos: r.pos && typeof r.pos === 'object' ? Object.fromEntries(Object.entries(r.pos).filter(([k, v]) => /^[a-z]{2,10}$/.test(k) && Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)).slice(0, 30).map(([k, v]) => [k, [Math.max(-40, Math.min(40, v[0])), Math.max(-40, Math.min(40, v[1])), v[2] % 6.2832]])) : {},
    on: Array.isArray(r.on) ? r.on.filter(s => typeof s === 'string' && HEX.test(s) && own.includes('decor:' + s)).slice(0, 20) : [] };
}
// Smutsen på hästens kropp. Saknas den i en äldre sparning räknas den fram ur renheten när hästen visas.
const careIn = st => { const c = normalizeCare(st && st.care); const f = (v, b) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(0, v)) : 0), o = c ? { care: c } : {}; if (st && Number.isInteger(st.tk)) o.tk = st.tk & 63; if (st && st.td) o.td = f(st.td, 1); if (st && st.gl) o.gl = 1; if (st && st.spot) o.spot = 1; return o; };
// Fölets uppgifter: när det föddes, vilka det är efter, vad som kom från vem (arv), och platserna man har visat det (m).
export function normalizeFol(r) { if (!r || typeof r !== 'object' || !Number.isFinite(r.f)) return null; const n = v => String(v || '').replace(/[<>]/g, '').slice(0, 16), arv = {}; for (const k of ['ras', 'coat', 'mane', 'blaze', 'legs', ...TAL]) arv[k] = [0, 1, 2].includes(r.arv && r.arv[k]) ? r.arv[k] : 0;
  return { f: r.f, a: n(r.a), b: n(r.b), arv, m: Array.isArray(r.m) ? r.m.filter(x => typeof x === 'string' && x.length < 40).slice(0, 60) : [], ...(r.v ? { v: 1 } : {}), ...(r.s ? { s: 1 } : {}) }; }
export function normalizeHerd(raw, max) {
  if (!Array.isArray(raw)) return [];
  const d = defaultSave0.look;
  return raw.filter(h => h && typeof h === 'object').slice(0, Math.max(0, max)).map((h, i) => { const look = {}; for (const k of HORSE_KEYS) look[k] = OPTIONS[k].items.some(it => it.id === (h.look || {})[k]) ? h.look[k] : d[k];
    const st = h.stats || {}, n = v => (typeof v === 'number' && isFinite(v) ? Math.min(100, Math.max(0, v)) : 80);
    const fol = normalizeFol(h.fol); return { ...(fol ? { fol } : {}), id: Number.isInteger(h.id) ? h.id : i + 1, name: String(h.name || 'Häst').replace(/[<>]/g, '').slice(0, 16), look, stats: { energy: n(st.energy), mood: n(st.mood), clean: n(st.clean), ...careIn(st) }, bondXp: typeof h.bondXp === 'number' && isFinite(h.bondXp) ? Math.max(0, h.bondXp) : 0, skills: normalizeSkills(h.skills), tal: normalizeTal(h.tal, seedOf((h.name || '') + ':' + (h.id || i))), born: typeof h.born === 'number' ? h.born : Date.now(), t: typeof h.t === 'number' ? h.t : Date.now() }; });
}
const defaultSave0 = { look: { ras: 'varmblod', coat: 'fux', pattern: 'ingen', mane: 'rod', maneStyle: 'lang', blaze: 'blas', legs: 'strumpor', rug: 'inget', saddle: 'brun', pad: 'marin', bridle: 'brun', wraps: 'inga' } };
// Ett tal för allt som syns i ett stall. Ändras det har ägaren byggt om, och då hämtar besökarna stallet på nytt.
export const homeSig = s => seedOf(JSON.stringify([s.home, (s.herd || []).map(h => [h.id, h.name, h.look, ((h.stats || {}).tk || 0) & 8]), HORSE_KEYS.map(k => s.look[k]), s.horseName, rosettes(s)])) || 1;
// Rosetter man har förtjänat. De hänger på stallväggen.
export function rosettes(save) {
  const out = []; if (save.best && save.best.course) out.push('#c93a2e'); if (save.best && save.best.lap) out.push('#2f62b8'); if (save.moons > 0) out.push('#c9d2e0');
  if ((save.places || []).length >= 9) out.push('#e0a92b'); if ((save.found || []).length >= 18) out.push('#2f8a4a'); if ((save.bestStreak || 0) >= 10) out.push('#8a3fb0'); if ((save.boxes || 0) >= 10) out.push('#e58ab0');
  return out;
}
export function defaultSave() {
  return {
    v: 1, keys: 3, rxp: 0, wild: {}, username: '', horseName: 'Stjärna', created: Date.now(), lastSeen: Date.now(),
    look: { ras: 'varmblod', coat: 'fux', pattern: 'ingen', mane: 'rod', maneStyle: 'lang', blaze: 'blas', legs: 'strumpor',
      rug: 'inget', saddle: 'brun', pad: 'marin', bridle: 'brun', wraps: 'inga',
      helmet: 'svart', top: 'vit', pants: 'beige', boots: 'svart', hair: 'brun', hairStyle: 'svans', skin: 'a', body: 'tjej' },
    owned: [], friends: [], muted: [], seen: [], fog: [...Array(28).fill(0), 2], moons: 0, shoes: 20, carrots: 3,
    stats: { energy: 100, mood: 80, clean: 90 },
    bondXp: 0, dist: 0, jumps: 0, points: 0, boxes: 0, pity: 0, shoesFound: 0, bestStreak: 0, cleanJumps: 0, cares: 0, q: { day: 0 }, found: [], places: [], towers: [], chests: [], djur: [], hemligt: [], vilda: [], tanke: { t: 0, ids: [] }, stamps: {}, stampDay: {},
    best: { course: 0, lap: 0, strand: 0, skog: 0 },
    pos: { x: 1.5, z: -231, yaw: Math.PI },   // en ny spelare börjar hemma på sin egen gård, vänd mot stallet
    gard: 0, gava: 1,   // gard: hur långt man har kommit i visningen av gården (3 = klar). gava: den första Pony Boxen står kvar och väntar vid stallet.
    day: 0, collected: [], tut: 0,
    lykta: 0, home: { slots: 1, open: 0, own: [], wall: 'rod', roof: 'svart', on: [] }, herd: [], hid: 0, hborn: 0, fol: null, folv: null, folMed: 0, skills: { hopp: 0, fart: 0, kond: 0, smid: 0 },
    settings: { quality: 'auto', sound: true },
  };
}
// Fyller i fält som saknas i en äldre sparning och slänger skräpvärden.
export function normalizeSave(raw) {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object') return d;
  const out = { ...d, ...raw };
  // Äldre sparningar saknar ryttarnivå: den räknas då fram ur det man redan har gjort med sina hästar.
  if (!Number.isFinite(raw.rxp)) out.rxp = Math.max(0, Math.round((+raw.bondXp || 0) + (Array.isArray(raw.herd) ? raw.herd.reduce((s, h) => s + (+(h && h.bondXp) || 0), 0) : 0)));
  out.look = { ...d.look, ...(raw.look || {}) };
  for (const k of Object.keys(d.look)) if (!OPTIONS[k].items.some(i => i.id === out.look[k])) out.look[k] = d.look[k];
  out.stats = { ...d.stats, ...(raw.stats || {}) }; for (const k of ['care', 'tk', 'td', 'gl', 'spot']) delete out.stats[k]; Object.assign(out.stats, careIn(raw.stats));
  out.best = { ...d.best, ...(raw.best || {}) };
  out.pos = { ...(raw.pos ? d.pos : { x: 2, z: 9, yaw: 0.4 }), ...(raw.pos || {}) };
  out.gard = [0, 1, 2].includes(raw.gard) ? raw.gard : 3; out.gava = raw.gava === 1 ? 1 : 0;   // den som redan spelade innan gården visades upp behöver ingen visning
  out.settings = { ...d.settings, ...(raw.settings || {}) };
  out.owned = Array.isArray(raw.owned) ? raw.owned.filter(s => typeof s === 'string').slice(0, 400) : [];
  for (const k of ['friends', 'muted']) out[k] = Array.isArray(raw[k]) ? raw[k].filter(s => typeof s === 'string' && /^[A-Za-z0-9_åäöÅÄÖ]{1,16}$/.test(s)).slice(0, 60) : [];
  out.fog = Array.isArray(raw.fog) ? raw.fog.slice(0, 29).map(n => (Number.isInteger(n) ? n >>> 0 : 0)) : [];
  if (out.fog[28] !== 2) { out.fog = []; out.fog[28] = 2; for (let i = 0; i < 28; i++) out.fog[i] = 0; }   // kartan täcker en större värld från och med nu, så det utforskade börjar om
  out.seen = Array.isArray(raw.seen) ? raw.seen.filter(s => typeof s === 'string').slice(0, 120) : [];
  out.collected = Array.isArray(raw.collected) ? raw.collected.filter(n => Number.isInteger(n)).slice(0, 120) : [];
  out.found = Array.isArray(raw.found) ? raw.found.filter(n => Number.isInteger(n)).slice(0, 40) : [];
  out.places = Array.isArray(raw.places) ? raw.places.filter(s => typeof s === 'string').slice(0, 40) : [];
  for (const k of ['towers', 'chests']) out[k] = Array.isArray(raw[k]) ? raw[k].filter(s => typeof s === 'string').slice(0, 20) : [];   // torn man har klättrat upp i och kistor man har öppnat
  for (const k of ['djur', 'hemligt', 'vilda']) out[k] = Array.isArray(raw[k]) ? [...new Set(raw[k].filter(s => typeof s === 'string'))].slice(0, 40) : [];   // djur man har sett och hemligheter man har hittat
  out.tanke = raw.tanke && typeof raw.tanke === 'object' ? { t: +raw.tanke.t || 0, ids: Array.isArray(raw.tanke.ids) ? raw.tanke.ids.filter(s => typeof s === 'string').slice(0, 40) : [] } : { t: 0, ids: [] };   // hästens tankar: när den senaste kom, och vilka som är sagda
  out.stamps = raw.stamps && typeof raw.stamps === 'object' ? { sjo: +raw.stamps.sjo || 0, terrang: +raw.stamps.terrang || 0, fjall: +raw.stamps.fjall || 0, fjallstig: +raw.stamps.fjallstig || 0 } : {};
  out.stampDay = raw.stampDay && typeof raw.stampDay === 'object' ? { sjo: +raw.stampDay.sjo || 0, terrang: +raw.stampDay.terrang || 0, fjall: +raw.stampDay.fjall || 0, fjallstig: +raw.stampDay.fjallstig || 0 } : {};
  out.q = raw.q && typeof raw.q === 'object' ? { day: +raw.q.day || 0, cj: +raw.q.cj || 0, dist: +raw.q.dist || 0, cares: +raw.q.cares || 0, sf: +raw.q.sf || 0, apples: +raw.q.apples || 0, moon: +raw.q.moon || 0, ring: +raw.q.ring || 0, sheep: +raw.q.sheep || 0, fav: +raw.q.fav || 0, done: Array.isArray(raw.q.done) ? raw.q.done.filter(s => typeof s === 'string').slice(0, 8) : [] } : { day: 0 };
  for (const k of ['moons', 'boxes', 'pity', 'shoesFound', 'shoes', 'carrots', 'bondXp', 'dist', 'jumps', 'points', 'bestStreak', 'cleanJumps', 'cares', 'day', 'tut']) out[k] = Number.isFinite(+out[k]) ? +out[k] : d[k];
  out.lykta = raw.lykta ? 1 : 0;   // den handhållna lyktan: köpt eller inte
  out.username = String(out.username || '').slice(0, 16);
  out.horseName = String(out.horseName || d.horseName).slice(0, 16);
  out.keys = Number.isFinite(raw.keys) ? Math.max(0, Math.min(999, Math.floor(raw.keys))) : 3;   // tre nycklar att börja med
  out.skills = normalizeSkills(raw.skills); out.tal = normalizeTal(raw.tal, seedOf((out.horseName || '') + ':' + (raw.hid || 0)));
  out.home = normalizeHome(raw.home);
  // Flera stall: det man senast gick in i ligger i home, de andra i homes. Flocken får plats efter det största stallet, så att ingen häst försvinner när man byter.
  { const ids = STABLES.map(s => s.id); out.stables = Array.isArray(raw.stables) ? ids.filter(i => raw.stables.includes(i)) : []; out.homeId = out.stables.includes(raw.homeId) ? raw.homeId : 'main'; out.homes = {};
    if (raw.homes && typeof raw.homes === 'object') for (const i of ['main', ...out.stables]) if (i !== out.homeId && raw.homes[i]) out.homes[i] = normalizeHome(raw.homes[i]); }
  out.herd = normalizeHerd(raw.herd, Math.max(out.home.slots, ...Object.values(out.homes).map(h => h.slots)) - 1); out.hid = Number.isInteger(raw.hid) ? raw.hid : 0; out.hborn = typeof raw.hborn === 'number' ? raw.hborn : 0;
  out.fol = normalizeFol(raw.fol); out.folv = raw.folv ? normalizeHerd([raw.folv], 1)[0] || null : null; if (out.folv && !out.folv.fol) out.folv = null; out.folMed = Number.isInteger(raw.folMed) ? raw.folMed : 0;   // ridhästens eget ursprung, fölet som väntas och fölet som följer med ut
  return out;
}
// Ryttarens nivå hör till kontot och följer med oavsett vilken häst man rider.
export const riderLevel = xp => Math.floor(Math.sqrt(Math.max(0, xp) / 30)) + 1;
export const riderNext = lvl => lvl * lvl * 30;
export const bondLevel = xp => Math.floor(Math.sqrt(Math.max(0, xp) / 20)) + 1;
export const bondNext = lvl => lvl * lvl * 20;

// Varje häst har sin egen personlighet: favoritgodis, en plats den älskar och en egenhet.
// Den bestäms av användarnamnet och dagen hästen kom, så den är alltid densamma för samma häst.
export function horseTraits(save) {
  const born = save.hid ? save.hborn || save.created : save.created;
  let h = 2166136261; for (const ch of (save.username || 'x') + ':' + Math.floor((born || 0) / 864e5) + (save.hid ? ':' + save.hid : '')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const pick = (arr, k) => arr[((h >>> k) & 0xffff) % arr.length];
  return { treat: pick(['Äpplen', 'Morötter', 'Hö'], 0), place: pick(['Sjön', 'Blomsterängen', 'Utsikten', 'Skogen', 'Travbanan', 'Äppellunden'], 5),
    quirk: pick(['Frustar belåtet efter varje hopp', 'Vill alltid hälsa på andra hästar', 'Blir pigg av kvällsluft', 'Älskar att bli borstad länge', 'Nyfiken på allt som rör sig'], 11),
    days: Math.max(1, Math.floor((Date.now() - (born || Date.now())) / 864e5) + 1) };
}

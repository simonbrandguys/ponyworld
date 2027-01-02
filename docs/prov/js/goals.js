import { touch } from './util.js?v=1798900447';
import { bondLevel, riderLevel } from './data.js?v=1798900447';
// Dagens uppdrag och dagar i rad. Tre små uppdrag väljs varje dag, lika för alla, och räknas på det man ändå gör i spelet.
const POOL = [
  { id: 'hopp5', t: 'Hoppa över 5 hinder', k: 'jumps', n: 5, pay: 6 }, { id: 'hopp12', t: 'Hoppa över 12 hinder', k: 'jumps', n: 12, pay: 10 },
  { id: 'rid1', t: 'Rid 1 kilometer', k: 'dist', n: 1000, pay: 6, unit: 'm' }, { id: 'rid3', t: 'Rid 3 kilometer', k: 'dist', n: 3000, pay: 10, unit: 'm' },
  { id: 'skot3', t: 'Sköt om din häst 3 gånger', k: 'cares', n: 3, pay: 6 }, { id: 'prat2', t: 'Prata med din häst 2 gånger', k: 'talks', n: 2, pay: 6 },
  { id: 'drick1', t: 'Låt hästen dricka vid vatten', k: 'drinks', n: 1, pay: 5 }, { id: 'box1', t: 'Öppna en Pony Box', k: 'boxes', n: 1, pay: 5 },
];
export const dayNow = () => Math.floor((Date.now() + 3600e3) / 864e5);   // dygnet byts vid midnatt svensk vintertid
const val = (save, k) => +save[k] || 0;
// Ser till att dagens uppdrag finns. Ger tillbaka antalet dagar i rad om det här är dagens första besök, annars 0.
export function startDay(save) {
  const d = dayNow(); let streak = 0;
  const s = save.streak && typeof save.streak === 'object' ? save.streak : (save.streak = { d: 0, n: 0 });
  if (s.d !== d) { s.n = s.d === d - 1 ? Math.min(999, (s.n || 0) + 1) : 1; s.d = d; streak = s.n; }
  const q = save.daily;
  if (!q || q.d !== d || !Array.isArray(q.q)) { let h = d * 2654435761 >>> 0; const ids = [], pool = POOL.slice();
    while (ids.length < 3 && pool.length) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const p = pool.splice(h % pool.length, 1)[0]; if (!ids.some(i => POOL.find(x => x.id === i).k === p.k)) ids.push(p.id); }
    save.daily = { d, q: ids, base: Object.fromEntries(POOL.map(p => [p.k, val(save, p.k)])), got: [] }; }
  return streak;
}
export const streakPay = n => Math.min(3 + n, 10);
// Läget för dagens tre uppdrag: [{ t, have, need, done, pay, unit }]
export function questList(save) {
  const q = save.daily; if (!q || !Array.isArray(q.q)) return [];
  return q.q.map(id => POOL.find(p => p.id === id)).filter(Boolean).map(p => { const have = Math.max(0, Math.min(p.n, val(save, p.k) - (+(q.base || {})[p.k] || 0))); return { id: p.id, k: p.k, t: p.t, have, need: p.n, done: have >= p.n, pay: p.pay, unit: p.unit || '', got: (q.got || []).includes(p.id) }; });
}
// Betalar ut klara uppdrag en gång. Ger tillbaka dem som blev klara just nu.
export function claimQuests(save) {
  const out = []; for (const q of questList(save)) if (q.done && !q.got) { save.daily.got = [...(save.daily.got || []), q.id]; out.push(q); } return out;
}

// ---------- Uppdrag: saker att klara, från lätta till mycket svåra. Belöningen i erfarenhet följer hur mycket som krävs. ----------
export const TIERS = ['Lätta', 'Medelsvåra', 'Svåra', 'Mycket svåra'];
const len = a => (Array.isArray(a) ? a.length : 0), V = {
  jumps: s => +s.jumps || 0, km: s => (+s.dist || 0) / 1000, cares: s => +s.cares || 0, talks: s => +s.talks || 0, drinks: s => +s.drinks || 0, shoes: s => +s.shoesFound || 0, boxes: s => +s.boxes || 0,
  places: s => len(s.places), found: s => len(s.found), owned: s => len(s.owned), friends: s => len(s.friends), streak: s => +s.bestStreak || 0, moons: s => +s.moons || 0, tamed: s => +s.tamed || 0,
  bond: s => bondLevel(s.bondXp), level: s => riderLevel(s.rxp || 0), herd: s => 1 + len(s.herd), slots: s => (s.home && s.home.slots) || 1, mine: s => (s.home && (len(s.home.own) || s.home.slots > 1 || s.home.dog || s.home.fence) ? 1 : 0), days: s => (s.streak && s.streak.n) || 0,
  stamps: s => Object.keys(s.stamps || {}).length, course: s => (s.best && s.best.course > 0 ? 1 : 0), lap: s => (s.best && s.best.lap > 0 ? 1 : 0) };
const Q = (id, tier, k, n, xp, pay, t) => ({ id, tier, k, n, xp, pay, t });
export const ACH = [
  Q('my1', 0, 'mine', 1, 25, 3, 'Gör stallet till ditt'),
  Q('j1', 0, 'jumps', 1, 20, 2, 'Hoppa över ditt första hinder'), Q('j10', 0, 'jumps', 10, 30, 3, 'Hoppa över 10 hinder'), Q('km1', 0, 'km', 1, 25, 3, 'Rid 1 kilometer'), Q('km5', 0, 'km', 5, 40, 4, 'Rid 5 kilometer'),
  Q('c5', 0, 'cares', 5, 30, 3, 'Sköt om din häst 5 gånger'), Q('t3', 0, 'talks', 3, 30, 3, 'Prata med din häst 3 gånger'), Q('d3', 0, 'drinks', 3, 25, 3, 'Låt hästen dricka 3 gånger'), Q('s10', 0, 'shoes', 10, 30, 3, 'Hitta 10 hästskor'),
  Q('b1', 0, 'boxes', 1, 25, 3, 'Öppna din första Pony Box'), Q('p3', 0, 'places', 3, 35, 4, 'Upptäck 3 platser'), Q('o1', 0, 'owned', 1, 25, 3, 'Köp din första sak'), Q('f1', 0, 'friends', 1, 30, 4, 'Lägg till en stallkompis'), Q('l3', 0, 'level', 3, 40, 5, 'Nå ryttarnivå 3'),
  Q('j100', 1, 'jumps', 100, 120, 10, 'Hoppa över 100 hinder'), Q('km25', 1, 'km', 25, 130, 10, 'Rid 25 kilometer'), Q('c30', 1, 'cares', 30, 110, 9, 'Sköt om din häst 30 gånger'), Q('t15', 1, 'talks', 15, 100, 8, 'Prata med din häst 15 gånger'),
  Q('s100', 1, 'shoes', 100, 120, 10, 'Hitta 100 hästskor'), Q('st10', 1, 'streak', 10, 130, 10, 'Hoppa 10 hinder felfritt i rad'), Q('b5', 1, 'boxes', 5, 90, 8, 'Öppna 5 Pony Box'), Q('m1', 1, 'moons', 1, 150, 12, 'Möt Månhästen'),
  Q('bo5', 1, 'bond', 5, 140, 10, 'Nå bandnivå 5 med en häst'), Q('l8', 1, 'level', 8, 150, 12, 'Nå ryttarnivå 8'), Q('sl2', 1, 'slots', 2, 100, 8, 'Bygg en andra stallplats'), Q('fo10', 1, 'found', 10, 110, 9, 'Hitta 10 saker till samlarboken'),
  Q('dy3', 1, 'days', 3, 90, 8, 'Spela 3 dagar i rad'), Q('tr1', 1, 'stamps', 1, 100, 8, 'Rid en hel led'), Q('co1', 1, 'course', 1, 100, 8, 'Klara hinderbanan'), Q('la1', 1, 'lap', 1, 90, 8, 'Rid ett varv på travbanan'),
  Q('j500', 2, 'jumps', 500, 350, 25, 'Hoppa över 500 hinder'), Q('km100', 2, 'km', 100, 400, 28, 'Rid 100 kilometer'), Q('c150', 2, 'cares', 150, 320, 22, 'Sköt om dina hästar 150 gånger'), Q('t60', 2, 'talks', 60, 280, 20, 'Prata med dina hästar 60 gånger'),
  Q('w1', 2, 'tamed', 1, 400, 30, 'Tämj en vildhäst'), Q('h3', 2, 'herd', 3, 350, 25, 'Ha tre hästar i stallet'), Q('st25', 2, 'streak', 25, 400, 28, 'Hoppa 25 hinder felfritt i rad'), Q('b20', 2, 'boxes', 20, 260, 20, 'Öppna 20 Pony Box'),
  Q('bo10', 2, 'bond', 10, 420, 30, 'Nå bandnivå 10 med en häst'), Q('l15', 2, 'level', 15, 450, 30, 'Nå ryttarnivå 15'), Q('dy7', 2, 'days', 7, 300, 22, 'Spela 7 dagar i rad'), Q('s500', 2, 'shoes', 500, 350, 25, 'Hitta 500 hästskor'), Q('tr3', 2, 'stamps', 3, 320, 24, 'Rid tre olika leder'),
  Q('j2000', 3, 'jumps', 2000, 1200, 80, 'Hoppa över 2 000 hinder'), Q('km500', 3, 'km', 500, 1500, 100, 'Rid 500 kilometer'), Q('c600', 3, 'cares', 600, 1000, 70, 'Sköt om dina hästar 600 gånger'), Q('w5', 3, 'tamed', 5, 1500, 100, 'Tämj fem vildhästar'),
  Q('h6', 3, 'herd', 6, 1200, 80, 'Fyll stallet med sex hästar'), Q('st50', 3, 'streak', 50, 1300, 90, 'Hoppa 50 hinder felfritt i rad'), Q('l30', 3, 'level', 30, 1500, 100, 'Nå ryttarnivå 30'), Q('dy30', 3, 'days', 30, 1200, 80, 'Spela 30 dagar i rad'),
  Q('b100', 3, 'boxes', 100, 900, 60, 'Öppna 100 Pony Box'), Q('m5', 3, 'moons', 5, 1000, 70, 'Möt Månhästen fem gånger'),
];
export function achList(save) { const got = Array.isArray(save.ach) ? save.ach : []; return ACH.map(a => { const have = Math.min(a.n, V[a.k](save)); return { ...a, have, done: have >= a.n, got: got.includes(a.id) }; }); }
export const achReady = save => achList(save).filter(a => a.done && !a.got).length;
// Hämtar belöningen för ett klart uppdrag. Ger tillbaka uppdraget, eller null om det inte gick.
export function claimAch(save, id) { const a = achList(save).find(x => x.id === id); if (!a || !a.done || a.got) return null; save.ach = [...(Array.isArray(save.ach) ? save.ach : []), id]; return a; }
// Det uppdrag man är närmast att klara.
export function achNext(save) { let best = null; for (const a of achList(save)) if (!a.done && (!best || a.have / a.n > best.have / best.n || (a.have / a.n === best.have / best.n && a.tier < best.tier))) best = a; return best; }

// Korta ledtrådar till uppdragen, en för telefon och en för dator där knapparna skiljer sig åt. De hjälper en på traven utan att avslöja allt.
const TIPS = {
  jumps: touch ? 'Hinder finns på hinderbanan vid stallet och längs lederna. Rid i trav eller galopp och tryck Hoppa strax före hindret.' : 'Hinder finns på hinderbanan vid stallet och längs lederna. Rid i trav eller galopp och håll in mellanslag strax före hindret.',
  km: 'All ridning räknas. Titta på kartan och välj en plats långt bort.', dist: 'All ridning räknas. Titta på kartan och välj en plats långt bort.',
  cares: touch ? 'Sitt av bredvid din häst, tryck på Mer nere i hörnet och välj Klappa, Mata eller Rykta. Vid husen i startbyn finns fler sätt att sköta om den.' : 'Sitt av bredvid din häst. Tryck F för att klappa, G för att mata och B för att borsta. Vid husen i startbyn finns fler sätt att sköta om den.',
  talks: touch ? 'Tryck på Prata när du sitter på hästen. Står du bredvid den ligger Prata under Mer. Svara sedan på det den säger.' : 'Tryck N när du sitter på hästen eller står bredvid den, och svara på det den säger.',
  drinks: touch ? 'Rid ner till en sjö eller en å och stanna vid vattenkanten. Då ligger Drick under Mer.' : 'Rid ner till en sjö eller en å och stanna vid vattenkanten. Tryck sedan J.',
  shoes: 'Hästskor svävar och glittrar ute i världen. Titta noga längs stigar och i gläntor.',
  boxes: 'Pony Box hittar du överst i Butiken. Den öppnas med en boxnyckel, som du får av dagens uppdrag, nya nivåer och regnbågens skatt.',
  places: 'Nya platser upptäcker du genom att rida dit. Kartan visar det du redan har hittat, resten är dolt.',
  owned: 'Öppna Butiken, välj en hylla och tryck på något du gillar för att prova det. Köpknappen kommer längst ner.',
  friends: 'Under Vänner i menyn ser du andra ryttare och kan lägga till dem som stallkompisar.',
  level: 'Ryttarnivån stiger av allt du gör: rida, hoppa, sköta om din häst, köpa saker och klara uppdrag.',
  streak: 'Ett hopp är felfritt när hästen inte river. Håll jämn fart och hoppa i rätt ögonblick. River du börjar räkningen om.',
  moons: 'Det sägs att en skimrande häst visar sig för den som har tur, när natten är klar och allt är stilla. Var den håller till får du lista ut själv.',
  bond: 'Bandet växer när du rider, sköter om och pratar med samma häst.',
  mine: 'Rid fram till stallet på din gård och tryck på Bygg på ditt stall. Måla det, ställ ut blommor eller bygg en box till.',
  slots: 'Rid till ditt eget stall på Stallgården och öppna Stall i menyn. Där kan du bygga fler stallplatser.',
  found: 'Svampar, blommor och annat till samlarboken finns ute i naturen. Rid nära för att plocka dem.',
  days: 'Gå in i spelet varje dag. Missar du en dag börjar räkningen om.',
  stamps: 'Lederna börjar vid skyltar ute i världen. Följ markeringarna hela vägen runt.',
  course: 'Hinderbanan ligger nära stallet. Rid in genom starten och ta hindren i tur och ordning.',
  lap: 'Travbanan ligger en bit från stallet. Rid ett helt varv runt.',
  tamed: 'Vilda hästar går på Blomsterängen. Gå fram till fots och försök rida en. När den har vant sig vid dig kan du bjuda på morötter.',
  herd: 'Fler hästar får du genom att köpa dem i ditt stall eller tämja vilda. Varje häst behöver en egen stallplats.',
};
export const tipFor = k => TIPS[k] || '';

// Samtal med hästen. Allt hästen säger är färdigskrivet och ligger i talk_xx.js, en fil per språk som hämtas första gången
// man pratar med hästen. Det spelaren skriver själv tolkas här i webbläsaren och skickas ingenstans.
//
// Varje språkfil har tre delar:
//   # topics   id|det hästen säger|tre svar att välja på|hästens reaktion på vart och ett av svaren
//   # answers  ämne|olika svar när spelaren skriver egna ord om ämnet
//   # words    ämne|ord som hör till ämnet. * betyder att ordet får fortsätta. Första raden som passar vinner, så ordningen spelar roll.
// Ett nytt samtalsämne läggs till i TOPICS här och som en rad i alla språkfilerna. tools/check_talk.mjs kontrollerar att inget saknas.

const evening = c => c.tod > 0.8 && c.tod <= 0.94, night = c => c.tod > 0.94 || c.tod < 0.04, morning = c => c.tod >= 0.04 && c.tod < 0.2;
const well = c => c.energy >= 35 && c.mood >= 40, treat = t => c => c.treat === t, place = p => c => c.place === p, quirk = q => c => c.quirk === q;
// id: [känsla, frågor som ämnet också svarar på (how = hur mår du, go = vart vill du rida), villkor]
export const TOPICS = {
  tired1: ['trott', 'how', c => c.energy < 35], tired2: ['trott', 'how', c => c.energy < 35], dirty1: ['nyfiken', 'how', c => c.clean < 40], dirty2: ['glad', 'how', c => c.clean < 40],
  low1: ['trott', 'how', c => c.mood < 40], low2: ['trott', 'how', c => c.mood < 40], fresh1: ['glad', 'how', c => c.energy > 75 && c.mood >= 40], fresh2: ['glad', 'how', c => c.energy > 75 && c.mood >= 40],
  fine1: ['glad', 'how', well], fine2: ['glad', 'how', well], fine3: ['glad', 'how', well], hungry: ['nyfiken', 'how', c => c.energy < 50],
  carrot: ['nyfiken', '', c => c.carrots > 0], night1: ['nyfiken', '', night], night2: ['orolig', '', night], evening: ['glad', '', evening], morning: ['glad', '', morning],
  rain: ['glad', '', c => c.rain], snow: ['nyfiken', '', c => c.snow], water: ['glad', '', c => c.water], forest: ['nyfiken', '', c => c.forest], ride1: ['glad', '', c => c.riding], foot1: ['nyfiken', '', c => !c.riding],
  jfew1: ['orolig', '', c => c.jumps < 12], jfew2: ['nyfiken', '', c => c.jumps < 12], jmany1: ['stolt', '', c => c.jumps >= 12], jmany2: ['stolt', '', c => c.jumps >= 12],
  newbond1: ['nyfiken', '', c => c.bond < 3], newbond2: ['orolig', '', c => c.bond < 3], oldbond1: ['glad', '', c => c.bond >= 6], oldbond2: ['stolt', '', c => c.bond >= 6],
  treat0: ['glad', '', treat('Äpplen')], treat1: ['nyfiken', '', treat('Morötter')], treat2: ['glad', '', treat('Hö')],
  place0: ['glad', 'go', place('Sjön')], place1: ['glad', 'go', place('Blomsterängen')], place2: ['nyfiken', 'go', place('Utsikten')], place3: ['glad', 'go', place('Skogen')], place4: ['glad', 'go', place('Travbanan')], place5: ['glad', 'go', place('Äppellunden')],
  quirk0: ['stolt', '', quirk('Frustar belåtet efter varje hopp')], quirk1: ['nyfiken', '', quirk('Vill alltid hälsa på andra hästar')], quirk2: ['glad', '', quirk('Blir pigg av kvällsluft')], quirk3: ['glad', '', quirk('Älskar att bli borstad länge')], quirk4: ['nyfiken', '', quirk('Nyfiken på allt som rör sig')],
  sea: ['glad', 'go'], mount: ['nyfiken', 'go'], volcano: ['orolig', 'go'], rope: ['orolig', 'go'], light: ['nyfiken', 'go'], market: ['glad', 'go'], wind: ['glad', 'go'],
  rustle: ['orolig'], brush: ['glad'], wild: ['nyfiken'], wolf: ['orolig'], clouds: ['nyfiken'], butter: ['glad'], shadow: ['orolig'], print: ['stolt'], saddle: ['nyfiken'], ears: ['stolt'], tail: ['stolt'], sleep: ['trott'], dream: ['glad'],
  riders: ['nyfiken'], foal: ['glad'], moose: ['nyfiken'], seal: ['trott'], deer: ['nyfiken'], rainbow: ['nyfiken'], moon: ['nyfiken'], farrier: ['stolt'], shower: ['glad'], hum: ['nyfiken'], birds: ['nyfiken'], puddle: ['orolig'], race: ['stolt'], trot: ['glad'],
  brave: ['nyfiken'], secret: ['glad'], braid: ['nyfiken'], mirror: ['nyfiken'], dog: ['glad'], sheep: ['nyfiken'], stars2: ['glad', '', c => evening(c) || night(c)], team: ['stolt'], stone: ['nyfiken'], grass: ['stolt'],
};
const FEEL = { sad: 'lugn', sorry: 'lugn', tired: 'trott', scared: 'orolig', wolf: 'orolig', win: 'stolt', praise: 'stolt', jump: 'stolt', why: 'nyfiken', unknown: 'nyfiken', food: 'nyfiken', no: 'nyfiken' };

// Små bokstäver utan accenter och skiljetecken, med ett mellanslag på var sida, så att hela ord kan jämföras.
const plain = s => ' ' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/[^a-z0-9*]+/g, ' ').trim() + ' ';
export function parseLib(text) {
  const L = { topics: {}, answers: {}, words: [] }; let part = '';
  for (const row of text.split('\n')) {
    if (row.startsWith('# ')) { part = row.slice(2).trim(); continue; } if (!row.trim()) continue;
    const [id, ...v] = row.split('|');
    if (part === 'topics') L.topics[id] = { say: v[0], replies: v.slice(1, 4), back: v.slice(4, 7) };
    else if (part === 'answers') L.answers[id] = v; else if (part === 'words') L.words.push([id, v.map(w => { const p = plain(w); return p.endsWith('* ') ? p.slice(0, -2) : p; })]);
  }
  return L;
}
// Vad handlar det spelaren skrev om? Ger ämnets namn, 'why' för en okänd fråga och annars 'unknown'.
export function understand(L, text) {
  const t = plain(text.replace(/\*/g, ' ')); for (const [id, words] of L.words) if (words.some(w => t.includes(w))) return id;
  return text.includes('?') ? 'why' : 'unknown';
}

const libs = {}, KEY = 'ponyworld.talk';
export async function loadTalk(lang) {
  if (libs[lang]) return libs[lang];
  try { return libs[lang] = parseLib((await import(`./talk_${lang}.js${new URL(import.meta.url).search}`)).default); }   // samma versionsmärke som den här filen
  catch (e) { return lang === 'en' ? null : loadTalk('en'); }
}
// Känner hästen igen något i texten? Bara de språk som redan är hämtade prövas.
export const horseKnows = text => Object.values(libs).some(L => !['why', 'unknown'].includes(understand(L, text)));

const T = { topic: null, last: {}, used: null };
// Vilka ämnen som har varit uppe sparas i webbläsaren, det senaste sist, så att hästen inte upprepar sig nästa gång man spelar.
function used() { if (!T.used) { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); T.used = Array.isArray(a) ? a.filter(id => TOPICS[id]) : []; } catch (e) { T.used = []; } } return T.used; }
export function pickTopic(ask, now, past = used(), rnd = Math.random) {
  const fits = Object.keys(TOPICS).filter(id => { const [, tags, when] = TOPICS[id]; return (ask !== 'how' && ask !== 'go' || tags === ask) && (!when || when(now)); });
  let pool = fits.filter(id => !past.includes(id));
  if (!pool.length) pool = fits.sort((a, b) => past.indexOf(a) - past.indexOf(b)).slice(0, Math.ceil(fits.length / 3));   // allt är sagt: ta något av det som var längst sedan
  const w = pool.map(id => (TOPICS[id][2] ? 3 : 1)); let r = rnd() * w.reduce((a, b) => a + b, 0);   // sådant som passar just nu kommer oftare
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) < 0) return pool[i];
  return pool[pool.length - 1];
}
// said: { ask: 'how' | 'go' | 'any' }, { pick: 0-2 }, { text } eller {} om hästen börjar. now: hur hästen har det, se talkNow i main.js.
export async function askHorse(lang, said, now) {
  const L = await loadTalk(lang); if (!L) return null;
  let ask = said.ask || 'any'; const cur = T.topic; T.topic = null;
  const back = i => ({ say: L.topics[cur].back[i], replies: [], feel: TOPICS[cur][0] === 'orolig' ? 'glad' : TOPICS[cur][0] });
  if (cur && said.pick >= 0) return back(said.pick);
  if (said.text) {
    const about = understand(L, said.text);
    if (about === 'how' || about === 'where') ask = about === 'how' ? 'how' : 'go';
    else if (cur && about === 'yes') return back(0);   // ett ja mitt i ett ämne räknas som det uppmuntrande svaret
    else { const a = L.answers[about], n = a.length; let i = Math.floor(Math.random() * n); if (i === T.last[about]) i = (i + 1) % n; T.last[about] = i; return { say: a[i], replies: [], feel: FEEL[about] || 'glad' }; }
  }
  const id = T.topic = pickTopic(ask, now), past = used().filter(x => x !== id); past.push(id); T.used = past;
  try { localStorage.setItem(KEY, JSON.stringify(past)); } catch (e) { /* lagring saknas */ }
  return { say: L.topics[id].say, replies: L.topics[id].replies.slice(), feel: TOPICS[id][0] };
}

// Kontrollerar hästens repliker: node tools/check_talk.mjs
// Alla språk ska ha samma ämnen, inga tomma eller dubbla rader och lagom långa texter.
import { TOPICS, parseLib, understand, pickTopic } from '../js/talk.js';
const LANGS = ['sv', 'en', 'de', 'nl', 'no', 'da', 'fi', 'fr'], errs = [], err = (...a) => errs.push(a.join(' ')), libs = {};
for (const l of LANGS) {
  const text = (await import(`../js/talk_${l}.js`)).default, L = libs[l] = parseLib(text), seen = new Map();
  const rows = t => t.split('\n').filter(r => r.includes('|')).map(r => r.split('|'));
  for (const [id, ...v] of rows(text)) if (v.some(x => !x || x !== x.trim())) err(l, id, 'tom text eller extra mellanslag');
  for (const [id, ...v] of rows(text.split('# answers')[0])) if (v.length !== 7) err(l, id, 'har', v.length, 'delar i stället för 7');
  for (const id of Object.keys(TOPICS)) if (!L.topics[id]) err(l, 'saknar ämnet', id);
  for (const id of Object.keys(L.topics)) if (!TOPICS[id]) err(l, 'okänt ämne', id);
  const words = L.words.map(w => w[0]);
  for (const id of [...words, 'why', 'unknown']) if (id !== 'how' && id !== 'where' && !(L.answers[id] || []).length) err(l, 'saknar svar för', id);
  if (l !== 'sv') { if (words.join() !== libs.sv.words.map(w => w[0]).join()) err(l, 'har andra ordrader än svenskan'); if (Object.keys(L.answers).join() !== Object.keys(libs.sv.answers).join()) err(l, 'har andra svarsrader än svenskan'); }
  const all = [...Object.entries(L.topics).flatMap(([id, t]) => [[id, t.say, 110], ...t.replies.map(x => [id, x, 45]), ...t.back.map(x => [id, x, 110])]), ...Object.entries(L.answers).flatMap(([id, a]) => a.map(x => [id, x, 160]))];
  for (const [id, x, max] of all) { if (x.length > max) err(l, id, `${x.length} tecken (högst ${max}):`, x); }
  for (const [id, t] of Object.entries(L.topics)) { if (seen.has(t.say)) err(l, id, 'samma replik som', seen.get(t.say)); seen.set(t.say, id); }
  console.log(l, Object.keys(L.topics).length, 'ämnen,', all.length, 'texter');
}
const TRY = { sv: [['jag är ledsen', 'sad'], ['jag vill dö', 'sad'], ['Hej hur mår du?', 'how'], ['vill du ha en morot', 'food'], ['jag älskar dig', 'love'], ['hej då', 'bye'], ['hej!', 'hello'], ['vad är 5 plus 5?', 'why'], ['blabla', 'unknown']],
  en: [['I am so sad', 'sad'], ['how are you', 'how'], ['want a carrot?', 'food'], ['i love you', 'love'], ['goodbye', 'bye'], ['this is hard', 'unknown']], de: [['ich bin traurig', 'sad'], ['Wie geht’s dir', 'how'], ['möchtest du einen Apfel', 'food'], ['tschüss', 'bye']],
  nl: [['ik ben verdrietig', 'sad'], ['hoe gaat het', 'how'], ['wil je een wortel', 'food']], no: [['jeg er trist', 'sad'], ['hvordan har du det', 'how'], ['vil du ha en gulrot', 'food']], da: [['jeg er ked af det', 'sad'], ['hvordan har du det', 'how'], ['vil du have et æble', 'food']],
  fi: [['olen surullinen', 'sad'], ['mitä kuuluu', 'how'], ['haluatko porkkanan', 'food']], fr: [['je suis triste', 'sad'], ['comment ça va', 'how'], ['tu veux une carotte', 'food'], ['je t’aime', 'love']] };
for (const l of LANGS) for (const [t, want] of TRY[l]) { const got = understand(libs[l], t); if (got !== want) err(l, `"${t}" tolkas som ${got}, inte ${want}`); }
// Frågorna ska alltid ha ett ämne att svara med, och hästen ska inte upprepa sig förrän mycket annat är sagt.
const now = { riding: true, energy: 60, clean: 80, mood: 70, jumps: 20, bond: 4, carrots: 2, tod: 0.5, treat: 'Hö', place: 'Sjön', quirk: 'Blir pigg av kvällsluft' };
for (const over of [{}, { energy: 5 }, { mood: 5 }, { energy: 5, mood: 5, clean: 5 }, { energy: 34, mood: 90 }, { energy: 100, mood: 100 }]) for (const ask of ['how', 'go', 'any']) if (!pickTopic(ask, { ...now, ...over }, [])) err('inget ämne för', ask, JSON.stringify(over));
{ const past = []; for (;;) { const id = pickTopic('any', now, past); if (past.includes(id)) break; past.push(id); } console.log('En vanlig häst säger', past.length, 'saker innan den börjar om'); if (past.length < 40) err('för få ämnen'); }
if (errs.length) { console.error(errs.join('\n')); process.exit(1); } console.log('Allt stämmer.');

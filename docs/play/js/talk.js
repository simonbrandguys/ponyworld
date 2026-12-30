// Hämtar hästens repliker. Först prövas Claude (när spelet körs i Claude), sedan spelets egen server,
// och om ingen av dem svarar används förrådet av färdiga repliker.
import { SERVER } from './config.js?v=1798619630';
import { getAuth } from './save.js?v=1798619630';
import { buildTalkPrompt, parseTalk, offlineTalk } from './talkprompt.js?v=1798619630';

const T = { sample: undefined, serverOff: 0, calls: [], off: { topic: null, used: [] }, last: 'offline' };
const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
async function viaClaude(input) {
  if (T.sample === null) return null;
  if (T.sample === undefined) { const use = typeof window !== 'undefined' && window.claude && window.claude.use; T.sample = use ? (await timeout(window.claude.use('sample').catch(() => null), 6000)) || null : null; if (!T.sample) return null; }
  const p = buildTalkPrompt(input);
  try { const r = await timeout(T.sample(p.system + '\n\n' + p.user, { cache: false }), 20000); return r && typeof r.text === 'string' ? parseTalk(r.text) : null; }
  catch (e) { if (e && e.code === 'not_granted') T.sample = null; return null; }
}
async function viaServer(input) {
  const a = getAuth(); if (!SERVER || !a || Date.now() < T.serverOff) return null;
  try { const r = await timeout(fetch(SERVER + '/api/talk', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + a.token, 'x-name': encodeURIComponent(a.name) }, body: JSON.stringify(input) }), 20000);
    if (!r) return null; if (!r.ok) { if (r.status === 503 || r.status === 429) T.serverOff = Date.now() + 10 * 60000; return null; }   // ingen modell på servern, eller för många frågor: vila en stund
    const j = await r.json(); return parseTalk(j && j.text); }
  catch (e) { return null; }
}
// input: { lang, horse, facts, hist, text }. pick: vilket av de tre förslagen spelaren valde (-1 om hen skrev själv eller om hästen börjar).
export async function askHorse(input, pick = -1) {
  const now = Date.now(); T.calls = T.calls.filter(t => now - t < 3600e3);
  const online = T.calls.length < 40 && T.off.topic == null;   // ett påbörjat ämne ur förrådet avslutas ur förrådet
  if (online) { T.calls.push(now); const r = (await viaClaude(input)) || (await viaServer(input)); if (r) { T.last = 'model'; return r; } }
  T.last = 'offline'; return offlineTalk(T.off, input.lang, pick, !!input.text && pick < 0);
}
export const talkSource = () => T.last;

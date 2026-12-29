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
  return q.q.map(id => POOL.find(p => p.id === id)).filter(Boolean).map(p => { const have = Math.max(0, Math.min(p.n, val(save, p.k) - (+(q.base || {})[p.k] || 0))); return { id: p.id, t: p.t, have, need: p.n, done: have >= p.n, pay: p.pay, unit: p.unit || '', got: (q.got || []).includes(p.id) }; });
}
// Betalar ut klara uppdrag en gång. Ger tillbaka dem som blev klara just nu.
export function claimQuests(save) {
  const out = []; for (const q of questList(save)) if (q.done && !q.got) { save.daily.got = [...(save.daily.got || []), q.id]; out.push(q); } return out;
}

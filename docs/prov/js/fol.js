// Föl: två hästar som står hemma får ett föl ihop. Det föds till nästa morgon och växer i fem dagar.
// Allt räknas ut ur klockan, så fölet växer och mår lika bra vare sig man är inne eller inte.
import { OPTIONS, HORSE_KEYS, TAL, VALJRAS, bondLevel } from './data.js?v=1798900611';

export const FOL = { dagar: 5, band: 3, liten: 0.54, namn: ['Lilja', 'Sippa', 'Pricken', 'Knut', 'Ärta', 'Humla', 'Kotte', 'Smulan', 'Vinge', 'Blåbär', 'Tussi', 'Lingon'] };
const DYGN = 864e5;
// Det som ärvs av utseendet. Man och manfrisyr hör ihop.
export const ARV = [...(VALJRAS ? [['ras', 'Ras']] : []), ['coat', 'Päls'], ['mane', 'Man'], ['blaze', 'Bläs'], ['legs', 'Ben']];
// Nästa morgon klockan fem. Är det redan natt blir det samma morgon.
export function nastaMorgon(ms) { const d = new Date(ms); d.setHours(5, 0, 0, 0); if (d.getTime() <= ms) d.setDate(d.getDate() + 1); return d.getTime(); }
// Hur långt fölet har växt, 0 till 1. Den som inte är ett föl är fullvuxen.
export const vuxit = (h, now = Date.now()) => (h && h.fol ? Math.max(0, Math.min(1, (now - h.fol.f) / (FOL.dagar * DYGN))) : 1);
export const arFol = (h, now) => vuxit(h, now) < 1;
export const folSkala = (h, now) => FOL.liten + (1 - FOL.liten) * vuxit(h, now);
export const folSteg = (h, now) => { const v = vuxit(h, now); return v < 0.2 ? 'Nyfött föl' : v < 0.55 ? 'Litet föl' : v < 0.8 ? 'Stort föl' : v < 1 ? 'Unghäst' : 'Fullvuxen'; };
export const dagarKvar = (h, now = Date.now()) => Math.max(0, Math.ceil((h.fol.f + FOL.dagar * DYGN - now) / DYGN));
// Kan hästen bli förälder? Den ska vara vuxen och lita på sin ryttare.
export const kanFaFol = h => !arFol(h) && bondLevel(h.bondXp) >= FOL.band;
// Fölet får varje drag av den ena eller den andra: 0 = första, 1 = andra. Ibland blir pälsen eller manen något helt eget: 2.
export function nyttFol(a, b, f, R = Math.random) {
  const P = [a, b], arv = {}, look = {}, tal = {}, d = { rug: 'inget', wraps: 'inga' }, pick = () => (R() < 0.5 ? 0 : 1);
  for (const k of HORSE_KEYS) look[k] = d[k] || P[0].look[k];
  for (const [k] of ARV) { arv[k] = pick(); look[k] = P[arv[k]].look[k]; }
  if (R() < 0.1) { const k = R() < 0.6 ? 'coat' : 'mane', fri = OPTIONS[k].items.filter(c => !c.box && (c.cost || 0) < 999 && P.every(p => p.look[k] !== c.id)); if (fri.length) { look[k] = fri[Math.floor(R() * fri.length)].id; arv[k] = 2; } }
  look.maneStyle = P[arv.mane === 2 ? pick() : arv.mane].look.maneStyle; look.pattern = P[arv.coat === 2 ? pick() : arv.coat].look.pattern;
  // Anlagen: oftast från den som är bäst i grenen, och ibland blir fölet lite bättre än båda.
  for (const k of TAL) { const x = P[0].tal[k], y = P[1].tal[k], i = x === y ? pick() : (x > y) === (R() < 0.65) ? 0 : 1; arv[k] = i; tal[k] = P[i].tal[k]; if (Math.max(x, y) < 5 && R() < 0.15) { tal[k] = Math.max(x, y) + 1; arv[k] = 2; } }
  return { look, tal, fol: { f, a: a.name, b: b.name, arv, m: [] } };
}

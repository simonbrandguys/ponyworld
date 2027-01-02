// Konto och sparning.
// Kontot är spelarens Claude-inloggning plus ett unikt användarnamn. All speldata ligger i spelarens
// egen, privata del av databasen. Utan inloggning sparas spelet i webbläsaren i stället.
import { normalizeSave } from './data.js?v=1798894025';
import { SERVER } from './config.js?v=1798894025';

// Konto på spelets egen server: användarnamn och lösenord. Inloggningen sparas i webbläsaren som en nyckel,
// aldrig som lösenord.
const AUTH_KEY = 'ponyworld.auth', API = SERVER.replace(/\/$/, '');
const readAuth = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { return null; } };
const api = (path, method, body, auth) => fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer ' + auth.token, 'x-name': encodeURIComponent(auth.name) } : {}) }, body: body ? JSON.stringify(body) : undefined });
export async function serverAuth(kind, name, pass) {
  try { let inv = ''; try { inv = kind === 'register' ? localStorage.getItem('ponyworld.inv') || '' : ''; } catch (e) { inv = ''; }
    const r = await api('/api/' + kind, 'POST', inv ? { name, pass, inv } : { name, pass }), j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, reason: j.error || 'Det gick inte att nå servern. Försök igen.' };
    A.auth = { name, token: j.token }; A.mode = 'server'; try { localStorage.setItem(AUTH_KEY, JSON.stringify(A.auth)); } catch (e) { /* lagring saknas */ }
    return { ok: true, save: j.save ? normalizeSave(j.save) : null };
  } catch (e) { return { ok: false, reason: 'Det gick inte att nå servern. Försök igen.' }; }
}
export const getAuth = () => A.auth || null;
// Hämtar någon annans stall. Servern svarar bara om man får komma in.
export async function fetchHome(owner) {
  if (!A.auth) return { ok: false, reason: 'Logga in för att besöka andras stall.' };
  try { const r = await api('/api/home?owner=' + encodeURIComponent(owner), 'GET', null, A.auth), j = await r.json().catch(() => ({}));
    return r.ok && j.view ? { ok: true, view: j.view } : { ok: false, reason: j.error || 'Det gick inte att nå servern. Försök igen.' };
  } catch (e) { return { ok: false, reason: 'Det gick inte att nå servern. Försök igen.' }; }
}
export function logout() { try { localStorage.removeItem(AUTH_KEY); localStorage.removeItem(LOCAL_KEY); } catch (e) { /* lagring saknas */ } }

const LOCAL_KEY = 'ponyworld.save.v1';
const A = { mode: 'local', db: null, uid: null, ref: null, busy: false, pending: null, failed: false };

const readLocal = () => { try { const s = localStorage.getItem(LOCAL_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const writeLocal = d => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(d)); } catch (e) { /* lagring saknas */ } };
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), ms))]);

export function nameKey(name) {
  return Array.from(name.toLowerCase()).map(c => (/[a-z0-9_]/.test(c) ? c : '~' + c.codePointAt(0).toString(16))).join('');
}
export function validName(name) { return /^[A-Za-z0-9_åäöÅÄÖ]{3,16}$/.test(name); }

// Returnerar { mode: 'cloud' | 'local', data } där data är null om ingen sparning finns.
export async function initAccount() {
  const local = readLocal();
  try {
    const use = typeof window !== 'undefined' && window.claude && window.claude.use;
    if (use) {
      const [db, user] = (await withTimeout(Promise.all([window.claude.use('db'), window.claude.use('user')]), 9000)) || [];
      const uid = db && user ? await withTimeout(user.id(), 4000) : null;
      if (db && uid) {
        const ref = db.doc('data/users/' + uid + '/save');
        let snap = await withTimeout(ref.get(), 8000);
        for (let i = 0; snap && !snap.exists && snap.metadata && snap.metadata.fromCache && i < 2; i++) {
          await new Promise(r => setTimeout(r, 1500));
          snap = await withTimeout(ref.get(), 8000);
        }
        if (snap) {
          Object.assign(A, { mode: 'cloud', db, uid, ref });
          if (snap.exists) return { mode: 'cloud', data: normalizeSave(JSON.parse(JSON.stringify(snap.data()))) };
          return { mode: 'cloud', data: null, local: local ? normalizeSave(local) : null };
        }
      }
    }
  } catch (e) { /* faller tillbaka på lokal sparning */ }
  if (SERVER) {
    const auth = readAuth();
    if (auth && auth.name && auth.token) {
      try { const r = await withTimeout(api('/api/save', 'GET', null, auth), 9000);
        if (r && r.ok) { const j = await r.json(); Object.assign(A, { mode: 'server', auth }); return { mode: 'server', data: j.save ? normalizeSave(j.save) : (local && local.username === auth.name ? normalizeSave(local) : { ...normalizeSave({}), username: auth.name }) }; }
        if (r && r.status === 401) logout();
        else if (local && local.username) { Object.assign(A, { mode: 'server', auth }); return { mode: 'server', data: normalizeSave(local) }; }   // servern svarar inte: spela vidare på det som finns här
      } catch (e) { /* visar inloggningen */ }
    }
    A.mode = 'server';
    return { mode: 'server', data: null, local: local && !local.username ? normalizeSave(local) : null };
  }
  return { mode: 'local', data: local && local.username ? normalizeSave(local) : null };
}
export const accountMode = () => A.mode;

// Tar ett användarnamn. I molnläge görs det med ett kort lås så att två spelare inte kan ta samma namn samtidigt.
export async function claimUsername(name, oldName) {
  if (!validName(name)) return { ok: false, reason: 'Namnet ska vara 3–16 tecken: bokstäver, siffror eller _.' };
  if (A.mode !== 'cloud') return { ok: true };
  try {
    const ref = A.db.doc('names/' + nameKey(name));
    const lease = await ref.acquire({ holder: A.uid, ttlMs: 6000 });
    if (!lease.acquired) return { ok: false, reason: 'Namnet är upptaget. Prova ett annat.' };
    const snap = await ref.get(), cur = snap.exists ? snap.data() : null;
    if (cur && cur.owner && cur.owner !== A.uid) return { ok: false, reason: 'Namnet är upptaget. Prova ett annat.' };
    await ref.set({ owner: A.uid, name, at: Date.now() });
    if (oldName && nameKey(oldName) !== nameKey(name)) A.db.doc('names/' + nameKey(oldName)).delete().catch(() => {});
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'Kunde inte nå kontot just nu. Försök igen.' };
  }
}
async function flush() {
  if (A.busy || !A.pending) return;
  A.busy = true;
  const d = A.pending; A.pending = null;
  try { if (A.mode === 'server') { const sent = A.bonus || 0, r = await api('/api/save', 'PUT', sent ? { save: d, code: 'motherload', bonus: sent } : { save: d }, A.auth); A.failed = !r.ok; if (r.ok) A.bonus = (A.bonus || 0) - sent; if (r.ok) { if (A.onSaved) A.onSaved(d); const j = await r.json().catch(() => ({})); if (j.gift > 0 && A.onGift) A.onGift(j.gift, j.giftId); if (((j.inv && j.inv.length) || j.invBy) && A.onInv) A.onInv(j.inv || [], j.invBy || ''); } } else { await A.ref.set(d); A.failed = false; } } catch (e) { A.failed = true; }
  A.busy = false;
  if (A.pending) flush();
}
// Sparar hela speldatan. En skrivning i taget; den senaste vinner.
export function saveGame(data) {
  data.lastSeen = Date.now();
  const copy = JSON.parse(JSON.stringify(data));
  writeLocal(copy);
  if (A.mode === 'cloud' || (A.mode === 'server' && A.auth)) { A.pending = copy; flush(); }
}
// Anropas med speldatan när servern har tagit emot den.
export function onSaved(fn) { A.onSaved = fn; }
export const saveFailed = () => A.failed;
// Fuskkoden: talar om för servern att hästskorna får öka så här mycket extra vid nästa sparning.
export function cheatBonus(n) { A.bonus = (A.bonus || 0) + n; }
// En gåva från servern: lägg den även på en sparning som väntar, så att den inte skrivs över.
export function onGift(fn) { A.onGift = (n, id) => { A.got = A.got || {}; if (A.got[id]) return; A.got[id] = 1; if (A.pending && Number.isFinite(A.pending.shoes)) { A.pending.shoes += n; A.pending.gifts = [...(A.pending.gifts || []), id]; } fn(n, id); }; }
// En vän har gått med via ens länk (eller så gick man själv med via någons): servern har redan lagt belöningen i sparningen.
// Här läggs den också på det som finns i spelet just nu och på en sparning som väntar, så att den inte skrivs över.
export const INVITE = { xp: 250, shoes: 25 };
export function onInvite(fn) { A.onInv = (names, by) => { const p = A.pending, k = names.length + (by ? 1 : 0);
  if (p) { p.shoes = (p.shoes || 0) + INVITE.shoes * k; p.rxp = (p.rxp || 0) + INVITE.xp * k; p.inv = [...(p.inv || []), ...names.filter(n => !(p.inv || []).includes(n))]; if (by) p.invBy = by; }
  fn(names, by); }; }

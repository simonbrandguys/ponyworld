// Konto och sparning.
// Kontot är spelarens Claude-inloggning plus ett unikt användarnamn. All speldata ligger i spelarens
// egen, privata del av databasen. Utan inloggning sparas spelet i webbläsaren i stället.
import { normalizeSave } from './data.js';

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
  try { await A.ref.set(d); A.failed = false; } catch (e) { A.failed = true; }
  A.busy = false;
  if (A.pending) flush();
}
// Sparar hela speldatan. En skrivning i taget; den senaste vinner.
export function saveGame(data) {
  data.lastSeen = Date.now();
  const copy = JSON.parse(JSON.stringify(data));
  writeLocal(copy);
  if (A.mode === 'cloud') { A.pending = copy; flush(); }
}
export const saveFailed = () => A.failed;

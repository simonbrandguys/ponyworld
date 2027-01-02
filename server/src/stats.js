// Mejl om nya spelare, och en lösenordsskyddad sida med speltid.
// Hemligheter som läggs in i Cloudflare, aldrig i repot:
//   RESEND_API_KEY  nyckel hos resend.com, som skickar mejlen. Saknas den skickas inga mejl.
//   STATS_KEY       lösenordet till sidan /stats, minst 12 tecken. Saknas det är sidan avstängd.
// Det som sparas om speltid är bara tider: inga nätadresser, ingen plats och ingen chatt.
import { DurableObject } from 'cloudflare:workers';

const GAP = 120e3, KEEP = 90 * 864e5, MAX_VISITS = 30, PAGE = 40, MAX_MAILS = 80, LOGIN_DAYS = 30, MIN_KEY = 12;
const NAME = /^[A-Za-z0-9_åäöÅÄÖ]{3,16}$/, COOKIE = 'ponyria_stats';

// Spelet sparar var tjugonde sekund så länge det syns på skärmen. Tiden mellan två sparningar räknas som speltid,
// och ett uppehåll på mer än två minuter blir ett nytt besök. Returnerar true när ett nytt besök börjar.
export function touchPlay(p, now) {
  const cur = p.list[p.list.length - 1];
  if (cur && now - cur[1] < GAP) { p.total += Math.max(0, now - cur[1]); cur[1] = Math.max(cur[1], now); return false; }
  p.visits++; p.list.push([now, now]); prunePlay(p, now);
  return true;
}
// Tider för enskilda besök raderas efter 90 dagar.
export function prunePlay(p, now) { p.list = p.list.filter(v => now - v[1] < KEEP).slice(-MAX_VISITS); return p.list.length ? p.list[0][1] + KEEP : 0; }
export const newPlay = now => ({ since: now, total: 0, visits: 0, list: [] });

// ---------- Hur stor andel som kommer tillbaka ----------
// Dagar räknas i svensk tid. Dag 0 är dagen då kontot skapades, dag 1 dagen efter, och så vidare.
const MEASURED = Date.UTC(2026, 11, 30, 23);   // speltiden mäts från kvällen den 30 december 2026. Konton från före den 31 räknas inte med, för deras första dagar är okända.
const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = t => Date.parse(dayFmt.format(t) + 'T00:00:00Z') / 864e5;
// players: [{ k, d0 }], days: [{ k, n }]. Bara spelare vars dag redan har gått räknas i nämnaren. Ger en rad per vecka (måndag till söndag), nyast först, och en för alla.
export function returnTable(players, days, today) {
  const by = new Map(); for (const d of days) { if (!by.has(d.k)) by.set(d.k, new Set()); by.get(d.k).add(d.n); }
  const row = w => ({ w, new: 0, d1: [0, 0], week: [0, 0], d7: [0, 0], d30: [0, 0] }), all = row(null), weeks = new Map();
  for (const p of players) { const w = Math.floor((p.d0 + 3) / 7) * 7 - 3, s = by.get(p.k) || new Set(), age = today - p.d0; if (!weeks.has(w)) weeks.set(w, row(w));
    for (const r of [all, weeks.get(w)]) { r.new++;
      for (const [key, n] of [['d1', 1], ['d7', 7], ['d30', 30]]) if (age > n) { r[key][1]++; if (s.has(n)) r[key][0]++; }
      if (age > 7) { r.week[1]++; if ([1, 2, 3, 4, 5, 6, 7].some(n => s.has(n))) r.week[0]++; } } }
  return { all, weeks: [...weeks.values()].sort((a, b) => b.w - a.w) };
}

// Listan över spelare, och utskicket av mejl.
export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.tries = new Map();
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS players (k TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL)');
    // Vilka dagar efter den första som en spelare har varit inne. Raderas efter 90 dagar, precis som besökstiderna.
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS days (k TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (k, n))');
  }
  // times: när spelaren har varit inne. Anropas när ett nytt besök börjar eller en ny dag har börjat.
  came(name, created, times) { const k = name.toLowerCase(), d0 = dayOf(created), today = dayOf(Date.now());
    if (this.swept !== today) { this.swept = today; this.ctx.storage.sql.exec('DELETE FROM days WHERE t < ?', Date.now() - KEEP); }
    for (const t of times) { const n = dayOf(t) - d0; if (n >= 1 && n <= 30) this.ctx.storage.sql.exec('INSERT OR IGNORE INTO days (k, n, t) VALUES (?, ?, ?)', k, n, t); } }
  async returns() { const now = Date.now(), sql = this.ctx.storage.sql; sql.exec('DELETE FROM days WHERE t < ?', now - KEEP);
    const players = sql.exec('SELECT k, created FROM players WHERE created >= ? AND created >= ?', MEASURED, now - KEEP).toArray().map(p => ({ k: p.k, d0: dayOf(p.created) }));
    return returnTable(players, sql.exec('SELECT k, n FROM days').toArray(), dayOf(now)); }
  // Spelare som var inne innan dagarna började räknas: deras sparade besök läses in en gång, några åt gången.
  async missing() { const at = (await this.ctx.storage.get('filled')) || ''; return at === true ? [] : this.ctx.storage.sql.exec('SELECT k, name FROM players WHERE k > ? ORDER BY k LIMIT 40', at).toArray(); }
  async filled(list, last) { for (const p of list) this.came(p.name, p.created, p.times); await this.ctx.storage.put('filled', last || true); }
  add(name, created) { this.ctx.storage.sql.exec('INSERT OR IGNORE INTO players (k, name, created) VALUES (?, ?, ?)', name.toLowerCase(), name, created); }
  count() { return this.ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM players').one().n; }
  async registered(name, created, origin) {
    this.add(name, created);
    const st = this.ctx.storage;
    if (!this.env.RESEND_API_KEY || (await st.get('mailOff'))) return;
    // Taket skyddar mot att någon skapar konton på löpande band. De som inte fick mejl syns ändå på sidan.
    const day = new Date(created).toISOString().slice(0, 10), m = (await st.get('mails')) || {}, n = m.day === day ? m.n : 0;
    if (n >= MAX_MAILS) return;
    await st.put('mails', { day, n: n + 1 });
    const link = origin + '/stats?u=' + encodeURIComponent(name), total = this.count();
    const lines = ['Användarnamn: ' + name, 'Skapade konto: ' + when(created), 'Spelare i listan: ' + total];
    await this.send('Ny spelare i Ponyria: ' + name, lines.join('\n') + '\n\nSe speltid: ' + link + '\n',
      '<p>' + lines.map(esc).join('<br>') + '</p><p><a href="' + esc(link) + '">Se hur länge ' + esc(name) + ' har spelat</a></p>');
  }
  async send(subject, text, html) {
    let err = '';
    try {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + this.env.RESEND_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ from: this.env.MAIL_FROM, to: [this.env.MAIL_TO], subject, text, html }) });
      if (!r.ok) err = 'Resend svarade ' + r.status + ': ' + (await r.text()).slice(0, 200);
    } catch (e) { err = 'Resend gick inte att nå.'; }
    if (err) console.error('Mejlet kom inte iväg:', err);
    await this.ctx.storage.put('mailState', { t: Date.now(), err });
  }
  async test() { if (this.env.RESEND_API_KEY) await this.send('Testmejl från Ponyria', 'Mejlen från Ponyria fungerar.', '<p>Mejlen från Ponyria fungerar.</p>'); }
  remove(name) { for (const t of ['players', 'days']) this.ctx.storage.sql.exec(`DELETE FROM ${t} WHERE k = ?`, name.toLowerCase()); }
  async setMail(on) { await this.ctx.storage.put('mailOff', !on); }
  async overview(page) {
    const st = this.ctx.storage;
    return { total: this.count(), off: !!(await st.get('mailOff')), key: !!this.env.RESEND_API_KEY, state: (await st.get('mailState')) || null,
      rows: st.sql.exec('SELECT name, created FROM players ORDER BY created DESC, k LIMIT ? OFFSET ?', PAGE, page * PAGE).toArray() };
  }
  // Högst åtta lösenordsförsök per tio minuter och nätadress. Adressen finns bara i minnet och sparas aldrig.
  mayTry(ip) {
    const now = Date.now(); for (const [k, v] of this.tries) if (now - v.t > 600e3) this.tries.delete(k);
    const v = this.tries.get(ip) || { t: now, n: 0 }; v.n++; this.tries.set(ip, v); return v.n <= 8;
  }
}

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const when = t => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'medium', timeStyle: 'short' }).format(t);
const long = ms => { const m = Math.round(ms / 60e3); return ms > 0 && m < 1 ? 'under 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };

const enc = t => new TextEncoder().encode(t);
async function mac(key, text) {
  const k = await crypto.subtle.importKey('raw', enc(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Jämför två signaturer lika långsamt oavsett var de skiljer sig.
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; };
async function loggedIn(req, key) {
  const c = (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(COOKIE + '=')), [exp, sig] = c ? c.slice(COOKIE.length + 1).split('.') : [];
  return /^\d+$/.test(exp || '') && !!sig && +exp > Date.now() && same(await mac(key, 'stats:' + exp), sig);
}

const HEAD = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const CSS = `body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f5f2ea;color:#25302a}main{max-width:760px;margin:0 auto;padding:24px 16px 60px}h1{font-size:26px;margin:8px 0 16px}h2{font-size:18px;margin:28px 0 8px}a{color:#2c6148}
.box{background:#fff;border-radius:12px;padding:14px 16px;margin:12px 0}.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}.nums div{background:#fff;border-radius:12px;padding:12px 14px}.nums b{display:block;font-size:20px}
.wrap{overflow-x:auto;background:#fff;border-radius:12px}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:9px 14px;border-bottom:1px solid #eee9dc;white-space:nowrap}th{font-size:13px;color:#5d6a62}
input,button{font:inherit;padding:10px 14px;border-radius:9px;border:1px solid #b9c2bb}button{background:#2c6148;color:#fff;border:0;cursor:pointer}.warn{background:#fff0d6}.note{color:#5d6a62;font-size:14px}`;
const page = (title, body, status = 200, extra = {}) => new Response(`<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style><main>${body}</main></html>`, { status, headers: { ...HEAD, ...extra } });
const go = (to, extra = {}) => new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store', ...extra } });
const loginPage = (u, msg = '', status = 200) => page('Ponyria: speltid', `<h1>Ponyria: speltid</h1><form class="box" method="post" action="/stats/login"><input type="hidden" name="u" value="${esc(u)}">${msg ? `<p>${esc(msg)}</p>` : ''}<p><label for="p">Lösenord</label></p><p><input id="p" type="password" name="p" autocomplete="current-password" required autofocus> <button>Logga in</button></p></form>`, status);

const player = async (env, name) => (await env.ACCOUNT.get(env.ACCOUNT.idFromName(name.toLowerCase())).playStats());

const pct = ([a, b]) => (b ? `${Math.round(a / b * 100)} % <small>(${a} av ${b})</small>` : '<small>för tidigt</small>');
const dayName = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(d * 864e5);
function returnsHtml(o) {
  const tr = (name, r) => `<tr><td>${name}</td><td>${r.new}</td><td>${pct(r.d1)}</td><td>${pct(r.week)}</td><td>${pct(r.d7)}</td><td>${pct(r.d30)}</td></tr>`;
  return `<h2>Kommer de tillbaka?</h2><div class="wrap"><table><tr><th>Började spela</th><th>Nya</th><th>Dagen efter</th><th>Någon gång inom 7 dagar</th><th>Just dag 7</th><th>Just dag 30</th></tr>${tr('<b>Alla</b>', o.all)}${o.weeks.map(r => tr(`${dayName(r.w)}–${dayName(r.w + 6)}`, r)).join('')}</table></div>
<p class="note">Räknar konton skapade från den 31 december 2026 och högst 90 dagar bakåt. En spelare räknas med först när dagen har passerat. Med få spelare svänger procenten mycket, så titta på antalen inom parentes.</p>`;
}

export async function statsPage(req, env, url) {
  const key = env.STATS_KEY || '';
  if (key.length < MIN_KEY) return page('Ponyria: speltid', `<h1>Ponyria: speltid</h1><p>Sidan är inte påslagen. Lägg in hemligheten STATS_KEY med minst ${MIN_KEY} tecken i Cloudflare.</p>`, 503);
  const stats = env.STATS.get(env.STATS.idFromName('stats')), path = url.pathname;
  if (path === '/stats/login' && req.method === 'POST') {
    const f = await req.formData().catch(() => new FormData()), u = NAME.test(f.get('u') || '') ? f.get('u') : '';
    if (!(await stats.mayTry(req.headers.get('cf-connecting-ip') || ''))) return loginPage(u, 'För många försök. Vänta tio minuter.', 429);
    if (!same(await mac(key, 'login'), await mac(String(f.get('p') || ''), 'login'))) return loginPage(u, 'Fel lösenord.', 401);
    const exp = Date.now() + LOGIN_DAYS * 864e5;
    return go('/stats' + (u ? '?u=' + encodeURIComponent(u) : ''), { 'set-cookie': `${COOKIE}=${exp}.${await mac(key, 'stats:' + exp)}; Path=/stats; Max-Age=${LOGIN_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` });
  }
  const want = url.searchParams.get('u') || '', u = NAME.test(want) ? want : '';
  if (!(await loggedIn(req, key))) return loginPage(u);
  if (path === '/stats/mail' && req.method === 'POST') { const f = await req.formData().catch(() => new FormData()); await stats.setMail(f.get('on') === '1'); return go('/stats'); }
  if (path === '/stats/test' && req.method === 'POST') { await stats.test(); return go('/stats'); }
  if (path === '/stats/delete' && req.method === 'POST') {
    const f = await req.formData().catch(() => new FormData()), n = String(f.get('u') || '');
    if (!NAME.test(n) || String(f.get('c') || '').trim().toLowerCase() !== n.toLowerCase()) return page('Inte raderat', `<h1>Inget raderades</h1><p>Namnet stämde inte. <a href="/stats${NAME.test(n) ? '?u=' + encodeURIComponent(n) : ''}">Tillbaka</a></p>`, 400);
    await env.ACCOUNT.get(env.ACCOUNT.idFromName(n.toLowerCase())).erase(); await stats.remove(n); return go('/stats');
  }
  if (path !== '/stats' || req.method !== 'GET') return page('Finns inte', '<h1>Sidan finns inte</h1><p><a href="/stats">Alla spelare</a></p>', 404);

  if (u) {
    const s = await player(env, u);
    if (!s) return page('Finns inte', `<p><a href="/stats">Alla spelare</a></p><h1>Ingen spelare heter ${esc(u)}</h1>`, 404);
    const p = s.play, last = p && p.list[p.list.length - 1];
    return page('Speltid: ' + s.name, `<p><a href="/stats">Alla spelare</a></p><h1>${esc(s.name)}</h1><div class="nums">
<div>Total speltid<b>${p ? long(p.total) : 'Inget än'}</b></div><div>Antal besök<b>${p ? p.visits : 0}</b></div><div>Senast inne<b>${last ? (Date.now() - last[1] < 60e3 ? 'Just nu' : when(last[1])) : 'Okänt'}</b></div>
<div>Ändrat stallet<b>${s.mine ? 'Ja' : 'Nej'}</b></div><div>Skapade konto<b>${when(s.created)}</b></div><div>Hästskor<b>${s.shoes}</b></div><div>Erfarenhet<b>${s.xp} XP</b></div></div>
${p && p.since - s.created > 60e3 ? `<p class="note">Speltiden räknas från ${when(p.since)}. Tid före det mättes inte.</p>` : ''}
<h2>Senaste besöken</h2>${p && p.list.length ? `<div class="wrap"><table><tr><th>Började</th><th>Längd</th><th>Slutade</th></tr>${[...p.list].reverse().map(v => `<tr><td>${when(v[0])}</td><td>${long(v[1] - v[0])}</td><td>${when(v[1])}</td></tr>`).join('')}</table></div>` : '<p>Inga besök än.</p>'}
<p class="note">Listan visar högst ${MAX_VISITS} besök. De raderas efter 90 dagar.</p>
<h2>Radera kontot</h2><form class="box" method="post" action="/stats/delete"><p>Raderar inloggningen, hästen och speltiden. Det går inte att ångra. Skriv användarnamnet för att bekräfta.</p><input type="hidden" name="u" value="${esc(s.name)}"><p><input name="c" aria-label="Användarnamn" autocomplete="off" required> <button>Radera kontot</button></p></form>`);
  }
  const n = Math.max(0, Math.min(1e5, Math.floor(+url.searchParams.get('p') || 0))), o = await stats.overview(n);
  const rows = await Promise.all(o.rows.map(async r => ({ ...r, s: await player(env, r.name).catch(() => null) })));
  for (let i = 0; i < 5; i++) { const old = await stats.missing(); if (!old.length) { await stats.filled([], ''); break; }
    const got = (await Promise.all(old.map(async r => { const s = await player(env, r.name).catch(() => null); return s && s.play ? { name: s.name, created: s.created, times: s.play.list.flat() } : null; }))).filter(Boolean);
    await stats.filled(got, old.length === 40 ? old[39].k : ''); }
  const back = returnsHtml(await stats.returns());
  const mail = !o.key ? 'Mejl skickas inte: hemligheten RESEND_API_KEY saknas i Cloudflare.' : o.off ? 'Mejl om nya spelare är avstängda.' : `Mejl om nya spelare skickas till ${esc(env.MAIL_TO)}.`;
  return page('Ponyria: spelare', `<h1>Spelare (${o.total})</h1><form class="box" method="post" action="/stats/mail"><p>${mail}</p>${o.state && o.state.err ? `<p class="box warn">Senaste mejlet kom inte iväg (${when(o.state.t)}). Kontrollera nyckeln, och att Resend-kontot är skapat med mottagarens adress. ${esc(o.state.err)}</p>` : ''}${o.key ? `<button name="on" value="${o.off ? 1 : 0}">${o.off ? 'Slå på mejlen' : 'Stäng av mejlen'}</button> <button formaction="/stats/test">Skicka testmejl</button>` : ''}${o.state && !o.state.err ? `<p class="note">Senaste mejlet skickades ${when(o.state.t)}.</p>` : ''}</form>
${n ? '' : back}<h2>Alla spelare</h2>
<div class="wrap"><table><tr><th>Namn</th><th>Speltid</th><th>Besök</th><th>Senast inne</th><th>Ändrat stallet</th><th>Skapade konto</th></tr>${rows.map(({ name, created, s }) => { const p = s && s.play, l = p && p.list[p.list.length - 1]; return `<tr><td><a href="/stats?u=${encodeURIComponent(name)}">${esc(name)}</a></td><td>${p ? long(p.total) : ''}</td><td>${p ? p.visits : 0}</td><td>${l ? when(l[1]) : ''}</td><td>${s ? (s.mine ? 'Ja' : 'Nej') : ''}</td><td>${when(created)}</td></tr>`; }).join('')}</table></div>
<p>${n > 0 ? `<a href="/stats?p=${n - 1}">Nyare</a> ` : ''}${(n + 1) * PAGE < o.total ? `<a href="/stats?p=${n + 1}">Äldre</a>` : ''}</p><p class="note">Konton som skapades innan sidan fanns dyker upp här nästa gång de spelar.</p>`);
}

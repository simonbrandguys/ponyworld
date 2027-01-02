// Ponyrias server.
//  - World:   en värld med högst 200 ryttare. Skickar lägen vidare (ofta för dem i närheten, glest för resten), rensar chatten och skickar den till alla, och avgör vem som hann plocka en hästsko.
//  - Account: ett konto per användarnamn, med lösenord och hästens sparade data.
//  - Stats:   listan över spelare och mejlen om nya konton, se stats.js.
//  - Lobby:   håller reda på vilken värld varje ryttare är i, så att stallkompisar kan hitta varandra, räknar hur många som är online och skickar chatten vidare mellan världarna.
import { DurableObject } from 'cloudflare:workers';
import { cleanChat } from './filter.js';   // kopia av js/filter.js, så att servern klarar sig själv
import { Stats, statsPage, touchPlay, prunePlay, newPlay, dayOf } from './stats.js';   // mejl om nya spelare och sidan med speltid
export { Stats };

const MAX_RIDERS = 200, MAX_BYTES = 2400, MAX_PER_SEC = 12, ROUND_MS = 900e3, PICK_WINDOW = 9500;
// Vem får veta vad: de NEAR_N närmaste ryttarna inom NEAR_R meter skickas i full takt med allt om häst och ryttare.
// Alla andra skickas som en kort rad (namn och plats) högst var FAR_MS millisekund. Annars växer trafiken med antalet i kvadrat.
const NEAR_N = 24, NEAR_R = 420, FAR_MS = 2500, FLUSH_MS = 130, SAY_MS = 1500;
const NAME = /^[A-Za-z0-9_åäöÅÄÖ]{3,16}$/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization, x-name', 'access-control-allow-methods': 'GET, POST, PUT, OPTIONS', 'access-control-max-age': '86400' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}

export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.riders = new Map();  // id -> senaste läget: { v, full, slim, x, z, hm }. v ökar bara när något har ändrats
    this.info = new WeakMap(); // per anslutning: takt, plockade skor, senast anmäld till lobbyn, och vad den redan har fått
    this.picks = new Map();   // omgång:sko -> när den först plockades
    this.timer = 0; this.late = 0;
  }
  conn(ws) {
    let r = this.info.get(ws);
    if (!r) { r = { t: Date.now(), n: 0, st: 0, picked: new Set(), lobby: 0, att: ws.deserializeAttachment(), sent: new Map() }; this.info.set(ws, r); }
    return r;
  }
  async fetch(req) {
    // Chatt från en annan värld. Kommer bara inifrån servern, via lobbyn: utifrån går det bara att nå /ws.
    if (new URL(req.url).pathname === '/say') { this.others(null, await req.text()); return new Response('ok'); }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Här ansluter spelet med WebSocket.', { status: 426 });
    const pair = new WebSocketPair(), server = pair[1], q = new URL(req.url).searchParams;
    // Den som just har nekats plats räknas inte, därför räknas bara anslutningar som har fått ett id.
    const count = this.ctx.getWebSockets().filter(w => this.conn(w).att).length;
    this.ctx.acceptWebSocket(server);
    if (count >= MAX_RIDERS) { server.send('{"t":"full"}'); server.close(4001, 'full'); return new Response(null, { status: 101, webSocket: pair[0] }); }
    // b=1: spelet förstår samlade meddelanden. Äldre flikar som fortfarande är öppna får ett meddelande per ryttare, som förut.
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), world: q.get('world') || '', b: q.get('b') === '1' ? 1 : 0 });
    this.schedule();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  others(ws, text) { for (const o of this.ctx.getWebSockets()) if (o !== ws) { try { o.send(text); } catch (e) { /* stängd */ } } }
  // Chatten når alla som är inne, hur långt bort de än är: först den egna världen, sedan de andra världarna och stallen via lobbyn.
  // Det som står i ryttarens första läge är redan sagt (spelet skickar om det när det ansluter igen), så det skickas inte vidare.
  say(ws, r, d, now) {
    const first = r.ct === undefined; if (d.ct === r.ct) return; r.ct = d.ct;
    const q = Number.isInteger(d.q) && d.q >= 0 && d.q < 8 ? d.q : -1, c = q < 0 ? d.c : '';
    if (first || typeof d.ct !== 'number' || (q < 0 && !c) || now - (r.said || 0) < SAY_MS) return;
    r.said = now; const text = JSON.stringify({ t: 'c', id: r.att.id, n: typeof d.n === 'string' ? d.n : '', q, c, ct: d.ct });
    this.others(ws, text);
    this.ctx.waitUntil(this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).fetch('https://lobby/say?r=' + encodeURIComponent(r.att.world), { method: 'POST', body: text }).catch(e => console.error('Chatten:', e && e.message)));
  }
  schedule() { if (!this.timer) this.timer = setTimeout(() => { this.timer = 0; this.flush(); }, FLUSH_MS); }
  // Skickar till var och en det som är nytt sedan sist, samlat i ett meddelande.
  flush() {
    const now = Date.now(); let wait = false;
    for (const ws of this.ctx.getWebSockets()) {
      const c = this.conn(ws); if (!c.att) continue;
      const me = this.riders.get(c.att.id), near = [], full = [], far = [];
      if (me) {
        for (const [id, o] of this.riders) { if (o === me || o.hm !== me.hm) continue;
          const s = c.sent.get(id), d = Math.hypot(o.x - me.x, o.z - me.z) * (s && s.near ? 0.85 : 1);   // den som redan är nära får vara kvar lite längre, så att det inte växlar fram och tillbaka
          if (d < NEAR_R) near.push([d, id]); }
        if (near.length > NEAR_N) { near.sort((a, b) => a[0] - b[0]); near.length = NEAR_N; }
      }
      const close = new Set(near.map(n => n[1]));
      for (const [id, o] of this.riders) { if (o === me) continue;
        const s = c.sent.get(id), isNear = close.has(id);
        if (s && s.v === o.v && s.near === isNear) continue;
        if (!isNear && s && !s.near && now - s.t < FAR_MS) { wait = true; continue; }
        c.sent.set(id, { v: o.v, near: isNear, t: now });
        (isNear ? full : far).push([id, o]);
      }
      if (!full.length && !far.length) continue;
      try {
        if (c.att.b) ws.send(`{"t":"b","p":[${full.map(([id, o]) => `["${id}",${o.full}]`).join()}],"f":[${far.map(([id, o]) => `["${id}",${o.slim}]`).join()}]}`);
        else for (const [id, o] of full.concat(far)) ws.send(`{"t":"p","id":"${id}","d":${o.full}}`);
      } catch (e) { /* stängd */ }
    }
    // Något väntar på sin glesa takt. Rör sig någon kommer nästa omgång av sig själv, annars behövs en till.
    if (wait && !this.late) this.late = setTimeout(() => { this.late = 0; this.schedule(); }, 1000);
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_BYTES) return;
    const now = Date.now(), r = this.conn(ws);
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    if (++r.n > MAX_PER_SEC) return;
    const att = r.att; if (!att) return;
    let d; try { d = JSON.parse(msg); } catch (e) { return; }
    if (!d || typeof d !== 'object' || typeof d.x !== 'number' || typeof d.z !== 'number') return;
    if (typeof d.n === 'string') d.n = d.n.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16);
    d.c = typeof d.c === 'string' ? cleanChat(d.c) : '';
    this.say(ws, r, d, now);
    // Hästskor: den första som plockar en sko öppnar ett fönster på några sekunder där andra också hinner ta den.
    // Samma ryttare kan inte ta samma sko två gånger, och inte fler skor än vad som finns i en omgång.
    if (typeof d.st === 'number' && d.st !== r.st) {
      const round = Math.floor(now / ROUND_MS), key = d.sr + ':' + d.sh, first = this.picks.get(key);
      const ok = Number.isInteger(d.sh) && d.sh >= 0 && d.sh < 100 && Number.isInteger(d.sr) && Math.abs(d.sr - round) <= 1 && !r.picked.has(key) && r.picked.size < 90 && (!first || now - first < PICK_WINDOW);
      if (ok) { if (!first) this.picks.set(key, now); r.picked.add(key); r.st = d.st; if (this.picks.size > 600) for (const [k, t] of this.picks) if (now - t > 2 * ROUND_MS) this.picks.delete(k); }
      else { try { ws.send(`{"t":"nopick","id":${Number.isInteger(d.sh) ? d.sh : -1}}`); } catch (e) { /* stängd */ } d.st = r.st; }
    }
    // Berätta för lobbyn var ryttaren är, högst var tjugonde sekund. Svaret är hur många som är online i alla världar, och skickas till ryttaren.
    // Den som är i ett stall räknas med, men utan värld, så att ingen kan se att den är där. Vilka världar som är igång (r) används bara för att skicka chatten vidare.
    if (d.n && now - r.lobby > 20000) { r.lobby = now; this.ctx.waitUntil(this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).fetch('https://lobby/seen?n=' + encodeURIComponent(d.n) + '&w=' + encodeURIComponent(att.world.startsWith('h-') ? '' : att.world) + '&r=' + encodeURIComponent(att.world)).then(async a => { const n = +(await a.text()); if (n > 0) ws.send(`{"t":"n","n":${n}}`); }).catch(() => {})); }
    const full = JSON.stringify(d), old = this.riders.get(att.id);
    if (old && old.full === full) return;
    const at = v => (typeof v === 'number' && isFinite(v) ? v : 0), foot = !d.m && typeof d.fx === 'number' && typeof d.fz === 'number';
    this.riders.set(att.id, { v: old ? old.v + 1 : 1, full, slim: JSON.stringify({ x: d.x, y: d.y, z: d.z, fx: d.fx, fz: d.fz, yaw: d.yaw, m: d.m, n: d.n, lv: d.lv, hm: d.hm }), x: at(foot ? d.fx : d.x), z: at(foot ? d.fz : d.z), hm: typeof d.hm === 'string' ? d.hm : '' });
    this.schedule();
  }
  leave(ws) { const att = this.conn(ws).att; if (!att || !this.riders.delete(att.id)) return; for (const o of this.ctx.getWebSockets()) this.conn(o).sent.delete(att.id); this.others(ws, `{"t":"l","id":"${att.id}"}`); }
  webSocketClose(ws) { this.leave(ws); }
  webSocketError(ws) { this.leave(ws); }
}

export class Lobby extends DurableObject {
  // Lobbyn somnar efter några sekunder utan besök och glömmer då allt i minnet. Listan sparas därför, men högst var tredje sekund.
  constructor(ctx, env) { super(ctx, env); this.seen = new Map(); this.worlds = new Map(); this.saving = 0; ctx.blockConcurrencyWhile(async () => { this.seen = (await ctx.storage.get('seen')) || this.seen; this.worlds = (await ctx.storage.get('worlds')) || this.worlds; }); }
  keep() { if (!this.saving) this.saving = setTimeout(() => { this.saving = 0; this.ctx.storage.put({ seen: this.seen, worlds: this.worlds }).catch(e => console.error('Lobbyn:', e && e.message)); }, 3000); }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now();
    if (url.pathname === '/say') {
      const from = url.searchParams.get('r') || '', text = await req.text();
      await Promise.all([...this.worlds].filter(([w, t]) => w !== from && now - t < 50000).map(([w]) => this.env.WORLD.get(this.env.WORLD.idFromName(w)).fetch('https://world/say', { method: 'POST', body: text }).catch(e => console.error('Chatten:', e && e.message))));
      return new Response('ok');
    }
    if (url.pathname === '/seen') { const r = url.searchParams.get('r') || ''; if (r) this.worlds.set(r, now); for (const [k, t] of this.worlds) if (now - t > 50000) this.worlds.delete(k);
      const n = (url.searchParams.get('n') || '').toLowerCase(), w = (url.searchParams.get('w') || '').replace(/[^a-z0-9-]/g, '').slice(0, 12); if (n) this.seen.set(n, { w, t: now }); for (const [k, v] of this.seen) if (now - v.t > 50000) this.seen.delete(k); this.keep(); return new Response(String(this.seen.size)); }
    const out = {};
    for (const raw of (url.searchParams.get('names') || '').split(',').slice(0, 60)) { const v = this.seen.get(raw.toLowerCase()); if (v && v.w && now - v.t < 50000) out[raw] = v.w; }
    return json(out);
  }
}

// Engångsgåvor av hästskor till testkonton. Delas ut en gång per konto och gåva.
// Har spelaren gjort något med sitt eget stall: byggt, målat, inrett, köpt staket eller skaffat hund?
const ownStable = s => [s.home, ...Object.values(s.homes || {})].some(h => h && ((Array.isArray(h.own) && h.own.length > 0) || !!h.dog || h.fence > 0)) || (((s.homeId || 'main') === 'main' ? s.home : (s.homes || {}).main) || {}).slots > 1;
const INV = { xp: 250, shoes: 25, day: 5, max: 50 };
const GIFTS = { sippidippi: { id: 'test1', n: 100000 } };
export class Account extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.tries = { t: 0, n: 0 }; }
  // Gåvan märks i själva sparningen. En sparning som saknar märket får den, så att en äldre kopia i en öppen flik inte kan skriva över den.
  gift(acc, save) { const g = acc && GIFTS[acc.name.toLowerCase()]; if (!g || !save) return null;
    const got = Array.isArray(save.gifts) ? save.gifts.filter(x => typeof x === 'string').slice(0, 20) : []; if (got.includes(g.id)) return null;
    save.shoes = (Number.isFinite(save.shoes) ? save.shoes : 0) + g.n; save.gifts = [...got, g.id]; return g; }
  // Inbjudningar: den som bjöd in får 250 XP och 25 hästskor för varje vän som går med, och vännen får lika mycket.
  // Märks i sparningen på samma sätt som gåvan, så att varje vän bara räknas en gång.
  async invites(st, save) { if (!save) return { fresh: [], by: '' };
    const list = ((await st.get('inv')) || []).map(x => x.n), by = (await st.get('invBy')) || '', got = Array.isArray(save.inv) ? save.inv.filter(x => typeof x === 'string').slice(0, 60) : [];
    const fresh = list.filter(n => !got.includes(n)), mine = by && save.invBy !== by ? by : '', k = fresh.length + (mine ? 1 : 0); if (!k) return { fresh: [], by: '' };
    save.shoes = (Number.isFinite(save.shoes) ? save.shoes : 0) + INV.shoes * k; save.rxp = (Number.isFinite(save.rxp) ? save.rxp : 0) + INV.xp * k; save.inv = [...got, ...fresh]; if (mine) save.invBy = mine;
    return { fresh, by: mine }; }
  // Speltiden räknas från sparningarna. Får aldrig stoppa en sparning, så fel fångas här.
  async played(acc, now) {
    try {
      const st = this.ctx.storage, p = (await st.get('play')) || newPlay(now), fresh = touchPlay(p, now), day = dayOf(now), came = fresh || p.day !== day; p.day = day; await st.put('play', p);
      if (came) this.ctx.waitUntil(this.env.STATS.get(this.env.STATS.idFromName('stats')).came(acc.name, acc.created, [now]).catch(e => console.error('Statistik:', e && e.message)));
      if (fresh && !(await st.getAlarm())) await st.setAlarm(prunePlay(p, now));
      if (fresh && !p.idx) this.ctx.waitUntil((async () => { await this.env.STATS.get(this.env.STATS.idFromName('stats')).add(acc.name, acc.created); const q = await st.get('play'); if (q) { q.idx = 1; await st.put('play', q); } })().catch(e => console.error('Statistik:', e && e.message)));
    } catch (e) { console.error('Statistik:', e && e.message); }
  }
  // Raderar besökstider som är äldre än 90 dagar, även för den som har slutat spela.
  async alarm() { const st = this.ctx.storage, p = await st.get('play'); if (!p) return; const next = prunePlay(p, Date.now()); await st.put('play', p); if (next) await st.setAlarm(next); }
  async erase() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  // Anropas bara av sidan /stats, inifrån servern.
  async playStats() { const st = this.ctx.storage, acc = await st.get('acc'); if (!acc) return null; const s = (await st.get('save')) || {}, num = v => (Number.isFinite(v) ? Math.floor(v) : 0);
    return { name: acc.name, created: acc.created, play: (await st.get('play')) || null, shoes: num(s.shoes), xp: num(s.rxp), mine: ownStable(s) }; }
  async auth(req, acc) { const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); return !!acc && !!tok && acc.toks.includes(await sha(tok)); }
  async fetch(req) {
    const op = new URL(req.url).pathname.split('/').pop(), st = this.ctx.storage, acc = await st.get('acc'), now = Date.now();
    if (op === 'register' || op === 'login') {
      if (now - this.tries.t > 60000) this.tries = { t: now, n: 0 };
      if (++this.tries.n > 8) return json({ error: 'För många försök. Vänta en minut.' }, 429);
      const b = await req.json().catch(() => ({})), name = String(b.name || ''), pass = String(b.pass || ''), inv = String(b.inv || '');
      if (!NAME.test(name) || pass.length < 6 || pass.length > 64) return json({ error: 'Användarnamnet ska vara 3–16 tecken: bokstäver, siffror eller _.' }, 400);
      if (op === 'register') {
        if (acc) return json({ error: 'Namnet är upptaget. Prova ett annat.' }, 409);
        const salt = rnd(16), token = rnd(32);
        await st.put('acc', { name, salt, hash: await hashPass(pass, salt), toks: [await sha(token)], created: now });
        if (NAME.test(inv) && inv.toLowerCase() !== name.toLowerCase()) { try { const r = await this.env.ACCOUNT.get(this.env.ACCOUNT.idFromName(inv.toLowerCase())).fetch(new Request('https://acc/invited', { method: 'POST', body: JSON.stringify({ name }) })), j = await r.json(); if (j.ok) await st.put('invBy', j.name); } catch (e) { /* inbjudan gick inte att bokföra */ } }
        await this.played({ name, created: now }, now);
        this.ctx.waitUntil(this.env.STATS.get(this.env.STATS.idFromName('stats')).registered(name, now, new URL(req.url).origin).catch(e => console.error('Mejl om ny spelare:', e && e.message)));
        return json({ token, save: null });
      }
      if (!acc || (await hashPass(pass, acc.salt)) !== acc.hash) return json({ error: 'Fel användarnamn eller lösenord.' }, 401);
      const token = rnd(32); acc.toks = [...acc.toks.slice(-4), await sha(token)]; await st.put('acc', acc); await this.played(acc, now);
      const sv = (await st.get('save')) || null, g0 = this.gift(acc, sv), i0 = await this.invites(st, sv); if (g0 || i0.fresh.length || i0.by) await st.put('save', sv);
      return json({ token, save: sv });
    }
    // Anropas bara inifrån servern, när någon har skapat ett konto via den här spelarens länk.
    if (op === 'invited') { if (!acc) return json({ ok: false }); const b = await req.json().catch(() => ({})), n = String(b.name || ''), list = (await st.get('inv')) || [];
      if (!NAME.test(n) || list.some(x => x.n.toLowerCase() === n.toLowerCase()) || list.length >= INV.max || list.filter(x => now - x.t < 864e5).length >= INV.day) return json({ ok: false });
      list.push({ n, t: now }); await st.put('inv', list); return json({ ok: true, name: acc.name }); }
    if (op === 'check') return json({ ok: await this.auth(req, acc) });
    // Får den här besökaren komma in i stallet? Svarar i så fall med det som syns där.
    if (op === 'access') {
      if (!acc) return json({ ok: false });
      const v = (new URL(req.url).searchParams.get('v') || '').toLowerCase(), own = v === acc.name.toLowerCase(), save = (await st.get('save')) || (own ? {} : null); if (!save) return json({ ok: false });
      const open = save.home && save.home.open;
      const friend = Array.isArray(save.friends) && save.friends.some(f => typeof f === 'string' && f.toLowerCase() === v);
      if (!own && !(open === 2 || (open === 1 && friend))) return json({ ok: false });
      return json({ ok: true, view: { name: acc.name, home: save.home, herd: save.herd, look: save.look, horseName: save.horseName, best: save.best, moons: save.moons, places: save.places, found: save.found, bestStreak: save.bestStreak, boxes: save.boxes } });
    }
    if (op === 'save') {
      if (!(await this.auth(req, acc))) return json({ error: 'Logga in igen.' }, 401);
      if (req.method === 'GET') { await this.played(acc, now); const sv = (await st.get('save')) || null, g0 = this.gift(acc, sv), i0 = await this.invites(st, sv); if (g0 || i0.fresh.length || i0.by) await st.put('save', sv); return json({ save: sv }); }
      const text = await req.text(); if (text.length > 90000) return json({ error: 'För stor sparning.' }, 413);
      let b; try { b = JSON.parse(text); } catch (e) { return json({ error: 'Trasig sparning.' }, 400); }
      const save = b && b.save; if (!save || typeof save !== 'object') return json({ error: 'Trasig sparning.' }, 400);
      save.username = acc.name;
      // Rimlighetskoll: hästskorna kan inte öka fortare än vad som går att tjäna i spelet.
      const prev = await st.get('save'), meta = (await st.get('meta')) || { t: now };
      // Fuskkoden /motherload (för testning) höjer taket med det den delar ut.
      const extra = b.code === 'motherload' ? Math.max(0, Math.min(200000, Math.floor(+b.bonus || 0))) : 0;
      if (prev && Number.isFinite(prev.shoes) && Number.isFinite(save.shoes)) { const max = prev.shoes + 70 + ((now - meta.t) / 60000) * 14 + extra; if (save.shoes > max) save.shoes = Math.floor(max); }
      else if (!prev && save.shoes > 150 + extra) save.shoes = 150 + extra;
      const g = this.gift(acc, save), iv = await this.invites(st, save);
      await st.put('save', save); await st.put('meta', { t: now }); await this.played(acc, now);
      return json({ ok: true, shoes: save.shoes, gift: g ? g.n : 0, giftId: g ? g.id : '', inv: iv.fresh, invBy: iv.by });
    }
    return json({ error: 'Okänd väg.' }, 404);
  }
}

// Ett stall är en egen värld som heter h-<ägarens namn>. Besökaren måste vara inloggad, och ägaren måste ha öppnat för den.
async function homeAccess(env, owner, name, token) {
  if (!NAME.test(name) || !NAME.test(owner) || !token) return null;
  const me = env.ACCOUNT.get(env.ACCOUNT.idFromName(name.toLowerCase()));
  const ok = await (await me.fetch('https://a/check', { headers: { authorization: 'Bearer ' + token } })).json().catch(() => ({}));
  if (!ok.ok) return null;
  const r = await (await env.ACCOUNT.get(env.ACCOUNT.idFromName(owner.toLowerCase())).fetch('https://a/access?v=' + encodeURIComponent(name))).json().catch(() => ({}));
  return r.ok ? r.view : null;
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/ws') {
      const raw = url.searchParams.get('world') || 'sv-1';
      if (raw.startsWith('h-')) {
        const owner = raw.slice(2), view = /^[a-z0-9_åäö]{3,16}$/.test(owner) ? await homeAccess(env, owner, url.searchParams.get('n') || '', url.searchParams.get('t') || '') : null;
        if (!view) { if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'Stallet är stängt.' }, 403); const pair = new WebSocketPair(); pair[1].accept(); pair[1].send('{"t":"closed"}'); pair[1].close(4003, 'closed'); return new Response(null, { status: 101, webSocket: pair[0] }); }
        const u = new URL(req.url); u.search = '?world=' + encodeURIComponent(raw);
        return env.WORLD.get(env.WORLD.idFromName(raw)).fetch(new Request(u, req));
      }
      const world = raw.replace(/[^a-z0-9-]/g, '').slice(0, 12).replace(/^h-/, '') || 'sv-1';
      const u = new URL(req.url); u.searchParams.set('world', world);
      return env.WORLD.get(env.WORLD.idFromName(world)).fetch(new Request(u, req));
    }
    if (url.pathname === '/api/home') {
      let name = ''; try { name = decodeURIComponent(req.headers.get('x-name') || ''); } catch (e) { name = ''; }
      const view = await homeAccess(env, url.searchParams.get('owner') || '', name, (req.headers.get('authorization') || '').replace(/^Bearer /, ''));
      return view ? json({ view }) : json({ error: 'Det stallet är stängt för besök, eller så finns det inte.' }, 403);
    }
    if (url.pathname === '/stats' || url.pathname.startsWith('/stats/')) return statsPage(req, env, url);
    if (url.pathname === '/api/where') return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(new Request('https://lobby/where' + url.search));
    if (url.pathname === '/api/register' || url.pathname === '/api/login' || url.pathname === '/api/save') {
      let name = '';
      if (url.pathname === '/api/save') { try { name = decodeURIComponent(req.headers.get('x-name') || ''); } catch (e) { name = ''; } }
      else { try { name = String((await req.clone().json()).name || ''); } catch (e) { name = ''; } }
      if (!NAME.test(name)) return json({ error: 'Användarnamnet ska vara 3–16 tecken: bokstäver, siffror eller _.' }, 400);
      return env.ACCOUNT.get(env.ACCOUNT.idFromName(name.toLowerCase())).fetch(req);
    }
    return new Response('Ponyrias server är igång.', { headers: { 'content-type': 'text/plain; charset=utf-8', ...CORS } });
  },
};

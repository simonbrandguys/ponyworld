// Samridning: visar andra ryttare som har spelet öppet just nu.
// Allt som kommer från andra spelare behandlas som opålitligt och städas innan det används.
import { clamp } from './util.js?v=1798893305';
import { normalizeSave } from './data.js?v=1798893305';
import { cleanChat } from './filter.js?v=1798893305';
import { SERVER } from './config.js?v=1798893305';
import { makeTrack } from './glide.js?v=1798893305';

const num = (v, a, b, d = 0) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);
function clean(p) {
  if (!p || typeof p !== 'object' || typeof p.x !== 'number' || typeof p.z !== 'number') return null;
  return { x: num(p.x, -4000, 4000), z: num(p.z, -4000, 4000), y: typeof p.y === 'number' && isFinite(p.y) ? clamp(p.y, -50, 400) : undefined, yaw: num(p.yaw, -1e4, 1e4), sp: num(p.sp, 0, 14), m: p.m ? 1 : 0,
    fx: num(p.fx, -4000, 4000), fz: num(p.fz, -4000, 4000), fyaw: num(p.fyaw, -1e4, 1e4), wt: num(p.wt, 0, 1e15),
    n: typeof p.n === 'string' ? p.n.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16) : '',
    fj: num(p.fj, -1, 1, -1), ts: num(p.ts, 0, 1e15),   // när läget skickades, enligt den andra spelarens klocka
    jt: num(p.jt, -1, 1, -1), jp: num(p.jp, 0, 4), ja: p.ja ? 1 : 0, jd: num(p.jd, 0, 2), cn: typeof p.cn === 'string' ? p.cn.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16) : '', ck: Number.isInteger(p.ck) ? clamp(p.ck, 0, 2) : 0, cs: num(p.cs, 0, 1e15),
    dr: num(p.dr, 0, 1), tk: Number.isInteger(p.tk) ? p.tk & 63 : 55, lv: Number.isInteger(p.lv) ? clamp(p.lv, 1, 999) : 0,
    hn: typeof p.hn === 'string' ? cleanChat(p.hn.replace(/[^A-Za-z0-9åäöÅÄÖéü \-]/g, '')).slice(0, 16) : '',   // hästens namn, tvättat som chatten
    em: Number.isInteger(p.em) ? clamp(p.em, -1, 99) : Number.isInteger(p.e) ? clamp(p.e, 0, 7) : 0, et: num(p.et, 0, 1e15), q: Number.isInteger(p.q) ? clamp(p.q, -1, 7) : -1, c: p.q >= 0 ? '' : cleanChat(typeof p.c === 'string' ? p.c : ''), ct: num(p.ct, 0, 1e15),
    bx: num(p.bx, 0, 1e15), bt: Number.isInteger(p.bt) ? clamp(p.bt, 0, 4) : 0, bl: typeof p.bl === 'string' ? p.bl.replace(/[^A-Za-z0-9åäöÅÄÖéü :\-]/g, '').slice(0, 30) : '', bc: typeof p.bc === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.bc) ? p.bc : '',
    hm: typeof p.hm === 'string' ? p.hm.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16).toLowerCase() : '',
    hv: Number.isInteger(p.hv) ? clamp(p.hv, 0, 4294967295) : 0,   // hur ryttarens eget stall ser ut just nu, se homeSig
    sh: Number.isInteger(p.sh) ? clamp(p.sh, 0, 99) : 0, sr: num(p.sr, 0, 1e9), st: num(p.st, 0, 1e15),
    look: normalizeSave({ look: p.l && typeof p.l === 'object' ? p.l : {} }).look };
}
// Spelets egen server: en WebSocket per ryttare till en värld med högst 200 ryttare. Är världen full provas nästa.
// Tappas anslutningen försöker spelet igen med längre och längre mellanrum.
function wsRoom(base, opts = {}) {
  // Alla hamnar i samma följd av världar, oavsett vilket språk de spelar på. Annars möts inte den som har
  // svenska med den som har engelska. Namnet är ändå kvar som 'lang' i koden nedan.
  const lang = 'v';
  let ws = null, cb = null, evt = null, last = null, n = 1, wait = 1000, known = new Set(), world = opts.world || '', total = 0;
  // Ett eget stall är en egen värld. Dit släpper servern bara in den som har rätt, så namn och inloggning skickas med.
  const auth = () => { const a = world.startsWith('h-') && opts.auth ? opts.auth() : null; return a ? '&n=' + encodeURIComponent(a.name) + '&t=' + encodeURIComponent(a.token) : ''; };
  const open = () => {
    try { ws = new WebSocket(base.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws?world=' + encodeURIComponent(world || lang + '-' + n) + '&b=1' + auth()); } catch (e) { return; }
    ws.onopen = () => { wait = 1000; if (last) ws.send(JSON.stringify(last)); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'full') { if (world) world = ''; else n = n < 50 ? n + 1 : 1; return; }   // var det kompisens värld som var full provas värld 1 först
      if (m.t === 'n') { total = Number.isInteger(m.n) ? clamp(m.n, 0, 1e6) : 0; return; }   // hur många som är online i alla världar
      if (m.t === 'closed') { world = ''; if (evt) evt(m); return; }
      // Samlat meddelande: p är de närmaste med allt om häst och ryttare, f är de längre bort med bara namn och plats.
      if (m.t === 'b') { if (!cb) return; const peers = []; for (const [k, far] of [['p', false], ['f', true]]) for (const [id, d] of Array.isArray(m[k]) ? m[k] : []) { known.add(id); peers.push({ peer: id, kind: 'viewer', isMe: false, presence: d, far }); } cb({ left: [], peers }); return; }
      if (m.t !== 'p' && m.t !== 'l') { if (evt) evt(m); return; }
      if (!cb) return;
      if (m.t === 'p') { known.add(m.id); cb({ left: [], peers: [{ peer: m.id, kind: 'viewer', isMe: false, presence: m.d }] }); }
      else if (m.t === 'l') { known.delete(m.id); cb({ left: [{ peer: m.id }], peers: [] }); } };
    ws.onclose = () => { total = 0; if (cb && known.size) cb({ left: [...known].map(id => ({ peer: id })), peers: [] }); known = new Set(); setTimeout(open, wait); wait = Math.min(wait * 2, 15000); };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* redan stängd */ } };
  };
  open();
  const api = base.replace(/\/$/, '');
  return { onPeers(fn) { cb = fn; }, presence(o) { last = o; if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); return Promise.resolve(); },
    onEvent(fn) { evt = fn; }, online: () => (ws && ws.readyState === 1 ? Math.max(1, total) : 0), world: () => world || lang + '-' + n,
    // Var är mina stallkompisar? Svaret är { namn: värld } för dem som är inne just nu.
    async where(names) { try { const r = await fetch(api + '/api/where?names=' + encodeURIComponent(names.join(','))); return r.ok ? await r.json() : {}; } catch (e) { return {}; } },
    // Byter värld direkt. Webbläsaren kan vänta flera sekunder på att servern bekräftar att den gamla anslutningen är stängd,
    // och under tiden syns ingen, så den gamla släpps och den nya öppnas genast.
    join(w) { world = w; const old = ws; if (!old || old.readyState > 1) return;   // redan stängd: den nya öppnas av sig själv om en stund
      old.onopen = old.onmessage = old.onclose = old.onerror = null; try { old.close(); } catch (e) { /* redan stängd */ } known = new Set(); wait = 1000; open(); } };
}
// Utanför Claude och utan egen server: för test kopplas webbläsarna då direkt till varandra med biblioteket Trystero,
// som hittar de andra via öppna reläer. Det räcker för att några testare ska se varandra, men är ingen lösning
// för lansering: de som är inne kan se varandras nätverksadresser, och det håller inte för många spelare.
async function p2pRoom() {
  try {
    const { joinRoom } = await import('https://cdn.jsdelivr.net/npm/trystero@0.21.6/+esm');
    const room = joinRoom({ appId: 'ponyworld-test-v1' }, 'varld-1'), [sendP, getP] = room.makeAction('p');
    let cb = null, last = null;
    room.onPeerJoin(id => { if (last) sendP(last, id); });
    room.onPeerLeave(id => { if (cb) cb({ left: [{ peer: id }], peers: [] }); });
    getP((data, id) => { if (cb) cb({ left: [], peers: [{ peer: id, kind: 'viewer', isMe: false, presence: data }] }); });
    return { onPeers(fn) { cb = fn; }, presence(o) { last = o; try { sendP(o); } catch (e) { /* ingen ansluten än */ } return Promise.resolve(); } };
  } catch (e) { console.warn('Det gick inte att koppla ihop spelarna.', e && e.message); return null; }
}
export async function createNet(opts = {}) {
  let room = null, kind = 'claude';
  try { room = typeof window !== 'undefined' && window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { room = null; }
  if (!room && SERVER) {
    // Finns en stallkompis inne redan hamnar man i samma värld som den.
    let world = '';
    try { const fr = (opts.friends || []).slice(0, 30); if (fr.length) { const r = await fetch(SERVER.replace(/\/$/, '') + '/api/where?names=' + encodeURIComponent(fr.join(','))); if (r.ok) { const w = Object.values(await r.json())[0]; if (typeof w === 'string') world = w; } } } catch (e) { /* ingen kompis inne */ }
    room = wsRoom(SERVER, { world, auth: opts.auth }); kind = 'server';
  }
  if (!room) { room = await p2pRoom(); kind = 'p2p'; }
  if (!room) return null;
  const peers = new Map();
  // Chatten: servern skickar det som sägs till alla som är inne. Utan egen server, eller med en äldre, läses det ur lägena i stället.
  // base: det senaste som stod i ryttarens läge. heard: det senaste som har visats, så att samma sak inte visas två gånger.
  const base = new Map(), heard = new Map(); let sayCb = null, evtCb = null;
  const hear = (id, n, q, c, ct) => { if (!ct || heard.get(id) === ct) return; heard.set(id, ct); if (heard.size > 500) heard.delete(heard.keys().next().value); if (sayCb) sayCb({ id, n, q, c }); };
  let last = 0, lastJson = '', lastTs = 0, dead = false;
  try {
    room.onPeers(ch => {
      for (const p of ch.left) { peers.delete(p.peer); base.delete(p.peer); }
      for (const p of ch.peers) {
        if (p.isMe || p.kind !== 'viewer') continue;
        const d = clean(p.presence);
        if (d) { d.far = !!p.far; const old = peers.get(p.peer); d.track = (old && old.hm === d.hm && old.track) || makeTrack(); if (!d.far) d.track.push(d, performance.now()); peers.set(p.peer, d); if (!d.far) { const was = base.get(p.peer); base.set(p.peer, d.ct); if (was !== undefined && was !== d.ct) hear(p.peer, d.n, d.q, d.c, d.ct); } } else peers.delete(p.peer);
      }
    }, () => { dead = true; peers.clear(); });
  } catch (e) { return null; }
  if (room.onEvent) room.onEvent(m => {
    if (m.t !== 'c') { if (evtCb) evtCb(m); return; }
    const d = clean({ x: 0, z: 0, n: m.n, q: m.q, c: m.c, ct: m.ct }); if (typeof m.id === 'string') hear(m.id, d.n, d.q, d.c, d.ct);
  });
  return { peers, kind,
    // Hur många som är online, med en själv. 0 betyder att man inte är uppkopplad. Servern räknar alla världar,
    // men svarar glest, så den som syns här räknas alltid med.
    online() { const n = dead ? 0 : room.online ? room.online() : 1; return n && Math.max(n, peers.size + 1); },
    send(obj) {
      const now = Date.now();
      if (dead || now - last < (peers.size > 60 ? 250 : 160)) return;   // i en välfylld värld skickas läget lite glesare, så att servern hinner med
      const j = JSON.stringify(obj);
      if (j === lastJson && now - last < 2000) return;   // samma läge skickas om varannan sekund, så att nyanlända ser den som står still
      if (j !== lastJson) lastTs = now;   // samma läge behåller sin tid, så att servern ser att inget är nytt
      last = now; lastJson = j;
      room.presence({ ...obj, ts: lastTs }).catch(() => {});
    },
    onEvent(fn) { evtCb = fn; }, onSay(fn) { sayCb = fn; }, where: names => (room.where ? room.where(names) : Promise.resolve({})), join(w) { if (room.join) { peers.clear(); base.clear(); room.join(w); } }, world: () => (room.world ? room.world() : '') };
}

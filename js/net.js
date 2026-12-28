// Samridning: visar andra ryttare som har spelet öppet just nu.
// Allt som kommer från andra spelare behandlas som opålitligt och städas innan det används.
import { clamp } from './util.js';
import { normalizeSave } from './data.js';
import { cleanChat } from './social.js';

const num = (v, a, b, d = 0) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d);
function clean(p) {
  if (!p || typeof p !== 'object' || typeof p.x !== 'number' || typeof p.z !== 'number') return null;
  return { x: num(p.x, -1000, 1000), z: num(p.z, -1000, 1000), yaw: num(p.yaw, -1e4, 1e4), sp: num(p.sp, 0, 14), m: p.m ? 1 : 0,
    fx: num(p.fx, -1000, 1000), fz: num(p.fz, -1000, 1000), fyaw: num(p.fyaw, -1e4, 1e4), wt: num(p.wt, 0, 1e15),
    n: typeof p.n === 'string' ? p.n.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16) : '',
    e: Number.isInteger(p.e) ? clamp(p.e, 0, 7) : 0, et: num(p.et, 0, 1e15), q: Number.isInteger(p.q) ? clamp(p.q, -1, 7) : -1, c: p.q >= 0 ? '' : cleanChat(typeof p.c === 'string' ? p.c : ''), ct: num(p.ct, 0, 1e15),
    sh: Number.isInteger(p.sh) ? clamp(p.sh, 0, 99) : 0, sr: num(p.sr, 0, 1e9), st: num(p.st, 0, 1e15),
    look: normalizeSave({ look: p.l && typeof p.l === 'object' ? p.l : {} }).look };
}
// Utanför Claude finns ingen server. För test kopplas webbläsarna då direkt till varandra med biblioteket Trystero,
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
export async function createNet() {
  let room = null;
  try { room = typeof window !== 'undefined' && window.claude && window.claude.use ? await window.claude.use('room') : null; } catch (e) { room = null; }
  if (!room) room = await p2pRoom();
  if (!room) return null;
  const peers = new Map();
  let last = 0, lastJson = '', dead = false;
  try {
    room.onPeers(ch => {
      for (const p of ch.left) peers.delete(p.peer);
      for (const p of ch.peers) {
        if (p.isMe || p.kind !== 'viewer') continue;
        const d = clean(p.presence);
        if (d) peers.set(p.peer, d); else peers.delete(p.peer);
      }
    }, () => { dead = true; peers.clear(); });
  } catch (e) { return null; }
  return { peers,
    send(obj) {
      const now = Date.now();
      if (dead || now - last < 160) return;
      const j = JSON.stringify(obj);
      if (j === lastJson) return;
      last = now; lastJson = j;
      room.presence(obj).catch(() => {});
    } };
}

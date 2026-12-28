// Ponyworlds server. En ryttare ansluter med WebSocket till en värld, till exempel /ws?world=sv-1.
// Servern skickar varje ryttares läge vidare till de andra i samma värld, rensar chatten och håller
// världarna lagom stora. Inget sparas: när alla har gått är världen tom.
import { DurableObject } from 'cloudflare:workers';
import { cleanChat } from './filter.js';   // kopia av js/filter.js, så att servern klarar sig själv

const MAX_RIDERS = 40, MAX_BYTES = 2000, MAX_PER_SEC = 12;

export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.last = new Map();   // senaste läget per ryttare, för den som just kommit in
    this.rate = new WeakMap();
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Här ansluter spelet med WebSocket.', { status: 426 });
    const pair = new WebSocketPair(), server = pair[1];
    this.ctx.acceptWebSocket(server);
    if (this.ctx.getWebSockets().length > MAX_RIDERS) { server.send('{"t":"full"}'); server.close(4001, 'full'); return new Response(null, { status: 101, webSocket: pair[0] }); }
    const id = crypto.randomUUID().slice(0, 8);
    server.serializeAttachment({ id });
    for (const [pid, d] of this.last) server.send(`{"t":"p","id":"${pid}","d":${d}}`);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  others(ws, text) { for (const o of this.ctx.getWebSockets()) if (o !== ws) { try { o.send(text); } catch (e) { /* stängd */ } } }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_BYTES) return;
    const now = Date.now(), r = this.rate.get(ws) || { t: now, n: 0 };
    if (now - r.t > 1000) { r.t = now; r.n = 0; }
    if (++r.n > MAX_PER_SEC) { this.rate.set(ws, r); return; }
    this.rate.set(ws, r);
    const att = ws.deserializeAttachment(); if (!att) return;
    let d; try { d = JSON.parse(msg); } catch (e) { return; }
    if (!d || typeof d !== 'object' || typeof d.x !== 'number' || typeof d.z !== 'number') return;
    if (typeof d.n === 'string') d.n = d.n.replace(/[^A-Za-z0-9_åäöÅÄÖ]/g, '').slice(0, 16);
    if (typeof d.c === 'string') d.c = cleanChat(d.c); else d.c = '';
    const out = JSON.stringify(d);
    this.last.set(att.id, out);
    this.others(ws, `{"t":"p","id":"${att.id}","d":${out}}`);
  }
  leave(ws) {
    const att = ws.deserializeAttachment(); if (!att) return;
    this.last.delete(att.id);
    this.others(ws, `{"t":"l","id":"${att.id}"}`);
  }
  webSocketClose(ws) { this.leave(ws); }
  webSocketError(ws) { this.leave(ws); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ws') {
      const world = (url.searchParams.get('world') || 'sv-1').replace(/[^a-z0-9-]/g, '').slice(0, 12) || 'sv-1';
      return env.WORLD.get(env.WORLD.idFromName(world)).fetch(req);
    }
    return new Response('Ponyworlds server är igång.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  },
};

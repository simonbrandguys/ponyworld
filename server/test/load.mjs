// Belastningstest med låtsasspelare. Kör bara mot en lokal server: npx wrangler dev, sedan node test/load.mjs [antal] [samlade 0/1] [ms mellan meddelanden] [spridning i meter] [sekunder]
const [N = 200, B = 1, MS = 250, SPREAD = 1500, SECS = 15] = process.argv.slice(2).map(Number), URL0 = process.env.URL0 || 'ws://127.0.0.1:8787';
if (!/^ws:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL0)) throw new Error('Bara mot en lokal server.');
const look = { coat: 'fux', mane: 'svart', blaze: 'stjarn', saddle: '#7a4a2a', rug: 'inget', wraps: 'inga', hat: '#222222', jacket: '#2244aa', pants: '#eeeeee', hair: 'brun', skin: '#e8b890', boots: '#222222' };
let msgs = 0, bytes = 0, full = 0, upd = 0, lat = [], on = false; const cs = [];
for (let i = 0; i < N; i++) {
  const c = { x: (Math.random() - .5) * SPREAD, z: (Math.random() - .5) * SPREAD, a: Math.random() * 6.3, seen: new Set() }; cs.push(c);
  c.ws = new WebSocket(`${URL0}/ws?world=last-1${B ? '&b=1' : ''}`);
  c.ws.onerror = () => {}; c.ws.onclose = () => { c.closed = true; };
  c.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'full') { full++; return; }
    const got = m.t === 'b' ? [...m.p, ...m.f] : m.t === 'p' ? [[m.id, m.d]] : [];
    for (const [id] of got) c.seen.add(id);
    if (m.t === 'l') c.seen.delete(m.id);
    if (!on) return; msgs++; bytes += e.data.length; upd += got.length;
    const near = m.t === 'b' ? m.p : got; for (const [, d] of near) if (d.ct) lat.push(Date.now() - d.ct); };
  c.send = () => { if (c.ws.readyState !== 1) return; c.a += (Math.random() - .5) * .3; c.x += Math.sin(c.a) * 8 * MS / 1000; c.z += Math.cos(c.a) * 8 * MS / 1000; const r = v => Math.round(v * 100) / 100;
    c.ws.send(JSON.stringify({ x: r(c.x), y: 3.21, z: r(c.z), yaw: r(c.a), sp: 8, m: 1, fx: r(c.x), fz: r(c.z), fyaw: 1.2, wt: 0, jt: -1, fj: -1, jp: 0, jd: 0, cn: '', ck: 0, cs: 0, n: 'test' + i, hn: 'Stjarna', lv: 5, l: look, e: 0, et: 0, q: -1, c: '', ct: Date.now(), sh: 0, sr: 0, st: 0, bx: 0, hm: '' })); };
  setTimeout(() => { c.iv = setInterval(c.send, MS); }, 3000 + Math.random() * MS);
}
await new Promise(r => setTimeout(r, 7000)); on = true; const t0 = Date.now();
await new Promise(r => setTimeout(r, SECS * 1000)); on = false; const s = (Date.now() - t0) / 1000;
lat.sort((a, b) => a - b); const open = cs.filter(c => !c.closed).length, p = k => lat[Math.floor(lat.length * k)];
console.log(JSON.stringify({ spelare: N, inne: open, nekade: full, meddelandenPerSpelareOchSek: +(msgs / s / open).toFixed(1), lagenPerSpelareOchSek: +(upd / s / open).toFixed(1), kBPerSpelareOchSek: +(bytes / 1024 / s / open).toFixed(1), fordrojningMs: { median: p(.5), p95: p(.95), max: lat.at(-1) }, serAlla: cs.filter(c => !c.closed && c.seen.size >= open - 1).length }));
process.exit(0);

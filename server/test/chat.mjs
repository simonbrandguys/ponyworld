// Provar att chatten når alla som är inne, nära, långt bort och i en annan värld. Kör mot en lokal server: npx wrangler dev, sedan node test/chat.mjs
const URL0 = process.env.URL0 || 'ws://127.0.0.1:8787';
if (!/^ws:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URL0)) throw new Error('Bara mot en lokal server.');
const wait = ms => new Promise(r => setTimeout(r, ms));
// Ett riktigt stall, för stallen är egna världar som kräver inloggning.
const H = URL0.replace('ws', 'http'), owner = 'chat' + Date.now().toString(36), acc = await (await fetch(H + '/api/register', { method: 'POST', body: JSON.stringify({ name: owner, pass: 'hemligt1' }) })).json();
const join = async (n, world, x, ct = 0, c = '') => {
  const p = { n, got: [], closed: false, d: { x, z: 0, m: 1, n, q: -1, c, ct, hm: '' } };
  p.ws = new WebSocket(`${URL0}/ws?world=${world}`); p.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'c') p.got.push(m); if (m.t === 'closed') p.closed = true; };
  await new Promise((r, j) => { p.ws.onopen = r; p.ws.onerror = j; });
  p.put = (o = {}) => { Object.assign(p.d, o); p.ws.send(JSON.stringify(p.d)); }; p.put(); return p; };
const a = await join('anna', 'chatt-1&b=1', 0), near = await join('nora', 'chatt-1&b=1', 20), far = await join('frida', 'chatt-1&b=1', 1800), old = await join('olle', 'chatt-1', 1500), other = await join('vera', 'chatt-2&b=1', 0), home = await join(owner, `h-${owner}&n=${owner}&t=${acc.token}`, 0), all = [near, far, old, other, home];
const late = await join('lisa', 'chatt-1&b=1', 0, 77, 'gammalt');   // ansluter igen med något som redan är sagt
await wait(500); let bad = 0;
const check = (name, ok, x = '') => { if (!ok) bad++; console.log(ok ? 'OK ' : 'FEL', name, x); };
check('stallet släppte in ägaren', !home.closed);
check('gammalt meddelande skickas inte om', all.every(p => !p.got.length));
a.put({ c: 'hej alla', ct: 1001 }); await wait(500);
for (const p of all) check('når ' + p.n, p.got.length === 1 && p.got[0].c === 'hej alla' && p.got[0].n === 'anna', JSON.stringify(p.got));
check('inget eko till den som skrev', !a.got.length);
a.put({ x: 3 }); a.put({ x: 4, c: 'för snabbt', ct: 1002 }); await wait(300);
check('samma sak skickas en gång, och inte för tätt', all.every(p => p.got.length === 1));
await wait(1500); a.put({ c: 'ring 0701234567 fuck', ct: 1003 }); await wait(300);
check('ordfiltret gäller', all.every(p => p.got.length === 2 && !/070|fuck/.test(p.got[1].c)), far.got[1]?.c);
await wait(1500); home.put({ q: 1, ct: 5 }); await wait(500);
check('hälsning från stallet når världarna', [a, near, far, old, other].every(p => p.got.at(-1)?.q === 1 && p.got.at(-1).n === owner));
process.exit(bad ? 1 : 0);

// Provar räkningen av hur många som kommer tillbaka, utan server: node test/returns.mjs
import fs from 'fs';
const src = fs.readFileSync(new URL('../src/stats.js', import.meta.url), 'utf8').replace(/^import .*cloudflare:workers.*$/m, 'class DurableObject {}');
const { dayOf, returnTable } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
let bad = 0; const check = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log(ok ? 'OK ' : 'FEL', n, ok ? '' : JSON.stringify(a) + ' skulle vara ' + JSON.stringify(b)); };
check('dygnet byts vid svensk midnatt', dayOf(Date.UTC(2027, 0, 1, 23, 30)) - dayOf(Date.UTC(2027, 0, 1, 22, 30)), 1);
check('också på sommaren', dayOf(Date.UTC(2027, 6, 1, 22, 30)) - dayOf(Date.UTC(2027, 6, 1, 21, 30)), 1);
const D = dayOf(Date.UTC(2027, 0, 4, 12)), P = [{ k: 'a', d0: D }, { k: 'b', d0: D + 1 }, { k: 'c', d0: D + 7 }, { k: 'd', d0: D + 8 }], V = [{ k: 'a', n: 1 }, { k: 'a', n: 7 }, { k: 'b', n: 3 }, { k: 'c', n: 1 }];
const t = returnTable(P, V, D + 9);
check('veckor från måndag, nyast först', t.weeks.map(w => [w.w - D, w.new]), [[7, 2], [0, 2]]);
check('dagen efter: d är för ny för att räknas', t.all.d1, [2, 3]);
check('inom sju dagar', t.all.week, [2, 2]);
check('just dag 7', t.all.d7, [1, 2]);
check('dag 30 är för tidigt', t.all.d30, [0, 0]);
process.exit(bad ? 1 : 0);

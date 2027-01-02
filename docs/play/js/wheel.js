import { icon as svgIcon } from './icons.js?v=1798894129';
// Åtgärdshjulet: en enda rund knapp i hörnet. Håll in och dra mot ett val, eller tryck för att fälla ut valen och tryck sedan på ett.
// Det ersätter högen av textknappar för att klappa, borsta, mata och allt annat man kan göra just där man står.
const ICON = { pat: 'pat', gpat: 'pat', hpat: 'pat', npat: 'pat', nfeed: 'carrot', hfeed: 'carrot', brush: 'brush', groom: 'g_skrapa', scratch: 'klia', saddle: 'saddle', rug: 'rug', girth: 'saddle', wipe: 'g_svamp', gbrush: 'brush', feed: 'carrot', gfeed: 'carrot', wfeed: 'carrot', carrots: 'basket', hoof: 'hoof', talk2: 'talk', talk: 'say', drink: 'drink', graze: 'graze',
  door: 'door', home: 'home', shop: 'shop', station: 'star', call: 'call', wride: 'wild', hswap: 'swap', abort: 'x' };
const SHORT = { pat: 'Klappa', gpat: 'Klappa', hpat: 'Klappa', npat: 'Klappa', nfeed: 'Mata', hfeed: 'Mata', brush: 'Borsta', groom: 'Rykta', rug: 'Täcke', scratch: 'Klia', girth: 'Gjord', wipe: 'Torka av', gbrush: 'Borsta', feed: 'Mata', gfeed: 'Mata', wfeed: 'Morot', carrots: 'Morötter', hoof: 'Hovar', talk2: 'Prata', talk: 'Prata', drink: 'Drick', graze: 'Ät gräs',
  door: 'Dörr', home: 'Stall', shop: 'Köp', station: 'Använd', call: 'Ropa', wride: 'Rid', hswap: 'Byt häst', abort: 'Avbryt' };
export function buildWheel(host, onPick, tr = s => s) {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const main = el('button', 'wmain'), mi = el('span', 'wi'), ml = el('span', 'wl'), dot = el('i', 'wdot'), ring = el('div', 'wring'), tip = el('div', 'wtip');
  main.append(mi, ml, dot); host.replaceChildren(ring, tip, main);
  const st = { list: [], sig: '', open: false, drag: null, hi: -1, opts: [] };
  const icon = a => svgIcon(a.id === 'toggle' ? 'dismount' : ICON[a.id] || 'point');
  const short = a => (a.id === 'toggle' ? a.label : a.id === 'feed' ? a.label : a.id === 'saddle' ? tr(a.label) : a.id === 'wride' && /Hoppa av/.test(a.label) ? 'Hoppa av' : SHORT[a.id] ? tr(SHORT[a.id]) : a.label.split(' ').slice(0, 2).join(' '));
  function setHi(i) { if (i === st.hi) return; st.hi = i; st.opts.forEach((o, k) => o.classList.toggle('hi', k === i)); tip.textContent = i >= 0 ? st.list[i].label : ''; tip.classList.toggle('on', i >= 0); }
  function setOpen(v) { st.open = v; host.classList.toggle('open', v); document.body.classList.toggle('wheel-open', v); if (!v) setHi(-1); }
  function pick(i) { const a = st.list[i]; if (a) onPick(a.id); }
  function layout() {
    // Närmast knappen ligger de tre viktigaste valen, resten i en yttre båge. Bågen går från rakt upp till rakt åt vänster.
    const n = st.list.length, n1 = Math.min(n, 3), n2 = n - n1; ring.replaceChildren(); st.opts = [];
    st.list.forEach((a, i) => { const inner = i < n1, k = inner ? i : i - n1, cnt = inner ? n1 : n2, r = inner ? 116 : 196, a0 = inner ? 96 : 93, a1 = inner ? 174 : 177;
      const ang = ((cnt === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * k) / (cnt - 1)) * Math.PI) / 180;
      const o = el('button', 'wopt' + (a.dim ? ' dim' : '') + (a.need ? ' need' : '')); o.style.setProperty('--dx', (Math.cos(ang) * r / 10).toFixed(2) + 'rem'); o.style.setProperty('--dy', (-Math.sin(ang) * r / 10).toFixed(2) + 'rem'); o.style.transitionDelay = (i * 18) + 'ms';
      { const wi = el('span', 'wi'); wi.append(icon(a)); o.append(wi, el('span', 'wl', short(a))); } if (a.key) o.append(el('kbd', '', a.key)); o.setAttribute('aria-label', a.label);
      o.addEventListener('click', e => { e.stopPropagation(); pick(i); setOpen(false); }); ring.append(o); st.opts.push(o); });
    const p = st.list.find(a => a.need) || st.list[0]; mi.replaceChildren(...(p ? [icon(p)] : [])); ml.textContent = n === 1 ? short(st.list[0]) : n ? tr('Mer') : ''; dot.style.display = st.list.some(a => a.need) ? 'block' : 'none';
    host.style.display = n ? 'block' : 'none'; main.setAttribute('aria-label', n === 1 ? st.list[0].label : tr('Välj vad du vill göra'));
  }
  main.addEventListener('pointerdown', e => { if (!st.list.length) return; e.preventDefault(); try { main.setPointerCapture(e.pointerId); } catch (x) { /* syntetiskt tryck */ } st.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, was: st.open }; if (st.list.length > 1) setOpen(true); });
  main.addEventListener('pointermove', e => { const d = st.drag; if (!d || d.id !== e.pointerId) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 16) d.moved = true; if (!d.moved) return;
    let best = -1, bd = 5.8 * parseFloat(getComputedStyle(document.documentElement).fontSize); st.opts.forEach((o, i) => { const r = o.getBoundingClientRect(), dd = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)); if (dd < bd) { bd = dd; best = i; } }); setHi(best); });
  const up = e => { const d = st.drag; if (!d || d.id !== e.pointerId) return; st.drag = null;
    if (st.list.length === 1) { pick(0); setOpen(false); } else if (d.moved) { if (st.hi >= 0) pick(st.hi); setOpen(false); } else setOpen(!d.was); };
  main.addEventListener('pointerup', up); main.addEventListener('pointercancel', e => { if (st.drag && st.drag.id === e.pointerId) { st.drag = null; setOpen(false); } });
  main.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerdown', e => { if (st.open && !host.contains(e.target)) setOpen(false); });
  main.append(el('kbd', '', 'Q'));
  return { tap() { if (!st.list.length) return; if (st.list.length === 1) pick(0); else setOpen(!st.open); },
    set(list) { const sig = list.map(a => a.id + a.label + (a.dim ? 1 : 0) + (a.need ? 1 : 0) + a.key).join('|'); if (sig === st.sig) return; st.sig = sig; st.list = list.slice(0, 8); layout(); if (st.open && list.length < 2) setOpen(false); },
    close() { setOpen(false); }, redo() { st.sig = ''; }, get open() { return st.open; }, pickIndex(i) { pick(i); setOpen(false); } };
}

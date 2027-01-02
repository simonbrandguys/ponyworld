// Tillsammans: väljaren för emotes, färdiga hälsningar och fri chatt med ordfilter.
// Allt skickas som en del av ryttarens närvaro, så inget sparas någonstans.
import { icon } from './icons.js?v=1798900177';
import * as THREE from 'three';
import { EMOTES, EMOTE_CATS } from './emotes.js?v=1798900177';

export const QUICK = ['Hej!', 'Ska vi rida ihop?', 'Ska vi hoppa?', 'Följ mig!', 'Snyggt hopp!', 'Fin häst!', 'Tack!', 'Hej då!'];

export { cleanChat } from './filter.js?v=1798900177';
import { cleanChat } from './filter.js?v=1798900177';

// ---------- Pratbubbla över huvudet ----------
export function makeBubble() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false, transparent: true })); sp.visible = false; sp.renderOrder = 20;
  let left = 0;
  return { sprite: sp,
    show(text, secs = 5) {
      const c = cv.getContext('2d'); c.clearRect(0, 0, 512, 128);
      c.font = '700 34px "Albert Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let s = text; while (c.measureText(s).width > 470 && s.length > 4) s = s.slice(0, -2);
      if (s !== text) s += '…';
      const w = Math.min(500, c.measureText(s).width + 44), x = 256 - w / 2;
      c.fillStyle = 'rgba(13,24,18,.78)'; c.beginPath(); c.roundRect(x, 30, w, 68, 30); c.fill();
      c.fillStyle = '#fff'; c.fillText(s, 256, 66);
      tex.needsUpdate = true; sp.visible = true; left = secs; sp.scale.set(4.4, 1.1, 1);
    },
    update(dt) { if (left > 0) { left -= dt; if (left <= 0) sp.visible = false; } } };
}

// ---------- Knappen och panelen ----------
export function initSocialUI(root, { onEmote, onTry, onBuy, owns, purse, shoe, canDo, onQuick, onChat, onName, tr }) {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const btn = el('button', 'rb'); btn.append(icon('talk')); btn.id = 'btnChat'; btn.setAttribute('aria-label', 'Prata och emotes');
  const panel = el('div', 'pop hide'); panel.id = 'social';
  const log = el('div'); log.id = 'chatlog';
  // Historiken: det som alla har sagt sedan man kom in. Den sparas inte någonstans och försvinner när man lämnar spelet.
  const hist = [], histBox = el('div', 'hist scroll'); let extra = null, me = ''; histBox.setAttribute('aria-label', tr('Chatthistorik'));
  const histRow = h => { const r = el('div', 'hl' + (me && h.name === me ? ' me' : '')), b = el('b', '', h.name + ' '); b.addEventListener('click', () => { if (onName(h.name)) close(); }); r.append(el('i', '', h.at), b, el('span', '', h.text)); return r; };
  const fill = box => { box.replaceChildren(...(hist.length ? hist.map(histRow) : [el('div', 'hl none', tr('Ingen har sagt något än.'))])); box.scrollTop = box.scrollHeight; }, showHist = () => fill(histBox);
  const grow = (box, h) => { const at = box.scrollHeight - box.scrollTop - box.clientHeight < 30; if (hist.length === 1) box.replaceChildren(); box.append(histRow(h)); if (at) box.scrollTop = box.scrollHeight; };
  // Tangenter som redan hålls nere när chatten öppnas (till exempel W när man rider) ska inte hamna i textfältet.
  const down = new Set(); let stuck = new Set(), field = null;
  addEventListener('keydown', e => down.add(e.key), true); addEventListener('keyup', e => { down.delete(e.key); stuck.delete(e.key); }, true); addEventListener('blur', () => { down.clear(); stuck.clear(); });
  const fresh = () => { stuck = new Set(down); if (field) field.value = ''; showHist(); };
  // Flikar: fyra sorters emotes, och chatten. Den flik man hade senast är öppen nästa gång.
  let tab = 'fin'; const tabs = el('div', 'stabs'), page = el('div'), cards = []; let chatPage = [];
  const pick = t => { tab = t; for (const b of tabs.children) b.classList.toggle('on', b.dataset.t === t); if (t === 'chatt') { page.className = ''; page.replaceChildren(...chatPage); showHist(); } else { list(); page.scrollTop = 0; } dim(); };
  // De man har ligger överst. Under dem visas resten, med priset eller att de finns att hitta.
  const list = () => { const c = cards.filter(q => q.e.cat === tab), mine = c.filter(q => owns(q.e)), rest = c.filter(q => !owns(q.e)); for (const q of c) { const lock = !owns(q.e); q.b.classList.toggle('lock', lock); q.p.replaceChildren(...(!lock ? [] : q.e.cost ? [shoe(), String(q.e.cost)] : [tr('Hittas')])); }
    page.className = 'ems scroll'; page.replaceChildren(...mine.map(q => q.b), ...(rest.length ? [el('div', 'emh', tr('Har du inte än')), ...rest.map(q => q.b)] : [])); };
  // En man inte har: prova den, och köp den eller läs var den finns.
  const offer = ({ e, src }) => {
    const i = new Image(); i.alt = ''; i.src = src; const t = el('div', 'emt'), r = el('div', 'srow emk'), back = el('button', 'sm alt', tr('Tillbaka')), prova = el('button', 'sm alt', tr('Prova')), miss = e.cost - purse();
    t.append(el('b', '', tr(e.name)), el('span', '', e.cost ? (miss > 0 ? `${miss} ${tr('kvar att samla')}` : tr('När du provar är det bara du som ser den.')) : `${tr('Hittas ute i världen.')} ${tr(e.tip)}`));
    back.addEventListener('click', () => pick(tab)); prova.addEventListener('click', () => { if (onTry(e.id) !== false) close(); }); r.append(back, prova);
    if (e.cost) { const k = el('button', 'sm', tr('Köp') + ' '); k.append(shoe(), String(e.cost)); k.disabled = miss > 0; k.addEventListener('click', () => { if (onBuy(e.id, k)) pick(tab); }); r.append(k); }
    const top = el('div', 'emo'); top.append(i, t); page.className = ''; page.replaceChildren(top, r);
  };
  const dim = () => { for (const c of cards) c.b.classList.toggle('dim', owns(c.e) && !canDo(c.e)); };   // det som inte går just nu är nedtonat, men går att trycka på för att få veta varför
  const build = (chatOn) => {
    tabs.replaceChildren(...[...EMOTE_CATS, ['chatt', 'Chatt']].map(([t, name]) => { const b = el('button', '', tr(name)); b.dataset.t = t; b.addEventListener('click', () => pick(t)); return b; }));
    cards.length = 0; for (const e of EMOTES) { const b = el('button', 'em'), i = new Image(); i.decoding = 'async'; i.draggable = false; i.alt = ''; i.src = `assets/ting/emote_${e.id}.webp`; const p = el('em'), c = { e, b, p, src: i.src }; b.append(i, el('span', '', tr(e.name)), p); b.addEventListener('click', () => { if (!owns(e)) offer(c); else if (onEmote(e.id) !== false) close(); }); cards.push(c); }
    const qk = el('div', 'srow wrap'); QUICK.forEach((q, i) => { const b = el('button', 'qk', tr(q)); b.addEventListener('click', () => { onQuick(i); close(); }); qk.append(b); });
    chatPage = [histBox, qk]; field = null;
    if (chatOn) {
      const f = el('form', 'srow'), inp = el('input'), go = el('button', 'sm', tr('Skicka'));
      inp.maxLength = 80; inp.placeholder = tr('Skriv något snällt'); inp.setAttribute('aria-label', tr('Meddelande')); inp.autocomplete = 'off';
      f.addEventListener('submit', e => { e.preventDefault(); const v = inp.value.trim(); if (v) onChat(v); inp.value = ''; close(); });
      inp.addEventListener('keydown', e => { if (stuck.has(e.key) && e.key.length === 1) e.preventDefault(); }); field = inp;
      f.append(inp, go); chatPage.push(f);
    }
    panel.replaceChildren(tabs, page); pick(tab);
  };
  // Samma historik visas under Vänner i menyn.
  const show = (box, name) => { extra = box; me = name; fill(box); requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; }); };
  const close = () => panel.classList.add('hide');
  btn.addEventListener('click', () => { panel.classList.toggle('hide'); if (!panel.classList.contains('hide')) { fresh(); pick(tab); } });
  // Öppnar direkt på chatten ('chatt') eller på den senaste fliken med emotes ('emotes'). Är den redan framme stängs den.
  let lastEm = 'fin'; const openAt = what => { const shut = panel.classList.contains('hide'), chat = tab === 'chatt'; if (!chat) lastEm = tab; if (!shut && what === 'emotes' && !chat) { close(); return; } panel.classList.remove('hide'); fresh(); pick(what === 'chatt' ? 'chatt' : chat ? lastEm : tab); };
  root.append(btn, panel, log);
  const lines = [];
  return { build, close, btn, show, openAt,
    line(name, text) {
      const r = el('div', 'cl'); r.append(el('b', '', name + ' '), el('span', '', text)); log.append(r); lines.push({ r, t: 9 });
      { const t = new Date(), h = { name, text, at: String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') }; hist.push(h); if (hist.length > 120) hist.shift(); if (!panel.classList.contains('hide')) grow(histBox, h); if (extra && extra.isConnected) grow(extra, h); }
      while (lines.length > 4) lines.shift().r.remove();
    },
    update(dt) { for (let i = lines.length - 1; i >= 0; i--) { lines[i].t -= dt; if (lines[i].t <= 0) { lines[i].r.remove(); lines.splice(i, 1); } } } };
}

// Tillsammans: emotes, färdiga hälsningar och fri chatt med ordfilter.
// Allt skickas som en del av ryttarens närvaro, så inget sparas någonstans.
import { icon } from './icons.js?v=1798806116';
import * as THREE from 'three';

export const EMOTES = [['hej', '👋', 'Vinka'], ['jubel', '🙌', 'Jubla'], ['dans', '💃', 'Dansa'], ['klapp', '👏', 'Klappa'],
  ['tumme', '👍', 'Tummen upp'], ['hjarta', '❤️', 'Hjärta'], ['stegra', '🐴', 'Stegra'], ['snurra', '🌀', 'Snurra']];
const EM = { hej: 'wave', jubel: 'cheer', dans: 'dance', klapp: 'clap', tumme: 'thumb', hjarta: 'heart', stegra: 'horse', snurra: 'spin' };   // knapparnas ikoner
export const QUICK = ['Hej!', 'Ska vi rida ihop?', 'Ska vi hoppa?', 'Följ mig!', 'Snyggt hopp!', 'Fin häst!', 'Tack!', 'Hej då!'];

export { cleanChat } from './filter.js?v=1798806116';
import { cleanChat } from './filter.js?v=1798806116';

// ---------- Pratbubbla över huvudet ----------
export function makeBubble() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false, transparent: true })); sp.visible = false; sp.renderOrder = 20;
  let left = 0;
  return { sprite: sp,
    show(text, big, secs = 5) {
      const c = cv.getContext('2d'); c.clearRect(0, 0, 512, 128);
      c.font = big ? '84px sans-serif' : '700 34px "Albert Sans", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let s = text; if (!big) while (c.measureText(s).width > 470 && s.length > 4) s = s.slice(0, -2);
      if (s !== text) s += '…';
      const w = big ? 120 : Math.min(500, c.measureText(s).width + 44), x = 256 - w / 2;
      c.fillStyle = 'rgba(13,24,18,.78)'; c.beginPath(); c.roundRect(x, big ? 4 : 30, w, big ? 120 : 68, 30); c.fill();
      c.fillStyle = '#fff'; c.fillText(s, 256, 66);
      tex.needsUpdate = true; sp.visible = true; left = secs; sp.scale.set(big ? 2.2 : 4.4, big ? 0.55 : 1.1, 1);
    },
    update(dt) { if (left > 0) { left -= dt; if (left <= 0) sp.visible = false; } } };
}

// ---------- Knappen och panelen ----------
export function initSocialUI(root, { onEmote, onQuick, onChat, onName, tr }) {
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
  const build = (chatOn) => {
    const em = el('div', 'srow'); for (const [id, , name] of EMOTES) { const b = el('button', 'em'); b.append(icon(EM[id])); b.title = tr(name); b.setAttribute('aria-label', tr(name)); b.addEventListener('click', () => { onEmote(id); close(); }); em.append(b); }
    const qk = el('div', 'srow wrap'); QUICK.forEach((q, i) => { const b = el('button', 'qk', tr(q)); b.addEventListener('click', () => { onQuick(i); close(); }); qk.append(b); });
    panel.replaceChildren(histBox, em, qk); field = null;
    if (chatOn) {
      const f = el('form', 'srow'), inp = el('input'), go = el('button', 'sm', tr('Skicka'));
      inp.maxLength = 80; inp.placeholder = tr('Skriv något snällt'); inp.setAttribute('aria-label', tr('Meddelande')); inp.autocomplete = 'off';
      f.addEventListener('submit', e => { e.preventDefault(); const v = inp.value.trim(); if (v) onChat(v); inp.value = ''; close(); });
      inp.addEventListener('keydown', e => { if (stuck.has(e.key) && e.key.length === 1) e.preventDefault(); }); field = inp;
      f.append(inp, go); panel.append(f);
    }
  };
  // Samma historik visas under Vänner i menyn.
  const show = (box, name) => { extra = box; me = name; fill(box); requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; }); };
  const close = () => panel.classList.add('hide');
  btn.addEventListener('click', () => { panel.classList.toggle('hide'); if (!panel.classList.contains('hide')) fresh(); });
  root.append(btn, panel, log);
  const lines = [];
  return { build, close, btn, show,
    line(name, text) {
      const r = el('div', 'cl'); r.append(el('b', '', name + ' '), el('span', '', text)); log.append(r); lines.push({ r, t: 9 });
      { const t = new Date(), h = { name, text, at: String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') }; hist.push(h); if (hist.length > 120) hist.shift(); if (!panel.classList.contains('hide')) grow(histBox, h); if (extra && extra.isConnected) grow(extra, h); }
      while (lines.length > 4) lines.shift().r.remove();
    },
    update(dt) { for (let i = lines.length - 1; i >= 0; i--) { lines[i].t -= dt; if (lines[i].t <= 0) { lines[i].r.remove(); lines.splice(i, 1); } } } };
}

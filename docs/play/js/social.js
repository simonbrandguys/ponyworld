// Tillsammans: emotes, färdiga hälsningar och fri chatt med ordfilter.
// Allt skickas som en del av ryttarens närvaro, så inget sparas någonstans.
import * as THREE from 'three';

export const EMOTES = [['hej', '👋', 'Vinka'], ['jubel', '🙌', 'Jubla'], ['dans', '💃', 'Dansa'], ['klapp', '👏', 'Klappa'],
  ['tumme', '👍', 'Tummen upp'], ['hjarta', '❤️', 'Hjärta'], ['stegra', '🐴', 'Stegra'], ['snurra', '🌀', 'Snurra']];
export const QUICK = ['Hej!', 'Ska vi rida ihop?', 'Ska vi hoppa?', 'Följ mig!', 'Snyggt hopp!', 'Fin häst!', 'Tack!', 'Hej då!'];

// ---------- Ordfilter ----------
// Fula ord, sexuella ord, hat och uppmaningar att skada sig byts mot hjärtan. Siffror, länkar och namn på
// andra appar tas bort, så att ingen kan lämna ut telefonnummer eller be någon byta till en annan app.
const EXACT = ['fan', 'cp', 'sex', 'kuk', 'ass', 'hor', 'kys', 'fag', 'cum', 'tits', 'dö', 'rape', 'hell', 'damn', 'crap', 'piss', 'anal', 'nazi', 'hitler'];
const STEMS = ['javla', 'javel', 'jevla', 'helvete', 'skit', 'fitt', 'hora', 'horunge', 'kuken', 'knull', 'runk', 'bajs', 'idiot', 'mongo', 'efterbliven', 'pucko', 'slyn', 'slampa', 'subba', 'kukhuvud', 'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard',
  'slutty', 'whore', 'nigg', 'negr', 'retard', 'faggot', 'porn', 'porr', 'nude', 'naken', 'valdta', 'pedo', 'suicid', 'sjalvmord', 'dodadig', 'taditt', 'killyour', 'kms', 'stfu', 'wtf', 'penis', 'vagina', 'boob', 'brost', 'snopp', 'snippa', 'blatte', 'svartskalle', 'zigen', 'tattare'];
const APPS = ['snap', 'snapchat', 'insta', 'instagram', 'tiktok', 'discord', 'whatsapp', 'telegram', 'kik', 'messenger', 'facebook', 'skype', 'roblox', 'telefon', 'mobilnummer', 'nummer', 'adress', 'mejl', 'mail', 'email', 'gmail', 'hotmail'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', å: 'a', ä: 'a', ö: 'o', é: 'e', ü: 'u', ø: 'o', æ: 'a' };
const norm = w => { let o = ''; for (const ch of w.toLowerCase()) { const c = LEET[ch] || ch; if (/[a-z]/.test(c) && !(o.length > 1 && o[o.length - 1] === c && o[o.length - 2] === c)) o += c; } return o.replace(/(.)\1+/g, '$1'); };
const squash = s => s.replace(/(.)\1+/g, '$1');
const bad = n => !!n && (EXACT.includes(n) || STEMS.some(s => n.includes(squash(s))) || APPS.includes(n));
export function cleanChat(text) {
  if (typeof text !== 'string') return '';
  let t = text.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/https?:\S+|www\.\S+|\S+\.(com|se|net|org|gg|io|no|dk|fi|de)\b\S*/gi, ' ').replace(/\S*@\S*/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const words = t.split(' '), out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i], n = norm(w), two = i + 1 < words.length ? n + norm(words[i + 1]) : '';
    if (bad(n)) out.push('♥♥♥'); else if (two && STEMS.some(s => two === squash(s))) { out.push('♥♥♥'); i++; } else out.push(w);
  }
  // Bokstäver utspridda med mellanslag ("f u c k") och långa sifferföljder.
  t = out.join(' ').replace(/(?:\b\S\s){3,}\S\b/g, m => (bad(norm(m.replace(/\s/g, ''))) ? '♥♥♥' : m));
  t = t.replace(/\d[\d\s\-.]{2,}\d/g, '♥♥♥').replace(/\d{3,}/g, '♥♥♥');
  return t;
}

// ---------- Pratbubbla över huvudet ----------
export function makeBubble() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false, transparent: true })); sp.visible = false; sp.renderOrder = 20;
  let left = 0;
  return { sprite: sp,
    show(text, big, secs = 5) {
      const c = cv.getContext('2d'); c.clearRect(0, 0, 512, 128);
      c.font = big ? '84px sans-serif' : '800 34px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let s = text; if (!big) while (c.measureText(s).width > 470 && s.length > 4) s = s.slice(0, -2);
      if (s !== text) s += '…';
      const w = big ? 120 : Math.min(500, c.measureText(s).width + 44), x = 256 - w / 2;
      c.fillStyle = 'rgba(255,250,240,.95)'; c.beginPath(); c.roundRect(x, big ? 4 : 30, w, big ? 120 : 68, 30); c.fill();
      c.fillStyle = '#3a2a1c'; c.fillText(s, 256, 66);
      tex.needsUpdate = true; sp.visible = true; left = secs; sp.scale.set(big ? 2.2 : 4.4, big ? 0.55 : 1.1, 1);
    },
    update(dt) { if (left > 0) { left -= dt; if (left <= 0) sp.visible = false; } } };
}

// ---------- Knappen och panelen ----------
export function initSocialUI(root, { onEmote, onQuick, onChat, tr }) {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const btn = el('button', 'pill ib', '💬'); btn.id = 'btnChat'; btn.setAttribute('aria-label', 'Prata och emotes');
  const panel = el('div', 'hide'); panel.id = 'social';
  const log = el('div'); log.id = 'chatlog';
  const build = (chatOn) => {
    const em = el('div', 'srow'); for (const [id, icon, name] of EMOTES) { const b = el('button', 'em', icon); b.title = tr(name); b.setAttribute('aria-label', tr(name)); b.addEventListener('click', () => { onEmote(id); close(); }); em.append(b); }
    const qk = el('div', 'srow wrap'); QUICK.forEach((q, i) => { const b = el('button', 'qk', tr(q)); b.addEventListener('click', () => { onQuick(i); close(); }); qk.append(b); });
    panel.replaceChildren(em, qk);
    if (chatOn) {
      const f = el('form', 'srow'), inp = el('input'), go = el('button', 'sm', tr('Skicka'));
      inp.maxLength = 80; inp.placeholder = tr('Skriv något snällt'); inp.setAttribute('aria-label', tr('Meddelande')); inp.autocomplete = 'off';
      f.addEventListener('submit', e => { e.preventDefault(); const v = inp.value.trim(); if (v) onChat(v); inp.value = ''; close(); });
      f.append(inp, go); panel.append(f);
    }
  };
  const close = () => panel.classList.add('hide');
  btn.addEventListener('click', () => panel.classList.toggle('hide'));
  root.append(btn, panel, log);
  const lines = [];
  return { build, close, btn,
    line(name, text) {
      const r = el('div', 'cl'); r.append(el('b', '', name + ' '), el('span', '', text)); log.append(r); lines.push({ r, t: 9 });
      while (lines.length > 4) lines.shift().r.remove();
    },
    update(dt) { for (let i = lines.length - 1; i >= 0; i--) { lines[i].t -= dt; if (lines[i].t <= 0) { lines[i].r.remove(); lines.splice(i, 1); } } } };
}

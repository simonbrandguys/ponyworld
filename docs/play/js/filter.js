// Ordfiltret för chatten. Filen har inga beroenden, så att både spelet och servern kan använda den.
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
export function cleanChat(text, max = 80) {
  if (typeof text !== 'string') return '';
  let t = text.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/https?:\S+|www\.\S+|\S+\.(com|se|net|org|gg|io|no|dk|fi|de)\b\S*/gi, ' ').replace(/\S*@\S*/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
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


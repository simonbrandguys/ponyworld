// Ordfiltret för chatten. Filen har inga beroenden, så att både spelet och servern kan använda den.
// Fula ord, sexuella ord, hat och uppmaningar att skada sig byts mot hjärtan. Siffror, länkar och namn på
// andra appar tas bort, så att ingen kan lämna ut telefonnummer eller be någon byta till en annan app.
// Kontrollera ändringar med node tools/check_filter.mjs, och kopiera filen till server/src/filter.js.
//
// Bokstäver får upprepas ("fuuuck"). Dubbla bokstäver i listorna måste vara minst två i texten: annars fastnar "sport" på "porr" och "night" på "nigg".
const EXACT = ['fan', 'cp', 'sex', 'kuk', 'ass', 'hor', 'kys', 'fag', 'cum', 'tits', 'dö', 'rape', 'damn', 'crap', 'piss', 'anal', 'nazi', 'hitler', 'kms', 'stfu', 'wtf',
  'fita', 'fitan', 'fitor', 'niga', 'nigas', 'niger', 'nigers', 'pusy', 'ashole', 'asholes', 'fagot', 'fagots', 'snopen', 'snopar', 'snipa', 'snipan', 'knula', 'knular', 'blate', 'blatar', 'sluty'];   // sist: vanliga felstavningar med en bokstav för lite
const STEMS = ['javla', 'javel', 'jevla', 'helvete', 'skit', 'fitt', 'hora', 'horunge', 'kuken', 'knull', 'runk', 'bajs', 'idiot', 'mongo', 'efterbliven', 'pucko', 'slyn', 'slampa', 'subba', 'kukhuvud', 'fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard',
  'slutty', 'whore', 'nigg', 'negr', 'retard', 'faggot', 'porn', 'porr', 'nude', 'naken', 'valdta', 'pedo', 'suicid', 'sjalvmord', 'penis', 'vagina', 'boob', 'brost', 'snopp', 'snippa', 'blatte', 'svartskalle', 'zigen', 'tattare'];
// Flera ord i rad, ihopskrivna eller inte.
const PHRASES = ['dodadig', 'dodadej', 'taditliv', 'taditteliv', 'talivetavdig', 'killyour', 'killurself', 'hangyourself', 'gotohell'];
const APPS = ['snap', 'snapchat', 'insta', 'instagram', 'tiktok', 'discord', 'whatsapp', 'telegram', 'kik', 'messenger', 'facebook', 'skype', 'roblox', 'telefon', 'mobilnummer', 'nummer', 'adress', 'mejl', 'mail', 'email', 'gmail', 'hotmail'];
// Vanliga ord som råkar innehålla något ur STEMS. De plockas bort ur ordet innan det prövas, så "drunkhora" fastnar ändå.
const SAFE = /javel(?:in|l)|skjavel|skitt(?:ish|les?$)|^skitter|skits[ei]|skitur|skitype|moskito|miskito|vskit|(?:out|mis|be|retro|pro|sul|gra)fitt|fitting|fitted|schlafitt|choral|thora[cx]|anchorag|horati|horaci|horair|horari|hoora[yh]|^drunk|^s?trunk|(?:be|ge|er|ver)trunk|shrunk|^prunk|^brunk|furunk|^grunk|runkel|mongol(?:iet|ia|ie|ei|isch|sk)|mongoose|humongous|slyng|roslyn|slyness|mis+lyn|(?:bord|varning|fick|natt|mys|gas|ris|^la)slampa|subbase|fukt|fukuo|fukus|fukuy|shiitak|shiitis|shiite|matsushit|dick(?:ens|son|inson|erson|icht)|madicken|benedick|verdick|^dicke[rnsm]?$|snigger|niggl|knigge|konigg|eniggeb|montenegr|annegre|winegrow|kommunegren|hvenegr|vennegr|emnegr|hjornegr|barnegr|snegren|cinegr|(?:^|an)sporn|poorness|porridge|porringer|emporrag|^porree$|[aiou]pporna|honig|keskit|(?:^|et+er|efter|for|ut|ad|be|rund|til|opp)sporr|knud|snud|nudel|denude|fornudd|nakken|snak+en|bastenak|genaken|slenaken|torpedo|speedo|bispedo|empedo|^pedome|kupedor|kwispedo|pedolog|harpenis|^lampenis|scherpenis|impennis|brostein|armbrost|blatter|[a-z]zigen$/g;
const SAFE_WORDS = ['hoor', 'fann', 'küken', 'rappe', 'rappen', 'fuks', 'fuksen', 'skitten', 'skittent'];   // hör, hittade, kyckling, svart häst, fux och smutsig på något av spelets språk
// Ord som är vanliga just efter vissa andra: franska "je suis en retard" (jag är sen) och nederländska "ik snap" (jag förstår).
const SAFE_PHRASE = /(?:^| )(?:(?:suis|es|est|sommes|sont|être|étais|était|arrive|arrives) en retard|ik snap)$/;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', å: 'a', é: 'e', è: 'e', ü: 'u', ø: 'ö', æ: 'ä' };
const letters = w => [...w.toLowerCase()].map(c => LEET[c] || c).join('').replace(/[^a-zäö]/g, '');   // ä och ö finns kvar, så att höra inte blir hora
const flat = s => s.replace(/ä/g, 'a').replace(/ö/g, 'o');
const loose = s => s.replace(/(.)\1*/g, (m, c) => (m.length > 1 ? `${c}{2,}` : `${c}+`));
const any = (list, whole) => new RegExp(whole ? `^(?:${list.map(loose).join('|')})$` : list.map(loose).join('|'));
const UML = ['hor', 'hora', 'horunge', 'dö'], plain = l => l.filter(w => !UML.includes(w));   // i de här orden är o och ö olika bokstäver
const exactRe = any(plain(EXACT), true), exactUml = any(['hor', 'dö'], true), stemRe = any(plain(STEMS)), stemUml = any(['hora', 'horunge']), appRe = any(APPS, true), phraseRe = any(PHRASES), phraseStart = new RegExp(`^(?:${any(PHRASES).source})`), splitRe = any([...STEMS.filter(w => w !== 'nude'), 'kms', 'stfu', 'wtf'], true);
const badLetters = l => { if (!l) return false; const f = flat(l), s = f.replace(SAFE, '|'); return exactRe.test(f) || exactUml.test(l) || stemRe.test(s) || (stemUml.test(l) && stemUml.test(s)) || appRe.test(f) || phraseRe.test(f); };
// Ordet prövas både som det står och utan skiljetecken i kanterna, för "!" kan vara ett i men också ett utropstecken.
const trimmed = w => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const bad = (w, before = '') => { const c = trimmed(w); return !SAFE_WORDS.includes(c) && !SAFE_PHRASE.test(before + ' ' + c) && (badLetters(letters(w)) || badLetters(letters(c))); };
export function cleanChat(text, max = 80) {
  if (typeof text !== 'string') return '';
  let t = text.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/https?:\S+|www\.\S+|\S+\.(com|se|net|org|gg|io|no|dk|fi|de)\b\S*/gi, ' ').replace(/\S*@\S*/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const words = t.split(' '), out = [], edge = words.map(w => letters(trimmed(w)));
  for (let i = 0; i < words.length; i++) {
    let n = bad(words[i], words.slice(Math.max(0, i - 2), i).map(trimmed).join(' ')) ? 1 : 0;
    if (!n && edge[i] && i + 1 < words.length && splitRe.test(edge[i] + edge[i + 1])) n = 2;   // ett ord delat i två
    for (let k = 2; !n && edge[i] && k <= 4 && i + k <= words.length; k++) if (phraseStart.test(flat(edge.slice(i, i + k).join('')))) n = k;
    if (n) { out.push('♥♥♥'); i += n - 1; } else out.push(words[i]);
  }
  // Bokstäver utspridda med mellanslag ("f u c k") och långa sifferföljder.
  t = out.join(' ').replace(/(^|\s)((?:\S\s){2,}\S)(?=\s|$)/g, (m, a, l) => (bad(l.replace(/\s/g, '')) ? a + '♥♥♥' : m));
  t = t.replace(/\d[\d\s\-.]{2,}\d/g, '♥♥♥').replace(/\d{3,}/g, '♥♥♥');
  return t;
}

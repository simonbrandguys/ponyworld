// Kontrollerar chattens ordfilter: node tools/check_filter.mjs
// STOP ska alltid bli hjärtan, även med stora bokstäver, skiljetecken, siffror och upprepade bokstäver. OK är vanliga ord på spelets språk som aldrig får fastna.
import fs from 'node:fs';
import { cleanChat } from '../js/filter.js';
const STOP = ['fan', 'cp', 'sex', 'kuk', 'ass', 'hor', 'kys', 'fag', 'tits', 'dö', 'dø', 'rape', 'damn', 'piss', 'nazi', 'kms', 'stfu', 'javla', 'jävla', 'jävel', 'jævla', 'helvete', 'skit', 'fitta', 'fitan', 'hora', 'horunge', 'kuken', 'knulla', 'runka', 'bajs', 'idiot', 'mongo', 'efterbliven', 'pucko', 'slyna', 'slampa', 'subba',
  'fuck', 'fuk', 'motherfucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'slutty', 'whore', 'nigga', 'nigger', 'niga', 'negro', 'retard', 'faggot', 'porn', 'porr', 'barnporr', 'nude', 'naken', 'våldta', 'pedo', 'pedofil', 'suicide', 'självmord', 'penis', 'vagina', 'boobs', 'bröst', 'snopp', 'snippa', 'blatte', 'svartskalle', 'zigenare', 'tattare',
  'snap', 'snapchat', 'insta', 'tiktok', 'discord', 'whatsapp', 'kik', 'roblox', 'telefon', 'nummer', 'adress', 'mejl', 'gmail', 'drunkhora', 'fittrunka', 'jävlahora'];
const STOP_TEXT = ['döda dig', 'ta ditt liv', 'kill yourself', 'go to hell', 'f u c k', 'j ä v l a', 'fu ck you', 'ski t', 'ring 070 123 45 67', 'du är en retard', 'my snap is anna', 'a@b.se', 'www.sida.se'];
const OK = ['jag kan höra dig', 'hör du mig', 'jag är sömnig', 'vilka spår', 'en fråga och ett svar', 'vi hoppar på klipporna', 'fukt i luften', 'ta ditt äpple', 'nu de andra', 'de fann en sko', 'good night', 'I like sport', 'the poor horse', 'a drunk trunk', 'fitting outfit', 'speedometer', 'Mongolia', 'der Bericht', 'Honig', 'Rappe', 'Küken', 'Blätter', 'der Export', 'wir sind einig', 'weniger',
  'ik hoor je', 'ik snap het', 'mooie sporen', 'vereniging', 'jeg spør deg', 'nakken', 'skitten hest', 'en skitur', 'et spørgsmål', 'en snude', 'søvnig', 'en fuks', 'porkkana', 'porkkanoita', 'portti', 'keskitaso', 'je suis en retard', 'apporte une carotte', 'la porte', 'important', 'le transport', 'hooray'];
const LEET = { a: '4', e: '3', i: '1', o: '0' }, errs = [], hit = t => cleanChat(t, 200).includes('♥♥♥') || cleanChat(t, 200) !== t;
for (const w of STOP) for (const v of [w, w.toUpperCase(), w + '!', w + '.', `"${w}"`, w[0] + w[1].repeat(4) + w.slice(2), w.replace(/[aeio]/g, c => LEET[c])]) if (!hit(`du ${v} nu`)) errs.push('Släpps igenom: ' + v);
for (const t of STOP_TEXT) if (!hit(t)) errs.push('Släpps igenom: ' + t);
for (const t of OK) for (const v of [t, t + '!']) if (hit(v)) errs.push(`Stoppas i onödan: ${v} → ${cleanChat(v)}`);
for (const f of ['../server/src/filter.js']) if (fs.readFileSync(new URL(f, import.meta.url), 'utf8') !== fs.readFileSync(new URL('../js/filter.js', import.meta.url), 'utf8')) errs.push(f + ' är inte en kopia av js/filter.js');
if (errs.length) { console.error(errs.join('\n')); process.exit(1); } console.log(`Allt stämmer: ${STOP.length + STOP_TEXT.length} saker stoppas, ${OK.length} vanliga texter går igenom.`);

# Bygger Ponyrias hemsida: startsida och undersidor på åtta språk, med hreflang, sitemap och strukturerad data.
# Kör: python3 site.py <mapp> <adress till spelet> <sajtens adress>
import sys, json, html, os, hashlib
OUT, PLAY, SITE = sys.argv[1], sys.argv[2], sys.argv[3].rstrip('/')
# Stilmallens adress får ett märke efter innehållet. Annars kan webbläsaren visa en ny sida med en gammal sparad stilmall.
CSSV = hashlib.sha1(open('site/css/site.css', 'rb').read()).hexdigest()[:8]
# Filmen högst upp på startsidan: en bred version, och en stående för skärmar som är högre än breda. Bilden under syns tills filmen har laddats.
# Märket i adressen gör att webbläsaren hämtar en ny film när den har bytts ut.
def img(f): return f'/img/{f}?v=' + hashlib.sha1(open(f'site/img/{f}', 'rb').read()).hexdigest()[:8]
TALL = 'media="(max-aspect-ratio:1/1)"'
# Varje film finns i två format: AV1, som är minst, och HEVC för iPhone och Mac som inte klarar AV1.
def film(f, media, av1, hevc): return ''.join(f'<source {media} src="{img(n)}" type=\'video/mp4; codecs="{c}"\'>' for n, c in [(f + '.av1.mp4', av1), (f + '.mp4', hevc)])
HERO = f'<picture><source {TALL} srcset="{img("hero-m.jpg")}"><img src="{img("hero.jpg")}" alt="" width="1600" height="900" fetchpriority="high"></picture>' \
  + f'<video autoplay muted loop playsinline preload="metadata" width="1920" height="1080" aria-hidden="true">{film("hero-m", TALL, "av01.0.05M.08", "hvc1.1.6.L93.90")}{film("hero", "", "av01.0.08M.08", "hvc1.1.6.L120.90")}</video>'
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Nunito:wght@600;700;800&display=swap" rel="stylesheet">'
ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.5v17a1 1 0 0 0 1.5.86l14-8.5a1 1 0 0 0 0-1.72l-14-8.5A1 1 0 0 0 6 3.5z"/></svg>'
T = {
 'sv': dict(home='index.html', other='en/index.html', otherName='English', play='Spela nu', playSub='Spela Ponyria gratis',
  title='Ponyria – Din egen häst. En hel värld att upptäcka.', desc='Gratis hästspel online. Ta hand om din alldeles egna häst, bygg ditt drömstall och utforska en stor öppen värld med vänner. Ingen nedladdning.',
  h1='Din häst. Din värld.', sub='Ett hästspel i 3D som du spelar direkt i webbläsaren. Rid vart du vill, träna din häst, bygg ditt stall och rid tillsammans med dina vänner.',
  facts=['Gratis att spela', 'Ingen nedladdning', 'Mobil och dator', 'Från 10 år'],
  rows=[('jump','Rid, trava, galoppera och hoppa','Håll in hoppknappen och släpp i rätt ögonblick. Ett perfekt hopp ger mest poäng, och flera felfria i rad ger ännu mer. Det finns hinderbana, travbana, terränghinder och staket att flyga över.'),
        ('care','Hästar med egna talanger','Varje häst är född med sina egna talanger i hoppning, snabbhet, kondition och smidighet, och blir bättre när du tränar den. Designa din nästa häst själv, tämj en vildhäst, eller leta efter de sällsynta hästarna som bara visar sig ibland. Borsta, mata och prata med din häst så växer bandet mellan er.'),
        ('lake','En hel värld att upptäcka','Skog, sjö, ängar, en gammal kvarn och skogsklädda höjder runt omkring. Simma över sjön, följ ridlederna, hitta hemliga platser och fyll samlarboken. Någon gång i veckan står en regnbåge över landskapet, med en skatt där den slutar.'),
        ('home','Ditt eget stall','Du har en egen stallgård som du bygger ut och inreder. Skaffa fler hästar, en stallhund som blir glad när du kommer hem, och en hästskötare som tar hand om hästarna när du är ute och rider. Dina vänner kan komma och hälsa på.'),
        ('together','Rid tillsammans','Se andra ryttare i samma värld, vinka, följ efter en kompis med ett tryck och klappa varandras hästar. Bjud in en vän med din egen länk, så får ni båda en belöning när hen börjar spela. Chatten tar bort fula ord, telefonnummer och länkar.')],
  shoesH='Samla hästskor, handla i butiken', shoesP='Hästskor dyker upp på nya ställen var femtonde minut, och du får fler för uppdrag och nya nivåer. I butiken köper du kläder, sadlar och färger för dem, och allt du köper ger erfarenhet. Pony Box öppnas med boxnycklar som du bara kan tjäna genom att spela, och chanserna står alltid utskrivna.',
  shoes=[('1','Silver','#b9bfc8'),('3','Guld','#e0a92b'),('5','Blå','#3f8fe0'),('10','Lila','#a25ce0'),('50','Regnbåge','#ff5fa8')],
  bandH='Sadla upp. Det tar tio sekunder.', faqH='Vanliga frågor',
  faq=[('Kostar Ponyria något?','Spelet är gratis att spela. Allt i butiken köps med hästskor som du samlar i spelet. I dag finns inget att köpa för riktiga pengar.'),
       ('Behöver jag ladda ner något?','Nej. Spelet körs i webbläsaren på mobil, surfplatta och dator. Tryck på Spela nu så startar det.'),
       ('Hur gammal ska man vara?','Ponyria är gjort för dig som är 10 år eller äldre och tycker om hästar.'),
       ('Kan jag spela med kompisar?','Ja. Du ser andra ryttare i världen, kan skicka hälsningar och emotes, följa efter varandra och spara stallkompisar med användarnamn.'),
       ('Är chatten säker?','Chatten tar automatiskt bort fula ord, telefonnummer, länkar och namn på andra appar, och du kan tysta en ryttare eller stänga av chatten helt. Berätta aldrig vad du heter på riktigt eller var du bor.'),
       ('Sparas min häst?','Ja. Du väljer ett användarnamn, och din häst, dina saker och dina rekord sparas på kontot.')],
  pilot='Ponyria är i pilotversion. Mer kommer.', fGames='Hästspel', fGuides='Guider', fLang='Språk', rights='Ponyria är ett gratis hästspel för webbläsaren.',
  pages=[('hastspel-online.html','Hästspel online','Hästspel online – rid fritt i 3D direkt i webbläsaren','Letar du efter ett hästspel online? I Ponyria rider du i en öppen 3D-värld direkt i webbläsaren, gratis och utan nedladdning.',
    [('h1','Hästspel online som du spelar direkt'),('p','Ponyria är ett hästspel online i 3D. Du behöver inte installera något: öppna sidan, välj ett användarnamn och ge din häst ett namn, så sitter du i sadeln inom några sekunder. Spelet fungerar på mobil, surfplatta och dator.'),('play',''),
     ('h2','Vad gör man i spelet?'),('ul',['Rider fritt i skritt, trav och galopp i en stor öppen värld','Hoppar hinder där tajmingen avgör hur högt hästen går','Sköter om hästen: borstar, matar, duschar och kratsar hovar','Samlar hästskor, handlar i butiken och öppnar Pony Box med nycklar du tjänar','Träffar andra ryttare, skickar emotes och rider tillsammans']),
     ('h2','Varför ett hästspel i webbläsaren?'),('p','Ett spel som startar direkt går att spela var som helst: hemma på datorn, på mobilen i bilen eller på surfplattan hos en kompis. Din häst följer med, eftersom allt sparas på ditt konto och inte på enheten.'),
     ('h2','För vem är Ponyria?'),('p','Spelet är gjort för dig som är 10 år eller äldre. Det är lätt att börja: på mobil styr du med en spak där ett litet drag är skritt och ett fullt drag är galopp. På dator rider du med W, A, S och D.')]),
   ('gratis-hastspel.html','Gratis hästspel','Gratis hästspel – ingen nedladdning, inga köp','Ponyria är ett gratis hästspel utan nedladdning och utan köp för riktiga pengar. Allt i spelet tjänar du genom att rida och utforska.',
    [('h1','Ett gratis hästspel, på riktigt'),('p','Många spel kallar sig gratis men säljer sedan det roliga. I Ponyria finns i dag inget att köpa för riktiga pengar. Nya färger, mönster och utrustning låser du upp med hästskor, och hästskor hittar du bara genom att rida ut i världen.'),('play',''),
     ('h2','Så tjänar du saker i spelet'),('ul',['Hästskor dyker upp på nya ställen var femtonde minut','Silver är värd 1, guld 3, blå 5, lila 10 och regnbåge 50','Pony Box öppnas med boxnycklar från uppdrag, nya nivåer och regnbågens skatt','Chanserna för varje nivå står utskrivna i spelet','Saker du redan har kommer aldrig igen']),
     ('h2','Vad ingår från början?'),('p','Du får en egen häst, hela världen att rida i, hinderbanan, travbanan, ridlederna och stallet med alla stationer. Ingenting av det är låst.'),
     ('h2','Behöver jag ett konto?'),('p','Du väljer ett användarnamn som bara är ditt. Det räcker för att din häst, dina saker och dina rekord ska sparas.')]),
   ('gangarter.html','Hästens gångarter','Hästens gångarter: skritt, trav och galopp förklarade','Skritt, trav och galopp: så rör sig hästen i varje gångart, hur fort det går och hur du känner skillnaden i sadeln.',
    [('h1','Hästens gångarter: skritt, trav och galopp'),('p','En häst har tre grundgångarter. De skiljer sig i takt, alltså i vilken ordning hovarna sätts i marken, och i fart.'),
     ('h2','Skritt'),('p','Skritten är fyrtaktig. Hästen sätter ner en hov i taget och har alltid minst två hovar i marken. Det är den lugnaste gångarten, runt 6 kilometer i timmen, och den du värmer upp och varvar ner i.'),
     ('h2','Trav'),('p','Traven är tvåtaktig. Hovarna rör sig i diagonala par: vänster fram tillsammans med höger bak, och tvärtom. Mellan stegen svävar hästen en kort stund. Många ryttare rider lätt i trav, vilket betyder att de reser sig ur sadeln vartannat steg. Farten ligger ofta runt 12 till 15 kilometer i timmen.'),
     ('h2','Galopp'),('p','Galoppen är tretaktig med ett svävmoment efter de tre stegen. Den känns som en gungande rörelse. En samlad galopp går i ungefär 20 kilometer i timmen, och en häst som sträcker ut kan gå betydligt fortare.'),
     ('h2','Prova gångarterna själv'),('p','I Ponyria byter du gångart när du vill. Hästen behöver trav eller galopp för att hoppa, och blir trött om den får galoppera för länge utan vila.'),('play','')])]),
 'en': dict(home='index.html', other='../index.html', otherName='Svenska', play='Play now', playSub='Play Ponyria for free',
  title='Ponyria – Your own horse. A whole world to explore.', desc='Free online horse game. Care for your very own horse, build your dream stable and explore a big open world with friends. No download needed.',
  h1='Your horse. Your world.', sub='A 3D horse game you play right in your browser. Ride wherever you like, train your horse, build your stable and ride with your friends.',
  facts=['Free to play', 'No download', 'Mobile and desktop', 'Ages 10+'],
  rows=[('jump','Walk, trot, canter and jump','Hold the jump button and let go at the right moment. A perfect jump scores the most, and several clear jumps in a row score even more. There is a jumping course, a track, cross-country fences and paddock rails to fly over.'),
        ('care','Horses with talents of their own','Every horse is born with its own talents for jumping, speed, stamina and agility, and gets better as you train it. Design your next horse yourself, tame a wild one, or look for the rare horses that only show up now and then. Brush, feed and talk to your horse and the bond between you grows.'),
        ('lake','A whole world to explore','Forest, lake, meadows, an old mill and wooded hills all around. Swim across the lake, follow the trails, find secret places and fill your collection. Now and then a rainbow stands over the land, with a treasure where it ends.'),
        ('home','A stable of your own','You have your own yard to build and decorate. Get more horses, a stable dog that is happy when you come home, and a groom who looks after the horses while you are out riding. Your friends can come and visit.'),
        ('together','Ride together','See other riders in the same world, wave, follow a friend with one tap and pat each other\'s horses. Invite a friend with your own link and you both get a reward when they start playing. The chat removes bad words, phone numbers and links.')],
  shoesH='Collect horseshoes, shop in the store', shoesP='Horseshoes pop up in new places every fifteen minutes, and you earn more from quests and new levels. In the shop they buy clothes, saddles and colours, and everything you buy gives experience. The Pony Box opens with box keys that you can only earn by playing, and the odds are always shown.',
  shoes=[('1','Silver','#b9bfc8'),('3','Gold','#e0a92b'),('5','Blue','#3f8fe0'),('10','Purple','#a25ce0'),('50','Rainbow','#ff5fa8')],
  bandH='Saddle up. It takes ten seconds.', faqH='Common questions',
  faq=[('Does Ponyria cost anything?','The game is free to play. Everything in the shop is bought with horseshoes you collect in the game. Today there is nothing to buy for real money.'),
       ('Do I need to download anything?','No. The game runs in the browser on phones, tablets and computers. Press Play now and it starts.'),
       ('How old should I be?','Ponyria is made for horse lovers aged 10 and up.'),
       ('Can I play with friends?','Yes. You see other riders in the world, can send greetings and emotes, follow each other and save stable friends by username.'),
       ('Is the chat safe?','The chat automatically removes bad words, phone numbers, links and names of other apps, and you can mute a rider or turn chat off completely. Never share your real name or where you live.'),
       ('Is my horse saved?','Yes. You choose a username, and your horse, your things and your records are saved on the account.')],
  pilot='Ponyria is in pilot. More is coming.', fGames='Horse games', fGuides='Guides', fLang='Language', rights='Ponyria is a free horse game for the browser.',
  pages=[('horse-games-online.html','Horse games online','Horse games online – ride freely in 3D in your browser','Looking for a horse game online? In Ponyria you ride in an open 3D world right in your browser, free and with no download.',
    [('h1','A horse game online you can play right away'),('p','Ponyria is an online horse game in 3D. There is nothing to install: open the page, choose a username and name your horse, and you are in the saddle within seconds. It works on phones, tablets and computers.'),('play',''),
     ('h2','What do you do in the game?'),('ul',['Ride freely at walk, trot and canter in a large open world','Jump fences where your timing decides how high the horse goes','Care for your horse: brush, feed, wash and pick hooves','Collect horseshoes in five colours and open the Pony Box','Meet other riders, send emotes and ride together']),
     ('h2','Why a horse game in the browser?'),('p','A game that starts instantly can be played anywhere: on the computer at home, on your phone in the car or on a tablet at a friend\'s house. Your horse comes along, because everything is saved on your account and not on the device.'),
     ('h2','Who is Ponyria for?'),('p','The game is made for ages 10 to 18. It is easy to start: on a phone you steer with a stick, where a small pull is walk and a full pull is canter. On a computer you ride with W, A, S and D.')]),
   ('free-horse-games.html','Free horse games','Free horse game – no download, no purchases','Ponyria is a free horse game with no download and no real-money purchases. Everything in the game is earned by riding and exploring.',
    [('h1','A free horse game, for real'),('p','Many games call themselves free and then sell the fun parts. In Ponyria there is nothing to buy for real money. You unlock new colours, patterns and tack with horseshoes, and you only find horseshoes by riding out into the world.'),('play',''),
     ('h2','How you earn things'),('ul',['Horseshoes pop up in new places every fifteen minutes','Silver is worth 1, gold 3, blue 5, purple 10 and rainbow 50','For 25 horseshoes you open a Pony Box','The chances for each level are shown in the game','Things you already have never come again']),
     ('h2','What is included from the start?'),('p','You get your own horse, the whole world to ride in, the jumping course, the track, the trails and the stable with all its stations. None of it is locked.'),
     ('h2','Do I need an account?'),('p','You choose a username that is only yours. That is all it takes for your horse, your things and your records to be saved.')]),
   ('horse-gaits.html','Horse gaits','Horse gaits explained: walk, trot and canter','Walk, trot and canter: how a horse moves in each gait, how fast it goes and how you feel the difference in the saddle.',
    [('h1','Horse gaits: walk, trot and canter'),('p','A horse has three basic gaits. They differ in rhythm, meaning the order in which the hooves touch the ground, and in speed.'),
     ('h2','Walk'),('p','The walk has four beats. The horse sets down one hoof at a time and always has at least two hooves on the ground. It is the calmest gait, around 6 kilometres an hour, and the one you warm up and cool down in.'),
     ('h2','Trot'),('p','The trot has two beats. The hooves move in diagonal pairs: left front with right hind, and the other way round. Between steps the horse is briefly in the air. Many riders rise to the trot, lifting out of the saddle on every other step. The speed is often around 12 to 15 kilometres an hour.'),
     ('h2','Canter'),('p','The canter has three beats followed by a moment of suspension. It feels like a rocking motion. A collected canter is about 20 kilometres an hour, and a horse that stretches out can go a good deal faster.'),
     ('h2','Try the gaits yourself'),('p','In Ponyria you change gait whenever you like. The horse needs trot or canter to jump, and gets tired if it canters too long without a rest.'),('play','')])]) }
e = html.escape
import site_more, site_pages, site_privacy, site_tag
T.update(site_more.MORE)
T = {'en': T.pop('en'), **T}   # engelskan är standardspråket och står först
# De gemensamma undersidorna läggs till efter språkets egna sidor. Varje sida har en nyckel, så att samma sida på olika språk hittar varandra.
OLD = ['online', 'free', 'gaits']
for L in T:
    T[L]['pages'] = [tuple(p) + (OLD[i],) for i, p in enumerate(T[L]['pages'])] + [(fn, short, title, desc, [('h1', h1), ('p', intro), ('play', ''), ('h2', h2a), ('ul', bl), ('h2', h2b), ('p', para)], key) for key, fn, short, title, desc, h1, intro, h2a, bl, h2b, para in site_pages.PAGES[L]]
def pageOf(l, key):
    if key == 'privacy': return site_privacy.PRIVACY.get(l)   # ligger utanför listorna över undersidor, och länkas från sidfoten
    return next((p for p in T[l]['pages'] if p[5] == key), None)
NAMES = {'sv': 'Svenska', 'en': 'English', 'de': 'Deutsch', 'nl': 'Nederlands', 'no': 'Norsk', 'da': 'Dansk', 'fi': 'Suomi', 'fr': 'Français'}
# Engelskan ligger i roten av sajten, de andra språken i var sin mapp.
D = lambda l: '' if l == 'en' else l + '/'
# Varje sida pekar ut samma sida på de andra språken (hreflang), och engelskan är den som visas för övriga länder.
# Bara den engelska startsidan skickar vidare: se AUTO.
def head(L, title, desc, path, slot):
    def url(l): return f'{SITE}/{D(l)}' + ('' if not slot else pageOf(l, slot)[0])
    ls = [l for l in T if not slot or pageOf(l, slot)]
    alt = ''.join(f'<link rel="alternate" hreflang="{l}" href="{url(l)}">' for l in ls) + f'<link rel="alternate" hreflang="x-default" href="{url("en")}">'
    return f'<!DOCTYPE html>\n<html lang="{L}"><head><script>{SEEN}{AUTO if not path else ''}</script><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{SITE}/{path}">{alt}<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Ponyria"><meta property="og:image" content="{SITE}/img/hero.jpg"><meta name="theme-color" content="#04321D"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">{FONTS}<link rel="stylesheet" href="/css/site.css?v={CSSV}">'
# Språkväljaren: en liten lista i sidhuvudet (så att åtta språk får plats även på mobilen) och alla namn utskrivna i sidfoten.
def langs(L, short):
    if not short: return ''.join(f'<a href="/{D(l)}" hreflang="{l}" lang="{l}" onclick="pwL(\'{l}\')">{NAMES[l]}</a>' for l in T if l != L)
    return f'<details class="lang"><summary>{NAMES[L]}</summary><div>' + ''.join(f'<a href="/{D(l)}" hreflang="{l}" lang="{l}" onclick="pwL(\'{l}\')">{NAMES[l]}</a>' for l in T if l != L) + '</div></details>'
GO = "pwGo()"
# Logotypen: emblemet bredvid namnet. Används i sidhuvudet och sidfoten.
def logo(home): return f'<a class="logo" href="{home}"><img src="/img/emblem.svg" alt="" width="40" height="40">Ponyria</a>'
# Varje sida på hemsidan märker att besökaren har varit här, och sparar en inbjudan som följde med länken.
# Inbjudan tas sedan bort ur adressen, så att användarnamnet inte följer med till besöksstatistiken.
# Spelet får samma språk som hemsidan. Den som trycker på ett språk på hemsidan har valt det, och då byter spelet också.
# Den som trycker på Spela på en sida på ett annat språk än förra gången får det språket. Den engelska startsidan är den som alla hamnar på,
# så där gäller det språk som redan är sparat. Har man bytt språk inne i spelet ligger det kvar så länge man inte väljer ett nytt på hemsidan.
SEEN = "function pwL(l){try{localStorage.setItem('ponyworld.lang',l);localStorage.setItem('ponyworld.site',l)}catch(e){}}function pwGo(){try{sessionStorage.setItem('pw.go','1');var l=document.documentElement.lang,s=localStorage;if(!s.getItem('ponyworld.lang')||(l!='en'&&s.getItem('ponyworld.site')!=l))pwL(l)}catch(e){}}try{sessionStorage.setItem('pw.go','1');var i=new URLSearchParams(location.search).get('inv');if(i&&/^[^<>\\s]{3,16}$/.test(i)){localStorage.setItem('ponyworld.inv',i);history.replaceState(null,'',location.pathname+location.hash)}}catch(e){}function pwF(){if(window.pwf||(navigator.connection||{}).saveData)return;pwf=1;fetch('/play/').then(function(r){return r.text()}).then(function(t){(t.match(/modulepreload\" href=\"[^\"]+/g)||[]).forEach(function(m){fetch('/play/'+m.slice(21),{priority:'low'}).catch(function(){})})}).catch(function(){})}addEventListener('load',function(){setTimeout(pwF,1500)});"
# pwF hämtar spelets kod i lugn och ro medan man läser på hemsidan, så att spelet startar fortare när man trycker på Spela nu. Inte för den som sparar data.
# Den som kommer utifrån till ponyria.com hamnar på sitt eget språk: det man valt tidigare, annars webbläsarens. Engelska om språket inte finns.
# Den som kommer från en annan sida på sajten (till exempel genom att välja English) får stanna på engelskan. Undersidorna skickar aldrig vidare.
AUTO = "try{if(document.referrer.indexOf(location.origin+'/')!=0){var l=localStorage.getItem('ponyworld.lang')||(navigator.language||'en').toLowerCase().slice(0,2);if(l=='nb'||l=='nn')l='no';if(/^(" + '|'.join(l for l in T if l != 'en') + ")$/.test(l))location.replace('/'+l+'/'+location.search+location.hash)}}catch(e){}"
def playBtn(t): return f'<a class="play" href="{PLAY}" onclick="{GO}" aria-label="{e(t["playSub"])}">{ICON}{e(t["play"])}</a>'
def footer(L, t):
    d = '/' + D(L)
    g = ''.join(f'<a href="{d}{p[0]}">{e(p[1])}</a>' for p in t['pages'] if p[5] != 'gaits'); gu = ''.join(f'<a href="{d}{p[0]}">{e(p[1])}</a>' for p in t['pages'] if p[5] == 'gaits')
    return f'<footer><div class="wrap"><div class="cols"><div>{logo(d)}<a href="{PLAY}" onclick="{GO}">{e(t["play"])}</a></div><div><h3>{e(t["fGames"])}</h3>{g}</div>' + (f'<div><h3>{e(t["fGuides"])}</h3>{gu}</div>' if gu else '') + f'<div><h3>{e(t["fLang"])}</h3>{langs(L, False)}</div></div><small>{e(t["rights"])} {e(t["pilot"])} <a href="{site_privacy.link(L)}">{e(site_privacy.LABEL[L])}</a>{site_tag.button(L)}</small></div></footer>{site_tag.box(L, site_privacy.link(L))}</body></html>'
for L, t in T.items(): t['L'] = L
urls = []
for L, t in T.items():
    d = D(L); os.makedirs(OUT + '/' + d, exist_ok=True); home = '/' + d
    ld = {'@context': 'https://schema.org', '@type': 'VideoGame', 'name': 'Ponyria', 'url': f'{SITE}/{d}', 'description': t['desc'], 'genre': ['Horse game', 'Simulation'], 'gamePlatform': ['Web browser', 'Mobile', 'Desktop'], 'applicationCategory': 'Game', 'operatingSystem': 'Any', 'isAccessibleForFree': True, 'inLanguage': list(T), 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'SEK'}, 'image': f'{SITE}/img/hero.jpg'}
    # Google läser sajtens namn härifrån, på startsidan i roten.
    site = '' if d else '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@type': 'WebSite', 'name': 'Ponyria', 'alternateName': 'ponyria.com', 'url': f'{SITE}/'}) + '</script>'
    fq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in t['faq']]}
    rows = ''.join(f'<div class="row"><div class="pic"><img src="/img/{im}.jpg" alt="{e(h)}" width="1400" height="788" loading="lazy"></div><div><h2>{e(h)}</h2><p>{e(p)}</p></div></div>' for im, h, p in t['rows'])
    shoes = ''.join(f'<div class="shoe" style="--c:{c}"><i></i><b>{v}</b><span>{e(n)}</span></div>' for v, n, c in t['shoes'])
    faq = ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in t['faq'])
    page = head(L, t['title'], t['desc'], d, None) + site + f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(fq, ensure_ascii=False)}</script></head><body>' \
      + f'<div class="sub"><div class="top">{logo(home)}<nav class="langs"><a class="hide-s" href="{home}{t["pages"][0][0]}">{e(t["pages"][0][1])}</a>{langs(L, True)}</nav></div></div><header class="hero">{HERO}<div class="in"><h1>{e(t["h1"])}</h1>{playBtn(t)}</div></header>' \
      + f'<main><section><div class="wrap rows">{rows}</div></section><section style="padding-top:0"><div class="wrap"><h2 class="sec">{e(t["shoesH"])}</h2><p class="lead">{e(t["shoesP"])}</p><div class="shoes">{shoes}</div></div></section>' \
      + f'<section class="band"><div class="wrap"><h2>{e(t["bandH"])}</h2>{playBtn(t)}</div></section><section style="padding-bottom:0"><div class="wrap"><nav class="more" aria-label="{e(t["fGames"])}">{"".join(f'<a href="{home}{p[0]}">{e(p[1])}</a>' for p in t["pages"])}</nav></div></section><section><div class="wrap"><h2 class="sec">{e(t["faqH"])}</h2><div class="faq">{faq}</div><span class="note">{e(t["pilot"])}</span></div></section></main>' + footer(L, t)
    open(f'{OUT}/{d}index.html', 'w').write(page); urls.append(d)
    extra = [(p[0], '', p[1], p[2], p[3], 'privacy') for p in [site_privacy.PRIVACY.get(L)] if p]
    for fn, short, title, desc, body, slot in t['pages'] + extra:
        b = ''
        for kind, c in body:
            b += playBtn(t) if kind == 'play' else '<ul>' + ''.join(f'<li>{e(i)}</li>' for i in c) + '</ul>' if kind == 'ul' else f'<{kind}>{e(c)}</{kind}>'
        pg = head(L, title, desc, d + fn, slot) + f'</head><body><div class="sub"><div class="top">{logo(home)}<nav><a href="{PLAY}" onclick="{GO}">{e(t["play"])}</a></nav></div></div><main><article style="padding-top:48px">{b}<p><a href="{home}">← Ponyria</a></p></article></main>' + footer(L, t)
        open(f'{OUT}/{d}{fn}', 'w').write(pg); urls.append(d + fn)
open(OUT + '/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}/{u}</loc></url>\n' for u in urls) + '</urlset>\n')
open(OUT + '/robots.txt', 'w').write(''.join(f'User-agent: {a}\nAllow: /\n\n' for a in ['*', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended']) + f'Sitemap: {SITE}/sitemap.xml\n')
en = T['en']
open(OUT + '/llms.txt', 'w').write(f'# Ponyria\n\n> {en["desc"]}\n\nPonyria is a free 3D horse game played in the web browser on phone, tablet and computer, for ages 10 and up. No download and no real-money purchases. Available in ' + ', '.join(NAMES[l] for l in T) + f'.\n\n## Facts\n\n' + ''.join(f'- {q} {a}\n' for q, a in en['faq']) + '\n## Pages\n\n' + f'- [Play]({SITE}/play/)\n' + ''.join(f'- [{p[1]}]({SITE}/{D('en')}{p[0]}): {p[3]}\n' for p in en['pages']))
# Gamla adresser: svenskan låg i roten och engelskan under /en/ fram till 31/12 2026. GitHub Pages kan inte skicka vidare på riktigt,
# så varje gammal adress har en liten sida som leder till den nya och tar med det som står efter ? (till exempel en inbjudan).
def moved(old, new):
    to = '/' + new
    os.makedirs(os.path.dirname(f'{OUT}/{old}') or OUT, exist_ok=True)
    assert old not in urls, old
    open(f'{OUT}/{old}', 'w').write(f'<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>Ponyria</title><link rel="canonical" href="{SITE}{to}"><script>location.replace("{to}"+location.search+location.hash)</script><meta http-equiv="refresh" content="0; url={to}"></head><body><a href="{to}">Ponyria</a></body></html>\n')
def files(l): return [p[0] for p in T[l]['pages']] + ([site_privacy.PRIVACY[l][0]] if l in site_privacy.PRIVACY else [])
moved('en/index.html', '')
for fn in files('en'): moved('en/' + fn, fn)
for fn in files('sv'): moved(fn, 'sv/' + fn)
print(len(urls), 'pages')

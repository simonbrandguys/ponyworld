# Bygger Ponyworlds hemsida: startsida och undersidor på svenska och engelska, med hreflang, sitemap och strukturerad data.
# Kör: python3 site.py <mapp> <adress till spelet> <sajtens adress>
import sys, json, html, os
OUT, PLAY, SITE = sys.argv[1], sys.argv[2], sys.argv[3].rstrip('/')
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Nunito:wght@600;700;800&display=swap" rel="stylesheet">'
ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.5v17a1 1 0 0 0 1.5.86l14-8.5a1 1 0 0 0 0-1.72l-14-8.5A1 1 0 0 0 6 3.5z"/></svg>'
T = {
 'sv': dict(home='index.html', other='en/index.html', otherName='English', play='Spela nu', playSub='Spela Ponyworld gratis',
  title='Ponyworld – gratis hästspel online i 3D', desc='Rid fritt i en öppen värld, hoppa hinder, sköt om din häst och träffa andra ryttare. Gratis i webbläsaren på mobil och dator, utan nedladdning.',
  h1='Din häst. Din värld.', sub='Ett gratis hästspel i 3D som du spelar direkt i webbläsaren. Rid vart du vill, hoppa hinder och ta hand om din egen häst.',
  facts=['Gratis', 'Ingen nedladdning', 'Mobil och dator'],
  rows=[('jump','Rid, trava, galoppera och hoppa','Håll in hoppknappen och släpp i rätt ögonblick. Ett perfekt hopp ger mest poäng, och flera felfria i rad ger ännu mer. Det finns hinderbana, travbana, terränghinder och staket att flyga över.'),
        ('care','En häst som är din','Borsta, mata, duscha och kratsa hovarna. Hästen spetsar öronen när den är glad och lägger dem bakåt när något gick snett. Välj päls, mönster, man, sadel och schabrak precis som du vill.'),
        ('lake','En hel värld att upptäcka','Skog, sjö, fjäll, blomsteräng och en gammal kvarn. Simma över sjön, följ ridlederna, hitta hemliga platser och fyll samlarboken med fjädrar, svampar och blommor.'),
        ('together','Rid tillsammans','Se andra ryttare i samma värld, vinka, dansa, låt hästen stegra och följ efter en kompis med ett tryck. Chatten tar bort fula ord, telefonnummer och länkar.')],
  shoesH='Samla hästskor, öppna Pony Box', shoesP='Hästskor dyker upp på nya ställen var femtonde minut. Färgen visar värdet, och de mest värdefulla ligger på svåra platser. Byt dem mot en Pony Box med allt från nya färger till en guldhäst. Hästskor går inte att köpa för pengar.',
  shoes=[('1','Silver','#b9bfc8'),('3','Guld','#e0a92b'),('5','Blå','#3f8fe0'),('10','Lila','#a25ce0'),('50','Regnbåge','#ff5fa8')],
  bandH='Sadla upp. Det tar tio sekunder.', faqH='Vanliga frågor',
  faq=[('Kostar Ponyworld något?','Nej. Spelet är gratis och det finns inget att köpa för riktiga pengar.'),
       ('Behöver jag ladda ner något?','Nej. Spelet körs i webbläsaren på mobil, surfplatta och dator. Tryck på Spela nu så startar det.'),
       ('Hur gammal ska man vara?','Spelet är gjort för dig som är mellan 10 och 18 år och tycker om hästar.'),
       ('Kan jag spela med kompisar?','Ja. Du ser andra ryttare i världen, kan skicka hälsningar och emotes, följa efter varandra och spara stallkompisar med användarnamn.'),
       ('Är chatten säker?','Chatten tar automatiskt bort fula ord, telefonnummer, länkar och namn på andra appar, och du kan tysta en ryttare eller stänga av chatten helt. Berätta aldrig vad du heter på riktigt eller var du bor.'),
       ('Sparas min häst?','Ja. Du väljer ett användarnamn, och din häst, dina saker och dina rekord sparas på kontot.')],
  pilot='Ponyworld är i pilotversion. Mer kommer.', fGames='Hästspel', fGuides='Guider', fLang='Språk', rights='Ponyworld är ett gratis hästspel för webbläsaren.',
  pages=[('hastspel-online.html','Hästspel online','Hästspel online – rid fritt i 3D direkt i webbläsaren','Letar du efter ett hästspel online? I Ponyworld rider du i en öppen 3D-värld direkt i webbläsaren, gratis och utan nedladdning.',
    [('h1','Hästspel online som du spelar direkt'),('p','Ponyworld är ett hästspel online i 3D. Du behöver inte installera något: öppna sidan, välj ett användarnamn och ge din häst ett namn, så sitter du i sadeln inom några sekunder. Spelet fungerar på mobil, surfplatta och dator.'),('play',''),
     ('h2','Vad gör man i spelet?'),('ul',['Rider fritt i skritt, trav och galopp i en stor öppen värld','Hoppar hinder där tajmingen avgör hur högt hästen går','Sköter om hästen: borstar, matar, duschar och kratsar hovar','Samlar hästskor i fem färger och öppnar Pony Box','Träffar andra ryttare, skickar emotes och rider tillsammans']),
     ('h2','Varför ett hästspel i webbläsaren?'),('p','Ett spel som startar direkt går att spela var som helst: hemma på datorn, på mobilen i bilen eller på surfplattan hos en kompis. Din häst följer med, eftersom allt sparas på ditt konto och inte på enheten.'),
     ('h2','För vem är Ponyworld?'),('p','Spelet är gjort för dig mellan 10 och 18 år. Det är lätt att börja: på mobil styr du med en spak där ett litet drag är skritt och ett fullt drag är galopp. På dator rider du med W, A, S och D.')]),
   ('gratis-hastspel.html','Gratis hästspel','Gratis hästspel – ingen nedladdning, inga köp','Ponyworld är ett gratis hästspel utan nedladdning och utan köp för riktiga pengar. Allt i spelet tjänar du genom att rida och utforska.',
    [('h1','Ett gratis hästspel, på riktigt'),('p','Många spel kallar sig gratis men säljer sedan det roliga. I Ponyworld finns inget att köpa för riktiga pengar. Nya färger, mönster och utrustning låser du upp med hästskor, och hästskor hittar du bara genom att rida ut i världen.'),('play',''),
     ('h2','Så tjänar du saker i spelet'),('ul',['Hästskor dyker upp på nya ställen var femtonde minut','Silver är värd 1, guld 3, blå 5, lila 10 och regnbåge 50','För 25 hästskor öppnar du en Pony Box','Chanserna för varje nivå står utskrivna i spelet','Saker du redan har kommer aldrig igen']),
     ('h2','Vad ingår från början?'),('p','Du får en egen häst, hela världen att rida i, hinderbanan, travbanan, ridlederna och stallet med alla stationer. Ingenting av det är låst.'),
     ('h2','Behöver jag ett konto?'),('p','Du väljer ett användarnamn som bara är ditt. Det räcker för att din häst, dina saker och dina rekord ska sparas.')]),
   ('gangarter.html','Hästens gångarter','Hästens gångarter: skritt, trav och galopp förklarade','Skritt, trav och galopp: så rör sig hästen i varje gångart, hur fort det går och hur du känner skillnaden i sadeln.',
    [('h1','Hästens gångarter: skritt, trav och galopp'),('p','En häst har tre grundgångarter. De skiljer sig i takt, alltså i vilken ordning hovarna sätts i marken, och i fart.'),
     ('h2','Skritt'),('p','Skritten är fyrtaktig. Hästen sätter ner en hov i taget och har alltid minst två hovar i marken. Det är den lugnaste gångarten, runt 6 kilometer i timmen, och den du värmer upp och varvar ner i.'),
     ('h2','Trav'),('p','Traven är tvåtaktig. Hovarna rör sig i diagonala par: vänster fram tillsammans med höger bak, och tvärtom. Mellan stegen svävar hästen en kort stund. Många ryttare rider lätt i trav, vilket betyder att de reser sig ur sadeln vartannat steg. Farten ligger ofta runt 12 till 15 kilometer i timmen.'),
     ('h2','Galopp'),('p','Galoppen är tretaktig med ett svävmoment efter de tre stegen. Den känns som en gungande rörelse. En samlad galopp går i ungefär 20 kilometer i timmen, och en häst som sträcker ut kan gå betydligt fortare.'),
     ('h2','Prova gångarterna själv'),('p','I Ponyworld byter du gångart när du vill. Hästen behöver trav eller galopp för att hoppa, och blir trött om den får galoppera för länge utan vila.'),('play','')])]),
 'en': dict(home='index.html', other='../index.html', otherName='Svenska', play='Play now', playSub='Play Ponyworld for free',
  title='Ponyworld – free online horse game in 3D', desc='Ride freely in an open world, jump fences, care for your horse and meet other riders. Free in your browser on mobile and desktop, no download.',
  h1='Your horse. Your world.', sub='A free 3D horse game you play right in your browser. Ride wherever you like, jump fences and care for your very own horse.',
  facts=['Free', 'No download', 'Mobile and desktop'],
  rows=[('jump','Walk, trot, canter and jump','Hold the jump button and let go at the right moment. A perfect jump scores the most, and several clear jumps in a row score even more. There is a jumping course, a track, cross-country fences and paddock rails to fly over.'),
        ('care','A horse that is yours','Brush, feed, wash and pick the hooves. Your horse pricks its ears when it is happy and pins them back when something went wrong. Choose coat, pattern, mane, saddle and pad exactly the way you like.'),
        ('lake','A whole world to explore','Forest, lake, mountain, flower meadow and an old mill. Swim across the lake, follow the trails, find secret places and fill your collection with feathers, mushrooms and flowers.'),
        ('together','Ride together','See other riders in the same world, wave, dance, make your horse rear and follow a friend with one tap. The chat removes bad words, phone numbers and links.')],
  shoesH='Collect horseshoes, open the Pony Box', shoesP='Horseshoes pop up in new places every fifteen minutes. The colour shows the value, and the most valuable ones hide in hard places. Trade them for a Pony Box with anything from new colours to a golden horse. Horseshoes cannot be bought for money.',
  shoes=[('1','Silver','#b9bfc8'),('3','Gold','#e0a92b'),('5','Blue','#3f8fe0'),('10','Purple','#a25ce0'),('50','Rainbow','#ff5fa8')],
  bandH='Saddle up. It takes ten seconds.', faqH='Common questions',
  faq=[('Does Ponyworld cost anything?','No. The game is free and there is nothing to buy for real money.'),
       ('Do I need to download anything?','No. The game runs in the browser on phones, tablets and computers. Press Play now and it starts.'),
       ('How old should I be?','The game is made for horse lovers between 10 and 18.'),
       ('Can I play with friends?','Yes. You see other riders in the world, can send greetings and emotes, follow each other and save stable friends by username.'),
       ('Is the chat safe?','The chat automatically removes bad words, phone numbers, links and names of other apps, and you can mute a rider or turn chat off completely. Never share your real name or where you live.'),
       ('Is my horse saved?','Yes. You choose a username, and your horse, your things and your records are saved on the account.')],
  pilot='Ponyworld is in pilot. More is coming.', fGames='Horse games', fGuides='Guides', fLang='Language', rights='Ponyworld is a free horse game for the browser.',
  pages=[('horse-games-online.html','Horse games online','Horse games online – ride freely in 3D in your browser','Looking for a horse game online? In Ponyworld you ride in an open 3D world right in your browser, free and with no download.',
    [('h1','A horse game online you can play right away'),('p','Ponyworld is an online horse game in 3D. There is nothing to install: open the page, choose a username and name your horse, and you are in the saddle within seconds. It works on phones, tablets and computers.'),('play',''),
     ('h2','What do you do in the game?'),('ul',['Ride freely at walk, trot and canter in a large open world','Jump fences where your timing decides how high the horse goes','Care for your horse: brush, feed, wash and pick hooves','Collect horseshoes in five colours and open the Pony Box','Meet other riders, send emotes and ride together']),
     ('h2','Why a horse game in the browser?'),('p','A game that starts instantly can be played anywhere: on the computer at home, on your phone in the car or on a tablet at a friend\'s house. Your horse comes along, because everything is saved on your account and not on the device.'),
     ('h2','Who is Ponyworld for?'),('p','The game is made for ages 10 to 18. It is easy to start: on a phone you steer with a stick, where a small pull is walk and a full pull is canter. On a computer you ride with W, A, S and D.')]),
   ('free-horse-games.html','Free horse games','Free horse game – no download, no purchases','Ponyworld is a free horse game with no download and no real-money purchases. Everything in the game is earned by riding and exploring.',
    [('h1','A free horse game, for real'),('p','Many games call themselves free and then sell the fun parts. In Ponyworld there is nothing to buy for real money. You unlock new colours, patterns and tack with horseshoes, and you only find horseshoes by riding out into the world.'),('play',''),
     ('h2','How you earn things'),('ul',['Horseshoes pop up in new places every fifteen minutes','Silver is worth 1, gold 3, blue 5, purple 10 and rainbow 50','For 25 horseshoes you open a Pony Box','The chances for each level are shown in the game','Things you already have never come again']),
     ('h2','What is included from the start?'),('p','You get your own horse, the whole world to ride in, the jumping course, the track, the trails and the stable with all its stations. None of it is locked.'),
     ('h2','Do I need an account?'),('p','You choose a username that is only yours. That is all it takes for your horse, your things and your records to be saved.')]),
   ('horse-gaits.html','Horse gaits','Horse gaits explained: walk, trot and canter','Walk, trot and canter: how a horse moves in each gait, how fast it goes and how you feel the difference in the saddle.',
    [('h1','Horse gaits: walk, trot and canter'),('p','A horse has three basic gaits. They differ in rhythm, meaning the order in which the hooves touch the ground, and in speed.'),
     ('h2','Walk'),('p','The walk has four beats. The horse sets down one hoof at a time and always has at least two hooves on the ground. It is the calmest gait, around 6 kilometres an hour, and the one you warm up and cool down in.'),
     ('h2','Trot'),('p','The trot has two beats. The hooves move in diagonal pairs: left front with right hind, and the other way round. Between steps the horse is briefly in the air. Many riders rise to the trot, lifting out of the saddle on every other step. The speed is often around 12 to 15 kilometres an hour.'),
     ('h2','Canter'),('p','The canter has three beats followed by a moment of suspension. It feels like a rocking motion. A collected canter is about 20 kilometres an hour, and a horse that stretches out can go a good deal faster.'),
     ('h2','Try the gaits yourself'),('p','In Ponyworld you change gait whenever you like. The horse needs trot or canter to jump, and gets tired if it canters too long without a rest.'),('play','')])]) }
e = html.escape
def head(L, title, desc, path, up):
    alt = ''.join(f'<link rel="alternate" hreflang="{l}" href="{SITE}/{"" if l=="sv" else "en/"}">' for l in T) + f'<link rel="alternate" hreflang="x-default" href="{SITE}/en/">' if path.endswith('index.html') else ''
    return f'<!DOCTYPE html>\n<html lang="{L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{SITE}/{path.replace("index.html","")}">{alt}<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:type" content="website"><meta property="og:image" content="{SITE}/img/hero.jpg">{FONTS}<link rel="stylesheet" href="{up}css/site.css">'
def playBtn(t): return f'<a class="play" href="{PLAY}" aria-label="{e(t["playSub"])}">{ICON}{e(t["play"])}</a>'
def footer(L, t, up):
    pre = up if L == 'sv' else ''
    g = ''.join(f'<a href="{p[0]}">{e(p[1])}</a>' for p in t['pages'][:2]); gu = ''.join(f'<a href="{p[0]}">{e(p[1])}</a>' for p in t['pages'][2:])
    return f'<footer><div class="wrap"><div class="cols"><div><h3>Ponyworld</h3><a href="{t["home"]}">Ponyworld</a><a href="{PLAY}">{e(t["play"])}</a></div><div><h3>{e(t["fGames"])}</h3>{g}</div><div><h3>{e(t["fGuides"])}</h3>{gu}</div><div><h3>{e(t["fLang"])}</h3><a href="{t["other"]}" hreflang="{"en" if L=="sv" else "sv"}">{t["otherName"]}</a></div></div><small>{e(t["rights"])} {e(t["pilot"])}</small></div></footer></body></html>'
os.makedirs(OUT + '/en', exist_ok=True); urls = []
for L, t in T.items():
    d = '' if L == 'sv' else 'en/'; up = '' if L == 'sv' else '../'
    ld = {'@context': 'https://schema.org', '@type': 'VideoGame', 'name': 'Ponyworld', 'url': f'{SITE}/{d}', 'description': t['desc'], 'genre': ['Horse game', 'Simulation'], 'gamePlatform': ['Web browser', 'Mobile', 'Desktop'], 'applicationCategory': 'Game', 'operatingSystem': 'Any', 'inLanguage': ['sv', 'en'], 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'SEK'}, 'image': f'{SITE}/img/hero.jpg'}
    fq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in t['faq']]}
    rows = ''.join(f'<div class="row"><div class="pic"><img src="{up}img/{im}.jpg" alt="{e(h)}" width="1400" height="788" loading="lazy"></div><div><h2>{e(h)}</h2><p>{e(p)}</p></div></div>' for im, h, p in t['rows'])
    shoes = ''.join(f'<div class="shoe" style="--c:{c}"><i></i><b>{v}</b><span>{e(n)}</span></div>' for v, n, c in t['shoes'])
    faq = ''.join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q, a in t['faq'])
    page = head(L, t['title'], t['desc'], d + 'index.html', up) + f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script><script type="application/ld+json">{json.dumps(fq, ensure_ascii=False)}</script></head><body>' \
      + f'<header class="hero"><div class="top"><a class="logo" href="{t["home"]}">Ponyworld</a><nav><a class="hide-s" href="{t["pages"][0][0]}">{e(t["pages"][0][1])}</a><a href="{t["other"]}">{t["otherName"]}</a></nav></div><img src="{up}img/hero.jpg" alt="" width="1400" height="788"><div class="in"><h1>{e(t["h1"])}</h1><p>{e(t["sub"])}</p>{playBtn(t)}<ul class="facts">{"".join(f"<li>{e(f)}</li>" for f in t["facts"])}</ul></div></header>' \
      + f'<main><section><div class="wrap rows">{rows}</div></section><section style="padding-top:0"><div class="wrap"><h2 class="sec">{e(t["shoesH"])}</h2><p class="lead">{e(t["shoesP"])}</p><div class="shoes">{shoes}</div></div></section>' \
      + f'<section class="band"><div class="wrap"><h2>{e(t["bandH"])}</h2>{playBtn(t)}</div></section><section><div class="wrap"><h2 class="sec">{e(t["faqH"])}</h2><div class="faq">{faq}</div><span class="note">{e(t["pilot"])}</span></div></section></main>' + footer(L, t, up)
    open(f'{OUT}/{d}index.html', 'w').write(page); urls.append(d)
    for fn, short, title, desc, body in t['pages']:
        b = ''
        for kind, c in body:
            b += playBtn(t) if kind == 'play' else '<ul>' + ''.join(f'<li>{e(i)}</li>' for i in c) + '</ul>' if kind == 'ul' else f'<{kind}>{e(c)}</{kind}>'
        pg = head(L, title, desc, d + fn, up) + f'</head><body><div class="sub"><div class="top"><a class="logo" href="{t["home"]}">Ponyworld</a><nav><a href="{PLAY}">{e(t["play"])}</a></nav></div></div><main><article style="padding-top:48px">{b}<p><a href="{t["home"]}">← Ponyworld</a></p></article></main>' + footer(L, t, up)
        open(f'{OUT}/{d}{fn}', 'w').write(pg); urls.append(d + fn)
open(OUT + '/sitemap.xml', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}/{u}</loc></url>\n' for u in urls) + '</urlset>\n')
open(OUT + '/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
print(len(urls), 'pages')

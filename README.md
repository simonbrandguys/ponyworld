# Ponyria

Ett hästspel i 3D som körs direkt i webbläsaren, på både mobil och dator. Det här är en första spelbar pilot.

## Vad som finns

- Ridning i halt, skritt, trav och galopp
- Åtta höjder runt om i mitten: klippor, avsatser, raviner och trädgrupper (`js/backar.js`, `js/backarview.js`)
- Hopp som laddas: håll in knappen och släpp mitt i ringen för högsta hoppet. Felfria hopp ger poäng
- Laddning: three.js ligger i `assets/three/`, alla moduler förladdas (`tools/forladda.py`), världen byggs i steg med en stapel som rör sig, och första bilden ritas när grafiken är färdigbyggd
- Full fart: håll spaken längst ut, eller W eller Shift, i två sekunder i galopp så springer hästen drygt 40 procent fortare
- Hoppa stillastående: hästen hoppar rakt upp där den står. Är det ett staket eller hinder precis framför tar den sats och hoppar över
- Luftfärd: från kanter och klippor upp till 14 meter (20 ner i djupt vatten) flyger hästen fritt, och mer än
  1,1 sekunder i luften ger poäng. Gränserna står överst under Luftfärd i `js/game.js`
- Skuggor från det som står still: kullar, klippor och hus skuggar landskapet på några hundra meters håll. Kartorna sparas mellan bilderna och ritas om lite i taget (`js/fjarr.js`), så den vanliga skuggkartan ritar bara det som rör sig
- Ojämn mark och levande snö: vågor, tuvor och gropar med riktig höjd som mjuknar mot vägar, hus och vatten, ritade i ett fint lager runt spelaren (`js/tacke.js`). Snön ligger i vindformade drivor, trycks ner av hovar och fötter och yr upp när man rider (`js/sno.js`). Träd och stenar blir vita när det snöar. Bara det som syns ritas, och på håll har mark och stenar enklare former men samma ljus (`glesa` i `js/urval.js`)
- Dimma som lägger sig i dalar och sänkor, tätast på morgonen och kvällen (`js/dalar.js`), och skuggor från tuvor och drivor när solen står lågt (`SKUGG_GLSL` i `js/tacke.js`)
- När hästen står still och i menyer ritas 30 bilder per sekund i stället för 60, för att spara batteri (`lugn` i `js/main.js`)
- Färgsättningen Gyllene timme ligger i `js/farg.js`. Lägg till `?farg=gammal` i adressen för att jämföra med de tidigare färgerna
- En startby med hus för allt hästen behöver: putsplats och butik vid stallet, tvättstall, foderbod, sadelmakare, hovslagare och veterinär
- Tre stugor att gå in i
- Tre kameravyer: långt ifrån, nära och ryttarens ögon, plus närbild vid skötsel
- Högt gräs som vajar och viker undan, fåglar som lyfter, och mönster på hästens päls
- En avgränsad värld på knappt 2 km²: stall, hage, hinderbana, travbana, terrängbana, skog, sjö, bäck med bro, blomsteräng med kvarn, utsiktshöjd och ett fjäll med snö på toppen
- Avsittning till fots: klappa, mata och borsta hästen
- Äta gräs: där gräset är högt kan hästen beta, både med ryttare och bredvid. Det ger energi, och gräset blir kort där den har ätit. Siffrorna står i `BETE` i `js/main.js`
- Hästarna i hagen och Fölhagen går att klappa och ge morötter
- Val av utseende på häst, utrustning och ryttare
- Tidtagning på hinderbanan och travbanan, med rekord
- Tolv gyllene hästskor som göms på nya platser varje dag och låser upp utrustning
- Saker att upptäcka: 14 djur i ridboken som räknas när man sett dem på nära håll, fyra hemligheter som bara händer ibland (kvällssol, dimma, ebb, snö). Hästens tankar som ledtråd är avstängda tills vidare (`TANKAR_PA` i `js/upptack.js`)
- Åtta sällsynta vildhästar som bara visar sig ibland, med hovspår att följa och en sida var i ridboken
- Band till hästen som växer utan tak
- Konto med unikt användarnamn där allt sparas
- Hem-knappen: flyttar spelaren och hästen direkt till det egna stallet, var i världen de än är
- 27 emotes till fots och till häst (tio har alla från början, resten köps för hästskor eller hittas i världen), från att buga och slänga en kyss till bakåtvolt, käpphäst och att stå på hästryggen. Knapp 1 på datorn, pratbubblan på mobilen
- Samridning: andra som har spelet öppet samtidigt syns i världen

## Köra spelet lokalt

Spelet är vanliga webbfiler utan byggsteg. Starta en enkel webbserver i mappen och öppna sidan:

```
npx serve .
```

3D-biblioteket Three.js laddas från jsDelivr, så en internetanslutning behövs.

## Filer

| Fil | Innehåll |
| --- | --- |
| `index.html` | Sidan, utseendet på knappar och paneler |
| `js/main.js` | Startar spelet och kopplar ihop allt: grafik, styrning, meny, kamera |
| `assets/ui.css` | Utseendet på startskärmen, allt som ligger ovanpå spelet och alla menysidor. Måtten är i rem, och 1 rem växer med skärmen |
| `js/icons.js` | Ikonerna. De flesta kommer från Phosphor Icons (MIT-licens), ryktverktygen och några till är egna |
| `assets/ting/` | En bild på varje sak man kan välja och köpa. Görs av `tools/ting/bilder.mjs`, som ska köras när en sak har lagts till i `js/data.js` |
| `assets/karta.webp` | Bilden under kartan i menyn |
| `js/game.js` | Spelreglerna: ridning, hopp, skötsel, banor, hästskor |
| `js/world.js` | Terräng, platser, träd, staket, hinder, himmel och ljus |
| `js/land.js` | Landskapet runt mitten: form och regler för floden, klyftan, myren, kusten, tidvattnet, vulkanen och kratern |
| `js/landview.js` | Det som syns av landskapet: vattenytor, vattenfall, broar, spänger, fyr, rök och stenar |
| `js/wild.js` | Kullarna, åkrarna, blomsterfälten, dammarna och höladornas platser: regler som resten av världen frågar |
| `js/wildview.js` | Det som syns av dem: gärdsgårdar, stenmurar, hölador och hässjor |
| `js/urval.js` | Väljer ut det som kan synas i bild, så att telefonen slipper räkna på resten. Stora ytor delas i rutor, delar med samma material slås ihop, och det som står still ses över mer sällan. Bara skuggor som kan falla in i bilden ritas |
| `js/forbered.js` | Bygger grafikkortets program och laddar upp bilder i små steg bakom startskärmen, så att spelet inte hackar till när något nytt syns |
| `js/matning.js` | Mättest för grafiken: öppna spelet med `?test=grafik` för att se vad som är tungt på en viss telefon |
| `js/trad.js` | Träden och buskarna nära: bark, löv, vind och tre detaljnivåer |
| `js/fartrees.js` | Träden på håll, sedda från alla håll och ovanifrån, och kartan över trädens skuggor |
| `js/sites.js` | Ruinerna, grottorna, tornen, rastplatserna och de hemliga platserna: form, regler och väggar |
| `js/sitesview.js` | Det som syns av platserna: murar, grottgångar, torn, vrak och lyktan på sadeln |
| `js/farms.js` | Gårdarna i de fyra byarna och i startbyn Solbacka: husens lägen, mått, väggar, staket och utseende |
| `js/spots.js` | Uträknade vägar till platserna och lägen för hästskorna ute i områdena |
| `js/interiors.js` | Inredningen i stugorna |
| `js/vildhast.js` | De åtta sällsynta vildhästarna: när de visar sig, och hovspåren som leder dit |
| `js/fol.js` | Föl: vad fölet ärver av sina två föräldrar, när det föds och hur det växer efter klockan |
| `js/upptack.js` | Regler för djuren i samlarboken, de fyra hemligheterna och hästens tankar |
| `js/upptackview.js` | Det som syns av dem: ugglor, silversko, glasflöte, hovspår och norrsken |
| `js/birds.js` | Fåglar som lyfter när man kommer nära |
| `js/horse.js` | Hästens modell och gångarter |
| `js/care.js` | Hästens skötsel: smuts, lera, glans, tovor och hovar, bara regler |
| `js/groom.js` | Ryktläget: närkamera, putslåda, redskap och hovar |
| `js/har.js` | Hästens hår och träns: man, lugg och svans av hårkort, tränset som riktiga remmar |
| `js/narbild.js` | Närbilderna när hästen får morot, hö, nya skor eller undersöks |
| `js/wash.js` | Tvätten: man styr slangen själv tills löddret är borta |
| `js/himmel.js` | Himlen och vattnet: moln med höjd, måne, stjärnor, vågor, skum och regnringar |
| `js/fyrverkeri.js` | Nyårsfyrverkerierna: när raketerna skjuts (samma för alla, ur klockan), gnistor, rök och sken. Tiden står i `FYR` överst, och efter den ritas och laddas inget |
| `js/pals.js` | Djurens kroppar och päls, och fåglarnas former |
| `js/signs.js` | Hästens språk och vanor: kliställe, vila, oro, gäspning |
| `js/hand.js` | Ryttarens handske, som håller i redskap och utrustning |
| `js/finale.js` | Avslutet när hästen är färdigryktad eller sadlad |
| `js/tacking.js` | Sadla på och av och lägga på täcke för hand |
| `js/tackmesh.js` | Formen på sadel, schabrak, gjord och täcke |
| `js/rider.js` | Ryttarens modell, kläder och rörelser |
| `js/talk.js` | Samtalet med hästen: väljer bland färdigskrivna repliker och tolkar det spelaren skriver |
| `js/talk_xx.js` | Hästens repliker, en fil per språk. Kontrollera dem med `node tools/check_talk.mjs` |
| `js/emoljud.js` | Ljuden till emotes: vad som låter och när |
| `js/emotes.js` | Emotes: listan, priserna och rörelserna. En ny läggs sist i listan, och får sin bild av `node tools/ting/bilder.mjs emote` |
| `js/social.js` | Väljaren för emotes, hälsningar och chatt med ordfilter |
| `js/i18n.js` | Språk: svenska och engelska |
| `js/data.js` | Allt som går att välja och låsa upp, samt sparningens innehåll |
| `js/save.js` | Konto och sparning |
| `js/net.js` | Samridning, och hur många som är online |
| `js/stenar.js` | Stenarna: solida med sin riktiga form, att stå på, gå in i, kliva över och gå under. Nya stenar läggs till med `addSten(geo, matrix)` |
| `js/krock.js` | Djurens kroppar: att man inte kan gå eller rida genom hästar och andra djur, och att djuren går runt en |
| `js/glide.js` | Gör andra ryttares rörelser jämna mellan lägena som servern skickar |
| `js/pathfind.js` | Vägen över öppen mark, runt staket och hus, till en annan ryttare |
| `js/audio.js` | Ljud |
| `js/util.js` | Matematik och slumptal |

## Konto och sparning

I piloten körs spelet som en sida i Claude. Kontot är då spelarens Claude-inloggning plus ett unikt
användarnamn, och speldatan sparas i sidans databas. Körs spelet någon annanstans sparas det i webbläsaren.
`js/save.js` är den enda filen som behöver bytas för en egen server med riktig inloggning.

## Hästmodellen

Hästen är en riktig modell med skelett och animationer (stå, skritt, galopp) som läses in från
`assets/horse.glb`. Filen kommer från gratisnivån av "Low-Poly Horses Pack" (ahmedamirdev på itch.io).
Den får användas i egna projekt, men licensen ger inte uttryckligen rätt att sprida filen vidare, så
den ligger inte i det här repot. Lägg filen `horse-04.glb` från paketet som `assets/horse.glb`.
Saknas filen används en enkel häst byggd av former i kod.

Spelet målar själv päls, mönster, strumpor, bläs, benskydd och träns på modellen i `js/horse.js`.

## Nästa steg

- Köpt eller beställd hästmodell för mer realism
- Egen webbplats och spelserver, så att spelare utan Claude-konto kan vara med
- Konton med vårdnadshavares samtycke för spelare under 13 år
- Fler områden, fler aktiviteter och inspelade ljud

## Modeller

Blommor och stenar i `assets/` kommer från Quaternius och är fria att använda (CC0 1.0).
Stenarna är omgjorda från OBJ till glTF.

Ryttarna (`rider_f`, `rider_m`) och frisyrerna (`hair_*`) kommer från Quaternius paket Universal Base
Characters (CC0 1.0). Filerna är rensade på material och texturer som spelet inte använder. Kläderna finns
inte i modellerna: spelet målar tröja, ridbyxor, stövlar och handskar direkt på kroppen i `js/rider.js`
och formar om bålen till en ledig tröja.

Träden och buskarna är gjorda med [ez-tree](https://github.com/dgreenheck/ez-tree) av Daniel Greenheck (MIT). Löv, bark och jord
(`lov_*`, `bark_*` och `mark_jord.webp`) bygger på bilderna i samma paket. `tools/trad/bake.mjs` bakar modellerna till `trad.bin`
och `trad.json`, och `tools/trad/bilder.py` gör bilderna.

### Den egna hästen

`tools/hast/bygg.sh` formar en egen häst från grunden: `form.py` beskriver kroppen i mått, `djup.py` gör djupkartan med ådror, veck och
muskler, och `modell.py` gör den till en spelmodell. Formen och ytan är egna. Skelettet och rörelserna för att stå och hoppa lånas
fortfarande från `docs/play/assets/horse2.glb`, så licensen för det paketet gäller tills även de är egna.

- **Pälsen:** `tools/hast/pals.py` målar hårstråna i `assets/pals.webp`. Shadern i `js/horse.js` (`PALS`) lägger bilden från sidan, uppifrån och framifrån, så att den fungerar på andra djur också. Stråna ligger bakåt på bålen, neråt på benen och framåt längs nosen.
- **Hovarna:** `js/hovar.js` sätter varje hov på marken eller stenen där den landar och håller den stilla tills den lyfts. Benet böjs, och kroppen höjs bara lite av låga stenar (`kliv` i `js/game.js`). `MARK.at` i `js/main.js` säger hur hög marken är.
- **Rörelserna:** `js/gang.js` räknar ut skritt, trav och galopp ur modellens egna benlängder. Tabellen `GANG` har steglängd, hur länge hoven står på marken, lyft och takt. En ny ras får egna rörelser av sig själv, och tabellen kan justeras per ras.
- **Ansiktet:** `leva()` i `js/horse.js` blinkar, andas, vidgar näsborrarna och flyttar blicken. Mer ansträngning ger tätare andning. Man och svans släpar efter med en enkel fjäder (`uSv`).
- **Utrustningen:** `js/utrustning.js` mäter ryggen och magen på modellen (`matKropp`) och bygger sadel, schabrak, gjord och träns efter måtten. Sömmar, läderkorn, vaddering och metall räknas ut i materialet (`utrMat`), utan extra bilder.
- **Raserna:** `js/ras.js` gör friesian, percheron, andalusian, haflinger, shetland och fölet (`fol`) av samma modell. Måtten för varje ras står i `RASER` (benens längd, halsen, huvudet, bredden, gångarterna och håret), och `formare` flyttar hud, skelett, hår, träns och sadel efter dem. Inget extra laddas ner. En ny ras är en ny rad i `RASER` och en i `OPTIONS.ras` i `js/data.js`. Hästens ras ligger i `look.ras`. Raserna går att välja när `VALJRAS` i `js/data.js` är på, och det är den bara på provsidan.
- **Luddet:** på grafiknivån hög ritas pälsen en gång till några millimeter utanför kroppen, men bara längs konturen (`LUDD` i `js/horse.js`). `KVAL` i `gang.js` säger vilken grafiknivå som gäller.
- **Skritten** är fyrtaktig: bakbenen har en egen klocka (`S.ah`) och frambenen en annan (`S.af`).

### Provversion

Större ändringar kan visas på `/prov/` innan de blir det vanliga spelet: lägg ändringarna i `js/` som `prov/grafik.patch` och nya filer
i `prov/js/` och `prov/assets/`. `tools/build_prov.sh` bygger då `docs/prov/` utan att röra `docs/play/`.
Finns ingen `prov/`-mapp leder `/prov/` till det vanliga spelet.

## Hemsidan

Mappen `site/` är spelets hemsida: en startsida med en stor Spela-knapp och undersidor för sök, på svenska
och engelska. Sidorna byggs av `tools/site.py`:

    python3 tools/site.py site /play/ https://din-adress.se

Första värdet är mappen, andra är adressen till spelet och tredje är sajtens egen adress, som används i
sitemap, hreflang och strukturerad data. Lägg hemsidan i roten på domänen och spelet under `/play/`.
Nya språk läggs till som en ny post i tabellen `T` överst i skriptet.

Engelska är standardspråket och ligger i roten (`/`). De andra språken ligger i var sin mapp, till exempel `/sv/`.
Den som öppnar `/` utifrån skickas till sitt valda språk eller webbläsarens språk, om det finns.
Gamla adresser (`/en/…` och de svenska sidorna i roten) har små sidor som leder vidare till de nya.

## Publicera med GitHub Pages

Mappen `docs/` är en färdig kopia av hemsidan med spelet under `play/`. Slå på GitHub Pages under
Settings → Pages, välj grenen `main` och mappen `/docs`. Sidan hamnar då på
https://simonbrandguys.github.io/ponyworld/.

Hästmodellen `assets/horse.glb` ligger inte i repot (se ovan), så den publicerade versionen visar den enkla
hästen tills filen läggs i `docs/play/assets/`.

## Servern

Mappen `server/` är spelets server för Cloudflare Workers. Varje värld är ett Durable Object med högst
200 ryttare. Servern skickar ryttarnas lägen vidare inom världen och kör ordfiltret på chatten.
Det som skrivs i chatten går till alla som är inne, även i andra världar och i stallen. De 24 närmaste
ryttarna skickas i full takt, resten bara med namn och plats var 2,5 sekund. Spelet ritar de närmaste: 6, 10 eller
14 beroende på grafiknivå. `node server/test/load.mjs` provar en lokal server med låtsasspelare, och `node server/test/chat.mjs` provar chatten.
`server/src/filter.js` är en kopia av `js/filter.js` och ska uppdateras när filtret ändras.

Lägg upp servern:

    cd server
    npm install
    npx wrangler login
    npx wrangler deploy

Skriv sedan in adressen som visas, till exempel `https://ponyworld-server.dittnamn.workers.dev`,
i `js/config.js` och bygg om testsidan med `tools/build_docs.sh <lösenord>`.

### Mejl om nya spelare och speltid

När någon skapar ett konto skickar servern ett mejl till adressen i `MAIL_TO` (`server/wrangler.jsonc`) med
användarnamnet och en länk till `/stats`, en lösenordsskyddad sida med speltid, besök och om spelaren har ändrat något i sitt stall. Mejlen kan stängas av
på den sidan. Koden ligger i `server/src/stats.js`.

Två hemligheter läggs in i Cloudflare under Workers & Pages → ponyworld-server → Settings → Variables and Secrets,
med typen Secret. De får aldrig ligga i repot:

- `RESEND_API_KEY`: nyckel från resend.com. Utan en egen verifierad domän där går mejlen bara till den adress
  som Resend-kontot är skapat med, så skapa kontot med samma adress som i `MAIL_TO`.
- `STATS_KEY`: lösenordet till `/stats`, minst 12 tecken.

Cloudflares egen mejltjänst går inte att använda så länge domänens DNS ligger någon annanstans än hos Cloudflare.

Integritetstexten på hemsidan ligger i `tools/site_privacy.py`. Den beskriver exakt vad som sparas, så den ska ändras
samtidigt som servern, sparningen eller de tjänster som används.

Ordningen för hur spelare hittar varandra: Claudes rum om spelet körs i Claude, annars den egna servern
om en adress står i `js/config.js`, annars direktkoppling mellan webbläsarna (endast för test).

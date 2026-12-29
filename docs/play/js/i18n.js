// Språk. Spelet är skrivet på svenska. Andra språk slås upp här: först hela meningen, sedan mönster med {}
// där något byts in, till exempel ett namn eller ett tal. Saknas en översättning visas svenskan.
const EN = [
  // Knappar och skärm
  ['Halt', 'Halt'], ['Skritt', 'Walk'], ['Trav', 'Trot'], ['Galopp', 'Canter'], ['Karta', 'Map'], ['Meny', 'Menu'], ['Energi', 'Energy'], ['Humör', 'Mood'], ['Renhet', 'Clean'],
  ['Hoppa', 'Jump'], ['Fortare', 'Faster'], ['Sakta', 'Slower'], ['Stäng', 'Close'], ['Klar', 'Done'], ['Spara bild', 'Save picture'], ['Dra för att välja vinkel.', 'Drag to choose the angle.'],
  ['Hämtar ditt konto …', 'Loading your account …'], ['Sitt av', 'Dismount'], ['Sitt upp', 'Mount'], ['Gå ut', 'Go out'], ['Klappa', 'Pat'], ['Borsta', 'Brush'], ['Kratsa hovarna', 'Pick the hooves'],
  ['Ropa på hästen', 'Call your horse'], ['Hämta morötter', 'Get carrots'], ['Mata ({})', 'Feed ({1})'], ['Öppna dörren till {}', 'Open the door to {1}'], ['Prata med {}', 'Talk to {1}'],
  ['Köp 5 morötter · 1 hästsko', 'Buy 5 carrots · 1 horseshoe'], ['Ställ hästen på putsplatsen', 'Take the horse to the grooming bay'], ['Duscha hästen', 'Wash the horse'], ['Ge hästen hö', 'Give the horse hay'],
  ['Byt utrustning', 'Change tack'], ['Ändra hästens utseende', "Change the horse's look"], ['Låt hovslagaren se över hovarna', 'Let the farrier check the hooves'], ['Hälsokontroll hos veterinären', 'Health check with the vet'],
  ['Band nivå {} · {}', 'Bond level {1} · {2}'], ['Hoppoäng {}', 'Jump points {1}'], ['Hinder {} av 6', 'Fence {1} of 6'], ['Varvtid', 'Lap time'], ['Vy: långt', 'View: far'], ['Vy: nära', 'View: near'], ['Vy: ryttarens ögon', "View: rider's eyes"],
  ['W S', 'W S'], ['gångart', 'gait'], ['styr', 'steer'], ['Mellanslag', 'Space'], ['håll in och hoppa', 'hold and jump'], ['sitt av / upp', 'dismount / mount'], ['byt vy', 'change view'], ['karta', 'map'], ['meny', 'menu'],
  // Tips i början
  ['Dra spaken lite för skritt, mer för trav och ända ut för galopp. Släpp för att stanna.', 'Pull the stick a little to walk, more to trot and all the way to canter. Let go to stop.'],
  ['Dra spaken ända ut i kanten för galopp.', 'Pull the stick all the way to the edge to canter.'],
  ['Håll in Hoppa i trav eller galopp och släpp när ringen är halvfull. Då hoppar hästen högst.', 'Hold Jump in trot or canter and let go when the ring is half full. That is when the horse jumps highest.'],
  ['Stanna och tryck Sitt av. Sedan kan du klappa, mata och borsta din häst.', 'Stop and press Dismount. Then you can pat, feed and brush your horse.'],
  ['Gyllene hästskor dyker upp överallt i världen. Leta efter ljuspelarna och byt dem mot en Pony Box.', 'Golden horseshoes pop up all over the world. Look for the beams of light and trade them for a Pony Box.'],
  ['Tryck W för att börja skritta. Styr med A och D.', 'Press W to start walking. Steer with A and D.'], ['Tryck W igen för trav, och en gång till för galopp. S saktar ner.', 'Press W again to trot, and once more to canter. S slows down.'],
  ['Håll in mellanslag i trav eller galopp och släpp när ringen är halvfull. Då hoppar hästen högst.', 'Hold Space in trot or canter and let go when the ring is half full. That is when the horse jumps highest.'],
  ['Stanna och tryck E för att sitta av. Sedan kan du klappa, mata och borsta din häst.', 'Stop and press E to dismount. Then you can pat, feed and brush your horse.'],
  // Menyn
  ['Hästen', 'Horse'], ['Utrustning', 'Tack'], ['Ryttare', 'Rider'], ['Box', 'Box'], ['Vänner', 'Friends'], ['Ridbok', 'Log'], ['Mer', 'More'], ['Lås upp', 'Unlock'], ['Avbryt', 'Cancel'], ['Okej', 'Okay'],
  ['Lås upp {} för {} hästskor? Du har {}.', 'Unlock {1} for {2} horseshoes? You have {3}.'], ['{} kostar {} hästskor. Du har {}.', '{1} costs {2} horseshoes. You have {3}.'], ['{} finns bara i Pony Box.', '{1} is only found in the Pony Box.'],
  ['Här just nu', 'Here right now'], ['Ingen annan är inne just nu. När någon är det syns de här och ute i världen.', 'Nobody else is here right now. When someone is, you see them here and out in the world.'],
  ['Sluta följa', 'Stop following'], ['Följ', 'Follow'], ['Följ efter', 'Follow'], ['Ta bort', 'Remove'], ['Kompis', 'Friend'], ['Tystad', 'Muted'], ['Tysta', 'Mute'], ['Sluta tysta', 'Unmute'], ['Stallkompisar', 'Stable friends'],
  ['Tryck på en ryttare ute i världen och välj Bli stallkompis, eller skriv ett användarnamn här.', 'Tap a rider out in the world and choose Add stable friend, or type a username here.'],
  ['Lägg till', 'Add'], ['Användarnamn', 'Username'], ['Chatt', 'Chat'], ['Fri chatt: på', 'Free chat: on'], ['Fri chatt: av', 'Free chat: off'], ['Bli stallkompis', 'Add stable friend'], ['Ta bort stallkompis', 'Remove stable friend'],
  ['Fula ord, telefonnummer, länkar och namn på andra appar tas bort automatiskt. Berätta aldrig var du bor eller vad du heter på riktigt. Emotes och färdiga hälsningar fungerar även när chatten är av.', 'Bad words, phone numbers, links and names of other apps are removed automatically. Never tell anyone where you live or your real name. Emotes and ready-made greetings work even when chat is off.'],
  ['Använd nu', 'Use now'], ['{} är på.', '{1} is on.'], ['{} morötter', '{1} carrots'], ['Du har redan allt på den här nivån. {} hästskor tillbaka.', 'You already have everything at this level. {1} horseshoes back.'],
  ['Öppna en box · {} hästskor', 'Open a box · {1} horseshoes'], ['Du behöver {} hästskor · du har {}', 'You need {1} horseshoes · you have {2}'],
  ['Hästskor hittar du ute i världen. De dyker upp på nya ställen hela tiden. Saker du redan har kommer aldrig igen, och var tionde box ger minst något sällsynt.', 'You find horseshoes out in the world. They keep popping up in new places. Things you already have never come again, and every tenth box gives at least something rare.'],
  ['Chanser', 'Chances'], ['{} % · {} av {}', '{1} % · {2} of {3}'], ['Öppnade boxar', 'Boxes opened'],
  ['Den röda pilen är du. {} gyllene hästskor ligger gömda just nu. De flyttar sig var femtonde minut.', 'The red arrow is you. {1} golden horseshoes are hidden right now. They move every fifteen minutes.'],
  ['Ridleder', 'Trails'], ['{} · {} skyltar', '{1} · {2} signs'], ['{} stämplar', '{1} stamps'], ['{} stämpel', '{1} stamp'], ['Inte riden än', 'Not ridden yet'],
  ['Rid förbi skyltarna i nummerordning. Första skylten för varje led syns på kartan som en färgad prick.', 'Ride past the signs in number order. The first sign of each trail shows on the map as a coloured dot.'],
  ['Hemliga platser · {} av {}', 'Secret places · {1} of {2}'], ['Hittad', 'Found'], ['Inte hittad', 'Not found'], ['Samlarbok · {} av 18', 'Collection · {1} of 18'],
  ['Rekord', 'Records'], ['Hinderbanan', 'Jumping course'], ['Travbanan, ett varv', 'Track, one lap'], ['Hoppoäng', 'Jump points'], ['Flest felfria i rad', 'Most clear in a row'], ['Riden sträcka', 'Distance ridden'],
  ['Hopp över hinder', 'Jumps'], ['Band till hästen', 'Bond with your horse'], ['Nivå {}', 'Level {1}'], ['Konto', 'Account'], ['Spelet sparas', 'The game is saved'], ['På ditt konto', 'On your account'], ['I den här webbläsaren', 'In this browser'],
  ['Byt namn', 'Rename'], ['Hästens namn', "Horse's name"], ['Din häst heter nu {}.', 'Your horse is now called {1}.'], ['Fotoläge', 'Photo mode'], ['Foto', 'Photo'],
  ['Fryser bilden och gömmer knapparna. Dra för att välja vinkel och spara sedan bilden.', 'Freezes the picture and hides the buttons. Drag to choose the angle, then save the picture.'],
  ['Inställningar', 'Settings'], ['Grafik: automatisk', 'Graphics: automatic'], ['Grafik: låg', 'Graphics: low'], ['Grafik: medel', 'Graphics: medium'], ['Grafik: hög', 'Graphics: high'], ['Grafiknivån ändras nästa gång spelet öppnas.', 'The graphics level changes next time the game opens.'],
  ['Ljud: på', 'Sound: on'], ['Ljud: av', 'Sound: off'], ['Språk', 'Language'], ['Dra på skärmen för att se dig omkring.', 'Drag on the screen to look around.'],
  ['Stallet', 'The stable'], ['Travbanan', 'The track'], ['Hagen', 'The pasture'], ['Sjön', 'The lake'], ['Utsikten', 'The lookout'], ['Fjället', 'The mountain'], ['Kvarnen', 'The mill'], ['Blomsterängen', 'The flower meadow'], ['Terrängbanan', 'Cross-country'], ['Bron', 'The bridge'],
  // Meddelanden
  [' Perfekt!', ' Perfect!'], [' Felfritt', ' Clear'], ['{} i rad', '{1} in a row'], ['Du följer ingen längre.', 'You are no longer following anyone.'], ['Ni rider ihop! +1 hästsko', 'Riding together! +1 horseshoe'],
  ['Helskärm går inte att slå på här.', 'Full screen cannot be turned on here.'], ['Stanna hästen först.', 'Stop the horse first.'], ['Vänta lite mellan meddelandena.', 'Wait a little between messages.'],
  ['Du följer {}. Styr själv för att sluta.', 'You are following {1}. Steer yourself to stop.'], ['{} är nu din stallkompis.', '{1} is now your stable friend.'], ['{} är borttagen.', '{1} has been removed.'],
  ['Välkommen, {}! {} väntar på dig.', 'Welcome, {1}! {2} is waiting for you.'], ['Välkommen tillbaka, {}!', 'Welcome back, {1}!'], ['Din häst och allt du gör sparas på ditt konto.', 'Your horse and everything you do is saved on your account.'],
  ['Du är inte inloggad. Spelet sparas därför bara i den här webbläsaren.', 'You are not signed in, so the game is only saved in this browser.'], ['Användarnamnet ska vara 3–16 tecken: bokstäver, siffror eller _.', 'The username must be 3–16 characters: letters, numbers or _.'],
  ['Bandet till {} nådde nivå {}. +2 hästskor', 'Your bond with {1} reached level {2}. +2 horseshoes'], ['Din häst är för långt bort. Ropa på den eller rid in i stallet.', 'Your horse is too far away. Call it or ride into the stable.'],
  ['Hästen behöver trav eller galopp för att hoppa.', 'The horse needs to trot or canter to jump.'], ['Hundra hoppoäng till! +{} hästsko', 'Another hundred jump points! +{1} horseshoe'],
  ['Rivning! Ladda hoppet närmare mitten av ringen för att komma högre.', 'Knocked down! Charge the jump closer to the middle of the ring to get higher.'], ['Hästen slog i hindret. Ladda hoppet närmare mitten av ringen.', 'The horse hit the fence. Charge the jump closer to the middle of the ring.'],
  ['Banan är startad. Hoppa hindren i nummerordning.', 'The course has started. Jump the fences in number order.'], ['Fel hinder. Nästa är nummer {}.', 'Wrong fence. Next is number {1}.'],
  ['Nytt rekord på hinderbanan: {}. +3 hästskor', 'New record on the jumping course: {1}. +3 horseshoes'], ['Banan klar på {}. Rekordet är {}.', 'Course finished in {1}. The record is {2}.'],
  ['{} är trött. Skritta en stund eller ge en morot.', '{1} is tired. Walk for a while or give a carrot.'], ['Snyggt, rakt över staketet!', 'Nice, straight over the fence!'],
  ['Hästen stannade framför hindret. Håll in hoppa och släpp strax innan ni är framme.', 'The horse stopped in front of the fence. Hold jump and let go just before you get there.'],
  ['Vattnet är för djupt här.', 'The water is too deep here.'], ['Här tar bergen vid. Vänd tillbaka mot dalen.', 'The mountains start here. Turn back towards the valley.'], ['{} simmar!', '{1} is swimming!'],
  ['Banan avbröts.', 'The course was stopped.'], ['Nytt varvrekord: {}. +3 hästskor', 'New lap record: {1}. +3 horseshoes'], ['Varvet tog {}. Rekordet är {}.', 'The lap took {1}. The record is {2}.'],
  ['Varvet är startat. Rid ett helt varv runt banan.', 'The lap has started. Ride one full lap round the track.'], ['Varvet avbröts.', 'The lap was stopped.'],
  ['Du har hittat en hemlig plats: {}. +5 hästskor', 'You found a secret place: {1}. +5 horseshoes'], ['{}: skylt {} av {}. Rid vidare till nästa skylt.', '{1}: sign {2} of {3}. Ride on to the next sign.'],
  ['En gyllene hästsko! {} till ligger gömda just nu.', 'A golden horseshoe! {1} more are hidden right now.'], ['Du har hittat alla hästskor för stunden. Snart dyker nya upp på nya ställen.', 'You have found all the horseshoes for now. New ones will soon pop up in new places.'],
  ['Nya gyllene hästskor har dykt upp ute i världen.', 'New golden horseshoes have popped up out in the world.'], ['Rid upp på land innan du sitter av.', 'Ride up on land before you dismount.'],
  ['Hästen stannar. Tryck igen för att sitta av.', 'The horse is stopping. Press again to dismount.'], ['Led ut hästen ur stallet innan du sitter upp.', 'Lead the horse out of the stable before you mount.'],
  ['Gå närmare hästen, eller ropa på den.', 'Go closer to the horse, or call it.'], ['Du har redan tio morötter med dig.', 'You already have ten carrots with you.'],
  ['Fem morötter kostar en hästsko. Leta efter hästskor ute i världen.', 'Five carrots cost one horseshoe. Look for horseshoes out in the world.'], ['Du köpte fem morötter för en hästsko.', 'You bought five carrots for one horseshoe.'],
  ['{} är nyduschad och skinande ren.', '{1} is freshly washed and shining clean.'], ['Hovslagaren har verkat och sett över {}s hovar.', "The farrier has trimmed and checked {1}'s hooves."], ['Veterinären: {} är frisk och pigg.', 'The vet: {1} is healthy and lively.'],
  ['{} äter hö och får tillbaka all energi.', '{1} eats hay and gets all its energy back.'], ['{}: Tack för hjälpen i dag! Kom tillbaka i morgon för ett nytt uppdrag.', '{1}: Thanks for your help today! Come back tomorrow for a new task.'],
  ['{}: Bra jobbat! Här är {} hästskor.', '{1}: Well done! Here are {2} horseshoes.'], ['Du har fem morötter med dig.', 'You have five carrots with you.'],
  ['Morötterna är slut. Hämta fler vid höbalarna utanför stallet.', 'You are out of carrots. Get more by the hay bales outside the stable.'], ['Sitt av för att gå in. Hästen väntar utanför.', 'Dismount to go in. The horse waits outside.'],
  ['Det går inte att spara här. Ta en skärmbild i stället.', 'Saving is not possible here. Take a screenshot instead.'], ['Bilden är sparad.', 'The picture is saved.'], ['Bilden sparades inte. Ta en skärmbild i stället.', 'The picture was not saved. Take a screenshot instead.'],
  ['Stallägaren', 'The stable owner'], ['Hovslagaren', 'The farrier'], ['Veterinären', 'The vet'], ['Tränaren', 'The trainer'], ['Sjöslingan', 'The lake trail'], ['Terrängslingan', 'The cross-country trail'], ['Fjälleden', 'The mountain trail'],
  ['Den hemliga gläntan', 'The secret glade'], ['Den övergivna kvarnen', 'The abandoned mill'], ['Grottan bakom vattenfallet', 'The cave behind the waterfall'],
  // Utseende
  ['Päls', 'Coat'], ['Fux', 'Chestnut'], ['Brun', 'Bay'], ['Mörkbrun', 'Dark bay'], ['Svart', 'Black'], ['Skimmel', 'Grey'], ['Isabell', 'Palomino light'], ['Gulbrun', 'Dun'], ['Vit', 'White'], ['Palomino', 'Palomino'], ['Silver', 'Silver'],
  ['Rödskimmel', 'Strawberry roan'], ['Nattblå', 'Midnight blue'], ['Guld', 'Gold'], ['Mönster', 'Pattern'], ['Enfärgad', 'Plain'], ['Apelkastad', 'Dappled'], ['Skäck', 'Pinto'], ['Tigrerad', 'Spotted'], ['Stjärnor', 'Stars'], ['Galax', 'Galaxy'],
  ['Man och svans', 'Mane and tail'], ['Rödbrun', 'Red-brown'], ['Ljus', 'Light'], ['Grå', 'Grey'], ['Rosa', 'Pink'], ['Blå', 'Blue'], ['Lila', 'Purple'], ['Regnbåge', 'Rainbow'], ['Manens längd', 'Mane length'], ['Kort', 'Short'], ['Lång', 'Long'], ['Flätad', 'Braided'],
  ['Tecken i ansiktet', 'Face marking'], ['Inget', 'None'], ['Stjärn', 'Star'], ['Bläs', 'Blaze'], ['Ben', 'Legs'], ['Som pälsen', 'Like the coat'], ['Mörka', 'Dark'], ['Vita strumpor', 'White socks'], ['Sadel', 'Saddle'], ['Ljusbrun', 'Light brown'], ['Vinröd', 'Burgundy'],
  ['Schabrak', 'Saddle pad'], ['Marin', 'Navy'], ['Röd', 'Red'], ['Grön', 'Green'], ['Gul', 'Yellow'], ['Turkos', 'Turquoise'], ['Orange', 'Orange'], ['Ljusblå', 'Light blue'], ['Mint', 'Mint'], ['Korall', 'Coral'], ['Täcke', 'Rug'], ['Blått', 'Blue'], ['Rött', 'Red'], ['Grönt', 'Green'],
  ['Träns', 'Bridle'], ['Benskydd', 'Leg wraps'], ['Inga', 'None'], ['Vita', 'White'], ['Svarta', 'Black'], ['Som schabraket', 'Like the pad'], ['Hjälm', 'Helmet'], ['Överdel', 'Top'], ['Ridbyxor', 'Breeches'], ['Beige', 'Beige'], ['Bruna', 'Brown'], ['Stövlar', 'Boots'],
  ['Hårfärg', 'Hair colour'], ['Brunt', 'Brown'], ['Blont', 'Blonde'], ['Figur', 'Body'], ['Tjej', 'Girl'], ['Kille', 'Boy'], ['Frisyr', 'Hairstyle'], ['Långt', 'Long'], ['Knutar', 'Buns'], ['Hudton', 'Skin tone'], ['Mellan', 'Medium'], ['Mörk', 'Dark'],
  ['Vanlig', 'Common'], ['Ovanlig', 'Uncommon'], ['Sällsynt', 'Rare'], ['Episk', 'Epic'], ['Legendarisk', 'Legendary'],
  ['Din häst. Din värld. Rid vart du vill.', 'Your horse. Your world. Ride wherever you like.'], ['Fortsätt rida', 'Keep riding'], ['Skapa konto och börja', 'Create account and start'], ['Vad heter din häst?', "What is your horse's name?"], ['Välj ett användarnamn', 'Choose a username'],
  ['{} rivn.', '{1} down'], ['stallet', 'the stable'], ['sjöstugan', 'the lake cabin'], ['fjällstugan', 'the mountain cabin'], ['ängsstugan', 'the meadow cabin'], ['stallägaren', 'the stable owner'], ['hovslagaren', 'the farrier'], ['veterinären', 'the vet'], ['tränaren', 'the trainer'],
  ['Sjöstugan', 'The lake cabin'], ['Fjällstugan', 'The mountain cabin'], ['Ängsstugan', 'The meadow cabin'], ['Språket är bytt.', 'The language has been changed.'],
  ['Prata och emotes', 'Chat and emotes'], ['Byt kameravy', 'Change camera view'], ['Helskärm', 'Full screen'], ['Gyllene hästskor', 'Golden horseshoes'], ['Morötter', 'Carrots'],
  ['Mellanslag hoppar också när du går till fots, och Shift springer. P pratar med personer. Dra med musen för att se dig omkring. Rulla för att zooma. Håll in mellanslag för att ladda ett hopp, X stannar hästen, Q öppnar dörrar, C byter kameravy, T använder en station i stallet.', 'Space also jumps when you are on foot, and Shift runs. P talks to people. Drag with the mouse to look around. Scroll to zoom. Hold Space to charge a jump, X stops the horse, Q opens doors, C changes the camera view, T uses a station in the stable.'],
  ['Knappar', 'Controls'], ['Fortare och saktare', 'Faster and slower'], ['Styr', 'Steer'], ['Håll in och släpp för att hoppa', 'Hold and let go to jump'], ['Stanna hästen', 'Stop the horse'], ['Sitt av och sitt upp', 'Dismount and mount'], ['Mata', 'Feed'],
  ['Öppna dörrar', 'Open doors'], ['Använd en station i stallet', 'Use a station in the stable'], ['Prata med personer', 'Talk to people'], ['Chatt och emotes', 'Chat and emotes'], ['Spring till fots', 'Run on foot'], ['Mus', 'Mouse'],
  ['Dra för att se dig omkring, rulla för att zooma', 'Drag to look around, scroll to zoom'], ['Öppna och stäng menyn', 'Open and close the menu'], ['Mellanslag', 'Space'],
  ['En hästsko! +{}', 'A horseshoe! +{1}'], ['En gyllene hästsko! +{}', 'A golden horseshoe! +{1}'], ['En blå hästsko! +{}', 'A blue horseshoe! +{1}'], ['En lila hästsko! +{}', 'A purple horseshoe! +{1}'], ['En regnbågshästsko! +{}', 'A rainbow horseshoe! +{1}'],
  ['Den röda pilen är du. {} hästskor ligger ute just nu. De flyttar sig var femtonde minut.', 'The red arrow is you. {1} horseshoes are out right now. They move every fifteen minutes.'],
  ['Hästskor dyker upp överallt i världen. Färgen visar värdet. Samla dem och byt mot en Pony Box.', 'Horseshoes pop up all over the world. The colour shows the value. Collect them and trade for a Pony Box.'],
  ['Hästskor hittar du ute i världen: silver är värd 1, guld 3, blå 5, lila 10 och den sällsynta regnbågsskon 50. Saker du redan har kommer aldrig igen, och var tionde box ger minst något sällsynt.', 'You find horseshoes out in the world: silver is worth 1, gold 3, blue 5, purple 10 and the rare rainbow shoe 50. Things you already have never come again, and every tenth box gives at least something rare.'],
  ['Nya hästskor har dykt upp ute i världen.', 'New horseshoes have popped up out in the world.'], ['Hästskor', 'Horseshoes'],
  ['Avbryt banan', 'Stop the course'], ['Avbryt varvet', 'Stop the lap'], ['Avbryt en bana eller ett varv', 'Stop a course or a lap'],
  ['Hästskoporten', 'The Horseshoe Gate'], ['Fölhagen', 'The foal meadow'], ['Äppellunden', 'The apple orchard'], ['Du plockade äpplen till hästen. +4 godbitar', 'You picked apples for your horse. +4 treats'],
  ['Skogen', 'The forest'], ['Ny plats upptäckt', 'New place discovered'],
  ['Utforskat', 'Explored'], ['Kartan tänds där du har ridit. Det mörka har du inte sett än.', 'The map lights up where you have ridden. The dark parts you have not seen yet.'], ['Rekord', 'Record'],
  ['Om {}', 'About {1}'], ['Ni har känt varandra', 'You have known each other'], ['{} dag', '{1} day'], ['{} dagar', '{1} days'], ['Favoritgodis', 'Favourite treat'], ['Älskar', 'Loves'], ['Egenhet', 'Quirk'],
  ['Äpplen', 'Apples'], ['Morötter', 'Carrots'], ['Hö', 'Hay'], ['Frustar belåtet efter varje hopp', 'Snorts happily after every jump'], ['Vill alltid hälsa på andra hästar', 'Always wants to greet other horses'], ['Blir pigg av kvällsluft', 'Perks up in the evening air'],
  ['Älskar att bli borstad länge', 'Loves a long brushing'], ['Nyfiken på allt som rör sig', 'Curious about everything that moves'], ['{} älskar {}. Humöret stiger.', '{1} loves {2}. Mood is rising.'], ['Möten med Månhästen', 'Meetings with the Moon Horse'],
  ['Du mötte Månhästen, och den lät dig komma nära. +10 hästskor', 'You met the Moon Horse, and it let you come close. +10 horseshoes'],
  ['Månhästen är skygg och försvann. Stärk bandet till din häst, så vågar den stanna nästa gång.', 'The Moon Horse is shy and vanished. Strengthen the bond with your horse, and it will dare to stay next time.'],
  ['För helskärm på iPhone: tryck på Dela och välj Lägg till på hemskärmen.', 'For full screen on iPhone: tap Share and choose Add to Home Screen.'],
  ['Djupskogen', 'The deep forest'], ['Spegeltjärnen', 'The mirror tarn'], ['Näckrosdammen', 'The lily pond'], ['Jätteeken', 'The giant oak'], ['Rida till {}?', 'Ride to {1}?'], ['Ja, rid dit', 'Yes, ride there'], ['Nej', 'No'],
  ['Tryck på en plats du har varit på, så rider hästen dit på vägarna.', 'Tap a place you have been to, and your horse rides there along the roads.'], ['Sitt upp på hästen först.', 'Mount your horse first.'],
  ['{} rider till {}. Styr själv för att avbryta.', '{1} is riding to {2}. Steer yourself to stop.'], ['Du styr själv igen.', 'You are steering again.'], ['Framme vid {}.', 'Arrived at {1}.'],
  ['Hästen hittar inte fram härifrån. Rid en bit själv och försök igen.', 'The horse cannot find the way from here. Ride a little yourself and try again.'],
  ['Välj ett lösenord', 'Choose a password'], ['Jag har redan ett konto', 'I already have an account'], ['Jag är ny här', 'I am new here'], ['Logga in', 'Log in'], ['Logga ut', 'Log out'], ['Lösenordet ska vara minst 6 tecken.', 'The password must be at least 6 characters.'],
  ['Din häst sparas på ditt konto och följer med mellan mobil och dator.', 'Your horse is saved on your account and follows you between phone and computer.'], ['Det gick inte att nå servern. Försök igen.', 'Could not reach the server. Try again.'],
  ['Namnet är upptaget. Prova ett annat.', 'That name is taken. Try another.'], ['Fel användarnamn eller lösenord.', 'Wrong username or password.'], ['För många försök. Vänta en minut.', 'Too many attempts. Wait a minute.'],
  ['Någon annan hann före till den hästskon.', 'Someone else got to that horseshoe first.'], ['Rid till samma värld', 'Ride to the same world'], ['Du rider över till {}.', 'You are riding over to {1}.'],
  ['Ljudvolym', 'Sound volume'], ['Musik', 'Music'], ['Natur: vind, vatten och fåglar', 'Nature: wind, water and birds'], ['Hästar: din egen och andras', 'Horses: yours and others’'], ['Övriga ljud', 'Other sounds'],
  ['Köpa hästar, bygga och inreda gör du på plats i ditt stall. Då ser du gården uppifrån medan du bygger.', 'You buy horses, build and decorate on site in your stable. You then see the yard from above while you build.'], ['Dra i bilden för att vrida vyn över gården.', 'Drag the picture to turn the view of the yard.'],
  ['Håll in för att springa till fots', 'Hold to run on foot'], ['Till fots: dra spaken lite för att gå och långt för att springa.', 'On foot: pull the stick a little to walk and far to run.'],
  ['rider på', 'riding'], ['med hästen', 'with the horse'],
  ['Din ryttarnivå', 'Your rider level'], ['Nivå', 'Level'], ['Ryttarnivån hör till ditt konto och syns bredvid ditt namn för andra. Den stiger när du rider och hoppar, när du borstar, tvättar och matar dina hästar, och när du köper saker: ju dyrare köp, desto mer.', 'Your rider level belongs to your account and shows next to your name for others. It rises when you ride and jump, when you brush, wash and feed your horses, and when you buy things: the more expensive the purchase, the more you get.'],
  ['Musen styr kameran. Tryck Esc för att släppa musen.', 'The mouse controls the camera. Press Esc to release the mouse.'],
  ['Vana', 'Trust'], ['Hoppa av vildhästen', 'Jump off the wild horse'], ['Sitt upp på vildhästen', 'Mount the wild horse'], ['Håll balansen!', 'Keep your balance!'],
  ['Håll balansen! Styr åt vänster och höger så att markören stannar i det gröna.', 'Keep your balance! Steer left and right so the marker stays in the green.'], ['Hästen står lugnt och låter dig sitta upp.', 'The horse stands calmly and lets you mount.'],
  ['Hästen har vant sig vid dig! Hoppa av och bjud den på morötter.', 'The horse has got used to you! Jump off and offer it carrots.'], ['Hästen är för skygg för att äta ur handen. Rid den tills den har vant sig vid dig.', 'The horse is too shy to eat from your hand. Ride it until it gets used to you.'],
  ['Du behöver en ledig stallplats hemma innan du kan tämja en häst.', 'You need a free stall at home before you can tame a horse.'], ['Du har inga morötter. Köp fler i stallet.', 'You have no carrots. Buy more in the stable.'],
  ['Hästen blev skygg och sprang iväg. Rid den en stund till och försök igen.', 'The horse got shy and ran off. Ride it a while longer and try again.'], ['Hästen äter moroten ur din hand. Ge den en till.', 'The horse eats the carrot from your hand. Give it another.'], ['Hästen tvekar. Ge den en morot till.', 'The horse hesitates. Give it one more carrot.'],
  ['hästen', 'the horse'],
  ['Prata med din häst', 'Talk to your horse'], ['Låt hästen dricka vid vatten', 'Let the horse drink at water'], ['Låt hästen dricka', 'Let the horse drink'], ['Sluta prata', 'Stop talking'], ['Säg', 'Say'], ['Stäng', 'Close'],
  ['Skriv till din häst …', 'Write to your horse …'], ['spetsar öronen och lyssnar', 'pricks up its ears and listens'], ['tänker efter …', 'is thinking …'], ['Hur mår du i dag?', 'How are you today?'], ['Vad tänker du på?', 'What are you thinking about?'], ['Vart vill du rida?', 'Where do you want to ride?'],
  ['gnäggar glatt', 'neighs happily'], ['gnäggar oroligt', 'neighs nervously'], ['gnäggar stolt', 'neighs proudly'], ['frustar trött', 'snorts tiredly'], ['gnäggar nyfiket', 'neighs curiously'], ['gnäggar', 'neighs'],
  ['Berätta mer.', 'Tell me more.'], ['Vi ses, min vän.', 'See you, my friend.'], ['Hästen frustar bara. Försök igen om en stund.', 'The horse only snorts. Try again in a while.'], ['Säg något snällt till din häst.', 'Say something kind to your horse.'], ['Gå fram till din häst för att prata med den.', 'Walk up to your horse to talk to it.'],
  ['Skriv själv …', 'Write your own …'], ['Hej då', 'Goodbye'],
  ['Häst', 'Horse'], ['Välj', 'Choose'], ['Välj vad du vill göra', 'Choose what to do'], ['Klappa', 'Pat'], ['Borsta', 'Brush'], ['Mata', 'Feed'], ['Morot', 'Carrot'], ['Morötter', 'Carrots'], ['Hovar', 'Hooves'], ['Prata', 'Talk'], ['Drick', 'Drink'], ['Dörr', 'Door'], ['Köp', 'Buy'], ['Använd', 'Use'], ['Ropa', 'Call'], ['Rid', 'Ride'], ['Byt häst', 'Swap horse'], ['Avbryt', 'Cancel'],
  ['saknas', 'short by'], ['Används', 'In use'], ['visas nu. Vill du köpa?', 'is shown now. Do you want to buy it?'], ['du saknar', 'you are short by'], ['hästskor', 'horseshoes'], ['Ångra', 'Undo'], ['Okej', 'OK'], ['är din!', 'is yours!'],
  ['Välj en rubrik här ovanför för att ändra hur hästen ser ut.', 'Pick a heading above to change how the horse looks.'], ['Band till hästen', 'Bond with the horse'],
  ['Energi: ge hästen en morot eller hö, låt den dricka, eller skritta en stund.', 'Energy: give the horse a carrot or hay, let it drink, or walk for a while.'], ['Humör: klappa hästen, prata med den och sköt om den.', 'Mood: pat the horse, talk to it and care for it.'], ['Renhet: sitt av och borsta hästen, eller duscha den i stallet.', 'Cleanliness: dismount and brush the horse, or wash it in the stable.'],
  ['Hoppning: hoppa över hinder, så hoppar hästen högre med tiden.', 'Jumping: jump fences and the horse jumps higher over time.'], ['Snabbhet: galoppera långa sträckor.', 'Speed: gallop long distances.'], ['Kondition: rid länge i trav och galopp.', 'Stamina: ride for a long time at trot and gallop.'], ['Smidighet: sväng mycket i fart, till exempel på hinderbanan.', 'Agility: turn a lot at speed, for example on the course.'],
  ['Dagens uppdrag', 'Today’s quests'], ['Uppdrag klart', 'Quest done'], ['klara i dag', 'done today'], ['kvar', 'to go'], ['alla uppdrag klara', 'all quests done'], ['Dagar i rad', 'Days in a row'], ['Nya uppdrag kommer varje dag.', 'New quests arrive every day.'], ['Dag', 'Day'], ['i rad', 'in a row'], ['Dagens gåva', 'Today’s gift'],
  ['Hoppa över 5 hinder', 'Jump 5 fences'], ['Hoppa över 12 hinder', 'Jump 12 fences'], ['Rid 1 kilometer', 'Ride 1 kilometre'], ['Rid 3 kilometer', 'Ride 3 kilometres'], ['Sköt om din häst 3 gånger', 'Care for your horse 3 times'], ['Prata med din häst 2 gånger', 'Talk to your horse twice'], ['Låt hästen dricka vid vatten', 'Let the horse drink at water'], ['Öppna en Pony Box', 'Open a Pony Box'],
  // Ditt stall
  ['Du är inte uppkopplad mot andra spelare just nu.', 'You are not connected to other players right now.'], ['Du spelar inne i Claude. Här syns bara de som har öppnat samma sida i Claude. Ryttare här nu: {}.', 'You are playing inside Claude. Only people who opened the same page in Claude are visible here. Riders here now: {1}.'], ['Du är i värld {} på spelets server. Ryttare här nu: {}.', 'You are in world {1} on the game server. Riders here now: {2}.'],
  ['Vargar ylar uppe i bergen! {} blir rädd och vänder.', 'Wolves are howling up in the mountains! {1} gets scared and turns back.'], ['{} lugnar sig. Du styr igen.', '{1} calms down. You are in control again.'], ['Ny plats upptäckt', 'New place discovered'], ['Välkommen hem', 'Welcome home'], ['På besök', 'Visiting'],
  ['Dra för att snurra', 'Drag to rotate'],
  ['Färdigheter', 'Skills'], ['Hoppning', 'Jumping'], ['Snabbhet', 'Speed'], ['Kondition', 'Stamina'], ['Smidighet', 'Agility'], ['Hästen blir bättre på det ni tränar.', 'Your horse gets better at what you train.'],
  ['{} har nått nivå {} i hoppning och hoppar högre.', '{1} has reached level {2} in jumping and jumps higher.'], ['{} har nått nivå {} i snabbhet och galopperar fortare.', '{1} has reached level {2} in speed and gallops faster.'], ['{} har nått nivå {} i kondition och orkar längre.', '{1} has reached level {2} in stamina and lasts longer.'], ['{} har nått nivå {} i smidighet och svänger snävare.', '{1} has reached level {2} in agility and turns tighter.'],
  ['Hästmodell', 'Horse model'], ['Byt till den detaljerade hästmodellen', 'Switch to the detailed horse model'], ['Byt till den äldre hästmodellen', 'Switch to the older horse model'], ['Spelet laddas om när du byter.', 'The game reloads when you switch.'],
  ['Hästens mående', "The horse's wellbeing"],
  ['{} hästskor', '{1} horseshoes'],
  ['Stall', 'Stable'], ['Stallgården', 'The stable yard'], ['Ditt stall', 'Your stable'], ['Gå in i ditt stall', 'Enter your stable'], ['Lämna stallgården', 'Leave the stable yard'], ['Välkommen hem till ditt stall.', 'Welcome home to your stable.'],
  ['Du är på besök i stallet hos {}.', 'You are visiting the stable of {1}.'], ['Stallet är stängt för besök just nu.', 'The stable is closed to visitors right now.'], ['Nu är {} din ridhäst. {} vilar i stallet.', '{1} is now your riding horse. {2} is resting in the stable.'],
  ['{} blir glad av att du hälsar på.', '{1} is happy that you came by.'], ['Rid {} i stället', 'Ride {1} instead'], ['Klappa {}', 'Pat {1}'], ['Rid hem igen', 'Ride back home'], ['Rid till Stallgården', 'Ride to the stable yard'],
  ['Ditt stall ligger på Stallgården, norr om det stora stallet. Rid dit och gå in genom grinden.', 'Your stable is in the stable yard, north of the big stable. Ride there and go in through the gate.'],
  ['Vem får komma in', 'Who may come in'], ['Bara jag', 'Only me'], ['Stallkompisar', 'Stable friends'], ['Alla', 'Everyone'],
  ['Stallkompisar är de du har lagt till under Vänner. De besöker dig från sin vänlista.', 'Stable friends are the ones you have added under Friends. They visit you from their friends list.'],
  ['Besök mellan spelare fungerar när spelet körs på den egna servern. Här är stallet bara ditt.', 'Visits between players work when the game runs on its own server. Here the stable is yours alone.'],
  ['Hästar · {} av {} stallplatser', 'Horses · {1} of {2} stalls'], ['Din ridhäst just nu', 'Your riding horse right now'], ['Hemma i stallet', 'At home in the stable'], ['Gå fram till en häst i ditt stall för att klappa den eller byta ridhäst.', 'Walk up to a horse in your stable to pat it or change riding horse.'],
  ['Köp en häst', 'Buy a horse'], ['Hästens namn', "The horse's name"], ['Köp', 'Buy'], ['Ge hästen ett namn först.', 'Give the horse a name first.'], ['{} har flyttat in i ditt stall.', '{1} has moved into your stable.'], ['Du har inte tillräckligt med hästskor.', 'You do not have enough horseshoes.'],
  ['Alla stallplatser är upptagna. Bygg en stallplats till för att kunna köpa en häst.', 'All stalls are taken. Build one more stall to be able to buy a horse.'], ['Stallet är fullt utbyggt.', 'The stable is fully built.'], ['Bygg stallplats {}', 'Build stall {1}'], ['En ny stallplats är byggd.', 'A new stall has been built.'],
  ['Stallets färg', 'Stable colour'], ['Takets färg', 'Roof colour'], ['Faluröd', 'Barn red'], ['Tjärsvart', 'Tar black'], ['Tegel', 'Brick'], ['Inredning', 'Decor'], ['Ställ ut', 'Put out'],
  ['Blomlådor', 'Flower boxes'], ['Lyktor', 'Lanterns'], ['Vimplar', 'Bunting'], ['Vattenho', 'Water trough'], ['Bänk', 'Bench'], ['Höbalar', 'Hay bales'], ['Flaggstång', 'Flagpole'],
  ['Bygg ut', 'Extend'], ['Hage', 'Paddock'], ['Ridbana', 'Riding arena'], ['Byggd', 'Built'], ['{} är byggd.', '{1} has been built.'], ['Hästarna som är hemma går ute och betar.', 'The horses at home go outside and graze.'], ['En egen ridbana med två hinder att träna på.', 'Your own arena with two jumps to practise on.'],
  ['Rosetter', 'Rosettes'], ['Du har {} av 7 rosetter. De hänger på tavlan bredvid stallet.', 'You have {1} of 7 rosettes. They hang on the board beside the stable.'],
  ['Rosetter får du för hinderbanan, travbanan, Månhästen, hemliga platser, samlarboken, felfria hopp och öppnade boxar. De hängs upp bredvid stallet.', 'You earn rosettes for the jumping course, the track, the Moon Horse, secret places, the collection book, clean jumps and opened boxes. They are hung beside the stable.'],
  ['Besök ett stall', 'Visit a stable'], ['Besök', 'Visit'], ['Besök stall', 'Visit stable'], ['Logga in för att besöka andras stall.', "Log in to visit other players' stables."], ['Det stallet är stängt för besök, eller så finns det inte.', 'That stable is closed to visitors, or it does not exist.'],
  // Tillsammans
  ['Vinka', 'Wave'], ['Jubla', 'Cheer'], ['Dansa', 'Dance'], ['Tummen upp', 'Thumbs up'], ['Hjärta', 'Heart'], ['Stegra', 'Rear'], ['Snurra', 'Spin'], ['Hej!', 'Hi!'], ['Ska vi rida ihop?', 'Shall we ride together?'], ['Ska vi hoppa?', 'Shall we jump?'],
  ['Följ mig!', 'Follow me!'], ['Snyggt hopp!', 'Nice jump!'], ['Fin häst!', 'Lovely horse!'], ['Tack!', 'Thanks!'], ['Hej då!', 'Bye!'], ['Skicka', 'Send'], ['Skriv något snällt', 'Write something kind'], ['Meddelande', 'Message'], ['Ryttare', 'Rider'], ['Du', 'You'],
];
export const LANGS = [['sv', 'Svenska'], ['en', 'English']];
const TABLES = { en: EN };
let lang = 'sv', exact = null, pats = null;
const esc = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
export function setLang(l) {
  lang = TABLES[l] ? l : 'sv'; exact = new Map(); pats = [];
  for (const [sv, tx] of TABLES[lang] || []) { if (sv.includes('{}')) pats.push([new RegExp('^' + sv.split('{}').map(esc).join('(.+?)') + '$'), tx]); else exact.set(sv, tx); }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
export const getLang = () => lang;
export function tr(s) {
  if (lang === 'sv' || typeof s !== 'string' || !s) return s;
  const e = exact.get(s); if (e !== undefined) return e;
  for (const [re, tx] of pats) { const m = re.exec(s); if (m) return tx.replace(/\{(\d)\}/g, (_, i) => tr(m[+i])); }
  // Sammansatta texter: delar åtskilda med " · " översätts var för sig.
  if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
  return s;
}
// Översätter text som redan står på sidan. Originalet sparas, så att man kan byta språk fram och tillbaka.
const orig = new WeakMap();
export function trDom(root) {
  if (!root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.nodeValue.trim() || (n.parentElement && /SCRIPT|STYLE/.test(n.parentElement.tagName))) continue; if (!orig.has(n)) orig.set(n, n.nodeValue); const o = orig.get(n), t = o.trim(); n.nodeValue = o.replace(t, tr(t)); }
  for (const e of root.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) if (e.hasAttribute(a)) { const k = 'data-sv-' + a; if (!e.hasAttribute(k)) e.setAttribute(k, e.getAttribute(a)); e.setAttribute(a, tr(e.getAttribute(k))); }
}
setLang('sv');

# Frågan om besöksstatistik (Google Tag Manager) på hemsidan. Koden som laddar taggen ligger i site/tag.js.
# Båda svaren ska se likadana ut och vara lika lätta att välja. Ändras vad taggen samlar in måste site_privacy.py ändras samtidigt.
import hashlib, html
V = hashlib.sha1(open('site/tag.js', 'rb').read()).hexdigest()[:8]
# språk: text, ja, nej, länk till integritetssidan, knappen i sidfoten
ASK = {
 'sv': ('Får vi räkna besöken på hemsidan med hjälp av Google? Då sparas kakor i din webbläsare. Du kan spela precis lika bra om du säger nej. Är du under 13 år, fråga en förälder först.', 'Ja, det är okej', 'Nej tack', 'Läs mer', 'Ändra val om kakor'),
 'en': ('May we count visits to this website with help from Google? This saves cookies in your browser. You can play just as well if you say no. If you are under 13, ask a parent first.', 'Yes, that’s okay', 'No thanks', 'Read more', 'Change cookie choice'),
 'de': ('Dürfen wir die Besuche auf dieser Website mit Hilfe von Google zählen? Dabei werden Cookies in deinem Browser gespeichert. Du kannst genauso gut spielen, wenn du Nein sagst. Bist du unter 16, frag zuerst deine Eltern.', 'Ja, in Ordnung', 'Nein danke', 'Mehr lesen', 'Cookie-Auswahl ändern'),
 'nl': ('Mogen we de bezoeken aan deze website tellen met hulp van Google? Daarbij worden cookies in je browser opgeslagen. Je kunt net zo goed spelen als je nee zegt. Ben je jonger dan 16, vraag het dan eerst aan een ouder.', 'Ja, dat is goed', 'Nee, bedankt', 'Lees meer', 'Cookiekeuze wijzigen'),
 'no': ('Kan vi telle besøkene på nettsiden med hjelp fra Google? Da lagres informasjonskapsler i nettleseren din. Du kan spille like bra om du sier nei. Er du under 16 år, spør en forelder først.', 'Ja, det er greit', 'Nei takk', 'Les mer', 'Endre valg om informasjonskapsler'),
 'da': ('Må vi tælle besøgene på hjemmesiden med hjælp fra Google? Så gemmes der cookies i din browser. Du kan spille lige så godt, hvis du siger nej. Er du under 15 år, så spørg en forælder først.', 'Ja, det er okay', 'Nej tak', 'Læs mere', 'Skift valg om cookies'),
 'fi': ('Saammeko laskea sivuston käynnit Googlen avulla? Silloin selaimeesi tallennetaan evästeitä. Voit pelata aivan yhtä hyvin, vaikka vastaat ei. Jos olet alle 13-vuotias, kysy ensin vanhemmalta.', 'Kyllä, se sopii', 'Ei kiitos', 'Lue lisää', 'Muuta evästevalintaa'),
 'fr': ('Pouvons-nous compter les visites sur ce site avec l’aide de Google ? Des cookies sont alors enregistrés dans ton navigateur. Tu peux jouer tout aussi bien si tu dis non. Si tu as moins de 15 ans, demande d’abord à un parent.', 'Oui, d’accord', 'Non merci', 'En savoir plus', 'Modifier mon choix de cookies')}
def button(L): return f'<button type="button" id="ask-open">{html.escape(ASK[L][4])}</button>'
def box(L, privacy):
    text, yes, no, more, _ = map(html.escape, ASK[L])
    return f'<div id="ask" role="region" aria-label="{_}" hidden><p>{text} <a href="{privacy}">{more}</a></p><div><button type="button" id="ask-no">{no}</button><button type="button" id="ask-yes">{yes}</button></div></div><script src="/tag.js?v={V}"></script>'

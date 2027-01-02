#!/bin/bash
# Bygger om sidan i docs/: hemsidan och spelet under play/.
# Kör från repots rot: tools/build_docs.sh
set -e
# Hästmodellerna finns bara i docs/play/assets. De sparas undan, så att bygget inte tar bort dem.
KEEP=$(mktemp -d); cp docs/play/assets/*.glb "$KEEP"/ 2>/dev/null || true
[ -d prov ] && [ -d docs/prov ] && cp -r docs/prov "$KEEP"/prov
rm -rf docs && mkdir -p docs/play/assets
cp "$KEEP"/*.glb docs/play/assets/ 2>/dev/null || true
# Provversionen på /prov/ följer med. Går den inte att bygga om ligger den förra kvar.
[ -d "$KEEP"/prov ] && cp -r "$KEEP"/prov docs/prov; rm -rf "$KEEP"
# Sidan ligger på en egen domän. CNAME-filen talar om för GitHub Pages vilken.
python3 tools/site.py docs "/play/" "https://ponyria.com"
echo "ponyria.com" > docs/CNAME
cp -r site/css site/img site/tag.js docs/
cp site/favicon.ico site/favicon.svg site/apple-touch-icon.png docs/ && cp assets/icon-192.png docs/
cp index.html manifest.json docs/play/ && cp -r js docs/play/ && cp -r assets/* docs/play/assets/
touch docs/.nojekyll
# Lösenordsspärren är borttagen: sidan är öppen för alla och får synas i sökmotorer.
# Versionsstämpel: syns under Vänner i spelet, så att man kan se att man har den senaste versionen.
STAMP=$(TZ=Europe/Stockholm date +%d/%m-%H:%M)
sed -i "s#BUILD = '[^']*'#BUILD = '$STAMP'#" docs/play/js/config.js
# Alla spelets filer får samma versionsmärke i sin adress. Annars kan webbläsaren blanda en ny fil med en äldre
# kopia av en annan fil som den har sparad, och då startar spelet inte alls.
# Den som öppnar spelets adress direkt hamnar först på hemsidan, där "Spela nu" finns. Man hamnar på språket man valt, annars webbläsarens. Hemsidan märker besöket, så att knappen sedan leder rakt in.
sed -i "s#<head>#<head><script>try{if(!sessionStorage.getItem('pw.go')){var l=localStorage.getItem('ponyworld.lang')||(navigator.language||'en').toLowerCase().slice(0,2);if(l=='nb'||l=='nn')l='no';location.replace('../'+(/^(sv|de|nl|no|da|fi|fr)$/.test(l)?l+'/':'')+location.search)}}catch(e){}</script>#" docs/play/index.html
V=$(date +%s)
sed -i "s#src=\"js/main.js\"#src=\"js/main.js?v=$V\"#" docs/play/index.html
sed -i "s#href=\"assets/ui.css\"#href=\"assets/ui.css?v=$V\"#" docs/play/index.html
sed -i -E "s#(from '\./[a-z0-9_]+\.js)'#\1?v=$V'#g" docs/play/js/*.js
# Alla moduler hämtas på en gång, i stället för att upptäckas steg för steg. De stora modellerna hämtas samtidigt, men får vänta på koden.
python3 tools/forladda.py docs/play "$V"
echo "version $STAMP"
# Finns det inget prov just nu leder /prov/ till det vanliga spelet.
if [ -d prov ]; then tools/build_prov.sh || true; else mkdir -p docs/prov && echo '<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=../play/"><title>Ponyria</title><a href="../play/">Ponyria</a>' > docs/prov/index.html; fi

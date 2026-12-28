#!/bin/bash
# Bygger om testsidan i docs/: hemsidan, spelet under play/ och lösenordsspärren.
# Kör från repots rot: tools/build_docs.sh <lösenord>
set -e
rm -rf docs && mkdir -p docs/play/assets
python3 tools/site.py docs "/ponyworld/play/" "https://simonbrandguys.github.io/ponyworld"
cp -r site/css site/img docs/
cp index.html manifest.json docs/play/ && cp -r js docs/play/ && cp assets/* docs/play/assets/
touch docs/.nojekyll
python3 tools/gate.py docs "$1"
# Versionsstämpel: syns under Vänner i spelet, så att man kan se att man har den senaste versionen.
STAMP=$(TZ=Europe/Stockholm date +%d/%m-%H:%M)
sed -i "s#BUILD = '[^']*'#BUILD = '$STAMP'#" docs/play/js/config.js
sed -i "s#src=\"js/main.js\"#src=\"js/main.js?v=$(date +%s)\"#" docs/play/index.html
echo "version $STAMP"

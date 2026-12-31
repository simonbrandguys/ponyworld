#!/bin/bash
# Bygger provversionen i docs/prov/ (ponyria.com/prov/): spelet som det är nu, plus ändringarna i prov/.
# prov/grafik.patch läggs på js/, och filerna i prov/js och prov/assets kopieras in. docs/play/ rörs inte.
# Kör från repots rot: tools/build_prov.sh   (tools/build_docs.sh gör det också)
set -e
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp index.html manifest.json "$T"/ && cp -r js assets "$T"/ && cp docs/play/assets/*.glb "$T"/assets/
if ! patch -s -p1 -d "$T" < prov/grafik.patch; then echo "VARNING: prov/grafik.patch passar inte längre. docs/prov byggdes inte om." >&2; exit 1; fi
rm -f "$T"/js/*.orig; cp prov/js/* "$T"/js/ 2>/dev/null || true; cp prov/assets/* "$T"/assets/ 2>/dev/null || true
V=$(date +%s); STAMP="prov $(TZ=Europe/Stockholm date +%d/%m-%H:%M)"
sed -i "s#BUILD = '[^']*'#BUILD = '$STAMP'#" "$T"/js/config.js
# Sidan är till för att titta på före lanseringen och ska inte synas i sökmotorer.
sed -i -e 's#<head>#<head><meta name="robots" content="noindex">#' -e "s#src=\"js/main.js\"#src=\"js/main.js?v=$V\"#" "$T"/index.html
sed -i -E "s#(from '\./[a-z0-9_]+\.js)'#\1?v=$V'#g" "$T"/js/*.js
rm -rf docs/prov && mkdir -p docs && cp -r "$T" docs/prov && chmod 755 docs/prov
echo "$STAMP"

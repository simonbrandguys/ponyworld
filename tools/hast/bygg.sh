#!/bin/bash
# Bygger den egna hästen från grunden och lägger den i docs/play/assets/horse3.glb. Kör från repots rot: tools/hast/bygg.sh
# Kräver Python med: pip install bpy numpy scipy scikit-image pillow. Annan Python än python3: PY=/sökväg/python tools/hast/bygg.sh
# form.py formar kroppen ur mått, djup.py gör djupkartan, modell.py gör spelmodellen. Andra värdet till form.py är finheten i meter.
set -e
ROT=$(pwd); export HAST_PY=${PY:-python3}; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp "$ROT"/tools/hast/*.py "$T"/; cd "$T"
"$HAST_PY" form.py "${1:-.0038}"; HAST_SRC="$ROT/docs/play/assets/horse2.glb" "$HAST_PY" modell.py 18000 | grep -E "^(tri|kant|utan|fyllt)"
mkdir -p "$ROT/docs/play/assets"; cp egen.glb "$ROT/docs/play/assets/horse3.glb"; ls -la "$ROT/docs/play/assets/horse3.glb"

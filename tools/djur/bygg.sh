#!/bin/bash
# Bygger djurens modeller till assets/djur/. Kör från repots rot: tools/djur/bygg.sh [djur ...]   (utan djur byggs alla)
# Kräver Python med: pip install bpy numpy scipy scikit-image pillow. Annan Python än python3: PY=/sökväg/python
set -e
L=${@:-$(cd tools/djur && ${PY:-python3} -c "import former; print(*former.FORMER)")}
for d in $L; do echo "== $d"; ${PY:-python3} tools/djur/modell.py "$d" assets/djur; done

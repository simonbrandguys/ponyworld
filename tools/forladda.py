# Skriver in förladdning i spelets sida: alla moduler som main.js behöver, och de stora modellerna.
# python3 tools/forladda.py docs/play <version>
import os, re, sys
D, V = sys.argv[1:3]
seen, todo = {'main.js'}, ['main.js']
while todo:
    for x in re.findall(r"from '\./([a-z0-9_]+\.js)", open(f'{D}/js/{todo.pop()}').read()):
        if x not in seen: seen.add(x); todo.append(x)
three = ['three.module.min.js'] + [f'{d}/{f}' for d in ('loaders', 'utils', 'postprocessing', 'shaders') for f in sorted(os.listdir(f'{D}/assets/three/{d}'))]
t = ''.join(f'<link rel="modulepreload" href="{u}">' for u in [f'js/{x}?v={V}' for x in ['main.js', *sorted(seen - {'main.js'})]] + [f'./assets/three/{x}' for x in three])
t += ''.join(f'<link rel="preload" as="fetch" crossorigin fetchpriority="low" href="assets/{x}">' for x in ('horse3.glb', 'trad.bin'))
p = f'{D}/index.html'; s = open(p).read(); i = s.index('</script>', s.index('type="importmap"')) + 9   # efter importkartan, annars gäller den inte
open(p, 'w').write(s[:i] + '\n' + t + s[i:])
print(len(seen), 'moduler förladdas')

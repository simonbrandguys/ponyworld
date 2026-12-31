# Gör trädens och markens bilder (WebP) av källbilderna i ez-tree-paketet. python3 tools/trad/bilder.py <ez-tree/src> assets
import sys
from PIL import Image, ImageFilter
import numpy as np
src, out = sys.argv[1], sys.argv[2]
def leaf(f, name, hue=None, size=512):
    im = Image.open(f'{src}/lib/assets/leaves/{f}_color.png').convert('RGBA'); a = np.asarray(im).astype(float) / 255
    rgb, al = a[..., :3], a[..., 3:]
    # Färgen utanför löven fylls ut, så att kanterna inte får en mörk eller ljus rand på håll.
    acc, w = rgb * al, al.copy()
    for r in (4, 16, 64):
        A = np.stack([np.asarray(Image.fromarray((acc[..., k] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r))) for k in range(3)], -1) / 255
        W = np.asarray(Image.fromarray((w[..., 0] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)))[..., None] / 255
        m = (w < 0.02) & (W > 0.02); fill = np.where(W > 0.02, A / np.maximum(W, 0.02), 0); acc = np.where(m, fill, acc); w = np.where(m, 1.0, w)
    avg = (rgb * al).sum((0, 1)) / al.sum(); rgb = np.where(al > 0.5, rgb, np.where(w > 0.5, acc / np.maximum(w, 1e-3), avg))
    if hue is not None:  # höstlöven blir gröna sommarlöv: behåll ljusheten, byt färg
        l = rgb @ np.array([0.3, 0.59, 0.11]); l = l / l[al[..., 0] > 0.5].mean(); rgb = np.clip(l[..., None] * np.array(hue), 0, 1)
    o = np.concatenate([np.clip(rgb, 0, 1), al], -1); Image.fromarray((o * 255).astype('uint8'), 'RGBA').resize((size, size), Image.LANCZOS).save(f'{out}/lov_{name}.webp', quality=82, alpha_quality=80, method=6, exact=True)
def plain(f, name, size=512, q=80): Image.open(f).convert('RGB').resize((size, size), Image.LANCZOS).save(f'{out}/{name}.webp', quality=q, method=6)
leaf('oak', 'ek'); leaf('ash', 'ask'); leaf('aspen', 'bjork', hue=(0.36, 0.5, 0.17)); leaf('pine', 'gran')
b = f'{src}/lib/assets/bark/'
plain(b + 'oak_color_1k.jpg', 'bark_ek'); plain(b + 'oak_normal_1k.jpg', 'bark_ek_n', q=86); plain(b + 'birch_color_1k.jpg', 'bark_bjork'); plain(b + 'birch_normal_1k.jpg', 'bark_bjork_n', q=80)
# Markens närbild: grönt = gräs, rött = jord och barr. Bara ljusheten sparas, färgen kommer från kartan.

"""Cut the corals out of a sheet of isolated parts and pack them into one texture, for the reef in Metamorphosis.

    python3 tools/make_corals.py            (needs numpy, pillow, scipy: pip install scipy)

Reads art/CORALS_PARTS.png (corals on white). Writes data/coral/corals.webp (hi), corals-lo.webp and
corals.json: for each part its name, whether it stands tall (or is a low mound), its aspect, and where
it sits in the texture (uv = [u0, v0, w, h], v up). Parts are found as separate shapes on the paper;
the little numbers are left out. Names follow the sheet, top-left to bottom-right; if you change the
sheet, check the printout and the NAMES / TALL lists below.
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(HERE, 'art/CORALS_PARTS.png')
OUT = os.path.join(HERE, 'data/coral')
NAMES = ['yellow-cup-tree', 'seaweed', 'navy-antler', 'blue-vase', 'orange-antler-fan', 'pink-petals', 'yellow-tube-sponge',
         'red-frond', 'orange-tubes', 'cream-mound', 'grey-tubes', 'cream-polyps', 'pink-frill', 'dotted-stone',
         'blue-yellow-dome', 'red-lilac-tubes', 'yellow-cups', 'blue-tube-mound', 'blue-polyps']
TALL = {0, 1, 2, 3, 4, 6, 7, 8, 10, 11}
SIZE, PAD, AW = 760, 8, 4096          # longest side of each part in the texture; texture width

im = Image.open(SRC).convert('RGB')
a = np.asarray(im).astype(np.float32)
mx, mn = a.max(-1), a.min(-1)
paper = (mn > 232) & ((mx - mn) / np.maximum(mx, 1) < 0.07)
ink = ndi.binary_opening(~paper, iterations=1)
lab, n = ndi.label(~ink)
sizes = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
ink = ink | np.isin(lab, 1 + np.nonzero(sizes < 220)[0])     # specks and highlights inside a part are kept
ink = ndi.binary_closing(ink, iterations=1)
lab, n = ndi.label(ink)
parts = [(i + 1, sl) for i, sl in enumerate(ndi.find_objects(lab)) if (lab[sl] == i + 1).sum() >= 6000]
parts.sort(key=lambda p: (p[1][0].start // 400, p[1][1].start))
H, W = lab.shape
yy, xx = np.mgrid[0:H, 0:W]
sprites = []
for k, (i, sl) in enumerate(parts):
    m = lab == i
    if k == 2:                                                  # the navy coral, without the holes beside it
        m &= ~((yy > 585) | ((xx > 860) & (yy > 395)))
        m = ndi.binary_opening(m, iterations=2)
        l2, n2 = ndi.label(m); s2 = ndi.sum(m, l2, range(1, n2 + 1)); m = l2 == (1 + np.argmax(s2))
    ys, xs = np.nonzero(m)
    y0, y1, x0, x1 = max(0, ys.min() - 6), min(H, ys.max() + 7), max(0, xs.min() - 6), min(W, xs.max() + 7)
    al = np.asarray(Image.fromarray((m[y0:y1, x0:x1] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) / 255
    safe = np.maximum(al, 0.3)[..., None]
    rgb = np.clip((a[y0:y1, x0:x1] / 255 - (1 - safe)) / safe, 0, 1)      # take the white fringe out of the edge
    sp = Image.fromarray(np.dstack([rgb * 255, al * 255]).astype(np.uint8), 'RGBA')
    s = SIZE / max(sp.size)
    sprites.append(sp.resize((round(sp.width * s), round(sp.height * s)), Image.LANCZOS))
    print(k, NAMES[k] if k < len(NAMES) else '?', 'at', x0, y0, 'size', x1 - x0, y1 - y0)

order = sorted(range(len(sprites)), key=lambda i: -sprites[i].height)
x = y = rowh = 0; place = {}
for i in order:
    sp = sprites[i]
    if x + sp.width + PAD > AW: x = 0; y += rowh + PAD; rowh = 0
    place[i] = (x, y); x += sp.width + PAD; rowh = max(rowh, sp.height)
AH = (y + rowh + 7) // 8 * 8
atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
meta = []
for i, sp in enumerate(sprites):
    px, py = place[i]
    atlas.alpha_composite(sp, (px, py))
    meta.append({'name': NAMES[i] if i < len(NAMES) else f'part-{i}', 'tall': i in TALL, 'aspect': round(sp.width / sp.height, 4),
                 'uv': [round(px / AW, 5), round(1 - (py + sp.height) / AH, 5), round(sp.width / AW, 5), round(sp.height / AH, 5)]})
os.makedirs(OUT, exist_ok=True)
atlas.save(os.path.join(OUT, 'corals.webp'), 'WEBP', quality=90, method=6)
atlas.resize((AW // 2, AH // 2), Image.LANCZOS).save(os.path.join(OUT, 'corals-lo.webp'), 'WEBP', quality=88, method=6)
json.dump({'parts': meta}, open(os.path.join(OUT, 'corals.json'), 'w'), indent=1)
print('texture', AW, AH, '→', OUT)

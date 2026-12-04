"""Cut the corals out of a sheet of rendered corals on white and pack them into one texture, for the reef.

    python3 tools/make_corals_3d.py           (needs numpy, pillow, scipy: pip install scipy)

Reads the sheets in SHEETS (art/CORALS_3D_A.jpg, art/CORALS_3D_B.jpg): 4 × 3 grids of corals on white,
each with a soft shadow on the ground. Each one gives a coral: the coral itself opaque, its shadow kept as soft, see-through dark (so it falls on
whatever is behind it). Writes data/coral-3d/corals.webp (hi), corals-lo.webp and corals.json: for each
coral its name, whether it stands tall or is low, its natural size (its height against the sheet's tall
corals, so small plants stay small), its aspect, where its foot is (× its height, from the bottom of its
picture) and where it sits in the texture (uv = [u0, v0, w, h], v up).
(The crayon corals, art/CORALS_PARTS.png, are cut by tools/make_corals.py into data/coral/.)
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'data/coral-3d')
COLS, ROWS = 4, 3
SHEETS = [   # file, names (left to right, top to bottom), which stand tall
    ('art/CORALS_3D_A.jpg',
     ['yellow-mushroom', 'blue-vase', 'orange-antler', 'orange-frond',
      'pink-petals', 'green-dome', 'yellow-cups', 'green-seaweed',
      'blue-yellow-polyps', 'blue-tubes', 'orange-cream-tubes', 'cream-tubes'],
     {0, 1, 2, 3, 4, 7, 10, 11}),
    ('art/CORALS_3D_B.jpg',
     ['teal-yellow-antler', 'orange-tube-cluster', 'cream-vase', 'yellow-brain',
      'striped-cups', 'small-orange-antler', 'teal-cactus-coral', 'cream-rock',
      'orange-fingers', 'rocks', 'green-cactus', 'green-sprouts'],
     {0, 1, 2, 5, 6, 10}),
]
SIZE, PAD, AW = 820, 8, 4096
TRIM = 2                     # pixels (at 2528 px wide) cut off each coral's edge

sprites, meta = [], []
for path, NAMES, TALL in SHEETS:
    im = np.asarray(Image.open(os.path.join(HERE, path)).convert('RGB')).astype(np.float32)
    H, W = im.shape[:2]
    S = W / 2528                                                # sizes below are for a 2528 px wide sheet
    it = lambda n: max(1, round(n * S))
    mx, mn = im.max(-1), im.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    OBJ = ((sat > 0.1) & (mn < 246)) | ((sat > 0.06) & (mn < 222)) | (mn < 175)   # the corals (not the paper or its shadows)
    FLOOR = (mn > 208) & (sat < 0.17)                          # very light, faintly tinted: floor lit by a coral's colour
    OBJ_ALL = OBJ.copy()
    OBJ &= ~FLOOR                                              # (for finding the corals; their highlights come back below)
    PAPER = (mn > 246) & (sat < 0.05)
    OBJ = ndi.binary_opening(OBJ, iterations=it(2))
    # each coral is one group of shapes (blades, tubes and stones standing together count as one)
    lab, n = ndi.label(ndi.binary_dilation(OBJ, iterations=it(22)))
    sizes = ndi.sum(OBJ, lab, range(1, n + 1))
    keep = sorted(1 + np.argsort(sizes)[::-1][:COLS * ROWS])
    objs = ndi.find_objects(lab)
    boxes = [(int(i), objs[i - 1]) for i in keep]
    rows = sorted(boxes, key=lambda b: (b[1][0].stop + b[1][0].start) / 2)
    ordered = []
    for r in range(ROWS):
        ordered += sorted(rows[r * COLS:(r + 1) * COLS], key=lambda b: b[1][1].start)
    lum = im.mean(-1)
    heights = []
    for k, (i, sl) in enumerate(ordered):
        y0, y1 = max(0, sl[0].start - it(40)), min(H, sl[0].stop + it(60))
        x0, x1 = max(0, sl[1].start - it(160)), min(W, sl[1].stop + it(160))
        mine = lab[y0:y1, x0:x1] == i
        obj = OBJ[y0:y1, x0:x1] & mine
        ys, xs = np.nonzero(obj); ftop, ffoot = ys.min(), ys.max()
        upper = np.arange(obj.shape[0])[:, None] < ffoot - 0.2 * (ffoot - ftop)
        obj |= OBJ_ALL[y0:y1, x0:x1] & mine & upper                 # pale highlights, away from the floor
        holes = ndi.binary_fill_holes(obj) & ~obj                  # fill only small holes (keep real gaps)
        hl, hn = ndi.label(holes)
        if hn:
            hs = ndi.sum(holes, hl, range(1, hn + 1))
            lightish = ndi.mean(FLOOR[y0:y1, x0:x1] & ~(PAPER[y0:y1, x0:x1]), hl, range(1, hn + 1))
            paper = np.array(ndi.mean(PAPER[y0:y1, x0:x1], hl, range(1, hn + 1)))     # a gap showing the white sheet
            obj |= np.isin(hl, 1 + np.nonzero(((hs < 1500 * S * S) | ((hs < 40000 * S * S) & (np.array(lightish) > 0.6))) & (paper < 0.5))[0])
        obj = ndi.binary_closing(obj, iterations=it(2))
        cell, csat, clum = im[y0:y1, x0:x1], sat[y0:y1, x0:x1], lum[y0:y1, x0:x1]
        ys, xs = np.nonzero(obj)
        foot, top = ys.max(), ys.min()
        # the warm contact shadow round the foot is the floor, not the coral: there, light and faint is shadow
        band = np.arange(obj.shape[0])[:, None] > foot - 0.08 * (foot - top)
        obj &= ~(band & (clum > 150) & (csat < 0.3))
        lab2, n2 = ndi.label(obj)
        if n2 > 1:
            s2 = ndi.sum(obj, lab2, range(1, n2 + 1)); obj = np.isin(lab2, 1 + np.nonzero(s2 > 0.02 * s2.max())[0])
        ys, xs = np.nonzero(obj)
        foot, top = ys.max(), ys.min()
        other = (lab[y0:y1, x0:x1] > 0) & (lab[y0:y1, x0:x1] != i)
        # its shadow: the paper darkened round its foot, kept as see-through dark
        near = ndi.binary_dilation(obj, iterations=it(140)) & (np.arange(obj.shape[0])[:, None] > top + 0.55 * (foot - top)) & ~other
        sh = np.clip((250 - clum) / 250 * 2.2, 0, 0.55) * near * ~obj
        sh = ndi.gaussian_filter(sh, 1.5 * S)
        # a few pixels in from the edge (no white border), but thin stems are kept whole
        core = ndi.binary_erosion(obj, iterations=it(TRIM))
        thin = obj & ~ndi.binary_dilation(core, iterations=it(TRIM) + 1)
        obj = core | thin
        oa = np.asarray(Image.fromarray((obj * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0 * S))).astype(np.float32) / 255
        alpha = np.maximum(oa, sh)
        safe = np.maximum(oa, 0.3)[..., None]
        rgb = cell / 255                                             # (the edge is trimmed, so no white to take out)
        rgb = np.where((sh > oa)[..., None], np.array([0.16, 0.19, 0.17]), rgb)
        ys, xs = np.nonzero(alpha > 0.03)
        cy0, cy1, cx0, cx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        sp = Image.fromarray(np.dstack([rgb[cy0:cy1, cx0:cx1] * 255, alpha[cy0:cy1, cx0:cx1] * 255]).astype(np.uint8), 'RGBA')
        heights.append((foot - top) / S)
        sc = SIZE / max(sp.size)
        sprites.append(sp.resize((round(sp.width * sc), round(sp.height * sc)), Image.LANCZOS))
        meta.append({'name': NAMES[k], 'tall': k in TALL, 'aspect': round(sp.width / sp.height, 4),
                     'foot': round((cy1 - 1 - foot) / (cy1 - cy0), 4), 'size': (cy1 - cy0) / S})
        print(path, k, NAMES[k], 'size', cx1 - cx0, cy1 - cy0, 'foot', meta[-1]['foot'], flush=True)
# natural size: a picture's height against the tall corals' (their median = 1)
ref = float(np.median([m['size'] for m in meta if m['tall']]))
for m in meta: m['size'] = round(min(1.3, m['size'] / ref), 3)

order = sorted(range(len(sprites)), key=lambda i: -sprites[i].height)
x = y = rowh = 0; place = {}
for i in order:
    sp = sprites[i]
    if x + sp.width + PAD > AW: x = 0; y += rowh + PAD; rowh = 0
    place[i] = (x, y); x += sp.width + PAD; rowh = max(rowh, sp.height)
AH = (y + rowh + 7) // 8 * 8
atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
for i, sp in enumerate(sprites):
    px, py = place[i]
    atlas.alpha_composite(sp, (px, py))
    meta[i]['uv'] = [round(px / AW, 5), round(1 - (py + sp.height) / AH, 5), round(sp.width / AW, 5), round(sp.height / AH, 5)]
os.makedirs(OUT, exist_ok=True)
atlas.save(os.path.join(OUT, 'corals.webp'), 'WEBP', quality=90, method=6)
atlas.resize((AW // 2, AH // 2), Image.LANCZOS).save(os.path.join(OUT, 'corals-lo.webp'), 'WEBP', quality=88, method=6)
json.dump({'parts': meta}, open(os.path.join(OUT, 'corals.json'), 'w'), indent=1)
print('texture', AW, AH)

"""Prepare a fish for the school with moving fins.

    python3 tools/make_fish_rig.py          (needs numpy, pillow, opencv-python)

Reads art/FISH02.png (a fish facing right, on transparency). Writes to data/fish/:
  fish02.webp, fish02-lo.webp            the body, with the pectoral fin taken off (the body under it
                                         painted in), trimmed to the fish
  fish02-fin.webp, fish02-fin-lo.webp    the pectoral fin on its own
  fish02.json                            where things are, in the body picture's 0 … 1 (v up):
                                         aspect, fin box, fin hinge, tail pivot, the body's oval
The landmarks below are in the source picture's pixels; if you paint a new fish, set them again.
"""
import json, os
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(HERE, 'art/FISH02.png'), os.path.join(HERE, 'data/fish')
FIN = [(848, 702), (900, 680), (990, 715), (1075, 772), (1150, 795), (1172, 850), (1125, 885),
       (1045, 925), (960, 950), (888, 935), (850, 885), (838, 800)]        # the pectoral fin's outline
HINGE = (1140, 840)                  # where it is attached
TAIL_PIVOT = (447, 693)              # the narrow join of tail and body
BODY = ((950, 730), (523, 377))      # the body's oval: centre, half-axes (the fins lie outside it)

TRIM = 4                             # pixels cut off the fish's edge (no white border)
im = Image.open(SRC).convert('RGBA')
a = np.asarray(im).copy()
al = cv2.erode((a[..., 3] > 128).astype(np.uint8) * 255, np.ones((3, 3), np.uint8), iterations=TRIM)
a[..., 3] = cv2.GaussianBlur(al, (0, 0), 1.0)
mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon(FIN, fill=255)
m = np.asarray(mask)
# the fin on its own (soft edge)
fa = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255
fin = np.dstack([a[..., :3], (a[..., 3] * fa).astype(np.uint8)])
fx0, fy0, fx1, fy1 = Image.fromarray(fin, 'RGBA').getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
FPAD = 10                                    # clear space round the fin (no hard edge at its picture's border)
fx0, fy0, fx1, fy1 = max(0, fx0 - FPAD), max(0, fy0 - FPAD), min(im.width, fx1 + FPAD), min(im.height, fy1 + FPAD)
# the body, with the body under the fin filled from a patch of body beside it (PATCH: its offset),
# blended in at the edge
PATCH = (-300, 30)
grow = cv2.dilate(m, np.ones((15, 15), np.uint8))
shifted = np.roll(np.roll(a[..., :3], -PATCH[1], 0), -PATCH[0], 1)
w = cv2.GaussianBlur(grow.astype(np.float32) / 255, (0, 0), 6)[..., None]
w = np.clip(w * 1.6, 0, 1)
body = np.dstack([(a[..., :3] * (1 - w) + shifted * w).astype(np.uint8), a[..., 3]])
bx0, by0, bx1, by1 = Image.fromarray(body, 'RGBA').getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
pad = 12
bx0, by0, bx1, by1 = max(0, bx0 - pad), max(0, by0 - pad), min(im.width, bx1 + pad), min(im.height, by1 + pad)
bw, bh = bx1 - bx0, by1 - by0
U = lambda x: (x - bx0) / bw
V = lambda y: 1 - (y - by0) / bh
os.makedirs(OUT, exist_ok=True)
B = Image.fromarray(body, 'RGBA').crop((bx0, by0, bx1, by1))
F = Image.fromarray(fin, 'RGBA').crop((fx0, fy0, fx1, fy1))
for wd, suf in ((1536, ''), (768, '-lo')):
    k = wd / bw
    B.resize((wd, round(bh * k)), Image.LANCZOS).save(os.path.join(OUT, f'fish02{suf}.webp'), 'WEBP', quality=88, method=6)
    F.resize((max(1, round(F.width * k)), max(1, round(F.height * k))), Image.LANCZOS).save(os.path.join(OUT, f'fish02-fin{suf}.webp'), 'WEBP', quality=88, method=6)
info = {
    'aspect': round(bw / bh, 4),
    'fin': [round(U(fx0), 4), round(V(fy1), 4), round(U(fx1), 4), round(V(fy0), 4)],      # u0, v0, u1, v1
    'hinge': [round(U(HINGE[0]), 4), round(V(HINGE[1]), 4)],
    'tail': [round(U(TAIL_PIVOT[0]), 4), round(V(TAIL_PIVOT[1]), 4)],
    'body': [round(U(BODY[0][0]), 4), round(V(BODY[0][1]), 4), round(BODY[1][0] / bw, 4), round(BODY[1][1] / bh, 4)],
}
json.dump(info, open(os.path.join(OUT, 'fish02.json'), 'w'), indent=1)
print(info)

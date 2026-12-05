#!/usr/bin/env python3
"""Prepare the bug that crawls on Metamorphosis's column (a 3D bug, built in the page from this).

    python3 tools/make_bug.py          (needs numpy, scipy, pillow)

Reads art/BUG1.png (the bug from above, on transparency) and writes to data/bugs/:
  bug1.webp, bug1-lo.webp    its shell (head, collar and wing cases), the painting itself
  bug1.json                  the shell's outline (its distance from the centre, all round), and each leg's and
                             antenna's path from the body outwards with its colours along the way, all in
                             the bug's length (x right, y forward, the shell's centre at 0)
The page (src/bugs.js) raises the shell into a dome over the outline, with the painting on it, and builds
the legs and antennae as strings of clay beads that walk.

LEGS and ANTENNAE below are the left ones, as points in the picture's pixels from the body outwards; the right
ones are their mirror images, in the left ones' colours (the bug is made symmetrical). If you paint a new
bug, trace them again.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(HERE, 'art/BUG1.png')
OUT = os.path.join(HERE, 'data/bugs')
NAME = 'bug1'
LEGS = [   # coxa (joint with the body) first, foot last
    [(268, 430), (240, 380), (228, 330), (250, 275), (222, 208), (195, 180), (160, 150)],
    [(232, 565), (185, 590), (155, 650), (140, 730), (118, 815), (80, 865), (40, 905)],
    [(185, 965), (160, 1010), (150, 1080), (165, 1160), (180, 1215), (150, 1275), (80, 1320)],
]
ANTENNAE = [[(490, 245), (455, 210), (400, 175), (330, 130), (290, 95), (265, 55)]]
OPEN = 45            # how thick a thing must be to count as the shell (px): legs and antennae are thinner
TEX = 512            # the shell's picture, its longer side (phones: half)

im = Image.open(SRC).convert('RGBA'); A = np.asarray(im)
alpha = A[..., 3] > 128
shell = ndi.binary_opening(alpha, structure=np.ones((3, 3)), iterations=OPEN)
lab, n = ndi.label(shell); shell = lab == (np.argmax(ndi.sum(shell, lab, range(1, n + 1))) + 1)
shell = ndi.binary_fill_holes(shell)
ys, xs = np.nonzero(shell)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
L = float(y1 - y0)                                     # the shell's length: the bug's unit
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
mid = cx                                                # mirror line for the right side

# the outline: distance from the centre at 128 angles (0: right, counter-clockwise, y forward)
outline = []
for k in range(128):
    th = 2 * np.pi * k / 128; dx, dy = np.cos(th), -np.sin(th)     # picture y runs down
    r = 0
    for step in np.arange(0, L, 1.0):
        x, y = int(round(cx + dx * step)), int(round(cy + dy * step))
        if 0 <= x < shell.shape[1] and 0 <= y < shell.shape[0] and shell[y, x]: r = step
        elif step > r + 4: break
    outline.append(round(r / L, 4))

# colours along a path: the paint of the leg (or antenna) nearest each point, from its middle, not its edges
limbs = alpha & ~ndi.binary_dilation(shell, iterations=4)
core = ndi.binary_erosion(limbs, iterations=5) | (ndi.binary_erosion(alpha, iterations=8) & ~shell)
def colour(x, y, rad=8, search=30):
    win = core[max(0, y - search):y + search, max(0, x - search):x + search]
    if win.any():
        jj, ii = np.nonzero(win); k = np.argmin((jj - min(search, y)) ** 2 + (ii - min(search, x)) ** 2)
        y, x = max(0, y - search) + jj[k], max(0, x - search) + ii[k]
    p = A[max(0, y - rad):y + rad, max(0, x - rad):x + rad]; m = core[max(0, y - rad):y + rad, max(0, x - rad):x + rad]
    p = (p[m] if m.any() else p.reshape(-1, 4))[:, :3].astype(float)
    lum = p @ [0.3, 0.59, 0.11]; p = p[lum >= np.median(lum)]        # the lit side of the bead, not the creases
    return '#%02x%02x%02x' % tuple(np.median(p, 0).astype(int))
def path(pts, side):
    out = []
    for (x, y) in pts:
        px = x if side < 0 else int(round(2 * mid - x))
        out.append({'p': [round((px - cx) / L, 4), round((cy - y) / L, 4)], 'c': colour(x, y)})   # the left side's paint
    return out
legs = [{'side': s, 'pair': i, 'path': path(P, s)} for i, P in enumerate(LEGS) for s in (-1, 1)]
antennae = [{'side': s, 'path': path(P, s)} for P in ANTENNAE for s in (-1, 1)]

# the shell's picture (only the shell; transparent elsewhere), cropped to it
crop = A[y0:y1, x0:x1].copy()
# outside the shell, the shell's own colour carried outwards (so its rim never picks up background or legs)
inside = shell[y0:y1, x0:x1]
_, (iy, ix) = ndi.distance_transform_edt(~inside, return_indices=True)
crop[..., :3] = crop[iy, ix, :3]; crop[..., 3] = 255
pic = Image.fromarray(crop)
s = TEX / max(pic.size); size = (round(pic.width * s), round(pic.height * s))
os.makedirs(OUT, exist_ok=True)
pic.resize(size, Image.LANCZOS).save(os.path.join(OUT, NAME + '.webp'), 'WEBP', quality=90, method=6)
pic.resize((size[0] // 2, size[1] // 2), Image.LANCZOS).save(os.path.join(OUT, NAME + '-lo.webp'), 'WEBP', quality=88, method=6)

# where the collar (between head shield and wing cases) runs, for a crease in the dome
collar = None
for y in range(int(cy) - int(0.4 * L), int(cy)):
    if colour(int(cx) - 120, y, 4).startswith('#') and np.mean(A[y, int(cx) - 150:int(cx) + 150, 0]) > 200 and np.mean(A[y, int(cx) - 150:int(cx) + 150, 1]) < 110:
        collar = round((cy - y) / L, 4); break

spec = {'texture': NAME, 'aspect': round((x1 - x0) / L, 4), 'outline': outline, 'collar': collar,
        'legs': legs, 'antennae': antennae}
json.dump(spec, open(os.path.join(OUT, NAME + '.json'), 'w'), indent=1)
print(f'{NAME}: shell {x1 - x0}×{y1 - y0} px, collar at {collar}, {len(legs)} legs, {len(antennae)} antennae')

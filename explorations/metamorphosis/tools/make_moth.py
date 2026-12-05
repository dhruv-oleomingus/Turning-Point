#!/usr/bin/env python3
"""Prepare the moths for Metamorphosis: each design's parts, packed into one picture, and how they fit together.

    python3 tools/make_moth.py          (needs numpy, scipy, pillow)

DESIGNS below lists the moths. Each is a sheet of its parts, taken apart, on transparency (art/...): the
antennae, palps, head, thorax, abdomen, legs and four wings. A sheet can be only the left half (mirror: True,
the body cut along its middle at the sheet's right edge); its right half is then its mirror image. art/ also
holds each moth whole, as a reference for the look (MOTH_PASTEL.png, MOTH_CORAL.png).

It writes to data/moth/:
  moths.webp, moths-lo.webp   all the parts of all the designs, packed (desktop, phones)
  moths.json                  for each design: each part, where it is in the picture (uv), where it sits on the
                              moth (box, in the moth's width: x right, y up, the body's centre at 0), whether
                              it is a wing (it flaps about its hinge: where it joins the body) and the order
                              they are drawn in (back to front)

A part: name, piece (the sheet's pieces counted top to bottom, then left to right, as the script finds them),
turn (degrees, about pivot; + turns it anticlockwise as you look at the sheet), pivot (sheet px: for a wing,
where it joins the body), to (sheet px: where the pivot goes), kind (wing-l, wing-r: flaps; None: still).
A part with no pivot is only moved, by `to` as (dx, dy).
"""
import json, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'data/moth')
WIDTH = 1250          # each moth's width in the packed picture, px
PAD = 6               # empty pixels around each packed part
TRIM = 1              # pixels taken off each part's edge (no light fringe)

def mirror(parts, centre):   # the right side's parts from the left's: (name, piece_l, piece_r, turn, pivot, to, kind)
    out = []
    for name, pl, pr, turn, pivot, to, kind in parts:
        if pr is None: out.append((name, pl, turn, pivot, to, kind)); continue
        out.append((name + '-l', pl, turn, pivot, to, kind and kind + '-l'))
        mp = pivot and (2 * centre - pivot[0], pivot[1])
        mt = (2 * centre - to[0], to[1]) if pivot else (-to[0], to[1])
        out.append((name + '-r', pr, -turn, mp, mt, kind and kind + '-r'))
    return out

DESIGNS = {
    'pastel': dict(
        sheet='art/MOTH_PASTEL_PARTS.png', mirror=False, centre=1277,
        # back to front: legs, hindwings, abdomen, head, thorax, palps, forewings
        parts=mirror([
            ('leg-front', 8, 7, 0, None, (67, 0), None),
            ('leg-mid', 9, 10, 0, None, (217, -90), None),
            ('leg-hind', 14, 15, 0, None, (93, -120), None),
            ('hindwing', 12, 13, 0, (815, 975), (1175, 830), 'wing'),
            ('abdomen', 11, None, 0, None, (0, -75), None),
            ('head', 1, None, 0, None, (0, 75), None),
            ('thorax', 6, None, 0, None, (0, 0), None),
            ('palp', 4, 5, 0, None, (80, 10), None),
            ('forewing', 3, 2, 25, (840, 800), (1160, 700), 'wing'),
        ], 1277)),
    'coral': dict(
        sheet='art/MOTH_CORAL_PARTS_HALF.png', mirror=True, centre=1816,
        parts=mirror([
            ('hindwing', 9, 10, 0, (1631, 900), (1705, 790), 'wing'),
            ('abdomen', 8, None, 0, None, (0, -30), None),
            ('thorax', 5, None, 0, None, (0, 0), None),
            ('forewing', 3, 4, 0, (1570, 620), (1650, 560), 'wing'),
            ('antenna', 1, 2, 0, None, (38, 30), None),
            ('palp', 6, 7, 0, None, (70, 0), None),
        ], 1816)),
}

def pieces(sheet, mirror_half):
    im = Image.open(os.path.join(HERE, sheet)).convert('RGBA')
    if mirror_half:
        full = Image.new('RGBA', (im.width * 2, im.height), (0, 0, 0, 0))
        full.paste(im, (0, 0)); full.paste(im.transpose(Image.FLIP_LEFT_RIGHT), (im.width, 0)); im = full
    A = np.asarray(im)
    lab, n = ndi.label(A[..., 3] > 20)
    objs = ndi.find_objects(lab)
    sizes = ndi.sum(A[..., 3] > 20, lab, range(1, n + 1))
    order = sorted([i for i in range(1, n + 1) if sizes[i - 1] > 1500], key=lambda i: (objs[i - 1][0].start, objs[i - 1][1].start))
    def cut(k):
        i = order[k - 1]; sl = objs[i - 1]
        a = A[sl].copy()
        alpha = np.where(lab[sl] == i, a[..., 3], 0).astype(np.uint8)
        if TRIM: alpha = np.asarray(Image.fromarray(alpha).filter(ImageFilter.MinFilter(2 * TRIM + 1)).filter(ImageFilter.GaussianBlur(0.6)))
        a[..., 3] = alpha
        return Image.fromarray(a), (sl[1].start, sl[0].start)
    return cut, len(order)

def turned(img, origin, turn, pivot):
    """img (whose top left is at origin on the sheet) turned about pivot: the new picture and its top left."""
    if not turn: return img, origin
    px, py = pivot[0] - origin[0], pivot[1] - origin[1]
    R = int(np.ceil(max(np.hypot(x - px, y - py) for x in (0, img.width) for y in (0, img.height)))) + 2
    canvas = Image.new('RGBA', (2 * R, 2 * R), (0, 0, 0, 0))
    canvas.paste(img, (R - int(round(px)), R - int(round(py))))
    canvas = canvas.rotate(turn, resample=Image.BICUBIC)
    x0, y0, x1, y1 = canvas.getbbox()
    return canvas.crop((x0, y0, x1, y1)), (pivot[0] - R + x0, pivot[1] - R + y0)

designs = []
for key, D in DESIGNS.items():
    cut, n = pieces(D['sheet'], D['mirror'])
    parts = []
    for name, piece, turn, pivot, to, kind in D['parts']:
        img, (x, y) = cut(piece)
        if pivot:
            img, (x, y) = turned(img, (x, y), turn, pivot)
            x, y = x + to[0] - pivot[0], y + to[1] - pivot[1]
            hinge = to[0]
        else:
            x, y = x + to[0], y + to[1]; hinge = None
        parts.append(dict(name=name, kind=kind, img=img, box=[x, y, x + img.width, y + img.height], hinge=hinge))
    X0 = min(p['box'][0] for p in parts); X1 = max(p['box'][2] for p in parts)
    Y0 = min(p['box'][1] for p in parts); Y1 = max(p['box'][3] for p in parts)
    cx, cy, Wm = D['centre'], (Y0 + Y1) / 2, 2 * max(D['centre'] - X0, X1 - D['centre'])
    s = WIDTH / Wm
    for p in parts:
        w, h = p['img'].size
        p['small'] = p['img'].resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    designs.append(dict(key=key, parts=parts, cx=cx, cy=cy, Wm=Wm, height=(Y1 - Y0) / Wm, pieces=n))

# pack every part of every design, in rows (tallest first)
AW = 2048
allparts = [(d, p) for d in designs for p in d['parts']]
shelf_y, x, row_h, place = PAD, PAD, 0, {}
for d, p in sorted(allparts, key=lambda dp: -dp[1]['small'].size[1]):
    w, h = p['small'].size
    if x + w + PAD > AW: shelf_y += row_h + PAD; x, row_h = PAD, 0
    place[(d['key'], p['name'])] = (x, shelf_y); x += w + PAD; row_h = max(row_h, h)
AH = 1 << int(np.ceil(np.log2(shelf_y + row_h + PAD)))
atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0))
for d, p in allparts: atlas.alpha_composite(p['small'], place[(d['key'], p['name'])])
os.makedirs(OUT, exist_ok=True)
atlas.save(os.path.join(OUT, 'moths.webp'), 'WEBP', quality=90, method=6)
atlas.resize((AW // 2, AH // 2), Image.LANCZOS).save(os.path.join(OUT, 'moths-lo.webp'), 'WEBP', quality=88, method=6)

spec = {'size': [AW, AH], 'designs': []}
for d in designs:
    entry = {'name': d['key'], 'height': d['height'], 'parts': []}
    for p in d['parts']:
        (px, py), (w, h) = place[(d['key'], p['name'])], p['small'].size
        bx0, by0, bx1, by1 = p['box']
        e = {'name': p['name'],
             'uv': [px / AW, 1 - (py + h) / AH, (px + w) / AW, 1 - py / AH],
             'box': [(bx0 - d['cx']) / d['Wm'], (d['cy'] - by1) / d['Wm'], (bx1 - d['cx']) / d['Wm'], (d['cy'] - by0) / d['Wm']]}
        if p['kind']:
            e['wing'] = -1 if p['kind'].endswith('-l') else 1
            e['hinge'] = (p['hinge'] - d['cx']) / d['Wm']
        entry['parts'].append(e)
    spec['designs'].append(entry)
    print(f"{d['key']}: {len(d['parts'])} parts ({d['pieces']} pieces on the sheet), {d['Wm']} sheet px wide")
json.dump(spec, open(os.path.join(OUT, 'moths.json'), 'w'), indent=1)
print(f'atlas {AW}×{AH}')

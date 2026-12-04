"""Texture atlases for the column's bold pattern, laid out like the model's own atlases (same UVs).

    python3 tools/make_atlas.py bake       # writes the paint-over files and the pattern fields
    python3 tools/make_atlas.py base       # paint-over files without holes (keeps what was painted)
    python3 tools/make_atlas.py guides     # the face outlines over the current paint-over files
    python3 tools/make_atlas.py publish    # after painting: makes the site's textures from them

The column is cut only where a paint-over file is transparent: paint transparency to perforate.
(The field atlases are used only for the spread into the school, when the arms dissolve into lace.)

bake
  art/atlas/atlas_P1_A.png …   2048 px, the paint-over files: the rust of the model's atlases, with the
                               new pattern already cut (transparent). Paint over them; keep the size.
  models/textures_bold/field/field_P1_A.png …
                               1024 px greyscale: the pattern itself, before it is cut (white = cut away
                               first). The piece cuts it at LOOK.cut and lowers the cut for the spread.
                               Paint into these to change where the holes are (white adds holes).
  art/atlas/guides/…           the same with the faces outlined, for orientation.
base
  Moves the current art/atlas/*.png to art/atlas/bold-cut/, and writes new, fully opaque ones: the
  model's atlas colour with its old fine slits filled in, and anything painted since the bake laid over it.
publish
  models/textures_bold/hi/atlas_P1_A.webp (2048) and lo/ (1024): the painted colour, with its
  transparency (= the perforations); under transparent pixels the colour around is spread, for clean edges.

The pattern is placed on each arm in the model's own space (scene.json's Blender model, as exported),
so every arm has its own piece of the labyrinth, the same wherever that arm is reused in the column.
"""
import json, struct, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLTF = os.path.join(HERE, 'models/structure_lowpoly.gltf')
RD = os.path.join(HERE, 'data/rd_field.png')
TILE_M, OFFSET, CUT = 3.2, (0.31, 0.17), 0.71      # keep in step with LOOK in src/structure.js
SIZE, FIELD_SIZE = 2048, 1024

def quat_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                     [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                     [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])

def node_matrix(n):
    M = np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    S = np.diag(n.get('scale', [1, 1, 1]))
    R = quat_mat(n.get('rotation', [0, 0, 0, 1]))
    M[:3, :3] = R @ S
    M[:3, 3] = n.get('translation', [0, 0, 0])
    return M

def load():
    g = json.load(open(GLTF))
    buf = open(os.path.join(os.path.dirname(GLTF), g['buffers'][0]['uri']), 'rb').read()
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = v.get('byteStride', 0) or n * np.dtype(dt).itemsize
        raw = np.frombuffer(buf, dtype=np.uint8, count=stride * (a['count'] - 1) + n * np.dtype(dt).itemsize, offset=off)
        out = np.lib.stride_tricks.as_strided(raw.view(dt), shape=(a['count'], n), strides=(stride, np.dtype(dt).itemsize))
        return np.array(out, dtype=np.float64 if dt == np.float32 else np.int64)
    # world matrices
    world = {}
    def walk(i, P):
        M = P @ node_matrix(g['nodes'][i]); world[i] = M
        for c in g['nodes'][i].get('children', []): walk(c, M)
    for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    # material → atlas name
    names = {}
    for mi, m in enumerate(g['materials']):
        t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if t is None: continue
        tex = g['textures'][t['index']]
        src = tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source', tex.get('source'))
        names[mi] = g['images'][src]['name']
    tris = {}
    for i, n in enumerate(g['nodes']):
        if 'mesh' not in n or not n['name'].startswith('LP_P') or '_Box-' not in n['name']: continue
        M = world[i]; N = np.linalg.inv(M[:3, :3]).T
        for p in g['meshes'][n['mesh']]['primitives']:
            if p['material'] not in names: continue
            P = acc(p['attributes']['POSITION']); Nn = acc(p['attributes']['NORMAL']); T = acc(p['attributes']['TEXCOORD_0'])
            I = acc(p['indices']).reshape(-1, 3)
            P = (M[:3, :3] @ P.T).T + M[:3, 3]
            Nn = (N @ Nn.T).T; Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
            tris.setdefault(names[p['material']], []).append((P, Nn, T, I))
    return tris

def sample(field, u, v):                     # bilinear, wrapping
    H, W = field.shape
    x = (u % 1) * W - 0.5; y = (v % 1) * H - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx = x - x0; fy = y - y0
    f = lambda yy, xx: field[yy % H, xx % W]
    return (f(y0, x0) * (1 - fx) * (1 - fy) + f(y0, x0 + 1) * fx * (1 - fy)
            + f(y0 + 1, x0) * (1 - fx) * fy + f(y0 + 1, x0 + 1) * fx * fy)

def dilate(img, mask, steps):
    """Spread the pixels under mask outwards into the rest, `steps` pixels (keeps seams clean)."""
    img = img.copy(); m = mask.copy()
    for _ in range(steps):
        acc = np.zeros_like(img); cnt = np.zeros(m.shape)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            mm = np.roll(np.roll(m, dy, 0), dx, 1)
            acc += np.roll(np.roll(img, dy, 0), dx, 1) * mm[..., None] if img.ndim == 3 else np.roll(np.roll(img, dy, 0), dx, 1) * mm
            cnt += mm
        grow = (~m) & (cnt > 0)
        if img.ndim == 3: img[grow] = acc[grow] / cnt[grow][:, None]
        else: img[grow] = acc[grow] / cnt[grow]
        m = m | grow
    return img, m

def bake():
    rd = np.asarray(Image.open(RD).convert('L')).astype(np.float64) / 255
    tris = load()
    os.makedirs(os.path.join(HERE, 'art/atlas/guides'), exist_ok=True)
    os.makedirs(os.path.join(HERE, 'models/textures_bold/field'), exist_ok=True)
    for name, parts in sorted(tris.items()):
        S = SIZE
        field = np.zeros((S, S)); cover = np.zeros((S, S), bool)
        guide_lines = []
        for P, Nn, T, I in parts:
            for a, b, c in I:
                uv = T[[a, b, c]] * S
                x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
                x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S - 1), min(y1, S - 1)
                if x1 < x0 or y1 < y0: continue
                xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
                (ax, ay), (bx, by), (cx, cy) = uv
                d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if abs(d) < 1e-12: continue
                l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d
                l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d
                l3 = 1 - l1 - l2
                inside = (l1 >= -1e-4) & (l2 >= -1e-4) & (l3 >= -1e-4)
                if not inside.any(): continue
                pos = (l1[..., None] * P[a] + l2[..., None] * P[b] + l3[..., None] * P[c])[inside]
                n = Nn[a] + Nn[b] + Nn[c]; n /= np.linalg.norm(n)
                # three.js axes (y up): Blender-exported glTF is already y-up
                if abs(n[1]) > 0.7: pu, pv = pos[:, 0], pos[:, 2]
                else:
                    h = np.array([n[0], n[2]]) + [1e-5, 0]; h /= np.linalg.norm(h)
                    pu = pos[:, 0] * -h[1] + pos[:, 2] * h[0]; pv = pos[:, 1]
                f = sample(rd, pu / TILE_M + OFFSET[0], pv / TILE_M + OFFSET[1])
                yy, xx = (ys[inside] - 0.5).astype(int), (xs[inside] - 0.5).astype(int)
                field[yy, xx] = f; cover[yy, xx] = True
                guide_lines.append(uv)
        field, _ = dilate(field, cover, 6)
        # colour: the model's own atlas (its rust), opaque
        src = Image.open(os.path.join(HERE, f'models/textures_webp/hi/{name}.webp')).convert('RGB').resize((S, S), Image.LANCZOS)
        rgb = np.asarray(src).astype(np.float64)
        alpha = np.where(field > CUT, 0, 255).astype(np.uint8)
        alpha = np.where(cover | (field > 0), alpha, 0)
        paint = Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha]), 'RGBA')
        paint.save(os.path.join(HERE, f'art/atlas/{name}.png'), optimize=True)
        guide = paint.copy(); gd = ImageDraw.Draw(guide)
        for uv in guide_lines: gd.polygon([tuple(p) for p in uv], outline=(0, 120, 191, 255))
        guide.save(os.path.join(HERE, f'art/atlas/guides/{name}.png'), optimize=True)
        fname = name.replace('atlas_', 'field_')
        Image.fromarray((np.clip(field, 0, 1) * 255).astype(np.uint8), 'L').resize((FIELD_SIZE, FIELD_SIZE), Image.LANCZOS) \
            .save(os.path.join(HERE, f'models/textures_bold/field/{fname}.png'), optimize=True)
        print('baked', name, 'cover', round(cover.mean(), 3), 'cut share', round(float(((field > CUT) & cover).sum() / max(1, cover.sum())), 3))

def publish():
    os.makedirs(os.path.join(HERE, 'models/textures_bold/hi'), exist_ok=True)
    os.makedirs(os.path.join(HERE, 'models/textures_bold/lo'), exist_ok=True)
    for f in sorted(os.listdir(os.path.join(HERE, 'art/atlas'))):
        if not f.endswith('.png'): continue
        im = Image.open(os.path.join(HERE, 'art/atlas', f)).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS)
        a = np.asarray(im)
        rgb, m = dilate(a[..., :3].astype(np.float64), a[..., 3] > 127, 12) if (a[..., 3] <= 127).any() else (a[..., :3].astype(np.float64), None)
        rgb = Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), a[..., 3]]), 'RGBA')
        name = f[:-4]
        rgb.save(os.path.join(HERE, f'models/textures_bold/hi/{name}.webp'), 'WEBP', quality=90, method=6)
        rgb.resize((SIZE // 2, SIZE // 2), Image.LANCZOS).save(os.path.join(HERE, f'models/textures_bold/lo/{name}.webp'), 'WEBP', quality=88, method=6)
        print('published', name)

def base(only=None):
    """Safe to run again: an atlas already backed up in bold-cut/ is rebuilt from that backup."""
    root = os.path.join(HERE, 'art/atlas'); keep = os.path.join(root, 'bold-cut')
    os.makedirs(keep, exist_ok=True)
    baked_at = min(os.path.getmtime(os.path.join(HERE, 'models/textures_bold/field', f))
                   for f in os.listdir(os.path.join(HERE, 'models/textures_bold/field')))
    names = sorted({f[:-4] for d in (root, keep) for f in os.listdir(d) if f.endswith('.png')})
    for name in names:
        if only and name not in only: continue
        path, backup = os.path.join(root, name + '.png'), os.path.join(keep, name + '.png')
        if not os.path.exists(backup): os.replace(path, backup)        # first time: keep the bold-cut file
        elif os.path.exists(path) and only is None: continue            # already done
        painted = os.path.getmtime(backup) > baked_at + 120
        old = Image.open(backup).convert('RGBA')
        src = np.asarray(Image.open(os.path.join(HERE, f'models/textures_webp/hi/{name}.webp')).convert('RGBA').resize((SIZE, SIZE), Image.LANCZOS))
        rgb, _ = dilate(src[..., :3].astype(np.float64), src[..., 3] > 127, 10)   # fill the old fine slits
        out = Image.fromarray(np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), np.full((SIZE, SIZE), 255, np.uint8)]), 'RGBA')
        if painted: out.alpha_composite(old.resize((SIZE, SIZE)))
        out.save(path, optimize=True)
        print('base', name, '(with your painting)' if painted else '', flush=True)

def guides():
    tris = load(); os.makedirs(os.path.join(HERE, 'art/atlas/guides'), exist_ok=True)
    for name, parts in sorted(tris.items()):
        g = Image.open(os.path.join(HERE, f'art/atlas/{name}.png')).convert('RGBA'); d = ImageDraw.Draw(g)
        for P, Nn, T, I in parts:
            for tri in I: d.polygon([tuple(p) for p in T[tri] * g.size[0]], outline=(0, 120, 191, 255))
        g.save(os.path.join(HERE, f'art/atlas/guides/{name}.png'), optimize=True)
        print('guide', name)

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'bake'
    if cmd == 'base': base(set(sys.argv[2:]) or None)
    else: {'bake': bake, 'guides': guides, 'publish': publish}[cmd]()

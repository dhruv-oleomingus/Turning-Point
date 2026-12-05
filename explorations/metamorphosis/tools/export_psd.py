"""Export a composition from Photoshop for one of Metamorphosis's interludes (the reef, the trees).

    python3 tools/export_psd.py reef  path/to/COMPOSITE.psd      (needs: pip install psd-tools pillow)
    python3 tools/export_psd.py trees path/to/TREES.psd

The Photoshop file: a background layer at the bottom, then one layer per piece (a coral, a bark), back to
front. It writes into the composition's folder (data/reef-psd/, data/trees-psd/): background.jpg (+ -lo),
one picture per piece NN-name.webp (+ -lo), and reef.json / trees.json: the pieces back to front, each with
its box in the document [x0, y0, x1, y1], whether it sways more (leafy: it sways, and more while
scrolling) and whether it is one of the first (it rises before the background). It also saves a small
preview of the whole picture in art/ (REEF_COMPOSITE.jpg, TREES_COMPOSITE.jpg).

Edit NAMES, LEAFY and FIRST below when the layers change (numbers: the layer's place from the bottom, the
background being 0).
"""
import json, os, sys
from PIL import Image
from psd_tools import PSDImage

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COMPOSITIONS = {
    'reef': dict(
        folder='data/reef-psd', json='reef.json',
        NAMES={1: 'green-dome', 2: 'teal-yellow-antler', 3: 'cream-rock', 4: 'green-blades', 5: 'teal-cactus', 6: 'teal-cactus-2',
               7: 'seaweed', 8: 'seaweed-2', 9: 'pink-petals', 10: 'orange-frond', 11: 'orange-tubes', 12: 'blue-vase',
               13: 'cream-tubes', 14: 'blue-polyps', 15: 'pale-tubes', 16: 'yellow-brain', 17: 'blue-tubes', 18: 'pale-tubes-2'},
        LEAFY={4, 7, 8, 10},
        FIRST={1, 2, 3, 4, 5, 6}),
    'trees': dict(
        folder='data/trees-psd', json='trees.json',
        NAMES={1: 'grey-birch', 2: 'sapling', 3: 'blue-trunk', 4: 'blue-trunk-2', 5: 'pale-birch', 6: 'grey-branch',
               7: 'cream-birch', 8: 'fungus-trunk', 9: 'pale-birch-2', 10: 'twin-trunk', 11: 'shelf-fungus',
               12: 'fungus-trunk-2', 13: 'sapling-2'},
        LEAFY={2, 13},
        FIRST={1, 2, 3, 4, 5}),
}

if len(sys.argv) < 3 or sys.argv[1] not in COMPOSITIONS:
    sys.exit(__doc__)
key, src = sys.argv[1], sys.argv[2]
C = COMPOSITIONS[key]
out_dir = os.path.join(HERE, C['folder'])
os.makedirs(out_dir, exist_ok=True)

psd = PSDImage.open(src)
layers = [l for l in psd if l.visible]
bg = layers[0].topil().convert('RGB')
bg.save(os.path.join(out_dir, 'background.jpg'), quality=86, optimize=True, progressive=True)
bg.resize((bg.width // 2, bg.height // 2), Image.LANCZOS).save(os.path.join(out_dir, 'background-lo.jpg'), quality=86, optimize=True, progressive=True)
out = []
for i, l in enumerate(layers[1:], start=1):
    im = l.topil().convert('RGBA')
    name = C['NAMES'].get(i, f'layer-{i}')
    f = f'{i:02d}-{name}'
    im.save(os.path.join(out_dir, f + '.webp'), 'WEBP', quality=90, method=6)
    im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS).save(os.path.join(out_dir, f + '-lo.webp'), 'WEBP', quality=88, method=6)
    out.append({'file': f, 'name': name, 'psd': l.name, 'bbox': list(l.bbox), 'leafy': i in C['LEAFY'], 'first': i in C['FIRST']})
    print(i, l.name, '→', f, l.bbox)
json.dump({'doc': list(psd.size), 'background': 'background', 'layers': out,
           'note': f'From {os.path.basename(src)}, back to front. bbox = [x0, y0, x1, y1] in the document. first: rises before the background.'},
          open(os.path.join(out_dir, C['json']), 'w'), indent=1)
preview = psd.composite().convert('RGB')
preview.thumbnail((1500, 1500), Image.LANCZOS)
preview.save(os.path.join(HERE, 'art', f'{key.upper()}_COMPOSITE.jpg'), quality=84)
print('wrote', C['folder'], 'and', f'art/{key.upper()}_COMPOSITE.jpg')

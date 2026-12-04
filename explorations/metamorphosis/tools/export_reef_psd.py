"""Export the reef composition from Photoshop, for the reef in Metamorphosis.

    python3 tools/export_reef_psd.py [path/to/COMPOSITE.psd]      (needs: pip install psd-tools pillow)

Reads art/COMPOSITE.psd (3000 × 2000: a background layer at the bottom, then one layer per coral, back to
front) and writes data/reef-psd/: background.jpg (+ -lo), one picture per coral NN-name.webp (+ -lo), and
reef.json: the corals back to front, each with its box in the document [x0, y0, x1, y1], whether it is
leafy (it sways, and more while scrolling) and whether it is one of the first (it rises before the
background). Edit NAMES, LEAFY and FIRST below when the layers change (numbers: the layer's place from the
bottom, the background being 0).
"""
import json, os, sys
from PIL import Image
from psd_tools import PSDImage

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'art/COMPOSITE.psd')
OUT = os.path.join(HERE, 'data/reef-psd')
NAMES = {1: 'green-dome', 2: 'teal-yellow-antler', 3: 'cream-rock', 4: 'green-blades', 5: 'teal-cactus', 6: 'teal-cactus-2',
         7: 'seaweed', 8: 'seaweed-2', 9: 'pink-petals', 10: 'orange-frond', 11: 'orange-tubes', 12: 'blue-vase',
         13: 'cream-tubes', 14: 'blue-polyps', 15: 'pale-tubes', 16: 'yellow-brain', 17: 'blue-tubes', 18: 'pale-tubes-2'}
LEAFY = {4, 7, 8, 10}
FIRST = {1, 2, 3, 4, 5, 6}

psd = PSDImage.open(SRC)
layers = [l for l in psd if l.visible]
os.makedirs(OUT, exist_ok=True)
bg = layers[0].topil().convert('RGB')
bg.save(os.path.join(OUT, 'background.jpg'), quality=92)
bg.resize((bg.width // 2, bg.height // 2), Image.LANCZOS).save(os.path.join(OUT, 'background-lo.jpg'), quality=88)
out = []
for i, l in enumerate(layers[1:], start=1):
    im = l.topil().convert('RGBA')
    name = NAMES.get(i, f'layer-{i}')
    f = f'{i:02d}-{name}'
    im.save(os.path.join(OUT, f + '.webp'), 'WEBP', quality=90, method=6)
    im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS).save(os.path.join(OUT, f + '-lo.webp'), 'WEBP', quality=88, method=6)
    out.append({'file': f, 'name': name, 'psd': l.name, 'bbox': list(l.bbox), 'leafy': i in LEAFY, 'first': i in FIRST})
    print(i, l.name, '→', f, l.bbox)
json.dump({'doc': list(psd.size), 'background': 'background', 'layers': out,
           'note': 'From COMPOSITE.psd, back to front. bbox = [x0, y0, x1, y1] in the document. first: rises before the background.'},
          open(os.path.join(OUT, 'reef.json'), 'w'), indent=1)

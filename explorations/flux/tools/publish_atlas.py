#!/usr/bin/env python3
"""Flux: make the web copies of the painted atlases.

The atlases you paint, assets/tex/atlas/col-1.png … col-4.png, are about 9 MB each. The page loads
lighter copies instead, col-1.webp … col-4.webp (about 1 MB each, quality 92), listed in atlas.json
as "web". Run this after painting an atlas:

    python3 tools/publish_atlas.py

If atlas.json has no "web" entry for a column (e.g. after tools/make_atlas.py rebuilt it), the page
loads the PNG, so nothing goes stale; it is only slower.
"""
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(HERE, 'assets', 'tex', 'atlas')
QUALITY = 92

path = os.path.join(DIR, 'atlas.json')
atlas = json.load(open(path))
for key, col in atlas['columns'].items():
    src = os.path.join(DIR, col['file'])
    web = os.path.splitext(col['file'])[0] + '.webp'
    Image.open(src).convert('RGB').save(os.path.join(DIR, web), 'WEBP', quality=QUALITY, method=6)
    col['web'] = web
    print(f"column {key}: {col['file']} {os.path.getsize(src) / 1e6:.1f} MB -> {web} {os.path.getsize(os.path.join(DIR, web)) / 1e6:.1f} MB")
json.dump(atlas, open(path, 'w'), indent=1)

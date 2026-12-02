"""Cut a painted fish out of its white ground, for the school in Metamorphosis.

    python3 tools/make_fish.py art/FISH01.png data/fish/fish01

Writes <out>.webp (hi, 1536 px wide) and <out>-lo.webp (768 px): RGBA, the fish facing right, trimmed to
its outline with a soft edge. The white is taken away only where it touches the border (a flood fill),
so the pale stripes inside the fish stay.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
w, h = im.size

# flood the paper from every border pixel that is near-white
probe = im.copy()
MARK = (0, 255, 1)
px = np.asarray(im).astype(int)
def whiteish(x, y):
    r, g, b = px[y, x]
    return min(r, g, b) > 225
for x in range(0, w, 8):
    for y in (0, h - 1):
        if whiteish(x, y) and probe.getpixel((x, y)) != MARK:
            ImageDraw.floodfill(probe, (x, y), MARK, thresh=38)
for y in range(0, h, 8):
    for x in (0, w - 1):
        if whiteish(x, y) and probe.getpixel((x, y)) != MARK:
            ImageDraw.floodfill(probe, (x, y), MARK, thresh=38)

p = np.asarray(probe)
paper = (p[..., 0] == 0) & (p[..., 1] == 255) & (p[..., 2] == 1)
alpha = Image.fromarray(np.where(paper, 0, 255).astype(np.uint8))
# close tiny holes the fill sneaked into, pull the edge in a pixel, then soften it
alpha = alpha.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.2))

# lift the white fringe left at the edge: where alpha is partial, unmix the paper
rgb = np.asarray(im).astype(np.float32) / 255
a = np.asarray(alpha).astype(np.float32) / 255
safe = np.maximum(a, 0.25)[..., None]
rgb = np.clip((rgb - (1 - safe)) / safe, 0, 1)
rgba = np.dstack([rgb * 255, a * 255]).astype(np.uint8)
fish = Image.fromarray(rgba, "RGBA")
bbox = fish.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
pad = 12
bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(w, bbox[2] + pad), min(h, bbox[3] + pad))
fish = fish.crop(bbox)
print("fish", fish.size, "aspect", round(fish.size[0] / fish.size[1], 4))
for width, suffix in ((1536, ""), (768, "-lo")):
    f = fish.resize((width, round(width * fish.size[1] / fish.size[0])), Image.LANCZOS)
    f.save(f"{out}{suffix}.webp", "WEBP", quality=88, method=6)
    print("wrote", f"{out}{suffix}.webp", f.size)

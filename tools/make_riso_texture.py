"""Recolour the steel (assets/img/texture.jpg) into the riso palette of the new logo:
pink, blue, black and white -> assets/img/texture-riso.jpg, used by the main pattern
on the landing page when <html data-palette="riso"> (see index.html).

    python3 tools/make_riso_texture.py            # from the repo root
    python3 tools/make_riso_texture.py 0.4        # shift the split: higher = more blue, lower = more pink

How it works: where the steel runs redder or yellower decides broad pink and blue zones
(blurred so they tile seamlessly); the steel's own light and dark detail is kept, deep pits
go to black and pale bloom to white.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

PINK  = np.array([221, 56, 103]) / 255
BLUE  = np.array([20, 41, 152]) / 255
BLACK = np.array([26, 26, 26]) / 255
WHITE = np.array([255, 255, 255]) / 255

ZONE_BLUR  = 38    # px: size of the pink / blue zones
ZONE_EDGE  = 6.0   # how sharp the edge between zones is (higher = less purple overlap)
DETAIL     = 2.2   # how strongly the steel's detail shows
BLACK_AT   = .42   # below this the detail runs to black
WHITE_AT   = .62   # above this it runs to white

SRC, OUT = "assets/img/texture.jpg", "assets/img/texture-riso.jpg"
split = float(sys.argv[1]) if len(sys.argv) > 1 else 0.0

a = np.asarray(Image.open(SRC).convert("RGB")).astype(np.float32) / 255
N = a.shape[0]

def wrapblur(arr, r):
    """blur that wraps round the edges, so the texture still tiles"""
    im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    big = Image.new("L", (N * 3, N * 3))
    for i in range(3):
        for j in range(3):
            big.paste(im, (i * N, j * N))
    big = big.filter(ImageFilter.GaussianBlur(r))
    return np.asarray(big.crop((N, N, 2 * N, 2 * N))).astype(np.float32) / 255

L = a @ np.array([.299, .587, .114])
warm = a[..., 0] - a[..., 1]
z = wrapblur((warm - warm.min()) / (warm.max() - warm.min()), ZONE_BLUR)
z = (z - z.mean()) / z.std()
z = 1 / (1 + np.exp(-(z - split) * ZONE_EDGE))      # 0 = blue zone, 1 = pink zone
base = BLUE * (1 - z[..., None]) + PINK * z[..., None]

Lb = wrapblur(L, 22)
d = np.clip(.5 + (L - Lb) * DETAIL + (Lb - Lb.mean()) * .6, 0, 1)
lo = np.clip(1 - d / BLACK_AT, 0, 1) ** 1.4
hi = np.clip((d - WHITE_AT) / (1 - WHITE_AT), 0, 1) ** 1.3
col = base * (1 - lo[..., None]) + BLACK * lo[..., None]
col = col * (1 - hi[..., None]) + WHITE * hi[..., None]

Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(OUT, quality=90)
print("wrote", OUT)

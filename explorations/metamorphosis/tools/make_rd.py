"""Grow a tileable reaction-diffusion labyrinth (Gray-Scott) for Metamorphosis.

    python3 tools/make_rd.py data/rd_field.png [seed]

Simulated on a 256 x 256 torus, then enlarged to 1024 x 1024 by Fourier interpolation, so it tiles
seamlessly and its contour is smooth at any threshold. The PNG holds the smooth field (white = the
stripes), not a cut: the piece thresholds it, and moves the threshold to make the pattern spread.
"""
import sys
import numpy as np
from PIL import Image

out = sys.argv[1]
rng = np.random.default_rng(int(sys.argv[2]) if len(sys.argv) > 2 else 7)
N, BIG = 256, 1024
Du, Dv, F, k = 0.16, 0.08, 0.029, 0.057          # a maze: long, branching stripes
U = np.ones((N, N)); V = np.zeros((N, N))
for _ in range(60):                               # scattered seeds
    x, y = rng.integers(0, N, 2); r = rng.integers(2, 6)
    U[y - r:y + r, x - r:x + r] = 0.5; V[y - r:y + r, x - r:x + r] = 0.25
V += rng.random((N, N)) * 0.02

def lap(Z):
    return (np.roll(Z, 1, 0) + np.roll(Z, -1, 0) + np.roll(Z, 1, 1) + np.roll(Z, -1, 1) - 4 * Z)
for i in range(14000):
    uvv = U * V * V
    U += Du * lap(U) - uvv + F * (1 - U)
    V += Dv * lap(V) + uvv - (F + k) * V

# Fourier enlarge (periodic, band-limited), then a light blur in the same space
Fv = np.fft.fftshift(np.fft.fft2(V))
pad = (BIG - N) // 2
Fb = np.zeros((BIG, BIG), complex); Fb[pad:pad + N, pad:pad + N] = Fv
fy = np.fft.fftshift(np.fft.fftfreq(BIG))[:, None]; fx = np.fft.fftshift(np.fft.fftfreq(BIG))[None, :]
Fb *= np.exp(-(fx ** 2 + fy ** 2) / (2 * 0.06 ** 2))
big = np.real(np.fft.ifft2(np.fft.ifftshift(Fb))) * (BIG / N) ** 2
lo, hi = np.percentile(big, 1), np.percentile(big, 99)
big = np.clip((big - lo) / (hi - lo), 0, 1)
Image.fromarray((big * 255).astype(np.uint8), "L").save(out, optimize=True)
print("wrote", out, "coverage at .5:", round(float((big > .5).mean()), 3))

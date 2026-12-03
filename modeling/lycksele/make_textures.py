"""Ransta natural fabric textures at real-world scale.

One tile = 200 mm x 200 mm at 2048 px (0.098 mm per pixel).
Plain-weave cotton canvas, ~28 threads/cm, with slubs (thickness variation along the yarn)
and dark cotton neps (seed-coat flecks) as seen on the product close-up photo.
"""
import numpy as np
from PIL import Image

S = 2048
TILE_MM = 200.0
THREADS_PER_CM = 28
rng = np.random.default_rng(7)

def tile_noise(size, cells, seed):
    r = np.random.default_rng(seed)
    g = r.random((cells, cells))
    x = np.arange(size) / size * cells
    i0 = np.floor(x).astype(int); t = x - i0; t = t * t * (3 - 2 * t)
    i1 = (i0 + 1) % cells
    a = g[np.ix_(i0, i0)] * (1 - t)[None, :] + g[np.ix_(i0, i1)] * t[None, :]
    b = g[np.ix_(i1, i0)] * (1 - t)[None, :] + g[np.ix_(i1, i1)] * t[None, :]
    return a * (1 - t)[:, None] + b * t[:, None]

def fbm(size, seed, octs):
    out = np.zeros((size, size))
    for k, (c, a) in enumerate(octs):
        out += tile_noise(size, c, seed + k * 31) * a
    return out

n_threads = int(TILE_MM / 10 * THREADS_PER_CM)          # 560 threads per tile
coord = np.arange(S) / S * n_threads
u = np.broadcast_to(coord[None, :], (S, S))              # warp runs along v, indexed by u
v = np.broadcast_to(coord[:, None], (S, S))
iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
fu, fv = u - iu, v - iv

# per-yarn slub: thickness/brightness varies slowly along each yarn
def yarn_var(n, seed, cells_along):
    r = np.random.default_rng(seed)
    along = np.stack([tile_noise(S, cells_along, seed + k)[0] for k in range(8)])
    pick = r.integers(0, 8, n)
    amp = r.random(n) * .6 + .4
    return along, pick, amp

al_w, pk_w, am_w = yarn_var(n_threads, 11, 24)
al_f, pk_f, am_f = yarn_var(n_threads, 23, 24)
rows = np.arange(S)
warp_slub = al_w[pk_w[iu % n_threads], rows[:, None].repeat(S, 1)] * am_w[iu % n_threads]
weft_slub = al_f[pk_f[iv % n_threads], np.arange(S)[None, :].repeat(S, 0)] * am_f[iv % n_threads]

warp_prof = np.sin(np.clip(fu, 0, 1) * np.pi) ** .7      # round yarn cross-section
weft_prof = np.sin(np.clip(fv, 0, 1) * np.pi) ** .7
warp_up = ((iu + iv) % 2 == 0)
# over/under: the yarn on top also bulges along its float
warp_h = warp_prof * (0.55 + 0.45 * np.sin(fv * np.pi)) * (0.85 + .3 * warp_slub)
weft_h = weft_prof * (0.55 + 0.45 * np.sin(fu * np.pi)) * (0.85 + .3 * weft_slub)
height = np.where(warp_up, warp_h * 1.0 + weft_h * .35, weft_h * 1.0 + warp_h * .35)
fibre = fbm(S, 5, [(256, .5), (512, .5)])
height = height * .85 + fibre * .25

# colour: unbleached cotton (sRGB ~ #e5dbc6), slight mottling, yarn variation
base = np.array([226, 214, 190], dtype=float) / 255
mott = fbm(S, 9, [(4, .5), (8, .3), (16, .2)]) - .5
yarnc = np.where(warp_up, warp_slub, weft_slub) - .5
lum = 1 + mott * .06 + yarnc * .05 + (height - .5) * .07
col = base[None, None, :] * lum[..., None]

# neps: small dark flecks, 0.2-0.7 mm, ~0.6 per cm^2
n_neps = int(TILE_MM * TILE_MM / 100 * 0.12)
yy, xx = np.mgrid[0:S, 0:S]
nep_col = np.array([95, 78, 60], dtype=float) / 255
for _ in range(n_neps):
    cx, cy = rng.random(2) * S
    r_px = (rng.random() * .25 + .18) / (TILE_MM / S)       # mm -> px
    elong = rng.random() * 1 + 1; ang = rng.random() * np.pi
    x0, x1 = int(cx - r_px * 4), int(cx + r_px * 4) + 1
    y0, y1 = int(cy - r_px * 4), int(cy + r_px * 4) + 1
    sx = (np.arange(x0, x1) % S); sy = (np.arange(y0, y1) % S)
    gx, gy = np.meshgrid(np.arange(x0, x1) - cx, np.arange(y0, y1) - cy)
    rx = gx * np.cos(ang) + gy * np.sin(ang); ry = -gx * np.sin(ang) + gy * np.cos(ang)
    d = np.sqrt((rx / elong) ** 2 + ry ** 2) / r_px
    a = np.clip(1.4 - d, 0, 1) * (rng.random() * .4 + .45)
    blk = col[np.ix_(sy, sx)]
    col[np.ix_(sy, sx)] = blk * (1 - a[..., None]) + nep_col * a[..., None]

Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save('ransta_basecolor.png')

# tangent-space normal map from height (OpenGL convention, +Y up, as glTF expects)
px_mm = TILE_MM / S
gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * px_mm)
gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * px_mm)
k = 0.06                                                  # yarn relief in mm per unit height
nx, ny, nz = -gx * k, gy * k, np.ones_like(gx)
l = np.sqrt(nx * nx + ny * ny + nz * nz)
nrm = np.stack([nx / l, ny / l, nz / l], -1) * .5 + .5
Image.fromarray((nrm * 255).astype(np.uint8)).save('ransta_normal.png')

# roughness: cotton is matte; flecks and fibre fuzz slightly rougher
rough = np.clip(.86 + (fibre - .5) * .08 + (1 - lum) * .2, 0, 1)
Image.fromarray((rough * 255).astype(np.uint8)).save('ransta_roughness.png')
print('textures written', S, 'px per', TILE_MM, 'mm;', n_threads, 'threads;', n_neps, 'neps')

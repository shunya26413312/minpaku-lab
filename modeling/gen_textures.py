"""Real-scale PBR textures for the product batch.

Each texture states the physical size one tile covers. Geometry UVs are written in
metres / tile, so the texture lands at true scale on every board and cushion.
"""
import numpy as np
from PIL import Image
import os

OUT = 'tex'
os.makedirs(OUT, exist_ok=True)


def tile_noise(size, cells, seed, aspect=1):
    """Tileable value noise; aspect stretches cells along u (columns)."""
    r = np.random.default_rng(seed)
    cu, cv = max(1, cells // aspect), cells
    g = r.random((cv, cu))
    def axis(n, c):
        x = np.arange(n) / n * c
        i0 = np.floor(x).astype(int); t = x - i0; t = t * t * (3 - 2 * t)
        return i0 % c, (i0 + 1) % c, t
    a0, a1, tu = axis(size, cu)
    b0, b1, tv = axis(size, cv)
    top = g[b0][:, a0] * (1 - tu) + g[b0][:, a1] * tu
    bot = g[b1][:, a0] * (1 - tu) + g[b1][:, a1] * tu
    return top * (1 - tv)[:, None] + bot * tv[:, None]


def fbm(size, seed, octs, aspect=1):
    out = np.zeros((size, size))
    for k, (c, a) in enumerate(octs):
        out += tile_noise(size, c, seed + 17 * k, aspect) * a
    return out


def save_rgb(name, arr):
    Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}.png')


def normal_from_height(h, px_mm, relief_mm):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px_mm)
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px_mm)
    nx, ny, nz = -gx * relief_mm, gy * relief_mm, np.ones_like(gx)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l, ny / l, nz / l], -1) * .5 + .5


def wood(name, S, tile_mm, base, late, rings_per_m, warp, knots, rays, rough, seed):
    """Flat-sawn board, grain running along U (columns)."""
    rng = np.random.default_rng(seed)
    v = np.arange(S)[:, None] / S * tile_mm / 1000
    # long, gentle "cathedral" warping of the rings along the grain
    u = np.arange(S)[None, :] / S
    w1 = fbm(S, seed, [(2, .7), (4, .35), (8, .15)], aspect=2) - .5
    w2 = fbm(S, seed + 5, [(16, .5), (32, .3)], aspect=8) - .5
    arch = (np.sin((u * 2 + w1 * .6) * np.pi) * .5 + .5) ** 2 * warp * .5   # cathedral arches
    spacing = (fbm(S, seed + 13, [(6, .6), (12, .4)], aspect=12) - .5) * 3   # uneven ring widths
    phase = v * rings_per_m + arch + w1 * warp + w2 * warp * .1 + spacing
    ring = phase - np.floor(phase)
    ring_id = np.floor(phase).astype(int)
    strength = .35 + .65 * np.random.default_rng(seed + 2).random(4096)[ring_id % 4096]
    width = .55 + .25 * np.random.default_rng(seed + 4).random(4096)[ring_id % 4096]
    latewood = (np.clip((ring - width) / (1 - width), 0, 1) ** 1.4) * strength
    fibre = fbm(S, seed + 9, [(64, .4), (128, .35), (256, .25)], aspect=10)
    tone = fbm(S, seed + 3, [(2, .6), (4, .4)]) - .5
    col = np.array(base)[None, None, :] * (1 + tone[..., None] * .12 + (fibre[..., None] - .5) * .08)
    col = col * (1 - latewood[..., None]) + np.array(late)[None, None, :] * latewood[..., None]
    height = latewood * .5 + fibre * .3
    rgh = np.full((S, S), rough) + latewood * .05
    yy, xx = np.mgrid[0:S, 0:S]
    px_mm = tile_mm / S
    for _ in range(knots):          # small knots: dark crisp core with a darker rim
        cx, cy = rng.random(2) * S
        r = (rng.random() * 5 + 4) / px_mm
        dx = (xx - cx + S / 2) % S - S / 2; dy = (yy - cy + S / 2) % S - S / 2
        d = np.sqrt((dx / 1.3) ** 2 + dy ** 2) / r
        core = np.clip((1 - d) * 6, 0, 1)
        rim = np.clip(1 - np.abs(d - 1) * 5, 0, 1)
        swirl = np.clip(1 - np.abs(d - 1.8) * 1.5, 0, 1) * .25
        knot = np.array(late) * .62
        col = col * (1 - core[..., None] * .85) + knot * core[..., None] * .85
        col = col * (1 - rim[..., None] * .6) + np.array(late)[None, None, :] * .5 * rim[..., None] * .6
        col = col * (1 - swirl[..., None] * .3)
        height += core * .3
    if rays:                         # beech: small dark ray flecks along the grain
        n = int(S * S / 2200)
        for _ in range(n):
            cx, cy = rng.integers(0, S, 2)
            ln = int((rng.random() * 2 + 1) / px_mm); th = max(1, int(.3 / px_mm))
            a = rng.random() * .15 + .06
            xs = np.arange(cx, cx + ln) % S; ys = np.arange(cy, cy + th) % S
            col[np.ix_(ys, xs)] *= 1 - a
    save_rgb(f'{name}_albedo', col)
    save_rgb(f'{name}_normal', normal_from_height(height, px_mm, .04))
    Image.fromarray((np.clip(rgh, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{name}_rough.png')


def fabric(name, S, tile_mm, threads_per_cm, base, heather, mottle, seed):
    """Woven upholstery; heather = per-yarn colour spread (melange)."""
    rng = np.random.default_rng(seed)
    n = int(tile_mm / 10 * threads_per_cm)
    c = np.arange(S) / S * n
    u = np.broadcast_to(c[None, :], (S, S)); v = np.broadcast_to(c[:, None], (S, S))
    iu, iv = np.floor(u).astype(int) % n, np.floor(v).astype(int) % n
    fu, fv = u - np.floor(u), v - np.floor(v)
    up = (iu + iv) % 2 == 0
    wp = np.sin(fu * np.pi) ** .7 * (.55 + .45 * np.sin(fv * np.pi))
    wf = np.sin(fv * np.pi) ** .7 * (.55 + .45 * np.sin(fu * np.pi))
    h = np.where(up, wp + wf * .35, wf + wp * .35)
    fib = fbm(S, seed, [(S // 8, .5), (S // 4, .5)])
    h = h * .85 + fib * .25
    along_v = fbm(S, seed + 7, [(S // 4, .6), (S // 2, .4)], aspect=1)
    mel_w = (tile_noise(S, S // 2, seed + 8, aspect=16) - .5) * 2   # streaks along u
    mel_f = (tile_noise(S, S // 2, seed + 9, aspect=16).T - .5) * 2  # streaks along v
    yarn = np.where(up, mel_f, mel_w) + (along_v - .5)
    m = fbm(S, seed + 4, [(4, .5), (8, .3), (16, .2)]) - .5
    lum = 1 + yarn[..., None] * heather + m[..., None] * mottle + (h[..., None] - .5) * .08
    col = np.array(base)[None, None, :] * lum
    save_rgb(f'{name}_albedo', col)
    save_rgb(f'{name}_normal', normal_from_height(h, tile_mm / S, .05))


def foil(name, S, tile_mm, base, seed):
    """Paper-foil / melamine: near-flat with a faint emboss."""
    n = fbm(S, seed, [(32, .4), (64, .3), (128, .3)])
    col = np.array(base)[None, None, :] * (1 + (n[..., None] - .5) * .015)
    save_rgb(f'{name}_albedo', col)
    save_rgb(f'{name}_normal', normal_from_height(n, tile_mm / S, .006))


srgb = lambda *c: tuple(x / 255 for x in c)
def marble_print():
    size = 1024
    noise = fbm(size, 71, [(4, .68), (12, .23), (39, .09)])
    fine = fbm(size, 72, [(15, .55), (45, .31), (130, .14)])
    y, x = np.indices((size, size)) / size
    phase = 2 * np.pi * (y * 6 + x * 2 + noise * 2.5)
    vein = np.exp(-((np.sin(phase) + .07) / .11) ** 2) * (.3 + fine * .7)
    brightness = 1 - vein * .23 - (1 - noise) * .075
    save_rgb('marble_print_albedo', brightness[..., None] * np.array(srgb(247, 247, 249)))


marble_print()
wood('pine', 2048, 1000, srgb(229, 197, 146), srgb(201, 152, 92), 120, 14, 4, False, .72, 11)
wood('beech', 2048, 600, srgb(232, 205, 178), srgb(214, 178, 146), 260, 5, 0, True, .45, 23)
wood('bamboo', 1024, 600, srgb(191, 147, 99), srgb(161, 113, 65), 300, 3, 0, False, .46, 29)
wood('oak_medium', 1024, 800, srgb(150, 98, 63), srgb(112, 67, 39), 135, 8, 0, True, .48, 53)
wood('oak_print', 1024, 1000, srgb(204, 164, 120), srgb(174, 130, 86), 132, 14, 2, True, .57, 59)
wood('whitewash', 1024, 800, srgb(240, 234, 219), srgb(222, 213, 194), 154, 5, 0, False, .53, 61)
fabric('beige', 1024, 80, 22, srgb(194, 180, 163), .09, .04, 31)
fabric('green_fabric', 1024, 80, 22, srgb(147, 174, 167), .12, .05, 43)
fabric('mattress', 1024, 60, 30, srgb(246, 246, 244), .01, .02, 37)
foil('foilwhite', 512, 300, srgb(241, 240, 236), 41)
print('textures ok:', sorted(os.listdir(OUT)))

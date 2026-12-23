#!/usr/bin/env python3
"""Paints the backdrop every GitWorld theme draws behind the city.

    python3 gitworld/art/paint.py        (needs numpy and Pillow)

Writes gitworld/art/<theme>.jpg, and the season themes at other times of day
as <theme>-<dawn|day|dusk|night>.jpg (all of them, or only those named on
the command line). It paints at twice the city's size (1800 x 582) and
saves at 1.5 times (1350 x 437) to keep the SVGs small; the pixel-art
Game Boy picture stays at full size so its pixels stay square. The
pictures are procedural paintings (layered noise, gradients and glow), not
photos or AI images. Every random choice is seeded, and the JPEGs are
committed, so the city's SVG only changes when the city does. Run this again
only when you change a painting.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

W, H = 1800, 422
PAD = 160  # rows of sky above y = 0 (the city's own sky starts there too)
FULL = H + PAD  # the whole painting: y runs from -PAD to H
SAVE_W, SAVE_H = 1350, 437
HERE = os.path.dirname(os.path.abspath(__file__))
YY, XX = np.mgrid[0:FULL, 0:W].astype(np.float32)
YY = YY - PAD


def at(y):
    """The array row for a height y in the painting."""
    return int(min(FULL, max(0, y + PAD)))


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def gradient(stops):
    """Vertical gradient through (position 0..1, colour) stops."""
    pos = np.array([p for p, _ in stops], np.float32)
    cols = np.stack([hexrgb(c) for _, c in stops])
    t = np.arange(FULL, dtype=np.float32) / (FULL - 1)
    out = np.stack([np.interp(t, pos, cols[:, ch]) for ch in range(3)], axis=-1).astype(np.float32)
    return np.repeat(out[:, None, :], W, axis=1)


def upsample(a, w, h):
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.BICUBIC))


def fbm2(rng, sx, sy, octaves=5, gain=0.5):
    """2-D fractal noise in 0..1; sx, sy = feature size in pixels."""
    out = np.zeros((FULL, W), np.float32)
    amp, total = 1.0, 0.0
    for _ in range(octaves):
        gw, gh = max(2, int(W / sx) + 3), max(2, int(FULL / sy) + 3)
        out += amp * upsample(rng.random((gh, gw)), W, FULL)
        total += amp
        amp *= gain
        sx, sy = sx / 2, sy / 2
    out /= total
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def fbm1(rng, scale, octaves=6, gain=0.5, ridged=False):
    """1-D fractal noise across the width, roughly -1..1."""
    out = np.zeros(W, np.float32)
    amp, total = 1.0, 0.0
    for _ in range(octaves):
        n = max(2, int(W / scale) + 3)
        v = upsample(rng.random((1, n)) * 2 - 1, W, 1)[0]
        if ridged:
            v = 1 - 2 * np.abs(v)
        out += amp * v
        total += amp
        amp *= gain
        scale /= 2
    return out / total


def mix(a, b, t):
    t = np.asarray(t, np.float32)
    if t.ndim == 2:
        t = t[..., None]
    return a + (b - a) * t


def glow(img, cx, cy, r, col, strength):
    d = np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)
    g = np.exp(-(d / r) ** 1.6) * strength
    return mix(img, hexrgb(col), g)


def layer(img, ridge_y, col, haze, haze_k, light=None, light_col=None, tex=None):
    """Fill everything below a ridge line with a colour, faded toward the
    haze colour by haze_k, with optional rim light and texture."""
    c = mix(hexrgb(col), hexrgb(haze), haze_k)
    fill = np.broadcast_to(c, img.shape).astype(np.float32)
    if tex is not None:
        fill = fill * (0.9 + 0.2 * tex)[..., None]
    depth = YY - ridge_y[None, :]
    if light is not None:
        rim = np.clip(1 - depth / 7, 0, 1) * light[None, :]
        fill = mix(fill, hexrgb(light_col), rim * 0.8)
    return mix(img, fill, np.clip(depth + 0.5, 0, 1))  # soft 1px edge


def smooth(v, n=21):
    return np.convolve(np.pad(v, n, mode='edge'), np.ones(n) / n, mode='same')[n:-n].astype(np.float32)


def finish(img, rng, name, blur=0.6, quality=78):
    img = img + (rng.random(img.shape[:2])[..., None] - 0.5) * 5  # paper grain
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(blur))
    path = os.path.join(HERE, name + '.jpg')
    im = im.resize((SAVE_W, SAVE_H), Image.LANCZOS)
    im.save(path, quality=quality, optimize=True, progressive=True)
    print(f'{name}.jpg  {os.path.getsize(path) // 1024} KB')


def golden_hour():
    rng = np.random.default_rng(7)
    img = gradient([(0, '#3a1f5e'), (0.3, '#743a7c'), (0.55, '#c85272'), (0.75, '#f38a60'), (1, '#ffc27a')])
    sx, sy = 940, 236  # the sun sits above the theme's street glare
    img = glow(img, sx, sy, 420, '#ffcf8a', 0.55)
    img = glow(img, sx, sy, 140, '#ffe9b8', 0.7)
    # streaky clouds lit from below
    n = fbm2(rng, 520, 30, octaves=5)
    band = np.clip(1 - np.abs(YY / H - 0.32) / 0.2, 0, 1)
    cl = np.clip((n - 0.52) * 4, 0, 1) * band
    near = np.exp(-np.abs(XX - sx) / 700)
    img = mix(img, mix(hexrgb('#8a3a6e'), hexrgb('#ffb08a'), near), cl * 0.75)
    d = np.sqrt((XX - sx) ** 2 + (YY - sy) ** 2)
    img = mix(img, hexrgb('#fff3cf'), np.clip((64 - d) / 2, 0, 1))  # sun disc
    haze = '#f39a74'
    toward = np.exp(-np.abs(np.arange(W) - sx) / 500).astype(np.float32)
    for k, (base, amp, col, hk) in enumerate([(215, 120, '#a8587e', 0.4), (255, 105, '#7a3468', 0.22), (298, 80, '#4f1f52', 0.08), (340, 60, '#2c1630', 0.0)]):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, 520 - k * 90, ridged=k < 2))
        img = layer(img, ridge, col, haze, hk, light=toward * (1 - k * 0.2), light_col='#ffb36b', tex=fbm2(rng, 60, 20, 3))
    finish(img, rng, 'golden-hour')


def aurora():
    rng = np.random.default_rng(11)
    img = gradient([(0, '#020814'), (0.45, '#06182e'), (0.75, '#0c3048'), (1, '#1b5566')])
    # faint galaxy band and stars
    gal = fbm2(rng, 220, 220, 5) * np.exp(-((YY - (0.55 * XX * H / W + 20)) / 70) ** 2)
    img = mix(img, hexrgb('#5a7aa8'), gal * 0.35)
    s = rng.random((FULL, W))
    star = (s > 0.9985) & (YY < H * 0.75)
    k = (rng.random(int(star.sum())) * 0.7 + 0.3)[:, None]
    img[star] = img[star] + (hexrgb('#e8f4ff') - img[star]) * k
    for _ in range(26):
        x, y = rng.random() * W, rng.random() * (H * 0.6 + PAD) - PAD
        img = glow(img, x, y, 4, '#d8ecff', 0.5)
    # green glow low in the sky, under the theme's aurora curtains
    img = mix(img, hexrgb('#2ee6a0'), np.exp(-((YY - 150) / 70) ** 2) * (0.25 + 0.25 * fbm2(rng, 300, 400, 3)))
    haze = '#1d4c62'
    for k, (base, amp, col, hk) in enumerate([(220, 120, '#2a4f6e', 0.45), (268, 90, '#18344f', 0.25), (318, 60, '#0c2036', 0.05)]):
        ridge = base - amp * (0.45 + 0.55 * fbm1(rng, 520 - k * 100, ridged=True))
        img = layer(img, ridge, col, haze, hk, tex=fbm2(rng, 90, 90, 3))
        # moonlit snow on the upper slopes, thicker on high peaks; slopes
        # facing the moon (left) are brighter
        depth = YY - ridge[None, :]
        cap = (8 + 30 * np.clip((base - ridge) / amp, 0, 1) * (0.6 + 0.4 * fbm1(rng, 120, octaves=3)))[None, :]
        cap = cap + 6 * (fbm2(rng, 26, 18, 3) - 0.5)
        lit = np.clip(smooth(np.gradient(ridge)) * -0.9 + 0.55, 0.25, 1)[None, :]
        snow = np.clip(cap - depth, 0, 1) * (depth >= 0)
        snowcol = mix(hexrgb('#7f98b4'), hexrgb('#eef6ff'), lit) * (1 - 0.25 * k)
        img = mix(img, snowcol, snow * (1 - hk * 0.6))
    finish(img, rng, 'aurora')


def mars():
    rng = np.random.default_rng(23)
    img = gradient([(0, '#160806'), (0.35, '#3e170f'), (0.7, '#94421f'), (1, '#e08a52')])
    # a ringed giant rising over the colony
    px, py, pr = 300, 128, 92
    d = np.sqrt((XX - px) ** 2 + (YY - py) ** 2)
    img = glow(img, px, py, pr * 1.8, '#f0b48a', 0.18)
    ring = np.abs(((XX - px) / (pr * 2.1)) ** 2 + ((YY - py) / (pr * 0.42)) ** 2 - 1)
    ringk = np.clip(0.08 - ring, 0, 0.08) / 0.08 * 0.75
    img = mix(img, hexrgb('#f6dcc0'), ringk * ((YY <= py) & (d > pr)))  # ring behind the planet
    bands = 0.5 + 0.5 * np.sin((YY - py) / pr * 9 + fbm2(rng, 120, 40, 3) * 3)
    shade = np.clip(1 - ((XX - px + pr * 0.45) ** 2 + (YY - py + pr * 0.3) ** 2) / (pr * 1.9) ** 2, 0.15, 1)
    pcol = mix(hexrgb('#c98a62'), hexrgb('#f1d2b0'), bands) * shade[..., None]
    img = mix(img, pcol, np.clip(pr - d, 0, 1))
    img = mix(img, hexrgb('#f6dcc0'), ringk * (YY > py))  # ring in front
    # drifting dust
    img = mix(img, hexrgb('#d9875a'), fbm2(rng, 400, 50, 4) * np.clip((YY - 120) / 260, 0, 1) * 0.45)
    haze = '#d07a4a'
    for k, (base, amp, col, hk) in enumerate([(250, 80, '#b0603a', 0.5), (292, 72, '#86381f', 0.25), (338, 56, '#5a2214', 0.05)]):
        n = 0.5 + 0.5 * fbm1(rng, 900 - k * 200, octaves=5)
        mesa = np.clip((n - 0.42) * 7, 0, 1)  # flat tops, steep cliffs
        ridge = base - amp * mesa - 6 * fbm1(rng, 60, octaves=3)
        strata = 0.5 + 0.5 * np.sin(YY / (3 + k) + fbm2(rng, 200, 30, 3) * 4)
        img = layer(img, ridge, col, haze, hk, tex=strata, light=np.clip(-np.gradient(ridge) * 0.4, 0, 1), light_col='#f0a070')
    finish(img, rng, 'mars-colony')



# ---- helpers for the other themes -------------------------------------------

def stars(img, rng, density=0.0012, ymax=0.7, col='#ffffff', big=20):
    s = rng.random((FULL, W))
    star = (s > 1 - density) & (YY < H * ymax)
    k = (rng.random(int(star.sum())) * 0.7 + 0.3)[:, None]
    img[star] = img[star] + (hexrgb(col) - img[star]) * k
    for _ in range(big):
        img = glow(img, rng.random() * W, rng.random() * (H * ymax * 0.9 + PAD) - PAD, 3.5, col, 0.55)
    return img


def ridges(img, rng, specs, haze, light_col=None, tex_size=(70, 30), ridged=True):
    """specs: (base y, amplitude, colour, haze amount, feature size)."""
    for k, (base, amp, col, hk, scale) in enumerate(specs):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, scale, ridged=ridged and k < 2))
        light = np.clip(-smooth(np.gradient(ridge)) * 0.5 + 0.2, 0, 1) if light_col else None
        img = layer(img, ridge, col, haze, hk, light=light, light_col=light_col, tex=fbm2(rng, *tex_size, 3))
    return img


def clouds(img, rng, col, y0, y1, amount=0.7, sx=420, sy=60, cut=0.5, under=None):
    if y0 < 150:
        y0 -= 110  # high clouds fill the top of the sky too
    n = fbm2(rng, sx, sy, octaves=5)
    band = np.clip(1 - np.abs(YY - (y0 + y1) / 2) / ((y1 - y0) / 2), 0, 1) ** 0.7
    c = np.clip((n - cut) * 4, 0, 1) * band
    if under:  # lit from below: the lower edge takes the light colour
        lower = np.clip((YY - y0) / (y1 - y0), 0, 1)
        colour = mix(hexrgb(col), hexrgb(under), lower)
        return mix(img, colour, c * amount)
    return mix(img, hexrgb(col), c * amount)


def skyline(img, rng, base, hmin, hmax, wmin, wmax, col, lights=None, light_k=0.0, spires=0.2, domes=0.0):
    """Distant towers (and domes) standing on y = base."""
    x = -10.0
    mask = np.zeros((FULL, W), np.float32)
    dots = []
    while x < W:
        w = wmin + rng.random() * (wmax - wmin)
        h = hmin + rng.random() * (hmax - hmin)
        x0, x1 = int(max(0, x)), int(min(W, x + w))
        if rng.random() < domes:
            cx, r = (x0 + x1) / 2, w / 2
            mask = np.maximum(mask, (((XX - cx) / r) ** 2 + ((YY - (base - h)) / (r * 1.1)) ** 2 <= 1) & (YY <= base - h))
            mask[at(base - h - r * 1.1 - 26):at(base - h), int(cx - 1):int(cx + 2)] = 1
        if x1 > x0:
            mask[at(base - h):at(base), x0:x1] = 1
            if rng.random() < spires:
                cx = (x0 + x1) // 2
                mask[at(base - h - 30 - rng.random() * 40):at(base - h), cx - 1:cx + 2] = 1
            if lights is not None:
                win = (rng.random((int(h) // 8 + 1, int(w) // 6 + 1)) < light_k)
                for j, i in zip(*np.nonzero(win)):
                    yy, xx = int(base - h + 6 + j * 8), int(x0 + 3 + i * 6)
                    if yy < base - 3 and xx < x1 - 2:
                        dots.append((yy, xx, rng.choice(lights)))
        x += w + rng.random() * 6
    img = mix(img, hexrgb(col), mask)
    for yy, xx, c in dots:
        img[at(yy):at(yy) + 3, xx:xx + 2] = hexrgb(c)
    return img


def lights_on(img, rng, base, top, cols, k):
    """Scatter tiny lit windows over a band (for distant cities)."""
    m = (rng.random((FULL, W)) < k) & (YY > top) & (YY < base)
    idx = np.nonzero(m)
    for y, x in zip(*idx):
        img[y:y + 2, x:x + 2] = hexrgb(cols[(x * 7 + y) % len(cols)])
    return img


# ---- the other themes ----------------------------------------------------------

def classic_blue():
    rng = np.random.default_rng(31)
    img = gradient([(0, '#020510'), (0.5, '#071026'), (0.8, '#0c1a38'), (1, '#16305a')])
    gal = fbm2(rng, 260, 200, 5) * np.exp(-((YY - (130 - 0.08 * XX)) / 60) ** 2)
    img = mix(img, hexrgb('#3d5d9a'), gal * 0.4)
    img = stars(img, rng, 0.0016, 0.75, '#cfe2ff', 30)
    img = mix(img, hexrgb('#2a5aa8'), np.exp(-((YY - 330) / 60) ** 2) * 0.35)  # city glow on the horizon
    img = ridges(img, rng, [(270, 90, '#13284e', 0.3, 600), (318, 60, '#0c1c3c', 0.1, 420)], '#1c3a6a')
    img = lights_on(img, rng, 380, 300, ['#ffd27a', '#9fd0ff', '#ffe9b0'], 0.0035)
    finish(img, rng, 'classic-blue')


def synthwave():
    rng = np.random.default_rng(37)
    img = gradient([(0, '#12072c'), (0.3, '#2c0f52'), (0.55, '#5a1470'), (0.78, '#a3207e'), (1, '#ff5f8f')])
    img = stars(img, rng, 0.0012, 0.45, '#ffc8f4', 16)
    img = mix(img, hexrgb('#ff7ab8'), np.exp(-((YY - 300) / 50) ** 2) * 0.35)
    # neon wireframe mountains
    for k, (base, amp, col, line) in enumerate([(300, 150, '#2a0c4a', '#ff4fd8'), (340, 90, '#1a0838', '#22d3ee')]):
        ridge = base - amp * np.clip(0.5 + 0.6 * fbm1(rng, 700 - k * 250, octaves=4, ridged=True), 0, 1)
        depth = YY - ridge[None, :]
        body = depth >= 0
        img = mix(img, hexrgb(col), body * 1.0)
        grid = ((np.abs(((YY - ridge[None, :]) % 16) - 8) > 7) | (np.abs((XX % 40) - 20) > 19)) & body
        img = mix(img, hexrgb(line), grid * 0.25 * np.clip(1 - depth / 120, 0.2, 1))
        img = mix(img, hexrgb(line), (np.abs(depth) < 2.2) * 0.95)
    finish(img, rng, 'synthwave', blur=0.4)


def neon_rain():
    rng = np.random.default_rng(41)
    img = gradient([(0, '#090b22'), (0.4, '#141a42'), (0.75, '#2a2660'), (1, '#4b3578')])
    img = clouds(img, rng, '#1a1f48', 0, 260, 0.9, 520, 90, 0.42, under='#5a4a9a')
    img = mix(img, hexrgb('#d946ef'), np.exp(-((YY - 360) / 70) ** 2) * (0.25 + 0.25 * fbm2(rng, 300, 100, 3)))
    img = mix(img, hexrgb('#22d3ee'), np.exp(-((XX - 1400) / 300) ** 2 - ((YY - 360) / 60) ** 2) * 0.25)
    img = skyline(img, rng, 422, 90, 230, 30, 70, '#1e1c48', lights=['#ff4fd8', '#22d3ee', '#ffd166'], light_k=0.06, spires=0.35)
    # rain streaks
    r = fbm2(rng, 3, 140, 2)
    img = mix(img, hexrgb('#b7c4ff'), np.clip((r - 0.7) * 3, 0, 1) * 0.18)
    finish(img, rng, 'neon-rain')


def winter_night(name='winter-night', sky=((0, '#08112a'), (0.5, '#13244b'), (0.85, '#22396b'), (1, '#34507e')), star=1, air='#7fb0ff', haze='#2b4472',
                 hills=('#22365f', '#16284c', '#0f1d3a'), snow=('#8aa2c4', '#f2f6ff'), pine='#0c1a33', cloud=None):
    rng = np.random.default_rng(43)
    img = gradient(sky)
    clear, img = img, stars(img.copy(), rng, 0.0016, 0.7, '#e6eeff', 26)
    img = mix(clear, img, star)
    img = mix(img, hexrgb(air), np.exp(-((YY - 280) / 80) ** 2) * 0.18)
    if cloud:
        img = clouds(img, np.random.default_rng(7), cloud[0], 20, 210, cloud[2], 420, 60, 0.52, under=cloud[1])
    for k, (base, amp, hk) in enumerate([(224, 190, 0.35), (286, 110, 0.15), (336, 60, 0.0)]):
        ridge = base - amp * (0.45 + 0.55 * fbm1(rng, 560 - k * 120, ridged=True))
        img = layer(img, ridge, hills[k], haze, hk, tex=fbm2(rng, 80, 80, 3))
        depth = YY - ridge[None, :]
        cap = (34 * np.clip((base - ridge) / amp - 0.3, 0, 1))[None, :] + 6 * (fbm2(rng, 26, 18, 3) - 0.5)
        lit = np.clip(smooth(np.gradient(ridge)) * 0.9 + 0.55, 0.25, 1)[None, :]  # moon on the right
        img = mix(img, mix(hexrgb(snow[0]), hexrgb(snow[1]), lit) * (1 - 0.2 * k * star), np.clip(cap - depth, 0, 1) * (depth >= 0) * (1 - hk * 0.6))
        # pines on the nearest slopes
        if k == 2:
            for _ in range(160):
                x = rng.random() * W
                y = ridge[int(x)] + 4 + rng.random() * 10
                h = 18 + rng.random() * 22
                tri = (np.abs(XX - x) < (YY - (y - h)) * 0.32) & (YY > y - h) & (YY < y + 4)
                img = mix(img, hexrgb(pine), tri * 1.0)
    finish(img, rng, name)


def diwali():
    rng = np.random.default_rng(47)
    img = gradient([(0, '#0e0820'), (0.45, '#231240'), (0.8, '#4a1f55'), (1, '#8a3a4a')])
    img = stars(img, rng, 0.0012, 0.6, '#ffd8a8', 18)
    img = mix(img, hexrgb('#ff9a3c'), np.exp(-((YY - 360) / 70) ** 2) * 0.35)
    img = skyline(img, rng, 422, 70, 170, 40, 110, '#2a1238', lights=['#ffd27a', '#ffb347', '#ffe9b0'], light_k=0.12, spires=0.25, domes=0.45)
    # strings of lamps along the far rooftops
    for _ in range(14):
        x0, y0 = rng.random() * W, 250 + rng.random() * 80
        for i in range(18):
            x = x0 + i * 9
            y = y0 + 14 * np.sin(i / 17 * np.pi)
            img = glow(img, x, y, 3, ['#ffd27a', '#ff8fd0', '#ffb347'][i % 3], 0.8)
    finish(img, rng, 'diwali')


def pastel_day(name='pastel-day', sky=((0, '#8ccbff'), (0.6, '#b6dfff'), (1, '#e3f3ff')), cloud=('#ffffff', '#e8eefc', 0.85), hills=('#b9d9c8', '#a3d1b0', '#8cc79a'), haze='#dcefff', star=0):
    rng = np.random.default_rng(53)
    img = gradient(sky)
    if star:
        img = mix(img, stars(img.copy(), np.random.default_rng(54), 0.0012, 0.6, '#ffffff', 22), star)
    img = clouds(img, rng, cloud[0], 20, 200, cloud[2], 320, 110, 0.55, under=cloud[1])
    img = ridges(img, rng, [(300, 90, hills[0], 0.5, 700), (340, 70, hills[1], 0.25, 500), (380, 50, hills[2], 0.05, 380)], haze, ridged=False, tex_size=(120, 40))
    finish(img, rng, name)


def github_light():
    rng = np.random.default_rng(59)
    img = gradient([(0, '#d6f0ff'), (0.6, '#eef9ff'), (1, '#f8fcff')])
    img = clouds(img, rng, '#ffffff', 30, 190, 0.8, 360, 90, 0.56, under='#f0f4f8')
    img = ridges(img, rng, [(310, 80, '#dbe5ee', 0.5, 700), (350, 60, '#cfdde9', 0.2, 480)], '#eef4f9', ridged=False, tex_size=(120, 40))
    finish(img, rng, 'github-light')


def sakura_dusk(name='sakura-dusk', sky=((0, '#241d48'), (0.35, '#4a3372'), (0.65, '#93508b'), (0.85, '#d6789b'), (1, '#f6a8b0')), star=1, cloud=('#7a4a8a', '#ffb0c0'),
                rock='#5a3c78', snow=('#f6e8f4', '#c9a6d4'), hills=('#4a2e66', '#35214f'), haze='#a35a8f'):
    rng = np.random.default_rng(61)
    img = gradient(sky)
    img = mix(img, stars(img.copy(), rng, 0.0009, 0.35, '#ffe1ec', 12), star)
    img = clouds(img, rng, cloud[0], 120, 260, 0.6, 520, 26, 0.55, under=cloud[1])
    # a tall snow-capped peak, away from the moon (x 1400)
    px, top, base = 560, 40, 380
    half = (YY - top) * 1.55 + 6 * fbm1(rng, 40, 3)[None, :]
    peak = (np.abs(XX - px) < half) & (YY > top)
    img = mix(img, hexrgb(rock), peak * 0.95)
    cap = peak & (YY < top + 80 + 18 * fbm2(rng, 30, 20, 3))
    img = mix(img, mix(hexrgb(snow[0]), hexrgb(snow[1]), (XX > px).astype(np.float32)), cap * 0.9)
    img = ridges(img, rng, [(330, 60, hills[0], 0.2, 500), (370, 40, hills[1], 0.0, 380)], haze, ridged=False)
    finish(img, rng, name)


def gameboy():
    """Pixel art in the Game Boy's four greens, scaled up without smoothing."""
    rng = np.random.default_rng(67)
    pal = np.stack([hexrgb(c) for c in ['#9bbc0f', '#8bac0f', '#306230', '#0f380f']])
    w, h = W // 6, FULL // 6
    yy, xx = np.mgrid[0:h, 0:w]
    pad = PAD // 6
    idx = np.zeros((h, w), int)
    # hills: far (light), near (dark)
    def hill(base, amp, scale, seed):
        r = np.random.default_rng(seed)
        n = np.interp(np.arange(w), np.linspace(0, w, w // scale + 2), r.random(w // scale + 2))
        return (base - amp * n).astype(int)
    for v, (b, a, sc, sd) in enumerate([(48 + pad, 30, 12, 1), (60 + pad, 18, 7, 2)], start=1):
        ridge = hill(b, a, sc, sd)
        idx = np.where(yy >= ridge[None, :], v, idx)
    # dithered band between sky and far hills
    idx = np.where((idx == 0) & (yy > 26 + pad) & ((xx + yy) % 2 == 0), 1, idx)
    # blocky clouds
    for _ in range(7):
        cx, cy = rng.integers(0, w), rng.integers(3, 18 + pad)
        for dx, dy, ww in [(0, 0, 10), (2, -2, 6), (-3, 1, 5)]:
            idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww] = np.where(idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww] == 0, 1, idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww])
    small = pal[idx].astype(np.uint8)
    im = Image.fromarray(small, 'RGB').resize((W, FULL), Image.NEAREST)
    path = os.path.join(HERE, 'gameboy.jpg')
    im.save(path, quality=90, optimize=True)
    print(f'gameboy.jpg  {os.path.getsize(path) // 1024} KB')


def underwater():
    rng = np.random.default_rng(71)
    img = gradient([(0, '#04456e'), (0.35, '#043252'), (0.75, '#03263f'), (1, '#021b2e')])
    # caustic ripples near the surface
    c = fbm2(rng, 90, 40, 4)
    caus = np.clip(1 - np.abs(c - 0.5) * 9, 0, 1) * np.exp(-(YY + PAD) / 90)
    img = mix(img, hexrgb('#7fdbff'), caus * 0.22)
    # far reef and rock arches
    img = ridges(img, rng, [(300, 120, '#064063', 0.4, 300), (350, 80, '#04304d', 0.15, 220)], '#06507a', ridged=True, tex_size=(30, 30))
    # drifting specks
    m = (rng.random((FULL, W)) > 0.9992)
    img[m] = img[m] * 0.4 + hexrgb('#b3f0ff') * 0.6
    finish(img, rng, 'underwater')


def matrix():
    rng = np.random.default_rng(73)
    img = gradient([(0, '#000000'), (0.7, '#010a04'), (1, '#03200e')])
    # faint columns of glyph light falling in the distance
    cols = rng.random(W // 12)
    for i, v in enumerate(cols):
        if v < 0.35:
            continue
        x = i * 12 + 4
        y0 = rng.random() * (H * 0.6 + PAD) - PAD
        ln = 60 + rng.random() * 180
        t = np.clip(1 - (YY[:, 0] - y0) / ln, 0, 1) * (YY[:, 0] >= y0)
        for gy in range(int(y0), int(min(H, y0 + ln)), 9):
            if rng.random() < 0.8:
                k = t[at(gy)] * (0.15 + 0.35 * v)
                blk = img[at(gy):at(gy) + 6, x:x + 5]
                img[at(gy):at(gy) + 6, x:x + 5] = mix(blk, hexrgb('#00ff66'), k * (rng.random(blk.shape[:2]) > 0.4))
    # a glowing perspective grid floor
    horizon = 300
    floor = YY > horizon
    depth = np.clip(YY - horizon, 1, None)
    gx = np.abs(((XX - W / 2) / depth * 40) % 60 - 30) < 1.2
    gy = np.abs((800 / depth) % 1 - 0.5) > 0.47
    img = mix(img, hexrgb('#00ff66'), (gx | gy) * floor * np.clip(depth / 160, 0, 0.5))
    img = mix(img, hexrgb('#00ff66'), np.exp(-((YY - horizon) / 6) ** 2) * 0.35)
    finish(img, rng, 'matrix', blur=0.5)


def cyberpunk():
    rng = np.random.default_rng(79)
    img = gradient([(0, '#0a0614'), (0.35, '#1f0d33'), (0.7, '#47184a'), (1, '#8a2a52')])
    img = clouds(img, rng, '#2a1240', 60, 260, 0.85, 480, 50, 0.45, under='#ff4fd8')
    img = mix(img, hexrgb('#2de2e6'), np.exp(-((XX - 1250) / 260) ** 2 - ((YY - 320) / 90) ** 2) * 0.25)
    img = mix(img, hexrgb('#ff9e3d'), np.exp(-((XX - 500) / 300) ** 2 - ((YY - 360) / 70) ** 2) * 0.2)
    # megastructures, then a nearer row
    img = skyline(img, rng, 422, 200, 330, 50, 120, '#1c0f30', lights=['#ff4fd8', '#2de2e6'], light_k=0.03, spires=0.5)
    img = skyline(img, rng, 422, 80, 180, 26, 60, '#2a1240', lights=['#ff9e3d', '#2de2e6', '#ff4fd8'], light_k=0.07, spires=0.2)
    finish(img, rng, 'cyberpunk')


def autumn(name='autumn', sky=((0, '#33264a'), (0.35, '#6a3a5a'), (0.65, '#b0585a'), (0.85, '#e8885a'), (1, '#f6b46a')), sun=('#ffcf7a', 0.35), cloud=('#7a3e5c', '#ffb070', 0.7), haze='#d88060',
           hills=('#9a4a4a', '#7a3236', '#5a2228'), leaves=('#c8452c', '#f2a541'), dim=0, star=0):
    rng = np.random.default_rng(83)
    img = gradient(sky)
    if star:
        img = mix(img, stars(img.copy(), np.random.default_rng(84), 0.0012, 0.6, '#ffe9d6', 20), star)
    sx, sy = 1520, 300  # the theme's sun sits at (760, 150)
    img = glow(img, sx, sy, 380, *sun)
    img = clouds(img, rng, cloud[0], 60, 240, cloud[2], 520, 28, 0.52, under=cloud[1])
    for k, (base, amp, hk) in enumerate([(290, 90, 0.45), (336, 70, 0.2), (380, 40, 0.0)]):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, 600 - k * 150))
        # tree-crowned ridge line: bumpy, in fall colours
        ridge = ridge - 10 * np.clip(fbm1(rng, 14, octaves=2), 0, 1)
        trees = fbm2(rng, 16, 16, 3)
        tint = mix(mix(hexrgb(leaves[0]), hexrgb(leaves[1]), trees), hexrgb(hills[k]), 0.55 + 0.45 * dim)
        depth = YY - ridge[None, :]
        img = mix(img, mix(tint, hexrgb(haze), hk), np.clip(depth + 0.5, 0, 1))
    finish(img, rng, name)


def halloween():
    rng = np.random.default_rng(89)
    img = gradient([(0, '#0b0516'), (0.45, '#211035'), (0.8, '#3a1a52'), (1, '#5a2a4a')])
    img = stars(img, rng, 0.0009, 0.5, '#ffcf99', 10)
    img = clouds(img, rng, '#4a2a5e', 40, 240, 0.55, 520, 22, 0.56)
    haze = '#4a2650'
    img = ridges(img, rng, [(300, 80, '#2a1438', 0.3, 520), (350, 60, '#1a0c26', 0.0, 380)], haze, ridged=False)
    # a crooked house and bare trees on the far hill
    hx, hy = 300, 262
    img = mix(img, hexrgb('#140a1e'), ((XX > hx) & (XX < hx + 70) & (YY > hy) & (YY < hy + 60)) * 1.0)
    roof = (np.abs(XX - (hx + 35)) < (YY - (hy - 40)) * 1.0) & (YY <= hy) & (YY > hy - 40)
    img = mix(img, hexrgb('#140a1e'), roof * 1.0)
    img = mix(img, hexrgb('#140a1e'), ((XX > hx + 50) & (XX < hx + 60) & (YY > hy - 52) & (YY < hy - 20)) * 1.0)
    for wx, wy in [(hx + 12, hy + 14), (hx + 44, hy + 14)]:
        img[at(wy):at(wy) + 10, wx:wx + 9] = hexrgb('#ffb347')
    for tx in [140, 980, 1180, 1660]:
        ty = 300
        for b in range(9):
            ang = -np.pi / 2 + (rng.random() - 0.5) * 1.8
            ln = 20 + rng.random() * 30
            for t in np.linspace(0, 1, 30):
                x, y = int(tx + np.cos(ang) * ln * t), int(ty - 40 + np.sin(ang) * ln * t)
                img[at(y):at(y) + 2, x:x + 2] = hexrgb('#120818')
        img[at(ty) - 40:at(ty) + 30, tx - 2:tx + 3] = hexrgb('#120818')
    finish(img, rng, 'halloween')


def new_year():
    rng = np.random.default_rng(97)
    img = gradient([(0, '#02040f'), (0.5, '#0a102e'), (0.85, '#18224e'), (1, '#2a3266')])
    img = stars(img, rng, 0.0018, 0.7, '#ffe8a3', 30)
    # soft smoke left by earlier fireworks
    for x, y, col in [(300, 110, '#ff7ab8'), (900, 70, '#ffe08a'), (1500, 120, '#7fd0ff')]:
        img = mix(img, hexrgb(col), np.exp(-((XX - x) ** 2 + (YY - y) ** 2) / 120 ** 2) * fbm2(rng, 80, 80, 3) * 0.25)
    img = mix(img, hexrgb('#ffcf6a'), np.exp(-((YY - 380) / 60) ** 2) * 0.25)
    img = skyline(img, rng, 422, 60, 160, 24, 60, '#141c3e', lights=['#ffe08a', '#fff4cf', '#a5d6ff'], light_k=0.1, spires=0.2)
    finish(img, rng, 'new-year')


def holi():
    rng = np.random.default_rng(101)
    img = gradient([(0, '#a9e1ff'), (0.6, '#d3f0ff'), (1, '#f2fbff')])
    # clouds of coloured powder drifting over the town
    for col, cx, cy in [('#ff5fa2', 250, 180), ('#ffd23f', 650, 230), ('#3bceac', 1050, 170), ('#8b5cf6', 1420, 220), ('#ff8c42', 1700, 160)]:
        n = fbm2(rng, 120, 90, 4)
        blob = np.exp(-(((XX - cx) / 260) ** 2 + ((YY - cy) / 110) ** 2)) * np.clip((n - 0.35) * 2.2, 0, 1)
        img = mix(img, hexrgb(col), blob * 0.55)
    img = clouds(img, rng, '#ffffff', 20, 140, 0.7, 340, 80, 0.6)
    img = ridges(img, rng, [(330, 70, '#cfe3c8', 0.4, 600), (370, 50, '#b6d8ae', 0.1, 420)], '#eaf6ff', ridged=False, tex_size=(120, 40))
    finish(img, rng, 'holi')


def noir():
    rng = np.random.default_rng(103)
    img = gradient([(0, '#0a0a0b'), (0.5, '#19191c'), (0.85, '#2c2c31'), (1, '#3a3a40')])
    img = clouds(img, rng, '#2a2a2e', 20, 250, 0.9, 520, 60, 0.45, under='#4a4a50')
    # a suspension bridge in the fog
    deck = 330
    img = mix(img, hexrgb('#1c1c20'), ((YY > deck) & (YY < deck + 8)) * 1.0)
    for tx in [500, 1300]:
        img = mix(img, hexrgb('#1c1c20'), ((np.abs(XX - tx) < 10) & (YY > 170) & (YY < 422)) * 1.0)
    sag = deck - 160 + 150 * (1 - ((XX - 900) / 400) ** 2)
    img = mix(img, hexrgb('#1c1c20'), ((np.abs(YY - sag) < 1.6) & (XX > 500) & (XX < 1300)) * 1.0)
    for side in (-1, 1):
        x0 = 500 if side < 0 else 1300
        end = 0 if side < 0 else W
        t = (XX - x0) / (end - x0 + 1e-6)
        line = 170 + (deck - 170) * np.clip(t, 0, 1)
        img = mix(img, hexrgb('#1c1c20'), ((np.abs(YY - line) < 1.6) & (t >= 0) & (t <= 1)) * 1.0)
    for x in range(520, 1300, 24):
        y = 330 - 160 + 150 * (1 - ((x - 900) / 400) ** 2)
        img[at(y):at(deck), x:x + 1] = hexrgb('#1c1c20')
    img = mix(img, hexrgb('#55555c'), fbm2(rng, 500, 60, 4) * np.clip((YY - 200) / 200, 0, 1) * 0.45)  # fog
    img = img.mean(-1, keepdims=True).repeat(3, -1)
    img = img + (rng.random(img.shape[:2])[..., None] - 0.5) * 12  # film grain
    finish(img, rng, 'noir')


def desert_oasis():
    rng = np.random.default_rng(107)
    img = gradient([(0, '#ffd59a'), (0.5, '#ffbf84'), (0.85, '#ffa46e'), (1, '#f8926a')])
    img = mix(img, hexrgb('#fff1c9'), np.exp(-((YY - 60) / 160) ** 2) * 0.2)  # bright high sky
    img = mix(img, hexrgb('#fff0d8'), np.exp(-((YY - 330) / 40) ** 2) * 0.25)  # heat haze
    haze = '#ffc890'
    for k, (base, amp, col, hk) in enumerate([(310, 60, '#e8a46a', 0.45), (350, 50, '#dc9058', 0.2), (390, 40, '#cc7c48', 0.0)]):
        x = np.arange(W, dtype=np.float32)
        ridge = base - amp * (0.5 + 0.5 * np.sin(x / (260 - k * 50) + rng.random() * 6 + 0.6 * fbm1(rng, 300, 3)))
        depth = YY - ridge[None, :]
        side = np.clip(np.gradient(ridge)[None, :] * 3, -1, 1)  # sunlit and shaded dune faces
        c = mix(hexrgb(col), hexrgb(haze), hk)
        fill = np.broadcast_to(c, img.shape).astype(np.float32)
        fill = mix(fill, hexrgb('#fff0c8'), np.clip(side, 0, 1) * 0.3)
        fill = mix(fill, hexrgb('#9a5a3a'), np.clip(-side, 0, 1) * 0.2)
        img = mix(img, fill, np.clip(depth + 0.5, 0, 1))
    finish(img, rng, 'desert-oasis')


def lunar_base():
    rng = np.random.default_rng(109)
    img = gradient([(0, '#000002'), (0.7, '#03050c'), (1, '#080a14')])
    gal = fbm2(rng, 220, 220, 5) * np.exp(-((YY - (60 + 0.12 * XX)) / 70) ** 2)
    img = mix(img, hexrgb('#6a7aa8'), gal * 0.45)
    img = stars(img, rng, 0.0025, 0.85, '#ffffff', 40)
    haze = '#1a1c24'
    for k, (base, amp, col, hk) in enumerate([(300, 110, '#3a3d46', 0.2), (350, 70, '#2a2c34', 0.05)]):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, amp * 5, ridged=True))
        light = np.clip(-smooth(np.gradient(ridge)) * 0.8 + 0.1, 0, 1)
        img = layer(img, ridge, col, haze, hk, light=light, light_col='#b8bcc8', tex=fbm2(rng, 30, 30, 3))
    finish(img, rng, 'lunar-base')


# ---- drawn and place themes ------------------------------------------------------

def sketch_line(img, ys, col, k=0.9, width=2.0, gaps=None):
    """A line across the picture at height ys (one value per column)."""
    a = np.clip(1 - (np.abs(YY - ys[None, :]) - width / 2), 0, 1) * k
    return mix(img, hexrgb(col), a * (gaps if gaps is not None else 1))


def box(img, x0, y0, x1, y1, col, k=1.0):
    x0, x1, y0, y1 = [int(v) for v in (max(0, x0), min(W, x1), max(0, y0 + PAD), min(FULL, y1 + PAD))]
    if x1 > x0 and y1 > y0:
        img[y0:y1, x0:x1] = mix(img[y0:y1, x0:x1], hexrgb(col), np.float32(k))
    return img


def outline(img, x0, y0, x1, y1, col, k=0.8, w=2):
    for b in [(x0, y0, x1, y0 + w), (x0, y1 - w, x1, y1), (x0, y0, x0 + w, y1), (x1 - w, y0, x1, y1)]:
        img = box(img, *b, col, k)
    return img


def tri(cx, top, base, half):
    return (np.abs(XX - cx) < (YY - top) / max(1, base - top) * half) & (YY > top) & (YY < base)


def disc(cx, cy, rx, ry=None):
    return ((XX - cx) / rx) ** 2 + ((YY - cy) / (ry or rx)) ** 2 <= 1


def blueprint():
    rng = np.random.default_rng(127)
    img = gradient([(0, '#0a3476'), (1, '#0f4796')])
    img = mix(img, hexrgb('#062a63'), fbm2(rng, 400, 300, 4) * 0.35)
    img = mix(img, hexrgb('#9cc4ff'), ((XX % 20 < 1) | (YY % 20 < 1)) * 0.13)
    img = mix(img, hexrgb('#cfe2ff'), ((XX % 100 < 2) | (YY % 100 < 2)) * 0.2)
    x = 20
    while x < W:  # a drafted far skyline: outlines, floor lines and a dimension arrow
        w, h = 60 + rng.random() * 90, 90 + rng.random() * 170
        img = outline(img, x, 422 - h, x + w, 424, '#dbe9ff', 0.42)
        for yy in range(int(422 - h + 22), 422, 26):
            img = box(img, x + 4, yy, x + w - 4, yy + 1, '#dbe9ff', 0.22)
        if rng.random() < 0.5:
            y = 422 - h - 16
            img = box(img, x, y, x + w, y + 1, '#dbe9ff', 0.5)
            img = box(img, x, y - 5, x + 1, y + 6, '#dbe9ff', 0.6)
            img = box(img, x + w - 1, y - 5, x + w, y + 6, '#dbe9ff', 0.6)
        x += w + 14 + rng.random() * 40
    for cx, cy, r in [(1180, 96, 62), (330, 120, 40)]:  # compass circles
        d = np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)
        img = mix(img, hexrgb('#dbe9ff'), (np.abs(d - r) < 1.2) * 0.3 + (((np.abs(XX - cx) < 1) | (np.abs(YY - cy) < 1)) & (d < r + 14)) * 0.22)
    finish(img, rng, 'blueprint', blur=0.4, quality=62)


def chalkboard():
    rng = np.random.default_rng(131)
    img = gradient([(0, '#22352f'), (1, '#2b4239')])
    img = mix(img, hexrgb('#5f7a70'), np.clip(fbm2(rng, 500, 70, 5) - 0.42, 0, 1) * 0.55)  # wiped chalk
    dust = 0.35 + 0.65 * (rng.random((FULL, W)) > 0.35)
    for base, amp, col, sd in [(290, 110, '#e9f1ec', 700), (345, 70, '#ffe08a', 460), (385, 40, '#9fd8ff', 320)]:
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, sd, octaves=3))
        img = sketch_line(img, ridge, col, 0.6, 3.2, dust)
        hatch = (np.abs((XX + YY * 0.8) % 26 - 13) < 0.9) & (YY > ridge[None, :]) & (YY < ridge[None, :] + 34)
        img = mix(img, hexrgb(col), hatch * dust * 0.28)
    for cx, cy, r in [(820, 90, 34), (980, 70, 26), (1500, 110, 30), (260, 80, 28)]:  # chalk clouds
        for dx, rr in [(-r, r * 0.7), (0, r), (r, r * 0.75)]:
            d = np.sqrt((XX - cx - dx) ** 2 + (YY - cy) ** 2)
            img = mix(img, hexrgb('#e9f1ec'), (np.abs(d - rr) < 1.6) * (YY < cy + 4) * dust * 0.5)
        img = mix(img, hexrgb('#e9f1ec'), (np.abs(YY - cy - 4) < 1.5) * (np.abs(XX - cx) < r * 1.7) * dust * 0.5)
    finish(img, rng, 'chalkboard', blur=0.5)


def paper_cutout():
    rng = np.random.default_rng(137)
    img = gradient([(0, '#f7e3c8'), (1, '#fbeedb')])
    fibre = fbm2(rng, 5, 5, 2)

    def sheet(img, mask, col):
        sh = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7)), np.float32) / 255
        img = mix(img, hexrgb('#5b4636'), np.roll(sh, (-5, 4), (0, 1)) * 0.3)
        return mix(img, hexrgb(col) * (0.94 + 0.1 * fibre)[..., None], mask.astype(np.float32))
    for cx, cy, r in [(430, 90, 34), (1120, 70, 40), (1580, 120, 30)]:
        img = sheet(img, disc(cx, cy, r) | disc(cx + r, cy + 8, r * 0.8) | disc(cx - r, cy + 9, r * 0.7), '#ffffff')
    for base, amp, col, sd in [(270, 90, '#f4b9a0', 640), (315, 70, '#e98f7a', 520), (355, 50, '#8fb8a8', 430), (392, 36, '#5f9484', 340)]:
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, sd, octaves=2))
        img = sheet(img, YY > ridge[None, :], col)
    finish(img, rng, 'paper-cutout')


def comic():
    rng = np.random.default_rng(139)
    img = gradient([(0, '#4fc3f7'), (0.6, '#8fdcff'), (1, '#fff3b0')])
    ang = np.arctan2(YY - 430, XX - 900)
    img = mix(img, hexrgb('#ffffff'), ((np.floor(ang * 14 / np.pi) % 2) == 0) * 0.16)  # sunburst
    u, v = (XX + YY) / 1.414, (XX - YY) / 1.414
    dot = np.sqrt((u % 12 - 6) ** 2 + (v % 12 - 6) ** 2)
    img = mix(img, hexrgb('#1e88e5'), (dot < 5 * np.clip(1 - YY / 230, 0, 1)) * 0.55)
    img = mix(img, hexrgb('#ff7043'), (dot < 5 * np.clip((YY - 270) / 150, 0, 1)) * 0.5)
    for cx, cy, r in [(500, 100, 44), (1330, 80, 50), (980, 140, 30)]:  # inked clouds
        parts = [(0, 0, r), (r * 1.1, 8, r * 0.8), (-r * 1.1, 10, r * 0.75)]
        ink = np.zeros((FULL, W), bool)
        fill = np.zeros((FULL, W), bool)
        for dx, dy, rr in parts:
            ink |= disc(cx + dx, cy + dy, rr + 4)
            fill |= disc(cx + dx, cy + dy, rr)
        cut = YY < cy + r * 0.55
        img = mix(img, hexrgb('#101820'), (ink & (YY < cy + r * 0.55 + 4)) * 1.0)
        img = mix(img, hexrgb('#ffffff'), (fill & cut) * 1.0)
    x = 0
    while x < W:
        w, h = 60 + rng.random() * 70, 70 + rng.random() * 120
        img = box(img, x - 3, 422 - h - 3, x + w + 3, 424, '#101820')
        img = box(img, x, 422 - h, x + w, 424, ['#ef5350', '#ab47bc', '#5c6bc0'][int(rng.random() * 3)], 0.95)
        x += w + 6
    finish(img, rng, 'comic', blur=0.4, quality=62)


def monsoon(name='monsoon', sky=((0, '#1d2b36'), (0.5, '#30454f'), (0.85, '#4c666a'), (1, '#6c8480')), cloud=('#141f29', '#5c7478'), city='#2a3d47', lamps=0.05,
            water=('#35525c', '#9fbcc0'), deck='#9fb0b0', cable='#c3d0ce', drops='#cfe0e4'):
    rng = np.random.default_rng(149)
    img = gradient(sky)
    img = clouds(img, rng, cloud[0], 0, 250, 0.95, 460, 90, 0.36, under=cloud[1])
    img = skyline(img, rng, 400, 40, 150, 26, 60, city, lights=['#ffd27a', '#ffe9b0'], light_k=lamps, spires=0.2)
    sea = YY > 372
    img = mix(img, hexrgb(water[0]), sea * 0.95)
    img = mix(img, hexrgb(water[1]), (np.abs(fbm2(rng, 90, 6, 3) - 0.5) < 0.02) * sea * 0.5)
    img = box(img, 0, 366, W, 372, deck, 0.85)  # the sea link
    top = 60  # how high its towers reach
    for cx in (520, 1240):
        for k in (-1, 1):
            leg = np.abs(XX - cx - k * (372 - YY) * -0.054 - k * 18) < 4
            img = mix(img, hexrgb(cable), (leg & (YY > top) & (YY < 384)) * 0.9)
            for i in range(1, 12):
                x1 = cx + k * i * 21
                yl = top + 12 + (XX - cx) / (x1 - cx) * (354 - top)
                img = mix(img, hexrgb(cable), ((np.abs(YY - yl) < 0.9 + i * 0.05) & ((XX - cx) * k > 0) & ((XX - x1) * k < 0)) * 0.55)
    r = fbm2(rng, 3, 130, 2)
    img = mix(img, hexrgb(drops), np.clip((r - 0.68) * 3, 0, 1) * 0.2)
    finish(img, rng, name, blur=0.5)


def candy_town():
    rng = np.random.default_rng(151)
    img = gradient([(0, '#ffb3d9'), (0.6, '#ffd6ea'), (1, '#fff0f7')])
    img = clouds(img, rng, '#ffffff', 10, 190, 0.8, 260, 120, 0.52, under='#ffd1e6')
    img = ridges(img, rng, [(310, 80, '#ffc2dd', 0.3, 600), (356, 56, '#c9f2df', 0.15, 460), (396, 36, '#a4e6c8', 0.0, 340)], '#fff0f7', ridged=False)
    for x, y, r, a, b in [(150, 296, 40, '#ff5c8a', '#ffffff'), (690, 280, 48, '#7c5cff', '#ffe66d'), (1090, 300, 36, '#2ec4b6', '#ffffff'), (1650, 284, 46, '#ff8c42', '#ffffff')]:
        img = box(img, x - 4, y, x + 4, 422, '#ffffff', 0.95)
        d = np.sqrt((XX - x) ** 2 + (YY - y) ** 2)
        an = np.arctan2(YY - y, XX - x)
        sw = ((an * 3 / np.pi + d / 16) % 2) < 1  # swirled lollipops
        img = mix(img, hexrgb(a), ((d < r) & sw) * 0.95)
        img = mix(img, hexrgb(b), ((d < r) & ~sw) * 0.95)
    for x in (420, 1370):  # candy canes
        for k in range(18):
            img = box(img, x, 262 + k * 9, x + 11, 271 + k * 9, '#ff4d6d' if k % 2 else '#ffffff', 0.95)
        d = np.sqrt((XX - x - 24) ** 2 + (YY - 262) ** 2)
        img = mix(img, hexrgb('#ff4d6d'), ((d > 13) & (d < 25) & (YY < 262)) * 0.95)
    finish(img, rng, 'candy-town')


def snow_globe():
    rng = np.random.default_rng(157)
    img = gradient([(0, '#2b1a14'), (1, '#4a2c20')])  # a warm room round the glass
    for _ in range(46):
        img = glow(img, rng.random() * W, rng.random() * (300 + PAD) - PAD, 10 + rng.random() * 26, ['#ffb347', '#ff7f50', '#ffe08a', '#ff5c5c'][int(rng.random() * 4)], 0.35)
    glass = disc(900, 330, 884, 462)
    sky = gradient([(0, '#7fb8e8'), (0.6, '#b9dcf5'), (1, '#e8f5ff')])
    sky = ridges(sky, rng, [(300, 90, '#a9cbe4', 0.4, 520), (350, 60, '#dcecf7', 0.1, 420)], '#e8f5ff', ridged=False)
    for _ in range(70):
        x, h = rng.random() * W, 26 + rng.random() * 40
        for k in range(3):
            sky = mix(sky, hexrgb('#4f7f78'), tri(x, 400 - h + k * h * 0.22, 400 - h * 0.45 + k * h * 0.24, h * (0.2 + 0.07 * k)) * 0.8)
    img = mix(img, sky, glass.astype(np.float32))
    e = ((XX - 900) / 884) ** 2 + ((YY - 330) / 462) ** 2
    img = mix(img, hexrgb('#ffffff'), np.clip(1 - np.abs(e - 0.985) * 60, 0, 1) * 0.75)
    img = mix(img, hexrgb('#ffffff'), np.clip(1 - np.abs(e - 0.86) * 28, 0, 1) * (XX < 520) * (XX > 170) * (YY < 250) * 0.5)
    finish(img, rng, 'snow-globe')


def solarpunk():
    rng = np.random.default_rng(163)
    img = gradient([(0, '#7ed0e8'), (0.6, '#c4ecdf'), (1, '#fdf3c4')])
    img = clouds(img, rng, '#ffffff', 20, 190, 0.75, 360, 90, 0.56, under='#fff6d8')
    img = ridges(img, rng, [(300, 80, '#a6d8b4', 0.45, 640), (346, 60, '#7cc48f', 0.2, 480), (388, 40, '#4fa870', 0.0, 340)], '#e2f5df', ridged=False)
    for x, h in [(210, 210), (330, 170), (860, 230), (1420, 200), (1540, 165)]:  # wind turbines
        y = 400 - h
        img = mix(img, hexrgb('#ffffff'), ((np.abs(XX - x) < 1.5 + (YY - y) * 0.012) & (YY > y) & (YY < 402)) * 0.95)
        a0 = rng.random() * 2
        for k in range(3):
            a = a0 + k * 2.094
            along = (XX - x) * np.cos(a) + (YY - y) * np.sin(a)
            off = np.abs(-(XX - x) * np.sin(a) + (YY - y) * np.cos(a))
            img = mix(img, hexrgb('#ffffff'), ((along > 0) & (along < 62) & (off < 3.6 - along * 0.05)) * 0.95)
        img = mix(img, hexrgb('#ffffff'), disc(x, y, 4) * 1.0)
    for x, r in [(560, 62), (1180, 78), (1700, 56)]:  # glass garden domes
        d = disc(x, 404, r)
        img = mix(img, hexrgb('#d8fff0'), (d & (YY < 404)) * 0.6)
        rim = np.abs(np.sqrt((XX - x) ** 2 + (YY - 404) ** 2) - r) < 1.8
        ribs = (np.abs(((XX - x) / np.sqrt(np.clip(r * r - (YY - 404) ** 2, 1, None)) * 3) % 1 - 0.5) > 0.47) & d
        img = mix(img, hexrgb('#ffffff'), ((rim | ribs) & (YY < 404)) * 0.8)
    finish(img, rng, 'solarpunk')


def rajasthan():
    rng = np.random.default_rng(167)
    img = gradient([(0, '#f6a25c'), (0.5, '#fbc583'), (1, '#ffe7bd')])
    img = clouds(img, rng, '#ffe0b0', 40, 180, 0.5, 600, 24, 0.55)
    img = ridges(img, rng, [(290, 80, '#e9a56c', 0.45, 620)], '#ffe0b4', ridged=False)
    wall = 330 - 26 * np.clip(fbm1(rng, 500, octaves=2), -1, 1)  # the fort on its hill
    crest = wall[None, :] - 12 * ((XX % 22) < 13)
    img = mix(img, hexrgb('#c97b4a'), np.clip(YY - crest, 0, 1))
    img = mix(img, hexrgb('#a95f38'), (np.abs(YY - wall[None, :] - 18) < 2) * 0.6)
    for x in range(90, W, 230):
        x += int(rng.random() * 70)
        y, w = wall[min(W - 1, x)], 34 + rng.random() * 18
        img = box(img, x - w, y - 58, x + w, 422, '#bd6f42')
        img = mix(img, hexrgb('#d98d58'), (disc(x, y - 58, w * 0.92, w * 0.85) & (YY < y - 57)) * 1.0)
        img = box(img, x - 1, y - 58 - w * 0.85 - 20, x + 2, y - 58 - w * 0.85 + 2, '#8c4a2b')
        for k in (-1, 0, 1):  # arched windows
            img = mix(img, hexrgb('#6e3820'), (disc(x + k * w * 0.58, y - 30, w * 0.16, w * 0.2) | ((np.abs(XX - x - k * w * 0.58) < w * 0.16) & (YY > y - 30) & (YY < y - 14))) * 0.8)
    img = ridges(img, rng, [(400, 26, '#dda066', 0.0, 420)], '#ffe0b4', ridged=False)
    finish(img, rng, 'rajasthan')


def himalaya():
    rng = np.random.default_rng(173)
    img = gradient([(0, '#3f8fd6'), (0.6, '#8cc4ee'), (1, '#dff0fb')])
    img = clouds(img, rng, '#ffffff', 190, 300, 0.6, 520, 40, 0.52)
    haze = '#cfe4f3'
    for k, (base, amp, col, hk) in enumerate([(300, 260, '#6f88a8', 0.45), (345, 170, '#54708f', 0.2)]):
        ridge = base - amp * np.clip(0.42 + 0.6 * fbm1(rng, 620 - k * 170, ridged=True), 0.05, 1)
        img = layer(img, ridge, col, haze, hk, tex=fbm2(rng, 60, 60, 4))
        depth = YY - ridge[None, :]
        lit = np.clip(-smooth(np.gradient(ridge)) * 0.8 + 0.6, 0.25, 1)[None, :]
        cap = (90 - 34 * k) * np.clip((base - ridge) / amp, 0, 1)[None, :] + 26 * (fbm2(rng, 24, 40, 4) - 0.5)
        img = mix(img, mix(hexrgb('#a9c3de'), hexrgb('#ffffff'), lit), np.clip((cap - depth) / 3, 0, 1) * (depth >= 0) * 0.95)
    img = ridges(img, rng, [(392, 46, '#4c7a4f', 0.1, 380)], haze, ridged=False)
    cols = ['#2b6cb0', '#ffffff', '#d63031', '#2f9e44', '#f6c21c']
    for x0, y0, x1, y1 in [(60, 210, 520, 236), (980, 226, 1480, 204)]:  # prayer flags
        n = 24
        for i in range(n):
            u = i / n
            x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + 46 * u * (1 - u) * 2
            img = box(img, x, y, x + (x1 - x0) / n, y + 1.6, '#4a4a4a', 0.7)
            img = box(img, x + 2, y + 1, x + 15, y + 15, cols[i % 5], 0.95)
        for x, y in [(x0, y0), (x1, y1)]:
            img = box(img, x - 2, y - 8, x + 2, 400, '#6b4a2b', 0.95)
    finish(img, rng, 'himalaya')


def medieval():
    rng = np.random.default_rng(179)
    img = gradient([(0, '#1f2747'), (0.45, '#46406e'), (0.8, '#a8657a'), (1, '#e9a27c')])
    img = stars(img, rng, 0.0008, 0.4, '#fff1d6', 12)
    img = clouds(img, rng, '#3c3866', 90, 260, 0.6, 520, 30, 0.52, under='#e58f86')
    img = ridges(img, rng, [(330, 70, '#4d446f', 0.25, 560)], '#a8657a', ridged=False)

    def keep(img, x, w, top, col):
        img = mix(img, hexrgb(col), ((np.abs(XX - x) < w) & (YY > top) & (((XX - x + 400) % 16 < 9) | (YY > top + 9))) * 1.0)
        return img
    for cx in (360, 1290):  # two castles
        c = '#2c2a4a'
        img = keep(img, cx, 150, 292, c)
        for dx, w, top in [(-150, 26, 236), (150, 26, 236), (-62, 22, 210), (62, 22, 210), (0, 34, 168)]:
            img = keep(img, cx + dx, w, top, c)
            img = mix(img, hexrgb('#7a2f45'), tri(cx + dx, top - 60, top + 2, w + 7) * 1.0)
            img = box(img, cx + dx - 1, top - 84, cx + dx + 1, top - 58, c)
            img = mix(img, hexrgb('#ffd27a'), ((XX - cx - dx > 0) & (XX - cx - dx < 20) & (np.abs(YY - top + 78) < 6 - (XX - cx - dx) * 0.25)) * 0.9)
            for yy in range(int(top + 24), 380, 40):
                img = box(img, cx + dx - 3, yy, cx + dx + 3, yy + 11, '#ffcf7a', 0.85)
    img = ridges(img, rng, [(398, 36, '#262446', 0.0, 340)], '#a8657a', ridged=False)
    finish(img, rng, 'medieval')


def pirate_port():
    rng = np.random.default_rng(181)
    img = gradient([(0, '#0b1b33'), (0.5, '#163a56'), (0.78, '#2d6a78'), (1, '#2d6a78')])
    img = stars(img, rng, 0.0014, 0.55, '#fff4d6', 20)
    img = clouds(img, rng, '#1a3148', 60, 210, 0.6, 520, 40, 0.5, under='#3f7f8a')
    img = ridges(img, rng, [(316, 60, '#1d4a5c', 0.2, 460)], '#2d6a78', ridged=False)
    sea = YY > 318
    img = mix(img, hexrgb('#0f4152'), sea * 0.97)
    img = mix(img, hexrgb('#7fd0cf'), (np.abs(fbm2(rng, 110, 7, 3) - 0.5) < 0.022) * sea * 0.5)
    img = mix(img, hexrgb('#ffe9b0'), np.exp(-((XX - 1400) / 60) ** 2) * sea * (fbm2(rng, 60, 5, 2) > 0.5) * 0.4)  # moonlight on the water
    for cx, s, sail in [(300, 1.4, '#b9a888'), (960, 1.2, '#a4946f'), (1540, 1.35, '#23242e')]:
        y = 346
        hull = (np.abs(XX - cx) < (92 - (YY - y + 26) * 0.7) * s) & (YY > y - 26 * s) & (YY < y + 8)
        img = mix(img, hexrgb('#3b2417'), hull * 1.0)
        img = mix(img, hexrgb('#c98f3c'), (hull & (np.abs(YY - y + 14 * s) < 2)) * 0.8)
        for dx, h in [(-50, 120), (0, 156), (48, 110)]:
            x = cx + dx * s
            img = box(img, x - 2, y - 26 * s - h * s, x + 2, y - 20 * s, '#2a1a10')
            for k in range(2):
                t0, t1 = y - 26 * s - h * s * (0.94 - k * 0.44), y - 26 * s - h * s * (0.56 - k * 0.42)
                img = mix(img, hexrgb(sail), ((np.abs(XX - x) < (15 + k * 6 + (YY - t0) * 0.12) * s) & (YY > t0) & (YY < t1 - 5 * s * (1 - ((XX - x) / (26 * s)) ** 2))) * 0.95)
                img = box(img, x - (19 + k * 6) * s, t0 - 3, x + (19 + k * 6) * s, t0 + 1, '#2a1a10')
                img = mix(img, hexrgb('#2a1a10'), ((np.abs((XX - x) % (11 * s) - 5.5 * s) < 0.7) & (np.abs(XX - x) < (15 + k * 6) * s) & (YY > t0) & (YY < t1 - 5)) * 0.3)
        fx = cx
        img = box(img, fx + 2, y - 26 * s - 156 * s - 14, fx + 26, y - 26 * s - 156 * s, '#14141a')
        img = mix(img, hexrgb('#ffffff'), disc(fx + 14, y - 26 * s - 156 * s - 8, 3.4) * 1.0)
    finish(img, rng, 'pirate-port')


# The season themes at the other times of day (see src/daynight.mjs): the
# same painting, stroke for stroke, in another light.
SKIES = {
    'winter-night-dawn': lambda n: winter_night(n, ((0, '#5269b0'), (0.25, '#8f8fc6'), (0.45, '#e0aebf'), (0.62, '#ffc9ad'), (1, '#ffe4bd')), 0.12, '#ffc4b0', '#b793b4',
                                                ('#8f8db8', '#6b719e', '#4d5682'), ('#a49cc8', '#ffe3d6'), '#3a4470', ('#b7a4c6', '#ffdcc4', 0.7)),
    'winter-night-day': lambda n: winter_night(n, ((0, '#5e9fdc'), (0.5, '#96c6ee'), (0.85, '#cfe5f8'), (1, '#eef6fd')), 0, '#ffffff', '#cfe2f4',
                                               ('#9db9d8', '#86a5c8', '#7393b6'), ('#dbe8f6', '#ffffff'), '#54779a', ('#ffffff', '#e6f0fb', 0.8)),
    'winter-night-dusk': lambda n: winter_night(n, ((0, '#1a1d4c'), (0.35, '#443474'), (0.62, '#93508a'), (0.84, '#e97e76'), (1, '#ffb774')), 0.45, '#ff9d86', '#8d5688',
                                                ('#55447c', '#3b3364', '#272650'), ('#9c7fb0', '#ffd0c0'), '#1e1e44', ('#5c3f7c', '#ff9f88', 0.7)),
    'autumn-dawn': lambda n: autumn(n, ((0, '#43508a'), (0.35, '#8f78a6'), (0.65, '#e3a19c'), (0.85, '#ffc594'), (1, '#ffe2b4')), ('#ffe0a8', 0.2), ('#9a82a8', '#ffcfa4', 0.6), '#dba590', ('#a8675e', '#8f524c', '#73403c')),
    'autumn-day': lambda n: autumn(n, ((0, '#5fa8e0'), (0.5, '#9ccdee'), (0.85, '#d9ebf0'), (1, '#f8efd6')), ('#fff3cc', 0.25), ('#ffffff', '#f4ead8', 0.75), '#e9cfae', ('#d08a4c', '#c06f3a', '#a4562c'), ('#d4552f', '#f7b84a')),
    'autumn-night': lambda n: autumn(n, ((0, '#0c0b22'), (0.45, '#1a1636'), (0.8, '#2f2348'), (1, '#4a3254')), ('#4a3254', 0.1), ('#2a2244', '#4a3658', 0.6), '#3c2c48', ('#33243a', '#281b2e', '#1c1322'), dim=0.55, star=1),
    'sakura-dusk-dawn': lambda n: sakura_dusk(n, ((0, '#4c5596'), (0.35, '#957fb4'), (0.65, '#e2a3b6'), (0.85, '#fcc8b4'), (1, '#ffe8c6')), 0.15, ('#a990bc', '#ffd8c8'), '#7d6a9c', ('#fff0ec', '#d8b8d4'), ('#7b6394', '#5c4a78'), '#d9a2b8'),
    'sakura-dusk-day': lambda n: sakura_dusk(n, ((0, '#6db3ea'), (0.45, '#a6d3f4'), (0.8, '#dfeaf6'), (1, '#fde6ee')), 0, ('#ffffff', '#ffeaf0'), '#8fa3cc', ('#ffffff', '#dfe8f8'), ('#d5b4d2', '#a8cc9c'), '#f3d8e6'),
    'sakura-dusk-night': lambda n: sakura_dusk(n, ((0, '#0b0a22'), (0.4, '#17133a'), (0.75, '#2a2056'), (1, '#4a3270')), 1, ('#2c2352', '#4e3a72'), '#2e2452', ('#a99fce', '#6f6498'), ('#221a42', '#171130'), '#3a2c60'),
    'monsoon-dawn': lambda n: monsoon(n, ((0, '#46586a'), (0.5, '#74848c'), (0.85, '#b3a99c'), (1, '#dcc3a0')), ('#3c4c5a', '#a8a49c'), '#5a6c76', 0.03, ('#6d8288', '#d8cdb8'), '#a8b0ac', '#dcdcd2', '#e8ece8'),
    'monsoon-day': lambda n: monsoon(n, ((0, '#7f96a4'), (0.5, '#a0b4bc'), (0.85, '#c3cfce'), (1, '#d9e0da')), ('#6b808e', '#b9c7c8'), '#8ea2a9', 0, ('#86a0a6', '#e2ecea'), '#c2cdca', '#eef3f0', '#ffffff'),
    'monsoon-night': lambda n: monsoon(n, ((0, '#080f16'), (0.5, '#121e27'), (0.85, '#1d2f38'), (1, '#2b4048')), ('#050b11', '#22343d'), '#121d25', 0.09, ('#14252d', '#4b666c'), '#56676a', '#7d9090', '#8fa6ac'),
    'pastel-day-dawn': lambda n: pastel_day(n, ((0, '#7e97de'), (0.4, '#c0b2e6'), (0.7, '#f8c4d0'), (1, '#ffe6bf')), ('#fff0f0', '#ffd0c4', 0.75), ('#c9c4d0', '#b7c9b4', '#9dc09c'), '#ffe0d0'),
    'pastel-day-dusk': lambda n: pastel_day(n, ((0, '#34327a'), (0.35, '#7a56a0'), (0.65, '#d8749a'), (0.85, '#ff9d7c'), (1, '#ffd095')), ('#6c4c94', '#ffa58c', 0.75), ('#8a5c88', '#6a4c78', '#4e3e64'), '#d67c8c', 0.3),
    'pastel-day-night': lambda n: pastel_day(n, ((0, '#080d2a'), (0.5, '#141c48'), (1, '#2f3c70')), ('#1e2750', '#38447a', 0.6), ('#253460', '#1e2c50', '#172340'), '#2c3a68', 1),
}


ALL = {
    'golden-hour': golden_hour, 'aurora': aurora, 'mars-colony': mars,
    'classic-blue': classic_blue, 'synthwave': synthwave, 'neon-rain': neon_rain, 'winter-night': winter_night,
    'diwali': diwali, 'pastel-day': pastel_day, 'github-light': github_light, 'sakura-dusk': sakura_dusk,
    'gameboy': gameboy, 'underwater': underwater, 'matrix': matrix, 'cyberpunk': cyberpunk, 'autumn': autumn,
    'halloween': halloween, 'new-year': new_year, 'holi': holi, 'noir': noir, 'desert-oasis': desert_oasis,
    'lunar-base': lunar_base,
    'blueprint': blueprint, 'chalkboard': chalkboard, 'paper-cutout': paper_cutout, 'comic': comic, 'monsoon': monsoon,
    'candy-town': candy_town, 'snow-globe': snow_globe, 'solarpunk': solarpunk, 'rajasthan': rajasthan,
    'himalaya': himalaya, 'medieval': medieval, 'pirate-port': pirate_port,
}

if __name__ == '__main__':
    import sys
    for name in sys.argv[1:] or [*ALL, *SKIES]:
        ALL[name]() if name in ALL else SKIES[name](name)

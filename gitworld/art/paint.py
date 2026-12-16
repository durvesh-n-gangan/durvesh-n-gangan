#!/usr/bin/env python3
"""Paints the backdrop every GitWorld theme draws behind the city.

    python3 gitworld/art/paint.py        (needs numpy and Pillow)

Writes gitworld/art/<theme>.jpg (all of them, or only the themes named on
the command line) at twice the city's size (1800 x 422). The
pictures are procedural paintings (layered noise, gradients and glow), not
photos or AI images. Every random choice is seeded, and the JPEGs are
committed, so the city's SVG only changes when the city does. Run this again
only when you change a painting.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

W, H = 1800, 422
HERE = os.path.dirname(os.path.abspath(__file__))
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def gradient(stops):
    """Vertical gradient through (position 0..1, colour) stops."""
    pos = np.array([p for p, _ in stops], np.float32)
    cols = np.stack([hexrgb(c) for _, c in stops])
    t = np.arange(H, dtype=np.float32) / (H - 1)
    out = np.stack([np.interp(t, pos, cols[:, ch]) for ch in range(3)], axis=-1).astype(np.float32)
    return np.repeat(out[:, None, :], W, axis=1)


def upsample(a, w, h):
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.BICUBIC))


def fbm2(rng, sx, sy, octaves=5, gain=0.5):
    """2-D fractal noise in 0..1; sx, sy = feature size in pixels."""
    out = np.zeros((H, W), np.float32)
    amp, total = 1.0, 0.0
    for _ in range(octaves):
        gw, gh = max(2, int(W / sx) + 3), max(2, int(H / sy) + 3)
        out += amp * upsample(rng.random((gh, gw)), W, H)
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


def finish(img, rng, name, blur=0.6):
    img = img + (rng.random(img.shape[:2])[..., None] - 0.5) * 5  # paper grain
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').filter(ImageFilter.GaussianBlur(blur))
    path = os.path.join(HERE, name + '.jpg')
    im.save(path, quality=80, optimize=True)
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
    s = rng.random((H, W))
    star = (s > 0.9985) & (YY < H * 0.75)
    k = (rng.random(int(star.sum())) * 0.7 + 0.3)[:, None]
    img[star] = img[star] + (hexrgb('#e8f4ff') - img[star]) * k
    for _ in range(26):
        x, y = rng.random() * W, rng.random() * H * 0.6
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
    s = rng.random((H, W))
    star = (s > 1 - density) & (YY < H * ymax)
    k = (rng.random(int(star.sum())) * 0.7 + 0.3)[:, None]
    img[star] = img[star] + (hexrgb(col) - img[star]) * k
    for _ in range(big):
        img = glow(img, rng.random() * W, rng.random() * H * ymax * 0.9, 3.5, col, 0.55)
    return img


def ridges(img, rng, specs, haze, light_col=None, tex_size=(70, 30), ridged=True):
    """specs: (base y, amplitude, colour, haze amount, feature size)."""
    for k, (base, amp, col, hk, scale) in enumerate(specs):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, scale, ridged=ridged and k < 2))
        light = np.clip(-smooth(np.gradient(ridge)) * 0.5 + 0.2, 0, 1) if light_col else None
        img = layer(img, ridge, col, haze, hk, light=light, light_col=light_col, tex=fbm2(rng, *tex_size, 3))
    return img


def clouds(img, rng, col, y0, y1, amount=0.7, sx=420, sy=60, cut=0.5, under=None):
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
    mask = np.zeros((H, W), np.float32)
    dots = []
    while x < W:
        w = wmin + rng.random() * (wmax - wmin)
        h = hmin + rng.random() * (hmax - hmin)
        x0, x1 = int(max(0, x)), int(min(W, x + w))
        if rng.random() < domes:
            cx, r = (x0 + x1) / 2, w / 2
            mask = np.maximum(mask, (((XX - cx) / r) ** 2 + ((YY - (base - h)) / (r * 1.1)) ** 2 <= 1) & (YY <= base - h))
            mask[int(base - h - r * 1.1 - 26):int(base - h), int(cx - 1):int(cx + 2)] = 1
        if x1 > x0:
            mask[int(base - h):int(base), x0:x1] = 1
            if rng.random() < spires:
                cx = (x0 + x1) // 2
                mask[int(base - h - 30 - rng.random() * 40):int(base - h), cx - 1:cx + 2] = 1
            if lights is not None:
                win = (rng.random((int(h) // 8 + 1, int(w) // 6 + 1)) < light_k)
                for j, i in zip(*np.nonzero(win)):
                    yy, xx = int(base - h + 6 + j * 8), int(x0 + 3 + i * 6)
                    if yy < base - 3 and xx < x1 - 2:
                        dots.append((yy, xx, rng.choice(lights)))
        x += w + rng.random() * 6
    img = mix(img, hexrgb(col), mask)
    for yy, xx, c in dots:
        img[yy:yy + 3, xx:xx + 2] = hexrgb(c)
    return img


def lights_on(img, rng, base, top, cols, k):
    """Scatter tiny lit windows over a band (for distant cities)."""
    m = (rng.random((H, W)) < k) & (YY > top) & (YY < base)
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


def winter_night():
    rng = np.random.default_rng(43)
    img = gradient([(0, '#08112a'), (0.5, '#13244b'), (0.85, '#22396b'), (1, '#34507e')])
    img = stars(img, rng, 0.0016, 0.7, '#e6eeff', 26)
    img = mix(img, hexrgb('#7fb0ff'), np.exp(-((YY - 280) / 80) ** 2) * 0.18)
    haze = '#2b4472'
    for k, (base, amp, col, hk) in enumerate([(240, 120, '#22365f', 0.35), (290, 80, '#16284c', 0.15), (336, 50, '#0f1d3a', 0.0)]):
        ridge = base - amp * (0.45 + 0.55 * fbm1(rng, 560 - k * 120, ridged=True))
        img = layer(img, ridge, col, haze, hk, tex=fbm2(rng, 80, 80, 3))
        depth = YY - ridge[None, :]
        cap = (34 * np.clip((base - ridge) / amp - 0.3, 0, 1))[None, :] + 6 * (fbm2(rng, 26, 18, 3) - 0.5)
        lit = np.clip(smooth(np.gradient(ridge)) * 0.9 + 0.55, 0.25, 1)[None, :]  # moon on the right
        img = mix(img, mix(hexrgb('#8aa2c4'), hexrgb('#f2f6ff'), lit) * (1 - 0.2 * k), np.clip(cap - depth, 0, 1) * (depth >= 0) * (1 - hk * 0.6))
        # pines on the nearest slopes
        if k == 2:
            for _ in range(160):
                x = rng.random() * W
                y = ridge[int(x)] + 4 + rng.random() * 10
                h = 18 + rng.random() * 22
                tri = (np.abs(XX - x) < (YY - (y - h)) * 0.32) & (YY > y - h) & (YY < y + 4)
                img = mix(img, hexrgb('#0c1a33'), tri * 1.0)
    finish(img, rng, 'winter-night')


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


def pastel_day():
    rng = np.random.default_rng(53)
    img = gradient([(0, '#8ccbff'), (0.6, '#b6dfff'), (1, '#e3f3ff')])
    img = clouds(img, rng, '#ffffff', 20, 200, 0.85, 320, 110, 0.55, under='#e8eefc')
    img = ridges(img, rng, [(300, 90, '#b9d9c8', 0.5, 700), (340, 70, '#a3d1b0', 0.25, 500), (380, 50, '#8cc79a', 0.05, 380)], '#dcefff', ridged=False, tex_size=(120, 40))
    finish(img, rng, 'pastel-day')


def github_light():
    rng = np.random.default_rng(59)
    img = gradient([(0, '#d6f0ff'), (0.6, '#eef9ff'), (1, '#f8fcff')])
    img = clouds(img, rng, '#ffffff', 30, 190, 0.8, 360, 90, 0.56, under='#f0f4f8')
    img = ridges(img, rng, [(310, 80, '#dbe5ee', 0.5, 700), (350, 60, '#cfdde9', 0.2, 480)], '#eef4f9', ridged=False, tex_size=(120, 40))
    finish(img, rng, 'github-light')


def sakura_dusk():
    rng = np.random.default_rng(61)
    img = gradient([(0, '#241d48'), (0.35, '#4a3372'), (0.65, '#93508b'), (0.85, '#d6789b'), (1, '#f6a8b0')])
    img = stars(img, rng, 0.0009, 0.35, '#ffe1ec', 12)
    img = clouds(img, rng, '#7a4a8a', 120, 260, 0.6, 520, 26, 0.55, under='#ffb0c0')
    # a tall snow-capped peak, away from the moon (x 1400)
    px, top, base = 560, 120, 380
    half = (YY - top) * 1.55 + 6 * fbm1(rng, 40, 3)[None, :]
    peak = (np.abs(XX - px) < half) & (YY > top)
    img = mix(img, hexrgb('#5a3c78'), peak * 0.95)
    snow = peak & (YY < top + 60 + 14 * fbm2(rng, 30, 20, 3))
    img = mix(img, mix(hexrgb('#f6e8f4'), hexrgb('#c9a6d4'), (XX > px).astype(np.float32)), snow * 0.9)
    img = ridges(img, rng, [(330, 60, '#4a2e66', 0.2, 500), (370, 40, '#35214f', 0.0, 380)], '#a35a8f', ridged=False)
    finish(img, rng, 'sakura-dusk')


def gameboy():
    """Pixel art in the Game Boy's four greens, scaled up without smoothing."""
    rng = np.random.default_rng(67)
    pal = np.stack([hexrgb(c) for c in ['#9bbc0f', '#8bac0f', '#306230', '#0f380f']])
    w, h = W // 6, H // 6
    yy, xx = np.mgrid[0:h, 0:w]
    idx = np.zeros((h, w), int)
    # hills: far (light), near (dark)
    def hill(base, amp, scale, seed):
        r = np.random.default_rng(seed)
        n = np.interp(np.arange(w), np.linspace(0, w, w // scale + 2), r.random(w // scale + 2))
        return (base - amp * n).astype(int)
    for v, (b, a, sc, sd) in enumerate([(48, 22, 12, 1), (60, 14, 7, 2)], start=1):
        ridge = hill(b, a, sc, sd)
        idx = np.where(yy >= ridge[None, :], v, idx)
    # dithered band between sky and far hills
    idx = np.where((idx == 0) & (yy > 30) & ((xx + yy) % 2 == 0), 1, idx)
    # blocky clouds
    for _ in range(7):
        cx, cy = rng.integers(0, w), rng.integers(3, 18)
        for dx, dy, ww in [(0, 0, 10), (2, -2, 6), (-3, 1, 5)]:
            idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww] = np.where(idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww] == 0, 1, idx[max(cy + dy, 0):cy + dy + 2, max(cx + dx, 0):cx + dx + ww])
    small = pal[idx].astype(np.uint8)
    im = Image.fromarray(small, 'RGB').resize((W, H), Image.NEAREST)
    path = os.path.join(HERE, 'gameboy.jpg')
    im.save(path, quality=90, optimize=True)
    print(f'gameboy.jpg  {os.path.getsize(path) // 1024} KB')


def underwater():
    rng = np.random.default_rng(71)
    img = gradient([(0, '#04456e'), (0.35, '#043252'), (0.75, '#03263f'), (1, '#021b2e')])
    # caustic ripples near the surface
    c = fbm2(rng, 90, 40, 4)
    caus = np.clip(1 - np.abs(c - 0.5) * 9, 0, 1) * np.exp(-YY / 70)
    img = mix(img, hexrgb('#7fdbff'), caus * 0.22)
    # far reef and rock arches
    img = ridges(img, rng, [(300, 120, '#064063', 0.4, 300), (350, 80, '#04304d', 0.15, 220)], '#06507a', ridged=True, tex_size=(30, 30))
    # drifting specks
    m = (rng.random((H, W)) > 0.9992)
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
        y0 = rng.random() * H * 0.6
        ln = 60 + rng.random() * 180
        t = np.clip(1 - (YY[:, 0] - y0) / ln, 0, 1) * (YY[:, 0] >= y0)
        for gy in range(int(y0), int(min(H, y0 + ln)), 9):
            if rng.random() < 0.8:
                k = t[gy] * (0.15 + 0.35 * v)
                blk = img[gy:gy + 6, x:x + 5]
                img[gy:gy + 6, x:x + 5] = mix(blk, hexrgb('#00ff66'), k * (rng.random(blk.shape[:2]) > 0.4))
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


def autumn():
    rng = np.random.default_rng(83)
    img = gradient([(0, '#33264a'), (0.35, '#6a3a5a'), (0.65, '#b0585a'), (0.85, '#e8885a'), (1, '#f6b46a')])
    sx, sy = 1520, 300  # the theme's sun sits at (760, 150)
    img = glow(img, sx, sy, 380, '#ffcf7a', 0.35)
    img = clouds(img, rng, '#7a3e5c', 60, 240, 0.7, 520, 28, 0.52, under='#ffb070')
    haze = '#d88060'
    for k, (base, amp, col, hk) in enumerate([(300, 70, '#9a4a4a', 0.45), (340, 60, '#7a3236', 0.2), (380, 40, '#5a2228', 0.0)]):
        ridge = base - amp * (0.5 + 0.5 * fbm1(rng, 600 - k * 150))
        # tree-crowned ridge line: bumpy, in fall colours
        ridge = ridge - 10 * np.clip(fbm1(rng, 14, octaves=2), 0, 1)
        trees = fbm2(rng, 16, 16, 3)
        tint = mix(mix(hexrgb('#c8452c'), hexrgb('#f2a541'), trees), hexrgb(col), 0.55)
        depth = YY - ridge[None, :]
        img = mix(img, mix(tint, hexrgb(haze), hk), np.clip(depth + 0.5, 0, 1))
    finish(img, rng, 'autumn')


def halloween():
    rng = np.random.default_rng(89)
    img = gradient([(0, '#0b0516'), (0.45, '#211035'), (0.8, '#3a1a52'), (1, '#5a2a4a')])
    img = stars(img, rng, 0.0009, 0.5, '#ffcf99', 10)
    img = glow(img, 1440, 120, 260, '#ff9a3c', 0.18)  # around the theme's moon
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
        img[wy:wy + 10, wx:wx + 9] = hexrgb('#ffb347')
    for tx in [140, 980, 1180, 1660]:
        ty = 300
        for b in range(9):
            ang = -np.pi / 2 + (rng.random() - 0.5) * 1.8
            ln = 20 + rng.random() * 30
            for t in np.linspace(0, 1, 30):
                x, y = int(tx + np.cos(ang) * ln * t), int(ty - 40 + np.sin(ang) * ln * t)
                img[y:y + 2, x:x + 2] = hexrgb('#120818')
        img[ty - 40:ty + 30, tx - 2:tx + 3] = hexrgb('#120818')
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
    img = glow(img, 1280, 100, 200, '#cfcfcf', 0.12)  # moonlit cloud around the theme's moon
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
        img[int(y):deck, x:x + 1] = hexrgb('#1c1c20')
    img = mix(img, hexrgb('#55555c'), fbm2(rng, 500, 60, 4) * np.clip((YY - 200) / 200, 0, 1) * 0.45)  # fog
    img = img.mean(-1, keepdims=True).repeat(3, -1)
    img = img + (rng.random(img.shape[:2])[..., None] - 0.5) * 12  # film grain
    finish(img, rng, 'noir')


def desert_oasis():
    rng = np.random.default_rng(107)
    img = gradient([(0, '#ffd59a'), (0.5, '#ffbf84'), (0.85, '#ffa46e'), (1, '#f8926a')])
    img = glow(img, 1520, 140, 360, '#fff1c9', 0.35)  # around the theme's sun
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


def city3d():
    rng = np.random.default_rng(113)
    img = gradient([(0, '#0a0f2c'), (0.3, '#1a1a4a'), (0.5, '#3b2566'), (0.65, '#6d2f78'), (0.8, '#b2457a'), (0.92, '#f07a5f'), (1, '#ffb36b')])
    img = stars(img, rng, 0.0012, 0.4, '#ffe9d6', 16)
    img = clouds(img, rng, '#4a2a6a', 140, 280, 0.6, 600, 24, 0.55, under='#ff9a6a')
    img = ridges(img, rng, [(300, 110, '#5a2a6a', 0.35, 600), (345, 70, '#3a1e58', 0.1, 420)], '#c05a7a', light_col='#ffb36b')
    finish(img, rng, '3d-city')


ALL = {
    'golden-hour': golden_hour, 'aurora': aurora, 'mars-colony': mars,
    'classic-blue': classic_blue, 'synthwave': synthwave, 'neon-rain': neon_rain, 'winter-night': winter_night,
    'diwali': diwali, 'pastel-day': pastel_day, 'github-light': github_light, 'sakura-dusk': sakura_dusk,
    'gameboy': gameboy, 'underwater': underwater, 'matrix': matrix, 'cyberpunk': cyberpunk, 'autumn': autumn,
    'halloween': halloween, 'new-year': new_year, 'holi': holi, 'noir': noir, 'desert-oasis': desert_oasis,
    'lunar-base': lunar_base, '3d-city': city3d,
}

if __name__ == '__main__':
    import sys
    for name in sys.argv[1:] or ALL:
        ALL[name]()

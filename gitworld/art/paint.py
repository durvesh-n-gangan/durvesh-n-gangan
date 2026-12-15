#!/usr/bin/env python3
"""Paints the backdrops some GitWorld themes draw behind the city.

    python3 gitworld/art/paint.py        (needs numpy and Pillow)

Writes gitworld/art/<theme>.jpg at twice the city's size (1800 x 422). The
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


if __name__ == '__main__':
    golden_hour()
    aurora()
    mars()

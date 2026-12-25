"""Краска пола и упаковка запечённого света в WebP.

  python blender/tex.py floor
  python blender/tex.py pack
Нужны numpy и pillow. Свет хранится как sqrt(значение / масштаб): так 8 бит хватает без полос.
"""
import json
import os
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "assets"
RAW = pathlib.Path(os.environ.get("TISHE_TMP", pathlib.Path(__file__).resolve().parent / "_tmp")) / "bake"


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def to_srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def fractal(h, w, rnd, beta=2.0, lo=1.0, sx=1.0, sy=1.0):
    """Облачный шум через спектр, 0..1."""
    fy = np.fft.fftfreq(h)[:, None] * h * sy
    fx = np.fft.rfftfreq(w)[None, :] * w * sx * h / w
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    a = np.where(f < lo, 0, f ** (-beta / 2 - .5))
    z = a * np.exp(2j * np.pi * rnd.random(f.shape))
    n = np.fft.irfft2(z, s=(h, w))
    n = (n - n.mean()) / n.std()
    return np.clip(n * .2 + .5, 0, 1)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def floor():
    """Цемент под красной мастикой: протёртые дорожки от двери к столу и к скамьям."""
    W, D = 10.4, 7.0
    w = 3072
    h = int(w * D / W)
    rnd = np.random.default_rng(17)
    X, Y = np.meshgrid((np.arange(w) + .5) / w * W - W / 2, -(np.arange(h) + .5) / h * D)
    big = fractal(h, w, rnd, 2.2)
    mid = fractal(h, w, rnd, 1.5, 6)
    fine = fractal(h, w, rnd, .6, 40)
    base, dark, rub = lin("#a92a1c"), lin("#64140d"), lin("#c2604a")
    col = base[None, None] * (0.86 + .28 * mid[..., None]) * (.95 + .1 * fine[..., None])
    # тёмный старый воск у стен
    edge = np.minimum(W / 2 - np.abs(X), -Y)
    k = (1 - smooth(.02, .75, edge + (big - .5) * .7)) * .75
    col += (dark - col) * k[..., None]
    col += (dark - col) * (smooth(.56, .8, big) * .4)[..., None]

    # где ходят
    wear = np.zeros((h, w))

    def path(pts, r, amt):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy), 0, 1)
            d = np.hypot(X - x0 - t * dx, Y - y0 - t * dy)
            np.maximum(wear, amt * (1 - smooth(r * .2, r, d + (mid - .5) * .5)), out=wear)

    path([(-4.1, -.1), (-3.7, -1.3), (-1.5, -2.3), (1.0, -3.2), (3.0, -3.15)], .62, 1)
    path([(-3.7, -1.3), (-3.75, -2.6), (-3.8, -3.6)], .42, .75)
    path([(-1.5, -2.3), (-.2, -1.35), (1.0, -1.2)], .42, .7)
    path([(1.7, -1.5), (1.5, -2.6)], .3, .5)
    wear *= .45 + .75 * smooth(.3, .7, mid)
    col += (rub - col) * (np.clip(wear, 0, 1) * .5)[..., None]
    gloss = .92 - .5 * np.clip(wear, 0, 1) - .22 * (1 - mid) - .1 * fine

    # швы заливки и трещины
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    px = w / W
    for x in (-3.45, -1.72, 0, 1.72, 3.45):
        d.line([((x + W / 2) * px, 0), ((x + W / 2) * px, h)], fill=255, width=3)
    for y in (1.75, 3.5, 5.25):
        d.line([(0, y * px), (w, y * px)], fill=255, width=3)
    joints = np.asarray(im, float) / 255
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    for x, y, a, n in ((-1.72, 3.5, .6, 60), (1.72, 1.75, 2.5, 46), (3.45, 5.25, 3.9, 44), (-3.45, 5.25, -.7, 40), (.4, 5.7, .3, 30)):
        px0 = [(x + W / 2) * px, y * px]
        for i in range(n):
            a += rnd.normal(0, .33)
            q = [px0[0] + np.cos(a) * 9, px0[1] + np.sin(a) * 9]
            d.line([*px0, *q], fill=230, width=2 if i < n * .6 else 1)
            if rnd.random() < .06:
                b, s = a + rnd.choice([-1, 1]) * .8, list(q)
                for _ in range(10):
                    b += rnd.normal(0, .3)
                    e = [s[0] + np.cos(b) * 7, s[1] + np.sin(b) * 7]
                    d.line([*s, *e], fill=170, width=1)
                    s = e
            px0 = q
    cr = np.maximum(joints * .8, np.asarray(im, float) / 255)
    col *= (1 - .72 * cr)[..., None]
    gloss *= 1 - .8 * cr
    # мелкие сколы до серого цемента
    chips = smooth(.80, .86, fractal(h, w, rnd, 1.0, 24)) * smooth(.2, .7, wear + .15)
    col += (lin("#8d8579") - col) * (chips * .8)[..., None]
    gloss *= 1 - .7 * chips
    rgb = (to_srgb(col) * 255 + rnd.random((h, w, 1)) - .5).clip(0, 255).astype("uint8")
    Image.fromarray(rgb).save(OUT / "floor_color.webp", quality=88, method=4)
    g = Image.fromarray((np.clip(gloss, 0, 1) * 255).astype("uint8")).resize((1024, int(1024 * D / W)), Image.LANCZOS)
    g.save(OUT / "floor_gloss.webp", quality=80, method=4)
    print("floor", rgb.shape)


def fill(a):
    """Пустые тексели берут цвет соседей, иначе в мип-уровнях по швам идут чёрные точки."""
    m = (a.max(-1) > 1e-6).astype("f4")
    pyr = [(a * m[..., None], m)]
    while min(pyr[-1][1].shape) > 1:
        c, w = pyr[-1]
        s = lambda t: t[0::2, 0::2] + t[1::2, 0::2] + t[0::2, 1::2] + t[1::2, 1::2]
        pyr.append((s(c), s(w)))
    c, w = pyr[-1]
    up = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(pyr[:-1]):
        up = up.repeat(2, 0).repeat(2, 1)
        up = np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], up)
    return up


def pack():
    """Каждый слой света -> 8 бит."""
    scales = {}
    ker = ImageFilter.MedianFilter(3)
    for f in sorted(RAW.glob("*.npy")):
        a = fill(np.load(f)[::-1])
        name = f.stem
        if name.endswith("_color"):
            Image.fromarray((to_srgb(a) * 255 + .5).astype("uint8")).save(OUT / f"{name}.webp", quality=90, method=4)
        else:
            s = float(np.percentile(a.max(-1), 99.7)) * 1.05 or 1
            v = (np.sqrt(np.clip(a / s, 0, 1)) * 255 + .5).astype("uint8")
            im = Image.fromarray(v).filter(ker)
            im.save(OUT / f"{name}.webp", quality=86, method=4)
            scales[name] = round(s, 5)
        print(name, a.shape, scales.get(name), (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
    (OUT / "light.json").write_text(json.dumps(scales, indent=1))


{"floor": floor, "pack": pack}[sys.argv[1]]()

"""Всё, что двигается: пчёлы, посетители, дежурный, геккон, петух, техника и еда.

Люди собраны как куклы: каждая часть тела со своим шарниром в начале координат,
а позы и походку считает игра. Лицом куклы смотрят на камеру, то есть в -y.
"""
import math
import random

import bpy

from lib import (ball, box, capsule, clay, cyl, extrude, flat, join, lathe, sheet, text, tube)

PI = math.pi
HIP, KNEE, SHOULDER, ELBOW, NECK = 0.74, 0.37, 1.19, 0.25, 1.27
HX, SX = 0.10, 0.225


def pivot(o, name, at, parent=None):
    """Сдвигает меш так, чтобы шарнир оказался в нуле, и вешает на родителя."""
    from mathutils import Matrix, Vector
    o.data.transform(Matrix.Translation(-Vector(at)))
    o.name = name
    o.location = Vector(at) - (Vector(parent["at"]) if parent else Vector())
    o["at"] = list(at)
    if parent:
        o.parent = parent
    return o


def person(tag, skin, top, bottom, hair, h=1.0, belly=0.0, width=1.0, sleeve=0.5, shorts=True, face=None, extra=None,
           shoe="#3a3230"):
    sk = flat(tag + "skin", skin, 0.25)
    tp = flat(tag + "top", top, 0.08)
    bt = flat(tag + "bottom", bottom, 0.08)
    hr = flat(tag + "hair", hair, 0.35)
    ey = flat("eye", "#1c1412", 0.8)
    wt = flat("eyewhite", "#efe8da", 0.5)
    sh = flat(tag + "shoe", shoe, 0.2)
    lip = flat(tag + "lip", "#7a3b30", 0.2)
    root = bpy.data.objects.new(tag + "_root", None)
    bpy.context.scene.collection.objects.link(root)
    root["at"] = [0, 0, 0]
    w = width

    # торс
    body = [ball((0.36 * w, 0.27, 0.30), (0, 0, 0.80)), ball((0.40 * w, 0.27, 0.34), (0, 0, 0.98)),
            ball((0.44 * w, 0.24, 0.24), (0, 0.01, 1.13)), ball((0.17, 0.16, 0.16), (0, 0.0, 1.23)),
            ball((0.17, 0.18, 0.16), (-0.19 * w, 0.0, 1.17)), ball((0.17, 0.18, 0.16), (0.19 * w, 0.0, 1.17))]
    if belly:
        body.append(ball((0.40 * w + belly, 0.30 + belly, 0.36), (0, -0.05 - belly * 0.35, 0.92)))
    parts = [clay(body, tp, 0.022, 5, 750)]
    parts.append(clay([ball((0.38 * w, 0.29, 0.24), (0, 0, 0.75))], bt, 0.03, 3, 260))
    parts.append(clay(capsule((0, 0, 1.20), (0, -0.01, 1.32), 0.066, 0.062), sk, 0.02, 3, 160))
    if extra and "torso" in extra:
        parts += extra["torso"](dict(skin=sk, top=tp, bottom=bt, hair=hr, body=parts[:1]))
    torso = pivot(join(parts, "t"), tag + "_torso", (0, 0, HIP), root)

    # голова
    hd = [ball((0.33, 0.33, 0.36), (0, 0.0, 1.50)), ball((0.27, 0.26, 0.20), (0, -0.025, 1.40))]
    parts = [clay(hd, sk, 0.02, 4, 700)]
    for s in (-1, 1):
        parts.append(ball((0.045, 0.07, 0.09), (s * 0.165, 0.015, 1.48), sk, sub=2))
        parts.append(ball((0.052, 0.022, 0.058), (s * 0.066, -0.151, 1.515), wt, sub=2))
        parts.append(ball((0.026, 0.02, 0.034), (s * 0.063, -0.160, 1.512), ey, sub=2))
        parts.append(box((0.075, 0.022, 0.016), (s * 0.068, -0.158, 1.562), hr, 0.006, (0, s * 0.12, 0)))
    parts.append(ball((0.062, 0.07, 0.058), (0, -0.168, 1.463), sk, sub=2))
    parts.append(box((0.085, 0.014, 0.012), (0, -0.146, 1.398), lip, 0.005))
    if face:
        parts += face(dict(skin=sk, hair=hr, top=tp))
    pivot(join(parts, "h"), tag + "_head", (0, 0, NECK), torso)

    # руки
    for s, side in ((-1, "R"), (1, "L")):
        x = s * SX * w
        up = [clay(capsule((x, 0, SHOULDER), (x, 0, SHOULDER - ELBOW), 0.062, 0.05), sk, 0.02, 3, 170)]
        if sleeve:
            up.append(clay(capsule((x, 0, SHOULDER), (x, 0, SHOULDER - ELBOW * sleeve), 0.078, 0.076), tp, 0.022, 3, 200))
        ua = pivot(join(up, "ua"), f"{tag}_arm{side}", (x, 0, SHOULDER), torso)
        ez = SHOULDER - ELBOW
        fo = [clay(capsule((x, 0, ez), (x, 0, ez - 0.20), 0.051, 0.04) +
                   [ball((0.085, 0.10, 0.12), (x, -0.005, ez - 0.255)), ball((0.035, 0.05, 0.07), (x - s * 0.045, -0.02, ez - 0.235))],
                   sk, 0.017, 3, 320)]
        pivot(join(fo, "fa"), f"{tag}_fore{side}", (x, 0, ez), ua)
    # ноги
    for s, side in ((-1, "R"), (1, "L")):
        x = s * HX * w
        th = [clay(capsule((x, 0, HIP), (x, 0, KNEE), 0.088, 0.062), sk if shorts else bt, 0.024, 3, 200)]
        if shorts:
            th.append(clay(capsule((x, 0, HIP), (x, 0, KNEE + 0.10), 0.104, 0.10), bt, 0.026, 3, 200))
        t = pivot(join(th, "th"), f"{tag}_thigh{side}", (x, 0, HIP), root)
        sn = [clay(capsule((x, 0, KNEE), (x, 0.01, 0.07), 0.062, 0.045), sk if shorts else bt, 0.022, 3, 200)]
        sn.append(clay([ball((0.10, 0.24, 0.085), (x, -0.05, 0.05)), ball((0.10, 0.10, 0.10), (x, 0.02, 0.055))],
                       sh if not shorts else sk, 0.02, 3, 200))
        sn.append(box((0.105, 0.26, 0.022), (x, -0.05, 0.011), sh, 0.008))
        if shorts:
            sn.append(tube([(x - 0.045, -0.05, 0.02), (x - 0.01, -0.105, 0.095), (x + 0.045, -0.05, 0.02)], 0.011, sh, res=3))
        pivot(join(sn, "sn"), f"{tag}_shin{side}", (x, 0, KNEE), t)
    root.scale = (h,) * 3
    return root


def surface(objs, a, z):
    """Точка на поверхности тела в направлении a на высоте z."""
    from mathutils import Vector
    d = Vector((math.cos(a), math.sin(a), 0))
    best = None
    for o in objs:
        ok, p, _, _ = o.ray_cast(Vector((0, 0, z)) + d, -d)
        if ok and (best is None or p.xy.length > best.xy.length):
            best = p.copy()
    return best


# ---------- кто приходит ----------

def hair_cap(k, z=0.0, back=0.05, size=(0.37, 0.37, 0.27)):
    return clay([ball(size, (0, back * 0.6, 1.585 + z)), ball((0.33, 0.20, 0.30), (0, 0.10, 1.50 + z))], k["hair"], 0.022, 3, 350)


def aunt():
    """Тётя в домашнем платье и бигуди."""
    roll = flat("roller", "#e07aa0", 0.3)
    dots = [flat("dotA", "#f2c14b"), flat("dotB", "#e8e2d0")]

    def face(k):
        p = [hair_cap(k)]
        for i, (x, z, y) in enumerate([(-.10, 1.72, -.03), (.0, 1.745, -.03), (.10, 1.72, -.03), (-.06, 1.735, .08), (.06, 1.735, .08), (-.15, 1.62, .06), (.15, 1.62, .06)]):
            p.append(cyl(0.038, 0.095, (x, y, z), roll, 10, (0, PI / 2, 0.1 * (i - 3)), bevel=0.006))
        for s in (-1, 1):
            p.append(ball(0.026, (s * 0.175, -0.01, 1.43), flat("gold", "#e0a92e", 1), sub=1))
        return p

    def torso(k):
        p = [clay([ball((0.46, 0.36, 0.30), (0, 0, 0.77)), ball((0.40, 0.31, 0.30), (0, 0, 0.90))], k["top"], 0.026, 4, 420)]
        rnd = random.Random(4)
        for i in range(46):
            a, z = rnd.uniform(-PI, PI), rnd.uniform(0.68, 1.16)
            hit = surface(k["body"] + p[:1], a, z)
            if hit:
                p.append(ball((0.04, 0.04, 0.04), hit, dots[i % 2], sub=1))
        return p

    return person("A", "#c08a5e", "#2f7f78", "#2f7f78", "#2a1b17", 0.97, 0.05, 1.05, 0.6, True, face, dict(torso=torso), "#c8475d")


def player():
    """Парень в баскетбольной майке: проиграл игру, но не телефон."""
    def face(k):
        p = [hair_cap(k, 0.01)]
        for i in range(9):
            a = i * 0.7
            p.append(ball((0.10, 0.10, 0.11), (0.10 * math.cos(a), 0.02 + 0.09 * math.sin(a), 1.705), k["hair"], sub=2))
        return p

    def torso(k):
        n = flat("num", "#f4efe0")
        return [text("8", 0.24, (0, -0.150, 1.0), n, (PI / 2, 0, 0), bold=0.03, depth=0.014)]

    return person("B", "#a8714a", "#e8b923", "#22357a", "#17120f", 1.04, 0, 0.94, 0, True, face, dict(torso=torso), "#1e1e22")


def driver():
    """Водитель трицикла: кепка, полотенце на шее."""
    capm = flat("capm", "#38684c", 0.1)
    tow = flat("towel", "#e9e4d6")

    def face(k):
        p = [clay([ball((0.355, 0.36, 0.25), (0, 0.025, 1.60))], capm, 0.022, 3, 320),
             extrude([(-.13, 0), (.13, 0), (.115, .09), (.05, .135), (-.05, .135), (-.115, .09)], 0.016, (0, -0.135, 1.60), capm, (PI - 0.16, 0, 0), 0.004)]
        p.append(clay([ball((0.30, 0.14, 0.18), (0, 0.13, 1.46))], k["hair"], 0.022, 3, 150))
        p.append(box((0.10, 0.02, 0.018), (0, -0.158, 1.418), k["hair"], 0.007))
        return p

    def torso(k):
        ring = [(0.13 * math.cos(a), 0.01 + 0.115 * math.sin(a), 1.265 - 0.02 * math.sin(a)) for a in [i * PI / 6 for i in range(13)]]
        p = [tube(ring, 0.034, tow, res=5)]
        for s in (-1, 1):
            p.append(box((0.085, 0.03, 0.24), (s * 0.115, -0.135, 1.125), tow, 0.012, (-0.12, s * 0.06, 0)))
        return p

    return person("C", "#93603c", "#b9543a", "#4a4f57", "#1b1411", 1.0, 0.02, 1.0, 0.75, False, face, dict(torso=torso), "#2b2523")


def grandpa():
    """Дед в майке. Храпит, как трактор."""
    def face(k):
        p = [clay([ball((0.30, 0.16, 0.20), (0, 0.125, 1.50)), ball((0.10, 0.16, 0.13), (-0.155, 0.05, 1.53)), ball((0.10, 0.16, 0.13), (0.155, 0.05, 1.53))],
                  k["hair"], 0.022, 3, 260)]
        p.append(clay([ball((0.09, 0.045, 0.045), (-0.04, -0.158, 1.42)), ball((0.09, 0.045, 0.045), (0.04, -0.158, 1.42))], k["hair"], 0.012, 2, 160))
        return p

    def torso(k):
        return [clay(capsule((s * 0.17, 0, 1.18), (s * 0.20, 0, 1.18), 0.082, 0.082), k["skin"], 0.022, 3, 130) for s in (-1, 1)]

    return person("D", "#b27e55", "#ebe7da", "#6b5a86", "#cfcabd", 0.96, 0.10, 1.06, 0, True, face, dict(torso=torso), "#3f6f94")


def officer():
    """Дежурный. Спит, пока тихо."""
    gold = flat("gold", "#e0a92e", 1)

    def face(k):
        return [hair_cap(k, -0.01, 0.06, (0.355, 0.36, 0.22)),
                clay([ball((0.10, 0.05, 0.05), (-0.045, -0.158, 1.42)), ball((0.10, 0.05, 0.05), (0.045, -0.158, 1.42))], k["hair"], 0.012, 2, 160)]

    def torso(k):
        p = [extrude([(0, .034), (.03, .02), (.026, -.018), (0, -.04), (-.026, -.018), (-.03, .02)], 0.02, (0.10, -0.135, 1.08), gold, (PI / 2, 0, 0), 0.004)]
        for s in (-1, 1):
            p.append(box((0.09, 0.10, 0.02), (s * 0.18, 0, 1.262), gold, 0.006, (0, s * 0.35, 0)))
        for i in range(4):
            p.append(ball(0.02, (0, -0.142 - 0.008 * min(i, 2), 1.13 - i * 0.075), gold, sub=1))
        return p

    r = person("O", "#a5714b", "#27406b", "#1d2a45", "#1a1513", 1.03, 0.08, 1.08, 0.7, False, face, dict(torso=torso), "#15151a")
    navy = flat("navy", "#1f3358", 0.1)
    c = join([lathe([(0, 0.03), (.175, 0.03), (.175, .085), (.235, .13), (.225, .155), (.10, .175), (0, .178)], (0, 0, 0), navy, 26),
              extrude([(-.15, 0), (.15, 0), (.12, .08), (.05, .115), (-.05, .115), (-.12, .08)], 0.012, (0, -0.14, 0.05), flat("black", "#17171a", 0.4), (PI - 0.3, 0, 0), 0.003),
              ball((0.05, 0.02, 0.05), (0, -0.19, 0.10), gold, sub=2)], "O_cap")
    c["at"] = [0, 0, 0]
    return r, c


# ---------- звери ----------

def bee():
    amber = flat("bamber", "#e89a14", 0.5)
    dark = flat("bdark", "#2c1608", 0.6)
    fuzz = flat("bfuzz", "#b9741f", 0.1)
    p = [ball((0.042, 0.036, 0.036), (0, -0.045, 0.0), dark, sub=2)]
    p.append(ball((0.050, 0.048, 0.048), (0, -0.012, 0.002), fuzz, sub=2))
    prof = [(0, 0), (.017, .006), (.024, .016)]
    ab = []
    for i, (z0, z1, r0, r1, c) in enumerate([(0, .017, .008, .023, amber), (.017, .027, .023, .026, dark), (.027, .040, .026, .025, amber),
                                             (.040, .050, .025, .021, dark), (.050, .060, .021, .014, amber), (.060, .072, .014, .001, dark)]):
        ab.append(lathe([(r0, z0), (r1, z1)], (0, 0.010, 0.002), c, 10, (-PI / 2 - 0.16, 0, 0), angle=60))
    p += ab
    for s in (-1, 1):
        p.append(ball((0.018, 0.02, 0.026), (s * 0.016, -0.053, 0.004), flat("beye", "#0e0704", 1), sub=1))
        p.append(tube([(s * 0.006, -0.062, 0.010), (s * 0.014, -0.082, 0.014)], 0.0022, dark, smooth=False, res=2))
    b = join(p, "bee_body")
    wing = flat("bwing", "#f3ead2", 0.6)
    ws = []
    o = [(0, 0), (.016, .004), (.034, .014), (.052, .030), (.055, .042), (.044, .050), (.026, .046), (.010, .026)]
    for s in (-1, 1):
        bm = extrude([(s * x, y - 0.012) for x, y in (o if s > 0 else o[::-1])], 0.0006, (0, -0.012, 0.024), wing)
        ws.append(bm)
    wg = join(ws, "bee_wings")
    return [b, wg]


def gecko():
    """Токи: серо-голубой с рыжими пятнами. Живёт за лампой, ест пчёл."""
    sk = flat("gskin", "#7f93a0", 0.4)
    sp = flat("gspot", "#d3592a", 0.4)
    ye = flat("geye", "#e3b52c", 1)
    bl = flat("beye", "#0e0704", 1)
    rnd = random.Random(6)
    body = [ball((0.15, 0.18, 0.085), (0, -0.30, 0.05)), ball((0.11, 0.12, 0.07), (0, -0.37, 0.045))]
    body += capsule((0, -0.22, 0.045), (0, 0.10, 0.045), 0.052, 0.058) + [ball((0.17, 0.26, 0.09), (0, -0.05, 0.045))]
    p = [clay(body, sk, 0.013, 4, 700)]
    for s in (-1, 1):
        p.append(ball((0.05, 0.06, 0.055), (s * 0.055, -0.32, 0.088), ye, sub=2))
        p.append(ball((0.014, 0.045, 0.045), (s * 0.075, -0.325, 0.095), bl, sub=2))
    for i in range(34):
        y = rnd.uniform(-0.34, 0.10)
        x = rnd.uniform(-0.05, 0.05)
        p.append(ball((0.022, 0.022, 0.012), (x, y, 0.045 + 0.043 * math.sqrt(max(0, 1 - (x / 0.085) ** 2))), sp, sub=1))
    b = join(p, "G_body")
    b["at"] = [0, 0, 0]
    tail = [clay(capsule((0, 0.10, 0.045), (0, 0.44, 0.02), 0.045, 0.012, steps=12), sk, 0.012, 2, 220)]
    for i in range(6):
        tail.append(tube([(0.045 * (1 - i * .12) * math.cos(a), 0.15 + i * 0.05, 0.042 - i * 0.003 + 0.045 * (1 - i * .12) * math.sin(a)) for a in [k * PI / 5 for k in range(6)]], 0.006, sp, res=3))
    pivot(join(tail, "tail"), "G_tail", (0, 0.10, 0.04), b)
    for i, (s, y) in enumerate([(-1, -0.17), (1, -0.17), (-1, 0.05), (1, 0.05)]):
        d = -0.07 if y < -0.1 else 0.07
        leg = clay(capsule((s * 0.05, y, 0.04), (s * 0.13, y + d * 0.4, 0.045), 0.026, 0.02, steps=5) +
                   capsule((s * 0.13, y + d * 0.4, 0.045), (s * 0.16, y + d * 1.6, 0.012), 0.02, 0.014, steps=5) +
                   [ball((0.024, 0.055, 0.014), (s * 0.16 + math.sin(a) * 0.03, y + d * 1.6 + math.copysign(1, d) * 0.03 * math.cos(a), 0.009)) for a in (-1.1, -0.4, 0.4, 1.1)],
                   sk, 0.0095, 2, 260)
        pivot(leg, f"G_leg{i}", (s * 0.05, y, 0.04), b)
    return b


def rooster():
    red = flat("rred", "#c42a1d", 0.4)
    brn = flat("rbrown", "#7c2f16", 0.3)
    gld = flat("rgold", "#d98a24", 0.4)
    blk = flat("rblack", "#14251f", 0.8)
    yel = flat("rbeak", "#d9b04a", 0.4)
    p = [clay([ball((0.22, 0.32, 0.23), (0, 0.02, 0.27)), ball((0.17, 0.16, 0.20), (0, -0.10, 0.32))], brn, 0.018, 4, 450)]
    for s in (-1, 1):
        p.append(ball((0.05, 0.24, 0.15), (s * 0.105, 0.05, 0.28), blk, (0.25, 0, 0), sub=2))
        p.append(cyl(0.012, 0.15, (s * 0.05, 0.0, 0.09), yel, 8))
        for a in (-0.5, 0, 0.5):
            p.append(tube([(s * 0.05, 0, 0.015), (s * 0.05 + 0.06 * math.sin(a), -0.07 * math.cos(a), 0.01)], 0.009, yel, smooth=False, res=2))
    for i in range(9):
        a = -0.5 + i * 0.125
        p.append(tube([(a * 0.08, 0.15, 0.32), (a * 0.18, 0.28, 0.52 - abs(a) * .1), (a * 0.30, 0.42, 0.44 - (i % 3) * 0.07), (a * 0.36, 0.46, 0.28 - (i % 3) * 0.05)], 0.018, blk if i % 3 else gld, res=3))
    b = join(p, "R_body")
    b["at"] = [0, 0, 0]
    h = [clay(capsule((0, -0.11, 0.36), (0, -0.15, 0.53), 0.075, 0.045), gld, 0.016, 3, 260),
         ball((0.09, 0.11, 0.09), (0, -0.165, 0.565), red, sub=2),
         lathe([(.022, 0), (0, .06)], (0, -0.21, 0.56), yel, 8, (PI / 2 + 0.15, 0, 0)),
         ball((0.03, 0.02, 0.07), (0, -0.205, 0.515), red, sub=2)]
    for i, (y, z, s) in enumerate([(-0.205, 0.615, .045), (-0.17, 0.635, .06), (-0.13, 0.63, .055), (-0.10, 0.605, .045)]):
        h.append(ball((0.018, s, s * 1.3), (0, y, z), red, sub=2))
    for s in (-1, 1):
        h.append(ball(0.018, (s * 0.042, -0.185, 0.575), flat("beye", "#0e0704", 1), sub=1))
    pivot(join(h, "head"), "R_head", (0, -0.10, 0.38), b)
    return b


# ---------- техника ----------

def gadgets(m):
    out = []
    # телефон
    base = join([extrude([(-.10, 0), (.10, 0), (.10, .035), (-.10, .085)], 0.17, (0.085, 0, 0), m["red"], (PI / 2, 0, PI / 2 + PI), 0.006),
                 cyl(0.043, 0.012, (0, -0.02, 0.066), m["paper"], 20, (0.24, 0, 0), bevel=0.003),
                 cyl(0.018, 0.016, (0, -0.02, 0.068), m["black"], 14, (0.24, 0, 0))], "phone_base")
    out.append(base)
    hs = [clay(capsule((-0.10, 0, 0.03), (0.10, 0, 0.03), 0.019), m["red"], 0.009, 2, 200)]
    for s in (-1, 1):
        hs.append(cyl(0.032, 0.035, (s * 0.10, 0, 0.012), m["red"], 16, bevel=0.007))
    out.append(join(hs, "phone_handset"))
    # радиостанция
    r = [box((0.34, 0.22, 0.13), (0, 0, 0.065), m["black"], 0.012)]
    for i in range(6):
        r.append(box((0.13, 0.006, 0.007), (-0.085, -0.111, 0.030 + i * 0.015), m["steeld"], 0))
    r.append(cyl(0.021, 0.022, (0.10, -0.118, 0.045), m["steel"], 16, (PI / 2, 0, 0), bevel=0.003))
    r.append(cyl(0.013, 0.022, (0.052, -0.118, 0.045), m["steel"], 12, (PI / 2, 0, 0)))
    r.append(box((0.10, 0.006, 0.035), (0.085, -0.111, 0.095), flat("lcd", "#d8772a", 0.8), 0))
    r.append(tube([(0.14, 0.08, 0.12), (0.155, 0.09, 0.52)], 0.005, m["steel"], smooth=False, res=3))
    r.append(tube([(-0.16, -0.08, 0.05), (-0.23, -0.13, 0.02), (-0.25, -0.18, 0.05), (-0.20, -0.22, 0.03)], 0.007, m["black"], res=3))
    r.append(box((0.05, 0.035, 0.085), (-0.19, -0.24, 0.03), m["black"], 0.01, (0.9, 0, 0.3)))
    out.append(join(r, "radio"))
    # вентилятор
    out.append(join([box((0.14, 0.04, 0.22), (0, -0.02, 0), m["plastic"], 0.012), tube([(0, -0.03, 0.02), (0, -0.14, 0.06), (0, -0.17, 0.0)], 0.022, m["plastic"]),
                     cyl(0.06, 0.13, (0, -0.19, 0), m["plastic"], 18, (PI / 2, 0, 0), bevel=0.015)], "fan_base"))
    cage = []
    for y in (-0.27, -0.37):
        for rr in ((0.27, 0.19, 0.10) if y < -0.3 else (0.27,)):
            cage.append(tube([(rr * math.cos(a), y - (0.27 - rr) * 0.06, rr * math.sin(a)) for a in [i * PI / 12 for i in range(24)]], 0.005 if rr < .27 else .008, m["steel"], cyclic=True, res=2, seg=1))
    for i in range(20):
        a = i * PI / 10
        cage.append(tube([(0.04 * math.cos(a), -0.385, 0.04 * math.sin(a)), (0.27 * math.cos(a), -0.37, 0.27 * math.sin(a)), (0.27 * math.cos(a), -0.27, 0.27 * math.sin(a)), (0.05 * math.cos(a), -0.245, 0.05 * math.sin(a))], 0.0028, m["steel"], smooth=False, res=2))
    cage.append(cyl(0.045, 0.012, (0, -0.388, 0), m["inkblue"], 16, (PI / 2, 0, 0)))
    out.append(join(cage, "fan_cage"))
    bl = []
    for i in range(3):
        bl.append(extrude([(0.02, -.03), (.10, -.085), (.21, -.075), (.235, .0), (.19, .07), (.08, .045), (.02, .03)], 0.004, (0, -0.32, 0), m["water"], (PI / 2 + 0.35, i * 2 * PI / 3, 0)))
    bl.append(cyl(0.035, 0.05, (0, -0.32, 0), m["water"], 14, (PI / 2, 0, 0)))
    out.append(join(bl, "fan_blades"))
    # караоке-автомат
    kr = flat("kcab", "#571742", 0.5)
    k = [box((0.72, 0.52, 0.98), (0, 0, 0.55), m["black"], 0.02), box((0.76, 0.06, 1.02), (0, -0.25, 0.56), kr, 0.012)]
    k.append(box((0.76, 0.42, 0.52), (0, 0.04, 1.32), kr, 0.03))
    k.append(box((0.66, 0.03, 0.44), (0, -0.175, 1.33), m["black"], 0.01))
    for z, r1 in ((0.74, 0.145), (0.36, 0.175)):
        k.append(lathe([(0, 0), (r1 * .32, 0.005), (r1 * .38, -0.02), (r1 * .85, 0.03), (r1, 0.03), (r1 * 1.08, 0.012), (r1 * 1.08, 0)], (0, -0.283, z), m["steeld"], 26, (PI / 2, 0, 0)))
        k.append(ball((r1 * .6, 0.05, r1 * .6), (0, -0.288, z), m["steel"], sub=2))
    k.append(box((0.10, 0.02, 0.16), (0.29, -0.285, 0.88), m["steel"], 0.006))
    k.append(box((0.012, 0.024, 0.05), (0.29, -0.29, 0.90), m["black"], 0))
    for s in (-1, 1):
        for i in range(8):
            k.append(ball(0.026, (s * 0.355, -0.19, 1.11 + i * 0.06), m["yellow"], sub=1))
        for sy in (-1, 1):
            k.append(cyl(0.035, 0.05, (s * 0.28, sy * 0.18, 0.03), m["black"], 12, (0, PI / 2, 0)))
    k.append(box((0.20, 0.004, 0.13), (-0.24, -0.284, 0.12), m["yellow"], 0, (0, 0.1, 0)))
    k.append(text("УЛИКА №1", 0.036, (-0.24, -0.289, 0.12), m["ink"], (PI / 2, 0.1, 0), bold=0.012))
    out.append(join(k, "karaoke"))
    mic = join([lathe([(0, 0), (.014, 0), (.02, .14), (.026, .15), (.03, .175), (.02, .20), (0, .205)], (0, 0, 0), m["steeld"], 14)], "mic")
    out.append(mic)
    # колонка и телефон в руках
    out.append(join([box((0.24, 0.10, 0.13), (0, 0, 0.065), flat("spk", "#1f5fa8", 0.4), 0.03)] +
                    [cyl(0.043, 0.012, (s * 0.058, -0.05, 0.065), m["black"], 16, (PI / 2, 0, 0)) for s in (-1, 1)], "speaker"))
    out.append(join([box((0.075, 0.012, 0.15), (0, 0, 0), m["black"], 0.005), box((0.066, 0.002, 0.135), (0, 0.0065, 0), flat("screen", "#cfe9ff", 1), 0)], "mobile"))
    # баллон
    out.append(join([cyl(0.042, 0.22, (0, 0, 0.0), flat("can", "#d8452e", 0.8), 16, bevel=0.008), cyl(0.043, 0.07, (0, 0, -0.02), m["yellow"], 16),
                     cyl(0.016, 0.03, (0, 0, 0.125), m["paper"], 10)], "spray"))
    return out


def motorbike(m):
    """Мелькает в дверях за секунду, поэтому собран крупно."""
    body = flat("mbody", "#a3261c", 0.8)
    p = []
    for y in (-0.62, 0.62):
        p.append(tube([(0, y + 0.29 * math.cos(a), 0.31 + 0.29 * math.sin(a)) for a in [i * PI / 9 for i in range(18)]], 0.045, m["rubber"], cyclic=True, res=4, seg=2))
        p.append(cyl(0.05, 0.12, (0, y, 0.31), m["chrome"], 12, (0, PI / 2, 0)))
        for i in range(6):
            a = i * PI / 3
            p.append(tube([(0, y, 0.31), (0, y + 0.27 * math.cos(a), 0.31 + 0.27 * math.sin(a))], 0.01, m["chrome"], smooth=False, res=2))
    p.append(clay([ball((0.24, 0.55, 0.26), (0, -0.12, 0.80)), ball((0.22, 0.60, 0.16), (0, 0.38, 0.82)), ball((0.20, 0.30, 0.36), (0, -0.1, 0.55))], body, 0.03, 4, 400))
    p.append(tube([(0, -0.62, 0.31), (0, -0.44, 0.95), (0, -0.40, 1.08)], 0.028, m["chrome"]))
    p.append(tube([(-0.32, -0.30, 1.10), (0, -0.42, 1.08), (0.32, -0.30, 1.10)], 0.018, m["black"]))
    p.append(ball((0.17, 0.12, 0.17), (0, -0.55, 0.95), m["paper"], sub=2))
    p.append(tube([(0.14, -0.1, 0.35), (0.17, 0.35, 0.33), (0.18, 0.85, 0.44)], 0.045, m["chrome"]))
    rid = flat("rider", "#2e3a4f")
    p.append(clay([ball((0.36, 0.28, 0.50), (0, 0.14, 1.20)), ball((0.32, 0.36, 0.24), (0, 0.24, 0.96))] +
                  sum([capsule((s * .19, .08, 1.36), (s * .27, -.24, 1.13), .06, .045) + capsule((s * .12, .2, .92), (s * .16, -.14, .74), .09, .07) + capsule((s * .16, -.14, .74), (s * .16, .02, .36), .065, .05) for s in (-1, 1)], []),
                  rid, 0.03, 4, 700))
    p.append(ball((0.30, 0.33, 0.32), (0, 0.06, 1.62), m["yellow"], sub=3))
    p.append(ball((0.25, 0.16, 0.14), (0, -0.06, 1.62), m["black"], sub=2))
    return join(p, "motorbike")


# ---------- сладкое ----------

def food(m):
    out = []
    bag = flat("bag", "#c65a22", 1.0)
    clear = flat("bagclear", "#e6e2d5", 0.9)
    # лимонад в пакете с трубочкой
    out.append(join([clay([ball((.15, .12, .16), (0, 0, .085)), ball((.12, .09, .12), (0, 0, .155))], bag, 0.012, 3, 300),
                     clay([ball((.08, .06, .06), (0, 0, .215)), ball((.04, .04, .06), (0, 0, .25)), ball((.10, .05, .05), (0.01, 0, .285))], clear, 0.010, 2, 200),
                     tube([(0, 0, .15), (.02, 0, .29), (.05, -.01, .40)], 0.009, m["inkred"], res=4)], "food_soda"))
    # манго
    mg = flat("mango", "#f0a81c", 0.6)
    mk = flat("mangoskin", "#cf7a1f", 0.5)
    p = [lathe([(0, 0), (.10, 0), (.16, .022), (.155, .026), (.09, .012), (0, .012)], (0, 0, 0), m["paper"], 24)]
    for i, (x, y, a) in enumerate([(-.055, -.02, .3), (.06, .02, -.5)]):
        p.append(join([ball((.095, .15, .055), (0, 0, .03), mk, sub=3)] +
                      [box((.024, .024, .03), ((c - 1) * .027, (r - 1.5) * .029, .062 - abs(r - 1.5) * .006), mg, .005) for c in range(3) for r in range(4)], "mg", (x, y, .012), (0, 0, a)))
    out.append(join(p, "food_mango"))
    # бананы в карамели на шпажке
    ba = flat("banana", "#d5822a", 1.0)
    bd = flat("caramel", "#8a3f12", 1.0)
    p = [lathe([(0, 0), (.10, 0), (.16, .022), (.155, .026), (.09, .012), (0, .012)], (0, 0, 0), m["green"], 24)]
    for r in range(2):
        for i in range(3):
            p.append(clay(capsule(((i - 1) * .072 - .012, -.045 + r * .085, .042), ((i - 1) * .072 + .012, .015 + r * .085, .042), .026, .024, steps=4), ba if (i + r) % 2 else bd, 0.009, 2, 120))
        p.append(tube([(-.19, -.015 + r * .085, .042), (.13, -.015 + r * .085, .042)], .005, m["wood"], smooth=False, res=2))
    out.append(join(p, "food_banana"))
    # коробка с тортом
    cream = flat("cream", "#f5ead4", 0.3)
    p = [box((.30, .30, .012), (0, 0, .006), m["paper"], .002)]
    for s in (-1, 1):
        p.append(box((.30, .006, .07), (0, s * .147, .04), m["paper"], 0, (s * -.1, 0, 0)))
        p.append(box((.006, .30, .07), (s * .147, 0, .04), m["paper"], 0, (0, s * .1, 0)))
    p.append(cyl(.115, .09, (0, 0, .057), flat("cake", "#a5562c", 0.3), 26, bevel=.01))
    p.append(cyl(.119, .03, (0, 0, .095), cream, 26, bevel=.012))
    for i in range(8):
        a = i * PI / 4
        p.append(ball((.036, .036, .034), (.088 * math.cos(a), .088 * math.sin(a), .118), cream, sub=2))
    p.append(ball(.036, (0, 0, .125), m["red"], sub=2))
    out.append(join(p, "food_cake"))
    # сгущёнка у кружки дежурного
    out.append(join([cyl(.046, .10, (0, 0, .05), m["steel"], 20, bevel=.004), cyl(.0465, .06, (0, 0, .05), m["paper2"], 20), box((.05, .004, .03), (0, -.046, .05), m["inkblue"], 0),
                     cyl(.038, .004, (0, 0, .101), cream, 18), clay([ball((.03, .03, .05), (.044, .01, .085)), ball((.02, .02, .05), (.047, .01, .05))], cream, .006, 2, 80)], "food_milk"))
    # поднос на всю семью
    lf = flat("bleaf", "#3f7a35", 0.6)
    p = [lathe([(0, 0), (.27, 0), (.31, .05), (.30, .055), (.262, .014), (0, .014)], (0, 0, 0), m["cork"], 30), cyl(.262, .006, (0, 0, .018), lf, 28)]
    cs = [flat("sw1", "#8c4fa0", .5), flat("sw2", "#f3e6c8", .3), flat("sw3", "#e0982a", .7), flat("sw4", "#c9583a", .5)]
    for i in range(16):
        a = i * PI / 8
        p.append(box((.075, .055, .045), (.20 * math.cos(a), .20 * math.sin(a), .045), cs[i % 4], .014, (0, 0, a)))
    for i in range(8):
        a = i * PI / 4 + .2
        p.append(box((.065, .05, .045), (.10 * math.cos(a), .10 * math.sin(a), .045), cs[(i + 1) % 4], .014, (0, 0, a)))
    p.append(ball((.09, .09, .07), (0, 0, .05), cs[2], sub=2))
    out.append(join(p, "food_tray"))
    return out


def build(m):
    import room
    out = []
    out += [aunt(), player(), driver(), grandpa()]
    o, cap = officer()
    out += [o, cap]
    out += bee()
    out += [gecko(), rooster(), motorbike(m), room.flower(m)]
    out += gadgets(m)
    out += food(m)
    return out

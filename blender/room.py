"""Приёмная участка: всё, что стоит на месте и получает запечённый свет."""
import math
import random

import bpy

from lib import (ball, box, cyl, dup, extrude, flat, join, lathe, sheet, text, tube, worn)

PI = math.pi
W, D, H = 5.2, 7.0, 4.3            # полуширина, глубина, высота
DOOR = (-4.7, -3.55, 2.15)
WIN = (1.6, 2.95, 1.35, 2.62)
BOARD = dict(x=0.0, z=3.1, w=4.8, h=0.72, y=-0.17)
COMB_Y = -0.2


def mats():
    m = {}
    m["wall"] = worn("wall", "#d9dacb", "#a9a58c", "#e9e8dc", scale=0.8, amount=0.55, drip=0.35,
                     band=(1.18, "#7f949b", "#5b2320"))
    m["trim"] = worn("trim", "#7d231c", "#3d1512", "#a8443a", scale=3, amount=0.5, gloss=0.4)
    m["wood"] = worn("wood", "#6b4227", "#3a2113", "#94633c", scale=1.6, amount=0.7, stretch=(1, 1, 9), gloss=0.35)
    m["woodx"] = worn("woodx", "#7a4c2c", "#40240f", "#a87445", scale=1.4, amount=0.7, stretch=(0.7, 9, 9), gloss=0.5)
    m["steel"] = worn("steel", "#9aa2a4", "#6b6f6c", "#c3c8c6", scale=3, amount=0.4, gloss=0.8)
    m["steeld"] = worn("steeld", "#4d5558", "#2c3032", "#6d777a", scale=3, amount=0.4, gloss=0.5)
    m["cab"] = worn("cab", "#7c8c80", "#4c574c", "#a3b0a2", scale=2.2, amount=0.55, gloss=0.35)
    m["plastic"] = worn("plastic", "#dfe0d8", "#b1ab95", scale=2, amount=0.5, gloss=0.45)
    m["green"] = worn("green", "#4f8a6b", "#2f5a45", "#77a98c", scale=2, amount=0.4, gloss=0.4)
    m["black"] = flat("black", "#17171a", 0.4)
    m["rubber"] = flat("rubber", "#2a2a2c", 0.15)
    m["paper"] = worn("paper", "#ece6d3", "#cbbd97", scale=5, amount=0.35)
    m["paper2"] = flat("paper2", "#d9e2e4")
    m["yellow"] = flat("yellow", "#d9ab2b", 0.2)
    m["ink"] = flat("ink", "#23242b")
    m["inkred"] = flat("inkred", "#a62a20")
    m["inkblue"] = flat("inkblue", "#2b4b86")
    m["red"] = worn("red", "#b3261c", "#6b140e", scale=4, amount=0.4, gloss=0.6)
    m["cork"] = worn("cork", "#a47746", "#744f2a", "#c79b66", scale=9, amount=0.8)
    m["card"] = worn("card", "#b08a5a", "#83623a", "#cda876", scale=3, amount=0.5)
    m["glass"] = flat("glass", "#9db9bd", 1.0)
    m["water"] = flat("water", "#5b9fc4", 1.0)
    m["leaf"] = worn("leaf", "#3f6b33", "#24431f", "#6b9450", scale=6, amount=0.6, gloss=0.35)
    m["leaf2"] = flat("leaf2", "#557f3a", 0.35)
    m["bark"] = flat("bark", "#5a4632")
    m["soil"] = flat("soil", "#33241a")
    m["clay"] = worn("clay", "#a9573a", "#743520", "#c98463", scale=4, amount=0.6)
    m["wax"] = worn("wax", "#c98a2c", "#8d5514", "#e2b056", scale=6, amount=0.6, gloss=0.5)
    m["waxd"] = worn("waxd", "#7d4a14", "#4f2c0b", "#a3681f", scale=6, amount=0.6, gloss=0.3)
    m["asphalt"] = worn("asphalt", "#3c3c3e", "#222224", "#56565a", scale=5, amount=0.7)
    m["block"] = worn("block", "#8b8a83", "#55554e", "#a5a49b", scale=2, amount=0.7, drip=0.6)
    m["chrome"] = worn("chrome", "#85888a", "#5b4a3b", "#dcd9d2", scale=5, amount=0.6, gloss=1.0)
    m["burnt"] = worn("burnt", "#8a6a3c", "#3b4766", "#b48b4f", scale=7, amount=0.9, gloss=1.0)
    m["cloth"] = worn("cloth", "#b9a98a", "#8d7c5d", scale=4, amount=0.4)
    m["tube"] = flat("tube", "#f1fff0", 0.6)
    return m


# ---------- мебель (в локальных координатах, лицом к камере, то есть к -y) ----------

def gang(m, n=3, pitch=0.62):
    """Секция стальных кресел, как в любой приёмной."""
    parts = []
    w = n * pitch
    parts.append(box((w, 0.06, 0.05), (0, 0.02, 0.36), m["steeld"]))
    for sx in (-w / 2 + 0.2, w / 2 - 0.2):
        parts.append(box((0.05, 0.05, 0.34), (sx, 0.02, 0.18), m["steeld"]))
        parts.append(box((0.055, 0.56, 0.035), (sx, 0.0, 0.02), m["steeld"], 0.012))
    prof = [(-0.27, 0.40), (-0.255, 0.435), (-0.10, 0.425), (0.10, 0.415), (0.19, 0.45),
            (0.235, 0.55), (0.29, 0.80), (0.315, 0.90)]
    out = prof + [(y + 0.018, z - 0.012) for y, z in reversed(prof)]
    for i in range(n):
        cx = (i - (n - 1) / 2) * pitch
        s = extrude(out, pitch * 0.9, (cx - pitch * 0.45, 0, 0), m["steel"], (PI / 2, 0, PI / 2), bevel=0.004)
        parts.append(s)
        # перфорация
        for r in range(4):
            for c in range(7):
                parts.append(cyl(0.011, 0.004, (cx + (c - 3) * 0.058, 0.247 + r * 0.0145, 0.585 + r * 0.06),
                                 m["black"], 6, (PI / 2 - 0.2, 0, 0)))
    for i in range(n + 1):
        cx = (i - n / 2) * pitch
        parts.append(tube([(cx, 0.17, 0.40), (cx, 0.16, 0.62), (cx, -0.17, 0.62), (cx, -0.19, 0.40)],
                          0.014, m["steeld"], smooth=False))
        parts.append(box((0.05, 0.30, 0.025), (cx, -0.01, 0.635), m["black"], 0.01))
    return join(parts, "gang")


def monobloc(m, mat):
    """Литой пластиковый стул."""
    p = []
    p.append(box((0.46, 0.44, 0.03), (0, 0, 0.44), mat, 0.014))
    p.append(box((0.48, 0.05, 0.05), (0, -0.215, 0.425), mat, 0.02))
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box((0.055, 0.05, 0.46), (sx * 0.225, sy * 0.21, 0.22), mat, 0.012,
                         (sy * 0.09, -sx * 0.07, 0)))
        p.append(box((0.045, 0.40, 0.028), (sx * 0.265, 0.0, 0.665), mat, 0.012))
        p.append(box((0.045, 0.035, 0.25), (sx * 0.262, -0.18, 0.55), mat, 0.012, (0.06, 0, 0)))
        p.append(box((0.045, 0.04, 0.46), (sx * 0.225, 0.245, 0.66), mat, 0.014, (-0.2, 0, 0)))
    for i in range(5):
        p.append(box((0.045, 0.018, 0.36), ((i - 2) * 0.078, 0.255, 0.68), mat, 0.007, (-0.2, 0, 0)))
    p.append(tube([(-0.235, 0.287, 0.86), (-0.12, 0.30, 0.905), (0.12, 0.30, 0.905), (0.235, 0.287, 0.86)],
                  0.024, mat))
    return join(p, "monobloc")


def desk(m):
    p = [box((2.2, 0.86, 0.045), (0, 0, 0.755), m["woodx"], 0.012)]
    p.append(box((2.1, 0.03, 0.5), (0, -0.36, 0.48), m["wood"], 0.006))
    for sx in (-1, 1):
        p.append(box((0.46, 0.74, 0.62), (sx * 0.83, 0.02, 0.42), m["cab"], 0.012))
        p.append(box((0.42, 0.7, 0.1), (sx * 0.83, 0.02, 0.06), m["black"], 0.006))
        for k in range(3):
            p.append(box((0.40, 0.02, 0.17), (sx * 0.83, 0.395, 0.22 + k * 0.2), m["cab"], 0.006))
            p.append(box((0.12, 0.025, 0.02), (sx * 0.83, 0.41, 0.26 + k * 0.2), m["steel"], 0.006))
    # стекло на столешнице, под ним бумаги
    rnd = random.Random(4)
    for i in range(9):
        p.append(box((0.21, 0.29, 0.002), (-0.85 + i * 0.21, rnd.uniform(-0.1, 0.1), 0.7805 + i * 0.0004),
                     m["paper"] if i % 3 else m["paper2"], 0, (0, 0, rnd.uniform(-0.5, 0.5))))
    p.append(box((1.95, 0.72, 0.006), (0, 0, 0.779), m["glass"], 0.002))
    # табличка на передней панели
    p.append(box((1.15, 0.02, 0.24), (0, -0.385, 0.55), m["inkblue"], 0.006))
    p.append(text("ДЕЖУРНЫЙ", 0.165, (0, -0.397, 0.55), m["paper"], bold=0.012))
    return join(p, "desk")


def desk_stuff(m):
    """Мелочи на столе; координаты как у стола."""
    z = 0.783
    p = []
    # журнал происшествий
    p.append(box((0.40, 0.28, 0.025), (0.12, -0.12, z + 0.013), m["inkblue"], 0.004, (0, 0, 0.12)))
    p.append(box((0.37, 0.26, 0.02), (0.12, -0.12, z + 0.03), m["paper"], 0.003, (0, 0, 0.12)))
    for i in range(8):
        for s in (-1, 1):
            p.append(box((0.13, 0.004, 0.001), (0.12 + s * 0.09, -0.12 + (i - 3.5) * 0.027 + s * 0.011, z + 0.041),
                         m["ink"], 0, (0, 0, 0.12)))
    p.append(cyl(0.006, 0.15, (0.32, -0.06, z + 0.045), m["inkred"], 8, (PI / 2, 0, 0.7)))
    # стаканчик с ручками
    p.append(cyl(0.038, 0.1, (0.52, 0.12, z + 0.05), m["green"], 14, bevel=0.004))
    for i, c in enumerate(("ink", "inkred", "inkblue")):
        p.append(cyl(0.006, 0.16, (0.505 + i * 0.016, 0.12 + (i % 2) * 0.02, z + 0.13), m[c], 6, (0.15 - i * 0.12, 0.1 * i, 0)))
    # лоток с бумагами
    for k in range(2):
        p.append(box((0.26, 0.34, 0.012), (0.93, -0.14, z + 0.02 + k * 0.09), m["black"], 0.004))
        p.append(box((0.22, 0.30, 0.035), (0.93, -0.14, z + 0.045 + k * 0.09), m["paper"], 0.002, (0, 0, 0.05 * (1 - 2 * k))))
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box((0.012, 0.012, 0.19), (0.93 + sx * 0.125, -0.14 + sy * 0.165, z + 0.095), m["black"], 0))
    # печать и подушка
    p.append(lathe([(0, 0), (0.028, 0), (0.028, 0.015), (0.01, 0.03), (0.012, 0.055), (0.02, 0.07), (0.012, 0.088), (0, 0.09)],
                   (-0.12, -0.26, z), m["wood"], 14))
    p.append(box((0.1, 0.07, 0.018), (-0.27, -0.27, z + 0.009), m["black"], 0.004))
    # кружка
    p.append(lathe([(0, 0), (0.042, 0), (0.045, 0.09), (0.039, 0.09), (0.036, 0.012), (0, 0.012)],
                   (0.62, -0.23, z), m["plastic"], 18))
    p.append(tube([(0.662, -0.23, z + 0.07), (0.70, -0.23, z + 0.066), (0.70, -0.23, z + 0.026), (0.66, -0.23, z + 0.022)],
                  0.007, m["plastic"], res=3))
    return join(p, "desk_stuff")


def cabinet(m, seed):
    rnd = random.Random(seed)
    p = [box((0.48, 0.56, 1.32), (0, 0, 0.68), m["cab"], 0.01)]
    for k in range(4):
        z = 0.2 + k * 0.32
        out = 0.06 if (seed == 2 and k == 2) else 0
        p.append(box((0.43, 0.03, 0.29), (0, -0.285 - out, z), m["cab"], 0.008))
        p.append(box((0.13, 0.03, 0.022), (0, -0.31 - out, z + 0.03), m["steel"], 0.006))
        p.append(box((0.11, 0.004, 0.05), (rnd.uniform(-.005, .005), -0.302 - out, z + 0.09), m["paper"], 0, (0, rnd.uniform(-.06, .06), 0)))
    return join(p, "cabinet")


def paperbox(m, w, d, h, label, seed):
    rnd = random.Random(seed)
    p = [box((w, d, h), (0, 0, h / 2), m["card"], 0.008)]
    p.append(box((w + 0.012, d + 0.012, 0.05), (0, 0, h - 0.02), m["card"], 0.006))
    p.append(box((w * 0.5, 0.004, h * 0.34), (0, -d / 2 - 0.003, h * 0.45), m["paper"], 0, (0, rnd.uniform(-.04, .04), 0)))
    p.append(text(label, h * 0.2, (0, -d / 2 - 0.008, h * 0.45), m["ink"]))
    return join(p, "paperbox")


def dispenser(m):
    p = [box((0.31, 0.31, 0.92), (0, 0, 0.47), m["plastic"], 0.03)]
    p.append(box((0.23, 0.03, 0.24), (0, -0.148, 0.72), m["steeld"], 0.012))
    for sx, c in ((-1, "inkblue"), (1, "inkred")):
        p.append(cyl(0.014, 0.05, (sx * 0.05, -0.18, 0.77), m[c], 10, (PI / 2, 0, 0)))
        p.append(box((0.03, 0.02, 0.05), (sx * 0.05, -0.195, 0.755), m["plastic"], 0.006))
    p.append(box((0.21, 0.09, 0.02), (0, -0.18, 0.60), m["steeld"], 0.006))
    p.append(lathe([(0, 0.93), (0.05, 0.93), (0.055, 0.98), (0.135, 1.05), (0.14, 1.12), (0.133, 1.135), (0.14, 1.15),
                    (0.14, 1.24), (0.133, 1.255), (0.14, 1.27), (0.14, 1.36), (0.12, 1.40), (0, 1.405)],
                   (0, 0, 0), m["water"], 24))
    return join(p, "dispenser")


def extinguisher(m):
    p = [lathe([(0, 0), (0.075, 0), (0.08, 0.02), (0.08, 0.36), (0.055, 0.42), (0.025, 0.44), (0.025, 0.47), (0, 0.47)],
               (0, -0.1, 0), m["red"], 18)]
    p.append(box((0.03, 0.12, 0.018), (0, -0.13, 0.50), m["black"], 0.006, (0.2, 0, 0)))
    p.append(tube([(0.02, -0.1, 0.46), (0.10, -0.1, 0.45), (0.115, -0.1, 0.30), (0.10, -0.1, 0.14)], 0.011, m["black"]))
    p.append(box((0.11, 0.004, 0.13), (0, -0.182, 0.24), m["paper"], 0))
    p.append(box((0.14, 0.02, 0.03), (0, -0.01, 0.3), m["steeld"], 0.004))
    return join(p, "extinguisher")


def noticeboard(m):
    p = [box((1.12, 0.03, 0.80), (0, 0, 0), m["wood"], 0.01), box((1.04, 0.036, 0.72), (0, -0.002, 0), m["cork"], 0)]
    rnd = random.Random(11)
    y = -0.024
    p.append(box((0.62, 0.004, 0.12), (-0.02, y, 0.27), m["red"], 0))
    p.append(text("РАЗЫСКИВАЕТСЯ", 0.062, (-0.02, y - 0.004, 0.268), m["paper"], bold=0.01))
    # портреты: схематичные головы, у одной вместо лица петух
    for i in range(3):
        x = -0.36 + i * 0.27
        r = rnd.uniform(-0.06, 0.06)
        p.append(box((0.22, 0.004, 0.30), (x, y - i * 0.001, 0.02), m["paper"], 0, (0, r, 0)))
        if i < 2:
            p.append(cyl(0.05, 0.003, (x, y - 0.004, 0.06), m["ink"], 18, (PI / 2, 0, 0)))
            p.append(extrude([(-.085, 0), (.085, 0), (.065, .055), (.02, .075), (-.02, .075), (-.065, .055)], 0.003,
                             (x, y - 0.003, -0.055), m["ink"], (PI / 2, 0, 0)))
        else:
            p.append(extrude([(-.07, -.02), (-.04, -.06), (.03, -.06), (.06, -.01), (.055, .05), (.085, .06), (.055, .075),
                              (.05, .10), (.035, .085), (.02, .10), (.012, .07), (.01, .02), (-.03, .015), (-.07, .06), (-.09, .02)],
                             0.003, (x, y - 0.003, 0.03), m["inkred"], (PI / 2, 0, 0)))
        p.append(box((0.14, 0.003, 0.014), (x, y - 0.004, -0.085), m["ink"], 0, (0, r, 0)))
        p.append(box((0.10, 0.003, 0.008), (x, y - 0.004, -0.11), m["ink"], 0, (0, r, 0)))
        p.append(ball(0.018, (x, y - 0.01, 0.155), m["inkblue"] if i % 2 else m["yellow"], sub=1))
    p.append(box((0.26, 0.004, 0.17), (0.35, y, 0.19), m["yellow"], 0, (0, 0.07, 0)))
    p.append(text("НЕ ШУМЕТЬ\nПОСЛЕ 22:00", 0.036, (0.35, y - 0.004, 0.19), m["ink"], (PI / 2, 0.07, 0), bold=0.012))
    for i in range(5):
        p.append(sheet(0.17, 0.2, (-0.42 + i * 0.2, y - 0.003 * (i % 2 + 1), -0.24 + rnd.uniform(-.02, .02)),
                       m["paper2"] if i % 2 else m["paper"], (PI / 2, rnd.uniform(-.12, .12), 0), 0.03, 3, 4, i))
        for k in range(4):
            p.append(box((0.11, 0.002, 0.006), (-0.42 + i * 0.2, y - 0.034, -0.20 - k * 0.022), m["ink"], 0))
    return join(p, "noticeboard")


def calendar(m):
    """Отрывной календарь от магазина стройматериалов: число видно с улицы."""
    p = [box((0.50, 0.012, 0.76), (0, 0, 0), m["paper"], 0.002)]
    p.append(box((0.50, 0.016, 0.19), (0, -0.001, 0.285), m["green"], 0))
    p.append(text("ЦЕМЕНТ\nГВОЗДИ · КРАСКА", 0.05, (0, -0.012, 0.285), m["paper"], bold=0.012))
    p.append(text("17", 0.44, (0, -0.010, 0.02), m["inkred"], bold=0.02, squeeze=0.86))
    p.append(text("ДЕКАБРЬ", 0.062, (0, -0.010, -0.195), m["ink"], bold=0.012))
    for r in range(4):
        for c in range(7):
            p.append(box((0.028, 0.002, 0.012), (-0.18 + c * 0.06, -0.008, -0.25 - r * 0.032),
                         m["inkred"] if c == 6 else m["ink"], 0))
    p.append(box((0.52, 0.022, 0.03), (0, -0.002, 0.385), m["steeld"], 0.004))
    return join(p, "calendar")


def plant(m):
    """Гибискус в крашеном ведре."""
    rnd = random.Random(7)
    p = [lathe([(0, 0), (0.17, 0), (0.215, 0.33), (0.235, 0.335), (0.235, 0.36), (0.205, 0.36), (0.20, 0.32), (0, 0.32)],
               (0, 0, 0), m["clay"], 22)]
    p.append(cyl(0.2, 0.01, (0, 0, 0.325), m["soil"], 20))
    for s in range(6):
        a = s * 1.05 + rnd.uniform(-.2, .2)
        top = (math.cos(a) * 0.30, math.sin(a) * 0.22 - 0.04, rnd.uniform(0.82, 1.22))
        mid = (math.cos(a) * 0.10, math.sin(a) * 0.08, 0.66)
        p.append(tube([(0.03 * math.cos(a), 0.03 * math.sin(a), 0.32), mid, top], 0.011, m["bark"], res=3))
        for k in range(17):
            t = rnd.uniform(0.25, 1.05)
            c = [mid[i] + (top[i] - mid[i]) * t + rnd.uniform(-.10, .10) for i in range(3)]
            ln = rnd.uniform(0.13, 0.21)
            lf = extrude([(0, 0), (.24 * ln, .22 * ln), (.31 * ln, .5 * ln), (.17 * ln, .82 * ln), (0, ln),
                          (-.17 * ln, .82 * ln), (-.31 * ln, .5 * ln), (-.24 * ln, .22 * ln)], 0.004, c,
                         m["leaf"] if k % 3 else m["leaf2"],
                         (rnd.uniform(-1.0, 0.7), rnd.uniform(-.6, .6), math.atan2(c[1], c[0]) - PI / 2 + rnd.uniform(-.8, .8)))
            p.append(lf)
    return join(p, "plant")


def flower(m):
    """Цветок гибискуса: источник нектара, отдельная модель."""
    pet = flat("petal", "#e2558a", 0.2)
    pet2 = flat("petal2", "#f0a3bd", 0.2)
    p = []
    for i in range(5):
        a = i * 2 * PI / 5
        p.append(extrude([(0, 0.008), (.035, .035), (.05, .075), (.032, .11), (0, .118), (-.036, .105), (-.048, .07), (-.03, .03)],
                         0.006, (0, 0, 0), pet if i % 2 else pet2, (0.42, 0, a), bevel=0.002))
    p.append(tube([(0, 0, 0), (0.004, 0, 0.05), (0, -0.01, 0.10)], 0.007, m["yellow"], res=3))
    p.append(ball(0.024, (0, -0.012, 0.105), m["yellow"], sub=2))
    return join(p, "flower")


def comb_cells(n=90, pitch=0.134):
    """Центры ячеек (x, z). Соты растут сверху вниз, поэтому порядок тоже сверху."""
    cells = []
    top = 2.64
    for r in range(14):
        z = top - r * pitch * math.sqrt(3) / 2
        half = 1.16 * math.sqrt(max(0, 1 - (r / 9.2) ** 2)) * (1 - 0.012 * r)
        k = int(half / pitch)
        for c in range(-k - 1, k + 2):
            x = c * pitch + (pitch / 2 if r % 2 else 0)
            if abs(x) <= half:
                cells.append((x, z, r))
    cells.sort(key=lambda c: round(c[2] * 1.0 + abs(c[0]) * 3.0, 4))
    cells = cells[:n]
    return [(round(x, 4), round(z, 4)) for x, z, _ in cells]


def comb(m, cells, pitch=0.134):
    """Открытые соты, как у больших азиатских пчёл: одна пластина под карнизом."""
    rnd = random.Random(3)
    p = []
    R = pitch / math.sqrt(3)
    for x, z in cells:
        p.append(cyl(R * 1.12, 0.05, (x, COMB_Y + 0.04, z), m["waxd"], 6, (PI / 2, 0, 0)))
        o = []
        for i in range(6):
            a = PI / 6 + i * PI / 3
            o.append((math.cos(a), math.sin(a)))
        for i in range(6):
            a, b = o[i], o[(i + 1) % 6]
            mx, mz = (a[0] + b[0]) / 2 * R, (a[1] + b[1]) / 2 * R
            ang = math.atan2(b[1] - a[1], b[0] - a[0])
            dep = 0.09 + rnd.uniform(-.008, .008)
            p.append(box((R * 1.04, dep, 0.013), (x + mx, COMB_Y - dep / 2 + 0.03, z + mz), m["wax"], 0, (0, -ang, 0)))
    for i in range(24):   # крепление к табло
        x = (i / 23 - .5) * 2.2
        p.append(ball((0.12, 0.13, rnd.uniform(0.07, 0.13)), (x, COMB_Y + 0.02, 2.735), m["wax"], sub=2))
    return join(p, "comb")


def tv_body(m):
    p = [box((0.78, 0.44, 0.62), (0, 0.08, 0), m["black"], 0.03)]
    p.append(box((0.6, 0.3, 0.46), (0, 0.36, 0.0), m["black"], 0.08))
    p.append(box((0.70, 0.02, 0.51), (0, -0.142, 0.025), m["rubber"], 0.008))
    p.append(box((0.10, 0.012, 0.02), (0.25, -0.15, -0.272), m["steel"], 0.004))
    p.append(box((0.9, 0.55, 0.03), (0, 0.12, -0.33), m["steeld"], 0.006))
    for sx in (-1, 1):
        p.append(tube([(sx * 0.35, -0.1, -0.34), (sx * 0.35, 0.40, -0.72)], 0.014, m["steeld"], smooth=False))
        p.append(tube([(sx * 0.05, 0.15, 0.30), (sx * 0.30, 0.22, 0.78)], 0.005, m["steel"], smooth=False))
    return join(p, "tv")


def mufflers(m):
    """Изъятые прямоточные глушители с бирками."""
    rnd = random.Random(2)
    p = []
    spots = [((0, 0, 0.06), 0.15), ((0.05, 0.16, 0.06), -0.06), ((-0.05, -0.16, 0.06), 0.02), ((0.02, 0.08, 0.165), 0.3), ((0.0, -0.08, 0.165), -0.22)]
    for i, (c, a) in enumerate(spots):
        q = [cyl(.066, .40, (-.10, 0, 0), m["chrome"], 20, (0, PI / 2, 0), bevel=.006)]
        for e in (-.30, .10):
            q.append(cyl(.070, .035, (e, 0, 0), m["black"], 20, (0, PI / 2, 0), bevel=.004))
        q.append(cyl(.034, .10, (-.35, 0, 0), m["black"], 14, (0, PI / 2, 0)))
        q.append(tube([(.10, 0, 0), (.30, 0, 0), (.44, .03, .02), (.50, .14, .05), (.50, .24, .06)], 0.020, m["burnt"], res=4))
        q.append(box((0.10, 0.003, 0.06), (-.10, -0.070, rnd.uniform(-.02, .01)), m["yellow"], 0, (0.1, 0.2, 0)))
        p.append(join(q, "muf", c, (0, 0, a)))
    p.append(text("УЛИКА", 0.05, (-0.1, -0.235, 0.075), m["ink"], (PI / 2, 0, 0)))
    return join(p, "mufflers")


def crate(m):
    """Ящик, в котором ждёт суда украденный петух."""
    p = []
    w, d, h = 0.62, 0.5, 0.5
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box((0.045, 0.045, h), (sx * (w / 2 - .02), sy * (d / 2 - .02), h / 2), m["woodx"], 0.004))
    for k in range(3):
        z = 0.06 + k * 0.19
        for sy in (-1, 1):
            p.append(box((w, 0.016, 0.07), (0, sy * d / 2, z), m["woodx"], 0.004, (0, 0.01 * (k - 1), 0)))
        for sx in (-1, 1):
            p.append(box((0.016, d, 0.07), (sx * w / 2, 0, z), m["woodx"], 0.004))
    p.append(box((w, d, 0.02), (0, 0, 0.02), m["card"], 0))
    p.append(box((0.24, 0.004, 0.13), (0.1, -d / 2 - 0.014, 0.25), m["yellow"], 0, (0, -0.08, 0)))
    p.append(text("УЛИКА №4", 0.045, (0.1, -d / 2 - 0.02, 0.25), m["ink"], (PI / 2, -0.08, 0), bold=0.012))
    return join(p, "crate")


def side_table(m):
    p = [box((0.5, 0.5, 0.035), (0, 0, 0.47), m["wood"], 0.01)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box((0.04, 0.04, 0.46), (sx * 0.2, sy * 0.2, 0.23), m["wood"], 0.006))
    p.append(box((0.42, 0.42, 0.02), (0, 0, 0.18), m["wood"], 0.006))
    rnd = random.Random(8)
    for i in range(5):
        p.append(box((0.21, 0.28, 0.008), (rnd.uniform(-.03, .03) - .06, rnd.uniform(-.03, .03), 0.495 + i * 0.009),
                     m[("inkblue", "paper", "inkred", "green", "paper2")[i]], 0.002, (0, 0, rnd.uniform(-.5, .5))))
    return join(p, "side_table")


def mop(m):
    p = [lathe([(0, 0), (.13, 0), (.165, .27), (.175, .275), (.175, .29), (.155, .29), (.15, .26), (0, .1)], (0, 0, 0), m["inkblue"], 20)]
    p.append(tube([(0.0, 0.0, 0.1), (0.16, 0.26, 1.35)], 0.014, m["wood"], smooth=False))
    rnd = random.Random(1)
    for i in range(12):
        a = rnd.uniform(0, 6.28)
        p.append(tube([(0.02, 0.03, 0.30), (.05 * math.cos(a), .05 * math.sin(a), 0.24), (.10 * math.cos(a), .10 * math.sin(a), 0.12)], 0.012, m["cloth"], res=3))
    return join(p, "mop")


def bin_(m):
    p = [lathe([(0, 0), (.11, 0), (.145, .33), (.155, .335), (.155, .35), (.138, .35), (.105, .02), (0, .02)], (0, 0, 0), m["green"], 20)]
    rnd = random.Random(5)
    for i in range(5):
        p.append(ball((.09, .08, .07), (rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), .30 + rnd.uniform(-.02, .04)), m["paper"], sub=1))
    return join(p, "bin")


def lamp(m):
    return join([box((1.25, 0.09, 0.07), (0, -0.045, 0), m["plastic"], 0.012),
                 box((0.05, 0.10, 0.09), (-0.61, -0.075, -0.02), m["plastic"], 0.01),
                 box((0.05, 0.10, 0.09), (0.61, -0.075, -0.02), m["plastic"], 0.01)], "lamp")


# ---------- стены ----------

def shell(m):
    p = []
    T = 0.22
    x0, x1, dh = DOOR
    a0, a1, b0, b1 = WIN

    def wall(xa, xb, za, zb):
        p.append(box((xb - xa, T, zb - za), ((xa + xb) / 2, T / 2, (za + zb) / 2), m["wall"], 0))

    wall(-W - T, x0, 0, H)
    wall(x0, x1, dh, H)
    wall(x1, a0, 0, H)
    wall(a0, a1, 0, b0)
    wall(a0, a1, b1, H)
    wall(a1, W + T, 0, H)
    for s in (-1, 1):
        p.append(box((T, D, H), (s * (W + T / 2), -D / 2, H / 2), m["wall"], 0))
        p.append(box((0.025, D, 0.12), (s * (W - 0.012), -D / 2, 0.06), m["trim"], 0.006))
    p.append(box((x0 + W, 0.025, 0.12), ((x0 - W) / 2, -0.012, 0.06), m["trim"], 0.006))
    p.append(box((W - x1, 0.025, 0.12), ((x1 + W) / 2, -0.012, 0.06), m["trim"], 0.006))
    # дверная коробка
    for x in (x0, x1):
        p.append(box((0.09, 0.30, dh + 0.06), (x, 0.09, dh / 2), m["wood"], 0.01))
    p.append(box((x1 - x0 + 0.18, 0.30, 0.09), ((x0 + x1) / 2, 0.09, dh + 0.03), m["wood"], 0.01))
    p.append(box((x1 - x0, 0.28, 0.02), ((x0 + x1) / 2, 0.10, 0.008), m["steeld"], 0.004))
    # табличка над дверью
    p.append(box((1.3, 0.03, 0.26), ((x0 + x1) / 2, -0.015, dh + 0.27), m["inkblue"], 0.008))
    p.append(text("УЧАСТОК №3", 0.15, ((x0 + x1) / 2, -0.034, dh + 0.27), m["paper"], bold=0.012))
    # окно с жалюзи и решёткой
    cx, cz = (a0 + a1) / 2, (b0 + b1) / 2
    for x in (a0, cx, a1):
        p.append(box((0.055, 0.26, b1 - b0 + 0.05), (x, 0.10, cz), m["wood"], 0.008))
    for z in (b0, b1):
        p.append(box((a1 - a0 + 0.11, 0.28, 0.055), (cx, 0.09, z), m["wood"], 0.008))
    for k in range(10):
        z = b0 + 0.09 + k * 0.121
        for x in ((a0 + cx) / 2, (a1 + cx) / 2):
            p.append(box(((a1 - a0) / 2 - 0.07, 0.12, 0.008), (x, 0.10, z), m["glass"], 0, (0.75, 0, 0)))
    for k in range(7):
        x = a0 + 0.05 + k * (a1 - a0 - 0.1) / 6
        p.append(box((0.014, 0.014, b1 - b0), (x, 0.20, cz), m["steeld"], 0))
    for k in range(3):
        p.append(tube([(cx + 0.19 * math.cos(t * PI / 8), 0.20, b0 + 0.26 + k * 0.37 + 0.15 * math.sin(t * PI / 8)) for t in range(16)],
                      0.008, m["steeld"], cyclic=True, res=3, seg=2))
    # проводка и щиток
    p.append(tube([(-3.33, -0.012, 4.2), (-3.33, -0.012, 1.45)], 0.013, m["plastic"], smooth=False, res=3))
    p.append(box((0.09, 0.03, 0.13), (-3.33, -0.015, 1.38), m["plastic"], 0.008))
    p.append(box((0.03, 0.02, 0.05), (-3.33, -0.035, 1.38), m["black"], 0.004, (0.25, 0, 0)))
    p.append(tube([(-3.33, -0.012, 3.65), (3.3, -0.012, 3.65), (3.3, -0.012, 3.22)], 0.013, m["plastic"], smooth=False, res=3))
    # улица за дверью
    p.append(box((5, 3.2, 0.1), (-4.2, 1.85, -0.09), m["asphalt"], 0))
    p.append(box((1.5, 0.5, 0.09), ((x0 + x1) / 2, 0.47, -0.045), m["block"], 0.01))
    p.append(box((5, 0.2, 2.1), (-4.2, 3.2, 1.0), m["block"], 0))
    for r in range(5):
        p.append(box((5, 0.012, 0.014), (-4.2, 3.095, 0.35 + r * 0.38), m["asphalt"], 0))
    p.append(cyl(0.09, 5, (-3.72, 2.6, 2.4), m["block"], 12))
    p.append(box((0.5, 0.01, 0.34), (-4.35, 3.09, 1.35), m["yellow"], 0))
    p.append(text("ШИНОМОНТАЖ", 0.075, (-4.35, 3.08, 1.38), m["ink"], bold=0.012))
    return join(p, "shell")


def build():
    m = mats()
    cells = comb_cells()
    P = []

    def put(o, loc, rot=0.0):
        o.location = loc
        o.rotation_euler = (0, 0, rot)
        P.append(o)

    # табло и соты
    b = BOARD
    P.append(box((b["w"] + 0.12, 0.14, b["h"] + 0.12), (b["x"], -0.085, b["z"]), m["black"], 0.02))
    P.append(comb(m, cells))
    # скамьи и стулья
    g = gang(m)
    put(g, (0, -0.62, 0))
    put(dup(g, (0, 0, 0)), (-4.42, -2.55, 0), PI / 2)
    mono = monobloc(m, m["plastic"])
    put(mono, (-2.05, -4.05, 0), 0.75)
    put(dup(mono, (0, 0, 0)), (0.95, -2.75, 0), PI / 2 + 0.12)
    mg = monobloc(m, m["green"])
    for i in range(4):       # стопка у стены
        put(mg if i == 0 else dup(mg, (0, 0, 0)), (4.72, -5.35, i * 0.085), -PI / 2 + 0.05 * i)
    # стол дежурного
    put(desk(m), (3.0, -2.35, 0))
    put(desk_stuff(m), (3.0, -2.35, 0))
    # шкафы с делами
    for i, x in enumerate((3.75, 4.26, 4.77)):
        put(cabinet(m, i), (x, -0.31, 0))
    put(paperbox(m, 0.42, 0.34, 0.27, "ДЕЛА 1–40", 1), (3.78, -0.32, 1.34), 0.08)
    put(paperbox(m, 0.40, 0.34, 0.25, "ШУМ", 2), (4.24, -0.32, 1.34), -0.06)
    put(paperbox(m, 0.36, 0.32, 0.22, "ШУМ-2", 3), (4.25, -0.33, 1.59), 0.1)
    put(dispenser(m), (3.27, -0.24, 0))
    put(bin_(m), (1.42, -0.34, 0))
    put(plant(m), (-2.55, -0.5, 0))
    put(side_table(m), (-4.62, -4.0, 0), 0.06)
    put(mop(m), (-4.93, -0.45, 0), 0.3)
    put(mufflers(m), (4.45, -3.62, 0), 0.25)
    put(crate(m), (2.35, -5.0, 0), -0.22)
    # на стенах
    put(noticeboard(m), (-2.58, -0.02, 1.72))
    put(calendar(m), (1.27, -0.012, 1.63))
    put(extinguisher(m), (-3.30, -0.01, 0.62))
    put(tv_body(m), (4.42, -0.62, 2.42), -0.42)
    for x in (-3.42, 3.42):
        put(lamp(m), (x, 0, 3.28))
    # коврик
    P.append(box((1.0, 0.6, 0.014), (-4.12, -0.42, 0.007), m["rubber"], 0.004))

    props = join(P, "props")
    sh = shell(m)
    return dict(props=props, shell=sh), m, cells


# ---------- свет: три слоя, которые игра смешивает на ходу ----------

def lights():
    """tube = трубки, street = улица, honey = соты."""
    out = {"tube": [], "street": [], "honey": []}

    def area(group, loc, target, size, power, color, size_y=None):
        d = bpy.data.lights.new(group, "AREA")
        d.energy = power
        d.color = color
        d.size = size
        if size_y:
            d.shape = "RECTANGLE"
            d.size_y = size_y
        o = bpy.data.objects.new(group, d)
        bpy.context.scene.collection.objects.link(o)
        o.location = loc
        from mathutils import Vector
        o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        out[group].append(o)

    cold = (0.86, 1.0, 0.88)
    for x in (-3.42, 3.42):
        area("tube", (x, -0.16, 3.25), (x * 0.8, -2.2, 0), 1.15, 62, cold, 0.06)
    area("tube", (-1.9, -3.4, 4.25), (-1.9, -3.4, 0), 1.3, 95, cold, 0.14)
    area("tube", (2.1, -2.6, 4.25), (2.1, -2.6, 0), 1.3, 95, cold, 0.14)
    area("tube", (0.5, -9.5, 5.2), (0, -1.5, 0.6), 4.0, 130, cold, 1.6)
    area("street", (-3.6, 2.4, 3.9), (-4.1, 0.6, 0), 0.35, 190, (1.0, 0.62, 0.30))
    area("street", (3.2, 3.0, 4.0), (1.6, -2.2, 0), 0.7, 260, (0.55, 0.70, 1.0))
    area("street", (-4.12, 1.2, 1.6), (-3.4, -3.0, 0), 0.9, 60, (0.75, 0.78, 1.0), 1.7)
    area("honey", (0, -0.42, 2.25), (0, -2.4, 0.4), 1.5, 40, (1.0, 0.55, 0.13), 0.8)
    area("honey", (0, -0.85, 2.2), (0, 0, 2.2), 0.9, 14, (1.0, 0.55, 0.13), 0.5)
    return out

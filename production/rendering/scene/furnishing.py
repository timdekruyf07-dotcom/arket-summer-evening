"""Furniture, clothing and accessories."""
import math
import random

import bpy
from mathutils import Vector

from . import materials as m
from . import nature
from . import shapes as s

IVORY, OAT, SAND, SAGE, OLIVE = "#f1ebdd", "#dccdb0", "#c3a985", "#9aa283", "#6b7046"
ROSE, CLAY, INK, COCOA, SKY = "#cfa096", "#a96a55", "#2c2f37", "#5d4334", "#b4bcc2"
_garments = {}


def _superellipse(a, power=0.6):
    c, d = math.cos(a), math.sin(a)
    return math.copysign(abs(c) ** power, c), math.copysign(abs(d) ** power, d)


def sweep(name, mat, a0, a1, radius, half_w, z_mid, half_h, cap, loc, rot, columns=72, power=0.62, wave=None):
    """Upholstered volume along an arc; radius, half_h and z_mid may vary with u."""
    f = lambda x, u: x(u) if callable(x) else x
    length = abs(a1 - a0) * f(radius, 0.5)

    def fn(v, u):
        d = min(u, 1 - u) * length
        k = math.sqrt(max(0.0, 1 - (1 - min(1, d / cap)) ** 2))
        x, z = _superellipse(v * math.tau, power)
        w = f(half_w, u) * k
        h = f(half_h, u) * (0.35 + 0.65 * k) * (1 if k else 0)
        a = a0 + (a1 - a0) * u
        r = f(radius, u) + x * w + (wave(a, z) if wave else 0)
        return (r * math.cos(a), r * math.sin(a), f(z_mid, u) + z * h)
    return s.sheet(name, 36, columns, fn, mat, loc, rot, closed=True)


def sofa(loc, yaw):
    """Crescent in olive velvet held by a walnut shell."""
    rot, green, walnut = (0, 0, yaw), m.velvet(), m.wood("walnut", "x")
    a0, a1 = math.radians(-4), math.radians(184)
    top = lambda u: 0.5 + 0.36 * math.sin(math.pi * min(1, max(0, u))) ** 0.55
    sweep("Sofa seat", green, a0, a1, 1.28, 0.5, 0.29, 0.165, 0.42, loc, rot, 110, 0.55)
    sweep("Sofa back", green, a0 - 0.02, a1 + 0.02, 1.75, 0.13, lambda u: 0.14 + top(u) / 2, lambda u: top(u) / 2 - 0.12, 0.2, loc, rot, 110, 0.7)

    def shell(u, v):
        a = a0 - 0.05 + (a1 - a0 + 0.1) * u
        lo, hi = 0.07, max(0.16, top(u) - 0.045)
        r = 1.875 + 0.035 * v
        return (r * math.cos(a), r * math.sin(a), lo + (hi - lo) * v)
    s.sheet("Sofa walnut shell", 120, 10, shell, walnut, loc, rot, 0.028)

    def base(u, v):
        a = a0 + 0.02 + (a1 - a0 - 0.04) * u
        r = 0.8 + 1.08 * v
        return (r * math.cos(a), r * math.sin(a), 0.115)
    s.sheet("Sofa base", 80, 2, base, walnut, loc, rot, 0.035)
    for a in (0.15, 0.9, 1.57, 2.24, 2.99):
        for r in (0.98, 1.72):
            p = Vector((r * math.cos(a), r * math.sin(a), 0))
            p.rotate(_euler(yaw))
            s.cylinder("Sofa foot", 0.022, 0.1, (loc[0] + p.x, loc[1] + p.y, loc[2]), m.metal("#3a2c22", 0.4), 0.002, 20)
    for i, (a, tilt) in enumerate(((0.42, 0.1), (1.05, -0.12), (2.0, 0.08), (2.62, -0.1))):
        p = Vector((1.5 * math.cos(a), 1.5 * math.sin(a), 0))
        p.rotate(_euler(yaw))
        o = s.rounded("Velvet cushion", (0.46, 0.44, 0.05), (loc[0] + p.x, loc[1] + p.y, 0.655), m.velvet("#59652c"), 0.02, 0.085, (math.radians(62), tilt, yaw + a - math.pi / 2), 2, i)
        o.location.z = 0.63


def _euler(yaw):
    from mathutils import Euler
    return Euler((0, 0, yaw))


def tub_chair(loc, yaw):
    """Channel-tufted boucle armchair."""
    rot, wool = (0, 0, yaw), m.boucle()
    s.lathe("Chair seat", [(0, 0.12), (0.3, 0.12), (0.37, 0.16), (0.39, 0.26), (0.38, 0.36), (0.33, 0.42), (0.2, 0.44), (0, 0.445)], wool, loc)
    tufts = lambda a, z: 0.02 * abs(math.sin(a * 7.5)) * (1 if z > -2 else 0)
    sweep("Chair back", wool, math.radians(-28), math.radians(208), 0.42, 0.105, lambda u: 0.36 + 0.06 * math.sin(math.pi * u), lambda u: 0.25 + 0.1 * math.sin(math.pi * u), 0.16, loc, rot, 120, 0.75, tufts)
    s.cylinder("Chair foot", 0.3, 0.11, loc, m.wood("dark", "x"), 0.01)


# --- clothing ---------------------------------------------------------------

def garment(kind, variant):
    key = f"{kind}-{variant}"
    if key not in _garments:
        path = str(m.TEX.parent / "data" / f"{kind}.blend")
        with bpy.data.libraries.load(path) as (src, dst):
            dst.objects = [n for n in src.objects if n.startswith(kind)]
        for o in dst.objects:
            # Bake thickness and smoothing once, so all copies share one mesh.
            bpy.context.scene.collection.objects.link(o)
            baked = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            bpy.context.scene.collection.objects.unlink(o)
            o.modifiers.clear()
            o.data = baked
            if not o.data.materials:
                o.data.materials.append(m.cloth())
            _garments[o.name] = o
    return _garments[key]


def hanger(loc, yaw):
    c, d = math.cos(yaw), math.sin(yaw)
    at = lambda x, z: (loc[0] + x * c, loc[1] + x * d, loc[2] + z)
    s.tube("Hanger", [at(x, -0.098 - 0.40 * max(0, abs(x) - 0.02) + 0.35 * max(0, abs(x) - 0.15) ** 1.2) for x in (-0.2, -0.16, -0.09, -0.02, 0, 0.02, 0.09, 0.16, 0.2)], 0.0085, m.wood("oak", "x"), resolution=3)
    s.tube("Hanger hook", [at(0, -0.095), at(0, -0.05), at(0.02, -0.03), at(0.026, -0.004), at(0.006, 0.02), at(-0.02, 0.008)], 0.0017, m.steel(), resolution=2)


def hang(kind, variant, loc, yaw, mat):
    """loc is the point on the rail."""
    hanger(loc, yaw)
    drop = 0.135 if kind != "trousers" else 0.14
    o = s.instance(garment(kind, variant % 3), (loc[0], loc[1], loc[2] - drop), (0, 0, yaw), 1.0, mat)
    return o


RANGE = [
    ("shirt", IVORY, "linen"), ("jacket", SAND, "linen"), ("dress", ROSE, "linen"), ("trousers", OAT, "linen"),
    ("tshirt", IVORY, "knit"), ("shirt", SAGE, "linen"), ("jacket", "#cfc9bd", "check"), ("dress", OLIVE, "linen"),
    ("shirt", OAT, "linen"), ("tshirt", CLAY, "knit"), ("trousers", COCOA, "linen"), ("jacket", INK, "linen"),
    ("shirt", SKY, "linen"), ("tshirt", OAT, "knit"), ("dress", IVORY, "linen"), ("jacket", OLIVE, "linen"),
]


def drum(loc):
    """Rose drum with a circular rail underneath (store display board)."""
    x, y, _ = loc
    s.cylinder("Drum platform", 1.28, 0.09, loc, m.travertine(), 0.015, 128)
    s.cylinder("Drum column", 0.2, 4.0, loc, m.tile("rose"), 0)
    s.lathe("Drum", [(0.2, 2.5), (0.93, 2.5), (0.96, 2.53), (0.96, 3.62), (0.93, 3.65), (0.2, 3.65)], m.cloth("#dfb3b0"), loc, 128)
    s.ring("Drum light", 0.72, 0.014, (x, y, 2.492), m.glow("#ffe6c8", 9))
    s.ring("Drum rail", 0.88, 0.0125, (x, y, 1.98), m.steel(), 128)
    for i in range(6):
        a = math.tau * i / 6 + 0.2
        s.tube("Drum rail support", [(x + 0.88 * math.cos(a), y + 0.88 * math.sin(a), z) for z in (1.98, 2.5)], 0.007, m.steel(), smooth=False)
    order = [0, 2, 8, 5, 7, 3, 1, 14, 12, 4, 6, 9, 15, 0, 2, 13, 10, 5, 8, 1]
    rnd = random.Random(4)
    for i, k in enumerate(order):
        a = math.tau * i / len(order) + 0.1 + rnd.uniform(-0.05, 0.05)
        kind, color, weave = RANGE[k]
        hang(kind, i, (x + 0.88 * math.cos(a), y + 0.88 * math.sin(a), 1.99), a + rnd.uniform(-0.08, 0.08), m.cloth(color, weave))
    for i, a in enumerate((2.6, 3.6)):
        folded((x + 1.02 * math.cos(a), y + 1.02 * math.sin(a), 0.09), a, (IVORY, SAGE, OAT) if i else (ROSE, OAT), seed=i)


def walnut_rail():
    """Dark timber wall with one long rail, white plaster above (cultural board)."""
    y0, y1 = 2.9, 7.45
    s.box("Timber wall", (0.06, y1 - y0, 2.55), (5.96, (y0 + y1) / 2, 0), m.wood("dark", "z"), 0.003)
    s.box("Timber shelf", (0.42, y1 - y0, 0.045), (5.75, (y0 + y1) / 2, 2.16), m.wood("dark", "y"))
    s.box("Shelf light", (0.02, y1 - y0 - 0.1, 0.012), (5.88, (y0 + y1) / 2, 2.142), m.glow("#ffe2c0", 10), 0)
    s.tube("Wall rail", [(5.62, y, 1.92) for y in (y0 + 0.1, y1 - 0.1)], 0.0125, m.steel(), smooth=False)
    for y in (y0 + 0.4, (y0 + y1) / 2, y1 - 0.4):
        s.tube("Rail bracket", [(5.62, y, 1.92), (5.62, y, 2.17)], 0.008, m.steel(), smooth=False)
    order = [14, 0, 8, 13, 1, 6, 3, 2, 9, 10, 5, 7, 15, 11, 12, 4, 0, 8, 3, 1, 6, 13, 2, 14]
    rnd = random.Random(9)
    y = y0 + 0.28
    for i, k in enumerate(order):
        kind, color, weave = RANGE[k]
        y += rnd.uniform(0.13, 0.2) + (0.18 if i in (8, 16) else 0)
        if y > y1 - 0.25:
            break
        hang(kind, i, (5.62, y, 1.93), rnd.uniform(-0.14, 0.14), m.cloth(color, weave))
    for i, yy in enumerate((3.4, 4.4, 5.6, 6.8)):
        folded((5.74, yy, 2.205), 1.57, [(OAT, IVORY, SAND), (SAGE, OLIVE), (ROSE, IVORY), (COCOA, OAT, IVORY)][i], seed=i + 5)
    s.box("Low bench", (0.42, 3.4, 0.16), (5.7, 5.2, 0.0), m.travertine(), 0.01)
    for i, yy in enumerate((4.0, 4.5, 5.9, 6.4)):
        shoes((5.62, yy, 0.16), -math.pi / 2 + 0.1, ("#2b1a13", "#b58a62", "#e6dccb", "#6e2f26")[i])


def curved_rail():
    """Freestanding steel rail in a quarter circle."""
    cx, cy, r = -5.1, 6.6, 1.55
    a0, a1 = -1.15, 1.15
    pts = [(cx + r * math.cos(a0 + (a1 - a0) * i / 30), cy + r * math.sin(a0 + (a1 - a0) * i / 30), 1.72) for i in range(31)]
    ends = [(pts[0][0], pts[0][1], 0.02), (pts[-1][0], pts[-1][1], 0.02)]
    s.tube("Curved rail", [ends[0], (pts[0][0], pts[0][1], 1.6)] + pts[1:-1] + [(pts[-1][0], pts[-1][1], 1.6), ends[1]], 0.0135, m.steel())
    for p in ends:
        s.cylinder("Rail foot", 0.15, 0.018, (p[0], p[1], 0), m.steel(), 0.004, 48)
    order = [8, 0, 3, 5, 13, 7, 1, 10, 2, 14, 4, 6, 9, 15]
    rnd = random.Random(12)
    for i, k in enumerate(order):
        a = a0 + 0.2 + (a1 - a0 - 0.4) * i / (len(order) - 1)
        kind, color, weave = RANGE[k]
        hang(kind, i + 1, (cx + r * math.cos(a), cy + r * math.sin(a), 1.73), a + rnd.uniform(-0.1, 0.1), m.cloth(color, weave))


def folded(loc, yaw, colors, seed=0):
    z = loc[2]
    rnd = random.Random(seed)
    for i, c in enumerate(colors):
        h = rnd.uniform(0.045, 0.062)
        s.rounded("Folded knit", (0.33, 0.25, h), (loc[0] + rnd.uniform(-0.008, 0.008), loc[1] + rnd.uniform(-0.008, 0.008), z), m.cloth(c, "linen"), 0.024, 0.006, (0, 0, yaw + rnd.uniform(-0.05, 0.05)), 2, seed * 7 + i)
        z += h * 0.97


# --- accessories ------------------------------------------------------------

def hobo(loc, yaw, color="#1d1614", size=1.0):
    seed = loc[1] * 3.1

    def body(u, v):
        a = u * math.tau
        w = 0.19 * math.sin(math.pi * (0.06 + 0.60 * v)) ** 0.6 * (1 - 0.35 * v * v)
        d = 0.075 * math.sin(math.pi * min(1, 0.08 + 0.86 * v)) ** 0.7
        x, y = _superellipse(a, 0.8)
        crease = 0.0035 * math.sin(a * 3 + v * 7 + seed) * v + 0.0025 * math.sin(a * 13 + v * 5 + seed) * v ** 2
        k = 0 if v == 0 else 1
        return (x * (w + crease) * k * size, y * (d + crease) * k * size, max(0, 0.25 * v - 0.0125 - 0.03 * v * v * math.cos(2 * a)) * size)
    s.sheet("Hobo bag", 48, 24, body, m.leather(color, 0.35), loc, (0, 0, yaw), closed=True)
    c, d = math.cos(yaw), math.sin(yaw)
    pts = [(-0.125 * size * math.cos(math.pi * i / 16), (0.17 + 0.24 * math.sin(math.pi * i / 16) ** 0.75) * size) for i in range(17)]
    s.tube("Bag strap", [(loc[0] + x * c, loc[1] + x * d, loc[2] + z) for x, z in pts], 0.009 * size, m.leather(color, 0.35))


def tote(loc, yaw, color="#a87a52", w=0.34, h=0.27, d=0.13):
    def body(u, v):
        x, y = _superellipse(u * math.tau, 0.42)
        if v < 0.12:
            k, z = v / 0.12, 0.0
        else:
            k, z = 1.0, (v - 0.12) / 0.88
        slouch = 0.006 * math.sin(u * 25 + z * 6)
        return (x * w / 2 * k * (1 - 0.1 * z), y * (d / 2 * k * (1 - 0.45 * z) + slouch * z), z * h)
    s.sheet("Tote bag", 64, 26, body, m.leather(color, 0.45), loc, (0, 0, yaw), 0.004, closed=True)
    c, e = math.cos(yaw), math.sin(yaw)
    for side in (-1, 1):
        pts = [(-w * 0.23 * math.copysign(abs(math.cos(math.pi * i / 16)) ** 0.75, math.cos(math.pi * i / 16)), h - 0.05 + 0.17 * math.sin(math.pi * i / 16) ** 0.7) for i in range(17)]
        o = side * d * 0.29
        s.tube("Tote handle", [(loc[0] + x * c - o * e, loc[1] + x * e + o * c, loc[2] + z) for x, z in pts], 0.0065, m.leather(color, 0.45))


def shoe(loc, yaw, color):
    step = lambda lo, hi, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - lo) / (hi - lo))))

    def upper(u, v):
        """Loafer: the section runs from sole to rim, down to the insole and back."""
        t = v
        w = 0.0385 * (0.78 + 0.32 * math.sin(math.pi * min(1, t * 0.9 + 0.05)) + 0.12 * t) * max(0, 1 - max(0, (t - 0.8) / 0.2) ** 2.2) ** 0.5 * min(1, t / 0.09) ** 0.5
        side, p = (1 if u >= 0.5 else -1), 1 - abs(u * 2 - 1)
        height = 0.062 - 0.012 * t - 0.022 * step(0.55, 1, t)
        ang = p * math.pi / 2
        closed = (w * math.cos(ang) ** 0.7 if p < 1 else 0.0, height * math.sin(ang) ** 0.8)
        rim_h, rim_x = 0.052 + 0.012 * (1 - step(0, 0.3, t)), w * 0.8
        if p < 0.55:
            q = p / 0.55
            opened = (w + (rim_x - w) * q ** 2, rim_h * math.sin(q * math.pi / 2) ** 0.8)
        else:
            q = (p - 0.55) / 0.45
            opened = (rim_x * 0.93 * (1 - q), rim_h + (0.012 - rim_h) * step(0, 0.35, q))
        k = (1 - step(0.44, 0.56, t)) * step(0.0, 0.06, t)
        x = closed[0] * (1 - k) + opened[0] * k
        z = closed[1] * (1 - k) + opened[1] * k
        return (side * x, (t - 0.5) * 0.265, 0.013 + z)
    s.sheet("Shoe", 64, 48, upper, m.leather(color, 0.36), loc, (0, 0, yaw), 0.0022)

    def sole(u, v):
        t = u
        w = 0.041 * (0.78 + 0.32 * math.sin(math.pi * min(1, t * 0.9 + 0.05)) + 0.12 * t) * max(0, 1 - max(0, (t - 0.82) / 0.18) ** 2.2) ** 0.5 * min(1, t / 0.08) ** 0.5
        return ((v - 0.5) * 2 * w, (t - 0.5) * 0.275, 0.008)
    s.sheet("Shoe sole", 40, 4, sole, m.leather("#20140e", 0.6), loc, (0, 0, yaw), 0.013)


def shoes(loc, yaw, color):
    c, d = math.cos(yaw), math.sin(yaw)
    for k, turn, slip in ((-1, 0.06, 0.0), (1, -0.1, 0.03)):
        shoe((loc[0] + k * 0.055 * c - slip * d, loc[1] + k * 0.055 * d + slip * c, loc[2]), yaw + turn, color)


def vase(loc, profile, mat, scale=1.0, glass=False):
    p = [(r * scale, z * scale) for r, z in profile]
    if glass:
        p = p + [(max(0.0, r - 0.006), z + (0.008 if i == 0 else 0)) for i, (r, z) in reversed(list(enumerate(p)))]
    o = s.lathe("Vase", p, mat, loc, 72)
    b = o.modifiers.new("smooth", "SUBSURF")
    b.levels = b.render_levels = 2
    return o


BOTTLE = [(0, 0), (0.07, 0), (0.1, 0.03), (0.115, 0.09), (0.1, 0.16), (0.05, 0.215), (0.032, 0.26), (0.036, 0.31), (0.045, 0.325)]
BOWL = [(0, 0), (0.05, 0), (0.1, 0.02), (0.15, 0.06), (0.165, 0.1), (0.14, 0.13), (0.1, 0.14)]
JAR = [(0, 0), (0.09, 0), (0.14, 0.05), (0.16, 0.16), (0.13, 0.27), (0.08, 0.32), (0.075, 0.35), (0.09, 0.37)]


def shelf_wall():
    """Glazed rose tile portal with lit shelves and a short rail."""
    rose, y0, y1, x = m.tile("rose"), 8.9, 14.1, -5.98
    s.box("Shelf back", (0.04, y1 - y0, 3.2), (x + 0.02, (y0 + y1) / 2, 0), m.plaster("#efe2cd"), 0)
    for y in (y0 + 0.17, 12.1, y1 - 0.17):
        s.box("Tile pier", (0.5, 0.34 if y != 12.1 else 0.16, 3.0), (x + 0.25, y, 0), rose, 0.004)
    s.box("Tile header", (0.5, y1 - y0, 0.5), (x + 0.25, (y0 + y1) / 2, 3.0), rose, 0.004)
    s.box("Header light", (0.02, y1 - y0 - 0.7, 0.012), (x + 0.42, (y0 + y1) / 2, 2.985), m.glow("#ffe4c4", 10), 0)
    s.box("Tile base", (0.53, y1 - y0 + 0.03, 0.24), (x + 0.265, (y0 + y1) / 2, 0), rose, 0.004)
    a, b = y0 + 0.34, 12.02
    for z in (0.86, 1.46, 2.12):
        s.box("Tile shelf", (0.42, b - a, 0.075), (x + 0.23, (a + b) / 2, z), rose, 0.004)
        s.box("Shelf light", (0.016, b - a - 0.06, 0.01), (x + 0.06, (a + b) / 2, z - 0.012), m.glow("#ffe4c4", 8), 0)
    px = x + 0.26
    hobo((px, 9.75, 2.195), 1.57, "#17120f", 1.15)
    hobo((px, 10.55, 2.195), 1.4, "#c8a87c", 0.95)
    vase((px, 11.35, 2.195), JAR, m.ceramic(), 0.8)
    for i, (y, c) in enumerate(((9.55, "#6b2a24"), (10.1, "#2a1a14"), (10.75, "#c49a6c"), (11.5, "#4a5334"))):
        tote((px, y, 1.535), 1.57 + 0.12 * (-1) ** i, c, 0.29, 0.2, 0.12)
    for i, (y, c) in enumerate(((9.5, "#241712"), (9.95, "#d8cab4"), (10.4, "#7a3327"))):
        shoes((px, y, 0.935), -1.57 + 0.15, c)
    hobo((px, 11.1, 0.935), 1.7, "#7b3228", 0.85)
    tote((px, 11.68, 0.935), 1.5, "#e2d6c0", 0.27, 0.22, 0.12)
    for i, y in enumerate((9.7, 10.4, 11.2)):
        folded((px, y, 0.24), 1.57, [(OAT, IVORY, ROSE), (OLIVE, SAGE), (INK, SKY, IVORY)][i], 20 + i)
    s.tube("Portal rail", [(x + 0.3, 12.18, 1.95), (x + 0.3, y1 - 0.34, 1.95)], 0.012, m.steel(), smooth=False)
    for i, k in enumerate((11, 1, 0, 8, 2, 7, 13)):
        kind, color, weave = RANGE[k]
        hang(kind, i, (x + 0.3, 12.36 + i * 0.2, 1.96), 0.08 * (-1) ** i, m.cloth(color, weave))


def steel_table(loc):
    """Oval brushed-steel table for accessories."""
    x, y, z = loc
    steel = m.steel()
    top = [(0.42 * _superellipse(t * math.tau / 72, 0.8)[0], 1.05 * _superellipse(t * math.tau / 72, 0.8)[1]) for t in range(72)]
    o = s.panel("Steel table top", top, [], 0.035, steel, (x, y, 0.8), 0, 0.006)
    o.rotation_euler = (-math.pi / 2, 0, 0)
    for k in (-0.55, 0.55):
        s.cylinder("Steel drum leg", 0.24, 0.785, (x, y + k, 0), steel, 0.004)
    h = 0.819
    tote((x + 0.02, y - 0.68, h), 1.9, "#a56f45", 0.36, 0.28, 0.14)
    hobo((x - 0.05, y + 0.62, h), 1.35, "#6b2a22", 1.05)
    folded((x + 0.1, y - 0.22, h), 1.35, (IVORY, ROSE), 31)
    vase((x - 0.12, y + 0.18, h), BOWL, m.tinted_glass("#d8b02c"), 0.95, True)
    s.tube("Bracelet", [(x + 0.2 + 0.034 * math.cos(a), y + 0.33 + 0.034 * math.sin(a), h + 0.006) for a in (math.tau * i / 28 for i in range(28))], 0.0045, m.metal("#c9a467", 0.2), True, False)
    s.rounded("Leather wallet", (0.19, 0.1, 0.02), (x + 0.18, y + 0.5, h), m.leather("#2a1a14"), 0.008, 0.003, (0, 0, 0.5), 2, 3)


def counter(loc):
    """Glass-block counter with dark timber top."""
    x, y, _ = loc
    n, rows, deep, p = 11, 5, 4, 0.2
    w, d = n * p, deep * p
    glass, grout = m.glass_block(), m.plaster("#ddd3c2")

    def block(cx, cy, cz, yaw):
        s.box("Glass block", (0.186, 0.085, 0.186), (cx, cy, cz + 0.007), glass, 0.012, (0, 0, yaw))
    for r in range(rows):
        z = 0.03 + r * p
        for i in range(n):
            block(x - w / 2 + p * (i + 0.5), y - d / 2, z, 0)
        for i in range(deep):
            for k in (-1, 1):
                block(x + k * (w / 2 - 0.0), y - d / 2 + p * (i + 0.5), z, math.pi / 2)
    for r in range(rows + 1):
        z = 0.03 + r * p - 0.006
        s.box("Joint", (w, 0.07, 0.012), (x, y - d / 2, z), grout, 0)
        for k in (-1, 1):
            s.box("Joint", (0.07, d, 0.012), (x + k * w / 2, y, z), grout, 0)
    for i in range(n + 1):
        s.box("Joint", (0.012, 0.07, rows * p), (x - w / 2 + i * p, y - d / 2, 0.03), grout, 0)
    for i in range(1, deep + 1):
        for k in (-1, 1):
            s.box("Joint", (0.07, 0.012, rows * p), (x + k * w / 2, y - d / 2 + i * p, 0.03), grout, 0)
    s.box("Counter plinth", (w + 0.06, d + 0.04, 0.03), (x, y, 0), m.metal("#3a2c22", 0.4), 0.003)
    s.box("Counter core", (w - 0.5, 0.05, 0.9), (x, y + 0.24, 0.06), m.plaster("#e8c8ae"), 0)
    s.box("Counter glow", (w - 0.6, 0.03, 0.03), (x, y - 0.1, 0.05), m.glow("#ffc27e", 12), 0)
    s.box("Counter top", (w + 0.16, d + 0.16, 0.05), (x, y + 0.01, 1.035), m.wood("dark", "x"), 0.008)
    vase((x - 0.75, y, 1.085), JAR, m.ceramic("#d8c4ab"), 1.0)
    nature.twigs((x - 0.75, y, 1.4), 0.75, 10, 3)
    vase((x + 0.35, y - 0.12, 1.085), BOTTLE, m.tinted_glass("#d9a838"), 0.8, True)
    folded((x + 0.8, y + 0.02, 1.085), 0.2, (IVORY, OAT), 41)


def material_group(loc):
    """Still life of the material board: stone, steel, timber, glass."""
    x, y, _ = loc
    s.cylinder("Rose stone drum", 0.31, 0.62, (x, y, 0), m.rose_stone(), 0.012)
    s.box("Travertine block", (0.62, 0.46, 0.86), (x - 0.62, y + 0.32, 0), m.travertine(), 0.012, (0, 0, 0.16))
    s.box("Dark tile plinth", (0.5, 0.5, 1.12), (x + 0.1, y + 0.72, 0), m.tile("dark"), 0.004, (0, 0, -0.1))
    s.cylinder("Steel vessel", 0.17, 0.4, (x + 0.55, y + 0.28, 0), m.steel(), 0.006)
    s.cylinder("Oak disc", 0.24, 0.05, (x + 0.02, y - 0.02, 0.62), m.wood("oak", "y"), 0.012)
    vase((x + 0.03, y - 0.03, 0.67), BOWL, m.tinted_glass("#d8b02c"), 1.15, True)
    vase((x - 0.7, y + 0.32, 0.86), BOTTLE, m.tinted_glass("#b9762a"), 1.1, True)
    vase((x - 0.5, y + 0.25, 0.86), [(r * 0.8, z * 0.55) for r, z in JAR], m.ceramic("#cfa294"), 0.9)
    vase((x + 0.1, y + 0.72, 1.12), JAR, m.ceramic("#e8dcc8"), 0.85)
    nature.twigs((x + 0.1, y + 0.72, 1.36), 0.62, 9, 8)


def lounge():
    sofa((2.05, 16.0, 0), math.radians(-68))
    tub_chair((-2.15, 17.35, 0), math.radians(63))
    tub_chair((-2.75, 16.05, 0), math.radians(90))
    s.cylinder("Wool rug", 2.15, 0.022, (0.35, 16.2, 0), m.boucle("#ded2bd"), 0.01, 128)
    s.cylinder("Coffee table top", 0.52, 0.06, (0.55, 16.05, 0.33), m.rose_stone(), 0.02)
    s.cylinder("Coffee table base", 0.2, 0.32, (0.55, 16.05, 0.02), m.rose_stone(), 0.01)
    s.cylinder("Side table", 0.26, 0.5, (-1.55, 18.1, 0.02), m.wood("walnut", "z"), 0.015)
    s.rounded("Book", (0.27, 0.21, 0.024), (0.42, 16.15, 0.39), m.flat("#cdb59c"), 0.003, 0, (0, 0, 0.4), 1)
    s.rounded("Book", (0.25, 0.19, 0.02), (0.43, 16.15, 0.414), m.flat("#7a4538"), 0.003, 0, (0, 0, 0.55), 1)
    vase((0.75, 15.95, 0.39), BOTTLE, m.tinted_glass("#d9a838"), 0.75, True)
    vase((-1.55, 18.1, 0.52), JAR, m.ceramic("#d9c6ae"), 0.8)
    nature.twigs((-1.55, 18.1, 0.74), 0.6, 8, 14)
    nature.rubber_plant((4.75, 17.3, 0), 1.75, 5, scale=1.25)
    nature.rubber_plant((4.95, 14.3, 0), 1.35, 9, scale=1.05)
    nature.rubber_plant((-5.2, 16.85, 0), 1.6, 11, scale=1.2)


def bicycle(loc, yaw):
    """Classic Dutch roadster, parked by the kerb."""
    black, chrome, tyre = m.metal("#1d211f", 0.32), m.steel(), m.flat("#17171a", 0.7)
    cy, sy = math.cos(yaw), math.sin(yaw)
    at = lambda x, z, y=0.0: (loc[0] + x * cy - y * sy, loc[1] + x * sy + y * cy, loc[2] + z)
    R = 0.345
    for wx in (-0.56, 0.56):
        loop = [math.tau * i / 48 for i in range(48)]
        s.tube("Tyre", [at(wx + R * math.cos(a), R + 0.02 + R * math.sin(a)) for a in loop], 0.019, tyre, True)
        s.tube("Rim", [at(wx + (R - 0.024) * math.cos(a), R + 0.02 + (R - 0.024) * math.sin(a)) for a in loop], 0.009, chrome, True)
        for i in range(28):
            a, side = math.tau * i / 28, 0.02 * (-1) ** i
            s.tube("Spoke", [at(wx + 0.02 * math.cos(a + 1), R + 0.02 + 0.02 * math.sin(a + 1), side), at(wx + (R - 0.03) * math.cos(a), R + 0.02 + (R - 0.03) * math.sin(a))], 0.0011, chrome, smooth=False, resolution=1)
        s.tube("Mudguard", [at(wx + (R + 0.035) * math.cos(a), R + 0.02 + (R + 0.035) * math.sin(a)) for a in (math.radians(d) for d in range(10, 200 if wx < 0 else 150, 8))], 0.017, black)
        s.tube("Hub", [at(wx, R + 0.02, -0.05), at(wx, R + 0.02, 0.05)], 0.018, chrome, smooth=False)
    pipe = lambda *p, r=0.0155, mat=black: s.tube("Frame", [at(*q) for q in p], r, mat, smooth=False)
    crank, seat, head, low = (-0.1, 0.3), (-0.26, 0.86), (0.36, 0.92), (0.39, 0.72)
    pipe(crank, seat); pipe(crank, low); pipe(seat, head); pipe(low, head, r=0.02)
    pipe((-0.56, 0.365), crank, r=0.011); pipe((-0.56, 0.365), (-0.24, 0.8), r=0.009)
    pipe(low, (0.45, 0.56), (0.56, 0.365), r=0.013)
    pipe(seat, (-0.29, 0.98), r=0.012, mat=chrome); pipe(head, (0.345, 1.06), r=0.012, mat=chrome)
    s.tube("Handlebar", [at(x, z, y) for x, z, y in ((0.12, 1.02, -0.27), (0.24, 1.07, -0.26), (0.35, 1.08, -0.12), (0.36, 1.07, 0), (0.35, 1.08, 0.12), (0.24, 1.07, 0.26), (0.12, 1.02, 0.27))], 0.011, chrome)
    s.rounded("Saddle", (0.27, 0.17, 0.06), at(-0.31, 0.98), m.leather("#8a5a36", 0.45), 0.025, 0.0, (0, 0, yaw), 2, 1)
    s.box("Chain case", (0.5, 0.025, 0.13), at(-0.32, 0.27, 0.05), black, 0.012, (0, 0, yaw))
    s.box("Carrier", (0.36, 0.13, 0.012), at(-0.62, 0.79), black, 0.004, (0, 0, yaw))
    s.box("Front crate", (0.3, 0.38, 0.22), at(0.62, 0.84), m.wood("board", "y"), 0.008, (0, 0, yaw))
    pipe((-0.1, 0.3, -0.09), (-0.22, 0.02, -0.17), r=0.008)


def string_lights():
    """Festoon lighting between the street trees and the facade."""
    rnd = random.Random(6)
    for a, b, sag in (((-8.2, -4.4, 4.6), (-1.3, -0.12, 4.45), 0.55), ((-1.3, -0.12, 4.45), (6.6, -4.9, 4.7), 0.6), ((-8.2, -4.4, 4.7), (6.6, -4.9, 4.8), 0.7)):
        at = lambda t: tuple(a[i] + (b[i] - a[i]) * t - (sag * 4 * t * (1 - t) if i == 2 else 0) for i in range(3))
        s.tube("Festoon cable", [at(i / 24) for i in range(25)], 0.005, m.flat("#1c1a18", 0.6), resolution=2)
        n = int(math.dist(a, b) / 0.55)
        for i in range(1, n):
            p = at(i / n)
            s.cylinder("Festoon cap", 0.016, 0.045, (p[0], p[1], p[2] - 0.05), m.flat("#1c1a18", 0.6), 0.002, 12)
            s.lathe("Festoon bulb", [(0, 0), (0.016, 0.004), (0.028, 0.022), (0.026, 0.044), (0.014, 0.066)], m.glow("#ffb45e", 22), (p[0], p[1], p[2] - 0.113), 14)


def windows():
    for x, kind, color, k in ((-4.5, "dress", IVORY, 1), (-3.4, "jacket", SAND, 0), (3.0, "dress", ROSE, 0), (4.2, "shirt", SAGE, 1)):
        s.cylinder("Stand foot", 0.14, 0.015, (x, 0.62, 0.42), m.metal(), 0.003, 40)
        s.tube("Stand", [(x, 0.62, 0.43), (x, 0.62, 2.2)], 0.009, m.metal(), smooth=False)
        s.tube("Stand arm", [(x, 0.62, 2.2), (x, 0.5, 2.2)], 0.007, m.metal(), smooth=False)
        hang(kind, k, (x, 0.5, 2.2), 0.1, m.cloth(color))
        if kind in ("jacket", "shirt"):
            hang("trousers", k, (x + 0.02, 0.56, 1.75), 0.1, m.cloth(OAT if kind == "shirt" else COCOA))
    tote((-2.55, 0.55, 0.42), 0.2, "#a87246")
    shoes((3.62, 0.5, 0.42), 0.3, "#3a2219")
    vase((2.35, 0.62, 0.42), JAR, m.ceramic("#c98f7f"), 1.2)
    nature.twigs((2.35, 0.62, 0.8), 0.9, 10, 21)


def canal_view():
    w, h = 27.0, 27.0 * 644 / 1024
    o = s.sheet("Canal view", 1, 1, lambda u, v: (-16.0, 4.5 + w * u, 1.45 - 0.42 * h + h * v), m.view(1.5))
    o.visible_shadow = o.visible_diffuse = False


def build():
    canal_view()
    drum((2.35, 5.6, 0))
    walnut_rail()
    curved_rail()
    counter((-3.7, 3.35, 0))
    material_group((-1.75, 8.3, 0))
    shelf_wall()
    steel_table((-3.95, 11.0, 0))
    lounge()
    windows()
    nature.rubber_plant((-5.35, 4.65, 0), 1.6, 2, scale=1.15)
    nature.rubber_plant((3.75, 7.75, 0), 1.5, 3, scale=1.1)
    nature.border(-5.35, -1.95, -0.62, 0, 3)
    nature.border(1.95, 5.35, -0.62, 0, 4)
    bicycle((4.0, -3.55, 0), 0.12)
    string_lights()
    nature.tree((-8.3, -4.4, -0.05), 9.5, 7)
    nature.tree((6.6, -4.9, -0.05), 9.0, 12)

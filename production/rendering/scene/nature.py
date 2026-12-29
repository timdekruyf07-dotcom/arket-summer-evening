"""Vegetation: rubber plants, trees with filtered light, lavender borders."""
import math
import random

import bpy
from mathutils import Euler, Vector

from . import materials as m
from . import shapes as s


def leaf_mesh(name, length, width, mat, cup=0.18, droop=0.25, tip=1.5):
    def fn(u, v):
        w = width * (math.sin(math.pi * min(1, v * 0.96 + 0.03) ** 0.85) ** 0.8) * (1 - 0.25 * v ** tip)
        x = (u - 0.5) * w
        z = cup * abs(u - 0.5) * w * 2 - droop * length * v * v
        return (x, length * v, z + 0.012 * math.sin(v * 18) * abs(u - 0.5))
    o = s.sheet(name, 8, 14, fn, mat)
    o.location = (0, 0, -50)
    o.hide_render = True
    return o


def place(source, loc, rot, scale):
    o = s.instance(source, loc, rot, scale)
    o.hide_render = False
    return o


def ribbed_planter(loc, radius=0.27, height=0.42):
    x, y, z = loc
    oak = m.wood("oak", "z")
    slats = 46
    for i in range(slats):
        a = math.tau * i / slats
        pts = []
        for k in range(9):
            t = k / 8
            r = radius * (0.86 + 0.2 * math.sin(math.pi * (0.18 + 0.72 * t)))
            pts.append((x + r * math.cos(a), y + r * math.sin(a), z + 0.02 + t * (height - 0.02)))
        s.tube("Planter slat", pts, 0.0085, oak, resolution=2)
    s.cylinder("Planter core", radius * 0.9, height - 0.03, (x, y, z), m.flat("#3a2417"), 0.01)
    s.ring("Planter rim", radius * 0.985, 0.012, (x, y, z + height), oak)
    s.cylinder("Soil", radius * 0.88, 0.03, (x, y, z + height - 0.05), m.flat("#2a1d14", 1.0), 0.01)


_leaves = {}


def rubber_plant(loc, height=1.5, seed=1, planter=True, scale=1.0):
    rnd = random.Random(seed)
    if "ficus" not in _leaves:
        _leaves["ficus"] = leaf_mesh("Ficus leaf", 1.0, 0.6, m.leaf("#27431f", "#527436", 0.22), 0.16, 0.3)
    base = Vector(loc)
    if planter:
        ribbed_planter(loc, 0.27 * scale, 0.42 * scale)
        base.z += 0.38 * scale
    for stem in range(3):
        lean = Vector((rnd.uniform(-0.22, 0.22), rnd.uniform(-0.22, 0.22), 0))
        h = height * rnd.uniform(0.72, 1.0)
        pts = [base + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), 0)) + lean * (t / 5) ** 1.4 + Vector((0, 0, h * t / 5)) for t in range(6)]
        s.tube("Ficus stem", pts, 0.011, m.bark("#6a5a3c"))
        count = int(h * 8)
        for i in range(count):
            t = 0.16 + 0.84 * i / count
            k = min(4, int(t * 5))
            p = pts[k].lerp(pts[k + 1], t * 5 - k)
            yaw = i * 2.4 + rnd.uniform(-0.3, 0.3) + stem
            pitch = 0.25 + 0.85 * t + rnd.uniform(-0.2, 0.2)
            size = (0.4 - 0.1 * t) * rnd.uniform(0.85, 1.15) * scale
            place(_leaves["ficus"], p, (pitch, rnd.uniform(-0.75, 0.75), yaw), size)


def tree(loc, height=9.0, seed=1, leaves=4200):
    """Street elm; its crown filters the evening sun."""
    rnd = random.Random(seed)
    if "elm" not in _leaves:
        _leaves["elm"] = leaf_mesh("Elm leaf", 0.115, 0.07, m.leaf("#3f5a1e", "#7a8f35", 0.5), 0.2, 0.2)
    bark, tips = m.bark("#4c4036"), []

    def branch(p, d, length, radius, depth):
        pts = [p]
        for _ in range(4):
            d = (d + Vector((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), rnd.uniform(-0.03, 0.16)))).normalized()
            pts.append(pts[-1] + d * length / 4)
        if radius > 0.006:
            s.tube("Branch", pts, radius, bark, resolution=3 if radius > 0.04 else 1)
        if depth >= 2:
            tips.extend(pts[1:])
        if depth == 5:
            return
        for i in range(3 if depth else 6):
            q = pts[rnd.randint(2, 4)] if depth else pts[4].lerp(pts[3], rnd.random() * 0.8)
            a = rnd.uniform(0, math.tau)
            side = Vector((math.cos(a), math.sin(a), rnd.uniform(0.05, 0.75)))
            branch(q, (d * 0.55 + side).normalized(), length * rnd.uniform(0.55, 0.76), radius * 0.55, depth + 1)
    branch(Vector(loc), Vector((0, 0, 1)), height * 0.42, 0.17, 0)
    for _ in range(leaves):
        p = rnd.choice(tips) + Vector((rnd.gauss(0, 0.17), rnd.gauss(0, 0.17), rnd.gauss(-0.04, 0.13)))
        place(_leaves["elm"], p, (rnd.uniform(-1.2, 0.6), rnd.uniform(-0.8, 0.8), rnd.uniform(0, 6.28)), rnd.uniform(0.8, 1.6))


def border(x0, x1, y, z, seed=1):
    """Long planter with grasses and lavender (emotion and sensory board)."""
    rnd = random.Random(seed)
    s.box("Border planter", (x1 - x0, 0.42, 0.4), ((x0 + x1) / 2, y, z), m.wood("oak", "x"), 0.008)
    s.box("Border soil", (x1 - x0 - 0.06, 0.36, 0.02), ((x0 + x1) / 2, y, z + 0.385), m.flat("#2b2018", 1.0), 0)
    if "blade" not in _leaves:
        _leaves["blade"] = leaf_mesh("Grass blade", 0.5, 0.009, m.leaf("#6d7a3a", "#b7a760", 0.6), 0.1, 0.5)
        flower = s.lathe("Lavender head", [(0.001, 0), (0.008, 0.01), (0.011, 0.03), (0.007, 0.045), (0.011, 0.06), (0.007, 0.075), (0.009, 0.09), (0.001, 0.115)], m.cloth("#7d6491"), segments=8)
        flower.location, flower.hide_render = (0, 0, -50), True
        _leaves["lavender"] = flower
    n = int((x1 - x0) * 330)
    for _ in range(n):
        p = Vector((rnd.uniform(x0 + 0.06, x1 - 0.06), y + rnd.uniform(-0.16, 0.16), z + 0.39))
        clump = 0.7 + 0.45 * math.sin(p.x * 4.1 + seed)
        yaw, pitch, k = rnd.uniform(0, 6.28), rnd.uniform(1.0, 1.5), rnd.uniform(0.55, 1.05) * clump
        if rnd.random() < 0.26:
            top = p + Vector((rnd.uniform(-0.09, 0.09), rnd.uniform(-0.09, 0.09), 0.42 * k + 0.1))
            s.tube("Lavender stem", [p, p.lerp(top, 0.6), top], 0.0013, m.flat("#6f7a45"), resolution=0)
            place(_leaves["lavender"], top, (rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), 0), rnd.uniform(0.8, 1.2))
        else:
            place(_leaves["blade"], p, (pitch, 0, yaw), k)


def twigs(loc, height=0.7, count=9, seed=1, color="#8a7a4a"):
    """Dried branches for vases."""
    rnd = random.Random(seed)
    if "sprig" not in _leaves:
        _leaves["sprig"] = leaf_mesh("Olive leaf", 0.055, 0.014, m.leaf("#77814f", "#a7a874", 0.6), 0.1, 0.1)
    for _ in range(count):
        a, lean = rnd.uniform(0, 6.28), rnd.uniform(0.05, 0.42)
        h = height * rnd.uniform(0.65, 1.0)
        pts = [Vector(loc) + Vector((math.cos(a) * lean * h * (t / 4) ** 1.5, math.sin(a) * lean * h * (t / 4) ** 1.5, h * t / 4)) for t in range(5)]
        s.tube("Twig", pts, 0.0022, m.bark(color), resolution=1)
        for i in range(26):
            t = rnd.uniform(1.2, 3.99)
            k = int(t)
            place(_leaves["sprig"], pts[k].lerp(pts[k + 1], t - k), (rnd.uniform(-0.2, 1.0), rnd.uniform(-0.5, 0.5), rnd.uniform(0, 6.28)), rnd.uniform(0.7, 1.3))

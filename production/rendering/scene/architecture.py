"""The building: façade, shell, curved walls, fitting rooms, projection."""
import math

import bpy
from . import materials as m
from . import shapes as s

HALF, DEPTH, HEIGHT = 6.0, 22.0, 4.0
ROSE, CREAM, CLAY = "#d3aaa4", "#eee6d9", "#b8958b"
ARC_CENTER, ARC_RADIUS, ARC_SPAN = (0.0, 14.5), 6.5, 0.72


def arc(center, radius, a0, a1, steps=40):
    return [(center[0] + radius * math.cos(a0 + (a1 - a0) * i / steps), center[1] + radius * math.sin(a0 + (a1 - a0) * i / steps)) for i in range(steps + 1)]


def curved_wall(name, points, height, mat, thickness=0.12, base=0.0):
    pts = points

    def fn(u, v):
        i = min(int(u * (len(pts) - 1)), len(pts) - 2)
        t = u * (len(pts) - 1) - i
        return (pts[i][0] * (1 - t) + pts[i + 1][0] * t, pts[i][1] * (1 - t) + pts[i + 1][1] * t, base + v * height)
    return s.sheet(name, len(pts) - 1, 1, fn, mat, thickness=thickness)


def shell():
    cream, rose = m.plaster(CREAM), m.plaster(ROSE)
    s.box("Floor", (12.4, DEPTH + 0.6, 0.1), (0, DEPTH / 2 + 0.1, -0.1), m.travertine_floor(), 0)

    # Ceiling with a walnut-lined rooflight above the lounge.
    hole = s.rect(-1.9, -17.4, 1.9, -13.4)
    lid = s.panel("Ceiling", s.rect(-6.2, -DEPTH - 0.2, 6.2, 0.2), [hole], 0.2, cream, (0, 0, HEIGHT + 0.1))
    lid.rotation_euler = (math.pi / 2, 0, 0)
    dark = m.wood("walnut", "y")
    for x in (-1.95, 1.95):
        s.box("Rooflight lining", (0.1, 4.2, 0.75), (x, 15.4, HEIGHT - 0.06), dark)
    for y in (13.35, 17.45):
        s.box("Rooflight lining", (4.0, 0.1, 0.75), (0, y, HEIGHT - 0.06), m.wood("walnut", "x"))
    for i in range(1, 7):
        s.box("Rooflight fin", (0.045, 4.0, 0.3), (-1.9 + 3.8 * i / 7, 15.4, HEIGHT - 0.02), dark)
    for i in (1, 2):
        s.box("Rooflight beam", (3.8, 0.07, 0.16), (0, 13.4 + 4 * i / 3, HEIGHT + 0.3), m.wood("walnut", "x"))

    # Left wall with two tall arched garden windows at the lounge.
    arches = [s.arch(y - 0.85, 0.35, y + 0.85, 3.35) for y in (15.7, 18.0)]
    s.panel("Left wall", s.rect(-0.2, 0, DEPTH + 0.2, HEIGHT), arches, 0.3, rose, (-6.15, 0, 0), math.pi / 2)
    for a in arches:
        s.frame_of("Garden window frame", a, 0.05, 0.09, m.metal("#4a3527", 0.45), (-6.12, 0, 0), math.pi / 2)
        c = (a[0][0] + a[1][0]) / 2
        s.box("Garden window mullion", (0.05, 0.035, 2.98), (-6.12, c, 0.36), m.metal("#4a3527", 0.45), 0)
        s.box("Garden window bar", (0.05, 1.66, 0.035), (-6.12, c, 2.45), m.metal("#4a3527", 0.45), 0)
        s.box("Garden window sill", (0.42, 1.86, 0.05), (-6.05, c, 0.3), m.travertine())
    s.box("Right wall", (0.3, DEPTH + 0.4, HEIGHT), (6.15, DEPTH / 2, 0), rose, 0)
    s.box("Rear wall", (12.4, 0.3, HEIGHT), (0, DEPTH + 0.15, 0), m.plaster(CLAY), 0)

    # Sweeping rose wall that softens the entrance corner on the right.
    curved_wall("Curved rose wall", arc((4.6, 1.75), 1.4, 0, -math.pi / 2, 24)[::-1] + [(6.0, 2.4)], HEIGHT, rose, 0.1)
    # Ceiling cove: concentric plaster ring around the drum.
    s.ring("Ceiling ring", 1.75, 0.045, (2.35, 5.6, HEIGHT - 0.01), cream)
    s.ring("Ceiling ring", 2.35, 0.03, (2.35, 5.6, HEIGHT - 0.01), cream)

    for side, x, y in (("left", -2.75, 12.7), ("right", 3.35, 12.7)):
        s.cylinder(f"Lounge column {side}", 0.24, HEIGHT, (x, y, 0), m.terrazzo(), 0)
        s.cylinder("Column foot", 0.29, 0.09, (x, y, 0), m.travertine(), 0.01)
    skirting = m.wood("dark", "y")
    s.box("Skirting", (0.03, 6.2, 0.1), (5.985, 16.9, 0), skirting)


def fitting_rooms():
    """Dark walnut wall with rounded openings, as on the store display board."""
    dark, x0 = m.wood("dark", "z"), 4.35
    y0, y1 = 8.1, 12.3
    openings = [s.arch(c - 0.58, 0.0, c + 0.58, 2.95) for c in (9.05, 10.35, 11.65)]
    s.panel("Fitting room front", s.rect(y0 - 0.25, 0, y1 + 0.25, HEIGHT), openings, 0.14, dark, (x0, 0, 0), math.pi / 2)
    curved_wall("Fitting room return", [(x0, y0 - 0.25), (6.0, y0 - 0.25)], HEIGHT, dark)
    curved_wall("Fitting room return", [(x0, y1 + 0.25), (6.0, y1 + 0.25)], HEIGHT, dark)
    s.box("Fitting room ceiling", (1.6, 4.6, 0.05), (5.2, 10.2, 2.98), m.plaster(CREAM), 0)
    s.box("Fitting room back", (0.05, 4.6, HEIGHT), (5.96, 10.2, 0), dark, 0)
    for i, c in enumerate((9.05, 10.35, 11.65)):
        if i:
            s.box("Fitting room partition", (1.6, 0.06, 2.98), (5.2, c - 0.65, 0), dark, 0)
        # Cream lunette above a rail, curtain gathered to one side.
        lunette = [(c + 0.57 * math.cos(math.pi * k / 24), 2.36 + 0.57 * math.sin(math.pi * k / 24)) for k in range(25)]
        s.panel("Lunette", lunette, [], 0.02, m.plaster("#e8c6b4"), (x0 + 0.05, 0, 0), math.pi / 2)
        s.tube("Curtain rail", [(x0 + 0.1, c - 0.58, 2.34), (x0 + 0.1, c + 0.58, 2.34)], 0.011, m.steel(), smooth=False)
        s.curtain("Fitting room curtain", [(x0 + 0.1, c + 0.05 + 0.1 * i), (x0 + 0.1, c + 0.56)], 2.3, m.cloth("#d9a698"), folds=6, depth=0.045, base=0.03, seed=i)
        s.rounded("Leather stool", (0.42, 0.42, 0.44), (5.45, c - 0.25, 0), m.leather("#3c1c14"), 0.05, 0.02)
        s.tube("Hook", [(5.93, c + 0.1, 1.75), (5.85, c + 0.1, 1.74), (5.84, c + 0.1, 1.8)], 0.008, m.steel())
        s.box("Mirror", (0.02, 0.5, 1.9), (5.92, c - 0.22, 0.6), m.mirror(), 0.002)


def orchestra():
    """Curved linen surface that receives the projection."""
    cx, cy = ARC_CENTER
    lo, hi = 0.42, 3.72
    a = lambda u: math.pi / 2 + ARC_SPAN - 2 * ARC_SPAN * u

    def fn(u, v):
        # Barely visible waves: heavy linen, weighted at the hem.
        r = ARC_RADIUS + 0.016 * math.sin(u * 95) * (1 - 0.5 * v) + 0.01 * math.sin(u * 41 + 1)
        return (cx + r * math.cos(a(u)), cy + r * math.sin(a(u)), lo + (hi - lo) * v)
    s.sheet("Linen projection", 420, 24, fn, m.projection(1.25))
    for z, r in ((hi + 0.015, 0.022), (lo, 0.012)):
        s.tube("Projection rail", [(cx + ARC_RADIUS * math.cos(a(i / 60)), cy + ARC_RADIUS * math.sin(a(i / 60)), z) for i in range(61)], r, m.wood("walnut", "x"), smooth=False)
    # Low walnut stage edge that follows the same arc.
    pts = [(cx + (ARC_RADIUS - 0.35) * math.cos(a(i / 60)), cy + (ARC_RADIUS - 0.35) * math.sin(a(i / 60))) for i in range(61)]
    curved_wall("Stage edge", pts, 0.22, m.wood("walnut", "x"), 0.05)

    def deck(u, v):
        r = ARC_RADIUS - 0.35 + 1.1 * v
        return (cx + r * math.cos(a(u)), cy + r * math.sin(a(u)), 0.22)
    s.sheet("Stage", 60, 1, deck, m.wood("board", "x"))
    # Side curtains close the space behind the projection.
    for k in (-1, 1):
        s.curtain("Side curtain", [(k * 4.35, 19.45), (k * 5.95, 18.95 + 0.55)], 3.95, m.cloth("#d8a295"), folds=9, depth=0.06, base=0.03, seed=5 + k)
    s.box("Projector", (0.42, 0.34, 0.15), (0.0, 12.6, 3.42), m.metal("#1d1a18", 0.5), 0.02)
    s.tube("Projector mount", [(0, 12.6, 3.56), (0, 12.6, 4.0)], 0.018, m.metal("#1d1a18", 0.5), smooth=False)
    s.lathe("Projector lens", [(0, 0), (0.045, 0), (0.05, 0.03), (0.0, 0.035)], m.glow("#ffe2b8", 9), (0, 12.775, 3.5)).rotation_euler = (-math.pi / 2, 0, 0)


def facade():
    brick, stone = m.brick(), m.limestone()
    left, right = s.rect(-5.35, 0.55, -1.95, 3.35), s.rect(1.95, 0.55, 5.35, 3.35)
    door = s.arch(-1.25, 0.0, 1.25, 3.35, 0.75)
    s.panel("Ground floor stone", s.rect(-6.6, 0, 6.6, 4.3), [left, right, door], 0.42, stone, (0, 0.0, 0), 0, 0.0)
    for x0, x1 in ((-6.6, -1.25), (1.25, 6.6)):
        s.box("Plinth", (x1 - x0, 0.08, 0.42), ((x0 + x1) / 2, -0.24, 0), m.limestone("#6f665c"), 0.01)
    s.box("Cornice", (13.4, 0.34, 0.12), (0, -0.28, 4.3), stone, 0.02)
    s.box("Cornice", (13.3, 0.24, 0.08), (0, -0.26, 4.2), stone, 0.02)

    dark = m.metal("#33261e", 0.42)
    for loop in (left, right):
        x0, x1 = loop[0][0], loop[1][0]
        s.frame_of("Storefront frame", loop, 0.06, 0.12, dark, (0, -0.03, 0))
        s.box("Storefront glass", (x1 - x0, 0.012, 2.8), ((x0 + x1) / 2, -0.03, 0.55), m.pane(), 0)
        s.box("Storefront transom", (x1 - x0, 0.09, 0.05), ((x0 + x1) / 2, -0.03, 2.72), dark, 0.003)
        for k in (1, 2):
            s.box("Transom bar", (0.035, 0.08, 0.6), (x0 + (x1 - x0) * k / 3, -0.03, 2.75), dark, 0.003)
        s.box("Window sill", (x1 - x0 + 0.2, 0.2, 0.07), ((x0 + x1) / 2, -0.27, 0.48), stone, 0.01)
        s.box("Display plinth", (x1 - x0, 0.75, 0.42), ((x0 + x1) / 2, 0.62, 0), m.wood("oak", "x"))
    s.frame_of("Door frame", door, 0.075, 0.2, dark, (0, 0.0, 0))
    s.box("Threshold", (2.5, 0.5, 0.02), (0, 0.0, -0.005), m.steel(0.35), 0.004)
    # Both leaves stand open into the store.
    for k in (-1, 1):
        leaf = s.rect(0, 0.015, 1.06, 2.55)
        rot = math.pi / 2 + k * 0.12
        at = (k * 1.14, 0.2, 0)
        s.frame_of("Open door", leaf, 0.07, 0.045, dark, at, rot)
        g = s.panel("Door glass", s.rect(0.05, 0.05, 1.01, 2.5), [], 0.01, m.pane(), at, rot)
        g.visible_shadow = False
        s.tube("Door pull", [(k * 1.14 + math.cos(rot) * 0.95 - k * 0.055, 0.2 + math.sin(rot) * 0.95, z) for z in (0.8, 1.0, 1.4, 1.7)], 0.013, m.steel())
    s.box("Door transom", (2.36, 0.12, 0.06), (0, 0, 2.58), dark, 0.003)

    font = bpy.data.fonts.load(str(m.TEX.parent / "data" / "manrope-600.ttf"))

    def lettering(text, size, loc, mat, depth=0.02, spacing=1.35, align="CENTER"):
        c = bpy.data.curves.new(text, "FONT")
        c.body, c.font, c.size, c.extrude, c.space_character, c.align_x = text, font, size, depth, spacing, align
        c.bevel_depth = 0.0015
        o = s.link(bpy.data.objects.new("Lettering " + text, c), mat)
        o.location, o.rotation_euler = loc, (math.pi / 2, 0, 0)
    lettering("ARKET", 0.42, (0.05, -0.25, 3.66), m.metal("#2a201a", 0.35), 0.022, 1.45)
    lettering("ARKET", 0.075, (-3.65, -0.045, 1.02), m.flat("#f4eadb"), 0.0005, 1.5)

    # Brick upper floors with tall white sash windows.
    outline = s.rect(-6.6, 4.3, 6.6, 14.2)
    holes, spots = [], []
    for row, (z, h) in enumerate(((5.0, 2.35), (8.3, 2.2), (11.4, 1.75))):
        for k in range(5):
            x = -5.1 + 2.55 * k
            holes.append(s.rect(x - 0.62, z, x + 0.62, z + h))
            spots.append((x, z, h))
    s.panel("Brick facade", outline, holes, 0.36, brick, (0, 0.02, 0))
    white, inside = m.flat("#ece5d8", 0.5), m.flat("#2b2420")
    for i, (x, z, h) in enumerate(spots):
        s.frame_of("Sash frame", s.rect(x - 0.62, z, x + 0.62, z + h), 0.075, 0.14, white, (0, 0.0, 0))
        s.box("Sash rail", (1.24, 0.07, 0.06), (x, 0.0, z + h * 0.52), white, 0)
        for q in (-0.2, 0.2):
            s.box("Glazing bar", (0.028, 0.05, h), (x + q, 0.0, z), white, 0)
        s.box("Sash glass", (1.24, 0.01, h), (x, 0.03, z), m.pane(), 0)
        s.box("Sill", (1.42, 0.16, 0.07), (x, -0.22, z - 0.07), stone, 0.01)
        s.box("Lintel", (1.44, 0.04, 0.2), (x, -0.17, z + h), m.limestone("#a89a88"), 0.005)
        s.box("Room", (1.5, 0.02, h + 0.2), (x, 0.9, z - 0.1), m.glow("#ffc987", 0.55) if i in (1, 3, 7) else inside, 0)
        s.curtain("Net curtain", [(x - 0.58, 0.28), (x - 0.2, 0.28)], h, m.cloth("#efe6d6"), folds=4, depth=0.03, base=z, seed=i)
        s.curtain("Net curtain", [(x + 0.2, 0.28), (x + 0.58, 0.28)], h, m.cloth("#efe6d6"), folds=4, depth=0.03, base=z, seed=i + 40)

    # Neighbouring canal houses.
    for x0, x1, tint, top, seed in ((-13.4, -6.62, "#4d3f3b", 12.5, 1), (6.62, 12.6, "#8f6a5c", 13.4, 2), (-19.5, -13.42, "#9b6a58", 14, 3), (12.62, 19, "#5a4640", 12, 4)):
        hs, cols = [], 3
        w = x1 - x0
        for row, (z, h) in enumerate(((0.9, 2.3), (4.4, 2.3), (7.6, 2.1), (10.3, 1.3))):
            for k in range(cols):
                c = x0 + w * (k + 0.5) / cols
                if row == 0 and k == seed % 3:
                    hs.append((c, 0.05, 2.95, True))
                else:
                    hs.append((c, z, h, False))
        gable = [(x0, 0), (x1, 0), (x1, top), (x1 - w * 0.22, top), (x1 - w * 0.3, top + 1.5), (x0 + w * 0.3, top + 1.5), (x0 + w * 0.22, top), (x0, top)]
        s.panel("Neighbour", gable, [s.rect(c - 0.6, z, c + 0.6, z + h) for c, z, h, _ in hs], 0.36, m.brick(tint, 0.7), (0, 0.06 + 0.05 * (seed % 2), 0))
        for i, (c, z, h, is_door) in enumerate(hs):
            s.frame_of("Neighbour frame", s.rect(c - 0.6, z, c + 0.6, z + h), 0.08, 0.12, white, (0, 0.05, 0))
            if is_door:
                s.box("Neighbour door", (1.08, 0.06, 2.35), (c, 0.1, z), m.flat("#1f3329", 0.3), 0.01)
            else:
                s.box("Neighbour rail", (1.2, 0.06, 0.06), (c, 0.05, z + h / 2), white, 0)
                s.box("Neighbour bar", (0.03, 0.05, h), (c, 0.05, z), white, 0)
            s.box("Neighbour glass", (1.2, 0.01, h), (c, 0.08, z), m.pane(), 0)
            s.box("Neighbour room", (1.3, 0.02, h + 0.1), (c, 0.7, z), m.glow("#ffbf78", 0.7) if (i * 7 + seed) % 5 == 0 else inside, 0)
        s.box("Neighbour plinth", (w, 0.08, 0.6), ((x0 + x1) / 2, -0.17, 0), m.limestone("#5d554d"), 0.01)

    s.box("Pavement", (44, 5.4, 0.1), (0, -2.72, -0.115), m.paving(), 0)
    s.box("Kerb", (44, 0.24, 0.16), (0, -5.5, -0.2), stone, 0.015)
    s.box("Street", (44, 14, 0.1), (0, -12.6, -0.2), m.paving(), 0)


def build():
    shell()
    fitting_rooms()
    orchestra()
    facade()

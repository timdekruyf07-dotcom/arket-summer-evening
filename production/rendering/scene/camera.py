"""One continuous, stabilised camera move. Edit KEYS to change the film."""
import math

import bpy
from mathutils import Vector

# chapter, share of the film, position, look-at target, lens (mm, 36 mm sensor)
KEYS = [
    ("arrival",     0.000, (-3.30, -11.2, 1.62), (0.30, 0.0, 2.75), 27),
    ("arrival",     0.085, (-1.70, -7.6, 1.62), (0.25, 0.0, 2.30), 27),
    ("entrance",    0.165, (-0.25, -3.4, 1.62), (0.15, 3.0, 1.95), 27),
    ("entrance",    0.225, (0.00, -0.3, 1.60), (0.15, 6.0, 1.70), 26),
    ("space",       0.280, (-0.15, 1.5, 1.58), (0.15, 9.0, 1.62), 24),
    ("space",       0.335, (-0.35, 2.7, 1.56), (0.70, 9.0, 1.55), 25),
    ("collection",  0.395, (-0.45, 3.7, 1.52), (2.10, 6.2, 1.45), 31),
    ("collection",  0.455, (-0.35, 5.1, 1.48), (2.60, 6.0, 1.42), 34),
    ("collection",  0.500, (-0.10, 6.3, 1.46), (1.30, 9.6, 1.40), 32),
    ("materials",   0.545, (-0.25, 6.75, 1.38), (-1.50, 8.6, 0.95), 38),
    ("materials",   0.600, (-1.00, 7.05, 1.18), (-1.75, 8.5, 0.82), 46),
    ("materials",   0.645, (-0.40, 7.75, 1.30), (-2.00, 9.0, 1.02), 40),
    ("accessories", 0.690, (-0.45, 9.2, 1.46), (-4.60, 11.0, 1.22), 34),
    ("accessories", 0.740, (-2.15, 10.6, 1.42), (-5.20, 11.3, 1.18), 36),
    ("stillness",   0.785, (-1.55, 12.2, 1.46), (0.60, 16.6, 1.05), 29),
    ("stillness",   0.835, (-1.20, 13.4, 1.36), (1.75, 16.2, 0.78), 34),
    ("stillness",   0.870, (-1.05, 13.5, 1.36), (1.60, 17.0, 0.95), 33),
    ("orchestra",   0.915, (-0.70, 13.6, 1.42), (0.10, 20.9, 1.72), 28),
    ("orchestra",   0.945, (-0.45, 14.1, 1.45), (0.05, 20.9, 1.82), 28),
    ("finale",      1.000, (-0.35, 10.2, 1.62), (0.10, 20.0, 1.62), 24),
]


def _spline(ts, vs, t):
    """Cubic Hermite with finite-difference tangents: smooth in both directions."""
    n = len(ts)
    slopes = []
    for i in range(n):
        if i in (0, n - 1):
            slopes.append(vs[0] * 0.0)
        else:
            a = (vs[i] - vs[i - 1]) / (ts[i] - ts[i - 1])
            b = (vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i])
            w = (ts[i] - ts[i - 1]) / (ts[i + 1] - ts[i - 1])
            slopes.append(a * (1 - w) + b * w)
    i = max(0, min(n - 2, next((k for k in range(n - 1) if t <= ts[k + 1]), n - 2)))
    h = ts[i + 1] - ts[i]
    x = (t - ts[i]) / h
    return (vs[i] * (2 * x ** 3 - 3 * x ** 2 + 1) + slopes[i] * h * (x ** 3 - 2 * x ** 2 + x)
            + vs[i + 1] * (3 * x ** 2 - 2 * x ** 3) + slopes[i + 1] * h * (x ** 3 - x ** 2))


def pose(t):
    ts = [k[1] for k in KEYS]
    position = _spline(ts, [Vector(k[2]) for k in KEYS], t)
    target = _spline(ts, [Vector(k[3]) for k in KEYS], t)
    lens = _spline(ts, [Vector((k[4], 0, 0)) for k in KEYS], t).x
    return position, target, lens


def build():
    data = bpy.data.cameras.new("Film camera")
    data.sensor_width, data.clip_start, data.clip_end = 36, 0.05, 200
    camera = bpy.data.objects.new("Film camera", data)
    bpy.context.scene.collection.objects.link(camera)
    bpy.context.scene.camera = camera
    return camera


def apply(camera, t, portrait=False, close=False):
    position, target, lens = pose(t)
    camera.location = position
    camera.rotation_euler = (target - position).to_track_quat("-Z", "Y").to_euler()
    camera.data.sensor_fit = "VERTICAL" if portrait else "HORIZONTAL"
    if portrait:
        # Same journey, framed for 9:16 with a little more height.
        camera.data.sensor_height = 36
        camera.data.lens = lens * 0.92
    else:
        camera.data.lens = lens
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = max(1.0, (target - position).length * 0.92)
    camera.data.dof.aperture_fstop = 5.6

"""Develops linear renders into graded film frames.

    python develop.py exr/ png/ --depth depth/ --pace pace.json --dense depth-film/ [--extra exr-film/]

The full path-traced renders are the source; the film has many more frames.
Each is made by projecting the two nearest renders into the exact camera of
that frame, using its own exact depth (depth.py), and blending what each render
can see. The store is static, so this is geometrically correct for everything
except reflections and refractions, which are cross-dissolved between renders
close together. Where neither render sees enough, unseen.py asks for another.
"""
import argparse
import bisect
import json
import sys
import tempfile
from pathlib import Path

import bpy
import cv2
import numpy as np
import OpenEXR
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from affected import terrazzo_mask  # noqa: E402
from scene import camera as film  # noqa: E402
from scene.architecture import ARC_CENTER, ARC_RADIUS, ARC_SPAN  # noqa: E402
from stills import STILLS  # noqa: E402

STOPS = ((0.0, -0.35), (0.14, -0.3), (0.25, 0.3), (0.34, 0.6), (0.78, 0.6), (0.9, 0.55), (1.0, 0.65))


def exposure(t):
    """The iris opens as the camera leaves the street."""
    for (t0, e0), (t1, e1) in zip(STOPS, STOPS[1:]):
        if t <= t1:
            x = (t - t0) / (t1 - t0)
            return e0 + (e1 - e0) * x * x * (3 - 2 * x)
    return STOPS[-1][1]


def read(path, name=".Combined"):
    channels = {k: v for part in OpenEXR.File(str(path)).parts for k, v in part.channels.items()}
    if name != ".Combined":
        z = next(v for k, v in channels.items() if name in f".{k}").pixels
        return np.minimum(z.reshape(z.shape[:2]).astype(np.float32), 500)
    rgb = next(k for k in channels if ".Combined" in f".{k}")
    return channels[rgb].pixels[..., :3].astype(np.float32)


class Pose:
    def __init__(self, t, w, h, portrait, view=None):
        position, target, lens = view or film.pose(t)
        rot = np.array((target - position).to_track_quat("-Z", "Y").to_matrix(), np.float32)
        self.p, self.r = np.array(position, np.float32), rot
        self.f = lens * 0.92 / 36 * h if portrait else lens / 36 * w
        self.w, self.h = w, h
        x, y = np.meshgrid(np.arange(w, dtype=np.float32) + 0.5, np.arange(h, dtype=np.float32) + 0.5)
        self.rays = np.stack(((x - w / 2) / self.f, (h / 2 - y) / self.f, -np.ones_like(x)), -1) @ rot.T

    def points(self, z):
        return self.p + self.rays * z[..., None]

    def project(self, pts):
        q = (pts - self.p) @ self.r
        z = np.maximum(-q[..., 2], 1e-3)
        return q[..., 0] / z * self.f + self.w / 2 - 0.5, self.h / 2 - q[..., 1] / z * self.f - 0.5, z


def visibility(z, u, v, d):
    """How well a key frame with depth `z` sees points at (u, v) and distance `d`.

    Any matching depth around the sample counts: thin and slanted surfaces would
    fail a comparison with a single pixel.
    """
    kernel = np.ones((3, 3), np.uint8)
    near = cv2.remap(cv2.erode(z, kernel), u, v, cv2.INTER_NEAREST, borderValue=-1)
    far = cv2.remap(cv2.dilate(z, kernel), u, v, cv2.INTER_NEAREST, borderValue=-1)
    off = np.maximum(0, np.maximum(near - d, d - far)) / d
    return np.exp(-np.maximum(0, off - 0.005) * 80) * (near > 0), near, far


def look(source, pose, pts):
    """What one render shows at the given points: colour and trust."""
    img, z, near7 = source
    u, v, d = pose.project(pts)
    u, v = u.astype(np.float32), v.astype(np.float32)
    color = np.maximum(cv2.remap(img, u, v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), 0)
    # Up to three pixels beside a nearer object a render carries some of its
    # colour. Another render sees the same spot further from the outline.
    closest = cv2.remap(near7, u, v, cv2.INTER_NEAREST, borderValue=-1)
    return color, visibility(z, u, v, d)[0] * np.where(d > closest * 1.03, 0.02, 1)


def between(a, b, pt, depth, k, others=()):
    """Blends renders `a` and `b`, each (source, pose), into the camera `pt`.

    `depth` is the exact depth there. What neither of them sees properly is
    looked up in `others`, the next renders on either side.
    """
    pts = pt.points(depth)
    total, weight = 0, 0
    for (source, pose), share in ((a, 1 - k), (b, k)):
        color, trust = look(source, pose, pts)
        w = cv2.GaussianBlur((share * trust + 1e-4).astype(np.float32), (0, 0), 0.7)[..., None]
        total, weight = total + color * w, weight + w
    y, x = np.nonzero(weight[..., 0] < 0.1)
    if len(y) and others:
        # remap() wants a rectangle: fold the loose pixels into one.
        fold = np.resize(np.arange(len(y)), (-(-len(y) // 1000), 1000))
        for source, pose in others:
            color, trust = look(source, pose, pts[y[fold], x[fold]])
            first = lambda values: values.reshape(-1, *values.shape[2:])[:len(y)]
            w = first(trust)[:, None].astype(np.float32) * 0.5
            total[y, x] += first(color) * w
            weight[y, x] += w
    color = total / weight
    # Depth has one sample per pixel, so outlines arrive aliased: soften only those.
    kernel = np.ones((3, 3), np.uint8)
    edge = (cv2.dilate(depth, kernel) - cv2.erode(depth, kernel) > 0.04 * depth).astype(np.float32)
    edge = cv2.GaussianBlur(edge, (0, 0), 0.7)[..., None] * 0.85
    # Blurred in a compressed range, or a lamp would bleed over its neighbours.
    soft = cv2.GaussianBlur(color / (1 + color), (0, 0), 0.75)
    return color * (1 - edge) + soft / np.maximum(1 - soft, 1e-3) * edge


def match_detail(color, a, b, k):
    """Returns the fine detail that resampling took away, no more than the key frames have."""
    def squeeze(img):
        return img / (1 + img)

    def detail(img):
        return cv2.Laplacian(img.mean(axis=2), cv2.CV_32F).std()

    c = squeeze(color.astype(np.float32))
    wanted = detail(squeeze(a)) * (1 - k) + detail(squeeze(b)) * k
    fine = c - cv2.GaussianBlur(c, (0, 0), 0.8)
    for _ in range(3):
        amount = np.clip(wanted / detail(c) - 1, 0, 0.5)
        c = np.clip(c + fine * amount, 0, 0.999)
    return c / (1 - c)


def grain(color, points):
    """How much fine detail the terrazzo in a picture shows, and where it is."""
    mask = cv2.erode(terrazzo_mask(points).astype(np.uint8), np.ones((5, 5), np.uint8))
    if mask.sum() < 1500:
        return None, mask
    c = color.astype(np.float32)
    return cv2.Laplacian((c / (1 + c)).mean(axis=2), cv2.CV_32F)[mask > 0].std(), mask


def match_grain(color, points, a, b, k):
    """match_detail for the terrazzo alone.

    Its chips are only a few pixels wide, so a small difference in sharpness
    from one frame to the next, lost in the whole picture, would shimmer there.
    """
    now, mask = grain(color, points)
    if now is None or not (a or b):
        return color
    wanted = (a or b) * (1 - k) + (b or a) * k
    where = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.5)[..., None]
    for _ in range(4):
        c = color / (1 + color)
        fine = c - cv2.GaussianBlur(c, (0, 0), 0.8)
        c = np.clip(c + fine * where * np.clip(wanted / now - 1, -0.4, 0.6), 0, 0.999)
        color = c / (1 - c)
        now = grain(color, points)[0]
    return color


def projection_window(color, points):
    """Contrast for the projected orchestra only.

    Daylight on the linen washes the picture out, as it would for a real camera;
    a colourist would lift it with a tracked window. Here the window is exact:
    it is the screen's own surface.
    """
    x, y, z = points[..., 0] - ARC_CENTER[0], points[..., 1] - ARC_CENTER[1], points[..., 2]
    inside = (np.abs(np.hypot(x, y) - ARC_RADIUS) < 0.09) & (z > 0.42) & (z < 3.73) & (y > 0) & (np.abs(np.arctan2(x, y)) < ARC_SPAN)
    mask = cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 0.8)[..., None]
    luma = np.maximum(color @ np.float32((0.2126, 0.7152, 0.0722)), 1e-4)[..., None]
    pivot = 0.42
    lit = np.where(luma > pivot, pivot * (luma / pivot) ** 1.25, pivot * (luma / pivot) ** 1.9)
    graded = (lit + (color - luma) * lit / luma * 1.12) * np.float32((0.97, 1.0, 1.0))
    return color * (1 - mask) + np.maximum(graded, 0) * mask


def grade(scene, color, t, target):
    """AgX view transform through Blender's own colour management."""
    h, w = color.shape[:2]
    # A quiet lens: slight halation around practical lights and a soft vignette.
    glow = cv2.GaussianBlur(np.clip(color - 1.2, 0, 6), (0, 0), w / 90)
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    color = (color + glow * 0.10) * np.float32((0.975, 1.0, 1.06)) * (1 - 0.13 * np.clip((x * x + y * y) / 2, 0, 1) ** 1.3)[..., None]
    image = bpy.data.images.new("frame", w, h, float_buffer=True, alpha=False)
    image.colorspace_settings.name = "Linear Rec.709"
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = color[::-1]
    image.pixels.foreach_set(rgba.ravel())
    scene.view_settings.exposure = exposure(t)
    image.save_render(str(target), scene=scene)
    bpy.data.images.remove(image)


def sources(src, depth, total, extra, dense, times):
    """All full renders as (film time, image, depth), in order."""
    found = [(int(f.stem) / (total - 1), f, Path(depth) / f"{f.stem}.npz") for f in Path(src).glob("[0-9]*.exr") if "part" not in f.name]
    if extra:
        found += [(times[int(f.stem)], f, Path(dense) / f"{f.stem}.npz") for f in Path(extra).glob("[0-9]*.exr") if "part" not in f.name]
    return sorted(found)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("out")
    p.add_argument("--depth", help="depth of the renders in src")
    p.add_argument("--total", type=int, default=325)
    p.add_argument("--pace", help="written by pace.py: the film time of every frame")
    p.add_argument("--dense", help="depth of every film frame, from depth.py --pace")
    p.add_argument("--extra", help="folder with film frames rendered in full, from render.py --pace")
    p.add_argument("--frames")
    p.add_argument("--portrait", action="store_true")
    p.add_argument("--stills", action="store_true", help="develop the output of stills.py")
    a = p.parse_args()
    src, out = Path(a.src), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Base Contrast"
    if a.stills:
        for name, ((w, h), position, target, lens, _) in STILLS.items():
            f = src / f"{name}.exr"
            if f.exists():
                pose = Pose(None, w, h, h > w, (Vector(position), Vector(target), lens / (0.92 if h > w else 1)))
                grade(scene, projection_window(read(f), pose.points(read(f, ".Depth"))), 1.0, out / f"{name}.png")
        sys.exit()
    times = json.loads(Path(a.pace).read_text())["times"]
    renders = sources(src, a.depth, a.total, a.extra, a.dense, times)
    at = [r[0] for r in renders]
    lo, hi = map(int, a.frames.split(":")) if a.frames else (0, len(times))
    cache = {}

    def key(k):
        if k not in cache:
            for old in [j for j in cache if abs(j - k) > 3]:
                del cache[old]
            t, image, z = renders[k]
            img, z = read(image), np.load(z)["z"]
            view = Pose(t, img.shape[1], img.shape[0], a.portrait)
            cache[k] = (img, z, cv2.erode(z, np.ones((7, 7), np.uint8))), view, grain(img, view.points(z))[0]
        return cache[k]

    for i in range(lo, hi):
        target, t = out / f"{i:04d}.png", times[i]
        if target.exists():
            continue
        depth = np.load(Path(a.dense) / f"{i:04d}.npz")["z"]
        n = min(max(bisect.bisect_right(at, t) - 1, 0), len(at) - 2)
        k = (t - at[n]) / (at[n + 1] - at[n])
        pose = Pose(t, depth.shape[1], depth.shape[0], a.portrait)
        if min(k, 1 - k) < 1e-4:
            color = key(n + round(k))[0][0]
        else:
            a0, a1 = key(n), key(n + 1)
            others = [key(j)[:2] for j in (n - 1, n + 2) if 0 <= j < len(at)]
            color = match_detail(between(a0[:2], a1[:2], pose, depth, k, others), a0[0][0], a1[0][0], k)
            color = match_grain(color, pose.points(depth), a0[2], a1[2], k)
        grade(scene, projection_window(color, pose.points(depth)), t, target)
    print("developed", lo, hi)

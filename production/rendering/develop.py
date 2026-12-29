"""Develops linear renders into graded film frames.

    python develop.py exr/ png/ --depth depth/ --total 325 --step 3

Every `step`-th frame is a full path-traced render. Frames in between are made
by projecting both neighbouring renders into the exact in-between camera, using
exact depth (depth.py), and blending what each neighbour can see. The store is
static, so this is geometrically correct for everything except reflections and
refractions, which are cross-dissolved. Where that shows, render the in-between
frame as well: any frame found in the source folder is used as it is.
"""
import argparse
import sys
import tempfile
from pathlib import Path

import bpy
import cv2
import numpy as np
import OpenEXR

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene import camera as film  # noqa: E402

STOPS = ((0.0, -0.35), (0.14, -0.3), (0.25, 0.3), (0.34, 0.6), (0.78, 0.6), (0.9, 0.55), (1.0, 0.65))


def exposure(t):
    """The iris opens as the camera leaves the street."""
    for (t0, e0), (t1, e1) in zip(STOPS, STOPS[1:]):
        if t <= t1:
            x = (t - t0) / (t1 - t0)
            return e0 + (e1 - e0) * x * x * (3 - 2 * x)
    return STOPS[-1][1]


def read(path):
    channels = {k: v for part in OpenEXR.File(str(path)).parts for k, v in part.channels.items()}
    rgb = next(k for k in channels if ".Combined" in f".{k}")
    return channels[rgb].pixels[..., :3].astype(np.float32)


class Pose:
    def __init__(self, t, w, h, portrait):
        position, target, lens = film.pose(t)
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


def between(a, b, pa, pb, pt, depth, k):
    """`a` and `b` are (colour, depth); `depth` is the exact depth at `pt`."""
    pts = pt.points(depth)
    total, weight = 0, 0
    for (img, z), pose, share in ((a, pa, 1 - k), (b, pb, k)):
        u, v, d = pose.project(pts)
        u, v = u.astype(np.float32), v.astype(np.float32)
        color = np.maximum(cv2.remap(img, u, v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), 0)
        # Seen from this key when any depth around the sample matches: thin and
        # slanted surfaces would fail a comparison with a single pixel.
        near = cv2.remap(cv2.erode(z, np.ones((3, 3), np.uint8)), u, v, cv2.INTER_NEAREST, borderValue=-1)
        far = cv2.remap(cv2.dilate(z, np.ones((3, 3), np.uint8)), u, v, cv2.INTER_NEAREST, borderValue=-1)
        off = np.maximum(0, np.maximum(near - d, d - far)) / d
        visible = np.exp(-np.maximum(0, off - 0.005) * 80) * (near > 0)
        # Background pixels touching a foreground edge carry some of its colour.
        visible = visible * np.where((far - near > 0.04 * d) & (d > near * 1.03), 0.05, 1)
        w = cv2.GaussianBlur((share * visible + 1e-4).astype(np.float32), (0, 0), 0.7)[..., None]
        total, weight = total + color * w, weight + w
    color = total / weight
    # Depth has one sample per pixel, so outlines arrive aliased: soften only those.
    kernel = np.ones((3, 3), np.uint8)
    edge = (cv2.dilate(depth, kernel) - cv2.erode(depth, kernel) > 0.04 * depth).astype(np.float32)
    edge = cv2.GaussianBlur(edge, (0, 0), 0.7)[..., None] * 0.85
    # Blurred in a compressed range, or a lamp would bleed over its neighbours.
    soft = cv2.GaussianBlur(color / (1 + color), (0, 0), 0.75)
    return color * (1 - edge) + soft / np.maximum(1 - soft, 1e-3) * edge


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


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("out")
    p.add_argument("--depth", help="folder written by depth.py")
    p.add_argument("--total", type=int, default=325)
    p.add_argument("--step", type=int, default=3)
    p.add_argument("--frames")
    p.add_argument("--portrait", action="store_true")
    p.add_argument("--stills", action="store_true", help="develop at-*.exr files")
    a = p.parse_args()
    src, out = Path(a.src), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Base Contrast"
    if a.stills:
        for f in sorted(src.glob("at-*.exr")):
            if ".part" not in f.name:
                grade(scene, read(f), float(f.stem[3:]), out / f"{f.stem}.png")
        sys.exit()
    lo, hi = map(int, a.frames.split(":")) if a.frames else (0, a.total)
    cache = {}

    def depth(i):
        return np.load(Path(a.depth) / f"{i:04d}.npz")["z"]

    def key(i):
        if i not in cache:
            for old in [j for j in cache if abs(j - i) > a.step]:
                del cache[old]
            img = read(src / f"{i:04d}.exr")
            h, w = img.shape[:2]
            cache[i] = (img, depth(i)), Pose(i / (a.total - 1), w, h, a.portrait)
        return cache[i]

    for i in range(lo, hi):
        target, t = out / f"{i:04d}.png", i / (a.total - 1)
        if target.exists():
            continue
        i0 = i - i % a.step
        if i == i0:
            color = key(i)[0][0]
        elif (src / f"{i:04d}.exr").exists():
            color = read(src / f"{i:04d}.exr")
        else:
            (img0, p0), (img1, p1) = key(i0), key(i0 + a.step)
            color = between(img0, img1, p0, p1, Pose(t, p0.w, p0.h, a.portrait), depth(i), (i - i0) / a.step)
        grade(scene, color, t, target)
    print("developed", lo, hi)

"""Develops linear renders into graded film frames.

    python develop.py exr/ png/ --total 325 --step 3

Every `step`-th frame is a full path-traced render. Frames in between are made
by projecting both neighbouring renders into the exact in-between camera, using
the rendered depth, and blending what each neighbour can see. The store is
static, so this is geometrically correct for everything except reflections and
refractions, which are cross-dissolved.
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
    depth = next(k for k in channels if ".Depth" in f".{k}" or ".Z" in f".{k}")
    color, z = channels[rgb].pixels, channels[depth].pixels
    if z.ndim == 3:
        z = z[..., 0]
    return color[..., :3].astype(np.float32), np.minimum(z.astype(np.float32), 500)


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


def splat(src, z, dst):
    """Depth of the target view, as far as this source can see it."""
    u, v, d = dst.project(src.points(z))
    out = np.full(dst.w * dst.h, np.inf, np.float32)
    for du in (0, 1):
        for dv in (0, 1):
            x, y = np.floor(u).astype(int) + du, np.floor(v).astype(int) + dv
            ok = (x >= 0) & (x < dst.w) & (y >= 0) & (y < dst.h)
            np.minimum.at(out, (y[ok] * dst.w + x[ok]), d[ok])
    return out.reshape(dst.h, dst.w)


def between(a, b, pa, pb, pt, k):
    depth = np.minimum(splat(pa, a[1], pt), splat(pb, b[1], pt))
    holes = ~np.isfinite(depth)
    if holes.any():
        # The background, not the object in front, continues behind an edge.
        filled = np.where(holes, 0, depth)
        while holes.any():
            grown = cv2.dilate(filled, np.ones((5, 5), np.uint8))
            filled = np.where(holes, grown, filled)
            holes = filled == 0
            if not filled.any():
                break
        depth = filled
    pts = pt.points(depth)
    total, weight = 0, 0
    for (img, z), pose, share in ((a, pa, 1 - k), (b, pb, k)):
        u, v, d = pose.project(pts)
        u, v = u.astype(np.float32), v.astype(np.float32)
        color = np.maximum(cv2.remap(img, u, v, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), 0)
        seen = cv2.remap(z, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=-1)
        # Background pixels touching a foreground edge carry some of its colour.
        near = cv2.erode(z, np.ones((3, 3), np.uint8))
        clean = cv2.remap(np.where(z - near > 0.03 * z, 0.02, 1).astype(np.float32), u, v, cv2.INTER_LINEAR)
        visible = clean * np.exp(-np.maximum(0, (np.abs(seen - d) / d - 0.01)) * 60) * (seen > 0)
        w = cv2.GaussianBlur((share * visible + 1e-4).astype(np.float32), (0, 0), 0.8)[..., None]
        total, weight = total + color * w, weight + w
    return total / weight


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
                grade(scene, read(f)[0], float(f.stem[3:]), out / f"{f.stem}.png")
        sys.exit()
    lo, hi = map(int, a.frames.split(":")) if a.frames else (0, a.total)
    cache = {}

    def key(i):
        if i not in cache:
            for old in [j for j in cache if abs(j - i) > a.step]:
                del cache[old]
            img = read(src / f"{i:04d}.exr")
            h, w = img[1].shape
            cache[i] = img, Pose(i / (a.total - 1), w, h, a.portrait)
        return cache[i]

    for i in range(lo, hi):
        target, t = out / f"{i:04d}.png", i / (a.total - 1)
        if target.exists():
            continue
        i0 = i - i % a.step
        if i == i0:
            color = key(i)[0][0]
        else:
            (img0, p0), (img1, p1) = key(i0), key(i0 + a.step)
            color = between(img0, img1, p0, p1, Pose(t, p0.w, p0.h, a.portrait), (i - i0) / a.step)
        grade(scene, color, t, target)
    print("developed", lo, hi)

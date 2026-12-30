"""Finds the source renders that the terrazzo really touches, and which part of them.

    python affected.py old.blend a/ wide 0000,0003,…     and the same for new.blend, b/
    python affected.py --select a/ b/ wide depth/ regions.json [--between 138:152]

Both stores are rendered very small with the same random numbers and without
denoising. Light paths that never meet a changed object then give identical
pixels, so every remaining difference is caused by the change: seen directly,
through glass, in a reflection or as bounced light.

A render has to be made again when its exact depth map shows one of the changed
surfaces, or when it lies between two such stretches (--between) where only the
bounced light differs. The region is everything that changes by more than about
two display levels, with a margin.

Film frames rendered in full: pass pace.json as last argument of the first
command, and --pace pace.json to the second.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
SIZE = {"wide": (320, 180), "tall": (152, 270)}
COLUMNS, COLUMN_RADIUS = ((-2.75, 12.7), (3.35, 12.7)), 0.24
PLATFORM, PLATFORM_RADIUS, PLATFORM_TOP = (2.35, 5.6), 1.28, 0.09


def render(blend, out, kind, jobs):
    import bpy
    from scene import camera as film
    bpy.ops.wm.open_mainfile(filepath=str(Path(blend).resolve()))
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.samples, c.use_adaptive_sampling, c.use_denoising, c.seed = 4, False, False, 7
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 8, 3, 3, 7, 12
    c.sample_clamp_indirect, c.caustics_reflective, c.caustics_refractive = 4.0, False, False
    c.blur_glossy, c.use_light_tree = 0.6, True
    scene.render.use_persistent_data = True
    scene.render.threads_mode, scene.render.threads = "FIXED", 2
    scene.render.resolution_x, scene.render.resolution_y = SIZE[kind]
    output = scene.render.image_settings
    output.file_format, output.color_depth, output.exr_codec = "OPEN_EXR", "16", "ZIP"
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name, t in jobs:
        target = out / f"{kind}-{name}.exr"
        if target.exists():
            continue
        film.apply(scene.camera, t, kind == "tall")
        scene.camera.data.dof.use_dof = False
        scene.render.filepath = str(target)
        bpy.ops.render.render(write_still=True)


def terrazzo_mask(points):
    """Which of these points in the store lie on one of the three terrazzo surfaces."""
    x, y, z = points[..., 0], points[..., 1], points[..., 2]
    hit = np.zeros(x.shape, bool)
    for cx, cy in COLUMNS:
        hit |= (np.abs(np.hypot(x - cx, y - cy) - COLUMN_RADIUS) < 0.025) & (z > 0.08)
    r = np.hypot(x - PLATFORM[0], y - PLATFORM[1])
    hit |= (r < 1.3) & (r > 0.21) & (np.abs(z - PLATFORM_TOP) < 0.012)
    hit |= (np.abs(r - PLATFORM_RADIUS) < 0.02) & (z > 0.004) & (z < 0.1)
    return hit


def select(a, b, kind, depth, target, between=(), times=None):
    import cv2
    import OpenEXR

    from develop import Pose

    def display(path):
        channels = OpenEXR.File(str(path)).parts[0].channels
        x = np.clip(next(iter(channels.values())).pixels[..., :3].astype(np.float32), 0, 2)
        # Averaged over an area, or the noise of four samples would count as change.
        return 255 * np.clip(cv2.blur(x, (24, 24)), 0, 1) ** (1 / 2.2)

    result = {}
    for path in sorted(Path(a).glob(f"{kind}-*.exr")):
        name = path.stem[-4:]
        z = np.load(Path(depth) / f"{name}.npz")["z"]
        t = times[int(name)] if times else int(name) / 324
        seen = int(terrazzo_mask(Pose(t, z.shape[1], z.shape[0], kind == "tall").points(z)).sum())
        if seen <= 15 and int(name) not in between:
            continue
        # The film is shown about a stop brighter than the raw render.
        change = 1.35 * np.abs(display(Path(b) / path.name) - display(path)).max(-1)
        ys, xs = np.nonzero(change > 1.8)
        if not len(ys):
            continue
        h, w = change.shape
        x0, x1, y0, y1 = max(0, xs.min() - 14), min(w, xs.max() + 14), max(0, ys.min() - 14), min(h, ys.max() + 14)
        box = [x0 / w, x1 / w, 1 - y1 / h, 1 - y0 / h]
        full = (box[1] - box[0]) * (box[3] - box[2]) > 0.85
        result[name] = [0, 1, 0, 1] if full else [round(float(v), 4) for v in box]
    Path(target).write_text(json.dumps(result))
    print(len(result), "renders, together", round(sum((v[1] - v[0]) * (v[3] - v[2]) for v in result.values()), 1), "full pictures")


if __name__ == "__main__":
    if sys.argv[1] == "--select":
        a, b, kind, depth, target, *rest = sys.argv[2:]
        options = dict(zip(rest[::2], rest[1::2]))
        spans = [tuple(map(int, s.split(":"))) for s in options.get("--between", "").split(",") if s]
        times = json.loads(Path(options["--pace"]).read_text())["times"] if "--pace" in options else None
        select(a, b, kind, depth, target, {i for lo, hi in spans for i in range(lo, hi + 1)}, times)
    else:
        blend, out, kind, names = sys.argv[1:5]
        times = json.loads(Path(sys.argv[5]).read_text())["times"] if len(sys.argv) > 5 else None
        render(blend, out, kind, [(n, times[int(n)] if times else int(n) / 324) for n in names.split(",")])

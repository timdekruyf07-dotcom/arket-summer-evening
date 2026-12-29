"""Measures how the picture as a whole moves from each film frame to the next.

    python drift.py depth-film/ pace.json drift.json [--portrait]

The site uses this to move the picture along with the camera while the page is
between two frames, which keeps very slow scrolling fluid. For every step: zoom
minus one, and the shift of the centre in x and y as shares of the width, fitted
to the exact movement of the visible surfaces.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from develop import Pose  # noqa: E402


def step(z, t0, t1, portrait, every=20):
    h, w = z.shape
    a, b = Pose(t0, w, h, portrait), Pose(t1, w, h, portrait)
    points = (a.p + a.rays * z[..., None])[every // 2::every, every // 2::every]
    (u0, v0, _), (u1, v1, _) = a.project(points), b.project(points)
    x, y, dx, dy = ((q / w).ravel() for q in (u0 - w / 2, v0 - h / 2, u1 - u0, v1 - v0))
    keep = np.hypot(dx, dy) < 0.2
    weight = np.ones_like(x) * keep
    for _ in range(12):  # robust: what most of the picture does, not the average
        total = weight.sum()
        mx, my, mdx, mdy = ((weight * q).sum() / total for q in (x, y, dx, dy))
        zoom = (weight * ((x - mx) * (dx - mdx) + (y - my) * (dy - mdy))).sum() / (weight * ((x - mx) ** 2 + (y - my) ** 2)).sum()
        tx, ty = mdx - zoom * mx, mdy - zoom * my
        rest = np.hypot(dx - zoom * x - tx, dy - zoom * y - ty)
        weight = keep / np.maximum(rest, 2e-4)
    return (zoom, tx, ty), np.median(np.hypot(dx, dy)) * w, np.percentile(rest, [50, 90]) * w


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("dense")
    p.add_argument("pace")
    p.add_argument("out")
    p.add_argument("--portrait", action="store_true")
    a = p.parse_args()
    times = json.loads(Path(a.pace).read_text())["times"]
    steps, moved, rest = [], [], []
    for i in range(len(times) - 1):
        fit, m, r = step(np.load(Path(a.dense) / f"{i:04d}.npz")["z"], times[i], times[i + 1], a.portrait)
        steps.append([round(float(q), 5) for q in fit])
        moved.append(m)
        rest.append(r)
    Path(a.out).write_text(json.dumps(steps, separators=(",", ":")))
    print("movement per frame, median %.1f px; left after the shift: median %.2f, typical worst %.2f px" % (np.median(moved), *np.median(rest, axis=0)))
    print("largest shift %.4f, zoom %.4f" % (np.abs(np.array(steps)[:, 1:]).max(), np.abs(np.array(steps)[:, 0]).max()))

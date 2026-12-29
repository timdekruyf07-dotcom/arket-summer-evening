"""Decides how much scrolling each part of the camera move gets.

    python pace.py depth/ pace.json [--count 1297]

The camera keys give quiet passages and quick turns the same number of film
frames per second of film. When scrolling drives the film, that made the picture
race during turns: up to 13 pixels for every pixel scrolled. Here every part of
the route gets scroll distance for the picture movement it contains, plus a base
so that quiet passages and captions keep their time. The route is unchanged.

Writes `curve`, the film time (0-1) at evenly spaced scroll positions, and
`times`, the film time of every frame. Frames are evenly spaced in scrolling.
"""
import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))

BASE, CAPTION = 25, 60  # scroll share of a still picture, in pixels of movement
GRID = 324


def movement(folder, w=1600, h=900, step=12):
    """Median distance in pixels that the picture moves in each 1/324 of the film."""
    from develop import Pose
    out = []
    for i in range(GRID):
        z = np.load(Path(folder) / f"{i:04d}.npz")["z"][::step, ::step]
        a, b = Pose(i / GRID, w, h, False), Pose((i + 1) / GRID, w, h, False)
        pts = a.p + a.rays[::step, ::step] * z[..., None]
        (u0, v0, _), (u1, v1, _) = a.project(pts), b.project(pts)
        out.append(np.median(np.minimum(np.hypot(u1 - u0, v1 - v0), 1000)))
    return np.array(out)


def captions():
    text = (Path(__file__).resolve().parents[2] / "assets/js/cinematic/timeline.js").read_text()
    return [tuple(map(float, m)) for m in re.findall(r"text: \[([\d.]+), ([\d.]+)\]", text)]


def pace(moved, windows, count, knots=163):
    middle = (np.arange(GRID) + 0.5) / GRID
    base = np.where([any(a - 0.011 <= t <= b + 0.011 for a, b in windows) for t in middle], CAPTION, BASE)
    kernel = np.exp(-0.5 * (np.arange(-4, 5) / 1.5) ** 2)
    share = np.convolve(np.pad(base + moved, 4, "edge"), kernel / kernel.sum(), "valid")
    scroll = np.concatenate([[0], np.cumsum(share)]) / share.sum()
    curve = np.interp(np.linspace(0, 1, knots), scroll, np.linspace(0, 1, GRID + 1))
    curve[0], curve[-1] = 0, 1
    return np.round(curve, 5), _smooth(np.linspace(0, 1, knots), curve, np.linspace(0, 1, count))


def _smooth(x, y, at):
    """Monotone cubic through the knots: no sudden change of speed between frames."""
    d = np.diff(y) / np.diff(x)
    m = np.concatenate([[d[0]], 2 * d[:-1] * d[1:] / (d[:-1] + d[1:]), [d[-1]]])
    k = np.clip(np.searchsorted(x, at, "right") - 1, 0, len(x) - 2)
    h = x[k + 1] - x[k]
    s = (at - x[k]) / h
    return y[k] * (1 + 2 * s) * (1 - s) ** 2 + m[k] * h * s * (1 - s) ** 2 + y[k + 1] * s * s * (3 - 2 * s) + m[k + 1] * h * s * s * (s - 1)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("depth")
    p.add_argument("out")
    p.add_argument("--count", type=int, default=1297)
    a = p.parse_args()
    curve, times = pace(movement(a.depth), captions(), a.count)
    Path(a.out).write_text(json.dumps({"count": a.count, "curve": curve.tolist(), "times": np.round(times, 7).tolist()}))
    print(a.count, "frames, film time per frame", np.diff(times).min(), np.diff(times).max())

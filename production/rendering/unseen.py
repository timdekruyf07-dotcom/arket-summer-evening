"""Lists film frames that need a full render of their own.

    python unseen.py exr/ list.txt --depth depth/ --pace pace.json --dense depth-film/ [--extra exr-film/] [--portrait]

Counts the part of each frame that neither neighbouring render has seen, for
example wall appearing from behind a coat. Where that is too much, the worst
frame between two renders is added and its neighbourhood is judged again.
Render the result: `render.py store.blend exr-film/ --pace pace.json --list list.txt`.
"""
import argparse
import bisect
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from develop import Pose, sources, visibility  # noqa: E402


@lru_cache(4)
def load(path, t, portrait):
    z = np.load(path)["z"]
    return z, Pose(t, z.shape[1], z.shape[0], portrait)


def seen(points, render, portrait):
    z, pose = load(render[2], render[0], portrait)
    u, v, d = pose.project(points)
    return visibility(z, u.astype(np.float32), v.astype(np.float32), d)[0]


def interval(job):
    """Frames to render between two neighbouring renders, and the worst share left."""
    a, b, frames, portrait, limit = job
    if not frames:
        return [], 0
    shares = []
    for i, t, path in frames:
        z = np.load(path)["z"]
        points = Pose(t, z.shape[1], z.shape[0], portrait).points(z)[::2, ::2]
        best = np.maximum(seen(points, a, portrait), seen(points, b, portrait))
        shares.append((best < 0.3).mean() * 100)
    worst = int(np.argmax(shares))
    if shares[worst] <= limit:
        return [], shares[worst]
    i, t, path = frames[worst]
    middle = (t, None, path)
    left = interval((a, middle, frames[:worst], portrait, limit))
    right = interval((middle, b, frames[worst + 1:], portrait, limit))
    return left[0] + [i] + right[0], max(left[1], right[1])


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("list")
    p.add_argument("--depth", required=True)
    p.add_argument("--pace", required=True)
    p.add_argument("--dense", required=True)
    p.add_argument("--extra")
    p.add_argument("--total", type=int, default=325)
    p.add_argument("--above", type=float, default=0.45, help="percentage of the frame")
    p.add_argument("--portrait", action="store_true")
    p.add_argument("--workers", type=int, default=4)
    a = p.parse_args()
    times = json.loads(Path(a.pace).read_text())["times"]
    renders = sources(a.src, a.depth, a.total, a.extra, a.dense, times)
    at = [r[0] for r in renders]
    jobs = []
    for left, right in zip(renders, renders[1:]):
        frames = [(i, times[i], Path(a.dense) / f"{i:04d}.npz") for i in range(bisect.bisect_right(times, left[0]), bisect.bisect_left(times, right[0]))]
        jobs.append((left, right, frames, a.portrait, a.above))
    with ProcessPoolExecutor(a.workers) as pool:
        results = list(pool.map(interval, jobs))
    found = [i for r in results for i in r[0]]
    Path(a.list).write_text(" ".join(map(str, found)))
    print(len(found), "frames to render in full; largest unseen share left", round(max(r[1] for r in results), 2), "%")

"""Lists in-between frames that cannot be projected cleanly from their neighbours.

    python unseen.py depth/ list.txt --size 1600x900 [--portrait]

Counts the part of each frame that neither neighbouring key frame has seen, for
example wall appearing from behind a coat. Render the listed frames in full:
`render.py store.blend out/ --list list.txt`.
"""
import argparse
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from develop import Pose, visibility  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("depth")
p.add_argument("list")
p.add_argument("--size", default="1600x900")
p.add_argument("--total", type=int, default=325)
p.add_argument("--step", type=int, default=3)
p.add_argument("--above", type=float, default=0.45, help="percentage of the frame")
p.add_argument("--portrait", action="store_true")
a = p.parse_args()
w, h = map(int, a.size.split("x"))
keys, found = {}, []
for i in range(a.total):
    if i % a.step == 0:
        continue
    pose = Pose(i / (a.total - 1), w, h, a.portrait)
    points = pose.points(np.load(Path(a.depth) / f"{i:04d}.npz")["z"])[::2, ::2]
    best = 0
    for k in (i - i % a.step, i - i % a.step + a.step):
        if k not in keys:
            keys = {j: v for j, v in keys.items() if abs(j - k) <= a.step}
            keys[k] = np.load(Path(a.depth) / f"{k:04d}.npz")["z"], Pose(k / (a.total - 1), w, h, a.portrait)
        z, key = keys[k]
        u, v, d = key.project(points)
        best = np.maximum(best, visibility(z, u.astype(np.float32), v.astype(np.float32), d)[0])
    if (best < 0.3).mean() * 100 > a.above:
        found.append(i)
Path(a.list).write_text(" ".join(map(str, found)))
print(len(found), "frames to render in full")

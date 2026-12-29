"""Puts partly rendered frames (render.py --regions) back into the existing renders.

    python patch.py old-exr/ new-parts/ regions.json out/

Everything outside the region stays exactly as it was; the edge of the region is
blended over a few pixels. The store and its random numbers are otherwise the
same, so both sides of that edge differ only by a little bounced light.
"""
import json
import sys
from pathlib import Path

import numpy as np
import OpenEXR

FEATHER = 24


def ramp(n, lo, hi):
    """0 outside lo..hi, 1 inside, sloping only where the region ends inside the picture."""
    x = np.arange(n) + 0.5
    up = np.ones(n) if lo <= 0 else np.clip((x - lo - 2) / FEATHER, 0, 1)
    down = np.ones(n) if hi >= n else np.clip((hi - 2 - x) / FEATHER, 0, 1)
    w = np.minimum(up, down)
    return (w * w * (3 - 2 * w)).astype(np.float32)


if __name__ == "__main__":
    old, new, regions, out = Path(sys.argv[1]), Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text()), Path(sys.argv[4])
    out.mkdir(parents=True, exist_ok=True)
    for part in sorted(new.glob("[0-9]*.exr")):
        target = out / part.name
        if "part" in part.name or target.exists():
            continue
        base, fresh = OpenEXR.File(str(old / part.name)), OpenEXR.File(str(part))
        x0, x1, y0, y1 = regions[part.stem]
        for source, layer in zip(base.parts, fresh.parts):
            for key, channel in source.channels.items():
                if "Depth" in key:
                    continue  # the geometry has not changed
                h, w = channel.pixels.shape[:2]
                # Blender counts from below, the file from above.
                mask = ramp(h, round((1 - y1) * h), round((1 - y0) * h))[:, None] * ramp(w, round(x0 * w), round(x1 * w))[None]
                mask = mask.reshape(h, w, *[1] * (channel.pixels.ndim - 2))
                mixed = channel.pixels.astype(np.float32) * (1 - mask) + layer.channels[key].pixels.astype(np.float32) * mask
                channel.pixels = mixed.astype(channel.pixels.dtype)
        for layer in base.parts:
            layer.header["compression"] = OpenEXR.ZIP_COMPRESSION  # lossless: no second generation
        partial = target.with_suffix(".tmp")
        base.write(str(partial))
        partial.rename(target)
        print(part.stem, flush=True)

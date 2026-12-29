"""Turns developed frames into web media, posters and the manifest.

    python production/encode.py --wide png/ --tall png-tall/ --pace pace.json --drift folder/

Run from the repository root; needs ffmpeg with libvpx. Every rendition is made
twice: all frames as short video segments (see video-loader.js for the layout),
and every fourth frame as WebP for browsers that cannot decode single frames.
The site reads everything it needs to know about the media from
assets/cinematic/manifest.json.
"""
import argparse
import json
import re
import shutil
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "assets/cinematic"
# id, source, width, height, WebP quality, VP9 quality, VP9 level
RENDITIONS = [
    ("wide-1600", "wide", 1600, 900, 72, 31, "40"),
    ("wide-960", "wide", 960, 540, 66, 31, "31"),
    ("tall-608", "tall", 608, 1080, 68, 31, "31"),
    ("tall-432", "tall", 432, 768, 64, 31, "30"),
]
GOP, SEGMENT, STILL_STEP = 8, 24, 4
PRIORITY = {"arrival": "critical", "entrance": "high", "space": "high"}


def chapters():
    text = (ROOT.parent / "js/cinematic/timeline.js").read_text()
    return re.findall(r'id: "(\w+)", start: ([\d.]+), end: ([\d.]+), hold: ([\d.]+)', text)


def save(job):
    source, target, size, quality = job
    with Image.open(source) as image:
        image = image.convert("RGB")
        if image.size != size:
            image = image.resize(size, Image.LANCZOS)
        image.save(target, "WEBP", quality=quality, method=5)
    return target.stat().st_size


def video(pattern, folder, w, h, quality):
    """Encodes all frames with a key frame every GOP frames and cuts them into segments."""
    folder.mkdir(parents=True)
    raw = folder / "all.ivf"
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-framerate", "60", "-i", str(pattern),
        "-vf", f"scale={w}:{h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libvpx-vp9", "-crf", str(quality), "-b:v", "0", "-g", str(GOP), "-keyint_min", str(GOP),
        # One packet per picture, in order: no hidden or reordered frames.
        "-auto-alt-ref", "0", "-lag-in-frames", "0", "-error-resilient", "0",
        "-deadline", "good", "-cpu-used", "2", "-row-mt", "1", "-tile-columns", "2", "-threads", "4",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-color_range", "tv", str(raw),
    ], check=True)
    data, at, packets = raw.read_bytes(), 32, []
    while at < len(data):
        size = struct.unpack_from("<I", data, at)[0]
        packets.append(data[at + 12:at + 12 + size])
        at += 12 + size
    raw.unlink()
    for n in range(0, len(packets), SEGMENT):
        part = packets[n:n + SEGMENT]
        (folder / f"{n // SEGMENT:03d}.bin").write_bytes(struct.pack(f"<{len(part)}I", *map(len, part)) + b"".join(part))
    return len(packets), sum(map(len, packets))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--wide", required=True)
    p.add_argument("--tall")
    p.add_argument("--pace", required=True)
    p.add_argument("--drift", help="folder with drift-wide.json and drift-tall.json from drift.py", required=True)
    p.add_argument("--status", default="final")
    a = p.parse_args()
    sources = {"wide": sorted(Path(a.wide).glob("[0-9]*.png")), "tall": sorted(Path(a.tall).glob("[0-9]*.png")) if a.tall else []}
    frames = len(sources["wide"])
    assert (frames - 1) % STILL_STEP == 0, "the last frame must be a still as well"
    count = (frames - 1) // STILL_STEP + 1
    curve = json.loads(Path(a.pace).read_text())["curve"]
    renditions = []
    with ThreadPoolExecutor(4) as pool:
        for name, kind, w, h, quality, vp9, level in RENDITIONS:
            folder = ROOT / name
            shutil.rmtree(folder, ignore_errors=True)
            if not sources[kind]:
                continue
            assert len(sources[kind]) == frames, f"{kind} has {len(sources[kind])} frames, expected {frames}"
            folder.mkdir(parents=True)
            sizes = list(pool.map(save, [(f, folder / f"{i:04d}.webp", (w, h), quality) for i, f in enumerate(sources[kind][::STILL_STEP])]))
            clip = ROOT / "video" / name
            shutil.rmtree(clip, ignore_errors=True)
            packets, size = video(Path(getattr(a, kind)) / "%04d.png", clip, w, h, vp9)
            assert packets == frames, f"{packets} packets for {frames} frames"
            renditions.append({"id": name, "type": "image/webp", "width": w, "height": h, "aspect": "16:9" if w > h else "9:16", "path": f"{name}/{{frame}}.webp", "bytes": sum(sizes),
                               "drift": f"drift-{kind}.json",
                               "video": {"path": f"video/{name}/{{segment}}.bin", "codec": f"vp09.00.{level}.08", "bytes": size}})
            print(name, f"{sum(sizes) / 1e6:.1f} MB, {sum(sizes) / count / 1e3:.0f} kB per still; video {size / 1e6:.1f} MB")
        for kind in ("wide", "tall"):
            if sources[kind]:
                shutil.copy(Path(a.drift) / f"drift-{kind}.json", ROOT)
        (ROOT / "posters").mkdir(exist_ok=True)
        entries = []
        for name, start, end, hold in chapters():
            # Chapters are in film time, frames are evenly spaced in scrolling.
            scroll = lambda t: float(np.interp(float(t), curve, np.linspace(0, 1, len(curve))))
            frame = lambda t: round(scroll(t) * (count - 1))
            save((sources["wide"][round(scroll(hold) * (frames - 1))], ROOT / f"posters/{name}.webp", (1600, 900), 80))
            entries.append({"id": name, "frames": [frame(start), frame(end)], "poster": f"posters/{name}.webp", "priority": PRIORITY.get(name, "normal"), "fallback": f"posters/{name}.webp"})
    manifest = {
        "version": 1,
        "status": a.status,
        "sequence": {"type": "image-sequence", "count": count, "digits": 4, "pace": curve,
                     "video": {"count": frames, "gop": GOP, "segment": SEGMENT}, "renditions": renditions},
        "chapters": entries,
        "credits": {
            "origin": "Rendered for this project with Blender Cycles from an original store model",
            "licences": "docs/asset-licences.md",
        },
    }
    (ROOT / "manifest.json").write_text(re.sub(r"\[[\d.,\s]+\]", lambda m: re.sub(r"\s+", "", m[0]), json.dumps(manifest, indent=2)) + "\n")

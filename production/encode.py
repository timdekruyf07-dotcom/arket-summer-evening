"""Turns developed frames into web renditions, posters and the manifest.

    python production/encode.py --wide png/ [--tall png-tall/]

Run from the repository root. The site reads everything it needs to know about
the media from assets/cinematic/manifest.json; no code changes are needed when
frames are replaced or their number changes.
"""
import argparse
import json
import re
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "assets/cinematic"
# id, source, width, height, WebP quality
RENDITIONS = [
    ("wide-1600", "wide", 1600, 900, 72),
    ("wide-960", "wide", 960, 540, 66),
    ("tall-608", "tall", 608, 1080, 68),
    ("tall-432", "tall", 432, 768, 64),
]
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


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--wide", required=True)
    p.add_argument("--tall")
    p.add_argument("--status", default="final")
    a = p.parse_args()
    sources = {"wide": sorted(Path(a.wide).glob("[0-9]*.png")), "tall": sorted(Path(a.tall).glob("[0-9]*.png")) if a.tall else []}
    count = len(sources["wide"])
    renditions = []
    with ThreadPoolExecutor(4) as pool:
        for name, kind, w, h, quality in RENDITIONS:
            folder = ROOT / name
            shutil.rmtree(folder, ignore_errors=True)
            if not sources[kind]:
                continue
            assert len(sources[kind]) == count, f"{kind} has {len(sources[kind])} frames, expected {count}"
            folder.mkdir(parents=True)
            sizes = list(pool.map(save, [(f, folder / f"{i:04d}.webp", (w, h), quality) for i, f in enumerate(sources[kind])]))
            renditions.append({"id": name, "type": "image/webp", "width": w, "height": h, "aspect": "16:9" if w > h else "9:16", "path": f"{name}/{{frame}}.webp", "bytes": sum(sizes)})
            print(name, f"{sum(sizes) / 1e6:.1f} MB, {sum(sizes) / count / 1e3:.0f} kB per frame")
        (ROOT / "posters").mkdir(exist_ok=True)
        entries = []
        for name, start, end, hold in chapters():
            frame = lambda x: round(float(x) * (count - 1))
            save((sources["wide"][frame(hold)], ROOT / f"posters/{name}.webp", (1600, 900), 80))
            entries.append({"id": name, "frames": [frame(start), frame(end)], "poster": f"posters/{name}.webp", "priority": PRIORITY.get(name, "normal"), "fallback": f"posters/{name}.webp"})
    manifest = {
        "version": 1,
        "status": a.status,
        "sequence": {"type": "image-sequence", "count": count, "digits": 4, "renditions": renditions},
        "chapters": entries,
        "credits": {
            "origin": "Rendered for this project with Blender Cycles from an original store model",
            "licences": "docs/asset-licences.md",
        },
    }
    (ROOT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

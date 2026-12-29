"""Renders frames of the film with Cycles.

    python render.py store.blend out/ --frames 0:288 --total 288 --size 1600x900 --samples 48
    python render.py store.blend out/ --at 0,0.28,0.45      (stills at film positions)

Frames are stored as linear EXR with depth; develop.py turns them into images.
Existing files are skipped, so an interrupted job can simply be restarted.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene import camera as film  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("blend")
p.add_argument("out")
p.add_argument("--at")
p.add_argument("--frames", default="0:1")
p.add_argument("--total", type=int, default=325)
p.add_argument("--size", default="1600x900")
p.add_argument("--samples", type=int, default=16)
p.add_argument("--threads", type=int, default=0)
p.add_argument("--portrait", action="store_true")
p.add_argument("--step", type=int, default=1)
p.add_argument("--list", help="file with frame numbers, from unseen.py")
p.add_argument("--pace", help="pace.json: --list then holds frames of the finished film")
p.add_argument("--regions", help="regions.json from affected.py: render only the changed part of each frame")
a = p.parse_args()

bpy.ops.wm.open_mainfile(filepath=str(Path(a.blend).resolve()))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
c = scene.cycles
c.device, c.samples, c.use_adaptive_sampling, c.adaptive_threshold = "CPU", a.samples, True, 0.02
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes, c.denoising_prefilter = "RGB_ALBEDO_NORMAL", "ACCURATE"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 8, 3, 3, 7, 12
c.sample_clamp_indirect, c.sample_clamp_direct = 4.0, 0.0
c.caustics_reflective = c.caustics_refractive = False
c.blur_glossy, c.seed, c.use_light_tree = 0.6, 7, True
scene.render.use_persistent_data = True
scene.render.threads_mode = "FIXED" if a.threads else "AUTO"
if a.threads:
    scene.render.threads = a.threads
w, h = map(int, a.size.split("x"))
scene.render.resolution_x, scene.render.resolution_y = w, h
scene.view_layers[0].use_pass_z = True
output = scene.render.image_settings
output.media_type = "MULTI_LAYER_IMAGE"
output.file_format, output.color_depth, output.exr_codec = "OPEN_EXR_MULTILAYER", "16", "DWAA"
out = Path(a.out)
out.mkdir(parents=True, exist_ok=True)

if a.at:
    jobs = [(f"at-{float(t):.3f}", float(t)) for t in a.at.split(",")]
elif a.list:
    times = json.loads(Path(a.pace).read_text())["times"] if a.pace else [i / (a.total - 1) for i in range(a.total)]
    jobs = [(f"{int(i):04d}", times[int(i)]) for i in Path(a.list).read_text().split()]
else:
    lo, hi = map(int, a.frames.split(":"))
    jobs = [(f"{i:04d}", i / (a.total - 1)) for i in range(lo, min(hi, a.total), a.step)]


print("ready", flush=True)
for name, t in jobs:
    target = out / f"{name}.exr"
    if target.exists():
        continue
    start = time.time()
    film.apply(scene.camera, t, a.portrait)
    if a.regions:
        # The same random numbers per pixel as in a full render; patch.py puts it back.
        box = json.loads(Path(a.regions).read_text())[name]
        scene.render.use_border, scene.render.use_crop_to_border = True, False
        scene.render.border_min_x, scene.render.border_max_x, scene.render.border_min_y, scene.render.border_max_y = box
    partial = out / f"{name}.part.exr"
    scene.render.filepath = str(partial)
    bpy.ops.render.render(write_still=True)
    partial.rename(target)
    print(f"{name} {time.time() - start:.1f}s", flush=True)

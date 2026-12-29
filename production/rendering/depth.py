"""Exact depth for every film frame, with clear glazing left out.

    python depth.py store.blend depth/ --frames 0:325 [--portrait]
    python depth.py store.blend depth/ --pace pace.json --every 0/3 --threads 2

A path-traced depth pass is unusable behind windows: whether a ray reflects off
or passes through the pane is random. develop.py needs what lies behind it.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import bpy
import numpy as np
import OpenEXR

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene import camera as film  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument("blend")
p.add_argument("out")
p.add_argument("--frames", default="0:325")
p.add_argument("--total", type=int, default=325)
p.add_argument("--size", default="1600x900")
p.add_argument("--portrait", action="store_true")
p.add_argument("--pace", help="pace.json: depth for the frames of the film instead of an even grid")
p.add_argument("--every", default="0/1", help="worker/workers, to share the frames between processes")
p.add_argument("--threads", type=int, default=0)
a = p.parse_args()

bpy.ops.wm.open_mainfile(filepath=str(Path(a.blend).resolve()))
scene = bpy.context.scene
for o in list(scene.objects):
    if o.type == "LIGHT" or any(m.material and m.material.name.startswith("Window glass") for m in o.material_slots):
        bpy.data.objects.remove(o)
scene.world = None
for material in bpy.data.materials:
    tree = material.node_tree
    if not tree or any(n.type == "BSDF_TRANSPARENT" or (n.type == "BSDF_PRINCIPLED" and (n.inputs["Alpha"].is_linked or n.inputs["Alpha"].default_value < 1)) for n in tree.nodes):
        continue  # leaves and the like: their outline is in the material
    output = next((n for n in tree.nodes if n.type == "OUTPUT_MATERIAL"), None)
    if output:  # nothing else about the material matters for depth
        tree.links.new(tree.nodes.new("ShaderNodeEmission").outputs[0], output.inputs["Surface"])
scene.render.engine = "CYCLES"
c = scene.cycles
c.samples, c.use_adaptive_sampling, c.use_denoising = 1, False, False
c.max_bounces = c.diffuse_bounces = c.glossy_bounces = c.transmission_bounces = 0
c.transparent_max_bounces, c.filter_width = 12, 0.01
scene.render.use_persistent_data = True
if a.threads:
    scene.render.threads_mode, scene.render.threads = "FIXED", a.threads
scene.render.use_compositing = False
scene.render.resolution_x, scene.render.resolution_y = map(int, a.size.split("x"))
scene.view_layers[0].use_pass_z = True
o = scene.render.image_settings
o.media_type = "MULTI_LAYER_IMAGE"
o.file_format, o.color_depth, o.exr_codec = "OPEN_EXR_MULTILAYER", "32", "ZIP"
out = Path(a.out)
out.mkdir(parents=True, exist_ok=True)
worker, workers = map(int, a.every.split("/"))
if a.pace:
    jobs = list(enumerate(json.loads(Path(a.pace).read_text())["times"]))
else:
    lo, hi = map(int, a.frames.split(":"))
    jobs = [(i, i / (a.total - 1)) for i in range(lo, min(hi, a.total))]
for i, t in jobs[worker::workers]:
    target = out / f"{i:04d}.npz"
    if target.exists():
        continue
    start = time.time()
    film.apply(scene.camera, t, a.portrait)
    raw = out / f"raw{worker}.exr"
    scene.render.filepath = str(raw)
    bpy.ops.render.render(write_still=True)
    channels = {k: v for part in OpenEXR.File(str(raw)).parts for k, v in part.channels.items()}
    z = channels[next(k for k in channels if ".Depth" in f".{k}" or ".Z" in f".{k}")].pixels
    done = time.time()
    np.savez_compressed(target, z=np.minimum(z.reshape(z.shape[:2]).astype(np.float32), 500))
    print(f"{i:04d} {time.time() - start:.1f}s, of which saving {time.time() - done:.1f}s", flush=True)

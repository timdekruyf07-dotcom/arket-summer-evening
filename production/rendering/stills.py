"""Editorial stills for the page: python stills.py store.blend out/ [name …]

Uses the film's store and light, with its own camera positions. Writes linear
EXR with depth; `develop.py out/ png/ --stills` finishes them like the film.
"""
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))

# name: size, position, target, lens, f-stop
STILLS = {
    "concept-light": ((1000, 1250), (-0.9, 14.0, 1.5), (1.35, 16.1, 0.42), 40, 4.0),
    "interior-counter": ((1440, 960), (-1.55, 0.95, 1.55), (-4.1, 3.5, 0.95), 30, 5.6),
    "interior-rail": ((1440, 960), (3.75, 2.55, 1.5), (5.75, 5.6, 1.25), 30, 5.6),
    "interior-fitting": ((1440, 960), (0.4, 9.0, 1.5), (4.6, 10.3, 1.4), 32, 5.6),
    "interior-lounge": ((1440, 960), (1.0, 14.0, 1.45), (-3.6, 17.4, 0.95), 30, 5.6),
    "collection-detail": ((1000, 1250), (-0.75, 5.2, 1.5), (2.3, 5.75, 1.32), 60, 2.8),
    "music": ((1920, 1080), (2.6, 12.6, 1.6), (-0.6, 20.0, 1.75), 30, 5.6),
    "material-oak": ((640, 800), (-2.55, -1.75, 0.85), (-3.0, -0.95, 0.3), 45, 4.0),
    "material-travertine": ((640, 800), (-1.75, 7.6, 1.15), (-2.2, 8.4, 0.72), 50, 4.0),
    "material-linen": ((640, 800), (5.35, 2.55, 1.35), (5.6, 3.35, 1.15), 55, 4.0),
    "material-glass": ((640, 800), (-1.25, 7.65, 0.98), (-1.73, 8.27, 0.75), 60, 2.8),
    "material-steel": ((640, 800), (-2.75, 9.6, 1.1), (-3.8, 10.5, 0.6), 50, 4.0),
    "material-velvet": ((640, 800), (0.9, 15.2, 1.15), (2.5, 16.6, 0.58), 55, 2.8),
}

if __name__ == "__main__":
    bpy.ops.wm.open_mainfile(filepath=str(Path(sys.argv[1]).resolve()))
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    scene, camera = bpy.context.scene, bpy.context.scene.camera
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.samples = int(next((a[10:] for a in sys.argv if a.startswith("--samples=")), 40))
    scale = float(next((a[8:] for a in sys.argv if a.startswith("--scale=")), 1))
    c.adaptive_threshold, c.use_denoising, c.denoiser = 0.02, True, "OPENIMAGEDENOISE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 8, 3, 3, 7, 12
    c.sample_clamp_indirect, c.caustics_reflective, c.caustics_refractive, c.use_light_tree = 4.0, False, False, True
    scene.render.use_persistent_data = True
    output = scene.render.image_settings
    output.media_type = "MULTI_LAYER_IMAGE"
    output.file_format, output.color_depth, output.exr_codec = "OPEN_EXR_MULTILAYER", "16", "DWAA"
    scene.view_layers[0].use_pass_z = True
    names = [a for a in sys.argv[3:] if not a.startswith("--")] or list(STILLS)
    for name in names:
        target = out / f"{name}.exr"
        if target.exists():
            continue
        start = time.time()
        (w, h), position, look, lens, stop = STILLS[name]
        scene.render.resolution_x, scene.render.resolution_y = int(w * scale), int(h * scale)
        camera.location = position
        aim = Vector(look) - Vector(position)
        camera.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
        camera.data.sensor_fit, camera.data.sensor_height, camera.data.sensor_width = ("VERTICAL" if h > w else "HORIZONTAL"), 36, 36
        camera.data.lens = lens
        camera.data.dof.use_dof, camera.data.dof.focus_distance, camera.data.dof.aperture_fstop = True, aim.length, stop
        partial = out / f"{name}.part.exr"
        scene.render.filepath = str(partial)
        bpy.ops.render.render(write_still=True)
        partial.rename(target)
        print(f"{name} {time.time() - start:.1f}s", flush=True)

"""Builds the complete store and saves it as one .blend file.

    python build.py store.blend
"""
import sys
import time
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scene import architecture, camera, furnishing, lighting  # noqa: E402

if __name__ == "__main__":
    start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    architecture.build()
    furnishing.build()
    lighting.build()
    camera.build()
    Path(sys.argv[1]).resolve().parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[1]).resolve()), compress=True)
    print(f"built {len(bpy.data.objects)} objects in {time.time() - start:.0f}s")

# Making the film

Only needed to change the store or the camera. The website does not use this folder.

**Requirements:** Python 3.13 with `bpy` 5.3, `numpy`, `opencv-python-headless`, `OpenEXR`, `pillow` (and `mido` plus FluidSynth for the music). A graphics card is optional; everything here was rendered on four CPU cores.

```bash
cd production/rendering
python build.py ../work/store.blend
python render.py ../work/store.blend ../work/wide --step 3
python depth.py ../work/store.blend ../work/wide-depth
python unseen.py ../work/wide-depth ../work/wide.txt
python render.py ../work/store.blend ../work/wide --list ../work/wide.txt
python develop.py ../work/wide ../work/wide-png --depth ../work/wide-depth
python render.py ../work/store.blend ../work/tall --step 3 --portrait --size 608x1080
python depth.py ../work/store.blend ../work/tall-depth --portrait --size 608x1080
python unseen.py ../work/tall-depth ../work/tall.txt --portrait --size 608x1080
python render.py ../work/store.blend ../work/tall --list ../work/tall.txt --portrait --size 608x1080
python develop.py ../work/tall ../work/tall-png --depth ../work/tall-depth --portrait
python stills.py ../work/store.blend ../work/stills
python develop.py ../work/stills ../work/stills --stills
cd ../.. && python production/encode.py --wide production/work/wide-png --tall production/work/tall-png
```

| File | Role |
|---|---|
| `scene/architecture.py`, `furnishing.py`, `nature.py` | The store, in metres; x right, y into the store, z up |
| `scene/materials.py` | All surfaces |
| `scene/lighting.py` | Evening sun, sky, shop lighting |
| `scene/camera.py` | **The camera route.** One line per key: chapter, moment, position, target, lens |
| `render.py` | Path-traced key frames, linear EXR with depth. Can be stopped and restarted |
| `depth.py` | Exact depth for every frame, with window glass left out |
| `unseen.py` | Finds in-between frames that need a full render |
| `develop.py` | In-between frames, exposure and colour |
| `garment-patterns.mjs`, `garments.py` | Patterns and cloth simulation; results are in `data/` |

**In-between frames.** Every third frame is rendered. The two in between are projected from both neighbours using exact depth and the exact camera; reflections are blended, not recomputed. Where the camera passes something closely, neither neighbour has seen what appears behind it: `unseen.py` finds those frames and they are rendered in full. With a faster machine, use `--step 1` in `render.py` to render every frame. Of the 325 frames, 185 are rendered in full for wide screens and 182 for portrait. Resampling costs some sharpness, so `match_detail` brings each projected frame to the sharpness of its neighbours; otherwise the picture would flicker.

**The projected orchestra** gets its contrast back in `develop.py` (`projection_window`): daylight washes it out in the render. The window follows the geometry of the screen, so nothing else changes.

**Check a new camera route first** at low cost: `render.py … --frames 0:41 --total 41 --step 1 --samples 8 --size 480x270`.

**Higher quality:** raise `--samples` (16 used here) and `--size`; add the size to `RENDITIONS` in `encode.py`.

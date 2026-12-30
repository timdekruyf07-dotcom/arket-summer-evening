# Making the film

Only needed to change the store or the camera. The website does not use this folder.

**Requirements:** Python 3.13 with `bpy` 5.3, `numpy`, `opencv-python-headless`, `OpenEXR`, `pillow` (and `mido` plus FluidSynth for the music). A graphics card is optional; everything here was rendered on four CPU cores.

```bash
cd production/rendering
python build.py ../work/store.blend

# 1. Renders on an even grid, and their depth
python render.py ../work/store.blend ../work/wide --step 3
python depth.py ../work/store.blend ../work/wide-depth

# 2. How the camera's journey is spread over the scroll distance
python pace.py ../work/wide-depth ../work/pace.json --count 1297

# 3. Exact depth of every film frame; what the renders have not seen is rendered in full
python depth.py ../work/store.blend ../work/wide-dense --pace ../work/pace.json
python unseen.py ../work/wide ../work/wide.txt --depth ../work/wide-depth --pace ../work/pace.json --dense ../work/wide-dense
python render.py ../work/store.blend ../work/wide-extra --pace ../work/pace.json --list ../work/wide.txt

# 4. The film, and how the picture drifts from each frame to the next
mkdir -p ../work/drift
python develop.py ../work/wide ../work/wide-png --depth ../work/wide-depth --pace ../work/pace.json --dense ../work/wide-dense --extra ../work/wide-extra
python drift.py ../work/wide-dense ../work/pace.json ../work/drift/drift-wide.json

# Portrait: repeat 1, 3 and 4 with "tall" for "wide", --portrait, and --size 608x1080 for render.py and depth.py
python stills.py ../work/store.blend ../work/stills
python develop.py ../work/stills ../work/stills --stills
cd ../.. && python production/encode.py --wide production/work/wide-png --tall production/work/tall-png --pace production/work/pace.json --drift production/work/drift
```

| File | Role |
|---|---|
| `scene/architecture.py`, `furnishing.py`, `nature.py` | The store, in metres; x right, y into the store, z up |
| `scene/materials.py` | All surfaces |
| `scene/lighting.py` | Evening sun, sky, shop lighting |
| `scene/camera.py` | **The camera route.** One line per key: chapter, moment, position, target, lens |
| `render.py` | Path-traced key frames, linear EXR with depth. Can be stopped and restarted |
| `depth.py` | Exact depth for every frame, with window glass left out |
| `pace.py` | Spreads the journey over the scroll distance so the picture moves evenly |
| `unseen.py` | Finds in-between frames that need a full render |
| `develop.py` | In-between frames, exposure and colour |
| `affected.py`, `patch.py` | After a local change: which renders it touches, and putting partly rendered pictures back. Example: [terrazzo](../docs/terrazzo.md) |
| `drift.py` | Movement of the picture from each frame to the next, for the site |
| `garment-patterns.mjs`, `garments.py` | Patterns and cloth simulation; results are in `data/` |

**In-between frames.** The film has 1,297 frames. The renders lie on an even grid of 325 moments, of which 185 (wide) and 182 (portrait) are rendered; 16 and 9 film frames are rendered in addition. All others are projected from the renders on either side, using the exact depth of the frame itself and the exact camera, so nothing is guessed about shapes or outlines. Reflections and highlights are blended, not recomputed. Pixels next to an outline are taken from the render that sees them best; what neither has seen is looked up in the next render on either side, and `unseen.py` lists frames where more than 0.45% of the picture would still be missing. Those are rendered in full. `match_detail` keeps sharpness constant, otherwise the picture would flicker.

**Changing one thing.** A new material does not need a new film. `affected.py` finds the renders that change and which part of them, `render.py --regions` renders only that, and `encode.py --only-wide … --only-tall …` replaces only the segments concerned. [docs/terrazzo.md](../docs/terrazzo.md) has the commands.

**Pace.** `pace.py` measures how far the picture moves along the route and spreads the frames so that each moves about the same distance. Film time and scroll distance therefore differ; the curve is stored in the manifest. The route itself is unchanged.

**The projected orchestra** gets its contrast back in `develop.py` (`projection_window`): daylight washes it out in the render. The window follows the geometry of the screen, so nothing else changes.

**Check a new camera route first** at low cost: `render.py … --frames 0:41 --total 41 --step 1 --samples 8 --size 480x270`.

**Higher quality:** raise `--samples` (16 used here) and `--size`; add the size to `RENDITIONS` in `encode.py`.

# Terrazzo: lounge columns and drum platform

One material, on exactly three objects. Geometry, position, bevels, light and camera are unchanged.

| Object in Blender | What it is | Before | Now | Defined in |
|---|---|---|---|---|
| `Lounge column left` (was `Round column`) | Column at x −2.75, y 12.7; radius 0.24 m | `Plaster #eee6d9` | `Terrazzo grey` | `scene/architecture.py` |
| `Lounge column right` (was `Round column.001`) | Column at x 3.35, y 12.7; radius 0.24 m | `Plaster #eee6d9` | `Terrazzo grey` | `scene/architecture.py` |
| `Drum platform` | Round platform under the rose drum; radius 1.28 m, 9 cm high | `Travertine` | `Terrazzo grey` | `scene/furnishing.py` |

These are the only two columns of this kind in the store, so they are also the ones seen from the entrance, beside the fitting rooms and near the garden windows. Their travertine feet are separate objects and stay travertine. The cream plaster and the travertine still exist and are untouched on everything else.

## The material

`terrazzo()` in `scene/materials.py`. It is a solid material: the chips exist in three dimensions and the surface cuts through them, as when real terrazzo is ground.

* **Scale:** world metres, the same on all three objects. Chips are mostly 3–12 mm, the largest about 18 mm.
* **No seams, repeats or stretching:** there is no picture wrapped around the object. A chip on the edge of the platform continues from the top into the side.
* **Chips:** six layers of irregular cells, from sand to the largest stones. Each cell gets a colour, a tone and a size by chance; most stay cement.
* **Colours:** warm grey cement; charcoal, off-white, cream, several greys, a few sand and rust chips.
* **Finish:** honed. Roughness 0.46 in the cement, 0.38 in the stones; bump 0.6 mm at 10%. The outline does not change.

**Matched to the reference.** The proportions were set by measuring the supplied photo (at an assumed 1.9 mm per pixel) and a flat sample of the material in the same way. With the cement in the colour of the photo:

| | Reference | Material |
|---|---|---|
| Average colour (sRGB) | 157, 151, 144 | 156, 150, 143 |
| Dark chips, share of the surface | 4.0% | 3.8% |
| Light chips (brighter than 195) | 2.6% | 2.7% |
| Sand and rust chips | 0.2% | 0.4% |
| Median and largest dark chip | 3.4 and 8.8 px | 3.2 and 8.3 px |

In the warm, dim evening light that colour looked like dark concrete, above all on the shaded right column. The cement and the grey and light chips were therefore made lighter (average 172, 166, 159); the dark and rust chips and all sizes stayed the same. Light and grading were not touched.

**Rights.** The reference photo was only looked at and measured. It is not in this repository and no part of it is in the material. The material is original work for this project; no texture was downloaded.

## Before and after

![The two columns, before and after](images/terrazzo-columns.webp)

![The rose display on its platform, before and after](images/terrazzo-platform.webp)

![The wider interior, before and after](images/terrazzo-interior.webp)

![Close views of a column and of the platform edge](images/terrazzo-close.webp)

## What was made again

The renders to replace were found by calculation, not by eye (`production/rendering/affected.py`). Old and new store were rendered small with identical random numbers, so every difference shows what the change touches: directly, through glass, in reflections and as bounced light. The exact depth maps then tell which pictures show one of the three objects.

| | Wide | Portrait |
|---|---|---|
| Path-traced renders, reused as they were | 53 of 201 | 71 of 191 |
| Path-traced renders, made again | 148 (34 only in the changed part) | 120 (51 only in the changed part) |
| Film frames, made again | 910: 0–771 and 899–1036 | 840: 0–740, 915–922 and 924–1014 |
| Film frames, unchanged | 387 | 457 |
| Video segments of 24 frames, encoded again | 40 of 55, twice (1600 and 960) | 36 of 55, twice (608 and 432) |
| Stills for browsers without video decoding | 228 of 325, twice | 211 of 325, twice |

* Renders on the even grid: wide 0–209 and 244–248, portrait 0–201 and 244–247. Every film frame that uses one of them, or a neighbour of one, was developed again.
* Posters: arrival, entrance, space, collection, materials. The other four do not show the objects.
* Images on the page: `collection-detail` (platform), `material-travertine` (a column out of focus behind it), `material-steel` and `material-glass` (their reflections). In the other nine the largest change of light was 5 of 255 levels in a small area; they were left alone.
* All other files are byte for byte the same. So are the pace, the drift files and all code of the site.

**Left as it was on purpose.** Grey stone reflects less warm light than cream. Where none of the objects is in view, the room would be about 1 level of 255 darker (at most 5 in one small spot, on the accessory shelves). That is not visible, and the renders there were kept.

`docs/images/in-between-frames.webp` still shows a cream column: it belongs to an earlier comparison of methods, with its own measurements.

## Settings

As for the rest of the film: Cycles, 16 samples, OpenImageDenoise, 1600 × 900 and 608 × 1080; VP9 quality 31, a key frame every 8 frames.

One step was added. The chips are only a few pixels wide, and frames projected from a render came out slightly softer or sharper than their neighbours: up to 10% on the platform, which could shimmer. `match_grain` in `develop.py` gives the terrazzo the same sharpness in every frame. The variation went from 3.7% to about 1%.

## Doing it again

A new camera position needs nothing special: `python build.py store.blend` builds the store with the terrazzo in place. To repeat the replacement in an existing film (portrait: `tall`, `--portrait`, `--size 608x1080`):

```bash
cd production/rendering
python build.py ../work/new.blend
python affected.py ../work/old.blend ../work/a wide 0000,0003,…       # numbers of the renders in work/wide
python affected.py ../work/new.blend ../work/b wide 0000,0003,…
python affected.py --select ../work/a ../work/b wide ../work/wide-depth ../work/regions.json --between 138:152
python -c "import json; print(*json.load(open('../work/regions.json')))" > ../work/list.txt
python render.py ../work/new.blend ../work/parts --list ../work/list.txt --regions ../work/regions.json
python patch.py ../work/wide ../work/parts ../work/regions.json ../work/wide-new
# copy the unchanged renders to wide-new, do the same for wide-extra, develop the frames around them, then
cd ../.. && python production/encode.py --wide … --tall … --pace … --drift … --only-wide 0:771,899:1036 --only-tall 0:740,915:922,924:1014
```

The film was rendered from the store file of the published version with only the three materials replaced, so that new and old frames match exactly. That file is one small step older than the source: `build.py` gives the round handbag on the shelf a slightly flatter underside.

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

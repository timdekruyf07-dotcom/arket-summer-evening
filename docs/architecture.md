# Architecture

A static page without build step, framework or WebGL. `index.html` contains all copy; scripts only add the film.

```
index.html                       copy, chapters, editorial sections
assets/js/edition.js             film or still edition, before first paint
assets/js/main.js                starts and switches editions
assets/js/sound.js               optional music
assets/js/cinematic/
  timeline.js                    the film as data: chapters, holds, captions, focus
  scroll-controller.js           scroll position → eased progress
  media-controller.js            picks a rendition, connects loader and canvas
  frame-loader.js                prioritised loading, decoded-frame window
  canvas-renderer.js             cover-fit drawing with a focus point
  chapters.js                    captions, chapter navigation, progress line
  accessibility.js               motion preference
  film.js                        assembles the above
assets/cinematic/manifest.json   media description (generated)
production/                      everything needed to make the media again
```

## How a scroll becomes a picture

The film section is 15 screens tall (13 in portrait) with a sticky stage. Its scroll offset is a number from 0 to 1. The displayed progress eases towards that number (time constant 110 ms), so mouse wheel steps read as a steady camera; when scrolling stops, the picture stops. Frame, captions, navigation and shade are pure functions of progress, which is why everything also works backwards. Scrolling itself is never intercepted.

## Loading

1. The arrival poster is preloaded and shown at once.
2. Frames around the playhead load first, in the direction of travel.
3. Then every 32nd and 16th frame of the whole film, so any jump lands near a real picture.
4. Then up to 110 frames ahead.

Compressed files stay in memory; at most 28 decoded frames do (16 on devices reporting 4 GB or less). A frame that fails is retried twice; meanwhile the nearest one is shown. With data saver or a 2G/3G connection the smallest rendition is used at every third frame. Below 5 Mbit/s the smallest rendition is used with all frames.

When someone scrolls faster than the device decodes, the loader aims ahead of the playhead and decodes every second, third or later frame (`strideFor`, `decodeWindow`). The exact frame follows as soon as scrolling slows down. Drawing happens at most once per screen refresh, and only when the picture changes.

## Fallbacks

| Situation | Result |
|---|---|
| `prefers-reduced-motion`, or "Show as still images" | Illustrated chapters in normal page flow |
| No JavaScript | The same illustrated chapters |
| Manifest or media missing | The same, automatically |

## Changing things

- **Text or alt text:** `index.html`.
- **Timing of chapters and captions:** `timeline.js`. The unit tests check for gaps and overlap.
- **Other footage:** replace the frames and run `production/encode.py`; the frame count is read from the manifest.

## Why an image sequence

See the measurements in [testing.md](testing.md#image-sequence-or-video).

## What was replaced

The real-time Three.js store, its controls and its interface were removed. The previous version remains in the git history (`a28e0b7`). Editorial copy was kept.

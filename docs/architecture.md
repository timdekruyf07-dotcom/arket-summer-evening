# Architecture

A static page without build step, framework or WebGL. `index.html` contains all copy; scripts only add the film.

```
index.html                       copy, chapters, editorial sections
assets/js/edition.js             film or still edition, before first paint
assets/js/main.js                starts and switches editions
assets/js/sound.js               optional music
assets/js/cinematic/
  timeline.js                    the film as data: chapters, holds, captions, focus
  scroll-controller.js           scroll position → smoothed progress
  media-controller.js            picks a rendition, connects page and player
  player-worker.js               runs the player on its own thread
  player.js                      loader + canvas; moves a frame along with the camera
  video-loader.js                video segments, exact frames in both directions
  frame-loader.js                still images, for browsers without WebCodecs
  canvas-renderer.js             cover-fit drawing with a focus point
  chapters.js                    captions, chapter navigation, progress line
  accessibility.js               motion preference
  film.js                        assembles the above
assets/cinematic/manifest.json   media description (generated)
production/                      everything needed to make the media again
```

## How a scroll becomes a picture

1. **Scroll → place.** The film section is 19 screens tall (16 in portrait) with a sticky stage. Its scroll offset is a number from 0 to 1. Scrolling itself is never intercepted.
2. **Smoothing.** The displayed place follows with a critically damped spring (`follow`): 50 ms behind while scrolling, at rest about 0.2 seconds after it, never past the resting place, and the same at every refresh rate.
3. **Pace.** `createPace` converts scroll distance into film time. The camera's journey is spread so that the picture moves evenly; chapters and captions are written in film time and convert back for navigation.
4. **Frame.** The film has 1,297 frames at equal scroll distances. The player shows the nearest one.
5. **In between.** Scrolling slowly, a frame would still stay on screen for several refreshes. The frame therefore shifts and zooms by a few pixels towards the next one, along the measured movement of the camera (`drift-*.json`, `driftBetween`). It is one picture, not a blend of two. The canvas leaves 0.7% of the picture outside each edge for this.

Frame, captions, navigation and shade are pure functions of the place, which is why everything also works backwards.

## Threads

The player runs in a worker with an `OffscreenCanvas`: loading, decoding, copying and drawing do not touch the page's thread. The page only sends the place in the film. If that is unsupported or fails to start, the same `Player` runs on the page.

## Loading and decoding

The film is VP9 video in files of 24 frames (custom layout, see `video-loader.js`), with an independent frame every 8. `VideoDecoder` (WebCodecs) returns exactly the frame asked for, so any frame is at most 8 decoding steps away, forwards or backwards. No `<video>` element is involved and nothing plays by itself.

- Files are fetched three at a time: here, ahead in the direction of travel, just behind, then up to 400 frames ahead. Requests that became pointless after a jump or turn are cancelled.
- Compressed files stay in memory. About 20 decoded frames are kept (14 on devices reporting 4 GB or less): two thirds ahead, the rest behind for a prompt turn; at most 8 more for a short time.
- Moving faster than one frame per screen refresh, only the frames that can be seen are copied (`strideAt`). If decoding cannot keep up either, only independent frames are used (`planDecode`), aimed ahead of the playhead. The exact frame follows when scrolling slows down.
- A device that needs more than 22 ms per frame switches to the smaller rendition, once.
- With data saver or a 2G/3G connection, or below 5 Mbit/s, the smaller rendition is chosen from the start.
- Drawing happens at most once per screen refresh, and only when the picture changes.

## Fallbacks

| Situation | Result |
|---|---|
| `prefers-reduced-motion`, or "Show as still images" | Illustrated chapters in normal page flow |
| No JavaScript | The same illustrated chapters |
| Manifest or media missing | The same, automatically |
| No WebCodecs or VP9, or the video files fail | Still images: every fourth frame as WebP, moved along with the camera in between |
| No `OffscreenCanvas` or module worker | The player runs on the page |

## Changing things

- **Text or alt text:** `index.html`.
- **Timing of chapters and captions:** `timeline.js`. The unit tests check for gaps and overlap.
- **Other footage:** replace the frames and run `production/encode.py`; the frame count is read from the manifest.

## Why video segments instead of images

1,297 images would be about 75 MB; the segments are 23 MB. A `<video>` element is no alternative: it seeks to roughly the right moment and too slowly. See [testing.md](testing.md#media-format).

## What was replaced

The real-time Three.js store, its controls and its interface were removed. The previous version remains in the git history (`a28e0b7`). Editorial copy was kept.

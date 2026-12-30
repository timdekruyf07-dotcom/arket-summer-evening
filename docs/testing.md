# Testing

```bash
npm start          # http://localhost:4173/arket-summer-evening/
npm test           # all tests; needs Playwright with Chromium
npm run test:unit  # without a browser
```

Playwright is not a dependency of the site. If it is installed globally, run the tests with `NODE_PATH=$(npm root -g)`.

## What is covered

Last full run on the final media, with the terrazzo: 37 tests, 37 passed, in Chromium.

| Area | Checks |
| --- | --- |
| Film | first picture, scrolling forwards and back, standing still, same picture on return, captions in both directions, quick change of direction without overshoot, movement between frames, even pace |
| Navigation | nine chapters, deep links, restored position after reload, return to the beginning |
| Loading | missing video files, no video, no media at all, no worker, no WebCodecs, bounded number of decoded frames, choice of rendition, what is decoded next |
| Accessibility | skip link, visible focus, keyboard scrolling, reduced motion, no JavaScript, image alternatives, one `h1` |
| Screens | canvas proportions, touch scrolling, portrait and landscape phone |
| Sound | off by default, starts on request, remembered |
| Site | GitHub Pages subpath, relative references, no console or network errors, manifest matches the files |

## Smoothness

### What was wrong

The first version had 325 frames. A recording of it on the owner's Chromebook (42 s, 1920 × 1080) was compared with the film frame by frame:

- While the film was visible it showed **7.3 different pictures per second**. Half were held for 100 ms or longer, 5% for more than 230 ms, the longest for 709 ms.
- The picture jumped 29 px between two pictures typically (median), 228 px or more in 5% of cases and 828 px at worst, in the turn towards the sofa.

Causes, in order of weight:

1. **Too few frames.** One frame per 33 px of scrolling: at a calm pace some 5 to 18 pictures per second, however fast the device.
2. **Uneven pace.** Frames were evenly spaced in film time, but between two frames the picture moved anything from 5 to 420 px.
3. **Work on the page's thread and for every refresh:** drawing at more pixels than the picture has, updating nine captions, and repainting a full-screen gradient, next to image decoding.
4. **Smoothing with a long tail:** about 110 ms behind, slow to come to rest.

The earlier claim of a steady 60 per second in this document was the refresh rate of the screen, not the number of different pictures. The figures below count pictures.

### Before and after

`node tools/smoothness.mjs [folder] [--cpu 4] [--mbit 10] [--warm] [--mobile]`, Chromium headless on a 4-core cloud machine without a graphics card, window of 1366 × 768 or 390 × 844, real wheel input, the same for both versions. Before = commit `8891ce1`. "Processor 4× slower" limits the *whole* browser, including decoding and workers, to a quarter of the processor time.

| | First film picture (ms) | Requested in total (MB) | Memory of the whole browser (MB) | Pictures/s: slow, normal, fast, back, back fast, reversals |
|---|---|---|---|---|
| Desktop, no limits | 282 → **372** | 19.4 → **24** | 573 → **543** | 5, 18, 43, 18, 44, 22 → **60, 60, 60, 60, 60, 60** |
| Desktop, warm cache | 187 → **174** | 10.6 → **13** | 621 → **559** | 5, 18, 43, 18, 45, 22 → **60, 60, 60, 60, 60, 60** |
| Desktop, 10 Mbit/s | 1167 → **1703** | 19.4 → **36.3** | 604 → **552** | 5, 18, 44, 18, 45, 22 → **52, 60, 60, 60, 60, 60** |
| Desktop, processor 4× slower | 867 → **874** | 19.4 → **29.4** | 555 → **471** | 5, 17, 10, 18, 11, 17 → **57, 48, 47, 49, 45, 36** |
| Desktop, processor 6× slower | 1144 → **1518** | 19.4 → **28.8** | 534 → **418** | 4, 15, 4, 16, 7, 10 → **30, 24, 18, 24, 17, 22** |
| Phone format, no limits | 255 → **234** | 10.2 → **13.1** | 482 → **393** | 5, 19, 44, 19, 51, 24 → **60, 60, 60, 60, 60, 60** |
| Phone format, processor 4× slower | 598 → **491** | 10.2 → **13.1** | 463 → **388** | 5, 19, 17, 19, 22, 24 → **60, 60, 55, 52, 43, 46** |

A *picture* counts when the canvas changes. *Film frames* are pictures from the film itself; the others are the same frame moved along with the camera. Requested data includes files that were cancelled or loaded twice because a test jumps through the film or a slow device switches rendition; the film itself is 23.2 MB (before 18.5 MB), on phones 12.3 MB (before 8.7 MB).

Desktop, no limits:

| Scrolling | Pictures/s | Of which film frames | Picture held, median / p95 / longest (ms) | Behind the scroll, median / p95 (ms) | At rest after (ms) | Page thread busy |
|---|---|---|---|---|---|---|
| slow (150 px/s) | 5 → **60** | 5 → **14** | 217 / 250 / 283 → **17 / 17 / 17** | 117 / 217 → **50 / 50** | 0 → **17** | 23% → **4%** |
| normal (600 px/s) | 18 → **60** | 18 → **56** | 50 / 67 / 100 → **17 / 17 / 17** | 117 / 133 → **50 / 50** | 150 → **83** | 34% → **5%** |
| fast (2,500 px/s) | 43 → **60** | 43 → **41** | 17 / 33 / 67 → **17 / 17 / 17** | 100 / 133 → **50 / 67** | 100 → **283** | 38% → **5%** |
| back, normal | 18 → **60** | 18 → **56** | 50 / 67 / 100 → **17 / 17 / 33** | 117 / 133 → **50 / 50** | 100 → **67** | 33% → **5%** |
| back, fast | 44 → **60** | 44 → **32** | 17 / 33 / 34 → **17 / 17 / 17** | 100 / 133 → **50 / 67** | 483 → **117** | 44% → **5%** |
| five quick reversals | 22 → **60** | 22 → **57** | 33 / 83 / 167 → **17 / 17 / 17** | – → **–** | 367 → **83** | 41% → **5%** |

Desktop, processor 4× slower:

| Scrolling | Pictures/s | Of which film frames | Picture held, median / p95 / longest (ms) | Behind the scroll, median / p95 (ms) | At rest after (ms) | Page thread busy |
|---|---|---|---|---|---|---|
| slow (150 px/s) | 5 → **57** | 5 → **14** | 217 / 250 / 250 → **17 / 17 / 33** | 117 / 217 → **50 / 67** | 0 → **67** | 25% → **5%** |
| normal (600 px/s) | 17 → **48** | 17 → **39** | 50 / 100 / 167 → **17 / 33 / 83** | 100 / 150 → **50 / 100** | 183 → **67** | 42% → **6%** |
| fast (2,500 px/s) | 10 → **47** | 10 → **29** | 100 / 200 / 200 → **17 / 33 / 67** | 167 / 317 → **50 / 67** | 283 → **283** | 39% → **8%** |
| back, normal | 18 → **49** | 18 → **28** | 50 / 83 / 100 → **17 / 33 / 67** | 100 / 133 → **50 / 83** | 100 → **67** | 34% → **7%** |
| back, fast | 11 → **45** | 11 → **28** | 83 / 150 / 167 → **17 / 33 / 83** | 150 / 250 → **50 / 67** | 533 → **117** | 46% → **9%** |
| five quick reversals | 17 → **36** | 17 → **21** | 50 / 150 / 250 → **17 / 50 / 117** | – → **–** | 367 → **233** | 40% → **5%** |

Desktop, processor 6× slower:

| Scrolling | Pictures/s | Of which film frames | Picture held, median / p95 / longest (ms) | Behind the scroll, median / p95 (ms) | At rest after (ms) | Page thread busy |
|---|---|---|---|---|---|---|
| slow (150 px/s) | 4 → **30** | 4 → **12** | 217 / 250 / 333 → **33 / 67 / 233** | 117 / 217 → **50 / 133** | 17 → **33** | 31% → **9%** |
| normal (600 px/s) | 15 → **24** | 15 → **9** | 67 / 117 / 167 → **33 / 83 / 117** | 117 / 183 → **50 / 133** | 133 → **100** | 46% → **8%** |
| fast (2,500 px/s) | 4 → **18** | 4 → **12** | 167 / 933 / 933 → **50 / 117 / 133** | 283 / 1183 → **50 / 133** | 500 → **350** | 36% → **8%** |
| back, normal | 16 → **24** | 16 → **9** | 50 / 100 / 167 → **33 / 83 / 117** | 117 / 167 → **50 / 100** | 117 → **267** | 41% → **7%** |
| back, fast | 7 → **17** | 7 → **12** | 133 / 267 / 317 → **50 / 150 / 183** | 217 / 350 → **67 / 133** | 800 → **133** | 47% → **9%** |
| five quick reversals | 10 → **22** | 10 → **10** | 83 / 217 / 283 → **33 / 100 / 150** | – → **–** | 517 → **333** | 44% → **7%** |

What did not improve:

- On 10 Mbit/s the film takes over from the poster about half a second later. The poster shows the same view, so nothing is missing meanwhile. Scrolling into parts that are not loaded yet showed one hold of about 230 ms.
- After a fast scroll the exact resting picture can take some 300 ms.
- Scrolling fast, fewer separate film frames are shown than before on a fast machine. More pictures are, and they jump less.
- With the processor 6× slower, movement is better but not fluent.

Runs vary, most of all the slowed-down ones: differences of 20% between two runs were seen.

### How many frames

The largest movement of the picture between two frames, median / p95 / worst, over the whole film at 1600 px wide:

| Frames | Movement per frame | Scrolling per frame (768 px high) |
|---|---|---|
| 325, even in time (before) | 21 / 94 (p90) / 420 px | 33 px |
| 650, even pace | 17 / 38 / 44 px | 21 px |
| 975, even pace | 12 / 26 / 30 px | 14 px |
| **1,297, even pace** | **9 / 19 / 22 px** | **11 px** |

At 600 px/s, 1,297 frames give 56 film frames per second, just enough for a 60 Hz screen; 650 would give 28. More frames would only show when scrolling slowly, and there the movement between frames fills the gaps. The film section became 19 screens tall instead of 15 (16 instead of 13 in portrait) to give the turns room.

### In-between frames

Nine rendered frames were left out and recreated in four ways:

| Method | PSNR | SSIM | Clearly wrong pixels |
|---|---|---|---|
| **Projection with exact depth and camera (used)** | 30.6 dB | 0.961 | 2.3% |
| Optical flow, both directions (OpenCV DIS) | 21.4 dB | 0.769 | 23.6% |
| FFmpeg `minterpolate` | 19.1 dB | 0.731 | 28.1% |
| Crossfade | 17.6 dB | 0.642 | 38.2% |

![Seven details, from left to right: real render, depth projection, optical flow, FFmpeg, crossfade](images/in-between-frames.webp)

From left to right: real render, depth projection, optical flow, FFmpeg, crossfade. This was a harder test than the film itself, because the renders used were further apart. After it, the treatment of outlines (visible in row 3 and 6, second column) was improved and 25 extra frames were rendered in full. Small irregularities of about a pixel remain along some outlines; at normal speed they last one refresh.

### Media format

Measured on 96 frames at 1600 × 900:

| | kB per frame | SSIM | 1,297 frames |
|---|---|---|---|
| WebP images, quality 72 | 58 | 0.980 | about 75 MB |
| VP9, every frame independent | 105–129 | 0.992–0.994 | about 150 MB |
| **VP9, independent frame every 8** | **19–24** | **0.986–0.988** | **about 25–30 MB** |
| VP9, independent frame every 24 | 13–18 | 0.984–0.987 | about 17–23 MB, but up to 24 decoding steps back |

A `<video>` element was measured for the first version: 40 to 70 ms per seek. Decoding single frames with WebCodecs takes about 2 ms per frame here, in software, plus 3 to 4 ms for a copy.

Two findings worth keeping: drawing software-decoded frames, or making an `ImageBitmap` of them, made Chromium hold on to some 500 MB; `VideoFrame.copyTo` does not. And Chromium's own CPU slowdown does not slow down workers or decoding, so it flatters a design like this one; that is why the tool limits the processor itself.

## Not verified

- Safari, Firefox and Edge
- **This version on a real Chromebook**, phone or tablet. The recording from the Chromebook is of the first version
- Hardware video decoding and drawing with a graphics card; the test machine has neither. Both should make decoding and copying cheaper, but that is an expectation, not a measurement
- Screen readers; only structure, focus and keyboard use were tested
- The published GitHub Pages address; the subpath was tested locally

## After the terrazzo

The same tool, the version before (`f089d3d`) and after measured in turn on the same machine. The code of the site did not change; only the media did.

| | First film picture (ms) | Requested (MB) | Memory of the whole browser (MB) | Decoding a frame (ms) | Pictures/s: slow, normal, fast, back, back fast, reversals |
|---|---|---|---|---|---|
| Desktop, no limits | 1111 → 365 | 24.0 → 25.2 | 549 → 569 | 2.3 → 2.1 | 60, 60, 60, 60, 60, 60 → 60, 60, 60, 60, 60, 60 |
| Desktop, 10 Mbit/s | 1675 → 1672 | 36.3 → 37.6 | 560 → 583 | 2.5 → 3.0 | 52, 60, 60, 60, 60, 60 → 52, 60, 60, 60, 60, 60 |
| Desktop, processor 4× slower | 851 → 703 | 29.4 → 30.6 | 483 → 470 | 2.9 → 3.1 | 58, 42, 37, 49, 45, 35 → 59, 48, 43, 44, 42, 37 |
| Desktop, processor 6× slower | 1243 → 1110 | 28.6 → 29.8 | 422 → 426 | 4.5 → 4.6 | 29, 24, 20, 25, 19, 23 → 32, 25, 17, 23, 19, 22 |
| Phone format, no limits | 431 → 238 | 13.1 → 14.4 | 401 → 403 | 1.9 → 2.3 | 60, 60, 60, 60, 60, 60 → 60, 60, 60, 60, 60, 60 |
| Phone format, processor 4× slower, average of 4 | 540 → 556 | 13.1 → 14.4 | 400 → 412 | 3.4 → 3.9 | 60, 57, 54, 57, 53, 51 → 60, 58, 49, 55, 47, 46 |

The 1111 ms is the very first measurement of all, probably with a cold disk; earlier this version took 372 ms. On the slowed phone the results vary a lot from run to run (fast scrolling back: 44 to 58 before, 43 to 55 after); on average it is somewhat slower where the platform or a column fills the screen.

| Video | Before | After |
|---|---|---|
| 1600 × 900 | 23.2 MB | 24.4 MB |
| 960 × 540 | 11.9 MB | 12.5 MB |
| 608 × 1080 | 12.3 MB | 13.6 MB |
| 432 × 768 | 7.6 MB | 8.4 MB |

Fine grain costs data. The growth is in the segments with the platform or a column close by; the heaviest segments are still those of the brick facade.

Frame by frame, sharpness and brightness vary no more than before (largest step in sharpness, wide 7.9% in both versions, portrait 9.1% → 7.1%). At the borders between new and unchanged frames the difference is 0.0 levels.

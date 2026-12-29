# Testing

```bash
npm start          # http://localhost:4173/arket-summer-evening/
npm test           # all tests; needs Playwright with Chromium
npm run test:unit  # without a browser
```

Playwright is not a dependency of the site. If it is installed globally, run the tests with `NODE_PATH=$(npm root -g)`.

## What is covered

Last full run on the final media: 25 tests, 25 passed, in Chromium.

| Area | Checks |
| --- | --- |
| Film | first picture, scrolling forwards and back, standing still, same picture on return, captions in both directions |
| Navigation | nine chapters, deep links, restored position after reload, return to the beginning |
| Loading | missing frames, no media at all, bounded memory, choice of rendition, skipping frames on slow devices |
| Accessibility | skip link, visible focus, keyboard scrolling, reduced motion, no JavaScript, image alternatives, one `h1` |
| Screens | canvas proportions, touch scrolling, portrait and landscape phone |
| Sound | off by default, starts on request, remembered |
| Site | GitHub Pages subpath, relative references, no console or network errors, manifest matches the files |

## Measurements

`node tools/measure.mjs`: Chromium headless on a 4-core cloud machine without a graphics card, window of 1366 × 768, final media. The film is scrolled forwards in 30 seconds and back in 6.

| | No limits | 20 Mbit/s, CPU 4× slower | 4 Mbit/s, CPU 4× slower |
| --- | --- | --- | --- |
| First contentful paint | 160 ms | 360 ms | 488 ms |
| First film picture on the canvas | 309 ms | 1501 ms | 1927 ms |
| Rendition chosen | wide-1600 | wide-1600 | wide-960 |
| Transfer, whole film | 19.4 MB | 19.0 MB | 9.3 MB |
| Time between refreshes, forwards: median / p95 | 16.7 / 16.7 ms | 16.7 / 50 ms | 16.7 / 66.6 ms |
| Time between refreshes, back: median / p95 | 16.7 / 16.7 ms | 33.3 / 50 ms | 49.9 / 66.7 ms |
| Exact picture shown, forwards | 100% | 100% | 100% |
| Exact picture shown, fast back | 100% | 57%, at most 5 frames off | 54%, at most 6 frames off |
| JavaScript heap | 3.2 MB | 3.0 MB | 3.3 MB |

The heap excludes pictures. The compressed film takes 18.5 MB (wide-1600). A decoded frame is about 5.8 MB, so the limit of 28 decoded frames means up to about 160 MB, and 16 frames about 92 MB.

The slowed-down columns vary between runs. In repeated runs on 4 Mbit/s the number of refreshes over 50 ms ranged from 8 to 104.

**What this is not:** Chromium's CPU slowdown affects the main thread, not image decoding on other threads. It is an indication for a modest laptop, not a measurement on a Chromebook or a phone.

## Image sequence or video

`node tools/measure.mjs --video intra.webm gop12.webm`: time from asking for a frame until it is drawn at 1600 × 900, for the same 325 frames.

| Median / p95 | Image sequence (WebP) | VP9, every frame a key frame | VP9, key frame every 12 |
| --- | --- | --- | --- |
| Forwards | 10.6 / 33.4 ms | 41 / 62 ms | 42 / 70 ms |
| Back | 10.5 / 11.8 ms | 38.6 / 47.4 ms | 41.1 / 68.8 ms |
| Jumps | 11.1 / 15.3 ms | 46.2 / 67.8 ms | 45.6 / 72.7 ms |
| Size | 18.5 MB | 41.5 MB | 10.0 MB |

Video was decoded in software and encoded with a fast preset; hardware decoding or a slower encode could narrow the gap. The sequence is used because it was about four times faster here, shows exact frames in both directions and loads around the reader's position.

## Not verified

- Safari, Firefox and Edge
- Physical phones, tablets and Chromebooks
- Screen readers; only structure, focus and keyboard use were tested
- The published GitHub Pages address; the subpath was tested locally

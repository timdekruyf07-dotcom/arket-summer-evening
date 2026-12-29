import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseRendition } from "../assets/js/cinematic/media-controller.js";
import { decodeWindow, strideFor } from "../assets/js/cinematic/frame-loader.js";
import { follow } from "../assets/js/cinematic/scroll-controller.js";
import { MARGIN } from "../assets/js/cinematic/canvas-renderer.js";
import { driftBetween } from "../assets/js/cinematic/player.js";
import { affordableStride, planDecode, strideAt } from "../assets/js/cinematic/video-loader.js";
import { CHAPTERS, captionAt, chapterAt, createPace, focusAt, frameAt } from "../assets/js/cinematic/timeline.js";

test("chapters cover the film without gaps", () => {
    assert.equal(CHAPTERS[0].start, 0);
    assert.equal(CHAPTERS.at(-1).end, 1);
    CHAPTERS.slice(1).forEach((chapter, i) => assert.equal(chapter.start, CHAPTERS[i].end, chapter.id));
    for (const { id, hold } of CHAPTERS) assert.equal(chapterAt(hold).id, id);
});

test("captions are fully visible at every chapter hold and never overlap", () => {
    for (const chapter of CHAPTERS) assert.equal(captionAt(chapter, chapter.hold).opacity, 1, chapter.id);
    for (let p = 0; p <= 1; p += 0.001) {
        const visible = CHAPTERS.filter((chapter) => captionAt(chapter, p).opacity > 0.02);
        assert.ok(visible.length <= 1, `${visible.map(({ id }) => id)} at ${p}`);
    }
});

test("frame mapping reaches both ends and never decreases", () => {
    assert.equal(frameAt(0, 325), 0);
    assert.equal(frameAt(1, 325), 324);
    assert.equal(frameAt(2, 325), 324);
    for (let p = 0, last = 0; p <= 1; p += 0.0005) {
        const frame = frameAt(p, 325);
        assert.ok(frame >= last && frame - last <= 1);
        last = frame;
    }
});

test("focus moves without jumps", () => {
    for (let p = 0.001; p <= 1; p += 0.001) assert.ok(Math.abs(focusAt(p) - focusAt(p - 0.001)) < 0.01, `at ${p}`);
});

test("renditions follow orientation, size and connection", () => {
    const all = [
        { id: "w16", width: 1600, height: 900 }, { id: "w9", width: 960, height: 540 },
        { id: "t6", width: 608, height: 1080 }, { id: "t4", width: 432, height: 768 },
    ];
    const pick = (screen, from = all) => chooseRendition(from, screen).id;
    assert.equal(pick({ width: 1366, height: 768 }), "w16");
    assert.equal(pick({ width: 1366, height: 768, saveData: true }), "w9");
    assert.equal(pick({ width: 1366, height: 768, downlink: 4 }), "w9");
    assert.equal(pick({ width: 1366, height: 768, slow: true }), "w9");
    assert.equal(pick({ width: 390, height: 844, ratio: 3 }), "t6");
    assert.equal(pick({ width: 390, height: 844, slow: true }), "t4");
    assert.equal(pick({ width: 390, height: 844 }, all.slice(0, 2)), "w16", "falls back to landscape");
});

test("the decode window skips frames only when the device cannot keep up", () => {
    assert.equal(strideFor(0, 80), 1);
    assert.equal(strideFor(0.02, 40), 1);
    assert.ok(strideFor(0.1, 120) >= 3);
    assert.ok(strideFor(10, 500) <= 12);
    const still = decodeWindow({ playhead: 100, direction: 1, stride: 1, size: 24 });
    assert.deepEqual(still.slice(0, 4), [100, 101, 99, 102]);
    assert.equal(new Set(still).size, 24);
    const here = decodeWindow({ playhead: 100, direction: -1, stride: 3, lead: 6, size: 24 });
    const next = decodeWindow({ playhead: 99, direction: -1, stride: 3, lead: 6, size: 24 });
    assert.ok(here.every((frame) => frame <= 94 && frame % 3 === 0));
    assert.ok(here.filter((frame) => next.includes(frame)).length >= here.length - 1, "moving on keeps the choice stable");
});

test("scroll position and film time convert both ways", () => {
    const pace = createPace([0, 0.4, 0.5, 1]);
    assert.equal(pace.timeAt(0), 0);
    assert.equal(pace.timeAt(1), 1);
    assert.ok(Math.abs(pace.timeAt(1 / 3) - 0.4) < 1e-9);
    for (const x of [0, 0.1, 0.35, 0.6, 0.99, 1]) assert.ok(Math.abs(pace.scrollAt(pace.timeAt(x)) - x) < 1e-9, String(x));
    assert.equal(createPace().timeAt(0.3), 0.3);
});

test("the picture follows without overshoot, at any refresh rate, and settles within a quarter of a second", () => {
    const run = (rate, seconds) => {
        let state = { position: 0, velocity: 0 };
        let highest = 0;
        for (let i = 0; i < Math.round(rate * seconds); i += 1) {
            state = follow(state, 1, 1 / rate);
            highest = Math.max(highest, state.position);
        }
        return { ...state, highest };
    };
    assert.ok(Math.abs(run(30, 0.1).position - run(120, 0.1).position) < 1e-9);
    assert.ok(run(60, 1).highest <= 1);
    assert.ok(run(60, 0.25).position > 0.995);
});

test("the decoder is given what is needed next, and skips only when it must", () => {
    const base = { playhead: 100, direction: 1, speed: 0, keyMs: 15, ahead: 13, gop: 8, count: 1297, cursor: -1 };
    const having = (...ready) => (index) => ready.includes(index);
    assert.deepEqual(planDecode({ ...base, has: having() }), [96, 103], "starts at the independent frame before the playhead");
    assert.deepEqual(planDecode({ ...base, cursor: 99, has: having() }), [99, 103], "continues where the decoder is");
    assert.deepEqual(planDecode({ ...base, has: having(100, 101, 102, 103) }), [104, 111]);
    assert.deepEqual(planDecode({ ...base, direction: -1, has: having(100, 99, 98, 97, 96) }), [88, 95], "backwards, a whole group at a time");
    assert.equal(planDecode({ ...base, has: () => true }), null);
    const fast = planDecode({ ...base, speed: 0.5, every: 8, has: having() });
    assert.ok(fast[0] === fast[1] && fast[0] % 8 === 0 && fast[0] > 100, "fast: independent frames ahead only");
});

test("no more pictures are prepared than the screen can show", () => {
    assert.equal(strideAt(0), 1);
    assert.equal(strideAt(1 / 16.7), 1);
    assert.equal(strideAt(3 / 16.7), 3);
    assert.ok(strideAt(1) >= 12);
    const device = { decodeMs: 4, copyMs: 20, gop: 8 };
    assert.equal(affordableStride(0, device), 1);
    assert.equal(affordableStride(1 / 25, device), 2, "a slow device copies fewer frames before it skips any");
    assert.equal(affordableStride(1 / 25, { ...device, copyMs: 5 }), 1);
});

test("a frame moves towards the next one and back, and never past the margin", () => {
    const drift = [[0.001, 0.002, 0], [0.001, 0.004, 0], [0, 0.02, 0]];
    const { zoom, x, place } = driftBetween(drift, 1, 1.5);
    assert.deepEqual([zoom, x, place], [0.0005, 0.002, 1.5]);
    assert.ok(Math.abs(driftBetween(drift, 1, 0.5).x + 0.001) < 1e-12);
    const far = driftBetween(drift, 0, 3);
    assert.ok(Math.abs(far.x) <= MARGIN + 1e-12 && far.place < 3);
    assert.deepEqual(driftBetween(null, 1, 1.4), { zoom: 0, x: 0, y: 0, place: 1 });
    assert.equal(driftBetween(drift, 3, 3.4).x, 0, "nothing beyond the last frame");
});

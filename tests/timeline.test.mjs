import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseRendition } from "../assets/js/cinematic/media-controller.js";
import { decodeWindow, strideFor } from "../assets/js/cinematic/frame-loader.js";
import { CHAPTERS, captionAt, chapterAt, focusAt, frameAt } from "../assets/js/cinematic/timeline.js";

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

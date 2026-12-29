/* Browser tests. Needs Playwright with Chromium: npx playwright install chromium */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { BASE_PATH, startServer } from "../tools/serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4180;
const URL_ = `http://localhost:${PORT}${BASE_PATH}`;
let server;
let browser;

before(async () => {
    server = await startServer(PORT);
    browser = await chromium.launch();
});
after(async () => {
    await browser.close();
    server.closeAllConnections?.();
    server.close();
});

/** Opens the page; the test fails on any unexpected console or network error. */
async function visit(t, { hash = "", allow = null, route, ...options } = {}) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
    if (route) await route(page);
    await page.goto(URL_ + hash);
    t.after(async () => {
        await context.close();
        assert.deepEqual(errors.filter((e) => !allow?.test(e)), []);
    });
    return page;
}
const ready = (page) => page.waitForSelector(".film.has-picture", { state: "attached" });
const state = (page) => page.evaluate(() => window.arketFilm);
const scrollFilm = async (page, p) => {
    await page.evaluate((v) => {
        const film = document.getElementById("film");
        scrollTo({ top: v * (film.offsetHeight - film.firstElementChild.offsetHeight), behavior: "instant" });
    }, p);
    await page.waitForFunction((v) => Math.abs(window.arketFilm.target - v) < 0.001, p);
};
/** Waits until the picture stands still on the wanted frame. */
const settled = async (page) => {
    await page.evaluate(async () => {
        const timeline = await import("./assets/js/cinematic/timeline.js");
        const { sequence } = await (await fetch("./assets/cinematic/manifest.json")).json();
        window.expected = () => ({ frame: timeline.frameAt(window.arketFilm.target, sequence.count), chapter: timeline.chapterAt(window.arketFilm.target).id });
    });
    await page.waitForFunction(() => {
        const { progress, target, frame } = window.arketFilm;
        const want = window.expected();
        return progress === target && frame === want.frame && document.getElementById("film").dataset.chapter === want.chapter;
    });
};
const opacity = (page, id) => page.locator(`#${id} .chapter-text`).evaluate((e) => (getComputedStyle(e).visibility === "hidden" ? 0 : Number(getComputedStyle(e).opacity)));
const pixels = (page) => page.evaluate(() => {
    const c = document.querySelector(".film canvas");
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let hash = 0;
    let light = 0;
    for (let i = 0; i < d.length; i += 4004) { hash = (hash * 31 + d[i] + d[i + 1] * 3) | 0; light += d[i]; }
    return { hash, light, width: c.width, height: c.height };
});

test("opens with title, first picture and no errors under the Pages subpath", async (t) => {
    const page = await visit(t);
    await ready(page);
    assert.ok(await page.getByRole("heading", { level: 1, name: "A Scandinavian Summer Evening" }).isVisible());
    assert.ok(await page.getByText("Scroll to explore").isVisible());
    assert.ok((await pixels(page)).light > 0);
    assert.equal(await page.evaluate(() => document.querySelectorAll("video, [data-enter-experience]").length), 0);
});

test("scroll drives the film forwards, holds still, and returns to the same picture", async (t) => {
    const page = await visit(t);
    await ready(page);
    await scrollFilm(page, 0.3);
    await settled(page);
    const first = await state(page);
    const picture = await pixels(page);
    await page.waitForTimeout(700);
    assert.equal((await state(page)).frame, first.frame, "stops when scrolling stops");
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 900);
    await page.waitForFunction((f) => window.arketFilm.frame > f, first.frame);
    await settled(page);
    assert.notEqual((await pixels(page)).hash, picture.hash);
    await page.mouse.wheel(0, -900);
    await page.waitForFunction((y) => Math.abs(window.arketFilm.target - y) < 0.001, first.progress);
    await settled(page);
    assert.equal((await state(page)).frame, first.frame, "plays backwards");
    assert.equal((await pixels(page)).hash, picture.hash);
});

test("captions appear and disappear in both directions", async (t) => {
    const page = await visit(t);
    await ready(page);
    for (const [at, id, other] of [[0.6, "materials", "arrival"], [0.835, "stillness", "materials"], [0.6, "materials", "stillness"], [0, "arrival", "materials"]]) {
        await scrollFilm(page, at);
        await settled(page);
        assert.equal(await opacity(page, id), 1, `${id} at ${at}`);
        assert.equal(await opacity(page, other), 0, `${other} at ${at}`);
    }
});

test("chapter navigation reaches every chapter and marks it", async (t) => {
    const page = await visit(t);
    await ready(page);
    const links = page.locator(".chapter-nav a");
    assert.equal(await links.count(), 9);
    for (const i of [7, 2, 4, 8, 0]) {
        await links.nth(i).click();
        const id = await links.nth(i).evaluate((a) => a.hash.slice(1));
        await page.waitForFunction((c) => document.getElementById("film").dataset.chapter === c, id);
        await page.waitForFunction((n) => Number(getComputedStyle(document.querySelector(`#${n} .chapter-text`)).opacity) === 1, id);
        assert.equal(await links.nth(i).getAttribute("aria-current"), "step");
    }
});

test("deep links open at their chapter; reload restores the position", async (t) => {
    const page = await visit(t, { hash: "#orchestra" });
    await ready(page);
    await page.waitForFunction(() => document.getElementById("film").dataset.chapter === "orchestra");
    await page.goto(URL_);
    await ready(page);
    await scrollFilm(page, 0.44);
    await settled(page);
    await page.reload();
    await page.waitForFunction(() => window.arketFilm && Math.abs(window.arketFilm.target - 0.44) < 0.02);
});

test("keyboard: skip link, visible focus, scrolling keys and return to the beginning", async (t) => {
    const page = await visit(t);
    await ready(page);
    await page.keyboard.press("PageDown");
    await page.waitForFunction(() => window.arketFilm.target > 0.02);
    await page.keyboard.press("Home");
    await page.waitForFunction(() => window.arketFilm.target === 0);
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.className), "skip-link");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.getElementById("concept").getBoundingClientRect().top < 5);
    await page.locator(".site-footer a[href='#arrival']").focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.arketFilm.target === 0);
    await settled(page);
    assert.equal((await state(page)).frame, 0);
});

test("missing frames: the nearest picture stands in and the film keeps running", async (t) => {
    const page = await visit(t, {
        allow: /404|Failed to load/,
        route: (p) => p.route(/\/(wide|tall)-\d+\/\d+\.webp/, (r) => (Number(r.request().url().match(/(\d+)\.webp/)[1]) % 2 ? r.fulfill({ status: 404 }) : r.continue())),
    });
    await ready(page);
    await scrollFilm(page, 0.45);
    await page.waitForFunction(() => window.arketFilm.progress === window.arketFilm.target && window.arketFilm.frame > 40);
    await page.waitForFunction(() => document.getElementById("film").dataset.chapter === "collection");
    const count = await page.evaluate(async () => (await (await fetch("./assets/cinematic/manifest.json")).json()).sequence.count);
    await page.waitForFunction((n) => Math.abs(window.arketFilm.frame - 0.45 * (n - 1)) <= 1.5, count);
});

test("no media at all: the illustrated chapters take over", async (t) => {
    const page = await visit(t, { allow: /404|Failed to load/, route: (p) => p.route(/manifest\.json/, (r) => r.fulfill({ status: 404 })) });
    await page.waitForFunction(() => !document.documentElement.classList.contains("is-film"));
    await page.locator("#collection").scrollIntoViewIfNeeded();
    assert.ok(await page.locator("#collection img").isVisible());
    assert.ok(await page.getByRole("heading", { name: "Room for every garment" }).isVisible());
});

test("reduced motion shows still chapters, and the choice can be changed", async (t) => {
    const page = await visit(t, { reducedMotion: "reduce" });
    await page.waitForLoadState("networkidle");
    assert.equal(await state(page), null);
    assert.equal(await page.locator(".film canvas").isVisible(), false);
    for (const id of ["arrival", "materials", "finale"]) assert.ok(await page.locator(`#${id} h1, #${id} h2`).first().isVisible());
    await page.getByRole("button", { name: "Show as film" }).click();
    await ready(page);
    await page.reload();
    await ready(page);
});

test("without JavaScript all chapters remain readable", async (t) => {
    const page = await visit(t, { javaScriptEnabled: false });
    assert.ok(await page.locator("#stillness img").isVisible());
    assert.ok(await page.getByText("Olive velvet, walnut and the last sun of the day.").isVisible());
});

test("canvas follows the window without distortion", async (t) => {
    const page = await visit(t);
    await ready(page);
    for (const [width, height] of [[1920, 1080], [900, 600], [820, 1180]]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(([w, h]) => {
            const c = document.querySelector(".film canvas");
            return Math.abs(c.width / c.height - w / h) < 0.01;
        }, [width, height]);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `no sideways scroll at ${width}`);
    }
});

test("mobile: touch scrolling, portrait framing and landscape", async (t) => {
    const page = await visit(t, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await ready(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 200, y }] });
    for (let swipe = 0; swipe < 3; swipe += 1) {
        await touch("touchStart", 700);
        for (let y = 680; y > 150; y -= 20) await touch("touchMove", y);
        await touch("touchEnd");
    }
    await page.waitForFunction(() => window.arketFilm.target > 0.05);
    const tall = await page.evaluate(async () => (await (await fetch("./assets/cinematic/manifest.json")).json()).sequence.renditions.some((r) => r.height > r.width));
    if (tall) assert.match((await state(page)).rendition, /^tall/);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => window.arketFilm?.rendition.startsWith("wide"));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

test("sound is off by default, starts on request and is remembered", async (t) => {
    const page = await visit(t);
    const requests = [];
    page.on("request", (r) => /\.mp3/.test(r.url()) && requests.push(r.url()));
    await ready(page);
    const toggle = page.locator(".site-header [data-sound-toggle]");
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");
    assert.equal(requests.length, 0, "nothing is downloaded until asked for");
    await toggle.click();
    await page.getByText("Sound on").waitFor();
    assert.ok(requests.length > 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("arket-evening-sound")), "on");
    await toggle.click();
    await page.getByText("Sound off").waitFor();
});

test("memory stays bounded while travelling through the whole film", async (t) => {
    const page = await visit(t);
    await ready(page);
    for (let p = 0; p <= 1; p += 0.1) {
        await scrollFilm(page, p);
        await page.waitForTimeout(150);
        assert.ok((await state(page)).decoded <= 31);
    }
});

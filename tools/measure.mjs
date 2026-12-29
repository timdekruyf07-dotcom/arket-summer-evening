/* Measures the site in Chromium. Results belong in docs/testing.md.
     node tools/measure.mjs                         the site itself
     node tools/measure.mjs --only 1                one profile: 0, 1 or 2
     node tools/measure.mjs --video a.webm b.webm   seek times against the image sequence */
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { BASE_PATH, startServer } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4190;
const site = `http://localhost:${PORT}${BASE_PATH}`;
const videos = process.argv[2] === "--video" ? process.argv.slice(3) : null;
const only = process.argv[2] === "--only" ? Number(process.argv[3]) : undefined;
const at = (list, q) => Math.round([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] * 10) / 10;
const summary = (list) => ({ median: at(list, 0.5), p95: at(list, 0.95), max: at(list, 1) });
const PROFILES = {
    "desktop, no limits": {},
    "20 Mbit/s, 40 ms, CPU 4x slower": { cpu: 4, down: 20, latency: 40 },
    "4 Mbit/s, 80 ms, CPU 4x slower": { cpu: 4, down: 4, latency: 80 },
};

async function measureSite(browser, name, { cpu, down, latency }) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    let bytes = 0;
    await cdp.send("Network.enable");
    cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
    if (cpu) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    if (down) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: down * 125000, uploadThroughput: down * 125000 });
    await page.addInitScript(() => {
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.goto(site, { waitUntil: "load" });
    await page.waitForSelector(".film.has-picture", { state: "attached" });
    const canvas = await page.evaluate(() => performance.now());
    await page.waitForTimeout(500);
    const early = bytes;
    const paint = await page.evaluate(() => ({ fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime, lcp: window.lcp }));
    // A steady 30-second scroll through the whole film, then a quick one back.
    const run = (from, to, ms) => page.evaluate(([a, b, duration]) => new Promise((done) => {
        const film = document.getElementById("film");
        const length = film.offsetHeight - film.firstElementChild.offsetHeight;
        const gaps = [];
        const behind = [];
        const { count } = window.measured;
        const start = performance.now();
        let last = start;
        requestAnimationFrame(function step(now) {
            const x = Math.min(1, (now - start) / duration);
            scrollTo({ top: (a + (b - a) * x) * length, behavior: "instant" });
            gaps.push(now - last);
            last = now;
            const s = window.arketFilm;
            behind.push(Math.abs(s.frame - window.measured.frameAt(s.progress, count)));
            if (x < 1) requestAnimationFrame(step);
            else done({ gaps: gaps.slice(2), behind });
        });
    }), [from, to, ms]);
    await page.evaluate(async () => {
        const { frameAt } = await import("./assets/js/cinematic/timeline.js");
        const { sequence } = await (await fetch("./assets/cinematic/manifest.json")).json();
        window.measured = { frameAt, count: sequence.count };
    });
    const describe = ({ gaps, behind }) => ({ frameMs: summary(gaps), over50ms: gaps.filter((g) => g > 50).length, exactPicture: `${Math.round(behind.filter((b) => b === 0).length / behind.length * 100)}%`, framesOff: summary(behind) });
    const forward = describe(await run(0, 1, 30000));
    const back = describe(await run(1, 0, 6000));
    const heap = (await cdp.send("Runtime.getHeapUsage")).usedSize;
    const state = await page.evaluate(() => window.arketFilm);
    await context.close();
    return {
        name, firstContentfulPaintMs: Math.round(paint.fcp), largestContentfulPaintMs: Math.round(paint.lcp), firstCanvasPictureMs: Math.round(canvas),
        transferAtFirstPictureMB: +(early / 1e6).toFixed(2), transferWholeFilmMB: +(bytes / 1e6).toFixed(1), rendition: state.rendition, forward, back,
        jsHeapMB: +(heap / 1e6).toFixed(1), compressedFramesMB: +(state.bytes / 1e6).toFixed(1), decodedFrames: state.decoded,
    };
}

async function measureVideo(browser) {
    const page = await browser.newPage();
    await page.goto(site);
    const manifest = JSON.parse(readFileSync(new URL("../assets/cinematic/manifest.json", import.meta.url)));
    const { count, renditions } = manifest.sequence;
    const steps = [...Array(40).keys()].map((i) => 40 + i);
    const orders = { forward: steps, backward: [...steps].reverse(), jumps: [...Array(40).keys()].map((i) => (i * 137) % count) };
    const results = {};
    const pattern = new URL(`assets/cinematic/${renditions[0].path}`, site).href.replace("%7Bframe%7D", "{frame}");
    results.sequence = await page.evaluate(async ([orders, pattern]) => {
        const canvas = Object.assign(document.createElement("canvas"), { width: 1600, height: 900 });
        const context = canvas.getContext("2d");
        const out = {};
        for (const [name, order] of Object.entries(orders)) {
            out[name] = [];
            for (const i of order) {
                const blob = await (await fetch(pattern.replace("{frame}", String(i).padStart(4, "0")))).blob();
                const t = performance.now();
                const bitmap = await createImageBitmap(blob);
                context.drawImage(bitmap, 0, 0);
                context.getImageData(0, 0, 1, 1);
                out[name].push(performance.now() - t);
                bitmap.close();
            }
        }
        return out;
    }, [orders, pattern]);
    for (const file of videos) {
        const data = readFileSync(file).toString("base64");
        results[`${file.split("/").pop()} (${(statSync(file).size / 1e6).toFixed(1)} MB)`] = await page.evaluate(async ([orders, data, count]) => {
            const blob = await (await fetch(`data:video/webm;base64,${data}`)).blob();
            const video = Object.assign(document.createElement("video"), { muted: true, src: URL.createObjectURL(blob) });
            const context = Object.assign(document.createElement("canvas"), { width: 1600, height: 900 }).getContext("2d");
            await new Promise((ok, fail) => { video.oncanplaythrough = ok; video.onerror = () => fail(new Error(video.error.message)); });
            const out = {};
            for (const [name, order] of Object.entries(orders)) {
                out[name] = [];
                for (const i of order) {
                    const t = performance.now();
                    await new Promise((ok) => { video.onseeked = ok; video.currentTime = (i + 0.5) / count * video.duration; });
                    context.drawImage(video, 0, 0);
                    context.getImageData(0, 0, 1, 1);
                    out[name].push(performance.now() - t);
                }
            }
            return out;
        }, [orders, data, count]);
    }
    return Object.fromEntries(Object.entries(results).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, l]) => [n, summary(l)]))]));
}

const server = await startServer(PORT);
const browser = await chromium.launch();
if (videos) console.log(JSON.stringify(await measureVideo(browser), null, 1));
else for (const [name, limits] of Object.entries(PROFILES).slice(only, only === undefined ? undefined : only + 1)) console.log(JSON.stringify(await measureSite(browser, name, limits), null, 1));
await browser.close();
server.closeAllConnections();
server.close();

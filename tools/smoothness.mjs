/* Measures how smoothly the film moves: which pictures reach the screen, and when.

     node tools/smoothness.mjs [folder] [--cpu 4] [--mbit 10] [--warm] [--mobile] [--video out-folder]

   `folder` is a checkout of the site (default: this one), so two versions can be
   compared. The number of screen refreshes says nothing about smoothness; what
   counts is how many different pictures are shown (and how many of them are
   film frames of their own, not a frame moved along with the camera), how evenly they follow each
   other, how far the picture jumps between two of them, and how far it trails
   the scroll position. Scrolling uses real wheel input,
   also in the phone format.

   `--cpu 4` gives the whole browser a quarter of this machine's processor time.
   The developer tools' own slowdown is not used: it leaves workers and decoding
   alone. It needs Linux with cgroup v1 and root. `--mbit` limits the server. */
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, readdirSync, rmdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { BASE_PATH, startServer } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const values = new Set(["--cpu", "--mbit", "--video", "--only"].map(option));
const folder = args.find((a) => !a.startsWith("--") && !values.has(a));
const mobile = args.includes("--mobile");
const viewport = mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 };
const round = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const at = (list, q) => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] : 0);

/* Pixels per second and direction, in seconds. Each starts at the same place in the film. */
const SCENARIOS = {
    slow: [[5, 150]],
    normal: [[8, 600]],
    fast: [[3, 2500]],
    "back, normal": [[8, -600]],
    "back, fast": [[3, -2500]],
    reversals: [[1, 900], [1, -900], [1, 900], [1, -900], [0.5, 900], [0.5, -900]],
};

/** The browser's processes: the one given and everything it started. */
function family(pid) {
    const parents = new Map(readdirSync("/proc").filter(Number).flatMap((id) => {
        try {
            return [[+id, +readFileSync(`/proc/${id}/stat`, "utf8").split(") ").at(-1).split(" ")[1]]];
        } catch {
            return [];
        }
    }));
    const ours = (id) => id === pid || (id > 1 && ours(parents.get(id) ?? 0));
    return [...parents.keys()].filter(ours);
}

/** Puts processes in a group with limited processor time. */
const GROUP = "/sys/fs/cgroup/cpu/film-smoothness";
function slowDown(ids, rate) {
    mkdirSync(GROUP, { recursive: true });
    writeFileSync(`${GROUP}/cpu.cfs_period_us`, "10000");
    writeFileSync(`${GROUP}/cpu.cfs_quota_us`, String(Math.round((10000 * availableParallelism()) / rate)));
    for (const id of ids) writeFileSync(`${GROUP}/cgroup.procs`, String(id));
}

/** Memory of the whole browser in MB, shared parts counted once (Linux). */
function memory(ids) {
    return Math.round(ids.reduce((sum, id) => {
        try {
            return sum + +/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${id}/smaps_rollup`, "utf8"))[1];
        } catch {
            return sum;
        }
    }, 0) / 1000);
}

const server = await startServer(4191, folder && resolve(folder), { mbit: +option("--mbit") || 0, maxAge: args.includes("--warm") ? 600 : 0 });
const program = await chromium.launchServer();
const browser = await chromium.connect(program.wsEndpoint());
if (option("--cpu")) slowDown(family(program.process().pid), +option("--cpu"));
const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1,
    ...(option("--video") && { recordVideo: { dir: option("--video"), size: viewport } }) });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send("Performance.enable");
await page.goto(`http://localhost:4191${BASE_PATH}`);
if (args.includes("--warm")) {
    // Visit everything once, then return as a second visit.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);
    server.sent = 0;
    await page.reload();
}
await page.waitForSelector(".film.has-picture", { state: "attached" });
const firstPicture = await page.evaluate(() => performance.now());
const sentFirst = server.sent;

await page.evaluate(() => {
    // The picture on the canvas is what the film reports after drawing it.
    window.watch = () => {
        const log = [];
        window.stopWatch = () => ((window.watching = false), log);
        window.watching = true;
        const film = document.getElementById("film");
        const length = film.offsetHeight - film.firstElementChild.offsetHeight;
        requestAnimationFrame(function look(now) {
            const s = window.arketFilm;
            const count = s.count ?? 325;
            log.push([now, -film.getBoundingClientRect().top / length, s.frame, count, s.place ?? s.frame / (count - 1), s.drawn ?? s.frame]);
            if (window.watching) requestAnimationFrame(look);
        });
    };
});
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

async function scroll(steps) {
    for (const [seconds, speed] of steps) {
        await cdp.send("Input.synthesizeScrollGesture", {
            x: viewport.width / 2, y: viewport.height / 2, yDistance: -Math.round(seconds * speed), speed: Math.abs(speed),
            gestureSourceType: "mouse", preventFling: true,
        });
    }
}

const results = {};
let mostMemory = 0;
for (const [name, steps] of Object.entries(SCENARIOS)) {
    if (option("--only") && option("--only") !== name) continue;
    const back = steps[0][1] < 0;
    // Collection to accessories: clothing, glass, columns and two quick turns.
    await page.evaluate((x) => {
        const film = document.getElementById("film");
        scrollTo({ top: x * (film.offsetHeight - film.firstElementChild.offsetHeight), behavior: "instant" });
    }, back ? 0.85 : 0.35);
    await page.waitForTimeout(1500);
    const before = await metrics();
    await page.evaluate(() => window.watch());
    await scroll(steps);
    const moving = await page.evaluate(() => performance.now());
    await page.waitForTimeout(700);
    const log = await page.evaluate(() => window.stopWatch());
    const after = await metrics();
    mostMemory = Math.max(mostMemory, memory(family(program.process().pid)));
    // Only while the page itself moves.
    const first = log.findIndex(([, y], i) => i && Math.abs(y - log[i - 1][1]) > 1e-6);
    const last = log.findLastIndex(([, y], i) => i && Math.abs(y - log[i - 1][1]) > 1e-6);
    const run = log.slice(first, last + 1);
    const seconds = (run.at(-1)[0] - run[0][0]) / 1000;
    const changes = run.filter((l, i) => i && l[5] !== run[i - 1][5]);
    const frames = run.filter((l, i) => i && l[2] !== run[i - 1][2]);
    const holds = changes.slice(1).map(([t], i) => t - changes[i][0]);
    const steps_ = run.slice(1).map((l, i) => Math.abs(l[4] - run[i][4])).filter(Boolean);
    // How long ago the page was where the picture is now (steady scrolling only).
    const trail = [];
    if (steps.length === 1) {
        for (const [t, y, , , place] of run) {
            const when = run.find(([, y1]) => (back ? y1 <= place : y1 >= place));
            if (when && Math.abs(y - place) > 0) trail.push(Math.max(0, t - when[0]));
        }
    }
    const rest = log.at(-1)[4];
    const settled = log.find((l, i) => l[0] >= run.at(-1)[0] && log.slice(i).every((x) => Math.abs(x[4] - rest) < 0.0004));
    results[name] = {
        refreshesPerSecond: round(run.length / seconds), picturesPerSecond: round(changes.length / seconds), filmFramesPerSecond: round(frames.length / seconds),
        holdMs: `${round(at(holds, 0.5))} / ${round(at(holds, 0.95))} / ${round(at(holds, 1))}`,
        jumpShareOfFilm: `${round(at(steps_, 0.5) * 100, 2)}% / ${round(at(steps_, 0.95) * 100, 2)}%`,
        ...(trail.length && { behindMs: `${round(at(trail, 0.5))} / ${round(at(trail, 0.95))}` }),
        settleMs: settled ? round(settled[0] - run.at(-1)[0]) : null,
        mainThreadBusy: `${Math.round(((after.TaskDuration - before.TaskDuration) / (after.Timestamp - before.Timestamp)) * 100)}%`,
        path: args.includes("--path") ? log.map((l) => [Math.round(l[0]), round(l[4], 5)]) : undefined,
    };
}
const state = await page.evaluate(() => window.arketFilm);
console.log(JSON.stringify({ firstPictureMs: Math.round(firstPicture), firstPictureMB: round(sentFirst / 1e6), transferMB: round(server.sent / 1e6), browserMemoryMB: mostMemory, format: state.format ?? "images", rendition: state.rendition, decodedPictures: state.decoded, decodeMs: state.decodeMs && round(state.decodeMs), copyMs: state.copyMs && round(state.copyMs), results }, null, 1));
await context.close();
await browser.close();
await program.close();
try {
    rmdirSync(GROUP);
} catch {
    // Not used, or still in use for a moment.
}
server.closeAllConnections();
server.close();

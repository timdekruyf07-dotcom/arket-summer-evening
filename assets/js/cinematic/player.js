import { CanvasRenderer, MARGIN } from "./canvas-renderer.js";
import { FrameLoader } from "./frame-loader.js";
import { focusAt, frameAt } from "./timeline.js";
import { VideoLoader } from "./video-loader.js";

/** Decoding slower than this cannot follow a normal scroll at full size. */
const SLOW_DECODE_MS = 22;

export const clipOf = ({ video }, { width, height, video: { codec } }) => ({ ...video, codec, width, height });

/**
 * How the picture of frame `from` must move to match place `to` between frames.
 * `drift` lists zoom and shift for every step; the shift stays within MARGIN.
 * `place` is how far that brings the picture.
 */
export function driftBetween(drift, from, to) {
    const move = { zoom: 0, x: 0, y: 0, place: from };
    if (!drift) return move;
    const way = Math.sign(to - from);
    let left = Math.min(4, Math.abs(to - from));
    for (let step = way > 0 ? from : from - 1; left > 0 && drift[step]; step += way) {
        const part = Math.min(1, left);
        const [zoom, x, y] = drift[step].map((value) => value * part * way);
        const room = Math.min(1, ...[[move.x, x], [move.y, y], [move.zoom / 2, zoom / 2]]
            .map(([have, more]) => (Math.abs(have + more) <= MARGIN ? 1 : Math.max(0, (MARGIN - Math.abs(have)) / Math.abs(more)))));
        move.zoom += zoom * room;
        move.x += x * room;
        move.y += y * room;
        move.place += part * way * room;
        if (room < 1) break;
        left -= part;
    }
    return move;
}

/**
 * Loads, decodes and draws the film. Has no access to the page, so it can run
 * in a worker (player-worker.js) and leave the main thread to scrolling.
 */
export class Player {
    #renderer;
    #sequence;
    #base;
    #tell;
    #loader = null;
    #drift = null;
    #rendition;
    #video;
    #place = { progress: 0, time: 0 };
    #queued = 0;
    #slow = false;

    /** `tell` receives { type: "shown" | "slow" | "stills", ... } messages. */
    constructor(canvas, { sequence, base, video }, tell) {
        this.#renderer = new CanvasRenderer(canvas);
        this.#sequence = sequence;
        this.#base = base;
        this.#video = video;
        this.#tell = tell;
    }

    get #count() {
        return this.#video ? this.#sequence.video.count : this.#sequence.count;
    }

    open(id, options) {
        this.#rendition = this.#sequence.renditions.find((r) => r.id === id);
        this.options = options;
        this.#start();
        this.#loadDrift();
    }

    #start() {
        const rendition = this.#rendition;
        const { small, light } = this.options;
        const urlOf = (path, digits) => (i) => new URL(path.replace(/\{\w+\}/, String(i).padStart(digits, "0")), this.#base).href;
        const common = { count: this.#count, onReady: () => this.#request() };
        this.#loader?.destroy();
        this.#loader = this.#video
            ? new VideoLoader({
                ...common,
                video: clipOf(this.#sequence, rendition),
                url: urlOf(rendition.video.path, 3),
                decoded: small ? 14 : 20,
                ahead: light ? 100 : 400,
                onFail: (error) => this.#useStills(error),
            })
            : new FrameLoader({
                ...common,
                url: urlOf(rendition.path, this.#sequence.digits),
                stride: light ? 3 : 1,
                decoded: small ? 16 : 28,
                ahead: light ? 40 : 110,
            });
        this.show(this.#place.progress, 1, this.#place.time);
    }

    async #loadDrift() {
        const { drift } = this.#rendition;
        this.#drift = null;
        if (!drift) return;
        try {
            const steps = await (await fetch(new URL(drift, this.#base))).json();
            if (drift === this.#rendition.drift) this.#drift = steps;
        } catch {
            // Without it the film still shows every frame, only not in between.
        }
    }

    #useStills(error) {
        this.#video = false;
        this.#tell({ type: "stills", reason: String(error?.message ?? error) });
        this.#start();
    }

    resize(size) {
        this.#renderer.resize(size);
    }

    show(progress, direction, time) {
        this.#place = { progress, time };
        if (!this.#loader) return;
        this.#loader.moveTo(frameAt(progress, this.#count), direction);
        this.#draw();
        // A device that decodes too slowly gets the lighter rendition, once.
        if (this.#video && !this.#slow && this.#loader.measured > 30 && this.#loader.decodeMs + this.#loader.copyMs > SLOW_DECODE_MS) {
            this.#slow = true;
            this.#tell({ type: "slow" });
        }
    }

    /** Pictures become ready in bursts: draw at most once per screen refresh. */
    #request() {
        this.#queued ||= requestAnimationFrame(() => {
            this.#queued = 0;
            this.#draw();
        });
    }

    #draw() {
        const best = this.#loader.best();
        if (!best) return;
        // Places are counted in frames of the full film, also for stills.
        const full = this.#drift ? this.#drift.length : this.#count - 1;
        const exact = (best.index / (this.#count - 1)) * full;
        const wanted = this.#place.progress * full;
        const move = driftBetween(this.#drift, Math.round(exact), wanted);
        const focus = this.#rendition.height > this.#rendition.width ? 0.5 : focusAt(this.#place.time);
        this.#loader.shown = best.index;
        const drawn = this.#renderer.draw(best.bitmap, focus, move);
        this.#tell({ type: "shown", frame: best.index, place: move.place / full, drawn, ...this.#loader.stats });
    }

    destroy() {
        cancelAnimationFrame(this.#queued);
        this.#loader?.destroy();
    }
}

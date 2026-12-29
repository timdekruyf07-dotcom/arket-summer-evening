import { CanvasRenderer } from "./canvas-renderer.js";
import { FrameLoader } from "./frame-loader.js";
import { focusAt, frameAt } from "./timeline.js";

/** Picks the rendition that suits the screen, memory and connection. */
export function chooseRendition(renditions, screen) {
    const { width, height, ratio = 1, saveData = false, slow = false, downlink = 10, memory = 8 } = screen;
    const portrait = height > width * 1.1;
    const framed = renditions.filter((r) => (r.height > r.width) === portrait);
    const pool = (framed.length ? framed : renditions).toSorted((a, b) => a.width - b.width);
    if (saveData || slow || downlink < 5 || memory <= 2) return pool[0];
    const need = Math.max(width, (height * pool[0].width) / pool[0].height) * Math.min(ratio, 1.5) * 0.8;
    return pool.find((r) => r.width >= need) ?? pool.at(-1);
}

export function describeScreen() {
    const { connection, deviceMemory } = navigator;
    return {
        width: innerWidth,
        height: innerHeight,
        ratio: devicePixelRatio,
        saveData: connection?.saveData ?? false,
        slow: /(^|-)[23]g$/.test(connection?.effectiveType ?? ""),
        downlink: connection?.downlink ?? 10,
        memory: deviceMemory ?? 8,
    };
}

/** Owns the picture: rendition, loading and drawing. */
export class MediaController {
    #manifest;
    #base;
    #renderer;
    #loader;
    #progress = 0;
    #queued = 0;
    #drawn = null;
    #media = matchMedia("(orientation: portrait)");

    constructor(canvas, manifest, base, onFirstFrame) {
        this.#manifest = manifest;
        this.#base = base;
        this.#renderer = new CanvasRenderer(canvas);
        this.onFirstFrame = onFirstFrame;
        this.#media.addEventListener("change", this.#select);
        this.#select();
    }

    #select = () => {
        const screen = describeScreen();
        const rendition = chooseRendition(this.#manifest.sequence.renditions, screen);
        if (rendition === this.rendition) return;
        this.rendition = rendition;
        this.#loader?.destroy();
        const { count, digits } = this.#manifest.sequence;
        const light = screen.saveData || screen.slow;
        this.#loader = new FrameLoader({
            count,
            url: (i) => new URL(rendition.path.replace("{frame}", String(i).padStart(digits, "0")), this.#base).href,
            stride: light ? 3 : 1,
            decoded: screen.memory <= 4 ? 16 : 28,
            ahead: light ? 40 : 110,
            onReady: () => this.#request(),
        });
        this.show(this.#progress, 1);
    };

    show(progress, direction) {
        this.#progress = progress;
        this.#loader.moveTo(frameAt(progress, this.#manifest.sequence.count), direction);
        this.#draw();
    }

    /** Pictures become ready in bursts: draw at most once per screen refresh. */
    #request() {
        this.#queued ||= requestAnimationFrame(() => {
            this.#queued = 0;
            this.#draw();
        });
    }

    #draw() {
        const frame = this.#loader.best();
        if (!frame) return;
        const focus = this.rendition.height > this.rendition.width ? 0.5 : focusAt(this.#progress);
        if (frame.bitmap === this.#drawn?.bitmap && Math.abs(focus - this.#drawn.focus) < 0.0005) return;
        this.#drawn = { bitmap: frame.bitmap, focus };
        this.#loader.shown = frame.index;
        this.frame = frame.index;
        this.#renderer.draw(frame.bitmap, focus);
        this.onFirstFrame?.();
        this.onFirstFrame = null;
    }

    get stats() {
        return { ...this.#loader.stats, frame: this.frame, rendition: this.rendition.id };
    }

    destroy() {
        this.#media.removeEventListener("change", this.#select);
        cancelAnimationFrame(this.#queued);
        this.#loader.destroy();
        this.#renderer.destroy();
    }
}

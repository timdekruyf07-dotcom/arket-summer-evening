import { Player, clipOf } from "./player.js";
import { canPlayVideo } from "./video-loader.js";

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

/**
 * Connects the page to the player: picks a rendition, reports the size of the
 * canvas and passes on the place in the film. The player runs in a worker where
 * the browser allows a canvas to be drawn from there, otherwise on this page.
 */
export class MediaController {
    #canvas;
    #setup;
    #worker = null;
    #player = null;
    #options = null;
    #place = [0, 1, 0];
    #light = false;
    #shown = { files: 0, decoded: 0, failed: 0, bytes: 0 };
    #drawn = 0;
    #video;
    #abort = new AbortController();
    #observer = new ResizeObserver(() => this.#resize());

    static async create(canvas, manifest, base, onFirstFrame) {
        const { sequence } = manifest;
        const support = await Promise.all(sequence.renditions.map((r) => Boolean(r.video) && canPlayVideo(clipOf(sequence, r))));
        return new MediaController(canvas, { sequence, base: base.href, video: support.every(Boolean) }, onFirstFrame);
    }

    constructor(canvas, setup, onFirstFrame) {
        // A canvas handed to a worker cannot be taken back: each film gets a new one.
        this.#canvas = canvas.cloneNode();
        canvas.replaceWith(this.#canvas);
        this.#setup = setup;
        this.#video = setup.video;
        this.onFirstFrame = onFirstFrame;
        this.#connect("transferControlToOffscreen" in canvas && "Worker" in globalThis);
        this.#observer.observe(this.#canvas);
        const { signal } = this.#abort;
        matchMedia("(orientation: portrait)").addEventListener("change", () => this.#select(), { signal });
        this.#select();
    }

    #connect(threaded) {
        if (!threaded) {
            this.#player = new Player(this.#canvas, this.#setup, (message) => this.#hear(message));
            return;
        }
        this.#worker = new Worker(new URL("./player-worker.js", import.meta.url), { type: "module" });
        this.#worker.onmessage = ({ data }) => this.#hear(data);
        this.#worker.onerror = (event) => {
            if (!this.onFirstFrame) return;
            event.preventDefault();
            this.#worker.terminate();
            this.#worker = null;
            const fresh = this.#canvas.cloneNode();
            this.#observer.unobserve(this.#canvas);
            this.#canvas.replaceWith(fresh);
            this.#canvas = fresh;
            this.#connect(false);
            this.#observer.observe(fresh);
            this.rendition = null;
            this.#select();
        };
        const canvas = this.#canvas.transferControlToOffscreen();
        this.#worker.postMessage({ type: "create", canvas, setup: this.#setup }, [canvas]);
    }

    #send(message) {
        if (this.#worker) this.#worker.postMessage(message);
        else if (message.type === "open") this.#player.open(message.id, message.options);
        else if (message.type === "resize") this.#player.resize(message.size);
        else if (message.type === "show") this.#player.show(message.progress, message.direction, message.time);
        else this.#player.destroy();
    }

    #hear({ type, ...message }) {
        if (type === "slow") {
            this.#light = true;
            this.#select();
        } else if (type === "stills") {
            console.warn("Video segments are unavailable; showing still images.", message.reason);
            this.#video = false;
        } else {
            this.#shown = message;
            if (message.drawn) this.#drawn += 1;
            this.onFirstFrame?.();
            this.onFirstFrame = null;
        }
    }

    #resize() {
        const { clientWidth: width, clientHeight: height } = this.#canvas;
        this.#send({ type: "resize", size: { width, height, ratio: devicePixelRatio || 1 } });
    }

    #select() {
        const screen = describeScreen();
        const rendition = chooseRendition(this.#setup.sequence.renditions, this.#light ? { ...screen, memory: 2 } : screen);
        if (rendition === this.rendition) return;
        this.rendition = rendition;
        this.#options = { small: screen.memory <= 4, light: screen.saveData || screen.slow };
        this.#resize();
        this.#send({ type: "open", id: rendition.id, options: this.#options });
        this.show(...this.#place);
    }

    get count() {
        return this.#video ? this.#setup.sequence.video.count : this.#setup.sequence.count;
    }

    show(progress, direction, time = progress) {
        this.#place = [progress, direction, time];
        this.#send({ type: "show", progress, direction, time });
    }

    get stats() {
        return { ...this.#shown, drawn: this.#drawn, count: this.count, format: this.#video ? "video" : "images", threaded: Boolean(this.#worker), rendition: this.rendition.id };
    }

    destroy() {
        this.#abort.abort();
        this.#observer.disconnect();
        this.#send({ type: "destroy" });
    }
}

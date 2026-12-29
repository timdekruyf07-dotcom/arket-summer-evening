/**
 * Plays the film from short video segments, one exact frame at a time.
 *
 * A segment is a small file with consecutive VP9 frames; every `gop`-th frame
 * stands on its own, so any frame is at most `gop` steps away in either
 * direction. WebCodecs decodes them, usually in hardware, and leaves the
 * processor free. Layout of a file: one uint32 length per frame, then the data.
 *
 * Decoded pictures are kept around the playhead only: the next ones in the
 * direction of travel and a few behind it, for a prompt change of direction.
 */
const PARALLEL = 3;
const RETRIES = 2;
const QUEUE = 4;
const KEY_COST = 0.4;

export const canPlayVideo = async (video) => {
    if (!("VideoDecoder" in globalThis) || !video) return false;
    try {
        return (await VideoDecoder.isConfigSupported(configOf(video))).supported === true;
    } catch {
        return false;
    }
};

const configOf = ({ codec, width, height }) => ({
    codec,
    codedWidth: width,
    codedHeight: height,
    colorSpace: { primaries: "bt709", transfer: "iec61966-2-1", matrix: "bt709", fullRange: false },
    optimizeForLatency: true,
});

/**
 * Every how many frames a picture is needed at this speed (frames per ms).
 * More than one per screen refresh would never be seen.
 */
export function strideAt(speed, refreshMs = 16.7) {
    return Math.max(1, Math.ceil(speed * refreshMs * 0.9 - 0.55));
}

/**
 * The same, but also no more than the device can prepare. Decoding is cheap and
 * needed for every frame; copying the result is not, so that is skipped first.
 * Beyond every fourth frame it returns `gop`: only independent frames.
 */
export function affordableStride(speed, { decodeMs, copyMs, gop }) {
    const seen = Math.min(gop, strideAt(speed));
    return [1, 2, 3, 4].find((every) => every >= seen && speed * (decodeMs + copyMs / every) <= 0.8) ?? gop;
}

/**
 * Which frames to feed next, as [first, last], or null when all is ready.
 * `cursor` is the frame the decoder can continue with without starting over.
 * `every` limits the pictures kept; the frames between them are still decoded,
 * because later ones build on them. When even that cannot keep up with the
 * scroll, only independent frames are used: fewer pictures, but on time.
 * `keyMs` is the time an independent frame takes, with copying;
 * `latency` the time from asking for a frame until it can be drawn.
 */
export function planDecode({ playhead, direction, speed, keyMs, latency = keyMs * 2, every = 1, ahead, gop, count, cursor, has }) {
    if (every >= gop) {
        const stride = gop * Math.max(1, Math.ceil((speed * keyMs) / gop / 0.7));
        const from = playhead + Math.round(speed * latency) * direction;
        const first = (direction > 0 ? Math.ceil(from / stride) : Math.floor(from / stride)) * stride;
        for (let k = 0; k < 3; k += 1) {
            const index = first + k * stride * direction;
            if (index >= 0 && index < count && !has(index)) return [index, index];
        }
        return null;
    }
    for (let d = 0; d <= ahead * Math.min(2, every); d += 1) {
        const index = playhead + d * direction;
        if (index < 0 || index >= count) return null;
        if (index % every || has(index)) continue;
        const key = index - (index % gop);
        const first = cursor > key && cursor <= index ? cursor : key;
        // Forwards, finish the group: its remaining frames are next anyway.
        return [first, direction > 0 ? Math.min(count - 1, key + gop - 1, playhead + ahead) : index].map((i, n) => (n ? Math.max(i, index) : i));
    }
    return null;
}

export class VideoLoader {
    #video;
    #url;
    #segments = new Map();
    #pending = new Map();
    #failures = new Map();
    #pictures = new Map();
    #spare = [];
    #images = [];
    #readable = true;
    #decoder = null;
    #plan = null;
    /** Frames handed to the decoder but not yet turned into a picture. */
    #coming = new Map();
    #cursor = -1;
    #inFlight = 0;
    #generation = 0;
    #lastOutput = 0;
    #copied = false;
    #every = 1;
    #strideAt = 0;
    #playhead = 0;
    #direction = 1;
    #speed = 0;
    #movedAt = 0;
    #settle = 0;
    #closed = false;

    constructor({ video, count, url, decoded = 20, ahead = 260, onReady = () => {}, onFail = () => {} }) {
        Object.assign(this, { count, decoded, ahead, onReady, onFail });
        this.#video = video;
        this.#url = url;
        this.window = Math.max(video.gop, Math.floor((decoded * 2) / 3));
        this.behind = decoded - this.window - 1;
        this.bytes = 0;
        this.decodeMs = 3;
        this.copyMs = 5;
        this.latency = 30;
        this.measured = 0;
        this.#open();
    }

    get stats() {
        return { files: this.#segments.size, decoded: this.#pictures.size, failed: this.#failures.size, bytes: this.bytes, decodeMs: this.decodeMs, copyMs: this.copyMs };
    }

    #open() {
        const generation = ++this.#generation;
        this.#inFlight = 0;
        this.#cursor = -1;
        this.#plan = null;
        this.#coming.clear();
        this.#decoder = new VideoDecoder({
            output: (frame) => (generation === this.#generation ? this.#receive(frame) : frame.close()),
            error: (error) => generation === this.#generation && !this.#closed && this.#broke(error),
        });
        this.#decoder.configure(configOf(this.#video));
    }

    #broke(error) {
        // Losing the decoder once is normal, for example after sleep.
        this.breaks = (this.breaks ?? 0) + 1;
        if (this.breaks > 3) return this.onFail(error);
        this.#open();
        this.#pump();
    }

    moveTo(index, direction) {
        const now = performance.now();
        const elapsed = Math.max(1, now - this.#movedAt);
        const speed = elapsed > 200 ? 0 : Math.abs(index - this.#playhead) / elapsed;
        this.#speed += (speed - this.#speed) * Math.min(1, elapsed / 80);
        this.#movedAt = now;
        this.#playhead = index;
        if (direction && direction !== this.#direction) {
            this.#direction = direction;
            this.#speed = 0;
        }
        this.#fetchAround();
        this.#pump();
        clearTimeout(this.#settle);
        this.#settle = setTimeout(() => {
            this.#speed = 0;
            this.#pump();
        }, 60);
    }

    // --- Loading -----------------------------------------------------------

    /** Segments in order of need: here, ahead, just behind, further ahead. */
    * #wanted() {
        const size = this.#video.segment;
        const last = Math.floor((this.count - 1) / size);
        const here = Math.floor(this.#playhead / size);
        const reach = Math.ceil(this.ahead / size);
        const order = [0, 1, 2, -1, 3, 4, -2];
        for (let d = 5; d <= reach; d += 1) order.push(d);
        for (const d of order) {
            const index = here + d * this.#direction;
            if (index >= 0 && index <= last) yield index;
        }
    }

    #fetchAround() {
        if (this.#closed) return;
        // The first file gets the whole connection: it brings the first picture.
        const parallel = this.#segments.size ? PARALLEL : 1;
        const wanted = [...this.#wanted()].filter((index) => !this.#segments.has(index) && (this.#failures.get(index) ?? 0) <= RETRIES);
        const urgent = new Set(wanted.slice(0, parallel));
        for (const [index, abort] of this.#pending) {
            // A jump or change of direction made this request pointless for now.
            if (this.#pending.size >= parallel && !urgent.has(index) && Math.abs(index * this.#video.segment - this.#playhead) > this.ahead / 2) abort.abort();
        }
        for (const index of wanted) {
            if (this.#pending.size >= parallel) return;
            if (!this.#pending.has(index)) this.#fetch(index);
        }
    }

    async #fetch(index) {
        const abort = new AbortController();
        this.#pending.set(index, abort);
        try {
            const response = await fetch(this.#url(index), { signal: abort.signal, priority: "high" });
            if (!response.ok) throw new Error(`Segment ${index}: ${response.status}`);
            const buffer = await response.arrayBuffer();
            this.#segments.set(index, this.#parse(index, buffer));
            this.#failures.delete(index);
            this.bytes += buffer.byteLength;
        } catch {
            if (!abort.signal.aborted) this.#failures.set(index, (this.#failures.get(index) ?? 0) + 1);
        } finally {
            this.#pending.delete(index);
        }
        if (this.#closed) return;
        if (index === 0 && this.#failures.get(0) > RETRIES && !this.#segments.size) return this.onFail(new Error("The film cannot be loaded."));
        this.#pump();
        this.#fetchAround();
    }

    #parse(index, buffer) {
        const { segment } = this.#video;
        const frames = Math.min(segment, this.count - index * segment);
        const sizes = new Uint32Array(buffer, 0, frames);
        const total = sizes.reduce((sum, size) => sum + size, frames * 4);
        if (total !== buffer.byteLength) throw new Error(`Segment ${index} is damaged`);
        let offset = frames * 4;
        return Array.from(sizes, (size) => new Uint8Array(buffer, (offset += size) - size, size));
    }

    #data(index) {
        return this.#segments.get(Math.floor(index / this.#video.segment))?.[index % this.#video.segment];
    }

    // --- Decoding ----------------------------------------------------------

    #offset(index) {
        return (index - this.#playhead) * this.#direction;
    }

    #pump() {
        if (this.#closed || this.#decoder.state !== "configured") return;
        while (this.#inFlight < QUEUE) {
            if (this.#plan && this.#stale(this.#plan)) this.#plan = null;
            this.#plan ??= this.#next();
            if (!this.#plan) return;
            const [index, last] = this.#plan;
            const data = this.#data(index);
            if (!data) {
                this.#plan = null;
                return;
            }
            if (!this.#inFlight) this.#lastOutput = performance.now();
            this.#decoder.decode(new EncodedVideoChunk({ type: index % this.#video.gop ? "delta" : "key", timestamp: index * 1000, data }));
            this.#inFlight += 1;
            this.#coming.set(index, performance.now());
            this.#cursor = index + 1;
            this.#plan = index < last ? [index + 1, last] : null;
        }
    }

    /** Kept low while moving fast: pictures nobody would see cost time too. */
    #stride() {
        const now = performance.now();
        // Trailing by a whole group means the estimate was too hopeful.
        const late = this.#speed && this.#offset(this.shown ?? this.#playhead) < -this.#video.gop;
        const every = late ? this.#video.gop : affordableStride(this.#speed, { decodeMs: this.decodeMs, copyMs: this.copyMs, gop: this.#video.gop });
        // Down at once, up only after a while: switching to and fro looks restless.
        if (every > this.#every || now - this.#strideAt > 600 || !this.#speed) {
            this.#every = every;
            this.#strideAt = now;
        }
        return this.#every;
    }

    #next() {
        const plan = (direction, ahead) => planDecode({
            playhead: this.#playhead, direction, speed: this.#speed, keyMs: this.decodeMs / KEY_COST + this.copyMs, latency: this.latency,
            every: this.#stride(), ahead, gop: this.#video.gop, count: this.count, cursor: this.#cursor,
            has: (index) => this.#pictures.has(index) || this.#coming.has(index) || !this.#data(index),
        });
        // At rest, also prepare for a turn.
        return plan(this.#direction, this.window) ?? (this.#speed ? null : plan(-this.#direction, this.behind));
    }

    /** True once the playhead has passed everything the plan would deliver. */
    #stale([first, last]) {
        return Math.max(this.#offset(first), this.#offset(last)) < -this.behind || Math.min(this.#offset(first), this.#offset(last)) > this.window * 2 + this.#video.gop;
    }

    async #receive(frame) {
        const index = Math.round(frame.timestamp / 1000);
        const now = performance.now();
        // Copying the previous picture took part of the time since then.
        let took = Math.max(0.5, Math.min(200, now - this.#lastOutput) - (this.#copied ? this.copyMs : 0));
        // Independent frames cost more than the average one; without correction
        // a device using only those would never dare to use the others again.
        if (index % this.#video.gop === 0) took *= KEY_COST;
        // With an empty queue this is waiting time, not work.
        if (this.#inFlight <= 1) took = Math.min(took, this.decodeMs);
        this.decodeMs += (took - this.decodeMs) * 0.1;
        this.#lastOutput = now;
        this.measured += 1;
        this.#inFlight -= 1;
        const useful = this.#keeps(index) && !this.#pictures.has(index) && index % this.#every === 0;
        this.#copied = useful;
        if (!useful) {
            frame.close();
            this.#coming.delete(index);
        }
        this.#pump();
        if (!useful) return;
        try {
            const picture = await this.#copy(frame);
            const done = performance.now();
            this.copyMs += (Math.min(200, done - now) - this.copyMs) * 0.1;
            if (this.#closed) return void (picture.width = 0);
            if (!this.#keeps(index)) return void this.#spare.push(picture);
            this.#pictures.set(index, picture);
            this.latency += (Math.min(600, done - (this.#coming.get(index) ?? now)) - this.latency) * 0.2;
            this.#evict();
            this.onReady(index);
        } catch {
            // The nearest picture stands in.
        } finally {
            frame.close();
            this.#coming.delete(index);
        }
        this.#pump();
    }

    /**
     * Copies a frame to a canvas, so the decoder gets its buffer back at once.
     * The canvases are used again and again. Frames in ordinary memory (decoded
     * in software) go through `copyTo`: drawing them makes Chromium hold on to
     * some 500 MB. Frames from a hardware decoder stay on the graphics card.
     */
    async #copy(frame) {
        const { width, height } = this.#video;
        const canvas = this.#spare.pop() ?? new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d", { alpha: false });
        if (this.#readable && frame.format?.startsWith("I420")) {
            const image = this.#images.pop() ?? new ImageData(width, height);
            try {
                await frame.copyTo(image.data, { format: "RGBA", colorSpace: "srgb" });
                context.putImageData(image, 0, 0);
                return canvas;
            } catch {
                this.#readable = false; // A browser without conversion to RGBA.
            } finally {
                this.#images.push(image);
            }
        }
        context.drawImage(frame, 0, 0, width, height);
        return canvas;
    }

    #keeps(index) {
        const d = this.#offset(index);
        if (d >= -this.behind && d <= this.window * 2 + this.#video.gop) return true;
        // Late, but still nearer than what is on screen now.
        return this.shown !== undefined && Math.abs(d) < Math.abs(this.#offset(this.shown));
    }

    #evict() {
        for (const [index, picture] of this.#pictures) {
            if (this.#keeps(index) || index === this.shown || this.#pictures.size <= 1) continue;
            this.#spare.push(picture);
            this.#pictures.delete(index);
        }
        // Too many: let go of what lies furthest from the playhead.
        while (this.#pictures.size > this.decoded + this.#video.gop) {
            let far = null;
            for (const index of this.#pictures.keys()) if (index !== this.shown && (far === null || Math.abs(index - this.#playhead) > Math.abs(far - this.#playhead))) far = index;
            this.#spare.push(this.#pictures.get(far));
            this.#pictures.delete(far);
        }
    }

    /** The requested frame, or the closest one that is ready. */
    best() {
        let best = null;
        for (const index of this.#pictures.keys()) {
            if (best === null || Math.abs(index - this.#playhead) < Math.abs(best - this.#playhead)) best = index;
        }
        return best === null ? null : { index: best, bitmap: this.#pictures.get(best) };
    }

    destroy() {
        this.#closed = true;
        this.#generation += 1;
        clearTimeout(this.#settle);
        for (const abort of this.#pending.values()) abort.abort();
        if (this.#decoder.state !== "closed") this.#decoder.close();
        // Frees the memory at once instead of at the next clean-up.
        for (const picture of [...this.#pictures.values(), ...this.#spare]) picture.width = picture.height = 0;
        this.#spare = [];
        this.#pictures.clear();
        this.#segments.clear();
    }
}

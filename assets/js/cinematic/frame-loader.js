/**
 * Loads the image sequence around the playhead.
 *
 * Compressed files are kept (a few dozen MB for the whole film); decoded
 * bitmaps are large, so only a small window around the playhead stays decoded.
 * When the reader scrolls faster than the device decodes, the window skips
 * frames: every second or third picture on time beats every picture too late.
 */
const PARALLEL = 6;
const DECODERS = 4;
const RETRIES = 2;

/** How many frames to advance per decoded picture. Speed in frames per ms. */
export function strideFor(speed, decodeMs) {
    return Math.min(12, Math.max(1, Math.ceil((speed * decodeMs) / DECODERS - 0.25)));
}

/** The frames to have decoded, most urgent first, always starting at the playhead's stride. */
export function decodeWindow({ playhead, direction, stride, size, lead = 0 }) {
    if (stride === 1 && !lead) {
        const list = [playhead];
        const back = Math.floor(size / 3);
        for (let d = 1; list.length < size; d += 1) {
            list.push(playhead + d * direction);
            if (d <= back && list.length < size) list.push(playhead - d * direction);
        }
        return list;
    }
    // Multiples of the stride, so the choice stays the same while moving along.
    const start = playhead + lead * direction;
    const first = (direction > 0 ? Math.ceil(start / stride) : Math.floor(start / stride)) * stride;
    return Array.from({ length: Math.ceil(size / 2) }, (_, k) => first + k * stride * direction);
}

export class FrameLoader {
    #url;
    #files = new Map();
    #bitmaps = new Map();
    #pending = new Map();
    #decoding = new Set();
    #failures = new Map();
    #playhead = 0;
    #direction = 1;
    #closed = false;
    #speed = 0;
    #movedAt = 0;
    #settle = 0;

    constructor({ count, url, stride = 1, decoded = 24, ahead = 90, onReady = () => {} }) {
        Object.assign(this, { count, stride, decoded, ahead, onReady });
        this.#url = url;
        this.bytes = 0;
        this.decodeMs = 0;
        // A coarse pass over the whole film first: any jump lands near a real frame.
        this.coarse = [];
        for (let gap = 32; gap >= 16; gap /= 2) {
            for (let i = 0; i < count; i += gap) if (!this.coarse.includes(i)) this.coarse.push(i);
        }
        if (!this.coarse.includes(count - 1)) this.coarse.push(count - 1);
    }

    get stats() {
        return { files: this.#files.size, decoded: this.#bitmaps.size, failed: this.#failures.size, bytes: this.bytes };
    }

    #usable(index) {
        return index >= 0 && index < this.count && (index % this.stride === 0 || index === this.count - 1 || this.coarse.includes(index));
    }

    #gaveUp(index) {
        return (this.#failures.get(index) ?? 0) > RETRIES;
    }

    /** Frames in order of need: near the playhead, coarse grid, then ahead. */
    * #wanted() {
        const p = this.#playhead;
        for (let d = 0; d <= 12; d += 1) {
            yield p + d * this.#direction;
            if (d && d <= 5) yield p - d * this.#direction;
        }
        yield* this.coarse;
        for (let d = 13; d <= this.ahead; d += 1) {
            yield p + d * this.#direction;
            if (d <= this.ahead / 3) yield p - d * this.#direction;
        }
    }

    moveTo(index, direction) {
        const now = performance.now();
        const elapsed = Math.max(1, now - this.#movedAt);
        // A jump is not a speed: only steady movement counts.
        const speed = elapsed > 200 ? 0 : Math.abs(index - this.#playhead) / elapsed;
        this.#speed += (speed - this.#speed) * Math.min(1, elapsed / 80);
        this.#movedAt = now;
        this.#playhead = index;
        if (direction) this.#direction = direction;
        this.#fill();
        this.#decodeAround();
        clearTimeout(this.#settle);
        this.#settle = setTimeout(() => {
            this.#speed = 0;
            this.#decodeAround();
        }, 120);
    }

    #fill() {
        if (this.#closed) return;
        for (const index of this.#wanted()) {
            if (this.#pending.size >= PARALLEL) return;
            if (!this.#usable(index) || this.#files.has(index) || this.#pending.has(index) || this.#gaveUp(index)) continue;
            this.#fetch(index);
        }
    }

    async #fetch(index) {
        const abort = new AbortController();
        this.#pending.set(index, abort);
        try {
            const response = await fetch(this.#url(index), { signal: abort.signal, priority: index === this.#playhead ? "high" : "auto" });
            if (!response.ok) throw new Error(`Frame ${index}: ${response.status}`);
            const blob = await response.blob();
            this.#files.set(index, blob);
            this.#failures.delete(index);
            this.bytes += blob.size;
        } catch {
            if (!this.#closed) this.#failures.set(index, (this.#failures.get(index) ?? 0) + 1);
        } finally {
            this.#pending.delete(index);
        }
        if (this.#closed) return;
        this.#decodeAround();
        this.#fill();
    }

    #decodeAround() {
        if (this.#closed) return;
        const stride = strideFor(this.#speed, this.decodeMs);
        const lead = stride > 1 ? Math.round(this.#speed * this.decodeMs) : 0;
        const wanted = decodeWindow({ playhead: this.#playhead, direction: this.#direction, stride, lead, size: this.decoded });
        const keep = new Set(wanted.filter((index) => this.#files.has(index)));
        const nearest = this.#nearestIn(this.#files);
        if (nearest !== null && !keep.size) keep.add(nearest);
        // Pictures between the playhead and the window are about to be shown.
        const reach = Math.max(this.decoded / 3, lead + stride);
        for (const [index, bitmap] of this.#bitmaps) {
            const near = Math.abs(index - this.#playhead) <= reach && this.#bitmaps.size <= this.decoded;
            if (!keep.has(index) && !near && index !== this.shown) {
                bitmap.close();
                this.#bitmaps.delete(index);
            }
        }
        for (const index of keep) {
            if (this.#decoding.size >= DECODERS) break;
            if (!this.#bitmaps.has(index) && !this.#decoding.has(index)) this.#decode(index);
        }
    }

    async #decode(index) {
        this.#decoding.add(index);
        const start = performance.now();
        try {
            const bitmap = await createImageBitmap(this.#files.get(index));
            if (this.#closed) return bitmap.close();
            const took = performance.now() - start;
            this.decodeMs += (took - this.decodeMs) * (this.decodeMs ? 0.15 : 1);
            this.#bitmaps.set(index, bitmap);
            this.onReady(index);
        } catch {
            // A damaged file counts as missing; the nearest frame stands in.
            this.#files.delete(index);
            this.#failures.set(index, RETRIES + 1);
        } finally {
            this.#decoding.delete(index);
        }
        this.#decodeAround();
    }

    #nearestIn(map) {
        let best = null;
        for (const index of map.keys()) {
            if (best === null || Math.abs(index - this.#playhead) < Math.abs(best - this.#playhead)) best = index;
        }
        return best;
    }

    /** The requested frame, or the closest one that is ready. */
    best() {
        const index = this.#nearestIn(this.#bitmaps);
        return index === null ? null : { index, bitmap: this.#bitmaps.get(index) };
    }

    destroy() {
        this.#closed = true;
        clearTimeout(this.#settle);
        for (const abort of this.#pending.values()) abort.abort();
        for (const bitmap of this.#bitmaps.values()) bitmap.close();
        this.#bitmaps.clear();
        this.#files.clear();
    }
}

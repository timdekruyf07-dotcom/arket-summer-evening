/**
 * Loads the image sequence around the playhead.
 *
 * Compressed files are kept (a few dozen MB for the whole film); decoded
 * bitmaps are large, so only a small window around the playhead stays decoded.
 */
const PARALLEL = 6;
const RETRIES = 2;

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

    constructor({ count, url, stride = 1, decoded = 24, ahead = 90, onReady = () => {} }) {
        Object.assign(this, { count, stride, decoded, ahead, onReady });
        this.#url = url;
        this.bytes = 0;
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
        this.#playhead = index;
        if (direction) this.#direction = direction;
        this.#fill();
        this.#decodeAround();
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
        const keep = new Set();
        const back = Math.floor(this.decoded / 3);
        for (let d = 0; keep.size < this.decoded && d < this.decoded; d += 1) {
            for (const i of d && d <= back ? [d, -d] : [d]) {
                const index = this.#playhead + i * this.#direction;
                if (this.#files.has(index)) keep.add(index);
            }
        }
        const nearest = this.#nearestIn(this.#files);
        if (nearest !== null) keep.add(nearest);
        for (const [index, bitmap] of this.#bitmaps) {
            if (!keep.has(index) && index !== this.shown) {
                bitmap.close();
                this.#bitmaps.delete(index);
            }
        }
        for (const index of keep) {
            if (this.#decoding.size >= 4) break;
            if (!this.#bitmaps.has(index) && !this.#decoding.has(index)) this.#decode(index);
        }
    }

    async #decode(index) {
        this.#decoding.add(index);
        try {
            const bitmap = await createImageBitmap(this.#files.get(index));
            if (this.#closed) return bitmap.close();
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
        for (const abort of this.#pending.values()) abort.abort();
        for (const bitmap of this.#bitmaps.values()) bitmap.close();
        this.#bitmaps.clear();
        this.#files.clear();
    }
}

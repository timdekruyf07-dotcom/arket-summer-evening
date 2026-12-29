import { clamp } from "./timeline.js";

/**
 * Turns the scroll position of the film section into film progress.
 * The browser scrolls natively; only the picture is eased towards the
 * position, so a coarse mouse wheel still reads as a steady camera.
 */
export class ScrollController {
    #section;
    #onProgress;
    #request = 0;
    #last = 0;
    #abort = new AbortController();

    constructor(section, onProgress) {
        this.#section = section;
        this.#onProgress = onProgress;
        this.progress = this.target = this.#read();
        const { signal } = this.#abort;
        addEventListener("scroll", () => this.#wake(), { passive: true, signal });
        addEventListener("resize", () => this.#wake(), { signal });
        onProgress(this.progress, 0);
    }

    get #distance() {
        return Math.max(1, this.#section.offsetHeight - this.#section.firstElementChild.offsetHeight);
    }

    #read() {
        return clamp(-this.#section.getBoundingClientRect().top / this.#distance);
    }

    #wake() {
        this.target = this.#read();
        if (this.#request) return;
        this.#last = performance.now();
        this.#request = requestAnimationFrame(this.#tick);
    }

    #tick = (now) => {
        const elapsed = Math.min(64, Math.max(1, now - this.#last));
        this.#last = now;
        const gap = this.target - this.progress;
        const step = Math.abs(gap) < 0.0002 ? gap : gap * (1 - Math.exp(-elapsed / 110));
        this.progress += step;
        this.#onProgress(this.progress, Math.sign(gap));
        this.#request = this.progress === this.target ? 0 : requestAnimationFrame(this.#tick);
    };

    /** Page offset at which the film shows `progress`. */
    offsetOf(progress) {
        return Math.round(this.#section.getBoundingClientRect().top + scrollY + progress * this.#distance);
    }

    /** Travels through the film instead of jumping, unless it is far away. */
    travelTo(progress) {
        const top = this.offsetOf(progress);
        const near = Math.abs(top - scrollY) < innerHeight * 5;
        if (!near) this.progress = progress - Math.sign(progress - this.progress) * 0.02;
        scrollTo({ top, behavior: near ? "smooth" : "instant" });
        this.#wake();
    }

    destroy() {
        this.#abort.abort();
        cancelAnimationFrame(this.#request);
        this.#request = 0;
    }
}

import { clamp } from "./timeline.js";

/**
 * How stiffly the picture follows the page, per second. The picture trails a
 * steady scroll by 2 / STIFFNESS (50 ms) and settles within about 0.2 s.
 */
const STIFFNESS = 40;

/**
 * One step of a critically damped spring: it speeds up and slows down
 * gradually, never overshoots a resting target and does not depend on the
 * refresh rate. Exact solution, so an uneven refresh does no harm.
 */
export function follow({ position, velocity }, target, seconds, stiffness = STIFFNESS) {
    const gap = position - target;
    const pull = (velocity + stiffness * gap) * seconds;
    const decay = Math.exp(-stiffness * seconds);
    return { position: target + (gap + pull) * decay, velocity: (velocity - stiffness * pull) * decay };
}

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
    #velocity = 0;
    #abort = new AbortController();

    constructor(section, onProgress, { rest = 0.0001 } = {}) {
        this.#section = section;
        this.#onProgress = onProgress;
        this.rest = rest;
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
        const next = follow({ position: this.progress, velocity: this.#velocity }, this.target, elapsed / 1000);
        // Close enough that no other picture would be shown: stop at once.
        const arrived = Math.abs(gap) < this.rest && Math.abs(next.velocity) < this.rest * 30;
        const before = this.progress;
        this.progress = arrived ? this.target : clamp(next.position);
        this.#velocity = arrived ? 0 : next.velocity;
        this.#onProgress(this.progress, Math.sign(this.progress - before));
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
        if (!near) {
            this.progress = clamp(progress - Math.sign(progress - this.progress) * 0.01);
            this.#velocity = 0;
        }
        scrollTo({ top, behavior: near ? "smooth" : "instant" });
        this.#wake();
    }

    destroy() {
        this.#abort.abort();
        cancelAnimationFrame(this.#request);
        this.#request = 0;
    }
}

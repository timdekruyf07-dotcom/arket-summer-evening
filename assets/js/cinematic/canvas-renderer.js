/** Draws a frame like `object-fit: cover`, with a movable focus point. */
export class CanvasRenderer {
    #context;
    #last = null;

    constructor(canvas) {
        this.canvas = canvas;
        this.#context = canvas.getContext("2d", { alpha: false });
        this.#observer.observe(canvas);
    }

    #observer = new ResizeObserver(() => {
        this.#fit();
        if (this.#last) this.draw(...this.#last);
    });

    #fit() {
        // Never allocate more pixels than the film can fill.
        const ratio = Math.min(devicePixelRatio || 1, 2, 1920 / Math.max(1, Math.max(this.canvas.clientWidth, this.canvas.clientHeight)));
        const width = Math.round(this.canvas.clientWidth * Math.max(ratio, 0.75));
        const height = Math.round(this.canvas.clientHeight * Math.max(ratio, 0.75));
        if (width === this.canvas.width && height === this.canvas.height) return;
        this.canvas.width = width;
        this.canvas.height = height;
    }

    draw(bitmap, focus) {
        const { width, height } = this.canvas;
        if (!width || !bitmap.width) return;
        const scale = Math.max(width / bitmap.width, height / bitmap.height);
        const w = width / scale;
        const h = height / scale;
        const x = Math.min(bitmap.width - w, Math.max(0, bitmap.width * focus - w / 2));
        this.#context.imageSmoothingQuality = scale > 1 ? "medium" : "high";
        this.#context.drawImage(bitmap, x, (bitmap.height - h) / 2, w, h, 0, 0, width, height);
        this.#last = [bitmap, focus];
    }

    destroy() {
        this.#observer.disconnect();
        this.#last = null;
    }
}

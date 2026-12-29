/** Share of the picture kept outside the view on each side, to move it along. */
export const MARGIN = 0.007;

/** Draws a frame like `object-fit: cover`, with a movable focus point. */
export class CanvasRenderer {
    #context;
    #size = { width: 0, height: 0, ratio: 1 };
    #last = null;
    #rect = "";

    constructor(canvas) {
        this.canvas = canvas;
        this.#context = canvas.getContext("2d", { alpha: false });
    }

    /** Takes the size of the canvas on the page, in CSS pixels. */
    resize(size) {
        this.#size = size;
        this.#fit();
        if (this.#last) this.draw(...this.#last);
    }

    /** Allocates no more pixels than the screen shows or the picture contains. */
    #fit() {
        const { width: w, height: h, ratio } = this.#size;
        if (!w || !h) return;
        const [bitmap] = this.#last ?? [];
        const native = bitmap ? Math.min(bitmap.width / w, bitmap.height / h) : 1;
        const scale = Math.min(ratio, 2, native);
        const width = Math.round(w * scale);
        const height = Math.round(h * scale);
        if (width === this.canvas.width && height === this.canvas.height) return;
        this.canvas.width = width;
        this.canvas.height = height;
        this.#rect = "";
    }

    /** `move` is the zoom and shift since the frame, in shares of its width. Returns whether anything changed. */
    draw(bitmap, focus, move = { zoom: 0, x: 0, y: 0 }) {
        const other = bitmap !== this.#last?.[0];
        const resized = bitmap.width !== this.#last?.[0].width;
        this.#last = [bitmap, focus, move];
        if (resized) this.#fit();
        const { width, height } = this.canvas;
        if (!width || !bitmap.width) return false;
        const inner = 1 - 2 * MARGIN;
        const scale = Math.max(width / (bitmap.width * inner), height / (bitmap.height * inner));
        const zoom = 1 + move.zoom;
        const w = width / scale;
        const h = height / scale;
        const edge = bitmap.width * MARGIN;
        const left = Math.min(bitmap.width - w - edge, Math.max(edge, bitmap.width * focus - w / 2));
        // From the place in the view back to the place in the frame.
        const x = bitmap.width / 2 + (left - bitmap.width / 2 - move.x * bitmap.width) / zoom;
        const y = bitmap.height / 2 + (-h / 2 - move.y * bitmap.width) / zoom;
        const fit = (value, size, most) => Math.min(most - size, Math.max(0, value));
        const [sw, sh] = [Math.min(bitmap.width, w / zoom), Math.min(bitmap.height, h / zoom)];
        const rect = [fit(x, sw, bitmap.width), fit(y, sh, bitmap.height), sw, sh];
        const key = rect.map((value) => value.toFixed(2)).join();
        if (!other && key === this.#rect) return false;
        this.#rect = key;
        this.#context.imageSmoothingQuality = "medium";
        this.#context.drawImage(bitmap, ...rect, 0, 0, width, height);
        return true;
    }
}

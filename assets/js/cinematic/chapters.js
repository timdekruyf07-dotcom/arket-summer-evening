import { CHAPTERS, captionAt, chapterAt } from "./timeline.js";

/**
 * Captions, chapter navigation and progress line; a pure function of film time.
 * Everything that moves uses opacity and transforms on layers of its own, and is
 * only written when it changes: the picture needs the time more than the text.
 */
export class Chapters {
    #captions;
    #links;
    #film;
    #current = null;
    #written = new Map();
    #line;
    #shade;

    constructor(film, travelTo) {
        this.#film = film;
        this.#captions = CHAPTERS.map((chapter) => [chapter, film.querySelector(`#${chapter.id} .chapter-text`)]);
        this.#links = new Map([...film.querySelectorAll(".chapter-nav a")].map((link) => [link.hash.slice(1), link]));
        this.#line = film.querySelector(".film-progress");
        this.#shade = film.querySelector(".caption-shade");
        this.abort = new AbortController();
        document.addEventListener("click", (event) => {
            const link = event.target.closest("a[href^='#']");
            const chapter = link && CHAPTERS.find(({ id }) => `#${id}` === link.hash);
            if (!chapter || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            travelTo(chapter.hold);
            if (link.closest(".chapter-nav")) return;
            film.querySelector(`#${chapter.id}`).focus({ preventScroll: true });
        }, { signal: this.abort.signal });
    }

    #write(element, property, value) {
        let known = this.#written.get(element);
        if (!known) this.#written.set(element, (known = {}));
        if (known[property] === value) return;
        known[property] = value;
        element.style[property] = value;
    }

    show(time, progress = time) {
        let caption = 0;
        for (const [chapter, element] of this.#captions) {
            const { opacity, drift } = captionAt(chapter, time);
            this.#write(element, "opacity", opacity.toFixed(2));
            // Hidden captions leave the tab order but stay in the document.
            this.#write(element, "visibility", opacity < 0.02 ? "hidden" : "visible");
            if (opacity >= 0.02) this.#write(element, "translate", `0 ${(-drift * 1.6).toFixed(2)}rem`);
            caption = Math.max(caption, opacity);
        }
        this.#write(this.#line, "transform", `scaleX(${progress.toFixed(4)})`);
        this.#write(this.#shade, "opacity", caption.toFixed(2));
        const { id } = chapterAt(time);
        if (id === this.#current) return;
        this.#links.get(this.#current)?.removeAttribute("aria-current");
        this.#links.get(id)?.setAttribute("aria-current", "step");
        this.#film.dataset.chapter = id;
        this.#current = id;
    }

    destroy() {
        this.abort.abort();
        for (const element of this.#written.keys()) element.removeAttribute("style");
    }
}

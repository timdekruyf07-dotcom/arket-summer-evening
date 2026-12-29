import { CHAPTERS, captionAt, chapterAt } from "./timeline.js";

/** Captions, chapter navigation and progress line; a pure function of progress. */
export class Chapters {
    #captions;
    #links;
    #film;
    #current = null;

    constructor(film, travelTo) {
        this.#film = film;
        this.#captions = CHAPTERS.map((chapter) => [chapter, film.querySelector(`#${chapter.id} .chapter-text`)]);
        this.#links = new Map([...film.querySelectorAll(".chapter-nav a")].map((link) => [link.hash.slice(1), link]));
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

    show(progress) {
        let caption = 0;
        for (const [chapter, element] of this.#captions) {
            const { opacity, drift } = captionAt(chapter, progress);
            element.style.opacity = opacity.toFixed(3);
            element.style.translate = `0 ${(-drift * 1.6).toFixed(2)}rem`;
            caption = Math.max(caption, opacity);
            // Hidden captions leave the tab order but stay in the document.
            element.classList.toggle("is-away", opacity < 0.02);
        }
        this.#film.style.setProperty("--progress", progress.toFixed(4));
        this.#film.style.setProperty("--caption", caption.toFixed(3));
        const { id } = chapterAt(progress);
        if (id === this.#current) return;
        this.#links.get(this.#current)?.removeAttribute("aria-current");
        this.#links.get(id)?.setAttribute("aria-current", "step");
        this.#film.dataset.chapter = id;
        this.#current = id;
    }

    destroy() {
        this.abort.abort();
        for (const [, element] of this.#captions) {
            element.removeAttribute("style");
            element.classList.remove("is-away");
        }
        this.#film.style.removeProperty("--progress");
    }
}

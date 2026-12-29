import { Chapters } from "./chapters.js";
import { MediaController } from "./media-controller.js";
import { ScrollController } from "./scroll-controller.js";
import { CHAPTERS, createPace } from "./timeline.js";

const MANIFEST = new URL("../../cinematic/manifest.json", import.meta.url);

/** Starts the film. Resolves to `null` when its media is unavailable. */
export async function startFilm(section) {
    let manifest;
    try {
        const response = await fetch(MANIFEST);
        if (!response.ok) throw new Error(String(response.status));
        manifest = await response.json();
        if (!manifest.sequence?.count || !manifest.sequence.renditions?.length) throw new Error("no sequence");
    } catch (error) {
        console.warn("The film is unavailable; showing the still edition.", error);
        return null;
    }
    // Scroll positions are shares of the scroll distance; chapters use film time.
    const pace = createPace(manifest.sequence.pace);
    const media = await MediaController.create(section.querySelector("canvas"), manifest, MANIFEST, () => section.classList.add("has-picture"));
    let scroll;
    const chapters = new Chapters(section, (time) => scroll.travelTo(pace.scrollAt(time)));
    scroll = new ScrollController(section, (progress, direction) => {
        const time = pace.timeAt(progress);
        media.show(progress, direction, time);
        chapters.show(time, progress);
    }, { rest: 0.04 / media.count });
    const linked = CHAPTERS.find(({ id }) => `#${id}` === location.hash);
    if (linked) scrollTo({ top: scroll.offsetOf(pace.scrollAt(linked.hold)), behavior: "instant" });
    return {
        get state() {
            return { progress: scroll.progress, target: scroll.target, time: pace.timeAt(scroll.progress), ...media.stats };
        },
        destroy() {
            scroll.destroy();
            chapters.destroy();
            media.destroy();
            section.classList.remove("has-picture");
        },
    };
}

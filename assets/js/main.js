import { onPreferenceChange, setFilm, wantsFilm } from "./cinematic/accessibility.js";
import { startFilm } from "./cinematic/film.js";
import { initializeSound } from "./sound.js";

const root = document.documentElement;
const section = document.getElementById("film");
const motionToggle = document.querySelector("[data-motion-toggle]");
let film = null;

async function show(edition) {
    film?.destroy();
    film = null;
    root.classList.toggle("is-film", edition);
    if (edition) {
        film = await startFilm(section);
        // Without media the illustrated chapters take over; nothing is lost.
        if (!film) root.classList.remove("is-film");
    }
    motionToggle.textContent = root.classList.contains("is-film") ? "Show as still images" : "Show as film";
}

motionToggle.addEventListener("click", async () => {
    const edition = !root.classList.contains("is-film");
    setFilm(edition);
    await show(edition);
    scrollTo({ top: 0, behavior: "instant" });
});
onPreferenceChange(show);

// The header turns dark-on-light once the film has passed.
new IntersectionObserver(([entry]) => root.classList.toggle("past-film", !entry.isIntersecting), { rootMargin: "-60px 0px 0px 0px" }).observe(section);

initializeSound();
show(wantsFilm());

/** Read-only state for tests and diagnostics. */
Object.defineProperty(window, "arketFilm", { get: () => film?.state ?? null });

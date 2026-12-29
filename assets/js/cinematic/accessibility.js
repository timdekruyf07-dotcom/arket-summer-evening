/**
 * Decides between the film and the still edition (illustrated chapters in
 * normal document flow). The visitor's choice outranks the system setting.
 */
const KEY = "arket-evening-motion";
const query = matchMedia("(prefers-reduced-motion: reduce)");

function stored() {
    try {
        return localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

export const wantsFilm = () => (stored() ?? (query.matches ? "still" : "film")) === "film";

export function setFilm(on) {
    try {
        localStorage.setItem(KEY, on ? "film" : "still");
    } catch {
        // Private browsing: the choice lasts for this visit only.
    }
}

export function onPreferenceChange(callback) {
    query.addEventListener("change", () => {
        if (!stored()) callback(wantsFilm());
    });
}

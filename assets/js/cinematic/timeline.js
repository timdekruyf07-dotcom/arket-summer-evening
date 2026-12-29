/**
 * The film, described as data.
 *
 * Progress runs from 0 (first frame) to 1 (last frame). `start`/`end` mark a
 * chapter, `hold` is where the chapter navigation lands. `text` lists when the
 * caption is fully in and when it starts to leave; `focus` is the horizontal
 * point of interest (0 left – 1 right) used when a narrow screen crops the
 * image. Copy lives in index.html, so it stays readable without JavaScript.
 */
export const CHAPTERS = Object.freeze([
    { id: "arrival", start: 0, end: 0.13, hold: 0, text: [0, 0.055], focus: 0.47, camera: "Slow approach across the street" },
    { id: "entrance", start: 0.13, end: 0.245, hold: 0.185, text: [0.165, 0.205], focus: 0.5, camera: "Level push through the open doors" },
    { id: "space", start: 0.245, end: 0.365, hold: 0.315, text: [0.285, 0.34], focus: 0.5, camera: "The full interior opens up" },
    { id: "collection", start: 0.365, end: 0.525, hold: 0.44, text: [0.41, 0.475], focus: 0.56, camera: "Glide past the circular rail" },
    { id: "materials", start: 0.525, end: 0.665, hold: 0.6, text: [0.572, 0.628], focus: 0.5, camera: "Descend to the still life" },
    { id: "accessories", start: 0.665, end: 0.765, hold: 0.725, text: [0.7, 0.745], focus: 0.52, camera: "Along the tiled shelves" },
    { id: "stillness", start: 0.765, end: 0.888, hold: 0.835, text: [0.81, 0.862], focus: 0.5, camera: "Settle beside the sofa" },
    { id: "orchestra", start: 0.888, end: 0.958, hold: 0.935, text: [0.91, 0.942], focus: 0.5, camera: "Turn towards the projection" },
    { id: "finale", start: 0.958, end: 1, hold: 1, text: [0.99, 1], focus: 0.5, camera: "Withdraw to the closing view" },
]);

/** Share of the film in which a caption fades in or out. */
export const FADE = 0.022;

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = (x) => x * x * (3 - 2 * x);

export function chapterAt(progress) {
    return CHAPTERS.findLast((chapter) => progress >= chapter.start - 1e-6) ?? CHAPTERS[0];
}

/** Opacity (0–1) and drift (-1 before, 0 in place, 1 after) of a caption. */
export function captionAt({ text: [from, to] }, progress) {
    const before = from === 0 ? 1 : ease(clamp((progress - from + FADE) / FADE));
    const after = to === 1 ? 1 : ease(clamp((to + FADE - progress) / FADE));
    return { opacity: Math.min(before, after), drift: before < 1 ? before - 1 : 1 - after };
}

/** Horizontal focus, eased from one chapter hold to the next. */
export function focusAt(progress) {
    const next = CHAPTERS.findIndex((chapter) => chapter.hold >= progress);
    if (next <= 0) return CHAPTERS[next === 0 ? 0 : CHAPTERS.length - 1].focus;
    const a = CHAPTERS[next - 1];
    const b = CHAPTERS[next];
    return a.focus + (b.focus - a.focus) * ease((progress - a.hold) / (b.hold - a.hold));
}

/**
 * Converts between scrolling and film time. Quick turns of the camera get more
 * scroll distance than quiet passages, so the picture never races ahead of the
 * hand. `curve` holds the film time at evenly spaced scroll positions.
 */
export function createPace(curve = [0, 1]) {
    const last = curve.length - 1;
    return {
        timeAt(scroll) {
            const x = clamp(scroll) * last;
            const i = Math.min(last - 1, Math.floor(x));
            return curve[i] + (curve[i + 1] - curve[i]) * (x - i);
        },
        scrollAt(time) {
            const i = clamp(curve.findLastIndex((value) => value <= time), 0, last - 1);
            return clamp((i + (time - curve[i]) / (curve[i + 1] - curve[i])) / last);
        },
    };
}

export const frameAt = (progress, count) => clamp(Math.round(progress * (count - 1)), 0, count - 1);

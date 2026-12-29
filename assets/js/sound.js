/** Optional music: off until asked for, remembered, never in the way. */
const SOURCE = new URL("../audio/gymnopedie.mp3", import.meta.url).href;
const KEY = "arket-evening-sound";
const VOLUME = 0.55;

export function initializeSound() {
    const buttons = [...document.querySelectorAll("[data-sound-toggle]")];
    const label = document.querySelector("[data-sound-label]");
    let audio = null;
    let on = false;
    let fade = 0;

    function reflect(message) {
        for (const button of buttons) button.setAttribute("aria-pressed", String(on));
        label.textContent = message ?? (on ? "Sound on" : "Sound off");
        document.documentElement.classList.toggle("has-sound", on);
    }

    function fadeTo(volume) {
        cancelAnimationFrame(fade);
        const from = audio.volume;
        const start = performance.now();
        const step = (now) => {
            const x = Math.min(1, Math.max(0, (now - start) / 1400));
            audio.volume = from + (volume - from) * x;
            if (x < 1) fade = requestAnimationFrame(step);
            else if (volume === 0) audio.pause();
        };
        fade = requestAnimationFrame(step);
    }

    async function toggle() {
        on = !on;
        try {
            localStorage.setItem(KEY, on ? "on" : "off");
        } catch {
            // Remembering is a convenience, not a requirement.
        }
        if (!audio) {
            audio = new Audio(SOURCE);
            audio.loop = true;
            audio.volume = 0;
        }
        reflect();
        if (!on) return fadeTo(0);
        try {
            await audio.play();
            if (on) fadeTo(VOLUME);
        } catch (error) {
            on = false;
            // An interrupted start is a quick second click, not a fault.
            reflect(error.name === "AbortError" ? undefined : "Sound unavailable");
        }
    }

    for (const button of buttons) button.addEventListener("click", toggle);
    document.addEventListener("visibilitychange", () => {
        if (!audio || !on) return;
        if (document.hidden) audio.pause();
        else audio.play().catch(() => {});
    });
    try {
        // Browsers require a gesture, so a returning listener resumes on the first one.
        if (localStorage.getItem(KEY) === "on") {
            const resume = (event) => {
                removeEventListener("pointerdown", resume);
                removeEventListener("keydown", resume);
                if (!on && !event.target.closest?.("[data-sound-toggle]")) toggle();
            };
            addEventListener("pointerdown", resume);
            addEventListener("keydown", resume);
        }
    } catch {
        // No storage, no memory.
    }
    reflect();
}

/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   AUDIO AND ATMOSPHERE CONTROLLER
========================================================== */

import {

    AUDIO_CONFIG,

    UI_TEXT,

    WEBSITE_CONFIG,

    normalizeVolume

} from "./config.js";

import appState, {

    AUDIO_STATUS

} from "./state.js";

import {

    byId,

    selectAll,

    setText,

    setPressed,

    animateValue,

    easeInOutSine,

    EventManager,

    showToast,

    appEvents,

    prefersReducedMotion

} from "./utils.js";


/* ==========================================================
   01. AUDIO CONTROLLER
========================================================== */

export class AudioController {

    constructor(options = {}) {

        this.audio =

            options.audio ||

            byId("ambient-audio");

        this.events = new EventManager();

        this.initialized = false;

        this.destroyed = false;

        this.fadeAnimation = null;

        this.playPromise = null;

        this.playing = false;

        this.desiredPlaying = false;

        this.operationId = 0;

        this.pausedByVisibility = false;

        this.previousPlayingState = false;

        this.unsubscribers = [];

        this.buttons = [];

        this.statusElement = null;

        this.volumeInput = null;

        this.settings = appState.getSettings();

        this.targetVolume = normalizeVolume(

            this.settings.volume

        );

    }


    /* ======================================================
       02. INITIALIZATION
    ====================================================== */

    init() {

        if (this.initialized || this.destroyed) {

            return this;

        }

        this.initialized = true;

        this.buttons = selectAll(

            "[data-sound-toggle]"

        );

        this.statusElement = byId(

            "audio-status"

        );

        this.volumeInput = byId(

            "audio-volume"

        );

        if (!this.audio) {

            this.audio = document.createElement(

                "audio"

            );

            this.audio.id = "ambient-audio";

            document.body.appendChild(this.audio);

        }

        this.configureAudio();

        this.registerEvents();

        this.syncVolumeControl();

        this.updateButtons();

        appState.setAudioAvailable(true);

        appState.setAudioStatus(

            AUDIO_STATUS.IDLE

        );

        /*
           Music is intentionally not started automatically.

           A remembered preference must not override
           the visitor's need to approve audio playback.
        */

        this.desiredPlaying = false;

        return this;

    }


    /* ======================================================
       03. AUDIO CONFIGURATION
    ====================================================== */

    configureAudio() {

        this.audio.autoplay = false;

        this.audio.loop = AUDIO_CONFIG.loop;

        this.audio.preload = "none";

        this.audio.volume = 0;

        this.audio.muted = false;

        this.audio.setAttribute(

            "playsinline",

            ""

        );

        if (

            !this.audio.getAttribute("src") &&

            !this.audio.querySelector("source")

        ) {

            this.audio.src = AUDIO_CONFIG.source;

        }

    }


    /* ======================================================
       04. EVENT REGISTRATION
    ====================================================== */

    registerEvents() {

        this.buttons.forEach(button => {

            this.events.add(

                button,

                "click",

                () => {

                    this.toggle();

                }

            );

        });

        if (this.volumeInput) {

            this.events.add(

                this.volumeInput,

                "input",

                event => {

                    const value =

                        Number(event.target.value) /

                        100;

                    this.setVolume(value);

                }

            );

        }

        this.events.add(

            this.audio,

            "playing",

            () => {

                this.handlePlaying();

            }

        );

        this.events.add(

            this.audio,

            "pause",

            () => {

                this.handlePause();

            }

        );

        this.events.add(

            this.audio,

            "waiting",

            () => {

                this.handleWaiting();

            }

        );

        this.events.add(

            this.audio,

            "error",

            () => {

                if (this.desiredPlaying) {

                    this.handleError(

                        this.audio.error ||

                        new Error(

                            "Audio could not be loaded."

                        )

                    );

                }

            }

        );

        this.events.add(

            this.audio,

            "ended",

            () => {

                this.handleEnded();

            }

        );

        this.events.add(

            document,

            "visibilitychange",

            () => {

                this.handleVisibilityChange();

            }

        );

        this.unsubscribers.push(

            appState.subscribeToSettings(

                event => {

                    this.handleSettingsChange(event);

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "audio:toggle",

                () => {

                    this.toggle();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "audio:play",

                () => {

                    this.play();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "audio:pause",

                () => {

                    this.pause();

                }

            )

        );

    }


    /* ======================================================
       05. PLAYBACK HELPERS
    ====================================================== */

    isPlaying() {

        return (

            Boolean(this.audio) &&

            !this.audio.paused &&

            !this.audio.ended &&

            this.playing

        );

    }

    isRequested() {

        return this.desiredPlaying;

    }

    getVolume() {

        return this.targetVolume;

    }

    getStatus() {

        return appState.getAudio().status;

    }


    /* ======================================================
       06. TOGGLE PLAYBACK
    ====================================================== */

    async toggle() {

        if (!this.initialized) {

            this.init();

        }

        if (

            this.desiredPlaying ||

            this.isPlaying() ||

            this.playPromise

        ) {

            return this.pause();

        }

        return this.play();

    }


    /* ======================================================
       07. START PLAYBACK
    ====================================================== */

    async play(options = {}) {

        if (this.destroyed) {

            return false;

        }

        if (!this.initialized) {

            this.init();

        }

        const operationId = ++this.operationId;

        this.desiredPlaying = true;

        this.cancelFade();

        this.pausedByVisibility = false;

        if (

            !options.temporary

        ) {

            appState.setAudioRequested(true);

        }

        appState.setAudioError(null);

        appState.setAudioAvailable(true);

        if (this.isPlaying()) {

            this.playPromise = null;

            this.fadeTo(

                this.targetVolume,

                400

            );

            this.updateButtons();

            return true;

        }

        appState.setAudioStatus(

            AUDIO_STATUS.LOADING

        );

        this.setStatus(

            "Loading the atmosphere..."

        );

        this.updateButtons();

        try {

            this.audio.muted = false;

            this.audio.volume = 0;

            /*
               The play() call happens immediately
               within the visitor's interaction.

               This is important for browser autoplay
               restrictions, especially on mobile.
            */

            const playback = this.audio.play();

            this.playPromise = Promise.resolve(

                playback

            );

            await this.playPromise;

            if (

                operationId !== this.operationId ||

                this.destroyed ||

                !this.desiredPlaying

            ) {

                if (

                    !this.desiredPlaying &&

                    !this.audio.paused

                ) {

                    this.audio.pause();

                }

                return false;

            }

            this.playPromise = null;

            this.playing = true;

            appState.setAudioEnabled(true);

            appState.setAudioStatus(

                AUDIO_STATUS.PLAYING

            );

            this.fadeTo(

                this.targetVolume,

                prefersReducedMotion()

                    ? 150

                    : AUDIO_CONFIG.fadeInDuration

            );

            this.setStatus("");

            this.updateButtons();

            appEvents.emit(

                "audio:started"

            );

            return true;

        } catch (error) {

            if (operationId !== this.operationId) {

                return false;

            }

            this.playPromise = null;

            if (

                error.name === "AbortError" &&

                !this.desiredPlaying

            ) {

                return false;

            }

            this.handleError(error);

            return false;

        }

    }


    /* ======================================================
       08. PAUSE PLAYBACK
    ====================================================== */

    async pause(options = {}) {

        if (!this.audio || this.destroyed) {

            return false;

        }

        const operationId = ++this.operationId;

        this.desiredPlaying = false;

        this.playPromise = null;

        this.cancelFade();

        if (!options.temporary) {

            appState.setAudioRequested(false);

            this.pausedByVisibility = false;

        }

        this.updateButtons();

        const immediate =

            options.immediate ||

            document.hidden ||

            this.audio.paused;

        if (immediate) {

            this.audio.volume = 0;

            this.audio.pause();

        } else {

            const animation = this.fadeTo(

                0,

                AUDIO_CONFIG.fadeOutDuration

            );

            await animation.promise;

            if (

                operationId !== this.operationId ||

                this.desiredPlaying ||

                this.destroyed

            ) {

                return false;

            }

            this.audio.pause();

        }

        if (operationId !== this.operationId) {

            return false;

        }

        this.playing = false;

        appState.setAudioEnabled(false);

        appState.setAudioStatus(

            AUDIO_STATUS.PAUSED

        );

        this.setStatus("");

        this.updateButtons();

        appEvents.emit(

            "audio:paused"

        );

        return true;

    }


    /* ======================================================
       09. STOP PLAYBACK
    ====================================================== */

    async stop() {

        const stopped = await this.pause({

            immediate: true

        });

        if (!stopped) {

            return false;

        }

        try {

            this.audio.currentTime = 0;

        } catch {

            // The audio file may not have loaded yet.

        }

        appState.setAudioStatus(

            AUDIO_STATUS.IDLE

        );

        return true;

    }


    /* ======================================================
       10. SMOOTH VOLUME TRANSITIONS
    ====================================================== */

    fadeTo(volume, duration = 500) {

        this.cancelFade();

        const target = normalizeVolume(volume);

        const from = this.audio.volume;

        let animation;

        animation = animateValue({

            from,

            to: target,

            duration,

            easing: easeInOutSine,

            onUpdate: value => {

                if (

                    !this.destroyed &&

                    this.audio

                ) {

                    this.audio.volume =

                        normalizeVolume(value);

                }

            },

            onComplete: () => {

                if (

                    this.fadeAnimation === animation

                ) {

                    this.fadeAnimation = null;

                }

            }

        });

        this.fadeAnimation = animation.finished

            ? null

            : animation;

        return animation;

    }

    cancelFade() {

        if (!this.fadeAnimation) {

            return;

        }

        this.fadeAnimation.cancel();

        this.fadeAnimation = null;

    }


    /* ======================================================
       11. VOLUME CONTROL
    ====================================================== */

    setVolume(value, persist = true) {

        const volume = normalizeVolume(value);

        this.targetVolume = volume;

        if (persist) {

            appState.setVolume(volume);

        }

        if (

            this.desiredPlaying &&

            !this.audio.paused

        ) {

            this.fadeTo(

                volume,

                140

            );

        }

        this.syncVolumeControl();

        appEvents.emit(

            "audio:volume",

            volume

        );

        return volume;

    }

    syncVolumeControl() {

        if (!this.volumeInput) {

            return;

        }

        const percentage = Math.round(

            this.targetVolume * 100

        );

        this.volumeInput.value = String(

            percentage

        );

        this.volumeInput.setAttribute(

            "aria-valuetext",

            `${percentage}%`

        );

    }


    /* ======================================================
       12. PLAYING EVENT
    ====================================================== */

    handlePlaying() {

        if (!this.desiredPlaying) {

            this.audio.pause();

            return;

        }

        this.playing = true;

        appState.setAudioEnabled(true);

        appState.setAudioStatus(

            AUDIO_STATUS.PLAYING

        );

        this.setStatus("");

        this.updateButtons();

    }


    /* ======================================================
       13. PAUSE EVENT
    ====================================================== */

    handlePause() {

        if (!this.audio.paused) {

            return;

        }

        this.playing = false;

        appState.setAudioEnabled(false);

        if (!this.desiredPlaying) {

            appState.setAudioStatus(

                AUDIO_STATUS.PAUSED

            );

        }

        this.updateButtons();

    }


    /* ======================================================
       14. BUFFERING EVENT
    ====================================================== */

    handleWaiting() {

        if (!this.desiredPlaying) {

            return;

        }

        appState.setAudioStatus(

            AUDIO_STATUS.LOADING

        );

        this.setStatus(

            "Loading the atmosphere..."

        );

        this.updateButtons();

    }


    /* ======================================================
       15. ENDED EVENT
    ====================================================== */

    handleEnded() {

        if (

            AUDIO_CONFIG.loop &&

            this.desiredPlaying

        ) {

            try {

                this.audio.currentTime = 0;

            } catch {

                // Playback will restart if supported.

            }

            this.play({

                temporary: true

            });

            return;

        }

        this.playing = false;

        this.desiredPlaying = false;

        appState.setAudioEnabled(false);

        appState.setAudioRequested(false);

        this.updateButtons();

    }


    /* ======================================================
       16. AUDIO ERROR HANDLING
    ====================================================== */

    handleError(error) {

        if (this.destroyed) {

            return;

        }

        this.operationId++;

        this.cancelFade();

        this.desiredPlaying = false;

        this.playing = false;

        this.playPromise = null;

        if (this.audio) {

            this.audio.pause();

            this.audio.volume = 0;

        }

        const blockedByBrowser =

            error?.name === "NotAllowedError";

        const message = blockedByBrowser

            ? "Select the sound button to enable music."

            : UI_TEXT.audio.error;

        appState.setAudioEnabled(false);

        appState.setAudioRequested(false);

        appState.setAudioAvailable(

            blockedByBrowser

        );

        appState.setAudioError(

            error || message

        );

        this.setStatus(message);

        this.updateButtons();

        showToast(message, {

            duration:

                WEBSITE_CONFIG.toast.duration,

            maximumVisible:

                WEBSITE_CONFIG.toast.maximumVisible

        });

        appEvents.emit(

            "audio:error",

            {

                message,

                error

            }

        );

        console.warn(

            "ARKET audio:",

            message

        );

    }


    /* ======================================================
       17. DOCUMENT VISIBILITY
    ====================================================== */

    handleVisibilityChange() {

        if (

            !AUDIO_CONFIG.muteWhenHidden ||

            this.destroyed

        ) {

            return;

        }

        if (document.hidden) {

            this.previousPlayingState =

                this.desiredPlaying ||

                this.isPlaying();

            if (this.previousPlayingState) {

                this.pausedByVisibility = true;

                this.pause({

                    immediate: true,

                    temporary: true

                });

            }

            return;

        }

        if (

            this.pausedByVisibility &&

            this.previousPlayingState &&

            appState.getSettings().soundEnabled

        ) {

            this.pausedByVisibility = false;

            this.previousPlayingState = false;

            this.play({

                temporary: true

            });

        }

    }


    /* ======================================================
       18. SETTINGS SYNCHRONIZATION
    ====================================================== */

    handleSettingsChange(event) {

        const {

            settings,

            changedKeys

        } = event;

        this.settings = {

            ...settings

        };

        if (

            changedKeys.includes("volume") &&

            settings.volume !== this.targetVolume

        ) {

            this.setVolume(

                settings.volume,

                false

            );

        }

        if (

            changedKeys.includes("soundEnabled") &&

            !settings.soundEnabled &&

            this.desiredPlaying

        ) {

            this.pause({

                temporary: true

            });

        }

    }


    /* ======================================================
       19. SOUND BUTTON SYNCHRONIZATION
    ====================================================== */

    updateButtons() {

        const active =

            this.desiredPlaying &&

            this.isPlaying();

        const loading =

            this.desiredPlaying &&

            (

                appState.getAudio().status ===

                AUDIO_STATUS.LOADING

            );

        this.buttons.forEach(button => {

            setPressed(button, active);

            button.classList.toggle(

                "is-playing",

                active

            );

            button.classList.toggle(

                "is-loading",

                loading

            );

            button.setAttribute(

                "aria-busy",

                String(loading)

            );

            const label = button.querySelector(

                "[data-sound-label]"

            );

            if (label) {

                const inMusicSection =

                    Boolean(

                        button.closest(".music-section")

                    );

                let text;

                if (loading) {

                    text = "Loading sound";

                } else if (active) {

                    text = UI_TEXT.audio.enabled;

                } else if (inMusicSection) {

                    text = UI_TEXT.audio.listen;

                } else {

                    text = UI_TEXT.audio.disabled;

                }

                setText(label, text);

            }

            button.setAttribute(

                "aria-label",

                this.desiredPlaying

                    ? "Pause classical music"

                    : "Play classical music"

            );

        });

    }


    /* ======================================================
       20. AUDIO STATUS MESSAGE
    ====================================================== */

    setStatus(message = "") {

        if (!this.statusElement) {

            return;

        }

        setText(

            this.statusElement,

            message

        );

    }


    /* ======================================================
       21. ADDITIONAL AUDIO BUTTONS
    ====================================================== */

    registerButton(button) {

        if (

            !button ||

            this.buttons.includes(button)

        ) {

            return;

        }

        this.buttons.push(button);

        this.events.add(

            button,

            "click",

            () => {

                this.toggle();

            }

        );

        this.updateButtons();

    }

    refreshButtons() {

        selectAll("[data-sound-toggle]").forEach(

            button => {

                this.registerButton(button);

            }

        );

    }


    /* ======================================================
       22. AUDIO SOURCE REPLACEMENT

       Allows the classical music track to be
       replaced without rebuilding the website.
    ====================================================== */

    async setSource(source, {

        resume = false

    } = {}) {

        if (!source || !this.audio) {

            return false;

        }

        const restart =

            resume &&

            this.desiredPlaying;

        await this.pause({

            immediate: true,

            temporary: restart

        });

        const sourceElement =

            this.audio.querySelector("source");

        if (sourceElement) {

            sourceElement.remove();

        }

        this.audio.src = source;

        this.audio.preload = "none";

        this.audio.load();

        appState.setAudioError(null);

        appState.setAudioAvailable(true);

        appState.setAudioStatus(

            AUDIO_STATUS.IDLE

        );

        if (restart) {

            return this.play();

        }

        return true;

    }


    /* ======================================================
       23. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.operationId++;

        this.desiredPlaying = false;

        this.playPromise = null;

        this.cancelFade();

        if (this.audio) {

            this.audio.pause();

            this.audio.volume = 0;

        }

        this.events.destroy();

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        this.buttons.length = 0;

        this.initialized = false;

        this.playing = false;

        appState.setAudioEnabled(false);

    }

}


/* ==========================================================
   24. SINGLETON AUDIO INSTANCE
========================================================== */

let audioController = null;

export function initializeAudio() {

    if (

        !audioController ||

        audioController.destroyed

    ) {

        audioController = new AudioController();

        audioController.init();

    }

    return audioController;

}

export function getAudioController() {

    return audioController;

}

export function destroyAudio() {

    if (!audioController) {

        return;

    }

    audioController.destroy();

    audioController = null;

}


/* ==========================================================
   END OF AUDIO CONTROLLER
========================================================== */

/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   CENTRAL APPLICATION STATE
========================================================== */

import {

    DEFAULT_SETTINGS,

    STORE_LOCATIONS,

    validateSettings,

    isValidQuality,

    normalizeVolume,

    normalizeSensitivity

} from "./config.js";

import {

    appEvents,

    loadSettings,

    saveSettings,

    resetSettings,

    resolveGraphicsQuality,

    applyPerformanceClass,

    clamp

} from "./utils.js";


/* ==========================================================
   01. STATE CONSTANTS
========================================================== */

export const EXPERIENCE_STATUS = Object.freeze({

    CLOSED: "closed",

    OPENING: "opening",

    LOADING: "loading",

    READY: "ready",

    EXPLORING: "exploring",

    PAUSED: "paused",

    CLOSING: "closing",

    ERROR: "error"

});

export const PANEL_TYPES = Object.freeze({

    NONE: null,

    INFO: "info",

    MAP: "map",

    SETTINGS: "settings"

});

export const AUDIO_STATUS = Object.freeze({

    IDLE: "idle",

    LOADING: "loading",

    PLAYING: "playing",

    PAUSED: "paused",

    ERROR: "error"

});


/* ==========================================================
   02. VALID EXPERIENCE TRANSITIONS
========================================================== */

const EXPERIENCE_TRANSITIONS = {

    closed: [

        "opening"

    ],

    opening: [

        "loading",

        "ready",

        "closing",

        "error"

    ],

    loading: [

        "ready",

        "closing",

        "error"

    ],

    ready: [

        "exploring",

        "closing",

        "error"

    ],

    exploring: [

        "paused",

        "closing",

        "error"

    ],

    paused: [

        "exploring",

        "closing",

        "error"

    ],

    closing: [

        "closed"

    ],

    error: [

        "closing",

        "closed",

        "opening"

    ]

};


/* ==========================================================
   03. INITIAL STATE
========================================================== */

function createInitialState(settings) {

    return {

        application: {

            initialized: false,

            ready: false,

            visible: !document.hidden,

            firstVisit: true

        },

        website: {

            loading: true,

            menuOpen: false,

            activeSection: "home",

            galleryIndex: 0

        },

        experience: {

            status: EXPERIENCE_STATUS.CLOSED,

            initialized: false,

            assetsLoaded: false,

            loadingProgress: 0,

            loadingMessage: "",

            activeLocation: "entrance",

            activePanel: PANEL_TYPES.NONE,

            activeInteraction: null,

            activeInfo: null,

            fullscreen: false,

            pointerLocked: false,

            cameraMoving: false,

            transitioning: false,

            error: null

        },

        player: {

            position: {

                ...STORE_LOCATIONS.entrance.position

            },

            rotation: {

                ...STORE_LOCATIONS.entrance.rotation

            },

            moving: false,

            movement: {

                forward: 0,

                sideways: 0

            }

        },

        audio: {

            status: AUDIO_STATUS.IDLE,

            enabled: false,

            requested: settings.soundEnabled,

            volume: settings.volume,

            available: true,

            error: null

        },

        performance: {

            requestedQuality: settings.graphicsQuality,

            activeQuality: null,

            fps: 0,

            automatic: settings.graphicsQuality === "auto",

            reducedMotion: settings.reducedMotion,

            rendering: false

        },

        settings: {

            ...settings

        }

    };

}


/* ==========================================================
   04. STATE CLONING
========================================================== */

function cloneState(value) {

    if (typeof structuredClone === "function") {

        return structuredClone(value);

    }

    return JSON.parse(

        JSON.stringify(value)

    );

}


/* ==========================================================
   05. INTERNAL STATE MANAGEMENT
========================================================== */

class ApplicationState {

    constructor() {

        const settings = loadSettings();

        this.state = createInitialState(settings);

        this.subscribers = new Set();

        this.settingSubscribers = new Set();

        this.batchDepth = 0;

        this.pendingChanges = new Map();

        this.currentVersion = 0;

    }


    /* ======================================================
       06. GETTERS
    ====================================================== */

    getSnapshot() {

        return cloneState(this.state);

    }

    getVersion() {

        return this.currentVersion;

    }

    getSettings() {

        return {

            ...this.state.settings

        };

    }

    getWebsite() {

        return {

            ...this.state.website

        };

    }

    getExperience() {

        return cloneState(this.state.experience);

    }

    getPlayer() {

        return cloneState(this.state.player);

    }

    getAudio() {

        return {

            ...this.state.audio

        };

    }

    getPerformance() {

        return {

            ...this.state.performance

        };

    }

    getApplication() {

        return {

            ...this.state.application

        };

    }

    get(path, fallback = undefined) {

        if (!path) {

            return fallback;

        }

        const segments =

            String(path).split(".");

        let current = this.state;

        for (const segment of segments) {

            if (

                current === null ||

                current === undefined ||

                !Object.prototype.hasOwnProperty.call(

                    current,

                    segment

                )

            ) {

                return fallback;

            }

            current = current[segment];

        }

        if (

            current !== null &&

            typeof current === "object"

        ) {

            return cloneState(current);

        }

        return current;

    }


    /* ======================================================
       07. SUBSCRIPTIONS
    ====================================================== */

    subscribe(callback) {

        if (typeof callback !== "function") {

            return () => {};

        }

        this.subscribers.add(callback);

        return () => {

            this.subscribers.delete(callback);

        };

    }

    subscribeToSettings(callback) {

        if (typeof callback !== "function") {

            return () => {};

        }

        this.settingSubscribers.add(callback);

        return () => {

            this.settingSubscribers.delete(callback);

        };

    }

    subscribeToPath(path, callback) {

        if (typeof callback !== "function") {

            return () => {};

        }

        return this.subscribe(change => {

            if (

                change.path === path ||

                change.path.startsWith(`${path}.`) ||

                path.startsWith(`${change.path}.`)

            ) {

                callback(

                    this.get(path),

                    change

                );

            }

        });

    }


    /* ======================================================
       08. CHANGE NOTIFICATIONS
    ====================================================== */

    notify(path, value, previousValue) {

        if (this.batchDepth > 0) {

            const existing =

                this.pendingChanges.get(path);

            this.pendingChanges.set(path, {

                path,

                value: cloneState(value),

                previousValue: existing

                    ? existing.previousValue

                    : cloneState(previousValue)

            });

            return;

        }

        this.publish({

            path,

            value: cloneState(value),

            previousValue: cloneState(previousValue)

        });

    }

    publish(change) {

        this.currentVersion++;

        const event = {

            ...change,

            version: this.currentVersion,

            timestamp: performance.now()

        };

        [...this.subscribers].forEach(callback => {

            try {

                callback(event);

            } catch (error) {

                console.error(

                    "State subscriber failed.",

                    error

                );

            }

        });

        appEvents.emit(

            "state:changed",

            event

        );

        appEvents.emit(

            `state:${change.path}`,

            change.value,

            change.previousValue

        );

    }


    /* ======================================================
       09. BATCHED STATE UPDATES
    ====================================================== */

    batch(callback) {

        this.batchDepth++;

        try {

            return callback();

        } finally {

            this.batchDepth--;

            if (this.batchDepth === 0) {

                const changes = [

                    ...this.pendingChanges.values()

                ];

                this.pendingChanges.clear();

                changes.forEach(change => {

                    this.publish(change);

                });

            }

        }

    }


    /* ======================================================
       10. BASIC STATE ASSIGNMENT
    ====================================================== */

    setField(section, key, value) {

        const target = this.state[section];

        if (!target) {

            return false;

        }

        if (

            !Object.prototype.hasOwnProperty.call(

                target,

                key

            )

        ) {

            return false;

        }

        const previousValue = target[key];

        if (Object.is(previousValue, value)) {

            return false;

        }

        const nextValue =

            value !== null &&

            typeof value === "object"

                ? cloneState(value)

                : value;

        target[key] = nextValue;

        this.notify(

            `${section}.${key}`,

            nextValue,

            previousValue

        );

        return true;

    }


    /* ======================================================
       11. APPLICATION LIFECYCLE
    ====================================================== */

    initialize() {

        if (this.state.application.initialized) {

            return;

        }

        this.batch(() => {

            this.setField(

                "application",

                "initialized",

                true

            );

            this.setField(

                "application",

                "visible",

                !document.hidden

            );

            this.setField(

                "performance",

                "reducedMotion",

                this.state.settings.reducedMotion

            );

        });

        appEvents.emit(

            "application:initialized"

        );

    }

    setApplicationReady(ready = true) {

        this.batch(() => {

            this.setField(

                "application",

                "ready",

                Boolean(ready)

            );

            this.setField(

                "website",

                "loading",

                !ready

            );

        });

        if (ready) {

            appEvents.emit(

                "application:ready"

            );

        }

    }

    setVisibility(visible) {

        const changed = this.setField(

            "application",

            "visible",

            Boolean(visible)

        );

        if (changed) {

            appEvents.emit(

                "application:visibility",

                Boolean(visible)

            );

        }

    }


    /* ======================================================
       12. WEBSITE STATE
    ====================================================== */

    setWebsiteLoading(loading) {

        this.setField(

            "website",

            "loading",

            Boolean(loading)

        );

    }

    setMenuOpen(open) {

        const changed = this.setField(

            "website",

            "menuOpen",

            Boolean(open)

        );

        if (changed) {

            appEvents.emit(

                "website:menu",

                Boolean(open)

            );

        }

    }

    setActiveSection(sectionId) {

        this.setField(

            "website",

            "activeSection",

            String(sectionId || "home")

        );

    }

    setGalleryIndex(index) {

        const number = Number(index);

        if (!Number.isFinite(number)) {

            return;

        }

        this.setField(

            "website",

            "galleryIndex",

            Math.max(

                0,

                Math.floor(number)

            )

        );

    }


    /* ======================================================
       13. EXPERIENCE STATUS
    ====================================================== */

    getExperienceStatus() {

        return this.state.experience.status;

    }

    isExperienceOpen() {

        return [

            EXPERIENCE_STATUS.OPENING,

            EXPERIENCE_STATUS.LOADING,

            EXPERIENCE_STATUS.READY,

            EXPERIENCE_STATUS.EXPLORING,

            EXPERIENCE_STATUS.PAUSED,

            EXPERIENCE_STATUS.CLOSING,

            EXPERIENCE_STATUS.ERROR

        ].includes(

            this.state.experience.status

        );

    }

    isExploring() {

        return (

            this.state.experience.status ===

            EXPERIENCE_STATUS.EXPLORING

        );

    }

    setExperienceStatus(status, force = false) {

        const previousStatus =

            this.state.experience.status;

        if (

            !Object.values(EXPERIENCE_STATUS)

                .includes(status)

        ) {

            return false;

        }

        if (previousStatus === status) {

            return true;

        }

        if (!force) {

            const permitted =

                EXPERIENCE_TRANSITIONS[previousStatus] ||

                [];

            if (!permitted.includes(status)) {

                console.warn(

                    `Invalid experience transition: ` +

                    `${previousStatus} -> ${status}`

                );

                return false;

            }

        }

        this.setField(

            "experience",

            "status",

            status

        );

        appEvents.emit(

            "experience:status",

            {

                status,

                previousStatus

            }

        );

        appEvents.emit(

            `experience:${status}`

        );

        return true;

    }


    /* ======================================================
       14. OPENING THE EXPERIENCE
    ====================================================== */

    beginExperience() {

        const status =

            this.getExperienceStatus();

        if (

            status !== EXPERIENCE_STATUS.CLOSED &&

            status !== EXPERIENCE_STATUS.ERROR

        ) {

            return false;

        }

        return this.batch(() => {

            this.setField(

                "experience",

                "error",

                null

            );

            this.setField(

                "experience",

                "activePanel",

                PANEL_TYPES.NONE

            );

            this.setField(

                "experience",

                "activeInteraction",

                null

            );

            this.setField(

                "experience",

                "activeInfo",

                null

            );

            this.setField(

                "experience",

                "loadingProgress",

                this.state.experience.assetsLoaded

                    ? 1

                    : 0

            );

            this.setField(

                "experience",

                "loadingMessage",

                ""

            );

            return this.setExperienceStatus(

                EXPERIENCE_STATUS.OPENING

            );

        });

    }


    /* ======================================================
       15. LOADING STATUS
    ====================================================== */

    beginLoading() {

        return this.setExperienceStatus(

            EXPERIENCE_STATUS.LOADING

        );

    }

    setLoadingProgress(

        progress,

        message = ""

    ) {

        const numericProgress = Number(progress);

        const safeProgress = Number.isFinite(

            numericProgress

        )

            ? clamp(numericProgress, 0, 1)

            : 0;

        this.batch(() => {

            this.setField(

                "experience",

                "loadingProgress",

                safeProgress

            );

            this.setField(

                "experience",

                "loadingMessage",

                String(message)

            );

        });

        appEvents.emit(

            "experience:progress",

            {

                progress: safeProgress,

                percentage:

                    Math.round(safeProgress * 100),

                message

            }

        );

    }

    markExperienceInitialized(initialized = true) {

        this.setField(

            "experience",

            "initialized",

            Boolean(initialized)

        );

    }

    markAssetsLoaded(loaded = true) {

        this.setField(

            "experience",

            "assetsLoaded",

            Boolean(loaded)

        );

    }

    markExperienceReady() {

        if (

            ![

                EXPERIENCE_STATUS.OPENING,

                EXPERIENCE_STATUS.LOADING

            ].includes(this.getExperienceStatus())

        ) {

            return false;

        }

        return this.batch(() => {

            this.setField(

                "experience",

                "initialized",

                true

            );

            this.setField(

                "experience",

                "assetsLoaded",

                true

            );

            this.setField(

                "experience",

                "loadingProgress",

                1

            );

            this.setField(

                "experience",

                "loadingMessage",

                "The space is ready."

            );

            return this.setExperienceStatus(

                EXPERIENCE_STATUS.READY

            );

        });

    }


    /* ======================================================
       16. EXPLORING AND PAUSING
    ====================================================== */

    startExploring() {

        return this.setExperienceStatus(

            EXPERIENCE_STATUS.EXPLORING

        );

    }

    pauseExploring() {

        if (!this.isExploring()) {

            return false;

        }

        return this.batch(() => {

            this.resetMovement();

            return this.setExperienceStatus(

                EXPERIENCE_STATUS.PAUSED

            );

        });

    }

    resumeExploring() {

        if (

            this.getExperienceStatus() !==

            EXPERIENCE_STATUS.PAUSED

        ) {

            return false;

        }

        return this.setExperienceStatus(

            EXPERIENCE_STATUS.EXPLORING

        );

    }


    /* ======================================================
       17. CLOSING THE EXPERIENCE
    ====================================================== */

    beginClosing() {

        if (

            this.getExperienceStatus() ===

            EXPERIENCE_STATUS.CLOSED ||

            this.getExperienceStatus() ===

            EXPERIENCE_STATUS.CLOSING

        ) {

            return false;

        }

        return this.batch(() => {

            this.resetMovement();

            this.closePanel();

            this.setActiveInteraction(null);

            this.setPointerLocked(false);

            this.setTransitioning(false);

            return this.setExperienceStatus(

                EXPERIENCE_STATUS.CLOSING

            );

        });

    }

    finishClosing() {

        if (

            this.getExperienceStatus() !==

            EXPERIENCE_STATUS.CLOSING

        ) {

            return false;

        }

        return this.batch(() => {

            this.setRendering(false);

            this.setField(

                "experience",

                "fullscreen",

                false

            );

            this.setField(

                "experience",

                "activeInfo",

                null

            );

            return this.setExperienceStatus(

                EXPERIENCE_STATUS.CLOSED

            );

        });

    }


    /* ======================================================
       18. EXPERIENCE ERRORS
    ====================================================== */

    setExperienceError(error) {

        const message = error instanceof Error

            ? error.message

            : String(

                error || "Unknown experience error."

            );

        if (

            this.getExperienceStatus() ===

            EXPERIENCE_STATUS.CLOSED ||

            this.getExperienceStatus() ===

            EXPERIENCE_STATUS.CLOSING

        ) {

            return;

        }

        this.batch(() => {

            this.setField(

                "experience",

                "error",

                message

            );

            this.setRendering(false);

            this.resetMovement();

            this.setExperienceStatus(

                EXPERIENCE_STATUS.ERROR,

                true

            );

        });

        appEvents.emit(

            "experience:failure",

            message

        );

    }

    resetExperienceAssets() {

        this.batch(() => {

            this.setField(

                "experience",

                "initialized",

                false

            );

            this.setField(

                "experience",

                "assetsLoaded",

                false

            );

            this.setField(

                "experience",

                "loadingProgress",

                0

            );

        });

    }


    /* ======================================================
       19. STORE LOCATION
    ====================================================== */

    setActiveLocation(locationId) {

        if (

            !Object.prototype.hasOwnProperty.call(

                STORE_LOCATIONS,

                locationId

            )

        ) {

            return false;

        }

        const changed = this.setField(

            "experience",

            "activeLocation",

            locationId

        );

        if (changed) {

            appEvents.emit(

                "experience:location",

                {

                    ...STORE_LOCATIONS[locationId]

                }

            );

        }

        return changed;

    }

    getActiveLocation() {

        const id =

            this.state.experience.activeLocation;

        return cloneState(

            STORE_LOCATIONS[id] ||

            STORE_LOCATIONS.entrance

        );

    }


    /* ======================================================
       20. PLAYER POSITION

       Silent updates are used inside the render loop.

       This avoids notifying every website subscriber
       during every rendered frame.
    ====================================================== */

    setPlayerPosition(position, silent = true) {

        if (!position) {

            return;

        }

        const current =

            this.state.player.position;

        const next = {

            x: Number.isFinite(position.x)

                ? position.x

                : current.x,

            y: Number.isFinite(position.y)

                ? position.y

                : current.y,

            z: Number.isFinite(position.z)

                ? position.z

                : current.z

        };

        if (

            next.x === current.x &&

            next.y === current.y &&

            next.z === current.z

        ) {

            return;

        }

        if (silent) {

            current.x = next.x;

            current.y = next.y;

            current.z = next.z;

        } else {

            this.setField(

                "player",

                "position",

                next

            );

        }

    }

    setPlayerRotation(rotation, silent = true) {

        if (!rotation) {

            return;

        }

        const current =

            this.state.player.rotation;

        const next = {

            yaw: Number.isFinite(rotation.yaw)

                ? rotation.yaw

                : current.yaw,

            pitch: Number.isFinite(rotation.pitch)

                ? rotation.pitch

                : current.pitch

        };

        if (

            next.yaw === current.yaw &&

            next.pitch === current.pitch

        ) {

            return;

        }

        if (silent) {

            current.yaw = next.yaw;

            current.pitch = next.pitch;

        } else {

            this.setField(

                "player",

                "rotation",

                next

            );

        }

    }

    setPlayerMoving(moving) {

        this.setField(

            "player",

            "moving",

            Boolean(moving)

        );

    }

    setMovement(

        forward = 0,

        sideways = 0,

        silent = true

    ) {

        const numericForward = Number(forward);

        const numericSideways = Number(sideways);

        const next = {

            forward: Number.isFinite(numericForward)

                ? clamp(numericForward, -1, 1)

                : 0,

            sideways: Number.isFinite(numericSideways)

                ? clamp(numericSideways, -1, 1)

                : 0

        };

        if (silent) {

            this.state.player.movement.forward =

                next.forward;

            this.state.player.movement.sideways =

                next.sideways;

        } else {

            this.setField(

                "player",

                "movement",

                next

            );

        }

    }

    resetMovement() {

        this.setMovement(0, 0);

        this.setPlayerMoving(false);

    }

    resetPlayer() {

        this.batch(() => {

            this.setPlayerPosition(

                STORE_LOCATIONS.entrance.position,

                false

            );

            this.setPlayerRotation(

                STORE_LOCATIONS.entrance.rotation,

                false

            );

            this.setActiveLocation("entrance");

            this.resetMovement();

        });

    }


    /* ======================================================
       21. CAMERA STATE
    ====================================================== */

    setCameraMoving(moving) {

        this.setField(

            "experience",

            "cameraMoving",

            Boolean(moving)

        );

    }

    setTransitioning(transitioning) {

        this.setField(

            "experience",

            "transitioning",

            Boolean(transitioning)

        );

    }

    setPointerLocked(locked) {

        this.setField(

            "experience",

            "pointerLocked",

            Boolean(locked)

        );

    }

    setFullscreen(fullscreen) {

        this.setField(

            "experience",

            "fullscreen",

            Boolean(fullscreen)

        );

    }


    /* ======================================================
       22. INTERACTIVE INFORMATION PANELS
    ====================================================== */

    openPanel(panelType) {

        if (

            !Object.values(PANEL_TYPES)

                .includes(panelType) ||

            panelType === PANEL_TYPES.NONE

        ) {

            return false;

        }

        const changed = this.setField(

            "experience",

            "activePanel",

            panelType

        );

        if (changed) {

            appEvents.emit(

                "experience:panel",

                panelType

            );

        }

        return changed;

    }

    closePanel() {

        const changed = this.setField(

            "experience",

            "activePanel",

            PANEL_TYPES.NONE

        );

        if (changed) {

            appEvents.emit(

                "experience:panel",

                null

            );

        }

        return changed;

    }

    togglePanel(panelType) {

        if (

            this.state.experience.activePanel ===

            panelType

        ) {

            this.closePanel();

            return false;

        }

        return this.openPanel(panelType);

    }

    getActivePanel() {

        return this.state.experience.activePanel;

    }

    setActiveInteraction(interaction) {

        const next = interaction

            ? {

                ...interaction

            }

            : null;

        const current =

            this.state.experience.activeInteraction;

        if (

            current?.id === next?.id &&

            Boolean(current) === Boolean(next)

        ) {

            return;

        }

        this.setField(

            "experience",

            "activeInteraction",

            next

        );

        appEvents.emit(

            "experience:interaction",

            next

        );

    }

    setActiveInfo(info) {

        if (!info) {

            return;

        }

        this.batch(() => {

            this.setField(

                "experience",

                "activeInfo",

                {

                    ...info

                }

            );

            this.openPanel(

                PANEL_TYPES.INFO

            );

        });

    }

    clearActiveInfo() {

        this.batch(() => {

            this.setField(

                "experience",

                "activeInfo",

                null

            );

            if (

                this.getActivePanel() ===

                PANEL_TYPES.INFO

            ) {

                this.closePanel();

            }

        });

    }


    /* ======================================================
       23. AUDIO STATE
    ====================================================== */

    setAudioStatus(status) {

        if (

            !Object.values(AUDIO_STATUS)

                .includes(status)

        ) {

            return;

        }

        this.setField(

            "audio",

            "status",

            status

        );

    }

    setAudioEnabled(enabled) {

        this.batch(() => {

            this.setField(

                "audio",

                "enabled",

                Boolean(enabled)

            );

            this.setAudioStatus(

                enabled

                    ? AUDIO_STATUS.PLAYING

                    : AUDIO_STATUS.PAUSED

            );

        });

    }

    setAudioRequested(requested) {

        this.batch(() => {

            this.setField(

                "audio",

                "requested",

                Boolean(requested)

            );

            this.updateSettings({

                soundEnabled: Boolean(requested)

            });

        });

    }

    setAudioAvailable(available) {

        this.setField(

            "audio",

            "available",

            Boolean(available)

        );

    }

    setAudioError(error = null) {

        this.batch(() => {

            this.setField(

                "audio",

                "error",

                error

                    ? String(

                        error.message || error

                    )

                    : null

            );

            if (error) {

                this.setField(

                    "audio",

                    "enabled",

                    false

                );

                this.setAudioStatus(

                    AUDIO_STATUS.ERROR

                );

            }

        });

    }

    setVolume(volume) {

        const value =

            normalizeVolume(volume);

        this.updateSettings({

            volume: value

        });

        return value;

    }


    /* ======================================================
       24. GRAPHICS QUALITY
    ====================================================== */

    setGraphicsQuality(quality) {

        if (!isValidQuality(quality)) {

            return false;

        }

        this.updateSettings({

            graphicsQuality: quality

        });

        return true;

    }

    resolveQuality() {

        const quality = resolveGraphicsQuality(

            this.state.settings.graphicsQuality

        );

        this.setActiveQuality(quality);

        return quality;

    }

    setActiveQuality(quality) {

        if (

            !["low", "medium", "high"]

                .includes(quality)

        ) {

            return false;

        }

        const changed = this.setField(

            "performance",

            "activeQuality",

            quality

        );

        applyPerformanceClass(quality);

        if (changed) {

            appEvents.emit(

                "performance:quality",

                quality

            );

        }

        return changed;

    }

    downgradeQuality() {

        const current =

            this.state.performance.activeQuality ||

            "medium";

        const next = current === "high"

            ? "medium"

            : current === "medium"

                ? "low"

                : null;

        if (!next) {

            return null;

        }

        this.setActiveQuality(next);

        return next;

    }

    setFPS(fps) {

        const numeric = Number(fps);

        if (!Number.isFinite(numeric)) {

            return;

        }

        this.setField(

            "performance",

            "fps",

            Math.max(0, Math.round(numeric))

        );

    }

    setRendering(rendering) {

        this.setField(

            "performance",

            "rendering",

            Boolean(rendering)

        );

    }


    /* ======================================================
       25. USER SETTINGS
    ====================================================== */

    updateSettings(changes = {}) {

        const previous = {

            ...this.state.settings

        };

        const next = validateSettings({

            ...previous,

            ...changes

        });

        const changedKeys = Object.keys(next).filter(

            key => !Object.is(

                previous[key],

                next[key]

            )

        );

        if (changedKeys.length === 0) {

            return next;

        }

        this.batch(() => {

            this.state.settings = {

                ...next

            };

            changedKeys.forEach(key => {

                this.notify(

                    `settings.${key}`,

                    next[key],

                    previous[key]

                );

            });

            if (changedKeys.includes("volume")) {

                this.setField(

                    "audio",

                    "volume",

                    next.volume

                );

            }

            if (changedKeys.includes("soundEnabled")) {

                this.setField(

                    "audio",

                    "requested",

                    next.soundEnabled

                );

            }

            if (

                changedKeys.includes(

                    "graphicsQuality"

                )

            ) {

                this.setField(

                    "performance",

                    "requestedQuality",

                    next.graphicsQuality

                );

                this.setField(

                    "performance",

                    "automatic",

                    next.graphicsQuality === "auto"

                );

            }

            if (

                changedKeys.includes(

                    "reducedMotion"

                )

            ) {

                this.setField(

                    "performance",

                    "reducedMotion",

                    next.reducedMotion

                );

            }

        });

        saveSettings(next);

        [...this.settingSubscribers].forEach(

            callback => {

                try {

                    callback({

                        settings: {

                            ...next

                        },

                        previous: {

                            ...previous

                        },

                        changedKeys: [

                            ...changedKeys

                        ]

                    });

                } catch (error) {

                    console.error(

                        "Settings subscriber failed.",

                        error

                    );

                }

            }

        );

        appEvents.emit(

            "settings:changed",

            {

                settings: {

                    ...next

                },

                changedKeys: [

                    ...changedKeys

                ]

            }

        );

        return next;

    }

    setCameraSensitivity(value) {

        return this.updateSettings({

            cameraSensitivity:

                normalizeSensitivity(value)

        });

    }

    setReducedMotion(enabled) {

        return this.updateSettings({

            reducedMotion:

                Boolean(enabled)

        });

    }

    restoreDefaultSettings() {

        const defaults = resetSettings();

        return this.updateSettings(defaults);

    }


    /* ======================================================
       26. RENDERING HELPERS
    ====================================================== */

    shouldRender() {

        const status =

            this.state.experience.status;

        return (

            this.state.application.visible &&

            this.state.performance.rendering &&

            [

                EXPERIENCE_STATUS.READY,

                EXPERIENCE_STATUS.EXPLORING,

                EXPERIENCE_STATUS.PAUSED

            ].includes(status)

        );

    }

    shouldAllowMovement() {

        return (

            this.isExploring() &&

            this.state.experience.activePanel ===

                PANEL_TYPES.NONE &&

            !this.state.experience.transitioning &&

            this.state.application.visible

        );

    }

    shouldShowInteraction() {

        return (

            this.shouldAllowMovement() &&

            Boolean(

                this.state.experience.activeInteraction

            )

        );

    }


    /* ======================================================
       27. CLEANUP
    ====================================================== */

    destroy() {

        this.subscribers.clear();

        this.settingSubscribers.clear();

        this.pendingChanges.clear();

        this.batchDepth = 0;

    }

}


/* ==========================================================
   28. SINGLETON INSTANCE
========================================================== */

export const appState = new ApplicationState();

export default appState;


/* ==========================================================
   END OF APPLICATION STATE
========================================================== */

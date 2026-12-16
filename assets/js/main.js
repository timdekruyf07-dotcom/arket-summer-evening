/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   MAIN APPLICATION ENTRY POINT
========================================================== */

import {

    APP_CONFIG,

    ASSETS,

    WEBSITE_CONFIG,

    UI_TEXT

} from "./config.js";

import appState, {

    EXPERIENCE_STATUS

} from "./state.js";

import {

    byId,

    select,

    selectAll,

    setText,

    appEvents,

    EventManager,

    installImageFallbacks,

    prefersReducedMotion,

    animateValue,

    easeOutCubic,

    wait,

    withTimeout,

    showToast,

    lockScroll,

    unlockScroll,

    createFocusTrap,

    debugLog

} from "./utils.js";

import {

    initializeAudio,

    destroyAudio

} from "./audio.js";

import {

    initializeNavigation,

    destroyNavigation

} from "./navigation.js";

import {

    initializeGallery,

    destroyGallery

} from "./gallery.js";

import {

    initializeAnimations,

    destroyAnimations

} from "./animations.js";


/* ==========================================================
   01. MAIN APPLICATION
========================================================== */

class ArketApplication {

    constructor() {

        this.initialized = false;

        this.initializing = false;

        this.destroyed = false;

        this.events = new EventManager();

        this.unsubscribers = [];

        this.navigation = null;

        this.gallery = null;

        this.animations = null;

        this.audio = null;

        this.experience = null;

        this.experienceModule = null;

        this.experienceModulePromise = null;

        this.experienceOpeningPromise = null;

        this.experienceTrigger = null;

        this.experienceFocusTrap = null;

        this.experienceScrollLocked = false;

        this.experienceOperationId = 0;

        this.imageCleanup = null;

        this.loaderAnimation = null;

        this.loadingFailsafe = null;

        this.backgroundElements = [];

        this.previousInertValues = new Map();

        this.dom = {

            loader: byId("site-loader"),

            loaderProgress:

                byId("loader-progress-bar"),

            header:

                byId("site-header"),

            main:

                byId("main-content"),

            footer:

                select(".site-footer"),

            hero:

                select(".hero"),

            heroImage:

                byId("hero-image"),

            experience:

                byId("virtual-experience"),

            experienceLoading:

                byId("experience-loading"),

            experienceProgress:

                byId("experience-progress-bar"),

            experiencePercentage:

                byId("experience-percentage"),

            experienceLoadingStatus:

                byId("experience-loading-status"),

            experienceWelcome:

                byId("experience-welcome"),

            experienceClose:

                byId("experience-close"),

            experienceFallback:

                byId("experience-fallback"),

            fallbackReturn:

                byId("fallback-return")

        };

    }


    /* ======================================================
       02. INITIALIZE APPLICATION
    ====================================================== */

    async init() {

        if (

            this.initialized ||

            this.initializing ||

            this.destroyed

        ) {

            return this;

        }

        this.initializing = true;

        debugLog(

            `Initializing ${APP_CONFIG.name}`,

            APP_CONFIG.version

        );

        this.startLoader();

        try {

            appState.initialize();

            this.registerApplicationEvents();

            this.imageCleanup =

                installImageFallbacks(document);

            this.navigation =

                initializeNavigation();

            this.gallery =

                initializeGallery();

            this.audio =

                initializeAudio();

            this.animations =

                initializeAnimations();

            this.configureExperienceDialog();

            this.backgroundElements = [

                this.dom.header,

                this.dom.main,

                this.dom.footer

            ].filter(Boolean);

            await this.prepareInitialAssets();

            this.initialized = true;

            appState.setApplicationReady(true);

            await this.finishLoader();

            this.restoreInitialAnchor();

            debugLog(

                "Application ready."

            );

        } catch (error) {

            console.error(

                "ARKET application initialization failed.",

                error

            );

            appState.setApplicationReady(true);

            await this.finishLoader();

            showToast(

                "Some interactive features are unavailable."

            );

        } finally {

            this.initializing = false;

            clearTimeout(

                this.loadingFailsafe

            );

        }

        return this;

    }


    /* ======================================================
       03. WEBSITE LOADING SCREEN
    ====================================================== */

    startLoader() {

        if (!this.dom.loader) {

            return;

        }

        this.dom.loader.classList.remove(

            "is-complete"

        );

        this.dom.loader.classList.add(

            "is-active"

        );

        this.dom.loader.setAttribute(

            "aria-hidden",

            "true"

        );

        if (this.dom.loaderProgress) {

            this.dom.loaderProgress.style.transform =

                "scaleX(0.08)";

        }

        this.loaderAnimation = animateValue({

            from: 0.08,

            to: 0.85,

            duration: 1200,

            easing: easeOutCubic,

            onUpdate: value => {

                if (this.dom.loaderProgress) {

                    this.dom.loaderProgress.style.transform =

                        `scaleX(${value})`;

                }

            }

        });

        /*
           The loader must never block the website
           indefinitely if an external asset fails.
        */

        this.loadingFailsafe = setTimeout(() => {

            this.hideLoaderImmediately();

        }, WEBSITE_CONFIG.loader.maximumDuration + 1000);

    }

    async finishLoader() {

        this.loaderAnimation?.cancel();

        this.loaderAnimation = null;

        clearTimeout(

            this.loadingFailsafe

        );

        if (!this.dom.loader) {

            return;

        }

        if (

            !this.dom.loader.classList.contains(

                "is-active"

            )

        ) {

            return;

        }

        if (this.dom.loaderProgress) {

            this.dom.loaderProgress.style.transform =

                "scaleX(1)";

        }

        await wait(

            prefersReducedMotion()

                ? 10

                : 160

        );

        this.dom.loader.classList.add(

            "is-complete"

        );

        await wait(

            prefersReducedMotion()

                ? 10

                : WEBSITE_CONFIG.loader.fadeDuration

        );

        this.dom.loader.classList.remove(

            "is-active"

        );

        this.dom.loader.hidden = true;

        this.animations?.startHeroAnimation();

    }

    hideLoaderImmediately() {

        this.loaderAnimation?.cancel();

        this.loaderAnimation = null;

        if (this.dom.loader) {

            this.dom.loader.classList.remove(

                "is-active"

            );

            this.dom.loader.classList.add(

                "is-complete"

            );

            this.dom.loader.hidden = true;

        }

    }


    /* ======================================================
       04. PREPARE INITIAL ASSETS
    ====================================================== */

    async prepareInitialAssets() {

        const start = performance.now();

        const promises = [];

        if (this.dom.heroImage) {

            promises.push(

                this.waitForInitialImage(

                    this.dom.heroImage

                )

            );

        }

        if (document.fonts?.ready) {

            promises.push(

                withTimeout(

                    document.fonts.ready,

                    1200,

                    "Font loading timeout."

                ).catch(() => null)

            );

        }

        await Promise.allSettled(promises);

        const elapsed =

            performance.now() - start;

        const minimumRemaining = Math.max(

            0,

            WEBSITE_CONFIG.loader.minimumDuration -

            elapsed

        );

        if (minimumRemaining > 0) {

            await wait(

                minimumRemaining

            );

        }

    }

    waitForInitialImage(image) {

        if (image.complete) {

            return Promise.resolve(

                image.naturalWidth > 0

            );

        }

        return new Promise(resolve => {

            let finished = false;

            let timer;

            function finish(result) {

                if (finished) {

                    return;

                }

                finished = true;

                clearTimeout(timer);

                image.removeEventListener(

                    "load",

                    handleLoad

                );

                image.removeEventListener(

                    "error",

                    handleError

                );

                resolve(result);

            }

            function handleLoad() {

                finish(true);

            }

            function handleError() {

                finish(false);

            }

            image.addEventListener(

                "load",

                handleLoad

            );

            image.addEventListener(

                "error",

                handleError

            );

            timer = setTimeout(() => {

                finish(false);

            }, WEBSITE_CONFIG.loader.maximumDuration);

        });

    }


    /* ======================================================
       05. APPLICATION EVENTS
    ====================================================== */

    registerApplicationEvents() {

        this.events.add(

            document,

            "visibilitychange",

            () => {

                appState.setVisibility(

                    !document.hidden

                );

                if (document.hidden) {

                    this.experience?.pauseRendering?.();

                } else if (

                    appState.isExperienceOpen()

                ) {

                    this.experience?.resumeRendering?.();

                }

            }

        );

        this.events.add(

            window,

            "pageshow",

            event => {

                if (event.persisted) {

                    this.hideLoaderImmediately();

                    this.navigation?.updateHeader();

                    this.animations?.resume();

                    if (appState.isExperienceOpen()) {

                        this.experience

                            ?.resumeRendering?.();

                    }

                }

            }

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:requestOpen",

                options => {

                    this.openExperience(options);

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:progress",

                progress => {

                    this.updateExperienceProgress(

                        progress

                    );

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:failure",

                message => {

                    this.showExperienceFallback(

                        message

                    );

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:requestClose",

                () => {

                    this.closeExperience();

                }

            )

        );

    }


    /* ======================================================
       06. EXPERIENCE DIALOG
    ====================================================== */

    configureExperienceDialog() {

        if (!this.dom.experience) {

            return;

        }

        this.dom.experience.hidden = true;

        this.experienceFocusTrap =

            createFocusTrap(

                this.dom.experience

            );

        this.events.add(

            this.dom.experienceClose,

            "click",

            () => {

                this.closeExperience();

            }

        );

        this.events.add(

            this.dom.fallbackReturn,

            "click",

            async () => {

                await this.closeExperience();

                this.navigation?.goToInterior();

            }

        );

        this.events.add(

            document,

            "keydown",

            event => {

                if (

                    event.key !== "Escape" ||

                    !appState.isExperienceOpen()

                ) {

                    return;

                }

                if (document.pointerLockElement) {

                    return;

                }

                const status =

                    appState.getExperienceStatus();

                if (

                    status === EXPERIENCE_STATUS.LOADING ||

                    status === EXPERIENCE_STATUS.OPENING ||

                    status === EXPERIENCE_STATUS.ERROR

                ) {

                    event.preventDefault();

                    this.closeExperience();

                }

            }

        );

    }


    /* ======================================================
       07. LAZY LOAD THE 3D MODULE
    ====================================================== */

    async loadExperienceModule() {

        if (this.experienceModule) {

            return this.experienceModule;

        }

        if (this.experienceModulePromise) {

            return this.experienceModulePromise;

        }

        /*
           The Three.js environment is imported only
           when the visitor opens the virtual store.

           This keeps the editorial website lightweight.
        */

        const moduleUrl = new URL(

            "./experience/experience.js",

            import.meta.url

        ).href;

        this.experienceModulePromise =

            import(moduleUrl)

                .then(module => {

                    this.experienceModule = module;

                    return module;

                })

                .catch(error => {

                    this.experienceModulePromise = null;

                    throw error;

                });

        return this.experienceModulePromise;

    }


    /* ======================================================
       08. OPEN EXPERIENCE
    ====================================================== */

    async openExperience(options = {}) {

        if (

            this.destroyed ||

            !this.dom.experience

        ) {

            return false;

        }

        if (this.experienceOpeningPromise) {

            return this.experienceOpeningPromise;

        }

        if (appState.isExperienceOpen()) {

            return false;

        }

        const operationId =

            ++this.experienceOperationId;

        this.experienceOpeningPromise =

            this.performExperienceOpening(

                options,

                operationId

            )

                .finally(() => {

                    if (

                        operationId ===

                        this.experienceOperationId

                    ) {

                        this.experienceOpeningPromise =

                            null;

                    }

                });

        return this.experienceOpeningPromise;

    }


    /* ======================================================
       09. EXPERIENCE OPENING SEQUENCE
    ====================================================== */

    async performExperienceOpening(

        options,

        operationId

    ) {

        if (this.isOpeningCancelled(operationId)) {

            return false;

        }

        this.experienceTrigger =

            options.trigger ||

            document.activeElement;

        this.navigation?.closeMenu(false);

        this.navigation?.setExperienceButtonsBusy(

            true

        );

        if (!appState.beginExperience()) {

            this.navigation?.setExperienceButtonsBusy(

                false

            );

            return false;

        }

        this.showExperienceShell();

        appState.beginLoading();

        appState.setLoadingProgress(

            0.02,

            UI_TEXT.loading.starting

        );

        let createdExperience = null;

        try {

            const module = await withTimeout(

                this.loadExperienceModule(),

                15000,

                "The virtual experience could not be loaded."

            );

            if (this.isOpeningCancelled(operationId)) {

                return false;

            }

            if (!this.experience) {

                if (

                    typeof module.createExperience !==

                    "function"

                ) {

                    throw new Error(

                        "Experience module is incomplete."

                    );

                }

                createdExperience = await module.createExperience({

                    root: this.dom.experience,

                    initialLocation:

                        options.initialLocation ||

                        "entrance"

                });

                if (this.isOpeningCancelled(operationId)) {

                    await createdExperience?.destroy?.();

                    return false;

                }

                this.experience = createdExperience;

            }

            if (

                typeof this.experience?.open !==

                "function"

            ) {

                throw new Error(

                    "Virtual experience is not available."

                );

            }

            await this.experience.open({

                initialLocation:

                    options.initialLocation ||

                    "entrance",

                isCancelled: () =>

                    this.isOpeningCancelled(operationId)

            });

            if (this.isOpeningCancelled(operationId)) {

                return false;

            }

            const currentStatus =

                appState.getExperienceStatus();

            if (

                currentStatus ===

                    EXPERIENCE_STATUS.LOADING ||

                currentStatus ===

                    EXPERIENCE_STATUS.OPENING

            ) {

                appState.markExperienceReady();

            }

            if (

                appState.getExperienceStatus() ===

                EXPERIENCE_STATUS.ERROR

            ) {

                return false;

            }

            this.finishExperienceLoading();

            this.experienceFocusTrap?.activate();

            return true;

        } catch (error) {

            if (this.isOpeningCancelled(operationId)) {

                return false;

            }

            console.warn(

                "Virtual experience could not start:",

                error

            );

            if (

                createdExperience &&

                this.experience === createdExperience

            ) {

                try {

                    await createdExperience.destroy?.();

                } catch (cleanupError) {

                    console.warn(

                        "Experience cleanup failed.",

                        cleanupError

                    );

                }

                this.experience = null;

                appState.resetExperienceAssets();

            }

            appState.setExperienceError(error);

            return false;

        } finally {

            if (

                operationId ===

                this.experienceOperationId

            ) {

                this.navigation

                    ?.setExperienceButtonsBusy(false);

            }

        }

    }


    /* ======================================================
       10. OPENING CANCELLATION
    ====================================================== */

    isOpeningCancelled(operationId) {

        return (

            this.destroyed ||

            operationId !==

                this.experienceOperationId

        );

    }


    /* ======================================================
       11. SHOW EXPERIENCE INTERFACE
    ====================================================== */

    showExperienceShell() {

        this.dom.experience.hidden = false;

        this.dom.experience.classList.add(

            "is-open"

        );

        this.dom.experience.classList.remove(

            "is-exploring",

            "is-pointer-locked",

            "is-clean-view"

        );

        document.body.classList.add(

            "experience-active"

        );

        if (!this.experienceScrollLocked) {

            lockScroll();

            this.experienceScrollLocked = true;

        }

        this.setBackgroundInert(true);

        if (this.dom.experienceFallback) {

            this.dom.experienceFallback.hidden = true;

        }

        if (this.dom.experienceLoading) {

            this.dom.experienceLoading.hidden = false;

            this.dom.experienceLoading.classList.remove(

                "is-complete"

            );

        }

        if (this.dom.experienceWelcome) {

            this.dom.experienceWelcome.hidden = true;

            this.dom.experienceWelcome.classList.remove(

                "is-dismissed"

            );

        }

        this.updateExperienceProgress({

            progress: 0,

            percentage: 0,

            message: UI_TEXT.loading.starting

        });

        this.dom.experience.focus({

            preventScroll: true

        });

        this.experienceFocusTrap?.activate();

    }


    /* ======================================================
       12. EXPERIENCE LOADING PROGRESS
    ====================================================== */

    updateExperienceProgress(event = {}) {

        const {

            progress = 0,

            percentage = Math.round(progress * 100),

            message = ""

        } = event;

        if (this.dom.experienceProgress) {

            this.dom.experienceProgress.style.transform =

                `scaleX(${Math.max(

                    0,

                    Math.min(1, progress)

                )})`;

        }

        setText(

            this.dom.experiencePercentage,

            `${percentage}%`

        );

        if (message) {

            setText(

                this.dom.experienceLoadingStatus,

                message

            );

        }

    }


    /* ======================================================
       13. FINISH EXPERIENCE LOADING
    ====================================================== */

    finishExperienceLoading() {

        this.updateExperienceProgress({

            progress: 1,

            percentage: 100,

            message: UI_TEXT.loading.ready

        });

        if (this.dom.experienceWelcome) {

            this.dom.experienceWelcome.hidden = false;

        }

        if (this.dom.experienceLoading) {

            this.dom.experienceLoading.classList.add(

                "is-complete"

            );

            const operationId =

                this.experienceOperationId;

            setTimeout(() => {

                if (

                    operationId ===

                    this.experienceOperationId

                ) {

                    this.dom.experienceLoading.hidden =

                        true;

                }

            }, prefersReducedMotion()

                ? 10

                : 800

            );

        }

    }


    /* ======================================================
       14. EXPERIENCE FALLBACK
    ====================================================== */

    showExperienceFallback(message = "") {

        if (

            !this.dom.experience ||

            this.dom.experience.hidden

        ) {

            return;

        }

        if (this.dom.experienceLoading) {

            this.dom.experienceLoading.hidden = true;

        }

        if (this.dom.experienceWelcome) {

            this.dom.experienceWelcome.hidden = true;

        }

        this.experience?.pauseRendering?.();

        if (this.dom.experienceFallback) {

            this.dom.experienceFallback.hidden = false;

            const fallbackButton =

                this.dom.fallbackReturn;

            fallbackButton?.focus({

                preventScroll: true

            });

        } else {

            showToast(

                message ||

                UI_TEXT.notifications.webglUnavailable

            );

        }

        this.navigation?.setExperienceButtonsBusy(

            false

        );

    }


    /* ======================================================
       15. CLOSE EXPERIENCE
    ====================================================== */

    async closeExperience() {

        if (

            !this.dom.experience ||

            !appState.isExperienceOpen() ||

            appState.getExperienceStatus() ===

                EXPERIENCE_STATUS.CLOSING

        ) {

            return false;

        }

        this.experienceOperationId++;

        this.experienceOpeningPromise = null;

        appState.beginClosing();

        try {

            if (document.pointerLockElement) {

                document.exitPointerLock?.();

            }

            if (

                document.fullscreenElement &&

                (

                    document.fullscreenElement ===

                        this.dom.experience ||

                    this.dom.experience.contains(

                        document.fullscreenElement

                    )

                )

            ) {

                await document.exitFullscreen?.()

                    .catch(() => {});

            }

            await withTimeout(

                Promise.resolve(

                    this.experience?.close?.()

                ),

                1500,

                "Experience close timeout."

            ).catch(() => {});

        } catch (error) {

            console.warn(

                "Closing experience:",

                error

            );

        } finally {

            this.hideExperienceShell();

            appState.finishClosing();

            this.navigation?.setExperienceButtonsBusy(

                false

            );

            this.animations?.resume();

        }

        return true;

    }


    /* ======================================================
       16. HIDE EXPERIENCE SHELL
    ====================================================== */

    hideExperienceShell() {

        this.experienceFocusTrap?.deactivate(

            false

        );

        if (this.dom.experience) {

            this.dom.experience.hidden = true;

            this.dom.experience.classList.remove(

                "is-open",

                "is-exploring",

                "is-pointer-locked",

                "is-clean-view"

            );

        }

        document.body.classList.remove(

            "experience-active"

        );

        this.setBackgroundInert(false);

        if (this.experienceScrollLocked) {

            this.experienceScrollLocked = false;

            unlockScroll();

        }

        if (

            this.experienceTrigger &&

            this.experienceTrigger.isConnected

        ) {

            this.experienceTrigger.focus({

                preventScroll: true

            });

        }

        this.experienceTrigger = null;

    }


    /* ======================================================
       17. BACKGROUND ACCESSIBILITY
    ====================================================== */

    setBackgroundInert(inert) {

        this.backgroundElements.forEach(element => {

            if (inert) {

                if (

                    !this.previousInertValues.has(

                        element

                    )

                ) {

                    this.previousInertValues.set(

                        element,

                        {

                            inert: element.inert,

                            ariaHidden:

                                element.getAttribute(

                                    "aria-hidden"

                                )

                        }

                    );

                }

                element.inert = true;

                element.setAttribute(

                    "aria-hidden",

                    "true"

                );

            } else {

                const previous =

                    this.previousInertValues.get(

                        element

                    );

                if (!previous) {

                    return;

                }

                element.inert = previous.inert;

                if (previous.ariaHidden === null) {

                    element.removeAttribute(

                        "aria-hidden"

                    );

                } else {

                    element.setAttribute(

                        "aria-hidden",

                        previous.ariaHidden

                    );

                }

                this.previousInertValues.delete(

                    element

                );

            }

        });

    }


    /* ======================================================
       18. RESTORE INITIAL ANCHOR
    ====================================================== */

    restoreInitialAnchor() {

        const hash = window.location.hash;

        if (

            !hash ||

            hash === "#home"

        ) {

            return;

        }

        const id = this.navigation?.getAnchorId(

            hash

        );

        if (!id || !byId(id)) {

            return;

        }

        requestAnimationFrame(() => {

            this.navigation?.scrollToSection(

                id,

                {

                    immediate: true,

                    updateHistory: false

                }

            );

        });

    }


    /* ======================================================
       19. APPLICATION CLEANUP
    ====================================================== */

    async destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.experienceOperationId++;

        clearTimeout(

            this.loadingFailsafe

        );

        this.loaderAnimation?.cancel();

        try {

            await this.experience?.destroy?.();

        } catch (error) {

            console.warn(

                "Experience disposal failed.",

                error

            );

        }

        this.experience = null;

        if (appState.isExperienceOpen()) {

            appState.beginClosing();

            this.hideExperienceShell();

            appState.finishClosing();

        }

        this.setBackgroundInert(false);

        this.events.destroy();

        this.imageCleanup?.();

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        destroyAnimations();

        destroyGallery();

        destroyNavigation();

        destroyAudio();

        this.initialized = false;

        this.initializing = false;

    }

}


/* ==========================================================
   20. APPLICATION BOOTSTRAP
========================================================== */

let application = null;

async function bootstrap() {

    if (application) {

        return application;

    }

    application = new ArketApplication();

    await application.init();

    if (APP_CONFIG.debug) {

        window.ARKET = {

            application,

            state: appState,

            events: appEvents,

            assets: ASSETS

        };

    }

    return application;

}


/* ==========================================================
   21. START APPLICATION
========================================================== */

function startApplication() {

    bootstrap().catch(error => {

        console.error(

            "ARKET application failed to start.",

            error

        );

        byId("site-loader")?.classList.remove(

            "is-active"

        );

        document.documentElement.classList.remove(

            "reveal-enabled"

        );

    });

}

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        startApplication,

        {

            once: true

        }

    );

} else {

    startApplication();

}


/* ==========================================================
   22. PUBLIC APPLICATION ACCESS
========================================================== */

export function getApplication() {

    return application;

}

export {

    ArketApplication

};


/* ==========================================================
   END OF MAIN APPLICATION
========================================================== */

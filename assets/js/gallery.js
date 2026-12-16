/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   EDITORIAL INTERIOR GALLERY
========================================================== */

import {

    WEBSITE_CONFIG

} from "./config.js";

import appState from "./state.js";

import {

    byId,

    selectAll,

    setText,

    setHidden,

    padNumber,

    clamp,

    prefersReducedMotion,

    EventManager,

    appEvents

} from "./utils.js";


/* ==========================================================
   01. GALLERY CONTROLLER
========================================================== */

export class GalleryController {

    constructor(options = {}) {

        this.root =

            options.root ||

            byId("interior-gallery");

        this.track = null;

        this.slides = [];

        this.previousButton = null;

        this.nextButton = null;

        this.currentCounter = null;

        this.totalCounter = null;

        this.activeIndex = 0;

        this.previousIndex = 0;

        this.initialized = false;

        this.destroyed = false;

        this.transitioning = false;

        this.transitionTimer = null;

        this.queuedIndex = null;

        this.autoplayTimer = null;

        this.autoplayEnabled =

            WEBSITE_CONFIG.gallery.autoplay;

        this.autoplayPaused = false;

        this.inViewport = true;

        this.pointerStart = null;

        this.skipClickUntil = 0;

        this.visibilityObserver = null;

        this.events = new EventManager();

        this.unsubscribers = [];

        this.savedTrackStyles = null;

    }


    /* ======================================================
       02. INITIALIZATION
    ====================================================== */

    init() {

        if (

            this.initialized ||

            this.destroyed ||

            !this.root

        ) {

            return this;

        }

        this.track =

            this.root.querySelector(

                ".gallery-track"

            );

        this.slides = selectAll(

            "[data-gallery-slide]",

            this.root

        );

        this.previousButton = byId(

            "gallery-previous"

        );

        this.nextButton = byId(

            "gallery-next"

        );

        this.currentCounter = byId(

            "gallery-current"

        );

        this.totalCounter = byId(

            "gallery-total"

        );

        if (this.slides.length === 0) {

            return this;

        }

        this.initialized = true;

        this.activeIndex = clamp(

            WEBSITE_CONFIG.gallery.initialIndex,

            0,

            this.slides.length - 1

        );

        this.configureAccessibility();

        this.configureTouchInteraction();

        this.prepareSlides();

        this.registerEvents();

        this.createVisibilityObserver();

        this.updateCounters();

        this.updateControls();

        this.prepareAdjacentImages();

        this.startAutoplay();

        return this;

    }


    /* ======================================================
       03. ACCESSIBILITY
    ====================================================== */

    configureAccessibility() {

        this.root.setAttribute(

            "role",

            "region"

        );

        this.root.setAttribute(

            "aria-roledescription",

            "carousel"

        );

        this.root.setAttribute(

            "aria-label",

            "Pop-up store interior gallery"

        );

        this.root.setAttribute(

            "tabindex",

            "0"

        );

        this.slides.forEach(

            (slide, index) => {

                slide.setAttribute(

                    "role",

                    "group"

                );

                slide.setAttribute(

                    "aria-roledescription",

                    "slide"

                );

                const title =

                    slide.querySelector(

                        "figcaption h3"

                    )?.textContent?.trim() ||

                    `Interior view ${index + 1}`;

                slide.setAttribute(

                    "aria-label",

                    `${index + 1} of ` +

                    `${this.slides.length}: ${title}`

                );

            }

        );

        this.previousButton?.setAttribute(

            "aria-label",

            "Previous interior view"

        );

        this.nextButton?.setAttribute(

            "aria-label",

            "Next interior view"

        );

    }


    /* ======================================================
       04. TOUCH INTERACTION
    ====================================================== */

    configureTouchInteraction() {

        if (!this.track) {

            return;

        }

        this.savedTrackStyles = {

            touchAction:

                this.track.style.touchAction,

            userSelect:

                this.track.style.userSelect,

            cursor:

                this.track.style.cursor

        };

        /*
           Vertical scrolling remains available.

           Horizontal gestures are used to navigate
           between gallery images.
        */

        this.track.style.touchAction =

            "pan-y pinch-zoom";

        this.track.style.userSelect =

            "none";

        this.track.style.cursor =

            "grab";

    }


    /* ======================================================
       05. PREPARE INITIAL SLIDES
    ====================================================== */

    prepareSlides() {

        this.slides.forEach(

            (slide, index) => {

                const active =

                    index === this.activeIndex;

                slide.classList.toggle(

                    "is-active",

                    active

                );

                slide.classList.remove(

                    "is-entering",

                    "is-leaving"

                );

                this.resetSlideStyles(slide);

                slide.setAttribute(

                    "aria-hidden",

                    String(!active)

                );

                slide.inert = !active;

                setHidden(

                    slide,

                    !active

                );

            }

        );

        appState.setGalleryIndex(

            this.activeIndex

        );

    }


    /* ======================================================
       06. EVENT REGISTRATION
    ====================================================== */

    registerEvents() {

        this.events.add(

            this.previousButton,

            "click",

            () => {

                this.previous();

            }

        );

        this.events.add(

            this.nextButton,

            "click",

            () => {

                this.next();

            }

        );

        this.events.add(

            this.root,

            "keydown",

            event => {

                this.handleKeyDown(event);

            }

        );

        this.events.add(

            this.track,

            "pointerdown",

            event => {

                this.handlePointerDown(event);

            }

        );

        this.events.add(

            this.track,

            "pointermove",

            event => {

                this.handlePointerMove(event);

            },

            {

                passive: true

            }

        );

        this.events.add(

            this.track,

            "pointerup",

            event => {

                this.handlePointerUp(event);

            }

        );

        this.events.add(

            this.track,

            "pointercancel",

            () => {

                this.resetPointer();

            }

        );

        this.events.add(

            this.track,

            "lostpointercapture",

            () => {

                this.resetPointer();

            }

        );

        this.events.add(

            this.track,

            "click",

            event => {

                if (

                    performance.now() <

                    this.skipClickUntil

                ) {

                    event.preventDefault();

                    event.stopPropagation();

                }

            },

            true

        );

        this.events.add(

            this.track,

            "dragstart",

            event => {

                event.preventDefault();

            }

        );

        this.events.add(

            this.root,

            "pointerenter",

            () => {

                this.pauseAutoplay();

            }

        );

        this.events.add(

            this.root,

            "pointerleave",

            () => {

                this.resumeAutoplay();

            }

        );

        this.events.add(

            this.root,

            "focusin",

            () => {

                this.pauseAutoplay();

            }

        );

        this.events.add(

            this.root,

            "focusout",

            event => {

                if (

                    !this.root.contains(

                        event.relatedTarget

                    )

                ) {

                    this.resumeAutoplay();

                }

            }

        );

        this.events.add(

            document,

            "visibilitychange",

            () => {

                this.handleDocumentVisibility();

            }

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:opening",

                () => {

                    this.pauseAutoplay();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:closed",

                () => {

                    this.resumeAutoplay();

                }

            )

        );

    }


    /* ======================================================
       07. GALLERY GETTERS
    ====================================================== */

    getCount() {

        return this.slides.length;

    }

    getCurrentIndex() {

        return this.activeIndex;

    }

    getCurrentSlide() {

        return this.slides[

            this.activeIndex

        ] || null;

    }

    getCurrentTitle() {

        return this.getCurrentSlide()

            ?.querySelector(

                "figcaption h3"

            )

            ?.textContent

            ?.trim() || "";

    }


    /* ======================================================
       08. INDEX MANAGEMENT
    ====================================================== */

    normalizeIndex(index) {

        const total = this.getCount();

        if (total === 0) {

            return 0;

        }

        const numeric = Number(index);

        if (!Number.isFinite(numeric)) {

            return this.activeIndex;

        }

        const integer = Math.floor(numeric);

        if (WEBSITE_CONFIG.gallery.wrapAround) {

            return (

                (integer % total) + total

            ) % total;

        }

        return clamp(

            integer,

            0,

            total - 1

        );

    }


    /* ======================================================
       09. NEXT AND PREVIOUS
    ====================================================== */

    next(options = {}) {

        const startingIndex =

            this.queuedIndex !== null

                ? this.queuedIndex

                : this.activeIndex;

        return this.goTo(

            startingIndex + 1,

            {

                ...options,

                direction: 1

            }

        );

    }

    previous(options = {}) {

        const startingIndex =

            this.queuedIndex !== null

                ? this.queuedIndex

                : this.activeIndex;

        return this.goTo(

            startingIndex - 1,

            {

                ...options,

                direction: -1

            }

        );

    }


    /* ======================================================
       10. CHANGE GALLERY SLIDE
    ====================================================== */

    goTo(index, options = {}) {

        if (

            !this.initialized ||

            this.destroyed ||

            this.getCount() < 2

        ) {

            return false;

        }

        const nextIndex =

            this.normalizeIndex(index);

        if (this.transitioning) {

            this.queuedIndex = nextIndex;

            return true;

        }

        if (nextIndex === this.activeIndex) {

            return false;

        }

        this.stopAutoplay();

        const outgoing = this.getCurrentSlide();

        const incoming = this.slides[nextIndex];

        this.previousIndex = this.activeIndex;

        this.activeIndex = nextIndex;

        this.transitioning = true;

        appState.setGalleryIndex(

            this.activeIndex

        );

        this.updateCounters();

        this.updateControls();

        this.prepareAdjacentImages();

        if (

            options.immediate ||

            prefersReducedMotion()

        ) {

            this.finishTransition(

                outgoing,

                incoming

            );

            return true;

        }

        this.animateTransition(

            outgoing,

            incoming,

            options.direction || 1

        );

        return true;

    }


    /* ======================================================
       11. CINEMATIC TRANSITION
    ====================================================== */

    animateTransition(

        outgoing,

        incoming,

        direction

    ) {

        const duration =

            WEBSITE_CONFIG.animations.galleryDuration;

        const easing =

            "cubic-bezier(0.22, 0.61, 0.36, 1)";

        outgoing.classList.remove(

            "is-active",

            "is-entering"

        );

        outgoing.classList.add(

            "is-leaving"

        );

        outgoing.setAttribute(

            "aria-hidden",

            "true"

        );

        outgoing.inert = true;

        outgoing.hidden = false;

        outgoing.style.zIndex = "1";

        outgoing.style.opacity = "1";

        incoming.hidden = false;

        incoming.inert = false;

        incoming.setAttribute(

            "aria-hidden",

            "false"

        );

        incoming.classList.remove(

            "is-active",

            "is-leaving"

        );

        incoming.classList.add(

            "is-entering"

        );

        incoming.style.zIndex = "2";

        incoming.style.opacity = "0";

        incoming.style.transform =

            `translate3d(${direction * 8}px, 0, 0)`;

        incoming.style.transition =

            `opacity ${duration}ms ${easing}, ` +

            `transform ${duration}ms ${easing}`;

        outgoing.style.transition =

            `opacity ${duration}ms ${easing}`;

        /*
           Two animation frames allow the browser
           to paint the initial transition state.
        */

        requestAnimationFrame(() => {

            requestAnimationFrame(() => {

                if (

                    this.destroyed ||

                    !this.transitioning

                ) {

                    return;

                }

                incoming.style.opacity = "1";

                incoming.style.transform =

                    "translate3d(0, 0, 0)";

                outgoing.style.opacity = "0";

            });

        });

        this.transitionTimer = setTimeout(() => {

            this.finishTransition(

                outgoing,

                incoming

            );

        }, duration + 40);

    }


    /* ======================================================
       12. FINISH TRANSITION
    ====================================================== */

    finishTransition(outgoing, incoming) {

        if (this.destroyed) {

            return;

        }

        clearTimeout(

            this.transitionTimer

        );

        this.transitionTimer = null;

        this.slides.forEach(slide => {

            const active = slide === incoming;

            this.resetSlideStyles(slide);

            slide.classList.remove(

                "is-entering",

                "is-leaving"

            );

            slide.classList.toggle(

                "is-active",

                active

            );

            slide.setAttribute(

                "aria-hidden",

                String(!active)

            );

            slide.inert = !active;

            slide.hidden = !active;

        });

        this.transitioning = false;

        appEvents.emit(

            "gallery:changed",

            {

                index: this.activeIndex,

                previousIndex: this.previousIndex,

                title: this.getCurrentTitle(),

                total: this.getCount()

            }

        );

        const queued = this.queuedIndex;

        this.queuedIndex = null;

        if (

            queued !== null &&

            queued !== this.activeIndex

        ) {

            this.goTo(queued);

            return;

        }

        this.startAutoplay();

    }

    resetSlideStyles(slide) {

        if (!slide) {

            return;

        }

        slide.style.removeProperty(

            "opacity"

        );

        slide.style.removeProperty(

            "transform"

        );

        slide.style.removeProperty(

            "transition"

        );

        slide.style.removeProperty(

            "z-index"

        );

    }


    /* ======================================================
       13. GALLERY COUNTERS
    ====================================================== */

    updateCounters() {

        setText(

            this.currentCounter,

            padNumber(

                this.activeIndex + 1

            )

        );

        setText(

            this.totalCounter,

            padNumber(

                this.getCount()

            )

        );

    }


    /* ======================================================
       14. GALLERY BUTTONS
    ====================================================== */

    updateControls() {

        const count = this.getCount();

        if (this.previousButton) {

            this.previousButton.disabled =

                count < 2 ||

                (

                    !WEBSITE_CONFIG.gallery.wrapAround &&

                    this.activeIndex === 0

                );

        }

        if (this.nextButton) {

            this.nextButton.disabled =

                count < 2 ||

                (

                    !WEBSITE_CONFIG.gallery.wrapAround &&

                    this.activeIndex === count - 1

                );

        }

    }


    /* ======================================================
       15. KEYBOARD NAVIGATION
    ====================================================== */

    handleKeyDown(event) {

        if (

            appState.isExperienceOpen() ||

            event.altKey ||

            event.ctrlKey ||

            event.metaKey

        ) {

            return;

        }

        switch (event.key) {

            case "ArrowLeft":

                event.preventDefault();

                this.previous();

                break;

            case "ArrowRight":

                event.preventDefault();

                this.next();

                break;

            case "Home":

                event.preventDefault();

                this.goTo(0);

                break;

            case "End":

                event.preventDefault();

                this.goTo(

                    this.getCount() - 1

                );

                break;

            default:

                break;

        }

    }


    /* ======================================================
       16. POINTER DOWN
    ====================================================== */

    handlePointerDown(event) {

        if (

            !event.isPrimary ||

            (

                event.pointerType === "mouse" &&

                event.button !== 0

            ) ||

            appState.isExperienceOpen()

        ) {

            return;

        }

        this.pointerStart = {

            id: event.pointerId,

            x: event.clientX,

            y: event.clientY,

            currentX: event.clientX,

            currentY: event.clientY,

            time: performance.now()

        };

        if (

            event.pointerType === "mouse" &&

            this.track

        ) {

            this.track.style.cursor =

                "grabbing";

            try {

                this.track.setPointerCapture(

                    event.pointerId

                );

            } catch {

                // Pointer capture may not be available.

            }

        }

        this.pauseAutoplay();

    }


    /* ======================================================
       17. POINTER MOVEMENT
    ====================================================== */

    handlePointerMove(event) {

        if (

            !this.pointerStart ||

            event.pointerId !==

                this.pointerStart.id

        ) {

            return;

        }

        this.pointerStart.currentX =

            event.clientX;

        this.pointerStart.currentY =

            event.clientY;

    }


    /* ======================================================
       18. POINTER RELEASE AND SWIPE
    ====================================================== */

    handlePointerUp(event) {

        if (

            !this.pointerStart ||

            event.pointerId !==

                this.pointerStart.id

        ) {

            return;

        }

        const start = this.pointerStart;

        const differenceX =

            event.clientX - start.x;

        const differenceY =

            event.clientY - start.y;

        const duration = Math.max(

            1,

            performance.now() - start.time

        );

        const horizontalDistance =

            Math.abs(differenceX);

        const verticalDistance =

            Math.abs(differenceY);

        const velocity =

            horizontalDistance / duration;

        const horizontalGesture =

            horizontalDistance >

                verticalDistance * 1.25;

        const validSwipe =

            horizontalGesture &&

            (

                horizontalDistance >=

                    WEBSITE_CONFIG.gallery.swipeThreshold ||

                (

                    horizontalDistance > 25 &&

                    velocity > 0.45

                )

            );

        this.resetPointer();

        if (!validSwipe) {

            this.resumeAutoplay();

            return;

        }

        this.skipClickUntil =

            performance.now() + 250;

        if (differenceX < 0) {

            this.next();

        } else {

            this.previous();

        }

    }

    resetPointer() {

        if (

            this.pointerStart &&

            this.track

        ) {

            try {

                if (

                    this.track.hasPointerCapture(

                        this.pointerStart.id

                    )

                ) {

                    this.track.releasePointerCapture(

                        this.pointerStart.id

                    );

                }

            } catch {

                // The pointer may already be released.

            }

        }

        this.pointerStart = null;

        if (this.track) {

            this.track.style.cursor =

                "grab";

        }

    }


    /* ======================================================
       19. ADJACENT IMAGE PREPARATION
    ====================================================== */

    prepareAdjacentImages() {

        if (this.getCount() < 2) {

            return;

        }

        const active = this.activeIndex;

        const adjacentIndices = new Set([

            active,

            this.normalizeIndex(active + 1),

            this.normalizeIndex(active - 1)

        ]);

        adjacentIndices.forEach(index => {

            const image = this.slides[index]

                ?.querySelector("img");

            if (!image) {

                return;

            }

            image.loading = "eager";

            image.decoding = "async";

            if (

                image.complete &&

                image.naturalWidth > 0 &&

                typeof image.decode === "function"

            ) {

                image.decode().catch(() => {});

            }

        });

    }


    /* ======================================================
       20. AUTOPLAY CONTROL
    ====================================================== */

    canAutoplay() {

        return (

            this.autoplayEnabled &&

            !this.autoplayPaused &&

            !this.transitioning &&

            this.inViewport &&

            !document.hidden &&

            !appState.isExperienceOpen() &&

            !prefersReducedMotion() &&

            !this.destroyed &&

            this.getCount() > 1

        );

    }

    startAutoplay() {

        this.stopAutoplay();

        if (!this.canAutoplay()) {

            return;

        }

        this.autoplayTimer = setTimeout(() => {

            this.autoplayTimer = null;

            if (this.canAutoplay()) {

                this.next();

            }

        }, WEBSITE_CONFIG.gallery.autoplayInterval);

    }

    stopAutoplay() {

        if (this.autoplayTimer !== null) {

            clearTimeout(

                this.autoplayTimer

            );

            this.autoplayTimer = null;

        }

    }

    pauseAutoplay() {

        this.autoplayPaused = true;

        this.stopAutoplay();

    }

    resumeAutoplay() {

        if (

            this.root?.contains(

                document.activeElement

            )

        ) {

            return;

        }

        this.autoplayPaused = false;

        this.startAutoplay();

    }

    setAutoplay(enabled) {

        this.autoplayEnabled = Boolean(enabled);

        this.root?.setAttribute(

            "aria-live",

            this.autoplayEnabled

                ? "off"

                : "polite"

        );

        if (this.autoplayEnabled) {

            this.resumeAutoplay();

        } else {

            this.stopAutoplay();

        }

    }


    /* ======================================================
       21. VIEWPORT DETECTION
    ====================================================== */

    createVisibilityObserver() {

        if (

            !("IntersectionObserver" in window) ||

            !this.root

        ) {

            return;

        }

        this.visibilityObserver =

            new IntersectionObserver(

                entries => {

                    entries.forEach(entry => {

                        if (entry.target !== this.root) {

                            return;

                        }

                        this.inViewport =

                            entry.isIntersecting;

                        if (this.inViewport) {

                            this.startAutoplay();

                        } else {

                            this.stopAutoplay();

                        }

                    });

                },

                {

                    threshold: 0.1

                }

            );

        this.visibilityObserver.observe(

            this.root

        );

    }


    /* ======================================================
       22. DOCUMENT VISIBILITY
    ====================================================== */

    handleDocumentVisibility() {

        if (document.hidden) {

            this.stopAutoplay();

        } else {

            this.startAutoplay();

        }

    }


    /* ======================================================
       23. RESET GALLERY
    ====================================================== */

    reset() {

        clearTimeout(

            this.transitionTimer

        );

        this.transitionTimer = null;

        this.transitioning = false;

        this.queuedIndex = null;

        this.previousIndex = 0;

        this.activeIndex = 0;

        this.resetPointer();

        this.prepareSlides();

        this.updateCounters();

        this.updateControls();

        this.prepareAdjacentImages();

        this.startAutoplay();

    }


    /* ======================================================
       24. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.stopAutoplay();

        clearTimeout(

            this.transitionTimer

        );

        this.transitionTimer = null;

        this.transitioning = false;

        this.queuedIndex = null;

        this.resetPointer();

        this.visibilityObserver?.disconnect();

        this.visibilityObserver = null;

        this.events.destroy();

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        this.prepareSlides();

        if (

            this.track &&

            this.savedTrackStyles

        ) {

            Object.entries(

                this.savedTrackStyles

            ).forEach(

                ([property, value]) => {

                    this.track.style[property] =

                        value;

                }

            );

        }

        this.root?.removeAttribute(

            "tabindex"

        );

        this.initialized = false;

    }

}


/* ==========================================================
   25. SINGLETON GALLERY INSTANCE
========================================================== */

let galleryController = null;

export function initializeGallery() {

    if (

        !galleryController ||

        galleryController.destroyed

    ) {

        galleryController =

            new GalleryController();

        galleryController.init();

    }

    return galleryController;

}

export function getGalleryController() {

    return galleryController;

}

export function destroyGallery() {

    if (!galleryController) {

        return;

    }

    galleryController.destroy();

    galleryController = null;

}


/* ==========================================================
   END OF GALLERY CONTROLLER
========================================================== */

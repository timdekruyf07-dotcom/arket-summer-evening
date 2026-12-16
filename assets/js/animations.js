/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   CINEMATIC WEBSITE ANIMATIONS
========================================================== */

import {

    WEBSITE_CONFIG

} from "./config.js";

import appState from "./state.js";

import {

    select,

    selectAll,

    EventManager,

    throttleFrame,

    prefersReducedMotion,

    clamp,

    appEvents

} from "./utils.js";


/* ==========================================================
   01. ANIMATION CONTROLLER
========================================================== */

export class AnimationController {

    constructor() {

        this.initialized = false;

        this.destroyed = false;

        this.paused = false;

        this.reducedMotion = false;

        this.revealElements = [];

        this.revealObserver = null;

        this.events = new EventManager();

        this.unsubscribers = [];

        this.hero = null;

        this.heroImage = null;

        this.heroMedia = null;

        this.parallaxElements = [];

        this.scrollHandler = null;

        this.motionQuery = null;

        this.visibilityObserver = null;

        this.visibleParallaxElements = new Set();

        this.originalTransforms = new Map();

    }


    /* ======================================================
       02. INITIALIZATION
    ====================================================== */

    init() {

        if (this.initialized || this.destroyed) {

            return this;

        }

        this.initialized = true;

        this.hero = select(".hero");

        this.heroImage = select(".hero-image");

        this.heroMedia = select(".hero-media");

        this.motionQuery = window.matchMedia(

            "(prefers-reduced-motion: reduce)"

        );

        this.reducedMotion =

            prefersReducedMotion() ||

            appState.getSettings().reducedMotion;

        this.collectRevealElements();

        this.prepareStaggerGroups();

        this.registerEvents();

        if (this.reducedMotion) {

            this.showAllElements();

        } else {

            this.initializeReveals();

            this.initializeParallax();

        }

        return this;

    }


    /* ======================================================
       03. COLLECT REVEAL ELEMENTS
    ====================================================== */

    collectRevealElements() {

        this.revealElements = selectAll(

            ".reveal"

        );

    }


    /* ======================================================
       04. PREPARE STAGGER GROUPS
    ====================================================== */

    prepareStaggerGroups() {

        const groups = selectAll(

            [

                ".material-grid",

                ".location-grid",

                ".concept-layout",

                ".collection-layout"

            ].join(",")

        );

        groups.forEach(group => {

            const children = Array.from(

                group.children

            ).filter(element => {

                return element.classList.contains(

                    "reveal"

                );

            });

            children.forEach(

                (element, index) => {

                    const delay = Math.min(

                        index *

                        WEBSITE_CONFIG.animations.revealStagger,

                        WEBSITE_CONFIG.animations.maximumStagger

                    );

                    element.style.transitionDelay =

                        `${delay}ms`;

                    element.dataset.revealDelay =

                        String(delay);

                }

            );

        });

    }


    /* ======================================================
       05. REGISTER EVENTS
    ====================================================== */

    registerEvents() {

        this.scrollHandler = throttleFrame(() => {

            this.updateParallax();

        });

        this.events.add(

            window,

            "scroll",

            this.scrollHandler,

            {

                passive: true

            }

        );

        this.events.add(

            window,

            "resize",

            this.scrollHandler,

            {

                passive: true

            }

        );

        this.events.add(

            document,

            "visibilitychange",

            () => {

                this.handleVisibilityChange();

            }

        );

        this.events.add(

            document,

            "focusin",

            event => {

                this.handleFocusReveal(event);

            }

        );

        if (

            this.motionQuery &&

            this.motionQuery.addEventListener

        ) {

            this.events.add(

                this.motionQuery,

                "change",

                () => {

                    this.refreshMotionPreference();

                }

            );

        }

        this.unsubscribers.push(

            appEvents.on(

                "application:ready",

                () => {

                    this.startHeroAnimation();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:opening",

                () => {

                    this.pause();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:closed",

                () => {

                    this.resume();

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "settings:changed",

                event => {

                    if (

                        event.changedKeys.includes(

                            "reducedMotion"

                        )

                    ) {

                        this.refreshMotionPreference();

                    }

                }

            )

        );

    }


    /* ======================================================
       06. HERO INTRODUCTION
    ====================================================== */

    startHeroAnimation() {

        if (!this.hero || this.destroyed) {

            return;

        }

        if (this.reducedMotion) {

            this.hero.classList.remove(

                "is-ready"

            );

            return;

        }

        if (

            this.hero.classList.contains(

                "is-ready"

            )

        ) {

            return;

        }

        this.hero.classList.add(

            "is-ready"

        );

        appEvents.emit(

            "animations:heroStarted"

        );

    }


    /* ======================================================
       07. SCROLL REVEAL INITIALIZATION
    ====================================================== */

    initializeReveals() {

        if (

            this.destroyed ||

            this.reducedMotion

        ) {

            return;

        }

        if (!("IntersectionObserver" in window)) {

            this.showAllElements();

            return;

        }

        this.revealObserver?.disconnect();

        this.revealObserver =

            new IntersectionObserver(

                entries => {

                    entries.forEach(entry => {

                        if (entry.isIntersecting) {

                            this.revealElement(

                                entry.target

                            );

                        }

                    });

                },

                {

                    threshold:

                        WEBSITE_CONFIG.animations

                            .revealThreshold,

                    rootMargin:

                        WEBSITE_CONFIG.animations

                            .revealRootMargin

                }

            );

        this.revealElements.forEach(element => {

            if (

                !element.classList.contains(

                    "is-visible"

                )

            ) {

                this.revealObserver.observe(

                    element

                );

            }

        });

        document.documentElement.classList.add(

            "reveal-enabled"

        );

        this.revealVisibleElements();

    }


    /* ======================================================
       08. REVEAL A SINGLE ELEMENT
    ====================================================== */

    revealElement(element) {

        if (

            !element ||

            this.destroyed ||

            element.classList.contains(

                "is-visible"

            )

        ) {

            return;

        }

        element.classList.add(

            "is-visible"

        );

        this.revealObserver?.unobserve(

            element

        );

    }


    /* ======================================================
       09. REVEAL VISIBLE ELEMENTS
    ====================================================== */

    revealVisibleElements() {

        const viewportHeight =

            window.innerHeight;

        this.revealElements.forEach(element => {

            if (

                element.classList.contains(

                    "is-visible"

                )

            ) {

                return;

            }

            const rectangle =

                element.getBoundingClientRect();

            const visibleHeight = Math.max(

                0,

                Math.min(

                    rectangle.bottom,

                    viewportHeight

                ) -

                Math.max(

                    rectangle.top,

                    0

                )

            );

            const ratio =

                visibleHeight /

                Math.max(1, rectangle.height);

            if (

                ratio >=

                    WEBSITE_CONFIG.animations

                        .revealThreshold ||

                rectangle.bottom < 0

            ) {

                this.revealElement(element);

            }

        });

    }


    /* ======================================================
       10. REVEAL ELEMENTS ON KEYBOARD FOCUS

       A keyboard visitor must never focus an
       invisible interactive element.
    ====================================================== */

    handleFocusReveal(event) {

        const target = event.target;

        if (!(target instanceof Element)) {

            return;

        }

        const revealParent = target.closest(

            ".reveal"

        );

        if (revealParent) {

            revealParent.style.transitionDelay =

                "0ms";

            this.revealElement(

                revealParent

            );

        }

    }


    /* ======================================================
       11. SHOW ALL ELEMENTS
    ====================================================== */

    showAllElements() {

        document.documentElement.classList.remove(

            "reveal-enabled"

        );

        this.revealObserver?.disconnect();

        this.revealObserver = null;

        this.revealElements.forEach(element => {

            element.classList.add(

                "is-visible"

            );

            element.style.transitionDelay =

                "0ms";

        });

    }


    /* ======================================================
       12. PARALLAX INITIALIZATION
    ====================================================== */

    initializeParallax() {

        if (

            this.reducedMotion ||

            this.destroyed ||

            window.innerWidth <= 900 ||

            window.matchMedia(

                "(pointer: coarse)"

            ).matches

        ) {

            return;

        }

        this.visibilityObserver?.disconnect();

        this.restoreParallaxTransforms();

        this.visibleParallaxElements.clear();

        this.parallaxElements = [

            {

                element: select(".hero-media"),

                strength: 0.075,

                maximum: 42,

                mode: "hero"

            },

            {

                element: select(

                    ".experience-preview-media"

                ),

                strength: 0.04,

                maximum: 20,

                mode: "center"

            },

            {

                element: select(

                    ".closing-media"

                ),

                strength: 0.035,

                maximum: 18,

                mode: "center"

            }

        ].filter(item => item.element);

        this.parallaxElements.forEach(item => {

            if (

                !this.originalTransforms.has(

                    item.element

                )

            ) {

                this.originalTransforms.set(

                    item.element,

                    item.element.style.transform

                );

            }

            item.element.style.transformOrigin =

                "center center";

        });

        if ("IntersectionObserver" in window) {

            this.visibilityObserver =

                new IntersectionObserver(

                    entries => {

                        entries.forEach(entry => {

                            if (entry.isIntersecting) {

                                this.visibleParallaxElements.add(

                                    entry.target

                                );

                            } else {

                                this.visibleParallaxElements.delete(

                                    entry.target

                                );

                            }

                        });

                        this.updateParallax();

                    },

                    {

                        rootMargin: "100px 0px"

                    }

                );

            this.parallaxElements.forEach(item => {

                this.visibilityObserver.observe(

                    item.element

                );

            });

        } else {

            this.parallaxElements.forEach(item => {

                this.visibleParallaxElements.add(

                    item.element

                );

            });

        }

        this.updateParallax();

    }


    /* ======================================================
       13. UPDATE PARALLAX
    ====================================================== */

    updateParallax() {

        if (

            this.destroyed ||

            this.paused ||

            this.reducedMotion ||

            document.hidden ||

            appState.isExperienceOpen()

        ) {

            return;

        }

        if (

            window.innerWidth <= 900 ||

            document.documentElement.dataset.performance

                === "low"

        ) {

            this.restoreParallaxTransforms();

            return;

        }

        const viewportHeight =

            window.innerHeight;

        const scrollPosition =

            Math.max(0, window.scrollY);

        this.parallaxElements.forEach(item => {

            if (

                !this.visibleParallaxElements.has(

                    item.element

                )

            ) {

                return;

            }

            let amount = 0;

            if (item.mode === "hero") {

                amount = clamp(

                    scrollPosition * item.strength,

                    0,

                    item.maximum

                );

            } else {

                const parent =

                    item.element.parentElement;

                if (!parent) {

                    return;

                }

                const rectangle =

                    parent.getBoundingClientRect();

                const center =

                    rectangle.top +

                    rectangle.height / 2;

                const distance =

                    center -

                    viewportHeight / 2;

                amount = clamp(

                    distance * item.strength,

                    -item.maximum,

                    item.maximum

                );

            }

            /*
               Extra scale prevents the edges of the
               photograph from becoming visible during
               the subtle parallax movement.
            */

            const scale = item.mode === "hero"

                ? 1.16

                : 1.12;

            item.element.style.transform =

                `translate3d(0, ${amount.toFixed(2)}px, 0) ` +

                `scale(${scale})`;

        });

    }


    /* ======================================================
       14. RESTORE PARALLAX TRANSFORMS
    ====================================================== */

    restoreParallaxTransforms() {

        this.originalTransforms.forEach(

            (transform, element) => {

                element.style.transform =

                    transform || "";

                element.style.removeProperty(

                    "transform-origin"

                );

            }

        );

    }


    /* ======================================================
       15. REFRESH MOTION PREFERENCE
    ====================================================== */

    refreshMotionPreference() {

        const reduced =

            prefersReducedMotion() ||

            appState.getSettings().reducedMotion;

        this.reducedMotion = reduced;

        if (reduced) {

            this.hero?.classList.remove(

                "is-ready"

            );

            this.showAllElements();

            this.visibilityObserver?.disconnect();

            this.restoreParallaxTransforms();

            this.visibleParallaxElements.clear();

            this.parallaxElements.length = 0;

        } else {

            this.initializeReveals();

            this.initializeParallax();

        }

    }


    /* ======================================================
       16. PAUSE WEBSITE ANIMATIONS
    ====================================================== */

    pause() {

        if (this.paused) {

            return;

        }

        this.paused = true;

        this.heroImage?.style.setProperty(

            "animation-play-state",

            "paused"

        );

        selectAll(

            ".gallery-slide img, .scroll-line"

        ).forEach(element => {

            element.style.animationPlayState =

                "paused";

        });

        appEvents.emit(

            "animations:paused"

        );

    }


    /* ======================================================
       17. RESUME WEBSITE ANIMATIONS
    ====================================================== */

    resume() {

        if (

            !this.paused ||

            document.hidden ||

            appState.isExperienceOpen()

        ) {

            return;

        }

        this.paused = false;

        this.heroImage?.style.removeProperty(

            "animation-play-state"

        );

        selectAll(

            ".gallery-slide img, .scroll-line"

        ).forEach(element => {

            element.style.removeProperty(

                "animation-play-state"

            );

        });

        this.revealVisibleElements();

        this.updateParallax();

        appEvents.emit(

            "animations:resumed"

        );

    }


    /* ======================================================
       18. DOCUMENT VISIBILITY
    ====================================================== */

    handleVisibilityChange() {

        if (document.hidden) {

            this.pause();

        } else if (

            !appState.isExperienceOpen()

        ) {

            this.resume();

        }

    }


    /* ======================================================
       19. REFRESH DYNAMIC CONTENT
    ====================================================== */

    refresh() {

        if (this.destroyed) {

            return;

        }

        this.collectRevealElements();

        this.prepareStaggerGroups();

        if (this.reducedMotion) {

            this.showAllElements();

        } else {

            this.initializeReveals();

            this.initializeParallax();

        }

    }


    /* ======================================================
       20. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.events.destroy();

        this.revealObserver?.disconnect();

        this.visibilityObserver?.disconnect();

        this.revealObserver = null;

        this.visibilityObserver = null;

        this.scrollHandler?.cancel();

        this.restoreParallaxTransforms();

        this.showAllElements();

        this.heroImage?.style.removeProperty(

            "animation-play-state"

        );

        selectAll(

            ".gallery-slide img, .scroll-line"

        ).forEach(element => {

            element.style.removeProperty(

                "animation-play-state"

            );

        });

        this.revealElements.forEach(element => {

            element.style.removeProperty(

                "transition-delay"

            );

            delete element.dataset.revealDelay;

        });

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        this.visibleParallaxElements.clear();

        this.originalTransforms.clear();

        this.parallaxElements.length = 0;

        this.revealElements.length = 0;

        this.initialized = false;

    }

}


/* ==========================================================
   21. SINGLETON ANIMATION INSTANCE
========================================================== */

let animationController = null;

export function initializeAnimations() {

    if (

        !animationController ||

        animationController.destroyed

    ) {

        animationController =

            new AnimationController();

        animationController.init();

    }

    return animationController;

}

export function getAnimationController() {

    return animationController;

}

export function destroyAnimations() {

    if (!animationController) {

        return;

    }

    animationController.destroy();

    animationController = null;

}


/* ==========================================================
   END OF ANIMATION CONTROLLER
========================================================== */

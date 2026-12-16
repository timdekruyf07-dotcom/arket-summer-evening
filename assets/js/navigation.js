/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   WEBSITE NAVIGATION
========================================================== */

import {

    WEBSITE_CONFIG

} from "./config.js";

import appState from "./state.js";

import {

    byId,

    selectAll,

    setExpanded,

    EventManager,

    throttleFrame,

    prefersReducedMotion,

    lockScroll,

    unlockScroll,

    appEvents

} from "./utils.js";


/* ==========================================================
   01. NAVIGATION CONTROLLER
========================================================== */

export class NavigationController {

    constructor() {

        this.header = byId("site-header");

        this.navigation = byId("main-navigation");

        this.menuToggle = byId("menu-toggle");

        this.links = [];

        this.sectionLinks = new Map();

        this.sections = [];

        this.enterButtons = [];

        this.events = new EventManager();

        this.unsubscribers = [];

        this.sectionObserver = null;

        this.resizeHandler = null;

        this.scrollHandler = null;

        this.mobileQuery = null;

        this.initialized = false;

        this.destroyed = false;

        this.menuOpen = false;

        this.menuScrollLocked = false;

        this.activeSection = "home";

        this.visibleSections = new Map();

        this.lastScrollPosition = 0;

        this.lastActiveLink = null;

    }


    /* ======================================================
       02. INITIALIZATION
    ====================================================== */

    init() {

        if (this.initialized || this.destroyed) {

            return this;

        }

        this.initialized = true;

        if (!this.header) {

            return this;

        }

        this.links = selectAll(

            "a[href^='#']"

        );

        this.enterButtons = selectAll(

            "[data-enter-experience]"

        );

        this.mobileQuery = window.matchMedia(

            `(max-width: ` +

            `${WEBSITE_CONFIG.header.mobileBreakpoint}px)`

        );

        this.collectSections();

        this.registerEvents();

        this.createSectionObserver();

        this.updateHeader();

        this.updateActiveSection();

        this.syncMobileNavigation();

        return this;

    }


    /* ======================================================
       03. COLLECT WEBSITE SECTIONS
    ====================================================== */

    collectSections() {

        const navigationLinks =

            this.navigation

                ? selectAll(

                    "a[href^='#']",

                    this.navigation

                )

                : [];

        this.sectionLinks.clear();

        navigationLinks.forEach(link => {

            const href = link.getAttribute("href");

            const id = this.getAnchorId(href);

            if (!id) {

                return;

            }

            const section = byId(id);

            if (!section) {

                return;

            }

            if (!this.sectionLinks.has(id)) {

                this.sectionLinks.set(

                    id,

                    new Set()

                );

            }

            this.sectionLinks.get(id).add(link);

        });

        const sectionIds = [

            "home",

            ...this.sectionLinks.keys()

        ];

        this.sections = [

            ...new Set(sectionIds)

        ]

            .map(id => byId(id))

            .filter(Boolean);

    }


    /* ======================================================
       04. REGISTER EVENTS
    ====================================================== */

    registerEvents() {

        this.scrollHandler = throttleFrame(() => {

            this.handleScroll();

        });

        this.resizeHandler = throttleFrame(() => {

            this.handleResize();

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

            this.resizeHandler,

            {

                passive: true

            }

        );

        if (this.mobileQuery) {

            if (this.mobileQuery.addEventListener) {

                this.events.add(

                    this.mobileQuery,

                    "change",

                    () => {

                        this.syncMobileNavigation();

                    }

                );

            }

        }

        this.events.add(

            this.menuToggle,

            "click",

            () => {

                this.toggleMenu();

            }

        );

        this.events.add(

            document,

            "keydown",

            event => {

                this.handleKeyDown(event);

            }

        );

        this.events.add(

            document,

            "pointerdown",

            event => {

                this.handleOutsideClick(event);

            }

        );

        this.links.forEach(link => {

            this.events.add(

                link,

                "click",

                event => {

                    this.handleAnchorClick(

                        event,

                        link

                    );

                }

            );

        });

        this.enterButtons.forEach(button => {

            this.events.add(

                button,

                "click",

                () => {

                    this.handleExperienceRequest(

                        button

                    );

                }

            );

        });

        this.events.add(

            window,

            "hashchange",

            () => {

                this.handleHashChange();

            }

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:opening",

                () => {

                    this.closeMenu(false);

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:closed",

                () => {

                    requestAnimationFrame(() => {

                        this.updateHeader();

                        this.updateActiveSection();

                    });

                }

            )

        );

    }


    /* ======================================================
       05. HEADER SCROLL BEHAVIOUR
    ====================================================== */

    handleScroll() {

        if (this.destroyed) {

            return;

        }

        this.lastScrollPosition =

            Math.max(

                0,

                window.scrollY

            );

        if (!appState.isExperienceOpen()) {

            this.updateHeader();

            this.updateActiveSection();

        }

    }

    updateHeader() {

        if (!this.header) {

            return;

        }

        const scrollPosition = Math.max(

            0,

            window.scrollY

        );

        const isScrolled =

            scrollPosition >

            WEBSITE_CONFIG.header.scrollThreshold;

        this.header.classList.toggle(

            "is-scrolled",

            isScrolled

        );

        /*
           The navigation stays visible while scrolling.

           The concept is intended to feel calm and
           editorial, so we avoid a disappearing header.
        */

        this.header.classList.remove(

            "is-hidden"

        );

    }


    /* ======================================================
       06. MOBILE NAVIGATION
    ====================================================== */

    isMobileNavigation() {

        return this.mobileQuery

            ? this.mobileQuery.matches

            : window.innerWidth <=

                WEBSITE_CONFIG.header.mobileBreakpoint;

    }

    syncMobileNavigation() {

        if (!this.navigation) {

            return;

        }

        const mobile =

            this.isMobileNavigation();

        if (!mobile) {

            this.closeMenu(false);

            this.navigation.inert = false;

            this.navigation.removeAttribute(

                "aria-hidden"

            );

            return;

        }

        this.navigation.inert = !this.menuOpen;

        this.navigation.setAttribute(

            "aria-hidden",

            String(!this.menuOpen)

        );

    }

    toggleMenu() {

        if (this.menuOpen) {

            this.closeMenu();

        } else {

            this.openMenu();

        }

    }


    /* ======================================================
       07. OPEN MOBILE MENU
    ====================================================== */

    openMenu() {

        if (

            this.menuOpen ||

            !this.isMobileNavigation() ||

            appState.isExperienceOpen()

        ) {

            return;

        }

        this.menuOpen = true;

        this.lastActiveLink =

            document.activeElement;

        this.header.classList.add(

            "is-menu-open"

        );

        if (this.navigation) {

            this.navigation.classList.add(

                "is-open"

            );

            this.navigation.inert = false;

            this.navigation.setAttribute(

                "aria-hidden",

                "false"

            );

        }

        if (this.menuToggle) {

            setExpanded(

                this.menuToggle,

                true

            );

            this.menuToggle.setAttribute(

                "aria-label",

                "Close menu"

            );

        }

        lockScroll();

        this.menuScrollLocked = true;

        document.body.classList.add(

            "menu-open"

        );

        appState.setMenuOpen(true);

        appEvents.emit(

            "navigation:menuOpened"

        );

    }


    /* ======================================================
       08. CLOSE MOBILE MENU
    ====================================================== */

    closeMenu(restoreFocus = true) {

        if (!this.menuOpen && !this.menuScrollLocked) {

            return;

        }

        const focusWasInside =

            this.navigation?.contains(

                document.activeElement

            );

        this.menuOpen = false;

        this.header?.classList.remove(

            "is-menu-open"

        );

        if (this.navigation) {

            this.navigation.classList.remove(

                "is-open"

            );

            if (this.isMobileNavigation()) {

                if (focusWasInside) {

                    this.menuToggle?.focus({

                        preventScroll: true

                    });

                }

                this.navigation.inert = true;

                this.navigation.setAttribute(

                    "aria-hidden",

                    "true"

                );

            } else {

                this.navigation.inert = false;

                this.navigation.removeAttribute(

                    "aria-hidden"

                );

            }

        }

        if (this.menuToggle) {

            setExpanded(

                this.menuToggle,

                false

            );

            this.menuToggle.setAttribute(

                "aria-label",

                "Open menu"

            );

        }

        document.body.classList.remove(

            "menu-open"

        );

        if (this.menuScrollLocked) {

            this.menuScrollLocked = false;

            unlockScroll();

        }

        appState.setMenuOpen(false);

        if (

            restoreFocus &&

            this.menuToggle &&

            this.isMobileNavigation()

        ) {

            this.menuToggle.focus({

                preventScroll: true

            });

        }

        this.lastActiveLink = null;

        this.updateHeader();

        appEvents.emit(

            "navigation:menuClosed"

        );

    }


    /* ======================================================
       09. KEYBOARD HANDLING
    ====================================================== */

    handleKeyDown(event) {

        if (

            !this.menuOpen ||

            appState.isExperienceOpen()

        ) {

            return;

        }

        if (event.key === "Escape") {

            event.preventDefault();

            this.closeMenu(true);

        }

    }


    /* ======================================================
       10. OUTSIDE CLICK HANDLING
    ====================================================== */

    handleOutsideClick(event) {

        if (!this.menuOpen) {

            return;

        }

        const target = event.target;

        if (!(target instanceof Node)) {

            return;

        }

        if (!this.header.contains(target)) {

            this.closeMenu(false);

        }

    }


    /* ======================================================
       11. ANCHOR HANDLING
    ====================================================== */

    getAnchorId(href) {

        if (

            typeof href !== "string" ||

            !href.startsWith("#") ||

            href.length < 2

        ) {

            return null;

        }

        try {

            return decodeURIComponent(

                href.slice(1)

            );

        } catch {

            return href.slice(1);

        }

    }

    handleAnchorClick(event, link) {

        if (

            event.defaultPrevented ||

            event.button !== 0 ||

            event.metaKey ||

            event.ctrlKey ||

            event.shiftKey ||

            event.altKey

        ) {

            return;

        }

        const href =

            link.getAttribute("href");

        const id = this.getAnchorId(href);

        if (!id) {

            return;

        }

        const target = byId(id);

        if (!target) {

            return;

        }

        event.preventDefault();

        if (this.menuOpen) {

            this.closeMenu(false);

        }

        this.scrollToSection(id, {

            updateHistory: true,

            focus:

                link.classList.contains(

                    "skip-link"

                )

        });

    }


    /* ======================================================
       12. SMOOTH SECTION NAVIGATION
    ====================================================== */

    scrollToSection(

        sectionId,

        options = {}

    ) {

        const section = byId(sectionId);

        if (!section) {

            return false;

        }

        const behavior =

            options.immediate ||

            prefersReducedMotion() ||

            !WEBSITE_CONFIG.navigation.smoothScroll

                ? "instant"

                : "smooth";

        section.scrollIntoView({

            behavior,

            block: "start",

            inline: "nearest"

        });

        if (options.updateHistory !== false) {

            try {

                const hash =

                    `#${encodeURIComponent(sectionId)}`;

                if (window.location.hash !== hash) {

                    window.history.pushState(

                        null,

                        "",

                        hash

                    );

                }

            } catch {

                // Navigation remains functional
                // if history modification is unavailable.

            }

        }

        if (options.focus) {

            const hadTabIndex =

                section.hasAttribute("tabindex");

            if (!hadTabIndex) {

                section.setAttribute(

                    "tabindex",

                    "-1"

                );

            }

            section.focus({

                preventScroll: true

            });

            if (!hadTabIndex) {

                section.addEventListener(

                    "blur",

                    () => {

                        section.removeAttribute(

                            "tabindex"

                        );

                    },

                    {

                        once: true

                    }

                );

            }

        }

        if (this.sectionLinks.has(sectionId)) {

            this.setActiveSection(sectionId);

        }

        appEvents.emit(

            "navigation:section",

            sectionId

        );

        return true;

    }


    /* ======================================================
       13. HASH CHANGE HANDLING
    ====================================================== */

    handleHashChange() {

        if (appState.isExperienceOpen()) {

            return;

        }

        const hash = window.location.hash;

        if (!hash) {

            this.scrollToSection("home", {

                updateHistory: false,

                immediate: true

            });

            return;

        }

        const id = this.getAnchorId(hash);

        if (!id || !byId(id)) {

            return;

        }

        this.scrollToSection(id, {

            updateHistory: false,

            immediate: true

        });

    }


    /* ======================================================
       14. SECTION OBSERVER
    ====================================================== */

    createSectionObserver() {

        if (

            !("IntersectionObserver" in window) ||

            this.sections.length === 0

        ) {

            return;

        }

        this.sectionObserver?.disconnect();

        this.sectionObserver =

            new IntersectionObserver(

                entries => {

                    entries.forEach(entry => {

                        if (entry.isIntersecting) {

                            this.visibleSections.set(

                                entry.target.id,

                                entry.intersectionRatio

                            );

                        } else {

                            this.visibleSections.delete(

                                entry.target.id

                            );

                        }

                    });

                    if (!appState.isExperienceOpen()) {

                        this.updateActiveSection();

                    }

                },

                {

                    root: null,

                    rootMargin:

                        "-15% 0px -35% 0px",

                    threshold: [

                        0,

                        0.1,

                        0.25,

                        0.5,

                        0.75,

                        1

                    ]

                }

            );

        this.sections.forEach(section => {

            this.sectionObserver.observe(

                section

            );

        });

    }


    /* ======================================================
       15. ACTIVE NAVIGATION SECTION
    ====================================================== */

    updateActiveSection() {

        if (this.sections.length === 0) {

            return;

        }

        const scrollPosition =

            window.scrollY;

        if (scrollPosition < 100) {

            this.setActiveSection("home");

            return;

        }

        const documentHeight =

            document.documentElement.scrollHeight;

        const reachedBottom =

            scrollPosition +

            window.innerHeight >=

            documentHeight - 80;

        if (reachedBottom) {

            this.setActiveSection("music");

            return;

        }

        /*
           The active section is determined by the
           visitor's reading position, rather than
           simply the largest visible photograph.
        */

        const readingPosition =

            window.innerHeight * 0.34;

        let currentSection = "home";

        for (const section of this.sections) {

            const rectangle =

                section.getBoundingClientRect();

            if (rectangle.top <= readingPosition) {

                currentSection = section.id;

            }

        }

        this.setActiveSection(currentSection);

    }

    setActiveSection(sectionId) {

        if (this.activeSection === sectionId) {

            return;

        }

        this.activeSection = sectionId;

        this.sectionLinks.forEach(

            (links, id) => {

                links.forEach(link => {

                    const active =

                        id === sectionId;

                    link.classList.toggle(

                        "is-active",

                        active

                    );

                    if (active) {

                        link.setAttribute(

                            "aria-current",

                            "location"

                        );

                    } else {

                        link.removeAttribute(

                            "aria-current"

                        );

                    }

                });

            }

        );

        appState.setActiveSection(sectionId);

    }


    /* ======================================================
       16. VIRTUAL STORE ENTRY
    ====================================================== */

    handleExperienceRequest(button) {

        if (appState.isExperienceOpen()) {

            return;

        }

        if (this.menuOpen) {

            this.closeMenu(false);

        }

        this.enterButtons.forEach(element => {

            element.setAttribute(

                "aria-busy",

                "true"

            );

        });

        /*
           main.js will listen to this event and use
           a dynamic import to load the 3D application.

           The navigation module itself never imports
           Three.js or any other 3D resources.
        */

        appEvents.emit(

            "experience:requestOpen",

            {

                trigger: button,

                initialLocation: "entrance"

            }

        );

    }

    setExperienceButtonsBusy(busy) {

        this.enterButtons.forEach(button => {

            button.setAttribute(

                "aria-busy",

                String(Boolean(busy))

            );

        });

    }


    /* ======================================================
       17. RESIZE HANDLING
    ====================================================== */

    handleResize() {

        if (this.destroyed) {

            return;

        }

        this.syncMobileNavigation();

        if (!appState.isExperienceOpen()) {

            this.updateHeader();

            this.updateActiveSection();

        }

    }


    /* ======================================================
       18. PUBLIC NAVIGATION HELPERS
    ====================================================== */

    goHome(immediate = false) {

        return this.scrollToSection("home", {

            immediate

        });

    }

    goToConcept(immediate = false) {

        return this.scrollToSection("concept", {

            immediate

        });

    }

    goToInterior(immediate = false) {

        return this.scrollToSection("interior", {

            immediate

        });

    }

    goToMaterials(immediate = false) {

        return this.scrollToSection("materials", {

            immediate

        });

    }

    goToMusic(immediate = false) {

        return this.scrollToSection("music", {

            immediate

        });

    }


    /* ======================================================
       19. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.closeMenu(false);

        this.destroyed = true;

        this.events.destroy();

        this.sectionObserver?.disconnect();

        this.sectionObserver = null;

        this.scrollHandler?.cancel();

        this.resizeHandler?.cancel();

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        this.sectionLinks.clear();

        this.visibleSections.clear();

        this.sections.length = 0;

        this.links.length = 0;

        this.enterButtons.length = 0;

        this.initialized = false;

    }

}


/* ==========================================================
   20. SINGLETON NAVIGATION INSTANCE
========================================================== */

let navigationController = null;

export function initializeNavigation() {

    if (

        !navigationController ||

        navigationController.destroyed

    ) {

        navigationController =

            new NavigationController();

        navigationController.init();

    }

    return navigationController;

}

export function getNavigationController() {

    return navigationController;

}

export function destroyNavigation() {

    if (!navigationController) {

        return;

    }

    navigationController.destroy();

    navigationController = null;

}


/* ==========================================================
   END OF NAVIGATION CONTROLLER
========================================================== */

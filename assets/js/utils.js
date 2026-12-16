/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   APPLICATION UTILITIES
========================================================== */

import {

    APP_CONFIG,

    DEFAULT_SETTINGS,

    PERFORMANCE_CONFIG,

    validateSettings

} from "./config.js";


/* ==========================================================
   01. MATHEMATICAL UTILITIES
========================================================== */

export function clamp(value, minimum, maximum) {

    return Math.max(

        minimum,

        Math.min(maximum, value)

    );

}

export function lerp(start, end, amount) {

    return start + (end - start) * amount;

}

export function inverseLerp(start, end, value) {

    if (start === end) {

        return 0;

    }

    return (value - start) / (end - start);

}

export function remap(

    value,

    inputMinimum,

    inputMaximum,

    outputMinimum,

    outputMaximum

) {

    return lerp(

        outputMinimum,

        outputMaximum,

        inverseLerp(

            inputMinimum,

            inputMaximum,

            value

        )

    );

}

export function damp(

    current,

    target,

    smoothing,

    deltaTime

) {

    const amount =

        1 - Math.exp(

            -Math.max(0, smoothing) *

            Math.max(0, deltaTime)

        );

    return lerp(current, target, amount);

}

export function smoothstep(minimum, maximum, value) {

    const amount = clamp(

        inverseLerp(minimum, maximum, value),

        0,

        1

    );

    return amount * amount * (3 - 2 * amount);

}

export function smootherstep(value) {

    const amount = clamp(value, 0, 1);

    return amount * amount * amount *

        (amount * (amount * 6 - 15) + 10);

}

export function easeInOutCubic(value) {

    const amount = clamp(value, 0, 1);

    return amount < 0.5

        ? 4 * amount * amount * amount

        : 1 - Math.pow(-2 * amount + 2, 3) / 2;

}

export function easeOutCubic(value) {

    const amount = clamp(value, 0, 1);

    return 1 - Math.pow(1 - amount, 3);

}

export function easeInOutSine(value) {

    const amount = clamp(value, 0, 1);

    return -(Math.cos(Math.PI * amount) - 1) / 2;

}

export function degreesToRadians(degrees) {

    return degrees * Math.PI / 180;

}

export function radiansToDegrees(radians) {

    return radians * 180 / Math.PI;

}

export function normalizeAngle(angle) {

    return (

        (

            angle + Math.PI

        ) % (Math.PI * 2) +

        Math.PI * 2

    ) % (Math.PI * 2) - Math.PI;

}

export function shortestAngleDifference(start, end) {

    return normalizeAngle(end - start);

}

export function lerpAngle(start, end, amount) {

    return start +

        shortestAngleDifference(start, end) *

        amount;

}

export function distance2D(x1, z1, x2, z2) {

    return Math.hypot(

        x2 - x1,

        z2 - z1

    );

}

export function distance3D(a, b) {

    return Math.hypot(

        b.x - a.x,

        b.y - a.y,

        b.z - a.z

    );

}

export function roundTo(value, decimals = 2) {

    const multiplier = Math.pow(10, decimals);

    return Math.round(value * multiplier) /

        multiplier;

}


/* ==========================================================
   02. RANDOM NUMBER UTILITIES
========================================================== */

export function randomRange(minimum, maximum) {

    return minimum +

        Math.random() *

        (maximum - minimum);

}

export function randomInteger(minimum, maximum) {

    return Math.floor(

        randomRange(minimum, maximum + 1)

    );

}

export function randomItem(items) {

    if (!Array.isArray(items) || items.length === 0) {

        return undefined;

    }

    return items[

        Math.floor(Math.random() * items.length)

    ];

}

/*
   Seeded random number generation.

   This allows the store's decorative details,
   clothing colours and plant variations to remain
   identical between visits.
*/

export function createSeededRandom(seed = 12345) {

    let state = Number(seed) >>> 0;

    return function seededRandom() {

        state += 0x6D2B79F5;

        let value = state;

        value = Math.imul(

            value ^ value >>> 15,

            value | 1

        );

        value ^=

            value +

            Math.imul(

                value ^ value >>> 7,

                value | 61

            );

        return (

            (value ^ value >>> 14) >>> 0

        ) / 4294967296;

    };

}

export function shuffleArray(items, random = Math.random) {

    const result = [...items];

    for (

        let index = result.length - 1;

        index > 0;

        index--

    ) {

        const target = Math.floor(

            random() * (index + 1)

        );

        [

            result[index],

            result[target]

        ] = [

            result[target],

            result[index]

        ];

    }

    return result;

}


/* ==========================================================
   03. DOM UTILITIES
========================================================== */

export function select(selector, root = document) {

    return root.querySelector(selector);

}

export function selectAll(selector, root = document) {

    return Array.from(

        root.querySelectorAll(selector)

    );

}

export function byId(id) {

    return document.getElementById(id);

}

export function setText(element, value) {

    if (!element) {

        return;

    }

    element.textContent = String(value ?? "");

}

export function setHidden(element, hidden = true) {

    if (!element) {

        return;

    }

    element.hidden = Boolean(hidden);

}

export function toggleClass(element, className, enabled) {

    if (!element) {

        return;

    }

    element.classList.toggle(

        className,

        Boolean(enabled)

    );

}

export function setPressed(element, pressed) {

    if (!element) {

        return;

    }

    element.setAttribute(

        "aria-pressed",

        String(Boolean(pressed))

    );

}

export function setExpanded(element, expanded) {

    if (!element) {

        return;

    }

    element.setAttribute(

        "aria-expanded",

        String(Boolean(expanded))

    );

}

export function createElement(

    tagName,

    options = {}

) {

    const element = document.createElement(tagName);

    if (options.className) {

        element.className = options.className;

    }

    if (options.id) {

        element.id = options.id;

    }

    if (options.text !== undefined) {

        element.textContent = options.text;

    }

    if (options.attributes) {

        Object.entries(options.attributes).forEach(

            ([name, value]) => {

                if (value !== null && value !== undefined) {

                    element.setAttribute(

                        name,

                        String(value)

                    );

                }

            }

        );

    }

    if (options.children) {

        options.children.forEach(child => {

            if (child instanceof Node) {

                element.appendChild(child);

            }

        });

    }

    return element;

}


/* ==========================================================
   04. TIME AND DELAY UTILITIES
========================================================== */

export function wait(duration = 0) {

    return new Promise(resolve => {

        setTimeout(

            resolve,

            Math.max(0, duration)

        );

    });

}

export function nextFrame() {

    return new Promise(resolve => {

        requestAnimationFrame(resolve);

    });

}

export async function nextPaint() {

    await nextFrame();

    await nextFrame();

}

export function withTimeout(

    promise,

    duration = 10000,

    message = "Operation timed out."

) {

    return new Promise((resolve, reject) => {

        const timer = setTimeout(() => {

            reject(new Error(message));

        }, duration);

        Promise.resolve(promise)

            .then(result => {

                clearTimeout(timer);

                resolve(result);

            })

            .catch(error => {

                clearTimeout(timer);

                reject(error);

            });

    });

}

export function debounce(callback, duration = 150) {

    let timeout = null;

    function debounced(...args) {

        clearTimeout(timeout);

        timeout = setTimeout(() => {

            timeout = null;

            callback.apply(this, args);

        }, duration);

    }

    debounced.cancel = function () {

        clearTimeout(timeout);

        timeout = null;

    };

    return debounced;

}

export function throttle(callback, interval = 100) {

    let lastExecution = -Infinity;

    return function throttled(...args) {

        const now = performance.now();

        if (now - lastExecution < interval) {

            return;

        }

        lastExecution = now;

        return callback.apply(this, args);

    };

}

export function throttleFrame(callback) {

    let frameId = null;

    let latestArguments = [];

    function throttled(...args) {

        latestArguments = args;

        if (frameId !== null) {

            return;

        }

        frameId = requestAnimationFrame(() => {

            frameId = null;

            callback(...latestArguments);

        });

    }

    throttled.cancel = function () {

        if (frameId !== null) {

            cancelAnimationFrame(frameId);

            frameId = null;

        }

    };

    return throttled;

}


/* ==========================================================
   05. CANCELABLE ANIMATION
========================================================== */

export function animateValue({

    from = 0,

    to = 1,

    duration = 1000,

    easing = easeInOutCubic,

    onUpdate = () => {},

    onComplete = () => {}

} = {}) {

    let frameId = null;

    let cancelled = false;

    let finished = false;

    const startTime = performance.now();

    let resolvePromise;

    const promise = new Promise(resolve => {

        resolvePromise = resolve;

    });

    function finish(completed) {

        if (finished) {

            return;

        }

        finished = true;

        if (frameId !== null) {

            cancelAnimationFrame(frameId);

            frameId = null;

        }

        if (completed) {

            onComplete();

        }

        resolvePromise(completed);

    }

    function update(now) {

        if (cancelled || finished) {

            return;

        }

        const progress = duration <= 0

            ? 1

            : clamp(

                (now - startTime) / duration,

                0,

                1

            );

        const easedProgress = easing(progress);

        const value = lerp(

            from,

            to,

            easedProgress

        );

        onUpdate(

            value,

            progress

        );

        if (progress >= 1) {

            finish(true);

            return;

        }

        frameId = requestAnimationFrame(update);

    }

    if (duration <= 0) {

        onUpdate(to, 1);

        finish(true);

    } else {

        frameId = requestAnimationFrame(update);

    }

    return {

        promise,

        cancel() {

            cancelled = true;

            finish(false);

        },

        get finished() {

            return finished;

        }

    };

}


/* ==========================================================
   06. DEVICE DETECTION
========================================================== */

export function prefersReducedMotion() {

    return window.matchMedia(

        "(prefers-reduced-motion: reduce)"

    ).matches;

}

export function hasTouchInput() {

    return (

        navigator.maxTouchPoints > 0 ||

        window.matchMedia(

            "(pointer: coarse)"

        ).matches

    );

}

export function isCoarsePointer() {

    return window.matchMedia(

        "(pointer: coarse)"

    ).matches;

}

export function isMobileViewport() {

    return window.innerWidth <= 700;

}

export function isTabletViewport() {

    return (

        window.innerWidth > 700 &&

        window.innerWidth <= 1100

    );

}

export function isLandscape() {

    return window.innerWidth >

        window.innerHeight;

}

export function supportsHover() {

    return window.matchMedia(

        "(hover: hover)"

    ).matches;

}

export function getDeviceCapabilities() {

    return {

        width: window.innerWidth,

        height: window.innerHeight,

        pixelRatio: window.devicePixelRatio || 1,

        touch: hasTouchInput(),

        coarsePointer: isCoarsePointer(),

        mobile: isMobileViewport(),

        tablet: isTabletViewport(),

        landscape: isLandscape(),

        reducedMotion: prefersReducedMotion(),

        hardwareConcurrency:

            navigator.hardwareConcurrency || 4,

        deviceMemory:

            navigator.deviceMemory || null,

        saveData:

            navigator.connection?.saveData || false,

        connectionType:

            navigator.connection?.effectiveType ||

            "unknown"

    };

}


/* ==========================================================
   07. WEBGL CAPABILITY DETECTION
========================================================== */

let cachedWebGLCapabilities = null;

export function getWebGLCapabilities() {

    if (cachedWebGLCapabilities) {

        return {

            ...cachedWebGLCapabilities

        };

    }

    const canvas = document.createElement("canvas");

    let context = null;

    let webgl2 = false;

    try {

        context = canvas.getContext("webgl2", {

            alpha: false,

            antialias: false,

            depth: true,

            stencil: false,

            powerPreference: "default"

        });

        webgl2 = Boolean(context);

        if (!context) {

            context =

                canvas.getContext("webgl") ||

                canvas.getContext("experimental-webgl");

        }

        if (!context) {

            cachedWebGLCapabilities = {

                supported: false,

                webgl2: false,

                maxTextureSize: 0,

                maxVertexAttributes: 0,

                maxRenderbufferSize: 0

            };

        } else {

            cachedWebGLCapabilities = {

                supported: true,

                webgl2,

                maxTextureSize:

                    context.getParameter(

                        context.MAX_TEXTURE_SIZE

                    ),

                maxVertexAttributes:

                    context.getParameter(

                        context.MAX_VERTEX_ATTRIBS

                    ),

                maxRenderbufferSize:

                    context.getParameter(

                        context.MAX_RENDERBUFFER_SIZE

                    )

            };

        }

    } catch (error) {

        cachedWebGLCapabilities = {

            supported: false,

            webgl2: false,

            maxTextureSize: 0,

            maxVertexAttributes: 0,

            maxRenderbufferSize: 0,

            error: error.message

        };

    } finally {

        if (context) {

            const extension = context.getExtension(

                "WEBGL_lose_context"

            );

            if (extension) {

                extension.loseContext();

            }

        }

        canvas.width = 1;

        canvas.height = 1;

    }

    return {

        ...cachedWebGLCapabilities

    };

}

export function supportsWebGL() {

    return getWebGLCapabilities().supported;

}

export function supportsWebGL2() {

    return getWebGLCapabilities().webgl2;

}


/* ==========================================================
   08. AUTOMATIC GRAPHICS QUALITY
========================================================== */

export function detectRecommendedQuality() {

    const device = getDeviceCapabilities();

    const graphics = getWebGLCapabilities();

    if (!graphics.supported || !graphics.webgl2) {

        return "low";

    }

    if (device.saveData) {

        return "low";

    }

    if (

        device.connectionType === "slow-2g" ||

        device.connectionType === "2g"

    ) {

        return "low";

    }

    if (

        device.deviceMemory !== null &&

        device.deviceMemory <= 2

    ) {

        return "low";

    }

    if (

        device.hardwareConcurrency <= 2 ||

        graphics.maxTextureSize < 4096

    ) {

        return "low";

    }

    if (device.mobile || device.coarsePointer) {

        return device.hardwareConcurrency >= 8 &&

            (

                device.deviceMemory === null ||

                device.deviceMemory >= 6

            )

            ? "medium"

            : "low";

    }

    if (device.tablet) {

        return "medium";

    }

    return PERFORMANCE_CONFIG.autoQuality.initialQuality;

}

export function resolveGraphicsQuality(

    preference = "auto"

) {

    if (

        preference === "low" ||

        preference === "medium" ||

        preference === "high"

    ) {

        return preference;

    }

    return detectRecommendedQuality();

}

export function getSafePixelRatio(

    maximum = PERFORMANCE_CONFIG.maximumPixelRatio

) {

    return Math.min(

        window.devicePixelRatio || 1,

        maximum

    );

}

export function applyPerformanceClass(quality) {

    document.documentElement.dataset.performance =

        quality;

}


/* ==========================================================
   09. SAFE LOCAL STORAGE
========================================================== */

export function storageAvailable() {

    try {

        const testKey =

            `${APP_CONFIG.storageKey}-test`;

        window.localStorage.setItem(

            testKey,

            "1"

        );

        window.localStorage.removeItem(testKey);

        return true;

    } catch {

        return false;

    }

}

export function readStorage(

    key,

    fallback = null

) {

    try {

        const stored =

            window.localStorage.getItem(key);

        if (stored === null) {

            return fallback;

        }

        return JSON.parse(stored);

    } catch {

        return fallback;

    }

}

export function writeStorage(key, value) {

    try {

        window.localStorage.setItem(

            key,

            JSON.stringify(value)

        );

        return true;

    } catch {

        return false;

    }

}

export function removeStorage(key) {

    try {

        window.localStorage.removeItem(key);

        return true;

    } catch {

        return false;

    }

}

export function loadSettings() {

    const stored = readStorage(

        APP_CONFIG.storageKey,

        {}

    );

    const settings = validateSettings({

        ...DEFAULT_SETTINGS,

        reducedMotion: prefersReducedMotion(),

        ...(stored || {})

    });

    return settings;

}

export function saveSettings(settings) {

    const validated = validateSettings(settings);

    writeStorage(

        APP_CONFIG.storageKey,

        validated

    );

    return validated;

}

export function resetSettings() {

    removeStorage(APP_CONFIG.storageKey);

    return {

        ...DEFAULT_SETTINGS,

        reducedMotion: prefersReducedMotion()

    };

}


/* ==========================================================
   10. IMAGE LOADING
========================================================== */

export function loadImage(url, options = {}) {

    return new Promise((resolve, reject) => {

        const image = new Image();

        let timer = null;

        let settled = false;

        const timeout = options.timeout || 10000;

        function cleanup() {

            clearTimeout(timer);

            image.onload = null;

            image.onerror = null;

        }

        function finish(success, result) {

            if (settled) {

                return;

            }

            settled = true;

            cleanup();

            if (success) {

                resolve(result);

            } else {

                reject(result);

            }

        }

        if (options.crossOrigin) {

            image.crossOrigin = options.crossOrigin;

        }

        image.decoding = "async";

        if (options.fetchPriority) {

            image.fetchPriority =

                options.fetchPriority;

        }

        image.onload = () => {

            finish(true, image);

        };

        image.onerror = () => {

            finish(

                false,

                new Error(

                    `Image could not be loaded: ${url}`

                )

            );

        };

        timer = setTimeout(() => {

            finish(

                false,

                new Error(

                    `Image loading timed out: ${url}`

                )

            );

            image.removeAttribute("src");

        }, timeout);

        image.src = url;

    });

}

export async function preloadImages(

    urls,

    {

        onProgress = () => {},

        timeout = 10000

    } = {}

) {

    const uniqueUrls = [

        ...new Set(urls.filter(Boolean))

    ];

    let completed = 0;

    const results = await runLimited(

        uniqueUrls.map(url => async () => {

            try {

                const image = await loadImage(url, {

                    timeout

                });

                return {

                    url,

                    loaded: true,

                    image

                };

            } catch (error) {

                return {

                    url,

                    loaded: false,

                    error

                };

            } finally {

                completed++;

                onProgress({

                    completed,

                    total: uniqueUrls.length,

                    progress:

                        completed /

                        Math.max(1, uniqueUrls.length)

                });

            }

        }),

        PERFORMANCE_CONFIG.assets

            .maximumConcurrentDownloads

    );

    return results;

}


/* ==========================================================
   11. IMAGE FALLBACK HANDLING
========================================================== */

export function installImageFallbacks(root = document) {

    const images = selectAll("img", root);

    const cleanups = [];

    images.forEach(image => {

        function handleError() {

            image.classList.remove("is-loading");

            image.classList.add("is-unavailable");

            image.dataset.loaded = "false";

        }

        function handleLoad() {

            image.classList.remove(

                "is-unavailable",

                "is-loading"

            );

            image.dataset.loaded = "true";

        }

        image.addEventListener(

            "error",

            handleError

        );

        image.addEventListener(

            "load",

            handleLoad

        );

        if (image.complete) {

            if (image.naturalWidth > 0) {

                handleLoad();

            } else if (

                image.getAttribute("src") ||

                image.currentSrc

            ) {

                handleError();

            }

        }

        cleanups.push(() => {

            image.removeEventListener(

                "error",

                handleError

            );

            image.removeEventListener(

                "load",

                handleLoad

            );

        });

    });

    return () => {

        cleanups.forEach(cleanup => cleanup());

    };

}


/* ==========================================================
   12. CONCURRENT TASK MANAGEMENT
========================================================== */

export async function runLimited(

    tasks,

    maximumConcurrent = 4

) {

    if (!Array.isArray(tasks) || tasks.length === 0) {

        return [];

    }

    const concurrency = Math.max(

        1,

        Math.min(

            tasks.length,

            Math.floor(maximumConcurrent) || 1

        )

    );

    const results = new Array(tasks.length);

    let cursor = 0;

    async function worker() {

        while (cursor < tasks.length) {

            const index = cursor++;

            try {

                results[index] =

                    await tasks[index]();

            } catch (error) {

                results[index] = {

                    failed: true,

                    error

                };

            }

        }

    }

    await Promise.all(

        Array.from(

            { length: concurrency },

            () => worker()

        )

    );

    return results;

}


/* ==========================================================
   13. EVENT MANAGEMENT
========================================================== */

export class EventManager {

    constructor() {

        this.listeners = [];

    }

    add(

        target,

        eventName,

        callback,

        options

    ) {

        if (!target || !callback) {

            return () => {};

        }

        target.addEventListener(

            eventName,

            callback,

            options

        );

        const record = {

            target,

            eventName,

            callback,

            options

        };

        this.listeners.push(record);

        return () => {

            this.remove(record);

        };

    }

    remove(record) {

        const index =

            this.listeners.indexOf(record);

        if (index === -1) {

            return;

        }

        record.target.removeEventListener(

            record.eventName,

            record.callback,

            record.options

        );

        this.listeners.splice(index, 1);

    }

    clear() {

        this.listeners.forEach(record => {

            record.target.removeEventListener(

                record.eventName,

                record.callback,

                record.options

            );

        });

        this.listeners.length = 0;

    }

    destroy() {

        this.clear();

    }

}


/* ==========================================================
   14. APPLICATION EVENT BUS
========================================================== */

export class EventBus {

    constructor() {

        this.events = new Map();

    }

    on(eventName, callback) {

        if (typeof callback !== "function") {

            return () => {};

        }

        if (!this.events.has(eventName)) {

            this.events.set(

                eventName,

                new Set()

            );

        }

        this.events.get(eventName).add(callback);

        return () => {

            this.off(eventName, callback);

        };

    }

    once(eventName, callback) {

        const unsubscribe = this.on(

            eventName,

            (...args) => {

                unsubscribe();

                callback(...args);

            }

        );

        return unsubscribe;

    }

    off(eventName, callback) {

        const callbacks =

            this.events.get(eventName);

        if (!callbacks) {

            return;

        }

        callbacks.delete(callback);

        if (callbacks.size === 0) {

            this.events.delete(eventName);

        }

    }

    emit(eventName, ...args) {

        const callbacks =

            this.events.get(eventName);

        if (!callbacks) {

            return;

        }

        [...callbacks].forEach(callback => {

            try {

                callback(...args);

            } catch (error) {

                console.error(

                    `Event handler failed: ${eventName}`,

                    error

                );

            }

        });

    }

    clear() {

        this.events.clear();

    }

}

export const appEvents = new EventBus();


/* ==========================================================
   15. SCROLL LOCK
========================================================== */

let scrollLockDepth = 0;

let lockedScrollPosition = 0;

const previousBodyStyles = {};

export function lockScroll() {

    scrollLockDepth++;

    if (scrollLockDepth > 1) {

        return lockedScrollPosition;

    }

    lockedScrollPosition = window.scrollY;

    previousBodyStyles.position =

        document.body.style.position;

    previousBodyStyles.top =

        document.body.style.top;

    previousBodyStyles.left =

        document.body.style.left;

    previousBodyStyles.right =

        document.body.style.right;

    previousBodyStyles.width =

        document.body.style.width;

    const scrollbarWidth = Math.max(

        0,

        window.innerWidth -

        document.documentElement.clientWidth

    );

    previousBodyStyles.paddingRight =

        document.body.style.paddingRight;

    document.body.style.setProperty(

        "--body-lock-top",

        `-${lockedScrollPosition}px`

    );

    document.body.style.position = "fixed";

    document.body.style.top =

        `-${lockedScrollPosition}px`;

    document.body.style.left = "0";

    document.body.style.right = "0";

    document.body.style.width = "100%";

    if (scrollbarWidth > 0) {

        document.body.style.paddingRight =

            `${scrollbarWidth}px`;

    }

    document.body.classList.add("is-locked");

    return lockedScrollPosition;

}

export function unlockScroll(force = false) {

    if (force) {

        scrollLockDepth = 0;

    } else {

        scrollLockDepth = Math.max(

            0,

            scrollLockDepth - 1

        );

    }

    if (scrollLockDepth > 0) {

        return;

    }

    if (!document.body.classList.contains("is-locked")) {

        return;

    }

    Object.entries(previousBodyStyles).forEach(

        ([property, value]) => {

            document.body.style[property] =

                value || "";

        }

    );

    document.body.style.removeProperty(

        "--body-lock-top"

    );

    document.body.classList.remove("is-locked");

    window.scrollTo({

        top: lockedScrollPosition,

        left: 0,

        behavior: "instant"

    });

}

export function isScrollLocked() {

    return scrollLockDepth > 0;

}


/* ==========================================================
   16. ACCESSIBLE FOCUS MANAGEMENT
========================================================== */

export function getFocusableElements(root) {

    if (!root) {

        return [];

    }

    return selectAll(

        [

            "a[href]",

            "button:not([disabled])",

            "input:not([disabled])",

            "select:not([disabled])",

            "textarea:not([disabled])",

            "[tabindex]:not([tabindex='-1'])"

        ].join(","),

        root

    ).filter(element => {

        return (

            element.getClientRects().length > 0 &&

            !element.closest("[hidden]") &&

            !element.closest("[inert]") &&

            getComputedStyle(element).visibility !==

                "hidden"

        );

    });

}

export function createFocusTrap(root) {

    let active = false;

    let previousFocus = null;

    function handleKeyDown(event) {

        if (!active || event.key !== "Tab") {

            return;

        }

        const focusable =

            getFocusableElements(root);

        if (focusable.length === 0) {

            event.preventDefault();

            root.focus({

                preventScroll: true

            });

            return;

        }

        const first = focusable[0];

        const last = focusable[

            focusable.length - 1

        ];

        const current = document.activeElement;

        if (

            event.shiftKey &&

            (

                current === first ||

                !root.contains(current)

            )

        ) {

            event.preventDefault();

            last.focus();

        } else if (

            !event.shiftKey &&

            (

                current === last ||

                !root.contains(current)

            )

        ) {

            event.preventDefault();

            first.focus();

        }

    }

    return {

        activate() {

            if (active) {

                return;

            }

            active = true;

            previousFocus =

                document.activeElement;

            document.addEventListener(

                "keydown",

                handleKeyDown

            );

            const focusable =

                getFocusableElements(root);

            const target = focusable[0] || root;

            target.focus({

                preventScroll: true

            });

        },

        deactivate(restoreFocus = true) {

            if (!active) {

                return;

            }

            active = false;

            document.removeEventListener(

                "keydown",

                handleKeyDown

            );

            if (

                restoreFocus &&

                previousFocus &&

                previousFocus.isConnected

            ) {

                previousFocus.focus({

                    preventScroll: true

                });

            }

            previousFocus = null;

        }

    };

}


/* ==========================================================
   17. FULLSCREEN UTILITIES
========================================================== */

export function fullscreenAvailable(element) {

    return Boolean(

        element?.requestFullscreen ||

        element?.webkitRequestFullscreen

    );

}

export function getFullscreenElement() {

    return (

        document.fullscreenElement ||

        document.webkitFullscreenElement ||

        null

    );

}

export async function enterFullscreen(element) {

    if (!element) {

        return false;

    }

    try {

        if (element.requestFullscreen) {

            await element.requestFullscreen();

            return true;

        }

        if (element.webkitRequestFullscreen) {

            element.webkitRequestFullscreen();

            return true;

        }

    } catch {

        return false;

    }

    return false;

}

export async function exitFullscreen() {

    try {

        if (document.exitFullscreen) {

            await document.exitFullscreen();

            return true;

        }

        if (document.webkitExitFullscreen) {

            document.webkitExitFullscreen();

            return true;

        }

    } catch {

        return false;

    }

    return false;

}

export async function toggleFullscreen(element) {

    if (getFullscreenElement()) {

        return exitFullscreen();

    }

    return enterFullscreen(element);

}


/* ==========================================================
   18. POINTER LOCK UTILITIES
========================================================== */

export function supportsPointerLock(element) {

    return Boolean(

        element &&

        typeof element.requestPointerLock === "function"

    );

}

export function getPointerLockElement() {

    return document.pointerLockElement || null;

}

export async function requestPointerLock(element) {

    if (!supportsPointerLock(element)) {

        return false;

    }

    try {

        const result =

            element.requestPointerLock();

        if (

            result &&

            typeof result.then === "function"

        ) {

            await result;

            return true;

        }

        return await new Promise(resolve => {

            let timer;

            function finish(success) {

                clearTimeout(timer);

                document.removeEventListener(

                    "pointerlockchange",

                    handleChange

                );

                document.removeEventListener(

                    "pointerlockerror",

                    handleError

                );

                resolve(success);

            }

            function handleChange() {

                finish(

                    getPointerLockElement() === element

                );

            }

            function handleError() {

                finish(false);

            }

            if (getPointerLockElement() === element) {

                resolve(true);

                return;

            }

            document.addEventListener(

                "pointerlockchange",

                handleChange

            );

            document.addEventListener(

                "pointerlockerror",

                handleError

            );

            timer = setTimeout(() => {

                finish(

                    getPointerLockElement() === element

                );

            }, 1200);

        });

    } catch {

        return false;

    }

}

export function exitPointerLock() {

    if (

        getPointerLockElement() &&

        document.exitPointerLock

    ) {

        document.exitPointerLock();

    }

}


/* ==========================================================
   19. PERFORMANCE MONITORING
========================================================== */

export class PerformanceMonitor {

    constructor(options = {}) {

        this.sampleDuration =

            options.sampleDuration || 5000;

        this.minimumFPS =

            options.minimumFPS || 27;

        this.warmupDuration =

            options.warmupDuration || 4000;

        this.onLowPerformance =

            options.onLowPerformance || (() => {});

        this.onSample =

            options.onSample || (() => {});

        this.requiredLowSamples =

            options.requiredLowSamples || 2;

        this.reset();

    }

    reset() {

        this.startTime = performance.now();

        this.sampleStart = this.startTime;

        this.frameCount = 0;

        this.lowSamples = 0;

        this.fps = 0;

        this.active = true;

    }

    update(now = performance.now()) {

        if (!this.active) {

            return;

        }

        if (

            now - this.startTime <

            this.warmupDuration

        ) {

            this.sampleStart = now;

            this.frameCount = 0;

            return;

        }

        this.frameCount++;

        const elapsed =

            now - this.sampleStart;

        if (elapsed < this.sampleDuration) {

            return;

        }

        this.fps = Math.round(

            this.frameCount * 1000 / elapsed

        );

        this.onSample(this.fps);

        if (this.fps < this.minimumFPS) {

            this.lowSamples++;

        } else {

            this.lowSamples = 0;

        }

        if (this.lowSamples >= this.requiredLowSamples) {

            this.lowSamples = 0;

            this.onLowPerformance(this.fps);

        }

        this.sampleStart = now;

        this.frameCount = 0;

    }

    pause() {

        this.active = false;

    }

    resume() {

        this.reset();

    }

    destroy() {

        this.active = false;

    }

}


/* ==========================================================
   20. PROGRESS TRACKING
========================================================== */

export class ProgressTracker {

    constructor(onProgress = () => {}) {

        this.tasks = new Map();

        this.onProgress = onProgress;

        this.lastProgress = 0;

    }

    add(id, weight = 1) {

        this.tasks.set(id, {

            weight: Math.max(0, weight),

            progress: 0

        });

        return this;

    }

    update(id, progress = 0, message = "") {

        const task = this.tasks.get(id);

        if (!task) {

            return;

        }

        task.progress = clamp(progress, 0, 1);

        const totalWeight = [

            ...this.tasks.values()

        ].reduce(

            (total, item) =>

                total + item.weight,

            0

        );

        const completedWeight = [

            ...this.tasks.values()

        ].reduce(

            (total, item) =>

                total +

                item.weight *

                item.progress,

            0

        );

        const progressValue =

            totalWeight > 0

                ? completedWeight / totalWeight

                : 0;

        this.lastProgress = Math.max(

            this.lastProgress,

            progressValue

        );

        this.onProgress({

            progress: this.lastProgress,

            percentage: Math.round(

                this.lastProgress * 100

            ),

            message

        });

    }

    complete(id, message = "") {

        this.update(id, 1, message);

    }

    finish(message = "") {

        this.tasks.forEach(task => {

            task.progress = 1;

        });

        this.lastProgress = 1;

        this.onProgress({

            progress: 1,

            percentage: 100,

            message

        });

    }

}


/* ==========================================================
   21. THREE.JS RESOURCE CLEANUP

   These utilities do not import Three.js.

   The 3D engine remains lazy-loaded.
========================================================== */

export function disposeObject3D(root) {

    if (

        !root ||

        typeof root.traverse !== "function"

    ) {

        return;

    }

    const geometries = new Set();

    const materials = new Set();

    const textures = new Set();

    function collectMaterial(material) {

        if (!material || materials.has(material)) {

            return;

        }

        materials.add(material);

        Object.values(material).forEach(value => {

            if (value?.isTexture) {

                textures.add(value);

            }

        });

        if (material.uniforms) {

            Object.values(material.uniforms).forEach(

                uniform => {

                    if (uniform?.value?.isTexture) {

                        textures.add(

                            uniform.value

                        );

                    }

                }

            );

        }

    }

    root.traverse(object => {

        if (object.geometry) {

            geometries.add(object.geometry);

        }

        if (Array.isArray(object.material)) {

            object.material.forEach(

                collectMaterial

            );

        } else if (object.material) {

            collectMaterial(object.material);

        }

        if (object.shadow?.map) {

            object.shadow.map.dispose();

        }

    });

    textures.forEach(texture => {

        texture.dispose?.();

    });

    materials.forEach(material => {

        material.dispose?.();

    });

    geometries.forEach(geometry => {

        geometry.dispose?.();

    });

    root.clear?.();

}


/* ==========================================================
   22. TOAST NOTIFICATIONS
========================================================== */

export function showToast(

    message,

    {

        duration = 3800,

        maximumVisible = 3

    } = {}

) {

    const container = byId("toast-container");

    if (!container) {

        return null;

    }

    while (

        container.children.length >= maximumVisible &&

        container.firstElementChild

    ) {

        container.firstElementChild.remove();

    }

    const toast = createElement("div", {

        className: "toast",

        text: message

    });

    container.appendChild(toast);

    setTimeout(() => {

        if (!toast.isConnected) {

            return;

        }

        toast.classList.add("is-leaving");

        setTimeout(() => {

            toast.remove();

        }, 200);

    }, duration);

    return toast;

}


/* ==========================================================
   23. FORMATTING UTILITIES
========================================================== */

export function padNumber(value, length = 2) {

    return String(value).padStart(length, "0");

}

export function formatPercentage(value) {

    return `${Math.round(

        clamp(value, 0, 1) * 100

    )}%`;

}

export function formatDuration(seconds = 0) {

    const total = Math.max(

        0,

        Math.floor(seconds)

    );

    const minutes = Math.floor(total / 60);

    const remaining = total % 60;

    return `${minutes}:${padNumber(remaining)}`;

}


/* ==========================================================
   24. DEBUGGING
========================================================== */

export function debugLog(...args) {

    if (!APP_CONFIG.debug) {

        return;

    }

    console.log("[ARKET]", ...args);

}

export function debugWarning(...args) {

    if (!APP_CONFIG.debug) {

        return;

    }

    console.warn("[ARKET]", ...args);

}


/* ==========================================================
   END OF UTILITIES
========================================================== */

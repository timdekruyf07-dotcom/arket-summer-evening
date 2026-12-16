/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   THREE.JS RENDERER
========================================================== */

import * as THREE from "three";

import {

    RoomEnvironment

} from "three/addons/environments/RoomEnvironment.js";

import {

    CAMERA_CONFIG,

    LIGHTING_CONFIG,

    PERFORMANCE_CONFIG,

    getQualityConfig

} from "../config.js";

import appState from "../state.js";

import {

    EventManager,

    PerformanceMonitor,

    getSafePixelRatio,

    isCoarsePointer,

    getWebGLCapabilities,

    clamp,

    throttleFrame,

    appEvents

} from "../utils.js";


/* ==========================================================
   01. SHADOW MAP TYPES
========================================================== */

const SHADOW_TYPES = {

    basic:

        THREE.BasicShadowMap,

    pcf:

        THREE.PCFShadowMap,

    "pcf-soft":

        THREE.PCFSoftShadowMap

};


/* ==========================================================
   02. RENDERER CONTROLLER
========================================================== */

export class StoreRenderer {

    constructor(options = {}) {

        this.canvas = options.canvas || null;

        this.container = options.container || null;

        this.root = options.root || null;

        this.onFrame =

            options.onFrame || (() => {});

        this.onError =

            options.onError || (() => {});

        this.renderer = null;

        this.scene = null;

        this.camera = null;

        this.environmentTexture = null;

        this.environmentTarget = null;

        this.environmentGenerator = null;

        this.events = new EventManager();

        this.performanceMonitor = null;

        this.resizeObserver = null;

        this.resizeHandler = null;

        this.initialized = false;

        this.destroyed = false;

        this.running = false;

        this.contextLost = false;

        this.animationFrame = null;

        this.lastFrameTime = 0;

        this.lastRenderTime = 0;

        this.quality =

            options.quality || "medium";

        this.qualityConfig =

            getQualityConfig(this.quality);

        this.renderRequired = true;

        this.shadowUpdateRequired = true;

        this.size = {

            width: 1,

            height: 1

        };

        this.statistics = {

            frames: 0,

            fps: 0,

            drawCalls: 0,

            triangles: 0,

            geometries: 0,

            textures: 0

        };

        this.unsubscribers = [];

    }


    /* ======================================================
       03. INITIALIZATION
    ====================================================== */

    init() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        if (!this.canvas) {

            throw new Error(

                "The experience canvas is missing."

            );

        }

        const capabilities =

            getWebGLCapabilities();

        if (!capabilities.webgl2) {

            throw new Error(

                "WebGL 2 is required for the virtual store."

            );

        }

        try {

            this.createRenderer();

            this.createScene();

            this.createCamera();

            this.createEnvironment();

            this.registerEvents();

            this.createPerformanceMonitor();

            this.resize();

            this.initialized = true;

            appEvents.emit(

                "renderer:initialized",

                this

            );

        } catch (error) {

            this.disposeRendererResources();

            throw error;

        }

        return this;

    }


    /* ======================================================
       04. CREATE WEBGL RENDERER
    ====================================================== */

    createRenderer() {

        this.renderer = new THREE.WebGLRenderer({

            canvas:

                this.canvas,

            alpha:

                false,

            antialias:

                this.qualityConfig.antialias,

            depth:

                true,

            stencil:

                false,

            preserveDrawingBuffer:

                false,

            powerPreference:

                this.quality === "low"

                    ? "default"

                    : "high-performance"

        });

        this.renderer.outputColorSpace =

            THREE.SRGBColorSpace;

        this.renderer.toneMapping =

            THREE.ACESFilmicToneMapping;

        this.renderer.toneMappingExposure =

            LIGHTING_CONFIG.renderer.exposure;

        this.renderer.setClearColor(

            new THREE.Color("#ded5c2"),

            1

        );

        this.renderer.shadowMap.enabled =

            this.qualityConfig.shadows;

        this.renderer.shadowMap.type =

            SHADOW_TYPES[

                this.qualityConfig.shadowType

            ] ||

            THREE.PCFSoftShadowMap;

        /*
           The store architecture and almost all furniture
           are static. Shadows are only recalculated
           when the scene or quality changes.
        */

        this.renderer.shadowMap.autoUpdate =

            false;

        this.renderer.shadowMap.needsUpdate =

            true;

        this.renderer.sortObjects = true;

        this.renderer.info.autoReset = true;

        this.renderer.setPixelRatio(

            this.getPixelRatio()

        );

    }


    /* ======================================================
       05. CREATE SCENE
    ====================================================== */

    createScene() {

        this.scene = new THREE.Scene();

        this.scene.name =

            "ARKET Scandinavian Summer Evening";

        this.scene.background = new THREE.Color(

            "#ded5c2"

        );

    }


    /* ======================================================
       06. CREATE PERSPECTIVE CAMERA
    ====================================================== */

    createCamera() {

        const mobile =

            window.innerWidth <= 700 ||

            isCoarsePointer();

        const perspective =

            CAMERA_CONFIG.perspective;

        this.camera = new THREE.PerspectiveCamera(

            mobile

                ? perspective.mobileFov

                : perspective.fov,

            1,

            perspective.near,

            perspective.far

        );

        this.camera.name =

            "Visitor Camera";

        this.camera.rotation.order =

            "YXZ";

        this.camera.position.set(

            0,

            CAMERA_CONFIG.player.height,

            10.4

        );

        this.camera.rotation.set(

            -0.02,

            0,

            0

        );

        this.scene.add(

            this.camera

        );

    }


    /* ======================================================
       07. CREATE ENVIRONMENT LIGHTING

       A generated interior environment provides useful
       reflections for metal, glass and other materials.

       No large external HDR image is required.
    ====================================================== */

    createEnvironment() {

        if (

            !this.renderer ||

            !this.scene

        ) {

            return;

        }

        this.disposeEnvironment();

        this.scene.environment = null;

        if (this.quality === "low") {

            return;

        }

        let roomEnvironment = null;

        try {

            this.environmentGenerator =

                new THREE.PMREMGenerator(

                    this.renderer

                );

            roomEnvironment =

                new RoomEnvironment();

            this.environmentTarget =

                this.environmentGenerator.fromScene(

                    roomEnvironment,

                    0.045

                );

            this.environmentTexture =

                this.environmentTarget.texture;

            this.scene.environment =

                this.environmentTexture;

            this.scene.environmentIntensity =

                this.quality === "high"

                    ? 0.48

                    : 0.34;

        } catch (error) {

            console.warn(

                "Environment reflections are unavailable.",

                error

            );

            this.disposeEnvironment();

        } finally {

            roomEnvironment?.dispose?.();

            this.environmentGenerator?.dispose();

            this.environmentGenerator = null;

        }

    }


    /* ======================================================
       08. PIXEL RATIO
    ====================================================== */

    getPixelRatio() {

        return getSafePixelRatio(

            Math.min(

                PERFORMANCE_CONFIG.maximumPixelRatio,

                this.qualityConfig.pixelRatio

            )

        );

    }


    /* ======================================================
       09. REGISTER EVENTS
    ====================================================== */

    registerEvents() {

        this.resizeHandler = throttleFrame(() => {

            this.resize();

        });

        this.events.add(

            window,

            "resize",

            this.resizeHandler,

            {

                passive: true

            }

        );

        this.events.add(

            document,

            "fullscreenchange",

            this.resizeHandler

        );

        this.events.add(

            document,

            "webkitfullscreenchange",

            this.resizeHandler

        );

        this.events.add(

            this.canvas,

            "webglcontextlost",

            event => {

                this.handleContextLost(event);

            }

        );

        this.events.add(

            this.canvas,

            "webglcontextrestored",

            () => {

                this.handleContextRestored();

            }

        );

        if (

            this.container &&

            "ResizeObserver" in window

        ) {

            this.resizeObserver =

                new ResizeObserver(

                    this.resizeHandler

                );

            this.resizeObserver.observe(

                this.container

            );

        }

        this.unsubscribers.push(

            appEvents.on(

                "performance:quality",

                quality => {

                    if (quality !== this.quality) {

                        this.applyQuality(quality);

                    }

                }

            )

        );

    }


    /* ======================================================
       10. PERFORMANCE MONITOR
    ====================================================== */

    createPerformanceMonitor() {

        this.performanceMonitor =

            new PerformanceMonitor({

                sampleDuration:

                    PERFORMANCE_CONFIG.autoQuality

                        .sampleDuration,

                warmupDuration:

                    PERFORMANCE_CONFIG.autoQuality

                        .warmupDuration,

                minimumFPS:

                    PERFORMANCE_CONFIG.autoQuality

                        .minimumFPS,

                requiredLowSamples:

                    PERFORMANCE_CONFIG.autoQuality

                        .downgradeAfterSamples,

                onSample: fps => {

                    this.statistics.fps = fps;

                    appState.setFPS(fps);

                    appEvents.emit(

                        "renderer:performance",

                        {

                            ...this.statistics

                        }

                    );

                },

                onLowPerformance: fps => {

                    this.handleLowPerformance(fps);

                }

            });

    }


    /* ======================================================
       11. AUTOMATIC PERFORMANCE ADJUSTMENT
    ====================================================== */

    handleLowPerformance(fps) {

        if (

            !PERFORMANCE_CONFIG.autoQuality.enabled ||

            !appState.getPerformance().automatic ||

            this.quality === "low"

        ) {

            return;

        }

        const nextQuality =

            appState.downgradeQuality();

        if (!nextQuality) {

            return;

        }

        if (this.quality !== nextQuality) {

            this.applyQuality(nextQuality);

        }

        appEvents.emit(

            "renderer:qualityAdjusted",

            {

                quality: nextQuality,

                fps

            }

        );

    }


    /* ======================================================
       12. APPLY GRAPHICS QUALITY
    ====================================================== */

    applyQuality(quality) {

        if (

            this.destroyed ||

            !this.renderer ||

            !["low", "medium", "high"].includes(quality)

        ) {

            return false;

        }

        const previousQuality =

            this.quality;

        this.quality = quality;

        this.qualityConfig =

            getQualityConfig(quality);

        this.renderer.setPixelRatio(

            this.getPixelRatio()

        );

        this.renderer.shadowMap.enabled =

            this.qualityConfig.shadows;

        this.renderer.shadowMap.type =

            SHADOW_TYPES[

                this.qualityConfig.shadowType

            ] ||

            THREE.PCFShadowMap;

        this.renderer.shadowMap.autoUpdate =

            false;

        this.updateLightQuality();

        this.updateTextureQuality();

        if (

            previousQuality === "low" &&

            quality !== "low"

        ) {

            this.createEnvironment();

        } else if (quality === "low") {

            this.disposeEnvironment();

        } else if (this.scene.environment) {

            this.scene.environmentIntensity =

                quality === "high"

                    ? 0.48

                    : 0.34;

        }

        this.root?.classList.toggle(

            "is-low-quality",

            quality === "low"

        );

        this.resize();

        this.requestShadowUpdate();

        this.performanceMonitor?.reset();

        appEvents.emit(

            "renderer:qualityApplied",

            {

                quality,

                previousQuality,

                config: {

                    ...this.qualityConfig

                }

            }

        );

        return true;

    }


    /* ======================================================
       13. UPDATE LIGHT QUALITY
    ====================================================== */

    updateLightQuality() {

        if (!this.scene) {

            return;

        }

        this.scene.traverse(object => {

            if (

                !object.isLight ||

                !object.shadow

            ) {

                return;

            }

            const size =

                this.qualityConfig.shadowMapSize;

            if (

                object.shadow.mapSize.x !== size ||

                object.shadow.mapSize.y !== size

            ) {

                object.shadow.mapSize.set(

                    size,

                    size

                );

                if (object.shadow.map) {

                    object.shadow.map.dispose();

                    object.shadow.map = null;

                }

            }

            object.shadow.needsUpdate = true;

        });

    }


    /* ======================================================
       14. UPDATE TEXTURE ANISOTROPY
    ====================================================== */

    updateTextureQuality() {

        if (

            !this.renderer ||

            !this.scene

        ) {

            return;

        }

        const supportedAnisotropy =

            this.renderer.capabilities

                .getMaxAnisotropy();

        const anisotropy = Math.min(

            supportedAnisotropy,

            this.qualityConfig.anisotropy

        );

        const textures = new Set();

        this.scene.traverse(object => {

            if (!object.material) {

                return;

            }

            const materials =

                Array.isArray(object.material)

                    ? object.material

                    : [object.material];

            materials.forEach(material => {

                Object.values(material).forEach(value => {

                    if (value?.isTexture) {

                        textures.add(value);

                    }

                });

            });

        });

        textures.forEach(texture => {

            if (

                !texture.isVideoTexture &&

                texture.anisotropy !== anisotropy

            ) {

                texture.anisotropy = anisotropy;

                texture.needsUpdate = true;

            }

        });

    }


    /* ======================================================
       15. RESIZE RENDERER
    ====================================================== */

    resize() {

        if (

            this.destroyed ||

            !this.renderer ||

            !this.camera

        ) {

            return;

        }

        const rectangle =

            this.container

                ?.getBoundingClientRect();

        const width = Math.max(

            1,

            Math.floor(

                rectangle?.width ||

                window.innerWidth

            )

        );

        const height = Math.max(

            1,

            Math.floor(

                rectangle?.height ||

                window.innerHeight

            )

        );

        this.size.width = width;

        this.size.height = height;

        this.camera.aspect =

            width / height;

        this.camera.fov =

            width <= 700 ||

            isCoarsePointer()

                ? CAMERA_CONFIG.perspective.mobileFov

                : CAMERA_CONFIG.perspective.fov;

        this.camera.updateProjectionMatrix();

        this.renderer.setPixelRatio(

            this.getPixelRatio()

        );

        this.renderer.setSize(

            width,

            height,

            false

        );

        this.requestRender();

        appEvents.emit(

            "renderer:resized",

            {

                width,

                height

            }

        );

    }


    /* ======================================================
       16. START RENDER LOOP
    ====================================================== */

    start() {

        if (

            this.destroyed ||

            this.contextLost ||

            this.running ||

            !this.renderer ||

            !this.scene ||

            !this.camera

        ) {

            return false;

        }

        this.running = true;

        this.lastFrameTime = 0;

        this.lastRenderTime = 0;

        this.renderRequired = true;

        this.performanceMonitor?.resume();

        appState.setRendering(true);

        this.animationFrame =

            requestAnimationFrame(

                now => this.frame(now)

            );

        return true;

    }


    /* ======================================================
       17. RENDER LOOP
    ====================================================== */

    frame(now) {

        if (

            !this.running ||

            this.destroyed ||

            this.contextLost

        ) {

            return;

        }

        this.animationFrame = null;

        const frameInterval =

            1000 /

            Math.max(

                1,

                this.qualityConfig.targetFPS

            );

        const sinceLastFrame =

            this.lastFrameTime

                ? now - this.lastFrameTime

                : 0;

        if (

            this.lastFrameTime !== 0 &&

            sinceLastFrame < frameInterval * 0.9

        ) {

            this.scheduleNextFrame();

            return;

        }

        const deltaTime = clamp(

            sinceLastFrame / 1000,

            0,

            PERFORMANCE_CONFIG.maximumDeltaTime

        );

        this.lastFrameTime = now;

        if (document.hidden) {

            this.scheduleNextFrame();

            return;

        }

        try {

            this.onFrame({

                now,

                deltaTime,

                renderer: this.renderer,

                scene: this.scene,

                camera: this.camera

            });

            this.render();

            this.lastRenderTime = now;

            this.performanceMonitor?.update(now);

        } catch (error) {

            this.stop();

            this.onError(error);

            return;

        }

        this.scheduleNextFrame();

    }

    scheduleNextFrame() {

        if (!this.running || this.destroyed) {

            return;

        }

        this.animationFrame =

            requestAnimationFrame(

                now => this.frame(now)

            );

    }


    /* ======================================================
       18. RENDER SCENE
    ====================================================== */

    render() {

        if (

            this.destroyed ||

            this.contextLost ||

            !this.renderer ||

            !this.scene ||

            !this.camera

        ) {

            return;

        }

        if (this.shadowUpdateRequired) {

            this.renderer.shadowMap.needsUpdate =

                true;

            this.shadowUpdateRequired = false;

        }

        this.renderer.render(

            this.scene,

            this.camera

        );

        this.renderRequired = false;

        this.statistics.frames++;

        this.statistics.drawCalls =

            this.renderer.info.render.calls;

        this.statistics.triangles =

            this.renderer.info.render.triangles;

        this.statistics.geometries =

            this.renderer.info.memory.geometries;

        this.statistics.textures =

            this.renderer.info.memory.textures;

    }


    /* ======================================================
       19. MANUAL RENDER REQUESTS
    ====================================================== */

    requestRender() {

        this.renderRequired = true;

    }

    requestShadowUpdate() {

        this.shadowUpdateRequired = true;

        this.renderRequired = true;

    }

    renderOnce() {

        this.render();

    }


    /* ======================================================
       20. PAUSE OR STOP RENDERING
    ====================================================== */

    stop() {

        this.running = false;

        if (this.animationFrame !== null) {

            cancelAnimationFrame(

                this.animationFrame

            );

            this.animationFrame = null;

        }

        this.performanceMonitor?.pause();

        appState.setRendering(false);

    }

    pause() {

        this.stop();

    }

    resume() {

        this.start();

    }

    isRunning() {

        return this.running;

    }


    /* ======================================================
       21. CONTEXT LOSS HANDLING
    ====================================================== */

    handleContextLost(event) {

        event.preventDefault();

        this.contextLost = true;

        this.stop();

        appEvents.emit(

            "renderer:contextLost"

        );

        this.onError(

            new Error(

                "The graphics context was interrupted."

            )

        );

    }

    handleContextRestored() {

        if (this.destroyed) {

            return;

        }

        this.contextLost = false;

        this.createEnvironment();

        this.resize();

        this.requestShadowUpdate();

        appEvents.emit(

            "renderer:contextRestored"

        );

        /*
           Reopening through the experience controller
           will determine whether rendering should resume.
        */

    }


    /* ======================================================
       22. SCENE ACCESS
    ====================================================== */

    getScene() {

        return this.scene;

    }

    getCamera() {

        return this.camera;

    }

    getRenderer() {

        return this.renderer;

    }

    getQuality() {

        return this.quality;

    }

    getQualityConfig() {

        return {

            ...this.qualityConfig

        };

    }

    getStatistics() {

        return {

            ...this.statistics

        };

    }


    /* ======================================================
       23. ADD SCENE OBJECTS
    ====================================================== */

    add(object) {

        if (

            !this.scene ||

            !object?.isObject3D

        ) {

            return false;

        }

        this.scene.add(object);

        this.requestShadowUpdate();

        return true;

    }

    remove(object) {

        if (

            !object ||

            !this.scene

        ) {

            return false;

        }

        object.removeFromParent();

        this.requestShadowUpdate();

        return true;

    }


    /* ======================================================
       24. UPDATE FRAME CALLBACK
    ====================================================== */

    setFrameCallback(callback) {

        this.onFrame =

            typeof callback === "function"

                ? callback

                : (() => {});

    }


    /* ======================================================
       25. ENVIRONMENT CLEANUP
    ====================================================== */

    disposeEnvironment() {

        if (this.scene) {

            this.scene.environment = null;

        }

        if (this.environmentTarget) {

            this.environmentTarget.dispose();

        }

        this.environmentTarget = null;

        this.environmentTexture = null;

        this.environmentGenerator?.dispose();

        this.environmentGenerator = null;

    }


    /* ======================================================
       26. RENDERER RESOURCE CLEANUP
    ====================================================== */

    disposeRendererResources() {

        this.disposeEnvironment();

        if (this.renderer) {

            this.renderer.renderLists?.dispose();

            this.renderer.dispose();

            this.renderer = null;

        }

    }


    /* ======================================================
       27. DESTROY RENDERER
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.stop();

        this.destroyed = true;

        this.events.destroy();

        this.resizeObserver?.disconnect();

        this.resizeObserver = null;

        this.resizeHandler?.cancel();

        this.performanceMonitor?.destroy();

        this.performanceMonitor = null;

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        /*
           Scene geometries, materials and textures
           are disposed by the experience controller
           before the renderer itself is destroyed.
        */

        this.disposeRendererResources();

        this.scene = null;

        this.camera = null;

        this.initialized = false;

    }

}


/* ==========================================================
   28. RENDERER FACTORY
========================================================== */

export function createStoreRenderer(options = {}) {

    const renderer = new StoreRenderer(options);

    return renderer.init();

}


/* ==========================================================
   END OF THREE.JS RENDERER
========================================================== */

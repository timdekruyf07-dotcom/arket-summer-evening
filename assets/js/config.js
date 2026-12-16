/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   CENTRAL APPLICATION CONFIGURATION
========================================================== */


/* ==========================================================
   01. APPLICATION INFORMATION
========================================================== */

export const APP_CONFIG = Object.freeze({

    name: "ARKET — A Scandinavian Summer Evening",

    version: "1.0.0",

    language: "en",

    location: "Amsterdam, The Netherlands",

    season: "Spring / Summer",

    storageKey: "arket-summer-evening-v1",

    debug: false

});


/* ==========================================================
   02. ASSET PATHS
========================================================== */

const assetRoot = new URL(
    "../",
    import.meta.url
);

export function assetPath(path) {

    return new URL(path, assetRoot).href;

}

export const ASSETS = {

    images: {

        hero: assetPath("images/hero-store.webp"),

        heroMobile: assetPath("images/hero-mobile.webp"),

        conceptLight: assetPath("images/concept-light.webp"),

        interiorOverview:
            assetPath("images/interior-overview.webp"),

        interiorOrchestra:
            assetPath("images/interior-orchestra.webp"),

        interiorCollection:
            assetPath("images/interior-collection.webp"),

        interiorSeating:
            assetPath("images/interior-seating.webp"),

        interiorAccessories:
            assetPath("images/interior-accessories.webp"),

        experiencePreview:
            assetPath("images/experience-preview.webp"),

        materialWood:
            assetPath("images/material-wood.webp"),

        materialStone:
            assetPath("images/material-stone.webp"),

        materialLinen:
            assetPath("images/material-linen.webp"),

        materialGlass:
            assetPath("images/material-glass.webp"),

        materialMetal:
            assetPath("images/material-metal.webp"),

        materialVelvet:
            assetPath("images/material-velvet.webp"),

        collectionDetail:
            assetPath("images/collection-detail.webp"),

        orchestra:
            assetPath("images/orchestra.webp"),

        amsterdamCanal:
            assetPath("images/amsterdam-canal.webp"),

        amsterdamConcert:
            assetPath("images/amsterdam-concert.webp"),

        amsterdamEvening:
            assetPath("images/amsterdam-evening.webp"),

        closingEvening:
            assetPath("images/closing-evening.webp"),

        favicon:
            assetPath("images/favicon.png")

    },

    audio: {

        ambience:
            assetPath("audio/classical-evening.mp3")

    },

    video: {

        orchestra:
            assetPath("video/orchestra-performance.mp4")

    },

    textures: {

        wood: {

            color:
                assetPath("textures/oak-color.webp"),

            normal:
                assetPath("textures/oak-normal.webp"),

            roughness:
                assetPath("textures/oak-roughness.webp")

        },

        walnut: {

            color:
                assetPath("textures/walnut-color.webp"),

            normal:
                assetPath("textures/walnut-normal.webp")

        },

        stone: {

            color:
                assetPath("textures/travertine-color.webp"),

            normal:
                assetPath("textures/travertine-normal.webp"),

            roughness:
                assetPath("textures/travertine-roughness.webp")

        },

        linen: {

            color:
                assetPath("textures/linen-color.webp"),

            normal:
                assetPath("textures/linen-normal.webp")

        },

        velvet: {

            color:
                assetPath("textures/velvet-color.webp"),

            normal:
                assetPath("textures/velvet-normal.webp")

        },

        plaster: {

            color:
                assetPath("textures/plaster-color.webp"),

            normal:
                assetPath("textures/plaster-normal.webp")

        },

        tiles: {

            color:
                assetPath("textures/rose-tiles-color.webp"),

            normal:
                assetPath("textures/rose-tiles-normal.webp")

        }

    },

    models: {

        loungeBench:
            assetPath("models/lounge-bench.glb"),

        plantLarge:
            assetPath("models/plant-large.glb"),

        plantSmall:
            assetPath("models/plant-small.glb"),

        clothingRack:
            assetPath("models/clothing-rack.glb"),

        shirt:
            assetPath("models/shirt.glb"),

        trousers:
            assetPath("models/trousers.glb"),

        dress:
            assetPath("models/dress.glb"),

        jacket:
            assetPath("models/jacket.glb"),

        handbag:
            assetPath("models/handbag.glb"),

        shoes:
            assetPath("models/shoes.glb"),

        mannequin:
            assetPath("models/mannequin.glb")

    }

};


/* ==========================================================
   03. WEBSITE SETTINGS
========================================================== */

export const WEBSITE_CONFIG = {

    loader: {

        minimumDuration: 550,

        maximumDuration: 2200,

        fadeDuration: 700

    },

    header: {

        scrollThreshold: 40,

        mobileBreakpoint: 900

    },

    animations: {

        revealThreshold: 0.12,

        revealRootMargin: "0px 0px -30px 0px",

        revealStagger: 90,

        maximumStagger: 360,

        galleryDuration: 800

    },

    gallery: {

        initialIndex: 0,

        wrapAround: true,

        autoplay: false,

        autoplayInterval: 7500,

        swipeThreshold: 45

    },

    toast: {

        duration: 3800,

        maximumVisible: 3

    },

    navigation: {

        smoothScroll: true

    }

};


/* ==========================================================
   04. DEFAULT USER SETTINGS
========================================================== */

export const DEFAULT_SETTINGS = Object.freeze({

    graphicsQuality: "auto",

    soundEnabled: false,

    volume: 0.35,

    cameraSensitivity: 5,

    reducedMotion: false

});


/* ==========================================================
   05. GRAPHICS QUALITY
========================================================== */

export const GRAPHICS_QUALITY = {

    low: {

        label: "Performance",

        pixelRatio: 1,

        antialias: false,

        shadows: true,

        shadowType: "basic",

        shadowMapSize: 512,

        contactShadows: false,

        reflections: false,

        postProcessing: false,

        textureResolution: 512,

        anisotropy: 2,

        geometryDetail: 0.55,

        maxDynamicLights: 2,

        visibleDistance: 24,

        targetFPS: 30,

        updateMapEvery: 250,

        clothDetail: 5,

        plantDetail: 5

    },

    medium: {

        label: "Balanced",

        pixelRatio: 1.35,

        antialias: true,

        shadows: true,

        shadowType: "pcf",

        shadowMapSize: 1024,

        contactShadows: true,

        reflections: false,

        postProcessing: false,

        textureResolution: 1024,

        anisotropy: 4,

        geometryDetail: 0.8,

        maxDynamicLights: 4,

        visibleDistance: 36,

        targetFPS: 60,

        updateMapEvery: 150,

        clothDetail: 9,

        plantDetail: 8

    },

    high: {

        label: "High",

        pixelRatio: 1.75,

        antialias: true,

        shadows: true,

        shadowType: "pcf-soft",

        shadowMapSize: 2048,

        contactShadows: true,

        reflections: true,

        postProcessing: false,

        textureResolution: 2048,

        anisotropy: 8,

        geometryDetail: 1,

        maxDynamicLights: 6,

        visibleDistance: 50,

        targetFPS: 60,

        updateMapEvery: 100,

        clothDetail: 14,

        plantDetail: 12

    }

};


/* ==========================================================
   06. PERFORMANCE SETTINGS
========================================================== */

export const PERFORMANCE_CONFIG = {

    lazyLoadExperience: true,

    pauseWhenHidden: true,

    pauseWhenClosed: true,

    disposeOnClose: false,

    maximumDeltaTime: 0.05,

    maximumPixelRatio: 1.75,

    autoQuality: {

        enabled: true,

        initialQuality: "medium",

        minimumFPS: 27,

        preferredFPS: 52,

        sampleDuration: 5000,

        warmupDuration: 4000,

        downgradeAfterSamples: 2,

        upgradeAutomatically: false

    },

    assets: {

        loadOptionalModels: true,

        useProceduralFallbacks: true,

        textureTimeout: 8000,

        modelTimeout: 12000,

        videoTimeout: 10000,

        maximumConcurrentDownloads: 4

    },

    rendering: {

        useInstancing: true,

        useGeometryCache: true,

        useMaterialCache: true,

        frustumCulling: true,

        staticShadowOptimization: true

    }

};


/* ==========================================================
   07. ARCHITECTURAL STORE DIMENSIONS

   Coordinate system:
   X = width
   Y = height
   Z = length

   All dimensions are expressed in metres.
   The entrance is located at positive Z.
========================================================== */

export const STORE_CONFIG = {

    dimensions: {

        width: 18,

        depth: 24,

        height: 5.2,

        wallThickness: 0.24,

        floorThickness: 0.18

    },

    floor: {

        elevation: 0,

        material: "travertine",

        tileWidth: 1.2,

        tileDepth: 1.2,

        groutWidth: 0.012

    },

    ceiling: {

        height: 5.2,

        material: "plaster",

        beamWidth: 0.18,

        beamHeight: 0.28,

        beamSpacing: 4

    },

    entrance: {

        width: 5.8,

        height: 3.8,

        position: {

            x: 0,

            y: 0,

            z: 12

        }

    },

    movementBounds: {

        minX: -8.55,

        maxX: 8.55,

        minZ: -11.55,

        maxZ: 11.55

    },

    windows: [

        {

            id: "front-left",

            wall: "front",

            position: -5.7,

            width: 4.1,

            height: 3.5,

            sillHeight: 0.35

        },

        {

            id: "front-right",

            wall: "front",

            position: 5.7,

            width: 4.1,

            height: 3.5,

            sillHeight: 0.35

        },

        {

            id: "east-main",

            wall: "right",

            position: 5.2,

            width: 5.4,

            height: 3.7,

            sillHeight: 0.4

        },

        {

            id: "east-rear",

            wall: "right",

            position: -3.4,

            width: 4.4,

            height: 3.7,

            sillHeight: 0.4

        }

    ]

};


/* ==========================================================
   08. STORE COLOUR PALETTE
========================================================== */

export const STORE_COLORS = {

    walls: "#ded5c2",

    ceiling: "#e7dfce",

    floor: "#b6a48b",

    plaster: "#dfd6c4",

    oak: "#8c6846",

    lightOak: "#b18f67",

    walnut: "#5a402e",

    travertine: "#d1c2a8",

    linen: "#eee5d3",

    curtain: "#c8b49f",

    roseTile: "#bd9089",

    roseTileDark: "#9e7771",

    velvet: "#626e43",

    velvetLight: "#798355",

    brushedMetal: "#8e8f87",

    darkMetal: "#57594f",

    amberGlass: "#c4ab70",

    clearGlass: "#e5e3d4",

    planter: "#8c6846",

    soil: "#483c2a",

    plantDark: "#405437",

    plantMedium: "#61724b",

    plantLight: "#77835d",

    leather: "#74543c",

    mannequin: "#dad2c0",

    projectorHousing: "#42433b",

    black: "#282b24"

};


/* ==========================================================
   09. PHYSICAL MATERIAL PROPERTIES
========================================================== */

export const MATERIAL_CONFIG = {

    plaster: {

        color: STORE_COLORS.plaster,

        roughness: 0.94,

        metalness: 0,

        normalScale: 0.12,

        repeat: [4, 3]

    },

    oak: {

        color: STORE_COLORS.oak,

        roughness: 0.65,

        metalness: 0,

        normalScale: 0.28,

        repeat: [2, 2]

    },

    walnut: {

        color: STORE_COLORS.walnut,

        roughness: 0.56,

        metalness: 0,

        normalScale: 0.22,

        repeat: [2, 2]

    },

    travertine: {

        color: STORE_COLORS.travertine,

        roughness: 0.82,

        metalness: 0,

        normalScale: 0.18,

        repeat: [8, 10]

    },

    linen: {

        color: STORE_COLORS.linen,

        roughness: 0.96,

        metalness: 0,

        normalScale: 0.15,

        repeat: [3, 5],

        doubleSided: true

    },

    velvet: {

        color: STORE_COLORS.velvet,

        roughness: 0.92,

        metalness: 0,

        sheen: 0.75,

        sheenRoughness: 0.65,

        normalScale: 0.12,

        repeat: [2, 2]

    },

    roseTile: {

        color: STORE_COLORS.roseTile,

        roughness: 0.34,

        metalness: 0,

        normalScale: 0.18,

        repeat: [4, 4]

    },

    brushedMetal: {

        color: STORE_COLORS.brushedMetal,

        roughness: 0.38,

        metalness: 0.82

    },

    darkMetal: {

        color: STORE_COLORS.darkMetal,

        roughness: 0.52,

        metalness: 0.65

    },

    glass: {

        color: STORE_COLORS.clearGlass,

        roughness: 0.1,

        metalness: 0,

        transmission: 0.88,

        thickness: 0.07,

        opacity: 0.22,

        transparent: true

    },

    amberGlass: {

        color: STORE_COLORS.amberGlass,

        roughness: 0.16,

        metalness: 0,

        transmission: 0.65,

        thickness: 0.12,

        opacity: 0.65,

        transparent: true

    },

    leather: {

        color: STORE_COLORS.leather,

        roughness: 0.72,

        metalness: 0

    },

    mannequin: {

        color: STORE_COLORS.mannequin,

        roughness: 0.78,

        metalness: 0

    }

};


/* ==========================================================
   10. SEASONAL GARMENT COLOURS
========================================================== */

export const GARMENT_COLORS = [

    "#eee9dc",

    "#d8cbb2",

    "#c6b7a0",

    "#b8a48b",

    "#b48d85",

    "#c1a6a1",

    "#777b61",

    "#939681",

    "#79614b",

    "#a6886c",

    "#34372d",

    "#555b61",

    "#b6b7b0"

];

export const GARMENT_TYPES = [

    "shirt",

    "tshirt",

    "jacket",

    "dress",

    "trousers"

];


/* ==========================================================
   11. LIGHTING

   The lighting setup represents a warm, calm,
   late spring or summer evening.
========================================================== */

export const LIGHTING_CONFIG = {

    renderer: {

        exposure: 1.1,

        toneMapping: "aces",

        outputColorSpace: "srgb",

        physicallyCorrect: true

    },

    ambient: {

        color: "#f4e3c9",

        intensity: 1.05

    },

    hemisphere: {

        skyColor: "#e9e9df",

        groundColor: "#9d8060",

        intensity: 1.25

    },

    sun: {

        enabled: true,

        color: "#ffd1a0",

        intensity: 2.8,

        position: {

            x: 13,

            y: 8,

            z: 11

        },

        target: {

            x: -3,

            y: 0,

            z: -4

        },

        castShadow: true,

        shadowCamera: {

            left: -20,

            right: 20,

            top: 20,

            bottom: -20,

            near: 0.5,

            far: 60

        },

        shadowBias: -0.00015,

        shadowNormalBias: 0.035,

        shadowRadius: 3

    },

    ceiling: {

        color: "#fff0d6",

        intensity: 13,

        distance: 9,

        decay: 2,

        height: 4.85,

        positions: [

            [-5, 6],

            [5, 6],

            [-5, -2],

            [5, -2],

            [0, -8]

        ]

    },

    projection: {

        color: "#ebd4b0",

        intensity: 6,

        distance: 12,

        decay: 2,

        position: {

            x: 0,

            y: 3.8,

            z: -5

        }

    },

    accent: {

        color: "#ffd8ae",

        intensity: 9,

        distance: 5,

        decay: 2

    }

};


/* ==========================================================
   12. CAMERA SETTINGS
========================================================== */

export const CAMERA_CONFIG = {

    perspective: {

        fov: 66,

        mobileFov: 72,

        near: 0.075,

        far: 70

    },

    player: {

        height: 1.68,

        radius: 0.3,

        movementSpeed: 2.1,

        maximumSpeed: 2.8,

        acceleration: 10,

        deceleration: 13,

        sprintEnabled: false,

        crouchEnabled: false,

        collisionEnabled: true

    },

    mouse: {

        sensitivity: 0.002,

        minimumSensitivity: 0.0008,

        maximumSensitivity: 0.0045,

        smoothing: 12,

        minimumPitch: -1.05,

        maximumPitch: 1.05

    },

    touch: {

        sensitivity: 0.004,

        joystickDeadZone: 0.13,

        joystickRadius: 44,

        movementSpeedMultiplier: 0.85

    },

    motion: {

        headBob: false,

        idleMotion: false,

        cameraRoll: false,

        smoothing: 10

    },

    transition: {

        duration: 1300,

        reducedMotionDuration: 1,

        maximumRotation: Math.PI

    }

};


/* ==========================================================
   13. CAMERA LOCATIONS

   Yaw = 0 faces the negative Z direction.
   Positive yaw rotates towards negative X.
========================================================== */

export const STORE_LOCATIONS = {

    entrance: {

        id: "entrance",

        name: "Entrance",

        position: {

            x: 0,

            y: 1.68,

            z: 10.4

        },

        rotation: {

            yaw: 0,

            pitch: -0.02

        },

        description:
            "A first impression of the Scandinavian summer atmosphere."

    },

    collection: {

        id: "collection",

        name: "Collection",

        position: {

            x: -3.7,

            y: 1.68,

            z: 2.4

        },

        rotation: {

            yaw: 1.52,

            pitch: -0.04

        },

        description:
            "Explore the seasonal collection and rounded clothing displays."

    },

    orchestra: {

        id: "orchestra",

        name: "Orchestra",

        position: {

            x: 0,

            y: 1.68,

            z: -3.5

        },

        rotation: {

            yaw: 0,

            pitch: 0.1

        },

        description:
            "Experience the classical orchestra projected onto linen."

    },

    lounge: {

        id: "lounge",

        name: "Lounge",

        position: {

            x: 3.1,

            y: 1.68,

            z: -5.8

        },

        rotation: {

            yaw: -1.45,

            pitch: -0.12

        },

        description:
            "Discover a quiet place to sit, listen and relax."

    },

    accessories: {

        id: "accessories",

        name: "Accessories",

        position: {

            x: 3.8,

            y: 1.68,

            z: 3.7

        },

        rotation: {

            yaw: -1.55,

            pitch: -0.08

        },

        description:
            "Discover accessories arranged on minimalist metal displays."

    }

};


/* ==========================================================
   14. STORE ZONES
========================================================== */

export const STORE_ZONES = {

    entrance: {

        center: [0, 9.2],

        width: 8,

        depth: 4.6

    },

    collection: {

        center: [-5.1, 0.8],

        width: 6.4,

        depth: 12.2

    },

    orchestra: {

        center: [0, -8],

        width: 8.5,

        depth: 7

    },

    lounge: {

        center: [5.4, -6.5],

        width: 5.8,

        depth: 7.3

    },

    accessories: {

        center: [5.7, 3.8],

        width: 5.7,

        depth: 8.2

    }

};


/* ==========================================================
   15. CLOTHING DISPLAY STRUCTURES
========================================================== */

export const CLOTHING_DISPLAYS = [

    {

        id: "collection-main",

        type: "oval",

        position: [-5.6, 0, 3.3],

        rotation: 0,

        width: 3.2,

        depth: 1.3,

        height: 1.68,

        garmentCount: 14,

        color: STORE_COLORS.brushedMetal

    },

    {

        id: "collection-secondary",

        type: "oval",

        position: [-5.6, 0, -1.3],

        rotation: Math.PI / 2,

        width: 2.7,

        depth: 1.2,

        height: 1.68,

        garmentCount: 12,

        color: STORE_COLORS.brushedMetal

    },

    {

        id: "collection-wall",

        type: "straight",

        position: [-8.15, 0, 0.3],

        rotation: Math.PI / 2,

        width: 6,

        depth: 0.6,

        height: 1.8,

        garmentCount: 20,

        color: STORE_COLORS.darkMetal

    },

    {

        id: "collection-feature",

        type: "circular",

        position: [2.4, 0, 5.8],

        rotation: 0,

        width: 2.2,

        depth: 2.2,

        height: 1.72,

        garmentCount: 12,

        color: STORE_COLORS.brushedMetal

    },

    {

        id: "collection-rear",

        type: "straight",

        position: [-6.6, 0, -6.1],

        rotation: 0,

        width: 3,

        depth: 0.65,

        height: 1.72,

        garmentCount: 12,

        color: STORE_COLORS.darkMetal

    }

];


/* ==========================================================
   16. ACCESSORY DISPLAYS
========================================================== */

export const ACCESSORY_DISPLAYS = [

    {

        id: "accessory-table-main",

        type: "rounded-table",

        position: [6.1, 0, 3.5],

        width: 2.4,

        depth: 1.1,

        height: 0.83,

        material: "brushedMetal",

        items: [

            "handbag",

            "handbag",

            "folded-clothing",

            "sunglasses"

        ]

    },

    {

        id: "accessory-wall-display",

        type: "wall-shelves",

        position: [8.3, 0, -0.1],

        rotation: -Math.PI / 2,

        width: 3.2,

        height: 2.65,

        shelfCount: 3,

        material: "brushedMetal",

        items: [

            "handbag",

            "shoes",

            "ceramics",

            "folded-clothing"

        ]

    },

    {

        id: "accessory-plinth",

        type: "stone-plinth",

        position: [6.6, 0, 7.5],

        width: 1.2,

        depth: 1.2,

        height: 0.55,

        material: "travertine",

        items: [

            "handbag",

            "amber-vase"

        ]

    }

];


/* ==========================================================
   17. LOUNGE FURNITURE
========================================================== */

export const LOUNGE_CONFIG = {

    bench: {

        position: [6.2, 0, -6.4],

        rotation: -Math.PI / 2,

        width: 3.7,

        depth: 1.45,

        height: 0.95,

        seatHeight: 0.43,

        backHeight: 0.95,

        cushionCount: 4,

        upholstery: "velvet",

        frame: "walnut"

    },

    table: {

        position: [4.1, 0, -7.4],

        width: 0.95,

        depth: 0.8,

        height: 0.35,

        material: "oak"

    },

    rug: {

        position: [5.6, 0.015, -6.6],

        width: 4.6,

        depth: 3.8,

        color: "#c6bca9"

    }

};


/* ==========================================================
   18. ORCHESTRA PROJECTION
========================================================== */

export const PROJECTION_CONFIG = {

    position: {

        x: 0,

        y: 2.48,

        z: -10.6

    },

    width: 8.2,

    height: 3.6,

    screenDepth: 0.07,

    linenPanels: {

        count: 7,

        width: 1.17,

        height: 3.95,

        folds: 12,

        foldDepth: 0.035,

        color: STORE_COLORS.linen

    },

    projector: {

        position: [0, 4.75, -3.4],

        target: [0, 2.48, -10.6],

        width: 0.42,

        height: 0.16,

        depth: 0.3

    },

    playback: {

        muted: true,

        loop: true,

        playsInline: true,

        preload: "none",

        pauseWhenHidden: true,

        fallbackImage: ASSETS.images.orchestra

    },

    material: {

        opacity: 0.85,

        emissiveIntensity: 0.35,

        roughness: 0.97

    }

};


/* ==========================================================
   19. NATURAL PLANTS
========================================================== */

export const PLANT_CONFIG = [

    {

        id: "plant-entrance-left",

        position: [-7.3, 0, 9.45],

        type: "rubber-plant",

        height: 2.1,

        planterWidth: 0.85,

        planterHeight: 0.48

    },

    {

        id: "plant-entrance-right",

        position: [7.6, 0, 10.1],

        type: "rubber-plant",

        height: 1.95,

        planterWidth: 0.85,

        planterHeight: 0.48

    },

    {

        id: "plant-lounge",

        position: [7.9, 0, -9.1],

        type: "large-leaf",

        height: 2.4,

        planterWidth: 0.95,

        planterHeight: 0.57

    },

    {

        id: "plant-orchestra-left",

        position: [-5.2, 0, -9.5],

        type: "olive",

        height: 2.5,

        planterWidth: 0.93,

        planterHeight: 0.5

    },

    {

        id: "plant-accessories",

        position: [7.65, 0, 1.8],

        type: "small-leaf",

        height: 1.4,

        planterWidth: 0.6,

        planterHeight: 0.4

    },

    {

        id: "plant-collection",

        position: [-7.7, 0, -4.5],

        type: "rubber-plant",

        height: 1.75,

        planterWidth: 0.72,

        planterHeight: 0.45

    }

];


/* ==========================================================
   20. FITTING ROOMS
========================================================== */

export const FITTING_ROOM_CONFIG = {

    position: [-7.05, 0, -9.2],

    rotation: Math.PI / 2,

    count: 2,

    width: 1.65,

    depth: 1.8,

    height: 2.9,

    archHeight: 0.72,

    wallThickness: 0.13,

    curtainColor: STORE_COLORS.curtain,

    frameMaterial: "oak",

    interior: {

        mirror: true,

        bench: true,

        clothesHooks: true,

        ceilingLight: true

    }

};


/* ==========================================================
   21. DECORATIVE ARCHITECTURAL ELEMENTS
========================================================== */

export const ARCHITECTURE_DETAILS = {

    roseTileFeature: {

        position: [8.75, 0, -3.2],

        width: 4,

        height: 3.8,

        tileWidth: 0.11,

        tileHeight: 0.24,

        groutWidth: 0.008

    },

    glassBlockDivider: {

        position: [4.5, 0, 0.8],

        rotation: Math.PI / 2,

        columns: 6,

        rows: 5,

        blockWidth: 0.25,

        blockHeight: 0.25,

        blockDepth: 0.12

    },

    reception: {

        position: [-3.6, 0, 8.2],

        rotation: 0,

        width: 2.65,

        depth: 0.85,

        height: 1.05,

        material: "oak"

    },

    mannequins: [

        {

            position: [-1.8, 0, 6.5],

            rotation: -0.3,

            height: 1.74,

            garment: "dress",

            garmentColor: "#eee9dc"

        }

    ]

};


/* ==========================================================
   22. INTERACTIVE INFORMATION POINTS
========================================================== */

export const INTERACTION_CONFIG = {

    maximumDistance: 3.5,

    mobileMaximumDistance: 4,

    raycastInterval: 90,

    highlightEnabled: true,

    points: [

        {

            id: "collection",

            category: "Spring / Summer",

            title: "The Collection",

            position: [-5.6, 1.4, 3.3],

            radius: 1.7,

            image: ASSETS.images.interiorCollection,

            description:

                "The seasonal collection is presented on elegant, " +

                "rounded display structures. Natural fabrics and " +

                "soft colours allow each garment to stand out " +

                "within the warm Scandinavian interior."

        },

        {

            id: "orchestra",

            category: "Sound and Atmosphere",

            title: "The Orchestra",

            position: [0, 2.2, -10.45],

            radius: 4.2,

            image: ASSETS.images.interiorOrchestra,

            description:

                "A classical orchestra is projected onto " +

                "cream-coloured linen panels, connecting the " +

                "retail environment with music, culture and emotion."

        },

        {

            id: "lounge",

            category: "A Moment of Stillness",

            title: "The Green Lounge",

            position: [6.2, 0.85, -6.4],

            radius: 2.1,

            image: ASSETS.images.interiorSeating,

            description:

                "A curved green upholstered bench with a " +

                "wooden back invites visitors to pause, " +

                "relax and experience the warmth of the space."

        },

        {

            id: "accessories",

            category: "Material Contrast",

            title: "The Accessories",

            position: [6.1, 1.0, 3.5],

            radius: 1.5,

            image: ASSETS.images.interiorAccessories,

            description:

                "Accessories are carefully arranged on " +

                "minimalist metal displays, creating a quiet " +

                "contrast with the surrounding wood, stone " +

                "and natural textiles."

        },

        {

            id: "plants",

            category: "Natural Elements",

            title: "A Sense of Nature",

            position: [7.9, 1.3, -9.1],

            radius: 1.0,

            image: ASSETS.images.conceptLight,

            description:

                "Natural plants in carefully finished wooden " +

                "planters introduce an organic atmosphere " +

                "and soften the contemporary geometry " +

                "of the retail environment."

        },

        {

            id: "materials",

            category: "Material Palette",

            title: "Warmth and Simplicity",

            position: [4.5, 0.8, 0.8],

            radius: 1.0,

            image: ASSETS.images.materialGlass,

            description:

                "Natural oak, travertine, linen, glass and " +

                "brushed metal are brought together through " +

                "a carefully balanced palette of textures " +

                "and seasonal colours."

        }

    ]

};


/* ==========================================================
   23. COLLISION SETTINGS
========================================================== */

export const COLLISION_CONFIG = {

    enabled: true,

    playerRadius: 0.3,

    wallPadding: 0.16,

    furniturePadding: 0.08,

    maximumStep: 0.18,

    allowSliding: true,

    preventLeavingStore: true

};


/* ==========================================================
   24. AUDIO SETTINGS
========================================================== */

export const AUDIO_CONFIG = {

    source: ASSETS.audio.ambience,

    autoplay: false,

    loop: true,

    defaultVolume: 0.35,

    fadeInDuration: 1800,

    fadeOutDuration: 700,

    muteWhenHidden: true,

    rememberVolume: true,

    rememberPlaybackPreference: true,

    orchestraVideoMuted: true

};


/* ==========================================================
   25. FLOOR PLAN CONFIGURATION
========================================================== */

export const MAP_CONFIG = {

    width: 360,

    height: 280,

    padding: 18,

    backgroundColor: "#e9e2d4",

    wallColor: "#665e4e",

    floorColor: "#d9cfba",

    furnitureColor: "#aba18e",

    loungeColor: "#81876a",

    plantColor: "#69775b",

    playerColor: "#515c3c",

    playerRingColor: "#f7f1df",

    labelColor: "#3a392e",

    playerRadius: 5,

    playerDirectionLength: 10,

    showDirection: true,

    showZones: true,

    labels: [

        {

            text: "Entrance",

            position: [0, 9.4]

        },

        {

            text: "Collection",

            position: [-5.4, 1.2]

        },

        {

            text: "Orchestra",

            position: [0, -8.8]

        },

        {

            text: "Lounge",

            position: [6, -6.4]

        },

        {

            text: "Accessories",

            position: [5.5, 4]

        }

    ]

};


/* ==========================================================
   26. KEYBOARD MAPPING
========================================================== */

export const KEYBOARD_CONFIG = {

    movement: {

        forward: [

            "KeyW",

            "ArrowUp"

        ],

        backward: [

            "KeyS",

            "ArrowDown"

        ],

        left: [

            "KeyA"

        ],

        right: [

            "KeyD"

        ]

    },

    rotation: {

        left: [

            "ArrowLeft"

        ],

        right: [

            "ArrowRight"

        ]

    },

    interaction: [

        "KeyE"

    ],

    exit: [

        "Escape"

    ],

    fullscreen: [

        "KeyF"

    ],

    map: [

        "KeyM"

    ]

};


/* ==========================================================
   27. USER INTERFACE TEXT
========================================================== */

export const UI_TEXT = {

    loading: {

        starting: "Preparing the experience...",

        renderer: "Preparing the 3D environment...",

        architecture: "Building the architectural space...",

        materials: "Preparing natural materials...",

        furniture: "Arranging the interior...",

        collection: "Presenting the collection...",

        lighting: "Setting the evening light...",

        finishing: "Preparing the final details...",

        ready: "The space is ready."

    },

    audio: {

        enabled: "Sound on",

        disabled: "Sound off",

        listen: "Listen to the atmosphere",

        error: "The audio could not be loaded."

    },

    interaction: {

        default: "Discover",

        collection: "Explore the collection",

        orchestra: "Discover the orchestra",

        lounge: "Discover the lounge",

        accessories: "Explore the accessories",

        plants: "Discover the natural elements",

        materials: "Discover the materials"

    },

    notifications: {

        qualityChanged: "Graphics quality updated.",

        performanceMode:
            "Graphics adjusted for smoother performance.",

        positionReset: "Returned to the entrance.",

        fullscreenUnavailable:
            "Fullscreen is not available on this device.",

        webglUnavailable:
            "The interactive environment could not be started.",

        modelFallback:
            "Using an alternative representation."

    }

};


/* ==========================================================
   28. CONFIGURATION HELPERS
========================================================== */

export function getQualityConfig(quality = "medium") {

    return GRAPHICS_QUALITY[quality] ||

        GRAPHICS_QUALITY.medium;

}

export function getStoreLocation(id = "entrance") {

    return STORE_LOCATIONS[id] ||

        STORE_LOCATIONS.entrance;

}

export function isValidQuality(value) {

    return [

        "auto",

        "low",

        "medium",

        "high"

    ].includes(value);

}

export function normalizeVolume(value) {

    const number = Number(value);

    if (!Number.isFinite(number)) {

        return DEFAULT_SETTINGS.volume;

    }

    return Math.max(

        0,

        Math.min(1, number)

    );

}

export function normalizeSensitivity(value) {

    const number = Number(value);

    if (!Number.isFinite(number)) {

        return DEFAULT_SETTINGS.cameraSensitivity;

    }

    return Math.max(

        1,

        Math.min(10, number)

    );

}


/* ==========================================================
   29. CONFIGURATION VALIDATION
========================================================== */

export function validateSettings(settings = {}) {

    return {

        graphicsQuality:

            isValidQuality(settings.graphicsQuality)

                ? settings.graphicsQuality

                : DEFAULT_SETTINGS.graphicsQuality,

        soundEnabled:

            typeof settings.soundEnabled === "boolean"

                ? settings.soundEnabled

                : DEFAULT_SETTINGS.soundEnabled,

        volume:

            normalizeVolume(settings.volume),

        cameraSensitivity:

            normalizeSensitivity(
                settings.cameraSensitivity
            ),

        reducedMotion:

            typeof settings.reducedMotion === "boolean"

                ? settings.reducedMotion

                : DEFAULT_SETTINGS.reducedMotion

    };

}


/* ==========================================================
   END OF CONFIGURATION
========================================================== */

/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   GOLDEN HOUR LIGHTING SYSTEM
========================================================== */

import * as THREE from "three";

import {

    LIGHTING_CONFIG,

    STORE_CONFIG,

    getQualityConfig

} from "../config.js";

import {

    createGroup,

    createMesh,

    createBoxMesh

} from "./geometry.js";


/* ==========================================================
   01. LIGHTING PALETTE
========================================================== */

const LIGHT_COLORS = {

    sunset: "#ffd1a0",

    golden: "#ffdbab",

    warmWhite: "#fff1dc",

    neutralWhite: "#fff7e9",

    linenBounce: "#eee2ca",

    oakBounce: "#c5a17d",

    eveningSky: "#e5e9ef",

    ambient: "#f4e3c9",

    projection: "#ebd4b0"

};


/* ==========================================================
   02. LIGHTING CONTROLLER
========================================================== */

export class StoreLighting {

    constructor(options = {}) {

        this.scene = options.scene;

        this.renderer = options.renderer || null;

        this.geometry = options.geometry || null;

        this.materials = options.materials || null;

        this.quality =

            options.quality || "medium";

        this.qualityConfig =

            getQualityConfig(this.quality);

        this.root = createGroup(

            "ARKET Golden Hour Lighting"

        );

        this.groups = {};

        this.lights = new Map();

        this.shadowLights = [];

        this.decorativeLights = [];

        this.ambientLight = null;

        this.hemisphereLight = null;

        this.sunLight = null;

        this.sunTarget = null;

        this.initialized = false;

        this.destroyed = false;

        this.intensityMultiplier = 1;

        this.onUpdate =

            options.onUpdate || (() => {});

    }


    /* ======================================================
       03. INITIALIZATION
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.createGroups();

        this.createAmbientLighting();

        this.createGoldenHourSun();

        this.createInteriorLighting();

        this.createWallAccentLighting();

        this.createLoungeLighting();

        this.createOrchestraLighting();

        this.createDecorativeFixtures();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.applyQuality(this.quality);

        this.initialized = true;

        this.requestShadowUpdate();

        return this;

    }


    /* ======================================================
       04. LIGHTING GROUPS
    ====================================================== */

    createGroups() {

        const names = [

            "ambient",

            "sun",

            "ceiling",

            "accent",

            "lounge",

            "projection",

            "decorative"

        ];

        names.forEach(name => {

            const group = createGroup(

                `Lighting — ${name}`

            );

            this.groups[name] = group;

            this.root.add(group);

        });

    }


    /* ======================================================
       05. LIGHT REGISTRATION
    ====================================================== */

    registerLight(

        id,

        light,

        group,

        options = {}

    ) {

        light.name = id;

        light.userData = {

            ...light.userData,

            lightId: id,

            baseIntensity:

                options.baseIntensity ||

                light.intensity,

            priority:

                options.priority ?? 1,

            category:

                options.category || "general",

            qualityGroup:

                options.qualityGroup || "standard"

        };

        group.add(light);

        this.lights.set(

            id,

            light

        );

        if (light.castShadow) {

            this.shadowLights.push(light);

        }

        return light;

    }


    /* ======================================================
       06. AMBIENT LIGHTING

       Soft global illumination prevents the natural
       materials from becoming completely black
       outside the direct sunlight.
    ====================================================== */

    createAmbientLighting() {

        const group = this.groups.ambient;

        this.ambientLight = new THREE.AmbientLight(

            LIGHT_COLORS.ambient,

            0.26

        );

        this.registerLight(

            "Warm Interior Ambient Light",

            this.ambientLight,

            group,

            {

                category: "ambient",

                priority: 10

            }

        );

        this.hemisphereLight =

            new THREE.HemisphereLight(

                LIGHT_COLORS.eveningSky,

                LIGHT_COLORS.oakBounce,

                1.15

            );

        this.hemisphereLight.position.set(

            0,

            STORE_CONFIG.dimensions.height,

            0

        );

        this.registerLight(

            "Soft Scandinavian Daylight Fill",

            this.hemisphereLight,

            group,

            {

                category: "ambient",

                priority: 10

            }

        );

    }


    /* ======================================================
       07. GOLDEN HOUR SUN

       A low-angle directional light is positioned
       to enter through the large eastern windows.
    ====================================================== */

    createGoldenHourSun() {

        const group = this.groups.sun;

        const config = LIGHTING_CONFIG.sun;

        const light =

            new THREE.DirectionalLight(

                LIGHT_COLORS.sunset,

                config.intensity

            );

        /*
           The low elevation allows the sunlight
           to travel through the window openings
           instead of being blocked by the ceiling.
        */

        light.position.set(

            16,

            5.5,

            8

        );

        this.sunTarget = new THREE.Object3D();

        this.sunTarget.position.set(

            -4,

            0,

            -3

        );

        group.add(this.sunTarget);

        light.target = this.sunTarget;

        light.castShadow = true;

        const shadowCamera =

            light.shadow.camera;

        shadowCamera.left = -17;

        shadowCamera.right = 17;

        shadowCamera.top = 13;

        shadowCamera.bottom = -13;

        shadowCamera.near = 0.5;

        shadowCamera.far = 55;

        shadowCamera.updateProjectionMatrix();

        light.shadow.mapSize.set(

            this.qualityConfig.shadowMapSize,

            this.qualityConfig.shadowMapSize

        );

        light.shadow.bias =

            config.shadowBias;

        light.shadow.normalBias =

            config.shadowNormalBias;

        light.shadow.radius =

            config.shadowRadius;

        light.shadow.autoUpdate = false;

        light.shadow.needsUpdate = true;

        this.sunLight = light;

        this.registerLight(

            "Scandinavian Evening Sun",

            light,

            group,

            {

                category: "sun",

                priority: 10

            }

        );

    }


    /* ======================================================
       08. SPOTLIGHT FACTORY
    ====================================================== */

    createSpotLight({

        id,

        position,

        target,

        color = LIGHT_COLORS.warmWhite,

        intensity = 28,

        distance = 10,

        angle = Math.PI / 4,

        penumbra = 0.65,

        group = this.groups.ceiling,

        priority = 1,

        category = "interior"

    }) {

        const light = new THREE.SpotLight(

            color,

            intensity,

            distance,

            angle,

            penumbra,

            2

        );

        light.position.set(

            position[0],

            position[1],

            position[2]

        );

        const targetObject =

            new THREE.Object3D();

        targetObject.position.set(

            target[0],

            target[1],

            target[2]

        );

        group.add(targetObject);

        light.target = targetObject;

        /*
           Only the directional sunlight casts
           dynamic shadow maps.

           Interior spotlights remain lightweight.
        */

        light.castShadow = false;

        this.registerLight(

            id,

            light,

            group,

            {

                category,

                priority,

                qualityGroup: "interior"

            }

        );

        return light;

    }


    /* ======================================================
       09. POINT LIGHT FACTORY
    ====================================================== */

    createPointLight({

        id,

        position,

        color = LIGHT_COLORS.warmWhite,

        intensity = 10,

        distance = 6,

        group = this.groups.accent,

        priority = 1,

        category = "accent"

    }) {

        const light = new THREE.PointLight(

            color,

            intensity,

            distance,

            2

        );

        light.position.set(

            position[0],

            position[1],

            position[2]

        );

        light.castShadow = false;

        this.registerLight(

            id,

            light,

            group,

            {

                category,

                priority,

                qualityGroup: "interior"

            }

        );

        return light;

    }


    /* ======================================================
       10. MAIN INTERIOR LIGHTING
    ====================================================== */

    createInteriorLighting() {

        const height =

            STORE_CONFIG.dimensions.height -

            0.43;

        const ceilingLights = [

            {

                id: "Collection Main Spotlight",

                position: [-5.8, height, 4],

                target: [-5.4, 1, 3.2],

                intensity: 46,

                priority: 10

            },

            {

                id: "Collection Rear Spotlight",

                position: [-5.8, height, -2.6],

                target: [-5.5, 1, -2],

                intensity: 38,

                priority: 6

            },

            {

                id: "Central Display Spotlight",

                position: [0, height, 6],

                target: [2.4, 1.1, 5.8],

                intensity: 43,

                priority: 8

            },

            {

                id: "Main Accessory Spotlight",

                position: [5.8, height, 4],

                target: [6.1, 0.85, 3.5],

                intensity: 46,

                priority: 9

            },

            {

                id: "Entrance Welcome Light",

                position: [0, height, 9.5],

                target: [0, 0.5, 8.6],

                intensity: 30,

                priority: 4

            },

            {

                id: "Wooden Reception Spotlight",

                position: [-5.8, height, 8.5],

                target: [-3.6, 1.05, 8.2],

                intensity: 32,

                priority: 5

            }

        ];

        ceilingLights.forEach(config => {

            this.createSpotLight({

                ...config,

                color:

                    LIGHT_COLORS.warmWhite,

                distance: 9,

                angle: Math.PI / 3.8,

                penumbra: 0.8,

                group: this.groups.ceiling,

                category: "ceiling"

            });

        });

    }


    /* ======================================================
       11. ACCENT LIGHTING
    ====================================================== */

    createWallAccentLighting() {

        this.createSpotLight({

            id:

                "Dusty Rose Wall Wash",

            position:

                [6.7, 4.65, -3.2],

            target:

                [8.8, 1.9, -3.2],

            color:

                "#ffd8bb",

            intensity:

                25,

            distance:

                7,

            angle:

                Math.PI / 3.2,

            penumbra:

                0.9,

            group:

                this.groups.accent,

            priority:

                3,

            category:

                "accent"

        });

        this.createSpotLight({

            id:

                "Oak Wall Collection Accent",

            position:

                [-6.65, 4.55, 0],

            target:

                [-8.7, 1.65, 0],

            color:

                LIGHT_COLORS.warmWhite,

            intensity:

                30,

            distance:

                8,

            angle:

                Math.PI / 3.5,

            penumbra:

                0.82,

            group:

                this.groups.accent,

            priority:

                4,

            category:

                "accent"

        });

        this.createPointLight({

            id:

                "Glass Divider Accent",

            position:

                [4.5, 1.9, 0.8],

            color:

                "#f8e2ba",

            intensity:

                5,

            distance:

                3.5,

            group:

                this.groups.accent,

            priority:

                2,

            category:

                "accent"

        });

    }


    /* ======================================================
       12. LOUNGE LIGHTING
    ====================================================== */

    createLoungeLighting() {

        this.createSpotLight({

            id:

                "Green Velvet Lounge Spotlight",

            position:

                [5.8, 4.72, -6.4],

            target:

                [6, 0.65, -6.4],

            color:

                LIGHT_COLORS.golden,

            intensity:

                36,

            distance:

                8,

            angle:

                Math.PI / 3,

            penumbra:

                0.88,

            group:

                this.groups.lounge,

            priority:

                9,

            category:

                "lounge"

        });

        this.createPointLight({

            id:

                "Intimate Lounge Pendant",

            position:

                [4.2, 2.45, -7.5],

            color:

                "#ffda9d",

            intensity:

                12,

            distance:

                5,

            group:

                this.groups.lounge,

            priority:

                7,

            category:

                "lounge"

        });

    }


    /* ======================================================
       13. ORCHESTRA LIGHTING

       The screen receives restrained lighting so
       the projected image remains legible.
    ====================================================== */

    createOrchestraLighting() {

        this.createPointLight({

            id:

                "Soft Orchestra Ambient Glow",

            position:

                [0, 3.5, -8.5],

            color:

                LIGHT_COLORS.projection,

            intensity:

                9,

            distance:

                8,

            group:

                this.groups.projection,

            priority:

                8,

            category:

                "projection"

        });

        this.createSpotLight({

            id:

                "Linen Curtain Edge Light",

            position:

                [-4.6, 4.6, -8.3],

            target:

                [-3.8, 2.1, -10.5],

            color:

                "#ffe3b9",

            intensity:

                13,

            distance:

                6,

            angle:

                Math.PI / 4,

            penumbra:

                0.9,

            group:

                this.groups.projection,

            priority:

                3,

            category:

                "projection"

        });

    }


    /* ======================================================
       14. DECORATIVE LIGHT FIXTURES
    ====================================================== */

    createDecorativeFixtures() {

        if (

            !this.geometry ||

            !this.materials

        ) {

            return;

        }

        const pendant =

            this.createLinenPendant({

                position: [

                    4.2,

                    2.45,

                    -7.5

                ],

                width: 0.62,

                height: 0.44

            });

        this.groups.decorative.add(

            pendant

        );

        this.createFittingRoomLightingDetails();

    }


    /* ======================================================
       15. SCANDINAVIAN LINEN PENDANT
    ====================================================== */

    createLinenPendant({

        position = [0, 2.5, 0],

        width = 0.6,

        height = 0.4

    } = {}) {

        const group = createGroup(

            "Scandinavian Linen Pendant",

            position

        );

        const fabric =

            this.materials.clone("linen", {

                color:

                    "#efe0ba",

                side:

                    THREE.DoubleSide,

                emissive:

                    "#e6b56c",

                emissiveIntensity:

                    0.35,

                roughness:

                    0.96

            });

        const darkMetal =

            this.materials.get("darkMetal");

        const fixture =

            this.materials.get("lightFixture");

        const radius = width / 2;

        const ceilingHeight =

            STORE_CONFIG.dimensions.height;

        const cableLength = Math.max(

            0.1,

            ceilingHeight -

            position[1] -

            height / 2 -

            0.08

        );


        /* ----------------------------------------------
           Fine suspension cable
        ---------------------------------------------- */

        group.add(

            createMesh(

                this.geometry.cylinder(

                    0.004,

                    0.004,

                    cableLength,

                    8

                ),

                darkMetal,

                {

                    name:

                        "Pendant Suspension Cable",

                    position: [

                        0,

                        height / 2 +

                            cableLength / 2,

                        0

                    ],

                    castShadow: false

                }

            )

        );


        /* ----------------------------------------------
           Soft linen lampshade
        ---------------------------------------------- */

        const profile = [

            [

                radius * 0.84,

                -height / 2

            ],

            [

                radius * 0.94,

                -height * 0.36

            ],

            [

                radius,

                -height * 0.12

            ],

            [

                radius * 0.91,

                height * 0.2

            ],

            [

                radius * 0.72,

                height / 2

            ]

        ];

        const shadeGeometry =

            this.geometry.lathe(

                profile,

                48,

                `linen-pendant-${width}-${height}`

            );

        group.add(

            createMesh(

                shadeGeometry,

                fabric,

                {

                    name:

                        "Warm Linen Lampshade",

                    castShadow: false,

                    receiveShadow: false

                }

            )

        );


        /* ----------------------------------------------
           Inner soft light source
        ---------------------------------------------- */

        group.add(

            createMesh(

                this.geometry.sphere(

                    0.055,

                    18

                ),

                fixture,

                {

                    name:

                        "Pendant Inner Light Source",

                    position: [0, 0, 0],

                    castShadow:

                        false,

                    receiveShadow:

                        false

                }

            )

        );


        /* ----------------------------------------------
           Pendant upper metal cap
        ---------------------------------------------- */

        group.add(

            createMesh(

                this.geometry.cylinder(

                    0.04,

                    0.06,

                    0.07,

                    18

                ),

                darkMetal,

                {

                    name:

                        "Pendant Metal Cap",

                    position: [

                        0,

                        height / 2 + 0.025,

                        0

                    ],

                    castShadow:

                        false

                }

            )

        );

        this.decorativeLights.push({

            mesh: group,

            material: fabric,

            baseIntensity: 0.35

        });

        return group;

    }


    /* ======================================================
       16. FITTING ROOM LIGHTING
    ====================================================== */

    createFittingRoomLightingDetails() {

        this.createPointLight({

            id:

                "Intimate Fitting Room Light",

            position:

                [-7.05, 2.6, -9.2],

            color:

                LIGHT_COLORS.warmWhite,

            intensity:

                8,

            distance:

                3.2,

            group:

                this.groups.accent,

            priority:

                1,

            category:

                "fitting-room"

        });

    }


    /* ======================================================
       17. AUTOMATIC LIGHT BUDGET

       Ambient, hemisphere and directional lighting
       remain present at every quality level.

       Secondary direct lights are prioritized by
       their visual importance.
    ====================================================== */

    applyQuality(quality) {

        if (

            this.destroyed ||

            !["low", "medium", "high"]

                .includes(quality)

        ) {

            return;

        }

        this.quality = quality;

        this.qualityConfig =

            getQualityConfig(quality);

        const interiorLights = [

            ...this.lights.values()

        ].filter(light => {

            return (

                light.userData.qualityGroup ===

                "interior"

            );

        });

        interiorLights.sort((a, b) => {

            return (

                b.userData.priority -

                a.userData.priority

            );

        });

        const maximumLights =

            this.qualityConfig.maxDynamicLights;

        interiorLights.forEach(

            (light, index) => {

                light.visible =

                    index < maximumLights;

            }

        );

        /*
           Emissive decorative objects remain visible
           even when some actual light sources are
           disabled.
        */

        this.adjustExposureForQuality();

        this.updateShadowQuality();

        this.requestShadowUpdate();

        this.onUpdate(quality);

    }


    /* ======================================================
       18. QUALITY EXPOSURE BALANCE
    ====================================================== */

    adjustExposureForQuality() {

        if (!this.ambientLight || !this.hemisphereLight) {

            return;

        }

        if (this.quality === "low") {

            this.ambientLight.userData.baseIntensity =

                0.4;

            this.hemisphereLight.userData.baseIntensity =

                1.3;

        } else if (this.quality === "medium") {

            this.ambientLight.userData.baseIntensity =

                0.3;

            this.hemisphereLight.userData.baseIntensity =

                1.2;

        } else {

            this.ambientLight.userData.baseIntensity =

                0.26;

            this.hemisphereLight.userData.baseIntensity =

                1.15;

        }

        this.applyIntensities();

    }


    /* ======================================================
       19. SHADOW QUALITY
    ====================================================== */

    updateShadowQuality() {

        this.shadowLights.forEach(light => {

            const resolution =

                this.qualityConfig.shadowMapSize;

            if (

                light.shadow.mapSize.x !== resolution ||

                light.shadow.mapSize.y !== resolution

            ) {

                light.shadow.mapSize.set(

                    resolution,

                    resolution

                );

                if (light.shadow.map) {

                    light.shadow.map.dispose();

                    light.shadow.map = null;

                }

            }

            light.castShadow =

                this.qualityConfig.shadows;

            light.shadow.radius =

                this.quality === "low"

                    ? 1

                    : 3;

            light.shadow.needsUpdate = true;

        });

    }


    /* ======================================================
       20. APPLY GLOBAL INTENSITY
    ====================================================== */

    applyIntensities() {

        this.lights.forEach(light => {

            light.intensity =

                light.userData.baseIntensity *

                this.intensityMultiplier;

        });

    }

    setIntensity(multiplier = 1) {

        const numeric =

            Number(multiplier);

        if (!Number.isFinite(numeric)) {

            return;

        }

        this.intensityMultiplier =

            Math.max(

                0.35,

                Math.min(1.7, numeric)

            );

        this.applyIntensities();

        this.requestShadowUpdate();

    }


    /* ======================================================
       21. SUN DIRECTION ADJUSTMENT
    ====================================================== */

    setSunPosition(

        position,

        target = [-4, 0, -3]

    ) {

        if (

            !this.sunLight ||

            !this.sunTarget

        ) {

            return;

        }

        this.sunLight.position.set(

            position[0],

            position[1],

            position[2]

        );

        this.sunTarget.position.set(

            target[0],

            target[1],

            target[2]

        );

        this.sunTarget.updateMatrixWorld(

            true

        );

        this.sunLight.shadow.needsUpdate = true;

        this.requestShadowUpdate();

    }


    /* ======================================================
       22. SUN COLOUR CONTROL
    ====================================================== */

    setSunColor(color) {

        if (!this.sunLight) {

            return;

        }

        this.sunLight.color.set(color);

        this.requestShadowUpdate();

    }


    /* ======================================================
       23. ARCHITECTURAL LIGHT PRESETS
    ====================================================== */

    applyPreset(name = "golden-hour") {

        switch (name) {

            case "soft-daylight":

                this.setSunPosition(

                    [16, 8, 7],

                    [-3, 0, -2]

                );

                this.setSunColor(

                    "#fff0d6"

                );

                this.setIntensity(1.08);

                break;

            case "late-evening":

                this.setSunPosition(

                    [17, 3.8, 7],

                    [-4, 0, -3]

                );

                this.setSunColor(

                    "#ffc28b"

                );

                this.setIntensity(0.82);

                break;

            default:

                this.setSunPosition(

                    [16, 5.5, 8],

                    [-4, 0, -3]

                );

                this.setSunColor(

                    LIGHT_COLORS.sunset

                );

                this.setIntensity(1);

                break;

        }

        this.requestShadowUpdate();

    }


    /* ======================================================
       24. RENDERER ACCESS
    ====================================================== */

    requestShadowUpdate() {

        this.shadowLights.forEach(light => {

            light.shadow.needsUpdate = true;

        });

        if (

            typeof this.renderer

                ?.requestShadowUpdate ===

            "function"

        ) {

            this.renderer.requestShadowUpdate();

        } else if (this.renderer?.shadowMap) {

            this.renderer.shadowMap.needsUpdate =

                true;

        }

    }


    /* ======================================================
       25. PUBLIC ACCESS
    ====================================================== */

    getLight(id) {

        return this.lights.get(id) || null;

    }

    getRoot() {

        return this.root;

    }

    getSun() {

        return this.sunLight;

    }

    getStatistics() {

        let activeLights = 0;

        this.lights.forEach(light => {

            if (light.visible) {

                activeLights++;

            }

        });

        return {

            totalLights:

                this.lights.size,

            activeLights,

            shadowLights:

                this.shadowLights.length,

            decorativeFixtures:

                this.decorativeLights.length,

            quality:

                this.quality

        };

    }


    /* ======================================================
       26. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.shadowLights.forEach(light => {

            light.shadow?.map?.dispose();

        });

        this.root.removeFromParent();

        this.root.clear();

        this.lights.clear();

        this.shadowLights.length = 0;

        this.decorativeLights.length = 0;

        this.groups = {};

        this.sunLight = null;

        this.sunTarget = null;

        this.ambientLight = null;

        this.hemisphereLight = null;

        this.initialized = false;

    }

}


/* ==========================================================
   27. LIGHTING FACTORY
========================================================== */

export function createStoreLighting(

    options = {}

) {

    const lighting =

        new StoreLighting(options);

    return lighting.build();

}


/* ==========================================================
   END OF GOLDEN HOUR LIGHTING SYSTEM
========================================================== */

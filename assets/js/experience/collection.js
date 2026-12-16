/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   SEASONAL FASHION COLLECTION
========================================================== */

import * as THREE from "three";

import {

    CLOTHING_DISPLAYS,

    GARMENT_COLORS,

    ARCHITECTURE_DETAILS

} from "../config.js";

import {

    createSeededRandom,

    lerp

} from "../utils.js";

import {

    createGroup,

    createMesh,

    createBoxMesh,

    createRoundedBoxMesh,

    createCylinderBetween,

    createOvalRail,

    createRoundedPlatformGeometry,

    createFloorBounds

} from "./geometry.js";


/* ==========================================================
   01. GARMENT DEFINITIONS
========================================================== */

const GARMENT_DEFINITIONS = {

    tshirt: {

        width: 0.63,

        length: 0.62,

        thickness: 0.045,

        sleeveLength: 0.19

    },

    shirt: {

        width: 0.65,

        length: 0.74,

        thickness: 0.055,

        sleeveLength: 0.52

    },

    jacket: {

        width: 0.72,

        length: 0.76,

        thickness: 0.085,

        sleeveLength: 0.55

    },

    dress: {

        width: 0.54,

        length: 1.16,

        thickness: 0.055,

        sleeveLength: 0.12

    },

    trousers: {

        width: 0.43,

        length: 0.96,

        thickness: 0.06,

        sleeveLength: 0

    }

};


/* ==========================================================
   02. SEASONAL COLOUR GROUPS
========================================================== */

const COLOUR_GROUPS = {

    neutrals: [

        "#eee9dc",

        "#d8cbb2",

        "#c6b7a0",

        "#b8a48b",

        "#b6b7b0"

    ],

    rose: [

        "#b48d85",

        "#c1a6a1",

        "#d2b3ad"

    ],

    olive: [

        "#777b61",

        "#939681",

        "#a3a68a"

    ],

    warm: [

        "#79614b",

        "#a6886c",

        "#b79b7f"

    ],

    dark: [

        "#34372d",

        "#555b61",

        "#55534a"

    ]

};


/* ==========================================================
   03. COLLECTION CONTROLLER
========================================================== */

export class StoreCollection {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.quality =

            options.quality || "medium";

        this.root = createGroup(

            "ARKET Spring Summer Collection"

        );

        this.groups = {};

        this.colliders = [];

        this.garments = [];

        this.racks = [];

        this.random = createSeededRandom(2026);

        this.initialized = false;

        this.destroyed = false;

    }


    /* ======================================================
       04. BUILD FULL COLLECTION
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.groups.racks = createGroup(

            "Clothing Display Structures"

        );

        this.groups.mannequins = createGroup(

            "Minimal Mannequins"

        );

        this.root.add(

            this.groups.racks,

            this.groups.mannequins

        );

        CLOTHING_DISPLAYS.forEach(config => {

            const rack =

                this.createClothingRack(config);

            if (rack) {

                this.groups.racks.add(rack);

                this.racks.push(rack);

            }

        });

        this.buildMannequins();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.initialized = true;

        return this;

    }


    /* ======================================================
       05. RANDOM UTILITIES
    ====================================================== */

    randomRange(minimum, maximum) {

        return lerp(

            minimum,

            maximum,

            this.random()

        );

    }

    randomItem(items) {

        return items[

            Math.floor(

                this.random() *

                items.length

            )

        ];

    }


    /* ======================================================
       06. COLLISION REGISTRATION
    ====================================================== */

    addCollider(

        id,

        x,

        z,

        width,

        depth,

        rotation = 0

    ) {

        this.colliders.push({

            id,

            type: "collection",

            x,

            z,

            width,

            depth,

            rotation,

            ...createFloorBounds(

                x,

                z,

                width,

                depth,

                rotation

            )

        });

    }

    getColliders() {

        return this.colliders.map(collider => ({

            ...collider

        }));

    }


    /* ======================================================
       07. CLOTHING RACK FACTORY
    ====================================================== */

    createClothingRack(config) {

        if (

            config.type === "oval" ||

            config.type === "circular"

        ) {

            return this.createRoundedRack(

                config

            );

        }

        if (config.type === "straight") {

            return this.createStraightRack(

                config

            );

        }

        return null;

    }


    /* ======================================================
       08. ROUNDED CLOTHING RACKS
    ====================================================== */

    createRoundedRack(config) {

        const group = createGroup(

            `Collection — ${config.id}`,

            config.position,

            config.rotation || 0

        );

        const metal =

            this.materials.get("brushedMetal");

        const oak =

            this.materials.get("oak");

        const radiusX =

            config.width / 2;

        const radiusZ =

            config.depth / 2;


        /* ----------------------------------------------
           Elegant continuous oval rail
        ---------------------------------------------- */

        const rail = createOvalRail(

            this.geometry,

            metal,

            config.width,

            config.depth,

            config.height,

            0.018

        );

        group.add(rail);


        /* ----------------------------------------------
           Minimal supporting posts
        ---------------------------------------------- */

        const supportCount =

            config.type === "circular"

                ? 3

                : 4;

        for (

            let index = 0;

            index < supportCount;

            index++

        ) {

            const angle =

                index / supportCount *

                Math.PI * 2 +

                Math.PI / supportCount;

            const x =

                Math.cos(angle) *

                radiusX;

            const z =

                Math.sin(angle) *

                radiusZ;

            const post = createCylinderBetween(

                this.geometry,

                metal,

                [x, 0.055, z],

                [x, config.height, z],

                0.019

            );

            post.name =

                "Rounded Rack Support";

            group.add(post);

            const foot = createMesh(

                this.geometry.cylinder(

                    0.085,

                    0.085,

                    0.035,

                    24

                ),

                metal,

                {

                    name:

                        "Discreet Metal Rack Foot",

                    position: [

                        x,

                        0.018,

                        z

                    ]

                }

            );

            group.add(foot);

        }


        /* ----------------------------------------------
           Optional low timber display foundation
        ---------------------------------------------- */

        if (

            config.type === "circular" ||

            config.id === "collection-main"

        ) {

            group.add(

                createMesh(

                    createRoundedPlatformGeometry(

                        this.geometry,

                        config.width + 0.2,

                        config.depth + 0.2,

                        0.045,

                        Math.min(

                            config.width,

                            config.depth

                        ) / 2,

                        0.018

                    ),

                    oak,

                    {

                        name:

                            "Rounded Oak Display Foundation",

                        position: [

                            0,

                            0.002,

                            0

                        ]

                    }

                )

            );

        }


        /* ----------------------------------------------
           Seasonal garments on the curved rail
        ---------------------------------------------- */

        this.populateRoundedRack(

            group,

            config

        );

        group.userData.interactionId =

            "collection";

        this.addCollider(

            config.id,

            config.position[0],

            config.position[2],

            config.width + 0.38,

            config.depth + 0.38,

            config.rotation || 0

        );

        return group;

    }


    /* ======================================================
       09. STRAIGHT CLOTHING RACK
    ====================================================== */

    createStraightRack(config) {

        const group = createGroup(

            `Collection — ${config.id}`,

            config.position,

            config.rotation || 0

        );

        const metal =

            this.materials.get("darkMetal");

        const halfWidth =

            config.width / 2;

        const railHeight =

            config.height;

        const supportPositions =

            config.width > 4

                ? [

                    -halfWidth,

                    0,

                    halfWidth

                ]

                : [

                    -halfWidth,

                    halfWidth

                ];

        group.add(

            createCylinderBetween(

                this.geometry,

                metal,

                [-halfWidth, railHeight, 0],

                [halfWidth, railHeight, 0],

                0.019

            )

        );

        supportPositions.forEach(x => {

            group.add(

                createCylinderBetween(

                    this.geometry,

                    metal,

                    [x, 0.06, 0],

                    [x, railHeight, 0],

                    0.019

                )

            );

            group.add(

                createCylinderBetween(

                    this.geometry,

                    metal,

                    [x, 0.025, -0.27],

                    [x, 0.025, 0.27],

                    0.025

                )

            );

        });

        this.populateStraightRack(

            group,

            config

        );

        group.userData.interactionId =

            "collection";

        this.addCollider(

            config.id,

            config.position[0],

            config.position[2],

            config.width,

            Math.max(

                config.depth,

                0.75

            ),

            config.rotation || 0

        );

        return group;

    }


    /* ======================================================
       10. GARMENT COUNT OPTIMIZATION
    ====================================================== */

    getGarmentCount(config) {

        const original =

            config.garmentCount || 10;

        if (this.quality === "low") {

            return Math.max(

                5,

                Math.round(original * 0.65)

            );

        }

        /*
           Use a lightly spaced, curated presentation
           rather than densely packed clothing rails.
        */

        return Math.max(

            5,

            Math.round(original * 0.9)

        );

    }


    /* ======================================================
       11. GARMENT TYPE SELECTION
    ====================================================== */

    chooseGarmentType(index, displayId) {

        const sequences = {

            "collection-main": [

                "shirt",

                "tshirt",

                "shirt",

                "jacket",

                "trousers"

            ],

            "collection-secondary": [

                "shirt",

                "dress",

                "shirt",

                "jacket"

            ],

            "collection-feature": [

                "dress",

                "shirt",

                "dress",

                "jacket"

            ],

            "collection-wall": [

                "shirt",

                "tshirt",

                "trousers",

                "shirt"

            ],

            "collection-rear": [

                "jacket",

                "shirt",

                "dress",

                "trousers"

            ]

        };

        const sequence =

            sequences[displayId] ||

            [

                "shirt",

                "tshirt",

                "jacket"

            ];

        return sequence[

            index % sequence.length

        ];

    }


    /* ======================================================
       12. SEASONAL COLOUR SELECTION
    ====================================================== */

    chooseGarmentColor(

        index,

        total,

        displayId

    ) {

        const position =

            index / Math.max(1, total - 1);

        if (

            displayId === "collection-feature"

        ) {

            if (position < 0.45) {

                return this.randomItem(

                    COLOUR_GROUPS.neutrals

                );

            }

            return this.randomItem(

                COLOUR_GROUPS.rose

            );

        }

        if (

            displayId === "collection-secondary"

        ) {

            return position < 0.5

                ? this.randomItem(

                    COLOUR_GROUPS.olive

                )

                : this.randomItem(

                    COLOUR_GROUPS.neutrals

                );

        }

        if (position < 0.45) {

            return this.randomItem(

                COLOUR_GROUPS.neutrals

            );

        }

        if (position < 0.65) {

            return this.randomItem(

                COLOUR_GROUPS.warm

            );

        }

        if (position < 0.83) {

            return this.randomItem(

                COLOUR_GROUPS.olive

            );

        }

        return this.randomItem(

            COLOUR_GROUPS.dark

        ) || this.randomItem(GARMENT_COLORS);

    }


    /* ======================================================
       13. POPULATE OVAL RAIL
    ====================================================== */

    populateRoundedRack(group, config) {

        const count =

            this.getGarmentCount(config);

        /*
           Sample the oval curve by arc length so
           clothes do not bunch up on the narrow ends.
        */

        const points = [];

        for (

            let index = 0;

            index < 64;

            index++

        ) {

            const angle =

                index / 64 *

                Math.PI * 2;

            points.push(

                new THREE.Vector3(

                    Math.cos(angle) *

                        config.width / 2,

                    config.height,

                    Math.sin(angle) *

                        config.depth / 2

                )

            );

        }

        const curve =

            new THREE.CatmullRomCurve3(

                points,

                true,

                "centripetal"

            );

        curve.arcLengthDivisions = 200;

        curve.updateArcLengths();

        for (

            let index = 0;

            index < count;

            index++

        ) {

            const progress =

                (index + 0.5) / count;

            const point =

                curve.getPointAt(progress);

            const tangent =

                curve.getTangentAt(progress);

            const normalX = tangent.z;

            const normalZ = -tangent.x;

            const rotation =

                Math.atan2(

                    -normalZ,

                    normalX

                );

            const garmentType =

                this.chooseGarmentType(

                    index,

                    config.id

                );

            const color =

                this.chooseGarmentColor(

                    index,

                    count,

                    config.id

                );

            const hanger =

                this.createHangingGarment(

                    garmentType,

                    color,

                    index

                );

            hanger.position.set(

                point.x,

                point.y + 0.006,

                point.z

            );

            hanger.rotation.y =

                rotation +

                this.randomRange(

                    -0.035,

                    0.035

                );

            group.add(hanger);

        }

    }


    /* ======================================================
       14. POPULATE STRAIGHT RAIL
    ====================================================== */

    populateStraightRack(group, config) {

        const count =

            this.getGarmentCount(config);

        const usableWidth =

            config.width - 0.4;

        for (

            let index = 0;

            index < count;

            index++

        ) {

            const fraction =

                count > 1

                    ? index / (count - 1)

                    : 0.5;

            const x = lerp(

                -usableWidth / 2,

                usableWidth / 2,

                fraction

            );

            const type =

                this.chooseGarmentType(

                    index,

                    config.id

                );

            const color =

                this.chooseGarmentColor(

                    index,

                    count,

                    config.id

                );

            const hanger =

                this.createHangingGarment(

                    type,

                    color,

                    index

                );

            hanger.position.set(

                x,

                config.height + 0.006,

                0

            );

            hanger.rotation.y =

                Math.PI / 2 +

                this.randomRange(

                    -0.06,

                    0.06

                );

            group.add(hanger);

        }

    }


    /* ======================================================
       15. WOODEN HANGER GEOMETRY
    ====================================================== */

    getHangerGeometry() {

        return this.geometry.getCached(

            "scandinavian-wooden-hanger",

            () => {

                const shape =

                    new THREE.Shape();

                shape.moveTo(

                    -0.22,

                    -0.065

                );

                shape.quadraticCurveTo(

                    -0.245,

                    -0.045,

                    -0.21,

                    -0.025

                );

                shape.lineTo(

                    -0.035,

                    0.055

                );

                shape.quadraticCurveTo(

                    0,

                    0.075,

                    0.035,

                    0.055

                );

                shape.lineTo(

                    0.21,

                    -0.025

                );

                shape.quadraticCurveTo(

                    0.245,

                    -0.045,

                    0.22,

                    -0.065

                );

                shape.lineTo(

                    0.185,

                    -0.07

                );

                shape.lineTo(

                    0,

                    0.012

                );

                shape.lineTo(

                    -0.185,

                    -0.07

                );

                shape.closePath();

                const geometry =

                    new THREE.ExtrudeGeometry(

                        shape,

                        {

                            depth: 0.012,

                            bevelEnabled: true,

                            bevelThickness: 0.003,

                            bevelSize: 0.003,

                            bevelSegments: 1,

                            curveSegments: 8

                        }

                    );

                geometry.translate(

                    0,

                    0,

                    -0.006

                );

                geometry.computeVertexNormals();

                return geometry;

            }

        );

    }


    /* ======================================================
       16. METAL HANGER HOOK
    ====================================================== */

    getHookGeometry() {

        return this.geometry.getCached(

            "clothing-hanger-hook",

            () => {

                const points = [

                    new THREE.Vector3(

                        0,

                        -0.075,

                        0

                    ),

                    new THREE.Vector3(

                        0,

                        -0.04,

                        0

                    ),

                    new THREE.Vector3(

                        0,

                        -0.017,

                        0

                    )

                ];

                const radius = 0.027;

                for (

                    let index = 0;

                    index <= 16;

                    index++

                ) {

                    const angle =

                        -Math.PI / 2 +

                        index / 16 *

                        Math.PI * 1.55;

                    points.push(

                        new THREE.Vector3(

                            0,

                            0.008 +

                                Math.sin(angle) *

                                radius,

                            0.025 +

                                Math.cos(angle) *

                                radius

                        )

                    );

                }

                const curve =

                    new THREE.CatmullRomCurve3(

                        points

                    );

                return new THREE.TubeGeometry(

                    curve,

                    24,

                    0.0035,

                    6,

                    false

                );

            }

        );

    }


    /* ======================================================
       17. COMPLETE HANGER
    ====================================================== */

    createHanger() {

        const group = createGroup(

            "Natural Wooden Clothing Hanger"

        );

        group.add(

            createMesh(

                this.getHangerGeometry(),

                this.materials.get("hanger"),

                {

                    position: [

                        0,

                        -0.13,

                        0

                    ],

                    castShadow: false

                }

            ),

            createMesh(

                this.getHookGeometry(),

                this.materials.get(

                    "brushedMetal"

                ),

                {

                    castShadow: false

                }

            )

        );

        return group;

    }


    /* ======================================================
       18. HANGING GARMENT
    ====================================================== */

    createHangingGarment(

        type,

        color,

        variation = 0

    ) {

        const group = createGroup(

            `Seasonal ${type}`

        );

        const hanger =

            this.createHanger();

        group.add(hanger);

        const garment =

            this.createGarment(

                type,

                color,

                variation

            );

        garment.position.y = -0.16;

        group.add(garment);

        group.userData.garmentType =

            type;

        group.userData.garmentColor =

            color;

        this.garments.push(group);

        return group;

    }


    /* ======================================================
       19. GARMENT SILHOUETTES

       Each garment is shaped from a custom outline
       instead of a standard rectangular primitive.

       Local Y extends downwards from the neckline.
    ====================================================== */

    createGarmentShape(type) {

        const shape = new THREE.Shape();

        if (type === "trousers") {

            shape.moveTo(-0.2, 0);

            shape.lineTo(0.2, 0);

            shape.lineTo(0.19, -0.3);

            shape.lineTo(0.18, -0.96);

            shape.quadraticCurveTo(

                0.1, -0.98,

                0.025, -0.96

            );

            shape.lineTo(0, -0.35);

            shape.lineTo(-0.025, -0.96);

            shape.quadraticCurveTo(

                -0.1, -0.98,

                -0.18, -0.96

            );

            shape.lineTo(-0.19, -0.3);

            shape.closePath();

            return shape;

        }

        if (type === "dress") {

            shape.moveTo(-0.09, 0);

            shape.quadraticCurveTo(

                0, -0.12,

                0.09, 0

            );

            shape.lineTo(0.22, -0.04);

            shape.quadraticCurveTo(

                0.29, -0.06,

                0.27, -0.16

            );

            shape.lineTo(0.19, -0.24);

            shape.quadraticCurveTo(

                0.15, -0.3,

                0.16, -0.4

            );

            shape.quadraticCurveTo(

                0.22, -0.65,

                0.34, -1.16

            );

            shape.quadraticCurveTo(

                0, -1.2,

                -0.34, -1.16

            );

            shape.quadraticCurveTo(

                -0.22, -0.65,

                -0.16, -0.4

            );

            shape.quadraticCurveTo(

                -0.15, -0.3,

                -0.19, -0.24

            );

            shape.lineTo(-0.27, -0.16);

            shape.quadraticCurveTo(

                -0.29, -0.06,

                -0.22, -0.04

            );

            shape.closePath();

            return shape;

        }

        const definition =

            GARMENT_DEFINITIONS[type] ||

            GARMENT_DEFINITIONS.shirt;

        const shortSleeve =

            type === "tshirt";

        const jacket =

            type === "jacket";

        const halfBody =

            jacket ? 0.245 : 0.22;

        const halfShoulder =

            jacket ? 0.26 : 0.235;

        const outerSleeve =

            definition.width / 2;

        const sleeveEnd =

            -0.1 - definition.sleeveLength;

        shape.moveTo(-0.085, 0);

        shape.quadraticCurveTo(

            0,

            shortSleeve ? -0.095 : -0.045,

            0.085,

            0

        );

        shape.lineTo(

            halfShoulder,

            -0.025

        );

        shape.quadraticCurveTo(

            outerSleeve,

            -0.065,

            outerSleeve,

            -0.125

        );

        shape.lineTo(

            outerSleeve + 0.015,

            sleeveEnd

        );

        shape.quadraticCurveTo(

            outerSleeve - 0.035,

            sleeveEnd + 0.008,

            halfBody - 0.005,

            sleeveEnd + 0.03

        );

        shape.lineTo(

            halfBody - 0.005,

            -0.23

        );

        shape.quadraticCurveTo(

            halfBody + 0.025,

            -definition.length * 0.7,

            halfBody,

            -definition.length

        );

        shape.quadraticCurveTo(

            0,

            -definition.length - 0.02,

            -halfBody,

            -definition.length

        );

        shape.quadraticCurveTo(

            -halfBody - 0.025,

            -definition.length * 0.7,

            -halfBody + 0.005,

            -0.23

        );

        shape.lineTo(

            -halfBody + 0.005,

            sleeveEnd + 0.03

        );

        shape.quadraticCurveTo(

            -outerSleeve + 0.035,

            sleeveEnd + 0.008,

            -outerSleeve - 0.015,

            sleeveEnd

        );

        shape.lineTo(

            -outerSleeve,

            -0.125

        );

        shape.quadraticCurveTo(

            -outerSleeve,

            -0.065,

            -halfShoulder,

            -0.025

        );

        shape.closePath();

        return shape;

    }


    /* ======================================================
       20. GARMENT GEOMETRY
    ====================================================== */

    getGarmentGeometry(type, variation = 0) {

        const variant =

            variation % 4;

        const key = [

            "garment",

            type,

            variant,

            this.quality

        ].join(":");

        return this.geometry.getCached(

            key,

            () => {

                const definition =

                    GARMENT_DEFINITIONS[type] ||

                    GARMENT_DEFINITIONS.shirt;

                const shape =

                    this.createGarmentShape(type);

                const thickness =

                    definition.thickness;

                const geometry =

                    new THREE.ExtrudeGeometry(

                        shape,

                        {

                            depth: thickness,

                            bevelEnabled: true,

                            bevelThickness:

                                type === "jacket"

                                    ? 0.012

                                    : 0.008,

                            bevelSize:

                                type === "jacket"

                                    ? 0.012

                                    : 0.006,

                            bevelSegments:

                                this.quality === "low"

                                    ? 1

                                    : 2,

                            curveSegments:

                                this.geometry.getSegments(

                                    12,

                                    6

                                ),

                            steps:

                                1

                        }

                    );

                geometry.translate(

                    0,

                    0,

                    -thickness / 2

                );

                const positions =

                    geometry.attributes.position;

                for (

                    let index = 0;

                    index < positions.count;

                    index++

                ) {

                    const x = positions.getX(index);

                    const y = positions.getY(index);

                    const z = positions.getZ(index);

                    const lengthFactor = Math.min(

                        1,

                        Math.abs(y) /

                            definition.length

                    );

                    const fold = Math.sin(

                        x * 29 +

                        y * 5 +

                        variant * 0.65

                    ) *

                        0.008 *

                        lengthFactor;

                    const taper =

                        1 +

                        Math.sin(

                            y * 7 + variant

                        ) *

                        0.025;

                    positions.setXYZ(

                        index,

                        x * taper,

                        y,

                        z + fold

                    );

                }

                positions.needsUpdate = true;

                geometry.computeVertexNormals();

                geometry.computeBoundingBox();

                geometry.computeBoundingSphere();

                return geometry;

            }

        );

    }


    /* ======================================================
       21. COMPLETE GARMENT OBJECT
    ====================================================== */

    createGarment(

        type = "shirt",

        color = "#eee9dc",

        variation = 0

    ) {

        const group = createGroup(

            `${type} — ${color}`

        );

        const material =

            this.materials.getGarmentMaterial(

                color,

                type

            );

        const mesh = createMesh(

            this.getGarmentGeometry(

                type,

                variation

            ),

            material,

            {

                name: `Garment Body — ${type}`,

                castShadow: true,

                receiveShadow: true

            }

        );

        group.add(mesh);

        if (this.quality !== "low") {

            if (

                type === "shirt" ||

                type === "jacket"

            ) {

                this.addCollar(

                    group,

                    material,

                    type

                );

                this.addButtonDetails(

                    group,

                    color,

                    type

                );

            }

            if (type === "trousers") {

                this.addTrouserDetails(

                    group,

                    material

                );

            }

        }

        return group;

    }


    /* ======================================================
       22. SHIRT AND JACKET COLLARS
    ====================================================== */

    createCollarGeometry(side) {

        const key =

            `garment-collar-${side}`;

        return this.geometry.getCached(

            key,

            () => {

                const shape =

                    new THREE.Shape();

                shape.moveTo(

                    0.025 * side,

                    -0.015

                );

                shape.lineTo(

                    0.105 * side,

                    -0.008

                );

                shape.lineTo(

                    0.145 * side,

                    -0.11

                );

                shape.lineTo(

                    0.055 * side,

                    -0.075

                );

                shape.closePath();

                const geometry =

                    new THREE.ExtrudeGeometry(

                        shape,

                        {

                            depth: 0.009,

                            bevelEnabled: true,

                            bevelThickness: 0.002,

                            bevelSize: 0.002,

                            bevelSegments: 1,

                            curveSegments: 4

                        }

                    );

                geometry.computeVertexNormals();

                return geometry;

            }

        );

    }

    addCollar(group, material, type) {

        const z =

            type === "jacket"

                ? 0.052

                : 0.033;

        [-1, 1].forEach(side => {

            group.add(

                createMesh(

                    this.createCollarGeometry(side),

                    material,

                    {

                        name:

                            "Folded Garment Collar",

                        position: [

                            0,

                            -0.018,

                            z

                        ],

                        castShadow: false

                    }

                )

            );

        });

    }


    /* ======================================================
       23. BUTTON AND SEAM DETAILS
    ====================================================== */

    addButtonDetails(group, color, type) {

        const buttonMaterial =

            this.materials.get(

                "whiteCeramic"

            );

        const count =

            type === "jacket"

                ? 4

                : 6;

        const depth =

            type === "jacket"

                ? 0.052

                : 0.033;

        const seamMaterial =

            this.materials.getGarmentMaterial(

                color,

                type

            );

        group.add(

            createBoxMesh(

                this.geometry,

                seamMaterial,

                0.021,

                0.5,

                0.008,

                [

                    0,

                    -0.36,

                    depth

                ],

                {

                    name:

                        "Central Garment Placket",

                    castShadow: false

                }

            )

        );

        const buttonGeometry =

            this.geometry.cylinder(

                type === "jacket"

                    ? 0.008

                    : 0.005,

                type === "jacket"

                    ? 0.008

                    : 0.005,

                0.004,

                10

            );

        const buttons = new THREE.InstancedMesh(

            buttonGeometry,

            buttonMaterial,

            count

        );

        const dummy = new THREE.Object3D();

        for (

            let index = 0;

            index < count;

            index++

        ) {

            dummy.position.set(

                0,

                -0.17 -

                    index *

                    (

                        type === "jacket"

                            ? 0.105

                            : 0.083

                    ),

                depth + 0.007

            );

            dummy.rotation.set(

                Math.PI / 2,

                0,

                0

            );

            dummy.updateMatrix();

            buttons.setMatrixAt(

                index,

                dummy.matrix

            );

        }

        buttons.name = "Garment Buttons";

        buttons.castShadow = false;

        buttons.receiveShadow = true;

        buttons.instanceMatrix.needsUpdate = true;

        buttons.computeBoundingSphere();

        group.add(buttons);

    }


    /* ======================================================
       24. TROUSER DETAILS
    ====================================================== */

    addTrouserDetails(group, material) {

        group.add(

            createBoxMesh(

                this.geometry,

                material,

                0.41,

                0.035,

                0.065,

                [0, -0.02, 0],

                {

                    name:

                        "Tailored Trouser Waistband",

                    castShadow: false

                }

            )

        );

        [-0.105, 0.105].forEach(x => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    material,

                    0.003,

                    0.58,

                    0.004,

                    [

                        x,

                        -0.64,

                        0.032

                    ],

                    {

                        name:

                            "Pressed Trouser Seam",

                        castShadow: false

                    }

                )

            );

        });

    }


    /* ======================================================
       25. MINIMAL MANNEQUINS
    ====================================================== */

    buildMannequins() {

        const configurations =

            ARCHITECTURE_DETAILS.mannequins || [];

        configurations.forEach(config => {

            this.groups.mannequins.add(

                this.createMannequin(config)

            );

        });

    }


    /* ======================================================
       26. SCANDINAVIAN ABSTRACT MANNEQUIN
    ====================================================== */

    createMannequin(config) {

        const group = createGroup(

            "Minimal Fashion Mannequin",

            config.position,

            config.rotation || 0

        );

        const material =

            this.materials.get("mannequin");

        const platformMaterial =

            this.materials.get("travertine");

        const height =

            config.height || 1.74;


        /* ----------------------------------------------
           Natural stone presentation platform
        ---------------------------------------------- */

        const platform = createMesh(

            createRoundedPlatformGeometry(

                this.geometry,

                0.86,

                0.72,

                0.1,

                0.24,

                0.025

            ),

            platformMaterial,

            {

                name:

                    "Mannequin Stone Platform",

                position: [0, 0, 0]

            }

        );

        group.add(platform);


        /* ----------------------------------------------
           Body group
        ---------------------------------------------- */

        const body = createGroup(

            "Abstract Mannequin Body",

            [0, 0.1, 0]

        );

        body.scale.setScalar(

            height / 1.74

        );


        /* ----------------------------------------------
           Minimal legs
        ---------------------------------------------- */

        [-0.09, 0.09].forEach(x => {

            body.add(

                createMesh(

                    this.geometry.cylinder(

                        0.065,

                        0.038,

                        0.88,

                        18

                    ),

                    material,

                    {

                        name: "Mannequin Leg",

                        position: [

                            x,

                            0.46,

                            0

                        ]

                    }

                )

            );

            const foot = createMesh(

                this.geometry.sphere(

                    0.075,

                    16

                ),

                material,

                {

                    name: "Mannequin Foot",

                    position: [

                        x,

                        0.05,

                        0.045

                    ],

                    scale: [

                        0.85,

                        0.55,

                        1.55

                    ]

                }

            );

            body.add(foot);

        });


        /* ----------------------------------------------
           Torso
        ---------------------------------------------- */

        body.add(

            createMesh(

                this.geometry.sphere(

                    0.3,

                    24

                ),

                material,

                {

                    name: "Mannequin Torso",

                    position: [

                        0,

                        1.13,

                        0

                    ],

                    scale: [

                        0.82,

                        1.15,

                        0.47

                    ]

                }

            )

        );


        /* ----------------------------------------------
           Arms
        ---------------------------------------------- */

        [-1, 1].forEach(side => {

            const shoulder = [

                side * 0.235,

                1.36,

                0

            ];

            const elbow = [

                side * 0.27,

                1.08,

                0.02

            ];

            const wrist = [

                side * 0.25,

                0.84,

                0.04

            ];

            body.add(

                createCylinderBetween(

                    this.geometry,

                    material,

                    shoulder,

                    elbow,

                    0.052

                ),

                createCylinderBetween(

                    this.geometry,

                    material,

                    elbow,

                    wrist,

                    0.04

                ),

                createMesh(

                    this.geometry.sphere(

                        0.045,

                        16

                    ),

                    material,

                    {

                        position: wrist,

                        scale: [

                            0.7,

                            1.35,

                            0.6

                        ]

                    }

                )

            );

        });


        /* ----------------------------------------------
           Abstract neck and head
        ---------------------------------------------- */

        body.add(

            createMesh(

                this.geometry.cylinder(

                    0.058,

                    0.072,

                    0.13,

                    18

                ),

                material,

                {

                    name: "Mannequin Neck",

                    position: [

                        0,

                        1.445,

                        0

                    ]

                }

            ),

            createMesh(

                this.geometry.sphere(

                    0.12,

                    24

                ),

                material,

                {

                    name:

                        "Abstract Featureless Head",

                    position: [

                        0,

                        1.61,

                        0

                    ],

                    scale: [

                        0.78,

                        1.16,

                        0.91

                    ]

                }

            )

        );


        /* ----------------------------------------------
           Displayed seasonal garment
        ---------------------------------------------- */

        const garmentType =

            config.garment || "dress";

        const garment =

            this.createGarment(

                garmentType,

                config.garmentColor ||

                    "#eee9dc",

                1

            );

        garment.position.set(

            0,

            1.41,

            0.03

        );

        /*
           The abstract mannequin garment is a
           simplified textile representation.

           Detailed scanned or modelled garments
           can replace it in a later asset upgrade.
        */

        garment.scale.set(

            1.08,

            0.9,

            4.7

        );

        body.add(garment);

        group.add(body);

        group.userData.interactionId =

            "collection";

        this.addCollider(

            "minimal-mannequin",

            config.position[0],

            config.position[2],

            0.86,

            0.72,

            config.rotation || 0

        );

        return group;

    }


    /* ======================================================
       27. COLLECTION INFORMATION
    ====================================================== */

    getGarments() {

        return this.garments;

    }

    getRacks() {

        return this.racks;

    }

    getRoot() {

        return this.root;

    }

    getStatistics() {

        let meshes = 0;

        this.root.traverse(object => {

            if (object.isMesh) {

                meshes++;

            }

        });

        return {

            racks:

                this.racks.length,

            hangingGarments:

                this.garments.length,

            meshes,

            colliders:

                this.colliders.length

        };

    }


    /* ======================================================
       28. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.root.removeFromParent();

        this.root.clear();

        this.colliders.length = 0;

        this.garments.length = 0;

        this.racks.length = 0;

        this.groups = {};

        this.initialized = false;

    }

}


/* ==========================================================
   29. COLLECTION FACTORY
========================================================== */

export function createStoreCollection(

    options = {}

) {

    const collection =

        new StoreCollection(options);

    return collection.build();

}


/* ==========================================================
   END OF SEASONAL FASHION COLLECTION
========================================================== */

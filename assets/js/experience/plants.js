/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   NATURAL PLANTS AND WOODEN PLANTERS
========================================================== */

import * as THREE from "three";

import {

    PLANT_CONFIG,

    STORE_COLORS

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

    createLeafGeometry,

    createFloorBounds

} from "./geometry.js";


/* ==========================================================
   01. BOTANICAL CONFIGURATION
========================================================== */

const SPECIES = {

    "rubber-plant": {

        name: "Ficus Elastica",

        leafWidth: 0.19,

        leafLength: 0.34,

        leafCurvature: 0.055,

        branchCount: 6,

        leavesPerBranch: 5,

        foliageWidth: 0.68,

        trunkRadius: 0.018,

        leafColors: [

            "#354b35",

            "#435a3b",

            "#536445",

            "#647552"

        ]

    },

    "large-leaf": {

        name: "Strelitzia",

        leafWidth: 0.32,

        leafLength: 0.65,

        leafCurvature: 0.085,

        branchCount: 9,

        leavesPerBranch: 1,

        foliageWidth: 0.85,

        trunkRadius: 0.012,

        leafColors: [

            "#43573b",

            "#526744",

            "#657a4e",

            "#79855b"

        ]

    },

    "olive": {

        name: "Olea Europaea",

        leafWidth: 0.035,

        leafLength: 0.11,

        leafCurvature: 0.012,

        branchCount: 12,

        leavesPerBranch: 20,

        foliageWidth: 0.83,

        trunkRadius: 0.045,

        leafColors: [

            "#68765a",

            "#808968",

            "#929a7a",

            "#a0a58b"

        ]

    },

    "small-leaf": {

        name: "Natural Indoor Foliage",

        leafWidth: 0.09,

        leafLength: 0.18,

        leafCurvature: 0.026,

        branchCount: 9,

        leavesPerBranch: 7,

        foliageWidth: 0.5,

        trunkRadius: 0.012,

        leafColors: [

            "#405739",

            "#546a45",

            "#728253",

            "#87955f"

        ]

    }

};


/* ==========================================================
   02. PLANT CONTROLLER
========================================================== */

export class StorePlants {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.architecture =

            options.architecture || null;

        this.quality =

            options.quality || "medium";

        this.root = createGroup(

            "ARKET Natural Botanical Elements"

        );

        this.plants = [];

        this.colliders = [];

        this.leafGeometries = new Map();

        this.leafMaterials = new Map();

        this.totalLeaves = 0;

        this.initialized = false;

        this.destroyed = false;

    }


    /* ======================================================
       03. BUILD FULL BOTANICAL COLLECTION
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        PLANT_CONFIG.forEach(

            (configuration, index) => {

                const plant = this.createPlant(

                    configuration,

                    1743 + index * 257

                );

                this.root.add(plant);

                this.plants.push(plant);

            }

        );

        this.buildExteriorPlants();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.initialized = true;

        return this;

    }


    /* ======================================================
       04. SPECIES ACCESS
    ====================================================== */

    getSpecies(type) {

        return SPECIES[type] ||

            SPECIES["rubber-plant"];

    }


    /* ======================================================
       05. GRAPHIC DETAIL
    ====================================================== */

    getDetailMultiplier() {

        if (this.quality === "low") {

            return 0.58;

        }

        if (this.quality === "high") {

            return 1.15;

        }

        return 0.85;

    }


    /* ======================================================
       06. SHARED LEAF GEOMETRY
    ====================================================== */

    getLeafGeometry(type) {

        const key =

            `${type}:${this.quality}`;

        if (this.leafGeometries.has(key)) {

            return this.leafGeometries.get(key);

        }

        const species =

            this.getSpecies(type);

        const geometry = createLeafGeometry(

            this.geometry,

            {

                width:

                    species.leafWidth,

                length:

                    species.leafLength,

                curvature:

                    species.leafCurvature,

                twist:

                    species.leafWidth * 0.08

            }

        );

        this.leafGeometries.set(

            key,

            geometry

        );

        return geometry;

    }


    /* ======================================================
       07. SHARED BOTANICAL MATERIAL
    ====================================================== */

    getLeafMaterial(type) {

        if (this.leafMaterials.has(type)) {

            return this.leafMaterials.get(type);

        }

        const material = this.materials.clone(

            "leafMedium",

            {

                color: "#ffffff",

                roughness:

                    type === "rubber-plant"

                        ? 0.51

                        : 0.77,

                metalness: 0,

                side: THREE.DoubleSide

            }

        );

        /*
           Individual leaves receive their own
           colour through instance colours.
        */

        this.leafMaterials.set(

            type,

            material

        );

        return material;

    }


    /* ======================================================
       08. RANDOM HELPERS
    ====================================================== */

    range(random, minimum, maximum) {

        return lerp(

            minimum,

            maximum,

            random()

        );

    }

    choose(random, array) {

        return array[

            Math.floor(

                random() *

                array.length

            )

        ];

    }


    /* ======================================================
       09. COMPLETE PLANT
    ====================================================== */

    createPlant(config, seed = 1234) {

        const random =

            createSeededRandom(seed);

        const species =

            this.getSpecies(config.type);

        const group = createGroup(

            `${species.name} — ${config.id}`,

            config.position

        );

        const planterHeight =

            config.planterHeight || 0.45;

        const planterWidth =

            config.planterWidth || 0.75;

        group.add(

            this.createWoodenPlanter({

                width: planterWidth,

                depth: planterWidth,

                height: planterHeight,

                seed

            })

        );

        const botanicalHeight = Math.max(

            0.35,

            config.height -

                planterHeight

        );

        const foliage = this.createBotanicalForm(

            config.type,

            botanicalHeight,

            random

        );

        foliage.position.y =

            planterHeight - 0.04;

        group.add(foliage);

        group.userData.interactionId =

            "plants";

        group.userData.plantSpecies =

            species.name;

        this.registerCollider(

            config.id,

            config.position,

            planterWidth,

            planterWidth

        );

        return group;

    }


    /* ======================================================
       10. WOODEN PLANTER

       A hollow timber planter with separate inner
       soil, rounded edges and a neatly finished rim.
    ====================================================== */

    createWoodenPlanter({

        width = 0.75,

        depth = 0.75,

        height = 0.45,

        seed = 1234

    } = {}) {

        const group = createGroup(

            "Finished Natural Oak Planter"

        );

        const random =

            createSeededRandom(seed);

        const oak =

            this.materials.get("oak");

        const walnut =

            this.materials.get("walnut");

        const soil =

            this.materials.get("soil");

        const thickness = 0.045;

        const bottomHeight = 0.065;


        /* ----------------------------------------------
           Recessed wooden base
        ---------------------------------------------- */

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                walnut,

                width * 0.9,

                bottomHeight,

                depth * 0.9,

                0.018,

                [

                    0,

                    bottomHeight / 2,

                    0

                ],

                {

                    name:

                        "Recessed Planter Base"

                }

            )

        );


        /* ----------------------------------------------
           Solid timber planter sides
        ---------------------------------------------- */

        const sideHeight =

            height - bottomHeight;

        const sideCenterY =

            bottomHeight +

            sideHeight / 2;

        const sides = [

            {

                width,

                depth: thickness,

                x: 0,

                z: depth / 2 - thickness / 2

            },

            {

                width,

                depth: thickness,

                x: 0,

                z: -depth / 2 + thickness / 2

            },

            {

                width: thickness,

                depth: depth - thickness * 2,

                x: width / 2 - thickness / 2,

                z: 0

            },

            {

                width: thickness,

                depth: depth - thickness * 2,

                x: -width / 2 + thickness / 2,

                z: 0

            }

        ];

        sides.forEach(side => {

            group.add(

                createRoundedBoxMesh(

                    this.geometry,

                    oak,

                    side.width,

                    sideHeight,

                    side.depth,

                    0.008,

                    [

                        side.x,

                        sideCenterY,

                        side.z

                    ],

                    {

                        name:

                            "Natural Timber Planter Panel",

                        segments: 2

                    }

                )

            );

        });


        /* ----------------------------------------------
           Fine vertical wooden detailing
        ---------------------------------------------- */

        if (this.quality !== "low") {

            this.addPlanterSlats(

                group,

                width,

                depth,

                height,

                bottomHeight,

                random

            );

        }


        /* ----------------------------------------------
           Neatly finished wooden top rim
        ---------------------------------------------- */

        const rimHeight = 0.035;

        const rimWidth = 0.065;

        const rimY =

            height - rimHeight / 2;

        [-1, 1].forEach(side => {

            group.add(

                createRoundedBoxMesh(

                    this.geometry,

                    oak,

                    width + 0.005,

                    rimHeight,

                    rimWidth,

                    0.008,

                    [

                        0,

                        rimY,

                        side *

                            (depth / 2 - rimWidth / 2)

                    ],

                    {

                        name:

                            "Finished Timber Planter Rim",

                        segments: 2

                    }

                )

            );

            group.add(

                createRoundedBoxMesh(

                    this.geometry,

                    oak,

                    rimWidth,

                    rimHeight,

                    depth - rimWidth * 2,

                    0.008,

                    [

                        side *

                            (width / 2 - rimWidth / 2),

                        rimY,

                        0

                    ],

                    {

                        name:

                            "Finished Timber Planter Rim",

                        segments: 2

                    }

                )

            );

        });


        /* ----------------------------------------------
           Recessed natural soil
        ---------------------------------------------- */

        group.add(

            createBoxMesh(

                this.geometry,

                soil,

                width - thickness * 2,

                0.075,

                depth - thickness * 2,

                [

                    0,

                    height - 0.075,

                    0

                ],

                {

                    name:

                        "Natural Planter Soil",

                    castShadow: false

                }

            )

        );

        return group;

    }


    /* ======================================================
       11. PATTERNED TIMBER SLATS
    ====================================================== */

    addPlanterSlats(

        group,

        width,

        depth,

        height,

        baseHeight,

        random

    ) {

        const material =

            this.materials.get("oak");

        const slatWidth = 0.026;

        const gap = 0.009;

        const slatHeight =

            height - baseHeight - 0.035;

        const frontCount = Math.floor(

            (width - 0.045) /

            (slatWidth + gap)

        );

        const sideCount = Math.floor(

            (depth - 0.08) /

            (slatWidth + gap)

        );

        const count =

            frontCount * 2 +

            sideCount * 2;

        const geometry = this.geometry.box(

            slatWidth,

            slatHeight,

            0.008

        );

        const slats = new THREE.InstancedMesh(

            geometry,

            material,

            count

        );

        slats.name =

            "Fine Oak Planter Slats";

        slats.castShadow = true;

        slats.receiveShadow = true;

        const dummy =

            new THREE.Object3D();

        let cursor = 0;

        const centerY =

            baseHeight +

            slatHeight / 2;

        [-1, 1].forEach(side => {

            for (

                let index = 0;

                index < frontCount;

                index++

            ) {

                const totalWidth =

                    (frontCount - 1) *

                    (slatWidth + gap);

                dummy.position.set(

                    -totalWidth / 2 +

                        index *

                        (slatWidth + gap),

                    centerY,

                    side *

                        (depth / 2 + 0.002)

                );

                dummy.rotation.set(

                    0,

                    side < 0

                        ? Math.PI

                        : 0,

                    0

                );

                dummy.updateMatrix();

                slats.setMatrixAt(

                    cursor,

                    dummy.matrix

                );

                const shade =

                    this.range(

                        random,

                        0.89,

                        1

                    );

                slats.setColorAt(

                    cursor,

                    new THREE.Color(

                        shade,

                        shade,

                        shade

                    )

                );

                cursor++;

            }

            for (

                let index = 0;

                index < sideCount;

                index++

            ) {

                const totalDepth =

                    (sideCount - 1) *

                    (slatWidth + gap);

                dummy.position.set(

                    side *

                        (width / 2 + 0.002),

                    centerY,

                    -totalDepth / 2 +

                        index *

                        (slatWidth + gap)

                );

                dummy.rotation.set(

                    0,

                    side * Math.PI / 2,

                    0

                );

                dummy.updateMatrix();

                slats.setMatrixAt(

                    cursor,

                    dummy.matrix

                );

                const shade =

                    this.range(

                        random,

                        0.9,

                        1

                    );

                slats.setColorAt(

                    cursor,

                    new THREE.Color(

                        shade,

                        shade,

                        shade

                    )

                );

                cursor++;

            }

        });

        slats.instanceMatrix.needsUpdate =

            true;

        if (slats.instanceColor) {

            slats.instanceColor.needsUpdate =

                true;

        }

        slats.computeBoundingBox();

        slats.computeBoundingSphere();

        group.add(slats);

    }


    /* ======================================================
       12. BOTANICAL FORM FACTORY
    ====================================================== */

    createBotanicalForm(

        type,

        height,

        random

    ) {

        switch (type) {

            case "olive":

                return this.createOliveTree(

                    height,

                    random

                );

            case "large-leaf":

                return this.createStrelitzia(

                    height,

                    random

                );

            case "small-leaf":

                return this.createSmallLeafPlant(

                    height,

                    random

                );

            default:

                return this.createRubberPlant(

                    height,

                    random

                );

        }

    }


    /* ======================================================
       13. SHARED STEM CREATION
    ====================================================== */

    addStem(

        group,

        start,

        end,

        radius,

        name = "Natural Plant Stem"

    ) {

        const material =

            this.materials.get("plantStem");

        const stem = createCylinderBetween(

            this.geometry,

            material,

            start,

            end,

            radius,

            {

                name,

                segments:

                    this.quality === "low"

                        ? 6

                        : 10,

                castShadow:

                    this.quality !== "low"

            }

        );

        group.add(stem);

        return stem;

    }


    /* ======================================================
       14. LEAF INSTANCE TRANSFORMS
    ====================================================== */

    createLeafTransform(

        origin,

        direction,

        scale,

        color,

        roll = 0,

        widthScale = 1

    ) {

        const position =

            origin instanceof THREE.Vector3

                ? origin.clone()

                : new THREE.Vector3(

                    ...origin

                );

        const vector =

            direction instanceof THREE.Vector3

                ? direction.clone()

                : new THREE.Vector3(

                    ...direction

                );

        if (vector.lengthSq() < 0.000001) {

            vector.set(0, 1, 0);

        }

        vector.normalize();

        const quaternion =

            new THREE.Quaternion()

                .setFromUnitVectors(

                    new THREE.Vector3(

                        0,

                        1,

                        0

                    ),

                    vector

                );

        const twist =

            new THREE.Quaternion()

                .setFromAxisAngle(

                    new THREE.Vector3(

                        0,

                        1,

                        0

                    ),

                    roll

                );

        quaternion.multiply(twist);

        return {

            position,

            quaternion,

            scale: new THREE.Vector3(

                scale * widthScale,

                scale,

                scale

            ),

            color: new THREE.Color(

                color

            )

        };

    }


    /* ======================================================
       15. INSTANCED FOLIAGE

       All leaves of a plant are rendered using
       a single instanced mesh instead of individual
       mesh draw calls.
    ====================================================== */

    createFoliageMesh(

        type,

        transforms

    ) {

        if (!transforms.length) {

            return null;

        }

        const mesh = new THREE.InstancedMesh(

            this.getLeafGeometry(type),

            this.getLeafMaterial(type),

            transforms.length

        );

        mesh.name =

            `${type} Instanced Foliage`;

        mesh.castShadow =

            this.quality !== "low";

        mesh.receiveShadow = true;

        const matrix = new THREE.Matrix4();

        transforms.forEach(

            (transform, index) => {

                matrix.compose(

                    transform.position,

                    transform.quaternion,

                    transform.scale

                );

                mesh.setMatrixAt(

                    index,

                    matrix

                );

                mesh.setColorAt(

                    index,

                    transform.color

                );

            }

        );

        mesh.instanceMatrix.needsUpdate =

            true;

        if (mesh.instanceColor) {

            mesh.instanceColor.needsUpdate =

                true;

        }

        mesh.computeBoundingBox();

        mesh.computeBoundingSphere();

        this.totalLeaves +=

            transforms.length;

        return mesh;

    }


    /* ======================================================
       16. FICUS ELASTICA

       Broad leaves arranged around natural stems,
       with a slightly asymmetrical silhouette.
    ====================================================== */

    createRubberPlant(height, random) {

        const type = "rubber-plant";

        const species = this.getSpecies(type);

        const group = createGroup(

            "Ficus Elastica"

        );

        const transforms = [];

        const branchCount = Math.max(

            4,

            Math.round(

                species.branchCount *

                this.getDetailMultiplier()

            )

        );

        const mainHeight =

            height * 0.8;

        const leanX =

            this.range(

                random,

                -0.07,

                0.07

            );

        this.addStem(

            group,

            [0, 0, 0],

            [

                leanX,

                mainHeight,

                0.025

            ],

            species.trunkRadius,

            "Ficus Main Stem"

        );

        for (

            let branch = 0;

            branch < branchCount;

            branch++

        ) {

            const fraction =

                branch /

                Math.max(1, branchCount - 1);

            const angle =

                branch *

                Math.PI *

                2 /

                branchCount +

                this.range(

                    random,

                    -0.2,

                    0.2

                );

            const startY =

                height *

                (0.25 + fraction * 0.46);

            const radius =

                species.foliageWidth *

                this.range(

                    random,

                    0.45,

                    0.85

                );

            const start =

                new THREE.Vector3(

                    leanX * fraction,

                    startY,

                    0

                );

            const end =

                new THREE.Vector3(

                    Math.cos(angle) *

                        radius,

                    Math.min(

                        height * 0.87,

                        startY +

                            height *

                            this.range(

                                random,

                                0.11,

                                0.24

                            )

                    ),

                    Math.sin(angle) *

                        radius

                );

            this.addStem(

                group,

                start,

                end,

                0.0075,

                "Ficus Side Stem"

            );

            const leaves = Math.max(

                3,

                Math.round(

                    species.leavesPerBranch *

                    this.getDetailMultiplier()

                )

            );

            for (

                let index = 0;

                index < leaves;

                index++

            ) {

                const progress =

                    (index + 1) /

                    (leaves + 1);

                const origin =

                    start.clone().lerp(

                        end,

                        progress

                    );

                const leafAngle =

                    angle +

                    (index % 2 === 0

                        ? 0.85

                        : -0.85) +

                    this.range(

                        random,

                        -0.25,

                        0.25

                    );

                const direction =

                    new THREE.Vector3(

                        Math.cos(leafAngle),

                        this.range(

                            random,

                            0.1,

                            0.52

                        ),

                        Math.sin(leafAngle)

                    );

                transforms.push(

                    this.createLeafTransform(

                        origin,

                        direction,

                        this.range(

                            random,

                            0.75,

                            1.14

                        ) *

                        Math.min(

                            1,

                            height / 1.1

                        ),

                        this.choose(

                            random,

                            species.leafColors

                        ),

                        this.range(

                            random,

                            -0.35,

                            0.35

                        ),

                        this.range(

                            random,

                            0.85,

                            1.15

                        )

                    )

                );

            }

        }


        /* ----------------------------------------------
           Younger upright leaves at the crown
        ---------------------------------------------- */

        for (

            let index = 0;

            index < 3;

            index++

        ) {

            const angle =

                index * Math.PI * 2 / 3;

            transforms.push(

                this.createLeafTransform(

                    [

                        leanX,

                        mainHeight * 0.94,

                        0.025

                    ],

                    [

                        Math.cos(angle) * 0.4,

                        0.85,

                        Math.sin(angle) * 0.4

                    ],

                    0.68 *

                        Math.min(

                            1,

                            height / 1.1

                        ),

                    "#748463",

                    angle * 0.15

                )

            );

        }

        const foliage =

            this.createFoliageMesh(

                type,

                transforms

            );

        if (foliage) {

            group.add(foliage);

        }

        return group;

    }


    /* ======================================================
       17. STRELITZIA

       Tall, architectural stems and large tropical
       leaves inspired by the plants in the moodboard.
    ====================================================== */

    createStrelitzia(height, random) {

        const type = "large-leaf";

        const species =

            this.getSpecies(type);

        const group = createGroup(

            "Architectural Strelitzia"

        );

        const transforms = [];

        const stemCount = Math.max(

            5,

            Math.round(

                species.branchCount *

                this.getDetailMultiplier()

            )

        );

        for (

            let index = 0;

            index < stemCount;

            index++

        ) {

            const angle =

                index *

                    Math.PI *

                    2 /

                    stemCount +

                this.range(

                    random,

                    -0.25,

                    0.25

                );

            const spread =

                this.range(

                    random,

                    0.18,

                    0.57

                );

            const leafScale =

                this.range(

                    random,

                    0.72,

                    1.03

                ) *

                Math.min(

                    1,

                    height / 1.35

                );

            const stemHeight =

                height *

                this.range(

                    random,

                    0.48,

                    0.7

                );

            const start =

                new THREE.Vector3(

                    Math.cos(angle) * 0.07,

                    0,

                    Math.sin(angle) * 0.07

                );

            const middle =

                new THREE.Vector3(

                    Math.cos(angle) *

                        spread * 0.35,

                    stemHeight * 0.55,

                    Math.sin(angle) *

                        spread * 0.35

                );

            const end =

                new THREE.Vector3(

                    Math.cos(angle) *

                        spread,

                    stemHeight,

                    Math.sin(angle) *

                        spread

                );

            this.addStem(

                group,

                start,

                middle,

                0.014,

                "Strelitzia Lower Stem"

            );

            this.addStem(

                group,

                middle,

                end,

                0.011,

                "Strelitzia Upper Stem"

            );

            const upward =

                this.range(

                    random,

                    0.45,

                    1.05

                );

            const direction =

                new THREE.Vector3(

                    Math.cos(angle) * 0.7,

                    upward,

                    Math.sin(angle) * 0.7

                );

            transforms.push(

                this.createLeafTransform(

                    end,

                    direction,

                    leafScale,

                    this.choose(

                        random,

                        species.leafColors

                    ),

                    this.range(

                        random,

                        -0.42,

                        0.42

                    )

                )

            );

        }

        const foliage =

            this.createFoliageMesh(

                type,

                transforms

            );

        if (foliage) {

            group.add(foliage);

        }

        return group;

    }


    /* ======================================================
       18. OLIVE TREE

       Fine, silvery green foliage and a branching
       natural trunk create a softer organic form.
    ====================================================== */

    createOliveTree(height, random) {

        const type = "olive";

        const species =

            this.getSpecies(type);

        const group = createGroup(

            "Natural Olive Tree"

        );

        const transforms = [];

        const trunkBend =

            this.range(

                random,

                -0.12,

                0.12

            );

        const trunkPoints = [

            new THREE.Vector3(0, 0, 0),

            new THREE.Vector3(

                trunkBend * 0.3,

                height * 0.26,

                0.015

            ),

            new THREE.Vector3(

                trunkBend,

                height * 0.5,

                -0.04

            ),

            new THREE.Vector3(

                trunkBend * 0.7,

                height * 0.67,

                0.01

            )

        ];

        for (

            let index = 0;

            index < trunkPoints.length - 1;

            index++

        ) {

            this.addStem(

                group,

                trunkPoints[index],

                trunkPoints[index + 1],

                species.trunkRadius *

                    (1 - index * 0.19),

                "Olive Tree Trunk"

            );

        }

        const branchCount = Math.max(

            6,

            Math.round(

                species.branchCount *

                this.getDetailMultiplier()

            )

        );

        const leavesPerBranch = Math.max(

            10,

            Math.round(

                species.leavesPerBranch *

                this.getDetailMultiplier()

            )

        );

        for (

            let index = 0;

            index < branchCount;

            index++

        ) {

            const angle =

                index * 2.39996323;

            const spread =

                this.range(

                    random,

                    0.33,

                    0.73

                );

            const startY =

                height *

                this.range(

                    random,

                    0.48,

                    0.69

                );

            const start =

                new THREE.Vector3(

                    trunkBend * 0.7,

                    startY,

                    0

                );

            const end =

                new THREE.Vector3(

                    Math.cos(angle) *

                        spread,

                    height *

                        this.range(

                            random,

                            0.74,

                            0.95

                        ),

                    Math.sin(angle) *

                        spread

                );

            this.addStem(

                group,

                start,

                end,

                this.range(

                    random,

                    0.006,

                    0.011

                ),

                "Olive Tree Branch"

            );


            /* ------------------------------------------
               Smaller branches within the crown
            ------------------------------------------ */

            for (

                let branch = 0;

                branch < 3;

                branch++

            ) {

                const point =

                    start.clone().lerp(

                        end,

                        0.55 + branch * 0.15

                    );

                const branchAngle =

                    angle +

                    (

                        branch - 1

                    ) * 0.8;

                const twigEnd =

                    point.clone().add(

                        new THREE.Vector3(

                            Math.cos(branchAngle) *

                                0.15,

                            this.range(

                                random,

                                0.08,

                                0.19

                            ),

                            Math.sin(branchAngle) *

                                0.15

                        )

                    );

                this.addStem(

                    group,

                    point,

                    twigEnd,

                    0.0035,

                    "Olive Tree Twig"

                );

            }


            /* ------------------------------------------
               Fine leaf clusters
            ------------------------------------------ */

            for (

                let leaf = 0;

                leaf < leavesPerBranch;

                leaf++

            ) {

                const fraction =

                    this.range(

                        random,

                        0.4,

                        1

                    );

                const origin =

                    start.clone().lerp(

                        end,

                        fraction

                    );

                origin.x +=

                    this.range(

                        random,

                        -0.13,

                        0.13

                    );

                origin.y +=

                    this.range(

                        random,

                        -0.06,

                        0.14

                    );

                origin.z +=

                    this.range(

                        random,

                        -0.13,

                        0.13

                    );

                const leafAngle =

                    this.range(

                        random,

                        0,

                        Math.PI * 2

                    );

                const direction =

                    new THREE.Vector3(

                        Math.cos(leafAngle),

                        this.range(

                            random,

                            -0.2,

                            0.75

                        ),

                        Math.sin(leafAngle)

                    );

                transforms.push(

                    this.createLeafTransform(

                        origin,

                        direction,

                        this.range(

                            random,

                            0.7,

                            1.28

                        ),

                        this.choose(

                            random,

                            species.leafColors

                        ),

                        this.range(

                            random,

                            -0.7,

                            0.7

                        )

                    )

                );

            }

        }

        const foliage =

            this.createFoliageMesh(

                type,

                transforms

            );

        if (foliage) {

            group.add(foliage);

        }

        return group;

    }


    /* ======================================================
       19. SMALL LEAF INDOOR PLANT
    ====================================================== */

    createSmallLeafPlant(height, random) {

        const type = "small-leaf";

        const species =

            this.getSpecies(type);

        const group = createGroup(

            "Natural Small Leaf Plant"

        );

        const transforms = [];

        const branchCount = Math.max(

            5,

            Math.round(

                species.branchCount *

                this.getDetailMultiplier()

            )

        );

        for (

            let index = 0;

            index < branchCount;

            index++

        ) {

            const angle =

                index *

                Math.PI *

                2 /

                branchCount;

            const spread =

                this.range(

                    random,

                    0.2,

                    0.4

                );

            const start =

                new THREE.Vector3(

                    Math.cos(angle) * 0.045,

                    0,

                    Math.sin(angle) * 0.045

                );

            const end =

                new THREE.Vector3(

                    Math.cos(angle) *

                        spread,

                    height *

                        this.range(

                            random,

                            0.62,

                            0.94

                        ),

                    Math.sin(angle) *

                        spread

                );

            this.addStem(

                group,

                start,

                end,

                0.007,

                "Small Leaf Branch"

            );

            const leafCount = Math.max(

                4,

                Math.round(

                    species.leavesPerBranch *

                    this.getDetailMultiplier()

                )

            );

            for (

                let leaf = 0;

                leaf < leafCount;

                leaf++

            ) {

                const fraction =

                    (leaf + 1) /

                    (leafCount + 1);

                const origin =

                    start.clone().lerp(

                        end,

                        fraction

                    );

                const leafAngle =

                    angle +

                    (

                        leaf % 2 === 0

                            ? 0.75

                            : -0.75

                    );

                transforms.push(

                    this.createLeafTransform(

                        origin,

                        [

                            Math.cos(leafAngle),

                            this.range(

                                random,

                                0.15,

                                0.65

                            ),

                            Math.sin(leafAngle)

                        ],

                        this.range(

                            random,

                            0.7,

                            1.18

                        ),

                        this.choose(

                            random,

                            species.leafColors

                        ),

                        this.range(

                            random,

                            -0.3,

                            0.3

                        )

                    )

                );

            }

        }

        const foliage =

            this.createFoliageMesh(

                type,

                transforms

            );

        if (foliage) {

            group.add(foliage);

        }

        return group;

    }


    /* ======================================================
       20. EXTERIOR GREENERY

       Restrained natural planting outside the
       large eastern windows.
    ====================================================== */

    buildExteriorPlants() {

        if (!this.architecture) {

            return;

        }

        const anchorIds = [

            "exterior-planter-8.7",

            "exterior-planter-1.3",

            "exterior-planter--6.2"

        ];

        anchorIds.forEach((id, index) => {

            const anchor =

                this.architecture.getAnchor(id);

            if (!anchor) {

                return;

            }

            const random =

                createSeededRandom(

                    8031 + index * 117

                );

            const plant =

                this.createSmallLeafPlant(

                    0.7 + index * 0.1,

                    random

                );

            plant.name =

                `Exterior Botanical Element ${index + 1}`;

            plant.position.copy(anchor);

            this.root.add(plant);

            this.plants.push(plant);

        });

    }


    /* ======================================================
       21. COLLISION REGISTRATION
    ====================================================== */

    registerCollider(

        id,

        position,

        width,

        depth

    ) {

        this.colliders.push({

            id,

            type: "plant",

            x: position[0],

            z: position[2],

            width,

            depth,

            rotation: 0,

            ...createFloorBounds(

                position[0],

                position[2],

                width,

                depth

            )

        });

    }

    getColliders() {

        return this.colliders.map(collider => ({

            ...collider

        }));

    }


    /* ======================================================
       22. PLANT ACCESS
    ====================================================== */

    getRoot() {

        return this.root;

    }

    getPlants() {

        return [

            ...this.plants

        ];

    }

    getStatistics() {

        let meshes = 0;

        let instances = 0;

        this.root.traverse(object => {

            if (object.isMesh) {

                meshes++;

            }

            if (object.isInstancedMesh) {

                instances += object.count;

            }

        });

        return {

            plants:

                this.plants.length,

            leaves:

                this.totalLeaves,

            meshes,

            instances,

            colliders:

                this.colliders.length

        };

    }


    /* ======================================================
       23. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.root.removeFromParent();

        this.root.clear();

        this.plants.length = 0;

        this.colliders.length = 0;

        this.leafGeometries.clear();

        this.leafMaterials.clear();

        this.totalLeaves = 0;

        this.initialized = false;

    }

}


/* ==========================================================
   24. PLANT FACTORY
========================================================== */

export function createStorePlants(

    options = {}

) {

    const plants =

        new StorePlants(options);

    return plants.build();

}


/* ==========================================================
   END OF NATURAL PLANTS AND WOODEN PLANTERS
========================================================== */

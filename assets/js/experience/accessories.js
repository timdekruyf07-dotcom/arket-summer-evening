/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   SEASONAL ACCESSORIES
========================================================== */

import * as THREE from "three";

import {

    ACCESSORY_DISPLAYS

} from "../config.js";

import {

    createGroup,

    createMesh,

    createBoxMesh,

    createRoundedBoxMesh,

    createCylinderBetween,

    createRoundedPlatformGeometry

} from "./geometry.js";


/* ==========================================================
   01. ACCESSORY COLOUR PALETTE
========================================================== */

const ACCESSORY_COLORS = {

    leatherBrown: "#795c42",

    leatherBlack: "#34352e",

    leatherTaupe: "#a18a70",

    leatherCream: "#d8cbb5",

    leatherOlive: "#77775a",

    canvas: "#ded6c5",

    cream: "#eee9dc",

    rose: "#b99289",

    olive: "#777b61",

    brown: "#8e7257",

    dark: "#3d4035",

    sole: "#84715b",

    lens: "#514b3c",

    frame: "#76583b",

    hardware: "#b6a384"

};


/* ==========================================================
   02. ACCESSORY CONTROLLER
========================================================== */

export class StoreAccessories {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.furniture = options.furniture;

        this.quality =

            options.quality || "medium";

        this.root = createGroup(

            "ARKET Seasonal Accessories"

        );

        this.objects = [];

        this.materialCache = new Map();

        this.initialized = false;

        this.destroyed = false;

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

        this.scene?.add(this.root);

        this.populateDisplays();

        this.initialized = true;

        return this;

    }


    /* ======================================================
       04. ACCESSORY MATERIALS
    ====================================================== */

    getLeather(color) {

        const key = `leather:${color}`;

        if (this.materialCache.has(key)) {

            return this.materialCache.get(key);

        }

        const material = this.materials.clone(

            "leather",

            {

                color,

                roughness: 0.69,

                metalness: 0

            }

        );

        if (this.quality !== "low") {

            material.bumpMap =

                this.materials.getBumpTexture(

                    "leather"

                );

            material.bumpScale = 0.0007;

        }

        this.materialCache.set(

            key,

            material

        );

        return material;

    }

    getTextile(color) {

        const key = `textile:${color}`;

        if (this.materialCache.has(key)) {

            return this.materialCache.get(key);

        }

        const material =

            this.materials.getGarmentMaterial(

                color,

                "accessory"

            );

        this.materialCache.set(

            key,

            material

        );

        return material;

    }

    getHardware() {

        const key = "accessory-hardware";

        if (this.materialCache.has(key)) {

            return this.materialCache.get(key);

        }

        const material = this.materials.clone(

            "brushedMetal",

            {

                color:

                    ACCESSORY_COLORS.hardware,

                metalness: 0.75,

                roughness: 0.4

            }

        );

        this.materialCache.set(

            key,

            material

        );

        return material;

    }


    /* ======================================================
       05. POPULATE DISPLAY SURFACES
    ====================================================== */

    populateDisplays() {

        if (!this.furniture) {

            return;

        }

        ACCESSORY_DISPLAYS.forEach(config => {

            const anchors =

                this.furniture.getDisplayAnchors(

                    config.id

                );

            if (!anchors.length) {

                return;

            }

            const items =

                config.items || [];

            if (!items.length) {

                return;

            }

            /*
               Not every shelf position is filled.

               Empty areas allow the objects to stand
               out and preserve an editorial quality.
            */

            const itemCount = Math.min(

                items.length,

                anchors.length

            );

            for (

                let index = 0;

                index < itemCount;

                index++

            ) {

                const anchor =

                    anchors[index];

                const type =

                    items[index];

                const object =

                    this.createAccessory(

                        type,

                        index,

                        config.id

                    );

                if (!object) {

                    continue;

                }

                object.rotation.y =

                    index % 2 === 0

                        ? 0.12

                        : -0.1;

                object.userData.interactionId =

                    "accessories";

                anchor.add(object);

                this.objects.push(object);

            }

        });

    }


    /* ======================================================
       06. ACCESSORY FACTORY
    ====================================================== */

    createAccessory(

        type,

        variation = 0,

        displayId = ""

    ) {

        switch (type) {

            case "handbag":

                return variation % 2 === 0

                    ? this.createLeatherHandbag({

                        color:

                            variation === 0

                                ? ACCESSORY_COLORS.leatherBrown

                                : ACCESSORY_COLORS.leatherOlive

                    })

                    : this.createCanvasTote({

                        color:

                            ACCESSORY_COLORS.canvas

                    });

            case "shoes":

                return this.createShoePair({

                    color:

                        ACCESSORY_COLORS.leatherBlack

                });

            case "folded-clothing":

                return this.createFoldedClothingStack({

                    colors: [

                        ACCESSORY_COLORS.cream,

                        ACCESSORY_COLORS.rose,

                        ACCESSORY_COLORS.olive

                    ]

                });

            case "sunglasses":

                return this.createSunglasses();

            case "amber-vase":

                return this.furniture.createAmberVase({

                    height: 0.3,

                    radius: 0.14

                });

            case "ceramics":

                return this.createCeramicComposition();

            case "wallet":

                return this.createWallet();

            case "belt":

                return this.createRolledBelt();

            case "scarf":

                return this.createFoldedScarf();

            default:

                return null;

        }

    }


    /* ======================================================
       07. LEATHER HANDBAG

       A sculptural handbag with a soft leather body,
       stitched front flap, minimal hardware and
       curved carrying handles.
    ====================================================== */

    createLeatherHandbag({

        width = 0.31,

        height = 0.23,

        depth = 0.12,

        color = ACCESSORY_COLORS.leatherBrown

    } = {}) {

        const group = createGroup(

            "Seasonal Leather Handbag"

        );

        const leather =

            this.getLeather(color);

        const hardware =

            this.getHardware();


        /* ----------------------------------------------
           Structured leather bag body
        ---------------------------------------------- */

        const body = createRoundedBoxMesh(

            this.geometry,

            leather,

            width,

            height,

            depth,

            0.035,

            [

                0,

                height / 2,

                0

            ],

            {

                name: "Leather Handbag Body",

                segments: 4

            }

        );

        group.add(body);


        /* ----------------------------------------------
           Front flap
        ---------------------------------------------- */

        const flap = createRoundedBoxMesh(

            this.geometry,

            leather,

            width * 0.93,

            height * 0.45,

            0.022,

            0.018,

            [

                0,

                height * 0.75,

                depth / 2 - 0.002

            ],

            {

                name:

                    "Soft Folded Leather Flap",

                segments: 3

            }

        );

        group.add(flap);


        /* ----------------------------------------------
           Minimal metal fastening
        ---------------------------------------------- */

        const fastening = createRoundedBoxMesh(

            this.geometry,

            hardware,

            0.035,

            0.028,

            0.012,

            0.005,

            [

                0,

                height * 0.53,

                depth / 2 + 0.014

            ],

            {

                name:

                    "Brushed Metal Bag Fastening",

                castShadow: false

            }

        );

        group.add(fastening);


        /* ----------------------------------------------
           Leather handles
        ---------------------------------------------- */

        [

            -depth * 0.29,

            depth * 0.29

        ].forEach((z, index) => {

            const points = [

                new THREE.Vector3(

                    -width * 0.28,

                    height - 0.025,

                    z

                ),

                new THREE.Vector3(

                    -width * 0.31,

                    height + 0.06,

                    z

                ),

                new THREE.Vector3(

                    0,

                    height + 0.115,

                    z

                ),

                new THREE.Vector3(

                    width * 0.31,

                    height + 0.06,

                    z

                ),

                new THREE.Vector3(

                    width * 0.28,

                    height - 0.025,

                    z

                )

            ];

            const curve =

                new THREE.CatmullRomCurve3(

                    points

                );

            group.add(

                createMesh(

                    this.geometry.tube(

                        curve,

                        0.008,

                        32

                    ),

                    leather,

                    {

                        name:

                            `Leather Carry Handle ${index + 1}`

                    }

                )

            );

        });


        /* ----------------------------------------------
           Handle attachment tabs
        ---------------------------------------------- */

        [-1, 1].forEach(side => {

            [-1, 1].forEach(front => {

                group.add(

                    createRoundedBoxMesh(

                        this.geometry,

                        leather,

                        0.025,

                        0.065,

                        0.008,

                        0.004,

                        [

                            side * width * 0.28,

                            height * 0.85,

                            front * depth / 2

                        ],

                        {

                            name:

                                "Leather Handle Attachment",

                            castShadow: false

                        }

                    )

                );

            });

        });

        return group;

    }


    /* ======================================================
       08. CANVAS TOTE BAG
    ====================================================== */

    createCanvasTote({

        width = 0.32,

        height = 0.33,

        depth = 0.105,

        color = ACCESSORY_COLORS.canvas

    } = {}) {

        const group = createGroup(

            "Natural Canvas Tote Bag"

        );

        const fabric =

            this.getTextile(color);

        const handleMaterial =

            this.getLeather(

                ACCESSORY_COLORS.leatherTaupe

            );

        const profile = new THREE.Shape();

        profile.moveTo(

            -width * 0.43,

            0

        );

        profile.lineTo(

            width * 0.43,

            0

        );

        profile.quadraticCurveTo(

            width * 0.48,

            height * 0.45,

            width / 2,

            height

        );

        profile.lineTo(

            -width / 2,

            height

        );

        profile.quadraticCurveTo(

            -width * 0.48,

            height * 0.45,

            -width * 0.43,

            0

        );

        profile.closePath();

        const geometry =

            new THREE.ExtrudeGeometry(

                profile,

                {

                    depth,

                    bevelEnabled: true,

                    bevelSize: 0.012,

                    bevelThickness: 0.012,

                    bevelSegments: 2,

                    curveSegments: 10

                }

            );

        geometry.translate(

            0,

            0,

            -depth / 2

        );

        geometry.computeVertexNormals();

        this.geometry.register(geometry);

        group.add(

            createMesh(

                geometry,

                fabric,

                {

                    name:

                        "Natural Canvas Bag Body"

                }

            )

        );

        [-1, 1].forEach(side => {

            const z =

                side * depth * 0.36;

            const curve =

                new THREE.CatmullRomCurve3([

                    new THREE.Vector3(

                        -width * 0.28,

                        height - 0.025,

                        z

                    ),

                    new THREE.Vector3(

                        -width * 0.32,

                        height + 0.09,

                        z

                    ),

                    new THREE.Vector3(

                        0,

                        height + 0.16,

                        z

                    ),

                    new THREE.Vector3(

                        width * 0.32,

                        height + 0.09,

                        z

                    ),

                    new THREE.Vector3(

                        width * 0.28,

                        height - 0.025,

                        z

                    )

                ]);

            group.add(

                createMesh(

                    this.geometry.tube(

                        curve,

                        0.0065,

                        32

                    ),

                    handleMaterial,

                    {

                        name:

                            "Natural Tote Carry Handle"

                    }

                )

            );

        });

        return group;

    }


    /* ======================================================
       09. MINIMAL LEATHER SHOE
    ====================================================== */

    createShoe({

        color = ACCESSORY_COLORS.leatherBlack

    } = {}) {

        const group = createGroup(

            "Minimal Leather Loafer"

        );

        const leather =

            this.getLeather(color);

        const soleMaterial =

            this.getLeather(

                ACCESSORY_COLORS.sole

            );


        /* ----------------------------------------------
           Rounded shoe sole
        ---------------------------------------------- */

        const sole = createMesh(

            createRoundedPlatformGeometry(

                this.geometry,

                0.28,

                0.105,

                0.016,

                0.046,

                0.004

            ),

            soleMaterial,

            {

                name:

                    "Rounded Leather Shoe Sole",

                position: [

                    0,

                    0.004,

                    0

                ]

            }

        );

        group.add(sole);


        /* ----------------------------------------------
           Shaped leather upper
        ---------------------------------------------- */

        const upperGeometry =

            this.geometry.getCached(

                "accessory-loafer-upper",

                () => {

                    const shape =

                        new THREE.Shape();

                    shape.moveTo(

                        -0.129,

                        0.018

                    );

                    shape.lineTo(

                        0.129,

                        0.018

                    );

                    shape.quadraticCurveTo(

                        0.14,

                        0.035,

                        0.12,

                        0.052

                    );

                    shape.quadraticCurveTo(

                        0.065,

                        0.075,

                        0.025,

                        0.075

                    );

                    shape.lineTo(

                        -0.035,

                        0.06

                    );

                    shape.lineTo(

                        -0.075,

                        0.083

                    );

                    shape.quadraticCurveTo(

                        -0.11,

                        0.095,

                        -0.13,

                        0.069

                    );

                    shape.closePath();

                    const geometry =

                        new THREE.ExtrudeGeometry(

                            shape,

                            {

                                depth: 0.078,

                                bevelEnabled: true,

                                bevelSize: 0.009,

                                bevelThickness: 0.009,

                                bevelSegments: 3,

                                curveSegments: 12

                            }

                        );

                    geometry.translate(

                        0,

                        0,

                        -0.039

                    );

                    geometry.computeVertexNormals();

                    return geometry;

                }

            );

        group.add(

            createMesh(

                upperGeometry,

                leather,

                {

                    name:

                        "Sculpted Leather Shoe Upper"

                }

            )

        );


        /* ----------------------------------------------
           Dark recessed opening representation
        ---------------------------------------------- */

        const opening =

            createRoundedBoxMesh(

                this.geometry,

                this.getLeather("#24251f"),

                0.085,

                0.006,

                0.057,

                0.003,

                [

                    -0.077,

                    0.085,

                    0

                ],

                {

                    name:

                        "Dark Leather Shoe Inset",

                    castShadow: false

                }

            );

        group.add(opening);


        /* ----------------------------------------------
           Loafer strap
        ---------------------------------------------- */

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                leather,

                0.045,

                0.012,

                0.093,

                0.005,

                [

                    0.025,

                    0.078,

                    0

                ],

                {

                    name:

                        "Minimal Leather Loafer Strap"

                }

            )

        );

        return group;

    }


    /* ======================================================
       10. DISPLAYED SHOE PAIR
    ====================================================== */

    createShoePair(options = {}) {

        const group = createGroup(

            "Displayed Leather Footwear"

        );

        const left = this.createShoe(

            options

        );

        const right = this.createShoe(

            options

        );

        left.position.set(

            -0.025,

            0,

            -0.067

        );

        right.position.set(

            0.025,

            0,

            0.067

        );

        left.rotation.y = 0.06;

        right.rotation.y = -0.04;

        group.rotation.y = -Math.PI / 2;

        group.add(

            left,

            right

        );

        return group;

    }


    /* ======================================================
       11. FOLDED CLOTHING
    ====================================================== */

    createFoldedGarment({

        width = 0.28,

        depth = 0.21,

        thickness = 0.045,

        color = ACCESSORY_COLORS.cream

    } = {}) {

        const group = createGroup(

            "Folded Natural Fabric"

        );

        const material =

            this.getTextile(color);

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                material,

                width,

                thickness,

                depth,

                0.02,

                [

                    0,

                    thickness / 2,

                    0

                ],

                {

                    name:

                        "Folded Garment Main Fabric",

                    segments: 3

                }

            )

        );

        const fold = createRoundedBoxMesh(

            this.geometry,

            material,

            width * 0.88,

            thickness * 0.4,

            depth * 0.24,

            0.008,

            [

                0,

                thickness * 0.82,

                depth * 0.34

            ],

            {

                name:

                    "Folded Fabric Edge",

                castShadow: false

            }

        );

        group.add(fold);

        return group;

    }


    /* ======================================================
       12. CURATED FOLDED CLOTHING STACK
    ====================================================== */

    createFoldedClothingStack({

        colors = [

            ACCESSORY_COLORS.cream,

            ACCESSORY_COLORS.olive,

            ACCESSORY_COLORS.rose

        ]

    } = {}) {

        const group = createGroup(

            "Curated Folded Clothing Stack"

        );

        const thickness = 0.042;

        colors.forEach((color, index) => {

            const garment =

                this.createFoldedGarment({

                    width:

                        0.28 - index * 0.01,

                    depth:

                        0.22 - index * 0.005,

                    thickness,

                    color

                });

            garment.position.set(

                index % 2 === 0

                    ? 0

                    : 0.006,

                index * thickness,

                0

            );

            garment.rotation.y =

                index * 0.018;

            group.add(garment);

        });

        return group;

    }


    /* ======================================================
       13. MINIMAL SUNGLASSES
    ====================================================== */

    createSunglasses() {

        const group = createGroup(

            "Minimal Amber Sunglasses"

        );

        const frame =

            this.getLeather(

                ACCESSORY_COLORS.frame

            );

        const lens =

            this.materials.clone("glass", {

                color:

                    ACCESSORY_COLORS.lens,

                transparent: true,

                opacity: 0.72,

                depthWrite: false,

                roughness: 0.18

            });

        if ("transmission" in lens) {

            lens.transmission = 0;

        }

        [-1, 1].forEach(side => {

            const x = side * 0.037;

            const rim = createMesh(

                this.geometry.torus(

                    0.028,

                    0.003

                ),

                frame,

                {

                    name: "Sunglasses Frame",

                    position: [x, 0, 0],

                    scale: [

                        1.15,

                        0.85,

                        1

                    ],

                    castShadow: false

                }

            );

            const glass = createMesh(

                this.geometry.sphere(

                    0.026,

                    20

                ),

                lens,

                {

                    name: "Tinted Sunglasses Lens",

                    position: [x, 0, 0],

                    scale: [

                        1.17,

                        0.87,

                        0.07

                    ],

                    castShadow: false

                }

            );

            group.add(

                rim,

                glass

            );

        });

        group.add(

            createCylinderBetween(

                this.geometry,

                frame,

                [-0.008, 0.007, 0],

                [0.008, 0.007, 0],

                0.0025,

                {

                    castShadow: false

                }

            )

        );

        [-1, 1].forEach(side => {

            group.add(

                createCylinderBetween(

                    this.geometry,

                    frame,

                    [

                        side * 0.067,

                        0.004,

                        0

                    ],

                    [

                        side * 0.025,

                        0.015,

                        -0.09

                    ],

                    0.0025,

                    {

                        castShadow: false

                    }

                )

            );

        });

        const display = createGroup(

            "Folded Sunglasses Display"

        );

        group.rotation.x =

            -Math.PI / 2;

        group.position.set(

            0,

            0.027,

            0

        );

        display.add(group);

        return display;

    }


    /* ======================================================
       14. MINIMAL LEATHER WALLET
    ====================================================== */

    createWallet({

        color = ACCESSORY_COLORS.leatherTaupe

    } = {}) {

        const group = createGroup(

            "Minimal Leather Wallet"

        );

        const leather =

            this.getLeather(color);

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                leather,

                0.125,

                0.025,

                0.087,

                0.01,

                [0, 0.0125, 0],

                {

                    name:

                        "Leather Wallet Body"

                }

            ),

            createRoundedBoxMesh(

                this.geometry,

                leather,

                0.118,

                0.006,

                0.045,

                0.002,

                [

                    0,

                    0.027,

                    0.02

                ],

                {

                    name:

                        "Leather Wallet Overlap"

                }

            )

        );

        return group;

    }


    /* ======================================================
       15. ROLLED LEATHER BELT
    ====================================================== */

    createRolledBelt({

        color = ACCESSORY_COLORS.leatherBrown

    } = {}) {

        const group = createGroup(

            "Rolled Leather Belt"

        );

        const leather =

            this.getLeather(color);

        const spiral = [];

        const turns = 2.4;

        for (

            let index = 0;

            index <= 100;

            index++

        ) {

            const progress = index / 100;

            const angle =

                progress *

                turns *

                Math.PI * 2;

            const radius =

                0.035 +

                progress * 0.035;

            spiral.push(

                new THREE.Vector3(

                    Math.cos(angle) *

                        radius,

                    0.015,

                    Math.sin(angle) *

                        radius

                )

            );

        }

        const curve =

            new THREE.CatmullRomCurve3(

                spiral

            );

        const belt = createMesh(

            this.geometry.tube(

                curve,

                0.009,

                100

            ),

            leather,

            {

                name:

                    "Rolled Leather Strap"

            }

        );

        group.add(belt);

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                this.getHardware(),

                0.041,

                0.015,

                0.032,

                0.004,

                [

                    0.077,

                    0.017,

                    0

                ],

                {

                    name:

                        "Brushed Belt Buckle"

                }

            )

        );

        return group;

    }


    /* ======================================================
       16. FOLDED LINEN SCARF
    ====================================================== */

    createFoldedScarf({

        color = ACCESSORY_COLORS.rose

    } = {}) {

        const group = createGroup(

            "Soft Folded Linen Scarf"

        );

        const fabric =

            this.getTextile(color);

        for (

            let index = 0;

            index < 3;

            index++

        ) {

            group.add(

                createRoundedBoxMesh(

                    this.geometry,

                    fabric,

                    0.22 - index * 0.008,

                    0.016,

                    0.15,

                    0.007,

                    [

                        index * 0.005,

                        0.008 + index * 0.014,

                        0

                    ],

                    {

                        name:

                            "Folded Linen Layer"

                    }

                )

            );

        }

        return group;

    }


    /* ======================================================
       17. CERAMIC COMPOSITION
    ====================================================== */

    createCeramicComposition() {

        const group = createGroup(

            "Natural Ceramic Composition"

        );

        const large =

            this.furniture.createCeramicVase({

                height: 0.26,

                radius: 0.09,

                material: "whiteCeramic"

            });

        const small =

            this.furniture.createCeramicVase({

                height: 0.17,

                radius: 0.07,

                material: "darkCeramic"

            });

        large.position.set(

            -0.105,

            0,

            -0.015

        );

        small.position.set(

            0.105,

            0,

            0.035

        );

        group.add(

            large,

            small

        );

        return group;

    }


    /* ======================================================
       18. STATISTICS
    ====================================================== */

    getStatistics() {

        let meshes = 0;

        this.objects.forEach(object => {

            object.traverse(child => {

                if (child.isMesh) {

                    meshes++;

                }

            });

        });

        return {

            accessories:

                this.objects.length,

            meshes,

            cachedMaterials:

                this.materialCache.size

        };

    }

    getObjects() {

        return [

            ...this.objects

        ];

    }


    /* ======================================================
       19. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.objects.forEach(object => {

            object.removeFromParent();

        });

        this.objects.length = 0;

        this.materialCache.clear();

        this.root.removeFromParent();

        this.root.clear();

        this.initialized = false;

    }

}


/* ==========================================================
   20. ACCESSORY FACTORY
========================================================== */

export function createStoreAccessories(

    options = {}

) {

    const accessories =

        new StoreAccessories(options);

    return accessories.build();

}


/* ==========================================================
   END OF SEASONAL ACCESSORIES
========================================================== */

/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   SCANDINAVIAN FURNITURE AND INTERIOR DISPLAYS
========================================================== */

import * as THREE from "three";

import {

    LOUNGE_CONFIG,

    ACCESSORY_DISPLAYS,

    STORE_COLORS

} from "../config.js";

import {

    createGroup,

    createMesh,

    createBoxMesh,

    createRoundedBoxMesh,

    createRoundedPlatformGeometry,

    createCurvedSeatGeometry,

    createCylinderBetween,

    createFloorBounds

} from "./geometry.js";


/* ==========================================================
   01. STORE FURNITURE
========================================================== */

export class StoreFurniture {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.quality =

            options.quality || "medium";

        this.root = createGroup(

            "ARKET Store Furniture"

        );

        this.groups = {};

        this.colliders = [];

        this.displayAnchors = new Map();

        this.initialized = false;

        this.destroyed = false;

    }


    /* ======================================================
       02. BUILD FURNITURE
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.createGroups();

        this.buildLounge();

        this.buildAccessoryDisplays();

        this.buildDecorativeObjects();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.initialized = true;

        return this;

    }


    /* ======================================================
       03. FURNITURE GROUPS
    ====================================================== */

    createGroups() {

        const names = [

            "lounge",

            "accessories",

            "decorations"

        ];

        names.forEach(name => {

            const group = createGroup(

                `Furniture — ${name}`

            );

            this.groups[name] = group;

            this.root.add(group);

        });

    }


    /* ======================================================
       04. COLLIDER MANAGEMENT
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

            type: "furniture",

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
       05. LOUNGE ENVIRONMENT
    ====================================================== */

    buildLounge() {

        const group = this.groups.lounge;

        group.add(

            this.createSculpturalBench(

                LOUNGE_CONFIG.bench

            )

        );

        group.add(

            this.createLoungeTable(

                LOUNGE_CONFIG.table

            )

        );

        group.add(

            this.createLoungeRug(

                LOUNGE_CONFIG.rug

            )

        );

    }


    /* ======================================================
       06. SCULPTURAL GREEN DESIGN BENCH

       Local positive Z is the front of the bench.

       The curved walnut outer shell surrounds
       soft olive green upholstery.
    ====================================================== */

    createSculpturalBench(config) {

        const group = createGroup(

            "Sculptural Olive Velvet Bench",

            config.position,

            config.rotation

        );

        const wood =

            this.materials.get("walnut");

        const velvet =

            this.materials.get("velvet");

        const velvetLight =

            this.materials.clone("velvet", {

                color:

                    STORE_COLORS.velvetLight

            });

        const radius = 2.8;

        const angle = Math.asin(

            Math.min(

                0.94,

                config.width /

                (2 * (radius + 0.5))

            )

        );

        const startAngle = -angle;

        const endAngle = angle;

        const centerOffset = radius;


        /* ----------------------------------------------
           Curved wooden plinth
        ---------------------------------------------- */

        const plinthGeometry =

            createCurvedSeatGeometry(

                this.geometry,

                {

                    radius,

                    depth: 0.95,

                    thickness: 0.14,

                    startAngle,

                    endAngle,

                    bevel: 0.025

                }

            );

        const plinth = createMesh(

            plinthGeometry,

            wood,

            {

                name: "Curved Walnut Plinth",

                position: [

                    0,

                    0.07,

                    centerOffset

                ]

            }

        );

        group.add(plinth);


        /* ----------------------------------------------
           Upholstered seat foundation
        ---------------------------------------------- */

        const foundationGeometry =

            createCurvedSeatGeometry(

                this.geometry,

                {

                    radius,

                    depth: 0.98,

                    thickness: 0.12,

                    startAngle,

                    endAngle,

                    bevel: 0.04

                }

            );

        const foundation = createMesh(

            foundationGeometry,

            velvet,

            {

                name: "Velvet Seat Foundation",

                position: [

                    0,

                    0.22,

                    centerOffset

                ]

            }

        );

        group.add(foundation);


        /* ----------------------------------------------
           Curved wooden outer back
        ---------------------------------------------- */

        const outerBackGeometry =

            createCurvedSeatGeometry(

                this.geometry,

                {

                    radius: radius + 0.48,

                    depth: 0.1,

                    thickness: 0.62,

                    startAngle,

                    endAngle,

                    bevel: 0.025

                }

            );

        group.add(

            createMesh(

                outerBackGeometry,

                wood,

                {

                    name:

                        "Curved Walnut Outer Back",

                    position: [

                        0,

                        0.25,

                        centerOffset

                    ]

                }

            )

        );


        /* ----------------------------------------------
           Inner green upholstered back
        ---------------------------------------------- */

        const innerBackGeometry =

            createCurvedSeatGeometry(

                this.geometry,

                {

                    radius: radius + 0.34,

                    depth: 0.24,

                    thickness: 0.53,

                    startAngle,

                    endAngle,

                    bevel: 0.07

                }

            );

        group.add(

            createMesh(

                innerBackGeometry,

                velvet,

                {

                    name:

                        "Curved Velvet Backrest",

                    position: [

                        0,

                        0.32,

                        centerOffset

                    ]

                }

            )

        );


        /* ----------------------------------------------
           Individual seat cushions
        ---------------------------------------------- */

        const cushionCount =

            config.cushionCount || 4;

        const angleStep =

            (endAngle - startAngle) /

            cushionCount;

        for (

            let index = 0;

            index < cushionCount;

            index++

        ) {

            const cushionAngle =

                startAngle +

                angleStep *

                (index + 0.5);

            const seatRadius =

                radius - 0.12;

            const x =

                Math.sin(cushionAngle) *

                seatRadius;

            const z =

                centerOffset -

                Math.cos(cushionAngle) *

                seatRadius;

            const cushionWidth =

                radius * angleStep - 0.015;

            const cushion =

                createRoundedBoxMesh(

                    this.geometry,

                    velvet,

                    cushionWidth,

                    0.18,

                    0.75,

                    0.085,

                    [

                        x,

                        0.405,

                        z

                    ],

                    {

                        name:

                            `Velvet Seat Cushion ${index + 1}`,

                        rotation: [

                            0,

                            -cushionAngle,

                            0

                        ],

                        segments: 4

                    }

                );

            group.add(cushion);

        }


        /* ----------------------------------------------
           Loose upholstered back cushions
        ---------------------------------------------- */

        const backCushionCount = 4;

        for (

            let index = 0;

            index < backCushionCount;

            index++

        ) {

            const cushionAngle =

                startAngle +

                (endAngle - startAngle) *

                (

                    (index + 0.5) /

                    backCushionCount

                );

            const cushionRadius =

                radius + 0.19;

            const x =

                Math.sin(cushionAngle) *

                cushionRadius;

            const z =

                centerOffset -

                Math.cos(cushionAngle) *

                cushionRadius;

            const pillow =

                createRoundedBoxMesh(

                    this.geometry,

                    index % 2 === 0

                        ? velvet

                        : velvetLight,

                    0.62,

                    0.47,

                    0.19,

                    0.09,

                    [

                        x,

                        0.72,

                        z

                    ],

                    {

                        name:

                            `Loose Velvet Cushion ${index + 1}`,

                        rotation: [

                            -0.15,

                            -cushionAngle,

                            0.025 *

                                (index - 1.5)

                        ],

                        segments: 4

                    }

                );

            group.add(pillow);

        }


        /* ----------------------------------------------
           Soft curved end sections
        ---------------------------------------------- */

        [

            startAngle,

            endAngle

        ].forEach((armAngle, index) => {

            const armRadius = radius;

            const armX =

                Math.sin(armAngle) *

                armRadius;

            const armZ =

                centerOffset -

                Math.cos(armAngle) *

                armRadius;

            const arm =

                createRoundedBoxMesh(

                    this.geometry,

                    velvet,

                    0.25,

                    0.42,

                    0.83,

                    0.12,

                    [

                        armX,

                        0.56,

                        armZ

                    ],

                    {

                        name:

                            `Upholstered End Section ${index + 1}`,

                        rotation: [

                            0,

                            -armAngle,

                            0

                        ],

                        segments: 4

                    }

                );

            group.add(arm);

        });

        group.userData.interactionId =

            "lounge";

        this.addCollider(

            "sculptural-lounge-bench",

            config.position[0],

            config.position[2],

            config.width,

            config.depth + 0.25,

            config.rotation

        );

        return group;

    }


    /* ======================================================
       07. LOUNGE COFFEE TABLE
    ====================================================== */

    createLoungeTable(config) {

        const group = createGroup(

            "Rounded Oak Lounge Table",

            config.position

        );

        const oak =

            this.materials.get("oak");

        const walnut =

            this.materials.get("walnut");

        const topGeometry =

            createRoundedPlatformGeometry(

                this.geometry,

                config.width,

                config.depth,

                0.075,

                0.32,

                0.012

            );

        group.add(

            createMesh(

                topGeometry,

                oak,

                {

                    name:

                        "Sculptural Oak Tabletop",

                    position: [

                        0,

                        config.height - 0.075,

                        0

                    ]

                }

            )

        );

        const legPositions = [

            [-0.23, -0.15],

            [0.23, -0.15],

            [0, 0.23]

        ];

        legPositions.forEach(position => {

            group.add(

                createMesh(

                    this.geometry.cylinder(

                        0.065,

                        0.085,

                        config.height - 0.075,

                        24

                    ),

                    walnut,

                    {

                        name:

                            "Oak Table Pedestal",

                        position: [

                            position[0],

                            (config.height - 0.075) / 2,

                            position[1]

                        ]

                    }

                )

            );

        });

        const vase = this.createAmberVase({

            height: 0.22,

            radius: 0.12

        });

        vase.position.set(

            0.14,

            config.height + 0.015,

            -0.1

        );

        group.add(vase);

        const book = this.createEditorialBook({

            width: 0.23,

            depth: 0.17,

            thickness: 0.022,

            color: "#b9a78b"

        });

        book.position.set(

            -0.15,

            config.height + 0.01,

            0.08

        );

        book.rotation.y = 0.16;

        group.add(book);

        this.addCollider(

            "lounge-coffee-table",

            config.position[0],

            config.position[2],

            config.width,

            config.depth

        );

        return group;

    }


    /* ======================================================
       08. NATURAL TEXTILE RUG
    ====================================================== */

    createLoungeRug(config) {

        const material =

            this.materials.clone("rug", {

                color: config.color

            });

        const geometry =

            createRoundedPlatformGeometry(

                this.geometry,

                config.width,

                config.depth,

                0.018,

                0.12,

                0.004

            );

        return createMesh(

            geometry,

            material,

            {

                name:

                    "Natural Woven Lounge Rug",

                position:

                    config.position,

                castShadow:

                    false,

                receiveShadow:

                    true

            }

        );

    }


    /* ======================================================
       09. ACCESSORY DISPLAYS
    ====================================================== */

    buildAccessoryDisplays() {

        ACCESSORY_DISPLAYS.forEach(config => {

            let object = null;

            switch (config.type) {

                case "rounded-table":

                    object =

                        this.createAccessoryTable(

                            config

                        );

                    break;

                case "wall-shelves":

                    object =

                        this.createWallShelves(

                            config

                        );

                    break;

                case "stone-plinth":

                    object =

                        this.createStonePlinth(

                            config

                        );

                    break;

                default:

                    break;

            }

            if (object) {

                this.groups.accessories.add(

                    object

                );

            }

        });

    }


    /* ======================================================
       10. MINIMAL METAL ACCESSORY TABLE
    ====================================================== */

    createAccessoryTable(config) {

        const group = createGroup(

            "Minimal Brushed Metal Accessory Table",

            config.position,

            config.rotation || 0

        );

        const metal =

            this.materials.get(

                config.material ||

                "brushedMetal"

            );

        const tabletopThickness = 0.065;

        const tabletop = createMesh(

            createRoundedPlatformGeometry(

                this.geometry,

                config.width,

                config.depth,

                tabletopThickness,

                0.3,

                0.012

            ),

            metal,

            {

                name:

                    "Rounded Brushed Metal Tabletop",

                position: [

                    0,

                    config.height -

                        tabletopThickness,

                    0

                ]

            }

        );

        group.add(tabletop);

        const legHeight =

            config.height -

            tabletopThickness;

        const legPositions = [

            [

                -config.width * 0.37,

                -config.depth * 0.32

            ],

            [

                config.width * 0.37,

                -config.depth * 0.32

            ],

            [

                -config.width * 0.37,

                config.depth * 0.32

            ],

            [

                config.width * 0.37,

                config.depth * 0.32

            ]

        ];

        legPositions.forEach(position => {

            group.add(

                createMesh(

                    this.geometry.cylinder(

                        0.025,

                        0.035,

                        legHeight,

                        16

                    ),

                    metal,

                    {

                        name:

                            "Minimal Metal Table Leg",

                        position: [

                            position[0],

                            legHeight / 2,

                            position[1]

                        ]

                    }

                )

            );

        });

        const tray = createRoundedBoxMesh(

            this.geometry,

            this.materials.get("travertine"),

            0.48,

            0.035,

            0.32,

            0.025,

            [

                0.52,

                config.height + 0.02,

                -0.12

            ],

            {

                name:

                    "Stone Accessory Tray"

            }

        );

        group.add(tray);

        this.registerDisplayAnchors(

            group,

            config.id,

            [

                [-0.72, config.height + 0.01, 0],

                [-0.24, config.height + 0.01, 0.08],

                [0.22, config.height + 0.015, 0.04],

                [0.65, config.height + 0.055, -0.12]

            ]

        );

        group.userData.interactionId =

            "accessories";

        this.addCollider(

            config.id,

            config.position[0],

            config.position[2],

            config.width,

            config.depth,

            config.rotation || 0

        );

        return group;

    }


    /* ======================================================
       11. MINIMAL METAL WALL SHELVES
    ====================================================== */

    createWallShelves(config) {

        const group = createGroup(

            "Brushed Metal Wall Display",

            config.position,

            config.rotation || 0

        );

        const metal =

            this.materials.get(

                config.material ||

                "brushedMetal"

            );

        const darkMetal =

            this.materials.get("darkMetal");

        const depth = 0.46;

        const shelfThickness = 0.035;

        const shelfCount =

            config.shelfCount || 3;

        const supports = [

            -config.width / 2 + 0.08,

            config.width / 2 - 0.08

        ];

        supports.forEach(x => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    darkMetal,

                    0.035,

                    config.height,

                    0.045,

                    [

                        x,

                        config.height / 2,

                        -depth / 2

                    ],

                    {

                        name:

                            "Vertical Metal Display Support"

                    }

                )

            );

        });

        const anchors = [];

        for (

            let index = 0;

            index < shelfCount;

            index++

        ) {

            const y =

                0.72 +

                index *

                (

                    (config.height - 1.02) /

                    Math.max(1, shelfCount - 1)

                );

            const shelf =

                createRoundedBoxMesh(

                    this.geometry,

                    metal,

                    config.width,

                    shelfThickness,

                    depth,

                    0.012,

                    [

                        0,

                        y,

                        0

                    ],

                    {

                        name:

                            `Accessory Shelf ${index + 1}`,

                        segments: 2

                    }

                );

            group.add(shelf);

            [

                -config.width * 0.3,

                0,

                config.width * 0.3

            ].forEach(x => {

                anchors.push([

                    x,

                    y + shelfThickness / 2,

                    0

                ]);

            });

        }

        this.registerDisplayAnchors(

            group,

            config.id,

            anchors

        );

        group.userData.interactionId =

            "accessories";

        this.addCollider(

            config.id,

            config.position[0],

            config.position[2],

            config.width,

            depth,

            config.rotation || 0

        );

        return group;

    }


    /* ======================================================
       12. TRAVERTINE DISPLAY PLINTH
    ====================================================== */

    createStonePlinth(config) {

        const group = createGroup(

            "Travertine Accessory Plinth",

            config.position

        );

        const stone =

            this.materials.get(

                config.material ||

                "travertine"

            );

        const plinth =

            createRoundedBoxMesh(

                this.geometry,

                stone,

                config.width,

                config.height,

                config.depth,

                0.045,

                [

                    0,

                    config.height / 2,

                    0

                ],

                {

                    name:

                        "Solid Natural Stone Display",

                    segments: 3

                }

            );

        group.add(plinth);

        this.registerDisplayAnchors(

            group,

            config.id,

            [

                [

                    -0.23,

                    config.height + 0.01,

                    0.08

                ],

                [

                    0.28,

                    config.height + 0.01,

                    -0.12

                ]

            ]

        );

        group.userData.interactionId =

            "accessories";

        this.addCollider(

            config.id,

            config.position[0],

            config.position[2],

            config.width,

            config.depth

        );

        return group;

    }


    /* ======================================================
       13. DISPLAY ANCHORS

       These anchor points can be used by the
       clothing and accessories modules to place
       detailed objects onto the furniture.
    ====================================================== */

    registerDisplayAnchors(

        group,

        id,

        positions

    ) {

        const anchors = positions.map(

            (position, index) => {

                const anchor = new THREE.Object3D();

                anchor.name =

                    `${id}-anchor-${index}`;

                anchor.position.set(

                    position[0],

                    position[1],

                    position[2]

                );

                group.add(anchor);

                return anchor;

            }

        );

        this.displayAnchors.set(

            id,

            anchors

        );

    }

    getDisplayAnchors(id) {

        return this.displayAnchors.get(id) || [];

    }

    getAllDisplayAnchors() {

        return this.displayAnchors;

    }


    /* ======================================================
       14. AMBER GLASS VASE
    ====================================================== */

    createAmberVase({

        height = 0.3,

        radius = 0.15

    } = {}) {

        const group = createGroup(

            "Organic Amber Glass Vase"

        );

        const profile = [

            [0.01, 0],

            [radius * 0.65, 0],

            [radius * 0.9, height * 0.07],

            [radius, height * 0.25],

            [radius * 0.99, height * 0.46],

            [radius * 0.8, height * 0.62],

            [radius * 0.56, height * 0.72],

            [radius * 0.48, height * 0.85],

            [radius * 0.51, height],

            [radius * 0.41, height],

            [radius * 0.4, height * 0.85],

            [radius * 0.47, height * 0.72],

            [radius * 0.7, height * 0.62],

            [radius * 0.89, height * 0.46],

            [radius * 0.91, height * 0.25],

            [radius * 0.78, height * 0.1],

            [radius * 0.5, height * 0.048],

            [0, height * 0.048]

        ];

        const geometry =

            this.geometry.lathe(

                profile,

                48,

                `amber-vase-${height}-${radius}`

            );

        group.add(

            createMesh(

                geometry,

                this.materials.get(

                    "amberGlass"

                ),

                {

                    name:

                        "Sculptural Amber Glass",

                    castShadow:

                        false,

                    receiveShadow:

                        true

                }

            )

        );

        return group;

    }


    /* ======================================================
       15. CERAMIC VASE
    ====================================================== */

    createCeramicVase({

        height = 0.48,

        radius = 0.18,

        material = "whiteCeramic"

    } = {}) {

        const profile = [

            [0, 0],

            [radius * 0.55, 0],

            [radius * 0.8, height * 0.08],

            [radius, height * 0.35],

            [radius * 0.92, height * 0.6],

            [radius * 0.48, height * 0.78],

            [radius * 0.38, height * 0.9],

            [radius * 0.4, height],

            [radius * 0.3, height],

            [radius * 0.29, height * 0.87],

            [radius * 0.38, height * 0.77],

            [radius * 0.82, height * 0.6],

            [radius * 0.9, height * 0.35],

            [radius * 0.7, height * 0.1],

            [radius * 0.45, height * 0.055],

            [0, height * 0.055]

        ];

        return createMesh(

            this.geometry.lathe(

                profile,

                48,

                `ceramic-${height}-${radius}`

            ),

            this.materials.get(material),

            {

                name:

                    "Handcrafted Ceramic Vase"

            }

        );

    }


    /* ======================================================
       16. EDITORIAL BOOK
    ====================================================== */

    createEditorialBook({

        width = 0.24,

        depth = 0.18,

        thickness = 0.025,

        color = "#c7b8a0"

    } = {}) {

        const group = createGroup(

            "Minimal Editorial Book"

        );

        const coverMaterial =

            this.materials.clone("linen", {

                color,

                roughness: 0.96

            });

        const pageMaterial =

            this.materials.get("whiteCeramic");

        const coverThickness = 0.0025;

        group.add(

            createBoxMesh(

                this.geometry,

                pageMaterial,

                width - 0.008,

                thickness,

                depth - 0.008,

                [

                    0,

                    thickness / 2 +

                    coverThickness,

                    0

                ],

                {

                    name:

                        "Book Paper Block"

                }

            )

        );

        [

            coverThickness / 2,

            thickness +

                coverThickness * 1.5

        ].forEach(y => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    coverMaterial,

                    width,

                    coverThickness,

                    depth,

                    [0, y, 0],

                    {

                        name:

                            "Linen Book Cover"

                    }

                )

            );

        });

        group.add(

            createBoxMesh(

                this.geometry,

                coverMaterial,

                0.003,

                thickness + coverThickness * 2,

                depth,

                [

                    -width / 2 + 0.0015,

                    thickness / 2 + coverThickness,

                    0

                ],

                {

                    name:

                        "Linen Book Spine"

                }

            )

        );

        return group;

    }


    /* ======================================================
       17. SCULPTURAL WOODEN SIDE TABLE
    ====================================================== */

    createSideTable({

        width = 0.48,

        height = 0.52,

        position = [0, 0, 0]

    } = {}) {

        const group = createGroup(

            "Sculptural Oak Side Table",

            position

        );

        const profile = [

            [0, 0],

            [width * 0.42, 0],

            [width * 0.45, height * 0.05],

            [width * 0.27, height * 0.38],

            [width * 0.23, height * 0.62],

            [width * 0.42, height * 0.91],

            [width * 0.5, height * 0.94],

            [width * 0.5, height],

            [0, height]

        ];

        group.add(

            createMesh(

                this.geometry.lathe(

                    profile,

                    48,

                    `side-table-${width}-${height}`

                ),

                this.materials.get("oak"),

                {

                    name:

                        "Turned Natural Oak"

                }

            )

        );

        this.addCollider(

            "sculptural-side-table",

            position[0],

            position[2],

            width,

            width

        );

        return group;

    }


    /* ======================================================
       18. DECORATIVE OBJECTS
    ====================================================== */

    buildDecorativeObjects() {

        const group = this.groups.decorations;

        const sideTable = this.createSideTable({

            width: 0.5,

            height: 0.51,

            position: [

                6.1,

                0,

                -9.05

            ]

        });

        const ceramic = this.createCeramicVase({

            height: 0.31,

            radius: 0.12,

            material: "whiteCeramic"

        });

        ceramic.position.y = 0.51;

        sideTable.add(ceramic);

        group.add(sideTable);

        const receptionObject =

            this.createCeramicVase({

                height: 0.37,

                radius: 0.14,

                material: "darkCeramic"

            });

        receptionObject.position.set(

            -2.72,

            1.07,

            8.15

        );

        group.add(receptionObject);

        const stoneObjectGroup = createGroup(

            "Natural Material Composition",

            [-1.4, 0, -6.9]

        );

        const stone =

            this.materials.get("travertine");

        stoneObjectGroup.add(

            createRoundedBoxMesh(

                this.geometry,

                stone,

                0.62,

                0.37,

                0.62,

                0.035,

                [

                    0,

                    0.185,

                    0

                ],

                {

                    name:

                        "Small Sculptural Travertine Base"

                }

            )

        );

        const amber = this.createAmberVase({

            height: 0.32,

            radius: 0.145

        });

        amber.position.set(

            0,

            0.37,

            0

        );

        stoneObjectGroup.add(amber);

        group.add(stoneObjectGroup);

        this.addCollider(

            "natural-material-composition",

            -1.4,

            -6.9,

            0.62,

            0.62

        );

    }


    /* ======================================================
       19. ACCESS HELPERS
    ====================================================== */

    getRoot() {

        return this.root;

    }

    getGroup(name) {

        return this.groups[name] || null;

    }

    getStatistics() {

        let meshes = 0;

        this.root.traverse(object => {

            if (object.isMesh) {

                meshes++;

            }

        });

        return {

            meshes,

            colliders:

                this.colliders.length,

            displayGroups:

                this.displayAnchors.size

        };

    }


    /* ======================================================
       20. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.root.removeFromParent();

        this.root.clear();

        this.colliders.length = 0;

        this.displayAnchors.clear();

        this.groups = {};

        this.initialized = false;

    }

}


/* ==========================================================
   21. FURNITURE FACTORY
========================================================== */

export function createStoreFurniture(

    options = {}

) {

    const furniture =

        new StoreFurniture(options);

    return furniture.build();

}


/* ==========================================================
   END OF SCANDINAVIAN FURNITURE
========================================================== */

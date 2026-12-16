/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   ARCHITECTURAL STORE ENVIRONMENT
========================================================== */

import * as THREE from "three";

import {

    STORE_CONFIG,

    STORE_COLORS,

    ARCHITECTURE_DETAILS,

    FITTING_ROOM_CONFIG

} from "../config.js";

import {

    createGroup,

    createMesh,

    createBoxMesh,

    createRoundedBoxMesh,

    createCylinderBetween,

    createArchOpeningGeometry,

    createCurtainGeometry,

    createGlassBlock,

    createInstancedMesh,

    createFloorBounds

} from "./geometry.js";


/* ==========================================================
   01. STORE ARCHITECTURE
========================================================== */

export class StoreArchitecture {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.quality =

            options.quality || "medium";

        this.dimensions = {

            ...STORE_CONFIG.dimensions

        };

        this.root = createGroup(

            "ARKET Store Architecture"

        );

        this.groups = {};

        this.colliders = [];

        this.furnitureAnchors = new Map();

        this.initialized = false;

        this.destroyed = false;

    }


    /* ======================================================
       02. INITIALIZE ARCHITECTURE
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.createGroups();

        this.buildFloor();

        this.buildCeiling();

        this.buildPerimeterWalls();

        this.buildWindows();

        this.buildEntrance();

        this.buildStructuralDetails();

        this.buildRoseTileFeature();

        this.buildGlassDivider();

        this.buildFittingRooms();

        this.buildReception();

        this.buildStoreSignage();

        this.buildExteriorContext();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.initialized = true;

        return this;

    }


    /* ======================================================
       03. ARCHITECTURAL GROUPS
    ====================================================== */

    createGroups() {

        const names = [

            "floor",

            "ceiling",

            "walls",

            "windows",

            "entrance",

            "structure",

            "featureWalls",

            "dividers",

            "fittingRooms",

            "reception",

            "signage",

            "exterior"

        ];

        names.forEach(name => {

            const group = createGroup(

                `Architecture — ${name}`

            );

            this.groups[name] = group;

            this.root.add(group);

        });

    }


    /* ======================================================
       04. COLLIDER REGISTRATION
    ====================================================== */

    addCollider(

        id,

        x,

        z,

        width,

        depth,

        rotation = 0

    ) {

        const bounds = createFloorBounds(

            x,

            z,

            width,

            depth,

            rotation

        );

        this.colliders.push({

            id,

            type: "architecture",

            x,

            z,

            width,

            depth,

            rotation,

            ...bounds

        });

    }

    getColliders() {

        return this.colliders.map(collider => ({

            ...collider

        }));

    }


    /* ======================================================
       05. TRAVERTINE FLOOR
    ====================================================== */

    buildFloor() {

        const {

            width,

            depth,

            floorThickness

        } = this.dimensions;

        const group = this.groups.floor;

        const floorMaterial =

            this.materials.get("floor");

        const groutMaterial =

            this.materials.get("grout");

        const foundation = createBoxMesh(

            this.geometry,

            groutMaterial,

            width,

            floorThickness,

            depth,

            [

                0,

                -floorThickness / 2 - 0.015,

                0

            ],

            {

                name: "Stone Floor Foundation",

                castShadow: false,

                receiveShadow: true

            }

        );

        group.add(foundation);

        const flooring = STORE_CONFIG.floor;

        const columns = Math.ceil(

            width / flooring.tileWidth

        );

        const rows = Math.ceil(

            depth / flooring.tileDepth

        );

        const tileWidth =

            width / columns;

        const tileDepth =

            depth / rows;

        const grout =

            flooring.groutWidth;

        const tileGeometry =

            this.geometry.box(

                tileWidth - grout,

                0.035,

                tileDepth - grout

            );

        const transforms = [];

        for (

            let row = 0;

            row < rows;

            row++

        ) {

            for (

                let column = 0;

                column < columns;

                column++

            ) {

                const x =

                    -width / 2 +

                    tileWidth / 2 +

                    column * tileWidth;

                const z =

                    -depth / 2 +

                    tileDepth / 2 +

                    row * tileDepth;

                const variation =

                    (

                        (

                            row * 17 +

                            column * 23

                        ) % 9

                    ) / 9;

                const color =

                    new THREE.Color()

                        .setRGB(

                            0.91 + variation * 0.09,

                            0.89 + variation * 0.09,

                            0.86 + variation * 0.09

                        );

                transforms.push({

                    position: [

                        x,

                        -0.0175,

                        z

                    ],

                    rotation: [

                        0,

                        (

                            (

                                row + column

                            ) % 2

                        ) * Math.PI,

                        0

                    ],

                    color

                });

            }

        }

        const tiles = createInstancedMesh(

            tileGeometry,

            floorMaterial,

            transforms,

            {

                name: "Travertine Floor Tiles",

                castShadow: false,

                receiveShadow: true

            }

        );

        group.add(tiles);

    }


    /* ======================================================
       06. CEILING
    ====================================================== */

    buildCeiling() {

        const {

            width,

            depth,

            height

        } = this.dimensions;

        const group = this.groups.ceiling;

        const ceilingMaterial =

            this.materials.get("ceiling");

        const oak =

            this.materials.get("oak");

        const ceiling = createBoxMesh(

            this.geometry,

            ceilingMaterial,

            width,

            0.18,

            depth,

            [

                0,

                height + 0.09,

                0

            ],

            {

                name: "Plaster Ceiling",

                castShadow: true,

                receiveShadow: true

            }

        );

        group.add(ceiling);

        const beamConfig =

            STORE_CONFIG.ceiling;

        for (

            let z = -depth / 2 + 2;

            z < depth / 2;

            z += beamConfig.beamSpacing

        ) {

            const beam = createBoxMesh(

                this.geometry,

                oak,

                width,

                beamConfig.beamHeight,

                beamConfig.beamWidth,

                [

                    0,

                    height -

                        beamConfig.beamHeight / 2,

                    z

                ],

                {

                    name: "Oak Ceiling Beam"

                }

            );

            group.add(beam);

        }

        this.buildCeilingTracks();

    }


    /* ======================================================
       07. CEILING LIGHTING TRACKS
    ====================================================== */

    buildCeilingTracks() {

        const group = this.groups.ceiling;

        const darkMetal =

            this.materials.get("darkMetal");

        const fixture =

            this.materials.get("lightFixture");

        const height =

            this.dimensions.height;

        const positions = [

            -5.8,

            0,

            5.8

        ];

        positions.forEach(x => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    darkMetal,

                    0.055,

                    0.06,

                    19.5,

                    [

                        x,

                        height - 0.32,

                        0

                    ],

                    {

                        name: "Minimal Recessed Lighting Track"

                    }

                )

            );

            for (

                let z = -8.5;

                z <= 8.5;

                z += 3.4

            ) {

                const spot = createGroup(

                    "Directional Ceiling Fixture",

                    [

                        x,

                        height - 0.46,

                        z

                    ]

                );

                spot.rotation.z =

                    x < 0

                        ? 0.24

                        : x > 0

                            ? -0.24

                            : 0;

                const housing = createMesh(

                    this.geometry.cylinder(

                        0.055,

                        0.075,

                        0.18,

                        18

                    ),

                    darkMetal,

                    {

                        position: [0, 0, 0],

                        castShadow: false

                    }

                );

                const lens = createMesh(

                    this.geometry.cylinder(

                        0.061,

                        0.061,

                        0.012,

                        18

                    ),

                    fixture,

                    {

                        position: [

                            0,

                            -0.097,

                            0

                        ],

                        castShadow: false

                    }

                );

                spot.add(

                    housing,

                    lens

                );

                group.add(spot);

            }

        });

    }


    /* ======================================================
       08. WALL SEGMENT CREATION
    ====================================================== */

    addWallSegment(

        group,

        {

            name = "Plaster Wall",

            x = 0,

            y = 0,

            z = 0,

            width,

            height,

            thickness,

            rotation = 0,

            collider = true

        }

    ) {

        if (

            width <= 0.001 ||

            height <= 0.001

        ) {

            return null;

        }

        const mesh = createBoxMesh(

            this.geometry,

            this.materials.get("wall"),

            width,

            height,

            thickness,

            [

                x,

                y + height / 2,

                z

            ],

            {

                name,

                rotation: [

                    0,

                    rotation,

                    0

                ]

            }

        );

        group.add(mesh);

        if (collider && y < 1.8) {

            this.addCollider(

                name,

                x,

                z,

                width,

                thickness,

                rotation

            );

        }

        return mesh;

    }


    /* ======================================================
       09. WALLS WITH WINDOW OPENINGS

       Each window is created as an opening rather
       than simply placed on top of a solid wall.
    ====================================================== */

    buildWallWithOpenings({

        name,

        length,

        position,

        rotation = 0,

        openings = []

    }) {

        const group = createGroup(

            name,

            position,

            rotation

        );

        const height =

            this.dimensions.height;

        const thickness =

            this.dimensions.wallThickness;

        let cursor = -length / 2;

        const orderedOpenings = [

            ...openings

        ].sort(

            (a, b) => a.position - b.position

        );

        function worldPosition(localX, localZ = 0) {

            return {

                x:

                    position[0] +

                    localX * Math.cos(rotation) +

                    localZ * Math.sin(rotation),

                z:

                    position[2] -

                    localX * Math.sin(rotation) +

                    localZ * Math.cos(rotation)

            };

        }

        const addSegment = (

            localX,

            y,

            width,

            segmentHeight,

            collision

        ) => {

            if (

                width <= 0.001 ||

                segmentHeight <= 0.001

            ) {

                return;

            }

            const mesh = createBoxMesh(

                this.geometry,

                this.materials.get("wall"),

                width,

                segmentHeight,

                thickness,

                [

                    localX,

                    y + segmentHeight / 2,

                    0

                ],

                {

                    name:

                        `${name} — Wall Segment`

                }

            );

            group.add(mesh);

            if (collision) {

                const world =

                    worldPosition(localX);

                this.addCollider(

                    `${name}:${localX}:${y}`,

                    world.x,

                    world.z,

                    width,

                    thickness,

                    rotation

                );

            }

        };

        orderedOpenings.forEach(opening => {

            const left =

                opening.position -

                opening.width / 2;

            const right =

                opening.position +

                opening.width / 2;

            if (left < cursor - 0.001) {

                console.warn(

                    "Overlapping architectural opening:",

                    opening.id

                );

                return;

            }

            const solidWidth =

                left - cursor;

            addSegment(

                cursor + solidWidth / 2,

                0,

                solidWidth,

                height,

                true

            );

            const sill =

                opening.sillHeight ?? 0;

            const openingTop =

                sill + opening.height;

            addSegment(

                opening.position,

                0,

                opening.width,

                sill,

                sill > 0

            );

            addSegment(

                opening.position,

                openingTop,

                opening.width,

                height - openingTop,

                false

            );

            cursor = right;

        });

        const remainingWidth =

            length / 2 - cursor;

        addSegment(

            cursor + remainingWidth / 2,

            0,

            remainingWidth,

            height,

            true

        );

        this.groups.walls.add(group);

        return group;

    }


    /* ======================================================
       10. PERIMETER WALLS
    ====================================================== */

    buildPerimeterWalls() {

        const {

            width,

            depth,

            height,

            wallThickness

        } = this.dimensions;

        const group = this.groups.walls;

        const wallMaterial =

            this.materials.get("wall");

        const frontWindows =

            STORE_CONFIG.windows.filter(

                window =>

                    window.wall === "front"

            );

        const eastWindows =

            STORE_CONFIG.windows.filter(

                window =>

                    window.wall === "right"

            );

        this.buildWallWithOpenings({

            name:

                "Front Store Facade",

            length:

                width,

            position:

                [0, 0, depth / 2],

            rotation:

                0,

            openings: [

                ...frontWindows,

                {

                    id: "entrance",

                    position: 0,

                    width:

                        STORE_CONFIG.entrance.width,

                    height:

                        STORE_CONFIG.entrance.height,

                    sillHeight: 0

                }

            ]

        });

        this.buildWallWithOpenings({

            name:

                "East Window Wall",

            length:

                depth,

            position:

                [width / 2, 0, 0],

            rotation:

                -Math.PI / 2,

            openings:

                eastWindows

        });

        const westWall = createBoxMesh(

            this.geometry,

            wallMaterial,

            wallThickness,

            height,

            depth,

            [

                -width / 2,

                height / 2,

                0

            ],

            {

                name:

                    "West Plaster Wall"

            }

        );

        const rearWall = createBoxMesh(

            this.geometry,

            wallMaterial,

            width,

            height,

            wallThickness,

            [

                0,

                height / 2,

                -depth / 2

            ],

            {

                name:

                    "Orchestra Rear Wall"

            }

        );

        group.add(

            westWall,

            rearWall

        );

        this.addCollider(

            "west-wall",

            -width / 2,

            0,

            wallThickness,

            depth

        );

        this.addCollider(

            "rear-wall",

            0,

            -depth / 2,

            width,

            wallThickness

        );

    }


    /* ======================================================
       11. WINDOW FRAME
    ====================================================== */

    createWindowFrame(configuration) {

        const group = createGroup(

            `Window — ${configuration.id}`

        );

        const oak =

            this.materials.get("oak");

        const glass =

            this.materials.get("glass");

        const width =

            configuration.width;

        const height =

            configuration.height;

        const frameWidth = 0.065;

        const frameDepth = 0.17;

        const halfWidth = width / 2;

        const halfHeight = height / 2;

        const frames = [

            {

                size: [

                    frameWidth,

                    height,

                    frameDepth

                ],

                position: [

                    -halfWidth +

                        frameWidth / 2,

                    0,

                    0

                ]

            },

            {

                size: [

                    frameWidth,

                    height,

                    frameDepth

                ],

                position: [

                    halfWidth -

                        frameWidth / 2,

                    0,

                    0

                ]

            },

            {

                size: [

                    width,

                    frameWidth,

                    frameDepth

                ],

                position: [

                    0,

                    halfHeight -

                        frameWidth / 2,

                    0

                ]

            },

            {

                size: [

                    width,

                    frameWidth,

                    frameDepth

                ],

                position: [

                    0,

                    -halfHeight +

                        frameWidth / 2,

                    0

                ]

            }

        ];

        frames.forEach(frame => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    oak,

                    ...frame.size,

                    frame.position,

                    {

                        name:

                            "Oak Window Frame"

                    }

                )

            );

        });

        const paneCount =

            width > 4.5 ? 3 : 2;

        for (

            let index = 1;

            index < paneCount;

            index++

        ) {

            const x =

                -halfWidth +

                width *

                index / paneCount;

            group.add(

                createBoxMesh(

                    this.geometry,

                    oak,

                    0.045,

                    height - frameWidth * 2,

                    frameDepth,

                    [

                        x,

                        0,

                        0

                    ],

                    {

                        name:

                            "Window Mullion"

                    }

                )

            );

        }

        const glassPane = createBoxMesh(

            this.geometry,

            glass,

            width - frameWidth * 2,

            height - frameWidth * 2,

            0.028,

            [0, 0, 0],

            {

                name: "Window Glazing",

                castShadow: false,

                receiveShadow: false

            }

        );

        group.add(glassPane);

        const sill = createBoxMesh(

            this.geometry,

            oak,

            width + 0.15,

            0.065,

            0.34,

            [

                0,

                -halfHeight - 0.035,

                0

            ],

            {

                name:

                    "Natural Oak Window Sill"

            }

        );

        group.add(sill);

        return group;

    }


    /* ======================================================
       12. INSTALL WINDOWS
    ====================================================== */

    buildWindows() {

        const {

            width,

            depth

        } = this.dimensions;

        STORE_CONFIG.windows.forEach(configuration => {

            const window =

                this.createWindowFrame(

                    configuration

                );

            const y =

                configuration.sillHeight +

                configuration.height / 2;

            if (configuration.wall === "front") {

                window.position.set(

                    configuration.position,

                    y,

                    depth / 2

                );

                this.addCollider(

                    configuration.id,

                    configuration.position,

                    depth / 2,

                    configuration.width,

                    0.1

                );

            } else if (

                configuration.wall === "right"

            ) {

                window.position.set(

                    width / 2,

                    y,

                    configuration.position

                );

                window.rotation.y =

                    -Math.PI / 2;

                this.addCollider(

                    configuration.id,

                    width / 2,

                    configuration.position,

                    configuration.width,

                    0.1,

                    -Math.PI / 2

                );

            }

            this.groups.windows.add(window);

        });

    }


    /* ======================================================
       13. GRAND STORE ENTRANCE
    ====================================================== */

    buildEntrance() {

        const group = this.groups.entrance;

        const config = STORE_CONFIG.entrance;

        const oak =

            this.materials.get("oak");

        const walnut =

            this.materials.get("walnut");

        const z = config.position.z;

        const halfWidth =

            config.width / 2;

        const frameWidth = 0.16;

        group.add(

            createBoxMesh(

                this.geometry,

                oak,

                frameWidth,

                config.height,

                0.34,

                [

                    -halfWidth +

                        frameWidth / 2,

                    config.height / 2,

                    z

                ],

                {

                    name:

                        "Entrance Left Oak Frame"

                }

            ),

            createBoxMesh(

                this.geometry,

                oak,

                frameWidth,

                config.height,

                0.34,

                [

                    halfWidth -

                        frameWidth / 2,

                    config.height / 2,

                    z

                ],

                {

                    name:

                        "Entrance Right Oak Frame"

                }

            ),

            createBoxMesh(

                this.geometry,

                oak,

                config.width,

                frameWidth,

                0.34,

                [

                    0,

                    config.height -

                        frameWidth / 2,

                    z

                ],

                {

                    name:

                        "Entrance Upper Oak Frame"

                }

            )

        );

        const entryThreshold =

            createBoxMesh(

                this.geometry,

                walnut,

                config.width,

                0.025,

                0.65,

                [

                    0,

                    -0.0125,

                    z - 0.16

                ],

                {

                    name:

                        "Flush Wooden Entrance Threshold",

                    castShadow: false

                }

            );

        group.add(entryThreshold);

    }


    /* ======================================================
       14. STRUCTURAL ARCHITECTURAL DETAILS
    ====================================================== */

    buildStructuralDetails() {

        const group = this.groups.structure;

        const oak =

            this.materials.get("oak");

        const walnut =

            this.materials.get("walnut");

        const {

            width,

            depth,

            height

        } = this.dimensions;

        /*
           Vertical timber details introduce warmth
           and rhythm along the west display wall.
        */

        const timberPositions = [

            -8.2,

            -4.1,

            0,

            4.1,

            8.2

        ];

        timberPositions.forEach(z => {

            group.add(

                createBoxMesh(

                    this.geometry,

                    oak,

                    0.18,

                    height,

                    0.22,

                    [

                        -width / 2 + 0.2,

                        height / 2,

                        z

                    ],

                    {

                        name:

                            "Vertical Oak Wall Detail"

                    }

                )

            );

        });

        group.add(

            createBoxMesh(

                this.geometry,

                walnut,

                0.055,

                0.11,

                depth - 0.3,

                [

                    -width / 2 + 0.15,

                    0.055,

                    0

                ],

                {

                    name:

                        "West Wooden Skirting"

                }

            ),

            createBoxMesh(

                this.geometry,

                walnut,

                width - 0.3,

                0.11,

                0.055,

                [

                    0,

                    0.055,

                    -depth / 2 + 0.15

                ],

                {

                    name:

                        "Rear Wooden Skirting"

                }

            )

        );

    }


    /* ======================================================
       15. DUSTY ROSE FEATURE WALL
    ====================================================== */

    buildRoseTileFeature() {

        const config =

            ARCHITECTURE_DETAILS.roseTileFeature;

        const group = createGroup(

            "Dusty Rose Tile Feature",

            config.position,

            -Math.PI / 2

        );

        const material =

            this.materials.get("roseTile");

        /*
           A single textured panel creates the tiled
           appearance without hundreds of individual
           tile draw calls.
        */

        const surface = createBoxMesh(

            this.geometry,

            material,

            config.width,

            config.height,

            0.045,

            [

                0,

                config.height / 2,

                0

            ],

            {

                name:

                    "Glazed Rose Ceramic Surface"

            }

        );

        group.add(surface);

        const oak =

            this.materials.get("oak");

        group.add(

            createBoxMesh(

                this.geometry,

                oak,

                0.065,

                config.height,

                0.09,

                [

                    -config.width / 2,

                    config.height / 2,

                    0

                ],

                {

                    name:

                        "Feature Wall Timber Edge"

                }

            ),

            createBoxMesh(

                this.geometry,

                oak,

                0.065,

                config.height,

                0.09,

                [

                    config.width / 2,

                    config.height / 2,

                    0

                ],

                {

                    name:

                        "Feature Wall Timber Edge"

                }

            )

        );

        this.groups.featureWalls.add(group);

    }


    /* ======================================================
       16. GLASS BLOCK DIVIDER
    ====================================================== */

    buildGlassDivider() {

        const config =

            ARCHITECTURE_DETAILS.glassBlockDivider;

        const group = createGroup(

            "Glass Block Divider",

            config.position,

            config.rotation

        );

        const glass =

            this.materials.clone("glass", {

                roughness: 0.28,

                opacity: 0.58,

                transparent: true,

                depthWrite: false

            });

        if ("transmission" in glass) {

            glass.transmission = 0.2;

        }

        const oak =

            this.materials.get("oak");

        const spacing = 0.012;

        const width =

            config.columns *

                (config.blockWidth + spacing) -

            spacing;

        const height =

            config.rows *

                (config.blockHeight + spacing) -

            spacing;

        for (

            let row = 0;

            row < config.rows;

            row++

        ) {

            for (

                let column = 0;

                column < config.columns;

                column++

            ) {

                const x =

                    -width / 2 +

                    config.blockWidth / 2 +

                    column *

                    (config.blockWidth + spacing);

                const y =

                    0.13 +

                    config.blockHeight / 2 +

                    row *

                    (config.blockHeight + spacing);

                group.add(

                    createGlassBlock(

                        this.geometry,

                        glass,

                        config.blockWidth,

                        config.blockHeight,

                        config.blockDepth,

                        [x, y, 0]

                    )

                );

            }

        }

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                oak,

                width + 0.1,

                0.13,

                config.blockDepth + 0.14,

                0.025,

                [0, 0.065, 0],

                {

                    name:

                        "Glass Divider Timber Base"

                }

            ),

            createBoxMesh(

                this.geometry,

                oak,

                width + 0.1,

                0.055,

                config.blockDepth + 0.07,

                [

                    0,

                    height + 0.1575,

                    0

                ],

                {

                    name:

                        "Glass Divider Timber Cap"

                }

            )

        );

        this.groups.dividers.add(group);

        this.addCollider(

            "glass-divider",

            config.position[0],

            config.position[2],

            width + 0.1,

            config.blockDepth + 0.14,

            config.rotation

        );

    }


    /* ======================================================
       17. FITTING ROOMS
    ====================================================== */

    buildFittingRooms() {

        const config = FITTING_ROOM_CONFIG;

        const group = createGroup(

            "Arched Fitting Rooms",

            config.position,

            config.rotation

        );

        const oak =

            this.materials.get("oak");

        const plaster =

            this.materials.get("plaster");

        const walnut =

            this.materials.get("walnut");

        const mirror =

            this.materials.get("mirror");

        const linen =

            this.materials.clone("linen", {

                color:

                    STORE_COLORS.curtain,

                side:

                    THREE.DoubleSide

            });

        const spacing = 0.17;

        const cellWidth =

            config.width + spacing;

        const fullWidth =

            cellWidth * config.count;

        for (

            let index = 0;

            index < config.count;

            index++

        ) {

            const centerX =

                -fullWidth / 2 +

                cellWidth / 2 +

                index * cellWidth;

            const cell = createGroup(

                `Fitting Room ${index + 1}`,

                [centerX, 0, 0]

            );

            const arch = createMesh(

                createArchOpeningGeometry(

                    this.geometry,

                    cellWidth,

                    config.height,

                    config.width - 0.2,

                    config.height - 0.18,

                    config.archHeight,

                    0.19

                ),

                oak,

                {

                    name:

                        "Oak Arched Fitting Room Entrance",

                    position: [

                        0,

                        0,

                        config.depth / 2

                    ]

                }

            );

            cell.add(arch);

            cell.add(

                createBoxMesh(

                    this.geometry,

                    plaster,

                    cellWidth,

                    config.height,

                    config.wallThickness,

                    [

                        0,

                        config.height / 2,

                        -config.depth / 2

                    ],

                    {

                        name:

                            "Fitting Room Rear Wall"

                    }

                ),

                createBoxMesh(

                    this.geometry,

                    plaster,

                    config.wallThickness,

                    config.height,

                    config.depth,

                    [

                        -cellWidth / 2,

                        config.height / 2,

                        0

                    ],

                    {

                        name:

                            "Fitting Room Side Wall"

                    }

                )

            );

            if (index === config.count - 1) {

                cell.add(

                    createBoxMesh(

                        this.geometry,

                        plaster,

                        config.wallThickness,

                        config.height,

                        config.depth,

                        [

                            cellWidth / 2,

                            config.height / 2,

                            0

                        ],

                        {

                            name:

                                "Fitting Room End Wall"

                        }

                    )

                );

            }

            /*
               Position the linen curtain behind the
               arched timber opening.
            */

            const curtain = createMesh(

                createCurtainGeometry(

                    this.geometry,

                    {

                        width:

                            config.width - 0.25,

                        height:

                            config.height - 0.27,

                        folds: 12,

                        foldDepth: 0.055,

                        seed: 351 + index

                    }

                ),

                linen,

                {

                    name:

                        "Linen Fitting Room Curtain",

                    position: [

                        0,

                        0.035,

                        config.depth / 2 - 0.2

                    ]

                }

            );

            cell.add(curtain);

            if (config.interior.mirror) {

                cell.add(

                    createRoundedBoxMesh(

                        this.geometry,

                        mirror,

                        0.7,

                        1.85,

                        0.035,

                        0.015,

                        [

                            0,

                            1.4,

                            -config.depth / 2 + 0.09

                        ],

                        {

                            name:

                                "Fitting Room Mirror",

                            castShadow: false

                        }

                    )

                );

            }

            if (config.interior.bench) {

                cell.add(

                    createRoundedBoxMesh(

                        this.geometry,

                        walnut,

                        0.85,

                        0.42,

                        0.48,

                        0.06,

                        [

                            -0.14,

                            0.21,

                            -config.depth / 2 + 0.44

                        ],

                        {

                            name:

                                "Wooden Fitting Room Seat"

                        }

                    )

                );

            }

            if (config.interior.clothesHooks) {

                const metal =

                    this.materials.get("darkMetal");

                for (

                    let hook = 0;

                    hook < 2;

                    hook++

                ) {

                    cell.add(

                        createCylinderBetween(

                            this.geometry,

                            metal,

                            [

                                0.48,

                                1.75 + hook * 0.18,

                                -0.55

                            ],

                            [

                                0.36,

                                1.78 + hook * 0.18,

                                -0.55

                            ],

                            0.012

                        )

                    );

                }

            }

            if (config.interior.ceilingLight) {

                cell.add(

                    createMesh(

                        this.geometry.cylinder(

                            0.07,

                            0.07,

                            0.025,

                            20

                        ),

                        this.materials.get(

                            "lightFixture"

                        ),

                        {

                            name:

                                "Fitting Room Light",

                            position: [

                                0,

                                config.height - 0.15,

                                0

                            ],

                            castShadow: false

                        }

                    )

                );

            }

            group.add(cell);

        }

        this.groups.fittingRooms.add(group);

        this.addCollider(

            "fitting-room-structure",

            config.position[0],

            config.position[2],

            fullWidth,

            config.depth + 0.2,

            config.rotation

        );

    }


    /* ======================================================
       18. RECEPTION COUNTER
    ====================================================== */

    buildReception() {

        const config =

            ARCHITECTURE_DETAILS.reception;

        const group = createGroup(

            "Reception Counter",

            config.position,

            config.rotation

        );

        const oak =

            this.materials.get("oak");

        const walnut =

            this.materials.get("walnut");

        const travertine =

            this.materials.get("travertine");

        const body = createRoundedBoxMesh(

            this.geometry,

            oak,

            config.width,

            config.height - 0.08,

            config.depth,

            0.075,

            [

                0,

                (config.height - 0.08) / 2,

                0

            ],

            {

                name:

                    "Rounded Oak Reception Body"

            }

        );

        group.add(body);

        const top = createRoundedBoxMesh(

            this.geometry,

            travertine,

            config.width + 0.04,

            0.07,

            config.depth + 0.04,

            0.025,

            [

                0,

                config.height - 0.045,

                0

            ],

            {

                name:

                    "Travertine Countertop"

            }

        );

        group.add(top);

        const slatCount = Math.floor(

            (config.width - 0.18) / 0.045

        );

        const slats = [];

        for (

            let index = 0;

            index < slatCount;

            index++

        ) {

            slats.push({

                position: [

                    -(config.width - 0.18) / 2 +

                        0.0225 +

                        index * 0.045,

                    (config.height - 0.12) / 2,

                    config.depth / 2 + 0.012

                ]

            });

        }

        group.add(

            createInstancedMesh(

                this.geometry.box(

                    0.032,

                    config.height - 0.12,

                    0.022

                ),

                walnut,

                slats,

                {

                    name:

                        "Reception Timber Slats"

                }

            )

        );

        const tray = createRoundedBoxMesh(

            this.geometry,

            this.materials.get("brushedMetal"),

            0.52,

            0.025,

            0.3,

            0.01,

            [

                -0.65,

                config.height + 0.015,

                0

            ],

            {

                name:

                    "Minimal Metal Reception Tray"

            }

        );

        group.add(tray);

        this.groups.reception.add(group);

        this.addCollider(

            "reception-counter",

            config.position[0],

            config.position[2],

            config.width + 0.04,

            config.depth + 0.04,

            config.rotation

        );

    }


    /* ======================================================
       19. ARCHITECTURAL SIGNAGE
    ====================================================== */

    createSignTexture() {

        const canvas =

            document.createElement("canvas");

        canvas.width = 1024;

        canvas.height = 256;

        const context =

            canvas.getContext("2d");

        context.clearRect(

            0,

            0,

            canvas.width,

            canvas.height

        );

        context.textAlign = "center";

        context.textBaseline = "middle";

        context.fillStyle = "#ded4bf";

        context.font =

            "bold 86px Arial, sans-serif";

        const letters = "ARKET";

        const spacing = 18;

        const widths = Array.from(letters).map(

            letter =>

                context.measureText(letter).width

        );

        const totalWidth =

            widths.reduce(

                (total, width) => total + width,

                0

            ) +

            spacing * (letters.length - 1);

        let x =

            (canvas.width - totalWidth) / 2;

        context.textAlign = "left";

        Array.from(letters).forEach(

            (letter, index) => {

                context.fillText(

                    letter,

                    x,

                    102

                );

                x += widths[index] + spacing;

            }

        );

        context.textAlign = "center";

        context.font =

            "26px Georgia, serif";

        context.fillText(

            "A Scandinavian Summer Evening",

            canvas.width / 2,

            193

        );

        const texture =

            new THREE.CanvasTexture(canvas);

        texture.colorSpace =

            THREE.SRGBColorSpace;

        texture.needsUpdate = true;

        return texture;

    }

    buildStoreSignage() {

        const texture =

            this.createSignTexture();

        const material =

            new THREE.MeshBasicMaterial({

                map: texture,

                transparent: true,

                depthWrite: false,

                side: THREE.DoubleSide,

                toneMapped: false

            });

        this.materials.addMaterial(

            "storeSignage",

            material

        );

        const sign = createMesh(

            this.geometry.plane(

                3.2,

                0.8

            ),

            material,

            {

                name:

                    "Independent Store Concept Signage",

                position: [

                    0,

                    4.17,

                    this.dimensions.depth / 2 - 0.13

                ],

                rotation: [

                    0,

                    Math.PI,

                    0

                ],

                castShadow: false,

                receiveShadow: false

            }

        );

        this groupsPlaceholder(sign);

        this.materials.loadedTextures.add(

            texture

        );

        this.materials.textures.set(

            "architecture-signage",

            texture

        );

    }

    groupsPlaceholder(object) {

        this.groups.signage.add(object);

    }


    /* ======================================================
       20. EXTERIOR CONTEXT

       A lightweight exterior environment is visible
       through the shop's window openings.
    ====================================================== */

    buildExteriorContext() {

        const group = this.groups.exterior;

        const {

            width,

            depth

        } = this.dimensions;

        const pavement =

            this.materials.addMaterial(

                "exteriorPavement",

                new THREE.MeshStandardMaterial({

                    color: "#b8aa96",

                    roughness: 0.95,

                    metalness: 0

                })

            );

        group.add(

            createBoxMesh(

                this.geometry,

                pavement,

                width + 24,

                0.15,

                depth + 24,

                [

                    0,

                    -0.27,

                    0

                ],

                {

                    name:

                        "Exterior Natural Stone Ground",

                    castShadow: false,

                    receiveShadow: true

                }

            )

        );

        const planterMaterial =

            this.materials.get("travertine");

        const exteriorPositions = [

            [11.4, 0, 8.7],

            [11.4, 0, 1.3],

            [11.4, 0, -6.2]

        ];

        exteriorPositions.forEach(position => {

            group.add(

                createRoundedBoxMesh(

                    this.geometry,

                    planterMaterial,

                    1.1,

                    0.42,

                    1.6,

                    0.07,

                    [

                        position[0],

                        0.15,

                        position[2]

                    ],

                    {

                        name:

                            "Exterior Stone Planter"

                    }

                )

            );

            this.furnitureAnchors.set(

                `exterior-planter-${position[2]}`,

                new THREE.Vector3(

                    position[0],

                    0.36,

                    position[2]

                )

            );

        });

    }


    /* ======================================================
       21. ACCESS HELPERS
    ====================================================== */

    getRoot() {

        return this.root;

    }

    getGroup(name) {

        return this.groups[name] || null;

    }

    getAnchor(name) {

        return this.furnitureAnchors.get(name)

            ?.clone() || null;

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

            meshes,

            instances,

            colliders: this.colliders.length,

            dimensions: {

                ...this.dimensions

            }

        };

    }


    /* ======================================================
       22. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        this.root.removeFromParent();

        this.root.clear();

        this.colliders.length = 0;

        this.furnitureAnchors.clear();

        this.groups = {};

        this.initialized = false;

    }

}


/* ==========================================================
   23. ARCHITECTURE FACTORY
========================================================== */

export function createStoreArchitecture(

    options = {}

) {

    const architecture =

        new StoreArchitecture(options);

    return architecture.build();

}


/* ==========================================================
   END OF ARCHITECTURAL STORE ENVIRONMENT
========================================================== */

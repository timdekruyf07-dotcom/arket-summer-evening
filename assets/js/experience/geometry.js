/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   ARCHITECTURAL GEOMETRY LIBRARY
========================================================== */

import * as THREE from "three";

import {

    RoundedBoxGeometry

} from "three/addons/geometries/RoundedBoxGeometry.js";

import {

    getQualityConfig

} from "../config.js";

import {

    clamp,

    createSeededRandom

} from "../utils.js";


/* ==========================================================
   01. GEOMETRY CACHE
========================================================== */

export class GeometryLibrary {

    constructor(options = {}) {

        this.quality =

            options.quality || "medium";

        this.qualityConfig =

            getQualityConfig(this.quality);

        this.cache = new Map();

        this.generated = new Set();

        this.destroyed = false;

    }

    getDetail(multiplier = 1) {

        return Math.max(

            0.4,

            this.qualityConfig.geometryDetail *

            multiplier

        );

    }

    getSegments(base = 24, minimum = 6) {

        return Math.max(

            minimum,

            Math.round(

                base * this.getDetail()

            )

        );

    }

    getCached(key, factory) {

        if (this.destroyed) {

            throw new Error(

                "Geometry library has been destroyed."

            );

        }

        if (this.cache.has(key)) {

            return this.cache.get(key);

        }

        const geometry = factory();

        this.cache.set(key, geometry);

        return geometry;

    }

    register(geometry) {

        this.generated.add(geometry);

        return geometry;

    }


    /* ======================================================
       02. BASIC BOX GEOMETRY
    ====================================================== */

    box(

        width = 1,

        height = 1,

        depth = 1

    ) {

        const key = [

            "box",

            width,

            height,

            depth

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.BoxGeometry(

                width,

                height,

                depth

            );

        });

    }


    /* ======================================================
       03. ROUNDED BOX GEOMETRY
    ====================================================== */

    roundedBox(

        width = 1,

        height = 1,

        depth = 1,

        radius = 0.05,

        segments = 3

    ) {

        const maximumRadius =

            Math.min(

                width,

                height,

                depth

            ) / 2;

        const safeRadius = clamp(

            radius,

            0,

            maximumRadius

        );

        const detail =

            this.quality === "low"

                ? Math.min(segments, 2)

                : segments;

        const key = [

            "roundedBox",

            width,

            height,

            depth,

            safeRadius,

            detail

        ].join(":");

        return this.getCached(key, () => {

            if (safeRadius === 0) {

                return new THREE.BoxGeometry(

                    width,

                    height,

                    depth

                );

            }

            return new RoundedBoxGeometry(

                width,

                height,

                depth,

                detail,

                safeRadius

            );

        });

    }


    /* ======================================================
       04. CYLINDER GEOMETRY
    ====================================================== */

    cylinder(

        radiusTop = 0.1,

        radiusBottom = 0.1,

        height = 1,

        segments = 24,

        openEnded = false

    ) {

        const radialSegments =

            this.getSegments(segments);

        const key = [

            "cylinder",

            radiusTop,

            radiusBottom,

            height,

            radialSegments,

            openEnded

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.CylinderGeometry(

                radiusTop,

                radiusBottom,

                height,

                radialSegments,

                1,

                openEnded

            );

        });

    }


    /* ======================================================
       05. SPHERE GEOMETRY
    ====================================================== */

    sphere(

        radius = 0.5,

        segments = 24

    ) {

        const widthSegments =

            this.getSegments(segments, 8);

        const heightSegments =

            Math.max(

                6,

                Math.round(widthSegments / 2)

            );

        const key = [

            "sphere",

            radius,

            widthSegments,

            heightSegments

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.SphereGeometry(

                radius,

                widthSegments,

                heightSegments

            );

        });

    }


    /* ======================================================
       06. CAPSULE GEOMETRY
    ====================================================== */

    capsule(

        radius = 0.1,

        length = 0.6

    ) {

        const capSegments =

            this.quality === "low"

                ? 3

                : 6;

        const radialSegments =

            this.getSegments(16, 8);

        const key = [

            "capsule",

            radius,

            length,

            capSegments,

            radialSegments

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.CapsuleGeometry(

                radius,

                length,

                capSegments,

                radialSegments

            );

        });

    }


    /* ======================================================
       07. TORUS GEOMETRY
    ====================================================== */

    torus(

        radius = 0.5,

        tubeRadius = 0.025,

        arc = Math.PI * 2

    ) {

        const radialSegments =

            this.getSegments(12, 6);

        const tubularSegments =

            this.getSegments(64, 20);

        const key = [

            "torus",

            radius,

            tubeRadius,

            arc,

            radialSegments,

            tubularSegments

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.TorusGeometry(

                radius,

                tubeRadius,

                radialSegments,

                tubularSegments,

                arc

            );

        });

    }


    /* ======================================================
       08. PLANE GEOMETRY
    ====================================================== */

    plane(

        width = 1,

        height = 1,

        widthSegments = 1,

        heightSegments = 1

    ) {

        const key = [

            "plane",

            width,

            height,

            widthSegments,

            heightSegments

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.PlaneGeometry(

                width,

                height,

                widthSegments,

                heightSegments

            );

        });

    }


    /* ======================================================
       09. CIRCULAR GEOMETRY
    ====================================================== */

    circle(

        radius = 1,

        segments = 48

    ) {

        const detail =

            this.getSegments(segments, 12);

        const key = [

            "circle",

            radius,

            detail

        ].join(":");

        return this.getCached(key, () => {

            return new THREE.CircleGeometry(

                radius,

                detail

            );

        });

    }


    /* ======================================================
       10. LATHE GEOMETRY

       Used for vases, ceramic objects, planters
       and other rotationally symmetric forms.
    ====================================================== */

    lathe(

        profile,

        segments = 48,

        cacheKey = null

    ) {

        const points = profile.map(point => {

            return point instanceof THREE.Vector2

                ? point

                : new THREE.Vector2(

                    point[0],

                    point[1]

                );

        });

        const radialSegments =

            this.getSegments(segments, 12);

        const create = () => {

            return new THREE.LatheGeometry(

                points,

                radialSegments

            );

        };

        if (cacheKey) {

            return this.getCached(

                `lathe:${cacheKey}:${radialSegments}`,

                create

            );

        }

        return this.register(create());

    }


    /* ======================================================
       11. TUBE GEOMETRY
    ====================================================== */

    tube(

        curve,

        radius = 0.025,

        segments = 48,

        closed = false

    ) {

        return this.register(

            new THREE.TubeGeometry(

                curve,

                this.getSegments(segments, 8),

                radius,

                this.getSegments(10, 6),

                closed

            )

        );

    }


    /* ======================================================
       12. QUALITY SETTINGS
    ====================================================== */

    setQuality(quality) {

        this.quality = quality;

        this.qualityConfig =

            getQualityConfig(quality);

    }

    getStatistics() {

        return {

            cachedGeometries:

                this.cache.size,

            generatedGeometries:

                this.generated.size,

            quality:

                this.quality

        };

    }


    /* ======================================================
       13. GEOMETRY CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.destroyed = true;

        const geometries = new Set([

            ...this.cache.values(),

            ...this.generated

        ]);

        geometries.forEach(geometry => {

            geometry.dispose();

        });

        this.cache.clear();

        this.generated.clear();

    }

}


/* ==========================================================
   14. VECTOR UTILITIES
========================================================== */

export function toVector3(value) {

    if (value?.isVector3) {

        return value.clone();

    }

    if (Array.isArray(value)) {

        return new THREE.Vector3(

            value[0] ?? 0,

            value[1] ?? 0,

            value[2] ?? 0

        );

    }

    return new THREE.Vector3(

        value?.x ?? 0,

        value?.y ?? 0,

        value?.z ?? 0

    );

}


/* ==========================================================
   15. GENERAL MESH CREATION
========================================================== */

export function createMesh(

    geometry,

    material,

    options = {}

) {

    const mesh = new THREE.Mesh(

        geometry,

        material

    );

    mesh.name =

        options.name || "Store Mesh";

    if (options.position) {

        mesh.position.copy(

            toVector3(options.position)

        );

    }

    if (options.rotation) {

        const rotation = options.rotation;

        mesh.rotation.set(

            rotation[0] ?? rotation.x ?? 0,

            rotation[1] ?? rotation.y ?? 0,

            rotation[2] ?? rotation.z ?? 0

        );

    }

    if (options.scale !== undefined) {

        if (

            typeof options.scale === "number"

        ) {

            mesh.scale.setScalar(

                options.scale

            );

        } else {

            mesh.scale.copy(

                toVector3(options.scale)

            );

        }

    }

    mesh.castShadow =

        options.castShadow ?? true;

    mesh.receiveShadow =

        options.receiveShadow ?? true;

    mesh.frustumCulled =

        options.frustumCulled ?? true;

    mesh.userData = {

        ...options.userData

    };

    return mesh;

}


/* ==========================================================
   16. CREATE GROUP
========================================================== */

export function createGroup(

    name = "Store Group",

    position = [0, 0, 0],

    rotationY = 0

) {

    const group = new THREE.Group();

    group.name = name;

    group.position.copy(

        toVector3(position)

    );

    group.rotation.y = rotationY;

    return group;

}


/* ==========================================================
   17. BOX MESH HELPER
========================================================== */

export function createBoxMesh(

    geometryLibrary,

    material,

    width,

    height,

    depth,

    position = [0, 0, 0],

    options = {}

) {

    return createMesh(

        geometryLibrary.box(

            width,

            height,

            depth

        ),

        material,

        {

            ...options,

            position

        }

    );

}


/* ==========================================================
   18. ROUNDED FURNITURE MESH
========================================================== */

export function createRoundedBoxMesh(

    geometryLibrary,

    material,

    width,

    height,

    depth,

    radius,

    position = [0, 0, 0],

    options = {}

) {

    return createMesh(

        geometryLibrary.roundedBox(

            width,

            height,

            depth,

            radius,

            options.segments || 3

        ),

        material,

        {

            ...options,

            position

        }

    );

}


/* ==========================================================
   19. CYLINDER BETWEEN TWO POINTS

   Useful for clothing rails, furniture legs,
   structural supports and lighting tracks.
========================================================== */

export function createCylinderBetween(

    geometryLibrary,

    material,

    start,

    end,

    radius = 0.025,

    options = {}

) {

    const startPoint =

        toVector3(start);

    const endPoint =

        toVector3(end);

    const direction = new THREE.Vector3()

        .subVectors(

            endPoint,

            startPoint

        );

    const length = Math.max(

        0.0001,

        direction.length()

    );

    const geometry =

        geometryLibrary.cylinder(

            radius,

            radius,

            length,

            options.segments || 16

        );

    const mesh = createMesh(

        geometry,

        material,

        options

    );

    mesh.position.copy(

        startPoint.clone().add(

            endPoint

        ).multiplyScalar(0.5)

    );

    mesh.quaternion.setFromUnitVectors(

        new THREE.Vector3(0, 1, 0),

        direction.normalize()

    );

    return mesh;

}


/* ==========================================================
   20. ROUNDED RECTANGLE SHAPE
========================================================== */

export function createRoundedRectangleShape(

    width,

    height,

    radius

) {

    const shape = new THREE.Shape();

    const halfWidth = width / 2;

    const halfHeight = height / 2;

    const r = clamp(

        radius,

        0,

        Math.min(width, height) / 2

    );

    shape.moveTo(

        -halfWidth + r,

        -halfHeight

    );

    shape.lineTo(

        halfWidth - r,

        -halfHeight

    );

    shape.quadraticCurveTo(

        halfWidth,

        -halfHeight,

        halfWidth,

        -halfHeight + r

    );

    shape.lineTo(

        halfWidth,

        halfHeight - r

    );

    shape.quadraticCurveTo(

        halfWidth,

        halfHeight,

        halfWidth - r,

        halfHeight

    );

    shape.lineTo(

        -halfWidth + r,

        halfHeight

    );

    shape.quadraticCurveTo(

        -halfWidth,

        halfHeight,

        -halfWidth,

        halfHeight - r

    );

    shape.lineTo(

        -halfWidth,

        -halfHeight + r

    );

    shape.quadraticCurveTo(

        -halfWidth,

        -halfHeight,

        -halfWidth + r,

        -halfHeight

    );

    shape.closePath();

    return shape;

}


/* ==========================================================
   21. EXTRUDED ROUNDED PLATFORM

   The resulting platform is horizontal and its
   upper surface is positioned at height.
========================================================== */

export function createRoundedPlatformGeometry(

    geometryLibrary,

    width,

    depth,

    thickness = 0.1,

    radius = 0.25,

    bevel = 0.015

) {

    const key = [

        "roundedPlatform",

        width,

        depth,

        thickness,

        radius,

        bevel,

        geometryLibrary.quality

    ].join(":");

    return geometryLibrary.getCached(

        key,

        () => {

            const shape =

                createRoundedRectangleShape(

                    width,

                    depth,

                    radius

                );

            const geometry =

                new THREE.ExtrudeGeometry(

                    shape,

                    {

                        depth: thickness,

                        bevelEnabled:

                            bevel > 0,

                        bevelThickness:

                            bevel,

                        bevelSize:

                            bevel,

                        bevelSegments:

                            geometryLibrary.quality === "low"

                                ? 1

                                : 3,

                        curveSegments:

                            geometryLibrary.getSegments(

                                16,

                                6

                            )

                    }

                );

            geometry.rotateX(

                -Math.PI / 2

            );

            geometry.computeVertexNormals();

            return geometry;

        }

    );

}


/* ==========================================================
   22. OVAL CURVE

   Used by the collection's elegant curved clothing
   display structures.
========================================================== */

export function createOvalCurve(

    width,

    depth,

    height = 0,

    segments = 64

) {

    const points = [];

    for (

        let index = 0;

        index < segments;

        index++

    ) {

        const angle =

            index / segments *

            Math.PI * 2;

        points.push(

            new THREE.Vector3(

                Math.cos(angle) *

                    width / 2,

                height,

                Math.sin(angle) *

                    depth / 2

            )

        );

    }

    return new THREE.CatmullRomCurve3(

        points,

        true,

        "centripetal"

    );

}


/* ==========================================================
   23. OVAL CLOTHING RAIL
========================================================== */

export function createOvalRail(

    geometryLibrary,

    material,

    width,

    depth,

    height,

    tubeRadius = 0.022

) {

    const curve = createOvalCurve(

        width,

        depth,

        height

    );

    const geometry =

        geometryLibrary.tube(

            curve,

            tubeRadius,

            96,

            true

        );

    return createMesh(

        geometry,

        material,

        {

            name:

                "Oval Clothing Rail",

            castShadow:

                true,

            receiveShadow:

                true

        }

    );

}


/* ==========================================================
   24. ARCH SHAPE

   Local coordinates:
   X = width
   Y = height
   Bottom of the arch is located at Y = 0.
========================================================== */

export function createArchShape(

    width,

    height,

    archHeight = width / 2

) {

    const shape = new THREE.Shape();

    const halfWidth = width / 2;

    const safeArchHeight = clamp(

        archHeight,

        0.01,

        height

    );

    const shoulderHeight =

        height - safeArchHeight;

    const bezierConstant =

        0.5522847498;

    shape.moveTo(

        -halfWidth,

        0

    );

    shape.lineTo(

        halfWidth,

        0

    );

    shape.lineTo(

        halfWidth,

        shoulderHeight

    );

    shape.bezierCurveTo(

        halfWidth,

        shoulderHeight +

            safeArchHeight * bezierConstant,

        halfWidth * bezierConstant,

        height,

        0,

        height

    );

    shape.bezierCurveTo(

        -halfWidth * bezierConstant,

        height,

        -halfWidth,

        shoulderHeight +

            safeArchHeight * bezierConstant,

        -halfWidth,

        shoulderHeight

    );

    shape.lineTo(

        -halfWidth,

        0

    );

    shape.closePath();

    return shape;

}


/* ==========================================================
   25. ARCH OPENING GEOMETRY

   Creates a complete wall panel with an arched
   entrance opening extending from the floor.
========================================================== */

export function createArchOpeningGeometry(

    geometryLibrary,

    wallWidth,

    wallHeight,

    openingWidth,

    openingHeight,

    archHeight,

    thickness = 0.15

) {

    const key = [

        "archOpening",

        wallWidth,

        wallHeight,

        openingWidth,

        openingHeight,

        archHeight,

        thickness

    ].join(":");

    return geometryLibrary.getCached(

        key,

        () => {

            const shape = new THREE.Shape();

            const wallHalf = wallWidth / 2;

            const openingHalf = openingWidth / 2;

            const safeArchHeight = clamp(

                archHeight,

                0.01,

                openingHeight

            );

            const shoulderHeight =

                openingHeight - safeArchHeight;

            const k = 0.5522847498;

            shape.moveTo(

                -wallHalf,

                0

            );

            shape.lineTo(

                -openingHalf,

                0

            );

            shape.lineTo(

                -openingHalf,

                shoulderHeight

            );

            shape.bezierCurveTo(

                -openingHalf,

                shoulderHeight +

                    safeArchHeight * k,

                -openingHalf * k,

                openingHeight,

                0,

                openingHeight

            );

            shape.bezierCurveTo(

                openingHalf * k,

                openingHeight,

                openingHalf,

                shoulderHeight +

                    safeArchHeight * k,

                openingHalf,

                shoulderHeight

            );

            shape.lineTo(

                openingHalf,

                0

            );

            shape.lineTo(

                wallHalf,

                0

            );

            shape.lineTo(

                wallHalf,

                wallHeight

            );

            shape.lineTo(

                -wallHalf,

                wallHeight

            );

            shape.closePath();

            const geometry =

                new THREE.ExtrudeGeometry(

                    shape,

                    {

                        depth: thickness,

                        bevelEnabled: false,

                        curveSegments:

                            geometryLibrary.getSegments(

                                24,

                                10

                            )

                    }

                );

            geometry.translate(

                0,

                0,

                -thickness / 2

            );

            geometry.computeVertexNormals();

            return geometry;

        }

    );

}


/* ==========================================================
   26. RIBBED LINEN CURTAIN

   Creates vertical folds using a lightweight
   subdivided surface.

   The curtain extends upwards from local Y = 0.
========================================================== */

export function createCurtainGeometry(

    geometryLibrary,

    {

        width = 1.6,

        height = 2.8,

        folds = 12,

        foldDepth = 0.05,

        bottomWave = 0.015,

        seed = 120

    } = {}

) {

    const segmentsX =

        Math.max(

            16,

            Math.round(

                folds *

                geometryLibrary.getDetail() *

                6

            )

        );

    const segmentsY =

        geometryLibrary.quality === "low"

            ? 5

            : 12;

    const geometry = new THREE.PlaneGeometry(

        width,

        height,

        segmentsX,

        segmentsY

    );

    const positions =

        geometry.attributes.position;

    const random =

        createSeededRandom(seed);

    const phase =

        random() * Math.PI * 2;

    for (

        let index = 0;

        index < positions.count;

        index++

    ) {

        const originalX =

            positions.getX(index);

        const originalY =

            positions.getY(index);

        const u =

            originalX / width + 0.5;

        const v =

            originalY / height + 0.5;

        const fold = Math.sin(

            u * Math.PI * 2 * folds +

            phase

        );

        const secondaryFold = Math.sin(

            u *

            Math.PI *

            2 *

            folds *

            2 +

            phase

        ) * 0.12;

        const depth =

            (fold + secondaryFold) *

            foldDepth *

            (0.88 + v * 0.12);

        const hemWave = Math.sin(

            u * Math.PI * 2 * folds

        ) *

            bottomWave *

            Math.pow(1 - v, 4);

        positions.setXYZ(

            index,

            originalX,

            originalY +

                height / 2 +

                hemWave,

            depth

        );

    }

    positions.needsUpdate = true;

    geometry.computeVertexNormals();

    geometry.computeBoundingBox();

    geometry.computeBoundingSphere();

    return geometryLibrary.register(

        geometry

    );

}


/* ==========================================================
   27. DRAPED LINEN PANEL
========================================================== */

export function createLinenPanel(

    geometryLibrary,

    material,

    configuration = {}

) {

    const geometry = createCurtainGeometry(

        geometryLibrary,

        configuration

    );

    return createMesh(

        geometry,

        material,

        {

            name: "Draped Linen Panel",

            position:

                configuration.position ||

                [0, 0, 0],

            castShadow:

                configuration.castShadow ?? true,

            receiveShadow: true

        }

    );

}


/* ==========================================================
   28. CURVED UPHOLSTERED BENCH GEOMETRY

   A curved seat segment following an arc
   in the horizontal X/Z plane.
========================================================== */

export function createCurvedSeatGeometry(

    geometryLibrary,

    {

        radius = 2.6,

        depth = 0.85,

        thickness = 0.22,

        startAngle = -0.75,

        endAngle = 0.75,

        bevel = 0.045

    } = {}

) {

    const shape = new THREE.Shape();

    const innerRadius =

        Math.max(0.1, radius - depth / 2);

    const outerRadius =

        radius + depth / 2;

    const steps =

        geometryLibrary.getSegments(48, 16);

    for (

        let index = 0;

        index <= steps;

        index++

    ) {

        const angle =

            startAngle +

            (endAngle - startAngle) *

            index / steps;

        const x =

            Math.sin(angle) *

            outerRadius;

        const y =

            Math.cos(angle) *

            outerRadius;

        if (index === 0) {

            shape.moveTo(x, y);

        } else {

            shape.lineTo(x, y);

        }

    }

    for (

        let index = steps;

        index >= 0;

        index--

    ) {

        const angle =

            startAngle +

            (endAngle - startAngle) *

            index / steps;

        shape.lineTo(

            Math.sin(angle) * innerRadius,

            Math.cos(angle) * innerRadius

        );

    }

    shape.closePath();

    const geometry =

        new THREE.ExtrudeGeometry(

            shape,

            {

                depth: thickness,

                bevelEnabled:

                    bevel > 0,

                bevelThickness:

                    bevel,

                bevelSize:

                    bevel,

                bevelSegments:

                    geometryLibrary.quality === "low"

                        ? 2

                        : 4,

                curveSegments: steps

            }

        );

    geometry.rotateX(

        -Math.PI / 2

    );

    geometry.computeVertexNormals();

    geometry.computeBoundingBox();

    geometry.computeBoundingSphere();

    return geometryLibrary.register(

        geometry

    );

}


/* ==========================================================
   29. NATURAL PLANT LEAF GEOMETRY

   A curved, lightweight leaf surface with
   a central ridge and tapered silhouette.
========================================================== */

export function createLeafGeometry(

    geometryLibrary,

    {

        width = 0.2,

        length = 0.45,

        curvature = 0.09,

        twist = 0.1

    } = {}

) {

    const widthSegments =

        geometryLibrary.quality === "low"

            ? 4

            : 8;

    const lengthSegments =

        geometryLibrary.quality === "low"

            ? 6

            : 12;

    const geometry =

        new THREE.PlaneGeometry(

            width,

            length,

            widthSegments,

            lengthSegments

        );

    const position =

        geometry.attributes.position;

    for (

        let index = 0;

        index < position.count;

        index++

    ) {

        const x = position.getX(index);

        const y = position.getY(index);

        const v = clamp(

            y / length + 0.5,

            0,

            1

        );

        const u = x / (width / 2);

        const silhouette = Math.pow(

            Math.sin(v * Math.PI),

            0.72

        );

        const taperedX =

            x * silhouette;

        const bentZ =

            Math.sin(v * Math.PI) *

                curvature +

            Math.abs(u) *

                curvature *

                0.2 +

            u *

                v *

                twist;

        position.setXYZ(

            index,

            taperedX,

            y + length / 2,

            bentZ

        );

    }

    position.needsUpdate = true;

    geometry.computeVertexNormals();

    geometry.computeBoundingSphere();

    return geometryLibrary.register(

        geometry

    );

}


/* ==========================================================
   30. SUBTLE CLOTH SURFACE

   General lightweight fabric geometry for
   decorative cushions and textile details.
========================================================== */

export function createClothGeometry(

    geometryLibrary,

    {

        width = 0.7,

        height = 1,

        folds = 5,

        depth = 0.035,

        seed = 355

    } = {}

) {

    const geometry = new THREE.PlaneGeometry(

        width,

        height,

        geometryLibrary.getSegments(24, 8),

        geometryLibrary.getSegments(20, 6)

    );

    const random =

        createSeededRandom(seed);

    const phase =

        random() * Math.PI * 2;

    const positions =

        geometry.attributes.position;

    for (

        let index = 0;

        index < positions.count;

        index++

    ) {

        const x = positions.getX(index);

        const y = positions.getY(index);

        const u = x / width + 0.5;

        const v = y / height + 0.5;

        const wrinkle = Math.sin(

            u * Math.PI * 2 * folds +

            v * 1.2 +

            phase

        ) *

            depth *

            (0.4 + (1 - v) * 0.6);

        positions.setZ(

            index,

            wrinkle

        );

    }

    positions.needsUpdate = true;

    geometry.computeVertexNormals();

    return geometryLibrary.register(

        geometry

    );

}


/* ==========================================================
   31. GLASS BLOCK
========================================================== */

export function createGlassBlock(

    geometryLibrary,

    material,

    width = 0.25,

    height = 0.25,

    depth = 0.12,

    position = [0, 0, 0]

) {

    return createRoundedBoxMesh(

        geometryLibrary,

        material,

        width,

        height,

        depth,

        Math.min(

            0.018,

            depth / 3

        ),

        position,

        {

            name: "Glass Building Block",

            castShadow: false,

            receiveShadow: true,

            segments: 2

        }

    );

}


/* ==========================================================
   32. INSTANCED MESH CREATION

   Identical objects are rendered together using
   a single instanced mesh.
========================================================== */

export function createInstancedMesh(

    geometry,

    material,

    transforms,

    options = {}

) {

    const mesh = new THREE.InstancedMesh(

        geometry,

        material,

        transforms.length

    );

    mesh.name =

        options.name || "Instanced Store Objects";

    mesh.castShadow =

        options.castShadow ?? true;

    mesh.receiveShadow =

        options.receiveShadow ?? true;

    const dummy = new THREE.Object3D();

    transforms.forEach(

        (transform, index) => {

            dummy.position.copy(

                toVector3(

                    transform.position ||

                    [0, 0, 0]

                )

            );

            if (transform.rotation) {

                dummy.rotation.set(

                    transform.rotation[0] || 0,

                    transform.rotation[1] || 0,

                    transform.rotation[2] || 0

                );

            } else {

                dummy.rotation.set(

                    0,

                    0,

                    0

                );

            }

            if (

                typeof transform.scale ===

                "number"

            ) {

                dummy.scale.setScalar(

                    transform.scale

                );

            } else {

                dummy.scale.copy(

                    toVector3(

                        transform.scale ||

                        [1, 1, 1]

                    )

                );

            }

            dummy.updateMatrix();

            mesh.setMatrixAt(

                index,

                dummy.matrix

            );

            if (transform.color) {

                mesh.setColorAt(

                    index,

                    new THREE.Color(

                        transform.color

                    )

                );

            }

        }

    );

    mesh.instanceMatrix.needsUpdate = true;

    if (mesh.instanceColor) {

        mesh.instanceColor.needsUpdate = true;

    }

    mesh.computeBoundingBox();

    mesh.computeBoundingSphere();

    return mesh;

}


/* ==========================================================
   33. COLLISION BOUNDING BOX HELPERS
========================================================== */

export function createObjectBounds(

    object,

    padding = 0

) {

    object.updateWorldMatrix(

        true,

        true

    );

    const bounds = new THREE.Box3()

        .setFromObject(object);

    if (padding !== 0) {

        bounds.expandByScalar(

            padding

        );

    }

    return bounds;

}

export function createFloorBounds(

    x,

    z,

    width,

    depth,

    rotation = 0,

    padding = 0

) {

    const halfWidth =

        width / 2 + padding;

    const halfDepth =

        depth / 2 + padding;

    const cosine =

        Math.abs(Math.cos(rotation));

    const sine =

        Math.abs(Math.sin(rotation));

    const extentX =

        halfWidth * cosine +

        halfDepth * sine;

    const extentZ =

        halfWidth * sine +

        halfDepth * cosine;

    return {

        minX: x - extentX,

        maxX: x + extentX,

        minZ: z - extentZ,

        maxZ: z + extentZ

    };

}


/* ==========================================================
   34. SIMPLE MESH DISPOSAL

   Does not dispose shared geometry or materials
   unless explicitly requested.
========================================================== */

export function removeObject(

    object,

    {

        disposeGeometry = false,

        disposeMaterial = false

    } = {}

) {

    if (!object) {

        return;

    }

    const geometries = new Set();

    const materials = new Set();

    object.traverse?.(child => {

        if (

            disposeGeometry &&

            child.geometry

        ) {

            geometries.add(

                child.geometry

            );

        }

        if (disposeMaterial && child.material) {

            if (Array.isArray(child.material)) {

                child.material.forEach(material => {

                    materials.add(material);

                });

            } else {

                materials.add(child.material);

            }

        }

    });

    geometries.forEach(geometry => {

        geometry.dispose();

    });

    materials.forEach(material => {

        material.dispose();

    });

    object.removeFromParent?.();

}


/* ==========================================================
   35. GEOMETRY FACTORY
========================================================== */

export function createGeometryLibrary(

    options = {}

) {

    return new GeometryLibrary(

        options

    );

}


/* ==========================================================
   END OF ARCHITECTURAL GEOMETRY LIBRARY
========================================================== */

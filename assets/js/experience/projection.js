/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   ORCHESTRA AND LINEN PROJECTION
========================================================== */

import * as THREE from "three";

import {

    ASSETS,

    PROJECTION_CONFIG

} from "../config.js";

import {

    EventManager,

    appEvents

} from "../utils.js";

import {

    createGroup,

    createMesh,

    createBoxMesh,

    createRoundedBoxMesh,

    createCylinderBetween,

    createCurtainGeometry

} from "./geometry.js";


/* ==========================================================
   01. ORCHESTRA PROJECTION CONTROLLER
========================================================== */

export class OrchestraProjection {

    constructor(options = {}) {

        this.scene = options.scene;

        this.geometry = options.geometry;

        this.materials = options.materials;

        this.quality =

            options.quality || "medium";

        this.root = createGroup(

            "ARKET Orchestra Projection"

        );

        this.config = PROJECTION_CONFIG;

        this.events = new EventManager();

        this.linenGroup = null;

        this.screenGroup = null;

        this.projectorGroup = null;

        this.screenMeshes = [];

        this.linenMeshes = [];

        this.screenMaterial = null;

        this.video = null;

        this.videoTexture = null;

        this.fallbackTexture = null;

        this.textureLoader =

            new THREE.TextureLoader();

        this.fallbackPromise = null;

        this.videoPromise = null;

        this.mediaCleanup = null;

        this.active = false;

        this.initialized = false;

        this.destroyed = false;

        this.videoAvailable = false;

        this.usingVideo = false;

        this.operationId = 0;

        this.onUpdate =

            options.onUpdate || (() => {});

    }


    /* ======================================================
       02. BUILD PROJECTION INSTALLATION
    ====================================================== */

    build() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.createGroups();

        this.createScreenMaterial();

        this.buildLinenInstallation();

        this.buildSuspensionSystem();

        this.buildProjector();

        this.registerEvents();

        this.scene.add(this.root);

        this.root.updateMatrixWorld(true);

        this.initialized = true;

        return this;

    }


    /* ======================================================
       03. PROJECTION GROUPS
    ====================================================== */

    createGroups() {

        this.linenGroup = createGroup(

            "Cream Linen Installation"

        );

        this.screenGroup = createGroup(

            "Orchestra Projected Image"

        );

        this.projectorGroup = createGroup(

            "Ceiling Mounted Projector"

        );

        this.root.add(

            this.linenGroup,

            this.screenGroup,

            this.projectorGroup

        );

    }


    /* ======================================================
       04. PROJECTED MATERIAL

       The screen uses the projected image combined
       with the soft lighting and roughness of linen.
    ====================================================== */

    createScreenMaterial() {

        this.screenMaterial =

            new THREE.MeshStandardMaterial({

                color: "#e9dec9",

                roughness: 0.98,

                metalness: 0,

                emissive: "#fff1dc",

                emissiveIntensity: 0.16,

                side: THREE.DoubleSide,

                transparent: false,

                toneMapped: true

            });

        this.screenMaterial.name =

            "Orchestra Image Projected On Linen";

    }


    /* ======================================================
       05. LINEN PANEL INSTALLATION
    ====================================================== */

    buildLinenInstallation() {

        const config = this.config;

        const linen = config.linenPanels;

        const material =

            this.materials.get("linen");

        const panelCount = linen.count;

        const panelWidth =

            config.width / panelCount;

        const linenHeight = linen.height;

        const linenBottom =

            config.position.y -

            linenHeight / 2;

        const projectionBottom =

            config.position.y -

            config.height / 2;

        for (

            let index = 0;

            index < panelCount;

            index++

        ) {

            const panelX =

                config.position.x -

                config.width / 2 +

                panelWidth / 2 +

                index * panelWidth;

            const seed =

                3100 + index * 75;


            /* ------------------------------------------
               Full-height natural linen panel
            ------------------------------------------ */

            const linenGeometry =

                createCurtainGeometry(

                    this.geometry,

                    {

                        width: panelWidth + 0.012,

                        height: linenHeight,

                        folds: linen.folds,

                        foldDepth: linen.foldDepth,

                        bottomWave: 0.008,

                        seed

                    }

                );

            const linenPanel = createMesh(

                linenGeometry,

                material,

                {

                    name:

                        `Cream Linen Panel ${index + 1}`,

                    position: [

                        panelX,

                        linenBottom,

                        config.position.z

                    ],

                    castShadow: true,

                    receiveShadow: true

                }

            );

            this.linenGroup.add(linenPanel);

            this.linenMeshes.push(linenPanel);


            /* ------------------------------------------
               Projected image surface

               Uses matching folds and a very small
               forward offset above the actual linen.
            ------------------------------------------ */

            const screenGeometry =

                createCurtainGeometry(

                    this.geometry,

                    {

                        width: panelWidth,

                        height: config.height,

                        folds: linen.folds,

                        foldDepth: linen.foldDepth,

                        bottomWave: 0,

                        seed

                    }

                );

            this.createPanelUVs(

                screenGeometry,

                index,

                panelCount

            );

            const screen = createMesh(

                screenGeometry,

                this.screenMaterial,

                {

                    name:

                        `Projected Orchestra Panel ${index + 1}`,

                    position: [

                        panelX,

                        projectionBottom,

                        config.position.z + 0.008

                    ],

                    castShadow: false,

                    receiveShadow: true,

                    userData: {

                        interactionId:

                            "orchestra"

                    }

                }

            );

            /*
               The projected surface stays hidden
               until an image or video is available.
               Without media, the visitor simply sees
               the original cream-coloured linen.
            */

            screen.visible = false;

            this.screenMeshes.push(screen);

            this.screenGroup.add(screen);

        }

        this.screenGroup.userData.interactionId =

            "orchestra";

        this.linenGroup.userData.interactionId =

            "orchestra";

    }


    /* ======================================================
       06. DIVIDE IMAGE ACROSS LINEN PANELS

       Each separate panel displays its own portion
       of the complete projected orchestra image.
    ====================================================== */

    createPanelUVs(

        geometry,

        panelIndex,

        panelCount

    ) {

        const uv = geometry.attributes.uv;

        const originalUVs =

            new Float32Array(uv.count * 2);

        for (

            let index = 0;

            index < uv.count;

            index++

        ) {

            const localU = uv.getX(index);

            const localV = uv.getY(index);

            const globalU =

                (

                    panelIndex + localU

                ) / panelCount;

            uv.setXY(

                index,

                globalU,

                localV

            );

            originalUVs[index * 2] =

                globalU;

            originalUVs[index * 2 + 1] =

                localV;

        }

        geometry.userData.projectionUVs =

            originalUVs;

        uv.needsUpdate = true;

    }


    /* ======================================================
       07. MEDIA ASPECT RATIO

       Preserve the original image proportions
       without stretching the orchestra.
    ====================================================== */

    updateMediaAspectRatio(

        mediaWidth,

        mediaHeight

    ) {

        if (

            !mediaWidth ||

            !mediaHeight

        ) {

            return;

        }

        const sourceAspect =

            mediaWidth / mediaHeight;

        const screenAspect =

            this.config.width /

            this.config.height;

        let scaleX = 1;

        let scaleY = 1;

        if (sourceAspect > screenAspect) {

            scaleX =

                screenAspect / sourceAspect;

        } else {

            scaleY =

                sourceAspect / screenAspect;

        }

        const offsetX =

            (1 - scaleX) / 2;

        const offsetY =

            (1 - scaleY) / 2;

        this.screenMeshes.forEach(mesh => {

            const geometry = mesh.geometry;

            const uv = geometry.attributes.uv;

            const source =

                geometry.userData.projectionUVs;

            if (!source) {

                return;

            }

            for (

                let index = 0;

                index < uv.count;

                index++

            ) {

                const u =

                    source[index * 2];

                const v =

                    source[index * 2 + 1];

                uv.setXY(

                    index,

                    u * scaleX + offsetX,

                    v * scaleY + offsetY

                );

            }

            uv.needsUpdate = true;

        });

    }


    /* ======================================================
       08. LINEN SUSPENSION SYSTEM
    ====================================================== */

    buildSuspensionSystem() {

        const config = this.config;

        const linen = config.linenPanels;

        const group = this.linenGroup;

        const metal =

            this.materials.get("darkMetal");

        const oak =

            this.materials.get("oak");

        const topY =

            config.position.y +

            linen.height / 2;


        /* ----------------------------------------------
           Minimal upper suspension track
        ---------------------------------------------- */

        group.add(

            createBoxMesh(

                this.geometry,

                metal,

                config.width + 0.25,

                0.055,

                0.085,

                [

                    config.position.x,

                    topY + 0.025,

                    config.position.z

                ],

                {

                    name:

                        "Linen Suspension Track"

                }

            )

        );


        /* ----------------------------------------------
           Warm wooden architectural top trim
        ---------------------------------------------- */

        group.add(

            createBoxMesh(

                this.geometry,

                oak,

                config.width + 0.3,

                0.12,

                0.17,

                [

                    config.position.x,

                    topY + 0.12,

                    config.position.z - 0.025

                ],

                {

                    name:

                        "Oak Projection Installation Trim"

                }

            )

        );


        /* ----------------------------------------------
           Small individual fabric supports
        ---------------------------------------------- */

        const supportCount =

            linen.count * 2;

        for (

            let index = 0;

            index < supportCount;

            index++

        ) {

            const x =

                config.position.x -

                config.width / 2 +

                config.width *

                    (

                        (index + 0.5) /

                        supportCount

                    );

            group.add(

                createMesh(

                    this.geometry.cylinder(

                        0.008,

                        0.008,

                        0.065,

                        8

                    ),

                    metal,

                    {

                        name:

                            "Linen Panel Support",

                        position: [

                            x,

                            topY,

                            config.position.z

                        ],

                        castShadow: false

                    }

                )

            );

        }

    }


    /* ======================================================
       09. PHYSICAL PROJECTOR
    ====================================================== */

    buildProjector() {

        const config =

            this.config.projector;

        const group =

            this.projectorGroup;

        group.position.set(

            config.position[0],

            config.position[1],

            config.position[2]

        );

        const target =

            new THREE.Vector3(

                config.target[0],

                config.target[1],

                config.target[2]

            );

        /*
           The physical projector faces the linen
           installation but does not use an expensive
           volumetric light beam.
        */

        const direction = target

            .clone()

            .sub(group.position)

            .normalize();

        group.quaternion.setFromUnitVectors(

            new THREE.Vector3(0, 0, -1),

            direction

        );

        const material =

            this.materials.get("projector");

        const lensMaterial =

            this.materials.get("projectorLens");


        /* ----------------------------------------------
           Discreet projector body
        ---------------------------------------------- */

        group.add(

            createRoundedBoxMesh(

                this.geometry,

                material,

                config.width,

                config.height,

                config.depth,

                0.025,

                [0, 0, 0],

                {

                    name:

                        "Minimal Ceiling Projector Housing",

                    segments: 3

                }

            )

        );


        /* ----------------------------------------------
           Projector lens housing
        ---------------------------------------------- */

        const lensHousing =

            createMesh(

                this.geometry.cylinder(

                    0.057,

                    0.057,

                    0.055,

                    24

                ),

                material,

                {

                    name:

                        "Projector Lens Housing",

                    position: [

                        -0.07,

                        0,

                        -config.depth / 2

                    ],

                    rotation: [

                        Math.PI / 2,

                        0,

                        0

                    ],

                    castShadow: false

                }

            );

        group.add(lensHousing);


        /* ----------------------------------------------
           Illuminated optical lens
        ---------------------------------------------- */

        const lens =

            createMesh(

                this.geometry.cylinder(

                    0.045,

                    0.045,

                    0.01,

                    24

                ),

                lensMaterial,

                {

                    name:

                        "Projector Optical Lens",

                    position: [

                        -0.07,

                        0,

                        -config.depth / 2 - 0.03

                    ],

                    rotation: [

                        Math.PI / 2,

                        0,

                        0

                    ],

                    castShadow: false

                }

            );

        group.add(lens);


        /* ----------------------------------------------
           Ceiling mounting bracket
        ---------------------------------------------- */

        const worldMount = createCylinderBetween(

            this.geometry,

            material,

            [

                config.position[0],

                config.position[1],

                config.position[2]

            ],

            [

                config.position[0],

                5.12,

                config.position[2]

            ],

            0.018,

            {

                name:

                    "Projector Ceiling Mount",

                castShadow: true

            }

        );

        this.root.add(worldMount);

    }


    /* ======================================================
       10. REGISTER MEDIA EVENTS
    ====================================================== */

    registerEvents() {

        this.events.add(

            document,

            "visibilitychange",

            () => {

                if (document.hidden) {

                    this.pause();

                } else if (this.active) {

                    this.resume();

                }

            }

        );

    }


    /* ======================================================
       11. LOAD FALLBACK ORCHESTRA IMAGE
    ====================================================== */

    loadFallbackImage() {

        if (this.fallbackTexture) {

            return Promise.resolve(

                this.fallbackTexture

            );

        }

        if (this.fallbackPromise) {

            return this.fallbackPromise;

        }

        this.fallbackPromise =

            new Promise(resolve => {

                let finished = false;

                let timer;

                const finish = texture => {

                    if (finished) {

                        texture?.dispose();

                        return;

                    }

                    finished = true;

                    clearTimeout(timer);

                    if (this.destroyed) {

                        texture?.dispose();

                        resolve(null);

                        return;

                    }

                    if (texture) {

                        texture.colorSpace =

                            THREE.SRGBColorSpace;

                        texture.wrapS =

                            THREE.ClampToEdgeWrapping;

                        texture.wrapT =

                            THREE.ClampToEdgeWrapping;

                        texture.minFilter =

                            THREE.LinearFilter;

                        texture.magFilter =

                            THREE.LinearFilter;

                        texture.generateMipmaps =

                            false;

                        texture.needsUpdate =

                            true;

                        this.fallbackTexture =

                            texture;

                        if (!this.usingVideo) {

                            this.applyScreenTexture(

                                texture,

                                texture.image?.width,

                                texture.image?.height

                            );

                        }

                    }

                    resolve(texture || null);

                };

                timer = setTimeout(() => {

                    finish(null);

                }, 6000);

                try {

                    this.textureLoader.load(

                        this.config.playback

                            .fallbackImage ||

                            ASSETS.images.orchestra,

                        texture => {

                            finish(texture);

                        },

                        undefined,

                        () => {

                            finish(null);

                        }

                    );

                } catch {

                    finish(null);

                }

            }).finally(() => {

                this.fallbackPromise = null;

            });

        return this.fallbackPromise;

    }


    /* ======================================================
       12. CREATE VIDEO ELEMENT

       The video is muted because the soundtrack is
       controlled by the separate audio module.
    ====================================================== */

    createVideo() {

        if (this.video) {

            return this.video;

        }

        const video =

            document.createElement("video");

        video.muted = true;

        video.defaultMuted = true;

        video.loop = true;

        video.autoplay = false;

        video.playsInline = true;

        video.preload = "none";

        video.crossOrigin = "anonymous";

        video.setAttribute(

            "playsinline",

            ""

        );

        video.setAttribute(

            "webkit-playsinline",

            ""

        );

        video.setAttribute(

            "muted",

            ""

        );

        video.src =

            ASSETS.video.orchestra;

        this.video = video;

        this.events.add(

            video,

            "error",

            () => {

                if (this.destroyed) {

                    return;

                }

                this.videoAvailable = false;

                this.useFallbackImage();

            }

        );

        this.events.add(

            video,

            "loadedmetadata",

            () => {

                if (this.usingVideo) {

                    this.updateMediaAspectRatio(

                        video.videoWidth,

                        video.videoHeight

                    );

                }

            }

        );

        return video;

    }


    /* ======================================================
       13. PREPARE PROJECTION MEDIA
    ====================================================== */

    async prepare() {

        if (this.destroyed) {

            return false;

        }

        /*
           The fallback image is lightweight and
           supports devices where video is unavailable.

           Video is loaded only when playback starts.
        */

        const texture =

            await this.loadFallbackImage();

        return Boolean(texture);

    }


    /* ======================================================
       14. VIDEO READINESS
    ====================================================== */

    loadVideo() {

        if (this.destroyed) {

            return Promise.resolve(false);

        }

        if (this.videoAvailable) {

            return Promise.resolve(true);

        }

        if (this.videoPromise) {

            return this.videoPromise;

        }

        const video = this.createVideo();

        this.videoPromise =

            new Promise(resolve => {

                let finished = false;

                let timer;

                const cleanup = () => {

                    clearTimeout(timer);

                    video.removeEventListener(

                        "loadeddata",

                        handleReady

                    );

                    video.removeEventListener(

                        "canplay",

                        handleReady

                    );

                    video.removeEventListener(

                        "error",

                        handleError

                    );

                    this.mediaCleanup = null;

                };

                const finish = available => {

                    if (finished) {

                        return;

                    }

                    finished = true;

                    cleanup();

                    this.videoAvailable =

                        available &&

                        !this.destroyed;

                    resolve(

                        this.videoAvailable

                    );

                };

                const handleReady = () => {

                    finish(true);

                };

                const handleError = () => {

                    finish(false);

                };

                this.mediaCleanup = () => {

                    finish(false);

                };

                if (video.readyState >= 2) {

                    finish(true);

                    return;

                }

                video.addEventListener(

                    "loadeddata",

                    handleReady

                );

                video.addEventListener(

                    "canplay",

                    handleReady

                );

                video.addEventListener(

                    "error",

                    handleError

                );

                timer = setTimeout(() => {

                    finish(false);

                }, 10000);

                video.preload = "auto";

                try {

                    video.load();

                } catch {

                    finish(false);

                }

            }).finally(() => {

                this.videoPromise = null;

            });

        return this.videoPromise;

    }


    /* ======================================================
       15. CREATE VIDEO TEXTURE
    ====================================================== */

    getVideoTexture() {

        if (this.videoTexture) {

            return this.videoTexture;

        }

        if (!this.video) {

            return null;

        }

        const texture = new THREE.VideoTexture(

            this.video

        );

        texture.colorSpace =

            THREE.SRGBColorSpace;

        texture.minFilter =

            THREE.LinearFilter;

        texture.magFilter =

            THREE.LinearFilter;

        texture.generateMipmaps = false;

        texture.wrapS =

            THREE.ClampToEdgeWrapping;

        texture.wrapT =

            THREE.ClampToEdgeWrapping;

        this.videoTexture = texture;

        return texture;

    }


    /* ======================================================
       16. APPLY MEDIA TO LINEN
    ====================================================== */

    applyScreenTexture(

        texture,

        width,

        height

    ) {

        if (

            !this.screenMaterial ||

            !texture ||

            this.destroyed

        ) {

            return;

        }

        this.screenMaterial.map = texture;

        this.screenMaterial.color.set(

            "#e9dec9"

        );

        this.screenMaterial.emissiveMap =

            texture;

        this.screenMaterial.emissive.set(

            "#fff1df"

        );

        this.screenMaterial.emissiveIntensity =

            0.36;

        this.screenMaterial.needsUpdate = true;

        this.updateMediaAspectRatio(

            width,

            height

        );

        this.screenMeshes.forEach(mesh => {

            mesh.visible = true;

        });

        this.onUpdate();

        appEvents.emit(

            "projection:mediaChanged",

            {

                video:

                    this.usingVideo

            }

        );

    }


    /* ======================================================
       17. DISPLAY FALLBACK IMAGE
    ====================================================== */

    useFallbackImage() {

        this.usingVideo = false;

        if (this.video && !this.video.paused) {

            this.video.pause();

        }

        if (this.fallbackTexture) {

            this.applyScreenTexture(

                this.fallbackTexture,

                this.fallbackTexture.image?.width,

                this.fallbackTexture.image?.height

            );

        } else {

            this.screenMeshes.forEach(mesh => {

                mesh.visible = false;

            });

            this.loadFallbackImage();

        }

    }


    /* ======================================================
       18. START ORCHESTRA PLAYBACK
    ====================================================== */

    async start() {

        if (this.destroyed) {

            return false;

        }

        this.active = true;

        if (document.hidden) {

            return false;

        }

        const operationId =

            ++this.operationId;

        if (!this.fallbackTexture) {

            this.loadFallbackImage();

        }

        const available =

            await this.loadVideo();

        if (

            !available ||

            this.destroyed ||

            !this.active ||

            document.hidden ||

            operationId !== this.operationId

        ) {

            if (

                !this.destroyed &&

                operationId === this.operationId

            ) {

                this.useFallbackImage();

            }

            return false;

        }

        try {

            this.video.muted = true;

            await this.video.play();

            if (

                this.destroyed ||

                !this.active ||

                document.hidden ||

                operationId !== this.operationId

            ) {

                if (

                    !this.active ||

                    document.hidden

                ) {

                    this.video.pause();

                }

                return false;

            }

            this.usingVideo = true;

            this.applyScreenTexture(

                this.getVideoTexture(),

                this.video.videoWidth,

                this.video.videoHeight

            );

            appEvents.emit(

                "projection:playing"

            );

            return true;

        } catch {

            if (

                !this.destroyed &&

                operationId === this.operationId

            ) {

                this.useFallbackImage();

            }

            return false;

        }

    }


    /* ======================================================
       19. PAUSE PLAYBACK
    ====================================================== */

    pause() {

        this.operationId++;

        if (!this.video) {

            return;

        }

        this.video.pause();

        appEvents.emit(

            "projection:paused"

        );

    }


    /* ======================================================
       20. RESUME PLAYBACK
    ====================================================== */

    async resume() {

        if (

            !this.active ||

            this.destroyed ||

            document.hidden

        ) {

            return false;

        }

        return this.start();

    }


    /* ======================================================
       21. OPEN AND CLOSE PROJECTION
    ====================================================== */

    open() {

        this.active = true;

        return this.start();

    }

    close() {

        this.active = false;

        this.pause();

    }


    /* ======================================================
       22. GRAPHICS QUALITY
    ====================================================== */

    setQuality(quality) {

        this.quality = quality;

        if (!this.screenMaterial) {

            return;

        }

        this.screenMaterial.emissiveIntensity =

            quality === "low"

                ? 0.3

                : 0.36;

        this.screenMaterial.needsUpdate = true;

        this.onUpdate();

    }


    /* ======================================================
       23. PROJECTION CONTROLS
    ====================================================== */

    setBrightness(value) {

        if (!this.screenMaterial) {

            return;

        }

        const numeric = Number(value);

        if (!Number.isFinite(numeric)) {

            return;

        }

        this.screenMaterial.emissiveIntensity =

            THREE.MathUtils.clamp(

                numeric,

                0.05,

                1.5

            );

        this.onUpdate();

    }

    setVisible(visible) {

        this.root.visible = Boolean(visible);

        if (!visible) {

            this.pause();

        } else if (this.active) {

            this.resume();

        }

    }


    /* ======================================================
       24. MEDIA STATUS
    ====================================================== */

    getStatus() {

        return {

            initialized:

                this.initialized,

            active:

                this.active,

            videoAvailable:

                this.videoAvailable,

            usingVideo:

                this.usingVideo,

            playing:

                Boolean(

                    this.video &&

                    !this.video.paused

                ),

            fallbackAvailable:

                Boolean(

                    this.fallbackTexture

                )

        };

    }

    getRoot() {

        return this.root;

    }

    getScreenMeshes() {

        return [

            ...this.screenMeshes

        ];

    }


    /* ======================================================
       25. MEDIA CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.active = false;

        this.destroyed = true;

        this.operationId++;

        if (this.mediaCleanup) {

            this.mediaCleanup();

        }

        this.events.destroy();

        if (this.video) {

            this.video.pause();

            this.video.removeAttribute(

                "src"

            );

            this.video.load();

            this.video = null;

        }

        this.videoTexture?.dispose();

        this.fallbackTexture?.dispose();

        this.screenMaterial?.dispose();

        this.videoTexture = null;

        this.fallbackTexture = null;

        this.screenMaterial = null;

        this.root.removeFromParent();

        this.root.clear();

        this.screenMeshes.length = 0;

        this.linenMeshes.length = 0;

        this.initialized = false;

    }

}


/* ==========================================================
   26. PROJECTION FACTORY
========================================================== */

export function createOrchestraProjection(

    options = {}

) {

    const projection =

        new OrchestraProjection(options);

    return projection.build();

}


/* ==========================================================
   END OF ORCHESTRA AND LINEN PROJECTION
========================================================== */

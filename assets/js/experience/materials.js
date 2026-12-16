/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   PHYSICAL MATERIAL LIBRARY
========================================================== */

import * as THREE from "three";

import {

    ASSETS,

    STORE_COLORS,

    MATERIAL_CONFIG,

    PERFORMANCE_CONFIG,

    getQualityConfig

} from "../config.js";

import {

    createSeededRandom,

    clamp

} from "../utils.js";


/* ==========================================================
   01. CANVAS TEXTURE HELPERS
========================================================== */

function createCanvas(size = 512) {

    const canvas = document.createElement(

        "canvas"

    );

    canvas.width = size;

    canvas.height = size;

    const context = canvas.getContext("2d");

    if (!context) {

        throw new Error(

            "Canvas textures are unavailable."

        );

    }

    return {

        canvas,

        context

    };

}

function createCanvasTexture(

    canvas,

    colorTexture = true

) {

    const texture =

        new THREE.CanvasTexture(canvas);

    texture.wrapS =

        THREE.RepeatWrapping;

    texture.wrapT =

        THREE.RepeatWrapping;

    texture.colorSpace = colorTexture

        ? THREE.SRGBColorSpace

        : THREE.NoColorSpace;

    texture.minFilter =

        THREE.LinearMipmapLinearFilter;

    texture.magFilter =

        THREE.LinearFilter;

    texture.generateMipmaps = true;

    texture.needsUpdate = true;

    return texture;

}

function addNoise(

    context,

    size,

    amount = 8,

    seed = 1234

) {

    const random =

        createSeededRandom(seed);

    const imageData =

        context.getImageData(

            0,

            0,

            size,

            size

        );

    const pixels = imageData.data;

    for (

        let index = 0;

        index < pixels.length;

        index += 4

    ) {

        const noise =

            (random() - 0.5) *

            amount * 2;

        pixels[index] = clamp(

            pixels[index] + noise,

            0,

            255

        );

        pixels[index + 1] = clamp(

            pixels[index + 1] + noise,

            0,

            255

        );

        pixels[index + 2] = clamp(

            pixels[index + 2] + noise,

            0,

            255

        );

    }

    context.putImageData(

        imageData,

        0,

        0

    );

}


/* ==========================================================
   02. PROCEDURAL WOOD TEXTURE
========================================================== */

function createWoodTexture(

    size = 512,

    dark = false

) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(

            dark ? 4821 : 2468

        );

    const baseColor = dark

        ? "#8f7359"

        : "#c2a582";

    context.fillStyle = baseColor;

    context.fillRect(

        0,

        0,

        size,

        size

    );

    /*
       Fine vertical grain creates a natural timber
       appearance without requiring a large texture.
    */

    for (

        let index = 0;

        index < size * 2;

        index++

    ) {

        const x = random() * size;

        const width =

            0.35 + random() * 1.8;

        const opacity =

            0.025 + random() * 0.13;

        const wave =

            random() * 2 + 0.2;

        const phase =

            random() * Math.PI * 2;

        context.beginPath();

        context.strokeStyle =

            `rgba(56, 35, 18, ${opacity})`;

        context.lineWidth = width;

        for (

            let y = -10;

            y < size + 10;

            y += 6

        ) {

            const movement = Math.sin(

                y * 0.012 + phase

            ) * wave;

            const pointX =

                x + movement;

            if (y === -10) {

                context.moveTo(

                    pointX,

                    y

                );

            } else {

                context.lineTo(

                    pointX,

                    y

                );

            }

        }

        context.stroke();

    }

    /*
       Wider tonal bands represent the subtle
       variations between sections of timber.
    */

    for (

        let index = 0;

        index < 36;

        index++

    ) {

        const x = random() * size;

        const width =

            4 + random() * 22;

        const gradient =

            context.createLinearGradient(

                x - width,

                0,

                x + width,

                0

            );

        gradient.addColorStop(

            0,

            "rgba(80, 50, 25, 0)"

        );

        gradient.addColorStop(

            0.5,

            `rgba(80, 50, 25, ${

                random() * 0.09

            })`

        );

        gradient.addColorStop(

            1,

            "rgba(80, 50, 25, 0)"

        );

        context.fillStyle = gradient;

        context.fillRect(

            x - width,

            0,

            width * 2,

            size

        );

    }

    addNoise(

        context,

        size,

        3,

        1122

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   03. PROCEDURAL TRAVERTINE TEXTURE
========================================================== */

function createStoneTexture(size = 512) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(55731);

    context.fillStyle = "#e0d4bd";

    context.fillRect(

        0,

        0,

        size,

        size

    );

    /*
       Soft mineral variations and small pores
       create a warm natural stone surface.
    */

    for (

        let index = 0;

        index < 80;

        index++

    ) {

        const x = random() * size;

        const y = random() * size;

        const radius =

            15 + random() * 75;

        const gradient =

            context.createRadialGradient(

                x,

                y,

                0,

                x,

                y,

                radius

            );

        gradient.addColorStop(

            0,

            `rgba(140, 112, 82, ${

                random() * 0.09

            })`

        );

        gradient.addColorStop(

            1,

            "rgba(140, 112, 82, 0)"

        );

        context.fillStyle = gradient;

        context.fillRect(

            x - radius,

            y - radius,

            radius * 2,

            radius * 2

        );

    }

    for (

        let index = 0;

        index < size * 3;

        index++

    ) {

        const x = random() * size;

        const y = random() * size;

        const radiusX =

            0.2 + random() * 1.8;

        const radiusY =

            0.2 + random() * 0.7;

        context.beginPath();

        context.fillStyle =

            `rgba(104, 89, 68, ${

                0.015 + random() * 0.11

            })`;

        context.ellipse(

            x,

            y,

            radiusX,

            radiusY,

            random() * Math.PI,

            0,

            Math.PI * 2

        );

        context.fill();

    }

    for (

        let index = 0;

        index < 26;

        index++

    ) {

        const y = random() * size;

        context.beginPath();

        context.lineWidth =

            0.5 + random() * 2;

        context.strokeStyle =

            `rgba(165, 140, 113, ${

                random() * 0.1

            })`;

        context.moveTo(

            0,

            y

        );

        context.bezierCurveTo(

            size * 0.3,

            y + random() * 10,

            size * 0.6,

            y - random() * 10,

            size,

            y + random() * 4

        );

        context.stroke();

    }

    addNoise(

        context,

        size,

        5,

        1194

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   04. PROCEDURAL LINEN TEXTURE
========================================================== */

function createLinenTexture(size = 512) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(8214);

    context.fillStyle = "#f2eadc";

    context.fillRect(

        0,

        0,

        size,

        size

    );

    const spacing = Math.max(

        2,

        size / 160

    );

    for (

        let x = 0;

        x < size;

        x += spacing

    ) {

        context.fillStyle =

            `rgba(118, 101, 82, ${

                0.05 + random() * 0.08

            })`;

        context.fillRect(

            x,

            0,

            Math.max(0.5, spacing * 0.28),

            size

        );

    }

    for (

        let y = 0;

        y < size;

        y += spacing

    ) {

        context.fillStyle =

            `rgba(138, 119, 96, ${

                0.035 + random() * 0.055

            })`;

        context.fillRect(

            0,

            y,

            size,

            Math.max(0.5, spacing * 0.28)

        );

    }

    addNoise(

        context,

        size,

        3,

        445

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   05. PROCEDURAL VELVET TEXTURE
========================================================== */

function createVelvetTexture(size = 512) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(3727);

    context.fillStyle = "#9ca082";

    context.fillRect(

        0,

        0,

        size,

        size

    );

    /*
       The fabric's characteristic soft appearance
       is primarily created by the physical sheen
       properties of the material.
    */

    for (

        let index = 0;

        index < size * 7;

        index++

    ) {

        const x = random() * size;

        const y = random() * size;

        const length =

            0.8 + random() * 2.2;

        context.strokeStyle =

            random() > 0.5

                ? `rgba(255,255,255,${

                    random() * 0.07

                })`

                : `rgba(20,25,10,${

                    random() * 0.09

                })`;

        context.lineWidth = 0.6;

        context.beginPath();

        context.moveTo(x, y);

        context.lineTo(

            x + 0.3,

            y + length

        );

        context.stroke();

    }

    addNoise(

        context,

        size,

        5,

        912

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   06. PROCEDURAL PLASTER TEXTURE
========================================================== */

function createPlasterTexture(size = 512) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(6954);

    context.fillStyle = "#f5efe5";

    context.fillRect(

        0,

        0,

        size,

        size

    );

    for (

        let index = 0;

        index < 100;

        index++

    ) {

        const x = random() * size;

        const y = random() * size;

        const radius =

            10 + random() * 100;

        const gradient =

            context.createRadialGradient(

                x,

                y,

                0,

                x,

                y,

                radius

            );

        gradient.addColorStop(

            0,

            `rgba(142, 128, 110, ${

                random() * 0.035

            })`

        );

        gradient.addColorStop(

            1,

            "rgba(142, 128, 110, 0)"

        );

        context.fillStyle = gradient;

        context.fillRect(

            x - radius,

            y - radius,

            radius * 2,

            radius * 2

        );

    }

    addNoise(

        context,

        size,

        3,

        531

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   07. PROCEDURAL ROSE TILE TEXTURE
========================================================== */

function createRoseTileTexture(size = 512) {

    const {

        canvas,

        context

    } = createCanvas(size);

    const random =

        createSeededRandom(7513);

    const columns = 8;

    const rows = 4;

    const tileWidth =

        size / columns;

    const tileHeight =

        size / rows;

    const grout =

        Math.max(2, size * 0.005);

    context.fillStyle = "#ab9184";

    context.fillRect(

        0,

        0,

        size,

        size

    );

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

            const variation =

                Math.floor(

                    random() * 12 - 6

                );

            const red = 211 + variation;

            const green = 176 + variation;

            const blue = 165 + variation;

            const x = column * tileWidth;

            const y = row * tileHeight;

            const gradient =

                context.createLinearGradient(

                    x,

                    y,

                    x + tileWidth,

                    y + tileHeight

                );

            gradient.addColorStop(

                0,

                `rgb(${red + 5}, ${green + 5}, ${blue + 5})`

            );

            gradient.addColorStop(

                0.5,

                `rgb(${red}, ${green}, ${blue})`

            );

            gradient.addColorStop(

                1,

                `rgb(${red - 4}, ${green - 4}, ${blue - 4})`

            );

            context.fillStyle = gradient;

            context.fillRect(

                x + grout,

                y + grout,

                tileWidth - grout * 2,

                tileHeight - grout * 2

            );

        }

    }

    addNoise(

        context,

        size,

        2,

        3021

    );

    return createCanvasTexture(canvas);

}


/* ==========================================================
   08. PROCEDURAL BUMP MAP
========================================================== */

function createBumpTexture(

    size = 256,

    seed = 551,

    intensity = 12

) {

    const {

        canvas,

        context

    } = createCanvas(size);

    context.fillStyle = "#808080";

    context.fillRect(

        0,

        0,

        size,

        size

    );

    addNoise(

        context,

        size,

        intensity,

        seed

    );

    return createCanvasTexture(

        canvas,

        false

    );

}


/* ==========================================================
   09. PROCEDURAL TEXTURE FACTORIES
========================================================== */

const PROCEDURAL_TEXTURES = {

    oak:

        size => createWoodTexture(

            size,

            false

        ),

    walnut:

        size => createWoodTexture(

            size,

            true

        ),

    travertine:

        createStoneTexture,

    linen:

        createLinenTexture,

    velvet:

        createVelvetTexture,

    plaster:

        createPlasterTexture,

    roseTile:

        createRoseTileTexture

};


/* ==========================================================
   10. EXTERNAL TEXTURE DEFINITIONS
========================================================== */

const TEXTURE_PATHS = {

    oak:

        ASSETS.textures.wood,

    walnut:

        ASSETS.textures.walnut,

    travertine:

        ASSETS.textures.stone,

    linen:

        ASSETS.textures.linen,

    velvet:

        ASSETS.textures.velvet,

    plaster:

        ASSETS.textures.plaster,

    roseTile:

        ASSETS.textures.tiles

};


/* ==========================================================
   11. MATERIAL LIBRARY
========================================================== */

export class MaterialLibrary {

    constructor(options = {}) {

        this.renderer =

            options.renderer || null;

        this.quality =

            options.quality || "medium";

        this.qualityConfig =

            getQualityConfig(this.quality);

        this.materials = new Map();

        this.textures = new Map();

        this.pendingTextures = new Map();

        this.generatedTextures = new Set();

        this.loadedTextures = new Set();

        this.customMaterials = new Set();

        this.textureLoader =

            new THREE.TextureLoader();

        this.textureLoader.setCrossOrigin(

            "anonymous"

        );

        this.initialized = false;

        this.destroyed = false;

        /*
           Procedural textures are available immediately.

           External textures can replace these later
           without changing any furniture geometry.
        */

        this.useExternalTextures =

            options.useExternalTextures ?? false;

        this.onUpdate =

            options.onUpdate || (() => {});

    }


    /* ======================================================
       12. INITIALIZE MATERIAL LIBRARY
    ====================================================== */

    init() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        this.initialized = true;

        Object.keys(MATERIAL_CONFIG).forEach(name => {

            this.createMaterial(name);

        });

        this.createAdditionalMaterials();

        return this;

    }


    /* ======================================================
       13. TEXTURE QUALITY
    ====================================================== */

    getProceduralTextureSize() {

        return Math.min(

            this.qualityConfig.textureResolution,

            this.quality === "low"

                ? 256

                : this.quality === "high"

                    ? 1024

                    : 512

        );

    }

    getAnisotropy() {

        const supported =

            this.renderer?.capabilities

                ?.getMaxAnisotropy?.() || 1;

        return Math.min(

            supported,

            this.qualityConfig.anisotropy

        );

    }

    configureTexture(

        texture,

        options = {}

    ) {

        if (!texture) {

            return null;

        }

        const repeat =

            options.repeat || [1, 1];

        texture.wrapS =

            THREE.RepeatWrapping;

        texture.wrapT =

            THREE.RepeatWrapping;

        texture.repeat.set(

            repeat[0],

            repeat[1]

        );

        texture.colorSpace =

            options.colorTexture === false

                ? THREE.NoColorSpace

                : THREE.SRGBColorSpace;

        texture.anisotropy =

            this.getAnisotropy();

        texture.minFilter =

            THREE.LinearMipmapLinearFilter;

        texture.magFilter =

            THREE.LinearFilter;

        texture.generateMipmaps = true;

        texture.needsUpdate = true;

        return texture;

    }


    /* ======================================================
       14. GENERATE RESERVE TEXTURES
    ====================================================== */

    getProceduralTexture(name) {

        const key =

            `procedural:${name}`;

        if (this.textures.has(key)) {

            return this.textures.get(key);

        }

        const factory =

            PROCEDURAL_TEXTURES[name];

        if (!factory) {

            return null;

        }

        const texture = factory(

            this.getProceduralTextureSize()

        );

        const configuration =

            MATERIAL_CONFIG[name] || {};

        this.configureTexture(texture, {

            repeat:

                configuration.repeat ||

                [1, 1]

        });

        this.textures.set(

            key,

            texture

        );

        this.generatedTextures.add(

            texture

        );

        return texture;

    }

    getBumpTexture(name) {

        const key =

            `bump:${name}`;

        if (this.textures.has(key)) {

            return this.textures.get(key);

        }

        const seed = name

            .split("")

            .reduce(

                (total, character) =>

                    total +

                    character.charCodeAt(0),

                0

            );

        const texture = createBumpTexture(

            this.quality === "low"

                ? 128

                : 256,

            seed,

            name === "linen"

                ? 10

                : 7

        );

        this.configureTexture(texture, {

            repeat:

                MATERIAL_CONFIG[name]?.repeat ||

                [1, 1],

            colorTexture: false

        });

        this.textures.set(

            key,

            texture

        );

        this.generatedTextures.add(texture);

        return texture;

    }


    /* ======================================================
       15. PHYSICAL MATERIAL CREATION
    ====================================================== */

    createMaterial(name) {

        if (this.materials.has(name)) {

            return this.materials.get(name);

        }

        const configuration =

            MATERIAL_CONFIG[name] || {};

        let material;

        const common = {

            color:

                new THREE.Color(

                    configuration.color ||

                    "#ffffff"

                ),

            roughness:

                configuration.roughness ?? 0.8,

            metalness:

                configuration.metalness ?? 0,

            side:

                configuration.doubleSided

                    ? THREE.DoubleSide

                    : THREE.FrontSide

        };

        if (

            name === "glass" ||

            name === "amberGlass"

        ) {

            material = this.createGlassMaterial(

                name,

                common,

                configuration

            );

        } else if (name === "velvet") {

            material =

                new THREE.MeshPhysicalMaterial({

                    ...common,

                    sheen:

                        this.quality === "low"

                            ? 0.25

                            : configuration.sheen || 0.75,

                    sheenColor:

                        new THREE.Color("#aeb098"),

                    sheenRoughness:

                        configuration.sheenRoughness ||

                        0.65

                });

        } else {

            material =

                new THREE.MeshStandardMaterial(

                    common

                );

        }

        material.name =

            `ARKET Material — ${name}`;

        const texture =

            this.getProceduralTexture(name);

        if (texture) {

            material.map = texture;

            /*
               The texture already contains the
               material's tonal detail.

               A light colour multiplier avoids
               excessively dark double tinting.
            */

            material.color.set(

                this.getTexturedMaterialTint(name)

            );

        }

        if (

            texture &&

            this.quality !== "low" &&

            configuration.normalScale

        ) {

            material.bumpMap =

                this.getBumpTexture(name);

            material.bumpScale =

                configuration.normalScale * 0.035;

        }

        material.needsUpdate = true;

        this.materials.set(

            name,

            material

        );

        return material;

    }


    /* ======================================================
       16. TEXTURED MATERIAL TINTS
    ====================================================== */

    getTexturedMaterialTint(name) {

        const tints = {

            oak: "#baa185",

            walnut: "#8c745e",

            travertine: "#e5ddcf",

            linen: "#fffaf0",

            velvet: "#778254",

            plaster: "#f6f0e5",

            roseTile: "#dcb7b2"

        };

        return tints[name] || "#ffffff";

    }


    /* ======================================================
       17. GLASS MATERIALS
    ====================================================== */

    createGlassMaterial(

        name,

        common,

        configuration

    ) {

        if (this.quality === "high") {

            return new THREE.MeshPhysicalMaterial({

                ...common,

                transmission:

                    configuration.transmission || 0.8,

                thickness:

                    configuration.thickness || 0.07,

                ior:

                    1.45,

                transparent:

                    false,

                opacity:

                    1,

                envMapIntensity:

                    0.85,

                depthWrite:

                    true

            });

        }

        /*
           Transparent materials are less expensive
           than physical transmission on older GPUs.
        */

        return new THREE.MeshStandardMaterial({

            ...common,

            transparent: true,

            opacity:

                configuration.opacity ||

                0.22,

            depthWrite: false,

            metalness: 0.05,

            roughness: 0.16,

            envMapIntensity: 0.65

        });

    }


    /* ======================================================
       18. ADDITIONAL MATERIALS
    ====================================================== */

    createAdditionalMaterials() {

        this.addMaterial(

            "ceiling",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.ceiling,

                roughness: 0.95,

                metalness: 0

            })

        );

        this.addMaterial(

            "wall",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.walls,

                roughness: 0.92,

                metalness: 0,

                map:

                    this.getProceduralTexture(

                        "plaster"

                    )

            })

        );

        this.addMaterial(

            "floor",

            new THREE.MeshStandardMaterial({

                color: "#e7ddcc",

                roughness: 0.79,

                metalness: 0,

                map:

                    this.getProceduralTexture(

                        "travertine"

                    )

            })

        );

        this.addMaterial(

            "grout",

            new THREE.MeshStandardMaterial({

                color: "#b8aa96",

                roughness: 0.96,

                metalness: 0

            })

        );

        this.addMaterial(

            "hanger",

            new THREE.MeshStandardMaterial({

                color: "#a9845c",

                roughness: 0.58,

                metalness: 0

            })

        );

        this.addMaterial(

            "soil",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.soil,

                roughness: 1,

                metalness: 0

            })

        );

        this.addMaterial(

            "leafDark",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.plantDark,

                roughness: 0.72,

                metalness: 0,

                side: THREE.DoubleSide

            })

        );

        this.addMaterial(

            "leafMedium",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.plantMedium,

                roughness: 0.66,

                metalness: 0,

                side: THREE.DoubleSide

            })

        );

        this.addMaterial(

            "leafLight",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.plantLight,

                roughness: 0.71,

                metalness: 0,

                side: THREE.DoubleSide

            })

        );

        this.addMaterial(

            "plantStem",

            new THREE.MeshStandardMaterial({

                color: "#746650",

                roughness: 0.9,

                metalness: 0

            })

        );

        this.addMaterial(

            "rug",

            new THREE.MeshStandardMaterial({

                color: "#c6bca9",

                map:

                    this.getProceduralTexture(

                        "linen"

                    ),

                roughness: 1,

                metalness: 0

            })

        );

        this.addMaterial(

            "mirror",

            new THREE.MeshStandardMaterial({

                color: "#e6e3d8",

                metalness: 0.96,

                roughness: 0.08,

                envMapIntensity: 0.8

            })

        );

        this.addMaterial(

            "whiteCeramic",

            new THREE.MeshStandardMaterial({

                color: "#e5dbc9",

                roughness: 0.42,

                metalness: 0

            })

        );

        this.addMaterial(

            "darkCeramic",

            new THREE.MeshStandardMaterial({

                color: "#6d6c55",

                roughness: 0.48,

                metalness: 0

            })

        );

        this.addMaterial(

            "lightFixture",

            new THREE.MeshStandardMaterial({

                color: "#fff1d2",

                emissive: "#ffdb9a",

                emissiveIntensity: 1.6,

                roughness: 0.6

            })

        );

        this.addMaterial(

            "projector",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.projectorHousing,

                roughness: 0.65,

                metalness: 0.15

            })

        );

        this.addMaterial(

            "projectorLens",

            new THREE.MeshStandardMaterial({

                color: "#ddd6b6",

                emissive: "#e9cda1",

                emissiveIntensity: 0.5,

                roughness: 0.15,

                metalness: 0.1

            })

        );

        this.addMaterial(

            "projectionScreen",

            new THREE.MeshStandardMaterial({

                color: STORE_COLORS.linen,

                roughness: 0.96,

                metalness: 0,

                side: THREE.DoubleSide

            })

        );

    }


    /* ======================================================
       19. MATERIAL ACCESS
    ====================================================== */

    addMaterial(name, material) {

        if (

            !name ||

            !material?.isMaterial

        ) {

            return null;

        }

        material.name =

            `ARKET Material — ${name}`;

        this.materials.set(

            name,

            material

        );

        return material;

    }

    get(name) {

        if (this.materials.has(name)) {

            return this.materials.get(name);

        }

        if (MATERIAL_CONFIG[name]) {

            return this.createMaterial(name);

        }

        return this.createMaterial("plaster");

    }

    has(name) {

        return this.materials.has(name);

    }

    clone(name, options = {}) {

        const material =

            this.get(name).clone();

        Object.entries(options).forEach(

            ([property, value]) => {

                if (property === "color") {

                    material.color.set(value);

                } else if (

                    property === "emissive" &&

                    material.emissive

                ) {

                    material.emissive.set(value);

                } else {

                    material[property] = value;

                }

            }

        );

        material.needsUpdate = true;

        this.customMaterials.add(material);

        return material;

    }


    /* ======================================================
       20. GARMENT MATERIALS
    ====================================================== */

    getGarmentMaterial(

        color = "#eee9dc",

        garmentType = "shirt"

    ) {

        const key =

            `garment:${garmentType}:${color}`;

        if (this.materials.has(key)) {

            return this.materials.get(key);

        }

        const material =

            new THREE.MeshStandardMaterial({

                color,

                roughness:

                    garmentType === "jacket"

                        ? 0.84

                        : 0.95,

                metalness: 0,

                side: THREE.DoubleSide

            });

        if (this.quality !== "low") {

            material.bumpMap =

                this.getBumpTexture("linen");

            material.bumpScale = 0.0015;

        }

        material.name =

            `Garment — ${garmentType} ${color}`;

        this.materials.set(

            key,

            material

        );

        return material;

    }


    /* ======================================================
       21. EXTERNAL TEXTURE LOADING
    ====================================================== */

    async loadTexture(

        url,

        options = {}

    ) {

        if (

            !url ||

            this.destroyed

        ) {

            return null;

        }

        const repeat =

            options.repeat || [1, 1];

        const key = [

            "external",

            url,

            repeat.join("x"),

            options.colorTexture === false

                ? "data"

                : "color"

        ].join(":");

        if (this.textures.has(key)) {

            return this.textures.get(key);

        }

        if (this.pendingTextures.has(key)) {

            return this.pendingTextures.get(key);

        }

        const promise = new Promise(resolve => {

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

                    this.configureTexture(

                        texture,

                        options

                    );

                    this.textures.set(

                        key,

                        texture

                    );

                    this.loadedTextures.add(

                        texture

                    );

                }

                resolve(texture || null);

            };

            timer = setTimeout(() => {

                finish(null);

            }, PERFORMANCE_CONFIG.assets.textureTimeout);

            try {

                this.textureLoader.load(

                    url,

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

            this.pendingTextures.delete(key);

        });

        this.pendingTextures.set(

            key,

            promise

        );

        return promise;

    }


    /* ======================================================
       22. REPLACE RESERVE TEXTURES
    ====================================================== */

    async upgradeMaterial(name) {

        if (

            !this.useExternalTextures ||

            this.destroyed

        ) {

            return false;

        }

        const paths = TEXTURE_PATHS[name];

        if (!paths) {

            return false;

        }

        const configuration =

            MATERIAL_CONFIG[name] || {};

        const material = this.get(name);

        const repeat =

            configuration.repeat || [1, 1];

        const colorTexture =

            await this.loadTexture(

                paths.color,

                {

                    repeat,

                    colorTexture: true

                }

            );

        if (

            !colorTexture ||

            this.destroyed

        ) {

            return false;

        }

        const originalMap = material.map;

        material.map = colorTexture;

        material.color.set("#ffffff");

        this.materials.forEach(candidate => {

            if (

                candidate !== material &&

                candidate.map === originalMap

            ) {

                candidate.map = colorTexture;

                candidate.needsUpdate = true;

            }

        });

        if (this.quality !== "low") {

            const [

                normal,

                roughness

            ] = await Promise.all([

                paths.normal

                    ? this.loadTexture(

                        paths.normal,

                        {

                            repeat,

                            colorTexture: false

                        }

                    )

                    : Promise.resolve(null),

                paths.roughness

                    ? this.loadTexture(

                        paths.roughness,

                        {

                            repeat,

                            colorTexture: false

                        }

                    )

                    : Promise.resolve(null)

            ]);

            if (this.destroyed) {

                return false;

            }

            if (normal) {

                material.normalMap = normal;

                material.normalScale.set(

                    configuration.normalScale || 0.2,

                    configuration.normalScale || 0.2

                );

                material.bumpMap = null;

            }

            if (roughness) {

                material.roughnessMap = roughness;

            }

        }

        material.needsUpdate = true;

        this.onUpdate(name);

        return true;

    }


    /* ======================================================
       23. LOAD HIGHER QUALITY MATERIALS
    ====================================================== */

    async upgradeAll(onProgress = () => {}) {

        if (

            !this.useExternalTextures ||

            this.destroyed

        ) {

            return [];

        }

        const names = Object.keys(

            TEXTURE_PATHS

        );

        const results = [];

        let completed = 0;

        /*
           Sequential loading prevents a large number
           of overlapping texture downloads.
        */

        for (const name of names) {

            if (this.destroyed) {

                break;

            }

            const loaded =

                await this.upgradeMaterial(name);

            results.push({

                name,

                loaded

            });

            completed++;

            onProgress({

                completed,

                total: names.length,

                progress:

                    completed / names.length,

                name

            });

        }

        return results;

    }


    /* ======================================================
       24. UPDATE GRAPHICS QUALITY
    ====================================================== */

    setQuality(quality) {

        this.quality = quality;

        this.qualityConfig =

            getQualityConfig(quality);

        const anisotropy =

            this.getAnisotropy();

        this.textures.forEach(texture => {

            texture.anisotropy = anisotropy;

            texture.needsUpdate = true;

        });

        this.materials.forEach(material => {

            if (material.isMeshPhysicalMaterial) {

                if (

                    material.name.includes(

                        "velvet"

                    )

                ) {

                    material.sheen =

                        quality === "low"

                            ? 0.25

                            : 0.75;

                }

                if ("transmission" in material) {

                    if (

                        material.name.includes("glass") ||

                        material.name.includes("Glass")

                    ) {

                        material.transmission =

                            quality === "high"

                                ? 0.8

                                : 0;

                        material.transparent =

                            quality !== "high";

                        material.opacity =

                            quality === "high"

                                ? 1

                                : 0.25;

                        material.depthWrite =

                            quality === "high";

                    }

                }

            }

            material.needsUpdate = true;

        });

        this.onUpdate("quality");

    }


    /* ======================================================
       25. MATERIAL STATISTICS
    ====================================================== */

    getStatistics() {

        return {

            materials:

                this.materials.size,

            customMaterials:

                this.customMaterials.size,

            textures:

                this.textures.size,

            generatedTextures:

                this.generatedTextures.size,

            loadedTextures:

                this.loadedTextures.size,

            pendingTextures:

                this.pendingTextures.size,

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

        const disposedMaterials = new Set();

        this.materials.forEach(material => {

            if (!disposedMaterials.has(material)) {

                material.dispose();

                disposedMaterials.add(material);

            }

        });

        this.customMaterials.forEach(material => {

            if (!disposedMaterials.has(material)) {

                material.dispose();

                disposedMaterials.add(material);

            }

        });

        const disposedTextures = new Set();

        this.textures.forEach(texture => {

            if (!disposedTextures.has(texture)) {

                texture.dispose();

                disposedTextures.add(texture);

            }

        });

        this.materials.clear();

        this.textures.clear();

        this.generatedTextures.clear();

        this.loadedTextures.clear();

        this.pendingTextures.clear();

        this.customMaterials.clear();

        this.initialized = false;

    }

}


/* ==========================================================
   27. MATERIAL LIBRARY FACTORY
========================================================== */

export function createMaterialLibrary(

    options = {}

) {

    const library =

        new MaterialLibrary(options);

    return library.init();

}


/* ==========================================================
   END OF PHYSICAL MATERIAL LIBRARY
========================================================== */

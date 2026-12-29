/* ==========================================================
   ARKET — GARMENT PATTERNS FOR THE CLOTH SIMULATION
   Every garment is lofted from closed cross-sections, so it
   has a real front, back, sleeves and hem instead of being a
   flat extrusion. Folds grow towards the hem as they do in
   hanging cloth, and vertex colours carry soft occlusion.

   Local space: origin at the base of the neck, y down the
   garment, +z towards the front, dimensions in metres.
========================================================== */

import * as THREE from "three";
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
const createSeededRandom = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const TAU = Math.PI * 2;
const NECK = 0.075;

const signedPower = (value, exponent) =>
    Math.sign(value) * Math.pow(Math.abs(value), exponent);

/* Piecewise-smooth profile: [[position, value], ...]. */
function profile(stops, position) {
    for (let index = 1; index < stops.length; index++) {
        const [end, value] = stops[index];

        if (position <= end) {
            const [start, previous] = stops[index - 1];
            return lerp(previous, value, smoothstep(start, end, position));
        }
    }

    return stops[stops.length - 1][1];
}

/* Collects parts and turns them into one indexed geometry. */
class ClothBuilder {
    constructor() {
        this.positions = [];
        this.uvs = [];
        this.colors = [];
        this.indices = [];
        this.seams = [];
    }

    /* evaluate(u, v) returns [x, y, z, shade]. */
    surface(columns, rows, evaluate, { closed = false } = {}) {
        const base = this.positions.length / 3;

        for (let row = 0; row <= rows; row++) {
            for (let column = 0; column <= columns; column++) {
                const u = column / columns;
                const v = row / rows;
                const [x, y, z, shade = 1] = evaluate(closed && column === columns ? 0 : u, v);

                this.positions.push(x, y, z);
                this.uvs.push(u, v);
                this.colors.push(shade, shade, shade);

                if (row < rows && column < columns) {
                    const a = base + row * (columns + 1) + column;
                    const b = a + columns + 1;
                    this.indices.push(a, b, a + 1, b, b + 1, a + 1);
                }
            }

            if (closed) {
                const first = base + row * (columns + 1);
                this.seams.push([first, first + columns]);
            }
        }

        return this;
    }

    finish() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
        geometry.setIndex(this.indices);
        geometry.computeVertexNormals();

        const normal = geometry.attributes.normal;
        const sum = new THREE.Vector3();
        const other = new THREE.Vector3();

        this.seams.forEach(([first, last]) => {
            sum.fromBufferAttribute(normal, first)
                .add(other.fromBufferAttribute(normal, last))
                .normalize();
            normal.setXYZ(first, sum.x, sum.y, sum.z);
            normal.setXYZ(last, sum.x, sum.y, sum.z);
        });

        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        return geometry;
    }
}

function createFolds(random, count, minimum, maximum) {
    return Array.from({ length: count }, () => ({
        frequency: lerp(minimum, maximum, random()),
        phase: random() * TAU,
        weight: lerp(0.5, 1, random())
    }));
}

const sampleFolds = (folds, x, drift) =>
    folds.reduce(
        (total, fold) =>
            total + Math.sin(x * fold.frequency + fold.phase + drift) * fold.weight,
        0
    ) / folds.length;

const shoulderLine = x => -0.455 * Math.max(0, Math.abs(x) - NECK);

/* ----------------------------------------------------------
   TOPS
---------------------------------------------------------- */

const TOPS = {
    shirt: {
        length: 0.75, hem: 0.235, chest: 0.225, depth: 0.05, fold: 0.011,
        sleeve: 0.56, sleeveWidth: 0.058, cuff: 0.043, collar: "shirt", opening: true, curvedHem: 0.035
    },
    tshirt: {
        length: 0.64, hem: 0.235, chest: 0.23, depth: 0.043, fold: 0.008,
        sleeve: 0.2, sleeveWidth: 0.075, cuff: 0.078, collar: "round"
    },
    jacket: {
        length: 0.78, hem: 0.26, chest: 0.25, depth: 0.068, fold: 0.006,
        sleeve: 0.58, sleeveWidth: 0.068, cuff: 0.056, collar: "lapel", opening: true, pockets: true
    }
};

function buildTop(type, random, detail) {
    const cut = TOPS[type];
    const cloth = new ClothBuilder();
    const front = createFolds(random, 3, 24, 62);
    const back = createFolds(random, 3, 20, 55);
    const sway = (random() - 0.5) * 0.02;
    const columns = Math.round(56 * detail);
    const rows = Math.round(30 * detail);

    const point = (angle, v, offset = 0) => {
        const width = profile([[0, 0.2], [0.18, cut.chest], [0.6, cut.chest * 0.97], [1, cut.hem]], v);
        const depth = profile([[0, 0.021], [0.14, cut.depth], [0.6, cut.depth * 0.95], [1, cut.depth * 1.05]], v);
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const x = width * signedPower(cosine, 0.75);
        const side = sine >= 0 ? 1 : -1;
        const edge = 1 - Math.pow(Math.abs(cosine), 6);
        const wave = sampleFolds(side > 0 ? front : back, x, v * 1.7);
        const strength = cut.fold * smoothstep(0.05, 0.85, v) * edge;

        /* Diagonal drag lines from the shoulder tips. */
        const drag = Math.sin((Math.abs(x) * 0.9 + v * 0.42) * 70) *
            0.0022 * smoothstep(0.02, 0.15, v) * (1 - smoothstep(0.2, 0.5, v)) * edge;

        const neckDip = v < 0.12 && Math.abs(x) < NECK
            ? (side > 0 ? 0.042 : 0.008) * Math.sqrt(1 - (x / NECK) ** 2) * (1 - v / 0.12)
            : 0;
        const hemCurve = (cut.curvedHem || 0) * Math.pow(Math.abs(cosine), 3) * smoothstep(0.8, 1, v);

        return [
            x + sway * v * v,
            lerp(shoulderLine(x) - neckDip, -cut.length + hemCurve, Math.pow(v, 0.94)),
            depth * signedPower(sine, 0.62) + side * (wave * strength + drag) + side * offset,
            0.86 + 0.14 * clamp(0.5 + wave * smoothstep(0.1, 0.7, v), 0, 1) -
                0.2 * smoothstep(0.8, 1, Math.abs(cosine)) * smoothstep(0.03, 0.2, v)
        ];
    };

    cloth.surface(columns, rows, (u, v) => point(u * TAU, v), { closed: true });

    /* A strip of cloth lying on the front panel. */
    const patch = (from, to, top, bottom, offset, segments = [2, 12], shade = 0.96) => {
        cloth.surface(segments[0], segments[1], (u, v) => {
            const x = lerp(from(v), to(v), u);
            const row = lerp(top, bottom, v);
            const width = profile([[0, 0.2], [0.18, cut.chest], [0.6, cut.chest * 0.97], [1, cut.hem]], row);
            const angle = Math.acos(clamp(signedPower(x / width, 1 / 0.75), -1, 1));
            const result = point(angle, row, offset);
            result[3] = shade;
            return result;
        });
    };

    /* Sleeves hang from the shoulder tip, slightly forward. */
    [-1, 1].forEach(side => {
        const bend = lerp(0.01, 0.04, random());
        const phase = random() * TAU;
        const length = cut.sleeve;

        cloth.surface(Math.round(18 * detail), Math.round(24 * detail), (u, v) => {
            const angle = u * TAU;
            const long = length > 0.4;
            const radius = profile([[0, cut.sleeveWidth * 0.82], [0.14, cut.sleeveWidth], [0.88, cut.cuff], [1, cut.cuff]], v);
            const cuffStep = long && v > 0.89 ? 0.004 : 0;
            const crease = long
                ? (Math.sin(v * 23 + Math.cos(angle) * 2.2 + phase) +
                    Math.sin(v * 37 - Math.sin(angle) * 2.6 + phase * 2) * 0.6) * 0.0019 *
                    smoothstep(0.12, 0.4, v) * (1 - smoothstep(0.82, 0.89, v))
                : 0;
            const r = radius + cuffStep + crease;
            const drop = Math.pow(v, 0.95) * length;

            return [
                side * (0.168 + 0.075 * smoothstep(0, 0.22, v) + (long ? 0 : v * 0.03) + r * 0.74 * Math.cos(angle)),
                -0.052 - drop + Math.sin(angle * 0.5) * 0.004,
                r * 0.82 * Math.sin(angle) + (long ? bend * v * v : 0),
                0.84 + 0.12 * smoothstep(-0.8, 0.8, side * Math.cos(angle)) + crease * 12
            ];
        }, { closed: true });
    });

    if (cut.opening) {
        patch(() => -0.016, () => 0.016, 0.06, 0.985, 0.0035, [2, rows]);

        /* Buttons are part of the cloth mesh: no extra draw calls. */
        const buttons = type === "jacket" ? [0.47, 0.6, 0.73] : [0.13, 0.26, 0.39, 0.52, 0.65, 0.78];
        buttons.forEach(row => {
            const [x, y, z] = point(Math.PI / 2, row, 0.0055);
            const radius = type === "jacket" ? 0.0095 : 0.0062;
            cloth.surface(10, 2, (u, v) => [
                x + Math.cos(u * TAU) * radius * v,
                y - Math.sin(u * TAU) * radius * v,
                z + (v < 0.9 ? 0.0025 : 0),
                0.62
            ]);
        });
    }

    if (cut.collar === "shirt") {
        /* Stand and fall in one folded band, longer at the points. */
        cloth.surface(Math.round(34 * detail), 7, (u, v) => {
            const angle = lerp(0.1, TAU - 0.1, u) + Math.PI / 2;
            const facing = Math.sin(angle);
            const nose = Math.pow(Math.abs(u - 0.5) * 2, 5);
            const fall = lerp(0.048, 0.078, nose);
            const fold = 0.42;
            const up = v < fold ? v / fold : 1;
            const down = v < fold ? 0 : (v - fold) / (1 - fold);
            const spread = 1 + 0.12 * Math.sin(Math.min(1, down * 1.6) * Math.PI / 2) + down * 0.2;

            return [
                Math.cos(angle) * 0.071 * spread + Math.sign(Math.cos(angle)) * nose * down * 0.022,
                -0.012 - Math.max(0, facing) * 0.026 + up * 0.032 - down * fall,
                facing * 0.05 * spread + nose * down * 0.012,
                v < fold ? 0.8 : 0.98
            ];
        });
    } else if (cut.collar === "round") {
        cloth.surface(Math.round(36 * detail), 6, (u, v) => {
            const angle = u * TAU;
            const facing = Math.sin(angle);
            const tube = v * TAU;
            const reach = 1 + 0.08 * Math.cos(tube);

            return [
                Math.cos(angle) * 0.079 * reach,
                0.002 - Math.max(0, facing) * 0.044 + 0.0075 * Math.sin(tube),
                facing * (facing > 0 ? 0.034 : 0.026) * reach,
                0.93
            ];
        }, { closed: true });
    } else {
        [-1, 1].forEach(side => {
            patch(
                v => side * lerp(0.05, 0.014, v),
                v => side * (lerp(0.092, 0.016, v) + 0.026 * Math.sin(Math.min(1, v * 1.35) * Math.PI)),
                0.015, 0.4, 0.011, [6, 14], 0.99
            );
        });
        cloth.surface(Math.round(24 * detail), 5, (u, v) => {
            const angle = lerp(Math.PI * 0.97, Math.PI * 2.03, u);
            const roll = Math.sin(v * Math.PI);
            return [
                Math.cos(angle) * (0.074 + v * 0.022),
                0.026 - v * 0.05 + roll * 0.01 - Math.max(0, Math.sin(angle)) * 0.02,
                Math.sin(angle) * (0.04 + v * 0.02) + 0.004,
                0.97
            ];
        });
    }

    if (cut.pockets) {
        patch(() => -0.185, () => -0.07, 0.66, 0.87, 0.006, [6, 6], 0.98);
        patch(() => 0.07, () => 0.185, 0.66, 0.87, 0.006, [6, 6], 0.98);
        patch(() => 0.07, () => 0.15, 0.3, 0.42, 0.005, [4, 4], 0.98);
    }

    return cloth.finish();
}

/* ----------------------------------------------------------
   DRESS — hanging, or fitted to the display bust
---------------------------------------------------------- */

function buildDress(random, detail, fitted) {
    const cloth = new ClothBuilder();
    const length = fitted ? 1.06 : 1.14;
    const folds = createFolds(random, 3, 5, 13).map(fold => ({
        ...fold, frequency: Math.round(fold.frequency)
    }));
    const widths = fitted
        ? [[0, 0.165], [0.1, 0.176], [0.17, 0.168], [0.36, 0.136], [0.5, 0.19], [1, 0.33]]
        : [[0, 0.17], [0.12, 0.185], [0.34, 0.155], [1, 0.31]];
    const depths = fitted
        ? [[0, 0.06], [0.1, 0.112], [0.17, 0.126], [0.36, 0.102], [0.5, 0.15], [1, 0.26]]
        : [[0, 0.02], [0.12, 0.045], [0.34, 0.045], [1, 0.11]];

    cloth.surface(Math.round(80 * detail), Math.round(44 * detail), (u, v) => {
        const angle = u * TAU;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const flare = smoothstep(0.36, 1, v);
        const wave = sampleFolds(folds, angle, v * 0.5);
        const pleat = 1 + wave * 0.17 * flare;
        const width = profile(widths, v) * pleat;
        const depth = profile(depths, v) * pleat;
        const exponent = lerp(0.8, 1, flare);
        const x = width * signedPower(cosine, exponent);
        const gather = Math.sin(angle * 34) * 0.0024 *
            smoothstep(0.34, 0.38, v) * (1 - smoothstep(0.4, 0.62, v));
        const neckline = 0.11 * Math.max(0, 1 - (x / 0.115) ** 2) *
            (sine > 0 ? 1 : 0.55) * Math.max(0, 1 - v / 0.16);
        const armhole = 0.085 * smoothstep(0.13, 0.17, Math.abs(x)) * Math.max(0, 1 - v / 0.16);

        return [
            x,
            lerp(shoulderLine(x) * (fitted ? 0.5 : 1) - neckline - armhole,
                -length + wave * 0.008, v),
            (depth + gather) * signedPower(sine, lerp(0.7, 1, flare)),
            0.8 + 0.2 * clamp(0.55 + wave * flare * 0.9, 0, 1) - 0.1 * (1 - smoothstep(0, 0.03, Math.abs(v - 0.36)))
        ];
    }, { closed: true });

    return cloth.finish();
}

/* ----------------------------------------------------------
   TROUSERS — hung from the waistband
---------------------------------------------------------- */

function buildTrousers(random, detail) {
    const cloth = new ClothBuilder();
    const length = 1.02;

    [-1, 1].forEach(side => {
        const phase = random() * TAU;

        cloth.surface(Math.round(28 * detail), Math.round(30 * detail), (u, v) => {
            const angle = u * TAU;
            const cosine = Math.cos(angle);
            const sine = Math.sin(angle);
            const half = profile([[0, 0.096], [0.26, 0.112], [0.4, 0.103], [1, 0.108]], v);
            const depth = profile([[0, 0.024], [0.2, 0.046], [1, 0.034]], v);

            /* Pressed crease at front and back, soft folds below. */
            const crease = Math.pow(Math.abs(sine), 9) * 0.011 * smoothstep(0.05, 0.3, v);
            const wave = Math.sin(cosine * 5 + phase + v * 2.5) * 0.0055 * smoothstep(0.35, 1, v);

            return [
                side * 0.096 + half * signedPower(cosine, 0.85),
                -v * length + Math.sin(phase + v) * 0.002,
                depth * signedPower(sine, 0.8) + Math.sign(sine) * (crease + wave),
                0.87 + crease * 11 + wave * 9 - 0.24 * smoothstep(0.75, 1, -side * cosine) * smoothstep(0.24, 0.34, v)
            ];
        }, { closed: true });
    });

    cloth.surface(Math.round(40 * detail), 4, (u, v) => {
        const angle = u * TAU;
        const outside = Math.sin(v * Math.PI) * 0.003;
        return [
            (0.193 + outside) * signedPower(Math.cos(angle), 0.6),
            0.006 - v * 0.042,
            (0.0265 + outside) * signedPower(Math.sin(angle), 0.6),
            1
        ];
    }, { closed: true });

    return cloth.finish();
}

export function buildGarmentGeometry(type, variant = 0, detail = 1) {
    const random = createSeededRandom(911 + variant * 131 + type.length * 17);
    const density = clamp(detail, 0.45, 2);

    switch (type) {
        case "dress": return buildDress(random, density, false);
        case "display-dress": return buildDress(random, density, true);
        case "trousers": return buildTrousers(random, density);
        default: return buildTop(TOPS[type] ? type : "shirt", random, density);
    }
}

/* A headless dressmaker's bust; heights are above its base. */
export function buildBustGeometry(detail = 1) {
    const cloth = new ClothBuilder();
    const widths = [[0, 0.1], [0.06, 0.158], [0.2, 0.168], [0.42, 0.122], [0.66, 0.155], [0.8, 0.168], [0.87, 0.13], [0.92, 0.056], [0.985, 0.05], [1, 0.012]];
    const depths = [[0, 0.07], [0.06, 0.108], [0.2, 0.118], [0.42, 0.088], [0.66, 0.112], [0.8, 0.088], [0.87, 0.068], [0.92, 0.054], [0.985, 0.05], [1, 0.012]];

    cloth.surface(Math.round(40 * detail), Math.round(48 * detail), (u, v) => {
        const angle = -u * TAU;
        const up = 1 - v;
        return [
            profile(widths, up) * Math.cos(angle),
            up * 0.72,
            profile(depths, up) * Math.sin(angle),
            1
        ];
    }, { closed: true });

    return cloth.finish();
}

/* Command line: node garment-patterns.mjs <output.json> */
if (process.argv[2]) {
    const { writeFileSync } = await import("node:fs");
    const patterns = {};

    for (const type of ["shirt", "tshirt", "jacket", "dress", "trousers"]) {
        for (let variant = 0; variant < 3; variant++) {
            const geometry = buildGarmentGeometry(type, variant, 1.25);
            patterns[`${type}-${variant}`] = {
                position: Array.from(geometry.attributes.position.array, v => +v.toFixed(5)),
                uv: Array.from(geometry.attributes.uv.array, v => +v.toFixed(4)),
                index: Array.from(geometry.index.array)
            };
        }
    }

    writeFileSync(process.argv[2], JSON.stringify(patterns));
}

/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   STORE COLLISION SYSTEM
========================================================== */

import {

    STORE_CONFIG,

    COLLISION_CONFIG

} from "../config.js";

import {

    clamp

} from "../utils.js";


/* ==========================================================
   01. COLLISION CONSTANTS
========================================================== */

const EPSILON = 0.00001;

const CONTACT_MARGIN = 0.002;

const MAXIMUM_RESOLVE_ITERATIONS = 12;

const MAXIMUM_MOVEMENT_STEPS = 64;


/* ==========================================================
   02. COLLISION SYSTEM
========================================================== */

export class StoreCollision {

    constructor(options = {}) {

        this.bounds = {

            ...STORE_CONFIG.movementBounds,

            ...(options.bounds || {})

        };

        this.enabled =

            options.enabled ??

            COLLISION_CONFIG.enabled;

        this.playerRadius =

            options.playerRadius ??

            COLLISION_CONFIG.playerRadius;

        this.maximumStep =

            options.maximumStep ??

            COLLISION_CONFIG.maximumStep;

        this.allowSliding =

            options.allowSliding ??

            COLLISION_CONFIG.allowSliding;

        this.preventLeavingStore =

            options.preventLeavingStore ??

            COLLISION_CONFIG.preventLeavingStore;

        this.colliders = [];

        this.colliderMap = new Map();

        this.destroyed = false;

        this.statistics = {

            movementCalls: 0,

            collisionChecks: 0,

            collisions: 0,

            positionCorrections: 0

        };

    }


    /* ======================================================
       03. NORMALIZE COLLIDER

       Both axis-aligned and rotated rectangular
       furniture bounds are supported.
    ====================================================== */

    normalizeCollider(collider) {

        if (!collider) {

            return null;

        }

        let x = Number(collider.x);

        let z = Number(collider.z);

        let width = Number(collider.width);

        let depth = Number(collider.depth);

        let rotation = Number(

            collider.rotation || 0

        );

        if (

            !Number.isFinite(x) ||

            !Number.isFinite(z) ||

            !Number.isFinite(width) ||

            !Number.isFinite(depth)

        ) {

            const {

                minX,

                maxX,

                minZ,

                maxZ

            } = collider;

            if (

                ![

                    minX,

                    maxX,

                    minZ,

                    maxZ

                ].every(Number.isFinite)

            ) {

                return null;

            }

            x =

                (minX + maxX) / 2;

            z =

                (minZ + maxZ) / 2;

            width = maxX - minX;

            depth = maxZ - minZ;

            rotation = 0;

        }

        if (

            width <= 0 ||

            depth <= 0

        ) {

            return null;

        }

        if (!Number.isFinite(rotation)) {

            rotation = 0;

        }

        const padding = Number.isFinite(

            collider.padding

        )

            ? Math.max(

                0,

                collider.padding

            )

            : collider.type === "architecture"

                ? 0.01

                : COLLISION_CONFIG.furniturePadding;

        const halfWidth =

            width / 2 + padding;

        const halfDepth =

            depth / 2 + padding;

        const cosine =

            Math.cos(rotation);

        const sine =

            Math.sin(rotation);

        /*
           Bounding rectangle used for the inexpensive
           first stage of collision detection.
        */

        const extentX =

            Math.abs(cosine) * halfWidth +

            Math.abs(sine) * halfDepth;

        const extentZ =

            Math.abs(sine) * halfWidth +

            Math.abs(cosine) * halfDepth;

        return {

            ...collider,

            id: String(

                collider.id ||

                `collider-${this.colliders.length}`

            ),

            type:

                collider.type || "furniture",

            x,

            z,

            width,

            depth,

            rotation,

            halfWidth,

            halfDepth,

            cosine,

            sine,

            minX: x - extentX,

            maxX: x + extentX,

            minZ: z - extentZ,

            maxZ: z + extentZ,

            enabled:

                collider.enabled !== false

        };

    }


    /* ======================================================
       04. REGISTER INDIVIDUAL COLLIDER
    ====================================================== */

    addCollider(collider) {

        if (this.destroyed) {

            return null;

        }

        const normalized =

            this.normalizeCollider(collider);

        if (!normalized) {

            return null;

        }

        if (

            this.colliderMap.has(

                normalized.id

            )

        ) {

            this.removeCollider(

                normalized.id

            );

        }

        this.colliders.push(

            normalized

        );

        this.colliderMap.set(

            normalized.id,

            normalized

        );

        return normalized;

    }


    /* ======================================================
       05. REGISTER MULTIPLE COLLIDERS
    ====================================================== */

    addColliders(colliders = []) {

        if (!Array.isArray(colliders)) {

            return;

        }

        colliders.forEach(collider => {

            this.addCollider(collider);

        });

    }


    /* ======================================================
       06. REGISTER ENVIRONMENT COMPONENTS
    ====================================================== */

    registerEnvironment(...components) {

        components.forEach(component => {

            if (

                component &&

                typeof component.getColliders ===

                    "function"

            ) {

                this.addColliders(

                    component.getColliders()

                );

            }

        });

        return this;

    }


    /* ======================================================
       07. REMOVE AND UPDATE COLLIDERS
    ====================================================== */

    removeCollider(id) {

        const collider =

            this.colliderMap.get(id);

        if (!collider) {

            return false;

        }

        const index =

            this.colliders.indexOf(collider);

        if (index >= 0) {

            this.colliders.splice(

                index,

                1

            );

        }

        this.colliderMap.delete(id);

        return true;

    }

    updateCollider(id, changes = {}) {

        const existing =

            this.colliderMap.get(id);

        if (!existing) {

            return null;

        }

        return this.addCollider({

            ...existing,

            ...changes,

            id

        });

    }

    setColliderEnabled(id, enabled = true) {

        const collider =

            this.colliderMap.get(id);

        if (!collider) {

            return false;

        }

        collider.enabled =

            Boolean(enabled);

        return true;

    }


    /* ======================================================
       08. STORE BOUNDARIES
    ====================================================== */

    clampToBounds(

        x,

        z,

        radius = this.playerRadius

    ) {

        if (!this.preventLeavingStore) {

            return {

                x,

                z

            };

        }

        return {

            x: clamp(

                x,

                this.bounds.minX + radius,

                this.bounds.maxX - radius

            ),

            z: clamp(

                z,

                this.bounds.minZ + radius,

                this.bounds.maxZ - radius

            )

        };

    }

    isInsideBounds(

        x,

        z,

        radius = this.playerRadius

    ) {

        if (!this.preventLeavingStore) {

            return true;

        }

        return (

            x >= this.bounds.minX + radius &&

            x <= this.bounds.maxX - radius &&

            z >= this.bounds.minZ + radius &&

            z <= this.bounds.maxZ - radius

        );

    }


    /* ======================================================
       09. BROAD PHASE

       Quickly exclude distant objects before
       calculating more detailed collision contacts.
    ====================================================== */

    getNearbyColliders(

        x,

        z,

        radius = this.playerRadius

    ) {

        return this.colliders.filter(collider => {

            if (!collider.enabled) {

                return false;

            }

            return (

                x + radius >= collider.minX &&

                x - radius <= collider.maxX &&

                z + radius >= collider.minZ &&

                z - radius <= collider.maxZ

            );

        });

    }


    /* ======================================================
       10. WORLD TO COLLIDER LOCAL SPACE

       Allows collisions with rotated tables,
       curved rack approximations and other furniture.
    ====================================================== */

    worldToLocal(x, z, collider) {

        const deltaX =

            x - collider.x;

        const deltaZ =

            z - collider.z;

        return {

            x:

                deltaX * collider.cosine -

                deltaZ * collider.sine,

            z:

                deltaX * collider.sine +

                deltaZ * collider.cosine

        };

    }

    localDirectionToWorld(

        x,

        z,

        collider

    ) {

        return {

            x:

                x * collider.cosine +

                z * collider.sine,

            z:

                -x * collider.sine +

                z * collider.cosine

        };

    }


    /* ======================================================
       11. CIRCLE VS ROTATED RECTANGLE

       The visitor is represented by a circular
       footprint rather than a square.

       This produces smoother movement around corners.
    ====================================================== */

    getCircleContact(

        x,

        z,

        radius,

        collider

    ) {

        this.statistics.collisionChecks++;

        const local = this.worldToLocal(

            x,

            z,

            collider

        );

        const closestX = clamp(

            local.x,

            -collider.halfWidth,

            collider.halfWidth

        );

        const closestZ = clamp(

            local.z,

            -collider.halfDepth,

            collider.halfDepth

        );

        const differenceX =

            local.x - closestX;

        const differenceZ =

            local.z - closestZ;

        const distanceSquared =

            differenceX * differenceX +

            differenceZ * differenceZ;

        const insideRectangle =

            Math.abs(local.x) <= collider.halfWidth &&

            Math.abs(local.z) <= collider.halfDepth;

        let normalX;

        let normalZ;

        let penetration;


        /* ----------------------------------------------
           Visitor intersects the interior of a collider
        ---------------------------------------------- */

        if (insideRectangle) {

            const distanceLeft =

                local.x + collider.halfWidth;

            const distanceRight =

                collider.halfWidth - local.x;

            const distanceFront =

                local.z + collider.halfDepth;

            const distanceBack =

                collider.halfDepth - local.z;

            const minimum = Math.min(

                distanceLeft,

                distanceRight,

                distanceFront,

                distanceBack

            );

            if (minimum === distanceLeft) {

                normalX = -1;

                normalZ = 0;

            } else if (

                minimum === distanceRight

            ) {

                normalX = 1;

                normalZ = 0;

            } else if (

                minimum === distanceFront

            ) {

                normalX = 0;

                normalZ = -1;

            } else {

                normalX = 0;

                normalZ = 1;

            }

            penetration =

                radius + minimum;

        } else {


            /* ------------------------------------------
               Visitor touches an edge or corner
            ------------------------------------------ */

            if (

                distanceSquared >=

                radius * radius

            ) {

                return null;

            }

            const distance = Math.sqrt(

                Math.max(

                    EPSILON * EPSILON,

                    distanceSquared

                )

            );

            normalX =

                differenceX / distance;

            normalZ =

                differenceZ / distance;

            penetration =

                radius - distance;

        }

        const normal =

            this.localDirectionToWorld(

                normalX,

                normalZ,

                collider

            );

        return {

            collider,

            normalX: normal.x,

            normalZ: normal.z,

            penetration

        };

    }


    /* ======================================================
       12. FIND ALL CONTACTS AT POSITION
    ====================================================== */

    getContacts(

        x,

        z,

        radius = this.playerRadius

    ) {

        if (!this.enabled || this.destroyed) {

            return [];

        }

        const nearby =

            this.getNearbyColliders(

                x,

                z,

                radius

            );

        const contacts = [];

        nearby.forEach(collider => {

            const contact =

                this.getCircleContact(

                    x,

                    z,

                    radius,

                    collider

                );

            if (

                contact &&

                contact.penetration > EPSILON

            ) {

                contacts.push(contact);

            }

        });

        return contacts;

    }


    /* ======================================================
       13. CHECK WHETHER POSITION IS WALKABLE
    ====================================================== */

    isWalkable(

        x,

        z,

        radius = this.playerRadius

    ) {

        if (

            !Number.isFinite(x) ||

            !Number.isFinite(z)

        ) {

            return false;

        }

        if (

            !this.isInsideBounds(

                x,

                z,

                radius

            )

        ) {

            return false;

        }

        if (!this.enabled) {

            return true;

        }

        return this.getContacts(

            x,

            z,

            radius

        ).length === 0;

    }

    isPositionFree(

        position,

        radius = this.playerRadius

    ) {

        if (!position) {

            return false;

        }

        return this.isWalkable(

            position.x,

            position.z,

            radius

        );

    }


    /* ======================================================
       14. RESOLVE COLLISIONS

       Push the visitor away from overlapping
       architectural and furniture boundaries.
    ====================================================== */

    resolvePosition(

        x,

        z,

        radius = this.playerRadius

    ) {

        let position =

            this.clampToBounds(

                x,

                z,

                radius

            );

        let collided = false;

        let lastContact = null;

        if (!this.enabled) {

            return {

                ...position,

                collided,

                valid: true

            };

        }

        for (

            let iteration = 0;

            iteration < MAXIMUM_RESOLVE_ITERATIONS;

            iteration++

        ) {

            const contacts =

                this.getContacts(

                    position.x,

                    position.z,

                    radius

                );

            if (contacts.length === 0) {

                return {

                    ...position,

                    collided,

                    contact:

                        lastContact,

                    valid: true

                };

            }

            collided = true;

            /*
               Resolve the deepest contact first.
               This improves movement around corners
               where multiple objects meet.
            */

            contacts.sort(

                (a, b) =>

                    b.penetration -

                    a.penetration

            );

            const contact = contacts[0];

            lastContact = contact;

            const correction =

                contact.penetration +

                CONTACT_MARGIN;

            position.x +=

                contact.normalX * correction;

            position.z +=

                contact.normalZ * correction;

            position =

                this.clampToBounds(

                    position.x,

                    position.z,

                    radius

                );

        }

        return {

            ...position,

            collided,

            contact:

                lastContact,

            valid:

                this.isWalkable(

                    position.x,

                    position.z,

                    radius

                )

        };

    }


    /* ======================================================
       15. SMALL COLLISION-AWARE STEP
    ====================================================== */

    attemptStep(

        position,

        deltaX,

        deltaZ,

        radius

    ) {

        const candidate =

            this.clampToBounds(

                position.x + deltaX,

                position.z + deltaZ,

                radius

            );

        if (

            this.isWalkable(

                candidate.x,

                candidate.z,

                radius

            )

        ) {

            return candidate;

        }

        this.statistics.collisions++;

        if (!this.allowSliding) {

            return {

                ...position

            };

        }


        /* ----------------------------------------------
           Contact resolution preserves movement along
           sloped or rotated furniture edges.
        ---------------------------------------------- */

        const resolved =

            this.resolvePosition(

                candidate.x,

                candidate.z,

                radius

            );

        if (resolved.valid) {

            const actualX =

                resolved.x - position.x;

            const actualZ =

                resolved.z - position.z;

            const requestedDistance =

                Math.hypot(

                    deltaX,

                    deltaZ

                );

            const actualDistance =

                Math.hypot(

                    actualX,

                    actualZ

                );

            const directionProgress =

                actualX * deltaX +

                actualZ * deltaZ;

            /*
               Reject unusually large corrections so
               the camera cannot jump across furniture.
            */

            if (

                actualDistance <=

                    requestedDistance + 0.035 &&

                directionProgress >= -EPSILON

            ) {

                return {

                    x: resolved.x,

                    z: resolved.z

                };

            }

        }


        /* ----------------------------------------------
           Secondary axis-based sliding

           Useful for complicated furniture corners.
        ---------------------------------------------- */

        let slidingPosition = {

            ...position

        };

        const axes =

            Math.abs(deltaX) >= Math.abs(deltaZ)

                ? ["x", "z"]

                : ["z", "x"];

        axes.forEach(axis => {

            const test =

                this.clampToBounds(

                    slidingPosition.x +

                        (

                            axis === "x"

                                ? deltaX

                                : 0

                        ),

                    slidingPosition.z +

                        (

                            axis === "z"

                                ? deltaZ

                                : 0

                        ),

                    radius

                );

            if (

                this.isWalkable(

                    test.x,

                    test.z,

                    radius

                )

            ) {

                slidingPosition = test;

            }

        });

        return slidingPosition;

    }


    /* ======================================================
       16. MAIN MOVEMENT METHOD

       Movement is split into short steps to prevent
       walking through thin walls during frame drops.
    ====================================================== */

    move(

        position,

        deltaX = 0,

        deltaZ = 0,

        radius = this.playerRadius

    ) {

        if (!position || this.destroyed) {

            return position;

        }

        this.statistics.movementCalls++;

        const safeRadius = Math.max(

            0.05,

            Number(radius) ||

                this.playerRadius

        );

        const dx = Number.isFinite(deltaX)

            ? deltaX

            : 0;

        const dz = Number.isFinite(deltaZ)

            ? deltaZ

            : 0;

        let current = this.clampToBounds(

            Number.isFinite(position.x)

                ? position.x

                : 0,

            Number.isFinite(position.z)

                ? position.z

                : 0,

            safeRadius

        );

        const y = Number.isFinite(position.y)

            ? position.y

            : 1.68;

        if (!this.enabled) {

            const next =

                this.clampToBounds(

                    current.x + dx,

                    current.z + dz,

                    safeRadius

                );

            return {

                ...next,

                y

            };

        }


        /* ----------------------------------------------
           Check whether the player starts inside an
           obstacle after a camera location transition.
        ---------------------------------------------- */

        if (

            !this.isWalkable(

                current.x,

                current.z,

                safeRadius

            )

        ) {

            const corrected =

                this.findNearestFreePosition(

                    {

                        ...current,

                        y

                    },

                    safeRadius

                );

            if (!corrected) {

                return {

                    ...current,

                    y

                };

            }

            current = {

                x: corrected.x,

                z: corrected.z

            };

            this.statistics

                .positionCorrections++;

        }


        /* ----------------------------------------------
           Calculate safe movement subdivisions
        ---------------------------------------------- */

        const totalDistance =

            Math.hypot(dx, dz);

        if (totalDistance < EPSILON) {

            return {

                ...current,

                y

            };

        }

        const stepLimit = Math.max(

            0.015,

            Math.min(

                this.maximumStep,

                safeRadius * 0.45

            )

        );

        const maxDistance =

            stepLimit *

            MAXIMUM_MOVEMENT_STEPS;

        const movementScale =

            totalDistance > maxDistance

                ? maxDistance / totalDistance

                : 1;

        const safeDX =

            dx * movementScale;

        const safeDZ =

            dz * movementScale;

        const steps = Math.max(

            1,

            Math.ceil(

                Math.hypot(

                    safeDX,

                    safeDZ

                ) /

                stepLimit

            )

        );

        const stepX =

            safeDX / steps;

        const stepZ =

            safeDZ / steps;

        for (

            let index = 0;

            index < steps;

            index++

        ) {

            current =

                this.attemptStep(

                    current,

                    stepX,

                    stepZ,

                    safeRadius

                );

        }

        return {

            x: current.x,

            y,

            z: current.z

        };

    }


    /* ======================================================
       17. FIND THE NEAREST FREE CAMERA POSITION

       Used when navigating directly to a store
       location that is too close to furniture.
    ====================================================== */

    findNearestFreePosition(

        position,

        radius = this.playerRadius,

        maximumSearchDistance = 4

    ) {

        if (!position) {

            return null;

        }

        const origin =

            this.clampToBounds(

                position.x,

                position.z,

                radius

            );

        const y = Number.isFinite(position.y)

            ? position.y

            : 1.68;

        if (

            this.isWalkable(

                origin.x,

                origin.z,

                radius

            )

        ) {

            return {

                ...origin,

                y

            };

        }


        /* ----------------------------------------------
           Attempt a direct collision correction
        ---------------------------------------------- */

        const resolved =

            this.resolvePosition(

                origin.x,

                origin.z,

                radius

            );

        if (

            resolved.valid &&

            Math.hypot(

                resolved.x - origin.x,

                resolved.z - origin.z

            ) < 0.35

        ) {

            return {

                x: resolved.x,

                y,

                z: resolved.z

            };

        }


        /* ----------------------------------------------
           Expanding radial search
        ---------------------------------------------- */

        const ringStep = 0.15;

        const angleCount = 24;

        for (

            let distance = ringStep;

            distance <= maximumSearchDistance;

            distance += ringStep

        ) {

            for (

                let index = 0;

                index < angleCount;

                index++

            ) {

                const angle =

                    index /

                    angleCount *

                    Math.PI * 2;

                const candidate =

                    this.clampToBounds(

                        origin.x +

                            Math.cos(angle) *

                            distance,

                        origin.z +

                            Math.sin(angle) *

                            distance,

                        radius

                    );

                if (

                    this.isWalkable(

                        candidate.x,

                        candidate.z,

                        radius

                    )

                ) {

                    return {

                        ...candidate,

                        y

                    };

                }

            }

        }

        if (

            resolved.valid &&

            Math.hypot(

                resolved.x - origin.x,

                resolved.z - origin.z

            ) <= maximumSearchDistance

        ) {

            return {

                x: resolved.x,

                y,

                z: resolved.z

            };

        }

        return null;

    }


    /* ======================================================
       18. CHECK A STRAIGHT MOVEMENT PATH

       Allows the camera controller to determine if
       a cinematic movement can happen safely.
    ====================================================== */

    isPathClear(

        start,

        end,

        radius = this.playerRadius

    ) {

        if (!start || !end) {

            return false;

        }

        const distance = Math.hypot(

            end.x - start.x,

            end.z - start.z

        );

        const interval = Math.max(

            0.025,

            radius * 0.35

        );

        const steps = Math.max(

            1,

            Math.ceil(

                distance / interval

            )

        );

        for (

            let index = 0;

            index <= steps;

            index++

        ) {

            const progress =

                index / steps;

            const x =

                start.x +

                (end.x - start.x) *

                progress;

            const z =

                start.z +

                (end.z - start.z) *

                progress;

            if (

                !this.isWalkable(

                    x,

                    z,

                    radius

                )

            ) {

                return false;

            }

        }

        return true;

    }


    /* ======================================================
       19. QUERY COLLIDER AT POINT
    ====================================================== */

    getColliderAt(

        x,

        z,

        radius = 0.025

    ) {

        const contacts =

            this.getContacts(

                x,

                z,

                radius

            );

        return contacts[0]

            ?.collider || null;

    }


    /* ======================================================
       20. COLLISION ENABLE / DISABLE
    ====================================================== */

    setEnabled(enabled) {

        this.enabled =

            Boolean(enabled);

    }

    setPlayerRadius(radius) {

        const numeric = Number(radius);

        if (

            Number.isFinite(numeric) &&

            numeric > 0

        ) {

            this.playerRadius =

                numeric;

        }

    }


    /* ======================================================
       21. ACCESS HELPERS
    ====================================================== */

    getBounds() {

        return {

            ...this.bounds

        };

    }

    getColliders() {

        return this.colliders.map(collider => ({

            ...collider

        }));

    }

    getCollider(id) {

        const collider =

            this.colliderMap.get(id);

        return collider

            ? {

                ...collider

            }

            : null;

    }

    getStatistics() {

        return {

            ...this.statistics,

            registeredColliders:

                this.colliders.length,

            enabledColliders:

                this.colliders.filter(

                    collider => collider.enabled

                ).length

        };

    }


    /* ======================================================
       22. RESET COLLISION STATISTICS
    ====================================================== */

    resetStatistics() {

        this.statistics = {

            movementCalls: 0,

            collisionChecks: 0,

            collisions: 0,

            positionCorrections: 0

        };

    }


    /* ======================================================
       23. CLEANUP
    ====================================================== */

    clear() {

        this.colliders.length = 0;

        this.colliderMap.clear();

        this.resetStatistics();

    }

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.clear();

        this.destroyed = true;

    }

}


/* ==========================================================
   24. COLLISION SYSTEM FACTORY
========================================================== */

export function createStoreCollision(

    options = {}

) {

    return new StoreCollision(

        options

    );

}


/* ==========================================================
   END OF STORE COLLISION SYSTEM
========================================================== */

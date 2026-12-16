/* ==========================================================
   ARKET — A SCANDINAVIAN SUMMER EVENING
   FIRST PERSON STORE CONTROLS
========================================================== */

import * as THREE from "three";

import {

    CAMERA_CONFIG,

    KEYBOARD_CONFIG,

    STORE_LOCATIONS

} from "../config.js";

import appState from "../state.js";

import {

    EventManager,

    appEvents,

    clamp,

    damp,

    normalizeAngle,

    getPointerLockElement,

    supportsPointerLock,

    requestPointerLock,

    exitPointerLock,

    isCoarsePointer

} from "../utils.js";


/* ==========================================================
   01. STORE CAMERA CONTROLS
========================================================== */

export class StoreControls {

    constructor(options = {}) {

        this.camera = options.camera;

        this.canvas = options.canvas;

        this.root = options.root;

        this.collision =

            options.collision || null;

        this.events = new EventManager();

        this.unsubscribers = [];

        this.enabled = false;

        this.initialized = false;

        this.destroyed = false;

        this.usePointerLock =

            options.usePointerLock ?? true;

        this.touchDevice =

            isCoarsePointer();

        this.dragging = false;

        this.dragPointer = null;

        this.lastPointerX = 0;

        this.lastPointerY = 0;

        this.joystickPointer = null;

        this.joystickOrigin = null;

        this.keys = new Set();

        this.settings =

            appState.getSettings();

        this.yaw = 0;

        this.pitch = 0;

        this.targetYaw = 0;

        this.targetPitch = 0;

        this.velocity = new THREE.Vector2();

        this.movement = new THREE.Vector2();

        this.joystick = new THREE.Vector2();

        this.position = new THREE.Vector3(

            STORE_LOCATIONS.entrance.position.x,

            STORE_LOCATIONS.entrance.position.y,

            STORE_LOCATIONS.entrance.position.z

        );

        this.dom = {

            desktopControls:

                document.getElementById(

                    "desktop-controls"

                ),

            mobileControls:

                document.getElementById(

                    "mobile-controls"

                ),

            joystick:

                document.getElementById(

                    "mobile-joystick"

                ),

            joystickThumb:

                document.getElementById(

                    "joystick-thumb"

                ),

            mobileInteract:

                document.getElementById(

                    "mobile-interact"

                ),

            crosshair:

                document.getElementById(

                    "experience-crosshair"

                )

        };

    }


    /* ======================================================
       02. INITIALIZATION
    ====================================================== */

    init() {

        if (

            this.initialized ||

            this.destroyed

        ) {

            return this;

        }

        if (!this.camera || !this.canvas) {

            throw new Error(

                "Camera or experience canvas is missing."

            );

        }

        this.initialized = true;

        this.camera.rotation.order =

            "YXZ";

        this.setPose(

            STORE_LOCATIONS.entrance.position,

            STORE_LOCATIONS.entrance.rotation

        );

        this.registerEvents();

        this.updateControlVisibility();

        return this;

    }


    /* ======================================================
       03. REGISTER EVENTS
    ====================================================== */

    registerEvents() {

        this.events.add(

            document,

            "keydown",

            event => this.handleKeyDown(event)

        );

        this.events.add(

            document,

            "keyup",

            event => this.handleKeyUp(event)

        );

        this.events.add(

            document,

            "mousemove",

            event => this.handleLockedMouseMove(event)

        );

        this.events.add(

            document,

            "pointerlockchange",

            () => this.handlePointerLockChange()

        );

        this.events.add(

            document,

            "pointerlockerror",

            () => this.handlePointerLockError()

        );

        this.events.add(

            this.canvas,

            "pointerdown",

            event => this.handlePointerDown(event)

        );

        this.events.add(

            this.canvas,

            "pointermove",

            event => this.handlePointerMove(event)

        );

        this.events.add(

            this.canvas,

            "pointerup",

            event => this.handlePointerUp(event)

        );

        this.events.add(

            this.canvas,

            "pointercancel",

            event => this.handlePointerUp(event)

        );

        this.events.add(

            this.canvas,

            "lostpointercapture",

            () => this.clearDrag()

        );

        this.events.add(

            this.canvas,

            "contextmenu",

            event => {

                if (this.enabled) {

                    event.preventDefault();

                }

            }

        );

        this.events.add(

            window,

            "blur",

            () => this.resetMovement()

        );

        this.events.add(

            window,

            "resize",

            () => this.updateControlVisibility(),

            {

                passive: true

            }

        );

        this.events.add(

            document,

            "visibilitychange",

            () => {

                if (document.hidden) {

                    this.resetMovement();

                    this.clearDrag();

                }

            }

        );

        this.registerJoystickEvents();

        this.unsubscribers.push(

            appState.subscribeToSettings(

                event => {

                    this.settings = {

                        ...event.settings

                    };

                }

            )

        );

        this.unsubscribers.push(

            appEvents.on(

                "experience:panel",

                panel => {

                    if (panel) {

                        this.resetMovement();

                        this.clearDrag();

                        this.releasePointerLock();

                    }

                }

            )

        );

    }


    /* ======================================================
       04. ENABLE AND DISABLE CONTROLS
    ====================================================== */

    enable() {

        if (

            this.destroyed ||

            this.enabled

        ) {

            return;

        }

        this.enabled = true;

        this.resetMovement();

        this.updateControlVisibility();

    }

    disable() {

        this.enabled = false;

        this.resetMovement();

        this.clearDrag();

        this.resetJoystick();

        this.releasePointerLock();

        this.updateControlVisibility();

    }

    isEnabled() {

        return (

            this.enabled &&

            !this.destroyed

        );

    }

    canMove() {

        return (

            this.isEnabled() &&

            appState.shouldAllowMovement()

        );

    }


    /* ======================================================
       05. KEYBOARD INPUT
    ====================================================== */

    isMovementKey(code) {

        return [

            ...KEYBOARD_CONFIG.movement.forward,

            ...KEYBOARD_CONFIG.movement.backward,

            ...KEYBOARD_CONFIG.movement.left,

            ...KEYBOARD_CONFIG.movement.right,

            ...KEYBOARD_CONFIG.rotation.left,

            ...KEYBOARD_CONFIG.rotation.right

        ].includes(code);

    }

    isTextInput(target) {

        if (!(target instanceof Element)) {

            return false;

        }

        return Boolean(

            target.closest(

                "input, textarea, select, [contenteditable='true']"

            )

        );

    }

    handleKeyDown(event) {

        if (!this.isEnabled()) {

            return;

        }

        if (

            this.isTextInput(event.target) ||

            event.ctrlKey ||

            event.metaKey ||

            event.altKey

        ) {

            return;

        }

        const code = event.code;

        if (this.isMovementKey(code)) {

            if (this.canMove()) {

                event.preventDefault();

                this.keys.add(code);

            }

            return;

        }

        if (event.repeat) {

            return;

        }

        if (

            KEYBOARD_CONFIG.interaction.includes(code)

        ) {

            if (this.canMove()) {

                event.preventDefault();

                this.requestInteraction();

            }

            return;

        }

        if (

            KEYBOARD_CONFIG.fullscreen.includes(code)

        ) {

            event.preventDefault();

            appEvents.emit(

                "experience:requestFullscreen"

            );

            return;

        }

        if (

            KEYBOARD_CONFIG.map.includes(code)

        ) {

            event.preventDefault();

            appEvents.emit(

                "experience:requestMap"

            );

        }

    }

    handleKeyUp(event) {

        this.keys.delete(

            event.code

        );

    }


    /* ======================================================
       06. KEY STATE HELPERS
    ====================================================== */

    anyKeyPressed(codes) {

        return codes.some(

            code => this.keys.has(code)

        );

    }

    getKeyboardMovement() {

        const forward =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.movement.forward

            )

                ? 1

                : 0;

        const backward =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.movement.backward

            )

                ? 1

                : 0;

        const left =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.movement.left

            )

                ? 1

                : 0;

        const right =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.movement.right

            )

                ? 1

                : 0;

        return {

            forward:

                forward - backward,

            sideways:

                right - left

        };

    }


    /* ======================================================
       07. POINTER LOCK
    ====================================================== */

    isPointerLocked() {

        return (

            getPointerLockElement() ===

            this.canvas

        );

    }

    async lockPointer() {

        if (

            !this.canMove() ||

            this.touchDevice ||

            !this.usePointerLock ||

            !supportsPointerLock(this.canvas)

        ) {

            return false;

        }

        if (this.isPointerLocked()) {

            return true;

        }

        const locked =

            await requestPointerLock(

                this.canvas

            );

        if (!locked) {

            /*
               The drag-to-look alternative remains
               available if pointer lock is blocked.
            */

            this.usePointerLock = false;

        }

        return locked;

    }

    releasePointerLock() {

        if (this.isPointerLocked()) {

            exitPointerLock();

        }

    }

    handlePointerLockChange() {

        const locked =

            this.isPointerLocked();

        appState.setPointerLocked(locked);

        this.root?.classList.toggle(

            "is-pointer-locked",

            locked

        );

        if (!locked) {

            this.resetMovement();

        }

        this.updateControlVisibility();

    }

    handlePointerLockError() {

        this.usePointerLock = false;

        appState.setPointerLocked(false);

        this.root?.classList.remove(

            "is-pointer-locked"

        );

    }


    /* ======================================================
       08. MOUSE SENSITIVITY
    ====================================================== */

    getMouseSensitivity() {

        const config =

            CAMERA_CONFIG.mouse;

        const preference = clamp(

            this.settings.cameraSensitivity / 10,

            0.1,

            1

        );

        return (

            config.minimumSensitivity +

            (

                config.maximumSensitivity -

                config.minimumSensitivity

            ) *

            preference

        );

    }

    rotateBy(

        deltaX,

        deltaY,

        sensitivity

    ) {

        if (!this.canMove()) {

            return;

        }

        this.targetYaw = normalizeAngle(

            this.targetYaw -

            deltaX * sensitivity

        );

        this.targetPitch = clamp(

            this.targetPitch -

                deltaY * sensitivity,

            CAMERA_CONFIG.mouse.minimumPitch,

            CAMERA_CONFIG.mouse.maximumPitch

        );

    }


    /* ======================================================
       09. POINTER-LOCK MOUSE LOOK
    ====================================================== */

    handleLockedMouseMove(event) {

        if (

            !this.isPointerLocked() ||

            !this.canMove()

        ) {

            return;

        }

        this.rotateBy(

            event.movementX || 0,

            event.movementY || 0,

            this.getMouseSensitivity()

        );

    }


    /* ======================================================
       10. POINTER DOWN

       Desktop: click to capture mouse or drag.
       Mobile: drag camera using the touchscreen.
    ====================================================== */

    handlePointerDown(event) {

        if (

            !this.canMove() ||

            !event.isPrimary ||

            (

                event.pointerType === "mouse" &&

                event.button !== 0

            )

        ) {

            return;

        }

        if (this.isPointerLocked()) {

            return;

        }

        if (

            event.pointerType === "mouse" &&

            !this.touchDevice &&

            this.usePointerLock &&

            supportsPointerLock(this.canvas)

        ) {

            event.preventDefault();

            this.lockPointer();

            return;

        }

        this.dragging = true;

        this.dragPointer = event.pointerId;

        this.lastPointerX = event.clientX;

        this.lastPointerY = event.clientY;

        this.root?.classList.add(

            "is-dragging"

        );

        try {

            this.canvas.setPointerCapture(

                event.pointerId

            );

        } catch {

            // Camera dragging still works without capture.

        }

    }


    /* ======================================================
       11. DRAG CAMERA
    ====================================================== */

    handlePointerMove(event) {

        if (

            !this.dragging ||

            event.pointerId !== this.dragPointer ||

            !this.canMove()

        ) {

            return;

        }

        const deltaX =

            event.clientX -

            this.lastPointerX;

        const deltaY =

            event.clientY -

            this.lastPointerY;

        this.lastPointerX = event.clientX;

        this.lastPointerY = event.clientY;

        const sensitivity =

            event.pointerType === "touch"

                ? CAMERA_CONFIG.touch.sensitivity *

                    (

                        this.settings.cameraSensitivity /

                        5

                    )

                : this.getMouseSensitivity();

        this.rotateBy(

            deltaX,

            deltaY,

            sensitivity

        );

    }


    /* ======================================================
       12. FINISH DRAGGING
    ====================================================== */

    handlePointerUp(event) {

        if (

            this.dragPointer !== null &&

            event.pointerId !== this.dragPointer

        ) {

            return;

        }

        this.clearDrag();

    }

    clearDrag() {

        const pointerId =

            this.dragPointer;

        this.dragging = false;

        this.dragPointer = null;

        if (pointerId !== null) {

            try {

                if (

                    this.canvas.hasPointerCapture(

                        pointerId

                    )

                ) {

                    this.canvas.releasePointerCapture(

                        pointerId

                    );

                }

            } catch {

                // Pointer may already be released.

            }

        }

        this.root?.classList.remove(

            "is-dragging"

        );

    }


    /* ======================================================
       13. MOBILE JOYSTICK EVENTS
    ====================================================== */

    registerJoystickEvents() {

        const element =

            this.dom.joystick;

        if (element) {

            this.events.add(

                element,

                "pointerdown",

                event => {

                    this.handleJoystickDown(event);

                }

            );

            this.events.add(

                element,

                "pointermove",

                event => {

                    this.handleJoystickMove(event);

                }

            );

            this.events.add(

                element,

                "pointerup",

                event => {

                    this.handleJoystickUp(event);

                }

            );

            this.events.add(

                element,

                "pointercancel",

                event => {

                    this.handleJoystickUp(event);

                }

            );

            this.events.add(

                element,

                "lostpointercapture",

                () => {

                    this.resetJoystick();

                }

            );

        }

        this.events.add(

            this.dom.mobileInteract,

            "click",

            () => {

                this.requestInteraction();

            }

        );

    }


    /* ======================================================
       14. JOYSTICK ACTIVATION
    ====================================================== */

    handleJoystickDown(event) {

        if (

            !this.canMove() ||

            this.joystickPointer !== null

        ) {

            return;

        }

        event.preventDefault();

        event.stopPropagation();

        const element =

            this.dom.joystick;

        const rectangle =

            element.getBoundingClientRect();

        this.joystickPointer =

            event.pointerId;

        this.joystickOrigin = {

            x:

                rectangle.left +

                rectangle.width / 2,

            y:

                rectangle.top +

                rectangle.height / 2,

            radius:

                Math.max(

                    18,

                    rectangle.width / 2 - 20

                )

        };

        element.classList.add(

            "is-active"

        );

        try {

            element.setPointerCapture(

                event.pointerId

            );

        } catch {

            // Pointer capture is optional.

        }

        this.updateJoystick(

            event.clientX,

            event.clientY

        );

    }


    /* ======================================================
       15. JOYSTICK MOVEMENT
    ====================================================== */

    handleJoystickMove(event) {

        if (

            event.pointerId !==

                this.joystickPointer ||

            !this.canMove()

        ) {

            return;

        }

        event.preventDefault();

        this.updateJoystick(

            event.clientX,

            event.clientY

        );

    }

    updateJoystick(x, y) {

        if (!this.joystickOrigin) {

            return;

        }

        const deltaX =

            x - this.joystickOrigin.x;

        const deltaY =

            y - this.joystickOrigin.y;

        const radius =

            this.joystickOrigin.radius;

        const distance = Math.hypot(

            deltaX,

            deltaY

        );

        let normalizedX = 0;

        let normalizedY = 0;

        const strength = clamp(

            distance / radius,

            0,

            1

        );

        const deadZone =

            CAMERA_CONFIG.touch.joystickDeadZone;

        if (

            strength > deadZone &&

            distance > 0

        ) {

            const adjustedStrength =

                (strength - deadZone) /

                (1 - deadZone);

            normalizedX =

                deltaX / distance *

                adjustedStrength;

            normalizedY =

                deltaY / distance *

                adjustedStrength;

        }

        this.joystick.set(

            normalizedX,

            -normalizedY

        );

        const visibleScale =

            distance > radius

                ? radius / distance

                : 1;

        this.updateJoystickThumb(

            deltaX * visibleScale,

            deltaY * visibleScale

        );

    }


    /* ======================================================
       16. JOYSTICK RELEASE
    ====================================================== */

    handleJoystickUp(event) {

        if (

            event.pointerId !==

            this.joystickPointer

        ) {

            return;

        }

        this.resetJoystick();

    }

    resetJoystick() {

        const pointerId =

            this.joystickPointer;

        this.joystickPointer = null;

        this.joystickOrigin = null;

        this.joystick.set(0, 0);

        const element =

            this.dom.joystick;

        if (pointerId !== null && element) {

            try {

                if (

                    element.hasPointerCapture(

                        pointerId

                    )

                ) {

                    element.releasePointerCapture(

                        pointerId

                    );

                }

            } catch {

                // The pointer is already released.

            }

        }

        element?.classList.remove(

            "is-active"

        );

        this.updateJoystickThumb(

            0,

            0

        );

    }

    updateJoystickThumb(x, y) {

        if (!this.dom.joystickThumb) {

            return;

        }

        this.dom.joystickThumb.style.transform =

            `translate(-50%, -50%) ` +

            `translate(${x.toFixed(2)}px, ` +

            `${y.toFixed(2)}px)`;

    }


    /* ======================================================
       17. KEYBOARD CAMERA ROTATION
    ====================================================== */

    updateKeyboardRotation(deltaTime) {

        const left =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.rotation.left

            );

        const right =

            this.anyKeyPressed(

                KEYBOARD_CONFIG.rotation.right

            );

        if (left === right) {

            return;

        }

        const direction =

            left

                ? 1

                : -1;

        this.targetYaw = normalizeAngle(

            this.targetYaw +

            direction *

            1.5 *

            deltaTime

        );

    }


    /* ======================================================
       18. SMOOTH CAMERA ROTATION
    ====================================================== */

    updateRotation(deltaTime) {

        if (

            this.settings.reducedMotion

        ) {

            this.yaw = this.targetYaw;

            this.pitch = this.targetPitch;

        } else {

            const difference = normalizeAngle(

                this.targetYaw - this.yaw

            );

            const amount =

                1 -

                Math.exp(

                    -CAMERA_CONFIG.mouse.smoothing *

                    deltaTime

                );

            this.yaw = normalizeAngle(

                this.yaw +

                difference * amount

            );

            this.pitch = damp(

                this.pitch,

                this.targetPitch,

                CAMERA_CONFIG.mouse.smoothing,

                deltaTime

            );

        }

        this.camera.rotation.set(

            this.pitch,

            this.yaw,

            0,

            "YXZ"

        );

        appState.setPlayerRotation({

            yaw: this.yaw,

            pitch: this.pitch

        });

    }


    /* ======================================================
       19. MOVEMENT CALCULATION
    ====================================================== */

    updateMovement(deltaTime) {

        const keyboard =

            this.getKeyboardMovement();

        this.movement.set(

            keyboard.sideways +

                this.joystick.x,

            keyboard.forward +

                this.joystick.y

        );

        if (this.movement.lengthSq() > 1) {

            this.movement.normalize();

        }

        const speed =

            CAMERA_CONFIG.player.movementSpeed *

            (

                this.touchDevice

                    ? CAMERA_CONFIG.touch

                        .movementSpeedMultiplier

                    : 1

            );

        const targetSideways =

            this.movement.x * speed;

        const targetForward =

            this.movement.y * speed;

        const hasInput =

            this.movement.lengthSq() >

            0.0001;

        const smoothing =

            hasInput

                ? CAMERA_CONFIG.player.acceleration

                : CAMERA_CONFIG.player.deceleration;

        if (this.settings.reducedMotion) {

            this.velocity.set(

                targetSideways,

                targetForward

            );

        } else {

            this.velocity.x = damp(

                this.velocity.x,

                targetSideways,

                smoothing,

                deltaTime

            );

            this.velocity.y = damp(

                this.velocity.y,

                targetForward,

                smoothing,

                deltaTime

            );

        }

        if (this.velocity.lengthSq() < 0.00001) {

            this.velocity.set(

                0,

                0

            );

        }

        const sine =

            Math.sin(this.yaw);

        const cosine =

            Math.cos(this.yaw);

        /*
           Forward movement follows the camera's
           horizontal viewing direction.
        */

        const deltaX =

            (

                cosine * this.velocity.x -

                sine * this.velocity.y

            ) *

            deltaTime;

        const deltaZ =

            (

                -sine * this.velocity.x -

                cosine * this.velocity.y

            ) *

            deltaTime;

        this.applyMovement(

            deltaX,

            deltaZ

        );

        const moving =

            this.velocity.lengthSq() > 0.0001;

        appState.setPlayerMoving(

            moving

        );

        appState.setMovement(

            this.movement.y,

            this.movement.x

        );

    }


    /* ======================================================
       20. APPLY COLLISION-AWARE MOVEMENT
    ====================================================== */

    applyMovement(deltaX, deltaZ) {

        if (

            Math.abs(deltaX) < 0.000001 &&

            Math.abs(deltaZ) < 0.000001

        ) {

            return;

        }

        if (

            this.collision &&

            typeof this.collision.move === "function"

        ) {

            const position = this.collision.move(

                this.position,

                deltaX,

                deltaZ,

                CAMERA_CONFIG.player.radius

            );

            if (position) {

                if (Number.isFinite(position.x)) {

                    this.position.x = position.x;

                }

                if (Number.isFinite(position.z)) {

                    this.position.z = position.z;

                }

            }

        } else {

            /*
               Temporary boundary protection if the
               full collision system is not available.
            */

            this.position.x = clamp(

                this.position.x + deltaX,

                -8.45,

                8.45

            );

            this.position.z = clamp(

                this.position.z + deltaZ,

                -11.45,

                11.45

            );

        }

        this.position.y =

            CAMERA_CONFIG.player.height;

        this.camera.position.copy(

            this.position

        );

        appState.setPlayerPosition(

            this.position

        );

    }


    /* ======================================================
       21. MAIN CONTROL UPDATE

       Called by the Three.js renderer during
       each rendered animation frame.
    ====================================================== */

    update(deltaTime) {

        if (

            !this.enabled ||

            this.destroyed

        ) {

            return;

        }

        const delta = clamp(

            Number(deltaTime) || 0,

            0,

            0.05

        );

        if (!this.canMove()) {

            this.resetMovement();

            return;

        }

        this.updateKeyboardRotation(delta);

        this.updateRotation(delta);

        this.updateMovement(delta);

    }


    /* ======================================================
       22. SET CAMERA POSE

       Used by cinematic camera transitions,
       location navigation and reset controls.
    ====================================================== */

    setPose(

        position,

        rotation

    ) {

        if (position) {

            this.position.set(

                position.x ??

                    position[0] ??

                    this.position.x,

                position.y ??

                    position[1] ??

                    CAMERA_CONFIG.player.height,

                position.z ??

                    position[2] ??

                    this.position.z

            );

        }

        if (rotation) {

            this.yaw = normalizeAngle(

                rotation.yaw ??

                rotation.y ??

                rotation[1] ??

                this.yaw

            );

            this.pitch = clamp(

                rotation.pitch ??

                rotation.x ??

                rotation[0] ??

                this.pitch,

                CAMERA_CONFIG.mouse.minimumPitch,

                CAMERA_CONFIG.mouse.maximumPitch

            );

        }

        this.targetYaw = this.yaw;

        this.targetPitch = this.pitch;

        this.camera.position.copy(

            this.position

        );

        this.camera.rotation.set(

            this.pitch,

            this.yaw,

            0,

            "YXZ"

        );

        appState.setPlayerPosition(

            this.position

        );

        appState.setPlayerRotation({

            yaw: this.yaw,

            pitch: this.pitch

        });

    }

    getPose() {

        return {

            position: {

                x: this.position.x,

                y: this.position.y,

                z: this.position.z

            },

            rotation: {

                yaw: this.yaw,

                pitch: this.pitch

            }

        };

    }


    /* ======================================================
       23. TELEPORT TO KNOWN STORE LOCATION
    ====================================================== */

    goToLocation(locationId) {

        const location =

            STORE_LOCATIONS[locationId];

        if (!location) {

            return false;

        }

        this.resetMovement();

        this.setPose(

            location.position,

            location.rotation

        );

        appState.setActiveLocation(

            locationId

        );

        return true;

    }


    /* ======================================================
       24. COLLISION SYSTEM CONNECTION
    ====================================================== */

    setCollisionSystem(collision) {

        this.collision = collision;

    }


    /* ======================================================
       25. OBJECT INTERACTION
    ====================================================== */

    requestInteraction() {

        if (!this.canMove()) {

            return false;

        }

        appEvents.emit(

            "experience:requestInteraction"

        );

        return true;

    }


    /* ======================================================
       26. RESPONSIVE INTERFACE
    ====================================================== */

    updateControlVisibility() {

        this.touchDevice =

            isCoarsePointer();

        const active =

            this.enabled &&

            !this.destroyed;

        if (this.dom.desktopControls) {

            this.dom.desktopControls.hidden =

                !active ||

                this.touchDevice;

        }

        if (this.dom.mobileControls) {

            this.dom.mobileControls.hidden =

                !active ||

                !this.touchDevice;

        }

        if (this.dom.crosshair) {

            this.dom.crosshair.hidden =

                !active;

        }

        const description =

            this.dom.desktopControls?.querySelector(

                ".controls-description"

            );

        if (description) {

            const labels =

                description.querySelectorAll("span");

            if (labels[1]) {

                labels[1].textContent =

                    this.isPointerLocked()

                        ? "Mouse to look"

                        : "Click or drag to look";

            }

        }

    }


    /* ======================================================
       27. RESET MOVEMENT
    ====================================================== */

    resetMovement() {

        this.keys.clear();

        this.velocity.set(

            0,

            0

        );

        this.movement.set(

            0,

            0

        );

        this.resetJoystick();

        appState.resetMovement();

    }


    /* ======================================================
       28. RETURN TO ENTRANCE
    ====================================================== */

    resetPosition() {

        this.goToLocation(

            "entrance"

        );

    }


    /* ======================================================
       29. CLEANUP
    ====================================================== */

    destroy() {

        if (this.destroyed) {

            return;

        }

        this.disable();

        this.destroyed = true;

        this.events.destroy();

        this.unsubscribers.forEach(

            unsubscribe => {

                unsubscribe();

            }

        );

        this.unsubscribers.length = 0;

        this.keys.clear();

        this.initialized = false;

    }

}


/* ==========================================================
   30. CONTROLS FACTORY
========================================================== */

export function createStoreControls(

    options = {}

) {

    const controls =

        new StoreControls(options);

    return controls.init();

}


/* ==========================================================
   END OF FIRST PERSON STORE CONTROLS
========================================================== */

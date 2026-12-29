/** Runs the player on its own thread; see media-controller.js. */
import { Player } from "./player.js";

let player = null;
const actions = {
    create: ({ canvas, setup }) => (player = new Player(canvas, setup, (message) => postMessage(message))),
    open: ({ id, options }) => player.open(id, options),
    resize: ({ size }) => player.resize(size),
    show: ({ progress, direction, time }) => player.show(progress, direction, time),
    destroy: () => {
        player.destroy();
        close();
    },
};
onmessage = ({ data }) => actions[data.type](data);

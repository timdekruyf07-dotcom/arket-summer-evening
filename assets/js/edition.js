import { wantsFilm } from "./cinematic/accessibility.js";

document.documentElement.classList.toggle("is-film", wantsFilm());

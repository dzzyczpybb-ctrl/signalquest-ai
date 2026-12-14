export type Look = "light" | "dark";

export const LOOK_KEY = "signalquest-look";

/** Runs before the page is first drawn, so a dark page never flashes white. */
export const LOOK_SCRIPT = `try{if(localStorage.getItem("${LOOK_KEY}")==="dark")document.documentElement.dataset.look="dark"}catch{}`;

import { gsap } from "gsap";
import { ease, prefersReducedMotion } from "./env";

export type Transition = {
  leave: () => Promise<unknown> | gsap.core.Animation;
  enter: () => Promise<unknown> | gsap.core.Animation;
};

// Scoped to <main> + top luminous progress bar so persistent sidebar & top bar stay calm and steady
let current: Transition = {
  leave: () => {
    const main = document.getElementById("main");
    const bar = document.getElementById("route-bar");
    const tl = gsap.timeline();
    if (bar) {
      tl.set(bar, { opacity: 1, scaleX: 0, transformOrigin: "left" }).to(
        bar,
        { scaleX: 0.65, duration: 0.22, ease: ease.soft },
        0
      );
    }
    if (main) {
      tl.to(main, { opacity: 0.28, y: -6, duration: 0.2, ease: ease.soft }, 0);
    }
    return tl;
  },
  enter: () => {
    const main = document.getElementById("main");
    const bar = document.getElementById("route-bar");
    const tl = gsap.timeline();
    if (main) {
      tl.fromTo(
        main,
        { opacity: 0.28, y: 10 },
        { opacity: 1, y: 0, duration: 0.38, ease: ease.out, clearProps: "transform,opacity" },
        0
      );
    }
    if (bar) {
      tl.to(bar, { scaleX: 1, duration: 0.22, ease: ease.out }, 0).to(
        bar,
        { opacity: 0, duration: 0.25 },
        0.18
      );
    }
    return tl;
  },
};

const reduced: Transition = {
  leave: () => Promise.resolve(),
  enter: () => Promise.resolve(),
};

export const setTransition = (t: Transition) => {
  current = t;
};

const pick = () => (prefersReducedMotion() ? reduced : current);

export const playLeave = () => Promise.resolve(pick().leave());
export const playEnter = () => Promise.resolve(pick().enter());

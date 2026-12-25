import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ease, prefersReducedMotion } from "./env";

gsap.registerPlugin(ScrollTrigger);

export function initReveals(root: ParentNode = document) {
  const intro = gsap.timeline({ paused: true });
  if (prefersReducedMotion()) return intro;

  const introBlocks = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal][data-intro]"));
  if (introBlocks.length > 0) {
    intro.fromTo(
      introBlocks,
      { y: 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.62,
        stagger: 0.045,
        ease: ease.out,
        clearProps: "transform,opacity,willChange",
      },
      0
    );
  }

  root.querySelectorAll<HTMLElement>("[data-reveal]:not([data-intro])").forEach((el) => {
    const delay = parseFloat(el.dataset.delay || "0");
    gsap.fromTo(
      el,
      { y: 20, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        delay,
        ease: ease.out,
        clearProps: "transform,opacity,willChange",
        scrollTrigger: {
          trigger: el,
          start: "top 92%",
          once: true,
        },
      }
    );
  });

  return intro;
}

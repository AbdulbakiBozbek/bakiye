import { gsap } from "gsap";
import { ease, isTouch, prefersReducedMotion } from "./env";

export function initInteractions(root: ParentNode = document): () => void {
  if (isTouch() || prefersReducedMotion()) return () => {};
  const cleanups: Array<() => void> = [];

  // 1. Directional radial sheen fill on primary CTAs ([data-fill])
  root.querySelectorAll<HTMLElement>("[data-fill]").forEach((btn) => {
    const fill = btn.querySelector<HTMLElement>(".cta-fill");
    if (!fill) return;
    const from = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      return `${e.clientX - r.left}px ${e.clientY - r.top}px`;
    };
    let closed = true;
    const open = (at: string) => {
      if (closed) gsap.set(fill, { clipPath: `circle(0% at ${at})` });
      closed = false;
      gsap.to(fill, {
        clipPath: `circle(160% at ${at})`,
        duration: 0.52,
        ease: ease.soft,
        overwrite: true,
      });
    };
    const close = (at: string) => {
      gsap.to(fill, {
        clipPath: `circle(0% at ${at})`,
        duration: 0.42,
        ease: ease.soft,
        overwrite: true,
        onComplete: () => {
          closed = true;
        },
      });
    };
    const onEnter = (e: PointerEvent) => open(from(e));
    const onLeave = (e: PointerEvent) => close(from(e));
    const onFocus = () => btn.matches(":focus-visible") && open("50% 50%");
    const onBlur = () => close("50% 50%");

    btn.addEventListener("pointerenter", onEnter);
    btn.addEventListener("pointerleave", onLeave);
    btn.addEventListener("focus", onFocus);
    btn.addEventListener("blur", onBlur);

    cleanups.push(() => {
      btn.removeEventListener("pointerenter", onEnter);
      btn.removeEventListener("pointerleave", onLeave);
      btn.removeEventListener("focus", onFocus);
      btn.removeEventListener("blur", onBlur);
    });
  });

  // 2. Subtle magnetic lean on select primary actions ([data-magnetic])
  root.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
    const strength = parseFloat(el.dataset.magnetic || "0.18");
    const x = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3.out" });
    const y = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3.out" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * strength);
      y((e.clientY - (r.top + r.height / 2)) * strength);
    };
    const leave = () => {
      x(0);
      y(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    cleanups.push(() => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    });
  });

  return () => cleanups.forEach((fn) => fn());
}

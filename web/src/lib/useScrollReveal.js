import { useEffect } from "react";

// Fades and lifts every [data-reveal] element into place the first time its
// top passes 90% of the viewport height. Anything already scrolled past is
// revealed too, so jumping via a nav link never leaves hidden cards behind.
// The hidden starting state only applies once the root has `reveal-ready`,
// so if this hook never runs, content stays visible.
// Stagger within a group with style={{ "--reveal-i": index }}.
const TRIGGER = 0.9;
const INTRO_MS = 1100;

export default function useScrollReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return undefined;

    let pending = Array.from(root.querySelectorAll("[data-reveal]"));
    let frame = 0;

    const check = () => {
      frame = 0;
      const line = window.innerHeight * TRIGGER;
      pending = pending.filter((el) => {
        if (el.getBoundingClientRect().top > line) return true;
        el.classList.add("is-visible");
        return false;
      });
      if (pending.length === 0) stop();
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };

    root.classList.add("reveal-ready");
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // Cards already on screen at load wait for the header and phone intro
    // (styles.css .intro-*) to mostly finish, so the page builds in order.
    const timer = setTimeout(() => {
      if (!frame) frame = requestAnimationFrame(check);
    }, INTRO_MS);

    return () => {
      stop();
      clearTimeout(timer);
      if (frame) cancelAnimationFrame(frame);
      root.classList.remove("reveal-ready");
    };
  }, [rootRef]);
}

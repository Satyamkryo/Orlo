import { useEffect } from "react";

// Fades and lifts every [data-reveal] element into place the first time its
// top passes 90% of the viewport height. Anything already scrolled past is
// revealed too, so jumping via a nav link never leaves hidden cards behind.
// The hidden starting state only applies once the root has `reveal-ready`,
// so if this hook never runs, content stays visible.
// Stagger within a group with style={{ "--reveal-i": index }}.
const TRIGGER = 0.9;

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
    // Let the hidden state paint once so on-screen items animate in on load.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(check);
    });

    return () => {
      stop();
      if (frame) cancelAnimationFrame(frame);
      root.classList.remove("reveal-ready");
    };
  }, [rootRef]);
}

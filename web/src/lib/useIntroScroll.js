import { useEffect } from "react";

// After the opening animation, glide the page down so the two phones and
// their step captions fill the window. Every page load starts at the top
// (unless the URL points at a later #section), and the glide stops the
// moment the visitor scrolls or presses a key themselves.
const START_MS = 1900; // header + phone intro (styles.css .intro-*) is ~2.1 s
const DURATION_MS = 1100;
const TOP_GAP = 24; // px left above the phones

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export default function useIntroScroll(targetRef) {
  useEffect(() => {
    // Only a link to a later section (e.g. #features) skips the intro scroll.
    // "#top" is the phones themselves, and the logo link leaves it in the URL.
    const hash = window.location.hash;
    if (hash && hash !== "#top") return undefined;
    // Chrome restores the old scroll position on reload; always start at the
    // top so the intro plays and then glides to the phones.
    const prevRestoration = window.history.scrollRestoration;
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let cancelled = false;

    const cancel = () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      removeListeners();
    };
    // Real scroll intent stops the glide. A click inside a phone does not.
    const events = ["wheel", "touchmove", "keydown"];
    const removeListeners = () => events.forEach((e) => window.removeEventListener(e, cancel));
    events.forEach((e) => window.addEventListener(e, cancel, { passive: true }));

    const timer = setTimeout(() => {
      const el = targetRef.current;
      if (cancelled || !el) return removeListeners();
      const from = window.scrollY;
      const to = Math.max(0, el.getBoundingClientRect().top + from - TOP_GAP);
      if (to - from < 8) return removeListeners();
      if (reduced) {
        window.scrollTo(0, to);
        return removeListeners();
      }
      const t0 = performance.now();
      const step = (now) => {
        if (cancelled) return;
        const t = Math.min(1, (now - t0) / DURATION_MS);
        window.scrollTo(0, from + (to - from) * easeInOutCubic(t));
        if (t < 1) frame = requestAnimationFrame(step);
        else removeListeners();
      };
      frame = requestAnimationFrame(step);
    }, reduced ? 0 : START_MS);

    return () => {
      clearTimeout(timer);
      cancel();
      if ("scrollRestoration" in window.history) window.history.scrollRestoration = prevRestoration;
    };
  }, [targetRef]);
}

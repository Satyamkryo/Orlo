import { useEffect, useState } from "react";

// Types Orlo's line out word by word while it is spoken, with no cursor.
// `reveal`: null shows the whole line; "pending" shows nothing yet (the voice
// has not started); an object starts the typing, paced to `durationMs` when the
// voice length is known and to a steady reading speed otherwise. Words are
// split on spaces, so it works for every script Orlo speaks. Reduced motion
// shows the whole line.
const MS_PER_WORD = 380;
const FINISH_EARLY = 0.9;

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function useTypedWords(text, reveal) {
  const words = String(text || "").split(" ").filter(Boolean);
  const total = words.length;
  const typing = reveal && reveal !== "pending" && !reducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!typing) return undefined;
    const span = (reveal.durationMs ? reveal.durationMs * FINISH_EARLY : total * MS_PER_WORD) || 1;
    const started = performance.now();
    setShown(1);
    const timer = setInterval(() => {
      const next = Math.min(total, 1 + Math.floor(((performance.now() - started) / span) * total));
      setShown(next);
      if (next >= total) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [typing, reveal, text, total]);

  if (!reveal || reducedMotion()) return { visible: text, hidden: "" };
  if (reveal === "pending") return { visible: "", hidden: words.join(" ") };
  const n = Math.min(shown, total);
  return { visible: words.slice(0, n).join(" "), hidden: words.slice(n).join(" ") };
}
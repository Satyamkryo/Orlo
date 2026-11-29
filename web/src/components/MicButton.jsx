import { Mic, Check, Loader2 } from "lucide-react";

// Mic states (spec 3.6): idle, orlo-speaking, listening, processing,
// retry, done, disabled. Sized in container units (cqw), never vw.
const RING = {
  idle: "",
  "orlo-speaking": "ring-4 ring-accent",
  listening: "ring-4 ring-primary-soft",
  processing: "",
  retry: "ring-4 ring-primary-soft",
  done: "",
  disabled: "",
};

export default function MicButton({ micState, onTap, label }) {
  const disabled = micState === "disabled" || micState === "processing";
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled}
      aria-label={label || "Start check-in"}
      className={`flex aspect-square w-[min(64cqw,260px)] items-center justify-center rounded-full text-white shadow-[0_12px_32px_rgba(15,118,110,.35)] transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        micState === "done" ? "bg-success" : micState === "disabled" ? "bg-surface-muted text-ink-muted" : "bg-primary hover:bg-primary-pressed"
      } ${RING[micState] || ""}`}
    >
      {micState === "done" ? (
        <Check size={64} aria-hidden />
      ) : micState === "processing" ? (
        <Loader2 size={64} aria-hidden className="animate-spin" />
      ) : (
        <Mic size={64} aria-hidden />
      )}
    </button>
  );
}

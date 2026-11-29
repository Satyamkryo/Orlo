import { Mic, MicOff, Loader2 } from "lucide-react";
import Owl from "./Owl.jsx";

// Orli the owl is the talk button (one tap target, no separate mic button).
// Mic states (spec 3.6): idle, orlo-speaking, listening, processing, retry,
// done, disabled. Each maps to a mascot pose. Sized in container units
// (cqw), never vw.
const POSE = {
  idle: "idle",
  listening: "listening",
  retry: "listening",
  "orlo-speaking": "speaking",
  done: "done",
  processing: "idle",
  disabled: "idle",
};

export default function MicButton({ micState, onTap, label, micBlocked = false }) {
  const disabled = micState === "disabled" || micState === "processing";
  const pose = POSE[micState] || "idle";
  const showMic = micState !== "done" && micState !== "processing";
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled}
      aria-label={label || "Start check-in"}
      aria-busy={micState === "processing" ? true : undefined}
      className={`relative block aspect-square w-[min(64cqw,260px)] rounded-full transition-opacity duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
        micState === "disabled" ? "opacity-50" : ""
      }`}
    >
      <Owl
        pose={pose}
        className={`h-full w-full ${micState === "idle" ? "orli-breathe" : ""}`}
      />
      {showMic && (
        <span
          aria-hidden
          className={`absolute bottom-[6%] right-[6%] flex aspect-square w-[24%] items-center justify-center rounded-full ring-2 ring-bg ${
            micBlocked ? "bg-surface-muted text-ink-muted" : "bg-primary text-white"
          }`}
        >
          {micBlocked ? <MicOff className="h-[52%] w-[52%]" /> : <Mic className="h-[52%] w-[52%]" />}
        </span>
      )}
      {micState === "processing" && (
        <span
          aria-hidden
          className="absolute right-[6%] top-[10%] flex aspect-square w-[24%] items-center justify-center rounded-full bg-surface text-navy ring-2 ring-bg"
        >
          <Loader2 className="h-[56%] w-[56%] motion-safe:animate-spin" />
        </span>
      )}
    </button>
  );
}

import { useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import Owl from "./Owl.jsx";
import { useMicLevel } from "../speech/useMicLevel.js";
import { buzz } from "../lib/haptics.js";

// The owl is the talk button (one tap target, no separate mic button).
// Mic states (spec 3.6): idle, orlo-speaking, listening, processing, retry,
// done, disabled. Each maps to a mascot pose and an outer ring:
//   The halo around the owl is the same in every state and the owl never moves.
//   listening: the halo swells with the voice (transform only)
//   speaking:  the halo waves gently on its own
// Sized in container units (cqw), never vw.
const POSE = {
  idle: "idle",
  listening: "listening",
  retry: "listening",
  "orlo-speaking": "speaking",
  done: "done",
  processing: "idle",
  disabled: "idle",
};

export default function MicButton({ micState, onTap, label, micBlocked = false, dim = false }) {
  const disabled = micState === "disabled" || micState === "processing";
  const pose = POSE[micState] || "idle";
  const showMic = micState !== "done" && micState !== "processing";
  const ringRef = useRef(null);
  const listening = micState === "listening" || micState === "retry";
  useMicLevel(listening && !micBlocked, ringRef);

  return (
    <button
      type="button"
      onClick={() => {
        buzz();
        if (onTap) onTap();
      }}
      disabled={disabled}
      aria-label={label || "Start check-in"}
      aria-busy={micState === "processing" ? true : undefined}
      className={`relative my-11 block aspect-square shrink-0 rounded-full transition-[opacity,transform] duration-300 ease-out active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${
        "w-[min(56cqw,230px)]"
      } ${micState === "disabled" ? "opacity-50" : dim ? "opacity-70" : ""}`}
    >
      {/* The same warm halo in every state. The outer ring swells with the
          voice while listening and waves on its own while Orlo speaks. */}
      <span ref={ringRef} aria-hidden className="pointer-events-none absolute inset-0">
        <span
          style={listening ? { transform: "scale(calc(1 + var(--level, 0) * 0.22))" } : undefined}
          className={`absolute -inset-[16%] rounded-full bg-butter/45 transition-transform duration-100 ease-out ${
            micState === "orlo-speaking" ? "orlo-wave" : ""
          }`}
        />
        <span
          style={listening ? { transform: "scale(calc(1 + var(--level, 0) * 0.08))" } : undefined}
          className="absolute -inset-[5%] rounded-full bg-peach/70 transition-transform duration-100 ease-out"
        />
      </span>
      <Owl
        pose={pose}
        className={`relative h-full w-full ${micState === "idle" ? "orlo-breathe" : ""}`}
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
          className="absolute right-[6%] top-[10%] flex aspect-square w-[24%] items-center justify-center rounded-full bg-surface text-ink ring-2 ring-bg"
        >
          <Loader2 className="h-[56%] w-[56%] motion-safe:animate-spin" />
        </span>
      )}
    </button>
  );
}

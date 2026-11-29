import { useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";
import Owl from "./Owl.jsx";
import { useMicLevel } from "../speech/useMicLevel.js";
import { buzz } from "../lib/haptics.js";

// Orli the owl is the talk button (one tap target, no separate mic button).
// Mic states (spec 3.6): idle, orlo-speaking, listening, processing, retry,
// done, disabled. Each maps to a mascot pose and an outer ring:
//   listening: mustard ring that follows the mic level (transform only)
//   speaking:  mustard ring with a gentle synthetic wave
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

export default function MicButton({ micState, onTap, label, micBlocked = false, small = false, dim = false }) {
  const disabled = micState === "disabled" || micState === "processing";
  const pose = POSE[micState] || "idle";
  const showMic = micState !== "done" && micState !== "processing" && !small;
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
      className={`relative block aspect-square rounded-full transition-[width,opacity,transform] duration-300 ease-out active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${
        small ? "w-[34cqw] max-w-[150px]" : "w-[min(62cqw,260px)]"
      } ${micState === "disabled" ? "opacity-50" : dim ? "opacity-70" : ""}`}
    >
      {(listening || micState === "orlo-speaking") && (
        <span
          ref={ringRef}
          aria-hidden
          style={listening ? { transform: "scale(calc(1 + var(--level, 0) * 0.15))" } : undefined}
          className={`pointer-events-none absolute -inset-[7%] rounded-full border-[5px] border-accent ${
            listening ? "bg-accent/10 will-change-transform" : "orli-wave bg-accent/15"
          }`}
        />
      )}
      <Owl
        pose={pose}
        className={`relative h-full w-full ${micState === "idle" ? "orli-breathe" : ""}`}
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

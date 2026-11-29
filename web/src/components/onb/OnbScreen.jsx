import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export const focusRing =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

// Slide direction for a route screen: "back" when we got here via the back arrow.
export function useSlide() {
  const location = useLocation();
  return location.state && location.state.dir === "back" ? "anim-in-left" : "anim-in-right";
}

export function BackButton({ onClick, label = "Back" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-primary-soft active:scale-[0.96] ${focusRing}`}
    >
      <ArrowLeft size={24} aria-hidden />
    </button>
  );
}

export function ProgressBar({ step, total }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={step}
      aria-label={`Step ${step} of ${total}`}
      className="flex flex-1 gap-1"
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-250 ${i < step ? "bg-primary" : "bg-border"}`} />
      ))}
    </div>
  );
}

// One screen of the family onboarding: back arrow + progress on top, a left
// aligned headline, the content, and one full-width 56 px button pinned to the
// bottom (disabled at 40% until the screen is valid).
export default function OnbScreen({
  anim = "anim-in-right",
  onBack,
  progress,
  title,
  helper,
  children,
  cta,
  skip,
  center = false,
}) {
  return (
    <main className={`flex min-h-full flex-col font-body text-ink ${anim}`}>
      <div className="flex h-11 items-center gap-3">
        {onBack ? <BackButton onClick={onBack} /> : <span className="h-11 w-0" />}
        {progress && <ProgressBar step={progress.step} total={progress.total} />}
      </div>
      <div className={`mt-6 flex flex-1 flex-col ${center ? "items-center text-center" : ""}`}>
        {title && <h1 className="m-0 font-body text-[28px] font-semibold leading-[1.2]">{title}</h1>}
        {helper && <p className="mt-2 text-base leading-6 text-ink-muted">{helper}</p>}
        <div className="mt-6 flex flex-col gap-4">{children}</div>
      </div>
      {(cta || skip) && (
        <div className="mt-6 flex flex-col gap-1 pb-[max(0px,env(safe-area-inset-bottom))]">
          {cta && (
            <button
              type="button"
              onClick={cta.onClick}
              disabled={cta.disabled || cta.loading}
              className={`inline-flex h-14 w-full items-center justify-center rounded-button bg-primary px-6 text-base font-semibold text-white transition-transform duration-150 hover:bg-primary-pressed active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100 ${focusRing}`}
            >
              {cta.loading ? "One moment…" : cta.label}
            </button>
          )}
          {skip && (
            <button
              type="button"
              onClick={skip.onClick}
              className={`inline-flex h-11 w-full items-center justify-center rounded-button text-base font-semibold text-ink underline ${focusRing}`}
            >
              {skip.label}
            </button>
          )}
        </div>
      )}
    </main>
  );
}

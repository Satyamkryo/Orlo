import { Check, X } from "lucide-react";
import { buzz } from "../lib/haptics.js";

// Two full-width stacked buttons, 76 px tall (loved one's screens): yes in
// green, no as a calm navy outline (red would read as "wrong"), 24 px text.
// Labels come from lines.js.
export default function YesNoButtons({ yesLabel = "Yes", noLabel = "No", onSelect, lang }) {
  const base =
    "inline-flex min-h-[76px] w-full items-center justify-center gap-3 rounded-button px-6 text-2xl font-bold text-white transition-transform duration-150 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg";
  return (
    <div className="flex w-full flex-col gap-6" lang={lang}>
      <button type="button" onClick={() => { buzz(); onSelect("yes"); }} className={`${base} bg-success shadow-card`}>
        <Check size={28} aria-hidden /> {yesLabel}
      </button>
      <button type="button" onClick={() => { buzz(); onSelect("no"); }} className={`${base} border-[3px] border-primary !bg-surface !text-ink`}>
        <X size={28} aria-hidden /> {noLabel}
      </button>
    </div>
  );
}

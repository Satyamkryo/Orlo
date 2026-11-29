import { Check, X } from "lucide-react";
import { buzz } from "../lib/haptics.js";

// Two full-width stacked buttons, 88 px tall (loved one's screens): yes in
// success, no in danger, white 26 px text. Labels come from lines.js.
export default function YesNoButtons({ yesLabel = "Yes", noLabel = "No", onSelect, lang }) {
  const base =
    "inline-flex min-h-[88px] w-full items-center justify-center gap-3 rounded-button px-6 text-[26px] font-bold text-white transition-transform duration-150 active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg";
  return (
    <div className="flex w-full flex-col gap-4" lang={lang}>
      <button type="button" onClick={() => { buzz(); onSelect("yes"); }} className={`${base} bg-success`}>
        <Check size={32} aria-hidden /> {yesLabel}
      </button>
      <button type="button" onClick={() => { buzz(); onSelect("no"); }} className={`${base} bg-danger`}>
        <X size={32} aria-hidden /> {noLabel}
      </button>
    </div>
  );
}

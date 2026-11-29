import { Phone } from "lucide-react";
import Owl from "./Owl.jsx";
import { fill } from "../i18n/lines.js";
import { buzz } from "../lib/haptics.js";

// Placeholder used when the family phone number is not set (never a real number).
const PLACEHOLDER_PHONE = "+910000000000";

// Urgent screen (calm, no flashing): a small Orli, the banner "Telling {child}
// now", a full-width red Call button (the owl's place is taken by the call),
// then a smaller "I'm okay, continue". The screen tint is set by the Talk
// screen. Shown the moment an urgent word is heard.
export default function UrgentBanner({ childName, childPhone, lines, lang, speaking = false, onContinue }) {
  const name = childName || "your family";
  const phone = (childPhone || "").replace(/\s+/g, "") || PLACEHOLDER_PHONE;
  return (
    <div className="flex w-full flex-col items-center gap-5 text-center" role="alert" lang={lang}>
      <Owl pose={speaking ? "speaking" : "idle"} className="h-auto w-[min(32cqw,120px)]" />
      <p className="m-0 text-[28px] font-semibold leading-[38px] text-ink">{fill(lines.ui_telling, { child: name })}</p>
      <a
        href={`tel:${phone}`}
        onClick={() => buzz()}
        className="inline-flex min-h-[96px] w-full items-center justify-center gap-3 rounded-button bg-danger px-6 text-[28px] font-bold leading-tight text-white transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        <Phone size={36} aria-hidden className="shrink-0" />
        <span>{fill(lines.call_child, { child: name })}</span>
      </a>
      <button
        type="button"
        onClick={onContinue}
        className="inline-flex min-h-[72px] w-full items-center justify-center rounded-button border-2 border-primary bg-surface px-4 text-2xl font-semibold text-ink transition-transform active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
      >
        {lines.continue_ok}
      </button>
    </div>
  );
}

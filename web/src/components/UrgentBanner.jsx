import { Phone } from "lucide-react";
import Owl from "./Owl.jsx";
import { fill } from "../i18n/lines.js";

// Placeholder used when the family phone number is not set (spec: never a
// real number in the repo).
const PLACEHOLDER_PHONE = "+910000000000";

// Urgent screen: a small Orli, then a full-width red Call button (the owl's
// place is taken by the call), then a smaller "I'm okay, continue" button.
// Shown the moment an urgent word is heard; Orlo's urgent line is in the
// caption above it.
export default function UrgentBanner({ childName, childPhone, lines, lang, speaking = false, onContinue }) {
  const name = childName || "your family";
  const phone = (childPhone || "").replace(/\s+/g, "") || PLACEHOLDER_PHONE;
  return (
    <div className="flex w-full flex-col items-center gap-4" role="alert">
      <Owl
        pose={speaking ? "speaking" : "idle"}
        className="h-auto w-[min(34cqw,130px)]"
      />
      <a
        href={`tel:${phone}`}
        lang={lang}
        className="inline-flex min-h-[96px] w-full items-center justify-center gap-3 rounded-button bg-danger px-6 text-[28px] font-bold leading-tight text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-danger focus-visible:ring-offset-2"
      >
        <Phone size={36} aria-hidden className="shrink-0" />
        <span>{fill(lines.call_child, { child: name })}</span>
      </a>
      <button
        type="button"
        onClick={onContinue}
        lang={lang}
        className="inline-flex min-h-[72px] w-full items-center justify-center rounded-button border border-border bg-surface px-4 text-2xl font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {lines.continue_ok}
      </button>
    </div>
  );
}

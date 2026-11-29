import { Check, X } from "lucide-react";

// Two full-width stacked buttons, 88 px tall (parent screens).
export default function YesNoButtons({ yesLabel = "Yes", noLabel = "No", onSelect }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <button
        type="button"
        onClick={() => onSelect("yes")}
        className="inline-flex min-h-[88px] w-full items-center justify-center gap-3 rounded-button bg-success px-6 text-2xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Check size={32} aria-hidden /> {yesLabel}
      </button>
      <button
        type="button"
        onClick={() => onSelect("no")}
        className="inline-flex min-h-[88px] w-full items-center justify-center gap-3 rounded-button bg-danger px-6 text-2xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <X size={32} aria-hidden /> {noLabel}
      </button>
    </div>
  );
}

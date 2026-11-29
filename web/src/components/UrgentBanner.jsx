import { Phone } from "lucide-react";

// Urgent banner: danger-soft background, danger left bar, big Call button.
export default function UrgentBanner({ childName, childPhone, onContinue }) {
  const name = childName || "your family";
  return (
    <div className="w-full rounded-card border-l-[6px] border-danger bg-danger-soft p-4">
      <p className="text-2xl font-bold text-ink">Telling {name} now</p>
      <a
        href={`tel:${childPhone || ""}`}
        className="mt-3 inline-flex min-h-[88px] w-full items-center justify-center gap-3 rounded-button bg-danger px-6 text-2xl font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Phone size={32} aria-hidden /> Call {name}
      </a>
      <button
        type="button"
        onClick={onContinue}
        className="mt-3 inline-flex min-h-[56px] w-full items-center justify-center rounded-button border border-border bg-surface px-4 text-xl font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        Continue
      </button>
    </div>
  );
}

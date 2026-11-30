import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import AlertCard, { AlertRow } from "../AlertCard.jsx";

// "Things to check on": urgent alerts stand alone at the top. The rest share one
// card, a row each. Extra rows open inside the card and the button that opens
// them stays at the bottom, so "Show fewer" is where "Show more" was.
export default function AlertList({ shown = [], more = [], parentName, parentPhone }) {
  const [open, setOpen] = useState(false);
  const urgent = shown.filter((a) => a.severity === "urgent");
  const rows = [...shown.filter((a) => a.severity !== "urgent"), ...(open ? more : [])];
  return (
    <div className="flex flex-col gap-3">
      {urgent.map((a, n) => (
        <AlertCard key={a.id} alert={a} parentName={parentName} parentPhone={parentPhone} i={n + 2} />
      ))}
      {(rows.length > 0 || more.length > 0) && (
        <div className="anim-fade-up overflow-hidden rounded-card border border-border bg-surface shadow-card" style={{ "--i": 3 }}>
          <ul className="m-0 list-none divide-y divide-border p-0">
            {rows.map((a) => (
              <AlertRow key={a.id} alert={a} />
            ))}
          </ul>
          {more.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-center gap-1.5 border-t border-border bg-primary-soft text-sm font-semibold text-ink hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              {open ? "Show fewer" : `Show ${more.length} more`}
              {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

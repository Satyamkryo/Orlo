import { Link } from "react-router-dom";
import { Check, X, HelpCircle, Utensils, Footprints, HeartPulse } from "lucide-react";

function MedChip({ med }) {
  const Icon = med.taken === "yes" ? Check : med.taken === "no" ? X : HelpCircle;
  const color =
    med.taken === "yes" ? "text-success" : med.taken === "no" ? "text-danger" : "text-warning";
  const label = med.taken === "yes" ? "took" : med.taken === "no" ? "missed" : "unclear";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-sm text-ink">
      <Icon size={16} aria-hidden className={color} />
      {med.name} · {label}
    </span>
  );
}

export default function TodayCard({ checkin, embedded }) {
  if (!checkin) {
    return (
      <section aria-label="Today" className="rounded-card border border-border bg-surface p-5 text-left shadow-sm">
        <h2 className="text-lg font-semibold text-ink">Today</h2>
        <p className="mt-1 text-base text-ink">No check-in yet today.</p>
        {embedded ? (
          <p className="mt-3 text-base text-ink-muted">Use the loved one’s phone to talk with Orlo.</p>
        ) : (
          <Link
            to="/parent"
            className="mt-3 inline-flex min-h-[48px] items-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Simulate check-in
          </Link>
        )}
      </section>
    );
  }
  const record = checkin.record || {};
  const pains = record.pain || [];
  return (
    <section aria-label="Today" className="rounded-card border border-border bg-surface p-5 text-left shadow-sm">
      <h2 className="text-lg font-semibold text-ink">Today</h2>
      <p className="mt-1 text-base leading-6 text-ink">{checkin.summary}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(record.medicines || []).map((m) => (
          <MedChip key={m.id} med={m} />
        ))}
        {record.meal && (
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-sm text-ink">
            <Utensils size={16} aria-hidden className="text-ink-muted" />
            Ate {record.meal}
          </span>
        )}
        {record.wentOut !== null && record.wentOut !== undefined && (
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-sm text-ink">
            <Footprints size={16} aria-hidden className="text-ink-muted" />
            {record.wentOut ? "Went out" : "Stayed home"}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface px-3 py-1.5 text-sm text-ink">
          <HeartPulse size={16} aria-hidden className={pains.length > 0 ? "text-danger" : "text-success"} />
          {pains.length > 0 ? `${pains[0].bodyPart} pain` : "No pain"}
        </span>
      </div>
    </section>
  );
}

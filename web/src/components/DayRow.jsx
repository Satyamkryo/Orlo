import { Link } from "react-router-dom";
import { ChevronRight, Check, X, HelpCircle } from "lucide-react";
import { formatDay } from "../lib/format.js";

function medsStatus(checkin) {
  const meds = checkin.record?.medicines || [];
  if (meds.some((m) => m.taken === "no")) return { Icon: X, cls: "text-danger", label: "missed" };
  if (meds.some((m) => m.taken === "unclear")) return { Icon: HelpCircle, cls: "text-warning", label: "unclear" };
  if (meds.length > 0) return { Icon: Check, cls: "text-success", label: "taken" };
  return null;
}

export default function DayRow({ checkin }) {
  const status = medsStatus(checkin);
  const hasPain = (checkin.record?.pain || []).length > 0;
  return (
    <Link
      to={`/family/day/${checkin.id}`}
      className="flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 text-left shadow-sm hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold text-ink">{formatDay(checkin.date)}</span>
          {status && <status.Icon size={16} aria-label={`Medicine ${status.label}`} className={status.cls} />}
          {hasPain && <span aria-label="pain mentioned" title="Pain mentioned" className="inline-block h-2 w-2 rounded-full bg-danger" />}
          {checkin.isDemo && (
            <span className="rounded-pill bg-surface-muted px-2 py-0.5 text-xs text-ink-muted">Demo data</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-base text-ink-muted">{checkin.summary}</p>
      </div>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-muted" />
    </Link>
  );
}

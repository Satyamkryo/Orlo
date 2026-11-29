import { Link } from "react-router-dom";
import { ChevronRight, Check, X, HelpCircle } from "lucide-react";
import { formatDay } from "../lib/format.js";
import { clockTime } from "../lib/trends.js";

function medsStatus(checkin) {
  const meds = checkin.record?.medicines || [];
  if (meds.some((m) => m.taken === "no")) return { Icon: X, cls: "text-danger", label: "Medicine missed" };
  if (meds.some((m) => m.taken === "unclear")) return { Icon: HelpCircle, cls: "text-warning", label: "Medicine unclear" };
  if (meds.length > 0) return { Icon: Check, cls: "text-success", label: "Medicine taken" };
  return null;
}

// Recent check-in row: 64 px, date, truncated summary, chips, chevron.
export default function DayRow({ checkin }) {
  const status = medsStatus(checkin);
  const hasPain = (checkin.record?.pain || []).length > 0;
  const urgent = checkin.record?.urgent;
  return (
    <Link
      to={`/family/day/${checkin.id}`}
      className="flex min-h-[64px] items-center gap-3 rounded-card border border-border bg-surface px-4 py-2.5 text-left shadow-card transition-colors hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-base font-semibold">{formatDay(checkin.date)}</span>
          <span className="text-[13px] text-ink-muted">{clockTime(checkin.completedAt)}</span>
          {status && <status.Icon size={16} aria-label={status.label} className={status.cls} />}
          {hasPain && <span aria-label="Pain mentioned" className="inline-block h-2 w-2 rounded-full bg-warning" />}
          {urgent && <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-xs font-semibold">Urgent</span>}
          {checkin.isDemo && <span className="rounded-pill bg-butter px-2 py-0.5 text-xs">Demo</span>}
        </div>
        <p className="m-0 truncate text-sm text-ink-muted">{checkin.summary}</p>
      </div>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-muted" />
    </Link>
  );
}

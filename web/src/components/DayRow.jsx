import { Link } from "react-router-dom";
import { ChevronRight, Check, X, HelpCircle } from "lucide-react";
import { clockTime } from "../lib/trends.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// "2026-11-29" -> { day: 29, month: "Nov", weekday: "Sunday" } with no timezone shift.
function parts(dateStr) {
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return null;
  return { day: d, month: MONTHS[m - 1], weekday: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
}

function medsStatus(checkin) {
  const meds = checkin.record?.medicines || [];
  if (meds.some((m) => m.taken === "no")) return { Icon: X, cls: "text-danger", label: "Medicine missed" };
  if (meds.some((m) => m.taken === "unclear")) return { Icon: HelpCircle, cls: "text-warning", label: "Medicine unclear" };
  if (meds.length > 0) return { Icon: Check, cls: "text-success", label: "Medicine taken" };
  return null;
}

// Recent check-in row: the date as a small calendar tile, the weekday and time,
// two lines of the summary, small status marks and a chevron.
export default function DayRow({ checkin }) {
  const status = medsStatus(checkin);
  const hasPain = (checkin.record?.pain || []).length > 0;
  const urgent = checkin.record?.urgent;
  const when = parts(checkin.date);
  return (
    <Link
      to={`/family/day/${checkin.id}`}
      className="flex min-h-[72px] items-center gap-3.5 rounded-card border border-border bg-surface px-3.5 py-3 text-left shadow-card transition-colors hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      {when && (
        <span aria-hidden className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary-soft">
          <span className="font-display text-xl font-medium leading-6">{when.day}</span>
          <span className="text-[11px] font-semibold uppercase leading-3 tracking-[0.08em] text-ink-muted">{when.month}</span>
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-base font-semibold">{when ? when.weekday : checkin.date}</span>
          <span className="text-[13px] text-ink-muted">{clockTime(checkin.completedAt)}</span>
          {status && <status.Icon size={16} aria-label={status.label} className={status.cls} />}
          {hasPain && <span aria-label="Pain mentioned" className="inline-block h-2 w-2 rounded-full bg-accent" />}
          {urgent && <span className="rounded-pill bg-danger-soft px-2 py-0.5 text-xs font-semibold">Urgent</span>}
          {checkin.isDemo && <span className="rounded-pill bg-butter px-2 py-0.5 text-xs">Demo</span>}
        </div>
        <p className="m-0 mt-0.5 line-clamp-2 text-sm leading-5 text-ink-muted">{checkin.summary}</p>
      </div>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-ink-muted" />
    </Link>
  );
}

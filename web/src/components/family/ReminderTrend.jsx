import { Check, Clock, X } from "lucide-react";
import Card from "./Card.jsx";

// How a reminder went. Shape + word, never colour alone.
export const REMINDER_STATUS = {
  done_on_time: { Icon: Check, cls: "text-success", word: "On time" },
  done_late: { Icon: Clock, cls: "text-warning", word: "Late" },
  missed: { Icon: X, cls: "text-danger", word: "Missed" },
  pending: { Icon: Clock, cls: "text-ink-muted", word: "Waiting" },
  upcoming: { Icon: Clock, cls: "text-ink-muted", word: "Later today" },
};

const dayInitial = (date) => ["S", "M", "T", "W", "T", "F", "S"][new Date(`${date}T12:00:00+05:30`).getUTCDay()];

// "Reminders, last 7 days": one row per reminder, one cell per day.
export default function ReminderTrend({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <Card i={3} className="p-4" aria-label="Reminders, last 7 days">
      <h3 className="m-0 text-lg font-semibold">Reminders, last 7 days</h3>
      <ul className="m-0 mt-1 list-none divide-y divide-border p-0">
        {items.map((r) => (
          <li key={r.reminderId} className="py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-semibold">{r.label}</span>
              <span className="text-sm text-ink-muted">
                {r.missed > 0 ? `Missed ${r.missed}` : r.late > 0 ? `Late ${r.late}` : "All on time"}
                {r.missed > 0 && r.late > 0 ? `, late ${r.late}` : ""}
              </span>
            </div>
            <ol className="m-0 mt-1.5 flex list-none gap-1.5 p-0">
              {r.days.map((c) => {
                const s = c.status ? REMINDER_STATUS[c.status] : null;
                return (
                  <li key={c.date} className="flex flex-1 flex-col items-center gap-0.5" title={s ? `${c.date}: ${s.word}` : c.date}>
                    <span className="inline-flex h-7 w-full items-center justify-center rounded-md bg-primary-soft">
                      {s ? <s.Icon size={16} aria-label={s.word} className={s.cls} /> : <span aria-label="Nothing scheduled" className="text-ink-muted">·</span>}
                    </span>
                    <span aria-hidden className="text-xs text-ink-muted">{dayInitial(c.date)}</span>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ul>
    </Card>
  );
}
